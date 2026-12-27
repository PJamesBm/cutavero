from flask import request, jsonify, g
from .accounts import lookup, needs_verification, firebase_enabled
from .download_tokens import verify_download_token


def check_auth():
    p = request.path
    if (
        request.method == 'OPTIONS'
        or not p.startswith('/api/')
        or p
        in (
            '/api/health',
            '/api/auth/signup',
            '/api/auth/login',
            '/api/auth/email/request',
            '/api/auth/email/complete',
            '/api/auth/config',
            '/api/auth/firebase',
            '/api/auth/firebase/link-check',
        )
    ):
        return None
    header = request.headers.get('Authorization', '')
    token = header[7:] if header.startswith('Bearer ') else ''
    if p.startswith('/api/file/') and request.method in ('GET', 'HEAD'):
        token = verify_download_token(request.args.get('token', ''), p.rsplit('/', 1)[-1]) or token
    if len(token) > 128:
        return jsonify(error='Unauthorized.'), 401
    u = lookup(token) if token else None
    if not u or u['status'] == 'suspended':
        return jsonify(error='Unauthorized.'), 401
    if firebase_enabled() and u['role'] != 'admin' and not u['firebase_uid']:
        return jsonify(error='Link your account using verified sign-in.'), 401
    g.user = u
    g.token = token
    account_only = p in (
        '/api/auth/me',
        '/api/auth/logout',
        '/api/auth/settings/name',
        '/api/auth/settings/password',
        '/api/auth/settings/sessions',
        '/api/auth/settings/revoke',
        '/api/auth/notifications',
        '/api/auth/notifications/read',
        '/api/auth/activity',
        '/api/auth/firebase/revoke',
    )
    account_only = account_only or p == '/api/auth/support' or p.startswith('/api/auth/support/')
    if not account_only and u['status'] != 'approved':
        return jsonify(error='Account not approved.'), 403

    if not account_only and needs_verification(u):
        return jsonify(error='Verify your email first.'), 403
