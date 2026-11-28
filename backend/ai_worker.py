"""Bounded local SDR video AI worker. No HTTP server; fixed trusted model files."""
import argparse
import json
import math
import subprocess
import time
from fractions import Fraction
from pathlib import Path

import numpy as np
from PIL import Image
import torch
from spandrel import ImageModelDescriptor, ModelLoader

MODELS = {'fast': ('realesr-general-x4v3.pth', 4, 256),
          'quality': ('RealESRGAN_x2plus.pth', 2, 512)}
from ai_limits import POLICIES, INPUT_FLAGS, probe, output_dimensions, MIB

def status(root, progress, message):
    p = root/'ai-progress.tmp'
    p.write_text(json.dumps({'progress':progress, 'message':message}), encoding='utf-8')
    p.replace(root/'ai-progress.json')


def load_model(mode):
    if not torch.cuda.is_available():
        raise ValueError('GPU unavailable. CPU fallback is disabled.')
    name, scale, tile = MODELS[mode]
    ckpt = torch.load(Path('/opt/vg-ai')/name, map_location='cpu', weights_only=True)
    sd = ckpt.get('params_ema', ckpt.get('params', ckpt))
    model = ModelLoader().load_from_state_dict(sd)
    if not isinstance(model, ImageModelDescriptor) or model.scale != scale:
        raise RuntimeError('Unexpected model architecture or scale')
    model.cuda().eval()
    dtype = torch.float16 if model.supports_half else torch.float32
    if dtype == torch.float16: model.half()
    return model, dtype, scale, tile


@torch.inference_mode()
def enhance(rgb, model, dtype, scale, tile):
    h,w,_ = rgb.shape
    result = np.empty((h*scale,w*scale,3), dtype=np.uint8)
    pad = 24
    for y in range(0,h,tile):
        for x in range(0,w,tile):
            y1,x1 = min(y+tile,h),min(x+tile,w)
            top,left = max(0,y-pad),max(0,x-pad)
            bottom,right = min(h,y1+pad),min(w,x1+pad)
            patch = np.ascontiguousarray(rgb[top:bottom,left:right])
            t = torch.from_numpy(patch).permute(2,0,1).unsqueeze(0).to('cuda',dtype=dtype)/255
            pred = model(t)
            if not torch.isfinite(pred).all().item(): raise RuntimeError('Non-finite model output')
            pred = pred[0,:, (y-top)*scale:(y1-top)*scale,(x-left)*scale:(x1-left)*scale]
            result[y*scale:y1*scale,x*scale:x1*scale] = pred.clamp(0,1).mul(255).round().to(torch.uint8).permute(1,2,0).cpu().numpy()
    return result


def read_exact(pipe, count):
    buf = bytearray()
    while len(buf)<count:
        block = pipe.read(count-len(buf))
        if not block: break
        buf.extend(block)
    if buf and len(buf)!=count: raise RuntimeError('Incomplete decoded frame')
    return buf


def run(root, mode, target, policy):
    MAX_SECONDS = policy['seconds']
    MAX_FRAMES = MAX_SECONDS * policy['fps']
    MAX_OUTPUT_BYTES = policy['output_mib'] * MIB
    source = root/'input.video'
    w,h,fps,duration,stream,audio = probe(source, policy)
    ow,oh = output_dimensions(w,h,target,policy)
    status(root, 3, 'Loading AI model…')
    model,dtype,scale,tile = load_model(mode)
    rate = str(fps)
    common = ['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y','-filter_threads','1']
    dec = enc = None
    count = 0
    start = time.monotonic()
    try:
        dec = subprocess.Popen([*common, '-threads','2', *INPUT_FLAGS,'-noautorotate','-i',str(source),
            '-map',f'0:{stream}','-an','-sn','-dn','-vf',f'fps={rate}', '-t',str(MAX_SECONDS),
            '-frames:v',str(MAX_FRAMES),'-pix_fmt','rgb24','-threads','1','-f','rawvideo','pipe:1'],
            stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
        enc = subprocess.Popen([*common,'-f','rawvideo','-pixel_format','rgb24','-video_size',f'{ow}x{oh}',
            '-framerate',rate,'-i','pipe:0','-map','0:v:0','-an','-c:v','libx264','-threads','2',
            '-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(root/'silent.mp4')],
            stdin=subprocess.PIPE,stderr=subprocess.DEVNULL)
        total = max(1,min(MAX_FRAMES,round(duration*float(fps))))
        while count<MAX_FRAMES:
            raw = read_exact(dec.stdout,w*h*3)
            if not raw: break
            rgb = np.frombuffer(raw,dtype=np.uint8).reshape(h,w,3)
            result = enhance(rgb,model,dtype,scale,tile)
            if result.shape[:2]!=(oh,ow):
                result = np.asarray(Image.fromarray(result).resize((ow,oh),Image.Resampling.LANCZOS))
            enc.stdin.write(result.tobytes())
            count+=1
            eta = int(max(0,total-count)*(time.monotonic()-start)/count)
            status(root,min(94,5+int(89*count/total)),f'AI frame {count}/{total} · approx. {eta//60}m {eta%60}s remaining')
            if (root/'silent.mp4').exists() and (root/'silent.mp4').stat().st_size > MAX_OUTPUT_BYTES:
                raise ValueError('Output exceeds the plan file limit.')
        enc.stdin.close()
        if dec.wait(timeout=30) or enc.wait(timeout=60) or not count:
            raise RuntimeError('Video decode or encode failed')
    finally:
        for child in (dec,enc):
            if child and child.poll() is None:
                child.kill(); child.wait()
    status(root, 96, 'Finalizing video and audio…')
    final = root/'enhanced.mp4'
    if audio:
        subprocess.run([*common,'-i',str(root/'silent.mp4'),*INPUT_FLAGS,'-i',str(source),
            '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k','-af','apad',
            '-shortest','-t',f'{count/float(fps):.6f}','-movflags','+faststart',str(final)],
            check=True,timeout=120,stderr=subprocess.DEVNULL)
    else: (root/'silent.mp4').replace(final)
    if not final.is_file() or not 0<final.stat().st_size<=MAX_OUTPUT_BYTES:
        raise ValueError('Output exceeds the plan file limit or is empty.')
    (root/'silent.mp4').unlink(missing_ok=True)
    status(root,100,'AI enhancement complete.')


if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('root',type=Path); p.add_argument('mode',choices=MODELS); p.add_argument('target',choices=['restore','480','720','1080','1440','2160']); p.add_argument('tier',choices=POLICIES); a=p.parse_args()
    try: run(a.root,a.mode,a.target,POLICIES[a.tier])
    except ValueError as e:
        # Only deliberate validation messages are shown; malformed metadata uses a generic message.
        msg=str(e)
        allowed=('Choose ','Beta ','Only ','HDR ','Export ','Use a clip','GPU unavailable','Selected ','Output ')
        status(a.root,0,msg if msg.startswith(allowed) else 'Invalid or unsupported video metadata.')
        raise SystemExit(1)
    except Exception:
        status(a.root,0,'AI processing failed. Check the input and server logs.')
        raise
