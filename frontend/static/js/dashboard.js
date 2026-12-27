// Sidebar and profile menu.
const navAccount = accountEl('vg-account-nav');
const navToggle = accountEl('vg-profile-toggle');
const navDropdown = accountEl('vg-profile-dropdown');
const navBell = accountEl('open-notifications');
function closeProfileMenu(restoreFocus = false) {
  navDropdown.hidden = true;
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Open account menu');
  if (restoreFocus && !navAccount.hidden) navToggle.focus();
}
function openProfileMenu() {
  if (navAccount.hidden) return;
  navDropdown.hidden = false;
  navToggle.setAttribute('aria-expanded', 'true');
  navToggle.setAttribute('aria-label', 'Close account menu');
}
navToggle.onclick = () => (navDropdown.hidden ? openProfileMenu() : closeProfileMenu(true));
document.addEventListener('click', (e) => {
  if (!navDropdown.hidden && !navAccount.contains(e.target)) closeProfileMenu();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !navDropdown.hidden) {
    e.preventDefault();
    closeProfileMenu(true);
  }
});
navAccount.addEventListener('focusout', (e) => {
  if (e.relatedTarget && !navAccount.contains(e.relatedTarget)) closeProfileMenu();
});
function currentDashboardPage() {
  if (jobsView) return ['vg-side-jobs', 'Jobs', 'cv-jobs-title'];
  if (aiView)
    return window.cvStudioEditor === 'video'
      ? ['cv2-side-video', 'Video editor', 'cv2-video-title']
      : ['vg-side-ai', 'AI clip editor', 'vg-ai-title'];
  if (adminView) return ['open-admin', 'Admin dashboard', 'admin-title'];
  if (profileView) return ['open-profile', 'My profile', 'profile-title'];
  if (plansView) return ['open-plans', 'Membership plans', 'plans-title'];
  if (settingsView) return ['open-settings', 'Settings', 'settings-title'];
  if (notificationsView) return ['open-notifications', 'Notifications', 'notifications-title'];
  return [
    'vg-open-workspace',
    'Dashboard',
    activeUser?.status === 'approved' && !activeUser.verification_required ? null : 'pending-title',
  ];
}
function syncDashboardNavigation() {
  // Keep Refresh and Log out usable after a failed refresh
  navAccount.hidden = accountEl('account-panel').hidden;
  navBell.hidden = !activeUser;
  accountEl('vg-open-workspace').hidden = !activeUser;
  accountEl('vg-open-support').hidden = activeUser?.role !== 'user';
  if (activeUser) {
    accountEl('vg-avatar-initial').textContent = Array.from(activeUser.name || 'C')[0].toUpperCase();
    accountEl('vg-account-email').textContent = activeUser.email || '';
  }
  const approved = Boolean(currentMembership());
  accountEl('vg-sidebar').hidden = !approved;
  accountEl('vg-shell').classList.toggle('vg-has-sidebar', approved);
  const [id, label] = currentDashboardPage();
  for (const [button, selected] of [
    ['vg-side-home', id === 'vg-open-workspace'],
    ['vg-side-ai', id === 'vg-side-ai'],
    ['cv2-side-video', id === 'cv2-side-video'],
    ['vg-side-jobs', id === 'vg-side-jobs'],
  ]) {
    if (selected) accountEl(button).setAttribute('aria-current', 'page');
    else accountEl(button).removeAttribute('aria-current');
  }
  for (const item of navDropdown.querySelectorAll('.vg-menu-item')) {
    if (item.id === id && activeUser) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  accountEl('vg-workspace-nav').hidden = !activeUser || id === 'vg-open-workspace';
  accountEl('vg-current-page').textContent = label;
  accountEl('cv2-clip-view').hidden = window.cvStudioEditor === 'video';
  accountEl('cv2-video-view').hidden = window.cvStudioEditor !== 'video';
  accountEl('vg-ai-panel').setAttribute(
    'aria-labelledby',
    window.cvStudioEditor === 'video' ? 'cv2-video-title' : 'vg-ai-title',
  );
  if (navAccount.hidden) closeProfileMenu();
}
function focusDashboardPage() {
  if (!activeUser) return;
  const [, , headingId] = currentDashboardPage();
  const heading = headingId ? accountEl(headingId) : document.querySelector('#app-content .cvws-header h1');
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (heading && heading.getClientRects().length) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}
function goToWorkspace() {
  if (!activeUser) return;
  adminView = profileView = plansView = settingsView = notificationsView = aiView = jobsView = false;
  renderAccountView();
  closeProfileMenu();
  focusDashboardPage();
}
accountEl('vg-open-workspace').onclick = goToWorkspace;
accountEl('vg-back-workspace').onclick = goToWorkspace;
document.querySelector('.nav .logo').addEventListener('click', (e) => {
  if (activeUser && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    goToWorkspace();
  }
});
// Close the menu after the page handlers have run
for (const id of ['open-profile', 'open-plans', 'open-settings', 'open-admin', 'open-notifications']) {
  accountEl(id).addEventListener('click', () => {
    closeProfileMenu();
    focusDashboardPage();
  });
}
accountEl('vg-open-support').onclick = () => {
  if (activeUser?.role !== 'user') return;
  if (!settingsView) accountEl('open-settings').click();
  closeProfileMenu();
  const support = accountEl('user-support-title');
  support.tabIndex = -1;
  support.focus({ preventScroll: true });
  support.scrollIntoView({ block: 'start', behavior: 'instant' });
};
syncDashboardNavigation();

accountEl('vg-side-home').onclick = goToWorkspace;
accountEl('vg-ai-back').onclick = goToWorkspace;
accountEl('vg-side-ai').onclick = () => {
  if (!currentMembership()) return;
  adminView = profileView = plansView = settingsView = notificationsView = false;
  window.cvStudioEditor = 'clip';
  jobsView = false;
  aiView = true;
  renderAccountView();
  closeProfileMenu();
  focusDashboardPage();
};
accountEl('cv2-side-video').onclick = () => {
  if (!currentMembership()) return;
  adminView = profileView = plansView = settingsView = notificationsView = false;
  window.cvStudioEditor = 'video';
  jobsView = false;
  aiView = true;
  renderAccountView();
  closeProfileMenu();
  focusDashboardPage();
};
const platformRegion = document.querySelector('.vg-platforms');
if (platformRegion) {
  platformRegion.classList.remove('vg-static-carousel', 'vg-motion-opt-in', 'vg-carousel-paused');
}

// Remember the sidebar state
const vgSidebarToggle = accountEl('vg-sidebar-toggle');
const vgShell = accountEl('vg-shell');
let vgCollapsed = false;
try {
  vgCollapsed = localStorage.getItem('vg-sidebar-collapsed') === '1';
} catch (_) {}
function vgSetCollapsed(collapsed) {
  vgCollapsed = collapsed;
  vgShell.classList.toggle('vg-sidebar-collapsed', collapsed);
  vgSidebarToggle.setAttribute('aria-expanded', String(!collapsed));
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  vgSidebarToggle.setAttribute('aria-label', label);
  vgSidebarToggle.title = label;
  try {
    localStorage.setItem('vg-sidebar-collapsed', collapsed ? '1' : '0');
  } catch (_) {}
}
vgSidebarToggle.onclick = () => vgSetCollapsed(!vgCollapsed);
vgSetCollapsed(vgCollapsed);
const vgHeader = document.querySelector('header.nav');
function vgHeaderSize() {
  document.documentElement.style.setProperty(
    '--vg-header-height',
    Math.ceil(vgHeader.getBoundingClientRect().height) + 'px',
  );
}
vgHeaderSize();
if (typeof ResizeObserver === 'function') new ResizeObserver(vgHeaderSize).observe(vgHeader);
else window.addEventListener('resize', vgHeaderSize);

function goToJobs() {
  if (!currentMembership()) return;
  adminView = profileView = plansView = settingsView = notificationsView = aiView = false;
  jobsView = true;
  renderAccountView();
  closeProfileMenu();
  focusDashboardPage();
}
accountEl('vg-side-jobs').onclick = goToJobs;
accountEl('cv-jobs-start').onclick = goToWorkspace;
