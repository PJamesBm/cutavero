let accessToken = '';
let signupMode = false;
let activeUser = null;
let adminView = false;
let profileView = false;
let plansView = false;
let settingsView = false;
let notificationsView = false;
let aiView = false;
let jobsView = false;
let plansSequence = 0;
let reviewSequence = 0;
let usageRequestId = 0;
const accountEl = (id) => document.getElementById(id);
const accountPlans = {
  free: {
    label: 'Free',
    size: 500,
    quality: '1080p',
    height: 1080,
    target: 0,
    jobs: 5,
    aiDaily: 0,
    upscale: 'One-time 4K trial when available',
  },
  plus: {
    label: 'Plus',
    size: 2000,
    quality: '1440p',
    height: 1440,
    target: 1080,
    jobs: 30,
    aiDaily: 1,
    upscale: '1 AI enhancement/day · up to 1080p',
  },
  pro: {
    label: 'Pro',
    size: 10000,
    quality: '4320p',
    height: 4320,
    target: 2160,
    jobs: 100,
    aiDaily: 3,
    upscale: '3 AI enhancements/day · up to 2160p',
  },
  vip: {
    label: 'VIP',
    size: 10000,
    quality: '4320p',
    height: 4320,
    target: 2160,
    jobs: 100,
    aiDaily: 3,
    upscale: '3 AI enhancements/day · up to 2160p',
  },
};
function currentMembership() {
  if (!activeUser || activeUser.status !== 'approved' || activeUser.verification_required) return null;
  return accountPlans[activeUser.role === 'admin' ? 'vip' : activeUser.plan] || null;
}
const capital = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());
function authHeaders() {
  return { Authorization: `Bearer ${accessToken}` };
}
async function accountRequest(path, body, silent = false) {
  const end =
    !silent && path !== 'upscale/trial'
      ? window.cvLoading.begin({ title: window.cvLoading.accountTitle(path) })
      : () => {};
  try {
    const response = await fetch(API_BASE_URL + '/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || `Request failed (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    end();
  }
}
function accountMessage(id, text, success = false) {
  const el = accountEl(id);
  el.textContent = text;
  el.hidden = !text;
  el.dataset.kind = success ? 'success' : 'error';
}
function switchMode(next = !signupMode) {
  signupMode = next;
  accountEl('signup-name').hidden = !signupMode;
  accountEl('signup-confirm').hidden = !signupMode;
  accountEl('account-name').required = signupMode;
  accountEl('account-confirm').required = signupMode;
  accountEl('account-title').textContent = signupMode ? 'Create your account' : 'Welcome back';
  accountEl('account-intro').textContent = signupMode
    ? 'Register to request access to Cutavero. An administrator will review your account.'
    : 'Sign in to access your media workspace.';
  accountEl('login-btn').textContent = signupMode ? 'Sign up' : 'Log in';
  accountEl('switch-prompt').textContent = signupMode ? 'Already a member?' : 'New to Cutavero?';
  accountEl('switch-account').textContent = signupMode ? 'Log in' : 'Create an account';
  accountEl('access-password').autocomplete = signupMode ? 'new-password' : 'current-password';
  accountEl('password-hint').hidden = !signupMode;
  accountEl('access-password').value = '';
  accountEl('account-confirm').value = '';
  accountMessage('login-error', '');
}
accountEl('switch-account').onclick = () => location.assign(signupMode ? '/signin.html' : '/signup.html');
if (document.body.dataset.cvPage === 'signup') switchMode(true);
function showRegistrationSignIn() {
  switchMode(false);
  document.body.dataset.cvPage = 'signin';
  document.title = 'Sign in — Cutavero';
  try {
    history.replaceState(null, '', '/signin.html');
  } catch (_) {}
  syncPublicAuthNav();
}
function syncPublicAuthNav() {
  const current = document.body.dataset.cvPage;
  for (const a of accountEl('cv-public-nav').querySelectorAll('a')) {
    if (a.getAttribute('href') === `/${current}.html`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}
syncPublicAuthNav();
function renderAccountView() {
  if (!activeUser) return;
  const u = activeUser,
    approved = u.status === 'approved' && !u.verification_required,
    admin = approved && u.role === 'admin';
  if (!admin) adminView = false;
  if (!approved) {
    profileView = false;
    plansView = false;
    aiView = false;
    jobsView = false;
  }
  if (adminView || profileView || plansView || settingsView || notificationsView || aiView) jobsView = false;
  if (adminView || profileView || plansView || settingsView || notificationsView || jobsView) aiView = false;
  accountEl('cv-jobs-panel').hidden = !approved || !jobsView;
  accountEl('vg-ai-panel').hidden = !approved || !aiView;
  accountEl('open-settings').hidden = false;
  accountEl('open-notifications').hidden = false;
  accountEl('settings-panel').hidden = !settingsView;
  accountEl('notifications-panel').hidden = !notificationsView;
  accountEl('open-settings').setAttribute('aria-expanded', String(settingsView));
  accountEl('open-notifications').setAttribute('aria-expanded', String(notificationsView));
  accountEl('app-content').hidden =
    !approved ||
    adminView ||
    profileView ||
    plansView ||
    settingsView ||
    notificationsView ||
    aiView ||
    jobsView;
  accountEl('plans-panel').hidden = !approved || !plansView;
  if ((!approved || !plansView || u.role !== 'user') && accountEl('vg-membership-inquiry').open)
    closeInquiry();
  accountEl('open-plans').hidden = !approved;
  accountEl('open-plans').setAttribute('aria-expanded', String(plansView));
  accountEl('profile-panel').hidden = !approved || !profileView;
  accountEl('open-profile').hidden = !approved;
  accountEl('open-profile').setAttribute('aria-expanded', String(profileView));
  accountEl('pending-panel').hidden = approved || settingsView || notificationsView;
  accountEl('verify-account-link').hidden = !u.verification_required;
  accountEl('admin-panel').hidden = !adminView;
  accountEl('open-admin').hidden = !admin;
  accountEl('open-admin').setAttribute('aria-expanded', String(adminView));
  if (!approved && u.verification_required) {
    accountEl('pending-title').textContent = 'Verify your email';
    accountEl('pending-copy').textContent =
      'Confirm your email address, then refresh your status. Administrator approval is still required.';
  } else if (!approved) {
    accountEl('pending-title').textContent =
      u.status === 'pending' ? 'Awaiting approval' : 'Account access unavailable';
    accountEl('pending-copy').textContent =
      u.status === 'pending'
        ? 'Your registration has been received. Once an administrator approves your account, select Refresh status to access the tools.'
        : 'Your account is not approved for access. Contact the administrator if you need assistance.';
  }
  syncDashboardNavigation();
  window.cvRoute?.sync();
  window.cvLoading?.sync();
  window.vgSyncAi?.();
  window.vgSyncGift?.();
}
function syncAccountSummary(u) {
  activeUser = u;
  accountEl('cv-public-nav').hidden = true;
  document.body.dataset.cvPage = 'workspace';
  document.title = 'Cutavero — Create beyond the frame';
  accountEl('public-landing').hidden = true;
  accountEl('login-panel').hidden = true;
  accountEl('account-panel').hidden = false;
  const admin = u.role === 'admin',
    plan = accountPlans[u.plan] || accountPlans.free;
  accountEl('account-avatar').textContent = (u.name || 'C').charAt(0).toUpperCase();
  accountEl('account-status').textContent = u.name;
  accountEl('account-state').textContent = capital(u.status);
  accountEl('account-state').dataset.status = u.status;
  accountEl('account-plan').textContent = admin ? 'Administrator' : plan.label;
  accountEl('account-email-state').textContent = admin
    ? 'Admin managed'
    : u.email_verified
      ? 'Email verified'
      : 'Email unverified';
  accountEl('account-limits').hidden = true;
  accountEl('account-limits').textContent = '';
  renderAccountView();
  refreshMembershipControls();
}
// Startup screen
async function enterCutavero(u) {
  const splash = accountEl('cv-startup'),
    status = accountEl('cv-startup-status');
  const reduced = document.documentElement.dataset.cvMotion === 'reduced';
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  if (!splash || !status) {
    syncAccountSummary(u);
    return;
  }
  splash.classList.remove('cv-startup-exit');
  status.textContent = 'Signed in successfully';
  let modal = false;
  try {
    splash.showModal();
    modal = true;
  } catch (_) {
    splash.setAttribute('open', '');
  }
  splash.addEventListener('cancel', preventStartupCancel);
  try {
    await delay(reduced ? 200 : 1450);
    status.textContent = 'Loading your Cutavero workspace…';
    await delay(reduced ? 350 : 2100);
    status.textContent = 'Opening Cutavero…';
    syncAccountSummary(u);
    window.scrollTo(0, 0);
    await delay(reduced ? 150 : 650);
    if (!reduced) {
      splash.classList.add('cv-startup-exit');
      await delay(600);
    }
  } finally {
    if (modal && splash.open) splash.close();
    else splash.removeAttribute('open');
    splash.classList.remove('cv-startup-exit');
    splash.removeEventListener('cancel', preventStartupCancel);
  }
  if (typeof focusDashboardPage === 'function') focusDashboardPage();
}
function preventStartupCancel(e) {
  e.preventDefault();
}
async function showAccount(u, announceRelease = false) {
  if (announceRelease) {
    window.cvSession?.remember(accessToken);
    window.cvRoute?.prepare(u);
    await enterCutavero(u);
  } else syncAccountSummary(u);
  if (announceRelease) {
    window.vgShowReleaseNotes?.(u);
    window.vgSyncGift?.(true);
    if (settingsView) window.cvRestoreSupport?.();
    if (adminView) window.cvAdminTab?.select(window.cvAdminTab.current);
  }
  refreshNotificationCount();
  if (settingsView) loadSettings();
  if (notificationsView) loadNotifications();
  if (adminView) await Promise.all([loadUsers(), loadUpgradeReviews()]);
  if (profileView) await loadProfile();
  if (plansView) await loadPlans();
}
accountEl('open-admin').onclick = async () => {
  if (!activeUser || activeUser.role !== 'admin' || activeUser.status !== 'approved') return;
  adminView = true;
  profileView = false;
  plansView = false;
  settingsView = false;
  notificationsView = false;
  renderAccountView();
  if (adminView) await Promise.all([loadUsers(), loadUpgradeReviews()]);
};
accountEl('login-form').onsubmit = async (e) => {
  e.preventDefault();
  if (document.body.dataset.cvPage !== 'admin') {
    if (!window.cvFirebase?.enabled) {
      accountMessage('login-error', 'Verified sign-in is unavailable. Please try again later.');
      return;
    }
    return window.cvFirebase.submit();
  }
  if (signupMode && accountEl('access-password').value !== accountEl('account-confirm').value) {
    accountMessage('login-error', 'Passwords do not match.');
    return;
  }
  accountEl('login-btn').disabled = true;
  accountEl('switch-account').disabled = true;
  accountEl('landing-signup').disabled = true;
  accountEl('landing-login').disabled = true;
  accountMessage('login-error', '');
  try {
    const body = { email: accountEl('account-email').value, password: accountEl('access-password').value };
    if (signupMode) {
      body.name = accountEl('account-name').value;
      body.confirm = accountEl('account-confirm').value;
      const r = await accountRequest('auth/signup', body);
      switchMode();
      accountMessage('login-error', r.message, true);
    } else {
      const r = await accountRequest('auth/login', body);
      accessToken = r.token;
      await showAccount(r.user, true);
    }
  } catch (e) {
    accountMessage('login-error', e.message);
  } finally {
    accountEl('login-btn').disabled = false;
    accountEl('switch-account').disabled = false;
    accountEl('landing-signup').disabled = false;
    accountEl('landing-login').disabled = false;
    accountEl('access-password').value = '';
    accountEl('account-confirm').value = '';
  }
};
accountEl('refresh-account').onclick = async () => {
  const btn = accountEl('refresh-account');
  btn.disabled = true;
  try {
    await showAccount((await accountRequest('auth/me')).user);
  } catch (e) {
    if (e.status === 401) {
      window.cvSession?.expired();
      return;
    }
    accountEl('account-limits').textContent = e.message;
    accountEl('account-limits').hidden = false;
  } finally {
    btn.disabled = false;
  }
};
accountEl('logout-account').onclick = async () => {
  window.cvSession?.clear();
  try {
    await accountRequest('auth/logout', {});
  } catch (e) {
    alert('Server logout failed; session expires within 24 hours.');
  } finally {
    accessToken = '';
    window.cvSession?.clear();
    await window.cvFirebase?.signOut();
    location.replace('/');
  }
};
function makeNode(tag, cls, value) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (value !== undefined) el.textContent = value;
  return el;
}
function renewalAvailable(u) {
  const seconds = u.plan_expires - Math.floor(Date.now() / 1000);
  return (
    u.role === 'user' &&
    u.status === 'approved' &&
    !u.verification_required &&
    ['plus', 'pro'].includes(u.plan) &&
    !!u.plan_expires &&
    seconds > 0 &&
    seconds <= 7 * 86400
  );
}
function remainingTerm(u) {
  if (!u.plan_expires) return u.plan === 'free' ? 'No timed membership term.' : 'No scheduled expiration.';
  const seconds = Math.max(0, u.plan_expires - Math.floor(Date.now() / 1000));
  if (!seconds) return 'Term ended. Refresh status to update your membership.';
  if (seconds < 3600) return 'Less than 1 hour remaining.';
  const days = Math.floor(seconds / 86400),
    hours = Math.floor((seconds % 86400) / 3600);
  return `${days ? days + ' day(s), ' : ''}${hours} hour(s) remaining · Contact your administrator for renewal.`;
}
function membershipTerm(u) {
  return u.role === 'admin'
    ? 'Administrator access'
    : u.plan === 'free'
      ? 'Free membership'
      : u.plan_expires
        ? `Expires ${new Date(u.plan_expires * 1000).toLocaleString()}`
        : 'No expiration (manual assignment)';
}
function renderMembershipHistory(id, events, admin = false) {
  const list = accountEl(id);
  list.replaceChildren();
  if (!events?.length) list.append(makeNode('p', 'account-help', 'No membership changes recorded yet.'));
  for (const e of events || []) {
    const row = makeNode('article', 'upgrade-row'),
      info = makeNode('div', 'admin-identity');
    if (admin) info.append(makeNode('strong', '', e.email));
    info.append(
      makeNode('strong', '', `${capital(e.old_plan)} → ${capital(e.new_plan)}`),
      makeNode(
        'span',
        'account-help',
        `${capital(e.reason)} · ${new Date(e.created * 1000).toLocaleString()}`,
      ),
      makeNode(
        'span',
        'account-help',
        e.new_expires ? 'Ends ' + new Date(e.new_expires * 1000).toLocaleString() : 'No expiration',
      ),
    );
    row.append(info);
    list.append(row);
  }
}
async function loadUsers() {
  const container = accountEl('admin-users'),
    refresh = accountEl('refresh-users');
  refresh.disabled = true;
  accountMessage('admin-message', '');
  container.replaceChildren(makeNode('p', 'account-help', 'Loading accounts…'));
  try {
    const r = await accountRequest('admin/users');
    const users = r.users;
    renderMembershipHistory('admin-membership-history', r.membership_events, true);
    container.replaceChildren();
    accountEl('admin-count').textContent = `${users.length} shown`;
    const stats = accountEl('admin-stats');
    stats.replaceChildren();
    for (const [label, count] of [
      ['Accounts shown', users.length],
      ['Pending', users.filter((u) => u.status === 'pending').length],
      ['Approved', users.filter((u) => u.status === 'approved').length],
      ['Suspended', users.filter((u) => u.status === 'suspended').length],
    ]) {
      const card = makeNode('div', 'admin-stat');
      card.append(makeNode('span', 'account-help', label), makeNode('strong', '', String(count)));
      stats.append(card);
    }
    if (!users.length) container.append(makeNode('p', 'account-help', 'No registered accounts.'));
    for (const u of users) {
      const row = makeNode('article', 'admin-user');
      const identity = makeNode('div', 'admin-identity');
      identity.append(makeNode('strong', '', u.name), makeNode('span', 'account-help', u.email));
      const tags = makeNode('div', 'account-tags');
      const statusTag = makeNode('span', 'account-tag', capital(u.status));
      statusTag.dataset.status = u.status;
      const planTag = makeNode(
        'span',
        'account-tag',
        u.role === 'admin' ? 'Administrator' : accountPlans[u.plan]?.label || capital(u.plan),
      );
      tags.append(
        statusTag,
        planTag,
        makeNode(
          'span',
          'account-tag',
          u.role === 'admin' ? 'Admin managed' : u.email_verified ? 'Email verified' : 'Email unverified',
        ),
      );
      identity.append(tags, makeNode('span', 'account-help', membershipTerm(u)));
      row.append(identity);
      if (u.role !== 'admin') {
        const controls = makeNode('div', 'admin-controls');
        function select(label, values, current) {
          const field = makeNode('label', 'admin-field', label);
          const s = makeNode('select', '');
          for (const v of values) {
            const o = makeNode('option', '', capital(v));
            o.value = v;
            s.append(o);
          }
          s.value = current;
          field.append(s);
          controls.append(field);
          return s;
        }
        const status = select('Status', ['pending', 'approved', 'rejected', 'suspended'], u.status),
          plan = select('Membership', ['free', 'plus', 'pro', 'vip'], u.plan);
        const duration = select('Duration', ['keep', '7', '30', '90', 'permanent'], 'keep');
        const labels = {
          keep: 'Keep / no expiry on change',
          7: '7 days',
          30: '30 days',
          90: '90 days',
          permanent: 'No expiry',
        };
        for (const option of duration.options) option.textContent = labels[option.value];
        const save = makeNode('button', 'account-button admin-save', 'Save');
        save.type = 'button';
        save.onclick = async () => {
          save.disabled = true;
          status.disabled = true;
          plan.disabled = true;
          duration.disabled = true;
          try {
            await accountRequest(`admin/users/${u.id}`, {
              status: status.value,
              plan: plan.value,
              duration: duration.value,
            });
            await loadUsers();
            accountMessage('admin-message', 'Account updated.', true);
          } catch (e) {
            accountMessage('admin-message', e.message);
          } finally {
            save.disabled = false;
            status.disabled = false;
            plan.disabled = false;
            duration.disabled = false;
          }
        };
        controls.append(save);
        row.append(controls);
      }
      container.append(row);
    }
  } catch (e) {
    container.replaceChildren();
    accountEl('admin-stats').replaceChildren();
    accountEl('admin-count').textContent = '';
    accountMessage('admin-message', e.message);
  } finally {
    refresh.disabled = false;
  }
}
accountEl('refresh-users').onclick = () => Promise.all([loadUsers(), loadUpgradeReviews()]);

// Usage
accountEl('open-profile').onclick = async () => {
  if (activeUser?.status !== 'approved') return;
  profileView = true;
  adminView = false;
  plansView = false;
  settingsView = false;
  notificationsView = false;
  renderAccountView();
  if (profileView) await loadProfile();
};
accountEl('refresh-usage').onclick = loadProfile;
async function loadProfile() {
  if (!profileView || activeUser?.status !== 'approved') return;
  const id = ++usageRequestId;
  const token = accessToken;
  const btn = accountEl('refresh-usage');
  btn.disabled = true;
  accountEl('profile-data').hidden = true;
  accountMessage('profile-error', '');
  try {
    const { user, usage, membership_events } = await accountRequest('auth/usage');
    if (id !== usageRequestId || token !== accessToken || !profileView) return;
    syncAccountSummary(user);
    if (!profileView) return;
    const set = (key, text) => {
      accountEl('profile-' + key).textContent = text;
    };
    const format = (n) => Number(n).toLocaleString('en-US');
    const label = user.role === 'admin' ? 'Administrator' : capital(user.plan);
    set('avatar', (user.name || 'C').charAt(0).toUpperCase());
    set('name', user.name);
    set('email', user.email);
    set('status', capital(user.status));
    accountEl('profile-status').dataset.status = user.status;
    set('plan', label);
    set('benefit-plan', label);
    set('term', membershipTerm(user));
    set('countdown', remainingTerm(user));
    renderMembershipHistory('profile-membership-history', membership_events);
    set('day', usage.day + ' UTC');
    const unlimited = usage.daily_limit === null;
    set('used', unlimited ? 'Not tracked' : format(usage.used));
    set('remaining', unlimited ? 'Unlimited' : format(usage.remaining));
    set('allowance', unlimited ? 'Unlimited' : format(usage.daily_limit));
    const progress = accountEl('profile-progress');
    progress.hidden = unlimited;
    progress.max = Math.max(1, usage.daily_limit || 1);
    progress.value = unlimited ? 0 : Math.min(usage.used, progress.max);
    set(
      'reset',
      unlimited
        ? 'No daily job limit for administrators.'
        : 'Next reset: ' + new Date(usage.resets_at).toLocaleString() + ' (your device time).',
    );
    set('file', format(usage.file_limit_mib) + ' MiB');
    set('height', usage.video_height + 'p');
    set(
      'upscale',
      user.role === 'admin'
        ? 'Up to 2160p · no daily AI limit'
        : usage.upscale_height
          ? `Up to ${usage.upscale_height}p · ${accountPlans[user.plan]?.aiDaily || 0} AI ${accountPlans[user.plan]?.aiDaily === 1 ? 'job' : 'jobs'}/day when enabled`
          : 'Not included',
    );
    set('updated', 'Last checked: ' + new Date().toLocaleTimeString());
    accountEl('profile-data').hidden = false;
  } catch (e) {
    if (id === usageRequestId && profileView)
      accountMessage('profile-error', e.message + ' Use Refresh status if your account access has changed.');
  } finally {
    if (id === usageRequestId) btn.disabled = false;
  }
}

// Membership requests go through support tickets
const planRank = { free: 0, plus: 1, pro: 2, vip: 3 };
let inquiryPlan = null,
  inquirySending = false;
const inquiryDialog = accountEl('vg-membership-inquiry');
function resetInquiry() {
  inquiryPlan = null;
  accountMessage('vg-inquiry-message', '');
  accountEl('vg-inquiry-form').reset();
  accountEl('vg-inquiry-body').disabled = false;
  accountEl('vg-inquiry-send').disabled = false;
  accountEl('vg-inquiry-send').textContent = 'Send to administrator';
}
function closeInquiry() {
  if (inquiryDialog.open) inquiryDialog.close();
  resetInquiry();
}
function openInquiry(key) {
  if (
    inquirySending ||
    inquiryDialog.open ||
    !plansView ||
    activeUser?.role !== 'user' ||
    activeUser.status !== 'approved' ||
    activeUser.verification_required ||
    !['plus', 'pro'].includes(key)
  )
    return;
  resetInquiry();
  inquiryPlan = key;
  accountEl('vg-inquiry-plan').textContent = capital(key);
  accountEl('vg-inquiry-price').textContent = previewPrices[key];
  accountEl('vg-inquiry-body').value =
    `Hello, I would like to inquire about the ${capital(key)} membership. Please let me know the next steps.`;
  inquiryDialog.showModal();
  accountEl('vg-inquiry-title').focus();
}
accountEl('vg-inquiry-close').onclick = () => {
  if (!inquirySending) closeInquiry();
};
inquiryDialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (!inquirySending) closeInquiry();
});
accountEl('vg-inquiry-inbox').onclick = () => {
  if (!inquirySending) {
    closeInquiry();
    accountEl('vg-open-support').click();
  }
};
accountEl('vg-upscale-plans').onclick = () => accountEl('open-plans').click();
accountEl('vg-inquiry-form').onsubmit = async (e) => {
  e.preventDefault();
  if (
    inquirySending ||
    !plansView ||
    activeUser?.role !== 'user' ||
    activeUser.status !== 'approved' ||
    activeUser.verification_required ||
    !['plus', 'pro'].includes(inquiryPlan)
  )
    return;
  const token = accessToken,
    uid = activeUser.id,
    key = inquiryPlan,
    btn = accountEl('vg-inquiry-send');
  const current = () =>
    token === accessToken && uid === activeUser?.id && inquiryPlan === key && inquiryDialog.open;
  const body = accountEl('vg-inquiry-body').value.trim();
  if (body.length < 10 || body.length > 1800) {
    accountMessage('vg-inquiry-message', 'Enter a message of 10–1800 characters.');
    return;
  }
  inquirySending = true;
  btn.disabled = true;
  btn.textContent = 'Sending…';
  accountEl('vg-inquiry-close').disabled = true;
  accountEl('vg-inquiry-inbox').disabled = true;
  accountEl('vg-inquiry-body').disabled = true;
  accountMessage('vg-inquiry-message', '');
  try {
    const result = await accountRequest('auth/support', {
      category: 'membership',
      subject: `${capital(key)} membership inquiry`,
      body: `Requested plan: ${capital(key)}\n\n${body}`,
    });
    if (current()) {
      accountMessage(
        'vg-inquiry-message',
        `Request #${result.id} sent. Check your support messages for a reply. No membership or payment has been activated.`,
        true,
      );
      btn.textContent = 'Request sent';
    }
  } catch (err) {
    if (current()) {
      accountMessage('vg-inquiry-message', err.message);
      btn.disabled = false;
      btn.textContent = 'Send to administrator';
      accountEl('vg-inquiry-body').disabled = false;
    }
  } finally {
    inquirySending = false;
    accountEl('vg-inquiry-close').disabled = false;
    accountEl('vg-inquiry-inbox').disabled = false;
  }
};
const previewPrices = { free: '₱0', plus: '₱99', pro: '₱249' };
accountEl('open-plans').onclick = async () => {
  if (activeUser?.status !== 'approved') return;
  closeInquiry();
  plansView = true;
  adminView = false;
  profileView = false;
  settingsView = false;
  notificationsView = false;
  renderAccountView();
  if (plansView) await loadPlans();
};
accountEl('refresh-plans').onclick = async () => {
  try {
    await showAccount((await accountRequest('auth/me')).user);
  } catch (e) {
    accountMessage('plans-message', e.message);
  }
};
function requestTag(status) {
  const tag = makeNode('span', 'account-tag', capital(status));
  tag.dataset.status = status;
  return tag;
}
function requestButton(label, handler, primary = false) {
  const b = makeNode('button', primary ? 'account-button admin-save' : 'account-button', label);
  b.type = 'button';
  b.onclick = handler;
  return b;
}
async function loadPlans() {
  if (!plansView || activeUser?.status !== 'approved') return;
  const seq = ++plansSequence,
    token = accessToken,
    uid = activeUser.id;
  const valid = () => seq === plansSequence && token === accessToken && uid === activeUser?.id && plansView;
  const cards = accountEl('plan-cards'),
    history = accountEl('my-upgrades');
  accountEl('plans-term').textContent = '';
  cards.replaceChildren();
  history.replaceChildren(makeNode('p', 'account-help', 'Loading membership requests…'));
  accountMessage('plans-message', '');
  try {
    const { requests } = await accountRequest('auth/upgrades');
    if (!valid()) return;
    const fresh = (await accountRequest('auth/me')).user;
    if (!valid()) return;
    syncAccountSummary(fresh);
    if (!valid()) return;
    accountEl('plans-term').textContent = membershipTerm(activeUser) + ' · ' + remainingTerm(activeUser);
    for (const key of ['free', 'plus', 'pro']) {
      const plan = accountPlans[key],
        card = makeNode('article', 'panel plan-card');
      const current = activeUser.role !== 'admin' && activeUser.plan === key;
      if (current) card.classList.add('plan-current');
      card.append(makeNode('h3', '', plan.label));
      if (current) card.append(makeNode('span', 'plan-current-label', 'Your current plan'));
      const price = makeNode('div', 'plan-price', previewPrices[key]);
      price.append(makeNode('span', '', ' / month'));
      card.append(price);
      const features = makeNode('ul', 'plan-features');
      for (const label of [
        `${plan.size.toLocaleString('en-US')} MiB per media download (AI has separate limits)`,
        `Up to ${plan.height}p download video height`,
        `${plan.jobs} total processing jobs per UTC day`,
        'Audio extraction and trimming',
        key === 'free' ? 'One-time 4K launch trial when available' : 'AI restoration when enabled',
      ])
        features.append(makeNode('li', '', label));
      card.append(features);
      const summary = makeNode('div', 'plan-summary');
      summary.append(
        makeNode('span', '', key === 'free' ? 'AI launch gift' : 'AI restoration allowance'),
        makeNode(
          'strong',
          '',
          key === 'free'
            ? 'One job when eligible'
            : `${plan.aiDaily} / day · ${plan.target === 2160 ? '4K' : plan.target + 'p'} output`,
        ),
      );
      card.append(summary);
      if (key !== 'free') {
        card.append(makeNode('p', 'membership-note', 'Indicative price · confirm with administrator.'));
        const ai = makeNode('div', 'vg-plan-ai');
        ai.append(
          makeNode('strong', '', 'AI video enhancement'),
          makeNode(
            'p',
            'account-help',
            `Fast AI or High-quality AI · restore or upscale to ${plan.target}p when enabled`,
          ),
          makeNode(
            'p',
            'account-help',
            'When the upgraded engine is enabled, high-quality mode uses RealBasicVSR for supported 144p–480p landscape inputs and Real-ESRGAN x4plus otherwise. Fast AI uses General x4v3.',
          ),
          makeNode(
            'p',
            'account-help',
            `${plan.aiDaily} AI ${plan.aiDaily === 1 ? 'job' : 'jobs'} per UTC day (also counts toward your daily jobs) · 100 MiB input · 10 seconds · up to 720p input / 30 FPS · 250 MiB output · 30-minute timeout. One AI job globally at a time. Output resolution does not guarantee native detail; processing speed varies.`,
          ),
        );
        card.append(ai);
        const button = requestButton('Form to administrator', () => openInquiry(key), true);
        button.disabled = activeUser.role !== 'user';
        card.append(button);
      } else {
        card.append(
          makeNode(
            'p',
            'account-help',
            'One-time launch gift when offered and claimed: up to 4K output, 10 seconds, 100 MiB upload, up to 720p input / 30 FPS. Not a recurring AI allowance.',
          ),
        );
        const button = makeNode('button', 'account-button', current ? 'Current plan' : 'Free membership');
        button.type = 'button';
        button.disabled = true;
        card.append(button);
      }
      cards.append(card);
    }
    if (activeUser.role === 'admin' || activeUser.plan === 'vip')
      cards.append(
        makeNode(
          'p',
          'membership-note',
          'Your administrator or VIP membership is assigned privately and is not offered for purchase.',
        ),
      );
    history.replaceChildren();
    if (!requests.length) history.append(makeNode('p', 'account-help', 'No membership requests yet.'));
    for (const r of requests) {
      const row = makeNode('article', 'upgrade-row'),
        info = makeNode('div', 'admin-identity');
      info.append(
        makeNode(
          'strong',
          '',
          r.kind === 'renewal'
            ? `${capital(r.target_plan)} · 30-day renewal`
            : `${capital(r.from_plan)} → ${capital(r.target_plan)}`,
        ),
        makeNode('span', 'account-help', new Date(r.created_at).toLocaleString()),
        requestTag(r.status),
      );
      row.append(info);
      if (r.status === 'pending')
        row.append(
          requestButton('Cancel request', async () => {
            if (!valid() || !confirm('Cancel this membership request?')) return;
            try {
              await accountRequest(`auth/upgrades/${r.id}/cancel`, {});
              if (valid()) await loadPlans();
            } catch (e) {
              if (valid()) accountMessage('plans-message', e.message);
            }
          }),
        );
      history.append(row);
    }
  } catch (e) {
    if (valid()) {
      history.replaceChildren();
      accountMessage('plans-message', e.message);
    }
  }
}
accountEl('refresh-upgrades').onclick = loadUpgradeReviews;
async function loadUpgradeReviews() {
  if (!adminView || activeUser?.role !== 'admin') return;
  const seq = ++reviewSequence,
    token = accessToken,
    valid = () =>
      seq === reviewSequence && adminView && token === accessToken && activeUser?.role === 'admin';
  const list = accountEl('admin-upgrades');
  list.replaceChildren(makeNode('p', 'account-help', 'Loading upgrade requests…'));
  accountMessage('admin-upgrade-message', '');
  try {
    const { requests } = await accountRequest('admin/upgrades');
    if (!valid()) return;
    list.replaceChildren();
    if (!requests.length) list.append(makeNode('p', 'account-help', 'No membership upgrade requests.'));
    for (const r of requests) {
      const row = makeNode('article', 'upgrade-row'),
        info = makeNode('div', 'admin-identity');
      info.append(
        makeNode('strong', '', r.name),
        makeNode('span', 'account-help', r.email),
        makeNode(
          'span',
          '',
          r.kind === 'renewal'
            ? `${capital(r.target_plan)} · 30-day renewal`
            : `${capital(r.from_plan)} → ${capital(r.target_plan)}`,
        ),
        makeNode(
          'span',
          'account-help',
          `Current: ${capital(r.current_plan)} · ${capital(r.account_status)} · ${new Date(r.created_at).toLocaleString()}`,
        ),
        requestTag(r.status),
      );
      row.append(info);
      if (r.status === 'pending') {
        const actions = makeNode('div', 'upgrade-actions');
        for (const [label, decision] of [
          ['Reject', 'rejected'],
          [r.kind === 'renewal' ? 'Approve renewal' : 'Approve upgrade', 'approved'],
        ])
          actions.append(
            requestButton(
              label,
              async () => {
                if (
                  !valid() ||
                  !confirm(
                    decision === 'approved'
                      ? r.kind === 'renewal'
                        ? `Extend ${r.name}'s existing term by 30 days without payment?`
                        : `Grant 30 days of ${capital(r.target_plan)} to ${r.name} without payment?`
                      : 'Reject this request?',
                  )
                )
                  return;
                for (const b of actions.querySelectorAll('button')) b.disabled = true;
                try {
                  await accountRequest(`admin/upgrades/${r.id}`, { decision });
                  if (valid()) {
                    await Promise.all([loadUsers(), loadUpgradeReviews()]);
                    if (adminView) accountMessage('admin-upgrade-message', 'Request ' + decision + '.', true);
                  }
                } catch (e) {
                  if (valid()) {
                    accountMessage('admin-upgrade-message', e.message);
                    for (const b of actions.querySelectorAll('button')) b.disabled = false;
                  }
                }
              },
              decision === 'approved',
            ),
          );
        row.append(actions);
      }
      list.append(row);
    }
  } catch (e) {
    if (valid()) {
      list.replaceChildren();
      accountMessage('admin-upgrade-message', e.message);
    }
  }
}

// Open legal pages in a dialog so signed-in users keep their place
(() => {
  const dialog = accountEl('cv-info-dialog');
  let previous = null;
  for (const link of document.querySelectorAll('.footer a[href^="/about.html"]')) {
    link.addEventListener('click', (e) => {
      if (!activeUser || !accessToken || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)
        return;
      e.preventDefault();
      previous = link;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      const target = link.hash.slice(1);
      if (target === 'privacy' || target === 'terms')
        accountEl('cv-info-' + target).scrollIntoView({ block: 'start' });
      else accountEl('cv-info-title').focus({ preventScroll: true });
    });
  }
  for (const id of ['cv-info-close', 'cv-info-back']) accountEl(id).onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    previous?.focus({ preventScroll: true });
    previous = null;
  });
})();
