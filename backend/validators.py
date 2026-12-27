"""URL validation and SSRF protection."""

import ipaddress
import posixpath
import socket
from urllib.parse import urlparse, urljoin

import requests

import config


class ValidationError(Exception):
    """An error whose message is safe to show to the user."""


def validate_url(raw):
    if not isinstance(raw, str):
        raise ValidationError("Enter a valid video link.")
    raw = raw.strip()
    if not raw or len(raw) > 2048:
        raise ValidationError("Enter a valid video link.")
    try:
        p = urlparse(raw)
        port = p.port
    except ValueError:
        raise ValidationError("Enter a valid video link.")
    if p.scheme not in ("http", "https") or not p.hostname:
        raise ValidationError("The link must start with http:// or https://")
    if p.username or p.password:
        raise ValidationError("Links with embedded logins are not allowed.")
    if port not in (None, 80, 443):
        raise ValidationError("Only standard web ports are allowed.")
    try:
        infos = socket.getaddrinfo(
            p.hostname, port or (443 if p.scheme == "https" else 80), proto=socket.IPPROTO_TCP
        )
    except (OSError, UnicodeError):
        raise ValidationError("That address could not be found.")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:  # blocks localhost, LAN, link-local, cloud metadata
            raise ValidationError("That address is not allowed.")
    return raw, p


def host_allowed(host):
    host = host.lower()
    return any(host == d or host.endswith("." + d) for d in config.ALLOWED_DOMAINS)


def is_direct(path):
    return posixpath.splitext(path.lower())[1] in config.DIRECT_EXTS


def safe_open(url, method="GET", stream=False, max_redirects=5):
    """HTTP request that re-validates every redirect hop."""
    for _ in range(max_redirects + 1):
        validate_url(url)
        try:
            r = requests.request(
                method,
                url,
                stream=stream,
                allow_redirects=False,
                timeout=(5, 20),
                headers={"User-Agent": "Cutavero/1.0"},
            )
        except requests.RequestException:
            raise ValidationError("Could not reach that server.")
        if r.status_code in (301, 302, 303, 307, 308):
            loc = r.headers.get("Location")
            r.close()
            if not loc:
                raise ValidationError("The server sent a bad redirect.")
            url = urljoin(url, loc)
            continue
        return r
    raise ValidationError("Too many redirects.")
