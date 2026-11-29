"""In-memory tracking of background download jobs."""
import shutil
import logging
import config
import threading
import time
import uuid

MAX_ACTIVE_JOBS = 2

ACTIVE_STATUSES = {
    "queued",
    "downloading",
    "processing"
}

_jobs = {}
_lock = threading.Lock()


class JobLimitError(Exception):
    pass


def create(owner, max_mb, *, admin=False):
    with _lock:
        active = sum(
            1 for j in _jobs.values()
            if j["status"] in ACTIVE_STATUSES
        )

        if active >= MAX_ACTIVE_JOBS:
            raise JobLimitError("Too many active jobs. Please wait.")

        active_jobs = [j for j in _jobs.values() if j["status"] in ACTIVE_STATUSES]
        if not admin and any(j["owner"] == owner for j in active_jobs):
            raise JobLimitError("You already have an active job. Please wait.")
        # Conservative admission estimate, not a hard disk quota. Account for
        # input, temporary streams and output, including active reservations.
        required = (sum(j["max_mb"] for j in active_jobs) + max_mb) * 3 * 1024 * 1024
        if shutil.disk_usage(config.DOWNLOAD_DIR).free < required + 5 * 1024**3:
            raise JobLimitError("Server storage is low. Try again later.")
        job_id = uuid.uuid4().hex

        _jobs[job_id] = {
            "owner": owner,
            "cancel_requested": False,
            "max_mb": max_mb,
            "status": "queued",
            "progress": 0,
            "message": "Starting...",
            "file": None,
            "name": None,
            "created": time.time(),
            "updated": time.time()
        }

        return job_id


def update(job_id, **fields):
    with _lock:
        job = _jobs.get(job_id)
        if not job or job["status"] not in ACTIVE_STATUSES:
            return False
        if job["cancel_requested"] and fields.get("status") in ("done", "error"):
            return False
        job.update(fields)
        job["updated"] = time.time()
    if fields.get("status") in ("done", "error", "cancelled"):
        try:
            from .accounts import finish_activity
            finish_activity(job_id, fields["status"], job)
        except Exception:
            logging.getLogger(__name__).exception("Unable to record job history")
    return True


def request_cancel(job_id, owner):
    with _lock:
        job = _jobs.get(job_id)
        if not job or job["owner"] != owner:
            return False
        if job["status"] == "cancelled":
            return True
        if job["status"] not in ACTIVE_STATUSES:
            return False
        job["cancel_requested"] = True
        return True


def cancellation_requested(job_id):
    with _lock:
        return bool(_jobs.get(job_id, {}).get("cancel_requested"))


def get(job_id):
    with _lock:
        job = _jobs.get(job_id)
        return dict(job) if job else None


def prune(ttl):
    with _lock:
        now = time.time()

        expired = [
            k for k, j in _jobs.items()
            if j["status"] not in ACTIVE_STATUSES
            and now - j["updated"] > ttl
        ]

        for k in expired:
            del _jobs[k]

def max_bytes(job_id):
    return get(job_id)["max_mb"] * 1024 * 1024
