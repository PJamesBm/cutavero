// AI clip editor concept. Runs on sample footage only.
(() => {
  'use strict';
  const host = document.getElementById('cv2-clip-view');
  if (!host || !window.CutaveroWorlds) return;
  const W = window.CutaveroWorlds,
    SEQ = [1, 4, 0, 3, 2, 5],
    LEN = 144,
    PICKS = [
      { a: 27, b: 41, name: 'The storm turns', cx: 0.62 },
      { a: 58, b: 70, name: 'Planet rise', cx: 0.6 },
      { a: 124, b: 139, name: 'Totality', cx: 0.5 },
    ];
  host.innerHTML = `<h1 id="vg-ai-title" class="sr" tabindex="-1">AI clip editor</h1><div class="cc"><div class="cc-text"><h2>Clips</h2><p>A concept you can try. Long footage goes in, and the moments worth sharing come out, already framed for a phone. It isn’t built yet, so this uses sample footage.</p></div><div class="cc-picks" role="group" aria-label="Sample highlights">${PICKS.map((p, i) => `<button type="button" data-p="${i}" aria-pressed="${!i}"><b>${p.name}</b><span>${Math.floor(p.a / 60)}:${String(p.a % 60).padStart(2, '0')}, ${p.b - p.a} seconds</span></button>`).join('')}</div><div class="cc-phone"><canvas width="360" height="640" aria-label="Vertical preview of the chosen moment"></canvas></div><div class="cc-wave"><canvas aria-hidden="true"></canvas><p>The height of the line stands for how much is happening in the picture.</p></div></div>`;
  const $ = (q) => host.querySelector(q),
    wave = $('.cc-wave canvas'),
    phone = $('.cc-phone canvas').getContext('2d');
  let R = null,
    pick = 0,
    t = PICKS[0].a,
    raf = 0,
    last = 0,
    strip = [];
  const css = (v) => getComputedStyle(host).getPropertyValue(v).trim();
  const act = (s) => {
    let v = 0.16 + 0.1 * Math.sin(s * 0.9) * Math.sin(s * 0.23 + 1) + 0.06 * Math.sin(s * 2.7);
    for (const p of PICKS) v += 0.72 * Math.exp(-Math.pow((s - (p.a + p.b) / 2) / ((p.b - p.a) * 0.42), 2));
    return Math.max(0.04, Math.min(1, v));
  };
  const world = (s) => {
    const i = Math.min(5, Math.floor(s / 24));
    return [SEQ[i], (s - i * 24) / 24];
  };
  function setup() {
    if (R) return;
    const c = document.createElement('canvas');
    R = W.create(c, { keep: true });
    if (!R) return;
    for (let i = 0; i < 24; i++) {
      const [k, u] = world((i + 0.5) * 6);
      R.draw(k, u, u * 24, 160, 90);
      const s = document.createElement('canvas');
      s.width = 160;
      s.height = 90;
      s.getContext('2d').drawImage(c, 0, 0);
      strip.push(s);
    }
  }
  function line() {
    const r = Math.min(2, devicePixelRatio || 1),
      w = wave.clientWidth,
      h = 150;
    if (wave.width !== Math.round(w * r)) {
      wave.width = Math.round(w * r);
      wave.height = h * r;
    }
    const g = wave.getContext('2d');
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, w, h);
    const y0 = 86,
      X = (s) => (s / LEN) * w;
    strip.forEach((s, i) => g.drawImage(s, (i * w) / 24, y0, w / 24 + 0.5, 54));
    g.fillStyle = css('--veil');
    let at = 0;
    for (const p of PICKS) {
      g.fillRect(X(at), y0, X(p.a) - X(at), 54);
      at = p.b;
    }
    g.fillRect(X(at), y0, w - X(at), 54);
    const path = () => {
      g.beginPath();
      g.moveTo(0, y0 - 8);
      for (let x = 0; x <= w; x += 2) g.lineTo(x, y0 - 8 - act((x / w) * LEN) * 70);
    };
    path();
    g.strokeStyle = css('--accent');
    g.lineWidth = 2;
    g.stroke();
    PICKS.forEach((p, i) => {
      g.save();
      g.beginPath();
      g.rect(X(p.a), 0, X(p.b) - X(p.a), y0);
      g.clip();
      path();
      g.lineTo(w, y0 - 8);
      g.closePath();
      const f = g.createLinearGradient(0, 0, 0, y0);
      f.addColorStop(0, i === pick ? css('--warm') : css('--accent'));
      f.addColorStop(1, 'transparent');
      g.globalAlpha = 0.35;
      g.fillStyle = f;
      g.fill();
      g.globalAlpha = 1;
      g.restore();
      g.strokeStyle = i === pick ? css('--warm') : css('--accent');
      g.lineWidth = 3;
      g.strokeRect(X(p.a), y0, X(p.b) - X(p.a), 54);
    });
    g.fillStyle = css('--warm');
    g.fillRect(X(t) - 1, 4, 2, h);
  }
  function loop(now) {
    raf = 0;
    if (!host.getClientRects().length || document.hidden) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const p = PICKS[pick];
    t += dt;
    if (t > p.b || t < p.a) t = p.a;
    const [k, u] = world(t);
    if (R) {
      R.draw(k, u, u * 24, 1138, 640);
      const cx = p.cx + Math.sin(t * 0.5) * 0.03;
      phone.drawImage(R.canvas, Math.max(0, Math.min(778, cx * 1138 - 180)), 0, 360, 640, 0, 0, 360, 640);
    }
    line();
    raf = requestAnimationFrame(loop);
  }
  const wake = () => {
      if (!raf && host.getClientRects().length) {
        setup();
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    },
    choose = (i) => {
      pick = i;
      t = PICKS[i].a;
      host.querySelectorAll('[data-p]').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    };
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (b) choose(+b.dataset.p);
  });
  wave.addEventListener('click', (e) => {
    const s = (e.offsetX / wave.clientWidth) * LEN;
    let best = 0,
      d = 1e9;
    PICKS.forEach((p, i) => {
      const q = Math.abs((p.a + p.b) / 2 - s);
      if (q < d) {
        d = q;
        best = i;
      }
    });
    choose(best);
  });
  new MutationObserver(wake).observe(host, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(wake).observe(document.getElementById('vg-ai-panel'), {
    attributes: true,
    attributeFilter: ['hidden'],
  });
  document.addEventListener('visibilitychange', wake);
})();
