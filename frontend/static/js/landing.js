// Landing page. The demos run on generated footage and never call the API.
(() => {
  'use strict';
  if (document.body.dataset.cvPage !== 'home') return;
  const root = document.getElementById('public-landing'),
    html = document.documentElement;
  if (!root) return;
  const $ = (q, el = root) => el.querySelector(q),
    $$ = (q, el = root) => [...el.querySelectorAll(q)],
    node = (tag, cls, inner = '') => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      el.innerHTML = inner;
      return el;
    },
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, t) => a + (b - a) * t,
    ease = (t) => {
      t = clamp(t, 0, 1);
      return t * t * (3 - 2 * t);
    },
    part = (t, a, b) => ease((t - a) / (b - a)),
    test = /[?&]still\b/.test(location.search);
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on))),
    clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
  root.classList.add('lx');

  // Sample footage, with stills when WebGL is off
  let film = null,
    tried = false;
  const stills = {},
    plain = document.createElement('canvas'),
    pl = plain.getContext('2d');
  const still = (k) => {
    if (!stills[k]) {
      stills[k] = new Image();
      stills[k].onload = () => paint(true);
      stills[k].src = `/static/img/world-${k}.webp`;
    }
    return stills[k];
  };
  function footage(k, w, sec) {
    if (!tried) {
      tried = true;
      film = window.CutaveroWorlds?.create(document.createElement('canvas'), { keep: true });
    }
    const h = Math.round((w * 9) / 16);
    if (film) {
      film.draw(k, (sec / 24) % 1, sec, w, h);
      return film.canvas;
    }
    const im = still(k);
    plain.width = w;
    plain.height = h;
    if (im.complete && im.naturalWidth) pl.drawImage(im, 0, 0, w, h);
    return plain;
  }
  const put = (c, k, w, sec) => {
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(footage(k, w, sec), 0, 0, c.width, c.height);
  };

  // Heading and button text effects
  const letters = (el, cls) => {
    const text = el.textContent.trim(),
      sr = node('span', 'sr');
    sr.textContent = text;
    let k = 0;
    const make = (c) => {
        const i = node('i');
        i.textContent = i.dataset.c = c;
        i.style.setProperty('--k', k++);
        return i;
      },
      parts = [];
    if (cls === 'rise')
      text.split(' ').forEach((w, n) => {
        if (n) parts.push(' ');
        const s = node('span');
        s.setAttribute('aria-hidden', 'true');
        s.append(...[...w].map(make));
        parts.push(s);
      });
    else {
      const s = node('span');
      s.setAttribute('aria-hidden', 'true');
      s.style.display = 'inline-flex';
      s.append(...[...text].map(make));
      parts.push(s);
    }
    el.replaceChildren(sr, ...parts);
    if (cls) el.classList.add(cls);
  };
  const up = new IntersectionObserver(
    (es) => {
      for (const e of es)
        if (e.isIntersecting) {
          e.target.classList.add('is-up');
          up.unobserve(e.target);
        }
    },
    { threshold: 0.25, rootMargin: '0px 0px -8% 0px' },
  );
  $$('[data-rise]').forEach((h) => {
    letters(h, 'rise');
    test ? h.classList.add('is-up') : up.observe(h);
  });
  $$('[data-roll]').forEach((b) => letters(b));
  $$('.lx-words h2').forEach((h) => letters(h, 'rise'));

  // App window
  const app = $('.lx-app'),
    show = $('.lx-show'),
    stage = $('.lx-stage'),
    hero = $('.lx-hero'),
    stepsBox = $('.lx-steps'),
    pages = $$('.lx-page', app),
    dl = pages[0],
    rs = pages[1];
  const pic = $('canvas', dl),
    qOut = $('.lx-q'),
    listEl = $('.lx-list'),
    [ta, tb] = $$('.lx-trim input'),
    trim = $('.lx-trim'),
    [oa, ob] = $$('.lx-times output'),
    save = $('.lx-save'),
    typed = $('.lx-typed'),
    LINK = 'https://example.com/watch/two-suns';
  const VIDEO = [
      ['2160p', '4K', 960],
      ['1080p', 'Full HD', 420],
      ['720p', 'HD', 190],
      ['480p', '', 84],
    ],
    AUDIO = [
      ['MP3', 'Plays anywhere'],
      ['M4A', 'Smaller file'],
    ];
  let fmt = 'video',
    pick = 1,
    saved = 0,
    saving = 0,
    hand = false,
    step = -1,
    page = '';
  function options() {
    listEl.innerHTML = (fmt === 'video' ? VIDEO : AUDIO)
      .map(
        ([n, s], i) =>
          `<button type="button" data-i="${i}" aria-pressed="${i === pick}"><b>${n}</b><small>${s}</small></button>`,
      )
      .join('');
    listEl.className = 'lx-list' + (fmt === 'audio' ? ' fr-sound' : '');
    if (fmt === 'video')
      window.CutaveroFrames?.(
        listEl,
        [...listEl.children].map((el, i) => ({ el, size: 9 - i })),
      );
    press($$('[data-fmt]', dl), $(`[data-fmt=${fmt}]`, dl));
    qOut.textContent = (fmt === 'video' ? VIDEO : AUDIO)[pick][0];
  }
  function choose(i, f = fmt) {
    if (f === fmt && i === pick) return;
    if (f !== fmt) {
      fmt = f;
      pick = clamp(i, 0, f === 'video' ? 3 : 1);
      options();
    } else {
      pick = i;
      press($$('button', listEl), $(`[data-i="${i}"]`, listEl));
      qOut.textContent = (fmt === 'video' ? VIDEO : AUDIO)[pick][0];
    }
    setSave(0);
    paint(true);
  }
  function cut(a, b) {
    ta.value = a;
    tb.value = b;
    trim.style.setProperty('--a', a / 0.96 + '%');
    trim.style.setProperty('--b', b / 0.96 + '%');
    oa.textContent = clock(a);
    ob.textContent = clock(b);
  }
  function setSave(p) {
    saved = p;
    save.style.setProperty('--p', p * 100 + '%');
    const whole = +ta.value < 1 && +tb.value > 95;
    save.classList.toggle('is-done', p >= 1);
    save.lastElementChild.textContent =
      p >= 1
        ? 'Saved'
        : p > 0
          ? `Saving ${Math.round(p * 100)}%`
          : whole
            ? 'Download'
            : `Download ${clock(tb.value - ta.value)}`;
  }
  options();
  cut(0, 96);
  setSave(0);
  listEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) {
      hand = true;
      choose(+b.dataset.i);
    }
  });
  $$('[data-fmt]', dl).forEach((b) =>
    b.addEventListener('click', () => {
      hand = true;
      choose(0, b.dataset.fmt);
    }),
  );
  for (const r of [ta, tb])
    r.addEventListener('input', () => {
      hand = true;
      let a = +ta.value,
        b = +tb.value;
      if (b - a < 4) {
        if (r === ta) a = b - 4;
        else b = a + 4;
      }
      cut(clamp(a, 0, 92), clamp(b, 4, 96));
      setSave(0);
    });
  save.addEventListener('click', () => {
    hand = true;
    cancelAnimationFrame(saving);
    if (saved >= 1) {
      setSave(0);
      return;
    }
    const t0 = performance.now();
    const go = (t) => {
      setSave(clamp((t - t0) / 1900, 0.01, 1));
      if (saved < 1) saving = requestAnimationFrame(go);
    };
    saving = requestAnimationFrame(go);
  });
  // Type the link, then show the result
  let intro = 0;
  function type(full) {
    clearInterval(intro);
    if (full || test) {
      typed.textContent = LINK;
      dl.classList.add('is-read');
      return;
    }
    dl.classList.remove('is-read', 'is-busy');
    let n = 0;
    intro = setInterval(() => {
      n += 1;
      typed.textContent = LINK.slice(0, n);
      if (n >= LINK.length) {
        clearInterval(intro);
        dl.classList.add('is-busy');
        intro = setTimeout(() => {
          dl.classList.remove('is-busy');
          dl.classList.add('is-read');
        }, 650);
      }
    }, 26);
  }
  $('[data-act=read]').addEventListener('click', () => type());
  if (test) type(true);
  const strip = $('.lx-strip');
  for (let i = 0; i < 12; i++) {
    const c = node('canvas');
    c.width = 96;
    c.height = 54;
    strip.append(c);
  }

  // Restore
  const cmp = $('.lx-cmp'),
    slide = $('input', cmp),
    [old, neu] = $$('canvas', cmp),
    low = document.createElement('canvas'),
    lg = low.getContext('2d');
  low.width = 80;
  low.height = 45;
  window.CutaveroFrames?.(
    $('.lx-out'),
    $$('[data-out]').map((el) => ({ el, size: +el.dataset.out })),
  );
  let model = 'quality',
    out = 1080;
  const wipe = (v) => {
    slide.value = v;
    cmp.style.setProperty('--p', v + '%');
  };
  slide.addEventListener('input', () => {
    hand = true;
    wipe(slide.value);
  });
  function dims() {
    $('.lx-dim').textContent = out
      ? `640 × 360 becomes ${out === 2160 ? '3840 × 2160' : '1920 × 1080'}`
      : '640 × 360, cleaned up at the same size';
    press($$('[data-model]'), $(`[data-model=${model}]`));
    press($$('[data-out]'), $(`[data-out="${out}"]`));
    paint(true);
  }
  $$('[data-model]').forEach((b) =>
    b.addEventListener('click', () => {
      hand = true;
      model = b.dataset.model;
      dims();
    }),
  );
  $$('[data-out]').forEach((b) =>
    b.addEventListener('click', () => {
      hand = true;
      out = +b.dataset.out;
      dims();
    }),
  );

  let inView = true,
    clockT = 0,
    lastPaint = 0;
  function paint(force) {
    if (root.hidden || (!inView && !force)) return;
    if (away < 0.5 && !force) return;
    const sec = test ? 8 : 5 + ((clockT / 1000) % 14);
    if (page !== 'studio' && page !== 'restore') {
      if (fmt === 'audio') wave(pic, null, 0.5, '#f5f5f3', '#101012');
      else put(pic, 1, VIDEO[pick][2], sec);
      if (!strip.dataset.done || force === 'strip') {
        strip.dataset.done = 1;
        [...strip.children].forEach((c, i) => put(c, 1, 160, 2 + i * 1.7));
      }
    }
    if (page === 'restore') {
      put(neu, 2, Math.round((out === 0 ? 420 : 960) * (model === 'fast' ? 0.62 : 1)), sec);
      lg.filter = 'saturate(.6) contrast(.86)';
      lg.drawImage(neu, 0, 0, 80, 45);
      const g = old.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(low, 0, 0, old.width, old.height);
    }
  }
  // Placeholder waveform until real peaks are loaded
  function wave(c, peaks, at, on, bg) {
    const g = c.getContext('2d'),
      w = c.width,
      h = c.height,
      n = Math.floor(w / 9);
    g.clearRect(0, 0, w, h);
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < n; i++) {
      const u = i / n,
        v = peaks
          ? peaks[Math.floor(u * peaks.length)]
          : 0.18 +
            0.5 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.113 + 1)) +
            0.2 * Math.abs(Math.sin(i * 1.7)),
        b = Math.max(4, v * h * 0.72);
      g.globalAlpha = u <= at ? 1 : 0.32;
      g.fillStyle = on;
      g.fillRect(i * 9 + 2, (h - b) / 2, 4.5, b);
    }
    g.globalAlpha = 1;
  }

  // Scroll steps: download, restore, edit
  const NAMES = ['download', 'restore', 'studio'],
    pills = $$('[data-step]'),
    words = $$('[data-w]'),
    OPEN = 0.22,
    wh = (words) => words.querySelector('h2');
  function turn(n) {
    if (n === step) return;
    step = n;
    hand = false;
    page = NAMES[n];
    app.dataset.page = page;
    pages.forEach((p) => {
      const on = p.dataset.p === page;
      p.classList.toggle('is-on', on);
      p.inert = !on;
    });
    words.forEach((w, i) => {
      w.classList.toggle('is-on', i === n);
      wh(w).classList.toggle('is-up', i === n && shown);
    });
    pills.forEach((b, i) =>
      i === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'),
    );
    paint(true);
  }
  // 0 to OPEN is the zoom into the visor; the rest is split between the three steps
  let shown = false,
    away = 0;
  const ticks = $$('.lx-ticks a'),
    marks = [null, show, ...ticks.slice(2).map((a) => document.getElementById(a.hash.slice(1)))],
    head = document.querySelector('header.nav'),
    themeBg = () => {
      const c = getComputedStyle(root).getPropertyValue('--s').trim(),
        n = parseInt(c.slice(1), 16);
      return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };
  let ground = themeBg();
  function measure() {
    scroll();
  }
  function scroll() {
    if (root.hidden) return;
    const box = show.getBoundingClientRect(),
      P = clamp(-box.top / Math.max(1, box.height - innerHeight), 0, 1),
      o = clamp(P / OPEN, 0, 1),
      e = part(o, 0.74, 1);
    inView = box.bottom > 0;
    stage.style.setProperty('--o', o.toFixed(4));
    stage.style.setProperty('--e', e.toFixed(4));
    hero.inert = o > 0.28;
    app.inert = stepsBox.inert = e < 0.5;
    away = o;
    if (shown !== e > 0.55) {
      shown = e > 0.55;
      if (shown && !intro && !test) type();
      words.forEach((w, i) => wh(w).classList.toggle('is-up', i === step && shown));
    }
    scene?.scroll(o, part(o, 0.76, 0.98), ground);
    if (scene && !test && go_) inView && o < 1 && !document.hidden ? scene.start() : scene.stop();
    const s = clamp((P - OPEN) / (1 - OPEN), 0, 0.99999) * 3,
      n = Math.floor(s),
      t = s - n;
    turn(n);
    pills.forEach((b, i) => b.style.setProperty('--t', i < n ? 1 : i > n ? 0 : clamp(t * 1.04, 0, 1)));
    if (!hand && P > OPEN * 0.9) {
      if (n === 0) {
        if (t > 0.085 && !dl.classList.contains('is-read')) type(true);
        choose(t < 0.1 ? 3 : t < 0.22 ? 2 : t < 0.34 ? 1 : 0, 'video');
        cut(Math.round(mix(0, 22, part(t, 0.42, 0.6))), Math.round(mix(96, 58, part(t, 0.5, 0.7))));
        setSave(clamp((t - 0.76) / 0.16, 0, 1));
      } else if (n === 1) wipe(Math.round(mix(88, 22, part(t, 0.12, 0.82))));
    }
    const inv = $('.lx-inv').getBoundingClientRect();
    head.dataset.on = inv.top < 36 && inv.bottom > 36 ? 'inv' : o < 0.9 && box.bottom > 0 ? 'hero' : '';
    let at = o < 0.9 ? 0 : 1;
    marks.forEach((m, i) => {
      if (i > 1 && m && m.getBoundingClientRect().top < innerHeight * 0.5) at = i;
    });
    ticks.forEach((a, i) =>
      i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'),
    );
  }
  ticks[1].addEventListener('click', (e) => {
    e.preventDefault();
    pills[0].click();
  });

  // Intro and loader
  const calm =
      document.documentElement.dataset.cvMotion === 'reduced' ||
      (document.documentElement.dataset.cvMotion !== 'full' &&
        matchMedia('(prefers-reduced-motion:reduce)').matches),
    loadBox = $('.lx-load'),
    pct = $('output', loadBox);
  let scene = null,
    asked = false,
    got = 0,
    go_ = false;
  function open_() {
    if (asked || root.hidden) return;
    asked = true;
    const flat = () => {
      stage.classList.add('is-flat');
      stage.classList.remove('is-loading');
    };
    if (calm) return flat();
    try {
      scene = window.CutaveroHero?.create($('.lx-sky'), {
        manual: test,
        dpr: test ? 1 : 0,
        progress: (v) => {
          got = v;
        },
      });
    } catch (_) {}
    if (!scene) return flat();
    let seen = test;
    try {
      seen ||= !!sessionStorage.getItem('cv-seen');
      sessionStorage.setItem('cv-seen', '1');
    } catch (_) {}
    if (seen || scrollY > 40) {
      stage.classList.remove('is-loading');
      scene.ready.then(() => {
        go_ = true;
        if (test) {
          scene.state.intro = 1;
          scene.render(6);
        }
        scroll();
        scene.rest().then(() => test && scene.render(6));
      });
      return;
    }
    const h = $('.lx-say h1'),
      w = $('.lx-word'),
      from = () => {
        for (const el of [h, w]) el.style.removeProperty('--from');
        const a = h.getBoundingClientRect(),
          b = w.getBoundingClientRect(),
          k = Math.min(1, (innerWidth < 821 ? 26 : 34) / parseFloat(getComputedStyle(w).fontSize)),
          gut = a.left;
        h.style.setProperty(
          '--from',
          `translateY(${innerHeight / 2 - a.top - a.height / 2 - (innerWidth < 821 ? innerHeight * 0.27 : 0)}px)`,
        );
        w.style.setProperty(
          '--from',
          `translate(${innerWidth < 821 ? 0 : innerWidth - gut - b.width * k - b.left}px,${innerHeight / 2 - b.top - b.height / 2 + (innerWidth < 821 ? innerHeight * 0.22 : 0)}px) scale(${k})`,
        );
      };
    from();
    const t0 = performance.now();
    let p = 0;
    const go = (now) => {
      const t = now - t0,
        goal = Math.min(got, t / 1100);
      p = t > 6000 ? 1 : p + (goal - p) * 0.16;
      if (goal >= 1 && p > 0.985) p = 1;
      loadBox.style.setProperty('--p', p);
      pct.textContent = Math.round(p * 100) + '%';
      if (p < 1) return requestAnimationFrame(go);
      stage.classList.replace('is-loading', 'is-landing');
      go_ = true;
      scroll();
      scene.start();
      setTimeout(() => {
        stage.classList.remove('is-landing');
        scene.rest();
      }, 1900);
    };
    requestAnimationFrame(go);
  }
  const finger = matchMedia('(pointer:coarse)');
  addEventListener(
    'pointermove',
    (e) => {
      if (scene?.running && away < 0.9 && !finger.matches) scene.point(e.clientX, e.clientY);
    },
    { passive: true },
  );
  pills.forEach((b, i) =>
    b.addEventListener('click', () => {
      const r = show.getBoundingClientRect();
      scrollTo({
        top: r.top + scrollY + (r.height - innerHeight) * (OPEN + ((1 - OPEN) * (i + 0.12)) / 3),
        behavior: 'smooth',
      });
    }),
  );
  let tick = 0;
  addEventListener(
    'scroll',
    () => {
      if (!tick)
        tick = requestAnimationFrame(() => {
          tick = 0;
          scroll();
        });
    },
    { passive: true },
  );
  addEventListener('resize', () => {
    if (!root.hidden) measure();
    if (scene && test) scene.render();
  });
  document.fonts?.ready.then(() => {
    if (!root.hidden) measure();
  });

  // Embedded Studio
  const bay = $('.lx-studio');
  let near = false;
  const lend = () => {
    if (near && !root.hidden && window.CutaveroStudio && !window.CutaveroStudio.embedded) {
      window.CutaveroStudio.mount(bay, 'Golden hour');
      bay.classList.add('is-live');
    }
  };
  new IntersectionObserver(
    (es) => {
      for (const e of es) {
        near = e.isIntersecting;
        if (near) lend();
        else if (window.CutaveroStudio?.embedded) window.CutaveroStudio.pause();
      }
    },
    { rootMargin: '500px 0px' },
  ).observe(bay);

  // Feature demos
  const seen = new Set(),
    eye = new IntersectionObserver(
      (es) => {
        for (const e of es)
          e.isIntersecting ? seen.add(e.target.dataset.demo) : seen.delete(e.target.dataset.demo);
      },
      { threshold: 0.25 },
    );
  $$('[data-demo]').forEach((d) => eye.observe(d));
  const css = (el, v) => getComputedStyle(el).getPropertyValue(v).trim();
  const snd = $('[data-demo=sound]'),
    sw = $('canvas', snd),
    pb = $('.lx-play', snd);
  let ac = null,
    src = null,
    t0 = 0,
    song = null;
  const drawSound = (at) => wave(sw, song?.peaks, at, css(sw, '--accent'));
  function quiet() {
    if (src) {
      src.onended = null;
      try {
        src.stop();
      } catch (_) {}
      src = null;
    }
    pb.setAttribute('aria-pressed', 'false');
    pb.setAttribute('aria-label', 'Play the sample');
    drawSound(1);
  }
  pb.addEventListener('click', async () => {
    if (src) return quiet();
    pb.disabled = true;
    try {
      song = await window.CutaveroStudio.sample('light');
      ac ||= new (window.AudioContext || window.webkitAudioContext)();
      await ac.resume();
      src = ac.createBufferSource();
      src.buffer = song.buffer;
      src.connect(ac.destination);
      src.onended = quiet;
      src.start();
      t0 = ac.currentTime;
      pb.setAttribute('aria-pressed', 'true');
      pb.setAttribute('aria-label', 'Stop the sample');
    } catch (_) {}
    pb.disabled = false;
  });
  $$('.lx-seg button', snd).forEach((b) =>
    b.addEventListener('click', () => press($$('.lx-seg button', snd), b)),
  );
  const frame = $('.lx-frame'),
    setShape = (b) => {
      const r = +b.dataset.ar,
        box = frame.parentNode,
        W = box.clientWidth - 56,
        H = 190,
        w = Math.min(W, H * r);
      frame.style.width = w + 'px';
      frame.style.height = w / r + 'px';
      press($$('[data-ar]'), b);
    };
  $$('[data-ar]').forEach((b) =>
    b.addEventListener('click', () => {
      frame.dataset.hand = 1;
      setShape(b);
    }),
  );
  const find = $('.lx-pal'),
    ft = $('span', find),
    fl = $('ul', find),
    CMD = [
      'Home',
      'Download a video',
      'Restore old footage',
      'Studio',
      'Open “Golden hour”',
      'Activity',
      'Plans',
      'Settings',
      'Switch light and dark',
    ],
    TRY = ['res', 'gol', 'dark'];
  const look = (q) => {
    ft.textContent = q;
    fl.innerHTML = CMD.filter((c) => c.toLowerCase().includes(q))
      .slice(0, 4)
      .map((c, i) => `<li class="${i ? '' : 'is-on'}">${c}</li>`)
      .join('');
  };
  look('');
  const JOBS = [
      ['Two suns, day one', 'Download, 1080p'],
      ['family-2009.avi', 'Restore, 4K'],
      ['Ridge walk', 'Audio, MP3'],
    ],
    jl = $('.lx-jobs');
  jl.innerHTML = JOBS.map(
    ([a, b]) => `<li><i></i><div><b>${a}</b><small>${b}</small></div><span></span></li>`,
  ).join('');
  const jobs = (t) =>
    [...jl.children].forEach((li, i) => {
      const p = clamp((t - i * 1.9) / 3.4, 0, 1);
      li.firstElementChild.style.setProperty('--p', p * 100 + '%');
      li.classList.toggle('is-done', p >= 1);
      li.lastElementChild.textContent =
        p >= 1 ? 'Ready to save' : p > 0 ? `${Math.round(p * 100)}%` : 'Queued';
    });
  jobs(test ? 4.4 : 0);
  const names = $('.lx-line>div');
  const logos = [...document.querySelectorAll('.vg-platform-group')][0];
  if (logos) {
    const h = [...logos.children].map((p) => `<span>${p.innerHTML}${p.title}</span>`).join('');
    names.innerHTML = h + h;
    names.lastElementChild.parentNode.querySelectorAll('span').forEach((s, i, a) => {
      if (i >= a.length / 2) s.setAttribute('aria-hidden', 'true');
    });
  }

  // Single loop for every demo; off-screen ones are skipped
  let raf = 0;
  function beat(now) {
    raf = requestAnimationFrame(beat);
    clockT = now;
    if (inView && now - lastPaint > 50) {
      lastPaint = now;
      paint();
    }
    if (src) drawSound((ac.currentTime - t0) / song.length);
    if (seen.has('jobs')) jobs((now / 1000) % 10);
    if (seen.has('find')) {
      const c = (now / 1000) % 9,
        k = Math.floor(c / 3),
        q = TRY[k],
        n = Math.min(q.length, Math.floor((c % 3) / 0.22));
      if (ft.textContent !== q.slice(0, n)) look(q.slice(0, n));
    }
    if (seen.has('shape') && !frame.dataset.hand) {
      const k = Math.floor(now / 2600) % 4;
      if (frame.dataset.k !== String(k)) {
        frame.dataset.k = k;
        setShape($$('[data-ar]')[k]);
      }
    }
  }
  const run = () => {
    const on = !root.hidden && !document.hidden;
    if (on && !raf && !test) raf = requestAnimationFrame(beat);
    if (!on) {
      scene?.stop();
      cancelAnimationFrame(raf);
      raf = 0;
      if (src) quiet();
    }
  };
  document.addEventListener('visibilitychange', run);
  new MutationObserver(() => {
    drawSound(1);
    ground = themeBg();
    scroll();
    if (scene && test) scene.render();
  }).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  turn(0);
  dims();
  setShape($$('[data-ar]')[0]);
  drawSound(1);
  open_();
  if (!root.hidden) {
    measure();
    run();
  }
  if (test)
    window.CVTest = {
      scroll,
      paint,
      get scene() {
        return scene;
      },
      still(e) {
        scroll();
        if (scene) {
          scene.state.e = away;
          scene.render(6);
        }
      },
    };

  // FAQ and help chat
  const faqs = [
    [
      'Why is Cutavero not working?',
      'The processing server may be offline or temporarily unavailable. Try refreshing and retry later. If the issue persists, use Support & feedback from your signed-in account.',
    ],
    [
      'How do I download a video?',
      'Sign in to an approved account, open Download, paste a supported link and select Analyze. Choose an available format and quality, then export. Only process media you own or have permission to use.',
    ],
    [
      'How does AI enhancement work?',
      'Fast AI uses Real-ESRGAN; high-quality mode adapts to your source with RealBasicVSR or Real-ESRGAN. Eligible memberships or trials can restore and upscale footage, within your account limits. Processing time and quality vary.',
    ],
    [
      'Which platforms are supported?',
      'Cutavero features YouTube, Twitch, TikTok, Instagram, Reddit, Facebook, X, Dailymotion and Rumble. Availability and source quality vary.',
    ],
    [
      'How do memberships work?',
      'Registration is free and requires administrator approval. Plus and Pro offer AI restoration when enabled, with account-specific limits. Membership arrangements are made privately with the administrator; there is no online checkout.',
    ],
    [
      'Can I trim or extract audio?',
      'Analyze a supported source in Download. Use the visual trim controls to select a range, or choose MP3 or M4A audio when available.',
    ],
    [
      'Where are my processing jobs?',
      'Open Activity in the sidebar to see recent processing activity, progress and available actions.',
    ],
    [
      'How does Studio work?',
      'Studio is a video editor inside your workspace. It has titles, music, voice recording, colour and transitions. It runs in your browser: projects and the files you import are kept on that device and are not uploaded. The AI clip editor and frame interpolation are still upcoming, with no confirmed dates.',
    ],
    [
      'How do I sign in or recover my password?',
      'Use Sign in and the available recovery or verification controls. New registrations need administrator approval. Never share your password with a help assistant.',
    ],
    [
      'Can I export 4K?',
      'AI enhancement can offer output up to 4K on eligible plans or trials, within applicable limits. Downloads depend on the quality available from the source. Upscaling cannot guarantee recovered details.',
    ],
    [
      'Is my media private?',
      'Media is processed temporarily on the server. Cutavero stores account and recent job information to operate the service. Review Privacy in the footer for details.',
    ],
  ];
  const list = $('.cx-faq-list');
  [1, 2, 7, 4, 3, 5, 10, 0].forEach((i) => {
    const [a, b] = faqs[i],
      el = document.createElement('details'),
      s = document.createElement('summary'),
      p = document.createElement('p');
    s.textContent = a;
    p.textContent = b;
    el.append(s, p);
    list.append(el);
  });
  const robot = `<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="cp-shell" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#fff"/><stop offset=".38" stop-color="#a9b8f7"/><stop offset=".78" stop-color="#6272c7"/><stop offset="1" stop-color="#303e83"/></linearGradient><linearGradient id="cp-visor" x2="0" y2="1"><stop stop-color="#233050"/><stop offset="1" stop-color="#080f24"/></linearGradient><linearGradient id="cp-ear" x2="1" y2="1"><stop stop-color="#b8c8ff"/><stop offset="1" stop-color="#5365b1"/></linearGradient><radialGradient id="cp-eye"><stop stop-color="#f6ffff"/><stop offset="1" stop-color="#9faeff"/></radialGradient></defs><g class="cp-bot-head"><path d="M40 13V7" stroke="#99a9ea" stroke-width="2.7" stroke-linecap="round"/><circle class="cp-antenna" cx="40" cy="6" r="3.3" fill="#b5c4ff"/><rect x="4" y="32" width="10" height="23" rx="5" fill="url(#cp-ear)"/><rect x="66" y="32" width="10" height="23" rx="5" fill="url(#cp-ear)"/><path d="M11 36C11 22 22 15 40 15S69 22 69 36V48C69 62 57 70 40 70S11 62 11 48Z" fill="url(#cp-shell)" stroke="#e2e8ff" stroke-opacity=".45"/><path d="M17 36C17 28 24 24 40 24S63 28 63 36V47C63 56 54 60 40 60S17 56 17 47Z" fill="url(#cp-visor)" stroke="#5365a7"/><path d="M21 34Q22 28 33 28H47" fill="none" stroke="#ccd8ff" stroke-opacity=".25" stroke-width="1.5"/><g class="cp-eye-pair"><rect class="cp-eye" x="27" y="36" width="7" height="11" rx="3.5" fill="url(#cp-eye)"/><rect class="cp-eye" x="46" y="36" width="7" height="11" rx="3.5" fill="url(#cp-eye)"/></g><path class="cp-mouth" d="M37 53Q40 55 43 53" fill="none" stroke="#aebcff" stroke-width="1.6" stroke-linecap="round"/></g></svg>`;
  const help = node('aside', 'cx-help');
  help.setAttribute('aria-label', 'Help');
  const open = node('button', 'cx-help-open', robot);
  open.type = 'button';
  open.setAttribute('aria-label', 'Ask Frame, the Cutavero guide');
  open.setAttribute('aria-expanded', 'false');
  open.setAttribute('aria-controls', 'cx-chat');
  const chat = node(
    'section',
    'cx-chat',
    '<header><div><strong>Frame</strong><small>Cutavero’s built-in guide</small></div><button type="button" aria-label="Close help">×</button></header><div class="cx-log" role="log" aria-live="polite"></div><div class="cx-asks"></div><form><label class="sr" for="cx-question">Ask about Cutavero</label><input id="cx-question" maxlength="300" placeholder="Ask about Cutavero" required autocomplete="off"><button type="submit">Ask</button></form><small>Built-in answers, not generative AI. Nothing you type leaves this page.</small>',
  );
  chat.id = 'cx-chat';
  chat.hidden = true;
  help.append(chat, open);
  root.append(help);
  const log = $('.cx-log', chat),
    box = $('#cx-question', chat);
  const post = (text, me) => {
    const m = document.createElement('div');
    if (me) m.className = 'is-me';
    m.textContent = text;
    log.append(m);
    while (log.children.length > 32) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  };
  post('Hi, I’m Frame. Ask me about downloads, trimming, restoration, plans or fixing a problem.');
  const topics = [
    {
      re: /offline|error|not work|not load|server|connect|failed|down\b|problem|loading|unavailable|cors|stuck|timeout/i,
      weight: 4,
    },
    { re: /download|analy[sz]e|paste|link|save video|import/i, weight: 2 },
    { re: /enhanc|restor|upscal|realbasic|esrgan|model|fast ai|quality ai|blurry|blur|sharpen/i, weight: 3 },
    { re: /platform|youtube|twitch|tiktok|instagram|reddit|facebook|dailymotion|rumble|twitter/i, weight: 2 },
    {
      re: /plan|member|price|cost|pay|free|trial|allowance|limit|plus|\bpro\b|subscription|fee|how much/i,
      weight: 3,
    },
    { re: /trim|audio|mp3|m4a|extract|cut a clip|sound/i, weight: 3 },
    { re: /job|history|progress|queue|cancel|processing status/i, weight: 3 },
    { re: /studio|editor|coming|future|interpolat|motion|140 fps|roadmap|release date/i, weight: 3 },
    { re: /sign.?in|log.?in|password|register|account|verification|sign.?up|approval|approve/i, weight: 3 },
    { re: /4k|2160|1080|720|resolution|quality|hd/i, weight: 2 },
    { re: /privacy|private|data|safe|store|security/i, weight: 3 },
  ];
  let lastTopic = -1;
  function response(q) {
    if (/^(hi|hey|hello|good (morning|evening|afternoon))[!. ]*$/i.test(q))
      return 'Hey! I’m Frame. What would you like to know about Cutavero?';
    if (/^(thanks|thank you|ty|salamat)[!. ]*$/i.test(q))
      return 'You’re welcome! Ask me anything else about Cutavero.';
    if (/who are you|what are you|are you (an? )?ai|your name/i.test(q))
      return 'I’m Frame, Cutavero’s built-in product guide. I use local product information, not a generative AI model, and I cannot access your account or see the server’s live status.';
    if (/(?:forgot|reset|recover).*(?:password|account)/i.test(q)) return faqs[8][1];
    if (/approval|approve|pending|how long.*regist/i.test(q))
      return 'Registration is free, but accounts still require administrator approval. There is no confirmed approval time. Check your account status after signing in.';
    if (/how much|price|cost|payment|subscription|checkout/i.test(q)) return faqs[4][1];
    if (
      /how long|how fast|duration|processing time/i.test(q) &&
      (/enhanc|upscal|restor|\bai\b/i.test(q) || lastTopic === 2)
    )
      return 'Enhancement time varies with input duration, resolution, the selected model and server load. There is no guaranteed processing speed. Check Activity for progress.';
    const matches = topics
      .map((t, i) => ({ i, score: t.re.test(q) ? t.weight : 0 }))
      .filter((t) => t.score)
      .sort((a, b) => b.score - a.score);
    if (!matches.length) {
      if (lastTopic >= 0 && /^(and|what about|how about|tell me more|more|explain|why|how)[?!. ]*$/i.test(q))
        return faqs[lastTopic][1];
      return 'I don’t have a reliable answer to that yet. I can explain downloads, trimming, enhancement, accounts, plans, Jobs and troubleshooting. For anything else, use Support & feedback after signing in.';
    }
    lastTopic = matches[0].i;
    return faqs[lastTopic][1];
  }
  function ask(q) {
    q = q.trim().slice(0, 300);
    if (!q) return;
    post(q, true);
    post(response(q));
    box.value = '';
  }
  [0, 1, 2, 4, 7].forEach((i) => {
    const btn = node('button');
    btn.type = 'button';
    btn.textContent = faqs[i][0];
    btn.addEventListener('click', () => ask(faqs[i][0]));
    $('.cx-asks', chat).append(btn);
  });
  $('form', chat).addEventListener('submit', (e) => {
    e.preventDefault();
    ask(box.value);
  });
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  function toggle(show) {
    chat.hidden = !show;
    open.setAttribute('aria-expanded', String(show));
    if (show) {
      if (fine.matches) box.focus({ preventScroll: true });
      log.scrollTop = log.scrollHeight;
    } else $('.cx-ask').focus({ preventScroll: true });
  }
  open.hidden = true;
  open.addEventListener('click', () => toggle(false));
  $('header button', chat).addEventListener('click', () => toggle(false));
  $('.cx-ask').addEventListener('click', () => toggle(true));
  chat.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      toggle(false);
    }
  });

  new MutationObserver(() => {
    if (root.hidden) chat.hidden = true;
    else {
      open_();
      measure();
      setTimeout(lend, 60);
    }
    run();
    if (root.hidden) scene?.stop();
  }).observe(root, { attributes: true, attributeFilter: ['hidden'] });
})();
