"""Fake checkout for development. Never touches memberships or real money."""

import secrets
import time

PRICES = {'plus': 9900, 'pro': 24900}  # PHP centavos


def init(c):
    c.execute('''CREATE TABLE IF NOT EXISTS sandbox_orders(
        id TEXT PRIMARY KEY, uid INTEGER NOT NULL, plan TEXT NOT NULL,
        amount INTEGER NOT NULL, currency TEXT NOT NULL CHECK(currency='PHP'),
        status TEXT NOT NULL CHECK(status IN ('pending','simulated_paid','cancelled','expired')),
        created INTEGER NOT NULL, expires INTEGER NOT NULL, settled INTEGER,
        simulated_access_until INTEGER)''')
    c.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS sandbox_one_pending ON sandbox_orders(uid) WHERE status='pending'"
    )
    c.execute('CREATE INDEX IF NOT EXISTS sandbox_orders_uid ON sandbox_orders(uid,created)')


def expire(c, now):
    c.execute("UPDATE sandbox_orders SET status='expired' WHERE status='pending' AND expires<=?", (now,))


def create(c, uid, plan, now=None):
    if not isinstance(plan, str) or plan not in PRICES:
        raise ValueError('Choose Plus or Pro.')
    now = int(time.time()) if now is None else now
    expire(c, now)
    old = c.execute("SELECT * FROM sandbox_orders WHERE uid=? AND status='pending'", (uid,)).fetchone()
    if old:
        if old['plan'] != plan:
            raise ValueError('Cancel the pending test checkout first.')
        return dict(old)
    if (
        c.execute(
            'SELECT COUNT(*) FROM sandbox_orders WHERE uid=? AND created>?', (uid, now - 86400)
        ).fetchone()[0]
        >= 20
    ):
        raise ValueError('Daily test checkout limit reached.')
    oid = secrets.token_hex(16)
    c.execute(
        'INSERT INTO sandbox_orders VALUES(?,?,?,?,?,?,?,?,?,?)',
        (oid, uid, plan, PRICES[plan], 'PHP', 'pending', now, now + 1800, None, None),
    )
    return dict(c.execute('SELECT * FROM sandbox_orders WHERE id=?', (oid,)).fetchone())


def settle(c, uid, oid, action, now=None):
    if action not in ('pay', 'cancel'):
        raise ValueError('Invalid test action.')
    now = int(time.time()) if now is None else now
    expire(c, now)
    row = c.execute('SELECT * FROM sandbox_orders WHERE id=? AND uid=?', (oid, uid)).fetchone()
    if not row:
        raise LookupError('Test order not found.')
    target = 'simulated_paid' if action == 'pay' else 'cancelled'
    if row['status'] == target:
        return dict(row)  # idempotent retries
    if row['status'] != 'pending':
        raise ValueError('This test order is no longer pending.')
    c.execute(
        'UPDATE sandbox_orders SET status=?,settled=?,simulated_access_until=? WHERE id=? AND uid=? AND status=\'pending\'',
        (target, now, now + 30 * 86400 if action == 'pay' else None, oid, uid),
    )
    return dict(c.execute('SELECT * FROM sandbox_orders WHERE id=?', (oid,)).fetchone())
