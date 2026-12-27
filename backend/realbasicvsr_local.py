"""Loads RealBasicVSR without the full OpenMMLab stack."""

from pathlib import Path
import hashlib
import numpy as np

ROOT = Path(__file__).with_name('realbasicvsr_assets')


def model_class():
    import torch
    from torch import nn
    from torch.nn import functional as F

    class Registry:
        def register_module(self):
            return lambda cls: cls

    class ConvModule(nn.Module):
        def __init__(
            self, in_channels, out_channels, kernel_size, stride, padding, norm_cfg=None, act_cfg=None
        ):
            super().__init__()
            if norm_cfg is not None:
                raise ValueError('Unsupported normalization')
            self.conv = nn.Conv2d(in_channels, out_channels, kernel_size, stride, padding)
            self.activate = nn.ReLU(inplace=True) if act_cfg else nn.Identity()

        def forward(self, x):
            return self.activate(self.conv(x))

    class ResidualBlockNoBN(nn.Module):
        def __init__(self, mid_channels=64, res_scale=1.0):
            super().__init__()
            self.res_scale = res_scale
            self.conv1 = nn.Conv2d(mid_channels, mid_channels, 3, padding=1)
            self.conv2 = nn.Conv2d(mid_channels, mid_channels, 3, padding=1)

        def forward(self, x):
            return x + self.conv2(F.relu(self.conv1(x))) * self.res_scale

    class PixelShufflePack(nn.Module):
        def __init__(self, in_channels, out_channels, scale_factor, upsample_kernel=3):
            super().__init__()
            self.scale_factor = scale_factor
            self.upsample_conv = nn.Conv2d(
                in_channels,
                out_channels * scale_factor**2,
                upsample_kernel,
                padding=(upsample_kernel - 1) // 2,
            )

        def forward(self, x):
            return F.pixel_shuffle(self.upsample_conv(x), self.scale_factor)

    def make_layer(block, num_blocks, **kwargs):
        return nn.Sequential(*(block(**kwargs) for _ in range(num_blocks)))

    def flow_warp(x, flow, interpolation='bilinear', padding_mode='zeros', align_corners=True):
        h, w = x.shape[-2:]
        yy, xx = torch.meshgrid(
            torch.arange(h, device=x.device, dtype=x.dtype),
            torch.arange(w, device=x.device, dtype=x.dtype),
            indexing='ij',
        )
        coords = torch.stack((xx, yy), -1) + flow
        grid = torch.stack(
            (coords[..., 0] * 2 / max(w - 1, 1) - 1, coords[..., 1] * 2 / max(h - 1, 1) - 1), -1
        )
        return F.grid_sample(
            x, grid, mode=interpolation, padding_mode=padding_mode, align_corners=align_corners
        )

    # Minimal stand-ins for the mmcv and mmengine helpers the network needs.
    env = dict(
        torch=torch,
        nn=nn,
        F=F,
        BaseModule=nn.Module,
        MODELS=Registry(),
        ConvModule=ConvModule,
        ResidualBlockNoBN=ResidualBlockNoBN,
        PixelShufflePack=PixelShufflePack,
        make_layer=make_layer,
        flow_warp=flow_warp,
        print_log=lambda *a: None,
        WARNING=30,
    )

    def load_source(name, excluded):
        path = ROOT / name
        lines = path.read_text(encoding='utf-8').splitlines()
        code = '\n'.join(line for line in lines if not line.startswith(excluded))
        exec(compile(code, str(path), 'exec'), env)

    load_source('basicvsr_net.py', ('from mmcv.', 'from mmengine', 'from mmagic.'))
    load_source('real_basicvsr_net.py', ('from mmengine', 'from mmagic.', 'from ..basicvsr.'))
    return env['RealBasicVSRNet']


def load_model():
    import torch

    path = ROOT / 'realbasicvsr.pth'
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if not digest.startswith('52f77c2c'):
        raise RuntimeError('Checkpoint SHA256 prefix differs from OpenMMLab published filename: ' + digest)
    ck = torch.load(path, map_location='cpu', weights_only=True)
    state = ck.get('state_dict', ck)
    model = model_class()(
        mid_channels=64,
        num_propagation_blocks=20,
        num_cleaning_blocks=20,
        dynamic_refine_thres=5,
        is_sequential_cleaning=True,
    )
    expected = set(model.state_dict())
    candidates = []
    for prefix in ('generator_ema.', 'generator.', 'module.generator_ema.', 'module.generator.', ''):
        part = {k[len(prefix) :]: v for k, v in state.items() if k.startswith(prefix)}
        if set(part) == expected:
            model.load_state_dict(part, strict=True)
            print('Strict checkpoint load OK:', prefix or '(no prefix)', flush=True)
            return model.eval()
        candidates.append((prefix, len(expected & set(part))))
    raise RuntimeError('Checkpoint keys do not exactly match official network: ' + str(candidates))


def enhance_sequence(model, frames, lo, hi, h, w):
    import torch

    x = (
        torch.from_numpy(np.stack(frames)).permute(0, 3, 1, 2).unsqueeze(0).to('cuda', dtype=torch.float32)
        / 255
    )
    with torch.inference_mode():
        with torch.autocast(device_type="cuda", dtype=torch.float16, enabled=h > 240):
            y = model(x)
        if tuple(y.shape) != (1, len(frames), 3, h * 4, w * 4) or not torch.isfinite(y).all().item():
            raise RuntimeError('Unexpected or invalid RealBasicVSR sequence')
        return y[0, lo:hi].clamp(0, 1).mul(255).round().to(torch.uint8).permute(0, 2, 3, 1).cpu().numpy()


def sequences(read, limit, chunk=8, overlap=2):
    """Sliding window that gives each frame context on both sides."""
    prior = []
    pending = []
    consumed = 0
    eof = False
    while True:
        while len(pending) < chunk + overlap and consumed < limit and not eof:
            frame = read()
            if frame is None:
                eof = True
                break
            pending.append(frame)
            consumed += 1
        if not pending:
            break
        count = min(chunk, len(pending))
        start = len(prior)
        yield prior + pending[: count + overlap], start, start + count
        prior = (prior + pending[:count])[-overlap:]
        pending = pending[count:]
