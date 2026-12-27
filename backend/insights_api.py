from flask import Blueprint, g, request, jsonify
from .accounts import db, err, limited
from . import insights

api = Blueprint('insights', __name__, url_prefix='/api')


def admin():
    return g.user['role'] == 'admin' and g.user['status'] == 'approved'


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValueError('Invalid request.')
    return data


def number(key, default):
    try:
        return int(request.args.get(key, default))
    except (TypeError, ValueError):
        raise ValueError('Invalid filter.')


@api.get('/admin/analytics')
def analytics():
    if not admin():
        return err('Forbidden.', 403)
    if limited('analytics:' + str(g.user['id']), 30):
        return err('Try again in a minute.', 429)
    with db() as c:
        return jsonify(insights.summary(c))


@api.get('/admin/transactions')
def transactions():
    if not admin():
        return err('Forbidden.', 403)
    if limited('transactions:' + str(g.user['id']), 30):
        return err('Try again in a minute.', 429)
    try:
        with db() as c:
            return jsonify(
                insights.transactions(
                    c,
                    number('days', 30),
                    request.args.get('status', 'all'),
                    request.args.get('plan', 'all'),
                    number('page', 1),
                )
            )
    except ValueError as e:
        return err(str(e))


@api.get('/auth/support')
@api.get('/admin/support')
def tickets():
    a = request.path.startswith('/api/admin/')
    if a and not admin():
        return err('Forbidden.', 403)
    if limited('support-read:' + str(g.user['id']), 40):
        return err('Try again in a minute.', 429)
    try:
        with db() as c:
            return jsonify(insights.ticket_list(c, g.user['id'], a, number('page', 1)))
    except ValueError as e:
        return err(str(e))


@api.post('/auth/support')
def create():
    if g.user['role'] != 'user':
        return err('Use a regular account to submit support requests.', 403)
    if limited('support-write:' + str(g.user['id']), 10):
        return err('Try again in a minute.', 429)
    try:
        data = json_body()
        with db() as c:
            c.execute('BEGIN IMMEDIATE')
            tid = insights.create_ticket(
                c, g.user['id'], data.get('category'), data.get('subject'), data.get('body')
            )
        return jsonify(id=tid), 201
    except ValueError as e:
        return err(str(e))


@api.get('/auth/support/<int:tid>')
@api.get('/admin/support/<int:tid>')
def detail(tid):
    a = request.path.startswith('/api/admin/')
    if a and not admin():
        return err('Forbidden.', 403)
    if limited('support-read:' + str(g.user['id']), 40):
        return err('Try again in a minute.', 429)
    try:
        with db() as c:
            return jsonify(insights.thread(c, tid, g.user['id'], a))
    except LookupError as e:
        return err(str(e), 404)


@api.post('/auth/support/<int:tid>')
@api.post('/admin/support/<int:tid>')
def update(tid):
    a = request.path.startswith('/api/admin/')
    if a and not admin():
        return err('Forbidden.', 403)
    if limited('support-write:' + str(g.user['id']), 10):
        return err('Try again in a minute.', 429)
    try:
        data = json_body()
        with db() as c:
            c.execute('BEGIN IMMEDIATE')
            if data.get('action') == 'reply':
                insights.reply(c, tid, g.user['id'], a, data.get('body'))
            elif data.get('action') == 'close':
                insights.close(c, tid, g.user['id'], a)
            else:
                raise ValueError('Invalid action.')
        return jsonify(ok=True)
    except LookupError as e:
        return err(str(e), 404)
    except ValueError as e:
        return err(str(e), 409)
