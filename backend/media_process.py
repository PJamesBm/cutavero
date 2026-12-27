"""Supervise cancellable media jobs in isolated Linux process groups.
No shell, no client-selected executable. Worker never receives an account token.
"""

import json
import logging
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time

import config
from . import jobs

log = logging.getLogger(__name__)


def start(job_id, kind, payload):
    threading.Thread(target=run, args=(job_id, kind, payload), daemon=True).start()


def _read(path):
    try:
        if path.stat().st_size > 2 * 1024 * 1024:
            return None
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return None


def _terminate(proc):
    if proc is None:
        return
    # Also stops the FFmpeg processes yt-dlp starts.
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    proc.wait()


def run(job_id, kind, payload):
    proc = None
    root = config.DOWNLOAD_DIR / job_id
    success = False
    failure = "Media processing failed. Try again."
    try:
        with tempfile.TemporaryDirectory(prefix="vg-media-") as directory:
            control = Path(directory)
            if jobs.cancellation_requested(job_id):
                return
            (control / 'request.json').write_text(
                json.dumps(dict(kind=kind, job_id=job_id, max_bytes=jobs.max_bytes(job_id), payload=payload))
            )
            jobs.update(
                job_id,
                status='processing',
                progress=1,
                message='Analyzing video…' if kind == 'analyze' else 'Preparing download…',
            )
            proc = subprocess.Popen(
                [sys.executable, '-m', 'backend.media_process', str(control)],
                cwd=str(config.BASE_DIR),
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
            deadline = time.monotonic() + (120 if kind == 'analyze' else 6 * 3600)
            while proc.poll() is None:
                if jobs.cancellation_requested(job_id):
                    return
                if time.monotonic() > deadline:
                    failure = 'Processing exceeded its safety timeout.'
                    return
                state = _read(control / 'progress.json')
                if isinstance(state, dict) and state.get('status') in ('downloading', 'processing', 'queued'):
                    jobs.update(job_id, **state)
                time.sleep(0.2)
            if jobs.cancellation_requested(job_id):
                return
            state = _read(control / 'progress.json')
            if proc.returncode == 0 and isinstance(state, dict) and state.get('status') == 'done':
                success = jobs.update(job_id, **state)
            elif isinstance(state, dict) and state.get('status') == 'error':
                failure = state.get('message') or failure
    except Exception:
        log.exception('Media worker failed for job %s', job_id)
    finally:
        if not success:
            _terminate(proc)
            shutil.rmtree(root, ignore_errors=True)
            if jobs.cancellation_requested(job_id):
                jobs.update(job_id, status='cancelled', message='Cancelled.', file=None, name=None)
            elif not jobs.update(job_id, status='error', message=failure):
                # The user may have cancelled while the error was being written.
                jobs.update(job_id, status='cancelled', message='Cancelled.', file=None, name=None)


def worker(control):
    # Runs in the child process and reports progress back.
    request = json.loads((control / 'request.json').read_text())
    job_id = request['job_id']
    payload = request['payload']
    state = {}

    def update(_job_id, **fields):
        state.update(fields)
        path = control / 'progress.tmp'
        path.write_text(json.dumps(state))
        path.replace(control / 'progress.json')

    jobs.update = update
    jobs.max_bytes = lambda _job_id: request['max_bytes']
    from .validators import ValidationError, validate_url, is_direct, host_allowed

    try:
        if request['kind'] == 'analyze':
            from .extractor import analyze

            raw, parsed = validate_url(payload['url'])
            if is_direct(parsed.path) and not payload['admin']:
                raise ValidationError('Direct file links are currently admin-only.')
            if not is_direct(parsed.path) and not host_allowed(parsed.hostname):
                raise ValidationError('This site is not supported.')
            info = analyze(raw)
            update(job_id, status='done', progress=100, message='Analysis complete.', result=info)
        elif request['kind'] == 'download':
            from .downloader import _run

            _run(job_id, payload['url'], payload['mode'], payload['quality'], payload['trim'])
        else:
            raise ValueError('Unknown worker type')
    except ValidationError as exc:
        update(job_id, status='error', message=str(exc))
    except Exception:
        update(job_id, status='error', message='Media processing failed. Try again.')


if __name__ == '__main__':
    worker(Path(sys.argv[1]))
