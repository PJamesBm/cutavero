// Admin reporting and support tickets.
(() => {
  const el = accountEl,
    node = makeNode;
  const money = (n) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(n / 100);
  const number = (n) => Number(n || 0).toLocaleString('en-US');
  const date = (n) => new Date(n * 1000).toLocaleString();
  const button = (label, fn) => {
    const b = node('button', 'account-button', label);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const title = (text) => node('h3', 'vg-subheading', text);
  const message = (id, text, ok = false) => accountMessage(id, text, ok);
  let tab = 'accounts',
    adminSequence = 0;
  const validAdmin = (token, seq, which) =>
    activeUser?.role === 'admin' &&
    activeUser.status === 'approved' &&
    accessToken === token &&
    adminView &&
    tab === which &&
    seq === adminSequence;
  function metrics(values) {
    const grid = node('div', 'vg-metrics');
    for (const [label, value] of values) {
      const card = node('div', 'vg-metric');
      card.append(node('span', '', label), node('strong', '', String(value)));
      grid.append(card);
    }
    return grid;
  }
  function bars(values) {
    const box = node('div', 'vg-bars'),
      max = Math.max(1, ...values.map((x) => x[1]));
    for (const [label, value] of values) {
      const row = node('div', 'vg-bar-row'),
        bar = node('progress', '');
      bar.max = max;
      bar.value = value;
      bar.setAttribute('aria-label', `${label}: ${value}`);
      row.append(node('span', '', label), bar, node('strong', '', number(value)));
      box.append(row);
    }
    return box;
  }
  function selectTab(next, quiet = false) {
    tab = next;
    adminSequence++;
    for (const b of document.querySelectorAll('[data-vg-tab]'))
      b.setAttribute('aria-pressed', String(b.dataset.vgTab === tab));
    for (const name of ['accounts', 'analytics', 'transactions', 'support'])
      el('vg-admin-' + name).hidden = name !== tab;
    if (!quiet) {
      if (tab === 'analytics') loadAnalytics();
      if (tab === 'transactions') loadTransactions(1);
      if (tab === 'support') loadTickets(true, 1);
      window.cvRoute?.sync();
    }
  }
  for (const b of document.querySelectorAll('[data-vg-tab]')) b.onclick = () => selectTab(b.dataset.vgTab);
  window.cvAdminTab = {
    get current() {
      return tab;
    },
    select: selectTab,
  };
  el('open-admin').addEventListener('click', () => {
    if (adminView) selectTab(tab);
    else adminSequence++;
  });
  async function loadAnalytics() {
    if (!adminView || tab !== 'analytics') return;
    const seq = ++adminSequence,
      token = accessToken,
      valid = () => validAdmin(token, seq, 'analytics'),
      out = el('vg-analytics-data');
    out.replaceChildren(node('p', 'account-help', 'Loading analytics…'));
    message('vg-analytics-message', '');
    try {
      const d = await accountRequest('admin/analytics');
      if (!valid()) return;
      const a = d.accounts;
      out.replaceChildren(
        metrics([
          ['Registered users', number(Object.values(a).reduce((sum, v) => sum + v, 0))],
          ['Approved', number(a.approved)],
          ['Pending approval', number(a.pending)],
          ['Open tickets', number(d.open_tickets)],
          ['Membership requests', number(d.pending_memberships)],
        ]),
        title('Account status'),
        bars(['approved', 'pending', 'rejected', 'suspended'].map((k) => [capital(k), a[k] || 0])),
        title('Approved membership distribution'),
        bars(['free', 'plus', 'pro', 'vip'].map((k) => [capital(k), d.approved_plans[k] || 0])),
        title('Charged jobs · last 7 UTC days'),
        bars(d.usage.map((r) => [r.day.slice(5), r.jobs])),
        node(
          'p',
          'account-help',
          'Usage excludes administrator jobs and may include previews or failed attempts.',
        ),
        title('Retained processing activity'),
        metrics(
          Object.entries(d.retained_activity).map(([k, v]) => [
            k === 'done' ? 'Completed' : k === 'error' ? 'Failed' : capital(k) + ' · last recorded',
            number(v),
          ]),
        ),
        node(
          'p',
          'account-help',
          'Activity is limited to the latest 100 records per account. It is not lifetime usage; active jobs interrupted by a restart are marked interrupted.',
        ),
      );
    } catch (e) {
      if (valid()) {
        out.replaceChildren();
        message('vg-analytics-message', e.message);
      }
    }
  }
  el('vg-analytics-refresh').onclick = loadAnalytics;
  function paging(page, total, size, onPage) {
    const row = node('div', 'vg-paging'),
      prev = button('Previous', () => onPage(page - 1)),
      next = button('Next', () => onPage(page + 1));
    prev.disabled = page <= 1;
    next.disabled = page * size >= total;
    row.append(
      prev,
      node(
        'span',
        'account-help',
        `Page ${page} of ${Math.max(1, Math.ceil(total / size))} · ${number(total)} records`,
      ),
      next,
    );
    return row;
  }
  async function loadTransactions(page) {
    if (!adminView || tab !== 'transactions') return;
    const seq = ++adminSequence,
      token = accessToken,
      valid = () => validAdmin(token, seq, 'transactions'),
      out = el('vg-tx-data');
    const q = new URLSearchParams({
      days: el('vg-tx-days').value,
      status: el('vg-tx-status').value,
      plan: el('vg-tx-plan').value,
      page: String(page),
    });
    out.replaceChildren(node('p', 'account-help', 'Loading transactions…'));
    message('vg-tx-message', '');
    try {
      const d = await accountRequest('admin/transactions?' + q);
      if (!valid()) return;
      out.replaceChildren(
        metrics([
          ['Simulated payment value', money(d.simulated_value_minor)],
          ['Simulated paid orders', number(d.simulated_paid)],
          ['Matching transactions', number(d.total)],
          ['Actual revenue', 'Not tracked'],
        ]),
      );
      const wrap = node('div', 'vg-table-wrap'),
        table = node('table', 'vg-table'),
        head = node('thead', ''),
        hr = node('tr', '');
      for (const label of ['Receipt / Account', 'Plan', 'Amount', 'Status', 'Created'])
        hr.append(node('th', '', label));
      head.append(hr);
      table.append(head);
      const body = node('tbody', '');
      for (const o of d.orders) {
        const r = node('tr', ''),
          id = node('td', '');
        id.append(node('strong', '', o.id.slice(0, 12) + '…'), node('div', 'account-help', o.email));
        id.title = o.id;
        r.append(
          id,
          node('td', '', capital(o.plan)),
          node('td', '', money(o.amount)),
          node('td', '', o.status === 'simulated_paid' ? 'Simulated paid' : capital(o.status)),
          node('td', '', date(o.created)),
        );
        body.append(r);
      }
      table.append(body);
      wrap.append(table);
      out.append(
        d.orders.length ? wrap : node('p', 'account-help', 'No matching transactions.'),
        paging(d.page, d.total, d.page_size, loadTransactions),
      );
    } catch (e) {
      if (valid()) {
        out.replaceChildren();
        message('vg-tx-message', e.message);
      }
    }
  }
  el('vg-tx-filter').onsubmit = (e) => {
    e.preventDefault();
    loadTransactions(1);
  };
  const ticketSeq = { user: 0, admin: 0 },
    ticketPage = { user: 1, admin: 1 };
  const context = (a) => (a ? 'admin' : 'user');
  const endpoint = (a) => (a ? 'admin/support' : 'auth/support');
  const visible = (a) =>
    !!activeUser &&
    (a
      ? activeUser.role === 'admin' && adminView && tab === 'support'
      : activeUser.role === 'user' && settingsView);
  function ticketValid(a, token, seq) {
    return visible(a) && accessToken === token && ticketSeq[context(a)] === seq;
  }
  async function loadTickets(a, page = 1) {
    if (!visible(a)) return;
    const k = context(a),
      seq = ++ticketSeq[k],
      token = accessToken,
      valid = () => ticketValid(a, token, seq),
      list = el(k + '-support-list');
    ticketPage[k] = page;
    el(k + '-support-thread').hidden = true;
    el(k + '-support-thread').replaceChildren();
    list.replaceChildren(node('p', 'account-help', 'Loading tickets…'));
    message(k + '-support-message', '');
    try {
      const d = await accountRequest(endpoint(a) + '?page=' + page);
      if (!valid()) return;
      list.replaceChildren();
      for (const t of d.tickets) {
        const r = node('article', 'vg-ticket-row'),
          info = node('div', '');
        info.append(
          node('strong', '', `#${t.id} · ${t.subject}`),
          node(
            'div',
            'account-help',
            `${capital(t.category)} · ${capital(t.status)} · ${date(t.updated)}${a ? ' · ' + t.email : ''}`,
          ),
        );
        r.append(
          info,
          button('Open', () => loadThread(a, t.id)),
        );
        list.append(r);
      }
      if (!d.tickets.length) list.append(node('p', 'account-help', 'No support tickets yet.'));
      list.append(paging(d.page, d.total, d.page_size, (p) => loadTickets(a, p)));
    } catch (e) {
      if (valid()) {
        list.replaceChildren();
        message(k + '-support-message', e.message);
      }
    }
  }
  async function loadThread(a, id) {
    if (!visible(a)) return;
    const k = context(a),
      seq = ++ticketSeq[k],
      token = accessToken,
      valid = () => ticketValid(a, token, seq),
      out = el(k + '-support-thread');
    out.hidden = false;
    out.replaceChildren(node('p', 'account-help', 'Loading conversation…'));
    message(k + '-support-message', '');
    try {
      const d = await accountRequest(endpoint(a) + '/' + id);
      if (!valid()) return;
      out.replaceChildren(
        node('h4', '', `#${d.ticket.id} · ${d.ticket.subject}`),
        node('p', 'account-help', `${capital(d.ticket.category)} · ${capital(d.ticket.status)}`),
      );
      for (const m of d.messages) {
        const row = node('article', 'vg-message');
        row.dataset.role = m.author_role;
        row.append(
          node('strong', '', m.author_role === 'admin' ? 'Support team' : 'Account holder'),
          node('p', 'vg-thread-body', m.body),
          node('span', 'account-help', date(m.created)),
        );
        out.append(row);
      }
      const controls = node('div', 'account-actions');
      controls.append(button('Back to tickets', () => loadTickets(a, ticketPage[k])));
      out.append(controls);
      if (d.ticket.status === 'open') {
        const form = node('form', ''),
          label = node('label', 'account-field', 'Reply'),
          input = node('textarea', '');
        input.rows = 3;
        input.required = true;
        input.maxLength = 2000;
        label.append(input);
        const send = node('button', 'account-button admin-save', 'Send reply');
        send.type = 'submit';
        form.append(label, send);
        out.append(form);
        const closeBtn = button('Close ticket', () => {
          if (confirm('Close this ticket? Closed tickets cannot receive replies.'))
            mutate({ action: 'close' });
        });
        controls.append(closeBtn);
        async function mutate(payload) {
          if (!valid()) return;
          send.disabled = closeBtn.disabled = true;
          try {
            await accountRequest(endpoint(a) + '/' + id, payload);
            if (valid()) await loadThread(a, id);
          } catch (e) {
            if (valid()) {
              message(k + '-support-message', e.message);
              send.disabled = closeBtn.disabled = false;
            }
          }
        }
        form.onsubmit = (e) => {
          e.preventDefault();
          mutate({ action: 'reply', body: input.value });
        };
      }
      out.scrollIntoView({ block: 'nearest' });
    } catch (e) {
      if (valid()) {
        out.replaceChildren();
        message(k + '-support-message', e.message);
      }
    }
  }
  window.cvRestoreSupport = () => {
    el('user-support').hidden = activeUser?.role !== 'user';
    if (settingsView && activeUser?.role === 'user') loadTickets(false, 1);
  };
  el('user-support-refresh').onclick = () => loadTickets(false, 1);
  el('admin-support-refresh').onclick = () => loadTickets(true, 1);
  el('open-settings').addEventListener('click', () => {
    el('user-support').hidden = activeUser?.role !== 'user';
    if (settingsView) loadTickets(false, 1);
  });
  el('support-create').onsubmit = async (e) => {
    e.preventDefault();
    if (!visible(false)) return;
    const token = accessToken,
      b = e.currentTarget.querySelector('button[type=submit]');
    b.disabled = true;
    message('user-support-message', '');
    try {
      const r = await accountRequest('auth/support', {
        category: el('support-category').value,
        subject: el('support-subject').value,
        body: el('support-body').value,
      });
      if (accessToken === token) {
        el('support-create').reset();
        if (visible(false)) {
          await loadTickets(false, 1);
          if (visible(false)) message('user-support-message', `Ticket #${r.id} submitted.`, true);
        }
      }
    } catch (err) {
      if (accessToken === token && visible(false)) message('user-support-message', err.message);
    } finally {
      b.disabled = false;
    }
  };
})();
