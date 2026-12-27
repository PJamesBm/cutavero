// Restores the session for this tab and handles Back and Forward. Tokens never go in the URL.
(() => {
  'use strict';
  const key = 'cv-session-v1';
  const root = document.documentElement;
  const read = () => {
    try {
      return sessionStorage.getItem(key) || '';
    } catch (_) {
      return '';
    }
  };
  const remember = (token) => {
    try {
      sessionStorage.setItem(key, token);
    } catch (_) {}
  };
  const clear = () => {
    try {
      sessionStorage.removeItem(key);
    } catch (_) {}
  };
  const validRoute =
    /^(workspace|jobs|clips|video-editor|profile|plans|settings|notifications|admin(?:\/(?:accounts|analytics|transactions|support))?)$/;
  const requested = () => {
    const hash = location.hash.slice(1);
    return validRoute.test(hash) ? hash : 'workspace';
  };
  let restoring = false,
    replaying = false,
    lastRoute = '',
    running = false;
  function routeFor(u, path) {
    if (!u) return 'workspace';
    const approved = u.status === 'approved' && !u.verification_required;
    if (path === 'settings' || path === 'notifications') return path;
    if (!approved) return 'workspace';
    if (path.startsWith('admin'))
      return u.role === 'admin' ? (path === 'admin' ? 'admin/accounts' : path) : 'workspace';
    return validRoute.test(path) ? path : 'workspace';
  }
  function current() {
    if (adminView) return 'admin/' + (window.cvAdminTab?.current || 'accounts');
    if (profileView) return 'profile';
    if (plansView) return 'plans';
    if (settingsView) return 'settings';
    if (notificationsView) return 'notifications';
    if (aiView) return window.cvStudioEditor === 'video' ? 'video-editor' : 'clips';
    if (jobsView) return 'jobs';
    return 'workspace';
  }
  function flags(path) {
    adminView = path.startsWith('admin/');
    profileView = path === 'profile';
    plansView = path === 'plans';
    settingsView = path === 'settings';
    notificationsView = path === 'notifications';
    aiView = path === 'clips' || path === 'video-editor';
    window.cvStudioEditor = path === 'video-editor' ? 'video' : 'clip';
    jobsView = path === 'jobs';
  }
  function write(path, replace) {
    if (location.pathname === '/' && location.hash === '#' + path) return;
    try {
      history[replace ? 'replaceState' : 'pushState']({ cvRoute: path }, '', '/#' + path);
    } catch (_) {}
  }
  function sync() {
    if (!activeUser || !accessToken) return;
    const path = current();
    if (lastRoute === path && location.pathname === '/' && location.hash === '#' + path) return;
    write(path, restoring || replaying || !lastRoute);
    lastRoute = path;
  }
  function prepare(user) {
    // A fresh login may follow a protected bookmark; roles are still checked server-side.
    const path = routeFor(user, requested());
    flags(path);
    if (adminView) window.cvAdminTab?.select(path.split('/')[1], true);
  }
  function loadView(path) {
    if (path === 'settings') {
      loadSettings();
      window.cvRestoreSupport?.();
    } else if (path === 'notifications') loadNotifications();
    else if (path === 'profile') loadProfile();
    else if (path === 'plans') loadPlans();
    else if (path.startsWith('admin/')) {
      loadUsers();
      loadUpgradeReviews();
    }
  }
  function replay() {
    if (!activeUser || !accessToken || restoring) return;
    const path = routeFor(activeUser, requested());
    if (path === current()) {
      write(path, true);
      lastRoute = path;
      return;
    }
    replaying = true;
    try {
      flags(path);
      if (adminView) window.cvAdminTab?.select(path.split('/')[1]);
      renderAccountView();
      closeProfileMenu();
      if (accountEl('cv-info-dialog').open) accountEl('cv-info-dialog').close();
      focusDashboardPage();
      loadView(path);
    } finally {
      replaying = false;
    }
  }
  window.cvRoute = { sync, prepare };
  window.addEventListener('popstate', replay);
  window.addEventListener('hashchange', replay);
  const screen = accountEl('cv-session-restore'),
    message = accountEl('cv-session-message'),
    actions = accountEl('cv-session-actions');
  function overlay(on) {
    if (on) {
      root.dataset.cvRestoring = 'true';
      screen.hidden = false;
    } else {
      delete root.dataset.cvRestoring;
      screen.hidden = true;
    }
  }
  function expired() {
    const role = activeUser?.role;
    clear();
    accessToken = '';
    activeUser = null;
    // Clear stale UI and wait for a fresh sign-in
    overlay(true);
    message.textContent = 'Your session ended. Please sign in again.';
    location.replace(
      (role === 'admin' || requested().startsWith('admin') ? '/admin-login.html' : '/signin.html') +
        '#' +
        requested(),
    );
  }
  window.cvSession = { remember, clear, expired };
  async function me(token) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(API_BASE_URL + '/api/auth/me', {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
        signal: controller.signal,
      });
      if (response.status === 401 || response.status === 403) {
        const error = new Error('Session ended');
        error.status = response.status;
        throw error;
      }
      if (!response.ok) throw new Error('Server unavailable');
      const data = await response.json();
      if (!data.user || !data.user.id) throw new Error('Invalid account response');
      return data.user;
    } finally {
      clearTimeout(timeout);
    }
  }
  async function restore() {
    if (running) return;
    const token = read();
    if (!token) {
      overlay(false);
      return;
    }
    running = true;
    restoring = true;
    overlay(true);
    message.textContent = 'Checking your session…';
    actions.hidden = true;
    try {
      const u = await me(token);
      if (read() !== token) {
        overlay(false);
        return;
      }
      accessToken = token;
      prepare(u);
      // Skip the startup screen and gift dialog on refresh.
      // showAccount synchronously updates the visible shell before any data loading awaits.
      const load = showAccount(u, false);
      restoring = false;
      overlay(false);
      if (settingsView) window.cvRestoreSupport?.();
      if (adminView) window.cvAdminTab?.select(current().split('/')[1]);
      await load;
    } catch (e) {
      if (e.status === 401 || e.status === 403) {
        expired();
        return;
      }
      message.textContent = 'Cannot reconnect to Cutavero. Your session has not been cleared.';
      actions.hidden = false;
      overlay(true);
    } finally {
      running = false;
      restoring = false;
    }
  }
  accountEl('cv-session-retry').onclick = restore;
  accountEl('cv-session-exit').onclick = async () => {
    const token = read();
    clear();
    accessToken = '';
    activeUser = null;
    try {
      await fetch(API_BASE_URL + '/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(5000),
      });
    } catch (_) {}
    location.replace('/');
  };
  // A browser can revive a document from its back-forward cache without running scripts.
  window.addEventListener('pageshow', async (e) => {
    if (!e.persisted) return;
    const token = read();
    if (token !== accessToken) {
      location.reload();
      return;
    }
    if (token && activeUser) {
      try {
        await me(token);
      } catch (err) {
        if (err.status === 401 || err.status === 403) expired();
      }
    }
  });
  if (read()) restore();
  else overlay(false);
})();
