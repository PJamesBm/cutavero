"""AI limits per plan, and checks on uploaded clips."""

import json
import math
import subprocess
from fractions import Fraction

MIB = 1024**2
POLICIES = {
    'admin': dict(
        upload_mib=1024,
        output_mib=1024,
        seconds=120,
        input_long=1920,
        input_short=1080,
        target=2160,
        fps=30,
        runtime=7200,
        daily=None,
    ),
    'plus': dict(
        upload_mib=100,
        output_mib=250,
        seconds=10,
        input_long=1280,
        input_short=720,
        target=1080,
        fps=30,
        runtime=1800,
        daily=1,
    ),
    'pro': dict(
        upload_mib=100,
        output_mib=250,
        seconds=10,
        input_long=1280,
        input_short=720,
        target=2160,
        fps=30,
        runtime=1800,
        daily=3,
    ),
}
POLICIES['vip'] = dict(POLICIES['pro'])
# The gift is a separate, one-time credit, not a daily plan.
POLICIES['trial'] = dict(POLICIES['pro'], daily=1)
INPUT_FLAGS = [
    '-protocol_whitelist',
    'file,pipe',
    '-format_whitelist',
    'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi',
]


def probe(source, policy):
    data = json.loads(
        subprocess.check_output(
            [
                'ffprobe',
                '-v',
                'error',
                *INPUT_FLAGS,
                '-show_streams',
                '-show_format',
                '-of',
                'json',
                str(source),
            ],
            timeout=20,
        )
    )
    videos = [
        s
        for s in data['streams']
        if s.get('codec_type') == 'video' and not s.get('disposition', {}).get('attached_pic')
    ]
    if len(videos) != 1:
        raise ValueError('Choose a file with one video stream.')
    v = videos[0]
    w, h = int(v['width']), int(v['height'])
    if (
        min(w, h) < 2
        or max(w, h) > policy['input_long']
        or min(w, h) > policy['input_short']
        or w % 2
        or h % 2
    ):
        raise ValueError(
            f"Choose an even-sized input up to {policy['input_long']}×{policy['input_short']} (or portrait equivalent)."
        )
    if v.get('sample_aspect_ratio') not in (None, 'N/A', '0:1', '1:1'):
        raise ValueError('Only square-pixel video is supported.')
    if v.get('color_transfer') in ('smpte2084', 'arib-std-b67') or v.get('color_primaries') == 'bt2020':
        raise ValueError('HDR and wide-gamut inputs are not supported yet.')
    if (
        any(float(x.get('rotation', 0)) % 360 for x in v.get('side_data_list', []))
        or float(v.get('tags', {}).get('rotate', 0)) % 360
    ):
        raise ValueError('Export rotated footage with rotation applied before uploading.')
    fps = Fraction(v.get('avg_frame_rate', '0/1'))
    duration = float(data['format']['duration'])
    if (
        not math.isfinite(duration)
        or not 0 < duration <= policy['seconds'] + 0.05
        or not 1 <= fps <= policy['fps']
    ):
        raise ValueError(f"Use a clip of at most {policy['seconds']} seconds and {policy['fps']} FPS.")
    return w, h, fps, duration, v['index'], any(s.get('codec_type') == 'audio' for s in data['streams'])


def output_dimensions(w, h, target, policy):
    short = min(w, h)
    cap = policy['target']
    long_cap = {1080: 1920, 2160: 3840}[cap]
    if target == 'restore':
        ow, oh = w, h
    else:
        target = int(target)
        if target <= short:
            raise ValueError('Choose a larger resolution or Restore quality.')
        ow = math.floor(w * target / short / 2 + 0.5) * 2
        oh = math.floor(h * target / short / 2 + 0.5) * 2
    if max(ow, oh) > long_cap or min(ow, oh) > cap:
        raise ValueError(f'Output exceeds your {cap}p plan limit or aspect ratio limit.')
    return ow, oh
