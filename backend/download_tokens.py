import secrets, time, threading
from flask import g

_lock = threading.Lock()
_tickets = {}


def create_download_token(job_id):
    with _lock:
        now = time.time()
        for k in list(_tickets):
            if _tickets[k][2] < now:
                del _tickets[k]
        t = secrets.token_urlsafe(32)
        _tickets[t] = (job_id, g.token, now + 300)
        return t


def verify_download_token(token, job_id):
    with _lock:
        item = _tickets.get(token)
        if item and item[0] == job_id and item[2] >= time.time():
            return item[1]
    return None
