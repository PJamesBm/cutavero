"""Private, short, silent SDR clip experiment. Not a public API."""

import argparse
import json
import subprocess
import tempfile
import time
from pathlib import Path
import numpy as np
from PIL import Image
import torch
from spandrel import ModelLoader, ImageModelDescriptor

ROOT = Path('/clips')
WEIGHTS = Path('/opt/vg-ai/RealESRGAN_x2plus.pth')
FPS = 12
SECONDS = 2


def ffmpeg(*args):
    subprocess.run(
        [
            'ffmpeg',
            '-hide_banner',
            '-loglevel',
            'error',
            '-nostdin',
            '-filter_threads',
            '1',
            '-y',
            *map(str, args),
        ],
        check=True,
    )


def encode(pattern, destination, filtergraph=None):
    filters = ['-vf', filtergraph] if filtergraph else []
    ffmpeg(
        '-framerate',
        FPS,
        '-i',
        pattern,
        *filters,
        '-an',
        '-c:v',
        'libx264',
        '-threads',
        2,
        '-preset',
        'fast',
        '-crf',
        18,
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        destination,
    )


def load_model():
    if not torch.cuda.is_available():
        raise RuntimeError('CUDA is unavailable; refusing CPU fallback')
    # Only the official upstream checkpoint baked into this private image is used.
    ckpt = torch.load(WEIGHTS, map_location='cpu', weights_only=True)
    model = ModelLoader().load_from_state_dict(ckpt['params_ema'])
    if not isinstance(model, ImageModelDescriptor) or model.scale != 2:
        raise RuntimeError('Expected the Real-ESRGAN 2x image model')
    model.cuda().eval()
    if model.supports_half:
        model.half()
        dtype = torch.float16
    else:
        dtype = torch.float32
    print(f'GPU: {torch.cuda.get_device_name(0)} | Precision: {dtype}', flush=True)
    return model, dtype


@torch.inference_mode()
def enhance(rgb, model, dtype, tile, pad=24):
    h, w, _ = rgb.shape
    out = np.empty((h * 2, w * 2, 3), dtype=np.uint8)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            y1, x1 = min(y + tile, h), min(x + tile, w)
            top, left = max(0, y - pad), max(0, x - pad)
            bottom, right = min(h, y1 + pad), min(w, x1 + pad)
            patch = np.ascontiguousarray(rgb[top:bottom, left:right])
            t = torch.from_numpy(patch).permute(2, 0, 1).unsqueeze(0).to(device='cuda', dtype=dtype) / 255
            pred = model(t)
            if not torch.isfinite(pred).all().item():
                raise RuntimeError('Model returned non-finite values')
            pred = pred[0, :, (y - top) * 2 : (y1 - top) * 2, (x - left) * 2 : (x1 - left) * 2]
            pixels = pred.clamp(0, 1).mul(255).round().to(torch.uint8).permute(1, 2, 0).cpu().numpy()
            out[y * 2 : y1 * 2, x * 2 : x1 * 2] = pixels
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--tile', type=int, choices=[96, 128, 192, 256], default=128)
    args = p.parse_args()
    source = ROOT / 'input.mp4'
    if not source.is_file() or source.stat().st_size > 100 * 1024 * 1024:
        raise SystemExit('Place input.mp4 (at most 100 MiB) in clips first.')
    results = ROOT / 'results'
    if results.exists():
        raise SystemExit('Rename or remove the previous clips/results folder before running again.')
    model, dtype = load_model()
    with tempfile.TemporaryDirectory(prefix='vg-ai-') as tmp:
        root = Path(tmp)
        original = root / 'original'
        enhanced = root / 'enhanced'
        original.mkdir()
        enhanced.mkdir()
        # This deliberately normalizes the first two seconds to a small, even-sized
        # square-pixel SDR test clip. Full FPS, HDR and audio are future work.
        ffmpeg(
            '-threads',
            2,
            '-i',
            source,
            '-t',
            SECONDS,
            '-map',
            '0:v:0',
            '-an',
            '-vf',
            "fps=12,scale=w='min(iw,640)':h='min(ih,640)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
            '-frames:v',
            FPS * SECONDS,
            '-threads',
            1,
            original / '%04d.png',
        )
        frames = sorted(original.glob('*.png'))
        if not frames:
            raise RuntimeError('No decoded video frames')
        with Image.open(frames[0]) as im:
            width, height = im.size
        print(
            f'Input test: {width}x{height}; output: {width*2}x{height*2}; frames: {len(frames)}', flush=True
        )
        torch.cuda.reset_peak_memory_stats()
        start = time.perf_counter()
        for i, frame in enumerate(frames, 1):
            with Image.open(frame) as im:
                rgb = np.array(im.convert('RGB'))
            if rgb.shape != (height, width, 3):
                raise RuntimeError('Variable frame dimensions not supported in this test')
            output = enhance(rgb, model, dtype, args.tile)
            Image.fromarray(output).save(enhanced / frame.name)
            print(f'AI frame {i}/{len(frames)}', flush=True)
        torch.cuda.synchronize()
        elapsed = time.perf_counter() - start
        report = {
            'source_size': [width, height],
            'output_size': [width * 2, height * 2],
            'frames': len(frames),
            'test_fps': FPS,
            'tile': args.tile,
            'processing_seconds': round(elapsed, 2),
            'frames_per_second': round(len(frames) / elapsed, 3),
            'peak_allocated_vram_mib': round(torch.cuda.max_memory_allocated() / 2**20, 1),
            'peak_reserved_vram_mib': round(torch.cuda.max_memory_reserved() / 2**20, 1),
        }
        # Export only after successful inference; compare equally encoded output files.
        results.mkdir()
        encode(original / '%04d.png', results / '01-source.mp4')
        encode(original / '%04d.png', results / '02-standard.mp4', 'scale=iw*2:ih*2:flags=lanczos')
        encode(enhanced / '%04d.png', results / '03-ai.mp4')
        (results / 'benchmark.json').write_text(json.dumps(report, indent=2) + '\n')
        print(json.dumps(report, indent=2), flush=True)
        print('AI benchmark complete. Compare 02-standard.mp4 with 03-ai.mp4.', flush=True)


if __name__ == '__main__':
    main()
