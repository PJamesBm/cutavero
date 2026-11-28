
"""Detect supported video platforms from URLs."""

from urllib.parse import urlparse


PLATFORMS = {
    "youtube": {
        "name": "YouTube",
        "domains": [
            "youtube.com",
            "youtu.be",
            "youtube-nocookie.com",
        ],
    },
    "twitch": {
        "name": "Twitch",
        "domains": ["twitch.tv"],
    },
    "tiktok": {
        "name": "TikTok",
        "domains": ["tiktok.com"],
    },
    "instagram": {
        "name": "Instagram",
        "domains": ["instagram.com"],
    },
    "kick": {
        "name": "Kick",
        "domains": ["kick.com"],
    },
    "reddit": {
        "name": "Reddit",
        "domains": ["reddit.com", "redd.it"],
    },
    "facebook": {
        "name": "Facebook",
        "domains": ["facebook.com", "fb.watch"],
    },
    "x": {
        "name": "X (Twitter)",
        "domains": ["x.com", "twitter.com", "t.co"],
    },
    "dailymotion": {
        "name": "Dailymotion",
        "domains": ["dailymotion.com", "dai.ly"],
    },
    "rumble": {
        "name": "Rumble",
        "domains": ["rumble.com"],
    },
}


def detect_platform(url):
    """Identify a platform without accessing or downloading media."""

    if not isinstance(url, str):
        return None

    try:
        parsed = urlparse(url.strip())

        if parsed.scheme not in ("http", "https"):
            return None

        if not parsed.hostname:
            return None

        host = parsed.hostname.lower().rstrip(".")

        if host.startswith("www."):
            host = host[4:]

        for platform_id, details in PLATFORMS.items():
            for domain in details["domains"]:
                if host == domain or host.endswith("." + domain):
                    return {
                        "id": platform_id,
                        "name": details["name"],
                    }

    except (ValueError, AttributeError):
        return None

    return None
