"""Swaps a Firebase sign-in for a Cutavero session."""

import os, re, secrets, time, sqlite3
import requests
from flask import Blueprint, request, jsonify, g
from google.auth.transport.requests import Request
from google.auth.exceptions import TransportError, GoogleAuthError
from google.oauth2 import id_token
from argon2.exceptions import VerificationError
from . import accounts as a

api = Blueprint('firebase_auth', __name__, url_prefix='/api')
PROJECT = 'cutavero'
WEB_KEY = 'AIzaSyDCXw2Eeflc15fdEiM205so2zv3433Jq5Q'  # Public Firebase web configuration, not a secret.


class InvalidIdentity(Exception):
    pass


class IdentityUnavailable(Exception):
    pass


class TimedRequest(Request):
    def __call__(self, *args, **kwargs):
        kwargs['timeout'] = 8
        return super().__call__(*args, **kwargs)


def identity(token):
    if not isinstance(token, str) or not 100 <= len(token) <= 12000:
        raise InvalidIdentity('Invalid sign-in credential.')
    try:
        claims = id_token.verify_firebase_token(token, TimedRequest(), audience=PROJECT)
        if claims.get('iss') != 'https://securetoken.google.com/' + PROJECT:
            raise InvalidIdentity('Wrong authentication project.')
        uid = claims.get('sub')
        email = claims.get('email')
        provider = claims.get('firebase', {}).get('sign_in_provider')
        if (
            not isinstance(uid, str)
            or not 1 <= len(uid) <= 128
            or not isinstance(email, str)
            or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email)
            or len(email) > 254
            or provider not in ('google.com', 'password')
        ):
            raise InvalidIdentity('Unsupported sign-in credential.')
        if claims.get('email_verified') is not True:
            raise InvalidIdentity('Verify your email before continuing.')
        r = requests.post(
            'https://identitytoolkit.googleapis.com/v1/accounts:lookup',
            params={'key': WEB_KEY},
            json={'idToken': token},
            timeout=(4, 8),
            allow_redirects=False,
        )
        if r.status_code in (400, 401, 403):
            raise InvalidIdentity('Firebase session is invalid. Sign in again.')
        r.raise_for_status()
        users = r.json().get('users', [])
        if len(users) != 1:
            raise InvalidIdentity('Account unavailable.')
        u = users[0]
        if (
            u.get('localId') != uid
            or u.get('email', '').lower() != email.lower()
            or u.get('emailVerified') is not True
            or u.get('disabled') is True
            or int(u.get('validSince', 0)) > int(claims.get('auth_time', 0))
        ):
            raise InvalidIdentity('Account verification or session is no longer valid.')
        # Google only proves ownership of Gmail addresses.
        if not email.lower().endswith('@gmail.com') and any(
            p.get('providerId') == 'google.com' for p in u.get('providerUserInfo', [])
        ):
            raise InvalidIdentity(
                'For this beta, use Gmail with Google Sign-In, or an email-only account for other addresses.'
            )
        return (
            uid,
            email.lower(),
            str(u.get('displayName') or email.split('@')[0]),
            int(claims.get('auth_time', 0)),
        )
    except InvalidIdentity:
        raise
    except (requests.RequestException, TransportError) as e:
        raise IdentityUnavailable() from e
    except (ValueError, TypeError, KeyError, AttributeError, GoogleAuthError) as e:
        raise InvalidIdentity('Invalid or expired sign-in. Sign in again.') from e


@api.get('/auth/config')
def config():
    return jsonify(firebase_enabled=a.firebase_enabled())


def issue_session(c, u):
    token = secrets.token_urlsafe(32)
    c.execute('DELETE FROM sessions WHERE expires<=?', (time.time(),))
    # One hour, so a password reset in Firebase takes effect soon after.
    c.execute('INSERT INTO sessions VALUES(?,?,?)', (a.digest(token), u['id'], int(time.time()) + 3600))
    return dict(token=token, user=a.public(u))


def exchange(ident, legacy_email=None, legacy_password=None):
    uid, email, display_name, _ = ident
    # Check existing password before acquiring a database write lock.
    legacy = None
    if legacy_email is not None or legacy_password is not None:
        if (
            not isinstance(legacy_email, str)
            or not isinstance(legacy_password, str)
            or len(legacy_email) > 254
            or not 12 <= len(legacy_password) <= 128
        ):
            return None, 'Enter your existing Cutavero email and password.', 400
        with a.db() as c:
            legacy = c.execute(
                'SELECT * FROM users WHERE email=?', (legacy_email.strip().lower(),)
            ).fetchone()
        try:
            valid = a.PH.verify(legacy['password'] if legacy else a.DUMMY, legacy_password)
        except VerificationError:
            valid = False
        if (
            not valid
            or not legacy
            or legacy['role'] != 'user'
            or legacy['firebase_uid']
            or legacy['status'] == 'suspended'
        ):
            return None, 'Existing account could not be linked.', 403
    name = ''.join(ch for ch in display_name.strip() if ord(ch) >= 32 and ord(ch) != 127)[:60] or 'Creator'
    if len(name) < 2:
        name = 'Creator'
    # Firebase users have no local password, so store a random one.
    hashed = a.PH.hash(secrets.token_urlsafe(48)) if legacy is None else None
    with a.db() as c:
        c.execute('BEGIN IMMEDIATE')
        linked = c.execute('SELECT * FROM users WHERE firebase_uid=?', (uid,)).fetchone()
        same = c.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
        if linked:
            if (
                legacy is not None
                or linked['role'] != 'user'
                or linked['status'] == 'suspended'
                or linked['email'] != email
            ):
                return None, 'Account cannot be used. Contact the administrator.', 403
            user_id = linked['id']
        elif legacy:
            fresh = c.execute('SELECT * FROM users WHERE id=?', (legacy['id'],)).fetchone()
            if (
                not fresh
                or fresh['password'] != legacy['password']
                or fresh['firebase_uid']
                or fresh['role'] != 'user'
                or fresh['status'] == 'suspended'
                or (same and same['id'] != fresh['id'])
            ):
                return None, 'Existing account could not be linked.', 409
            user_id = fresh['id']
            c.execute(
                'UPDATE users SET email=?,email_verified=1,firebase_uid=? WHERE id=?', (email, uid, user_id)
            )
            c.execute('DELETE FROM sessions WHERE uid=?', (user_id,))
            c.execute('DELETE FROM email_actions WHERE uid=?', (user_id,))
        elif same:
            return (
                None,
                'This email is already registered. Use Link existing account with your original password, or administrator sign-in.',
                409,
            )
        else:
            user_id = c.execute(
                'INSERT INTO users(email,name,password,status,role,plan,email_verified,firebase_uid) VALUES(?,?,?,?,?,?,?,?)',
                (email, name, hashed, 'pending', 'user', 'free', 1, uid),
            ).lastrowid
        a.expire_memberships(c, user_id)
        u = c.execute('SELECT * FROM users WHERE id=?', (user_id,)).fetchone()
        return issue_session(c, u), None, 200


def link_check(legacy_email, legacy_password):
    if (
        not isinstance(legacy_email, str)
        or not isinstance(legacy_password, str)
        or len(legacy_email) > 254
        or not 12 <= len(legacy_password) <= 128
    ):
        return None
    with a.db() as c:
        legacy = c.execute('SELECT * FROM users WHERE email=?', (legacy_email.strip().lower(),)).fetchone()
    try:
        valid = a.PH.verify(legacy['password'] if legacy else a.DUMMY, legacy_password)
    except VerificationError:
        valid = False
    if (
        not valid
        or not legacy
        or legacy['role'] != 'user'
        or legacy['firebase_uid']
        or legacy['status'] == 'suspended'
    ):
        return None
    return legacy['name']


@api.post('/auth/firebase/link-check')
def check_link():
    if not a.firebase_enabled():
        return a.err('Firebase sign-in is disabled.', 503)
    if a.limited('firebase-link-check', 5):
        return a.err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return a.err('Invalid request.')
    name = link_check(d.get('legacy_email'), d.get('legacy_password'))
    if name is None:
        return a.err('Existing account could not be linked.', 403)
    return jsonify(name=name)


@api.post('/auth/firebase')
def login():
    if not a.firebase_enabled():
        return a.err('Firebase sign-in is disabled.', 503)
    if a.limited('firebase-login', 15):
        return a.err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        return a.err('Invalid request.')
    try:
        result, error, status = exchange(
            identity(d.get('id_token')), d.get('legacy_email'), d.get('legacy_password')
        )
        return a.err(error, status) if error else jsonify(result)
    except InvalidIdentity as e:
        return a.err(str(e), 401)
    except IdentityUnavailable:
        return a.err('Verification service unavailable. Try again.', 503)
    except sqlite3.IntegrityError:
        return a.err('Account conflict. Contact the administrator.', 409)


@api.post('/auth/firebase/revoke')
def revoke():
    if not a.firebase_enabled() or not g.user['firebase_uid']:
        return a.err('Not available.', 403)
    if a.limited('firebase-revoke:' + str(g.user['id']), 5):
        return a.err('Try again in a minute.', 429)
    d = request.get_json(silent=True)
    try:
        uid, email, _, auth_time = identity(d.get('id_token') if isinstance(d, dict) else None)
    except InvalidIdentity as e:
        return a.err(str(e), 401)
    except IdentityUnavailable:
        return a.err('Verification service unavailable.', 503)
    if uid != g.user['firebase_uid'] or email != g.user['email'] or not 0 <= time.time() - auth_time <= 300:
        return a.err('Sign out and sign back in before revoking sessions.', 403)
    with a.db() as c:
        c.execute('BEGIN IMMEDIATE')
        n = c.execute(
            'DELETE FROM sessions WHERE uid=? AND token<>?', (g.user['id'], a.digest(g.token))
        ).rowcount
    return jsonify(revoked=n)
