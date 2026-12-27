import sqlite3
import unittest
from backend import subscription_terms as t


class TermsTests(unittest.TestCase):
    def setUp(self):
        self.c = sqlite3.connect(':memory:')
        self.c.row_factory = sqlite3.Row
        self.c.executescript(
            '''CREATE TABLE users(id INTEGER PRIMARY KEY, role TEXT, status TEXT, plan TEXT, plan_expires INTEGER);
        CREATE TABLE upgrade_requests(id INTEGER PRIMARY KEY, uid INTEGER, from_plan TEXT, target_plan TEXT, status TEXT);
        CREATE TABLE notifications(uid INTEGER,message TEXT);
        INSERT INTO upgrade_requests VALUES(1,1,'free','plus','pending');'''
        )
        self.now = 2000000000
        self.end = self.now + t.DAY * 3
        self.c.execute("INSERT INTO users VALUES(1,'user','approved','plus',?)", (self.end,))
        t.migrate(self.c)
        t.migrate(self.c)

    def tearDown(self):
        self.c.close()

    def user(self):
        return self.c.execute('SELECT * FROM users WHERE id=1').fetchone()

    def request(self):
        return dict(kind='renewal', from_plan='plus', target_plan='plus', from_expires=self.end)

    def test_migration_preserves_existing_request(self):
        r = self.c.execute('SELECT * FROM upgrade_requests').fetchone()
        self.assertEqual((r['kind'], r['status'], r['from_expires']), ('upgrade', 'pending', None))
        self.assertEqual(self.user()['plan_expires'], self.end)

    def test_renewal_preserves_remaining_days(self):
        self.assertEqual(t.renewal_end(self.user(), self.request(), self.now), self.end + 30 * t.DAY)

    def test_window(self):
        self.assertFalse(t.renewable(self.user(), self.end - 7 * t.DAY - 1))
        self.assertTrue(t.renewable(self.user(), self.end - 7 * t.DAY))
        self.assertFalse(t.renewable(self.user(), self.end))

    def test_ineligible(self):
        for change in [
            dict(role='admin'),
            dict(status='pending'),
            dict(plan='free'),
            dict(plan='vip'),
            dict(plan_expires=None),
        ]:
            self.assertFalse(t.renewable(dict(self.user()) | change, self.now))

    def test_stale(self):
        for change in [dict(plan='pro'), dict(plan_expires=self.end + 1), dict(status='suspended')]:
            with self.assertRaises(ValueError):
                t.renewal_end(dict(self.user()) | change, self.request(), self.now)
        with self.assertRaises(ValueError):
            t.renewal_end(self.user(), self.request(), self.end)

    def test_wrong_request(self):
        for change in [dict(target_plan='pro'), dict(kind='upgrade'), dict(from_expires=self.end + 1)]:
            with self.assertRaises(ValueError):
                t.renewal_end(self.user(), self.request() | change, self.now)

    def test_reminder_once_per_term(self):
        self.assertTrue(t.remind(self.c, 1, self.now))
        self.assertFalse(t.remind(self.c, 1, self.now + 1))
        self.assertEqual(self.c.execute('SELECT COUNT(*) FROM notifications').fetchone()[0], 1)
        self.c.execute('UPDATE users SET plan_expires=? WHERE id=1', (self.end + t.TERM,))
        self.assertFalse(t.remind(self.c, 1, self.now))
        self.assertTrue(t.remind(self.c, 1, self.end + t.TERM - t.DAY))
        self.assertEqual(self.c.execute('SELECT COUNT(*) FROM notifications').fetchone()[0], 2)

    def test_reminder_isolation(self):
        self.c.execute(
            "INSERT INTO users(id,role,status,plan,plan_expires) VALUES(2,'user','approved','pro',?)",
            (self.end,),
        )
        t.remind(self.c, 1, self.now)
        self.assertEqual([r[0] for r in self.c.execute('SELECT uid FROM notifications')], [1])
        self.assertIsNone(self.c.execute('SELECT reminder_for FROM users WHERE id=2').fetchone()[0])


if __name__ == '__main__':
    unittest.main()
