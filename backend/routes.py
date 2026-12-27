"""JSON API."""

import re
import time
import threading
from collections import defaultdict, deque
from pathlib import Path

from flask import Blueprint, jsonify, request, send_file, g

import config

from .accounts import limits, consume, record_activity
from . import cleanup, downloader, jobs
from .download_tokens import create_download_token
from .extractor import analyze
from .validators import ValidationError, validate_url, is_direct, host_allowed
from .detector import detect_platform
from .capabilities import PLATFORM_CAPABILITIES

api = Blueprint("api", __name__, url_prefix="/api")
_hits = defaultdict(deque)
_hit_lock = threading.Lock()


def _limited(bucket, limit):
    now = time.monotonic()
    # One limit for everyone and one per account. Forwarded IPs can be faked, so they are ignored.
    keys = [(bucket, "global"), (bucket, g.user["id"])]
    per_user = 10 if bucket == "analyze" else 5
    with _hit_lock:
        for k in list(_hits):
            q = _hits[k]
            while q and now - q[0] >= config.RATE_WINDOW_SEC:
                q.popleft()
            if not q:
                del _hits[k]
        if any(len(_hits.get(k, ())) >= cap for k, cap in zip(keys, (limit, per_user))):
            return True
        for k in keys:
            _hits[k].append(now)
    return False


def _err(msg, code=400):
    return jsonify(error=msg), code


# Detect platform
@api.post("/detect")
def detect_route():

    if _limited("analyze", config.RATE_LIMIT_ANALYZE):
        return _err("Too many requests. Wait a minute and try again.", 429)

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _err("Invalid request.")
    url = data.get("url")

    try:
        raw, parsed = validate_url(url)
        platform = detect_platform(raw)

        if not platform:
            return _err("This platform is not recognized.", 422)

        capabilities = PLATFORM_CAPABILITIES[platform["id"]]

        return jsonify(
            {
                "recognized": True,
                "platform": platform,
                "capabilities": capabilities,
            }
        )

    except ValidationError as e:
        return _err(str(e))


# Analyze video
@api.post("/analyze")
def analyze_route():

    if _limited("analyze", config.RATE_LIMIT_ANALYZE):
        return _err("Too many requests. Wait a minute and try again.", 429)

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _err("Invalid request.")
    url = data.get("url")

    try:
        raw, parsed = validate_url(url)
        if is_direct(parsed.path) and g.user["role"] != "admin":
            return _err("Direct file links are currently admin-only.", 403)
        if not is_direct(parsed.path) and not host_allowed(parsed.hostname):
            return _err("This site is not supported.", 422)
        return jsonify(analyze(raw))

    except ValidationError as e:
        return _err(str(e))

    except Exception:
        return _err("Something went wrong while analyzing that link.", 500)


# Runs in the background so it can be cancelled.
@api.post("/analyze/start")
def analyze_start():
    if _limited("analyze", config.RATE_LIMIT_ANALYZE):
        return _err("Too many requests. Wait a minute and try again.", 429)
    data = request.get_json(silent=True)
    url = data.get('url') if isinstance(data, dict) else None
    if not isinstance(url, str) or not url.strip() or len(url) > 2048:
        return _err("Enter a valid video link.")
    cleanup.run()
    try:
        job_id = jobs.create(g.user['id'], 0, admin=g.user['role'] == 'admin')
    except jobs.JobLimitError as exc:
        return _err(str(exc), 429)
    from .media_process import start

    try:
        record_activity(
            job_id,
            g.user['id'],
            'analyze',
            details=(detect_platform(url) or {}).get('name', 'Video analysis'),
        )
        start(job_id, 'analyze', dict(url=url, admin=g.user['role'] == 'admin'))
    except Exception:
        jobs.update(job_id, status='error', message='Could not start analysis.')
        return _err('Could not start analysis.', 500)
    return jsonify(job_id=job_id)


# Start full or trimmed download
@api.post("/download")
def download_route():

    if _limited("download", config.RATE_LIMIT_JOBS):
        return _err("Too many downloads. Wait a minute and try again.", 429)

    data = request.get_json(silent=True) or {}

    if not isinstance(data, dict):
        return _err("Invalid request.")

    mode = data.get("mode")
    quality = str(data.get("quality", ""))
    url = data.get("url")

    trim = None
    trim_data = data.get("trim")

    if mode not in ("video", "audio"):
        return _err("Choose a format.")

    if mode == "audio" and quality not in ("m4a", "mp3"):
        return _err("Choose an audio format.")

    if (
        mode == "video"
        and quality != "original"
        and not (quality.isdigit() and len(quality) <= 4 and 144 <= int(quality) <= 4320)
    ):
        return _err("Choose a quality.")

    if mode == "video" and quality != "original" and int(quality) > limits(g.user)[1]:
        return _err("Quality exceeds your membership limit.", 403)
    if mode == "video" and quality == "original" and g.user["role"] != "admin":
        return _err("Choose a resolution within your plan.", 403)

    # Validate trimming timestamps
    if trim_data is not None:

        if not isinstance(trim_data, dict):
            return _err("Invalid trimming selection.")

        start = trim_data.get("start")
        end = trim_data.get("end")

        if type(start) is not int or type(end) is not int:
            return _err("Invalid timestamps.")

        if start < 0 or end <= start:
            return _err("End time must be greater than start time.")

        if end > config.MAX_DURATION_SEC:
            return _err("The selected timestamps exceed the duration limit.")

        trim = (start, end)

    try:
        _, parsed = validate_url(url)
        if is_direct(parsed.path) and g.user["role"] != "admin":
            return _err("Direct file downloads are currently admin-only.", 403)
        if not is_direct(parsed.path) and not host_allowed(parsed.hostname):
            return _err("This site is not supported.", 422)

    except ValidationError as e:
        return _err(str(e))

    cleanup.run()
    try:
        job_id = jobs.create(g.user["id"], limits(g.user)[0], admin=g.user["role"] == "admin")

    except jobs.JobLimitError as e:
        return _err(str(e), 429)

    try:
        if not consume(g.user):
            jobs.update(job_id, status="error", message="Daily job limit reached.")
            return _err("Daily job limit reached.", 429)
        title = data.get('history_name')
        title = title[:240] if isinstance(title, str) else ''
        detail = (
            (detect_platform(url) or {}).get('name', 'Media')
            + ' · '
            + (
                quality.upper()
                if mode == 'audio'
                else 'Original quality' if quality == 'original' else quality + 'p'
            )
        )
        if trim:
            detail += f' · Clip {trim[0]}–{trim[1]}s'
        record_activity(
            job_id,
            g.user['id'],
            'trim' if trim else ('audio' if mode == 'audio' else 'download'),
            name=title,
            details=detail,
        )
        downloader.start(job_id, url, mode, quality, trim)
    except Exception:
        jobs.update(job_id, status="error", message="Could not start download.")
        return _err("Could not start download.", 500)

    return jsonify(job_id=job_id)


# Validate job ID
def _job_or_none(job_id):

    if re.fullmatch(r"[0-9a-f]{32}", job_id):
        job = jobs.get(job_id)
        return job if job and job["owner"] == g.user["id"] else None

    return None


# Track download or upscale progress
@api.get("/progress/<job_id>")
def progress(job_id):

    job = _job_or_none(job_id)

    if not job:
        return _err("Download not found or expired.", 404)

    return jsonify(
        status=(
            "cancelling"
            if job.get("cancel_requested") and job["status"] in jobs.ACTIVE_STATUSES
            else job["status"]
        ),
        progress=job["progress"],
        message=(
            "Cancelling…"
            if job.get("cancel_requested") and job["status"] in jobs.ACTIVE_STATUSES
            else job["message"]
        ),
        name=job["name"],
        result=job.get("result") if job["status"] == "done" else None,
    )


# Check whether a completed file exists
def _completed_file(job_id):

    job = _job_or_none(job_id)

    if not job or job["status"] != "done" or not job["file"]:
        return None, None

    path = Path(job["file"]).resolve()

    if config.DOWNLOAD_DIR.resolve() not in path.parents or not path.is_file():
        return None, None

    return job, path


# Generate signed download token
@api.post("/file-ticket/<job_id>")
def file_ticket(job_id):

    job, path = _completed_file(job_id)

    if not job:
        return _err("File not available.", 404)

    token = create_download_token(job_id)

    response = jsonify(token=token, url=f"/api/file/{job_id}?token={token}")

    response.headers["Cache-Control"] = "no-store"

    return response


# Serve completed file
@api.get("/file/<job_id>")
def file(job_id):

    job, path = _completed_file(job_id)

    if not job:
        return _err("File not available.", 404)

    response = send_file(path, as_attachment=True, download_name=job["name"], conditional=True)

    response.headers["Cache-Control"] = "private, no-store"
    response.headers["Referrer-Policy"] = "no-referrer"

    return response


# AI restoration
from . import ai_service, ai_trial, upload_cancel
from .ai_limits import POLICIES, MIB, probe, output_dimensions
from .ai_models import MODEL_REVISION
import shutil
import os


@api.get("/upscale/trial")
def trial_status():
    return jsonify(ai_trial.offer(g.user))


@api.post("/upscale/trial/claim")
def claim_trial():
    if _limited("ai-trial-claim", config.RATE_LIMIT_JOBS):
        return _err("Too many requests. Try again in a minute.", 429)
    data = ai_trial.offer(g.user, redeem=True)
    if data['state'] not in ('claimed', 'used'):
        return jsonify(error="This gift is no longer available.", **data), 403
    return jsonify(data)


@api.get("/upscale/status")
def upscale_status():
    key = ai_service.tier(g.user)
    return jsonify(
        enabled=key is not None,
        tier=key,
        policy=POLICIES.get(key),
        remaining=ai_service.remaining(g.user, key) if key else 0,
        job_id=ai_service.current(g.user["id"]),
        members_enabled=os.environ.get('VIDEOGRAB_AI_MEMBERS_ENABLED') == '1',
        model_revision=MODEL_REVISION,
    )


@api.post("/upscale")
def upscale_route():
    key = ai_service.tier(g.user)
    if not key:
        return _err("AI enhancement requires an active eligible membership and enabled access.", 403)
    policy = POLICIES[key]
    max_input = policy['upload_mib'] * MIB
    if _limited("download", config.RATE_LIMIT_JOBS):
        return _err("Too many requests. Wait a minute and try again.", 429)
    if ai_service.remaining(g.user, key) == 0:
        return _err(
            (
                "Your one-time AI gift has been used or expired."
                if key == 'trial'
                else "Daily AI or processing allowance reached. Resets at midnight UTC."
            ),
            429,
        )
    if ai_service.current(g.user["id"]):
        return _err("You already have an active AI job.", 429)
    if request.content_length is None or request.content_length > max_input + MIB:
        return _err(f"Maximum AI upload is {policy['upload_mib']} MiB.", 413)
    request.max_content_length = max_input + MIB
    upload_key = request.args.get('request_id')
    owner = g.user['id']
    if upload_key is not None:
        if not upload_cancel.valid(upload_key):
            return _err('Invalid upload request.')
        if not upload_cancel.register(owner, upload_key):
            return _err('Upload cancelled or already submitted.', 409)
    upload = request.files.get("video")
    mode = request.form.get("mode")
    target = request.form.get("target")
    if (
        not upload
        or Path(upload.filename or "").suffix.lower() not in config.UPLOAD_EXTS
        or mode not in ("fast", "quality")
        or target not in ("restore", "480", "720", "1080", "1440", "2160")
    ):
        return _err("Choose a supported video, AI mode and target resolution.")
    if target != 'restore' and int(target) > policy['target']:
        return _err("Output resolution exceeds your membership limit.", 403)
    if upload_cancel.cancelled(owner, upload_key):
        return _err('Upload cancelled.', 409)
    cleanup.run()
    try:
        job_id = jobs.create(
            g.user["id"], max(policy['upload_mib'], policy['output_mib']) + 100, admin=key == 'admin'
        )
    except jobs.JobLimitError as e:
        return _err(str(e), 429)
    if not ai_service.reserve(job_id, g.user["id"]):
        jobs.update(job_id, status="error", message="AI worker busy.")
        return _err("AI worker busy. Only one AI job is allowed.", 429)
    root = config.DOWNLOAD_DIR / job_id
    started = False
    try:
        if not upload_cancel.attach(owner, upload_key, job_id):
            jobs.request_cancel(job_id, owner)
            return _err('Upload cancelled.', 409)
        root.mkdir(mode=0o700)
        count = 0
        with (root / "input.video").open("xb") as dest:
            while chunk := upload.stream.read(MIB):
                if upload_cancel.cancelled(owner, upload_key) or jobs.cancellation_requested(job_id):
                    return _err('Upload cancelled.', 409)
                count += len(chunk)
                if count > max_input:
                    return _err("Upload exceeds your AI file limit.", 413)
                dest.write(chunk)
        if not count:
            return _err("Empty video.")
        try:
            w, h, *_ = probe(root / "input.video", policy)
            output_dimensions(w, h, target, policy)
        except ValueError as e:
            message = str(e)
            return _err(
                message
                if message.startswith(('Choose ', 'Only ', 'HDR ', 'Export ', 'Use a clip', 'Output '))
                else 'Invalid or unsupported video metadata.'
            )
        except Exception:
            return _err("Unable to inspect video. Choose a supported local video file.")
        if upload_cancel.cancelled(owner, upload_key) or jobs.cancellation_requested(job_id):
            return _err('Upload cancelled.', 409)
        if not ai_service.claim(g.user, key):
            return _err("AI access or allowance changed. Refresh your account status.", 429)
        record_activity(
            job_id,
            g.user["id"],
            "upscale",
            name=Path((upload.filename or "Video").replace("\\", "/")).name,
            details=("Fast AI" if mode == "fast" else "High-quality AI")
            + " · "
            + ("Restore quality" if target == "restore" else target + "p"),
        )
        threading.Thread(target=ai_service.run, args=(job_id, root, mode, target, key), daemon=True).start()
        started = True
        return jsonify(job_id=job_id)
    except Exception:
        return _err("Could not start AI enhancement. Check the upload.", 400)
    finally:
        if not started:
            shutil.rmtree(root, ignore_errors=True)
            ai_service.release(job_id)
            if upload_cancel.cancelled(owner, upload_key) or jobs.cancellation_requested(job_id):
                jobs.update(job_id, status="cancelled", message="AI enhancement cancelled.")
            elif not jobs.update(job_id, status="error", message="Could not start AI enhancement."):
                jobs.update(job_id, status="cancelled", message="AI enhancement cancelled.")


@api.post("/upscale/cancel/<job_id>")
def cancel_upscale(job_id):
    if not _job_or_none(job_id) or not ai_service.cancel(job_id, g.user["id"]):
        return _err("Active AI job not found.", 404)
    return jsonify(message="Cancellation requested."), 202


@api.post("/cancel/<job_id>")
def cancel_job(job_id):
    job = _job_or_none(job_id)
    if not job:
        return _err("Job not found.", 404)
    if job['status'] in ('done', 'error', 'cancelled'):
        return jsonify(status=job['status'])
    if not jobs.request_cancel(job_id, g.user['id']):
        # It finished first. The client will see that on its next poll.
        return jsonify(status=jobs.get(job_id)['status'])
    ai_service.cancel(job_id, g.user['id'])
    return jsonify(status='cancelling'), 202


@api.post("/upscale/request-cancel/<key>")
def cancel_upload(key):
    if not upload_cancel.valid(key):
        return _err('Invalid upload request.')
    # Stops clients from filling the registry with random keys.
    if _limited('upload-cancel', config.RATE_LIMIT_JOBS):
        return _err('Too many cancellation requests. Try again shortly.', 429)
    try:
        job_id = upload_cancel.mark(g.user['id'], key)
    except RuntimeError:
        return _err('Cancellation service busy. Try again.', 429)
    if job_id:
        jobs.request_cancel(job_id, g.user['id'])
        ai_service.cancel(job_id, g.user['id'])
    return jsonify(status='cancelling', job_id=job_id), 202
