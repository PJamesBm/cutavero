/* Shared frontend appearance. No account or backend state. */
(function () {
  'use strict';
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (_) {}
  root.dataset.theme = saved === 'light' ? 'light' : 'dark'; // Cutavero opens at night unless you choose day
  function applyMotion() {
    root.dataset.cvMotion = 'full'; // cv-full-motion-v1
    window.dispatchEvent(new Event('cv-motion-change'));
  }
  applyMotion();
  if (/^\/(?:index\.html|signin\.html|signup\.html|admin-login\.html)?$/.test(location.pathname)) {
    try { if (sessionStorage.getItem('cv-session-v1')) root.dataset.cvRestoring = 'true'; } catch (_) {}
  }
  function init() {
    for (const select of document.querySelectorAll('[data-cv-motion-select]')) {
      const label = select.closest('.cv-motion-control');
      const card = select.closest('.settings-card');
      // Remove only the obsolete, dedicated animation card, never other settings.
      if (card && card.querySelector('h3')?.textContent.trim() === 'Appearance' && card.querySelectorAll('button,input,select,textarea,a').length === 1) card.remove();
      else if (label) label.remove(); else select.remove();
    }
    const toggle = document.getElementById('theme-toggle');
    if (!toggle) return;
    let busy = false, timer;
    function setLabel() {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      toggle.setAttribute('aria-label', `Switch to ${next} mode`);
      toggle.title = `Switch to ${next} mode`;
    }
    setLabel();
    toggle.addEventListener('click', () => {
      if (busy) return;
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      function change() { root.dataset.theme = next; setLabel(); try { localStorage.setItem('theme', next); } catch (_) {} }
      if (typeof document.startViewTransition === 'function') {
        busy = true; root.classList.add('cr-theme-snapshot');
        try {
          const transition = document.startViewTransition(change);
          transition.finished.catch(() => {}).finally(() => { root.classList.remove('cr-theme-snapshot'); busy = false; });
          return;
        } catch (_) { root.classList.remove('cr-theme-snapshot'); busy = false; }
      }
      clearTimeout(timer); root.classList.add('cr-theme-fade');
      // Flush the transition style before changing the theme values.
      void root.offsetWidth; change();
      timer = setTimeout(() => root.classList.remove('cr-theme-fade'), 480);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true}); else init();
})();
/* If the opening never finishes loading, show the page anyway. */
setTimeout(function(){var e=document.querySelector('.lx-stage.is-loading');if(e)e.classList.remove('is-loading');},9000);
