"""Tiled x4plus inference for the compiled TensorRT engine, which needs a fixed input size."""

import time
import numpy as np
import torch
import torch.nn.functional as F

SIDE = 192
HALO = 32
CORE = SIDE - 2 * HALO
SCALE = 4
_frames = 0
_seconds = 0.0


def axis_windows(length):
    if length <= 0:
        raise ValueError('Empty axis')
    start = 0
    while start < length:
        origin = min(max(start - HALO, 0), max(length - SIDE, 0))
        end = min(length, origin + SIDE - (HALO if origin + SIDE < length else 0))
        assert end > start
        yield start, end, origin
        start = end


@torch.inference_mode()
def stitch(tensor, model):
    h, w = tensor.shape[-2:]
    padded = (
        F.pad(tensor, (0, max(0, SIDE - w), 0, max(0, SIDE - h)), mode='replicate')
        if min(h, w) < SIDE
        else tensor
    )
    # Stitch on the GPU instead of copying every tile back.
    output = torch.empty((h * SCALE, w * SCALE, 3), dtype=torch.uint8, device=tensor.device)
    finite = []
    for y, y1, top in axis_windows(h):
        for x, x1, left in axis_windows(w):
            patch = padded[:, :, top : top + SIDE, left : left + SIDE].contiguous()
            if tuple(patch.shape) != (1, 3, SIDE, SIDE):
                raise RuntimeError('Invalid TensorRT tile shape')
            pred = model(patch)
            if tuple(pred.shape) != (1, 3, SIDE * SCALE, SIDE * SCALE):
                raise RuntimeError('Unexpected TensorRT output dimensions')
            finite.append(torch.isfinite(pred).all())
            crop = pred[
                0, :, (y - top) * SCALE : (y1 - top) * SCALE, (x - left) * SCALE : (x1 - left) * SCALE
            ]
            output[y * SCALE : y1 * SCALE, x * SCALE : x1 * SCALE].copy_(
                crop.clamp(0, 1).mul(255).round().to(torch.uint8).permute(1, 2, 0)
            )
    if not torch.stack(finite).all().item():
        raise RuntimeError('Non-finite TensorRT output')
    return output.cpu().numpy()


def enhance_trt(rgb, model):
    global _frames, _seconds
    start = time.perf_counter()
    t = (
        torch.from_numpy(np.array(rgb, copy=True))
        .permute(2, 0, 1)
        .unsqueeze(0)
        .to('cuda', dtype=torch.float16)
        .div_(255)
    )
    output = stitch(t, model)
    _frames += 1
    _seconds += time.perf_counter() - start
    if _frames == 1 or _frames % 10 == 0:
        h, w = rgb.shape[:2]
        tiles = len(list(axis_windows(h))) * len(list(axis_windows(w)))
        print(
            f'TRT stitch v2: source={w}x{h} tiles/frame={tiles} unique_frames={_frames} mean_AI_seconds={_seconds/_frames:.3f}',
            flush=True,
        )
    return output
