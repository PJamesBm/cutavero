// Background scene for sign-in and sign-up, plus the Show/Hide password buttons.
(() => {
  'use strict';
  const root = document.getElementById('public-landing'),
    panel = document.getElementById('login-panel'),
    html = document.documentElement;
  if (!root || !panel) return;
  for (const i of panel.querySelectorAll('input[type=password]')) {
    const w = document.createElement('span'),
      b = document.createElement('button');
    w.className = 'cv-see';
    i.before(w);
    w.append(i, b);
    b.type = 'button';
    b.textContent = 'Show';
    b.setAttribute('aria-label', 'Show password');
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      const on = i.type === 'password';
      i.type = on ? 'text' : 'password';
      b.textContent = on ? 'Hide' : 'Show';
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Hide password' : 'Show password');
    });
    i.form?.addEventListener('submit', () => {
      i.type = 'password';
      b.textContent = 'Show';
      b.setAttribute('aria-pressed', 'false');
    });
  }
  const test = /[?&]still\b/.test(location.search),
    m = html.dataset.cvMotion,
    calm = m === 'reduced' || (m !== 'full' && matchMedia('(prefers-reduced-motion:reduce)').matches);
  let scene = null,
    asked = false;
  const place = (W, H) =>
    W > 820
      ? { s: Math.min(H * 0.3, W * 0.2), x: W * 0.74, y: H * 0.52 }
      : { s: Math.min(W * 0.25, H * 0.13), x: W * 0.5, y: H * 0.235 };
  function open() {
    if (asked || root.hidden) return;
    asked = true;
    if (!calm)
      try {
        scene = window.CutaveroHero?.create(root.querySelector('.lx-sky'), {
          place,
          keep: innerWidth > 820 ? 0.55 : 0,
          spin: 2.1,
          light: html.dataset.theme === 'light',
          manual: test,
          dpr: test ? 1 : 0,
        });
      } catch (_) {}
    if (!scene) return root.classList.add('is-flat');
    scene.ready.then(() => {
      if (test) {
        scene.state.intro = 1;
        scene.render(6);
        return;
      }
      run();
      scene.rest();
    });
  }
  const run = () => {
    if (!scene || test) return;
    root.hidden || document.hidden ? scene.stop() : scene.start();
  };
  panel.addEventListener('focusin', (e) => {
    if (scene && e.target.matches('input')) scene.state.look = e.target.closest('.cv-see') ? -5 : -40;
  });
  panel.addEventListener('focusout', () => {
    if (scene) scene.state.look = null;
  });
  if (!matchMedia('(pointer:coarse)').matches)
    addEventListener(
      'pointermove',
      (e) => {
        if (scene?.running) scene.point(e.clientX, e.clientY, !panel.contains(e.target));
      },
      { passive: true },
    );
  document.addEventListener('visibilitychange', run);
  new MutationObserver(() => {
    open();
    run();
  }).observe(root, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => {
    if (scene) {
      scene.state.light = html.dataset.theme === 'light' ? 1 : 0;
      if (test) scene.render();
    }
  }).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  if (test) addEventListener('resize', () => scene?.render());
  if (test)
    window.CVTest = {
      get scene() {
        return scene;
      },
    };
  open();
})();
