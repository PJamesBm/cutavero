"""Manual renewal rules. All timestamps are UTC epoch seconds."""

DAY = 86400
RENEWAL_WINDOW = 7 * DAY
TERM = 30 * DAY
OFFERED = ('plus', 'pro')


def migrate(c):
    columns = {r[1] for r in c.execute('PRAGMA table_info(upgrade_requests)')}
    if 'kind' not in columns:
        c.execute("ALTER TABLE upgrade_requests ADD COLUMN kind TEXT NOT NULL DEFAULT 'upgrade'")
    if 'from_expires' not in columns:
        c.execute('ALTER TABLE upgrade_requests ADD COLUMN from_expires INTEGER')
    if 'reminder_for' not in {r[1] for r in c.execute('PRAGMA table_info(users)')}:
        c.execute('ALTER TABLE users ADD COLUMN reminder_for INTEGER')


def renewable(user, now):
    end = user['plan_expires']
    return (
        user['role'] == 'user'
        and user['status'] == 'approved'
        and user['plan'] in OFFERED
        and end is not None
        and 0 < end - now <= RENEWAL_WINDOW
    )


def renewal_end(user, req, now):
    if (
        req['kind'] != 'renewal'
        or not renewable(user, now)
        or req['from_plan'] != user['plan']
        or req['target_plan'] != user['plan']
        or req['from_expires'] != user['plan_expires']
    ):
        raise ValueError(
            'Membership term changed or expired. Reject this request and ask the user to submit a new one.'
        )
    return user['plan_expires'] + TERM


def remind(c, uid, now):
    """Call in a write transaction; at most one reminder per expiry timestamp."""
    u = c.execute('SELECT * FROM users WHERE id=?', (uid,)).fetchone()
    if not u or not renewable(u, now):
        return False
    end = u['plan_expires']
    if u['reminder_for'] == end:
        return False
    c.execute('UPDATE users SET reminder_for=? WHERE id=?', (end, uid))
    c.execute(
        'INSERT INTO notifications(uid,message) VALUES(?,?)',
        (
            uid,
            'Your timed membership expires within 7 days. Open Membership plans to request a manual renewal. No payment is required.',
        ),
    )
    return True
