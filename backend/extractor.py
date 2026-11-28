"""Reads video information without downloading it."""

import posixpath
from urllib.parse import unquote

from yt_dlp import YoutubeDL
from yt_dlp.utils import DownloadError

import config
from .validators import (
    ValidationError,
    validate_url,
    host_allowed,
    is_direct,
    safe_open
)

LABELS = {
    2160: "2160p 4K",
    1440: "1440p 2K",
    1080: "1080p Full HD",
    720: "720p HD"
}

AUDIO = [
    {"id": "m4a", "label": "M4A (best quality)"},
    {"id": "mp3", "label": "MP3"}
]


def analyze(url):

    raw, p = validate_url(url)

    if is_direct(p.path):
        return _direct(raw, p)

    if host_allowed(p.hostname):
        return _ytdlp(raw, p)

    raise ValidationError(
        "This site isn't supported. Paste a direct video "
        "file link or a link from a supported site."
    )


def _direct(url, p):

    r = safe_open(url, "HEAD")

    if r.status_code >= 400:
        r.close()
        r = safe_open(url, "GET", stream=True)

    status, headers = r.status_code, r.headers

    r.close()

    if status >= 400:
        raise ValidationError(
            "The file could not be accessed."
        )

    ctype = headers.get("Content-Type", "")

    if not (
        ctype.startswith(("video/", "audio/"))
        or "octet-stream" in ctype
    ):
        raise ValidationError(
            "That link doesn't point to a video or audio file."
        )

    size = int(headers.get("Content-Length", 0) or 0)

    if size > config.MAX_FILE_MB * 1024 * 1024:
        raise ValidationError(
            f"The file is larger than the "
            f"{config.MAX_FILE_MB} MB limit."
        )

    name = unquote(posixpath.basename(p.path)) or "video"

    note = f"{size / 1048576:.1f} MB" if size else ""

    return {
        "title": name,
        "thumbnail": None,
        "duration": None,
        "source": p.hostname,
        "qualities": [
            {
                "id": "original",
                "label": "Original file",
                "note": note
            }
        ],
        "audio": [],
        "can_trim": False
    }


def _ytdlp(url, p):

    opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 15
    }

    try:

        with YoutubeDL(opts) as ydl:
            info = ydl.extract_info(
                url,
                download=False
            )

    except DownloadError:

        raise ValidationError(
            "Could not read that video. It may be private, "
            "protected, or unsupported."
        )

    if not info or info.get("_type") == "playlist":

        raise ValidationError(
            "Playlists aren't supported. "
            "Paste a single video link."
        )

    if (info.get("duration") or 0) > config.MAX_DURATION_SEC:

        raise ValidationError(
            "That video is longer than the allowed limit."
        )

    formats = [
        f for f in info.get("formats", [])
        if f.get("vcodec") not in (None, "none")
        and f.get("height")
        and not f.get("has_drm")
    ]

    heights = sorted(
        {
            f["height"]
            for f in formats
            if 144 <= f["height"] <= 4320
        },
        reverse=True
    )

    if not heights:

        raise ValidationError(
            "No downloadable video formats were found "
            "(it may be DRM-protected)."
        )

    thumb = info.get("thumbnail")

    return {
        "title": info.get("title") or "Untitled",

        "thumbnail": (
            thumb
            if thumb and thumb.startswith("https://")
            else None
        ),

        "duration": info.get("duration"),

        "source": (
            info.get("extractor_key")
            or p.hostname
        ),

        "qualities": [
            {
                "id": str(h),
                "label": LABELS.get(h, f"{h}p")
            }
            for h in heights
        ],

        "audio": AUDIO,

        "can_trim": bool(
            info.get("duration")
            and not info.get("is_live")
        )
    }