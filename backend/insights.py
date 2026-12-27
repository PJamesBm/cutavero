"""Admin reports and support tickets. Payment figures come from the sandbox."""

import time
from datetime import datetime, timedelta, timezone


def init(c):
    c.execute('''CREATE TABLE IF NOT EXISTS support_tickets(
        id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id),
        category TEXT NOT NULL, subject TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
        created INTEGER NOT NULL, updated INTEGER NOT NULL)''')
    c.execute('''CREATE TABLE IF NOT EXISTS support_messages(
        id INTEGER PRIMARY KEY, ticket_id INTEGER NOT NULL REFERENCES support_tickets(id),
        author_role TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL)''')
    c.execute('CREATE INDEX IF NOT EXISTS vg_support_uid ON support_tickets(uid,updated)')
    c.execute('CREATE INDEX IF NOT EXISTS vg_support_messages ON support_messages(ticket_id,id)')
    c.execute('CREATE INDEX IF NOT EXISTS vg_activity_created ON activity(created_at)')
    c.execute('CREATE INDEX IF NOT EXISTS vg_orders_created ON sandbox_orders(created)')


def summary(c, now=None):
    now = int(time.time()) if now is None else now
    today = datetime.fromtimestamp(now, timezone.utc).date()
    days = [(today - timedelta(days=i)).isoformat() for i in reversed(range(7))]
    counts = {
        r[0]: r[1] for r in c.execute("SELECT status,COUNT(*) FROM users WHERE role='user' GROUP BY status")
    }
    plans = {
        r[0]: r[1]
        for r in c.execute(
            "SELECT CASE WHEN plan_expires IS NOT NULL AND plan_expires<=? THEN 'free' ELSE plan END,COUNT(*) FROM users WHERE role='user' AND status='approved' GROUP BY 1",
            (now,),
        )
    }
    usage = dict(
        c.execute(
            'SELECT day,SUM(count) FROM usage WHERE day BETWEEN ? AND ? GROUP BY day', (days[0], days[-1])
        ).fetchall()
    )
    activity = dict(c.execute('SELECT status,COUNT(*) FROM activity GROUP BY status').fetchall())
    return {
        'accounts': counts,
        'approved_plans': plans,
        'usage': [{'day': d, 'jobs': usage.get(d, 0)} for d in days],
        'retained_activity': activity,
        'pending_memberships': c.execute(
            "SELECT COUNT(*) FROM upgrade_requests WHERE status='pending'"
        ).fetchone()[0],
        'open_tickets': c.execute("SELECT COUNT(*) FROM support_tickets WHERE status='open'").fetchone()[0],
    }


def transactions(c, days=30, status='all', plan='all', page=1, now=None):
    if (
        days not in (7, 30, 90)
        or status not in ('all', 'pending', 'simulated_paid', 'cancelled', 'expired')
        or plan not in ('all', 'plus', 'pro')
        or not 1 <= page <= 10000
    ):
        raise ValueError('Invalid transaction filter.')
    now = int(time.time()) if now is None else now
    start = now - days * 86400
    # No live payment integration exists. Expired pending orders are classified at read time.
    base = "SELECT o.id,o.plan,o.amount,o.currency,CASE WHEN o.status='pending' AND o.expires<=? THEN 'expired' ELSE o.status END status,o.created,o.settled,u.email FROM sandbox_orders o JOIN users u ON u.id=o.uid WHERE o.created>=? AND o.created<=?"
    args = [now, start, now]
    where = []
    if status != 'all':
        where.append('status=?')
        args.append(status)
    if plan != 'all':
        where.append('plan=?')
        args.append(plan)
    query = 'SELECT * FROM (' + base + ')' + (' WHERE ' + ' AND '.join(where) if where else '')
    total, paid, value = c.execute(
        "SELECT COUNT(*),COALESCE(SUM(status='simulated_paid'),0),COALESCE(SUM(CASE WHEN status='simulated_paid' THEN amount ELSE 0 END),0) FROM ("
        + query
        + ')',
        args,
    ).fetchone()
    rows = c.execute(
        query + ' ORDER BY created DESC,id DESC LIMIT 50 OFFSET ?', args + [50 * (page - 1)]
    ).fetchall()
    return {
        'total': total,
        'simulated_paid': paid,
        'simulated_value_minor': value,
        'currency': 'PHP',
        'page': page,
        'page_size': 50,
        'orders': [dict(r) for r in rows],
    }


def clean(value, low, high):
    if not isinstance(value, str) or not low <= len(value.strip()) <= high or '\x00' in value:
        raise ValueError(f'Enter text of {low}–{high} characters.')
    return value.strip()


def create_ticket(c, uid, category, subject, body, now=None):
    if category not in ('account', 'membership', 'technical', 'feedback', 'other'):
        raise ValueError('Invalid category.')
    subject = clean(subject, 3, 100)
    body = clean(body, 10, 2000)
    now = int(time.time()) if now is None else now
    if (
        c.execute(
            'SELECT COUNT(*) FROM support_tickets WHERE uid=? AND created>?', (uid, now - 86400)
        ).fetchone()[0]
        >= 5
    ):
        raise ValueError('Daily ticket limit reached.')
    if (
        c.execute("SELECT COUNT(*) FROM support_tickets WHERE uid=? AND status='open'", (uid,)).fetchone()[0]
        >= 10
    ):
        raise ValueError('Resolve an open ticket first.')
    tid = c.execute(
        'INSERT INTO support_tickets(uid,category,subject,created,updated) VALUES(?,?,?,?,?)',
        (uid, category, subject, now, now),
    ).lastrowid
    c.execute(
        'INSERT INTO support_messages(ticket_id,author_role,body,created) VALUES(?,?,?,?)',
        (tid, 'user', body, now),
    )
    c.execute(
        "INSERT INTO notifications(uid,message) SELECT id,'New support ticket #' || ? FROM users WHERE role='admin'",
        (tid,),
    )
    return tid


def ticket_list(c, uid, admin=False, page=1):
    if not 1 <= page <= 10000:
        raise ValueError('Invalid page.')
    where = '' if admin else ' WHERE t.uid=?'
    args = [] if admin else [uid]
    # Only admin needs the submitter identity. No ticket message content in the list.
    select = 't.id,t.category,t.subject,t.status,t.created,t.updated' + (',u.email' if admin else '')
    base = ' FROM support_tickets t JOIN users u ON u.id=t.uid' + where
    total = c.execute('SELECT COUNT(*)' + base, args).fetchone()[0]
    rows = c.execute(
        'SELECT '
        + select
        + base
        + " ORDER BY (t.status='open') DESC,t.updated DESC,t.id DESC LIMIT 30 OFFSET ?",
        args + [30 * (page - 1)],
    ).fetchall()
    return {'tickets': [dict(r) for r in rows], 'total': total, 'page': page, 'page_size': 30}


def ticket(c, tid, uid, admin=False):
    row = c.execute('SELECT * FROM support_tickets WHERE id=?', (tid,)).fetchone()
    if not row or (not admin and row['uid'] != uid):
        raise LookupError('Ticket not found.')
    return row


def thread(c, tid, uid, admin=False):
    t = ticket(c, tid, uid, admin)
    return {
        'ticket': {k: t[k] for k in ('id', 'category', 'subject', 'status', 'created', 'updated')},
        'messages': [
            dict(r)
            for r in c.execute(
                'SELECT author_role,body,created FROM support_messages WHERE ticket_id=? ORDER BY id', (tid,)
            )
        ],
    }


def reply(c, tid, uid, admin, body, now=None):
    t = ticket(c, tid, uid, admin)
    if t['status'] != 'open':
        raise ValueError('Ticket is closed.')
    body = clean(body, 1, 2000)
    now = int(time.time()) if now is None else now
    if c.execute('SELECT COUNT(*) FROM support_messages WHERE ticket_id=?', (tid,)).fetchone()[0] >= 100:
        raise ValueError('Thread limit reached. Close this ticket and start another.')
    if (
        not admin
        and c.execute(
            "SELECT COUNT(*) FROM support_messages m JOIN support_tickets t ON t.id=m.ticket_id WHERE t.uid=? AND m.author_role='user' AND m.created>?",
            (uid, now - 86400),
        ).fetchone()[0]
        >= 30
    ):
        raise ValueError('Daily reply limit reached.')
    c.execute(
        'INSERT INTO support_messages(ticket_id,author_role,body,created) VALUES(?,?,?,?)',
        (tid, 'admin' if admin else 'user', body, now),
    )
    c.execute('UPDATE support_tickets SET updated=? WHERE id=?', (now, tid))
    if admin:
        c.execute(
            "INSERT INTO notifications(uid,message) VALUES(?,'Support replied to ticket #' || ?)",
            (t['uid'], tid),
        )
    else:
        c.execute(
            "INSERT INTO notifications(uid,message) SELECT id,'New reply to support ticket #' || ? FROM users WHERE role='admin'",
            (tid,),
        )


def close(c, tid, uid, admin, now=None):
    t = ticket(c, tid, uid, admin)
    if t['status'] == 'closed':
        return
    c.execute(
        "UPDATE support_tickets SET status='closed',updated=? WHERE id=?",
        (int(time.time()) if now is None else now, tid),
    )
    if admin:
        c.execute(
            "INSERT INTO notifications(uid,message) VALUES(?,'Support ticket #' || ? || ' was closed.')",
            (t['uid'], tid),
        )
