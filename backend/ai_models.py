"""Picks the restoration model. No torch import, so it can be tested without a GPU."""

# filename, native scale, tile size in source pixels
MODELS = {
    'fast': ('realesr-general-x4v3.pth', 4, 256),
    'quality2': ('RealESRGAN_x2plus.pth', 2, 256),
    'quality4': ('RealESRGAN_x4plus.pth', 4, 128),
}
MODES = ('fast', 'quality')
MODEL_REVISION = 'realbasicvsr-480-local-v2'


def supports_realbasicvsr(w, h):
    return 144 <= h <= 480 and h <= w <= (512 if h <= 240 else 640 if h <= 360 else 854)


def choose_model(mode, w, h, ow, oh):
    """RealBasicVSR for small landscape sources, x4plus for everything else."""
    if mode not in MODES:
        raise ValueError('Choose a supported AI mode.')
    if min(w, h, ow, oh) <= 0:
        raise ValueError('Choose valid video dimensions.')
    if mode == 'fast':
        return MODELS['fast']
    if supports_realbasicvsr(w, h):
        return ('realbasicvsr.pth', 4, 0)
    return MODELS['quality4']
