// Settings, usage and notifications.
let notificationSequence = 0,
  latestNotificationId = 0;
const viewToken = () => accessToken;
const sameAccount = (token) => !!activeUser && token === accessToken;
const utcDate = (value) => new Date(value.replace(' ', 'T') + 'Z').toLocaleString();
function toggleAccountPage(page) {
  if (!activeUser) return;
  const was = page === 'settings' ? settingsView : notificationsView;
  settingsView = page === 'settings';
  notificationsView = page === 'notifications' && !was;
  adminView = profileView = plansView = false;
  renderAccountView();
  if (settingsView) loadSettings();
  if (notificationsView) loadNotifications();
}
accountEl('open-settings').onclick = () => toggleAccountPage('settings');
accountEl('open-notifications').onclick = () => toggleAccountPage('notifications');
function displayCount(n) {
  const badge = accountEl('notification-count');
  badge.textContent = n > 99 ? '99+' : String(n);
  badge.hidden = !n;
  accountEl('open-notifications').setAttribute(
    'aria-label',
    n ? `Notifications, ${n} unread` : 'Notifications',
  );
}
async function refreshNotificationCount() {
  if (!activeUser || document.hidden) return;
  const token = viewToken(),
    seq = ++notificationSequence;
  try {
    const r = await accountRequest('auth/notifications', undefined, true);
    if (sameAccount(token) && seq === notificationSequence) displayCount(r.unread);
  } catch (e) {
    /* No false unread count on transient errors. */
  }
}
setInterval(() => {
  if (notificationsView && activeUser && !document.hidden) loadNotifications(true);
  else refreshNotificationCount();
}, 30000);
async function loadNotifications(silent = false) {
  if (!activeUser || !notificationsView) return;
  const token = viewToken(),
    seq = ++notificationSequence;
  const valid = () => sameAccount(token) && notificationsView && seq === notificationSequence;
  try {
    const r = await accountRequest('auth/notifications', undefined, silent === true);
    if (!valid()) return;
    const list = accountEl('notification-list');
    list.replaceChildren();
    displayCount(r.unread);
    latestNotificationId = r.items.length ? r.items[0].id : 0;
    accountEl('read-notifications').disabled = !r.unread;
    accountMessage('notifications-message', '');
    if (!r.items.length)
      list.append(
        makeNode(
          'p',
          'account-help',
          'No notifications yet. New account and membership events will appear here.',
        ),
      );
    for (const item of r.items) {
      const row = makeNode('article', 'settings-row');
      row.dataset.unread = String(!item.seen);
      const info = makeNode('div', 'settings-row-info');
      info.append(
        makeNode('strong', '', item.message),
        makeNode('span', 'account-help', utcDate(item.created_at)),
      );
      row.append(info);
      if (!item.seen) row.append(makeNode('span', 'account-tag', 'Unread'));
      list.append(row);
    }
  } catch (e) {
    if (valid()) accountMessage('notifications-message', e.message);
  }
}
accountEl('refresh-notifications').onclick = loadNotifications;
accountEl('read-notifications').onclick = async () => {
  const token = viewToken();
  if (!activeUser || !notificationsView) return;
  const b = accountEl('read-notifications');
  b.disabled = true;
  try {
    await accountRequest('auth/notifications/read', { through: latestNotificationId });
    if (sameAccount(token)) await loadNotifications();
  } catch (e) {
    if (sameAccount(token)) {
      accountMessage('notifications-message', e.message);
      b.disabled = false;
    }
  }
};
function loadSettings() {
  if (!activeUser || !settingsView) return;
  window.cvFirebase?.settings();
  accountEl('view-full-activity').hidden = !currentMembership();
  accountEl('settings-name').value = activeUser.name;
  accountEl('settings-email').value = activeUser.email;
  accountEl('settings-email-state').textContent =
    activeUser.role === 'admin'
      ? 'Administrator account. Email recovery is disabled.'
      : activeUser.email_verified
        ? 'Email verified.'
        : 'Email not verified.';
  loadSessionCount();
  loadActivity();
}
async function loadSessionCount() {
  const token = viewToken();
  try {
    const r = await accountRequest('auth/settings/sessions');
    if (sameAccount(token) && settingsView)
      accountEl('settings-session-count').textContent =
        `${r.other_sessions} other active session(s). This session is not included.`;
  } catch (e) {
    if (sameAccount(token) && settingsView) accountEl('settings-session-count').textContent = e.message;
  }
}
accountEl('settings-session-refresh').onclick = loadSessionCount;
async function loadActivity() {
  const token = viewToken();
  if (!activeUser || !settingsView) return;
  try {
    const r = await accountRequest('auth/activity?limit=3', undefined, true);
    if (!sameAccount(token) || !settingsView) return;
    const list = accountEl('activity-list');
    list.replaceChildren();
    accountMessage('activity-message', '');
    if (!r.items.length) list.append(makeNode('p', 'account-help', 'No processing history yet.'));
    for (const item of r.items.slice(0, 3)) {
      const row = makeNode('article', 'settings-row'),
        info = makeNode('div', 'settings-row-info');
      info.append(
        makeNode(
          'strong',
          '',
          item.name ||
            {
              analyze: 'Video analysis',
              download: 'Video download',
              trim: 'Visual trim / preview',
              audio: 'Audio extraction',
              upscale: 'AI video enhancement',
            }[item.kind] ||
            capital(item.kind),
        ),
        makeNode('span', 'account-help', utcDate(item.created_at)),
      );
      const tag = makeNode(
        'span',
        'account-tag',
        {
          done: 'Completed',
          error: 'Failed',
          cancelled: 'Cancelled',
          interrupted: 'Interrupted',
          cancelling: 'Cancelling',
          started: 'Queued',
          queued: 'Queued',
          processing: 'In progress',
          downloading: 'In progress',
        }[item.status] || 'In progress',
      );
      tag.dataset.status =
        item.status === 'done' ? 'approved' : item.status === 'error' ? 'rejected' : 'pending';
      row.append(info, tag);
      list.append(row);
    }
  } catch (e) {
    if (sameAccount(token) && settingsView) accountMessage('activity-message', e.message);
  }
}
accountEl('refresh-activity').onclick = loadActivity;
accountEl('view-full-activity').onclick = () => goToJobs();
function bindSettingsForm(id, message, handler) {
  accountEl(id).onsubmit = async (e) => {
    e.preventDefault();
    if (!activeUser || !settingsView) return;
    const token = viewToken(),
      b = e.currentTarget.querySelector('button[type=submit]');
    b.disabled = true;
    accountMessage(message, '');
    try {
      await handler(token);
    } catch (err) {
      if (sameAccount(token)) accountMessage(message, err.message);
    } finally {
      b.disabled = false;
    }
  };
}
bindSettingsForm('settings-name-form', 'settings-name-message', async (token) => {
  const r = await accountRequest('auth/settings/name', { name: accountEl('settings-name').value });
  if (sameAccount(token)) {
    await showAccount(r.user);
    accountMessage('settings-name-message', 'Display name saved.', true);
  }
});
bindSettingsForm('settings-password-form', 'settings-password-message', async (token) => {
  try {
    const password = accountEl('settings-new').value,
      confirm = accountEl('settings-confirm').value;
    if (password !== confirm) throw new Error('Passwords do not match.');
    await accountRequest('auth/settings/password', {
      current: accountEl('settings-current').value,
      password,
      confirm,
    });
    if (sameAccount(token)) {
      accessToken = '';
      window.cvSession?.clear();
      alert('Password changed. Log in again with your new password.');
      location.reload();
    }
  } finally {
    for (const id of ['settings-current', 'settings-new', 'settings-confirm']) accountEl(id).value = '';
  }
});
bindSettingsForm('settings-revoke-form', 'settings-revoke-message', async (token) => {
  try {
    const r = await accountRequest('auth/settings/revoke', {
      current: accountEl('settings-revoke-password').value,
    });
    if (sameAccount(token)) {
      accountMessage('settings-revoke-message', `${r.revoked} other session(s) signed out.`, true);
      await loadSessionCount();
    }
  } finally {
    accountEl('settings-revoke-password').value = '';
  }
});
