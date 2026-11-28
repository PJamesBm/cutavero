"""Bounded per-account cancellation markers for uploads before job IDs exist."""
import re
import threading
import time

_lock = threading.Lock()
_entries = {}
_TTL = 7200
_CAP = 2048


def valid(key):
    return isinstance(key, str) and re.fullmatch(r'[0-9a-f]{32}', key) is not None


def _prune(now):
    for pair, value in list(_entries.items()):
        if value['expires'] <= now:
            del _entries[pair]


def register(owner, key):
    with _lock:
        now = time.monotonic(); _prune(now)
        pair = (owner, key)
        if pair in _entries or len(_entries) >= _CAP:
            return False
        _entries[pair] = dict(cancelled=False, job_id=None, expires=now+_TTL)
        return True


def mark(owner, key):
    with _lock:
        now = time.monotonic(); _prune(now)
        pair = (owner, key)
        if pair not in _entries:
            if len(_entries) >= _CAP:
                raise RuntimeError('Cancellation registry busy.')
            _entries[pair] = dict(cancelled=True, job_id=None, expires=now+_TTL)
        entry = _entries[pair]
        entry['cancelled'] = True
        return entry['job_id']


def cancelled(owner, key):
    if key is None:
        return False
    with _lock:
        return bool(_entries.get((owner,key), {}).get('cancelled'))


def attach(owner, key, job_id):
    if key is None:
        return True
    with _lock:
        entry = _entries.get((owner,key))
        if not entry or entry['cancelled']:
            return False
        entry['job_id'] = job_id
        return True
