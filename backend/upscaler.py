"""Enlarges uploaded videos with FFmpeg."""

import json
import logging
import shutil
import subprocess
import threading
from pathlib import Path

import config
from . import jobs

log = logging.getLogger(__name__)



TARGETS = {
    720: "720p HD",
    1080: "1080p Full HD",
    1440: "1440p 2K",
    2160: "2160p 4K"
}

ENCODERS = {
    "libx264": [
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "16"
    ],
    "h264_nvenc": [
        "-c:v", "h264_nvenc",
        "-preset", "p5",
        "-cq", "18",
        "-b:v", "0"
    ]
}

_slot = threading.Semaphore(1)


class UpscaleError(Exception):
    pass


def _probe(path):

    try:
        r = subprocess.run(
            [
                "ffprobe",
                "-v", "error",
                "-protocol_whitelist", "file,pipe",
                "-format_whitelist", "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi",
                "-select_streams", "v:0",
                "-show_entries",
                "stream=width,height:stream_tags=rotate:"
                "stream_side_data=rotation:format=duration",
                "-of", "json",
                str(path)
            ],
            capture_output=True,
            text=True,
            timeout=30,
            check=True
        )

        data = json.loads(r.stdout)
        s = data["streams"][0]

        w = int(s["width"])
        h = int(s["height"])

        rot = s.get("tags", {}).get("rotate")

        for sd in s.get("side_data_list", []):
            rot = sd.get("rotation", rot)

        if rot is not None:
            if abs(int(float(rot))) % 180 == 90:
                w, h = h, w

        duration = float(
            data.get("format", {}).get("duration") or 0
        )

        return w, h, duration

    except Exception:
        raise UpscaleError(
            "That file doesn't look like a valid video."
        )


def start(job_id, src, stem, target):

    threading.Thread(
        target=_run,
        args=(job_id, Path(src), stem, target),
        daemon=True
    ).start()


def _run(job_id, src, stem, target):

    process = None

    try:

        if src.stat().st_size > jobs.max_bytes(job_id):
            raise UpscaleError("The uploaded file exceeds the size limit.")

        w, h, dur = _probe(src)

        if min(w, h) >= target:
            raise UpscaleError(
                f"This video is already {min(w, h)}p or larger."
            )

        if dur <= 0 or dur > config.MAX_DURATION_SEC:
            raise UpscaleError(
                "Invalid video duration or duration limit exceeded."
            )

        if w < h:
            ow = target
            oh = round(h * target / w / 2) * 2
        else:
            ow = round(w * target / h / 2) * 2
            oh = target

        if min(w, h) <= 0 or max(ow, oh) > 8192 or ow * oh > 40_000_000:
            raise UpscaleError("Unsupported video dimensions.")
        out = src.parent / f"{stem}_{target}p.mp4"

        enc = ENCODERS.get(
            config.VIDEO_ENCODER,
            ENCODERS["libx264"]
        )

        cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel", "error",
            "-threads", "4",
            "-protocol_whitelist", "file,pipe",
            "-format_whitelist", "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi",
            "-i", str(src),
            "-map", "0:v:0",
            "-map", "0:a:0?",
            "-filter_threads", "2",
            "-vf",
            f"scale={ow}:{oh}:flags=lanczos,"
            "unsharp=5:5:0.5:5:5:0.0",
            *enc,
            "-threads", "4",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            "-progress", "pipe:1",
            "-nostats",
            str(out)
        ]

        jobs.update(
            job_id,
            status="queued",
            message="Waiting for processing slot..."
        )

        with _slot:

            jobs.update(
                job_id,
                status="processing",
                progress=1,
                message="Upscaling..."
            )

            with open(src.parent / "ffmpeg.log", "w") as log_f:

                process = subprocess.Popen(
                    cmd,
                    stdout=subprocess.PIPE,
                    stderr=log_f,
                    text=True
                )

                try:

                    for line in process.stdout:

                        if out.exists():
                            if out.stat().st_size > jobs.max_bytes(job_id):
                                raise UpscaleError(
                                    "Output exceeds the membership file limit."
                                )

                        if line.startswith("out_time_us="):

                            try:
                                t = int(line.split("=")[1]) / 1_000_000

                                jobs.update(
                                    job_id,
                                    progress=round(
                                        min(99, t / dur * 100),
                                        1
                                    )
                                )

                            except ValueError:
                                pass

                    process.wait()

                finally:

                    if process.poll() is None:
                        process.kill()
                        process.wait()

                    process.stdout.close()

        if process.returncode != 0 or not out.exists():
            raise UpscaleError(
                "FFmpeg could not process that file."
            )

        if out.stat().st_size > jobs.max_bytes(job_id):
            raise UpscaleError(
                "Output exceeds the membership file limit."
            )

        src.unlink(missing_ok=True)

        (src.parent / "ffmpeg.log").unlink(missing_ok=True)

        jobs.update(
            job_id,
            status="done",
            progress=100,
            message="Ready to save",
            file=str(out),
            name=out.name
        )

    except UpscaleError as e:

        shutil.rmtree(src.parent, ignore_errors=True)

        jobs.update(
            job_id,
            status="error",
            message=str(e)
        )

    except Exception:

        log.exception("Upscale failed")

        shutil.rmtree(src.parent, ignore_errors=True)

        jobs.update(
            job_id,
            status="error",
            message="Upscaling failed unexpectedly."
        )