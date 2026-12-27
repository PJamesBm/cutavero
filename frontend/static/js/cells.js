// Pixel-cell canvas and the nested size picker. Used by the landing page and the workspace.
(() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    hash = (x, y) => {
      const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return n - Math.floor(n);
    },
    sm = (a, b, x) => {
      x = clamp((x - a) / (b - a), 0, 1);
      return x * x * (3 - 2 * x);
    };
  const still = () => {
    const m = document.documentElement.dataset.cvMotion;
    return (
      m === 'reduced' ||
      (m !== 'full' && matchMedia('(prefers-reduced-motion:reduce)').matches) ||
      /[?&]still\b/.test(location.search)
    );
  };
  function cells(canvas, o = {}) {
    const g = canvas.getContext('2d'),
      low = document.createElement('canvas'),
      lg = low.getContext('2d', { willReadFrequently: true }),
      key = document.createElement('canvas'),
      kg = key.getContext('2d'),
      top = document.createElement('canvas'),
      tg = top.getContext('2d'),
      S = o.cell || 14;
    let src = null,
      W = 0,
      H = 0,
      r = 1,
      cols = 0,
      rows = 0,
      tile = null,
      raf = 0,
      last = 0,
      t = 0,
      px = 0.5,
      py = 0.5,
      on = 0,
      want = 0,
      clear = 0,
      goal = 0,
      noise = null,
      live = false;
    const size = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = Math.min(2, devicePixelRatio || 1);
      if (!w || !h) return false;
      if (w === W && h === H && d === r) return true;
      W = w;
      H = h;
      r = d;
      canvas.width = top.width = Math.round(w * r);
      canvas.height = top.height = Math.round(h * r);
      cols = Math.ceil(w / S);
      rows = Math.ceil(h / S);
      low.width = key.width = cols;
      low.height = key.height = rows;
      noise = new Float32Array(cols * rows);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) noise[y * cols + x] = hash(x, y);
      const c = document.createElement('canvas'),
        n = Math.round(S * r);
      c.width = c.height = n;
      const q = c.getContext('2d');
      q.roundRect(r, r, n - 2 * r, n - 2 * r, 2 * r);
      q.fill();
      tile = g.createPattern(c, 'repeat');
      const k = (S * r) / n;
      tile.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
      return true;
    };
    const cover = (c, w, h) => {
      const iw = src.naturalWidth || src.videoWidth || src.width,
        ih = src.naturalHeight || src.videoHeight || src.height,
        z = o.fit === 'contain' ? 1 : 1.06 + 0.03 * Math.sin(t * 0.13),
        s = (o.fit === 'contain' ? Math.min : Math.max)(w / iw, h / ih) * z,
        a = iw * s,
        b = ih * s;
      c.drawImage(src, (w - a) / 2 + (o.fit ? 0 : Math.sin(t * 0.09) * w * 0.012), (h - b) / 2, a, b);
    };
    function draw() {
      if (!size() || !src) return;
      lg.clearRect(0, 0, cols, rows);
      lg.filter = o.tone || 'none';
      cover(lg, cols, rows);
      lg.filter = 'none';
      const im = lg.getImageData(0, 0, cols, rows),
        d = im.data,
        ki = kg.createImageData(cols, rows),
        k = ki.data,
        rise = o.mode === 'rise',
        R = o.lens || 170;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x,
            n = noise[i],
            u = (x + 0.5) / cols,
            v = (y + 0.5) / rows,
            tw = 0.5 + 0.5 * Math.sin(t * (0.5 + n) + n * 40);
          let a = rise ? sm(n * 0.5 + 0.12, n * 0.5 + 0.6, v) * (0.3 + 0.55 * v) : 0.62 + 0.28 * tw;
          if (rise) {
            const c = Math.hypot((u - 0.5) * 1.5, (v - (o.quiet || 0.44)) * 2.6);
            a *= (0.55 + 0.35 * tw) * (0.1 + 0.9 * sm(0.42, 0.95, c));
          }
          d[i * 4 + 3] *= a;
          const q = Math.hypot(u * W - px * W, v * H - py * H) / R;
          if (on * (1.15 - q) > n * 0.62 + 0.12 || (clear > 0 && u * 0.82 + n * 0.18 < clear))
            k[i * 4 + 3] = d[i * 4 + 3] && !rise ? 255 : 255 * sm(0.1, 0.4, a + 0.25);
        }
      lg.putImageData(im, 0, 0);
      kg.putImageData(ki, 0, 0);
      const cw = cols * S * r,
        ch = rows * S * r;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'copy';
      g.imageSmoothingEnabled = false;
      g.drawImage(low, 0, 0, cw, ch);
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = tile;
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.globalCompositeOperation = 'source-over';
      if (on > 0.02 || clear > 0) {
        tg.globalCompositeOperation = 'copy';
        tg.imageSmoothingEnabled = false;
        tg.drawImage(key, 0, 0, cw, ch);
        tg.globalCompositeOperation = 'source-in';
        tg.imageSmoothingEnabled = true;
        tg.imageSmoothingQuality = 'high';
        if (o.tone && rise) tg.filter = o.tone;
        cover(tg, canvas.width, canvas.height);
        tg.filter = 'none';
        g.drawImage(top, 0, 0);
      }
    }
    function step(now) {
      raf = requestAnimationFrame(step);
      if (now - last < 34) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      t += dt;
      on += (want - on) * 0.14;
      clear += (goal - clear) * 0.08;
      if (goal >= 1 && clear > 0.995) clear = 1.2;
      if (o.roam && !want) {
        const a = t * 0.42;
        px += (0.5 + 0.34 * Math.sin(a) - px) * 0.05;
        py += (0.5 + 0.26 * Math.sin(a * 1.63 + 1) - py) * 0.05;
        on += (0.8 - on) * 0.05;
      }
      draw();
    }
    const move = (e) => {
        const b = canvas.getBoundingClientRect();
        px = (e.clientX - b.left) / b.width;
        py = (e.clientY - b.top) / b.height;
        want = px > -0.05 && px < 1.05 && py > -0.05 && py < 1.05 ? 1 : 0;
        if (!live) return;
        if (still()) {
          on = want;
          draw();
        }
      },
      host = o.host || canvas.parentElement;
    host.addEventListener('pointermove', move, { passive: true });
    host.addEventListener('pointerleave', () => {
      want = 0;
      if (live && still()) {
        on = 0;
        draw();
      }
    });
    new ResizeObserver(() => {
      if (live) draw();
    }).observe(canvas);
    const api = {
      use(s, opt = {}) {
        Object.assign(o, opt);
        clear = 0;
        goal = 0;
        if (typeof s === 'string') {
          const i = new Image();
          i.onload = () => {
            src = i;
            if (live) draw();
          };
          i.src = s;
        } else {
          src = s;
          if (live) draw();
        }
      },
      clear(v) {
        goal = v;
        if (still()) {
          clear = v >= 1 ? 1.2 : v;
          if (live) draw();
        }
      },
      start() {
        if (live) return;
        live = true;
        if (still()) {
          t = 3;
          if (o.roam) {
            on = 0.9;
            px = 0.66;
            py = 0.44;
          }
          draw();
        } else {
          last = performance.now();
          raf = requestAnimationFrame(step);
        }
      },
      stop() {
        live = false;
        cancelAnimationFrame(raf);
        raf = 0;
      },
      draw,
    };
    return api;
  }
  // Nested size picker, largest at the back.
  function frames(box, list) {
    const n = list.length;
    box.classList.add('fr');
    box.style.setProperty('--n', n);
    list
      .sort((a, b) => b.size - a.size)
      .forEach(({ el }, i) => {
        el.classList.add('fr-i');
        el.style.setProperty('--i', i);
        el.style.zIndex = i + 1;
      });
  }
  window.CutaveroCells = { create: cells };
  window.CutaveroFrames = frames;
})();
