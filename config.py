"""Settings. Edit ALLOWED_DOMAINS to choose which sites the analyzer may use."""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DOWNLOAD_DIR = BASE_DIR / "downloads"

MAX_FILE_MB = 10000            # reject anything larger than this
MAX_DURATION_SEC = 48 * 3600   # raised for personal use
JOB_TTL_SEC = 6 * 3600# temp files are deleted after this long
RATE_LIMIT_JOBS = 50           # downloads per IP ...
RATE_LIMIT_ANALYZE = 200       # analyses per IP ...
RATE_WINDOW_SEC = 60          # ... per this many seconds

# Sites handled by yt-dlp. Only add sites whose terms allow downloading,
# or where you own / have permission for the content.

ALLOWED_DOMAINS = {
    # YouTube
    "youtube.com",
    "youtu.be",
    "youtube-nocookie.com",

    # Twitch
    "twitch.tv",

    # TikTok
    "tiktok.com",

    # Instagram
    "instagram.com",

    # Reddit
    "reddit.com",
    "redd.it",

    # Facebook
    "facebook.com",
    "fb.watch",

    # X (Twitter)
    "x.com",
    "twitter.com",
    "t.co",

    # Dailymotion
    "dailymotion.com",
    "dai.ly",

    # Rumble
    "rumble.com",

    # Additional permitted sources
    "archive.org",
    "commons.wikimedia.org",
    "upload.wikimedia.org",
    "media.ccc.de",
    "vimeo.com",
}


# Direct links to these file types work from any public host.
DIRECT_EXTS = {".mp4", ".webm", ".mkv", ".mov", ".m4v", ".mp3", ".m4a", ".ogg", ".wav"}

# Upscaler (upload a video, get a larger version)
MAX_UPLOAD_MB = 10000
UPLOAD_EXTS = {".mp4", ".mov", ".mkv", ".webm", ".m4v", ".avi"}
# "libx264" works everywhere. With an NVIDIA GPU, "h264_nvenc" is much faster.
VIDEO_ENCODER = "libx264"
