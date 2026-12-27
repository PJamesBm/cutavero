"""Deletes old temporary download folders."""

import shutil
import time

import config
from . import jobs


def run():
    for d in config.DOWNLOAD_DIR.iterdir():
        j = jobs.get(d.name)
        if j and j["status"] in ("queued", "downloading", "processing"):
            continue
        try:
            if d.is_dir() and time.time() - d.stat().st_mtime > config.JOB_TTL_SEC:
                shutil.rmtree(d, ignore_errors=True)
        except FileNotFoundError:
            pass
    jobs.prune(config.JOB_TTL_SEC)
