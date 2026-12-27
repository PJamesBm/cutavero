"""One-time launch gift for free accounts."""

import os
import time
from .accounts import db, expire_memberships, needs_verification

WINDOW = 7 * 24 * 60 * 60


def eligible(user):
    return (
        os.environ.get('VIDEOGRAB_AI_TRIAL_ENABLED') == '1'
        and os.environ.get('VIDEOGRAB_AI_MEMBERS_ENABLED') == '1'
        and user is not None
        and user['role'] == 'user'
        and user['status'] == 'approved'
        and not needs_verification(user)
        and user['plan'] == 'free'
        and (user['plan_expires'] is None or user['plan_expires'] > time.time())
    )


def schema(c):
    c.execute('''CREATE TABLE IF NOT EXISTS ai_launch_gifts (
        uid INTEGER PRIMARY KEY, offered_at INTEGER NOT NULL,
        claimed_at INTEGER, used_at INTEGER)''')


def row(c, uid):
    schema(c)
    return c.execute('SELECT * FROM ai_launch_gifts WHERE uid=?', (uid,)).fetchone()


def state(r, now):
    if not r:
        return dict(state='unavailable', expires_at=None, server_now=now)
    claimed = r['claimed_at']
    expiry = (claimed if claimed is not None else r['offered_at']) + WINDOW
    status = (
        'used'
        if r['used_at'] is not None
        else 'expired' if now >= expiry else 'claimed' if claimed is not None else 'offered'
    )
    return dict(state=status, expires_at=expiry, server_now=now)


def fresh(c, uid):
    expire_memberships(c, uid)
    return c.execute('SELECT * FROM users WHERE id=?', (uid,)).fetchone()


def offer(user, *, redeem=False):
    # Uses the server clock and the signed-in user only.
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        u = fresh(c, user['id'])
        now = int(time.time())
        if not eligible(u):
            return state(None, now)
        schema(c)
        c.execute('INSERT OR IGNORE INTO ai_launch_gifts(uid,offered_at) VALUES(?,?)', (u['id'], now))
        if redeem:
            c.execute(
                '''UPDATE ai_launch_gifts SET claimed_at=? WHERE uid=?
                AND claimed_at IS NULL AND used_at IS NULL AND offered_at+?>?''',
                (now, u['id'], WINDOW, now),
            )
        return state(row(c, u['id']), now)


def has_claim(c, user):
    r = row(c, user['id']) if eligible(user) else None
    return bool(r and r['claimed_at'] is not None)


def available(c, user):
    return eligible(user) and state(row(c, user['id']), int(time.time()))['state'] == 'claimed'


def consume(c, user):
    # The caller already holds a BEGIN IMMEDIATE transaction.
    if not eligible(user):
        return False
    schema(c)
    now = int(time.time())
    return bool(
        c.execute(
            '''UPDATE ai_launch_gifts SET used_at=? WHERE uid=?
        AND claimed_at IS NOT NULL AND used_at IS NULL AND claimed_at+?>?''',
            (now, user['id'], WINDOW, now),
        ).rowcount
    )
