"""Runs AI jobs and checks who is allowed to start them."""

import json
import logging
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import threading
import time

import config
from . import jobs, ai_trial
from .accounts import db, needs_verification, expire_memberships, limits, finish_activity
from .ai_limits import POLICIES, MIB

_lock = threading.Lock()
_active = None
log = logging.getLogger(__name__)


def tier(user, c=None):
    if user['status'] != 'approved' or needs_verification(user):
        return None
    if user['role'] == 'admin':
        return 'admin' if os.environ.get('VIDEOGRAB_AI_ADMIN_ENABLED') == '1' else None
    if os.environ.get('VIDEOGRAB_AI_MEMBERS_ENABLED') != '1':
        return None
    if user['plan_expires'] is not None and user['plan_expires'] <= time.time():
        return None
    if user['plan'] in ('plus', 'pro', 'vip'):
        return user['plan']
    if ai_trial.eligible(user):
        if c is not None:
            return 'trial' if ai_trial.has_claim(c, user) else None
        with db() as conn:
            return 'trial' if ai_trial.has_claim(conn, user) else None
    return None


def _schema(c):
    c.execute(
        'CREATE TABLE IF NOT EXISTS ai_daily_usage(uid INTEGER NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(uid,day))'
    )


def remaining(user, key):
    if key == 'admin':
        return None
    if key == 'trial':
        with db() as c:
            return int(ai_trial.available(c, user))
    day = time.strftime('%Y-%m-%d', time.gmtime())
    with db() as c:
        _schema(c)
        row = c.execute(
            'SELECT count FROM ai_daily_usage WHERE uid=? AND day=?', (user['id'], day)
        ).fetchone()
        general = c.execute('SELECT count FROM usage WHERE uid=? AND day=?', (user['id'], day)).fetchone()
    return max(
        0,
        min(
            POLICIES[key]['daily'] - (row['count'] if row else 0),
            limits(user)[2] - (general['count'] if general else 0),
        ),
    )


def claim(user, key):
    # Recheck the plan and charge both daily allowances in one transaction.
    day = time.strftime('%Y-%m-%d', time.gmtime())
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c, user['id'])
        fresh = c.execute('SELECT * FROM users WHERE id=?', (user['id'],)).fetchone()
        if not fresh or tier(fresh, c) != key:
            return False
        if key == 'admin':
            return True
        if key == 'trial':
            return ai_trial.consume(c, fresh)
        _schema(c)
        c.execute('DELETE FROM ai_daily_usage WHERE day<?', (day,))
        row = c.execute(
            'SELECT count FROM ai_daily_usage WHERE uid=? AND day=?', (user['id'], day)
        ).fetchone()
        if row and row['count'] >= POLICIES[key]['daily']:
            return False
        c.execute('INSERT OR IGNORE INTO usage VALUES(?,?,0)', (user['id'], day))
        if not c.execute(
            'UPDATE usage SET count=count+1 WHERE uid=? AND day=? AND count<?',
            (user['id'], day, limits(fresh)[2]),
        ).rowcount:
            return False
        c.execute(
            'INSERT INTO ai_daily_usage VALUES(?,?,1) ON CONFLICT(uid,day) DO UPDATE SET count=count+1',
            (user['id'], day),
        )
        return True


def current(owner):
    with _lock:
        if not _active or _active['owner'] != owner:
            return None
        job = jobs.get(_active['id'])
        return _active['id'] if job and job['status'] in jobs.ACTIVE_STATUSES else None


def reserve(job_id, owner):
    global _active
    with _lock:
        if _active is not None:
            return False
        _active = {'id': job_id, 'owner': owner, 'cancel': threading.Event()}
        return True


def release(job_id):
    global _active
    with _lock:
        if _active and _active['id'] == job_id:
            _active = None


def cancel(job_id, owner):
    with _lock:
        if not _active or _active['id'] != job_id or _active['owner'] != owner:
            return False
        jobs.request_cancel(job_id, owner)
        _active['cancel'].set()
        return True


def temperature():
    # Always read the GPU directly. A stale value is worse than failing the job.
    out = subprocess.check_output(
        ['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'],
        text=True,
        timeout=3,
    )
    values = [int(line.strip()) for line in out.splitlines() if line.strip()]
    if not values or any(not 0 <= value <= 120 for value in values):
        raise RuntimeError('Invalid NVIDIA GPU temperature reading')
    return max(values)


def run(job_id, root, mode, target, key):
    policy = POLICIES[key]
    max_output = policy['output_mib'] * MIB
    max_runtime = policy['runtime']
    disk_cap = (policy['upload_mib'] + 2 * policy['output_mib'] + 100) * MIB
    proc = None
    event = threading.Event()
    failure = 'AI processing failed. Check server logs.'
    success = False
    try:
        with _lock:
            event = _active['cancel']
        if event.is_set() or jobs.cancellation_requested(job_id):
            raise RuntimeError('cancelled')
        try:
            temp = temperature()
        except Exception:
            failure = 'GPU temperature monitoring unavailable. AI job stopped.'
            raise
        if temp >= (80 if os.environ.get("CUTAVERO_LOCAL_TRT_MONITOR") == "1" else 85):
            failure = 'GPU is too warm. Let the laptop cool before trying again.'
            raise RuntimeError('temperature')
        jobs.update(job_id, status='processing', progress=1, message='Starting GPU enhancement…')
        worker = Path(__file__).with_name('ai_worker.py')
        started = time.monotonic()
        next_temp = started
        with (root / 'worker.log').open('wb') as output:
            proc = subprocess.Popen(
                [sys.executable, str(worker), str(root), mode, target, key],
                stdout=output,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
            while proc.poll() is None:
                if event.wait(0.75):
                    failure = 'AI enhancement cancelled.'
                    raise RuntimeError('cancelled')
                now = time.monotonic()
                if now - started > max_runtime:
                    failure = f'AI job exceeded the {max_runtime//60}-minute safety limit.'
                    raise RuntimeError('timeout')
                if now >= next_temp:
                    try:
                        temp = temperature()
                    except Exception:
                        failure = 'GPU temperature monitoring unavailable. AI job stopped.'
                        raise
                    if temp >= 85:
                        failure = 'GPU temperature limit reached. AI job stopped.'
                        raise RuntimeError('temperature')
                    next_temp = now + (1 if os.environ.get("CUTAVERO_LOCAL_TRT_MONITOR") == "1" else 5)
                try:
                    state = json.loads((root / 'ai-progress.json').read_text())
                    msg = state['message'] + (' · GPU warm' if temp >= 80 else '')
                    jobs.update(job_id, progress=min(99, int(state['progress'])), message=msg)
                except (OSError, ValueError, KeyError):
                    pass
                if sum(p.stat().st_size for p in root.iterdir() if p.is_file()) > disk_cap:
                    failure = 'AI job exceeded its temporary storage allowance.'
                    raise RuntimeError('disk limit')
        if event.is_set() or jobs.cancellation_requested(job_id):
            failure = 'AI enhancement cancelled.'
            raise RuntimeError('cancelled')
        if proc.returncode:
            try:
                failure = json.loads((root / 'ai-progress.json').read_text())['message']
            except (OSError, ValueError, KeyError):
                pass
            raise RuntimeError('worker exit')
        final = root / 'enhanced.mp4'
        if not final.is_file() or not 0 < final.stat().st_size <= max_output:
            raise RuntimeError('invalid output')
        if os.environ.get('CUTAVERO_LOCAL_TRT_MONITOR') == '1':
            try:
                with (root / 'worker.log').open('rb') as f:
                    f.seek(max(0, (root / 'worker.log').stat().st_size - 4096))
                    log.warning('Local AI worker: %s', f.read().decode(errors='replace'))
            except OSError:
                pass
        # Keep only the finished file.
        for name in ('input.video', 'silent.mp4', 'ai-progress.json', 'ai-progress.tmp', 'worker.log'):
            (root / name).unlink(missing_ok=True)
        success = jobs.update(
            job_id,
            status='done',
            progress=100,
            message='AI enhancement complete.',
            file=str(final),
            name=f'Cutavero-AI-{mode}.mp4',
        )
        if not success:
            raise RuntimeError('cancelled')
    except Exception:
        log.exception('AI job %s stopped', job_id)
        if proc is not None:
            # Take FFmpeg down with the worker.
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                pass
        if event.is_set() or jobs.cancellation_requested(job_id):
            failure = 'AI enhancement cancelled.'
        # Worker logs stay on the server.
        try:
            with (root / 'worker.log').open('rb') as f:
                f.seek(max(0, (root / 'worker.log').stat().st_size - 4096))
                log.error('AI worker: %s', f.read().decode(errors='replace'))
        except OSError:
            pass
    finally:
        if not success:
            shutil.rmtree(root, ignore_errors=True)
            if event.is_set() or jobs.cancellation_requested(job_id):
                jobs.update(
                    job_id, status='cancelled', message='AI enhancement cancelled.', file=None, name=None
                )
            elif not jobs.update(job_id, status='error', message=failure):
                jobs.update(
                    job_id, status='cancelled', message='AI enhancement cancelled.', file=None, name=None
                )
        release(job_id)
