import sqlite3
import unittest
from backend import billing_sandbox as billing


class BillingTests(unittest.TestCase):
    def setUp(self):
        self.c = sqlite3.connect(':memory:')
        self.c.row_factory = sqlite3.Row
        self.c.execute('CREATE TABLE users(id INTEGER PRIMARY KEY, plan TEXT)')
        self.c.execute("INSERT INTO users VALUES(1,'free'),(2,'free')")
        billing.init(self.c)
        billing.init(self.c)
        self.now = 2000000000

    def tearDown(self):
        self.c.close()

    def order(self, uid=1, plan='plus'):
        return billing.create(self.c, uid, plan, self.now)

    def test_server_prices(self):
        self.assertEqual(self.order()['amount'], 9900)
        self.assertEqual(self.order(2, 'pro')['amount'], 24900)
        with self.assertRaises(ValueError):
            self.order(3, 'vip')

    def test_duplicate_pending(self):
        self.assertEqual(self.order()['id'], self.order()['id'])
        with self.assertRaises(ValueError):
            self.order(1, 'pro')

    def test_replay_no_access_change(self):
        o = self.order()
        first = billing.settle(self.c, 1, o['id'], 'pay', self.now + 5)
        self.assertEqual(first['status'], 'simulated_paid')
        self.assertEqual(first['simulated_access_until'], self.now + 5 + 30 * 86400)
        self.assertEqual(first, billing.settle(self.c, 1, o['id'], 'pay', self.now + 10))
        self.assertEqual(self.c.execute('SELECT plan FROM users WHERE id=1').fetchone()[0], 'free')

    def test_owner(self):
        o = self.order()
        with self.assertRaises(LookupError):
            billing.settle(self.c, 2, o['id'], 'pay', self.now)

    def test_cancel(self):
        o = self.order()
        self.assertEqual(billing.settle(self.c, 1, o['id'], 'cancel', self.now)['status'], 'cancelled')
        with self.assertRaises(ValueError):
            billing.settle(self.c, 1, o['id'], 'pay', self.now)
        self.assertNotEqual(o['id'], self.order()['id'])

    def test_expired(self):
        o = self.order()
        with self.assertRaises(ValueError):
            billing.settle(self.c, 1, o['id'], 'pay', self.now + 1800)
        self.assertEqual(
            self.c.execute('SELECT status FROM sandbox_orders WHERE id=?', (o['id'],)).fetchone()[0],
            'expired',
        )

    def test_daily_limit(self):
        for _ in range(20):
            o = self.order()
            billing.settle(self.c, 1, o['id'], 'cancel', self.now)
        with self.assertRaises(ValueError):
            self.order()


if __name__ == '__main__':
    unittest.main()
