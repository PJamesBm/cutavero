(() => {
  const dialog = document.getElementById('vg-release-dialog');
  const seen = new Set();
  let key = null;
  window.vgShowReleaseNotes = (user) => {
    if (!user || user.id == null || dialog.open || typeof dialog.showModal !== 'function') return;
    const next = `videograb:release:v1.1.3:ai-restoration:${user.id}`;
    if (seen.has(next)) return;
    try {
      if (localStorage.getItem(next) === '1') return;
    } catch (_) {
      /* storage unavailable */
    }
    key = next;
    dialog.showModal();
  };
  function dismiss() {
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener('close', () => {
    if (!key) return;
    seen.add(key);
    try {
      localStorage.setItem(key, '1');
    } catch (_) {
      /* in-memory fallback */
    }
    key = null;
    window.vgSyncGift?.(true);
  });
  document.getElementById('vg-release-close').onclick = dismiss;
  document.getElementById('vg-release-done').onclick = dismiss;
})();
