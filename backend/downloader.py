"""Runs full and trimmed downloads in the background."""

import logging
import math
import shutil
import threading
from pathlib import Path

from werkzeug.utils import secure_filename
from yt_dlp import YoutubeDL
from yt_dlp.utils import download_range_func

import config
from . import jobs
from .validators import (
    ValidationError,
    validate_url,
    host_allowed,
    is_direct,
    safe_open
)

log = logging.getLogger(__name__)



def start(job_id, url, mode, quality, trim=None):
    from .media_process import start
    start(job_id, "download", dict(url=url, mode=mode, quality=quality, trim=trim))


def _run(job_id, url, mode, quality, trim):
    outdir = config.DOWNLOAD_DIR / job_id
    try:
        outdir.mkdir(parents=True, exist_ok=True)
        raw, p = validate_url(url)

        if is_direct(p.path):
            if trim:
                raise ValidationError(
                    "Trimming is unavailable for direct file links."
                )

            path = _direct(job_id, raw, p, outdir)

        elif host_allowed(p.hostname):
            path = _ytdlp(
                job_id, raw, mode, quality, outdir, trim
            )

        else:
            raise ValidationError("This site isn't supported.")

        if path.stat().st_size > jobs.max_bytes(job_id):
            raise ValidationError(
                "The output exceeds the membership file limit."
            )

        jobs.update(
            job_id,
            status="done",
            progress=100,
            message="Ready to save",
            file=str(path),
            name=path.name
        )

    except ValidationError as e:
        shutil.rmtree(outdir, ignore_errors=True)

        jobs.update(
            job_id,
            status="error",
            message=str(e)
        )

    except Exception:
        log.exception("Download failed")

        shutil.rmtree(outdir, ignore_errors=True)

        jobs.update(
            job_id,
            status="error",
            message=(
                "The download failed. The source may be "
                "unavailable or may not support trimming."
            )
        )


def _direct(job_id, url, p, outdir):
    with safe_open(url, "GET", stream=True) as r:

        if r.status_code >= 400:
            raise ValidationError(
                "The file could not be accessed."
            )

        total = int(
            r.headers.get("Content-Length", 0) or 0
        )

        if total > jobs.max_bytes(job_id):
            raise ValidationError(
                "The file exceeds the allowed size."
            )

        name = (
            secure_filename(Path(p.path).name)
            or "video.mp4"
        )

        path = outdir / name
        done = 0

        with open(path, "wb") as f:
            for chunk in r.iter_content(1024 * 256):

                done += len(chunk)

                if done > jobs.max_bytes(job_id):
                    raise ValidationError(
                        "The file exceeds the allowed size."
                    )

                f.write(chunk)

                if total:
                    jobs.update(
                        job_id,
                        status="downloading",
                        progress=round(done / total * 100, 1),
                        message="Downloading..."
                    )

    return path


def _ytdlp(job_id, url, mode, quality, outdir, trim):

    n = 2 if mode == "video" else 1

    state = {
        "file": None,
        "idx": 0
    }

    def hook(d):

        if d["status"] != "downloading":
            return

        downloaded = d.get("downloaded_bytes", 0)

        if downloaded > jobs.max_bytes(job_id):
            raise ValidationError(
                "The download exceeds the allowed size."
            )

        if state["file"] != d.get("filename"):

            if state["file"] is not None:
                state["idx"] += 1

            state["file"] = d.get("filename")

        total = (
            d.get("total_bytes")
            or d.get("total_bytes_estimate")
            or 0
        )

        frac = downloaded / total if total else 0

        jobs.update(
            job_id,
            status="downloading",
            message=(
                "Downloading selected clip..."
                if trim else "Downloading..."
            ),
            progress=round(
                min(90, (state["idx"] + frac) / n * 90),
                1
            )
        )

    def pp_hook(d):

        if d["status"] == "started":
            jobs.update(
                job_id,
                status="processing",
                progress=95,
                message="Processing with FFmpeg..."
            )

    suffix = ""

    if trim:
        suffix = f"_clip_{trim[0]}-{trim[1]}"

    opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "restrictfilenames": True,
        "outtmpl": str(
            outdir / f"%(title).80B{suffix}.%(ext)s"
        ),
        "max_filesize": jobs.max_bytes(job_id),
        "socket_timeout": 20,
        "progress_hooks": [hook],
        "postprocessor_hooks": [pp_hook]
    }

    if mode == "audio":

        codec = (
            quality
            if quality in ("m4a", "mp3")
            else "m4a"
        )

        opts.update(
            format="bestaudio[ext=m4a]/bestaudio/best",
            postprocessors=[{
                "key": "FFmpegExtractAudio",
                "preferredcodec": codec,
                "preferredquality": "192"
            }]
        )

    else:

        if quality == "original":
            selector = "bv*+ba/b"

        else:
            h = int(quality)
            selector = (
                f"bv*[height<={h}]+ba/b[height<={h}]"
            )

        opts.update(
            format=selector,
            format_sort=["ext:mp4:m4a"],
            merge_output_format="mp4/mkv"
        )

    if trim:

        jobs.update(
            job_id,
            status="downloading",
            progress=2,
            message="Preparing selected clip..."
        )

        opts.update(
            download_ranges=download_range_func(
                None, [(trim[0], trim[1])]
            ),
            force_keyframes_at_cuts=True
        )

    with YoutubeDL(opts) as ydl:

        info = ydl.extract_info(url, download=False)

        if not info or info.get("_type") == "playlist":
            raise ValidationError(
                "Choose a single video."
            )

        duration = info.get("duration")

        if duration and duration > config.MAX_DURATION_SEC:
            raise ValidationError(
                "The video exceeds the allowed duration."
            )

        if trim:

            if (
                not duration
                or not math.isfinite(float(duration))
                or info.get("is_live")
            ):
                raise ValidationError(
                    "Trimming requires a video with a known duration."
                )

            if trim[1] > duration:
                raise ValidationError(
                    "The end time exceeds the video duration."
                )

        ydl.process_ie_result(info, download=True)

    files = [
        f for f in outdir.iterdir()
        if f.is_file()
        and not f.name.endswith((".part", ".ytdl"))
    ]

    if not files:
        raise ValidationError(
            "Nothing was downloaded. The source may exceed "
            "the size limit or may not support trimming."
        )

    return max(files, key=lambda f: f.stat().st_size)