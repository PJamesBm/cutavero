(() => {
  const el = (id) => document.getElementById(id);
  const icon = el('vg-gift-toggle'),
    dialog = el('vg-gift-dialog'),
    claim = el('vg-gift-claim');
  let data = null,
    session = '',
    serial = 0,
    timer = null,
    sending = false,
    autoWanted = false;
  const eligible = () =>
    activeUser?.role === 'user' &&
    activeUser.plan === 'free' &&
    activeUser.status === 'approved' &&
    !activeUser.verification_required;
  const same = (t) => t === accessToken && eligible();
  const available = () => data && ['offered', 'claimed'].includes(data.state);
  const seenKey = () => `videograb:ai-launch-gift:v1.1:${activeUser?.id}`;
  const seen = new Set();
  function remembered() {
    try {
      return seen.has(seenKey()) || localStorage.getItem(seenKey()) === '1';
    } catch (_) {
      return seen.has(seenKey());
    }
  }
  function remember() {
    const key = seenKey();
    seen.add(key);
    try {
      localStorage.setItem(key, '1');
    } catch (_) {}
  }
  function draw() {
    icon.hidden = !eligible() || !available();
    icon.dataset.claimed = String(data?.state === 'claimed');
    const claimed = data?.state === 'claimed';
    el('vg-gift-eyebrow').textContent = claimed ? 'GIFT CLAIMED' : 'YOUR v1.1 LAUNCH GIFT';
    el('vg-gift-title').textContent = claimed ? 'Your AI job is ready.' : 'Try AI enhancement. Free.';
    claim.textContent = claimed ? 'Use my free AI job' : 'Claim my free AI job';
    claim.disabled = sending || !available();
    el('vg-gift-later').textContent = claimed ? 'Use later' : 'Maybe later';
    const expiry = data?.expires_at;
    el('vg-gift-expiry').textContent = expiry
      ? `${claimed ? 'Use' : 'Claim'} by ${new Date(expiry * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`
      : '';
    if (!available() && dialog.open) dialog.close();
  }
  function open() {
    if (eligible() && available() && !dialog.open && !el('vg-release-dialog').open) {
      el('vg-gift-error').textContent = '';
      dialog.showModal();
      remember();
    }
  }
  function autoOpen() {
    if (autoWanted && data?.state === 'offered' && !remembered() && !el('vg-release-dialog').open) {
      autoWanted = false;
      open();
    }
  }
  window.vgSyncGift = async (auto = false) => {
    const token = accessToken,
      seq = ++serial;
    if (session !== token) {
      session = token;
      data = null;
      autoWanted = false;
      sending = false;
      clearTimeout(timer);
      if (dialog.open) dialog.close();
    }
    if (auto) autoWanted = true;
    if (!eligible()) {
      data = null;
      autoWanted = false;
      clearTimeout(timer);
      draw();
      return;
    }
    try {
      const result = await accountRequest('upscale/trial');
      if (seq !== serial || !same(token)) return;
      data = result;
      draw();
      autoOpen();
      clearTimeout(timer);
      if (available())
        timer = setTimeout(
          () => {
            window.vgSyncGift();
            window.vgSyncAi?.();
          },
          Math.max(1000, (data.expires_at - data.server_now) * 1000 + 300),
        );
    } catch (_) {
      if (seq === serial && same(token)) {
        data = null;
        draw();
      }
    }
  };
  icon.onclick = async () => {
    await window.vgSyncGift();
    open();
  };
  el('vg-gift-close').onclick = el('vg-gift-later').onclick = () => dialog.close();
  async function go() {
    dialog.close();
    if (typeof goToWorkspace === 'function') goToWorkspace();
    await window.vgSyncAi?.();
    requestAnimationFrame(() => el('vg-ai-enhance').scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }
  claim.onclick = async () => {
    if (sending || !eligible() || !available()) return;
    if (data.state === 'claimed') {
      go();
      return;
    }
    const token = accessToken;
    sending = true;
    draw();
    el('vg-gift-error').textContent = '';
    try {
      const result = await accountRequest('upscale/trial/claim', {});
      if (!same(token)) return;
      data = result;
      draw();
      if (data.state === 'claimed') {
        window.vgSyncAi?.();
      } else el('vg-gift-error').textContent = 'This gift is no longer available.';
    } catch (e) {
      if (same(token)) el('vg-gift-error').textContent = e.message;
    } finally {
      if (same(token)) {
        sending = false;
        draw();
      }
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && eligible()) window.vgSyncGift();
  });
  window.vgSyncGift();
})();
