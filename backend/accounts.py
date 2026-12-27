import os, sqlite3, secrets, hashlib, time, re, getpass
import requests
from urllib.parse import urlencode, urlsplit
from datetime import datetime, timedelta, timezone
from contextlib import contextmanager
from pathlib import Path
from flask import Blueprint, request, jsonify, g
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from . import billing_sandbox as sandbox
from . import subscription_terms as terms

api = Blueprint('accounts', __name__, url_prefix='/api')
PH = PasswordHasher(time_cost=2, memory_cost=32768, parallelism=2)
PLANS = {
    'free': (500, 1080, 5, 0),
    'plus': (2000, 1440, 30, 1080),
    'pro': (10000, 4320, 100, 2160),
    'vip': (10000, 4320, 100, 2160),
}
DB = Path(os.getenv('VIDEOGRAB_DB', 'data/accounts.sqlite3'))
SETTINGS_SCHEMA = """
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, seen INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS notifications_uid ON notifications(uid,id);
CREATE TABLE IF NOT EXISTS activity(job_id TEXT PRIMARY KEY, uid INTEGER NOT NULL, kind TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS activity_uid ON activity(uid,created_at);
CREATE TRIGGER IF NOT EXISTS vg_notify_cap AFTER INSERT ON notifications BEGIN
 DELETE FROM notifications WHERE uid=NEW.uid AND id NOT IN (SELECT id FROM notifications WHERE uid=NEW.uid ORDER BY id DESC LIMIT 100);
END;
CREATE TRIGGER IF NOT EXISTS vg_activity_cap AFTER INSERT ON activity BEGIN
 DELETE FROM activity WHERE uid=NEW.uid AND job_id NOT IN (SELECT job_id FROM activity WHERE uid=NEW.uid ORDER BY created_at DESC,rowid DESC LIMIT 100);
END;
CREATE TRIGGER IF NOT EXISTS vg_signup_notify AFTER INSERT ON users WHEN NEW.role='user' BEGIN
 INSERT INTO notifications(uid,message) SELECT id,'New registration is awaiting approval.' FROM users WHERE role='admin';
 INSERT INTO notifications(uid,message) VALUES(NEW.id,'Your account is awaiting administrator approval.');
END;
CREATE TRIGGER IF NOT EXISTS vg_account_notify AFTER UPDATE OF status,plan ON users BEGIN
 INSERT INTO notifications(uid,message) SELECT NEW.id,'Account status changed to '||NEW.status||'.' WHERE OLD.status<>NEW.status;
 INSERT INTO notifications(uid,message) SELECT NEW.id,'Membership changed to '||NEW.plan||'.' WHERE OLD.plan<>NEW.plan;
END;
CREATE TRIGGER IF NOT EXISTS vg_upgrade_notify AFTER INSERT ON upgrade_requests WHEN NEW.status='pending' BEGIN
 INSERT INTO notifications(uid,message) SELECT id,'A new membership upgrade request needs review.' FROM users WHERE role='admin';
 INSERT INTO notifications(uid,message) VALUES(NEW.uid,'Your membership upgrade request is pending.');
END;
CREATE TRIGGER IF NOT EXISTS vg_review_notify AFTER UPDATE OF status ON upgrade_requests WHEN OLD.status<>NEW.status BEGIN
 INSERT INTO notifications(uid,message) VALUES(NEW.uid,'Membership upgrade request: '||NEW.status||'.');
END;
"""


@contextmanager
def db():
    DB.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(DB, timeout=15)
    c.row_factory = sqlite3.Row
    try:
        with c:
            yield c
    finally:
        c.close()


def init():
    with db() as c:
        c.executescript(
            '''CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL, status TEXT NOT NULL, role TEXT NOT NULL, plan TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS usage(uid INTEGER, day TEXT, count INTEGER, PRIMARY KEY(uid,day));
        CREATE TABLE IF NOT EXISTS attempts(bucket TEXT PRIMARY KEY, window INTEGER, count INTEGER);
        CREATE TABLE IF NOT EXISTS upgrade_requests(id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id), from_plan TEXT NOT NULL, target_plan TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, reviewed_at TEXT, reviewed_by INTEGER REFERENCES users(id));
        CREATE UNIQUE INDEX IF NOT EXISTS one_pending_upgrade ON upgrade_requests(uid) WHERE status='pending';
        CREATE TABLE IF NOT EXISTS email_actions(token TEXT PRIMARY KEY, uid INTEGER NOT NULL, purpose TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS mail_attempts(uid INTEGER NOT NULL, created INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS mail_attempts_created ON mail_attempts(created);'''
        )
        c.executescript(SETTINGS_SCHEMA)
        columns = {r['name'] for r in c.execute('PRAGMA table_info(activity)')}
        for column, definition in [
            ('name', "TEXT NOT NULL DEFAULT ''"),
            ('details', "TEXT NOT NULL DEFAULT ''"),
            ('progress', 'INTEGER NOT NULL DEFAULT 0'),
        ]:
            if column not in columns:
                c.execute(f'ALTER TABLE activity ADD COLUMN {column} {definition}')
        if 'email_verified' not in {r['name'] for r in c.execute('PRAGMA table_info(users)')}:
            c.execute('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0')
        if 'plan_expires' not in {r['name'] for r in c.execute('PRAGMA table_info(users)')}:
            c.execute('ALTER TABLE users ADD COLUMN plan_expires INTEGER')
        c.execute(
            '''CREATE TABLE IF NOT EXISTS membership_events(id INTEGER PRIMARY KEY, uid INTEGER NOT NULL, old_plan TEXT NOT NULL, new_plan TEXT NOT NULL, old_expires INTEGER, new_expires INTEGER, reason TEXT NOT NULL, actor INTEGER, created INTEGER NOT NULL)'''
        )
        c.execute('CREATE INDEX IF NOT EXISTS membership_events_uid ON membership_events(uid,id)')
        if 'firebase_uid' not in {r['name'] for r in c.execute('PRAGMA table_info(users)')}:
            c.execute('ALTER TABLE users ADD COLUMN firebase_uid TEXT')
        c.execute(
            'CREATE UNIQUE INDEX IF NOT EXISTS users_firebase_uid ON users(firebase_uid) WHERE firebase_uid IS NOT NULL'
        )
        terms.migrate(c)
        sandbox.init(c)


def change_plan(c, u, plan, expires, reason, actor=None):
    if u['plan'] == plan and u['plan_expires'] == expires:
        return
    c.execute('UPDATE users SET plan=?,plan_expires=? WHERE id=?', (plan, expires, u['id']))
    c.execute(
        'INSERT INTO membership_events(uid,old_plan,new_plan,old_expires,new_expires,reason,actor,created) VALUES(?,?,?,?,?,?,?,?)',
        (u['id'], u['plan'], plan, u['plan_expires'], expires, reason, actor, int(time.time())),
    )
    if reason == 'expired':
        c.execute(
            'INSERT INTO notifications(uid,message) VALUES(?,?)',
            (u['id'], 'Your timed membership expired. Free limits now apply.'),
        )
    elif u['plan'] == plan:
        c.execute(
            'INSERT INTO notifications(uid,message) VALUES(?,?)',
            (u['id'], 'Your membership expiration was updated.'),
        )


def expire_memberships(c, uid=None):
    sql = "SELECT * FROM users WHERE role='user' AND plan_expires IS NOT NULL AND plan_expires<=?"
    args = [int(time.time())]
    if uid is not None:
        sql += ' AND id=?'
        args.append(uid)
    for u in c.execute(sql, args).fetchall():
        change_plan(c, u, 'free', None, 'expired')


def membership_events(c, uid=None):
    if uid is not None:
        return [
            dict(r)
            for r in c.execute(
                'SELECT old_plan,new_plan,old_expires,new_expires,reason,created FROM membership_events WHERE uid=? ORDER BY id DESC LIMIT 20',
                (uid,),
            )
        ]
    return [
        dict(r)
        for r in c.execute(
            'SELECT e.*,u.email FROM membership_events e JOIN users u ON u.id=e.uid ORDER BY e.id DESC LIMIT 100'
        )
    ]


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def lookup(token):
    with db() as c:
        sql = 'SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE s.token=? AND s.expires>?'
        u = c.execute(sql, (digest(token), time.time())).fetchone()
        if u and u['plan_expires'] is not None and u['plan_expires'] <= time.time():
            c.execute('BEGIN IMMEDIATE')
            expire_memberships(c, u['id'])
            u = c.execute(sql, (digest(token), time.time())).fetchone()
        return u


def firebase_enabled():
    return os.getenv('CUTAVERO_FIREBASE_ENABLED', '0') == '1'


def verification_required():
    return firebase_enabled() or os.getenv('EMAIL_VERIFICATION_REQUIRED', '0') == '1'


def needs_verification(u):
    return (
        u['role'] != 'admin'
        and verification_required()
        and (not u['email_verified'] or (firebase_enabled() and not u['firebase_uid']))
    )


def public(u):
    return {
        **{k: u[k] for k in ('id', 'email', 'name', 'status', 'role', 'plan')},
        'email_verified': bool(u['email_verified'])
        and (not firebase_enabled() or u['role'] == 'admin' or bool(u['firebase_uid'])),
        'verification_required': needs_verification(u),
        'plan_expires': u['plan_expires'],
        'firebase_linked': bool(u['firebase_uid']),
    }


def err(s, n=400):
    return jsonify(error=s), n


def limited(bucket, maximum):
    now = int(time.time()) // 60
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        c.execute('DELETE FROM attempts WHERE window<?', (now - 1,))
        c.execute(
            'INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window',
            (bucket, now),
        )
        return c.execute('SELECT count FROM attempts WHERE bucket=?', (bucket,)).fetchone()[0] > maximum


def credentials(d):
    email = d.get('email', '')
    password = d.get('password', '')
    if not isinstance(email, str) or not isinstance(password, str):
        raise ValueError('Invalid credentials.')
    email = email.strip().lower()
    if (
        len(email) > 254
        or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email)
        or not 12 <= len(password) <= 128
    ):
        raise ValueError('Enter a valid email and a password of 12–128 characters.')
    return email, password


@api.post('/auth/signup')
def signup():
    if firebase_enabled():
        return err('Register using the verified sign-in form.', 403)
    if limited('signup', 5):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return err('Invalid request.')
    try:
        email, pw = credentials(d)
        name = d.get('name', '')
        if not isinstance(name, str) or not 2 <= len(name.strip()) <= 60 or pw != d.get('confirm'):
            raise ValueError('Check your name and password confirmation.')
        with db() as c:
            c.execute(
                'INSERT INTO users(email,name,password,status,role,plan) VALUES(?,?,?,?,?,?)',
                (email, name.strip(), PH.hash(pw), 'pending', 'user', 'free'),
            )
    except ValueError as e:
        return err(str(e))
    except sqlite3.IntegrityError:
        return err('Unable to register this account.', 409)
    if mail_configured():
        with db() as c:
            u = c.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
        issue_email(u, 'verify')
    return (
        jsonify(
            message='Account created. Log in to check approval. If email delivery is enabled, check your inbox or request a verification link.'
        ),
        201,
    )


@api.post('/auth/login')
def login():
    if limited('login', 15):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return err('Invalid request.')
    try:
        email, pw = credentials(d)
    except ValueError:
        return err('Invalid credentials.', 401)
    with db() as c:
        u = c.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
        try:
            valid = PH.verify(u['password'] if u else DUMMY, pw)
        except VerificationError:
            valid = False
        if (
            not valid
            or not u
            or u['status'] == 'suspended'
            or (firebase_enabled() and u['role'] != 'admin')
            or u['firebase_uid']
        ):
            return err('Invalid credentials or account unavailable.', 401)
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c, u['id'])
        fresh = c.execute('SELECT * FROM users WHERE id=?', (u['id'],)).fetchone()
        if (
            not fresh
            or fresh['password'] != u['password']
            or fresh['status'] == 'suspended'
            or fresh['firebase_uid']
            or (firebase_enabled() and fresh['role'] != 'admin')
        ):
            return err('Invalid credentials or account unavailable.', 401)
        u = fresh
        token = secrets.token_urlsafe(32)
        c.execute('DELETE FROM sessions WHERE expires<=?', (time.time(),))
        c.execute('INSERT INTO sessions VALUES(?,?,?)', (digest(token), u['id'], int(time.time()) + 86400))
    return jsonify(token=token, user=public(u))


DUMMY = PH.hash(secrets.token_hex(32))


@api.get('/auth/me')
def me():
    return jsonify(user=public(g.user))


@api.post('/auth/logout')
def logout():
    with db() as c:
        c.execute('DELETE FROM sessions WHERE token=?', (digest(g.token),))
    return jsonify(ok=True)


@api.get('/admin/users')
def users():
    if g.user['role'] != 'admin':
        return err('Forbidden.', 403)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c)
        return jsonify(
            users=[public(u) for u in c.execute('SELECT * FROM users ORDER BY id DESC LIMIT 500')],
            membership_events=membership_events(c),
        )


@api.post('/admin/users/<int:uid>')
def manage(uid):
    if g.user['role'] != 'admin':
        return err('Forbidden.', 403)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return err('Invalid request.')
    status = d.get('status')
    plan = d.get('plan')
    if status not in ('pending', 'approved', 'rejected', 'suspended') or plan not in PLANS:
        return err('Invalid status or plan.')
    duration = d.get('duration', 'keep')
    if duration not in ('keep', 'permanent', '7', '30', '90'):
        return err('Invalid membership duration.')
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c, uid)
        u = c.execute("SELECT * FROM users WHERE id=? AND role='user'", (uid,)).fetchone()
        if not u:
            return err('User not found.', 404)
        if plan == 'free' or duration == 'permanent':
            expires = None
        elif duration == 'keep':
            if plan != u['plan']:
                expires = None
            else:
                expires = u['plan_expires']
        else:
            expires = int(time.time()) + int(duration) * 86400
        change_plan(c, u, plan, expires, 'admin assignment', g.user['id'])
        c.execute('UPDATE users SET status=? WHERE id=?', (status, uid))
        if status == 'suspended':
            c.execute('DELETE FROM sessions WHERE uid=?', (uid,))
    return jsonify(ok=True)


def limits(u):
    return PLANS['vip' if u['role'] == 'admin' else u['plan']]


@api.get('/auth/usage')
def usage():
    # Always the signed-in user, never an ID from the request.
    u = g.user
    now = datetime.now(timezone.utc)
    day = now.date().isoformat()
    resets = datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), tzinfo=timezone.utc)
    size, height, daily, target = limits(u)
    unlimited = u['role'] == 'admin'
    with db() as c:
        row = c.execute('SELECT count FROM usage WHERE uid=? AND day=?', (u['id'], day)).fetchone()
        events = membership_events(c, u['id'])
    used = None if unlimited else (row['count'] if row else 0)
    return jsonify(
        user=public(u),
        usage={
            'day': day,
            'resets_at': resets.isoformat(),
            'used': used,
            'daily_limit': None if unlimited else daily,
            'remaining': None if unlimited else max(0, daily - used),
            'file_limit_mib': size,
            'video_height': height,
            'upscale_height': target,
        },
        membership_events=events,
    )


def consume(u):
    if u['role'] == 'admin':
        return True
    day = time.strftime('%Y-%m-%d', time.gmtime())
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c, u['id'])
        fresh = c.execute('SELECT * FROM users WHERE id=?', (u['id'],)).fetchone()
        if (
            not fresh
            or fresh['status'] != 'approved'
            or needs_verification(fresh)
            or fresh['plan'] != u['plan']
            or fresh['plan_expires'] != u['plan_expires']
        ):
            return False
        c.execute('INSERT OR IGNORE INTO usage VALUES(?,?,0)', (u['id'], day))
        return bool(
            c.execute(
                'UPDATE usage SET count=count+1 WHERE uid=? AND day=? AND count<?',
                (u['id'], day, limits(u)[2]),
            ).rowcount
        )


# Membership requests
UPGRADE_RANK = {'free': 0, 'plus': 1, 'pro': 2, 'vip': 3}
OFFERED_PLANS = ('plus', 'pro')


def utc_stamp():
    return datetime.now(timezone.utc).isoformat()


@api.get('/auth/upgrades')
def my_upgrades():
    with db() as c:
        rows = c.execute(
            'SELECT id,from_plan,target_plan,status,created_at,reviewed_at,kind,from_expires FROM upgrade_requests WHERE uid=? ORDER BY id DESC LIMIT 20',
            (g.user['id'],),
        )
        return jsonify(requests=[dict(r) for r in rows])


@api.post('/auth/upgrades')
def request_upgrade():
    # Paid plans are coming soon. Existing requests and admin assignments remain available.
    if os.getenv("VIDEOGRAB_MEMBERSHIP_REQUESTS_ENABLED", "0") != "1":
        return err("Plus and Pro membership requests are coming soon. Contact the administrator.", 403)
    d = request.get_json(silent=True)
    if not isinstance(d, dict) or d.get('plan') not in OFFERED_PLANS:
        return err('Choose Plus or Pro.')
    target = d['plan']
    kind = d.get('kind', 'upgrade')
    if kind not in ('upgrade', 'renewal'):
        return err('Invalid request type.')
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c, g.user['id'])
        u = c.execute('SELECT * FROM users WHERE id=?', (g.user['id'],)).fetchone()
        if not u or u['status'] != 'approved' or u['role'] != 'user' or needs_verification(u):
            return err('Not eligible for a membership request.', 403)
        if kind == 'renewal':
            if target != u['plan'] or not terms.renewable(u, int(time.time())):
                return err(
                    'Renewal is available for timed Plus or Pro memberships during their final 7 days.', 409
                )
        elif UPGRADE_RANK[target] <= UPGRADE_RANK[u['plan']]:
            return err('Choose a higher membership.')
        if c.execute(
            "SELECT 1 FROM upgrade_requests WHERE uid=? AND status='pending'", (u['id'],)
        ).fetchone():
            return err('You already have a pending request.', 409)
        # Limit repeat requests, including after a rejection.
        if (
            c.execute(
                'SELECT COUNT(*) FROM upgrade_requests WHERE uid=? AND created_at>=?',
                (u['id'], (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()),
            ).fetchone()[0]
            >= 5
        ):
            return err('Daily upgrade request limit reached.', 429)
        c.execute(
            'INSERT INTO upgrade_requests(uid,from_plan,target_plan,status,created_at,kind,from_expires) VALUES(?,?,?,?,?,?,?)',
            (u['id'], u['plan'], target, 'pending', utc_stamp(), kind, u['plan_expires']),
        )
    return jsonify(ok=True), 201


@api.post('/auth/upgrades/<int:rid>/cancel')
def cancel_upgrade(rid):
    with db() as c:
        r = c.execute(
            "UPDATE upgrade_requests SET status='cancelled',reviewed_at=? WHERE id=? AND uid=? AND status='pending'",
            (utc_stamp(), rid, g.user['id']),
        )
        if not r.rowcount:
            return err('Pending request not found.', 404)
    return jsonify(ok=True)


@api.get('/admin/upgrades')
def admin_upgrades():
    if g.user['role'] != 'admin':
        return err('Forbidden.', 403)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c)
        rows = c.execute(
            "SELECT r.*,u.name,u.email,u.plan AS current_plan,u.status AS account_status FROM upgrade_requests r JOIN users u ON u.id=r.uid ORDER BY (r.status='pending') DESC,r.id DESC LIMIT 200"
        )
        return jsonify(requests=[dict(r) for r in rows])


@api.post('/admin/upgrades/<int:rid>')
def review_upgrade(rid):
    if g.user['role'] != 'admin':
        return err('Forbidden.', 403)
    d = request.get_json(silent=True)
    if not isinstance(d, dict) or d.get('decision') not in ('approved', 'rejected'):
        return err('Choose approve or reject.')
    decision = d['decision']
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        r = c.execute("SELECT * FROM upgrade_requests WHERE id=? AND status='pending'", (rid,)).fetchone()
        if not r:
            return err('Pending request not found.', 404)
        if decision == 'approved':
            expire_memberships(c, r['uid'])
            u = c.execute('SELECT * FROM users WHERE id=?', (r['uid'],)).fetchone()
            if (
                not u
                or u['role'] != 'user'
                or u['status'] != 'approved'
                or needs_verification(u)
                or u['plan'] != r['from_plan']
                or r['target_plan'] not in OFFERED_PLANS
            ):
                return err(
                    'Account or membership changed. Reject this request and ask the user to submit a new one.',
                    409,
                )
            now = int(time.time())
            if r['kind'] == 'renewal':
                try:
                    end = terms.renewal_end(u, r, now)
                except ValueError as e:
                    return err(str(e), 409)
                change_plan(c, u, u['plan'], end, 'approved renewal', g.user['id'])
            else:
                if UPGRADE_RANK[r['target_plan']] <= UPGRADE_RANK[u['plan']]:
                    return err(
                        'Account or membership changed. Reject this request and ask the user to submit a new one.',
                        409,
                    )
                change_plan(c, u, r['target_plan'], now + terms.TERM, 'approved request', g.user['id'])
        c.execute(
            'UPDATE upgrade_requests SET status=?,reviewed_at=?,reviewed_by=? WHERE id=?',
            (decision, utc_stamp(), g.user['id'], rid),
        )
    return jsonify(ok=True)


def create_admin():
    init()
    email = input('Admin email: ')
    pw = getpass.getpass('Admin password (12+ characters): ')
    email, pw = credentials({'email': email, 'password': pw})
    with db() as c:
        c.execute(
            'INSERT INTO users(email,name,password,status,role,plan) VALUES(?,?,?,?,?,?)',
            (email, 'Administrator', PH.hash(pw), 'approved', 'admin', 'vip'),
        )
    print('Admin created.')


# Email goes through the Resend API, because the firewall blocks SMTP.
def mail_configured():
    return bool(
        os.getenv('RESEND_API_KEY') and os.getenv('VIDEOGRAB_MAIL_FROM') and os.getenv('VIDEOGRAB_PUBLIC_URL')
    )


def send_email(u, purpose, token):
    base = os.environ['VIDEOGRAB_PUBLIC_URL'].rstrip('/')
    parsed = urlsplit(base)
    if (
        parsed.scheme != 'https'
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.path
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError('Invalid public URL')
    link = base + '/security.html#' + urlencode({'action': purpose, 'token': token})
    label = 'Verify your email' if purpose == 'verify' else 'Reset your password'
    lifetime = '24 hours' if purpose == 'verify' else '30 minutes'
    response = requests.post(
        'https://api.resend.com/emails',
        headers={'Authorization': 'Bearer ' + os.environ['RESEND_API_KEY']},
        json={
            'from': os.environ['VIDEOGRAB_MAIL_FROM'],
            'to': [u['email']],
            'subject': 'Cutavero — ' + label,
            'text': label
            + ' using this link:\n'
            + link
            + '\n\nExpires in '
            + lifetime
            + '. If you did not request this, ignore this email.',
        },
        timeout=(3, 8),
        allow_redirects=False,
    )
    if not 200 <= response.status_code < 300:
        raise RuntimeError('Email provider rejected request')


def issue_email(u, purpose):
    if (
        not u
        or u['role'] == 'admin'
        or u['status'] == 'suspended'
        or (purpose == 'verify' and u['email_verified'])
    ):
        return False
    now = int(time.time())
    token = secrets.token_urlsafe(32)
    hashed = digest(token)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        c.execute('DELETE FROM email_actions WHERE expires<=?', (now,))
        c.execute('DELETE FROM mail_attempts WHERE created<=?', (now - 86400,))
        if c.execute('SELECT COUNT(*) FROM mail_attempts').fetchone()[0] >= 30:
            return False
        if c.execute('SELECT COUNT(*) FROM mail_attempts WHERE uid=?', (u['id'],)).fetchone()[0] >= 3:
            return False
        if c.execute('SELECT 1 FROM mail_attempts WHERE uid=? AND created>?', (u['id'], now - 60)).fetchone():
            return False
        c.execute('INSERT INTO mail_attempts VALUES(?,?)', (u['id'], now))
        c.execute(
            'INSERT INTO email_actions VALUES(?,?,?,?,?)',
            (hashed, u['id'], purpose, now + (86400 if purpose == 'verify' else 1800), now),
        )
    try:
        send_email(u, purpose, token)
    except (requests.RequestException, ValueError, RuntimeError, KeyError):
        with db() as c:
            c.execute('DELETE FROM email_actions WHERE token=?', (hashed,))
        # Keep addresses, tokens and the provider response out of the logs.
        from flask import current_app

        current_app.logger.warning('Cutavero email delivery failed. Check provider configuration.')
        return False
    return True


@api.post('/auth/email/request')
def email_request():
    if firebase_enabled():
        return err('Use Firebase account recovery on the sign-in page.', 403)
    if not mail_configured():
        return err('Email delivery is not configured. Contact the administrator.', 503)
    if limited('mail-request', 5):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if (
        not isinstance(d, dict)
        or d.get('action') not in ('verify', 'reset')
        or not isinstance(d.get('email'), str)
    ):
        return err('Invalid request.')
    email = d['email'].strip().lower()
    if len(email) > 254 or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
        return err('Enter a valid email.')
    with db() as c:
        u = c.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
    issue_email(u, d['action'])
    return jsonify(
        message='If the account is eligible and email delivery succeeds, a link will arrive in your inbox. Check spam or try again later.'
    )


@api.post('/auth/email/complete')
def email_complete():
    if firebase_enabled():
        return err('Use Firebase account recovery on the sign-in page.', 403)
    if limited('mail-complete', 10):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return err('Invalid request.')
    token, purpose, pw = d.get('token'), d.get('action'), d.get('password')
    if (
        purpose not in ('verify', 'reset')
        or not isinstance(token, str)
        or not re.fullmatch(r'[A-Za-z0-9_-]{43}', token)
        or not isinstance(pw, str)
        or not 12 <= len(pw) <= 128
    ):
        return err('Invalid link or password.')
    if purpose == 'reset' and d.get('confirm') != pw:
        return err('Passwords do not match.')
    hashed = digest(token)
    with db() as c:
        row = c.execute(
            'SELECT u.* FROM users u JOIN email_actions a ON a.uid=u.id WHERE a.token=? AND a.purpose=? AND a.expires>?',
            (hashed, purpose, time.time()),
        ).fetchone()
    if not row or row['role'] == 'admin' or row['status'] == 'suspended':
        return err('Invalid or expired link.')
    if purpose == 'verify':
        try:
            valid = PH.verify(row['password'], pw)
        except VerificationError:
            valid = False
        if not valid:
            return err('Password does not match this account.')
        new_hash = None
    else:
        new_hash = PH.hash(pw)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        fresh = c.execute(
            'SELECT u.* FROM users u JOIN email_actions a ON a.uid=u.id WHERE a.token=? AND a.purpose=? AND a.expires>?',
            (hashed, purpose, time.time()),
        ).fetchone()
        if (
            not fresh
            or fresh['role'] == 'admin'
            or fresh['status'] == 'suspended'
            or fresh['password'] != row['password']
        ):
            return err('Invalid or expired link.')
        if purpose == 'reset':
            c.execute('UPDATE users SET password=?,email_verified=1 WHERE id=?', (new_hash, row['id']))
            c.execute('DELETE FROM sessions WHERE uid=?', (row['id'],))
            c.execute('DELETE FROM email_actions WHERE uid=?', (row['id'],))
        else:
            c.execute('UPDATE users SET email_verified=1 WHERE id=?', (row['id'],))
            c.execute("DELETE FROM email_actions WHERE uid=? AND purpose='verify'", (row['id'],))
    return jsonify(
        message=(
            'Password reset. Log in with your new password.'
            if purpose == 'reset'
            else 'Email verified. Return to Cutavero and refresh your account status.'
        )
    )


# Settings and notifications are available to signed-in users, including pending accounts.
@api.post('/auth/settings/name')
def change_name():
    if limited('name:' + str(g.user['id']), 5):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    name = d.get('name') if isinstance(d, dict) else None
    if (
        not isinstance(name, str)
        or not 2 <= len(name.strip()) <= 60
        or any(ord(ch) < 32 or ord(ch) == 127 for ch in name)
    ):
        return err('Enter a name of 2–60 characters.')
    with db() as c:
        c.execute('UPDATE users SET name=? WHERE id=?', (name.strip(), g.user['id']))
        u = c.execute('SELECT * FROM users WHERE id=?', (g.user['id'],)).fetchone()
    return jsonify(user=public(u))


@api.post('/auth/settings/password')
def change_password():
    if g.user['firebase_uid']:
        return err('Use Firebase account security controls.', 403)
    if limited('password:' + str(g.user['id']), 5):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return err('Invalid request.')
    old, new = d.get('current'), d.get('password')
    if (
        not isinstance(old, str)
        or not isinstance(new, str)
        or not 12 <= len(old) <= 128
        or not 12 <= len(new) <= 128
        or new != d.get('confirm')
        or new == old
    ):
        return err(
            'Enter your current password and a different new password of 12–128 characters, with matching confirmation.'
        )
    try:
        valid = PH.verify(g.user['password'], old)
    except VerificationError:
        valid = False
    if not valid:
        return err('Current password is incorrect.', 403)
    new_hash = PH.hash(new)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        u = c.execute('SELECT * FROM users WHERE id=?', (g.user['id'],)).fetchone()
        session = c.execute(
            'SELECT 1 FROM sessions WHERE token=? AND uid=? AND expires>?',
            (digest(g.token), g.user['id'], time.time()),
        ).fetchone()
        if not u or u['status'] == 'suspended' or u['password'] != g.user['password'] or not session:
            return err('Session changed. Log in again.', 401)
        c.execute('UPDATE users SET password=? WHERE id=?', (new_hash, u['id']))
        c.execute('DELETE FROM sessions WHERE uid=?', (u['id'],))
        c.execute('DELETE FROM email_actions WHERE uid=?', (u['id'],))
        c.execute(
            'INSERT INTO notifications(uid,message) VALUES(?,?)',
            (u['id'], 'Your password was changed. All sessions were signed out.'),
        )
    return jsonify(ok=True)


@api.get('/auth/settings/sessions')
def session_count():
    with db() as c:
        n = c.execute(
            'SELECT COUNT(*) FROM sessions WHERE uid=? AND expires>? AND token<>?',
            (g.user['id'], time.time(), digest(g.token)),
        ).fetchone()[0]
    return jsonify(other_sessions=n)


@api.post('/auth/settings/revoke')
def revoke_sessions():
    if g.user['firebase_uid']:
        return err('Use Firebase account security controls.', 403)
    d = request.get_json(silent=True)
    pw = d.get('current') if isinstance(d, dict) else None
    if limited('revoke:' + str(g.user['id']), 5):
        return err('Try again in a minute.', 429)
    if not isinstance(pw, str) or not 12 <= len(pw) <= 128:
        return err('Enter your current password.')
    try:
        valid = PH.verify(g.user['password'], pw)
    except VerificationError:
        valid = False
    if not valid:
        return err('Current password is incorrect.', 403)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        u = c.execute('SELECT * FROM users WHERE id=?', (g.user['id'],)).fetchone()
        session = c.execute(
            'SELECT 1 FROM sessions WHERE token=? AND uid=? AND expires>?',
            (digest(g.token), g.user['id'], time.time()),
        ).fetchone()
        if not u or u['status'] == 'suspended' or u['password'] != g.user['password'] or not session:
            return err('Session changed. Log in again.', 401)
        n = c.execute('DELETE FROM sessions WHERE uid=? AND token<>?', (u['id'], digest(g.token))).rowcount
    return jsonify(revoked=n)


@api.get('/auth/notifications')
def notifications():
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        expire_memberships(c, g.user['id'])
        terms.remind(c, g.user['id'], int(time.time()))
        rows = c.execute(
            'SELECT id,message,created_at,seen FROM notifications WHERE uid=? ORDER BY id DESC LIMIT 100',
            (g.user['id'],),
        ).fetchall()
    return jsonify(items=[dict(r) for r in rows], unread=sum(not r['seen'] for r in rows))


@api.post('/auth/notifications/read')
def notifications_read():
    d = request.get_json(silent=True)
    upto = d.get('through') if isinstance(d, dict) else None
    if type(upto) is not int or not 0 <= upto <= 9223372036854775807:
        return err('Invalid notification range.')
    with db() as c:
        c.execute('UPDATE notifications SET seen=1 WHERE uid=? AND id<=?', (g.user['id'], upto))
    return jsonify(ok=True)


@api.get('/auth/activity')
def activity():
    from . import jobs
    import config

    limit = 3 if request.args.get('limit') == '3' else 100
    uid = g.user['id']
    with db() as c:
        rows = c.execute(
            'SELECT job_id,kind,status,created_at,updated_at,name,details,progress FROM activity WHERE uid=? ORDER BY created_at DESC,rowid DESC LIMIT ?',
            (uid, limit),
        ).fetchall()
    items = []
    for row in rows:
        item = dict(row)
        live = jobs.get(item['job_id'])
        item['file_available'] = False
        if live and live['owner'] == uid:
            status = live['status']
            item['status'] = (
                'cancelling' if live.get('cancel_requested') and status in jobs.ACTIVE_STATUSES else status
            )
            item['progress'] = live.get('progress', 0)
            if status == 'done' and live.get('file'):
                try:
                    path = Path(live['file']).resolve()
                    item['file_available'] = (
                        config.DOWNLOAD_DIR.resolve() in path.parents
                        and path.is_file()
                        and time.time() - live['updated'] <= config.JOB_TTL_SEC
                    )
                except OSError:
                    pass
            if item['kind'] == 'analyze' and status == 'done' and isinstance(live.get('result'), dict):
                item['name'] = history_text(live['result'].get('title'), 240) or item['name']
        items.append(item)
    return jsonify(items=items)


def history_text(value, limit):
    return ''.join(ch for ch in str(value or '') if ch.isprintable())[:limit]


def record_activity(job_id, uid, kind, name='', details=''):
    with db() as c:
        c.execute(
            'INSERT INTO activity(job_id,uid,kind,status,name,details) VALUES(?,?,?,?,?,?)',
            (job_id, uid, kind, 'started', history_text(name, 240), history_text(details, 240)),
        )


def finish_activity(job_id, status, snapshot=None):
    snapshot = snapshot or {}
    result = snapshot.get('result') if isinstance(snapshot.get('result'), dict) else {}
    name = history_text(result.get('title') or snapshot.get('name'), 240)
    progress = 100 if status == 'done' else max(0, min(100, int(snapshot.get('progress') or 0)))
    with db() as c:
        c.execute(
            "UPDATE activity SET status=?,updated_at=CURRENT_TIMESTAMP,progress=?,name=CASE WHEN name='' AND ?<>'' THEN ? ELSE name END WHERE job_id=?",
            (status, progress, name, name, job_id),
        )


def interrupt_activity():
    # Called once by the single API worker on startup; CLI account operations do not run it.
    with db() as c:
        c.execute(
            "UPDATE activity SET status='interrupted',updated_at=CURRENT_TIMESTAMP WHERE status IN ('started','queued','processing','downloading','cancelling')"
        )


# Sandbox checkout is opt-in, for a single explicitly allowed test account.
# All transactions are simulated; this code never changes users.plan or plan_expires.
def sandbox_role(u):
    # Needs both flags.
    if (
        os.getenv('VIDEOGRAB_DEV_CHECKOUT_ENABLED', '0') != '1'
        or os.getenv('VIDEOGRAB_BILLING_SANDBOX', '0') != '1'
    ):
        return None
    if u['status'] != 'approved' or needs_verification(u):
        return None
    if u['role'] == 'admin':
        return 'admin'
    allowed = os.getenv('VIDEOGRAB_BILLING_TEST_EMAIL', '').strip().lower()
    return 'tester' if allowed and u['email'] == allowed and u['role'] == 'user' else None


def fresh_sandbox_user(c):
    return c.execute(
        'SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE u.id=? AND s.token=? AND s.expires>?',
        (g.user['id'], digest(g.token), time.time()),
    ).fetchone()


@api.get('/auth/billing/sandbox')
def sandbox_list():
    role = sandbox_role(g.user)
    if not role:
        return jsonify(enabled=False)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        u = fresh_sandbox_user(c)
        role = sandbox_role(u) if u else None
        if not role:
            return jsonify(enabled=False)
        sandbox.expire(c, int(time.time()))
        if role == 'admin':
            rows = c.execute(
                'SELECT o.*,u.email FROM sandbox_orders o JOIN users u ON u.id=o.uid ORDER BY o.created DESC,o.rowid DESC LIMIT 100'
            ).fetchall()
        else:
            rows = c.execute(
                'SELECT * FROM sandbox_orders WHERE uid=? ORDER BY created DESC,rowid DESC LIMIT 30',
                (u['id'],),
            ).fetchall()
        return jsonify(enabled=True, role=role, prices=sandbox.PRICES, orders=[dict(r) for r in rows])


@api.post('/auth/billing/sandbox')
def sandbox_create():
    if sandbox_role(g.user) != 'tester':
        return err('Test checkout unavailable.', 403)
    if limited('sandbox-create:' + str(g.user['id']), 10):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return err('Invalid request.')
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        u = fresh_sandbox_user(c)
        if not u or sandbox_role(u) != 'tester':
            return err('Test checkout unavailable.', 403)
        try:
            order = sandbox.create(c, u['id'], d.get('plan'))
        except ValueError as e:
            return err(str(e), 409)
        return jsonify(order=order)


@api.post('/auth/billing/sandbox/<oid>')
def sandbox_settle(oid):
    if sandbox_role(g.user) != 'tester':
        return err('Test checkout unavailable.', 403)
    if limited('sandbox-settle:' + str(g.user['id']), 20):
        return err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict) or not re.fullmatch(r'[a-f0-9]{32}', oid):
        return err('Invalid request.')
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        u = fresh_sandbox_user(c)
        if not u or sandbox_role(u) != 'tester':
            return err('Test checkout unavailable.', 403)
        try:
            order = sandbox.settle(c, u['id'], oid, d.get('action'))
        except LookupError as e:
            return err(str(e), 404)
        except ValueError as e:
            return err(str(e), 409)
        return jsonify(order=order)


if __name__ == '__main__':
    create_admin()
