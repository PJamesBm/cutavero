import sqlite3
import unittest
from backend import insights as i, billing_sandbox as b
from datetime import datetime, timezone


class InsightsTests(unittest.TestCase):
    def setUp(self):
        self.c = sqlite3.connect(':memory:')
        self.c.row_factory = sqlite3.Row
        self.c.executescript(
            '''CREATE TABLE users(id INTEGER PRIMARY KEY,email TEXT,role TEXT,status TEXT,plan TEXT,plan_expires INTEGER);
        INSERT INTO users VALUES(1,'one@example.invalid','user','approved','pro',NULL),(2,'two@example.invalid','user','pending','free',NULL),(3,'admin@example.invalid','admin','approved','vip',NULL);
        CREATE TABLE notifications(uid INTEGER,message TEXT);
        CREATE TABLE activity(job_id TEXT,uid INTEGER,status TEXT,created_at TEXT);
        CREATE TABLE usage(uid INTEGER,day TEXT,count INTEGER);
        CREATE TABLE upgrade_requests(status TEXT);
        INSERT INTO upgrade_requests VALUES('pending');'''
        )
        self.now = 2000000000
        b.init(self.c)
        i.init(self.c)
        i.init(self.c)

    def tearDown(self):
        self.c.close()

    def create(self, uid=1):
        return i.create_ticket(
            self.c, uid, 'technical', 'Test subject', 'Test message with enough text.', self.now
        )

    def test_summary(self):
        day = datetime.fromtimestamp(self.now, timezone.utc).date().isoformat()
        self.c.execute('INSERT INTO usage VALUES(1,?,4)', (day,))
        self.c.execute('INSERT INTO activity VALUES(?,?,?,?)', ('job', 1, 'done', day))
        self.create()
        d = i.summary(self.c, self.now)
        self.assertEqual(d['accounts'], {'approved': 1, 'pending': 1})
        self.assertEqual(d['approved_plans'], {'pro': 1})
        self.assertEqual(d['usage'][-1]['jobs'], 4)
        self.assertEqual(d['retained_activity'], {'done': 1})
        self.assertEqual(d['open_tickets'], 1)
        self.assertEqual(d['pending_memberships'], 1)

    def test_expired_plan(self):
        self.c.execute('UPDATE users SET plan_expires=? WHERE id=1', (self.now,))
        self.assertEqual(i.summary(self.c, self.now)['approved_plans'], {'free': 1})

    def test_payment_totals_and_filters(self):
        a = b.create(self.c, 1, 'plus', self.now)
        b.settle(self.c, 1, a['id'], 'pay', self.now)
        q = b.create(self.c, 2, 'pro', self.now)
        b.settle(self.c, 2, q['id'], 'cancel', self.now)
        d = i.transactions(self.c, now=self.now)
        self.assertEqual((d['total'], d['simulated_paid'], d['simulated_value_minor']), (2, 1, 9900))
        self.assertEqual(i.transactions(self.c, plan='pro', now=self.now)['simulated_value_minor'], 0)
        self.assertEqual(i.transactions(self.c, status='cancelled', now=self.now)['total'], 1)
        self.assertEqual(i.transactions(self.c, days=7, now=self.now + 8 * 86400)['total'], 0)

    def test_expired_order(self):
        b.create(self.c, 1, 'plus', self.now)
        self.assertEqual(i.transactions(self.c, status='expired', now=self.now + 1801)['total'], 1)

    def test_filters_validate(self):
        for kw in [dict(days=3), dict(plan="'"), dict(page=0), dict(status='paid')]:
            with self.assertRaises(ValueError):
                i.transactions(self.c, **kw)

    def test_ticket_isolation(self):
        t = self.create()
        self.assertEqual(i.ticket_list(self.c, 2)['total'], 0)
        self.assertEqual(i.ticket_list(self.c, 3, True)['total'], 1)
        for action in [
            lambda: i.thread(self.c, t, 2),
            lambda: i.reply(self.c, t, 2, False, 'bad'),
            lambda: i.close(self.c, t, 2, False),
        ]:
            with self.assertRaises(LookupError):
                action()
        self.assertEqual(i.thread(self.c, t, 1)['messages'][0]['body'], 'Test message with enough text.')

    def test_reply_and_close(self):
        t = self.create(2)
        i.reply(self.c, t, 3, True, 'Try again.', self.now + 1)
        i.reply(self.c, t, 2, False, 'Thanks.', self.now + 2)
        self.assertEqual(
            [m['author_role'] for m in i.thread(self.c, t, 2)['messages']], ['user', 'admin', 'user']
        )
        i.close(self.c, t, 3, True, self.now + 3)
        self.assertEqual(i.thread(self.c, t, 2)['ticket']['status'], 'closed')
        self.assertEqual(i.summary(self.c, self.now)['open_tickets'], 0)
        with self.assertRaises(ValueError):
            i.reply(self.c, t, 2, False, 'Again', self.now + 4)
        self.assertEqual([r[0] for r in self.c.execute('SELECT uid FROM notifications')], [3, 2, 3, 2])

    def test_limits(self):
        for n in range(5):
            self.create()
        with self.assertRaises(ValueError):
            self.create()
        with self.assertRaises(ValueError):
            i.create_ticket(self.c, 2, 'invalid', 'Subject', 'Long message', self.now)
        with self.assertRaises(ValueError):
            i.create_ticket(self.c, 2, 'feedback', 'Subject', 'x' * 2001, self.now)

    def test_pagination(self):
        for n in range(31):
            i.create_ticket(self.c, 100 + n, 'feedback', 'Subject', 'Long enough body', self.now)
        # orphan rows deliberately excluded by JOIN; create owners and test paging.
        for n in range(31):
            self.c.execute(
                'INSERT INTO users VALUES(?,?,?,?,?,?)',
                (100 + n, f'{n}@example.invalid', 'user', 'approved', 'free', None),
            )
        self.assertEqual(len(i.ticket_list(self.c, 3, True, 1)['tickets']), 30)
        self.assertEqual(len(i.ticket_list(self.c, 3, True, 2)['tickets']), 1)


if __name__ == '__main__':
    unittest.main()
