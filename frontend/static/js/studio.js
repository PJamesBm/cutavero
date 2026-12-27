// Studio: multi-track editor. Projects and imported files stay in IndexedDB on this device.
(() => {
  'use strict';
  const host = document.getElementById('cv2-video-view'),
    W = window.CutaveroWorlds;
  if (!host || !W) return;
  const FPS = 30,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3),
    ease = (p) => p * p * (3 - 2 * p);
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const svg = (d, s = 20) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const P = {
    play: '<path fill="currentColor" d="M8 5.5l10.5 6.5L8 18.5z"/>',
    pause: '<path fill="currentColor" d="M7.500 5.500h3v13h-3zM13.500 5.500h3v13h-3z"/>',
    start: '<path d="M6 6v12M18 6l-8 6 8 6z"/>',
    end: '<path d="M18 6v12M6 6l8 6-8 6z"/>',
    split: '<path d="M12 4v16M8 8.500L4.500 12 8 15.500M16 8.500l3.500 3.500-3.500 3.500"/>',
    del: '<path d="M5 7h14M10 7V5h4v2M7 7l.8 12h8.400L17 7"/>',
    dup: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 8.500v-4h-11v11h4"/>',
    undo: '<path d="M8.500 6L4.500 10l4 4M5 10h9a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15.500 6l4 4-4 4M19 10h-9a5 5 0 0 0 0 10h3"/>',
    snap: '<path d="M6 5v7a6 6 0 0 0 12 0V5M6 9h4M14 9h4M10 5v7a2 2 0 0 0 4 0V5"/>',
    back: '<path d="M14.500 6l-6 6 6 6"/>',
    cam: '<path d="M4 8.500h4l1.500-2.500h5L16 8.500h4V19H4z"/><circle cx="12" cy="13.500" r="3"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    scope: '<path d="M4 19V9M9 19V5M14 19v-7M19 19V8"/>',
    media:
      '<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="M4 15.500l4.500-4 4 3.500 3-2.500 4.500 4"/>',
    title: '<path d="M5 7V5h14v2M12 5v14M9.500 19h5"/>',
    trans: '<path d="M4 6l8 6-8 6zM20 6l-8 6 8 6z"/>',
    sound: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4"/>',
    mic: '<rect x="9" y="4" width="6" height="10" rx="3"/><path d="M6 12a6 6 0 0 0 12 0M12 18v2.500"/>',
    eye: '<path d="M3.500 12S6.500 6.500 12 6.500 20.500 12 20.500 12 17.500 17.500 12 17.500 3.500 12 3.500 12z"/><circle cx="12" cy="12" r="2.300"/>',
    add: '<path d="M12 6v12M6 12h12"/>',
    help: '<circle cx="12" cy="12" r="8"/><path d="M10 10a2 2 0 1 1 2.700 1.900c-.500.200-.700.600-.700 1.300M12 15.800v.1"/>',
    half: '<circle cx="12" cy="12" r="7.500"/><path fill="currentColor" d="M12 4.500a7.500 7.500 0 0 1 0 15z"/>',
    close: '<path d="M7 7l10 10M17 7L7 17"/>',
  };
  for (const k in P) P[k] = P[k].replace(/(\.\d)00/g, '$1');
  const ASPECT = {
    '16:9': [1280, 720, 'Wide', 'YouTube, most screens'],
    '9:16': [720, 1280, 'Tall', 'Reels, Shorts, TikTok'],
    '1:1': [960, 960, 'Square', 'Posts'],
    '21:9': [1512, 648, 'Cinema', 'Film look'],
  };
  const TRACKS = [
      { id: 'T', name: 'Titles', kind: 'title' },
      { id: 'V2', name: 'Overlay', kind: 'pic' },
      { id: 'V1', name: 'Picture', kind: 'pic' },
      { id: 'A1', name: 'Music', kind: 'audio' },
      { id: 'A2', name: 'Voice', kind: 'audio' },
    ],
    kindOf = (id) => TRACKS.find((t) => t.id === id).kind;
  const GRADE = {
    exposure: 0,
    contrast: 0,
    temp: 0,
    tint: 0,
    sat: 0,
    lift: 0,
    vig: 0,
    blur: 0,
    glow: 0,
    fringe: 0,
    grain: 0,
    cell: 0,
    mirror: 0,
  };
  const BASE = {
    ...GRADE,
    look: 'Natural',
    scale: 100,
    x: 0,
    y: 0,
    rot: 0,
    opacity: 100,
    fadeIn: 0,
    fadeOut: 0,
    speed: 100,
    volume: 80,
    move: 'Still',
    amount: 40,
    tr: 'None',
    trDur: 0.8,
    fit: 'Fill',
  };
  const LOOKS = {
    Natural: {},
    'Soft film': { contrast: -8, lift: 14, sat: -8, temp: 8, grain: 14, glow: 10 },
    Ember: { contrast: 10, temp: 38, tint: 4, lift: 8, vig: 22 },
    Frost: { exposure: 6, contrast: -4, sat: -28, temp: -34, lift: 14 },
    Silver: { contrast: 22, sat: -100, vig: 28, grain: 18 },
    Dusk: { temp: -18, tint: 16, lift: 12, contrast: 6, vig: 26 },
    Faded: { contrast: -20, lift: 26, sat: -24 },
    Dream: { glow: 52, contrast: -8, exposure: 4, tint: 6 },
    Neon: { contrast: 22, sat: 30, temp: -22, tint: 20, vig: 30, glow: 16 },
    'Old tape': { fringe: 44, grain: 34, sat: -14, contrast: 8, cell: 6 },
  };
  const MOVES = ['Still', 'Push in', 'Pull out', 'Drift left', 'Drift right', 'Rise', 'Sink'],
    TRANS = ['None', 'Dissolve', 'Dip', 'Wipe', 'Slide', 'Zoom', 'Focus', 'Iris'],
    ANIMS = ['Fade', 'Rise', 'Focus', 'Type', 'Open'];
  const TITLES = {
    Opening: { text: 'Beyond the frame', size: 100, width: 112, weight: 600, anim: 'Focus', dur: 4 },
    Chapter: { text: 'Chapter one', size: 58, width: 100, weight: 320, anim: 'Open', dur: 3 },
    'Lower third': {
      text: 'Name\nWhere, and when',
      size: 36,
      width: 105,
      weight: 600,
      align: 'left',
      y: 32,
      anim: 'Rise',
      dur: 4,
    },
    Caption: {
      text: 'Say it in one line',
      size: 32,
      width: 100,
      weight: 520,
      y: 38,
      plate: 1,
      anim: 'Fade',
      dur: 3,
    },
    Typed: { text: 'Written as you watch', size: 52, width: 100, weight: 500, anim: 'Type', dur: 4 },
    'End card': { text: 'Thank you for watching', size: 44, width: 100, weight: 420, anim: 'Fade', dur: 4 },
  };

  const NOTES = {
    Opening: 'Large, comes into focus',
    Chapter: 'Light and slow',
    'Lower third': 'A name and a place',
    Caption: 'Small, on a soft backing',
    Typed: 'Writes itself out',
    'End card': 'A quiet goodbye',
  };

  // Page
  host.innerHTML = `<h1 id="cv2-video-title" class="sr" tabindex="-1">Studio</h1>
  <div class="st-home"><div class="cs-title"><h2>Studio</h2><p>Edit in your browser. Projects are kept on this device and save themselves.</p></div>
    <h3>New project</h3><div class="st-shapes">${Object.entries(ASPECT)
      .map(
        ([k, a]) =>
          `<button type="button" data-new="${k}"><i style="aspect-ratio:${a[0]}/${a[1]}"></i><span><b>${a[2]}</b><small>${k}, ${a[3]}</small></span></button>`,
      )
      .join('')}</div>
    <h3>Start from a template</h3><div class="st-temps"></div>
    <h3>Your projects</h3><div class="st-list"></div></div>
  <div class="st" hidden><canvas class="st-amb" width="32" height="18" aria-hidden="true"></canvas>
    <header class="st-top"><button type="button" class="st-i" data-do="leave" aria-label="Back to projects" title="Back to projects">${svg(P.back)}</button><input class="st-name" aria-label="Project name" maxlength="60" spellcheck="false"><span class="st-saved" role="status"></span><span class="st-gap"></span>
      <button type="button" class="st-i" data-do="undo" aria-label="Undo" title="Undo (Ctrl+Z)">${svg(P.undo)}</button><button type="button" class="st-i" data-do="redo" aria-label="Redo" title="Redo (Ctrl+Shift+Z)">${svg(P.redo)}</button><button type="button" class="st-i" data-do="help" aria-label="Keyboard shortcuts" title="Shortcuts (?)">${svg(P.help)}</button>
      <label class="st-shape"><span class="sr">Frame shape</span><select>${Object.entries(ASPECT)
        .map(([k, a]) => `<option value="${k}">${a[2]} ${k}</option>`)
        .join(
          '',
        )}</select></label><button type="button" class="primary" data-do="export">Export</button></header>
    <nav class="st-rail" aria-label="Add to your edit">${[
      ['media', 'Media'],
      ['title', 'Titles'],
      ['trans', 'Cuts'],
      ['sound', 'Sound'],
    ]
      .map(
        ([k, n]) =>
          `<button type="button" data-panel="${k}" aria-pressed="${k === 'media'}">${svg(P[k], 22)}<span>${n}</span></button>`,
      )
      .join('')}</nav>
    <section class="st-panel" aria-label="Library"></section>
    <section class="st-view" aria-label="Viewer"><div class="st-stage"><div class="st-frame"><canvas width="1280" height="720"></canvas><div class="st-guides"><i></i><i></i></div><div class="st-box" hidden><i data-g="tl"></i><i data-g="tr"></i><i data-g="bl"></i><i data-g="br"></i><i data-g="rot"></i></div></div></div>
      <div class="st-play"><span class="st-code" role="timer">00:00:00</span><span class="st-mid"><button type="button" class="st-i" data-do="home" aria-label="Go to start">${svg(P.start)}</button><button type="button" class="st-go" data-do="play" aria-label="Play">${svg(P.play, 24)}</button><button type="button" class="st-i" data-do="end" aria-label="Go to end">${svg(P.end)}</button></span><span class="st-right"><button type="button" class="st-i" data-hold aria-label="Hold to see the original" title="Hold to see the original (O)">${svg(P.half)}</button><button type="button" class="st-i" data-do="scopes" aria-pressed="false" aria-label="Scopes" title="Scopes">${svg(P.scope)}</button><button type="button" class="st-i" data-do="snap" aria-label="Save this frame as a picture" title="Save this frame">${svg(P.cam)}</button><button type="button" class="st-i" data-do="cinema" aria-label="Watch full screen" title="Watch full screen (P)">${svg(P.full)}</button></span></div></section>
    <aside class="st-side" aria-label="Inspector"><canvas class="st-scope" width="300" height="84" hidden aria-label="Brightness and colour scope"></canvas><div class="st-props"></div></aside>
    <section class="st-time" aria-label="Timeline"><div class="st-grip" role="separator" aria-orientation="horizontal" aria-label="Resize timeline" tabindex="0"></div>
      <div class="st-tools"><button type="button" data-do="split" title="Split at the playhead (S)">${svg(P.split)}<span>Split</span></button><button type="button" data-do="dup" title="Duplicate (Ctrl+D)">${svg(P.dup)}<span>Duplicate</span></button><button type="button" data-do="del" title="Delete (Del). Hold Shift to close the gap.">${svg(P.del)}<span>Delete</span></button><span class="st-gap"></span><canvas class="st-meter" width="90" height="8" aria-hidden="true"></canvas><button type="button" data-do="magnet" aria-pressed="true" title="Snap clips together (N)">${svg(P.snap)}<span>Snap</span></button><label class="st-zoom"><span class="sr">Zoom timeline</span><input type="range" min="0" max="100" value="38"></label><button type="button" data-do="fit" title="Fit everything (F)">Fit</button></div>
      <div class="st-tl"><div class="st-heads"><i></i>${TRACKS.map((t) => `<div data-h="${t.id}"><b>${t.name}</b><button type="button" class="st-i" data-mute="${t.id}" aria-pressed="false" aria-label="${t.kind === 'audio' ? 'Mute' : 'Hide'} ${t.name.toLowerCase()}">${svg(t.kind === 'audio' ? P.sound : P.eye, 17)}</button></div>`).join('')}</div><div class="st-scroll"><div class="st-inner"><canvas class="st-ruler" height="28"></canvas>${TRACKS.map((t) => `<div class="st-track" data-t="${t.id}"></div>`).join('')}<div class="st-head"><i></i></div></div></div></div></section>
    <div class="st-over" hidden><div class="st-sheet" role="dialog" aria-modal="true"></div></div>
  </div>`;
  const $ = (q, el = host) => el.querySelector(q),
    $$ = (q, el = host) => [...el.querySelectorAll(q)],
    st = $('.st'),
    homeEl = $('.st-home');
  const ui = {
    canvas: $('.st-frame canvas'),
    frame: $('.st-frame'),
    stage: $('.st-stage'),
    box: $('.st-box'),
    guides: $('.st-guides'),
    scope: $('.st-scope'),
    props: $('.st-props'),
    panel: $('.st-panel'),
    scroll: $('.st-scroll'),
    inner: $('.st-inner'),
    ruler: $('.st-ruler'),
    head: $('.st-head'),
    code: $('.st-code'),
    play: $('.st-go'),
    over: $('.st-over'),
    sheet: $('.st-sheet'),
    zoom: $('.st-zoom input'),
    name: $('.st-name'),
    saved: $('.st-saved'),
    meter: $('.st-meter'),
  };

  // Library
  const stock = new Map(),
    media = new Map();
  for (let k = 0; k < W.count; k++)
    stock.set('w' + k, {
      id: 'w' + k,
      kind: 'world',
      world: k,
      name: W.NAMES[k],
      length: W.length,
      poster: `/static/img/world-${k}.webp`,
    });
  for (const [id, name, bpm, length] of [
    ['pad', 'Slow orbit', 60, 32],
    ['light', 'First light', 80, 36],
    ['drive', 'Night drive', 96, 30],
  ])
    stock.set(id, { id, kind: 'audio', name, bpm, length, music: true });
  const blank = () => ({ id: uid(), name: 'Untitled', aspect: '16:9', clips: [], mute: {} });
  let embed = false,
    doc = blank(),
    opened = false,
    sel = null,
    head = 0,
    pps = 46,
    playing = false,
    snap = true,
    past = [],
    future = [],
    dirty = true,
    exporting = null,
    raw = false,
    panel = 'media',
    ptab = 'Look',
    recording = null;
  const clip = (m, track, start, dur, props = {}, from = 0) => ({
      id: uid(),
      media: m,
      track,
      start,
      dur,
      from,
      ...BASE,
      ...props,
    }),
    look = (n) => ({ ...GRADE, ...LOOKS[n], look: n });
  const titleClip = (name, start, dur, props = {}) => {
    const { dur: d, ...t } = TITLES[name];
    return {
      ...clip(null, 'T', start, dur || d, { fadeOut: 0.6 }),
      align: 'center',
      colour: '#ffffff',
      plate: 0,
      ...t,
      ...props,
    };
  };
  const TEMPLATES = {
    'First light': {
      aspect: '16:9',
      poster: 0,
      note: '22 seconds, wide',
      make: () => [
        clip('w0', 'V1', 0, 6, { fadeIn: 0.8, move: 'Push in' }),
        clip('w4', 'V1', 6, 4.5, { ...look('Ember'), move: 'Drift left', tr: 'Dissolve', trDur: 1.2 }),
        clip('w2', 'V1', 10.5, 5.5, { move: 'Rise', tr: 'Focus', trDur: 1 }),
        clip('w5', 'V1', 16, 6, { fadeOut: 1.4, move: 'Pull out', tr: 'Dip', trDur: 1.2 }),
        clip('w3', 'V2', 11.6, 3.4, { scale: 32, x: 30, y: 28, fadeIn: 0.5, fadeOut: 0.5 }),
        clip('pad', 'A1', 0, 22, { fadeIn: 1, fadeOut: 2 }),
        titleClip('Opening', 0.9, 4.4),
        titleClip('End card', 17.4, 3.8, { text: 'Made in Cutavero Studio', size: 34, y: 34 }),
      ],
    },
    'Golden hour': {
      aspect: '16:9',
      poster: 1,
      note: '16 seconds, wide',
      make: () => [
        clip('w1', 'V1', 0, 5.2, { fadeIn: 0.6, move: 'Push in', ...look('Soft film') }),
        clip('w2', 'V1', 5.2, 4.6, { move: 'Drift left', tr: 'Dissolve', trDur: 1 }),
        clip('w4', 'V1', 9.8, 3, { ...look('Faded'), move: 'Rise', tr: 'Wipe', trDur: 0.8 }),
        clip('w1', 'V1', 12.8, 3.2, { move: 'Pull out', tr: 'Focus', trDur: 0.8, fadeOut: 0.9 }, 12),
        clip('w2', 'V2', 1.4, 3, { scale: 30, x: 31, y: -28, fadeIn: 0.4, fadeOut: 0.4 }, 6),
        clip('light', 'A1', 0, 16, { fadeOut: 1.6 }),
        titleClip('Opening', 0.7, 4, { text: 'Golden hour' }),
        titleClip('Lower third', 6, 3, { text: 'Day two\nNorth ridge' }),
      ],
    },
    'Tall teaser': {
      aspect: '9:16',
      poster: 1,
      note: '12 seconds, tall',
      make: () => [
        clip('w1', 'V1', 0, 3.75, { move: 'Push in', ...look('Soft film') }),
        clip('w4', 'V1', 3.75, 3, { move: 'Drift right', tr: 'Slide', trDur: 0.6 }),
        clip('w3', 'V1', 6.75, 2.25, { ...look('Dream'), tr: 'Zoom', trDur: 0.6 }),
        clip('w0', 'V1', 9, 3, { move: 'Pull out', tr: 'Wipe', trDur: 0.7, fadeOut: 0.8 }),
        clip('light', 'A1', 0, 12, { fadeOut: 1.5 }),
        titleClip('Opening', 0.4, 3, { text: 'Somewhere\nquieter', size: 130, anim: 'Rise' }),
        titleClip('Caption', 9.4, 2.4, { text: 'Out this week', size: 52 }),
      ],
    },
    'Quiet title': {
      aspect: '21:9',
      poster: 5,
      note: '8 seconds, cinema',
      make: () => [
        clip('w5', 'V1', 0, 8, { move: 'Pull out', ...look('Faded'), fadeIn: 1.2, fadeOut: 1.4 }),
        clip('pad', 'A1', 0, 8, { fadeIn: 0.8, fadeOut: 2 }),
        titleClip('Typed', 1.4, 5.2, { size: 40 }),
      ],
    },
  };
  const mediaOf = (c) => media.get(c.media) || stock.get(c.media),
    total = () => doc.clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0),
    find = (id) => doc.clips.find((c) => c.id === id),
    isT = (c) => c.track === 'T';
  const tc = (s) => {
      const f = Math.floor(Math.max(0, s) * FPS + 0.001),
        p = (n) => String(n).padStart(2, '0');
      return `${p(Math.floor(f / FPS / 60))}:${p(Math.floor(f / FPS) % 60)}:${p(f % FPS)}`;
    },
    short = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
  const shot = () => JSON.stringify(doc.clips),
    commit = (b) => {
      if (b === shot()) return;
      past.push(b);
      if (past.length > 150) past.shift();
      future = [];
      refresh();
      save();
    },
    act = (fn) => {
      const b = shot();
      fn();
      commit(b);
    };
  function travel(from, to) {
    if (!from.length) return;
    to.push(shot());
    doc.clips = JSON.parse(from.pop());
    if (!find(sel)) sel = null;
    resound();
    refresh();
    save();
  }

  // Storage (IndexedDB, per account)
  let dbp = null;
  const db = () =>
    (dbp ||= new Promise((ok, no) => {
      const r = indexedDB.open('cutavero-studio', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('projects', { keyPath: 'id' });
        r.result.createObjectStore('files', { keyPath: 'id' }).createIndex('project', 'project');
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    }));
  const ask = async (store, mode, fn) => {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction(store, mode),
        r = fn(t.objectStore(store));
      t.oncomplete = () => ok(r?.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
  const owner = () => {
    const s = (typeof activeUser !== 'undefined' && activeUser?.email) || '';
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (h >>> 0).toString(36);
  };
  const projects = async () => {
    try {
      return (await ask('projects', 'readonly', (s) => s.getAll()))
        .filter((p) => p.owner === owner())
        .sort((a, b) => b.updated - a.updated);
    } catch (_) {
      return [];
    }
  };
  let saveT = 0,
    saving = Promise.resolve();
  function save() {
    if (!opened || embed) return;
    clearTimeout(saveT);
    ui.saved.textContent = 'Saving';
    saveT = setTimeout(flush, 700);
  }
  function flush() {
    clearTimeout(saveT);
    saveT = 0;
    if (!opened || embed) return saving;
    const p = {
      id: doc.id,
      name: doc.name,
      aspect: doc.aspect,
      clips: JSON.parse(shot()),
      mute: { ...doc.mute },
      updated: Date.now(),
      length: total(),
      owner: doc.owner,
      thumb: thumb(),
    };
    saving = ask('projects', 'readwrite', (s) => s.put(p)).then(
      () => {
        ui.saved.textContent = 'Saved';
        window.dispatchEvent(new Event('cv-projects'));
      },
      () => {
        ui.saved.textContent = 'Can’t save in this browser';
      },
    );
    return saving;
  }
  function thumb() {
    try {
      const k = document.createElement('canvas');
      k.width = 320;
      k.height = 180;
      const g = k.getContext('2d'),
        w = ui.canvas.width,
        h = ui.canvas.height,
        s = Math.max(320 / w, 180 / h);
      g.fillStyle = '#10141d';
      g.fillRect(0, 0, 320, 180);
      g.drawImage(ui.canvas, 160 - (w * s) / 2, 90 - (h * s) / 2, w * s, h * s);
      return k.toDataURL('image/jpeg', 0.72);
    } catch (_) {
      return '';
    }
  }
  async function openProject(id) {
    const p = (await projects()).find((x) => x.id === id);
    if (!p) return;
    clearMedia();
    let files = [];
    try {
      files = await ask('files', 'readonly', (s) => s.index('project').getAll(id));
    } catch (_) {}
    begin({
      id: p.id,
      name: p.name,
      aspect: p.aspect,
      clips: p.clips.map((c) => ({ ...BASE, ...c })),
      mute: p.mute || {},
    });
    for (const f of files)
      try {
        await build(f.blob, f.name, f.kind, f.id);
      } catch (_) {}
    const lost = doc.clips.filter((c) => c.media && !mediaOf(c)).length;
    if (lost) say(`${lost} clip${lost > 1 ? 's are' : ' is'} missing a file. Import it again to use it.`);
    drawPanel();
    refresh();
  }
  async function removeProject(id) {
    await ask('projects', 'readwrite', (s) => s.delete(id));
    const keys = await ask('files', 'readonly', (s) => s.index('project').getAllKeys(id));
    for (const k of keys) await ask('files', 'readwrite', (s) => s.delete(k));
    window.dispatchEvent(new Event('cv-projects'));
  }
  const clearMedia = () => {
    for (const m of media.values()) {
      (m.els || []).forEach((e) => {
        e.pause();
        e.removeAttribute('src');
        e.load();
      });
      if (m.url) URL.revokeObjectURL(m.url);
    }
    media.clear();
  };
  function newProject(aspect, name) {
    clearMedia();
    const t = name && TEMPLATES[name],
      d = blank();
    d.aspect = t ? t.aspect : aspect;
    if (t) {
      d.name = name;
      d.clips = t.make();
    }
    begin(d);
    save();
  }
  function begin(d) {
    doc = d;
    doc.owner = owner();
    opened = true;
    past = [];
    future = [];
    sel = null;
    head = 0;
    pps = 46;
    homeEl.hidden = true;
    st.hidden = false;
    document.documentElement.classList.toggle('in-studio', !embed);
    ui.name.value = doc.name;
    ui.saved.textContent = '';
    $$('[data-mute]').forEach((b) => b.setAttribute('aria-pressed', String(!!doc.mute[b.dataset.mute])));
    shape(doc.aspect);
    setPanel('media');
    music();
    refresh();
    requestAnimationFrame(() => {
      fit();
      seek(Math.min(2.4, total() * 0.3));
    });
  }
  async function leave() {
    if (embed) return;
    play(false);
    stopRec();
    if (opened) {
      await flush();
      opened = false;
    }
    st.hidden = true;
    homeEl.hidden = false;
    document.documentElement.classList.remove('in-studio');
    list();
  }
  async function list() {
    const all = await projects(),
      box = $('.st-list');
    box.innerHTML = all.length
      ? all
          .map(
            (p) =>
              `<article><button type="button" data-open="${p.id}"><img src="${p.thumb || '/static/img/world-0.webp'}" alt=""><b>${esc(p.name)}</b><small>${short(p.length || 0)}, ${new Date(p.updated).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></button><button type="button" class="st-i" data-kill="${p.id}" aria-label="Delete ${esc(p.name)}">${svg(P.del, 18)}</button></article>`,
          )
          .join('')
      : '<p>Nothing here yet. Pick a shape or a template and it will save itself.</p>';
  }
  $('.st-temps').innerHTML = Object.entries(TEMPLATES)
    .map(
      ([n, t]) =>
        `<button type="button" data-temp="${n}"><img src="/static/img/world-${t.poster}.webp" alt=""><b>${n}</b><small>${t.note}</small></button>`,
    )
    .join('');
  homeEl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.new) newProject(b.dataset.new);
    if (b.dataset.temp) newProject(null, b.dataset.temp);
    if (b.dataset.open) openProject(b.dataset.open);
    if (b.dataset.kill) {
      if (b.dataset.sure) removeProject(b.dataset.kill).then(list);
      else {
        b.dataset.sure = 1;
        b.textContent = 'Delete?';
        b.classList.add('is-sure');
        setTimeout(() => list(), 3500);
      }
    }
  });
  ui.name.addEventListener('input', () => {
    doc.name = ui.name.value.trim() || 'Untitled';
    save();
  });
  ui.name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') ui.name.blur();
  });

  // Rendering
  const gl = ui.canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
  });
  let pr = null,
    A = null,
    B = null;
  const VS =
    'attribute vec2 a;uniform mat3 uX;varying vec2 v;void main(){v=a;vec3 p=uX*vec3(a*2.-1.,1.);gl_Position=vec4(p.xy,0.,1.);}';
  const LAYER = `precision highp float;uniform sampler2D uTex;uniform vec2 uS;uniform float uOp,uFlat,uTm,uBlur,uGlow,uFringe,uCell,uMir,uExp,uCon,uSat,uTemp,uTint,uLift,uVig,uGrain,uTr,uTp;varying vec2 v;
  vec2 wr(vec2 u){if(uMir>.5)u.x=u.x>.5?1.-u.x:u.x;if(uCell>.5){vec2 g=uS/uCell;u=(floor(u*g)+.5)/g;}return u;}
  vec4 tx(vec2 u){return texture2D(uTex,wr(u));}
  float rn(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  vec4 soft(vec2 u,float r){if(r<.0004)return tx(u);vec4 s=vec4(0.);float a=rn(gl_FragCoord.xy)*6.283,n=0.;vec2 as=vec2(uS.y/uS.x,1.);for(int i=0;i<28;i++){float f=(float(i)+.5)/28.;a+=2.39996;vec4 c=tx(clamp(u+vec2(cos(a),sin(a))*sqrt(f)*r*as,.001,.999));s+=vec4(c.rgb*c.a,c.a);}return vec4(s.rgb/max(s.a,.001),s.a/28.);}
  void main(){float p=uTp,b=uBlur+(uTr>5.5&&uTr<6.5?(1.-p)*.045:0.);vec4 c=soft(v,b);if(uFringe>0.){vec2 o=vec2(uFringe*.012,0.);c.r=soft(v+o,b).r;c.b=soft(v-o,b).b;}
  if(uGlow>0.){vec3 g=vec3(0.);float a=rn(gl_FragCoord.xy+3.)*6.283;vec2 as=vec2(uS.y/uS.x,1.);for(int i=0;i<22;i++){float f=(float(i)+.5)/22.;a+=2.39996;vec3 q=tx(clamp(v+vec2(cos(a),sin(a))*f*.075*as,.001,.999)).rgb;g+=q*q;}c.rgb=1.-(1.-c.rgb)*(1.-clamp(g/22.*uGlow*1.1,0.,1.));}
  if(uFlat<.5){vec3 k=c.rgb*exp2(uExp);k=(k-.5)*(1.+uCon)+.5;float L=dot(k,vec3(.2126,.7152,.0722));k=mix(vec3(L),k,1.+uSat);k+=vec3(uTemp,uTint*-.35,-uTemp)*.14+vec3(uTint,-uTint*.5,uTint)*.09;k=k*(1.-uLift*.8)+uLift*vec3(.50,.49,.58)*.8;vec2 d=v-.5;k*=1.-uVig*dot(d,d)*1.9;k+=(rn(gl_FragCoord.xy+fract(uTm)*91.)-.5)*uGrain*.30;c.rgb=clamp(k,0.,1.);}
  float m=1.;if(uTr>.5&&uTr<1.5)m=p;else if(uTr>1.5&&uTr<2.5)m=clamp(p*2.-1.,0.,1.);else if(uTr>2.5&&uTr<3.5)m=smoothstep(v.x-.10,v.x+.10,p*1.2-.10);else if(uTr>4.5&&uTr<6.5)m=smoothstep(0.,.8,p);else if(uTr>6.5){vec2 q=(v-.5)*vec2(uS.x/uS.y,1.);float R=p*length(vec2(uS.x/uS.y,1.))*.56;m=smoothstep(R+.02,R-.05,length(q)-.0);}
  gl_FragColor=vec4(c.rgb,c.a*uOp*m);}`;
  function program(fs) {
    const mk = (t, s) => {
        const o = gl.createShader(t);
        gl.shaderSource(o, s);
        gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
        return o;
      },
      p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const k = gl.getActiveUniform(p, i).name;
      u[k] = gl.getUniformLocation(p, k);
    }
    return { p, u };
  }
  const params = () => {
    for (const [k, v] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  const target = (o, w, h) => {
    if (o && o.w === w && o.h === h) return o;
    if (o) {
      gl.deleteTexture(o.t);
      gl.deleteFramebuffer(o.f);
    }
    o = { w, h, t: gl.createTexture(), f: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, o.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    params();
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return o;
  };
  if (gl)
    try {
      pr = {
        world: program(
          'precision highp float;uniform float uK,uClip,uSec;uniform vec2 uS;varying vec2 v;' +
            W.GLSL +
            'void main(){gl_FragColor=vec4(world(uK,v,uS.x/uS.y,uClip,uSec),1.);}',
        ),
        pic: program(
          'precision highp float;uniform sampler2D uTex;uniform vec2 uFit;varying vec2 v;void main(){vec2 u=(v-.5)*uFit+.5;float i=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);gl_FragColor=vec4(texture2D(uTex,u).rgb,i);}',
        ),
        layer: program(LAYER),
      };
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    } catch (e) {
      console.warn('Studio picture unavailable:', e.message);
      pr = null;
    }
  if (!pr) {
    ui.stage.append(
      Object.assign(document.createElement('p'), {
        className: 'st-nogl',
        textContent:
          'Studio needs WebGL to draw the picture. Turn on hardware acceleration in your browser settings, then reload this page.',
      }),
    );
    $$('[data-do=export],[data-do=snap]').forEach((b) => {
      b.disabled = true;
    });
  }
  const ID = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    quad = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const bindTex = (o) => {
    if (!o.tex) {
      o.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, o.tex);
      params();
    } else gl.bindTexture(gl.TEXTURE_2D, o.tex);
  };
  // Both sides of a transition can use the same file, so every clip gets its own <video>
  function player(m, c) {
    const same = doc.clips.filter((x) => x.media === m.id).sort((a, b) => a.start - b.start),
      i = Math.max(0, same.indexOf(c)) % 3;
    m.els ||= [];
    if (!m.els[i]) {
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = m.url;
      v.addEventListener('seeked', () => {
        dirty = true;
        wake();
      });
      v.addEventListener('loadeddata', () => {
        dirty = true;
        wake();
      });
      m.els[i] = v;
    }
    return m.els[i];
  }
  const titles = new Map();
  function titleTex(c, w, h, shown) {
    const full = String(c.text),
      text = shown < 1 ? full.slice(0, Math.floor(full.length * shown)) : full,
      key = [text, full.length, c.size, c.width, c.weight, c.colour, c.align, c.plate, w, h].join('|');
    let o = titles.get(c.id);
    if (!o) titles.set(c.id, (o = {}));
    if (o.key === key) return o;
    o.key = key;
    const k = (o.k ||= document.createElement('canvas'));
    k.width = w;
    k.height = h;
    const g = k.getContext('2d'),
      px = (c.size / 100) * w * 0.098 * (w < h ? 1.35 : 1);
    if ('fontStretch' in g)
      g.fontStretch =
        c.width > 118 ? 'expanded' : c.width > 108 ? 'semi-expanded' : c.width < 90 ? 'condensed' : 'normal';
    g.font = `${c.weight} ${px}px "Mona Sans",sans-serif`;
    if ('letterSpacing' in g) g.letterSpacing = -px * 0.024 + 'px';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const lines = [];
    for (const rawLine of full.split('\n')) {
      let line = '';
      for (const word of rawLine.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (g.measureText(t).width > w * 0.88 && line) {
          lines.push(line);
          line = word;
        } else line = t;
      }
      lines.push(line);
    }
    const lh = px * 1.08,
      wide = Math.max(...lines.map((l) => g.measureText(l).width), 1),
      x0 = c.align === 'left' ? w * 0.06 : c.align === 'right' ? w * 0.94 - wide : (w - wide) / 2,
      y0 = h / 2 - (lines.length * lh) / 2;
    let left = text.length;
    if (c.plate) {
      const p = px * 0.42;
      g.fillStyle = 'rgba(12,16,26,.62)';
      g.beginPath();
      g.roundRect
        ? g.roundRect(x0 - p, y0 - p * 0.6, wide + p * 2, lines.length * lh + p * 1.2, px * 0.22)
        : g.rect(x0 - p, y0 - p * 0.6, wide + p * 2, lines.length * lh + p * 1.2);
      g.fill();
    } else {
      g.shadowColor = 'rgba(0,0,0,.34)';
      g.shadowBlur = px * 0.3;
    }
    g.fillStyle = c.colour;
    lines.forEach((l, i) => {
      const part = l.slice(0, Math.max(0, left));
      left -= l.length + 1;
      const lw = g.measureText(l).width;
      g.fillText(
        part,
        c.align === 'left' ? x0 : c.align === 'right' ? x0 + wide - lw : (w - lw) / 2,
        y0 + (i + 0.5) * lh,
      );
    });
    o.rect = [(x0 + wide / 2) / w - 0.5, 0, wide / w + 0.03, (lines.length * lh) / h + 0.03];
    bindTex(o);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k);
    return o;
  }
  const fade = (c, t) => {
    const a = t - c.start,
      b = c.start + c.dur - t;
    let o = 1;
    if (c.fadeIn > 0) o *= clamp(a / c.fadeIn, 0, 1);
    if (c.fadeOut > 0) o *= clamp(b / c.fadeOut, 0, 1);
    return o;
  };
  const before = (c) =>
      doc.clips.find((p) => p !== c && p.track === c.track && Math.abs(p.start + p.dur - c.start) < 0.02),
    order = { V1: 0, V2: 1, T: 2 };
  function layers(t) {
    const out = [];
    for (const c of doc.clips
      .filter(
        (c) =>
          c.track !== 'A1' &&
          c.track !== 'A2' &&
          !doc.mute[c.track] &&
          t >= c.start - 1e-4 &&
          t < c.start + c.dur - 1e-4,
      )
      .sort((a, b) => order[a.track] - order[b.track])) {
      const d = Math.min(c.trDur, c.dur * 0.9);
      if (!isT(c) && c.tr !== 'None' && t < c.start + d) {
        const p = ease(clamp((t - c.start) / d, 0, 1)),
          prev = before(c);
        if (prev)
          out.push({
            c: prev,
            out: c.tr === 'Dip' ? clamp(1 - p * 2, 0, 1) : 1,
            zoom: c.tr === 'Zoom' ? 1 + p * 0.22 : 1,
            late: true,
          });
        out.push({ c, tr: TRANS.indexOf(c.tr), p });
      } else out.push({ c });
    }
    return out;
  }
  function placed(c, t) {
    const u = clamp((t - c.start) / c.dur, 0, 1),
      a = c.amount / 100;
    let s = c.scale / 100,
      x = c.x,
      y = c.y;
    if (!isT(c)) {
      const z = 0.5 * a;
      if (c.move === 'Push in') s *= 1 + z * u;
      else if (c.move === 'Pull out') s *= 1 + z * (1 - u);
      else if (c.move !== 'Still') {
        s *= 1 + z * 0.9;
        const k = (u - 0.5) * z * 86;
        if (c.move === 'Drift left') x -= k;
        if (c.move === 'Drift right') x += k;
        if (c.move === 'Rise') y -= k;
        if (c.move === 'Sink') y += k;
      }
    }
    return { s, x, y, r: c.rot };
  }
  const secOf = (c, t, m) => {
    const s = c.from + ((t - c.start) * c.speed) / 100;
    return m.kind === 'video' ? clamp(s, 0, Math.max(0, m.length - 0.04)) : s;
  };
  function source(c, t, w, h) {
    const m = mediaOf(c);
    if (!m) return false;
    let o = null;
    if (m.kind !== 'world') {
      o = m.kind === 'video' ? player(m, c) : m;
      if (m.kind === 'video') {
        o.store ||= {};
        if (o.readyState >= 2) {
          bindTex(o.store);
          try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o);
          } catch (_) {}
        } else if (!o.store.tex) return false;
      } else if (!m.tex) {
        bindTex(m);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.el);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, A.f);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    const P0 = m.kind === 'world' ? pr.world : pr.pic;
    gl.useProgram(P0.p);
    gl.uniformMatrix3fv(P0.u.uX, false, ID);
    if (m.kind === 'world') {
      const s = secOf(c, t, m);
      gl.uniform1f(P0.u.uK, m.world);
      gl.uniform1f(P0.u.uClip, s / W.length);
      gl.uniform1f(P0.u.uSec, s);
      gl.uniform2f(P0.u.uS, w, h);
    } else {
      bindTex(m.kind === 'video' ? o.store : m);
      gl.uniform1i(P0.u.uTex, 0);
      const ma = (m.w || 16) / (m.h || 9),
        ar = w / h;
      let fx = 1,
        fy = 1;
      if (ma > ar === (c.fit !== 'Fit')) fx = ar / ma;
      else fy = ma / ar;
      gl.uniform2f(P0.u.uFit, fx, fy);
    }
    quad();
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return true;
  }
  function finish(tex, c, X, L, o) {
    const u = pr.layer.u,
      g = raw ? GRADE : c,
      f = gl.uniform1f.bind(gl);
    gl.useProgram(pr.layer.p);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniformMatrix3fv(u.uX, false, X);
    gl.uniform2f(u.uS, o.w, o.h);
    f(u.uOp, o.op);
    f(u.uFlat, o.flat ? 1 : 0);
    f(u.uTm, o.t);
    f(u.uBlur, o.blur ?? (g.blur / 100) * 0.05);
    f(u.uGlow, o.flat ? 0 : g.glow / 100);
    f(u.uFringe, o.flat ? 0 : g.fringe / 100);
    f(u.uCell, !o.flat && g.cell > 0 ? 1 + (g.cell / 100) * o.w * 0.045 : 0);
    f(u.uMir, !o.flat && g.mirror ? 1 : 0);
    f(u.uExp, g.exposure / 45);
    f(u.uCon, g.contrast / 100);
    f(u.uSat, g.sat / 100);
    f(u.uTemp, g.temp / 100);
    f(u.uTint, g.tint / 100);
    f(u.uLift, g.lift / 100);
    f(u.uVig, g.vig / 100);
    f(u.uGrain, g.grain / 100);
    f(u.uTr, L.tr || 0);
    f(u.uTp, L.p ?? 1);
    quad();
  }
  function draw(t) {
    if (!pr) return;
    const w = ui.canvas.width,
      h = ui.canvas.height,
      ar = w / h;
    A = target(A, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.024, 0.03, 0.044, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
    for (const L of layers(t)) {
      const c = L.c,
        q = placed(c, L.late ? Math.min(t, c.start + c.dur) : t);
      let s = q.s * (L.zoom || 1),
        dx = q.x / 50,
        dy = q.y / -50,
        op = (c.opacity / 100) * (L.late ? L.out : fade(c, t)),
        blur,
        tex,
        flat = false;
      if (isT(c)) {
        const u = clamp((t - c.start) / Math.min(0.9, c.dur * 0.4), 0, 1),
          e = 1 - Math.pow(1 - u, 3);
        flat = true;
        tex = titleTex(
          c,
          w,
          h,
          c.anim === 'Type' ? clamp((t - c.start) / Math.min(2.2, c.dur * 0.6), 0, 1) : 1,
        ).tex;
        blur = c.anim === 'Focus' ? (1 - e) * 0.04 : 0;
        if (c.anim === 'Rise') dy -= (1 - e) * 0.1;
        if (c.anim === 'Open') s *= 0.9 + 0.1 * e;
        if (c.anim !== 'Type') op *= e;
      } else {
        if (!source(c, t, w, h)) continue;
        gl.viewport(0, 0, w, h);
        tex = A.t;
      }
      if (L.tr === 4) dx += (1 - L.p) * 2;
      if (L.tr === 5) s *= 1.28 - 0.28 * L.p;
      const r = (-q.r * Math.PI) / 180,
        co = Math.cos(r) * s,
        si = Math.sin(r) * s;
      finish(tex, c, new Float32Array([co, si * ar, 0, -si / ar, co, 0, dx, dy, 1]), L, {
        w,
        h,
        op,
        t,
        flat,
        blur,
      });
    }
  }
  function lookPics() {
    const c = find(sel),
      box = $('.st-looks', ui.props);
    if (!box || !pr || !c) return;
    const t = clamp(head, c.start, c.start + c.dur - 0.05),
      w = 132,
      h = 76;
    if (!source(c, t, ui.canvas.width, ui.canvas.height)) return;
    B = target(B, w, h);
    const px = new Uint8Array(w * h * 4);
    $$('canvas', box).forEach((k) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, B.f);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      finish(A.t, { ...GRADE, ...LOOKS[k.dataset.look] }, ID, {}, { w: 640, h: 360, op: 1, t: 1 });
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const g = k.getContext('2d'),
        im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      g.putImageData(im, 0, 0);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    dirty = true;
    wake();
  }
  function syncVideos(t) {
    const used = new Set();
    for (const { c, late } of layers(t)) {
      const m = mediaOf(c);
      if (!m || m.kind !== 'video') continue;
      const el = player(m, c),
        sec = secOf(c, t, m);
      used.add(el);
      if (playing && !late) {
        el.playbackRate = clamp(c.speed / 100, 0.25, 4);
        if (el.paused) el.play().catch(() => {});
        if (Math.abs(el.currentTime - sec) > 0.22) el.currentTime = sec;
      } else {
        if (playing && late && el.paused === false) continue;
        if (Math.abs(el.currentTime - sec) > 0.02 && !el.seeking) el.currentTime = sec;
      }
    }
    for (const m of media.values())
      for (const el of m.els || []) if (el && (!used.has(el) || !playing) && !el.paused) el.pause();
  }

  // Sound
  let ac = null,
    master = null,
    tap = null,
    meter = null,
    voices = [],
    clock0 = 0,
    head0 = 0,
    solo = null;
  const audio = () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      meter = ac.createAnalyser();
      meter.fftSize = 512;
      master.connect(meter);
      master.connect(ac.destination);
      if (ac.createMediaStreamDestination) {
        tap = ac.createMediaStreamDestination();
        master.connect(tap);
      }
    }
    return ac;
  };
  const peaks = (b) => {
    const n = 1400,
      d = b.getChannelData(0),
      s = Math.max(1, Math.floor(d.length / n)),
      o = new Float32Array(n);
    let mx = 0.001;
    for (let i = 0; i < n; i++) {
      let p = 0;
      for (let j = 0; j < s; j += 6) p = Math.max(p, Math.abs(d[i * s + j] || 0));
      o[i] = p;
      mx = Math.max(mx, p);
    }
    return o.map((v) => v / mx);
  };
  function compose(m) {
    return (m.making ||= (async () => {
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext,
        r = 32000,
        c = new OC(2, m.length * r, r),
        out = c.createGain(),
        dl = c.createDelay(1),
        fb = c.createGain(),
        beat = 60 / m.bpm;
      out.gain.value = 0.5;
      dl.delayTime.value = Math.min(0.9, beat * 0.75);
      fb.gain.value = 0.42;
      out.connect(c.destination);
      out.connect(dl);
      dl.connect(fb);
      fb.connect(dl);
      dl.connect(c.destination);
      const hz = (n) => 440 * Math.pow(2, (n - 69) / 12),
        v = (type, n, t, d, g, cut, pan = 0, at = 0.3) => {
          if (t >= m.length) return;
          const o = c.createOscillator(),
            a = c.createGain(),
            l = c.createBiquadFilter(),
            p = c.createStereoPanner();
          o.type = type;
          o.frequency.value = hz(n);
          l.type = 'lowpass';
          l.frequency.setValueAtTime(cut, t);
          l.frequency.linearRampToValueAtTime(cut * 0.4, t + d);
          a.gain.setValueAtTime(0.0001, t);
          a.gain.linearRampToValueAtTime(g, t + Math.min(d * at, 0.9));
          a.gain.linearRampToValueAtTime(0.0001, t + d);
          p.pan.value = pan;
          o.connect(l);
          l.connect(a);
          a.connect(p);
          p.connect(out);
          o.start(t);
          o.stop(t + d + 0.02);
        };
      const kick = (t) => {
          const o = c.createOscillator(),
            a = c.createGain();
          o.frequency.setValueAtTime(110, t);
          o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
          a.gain.setValueAtTime(0.42, t);
          a.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
          o.connect(a);
          a.connect(c.destination);
          o.start(t);
          o.stop(t + 0.36);
        },
        nb = c.createBuffer(1, r * 0.1, r),
        nd = nb.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / 420);
      const hat = (t, g) => {
        const s = c.createBufferSource(),
          f = c.createBiquadFilter(),
          a = c.createGain();
        s.buffer = nb;
        f.type = 'highpass';
        f.frequency.value = 7500;
        a.gain.value = g;
        s.connect(f);
        f.connect(a);
        a.connect(c.destination);
        s.start(t);
      };
      const CH = {
          pad: [
            [45, 52, 57, 60, 64],
            [41, 48, 53, 57, 64],
            [48, 55, 60, 64, 67],
            [43, 50, 55, 59, 62],
          ],
          light: [
            [50, 57, 62, 66, 69],
            [47, 54, 59, 62, 69],
            [43, 50, 55, 59, 66],
            [45, 52, 57, 61, 64],
          ],
          drive: [
            [40, 47, 52, 55, 59],
            [36, 43, 48, 52, 55],
            [43, 50, 55, 59, 62],
            [38, 45, 50, 54, 57],
          ],
        }[m.id],
        bar = beat * 4;
      for (let b = 0; b * bar < m.length; b++) {
        const ch = CH[b % 4],
          t = b * bar;
        ch.forEach((n, i) => {
          v('sawtooth', n + 0.04, t, bar * 1.1, 0.03, 620 + (b % 8) * 50, -0.5 + i * 0.25);
          v('sawtooth', n - 0.04, t, bar * 1.1, 0.03, 620 + (b % 8) * 50, 0.5 - i * 0.25);
        });
        v('sine', ch[0] - 12, t, bar * 0.95, 0.22, 300);
        for (let s = 0; s < 8; s++) {
          const at = t + (s * beat) / 2;
          if (m.id === 'pad' && (s + b) % 3)
            v('triangle', ch[(s * 2 + b) % 5] + 12, at, 0.5, 0.09, 2600, Math.sin(s + b) * 0.7);
          if (m.id === 'light')
            v(
              'triangle',
              ch[[0, 2, 4, 3, 1, 3, 4, 2][s]] + (s % 4 === 2 ? 24 : 12),
              at,
              1.1,
              0.085,
              3000,
              Math.sin(s * 1.7) * 0.6,
              0.02,
            );
          if (m.id === 'drive' && at < m.length) {
            if (s % 2 === 0) kick(at);
            else hat(at, 0.1);
            v('sawtooth', ch[0] - 12 + (s === 6 ? 7 : 0), at, beat * 0.42, 0.12, 520, 0, 0.04);
            if (b > 1 && s % 3 === 0) v('triangle', ch[(s + b) % 5] + 24, at, 0.5, 0.05, 3200, 0.4, 0.02);
          }
        }
      }
      m.buffer = await c.startRendering();
      m.peaks = peaks(m.buffer);
      paintClips();
    })());
  }
  const music = () => {
    for (const c of doc.clips) {
      const m = mediaOf(c);
      if (m?.music && !m.buffer)
        compose(m)
          .then(resound)
          .catch(() => {});
    }
  };
  function startAudio() {
    const on = doc.clips.filter((c) => mediaOf(c)?.buffer);
    if (!on.length) return;
    audio();
    ac.resume();
    clock0 = ac.currentTime + 0.03;
    head0 = head;
    for (const c of on) {
      const m = mediaOf(c);
      if (doc.mute[c.track]) continue;
      const e = c.start + c.dur;
      if (e <= head) continue;
      const lead = Math.max(0, c.start - head),
        into = Math.max(0, head - c.start),
        at = clock0 + lead,
        d = c.dur - into,
        rate = c.speed / 100,
        s = ac.createBufferSource(),
        g = ac.createGain();
      s.buffer = m.buffer;
      s.playbackRate.value = rate;
      const vol = c.volume / 100,
        f = (x) =>
          vol *
          (c.fadeIn > 0 ? clamp(x / c.fadeIn, 0, 1) : 1) *
          (c.fadeOut > 0 ? clamp((c.dur - x) / c.fadeOut, 0, 1) : 1);
      g.gain.setValueAtTime(f(into), at);
      for (const x of [c.fadeIn, c.dur - c.fadeOut, c.dur])
        if (x > into) g.gain.linearRampToValueAtTime(f(x), at + x - into);
      s.connect(g);
      g.connect(master);
      s.start(at, clamp(c.from + into * rate, 0, m.buffer.duration), d * rate);
      voices.push(s);
    }
  }
  function stopAudio() {
    voices.forEach((v) => {
      try {
        v.stop();
      } catch (_) {}
      v.disconnect();
    });
    voices = [];
  }
  const resound = () => {
    if (playing) {
      stopAudio();
      startAudio();
    }
  };
  function level() {
    const g = ui.meter.getContext('2d');
    g.clearRect(0, 0, 90, 8);
    if (!meter || !playing) return;
    const d = new Uint8Array(512);
    meter.getByteTimeDomainData(d);
    let p = 0;
    for (const v of d) p = Math.max(p, Math.abs(v - 128) / 128);
    const cs = getComputedStyle(st);
    g.fillStyle = cs.getPropertyValue(p > 0.95 ? '--warm' : '--good');
    g.fillRect(0, 2, Math.min(90, p * 90), 4);
  }
  async function rec() {
    if (recording) return stopRec();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (_) {
      say('Cutavero can’t hear a microphone. Allow it in your browser, then try again.');
      return;
    }
    const r = new MediaRecorder(stream),
      chunks = [],
      at = head;
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      recording = null;
      play(false);
      drawPanel();
      const blob = new Blob(chunks, { type: r.mimeType });
      if (blob.size > 800)
        try {
          const n = [...media.values()].filter((m) => m.voice).length + 1,
            m = await build(blob, `Voice ${n}`, 'audio');
          m.voice = true;
          keep(m, blob);
          insert(m.id, at, 'A2');
        } catch (_) {
          say('That recording couldn’t be read. Try once more.');
        }
    };
    r.start();
    recording = { r, at, t0: performance.now() };
    drawPanel();
    if (at < total() - 0.1) play(true);
    wake();
  }
  const stopRec = () => {
    if (recording?.r.state === 'recording') recording.r.stop();
  };

  // Playback
  const glow = $('.st-amb').getContext('2d');
  let raf = 0,
    last = 0,
    glowAt = 0,
    scopeAt = 0,
    warm = 0;
  const shown = () => opened && !st.hidden && host.getClientRects().length > 0;
  function play(on) {
    if (on === playing) return;
    if (on && !total()) return;
    playing = on;
    if (on) {
      if (head >= total() - 0.02) head = 0;
      startAudio();
    } else {
      stopAudio();
      for (const m of media.values()) (m.els || []).forEach((e) => e?.pause());
      level();
      if (recording && on === false) stopRec();
    }
    ui.play.innerHTML = svg(on ? P.pause : P.play, 24);
    ui.play.setAttribute('aria-label', on ? 'Pause' : 'Play');
    st.classList.toggle('is-playing', on);
    overlay();
    wake();
  }
  let lookT = 0;
  function seek(t) {
    head = clamp(t, 0, Math.max(total(), 0));
    resound();
    dirty = true;
    place();
    overlay();
    clearTimeout(lookT);
    lookT = setTimeout(lookPics, 260);
    wake();
  }
  function wake() {
    if (!raf && shown()) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  }
  function loop(now) {
    raf = 0;
    if (!shown()) {
      play(false);
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing) {
      head = voices.length ? head0 + Math.max(0, ac.currentTime - clock0) : head + dt;
      if (head >= total()) {
        head = total();
        if (exporting) exporting.finish();
        play(false);
      }
      place(true);
      level();
      dirty = true;
    }
    if (recording) {
      const e = $('.st-rec b', ui.panel);
      if (e) e.textContent = short((now - recording.t0) / 1000);
    }
    if (dirty || warm > 0) {
      syncVideos(head);
      draw(Math.min(head, Math.max(0, total() - 0.001)));
      if (!playing && !ui.box.hidden) overlay();
      warm = dirty ? 4 : warm - 1;
      dirty = false;
      if (now - glowAt > 90) {
        glowAt = now;
        glow.drawImage(ui.canvas, 0, 0, 32, 18);
      }
      if (!ui.scope.hidden && now - scopeAt > 120) {
        scopeAt = now;
        scopes();
      }
    }
    if (playing || warm > 0 || recording) raf = requestAnimationFrame(loop);
  }
  const mini = document.createElement('canvas');
  mini.width = 150;
  mini.height = 84;
  const mg = mini.getContext('2d', { willReadFrequently: true }),
    sg = ui.scope.getContext('2d');
  function scopes() {
    if (!pr) return;
    mg.drawImage(ui.canvas, 0, 0, 150, 84);
    const d = mg.getImageData(0, 0, 150, 84).data,
      w = 300,
      h = 84,
      im = sg.createImageData(w, h),
      o = im.data;
    for (let y = 0; y < 84; y++)
      for (let x = 0; x < 150; x++) {
        const i = (y * 150 + x) * 4;
        for (let c = 0; c < 3; c++) {
          const k =
            ((h - 3 - Math.floor((d[i + c] / 255) * (h - 6))) * w + Math.floor(((c + x / 150) * w) / 3)) * 4;
          o[k + c] = Math.min(235, o[k + c] + 40);
          o[k] = Math.min(235, o[k] + 9);
          o[k + 1] = Math.min(235, o[k + 1] + 11);
          o[k + 2] = Math.min(235, o[k + 2] + 14);
          o[k + 3] = 255;
        }
      }
    sg.putImageData(im, 0, 0);
  }

  // Direct editing on the canvas
  const rectOf = (c) => (isT(c) ? titles.get(c.id)?.rect || [0, 0, 0.5, 0.2] : [0, 0, 1, 1]),
    at = (c) => head >= c.start - 0.001 && head < c.start + c.dur + 0.001;
  function overlay() {
    const c = find(sel),
      on = c && !playing && !c.track.startsWith('A') && at(c);
    ui.box.hidden = !on;
    if (!on) return;
    const w = ui.frame.clientWidth,
      h = ui.frame.clientHeight,
      q = { s: c.scale / 100, x: c.x, y: c.y, r: c.rot },
      r = rectOf(c),
      a = (q.r * Math.PI) / 180,
      cx = r[0] * w * q.s,
      cy = r[1] * h * q.s;
    ui.box.style.cssText = `width:${r[2] * w * q.s}px;height:${r[3] * h * q.s}px;left:${w / 2 + (q.x / 100) * w + cx * Math.cos(a) - cy * Math.sin(a)}px;top:${h / 2 + (q.y / 100) * h + cx * Math.sin(a) + cy * Math.cos(a)}px;transform:translate(-50%,-50%) rotate(${q.r}deg)`;
  }
  function hit(e) {
    const b = ui.frame.getBoundingClientRect(),
      px = e.clientX - b.left - b.width / 2,
      py = e.clientY - b.top - b.height / 2;
    for (const { c, late } of layers(head).reverse()) {
      if (late) continue;
      const q = placed(c, head),
        r = rectOf(c),
        a = (-q.r * Math.PI) / 180,
        x = px - (q.x / 100) * b.width,
        y = py - (q.y / 100) * b.height,
        u = (x * Math.cos(a) - y * Math.sin(a)) / q.s / b.width - r[0],
        v = (x * Math.sin(a) + y * Math.cos(a)) / q.s / b.height - r[1];
      if (Math.abs(u) < r[2] / 2 && Math.abs(v) < r[3] / 2) return c;
    }
    return null;
  }
  ui.frame.addEventListener('pointerdown', (e) => {
    if (e.button || exporting) return;
    if (st.classList.contains('is-cinema')) {
      DO.play();
      return;
    }
    play(false);
    const g = e.target.dataset.g;
    let c = g ? find(sel) : hit(e);
    const was = c && c.id === sel;
    if (!g) select(c ? c.id : null);
    if (!c || (!g && !was && c.track === 'V1')) return;
    e.preventDefault();
    ui.frame.setPointerCapture(e.pointerId);
    const b = ui.frame.getBoundingClientRect(),
      b0 = shot(),
      s = { x: c.x, y: c.y, scale: c.scale, rot: c.rot },
      ox = b.left + b.width / 2 + (c.x / 100) * b.width,
      oy = b.top + b.height / 2 + (c.y / 100) * b.height,
      d0 = Math.hypot(e.clientX - ox, e.clientY - oy),
      a0 = Math.atan2(e.clientY - oy, e.clientX - ox);
    const mv = (m) => {
      if (g === 'rot') {
        let r = s.rot + ((Math.atan2(m.clientY - oy, m.clientX - ox) - a0) * 180) / Math.PI;
        r = ((r + 540) % 360) - 180;
        for (const k of [-180, -90, 0, 90, 180]) if (Math.abs(r - k) < 4) r = k;
        c.rot = Math.round(r);
      } else if (g)
        c.scale = Math.round(
          clamp((s.scale * Math.hypot(m.clientX - ox, m.clientY - oy)) / Math.max(8, d0), 5, 400),
        );
      else {
        let x = s.x + ((m.clientX - e.clientX) / b.width) * 100,
          y = s.y + ((m.clientY - e.clientY) / b.height) * 100;
        const cx = Math.abs(x) < 1.6,
          cy = Math.abs(y) < 1.6;
        if (cx) x = 0;
        if (cy) y = 0;
        ui.guides.children[0].classList.toggle('on', cx);
        ui.guides.children[1].classList.toggle('on', cy);
        c.x = +x.toFixed(1);
        c.y = +y.toFixed(1);
      }
      dirty = true;
      overlay();
      wake();
    };
    const up = () => {
      ui.frame.removeEventListener('pointermove', mv);
      ui.frame.removeEventListener('pointerup', up);
      ui.frame.removeEventListener('pointercancel', up);
      [...ui.guides.children].forEach((i) => i.classList.remove('on'));
      commit(b0);
    };
    ui.frame.addEventListener('pointermove', mv);
    ui.frame.addEventListener('pointerup', up);
    ui.frame.addEventListener('pointercancel', up);
  });
  ui.frame.addEventListener('dblclick', () => {
    if (find(sel)?.track === 'T') {
      ptab = 'Words';
      inspector();
      $('textarea', ui.props)?.select();
    }
  });
  const layout = () => {
    const [w, h] = ASPECT[doc.aspect],
      W0 = ui.stage.clientWidth - 40,
      H0 = ui.stage.clientHeight - 28,
      k = Math.min(W0 / w, H0 / h);
    if (k > 0) {
      ui.frame.style.width = Math.round(w * k) + 'px';
      ui.frame.style.height = Math.round(h * k) + 'px';
    }
    overlay();
  };

  // Timeline
  const X = (s) => s * pps,
    posters = new Map();
  function poster(src) {
    let i = posters.get(src);
    if (!i) {
      i = new Image();
      i.onload = paintClips;
      i.src = src;
      posters.set(src, i);
    }
    return i;
  }
  function paintClip(el, c) {
    const k = $('canvas', el),
      w = Math.max(2, Math.min(4000, Math.round(X(c.dur)))),
      h = el.clientHeight || 44,
      m = mediaOf(c);
    if (k.width !== w) k.width = w;
    if (k.height !== h) k.height = h;
    const g = k.getContext('2d');
    g.clearRect(0, 0, w, h);
    if (isT(c) || !m) return;
    if (m.kind === 'audio') {
      const cs = getComputedStyle(st);
      if (m.bpm && pps > 22) {
        g.fillStyle = cs.getPropertyValue('--beat');
        const b = 60 / m.bpm;
        for (let s = Math.ceil(c.from / b) * b; s < c.from + (c.dur * c.speed) / 100; s += b)
          g.fillRect(((s - c.from) / c.speed) * 100 * pps, 0, 1, Math.abs((s / b) % 4) < 0.01 ? 9 : 5);
      }
      if (!m.peaks) return;
      g.fillStyle = cs.getPropertyValue('--wave');
      const n = m.peaks.length;
      for (let x = 0; x < w; x += 3) {
        const v =
            m.peaks[clamp(Math.floor(((c.from + ((x / pps) * c.speed) / 100) / m.length) * n), 0, n - 1)],
          b = Math.max(1, v * h * 0.62 * Math.min(1.1, c.volume / 100) * fade(c, c.start + x / pps));
        g.fillRect(x, (h - b) / 2 + 2, 1.6, b);
      }
      return;
    }
    const tw = (h * 16) / 9;
    for (let x = 0; x < w; x += tw) {
      const s = (c.from + ((x / pps) * c.speed) / 100) / m.length,
        im = m.strip
          ? m.strip[clamp(Math.floor(s * m.strip.length), 0, m.strip.length - 1)]
          : m.poster
            ? poster(m.poster)
            : null;
      if (im && (im.naturalWidth || im.width)) g.drawImage(im, x, 0, tw + 0.5, h);
    }
  }
  function paintClips() {
    for (const c of doc.clips) {
      const el = $(`[data-c="${c.id}"]`);
      if (el) paintClip(el, c);
    }
  }
  function renderClips() {
    for (const t of TRACKS) {
      const rowEl = $(`[data-t="${t.id}"]`),
        keepEl = new Set();
      for (const c of doc.clips.filter((x) => x.track === t.id)) {
        let el = $(`[data-c="${c.id}"]`, rowEl);
        if (!el) {
          el = document.createElement('div');
          el.className = 'st-clip';
          el.dataset.c = c.id;
          el.tabIndex = 0;
          el.setAttribute('role', 'button');
          el.innerHTML =
            '<canvas aria-hidden="true"></canvas><b></b><i data-edge="l"></i><i data-edge="r"></i><u data-fade="l"></u><u data-fade="r"></u><em></em>';
          rowEl.append(el);
        }
        keepEl.add(el);
        const name = isT(c) ? c.text.split('\n')[0] : mediaOf(c)?.name || 'Missing file';
        $('b', el).textContent = name;
        el.setAttribute(
          'aria-label',
          `${name}, ${t.name}, starts ${tc(c.start)}, ${c.dur.toFixed(1)} seconds`,
        );
        el.classList.toggle('is-on', c.id === sel);
        el.dataset.kind = t.kind;
        el.style.left = X(c.start) + 'px';
        el.style.width = X(c.dur) + 'px';
        el.style.setProperty('--fi', X(c.fadeIn) + 'px');
        el.style.setProperty('--fo', X(c.fadeOut) + 'px');
        const tr = !isT(c) && t.kind === 'pic' && c.tr !== 'None';
        $('em', el).hidden = !tr;
        $('em', el).style.width = X(Math.min(c.trDur, c.dur * 0.9)) + 'px';
        $('em', el).title = c.tr;
        paintClip(el, c);
      }
      [...rowEl.children].forEach((e) => {
        if (!keepEl.has(e)) e.remove();
      });
      rowEl.classList.toggle('is-off', !!doc.mute[t.id]);
      rowEl.dataset.hint =
        !doc.clips.length && t.id === 'V1' ? 'Drop a clip here, or pick one from Media' : '';
    }
  }
  function ruler() {
    const vw = ui.scroll.clientWidth;
    if (!vw) return;
    ui.inner.style.width = Math.max(vw, X(total() + 8)) + 'px';
    const k = ui.ruler,
      r = Math.min(2, devicePixelRatio || 1);
    k.style.width = vw + 'px';
    k.width = vw * r;
    k.height = 28 * r;
    const g = k.getContext('2d');
    g.scale(r, r);
    const sx = ui.scroll.scrollLeft;
    k.style.transform = `translateX(${sx}px)`;
    g.fillStyle = getComputedStyle(st).getPropertyValue('--sub');
    g.font = '11px "Mona Sans",sans-serif';
    const step = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60].find((s) => s * pps > 84) || 120;
    for (let t = Math.floor(sx / pps / step) * step; t < (sx + vw) / pps; t += step) {
      const x = t * pps - sx;
      g.globalAlpha = 0.9;
      g.fillText(step < 1 ? tc(t) : short(t), x + 5, 17);
      g.globalAlpha = 0.35;
      g.fillRect(x, 8, 1, 20);
      g.fillRect(x + (step * pps) / 2, 21, 1, 7);
    }
  }
  function place(follow) {
    ui.head.style.transform = `translateX(${X(head)}px)`;
    ui.code.textContent = tc(head);
    if (follow) {
      const x = X(head) - ui.scroll.scrollLeft;
      if (x > ui.scroll.clientWidth * 0.88 || x < 0)
        ui.scroll.scrollLeft = X(head) - ui.scroll.clientWidth * 0.12;
    }
  }
  function zoomTo(v, keepAt = head) {
    const x = X(keepAt) - ui.scroll.scrollLeft;
    pps = clamp(v, 5, 420);
    ui.zoom.value = Math.round((Math.log(pps / 5) / Math.log(84)) * 100);
    ruler();
    renderClips();
    ui.scroll.scrollLeft = X(keepAt) - x;
    ruler();
    place();
  }
  const fit = () => zoomTo((ui.scroll.clientWidth - 48) / Math.max(6, total()), 0);
  ui.zoom.addEventListener('input', () => zoomTo(5 * Math.pow(84, ui.zoom.value / 100)));
  ui.scroll.addEventListener('scroll', ruler, { passive: true });
  ui.scroll.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const r = ui.scroll.getBoundingClientRect();
        zoomTo(pps * Math.exp(-e.deltaY * 0.0022), (e.clientX - r.left + ui.scroll.scrollLeft) / pps);
      } else if (!embed && !e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        ui.scroll.scrollLeft += e.deltaY;
      }
    },
    { passive: false },
  );
  const timeAt = (e) => (e.clientX - ui.scroll.getBoundingClientRect().left + ui.scroll.scrollLeft) / pps;
  function magnetize(t, skip, extra = 0) {
    if (!snap) return t;
    const pts = [0, head];
    for (const c of doc.clips) {
      if (c.id !== skip) pts.push(c.start, c.start + c.dur);
      const m = mediaOf(c);
      if (c.track === 'A1' && m?.bpm && c.id !== skip) {
        const b = ((60 / m.bpm) * 100) / c.speed;
        for (let s = 0; s < c.dur; s += b) pts.push(c.start + s);
      }
    }
    let best = t,
      d = 8 / pps;
    for (const p of pts)
      for (const o of extra ? [0, extra] : [0])
        if (Math.abs(t + o - p) < d) {
          d = Math.abs(t + o - p);
          best = p - o;
        }
    st.classList.toggle('is-snap', best !== t);
    return Math.max(0, best);
  }
  const hits = (c, start, dur, track) =>
    doc.clips.some(
      (o) =>
        o.id !== c.id &&
        o.track === track &&
        start < o.start + o.dur - 0.001 &&
        start + dur > o.start + 0.001,
    );
  function settle(c) {
    if (!hits(c, c.start, c.dur, c.track)) return;
    const o = doc.clips.filter((x) => x.id !== c.id && x.track === c.track),
      spots = [0, ...o.map((x) => x.start + x.dur), ...o.map((x) => x.start - c.dur)]
        .filter((s) => s >= -0.0001 && !hits(c, Math.max(0, s), c.dur, c.track))
        .sort((a, b) => Math.abs(a - c.start) - Math.abs(b - c.start));
    c.start = Math.max(0, spots[0] ?? total());
  }
  const track = (el, e, mv, done) => {
    el.setPointerCapture(e.pointerId);
    const up = () => {
      el.removeEventListener('pointermove', mv);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      done?.();
    };
    el.addEventListener('pointermove', mv);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  ui.inner.addEventListener('pointerdown', (e) => {
    if (e.button || exporting) return;
    const el = e.target.closest('.st-clip');
    if (!el) {
      if (e.target.closest('.st-track')) select(null);
      seek(timeAt(e));
      track(ui.inner, e, (x) => seek(timeAt(x)));
      return;
    }
    const c = find(el.dataset.c),
      edge = e.target.dataset.edge,
      fd = e.target.dataset.fade,
      b0 = shot(),
      t0 = timeAt(e),
      s0 = c.start,
      d0 = c.dur,
      f0 = c.from,
      rate = c.speed / 100,
      m = mediaOf(c),
      lim = !m || m.kind === 'image' ? 1e6 : m.length,
      fi = c.fadeIn,
      fo = c.fadeOut;
    select(c.id);
    let moved = false;
    track(
      el,
      e,
      (x) => {
        const d = timeAt(x) - t0;
        if (!moved && Math.abs(d) * pps < 3) return;
        moved = true;
        el.classList.add('is-moving');
        if (fd === 'l') c.fadeIn = clamp(+(fi + d).toFixed(2), 0, c.dur / 2);
        else if (fd === 'r') c.fadeOut = clamp(+(fo - d).toFixed(2), 0, c.dur / 2);
        else if (edge === 'l') {
          let s = Math.max(
            magnetize(clamp(s0 + d, 0, s0 + d0 - 0.1), c.id),
            s0 - f0 / rate,
            ...doc.clips
              .filter((o) => o.id !== c.id && o.track === c.track && o.start + o.dur <= s0 + 0.001)
              .map((o) => o.start + o.dur),
          );
          c.start = s;
          c.dur = s0 + d0 - s;
          if (lim < 1e6) c.from = f0 + (s - s0) * rate;
        } else if (edge === 'r') {
          const n = Math.min(
            magnetize(Math.max(s0 + 0.1, s0 + d0 + d), c.id),
            s0 + (lim - f0) / rate,
            ...doc.clips
              .filter((o) => o.id !== c.id && o.track === c.track && o.start >= s0 + d0 - 0.001)
              .map((o) => o.start),
          );
          c.dur = Math.max(0.1, n - s0);
        } else {
          c.start = magnetize(Math.max(0, s0 + d), c.id, c.dur);
          const to = document
            .elementsFromPoint(x.clientX, x.clientY)
            .find((q) => q.classList?.contains('st-track'))?.dataset.t;
          if (to && kindOf(to) === kindOf(c.track) && to !== c.track) {
            c.track = to;
            $(`[data-t="${to}"]`).append(el);
          }
          el.classList.toggle('is-bad', hits(c, c.start, c.dur, c.track));
        }
        el.style.left = X(c.start) + 'px';
        el.style.width = X(c.dur) + 'px';
        el.style.setProperty('--fi', X(c.fadeIn) + 'px');
        el.style.setProperty('--fo', X(c.fadeOut) + 'px');
        if (edge || fd) paintClip(el, c);
        dirty = true;
        wake();
      },
      () => {
        el.classList.remove('is-moving', 'is-bad');
        st.classList.remove('is-snap');
        if (moved) {
          settle(c);
          commit(b0);
          resound();
          refresh();
        }
      },
    );
  });
  ui.inner.addEventListener('focusin', (e) => {
    const el = e.target.closest('.st-clip');
    if (el && el.dataset.c !== sel && !el.classList.contains('is-moving')) select(el.dataset.c);
  });

  // Inspector
  const R = {
    exposure: ['Brightness', -100, 100],
    contrast: ['Contrast', -100, 100],
    temp: ['Warmth', -100, 100],
    tint: ['Tint', -100, 100],
    sat: ['Colour', -100, 100],
    lift: ['Fade', 0, 60],
    vig: ['Vignette', 0, 100],
    blur: ['Blur', 0, 100],
    glow: ['Glow', 0, 100],
    fringe: ['Fringe', 0, 100],
    grain: ['Grain', 0, 100],
    cell: ['Pixels', 0, 100],
    scale: ['Size', 5, 400, '%'],
    x: ['Across', -100, 100],
    y: ['Down', -100, 100],
    rot: ['Turn', -180, 180, '°'],
    opacity: ['Opacity', 0, 100, '%'],
    amount: ['Amount', 0, 100, '%'],
    speed: ['Speed', 25, 400, '%'],
    fadeIn: ['Fade in', 0, 5, 's', 0.1],
    fadeOut: ['Fade out', 0, 5, 's', 0.1],
    volume: ['Volume', 0, 150, '%'],
    trDur: ['Length', 0.2, 3, 's', 0.1],
    size: ['Size', 10, 260, '%'],
    weight: ['Weight', 200, 900],
  };
  const row = (c, k) => {
      const [l, a, b, u = '', s = 1] = R[k];
      return `<label class="st-f"><span>${l}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${c[k]}" style="--f:${((c[k] - a) / (b - a)) * 100}%;--z:${a < 0 ? 50 : 0}%"><output>${+(+c[k]).toFixed(1)}${u}</output></label>`;
    },
    rows = (c, ...k) => k.map((x) => row(c, x)).join(''),
    grp = (n, h) => `<fieldset><legend>${n}</legend>${h}</fieldset>`,
    chips = (c, k, all) =>
      `<div class="st-chips" role="group">${all.map((v) => `<button type="button" data-set="${k}" data-v="${v}" aria-pressed="${String(c[k]) === String(v)}">${v}</button>`).join('')}</div>`;
  const tabsFor = (c) =>
    isT(c)
      ? ['Words', 'Motion', 'Place']
      : c.track.startsWith('A')
        ? ['Sound']
        : ['Look', 'Adjust', 'Motion', 'Place'];
  function inspector() {
    const c = find(sel);
    if (!c) {
      ui.props.innerHTML = `<div class="st-none"><p>Select a clip to change how it looks, moves and sounds.</p><p>You can also click the picture itself.</p></div>`;
      return;
    }
    const m = mediaOf(c),
      tabs = tabsFor(c);
    if (!tabs.includes(ptab)) ptab = tabs[0];
    let h = `<div class="st-title"><strong>${isT(c) ? 'Title' : esc(m?.name || 'Missing file')}</strong><span>${c.dur.toFixed(1)} s</span></div>${tabs.length > 1 ? `<div class="st-tabs" role="tablist">${tabs.map((t) => `<button type="button" role="tab" data-tab="${t}" aria-selected="${t === ptab}">${t}</button>`).join('')}</div>` : ''}`;
    if (ptab === 'Look')
      h += `<div class="st-looks">${Object.keys(LOOKS)
        .map(
          (l) =>
            `<button type="button" data-look="${l}" aria-pressed="${c.look === l}"><canvas width="132" height="76" data-look="${l}"></canvas><span>${l}</span></button>`,
        )
        .join('')}</div>`;
    if (ptab === 'Adjust')
      h +=
        grp('Light', rows(c, 'exposure', 'contrast', 'lift', 'vig')) +
        grp('Colour', rows(c, 'temp', 'tint', 'sat')) +
        grp(
          'Effects',
          rows(c, 'glow', 'blur', 'grain', 'fringe', 'cell') +
            `<label class="st-check"><input type="checkbox" data-k="mirror" ${c.mirror ? 'checked' : ''}><span>Mirror</span></label>`,
        );
    if (ptab === 'Motion' && !isT(c))
      h +=
        grp('Camera move', chips(c, 'move', MOVES) + (c.move !== 'Still' ? row(c, 'amount') : '')) +
        grp('Comes in with', chips(c, 'tr', TRANS) + (c.tr !== 'None' ? row(c, 'trDur') : '')) +
        grp('Time', rows(c, 'speed', 'fadeIn', 'fadeOut') + (m?.buffer ? row(c, 'volume') : ''));
    if (ptab === 'Motion' && isT(c))
      h += grp('Arrives', chips(c, 'anim', ANIMS)) + grp('Time', rows(c, 'fadeIn', 'fadeOut'));
    if (ptab === 'Words')
      h +=
        grp('Text', '<textarea data-k="text" rows="3" maxlength="200" aria-label="Title text"></textarea>') +
        grp(
          'Letters',
          rows(c, 'size', 'weight') +
            `<div class="st-chips" role="group">${[
              [75, 'Narrow'],
              [100, 'Normal'],
              [112, 'Wide'],
            ]
              .map(
                ([v, n]) =>
                  `<button type="button" data-set="width" data-v="${v}" aria-pressed="${c.width === v}">${n}</button>`,
              )
              .join('')}</div>`,
        ) +
        grp(
          'Style',
          chips(c, 'align', ['left', 'center', 'right']) +
            `<label class="st-check"><input type="checkbox" data-k="plate" ${c.plate ? 'checked' : ''}><span>Soft backing</span></label><label class="st-f st-col"><span>Colour</span><input type="color" data-k="colour" value="${c.colour}"></label>`,
        );
    if (ptab === 'Place')
      h +=
        grp('Position', rows(c, 'scale', 'x', 'y', 'rot', 'opacity')) +
        (m?.own && m.kind !== 'audio' ? grp('Frame', chips(c, 'fit', ['Fill', 'Fit'])) : '') +
        '<p class="st-tip">Drag the picture to move it. Pull a corner to resize.</p>';
    if (ptab === 'Sound')
      h += grp('Level', rows(c, 'volume', 'fadeIn', 'fadeOut')) + grp('Time', row(c, 'speed'));
    h += '<button type="button" class="st-reset" data-do="reset">Reset clip</button>';
    const y = ui.props.scrollTop;
    ui.props.innerHTML = h;
    ui.props.scrollTop = y;
    const ta = $('textarea', ui.props);
    if (ta) ta.value = c.text;
    if (ptab === 'Look') {
      clearTimeout(lookT);
      lookT = setTimeout(lookPics, 40);
    }
  }
  let editing = null;
  ui.props.addEventListener('input', (e) => {
    const k = e.target.dataset.k,
      c = find(sel);
    if (!k || !c) return;
    editing ??= shot();
    const v =
      e.target.type === 'range'
        ? +e.target.value
        : e.target.type === 'checkbox'
          ? +e.target.checked
          : e.target.value;
    if (k === 'speed') {
      const m = mediaOf(c),
        len = (c.dur * c.speed) / 100;
      c.speed = v;
      c.dur = Math.min(
        clamp((len * 100) / v, 0.1, !m || m.kind === 'image' ? 1e6 : ((m.length - c.from) * 100) / v),
        ...doc.clips
          .filter((o) => o.id !== c.id && o.track === c.track && o.start > c.start)
          .map((o) => o.start - c.start),
      );
    } else c[k] = v;
    if (k in GRADE) c.look = 'Custom';
    if (e.target.type === 'range') {
      const [, a, b, u = ''] = R[k];
      e.target.style.setProperty('--f', ((v - a) / (b - a)) * 100 + '%');
      e.target.nextElementSibling.textContent = +v.toFixed(1) + u;
    }
    dirty = true;
    renderClips();
    overlay();
    wake();
    if (isT(c)) requestAnimationFrame(overlay);
  });
  ui.props.addEventListener('change', () => {
    if (editing !== null) {
      const b = editing;
      editing = null;
      commit(b);
      resound();
    }
  });
  ui.props.addEventListener('dblclick', (e) => {
    const k = e.target.dataset?.k,
      c = find(sel);
    if (c && e.target.type === 'range' && k in BASE)
      act(() => {
        c[k] = BASE[k];
      });
  });
  ui.props.addEventListener('click', (e) => {
    const c = find(sel),
      b = e.target.closest('button');
    if (!c || !b) return;
    const d = b.dataset;
    if (d.tab) {
      ptab = d.tab;
      inspector();
      $(`[data-tab="${d.tab}"]`, ui.props)?.focus();
    }
    if (d.look) act(() => Object.assign(c, look(d.look)));
    if (d.set) {
      act(() => {
        c[d.set] = d.set === 'width' ? +d.v : d.v;
      });
      if (d.set === 'tr' && d.v !== 'None') peek(c);
      if (d.set === 'move' || d.set === 'anim') peek(c, 1.6);
    }
  });
  // Play a short preview, then restore the playhead
  let peekT = 0;
  function peek(c, len) {
    play(false);
    clearTimeout(peekT);
    seek(Math.max(0, c.start - (len ? 0 : 0.35)));
    play(true);
    peekT = setTimeout(
      () => {
        play(false);
        seek(c.start + Math.min(c.dur / 2, len || c.trDur));
      },
      ((len || c.trDur) + 0.6) * 1000,
    );
  }
  function select(id) {
    if (sel === id) {
      overlay();
      return;
    }
    sel = id;
    $$('.st-clip').forEach((e) => e.classList.toggle('is-on', e.dataset.c === id));
    inspector();
    overlay();
    if (panel === 'trans') drawPanel();
  }
  function refresh() {
    if (!opened) return;
    ruler();
    renderClips();
    inspector();
    place();
    $('[data-do=undo]').disabled = !past.length;
    $('[data-do=redo]').disabled = !future.length;
    dirty = true;
    overlay();
    requestAnimationFrame(overlay);
    wake();
  }

  // Library panel
  function setPanel(p) {
    panel = p;
    $$('[data-panel]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.panel === p)));
    drawPanel();
  }
  const tile = (m) =>
      `<button type="button" class="st-m" data-m="${m.id}" draggable="true"><span ${m.poster ? `style="background-image:url(${m.poster})"` : ''}></span><b>${esc(m.name)}</b></button>`,
    song = (m) =>
      `<div class="st-song"><button type="button" class="st-i" data-hear="${m.id}" aria-label="Listen to ${esc(m.name)}">${svg(solo?.id === m.id ? P.pause : P.play, 18)}</button><button type="button" data-m="${m.id}" draggable="true"><b>${esc(m.name)}</b><small>${short(m.length)}${m.bpm ? `, ${m.bpm} beats a minute` : ''}</small></button></div>`;
  let note = '';
  const say = (t) => {
    note = t;
    const e = $('.st-note', ui.panel);
    if (e) e.textContent = t;
  };
  function drawPanel() {
    const own = [...media.values()],
      sc = ui.panel.scrollTop;
    let h = '';
    if (panel === 'media')
      h = `<h2>Media</h2><label class="st-import">${svg(P.add, 18)}<span>Import your files</span><input type="file" multiple accept="video/*,image/*,audio/*"></label><p class="st-note" role="status">${esc(note)}</p>${
        own.some((m) => m.kind !== 'audio')
          ? `<h3>Yours</h3><div class="st-grid">${own
              .filter((m) => m.kind !== 'audio')
              .map(tile)
              .join('')}</div>`
          : ''
      }<h3>Sample footage</h3><div class="st-grid">${[...stock.values()]
        .filter((m) => m.kind === 'world')
        .map(tile)
        .join('')}</div>`;
    if (panel === 'title')
      h = `<h2>Titles</h2><div class="st-titles">${Object.entries(TITLES)
        .map(
          ([n, t]) =>
            `<button type="button" data-title="${n}"><span style="font-weight:${t.weight};font-stretch:${t.width}%">${n}</span><small>${NOTES[n]}</small></button>`,
        )
        .join('')}</div>`;
    if (panel === 'trans') {
      const c = cutClip();
      h = `<h2>Cuts</h2><p class="st-note">${c ? `How ${esc(mediaOf(c)?.name || 'this clip')} comes in.` : 'Add a second clip to the Picture track, then choose how it comes in.'}</p><div class="st-trans">${TRANS.map((t) => `<button type="button" data-trans="${t}" ${c ? '' : 'disabled'} aria-pressed="${!!c && c.tr === t}"><i data-x="${t}"><s></s></i><span>${t === 'None' ? 'Straight cut' : t}</span></button>`).join('')}</div>${c ? '<button type="button" class="account-button" data-do="alltrans">Use on every cut</button>' : ''}`;
    }
    if (panel === 'sound')
      h = `<h2>Sound</h2><button type="button" class="st-rec ${recording ? 'is-rec' : ''}" data-do="rec">${svg(P.mic, 20)}<span>${recording ? 'Stop recording' : 'Record your voice'}</span><b>${recording ? '0:00' : ''}</b></button><p class="st-note" role="status">${esc(note || 'Starts at the playhead. Headphones keep the music out of it.')}</p>${
        own.some((m) => m.kind === 'audio')
          ? `<h3>Yours</h3>${own
              .filter((m) => m.kind === 'audio')
              .map(song)
              .join('')}`
          : ''
      }<h3>Music, made here and free to use</h3>${[...stock.values()]
        .filter((m) => m.music)
        .map(song)
        .join('')}`;
    ui.panel.innerHTML = h;
    ui.panel.scrollTop = sc;
  }
  const cutClip = () => {
    const s = find(sel);
    if (s && kindOf(s.track) === 'pic' && (before(s) || s.track === 'V2')) return s;
    return doc.clips
      .filter((c) => c.track === 'V1' && before(c))
      .sort((a, b) => Math.abs(a.start - head) - Math.abs(b.start - head))[0];
  };
  function insert(id, t = head, to) {
    const m = media.get(id) || stock.get(id);
    if (!m) return;
    // Replace the current song instead of stacking another
    const there =
      !to &&
      m.music &&
      doc.clips.find(
        (c) => c.track === 'A1' && mediaOf(c)?.music && head >= c.start && head <= c.start + c.dur,
      );
    if (there) {
      act(() => {
        there.media = id;
        there.from = 0;
        there.dur = Math.min(there.dur, (m.length * 100) / there.speed);
        sel = there.id;
      });
      music();
      resound();
      return;
    }
    act(() => {
      const tr =
          m.kind === 'audio'
            ? to && kindOf(to) === 'audio'
              ? to
              : m.voice
                ? 'A2'
                : 'A1'
            : to && kindOf(to) === 'pic'
              ? to
              : 'V1',
        last = doc.clips.filter((c) => c.track === tr).reduce((a, c) => Math.max(a, c.start + c.dur), 0),
        c = clip(
          id,
          tr,
          Math.max(0, to ? t : tr === 'V1' ? last : t),
          m.kind === 'image'
            ? 4
            : m.own
              ? m.length
              : m.kind === 'audio'
                ? Math.min(m.length, Math.max(6, total() - (to ? t : 0)) || m.length)
                : 5,
        );
      doc.clips.push(c);
      settle(c);
      sel = c.id;
    });
    music();
    resound();
  }
  function hear(id) {
    const was = solo?.id;
    if (solo) {
      try {
        solo.s.stop();
      } catch (_) {}
      solo = null;
    }
    if (was === id) {
      drawPanel();
      return;
    }
    const m = media.get(id) || stock.get(id);
    play(false);
    (m.buffer ? Promise.resolve() : compose(m)).then(() => {
      audio();
      ac.resume();
      const s = ac.createBufferSource();
      s.buffer = m.buffer;
      s.connect(ac.destination);
      s.start();
      solo = { id, s };
      s.onended = () => {
        if (solo?.s === s) {
          solo = null;
          if (panel === 'sound') drawPanel();
        }
      };
      drawPanel();
    });
  }
  ui.panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.hear) hear(d.hear);
    else if (d.m) {
      if (solo) hear(solo.id);
      insert(d.m);
    }
    if (d.title) {
      act(() => {
        const c = titleClip(d.title, head);
        doc.clips.push(c);
        settle(c);
        sel = c.id;
        ptab = 'Words';
      });
      const c = find(sel);
      if (!at(c) || head < c.start + 1) seek(c.start + Math.min(1.2, c.dur * 0.5));
      const t = $('textarea', ui.props);
      if (matchMedia('(pointer:fine)').matches) {
        t?.focus();
        t?.select();
      }
    }
    if (d.trans) {
      const c = cutClip();
      if (c) {
        act(() => {
          c.tr = d.trans;
        });
        drawPanel();
        if (d.trans !== 'None') peek(c);
      }
    }
  });
  ui.panel.addEventListener('dragstart', (e) => {
    const b = e.target.closest('[data-m]');
    if (b) {
      e.dataTransfer.setData('text/cutavero', b.dataset.m);
      e.dataTransfer.effectAllowed = 'copy';
    }
  });
  ui.panel.addEventListener('change', (e) => {
    if (e.target.type === 'file') {
      importFiles([...e.target.files]);
      e.target.value = '';
    }
  });
  const keep = (m, blob) =>
    embed
      ? Promise.resolve()
      : ask('files', 'readwrite', (s) =>
          s.put({ id: m.id, project: doc.id, name: m.name, kind: m.kind, blob }),
        ).catch(() =>
          say(`${m.name} is too big to keep in this browser. You’ll need to import it again next time.`),
        );
  async function build(blob, name, kind, id) {
    const url = URL.createObjectURL(blob),
      m = { id: id || 'f' + uid(), kind, name, own: true, url, voice: /^Voice \d+$/.test(name) };
    try {
      if (kind === 'image') {
        const i = new Image();
        i.src = url;
        await i.decode();
        Object.assign(m, { el: i, w: i.naturalWidth, h: i.naturalHeight, length: 1e6, poster: url });
      } else if (kind === 'audio') {
        m.buffer = await audio().decodeAudioData(await blob.arrayBuffer());
        m.length = m.buffer.duration;
        m.peaks = peaks(m.buffer);
      } else {
        const v = document.createElement('video');
        v.src = url;
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        await new Promise((ok, no) => {
          v.onloadeddata = ok;
          v.onerror = () => no(Error('This browser can’t play that video format.'));
          setTimeout(() => no(Error('It took too long to open.')), 20000);
        });
        let len = v.duration;
        if (!Number.isFinite(len)) {
          v.currentTime = 1e7;
          await new Promise((r) => {
            v.ondurationchange = () => Number.isFinite(v.duration) && r();
            setTimeout(r, 3000);
          });
          len = Number.isFinite(v.duration) ? v.duration : 10;
        }
        Object.assign(m, { w: v.videoWidth, h: v.videoHeight, length: len, strip: [] });
        if (blob.size < 3e8)
          try {
            m.buffer = await audio().decodeAudioData(await blob.arrayBuffer());
          } catch (_) {}
        const n = clamp(Math.ceil(len / 1.5), 4, 24),
          k = document.createElement('canvas');
        k.width = 128;
        k.height = 72;
        const g = k.getContext('2d');
        for (let i = 0; i < n; i++) {
          await new Promise((r) => {
            v.onseeked = r;
            setTimeout(r, 1500);
            v.currentTime = Math.min(len - 0.05, ((i + 0.5) / n) * len);
          });
          const s = Math.max(128 / m.w, 72 / m.h);
          g.drawImage(v, 64 - (m.w * s) / 2, 36 - (m.h * s) / 2, m.w * s, m.h * s);
          const im = new Image();
          im.src = k.toDataURL('image/jpeg', 0.7);
          await im.decode().catch(() => {});
          m.strip.push(im);
        }
        m.poster = m.strip[0]?.src;
        v.removeAttribute('src');
        v.load();
      }
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
    media.set(m.id, m);
    return m;
  }
  async function importFiles(files) {
    for (const f of files) {
      const kind = f.type.split('/')[0];
      if (!['video', 'image', 'audio'].includes(kind)) {
        say(`${f.name} isn’t a video, picture or sound file.`);
        continue;
      }
      say(`Opening ${f.name}`);
      try {
        const m = await build(f, f.name.replace(/\.[^.]+$/, ''), kind);
        note = '';
        keep(m, f);
        insert(m.id);
        setPanel(kind === 'audio' ? 'sound' : 'media');
      } catch (e) {
        say(`Couldn’t open ${f.name}. ${e.message || ''}`);
      }
    }
  }
  // Start a project from a finished job
  async function fromFile(file) {
    if (opened) await leave();
    newProject('16:9');
    doc.name = ui.name.value = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Untitled';
    await importFiles([file]);
    const m = [...media.values()][0];
    if (m?.w) {
      const a = m.w / m.h;
      shape(a < 0.8 ? '9:16' : a < 1.25 ? '1:1' : a > 2.1 ? '21:9' : '16:9');
    }
    fit();
    seek(0);
    save();
  }
  st.addEventListener('dragover', (e) => {
    e.preventDefault();
    if ([...e.dataTransfer.types].includes('Files')) st.classList.add('is-drop');
  });
  st.addEventListener('dragleave', (e) => {
    if (!st.contains(e.relatedTarget)) st.classList.remove('is-drop');
  });
  st.addEventListener('drop', (e) => {
    e.preventDefault();
    st.classList.remove('is-drop');
    const id = e.dataTransfer.getData('text/cutavero'),
      tr = e.target.closest?.('.st-track')?.dataset.t;
    if (id) insert(id, tr ? magnetize(timeAt(e)) : head, tr);
    else if (e.dataTransfer.files.length) importFiles([...e.dataTransfer.files]);
  });

  // Actions
  function shape(a) {
    doc.aspect = a;
    [ui.canvas.width, ui.canvas.height] = ASPECT[a];
    $('.st-shape select').value = a;
    layout();
    dirty = true;
    wake();
  }
  $('.st-shape select').addEventListener('change', (e) => {
    shape(e.target.value);
    save();
  });
  const give = (blob, name) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    },
    slug = () => doc.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'cutavero';
  const KEYS = [
    ['Space', 'Play or pause'],
    ['S', 'Split at the playhead'],
    ['T', 'Add a title'],
    ['Del', 'Delete the clip'],
    ['Shift Del', 'Delete and close the gap'],
    ['Ctrl D', 'Duplicate'],
    ['Ctrl Z', 'Undo'],
    ['Arrows', 'Step one frame, or a second with Shift'],
    ['O', 'Hold to see the original'],
    ['P', 'Watch full screen'],
    ['N', 'Snapping on or off'],
    ['F', 'Fit the timeline'],
    ['Ctrl wheel', 'Zoom the timeline'],
  ];
  function sheet(label, html) {
    ui.over.hidden = false;
    ui.sheet.setAttribute('aria-label', label);
    ui.sheet.innerHTML = html;
    $('button', ui.sheet)?.focus();
  }
  const DO = {
    leave,
    play() {
      play(!playing);
    },
    home() {
      seek(0);
    },
    end() {
      seek(total());
    },
    undo() {
      travel(past, future);
    },
    redo() {
      travel(future, past);
    },
    fit,
    rec,
    split() {
      const s = find(sel),
        inS = s && head > s.start + 0.05 && head < s.start + s.dur - 0.05,
        all = inS ? [s] : doc.clips.filter((c) => head > c.start + 0.05 && head < c.start + c.dur - 0.05);
      if (all.length)
        act(() => {
          for (const c of all) {
            const a = head - c.start,
              n = {
                ...c,
                id: uid(),
                start: head,
                dur: c.dur - a,
                from: c.from + (a * c.speed) / 100,
                fadeIn: 0,
                tr: 'None',
              };
            c.dur = a;
            c.fadeOut = 0;
            doc.clips.push(n);
            if (c.id === sel) sel = n.id;
          }
        });
    },
    dup() {
      const c = find(sel);
      if (c)
        act(() => {
          const n = { ...c, id: uid(), start: c.start + c.dur };
          doc.clips.push(n);
          settle(n);
          sel = n.id;
        });
    },
    del(e) {
      const c = find(sel);
      if (!c) return;
      act(() => {
        doc.clips = doc.clips.filter((x) => x !== c);
        if (e?.shiftKey)
          for (const x of doc.clips)
            if (x.track === c.track && x.start >= c.start + c.dur - 0.001) x.start -= c.dur;
        sel = null;
      });
      if (head > total()) seek(total());
      resound();
    },
    title() {
      setPanel('title');
      $('[data-title=Opening]', ui.panel).click();
    },
    magnet() {
      snap = !snap;
      $('[data-do=magnet]').setAttribute('aria-pressed', String(snap));
    },
    reset() {
      const c = find(sel);
      if (c)
        act(() => {
          const t = isT(c) ? {} : { look: 'Natural' };
          Object.assign(c, BASE, t);
        });
    },
    alltrans() {
      const s = cutClip();
      if (s)
        act(() => {
          for (const c of doc.clips)
            if (c.track === 'V1' && before(c)) {
              c.tr = s.tr;
              c.trDur = s.trDur;
            }
        });
    },
    snap() {
      draw(head);
      ui.canvas.toBlob((b) => give(b, slug() + '-frame.png'), 'image/png');
    },
    scopes() {
      ui.scope.hidden = !ui.scope.hidden;
      $('[data-do=scopes]').setAttribute('aria-pressed', String(!ui.scope.hidden));
      scopeAt = 0;
      dirty = true;
      wake();
    },
    async cinema() {
      const on = !st.classList.contains('is-cinema');
      st.classList.toggle('is-cinema', on);
      try {
        if (on) await st.requestFullscreen?.();
        else if (document.fullscreenElement) await document.exitFullscreen();
      } catch (_) {}
      layout();
      if (on) {
        head = head >= total() - 0.1 ? 0 : head;
        play(true);
      } else play(false);
    },
    help() {
      sheet(
        'Shortcuts',
        `<h2>Shortcuts</h2><dl>${KEYS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="st-row"><button type="button" class="primary" data-x="close">Done</button></div>`,
      );
      ui.sheet.onclick = (e) => {
        if (e.target.closest('[data-x]')) ui.over.hidden = true;
      };
    },
    export() {
      play(false);
      openExport();
    },
  };
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && st.classList.contains('is-cinema')) {
      st.classList.remove('is-cinema');
      play(false);
    }
    layout();
  });
  st.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (b && !b.disabled) {
      DO[b.dataset.do]?.(e);
      return;
    }
    const p = e.target.closest('[data-panel]');
    if (p) setPanel(p.dataset.panel);
    const m = e.target.closest('[data-mute]');
    if (m) {
      const id = m.dataset.mute;
      doc.mute[id] = !doc.mute[id];
      m.setAttribute('aria-pressed', String(doc.mute[id]));
      resound();
      refresh();
      save();
    }
  });
  const hold = (on) => {
      if (raw !== on) {
        raw = on;
        dirty = true;
        wake();
      }
    },
    hb = $('[data-hold]');
  hb.addEventListener('pointerdown', () => hold(true));
  for (const n of ['pointerup', 'pointerleave', 'pointercancel']) hb.addEventListener(n, () => hold(false));
  document.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'o') hold(false);
  });
  document.addEventListener('keydown', (e) => {
    if (embed && !st.contains(e.target)) return;
    if (!shown() || exporting || !ui.over.hidden || e.altKey) return;
    const t = e.target;
    if (
      t.matches?.('textarea,select,input:not([type=range]):not([type=color]):not([type=checkbox])') ||
      document.querySelector('dialog[open],.cb-pal:not([hidden])')
    )
      return;
    const k = e.key.toLowerCase(),
      mod = e.ctrlKey || e.metaKey;
    let f = null;
    if (k === 'escape' && st.classList.contains('is-cinema')) f = 'cinema';
    else if (mod) f = { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', d: 'dup' }[k];
    else if (
      k === ' ' &&
      !(t.matches?.('button,[role=button],summary,input') && !t.matches('.st-clip,.st-go'))
    )
      f = 'play';
    else if (k === '?') f = 'help';
    else
      f = {
        s: 'split',
        delete: 'del',
        backspace: 'del',
        t: 'title',
        n: 'magnet',
        f: 'fit',
        home: 'home',
        end: 'end',
        p: 'cinema',
      }[k];
    if (!mod && k === 'o') {
      hold(true);
      return;
    }
    if (!f && !mod && (k === 'arrowleft' || k === 'arrowright') && t.type !== 'range') {
      e.preventDefault();
      play(false);
      seek(head + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / FPS));
      return;
    }
    if (f) {
      e.preventDefault();
      DO[f](e);
    }
  });
  const grip = $('.st-grip'),
    tall = (h) => {
      st.style.setProperty('--tl', clamp(h, 200, innerHeight * 0.6) + 'px');
      layout();
    };
  grip.addEventListener('pointerdown', (e) => {
    const y = e.clientY,
      h = $('.st-time').offsetHeight;
    track(grip, e, (x) => tall(h + y - x.clientY), refresh);
  });
  grip.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 20, ArrowDown: -20 }[e.key];
    if (d) {
      e.preventDefault();
      e.stopPropagation();
      tall($('.st-time').offsetHeight + d);
      refresh();
    }
  });

  // Export (recorded in real time)
  const TYPES = [
    ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'],
    ['video/webm;codecs=vp9,opus', 'webm'],
    ['video/webm;codecs=vp8,opus', 'webm'],
    ['video/webm', 'webm'],
    ['video/mp4', 'mp4'],
  ];
  function openExport() {
    const type = window.MediaRecorder && TYPES.find(([t]) => MediaRecorder.isTypeSupported(t)),
      n = total();
    sheet(
      'Export',
      !n
        ? '<h2>Nothing to export yet</h2><p>Add a clip to the timeline first.</p><div class="st-row"><button type="button" class="primary" data-x="close">Close</button></div>'
        : type
          ? `<h2>Export</h2><p>Cutavero plays your edit once and records it on this device. It takes about ${Math.ceil(n)} seconds, and this tab needs to stay open.</p><div class="st-chips" role="group" aria-label="Quality"><button type="button" data-q="1" aria-pressed="false">720p</button><button type="button" data-q="1.5" aria-pressed="true">1080p</button></div><p class="st-tip">${type[1].toUpperCase()} file, 30 frames a second.</p><div class="st-bar"><i></i></div><div class="st-row"><button type="button" class="st-quiet" data-x="close">Cancel</button><button type="button" class="primary" data-x="go">Start export</button></div>`
          : '<h2>Export</h2><p>This browser can’t record video. Try a recent version of Chrome, Edge or Firefox.</p><div class="st-row"><button type="button" class="primary" data-x="close">Close</button></div>',
    );
    let q = 1.5;
    ui.sheet.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.q && !exporting) {
        q = +b.dataset.q;
        $$('[data-q]', ui.sheet).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      }
      if (b.dataset.x === 'close') {
        if (exporting) exporting.cancel();
        else ui.over.hidden = true;
      }
      if (b.dataset.x === 'go') record(type, q, b);
    };
  }
  function record([mime, ext], q, btn) {
    const [w, h] = ASPECT[doc.aspect];
    ui.canvas.width = Math.round((w * q) / 2) * 2;
    ui.canvas.height = Math.round((h * q) / 2) * 2;
    audio();
    const s = ui.canvas.captureStream(FPS);
    if (tap) tap.stream.getAudioTracks().forEach((t) => s.addTrack(t));
    const chunks = [],
      r = new MediaRecorder(s, { mimeType: mime, videoBitsPerSecond: q > 1 ? 12e6 : 6e6 });
    let ok = false;
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const bar = $('.st-bar i', ui.sheet),
      tick = setInterval(() => {
        bar.style.width = (head / total()) * 100 + '%';
        btn.textContent = `${Math.round((head / total()) * 100)}%`;
      }, 120);
    btn.disabled = true;
    r.onstop = () => {
      clearInterval(tick);
      exporting = null;
      play(false);
      [ui.canvas.width, ui.canvas.height] = ASPECT[doc.aspect];
      dirty = true;
      wake();
      s.getVideoTracks().forEach((t) => t.stop());
      if (!ok) {
        ui.over.hidden = true;
        return;
      }
      const blob = new Blob(chunks, { type: mime.split(';')[0] });
      ui.sheet.innerHTML = `<h2>Your video is ready</h2><p>${short(total())} long, ${(blob.size / 1048576).toFixed(1)} MB.</p><div class="st-row"><button type="button" class="st-quiet" data-x="close">Close</button><button type="button" class="primary" data-save>Save video</button></div>`;
      const b = $('[data-save]', ui.sheet);
      b.onclick = () => give(blob, `${slug()}.${ext}`);
      b.focus();
    };
    exporting = {
      finish() {
        ok = true;
        setTimeout(() => r.state !== 'inactive' && r.stop(), 120);
      },
      cancel() {
        if (r.state !== 'inactive') r.stop();
      },
    };
    head = 0;
    draw(0);
    r.start(500);
    play(true);
  }
  ui.over.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !exporting) {
      e.stopPropagation();
      ui.over.hidden = true;
    }
  });

  window.CutaveroStudio = {
    get doc() {
      return doc;
    },
    get head() {
      return head;
    },
    get playing() {
      return playing;
    },
    get opened() {
      return opened;
    },
    seek,
    draw,
    insert,
    importFiles,
    projects,
    openProject,
    newProject,
    fromFile,
    leave,
    mount,
    sample: (id) => {
      const m = stock.get(id);
      return (m.buffer ? Promise.resolve() : compose(m)).then(() => m);
    },
    get embedded() {
      return embed;
    },
    pause() {
      play(false);
    },
    do: (k) => DO[k]?.(),
  };
  const visible = () => host.getClientRects().length > 0;
  let was = false;
  // Landing page demo: same editor, nothing saved
  const landing = document.getElementById('public-landing');
  let slot = null;
  function mount(el, name) {
    if (embed || opened) return;
    slot = document.createComment('Studio');
    host.before(slot);
    el.append(host);
    embed = was = true;
    st.classList.add('is-embed');
    newProject(null, name);
    document.fonts?.load('600 80px "Mona Sans"').then(() => {
      titles.clear();
      dirty = true;
      wake();
    });
  }
  function unmount() {
    if (!embed) return;
    play(false);
    stopRec();
    opened = false;
    embed = was = false;
    st.classList.remove('is-embed');
    st.hidden = true;
    homeEl.hidden = false;
    clearMedia();
    doc = blank();
    slot.replaceWith(host);
  }
  const watch = () => {
    if (embed) {
      if (landing.hidden) unmount();
      else return;
    }
    const v = visible();
    if (v === was) return;
    was = v;
    if (v) {
      if (!opened) list();
      else {
        document.documentElement.classList.add('in-studio');
        layout();
        refresh();
      }
      document.fonts?.load('600 80px "Mona Sans"').then(() => {
        titles.clear();
        dirty = true;
        wake();
      });
    } else {
      play(false);
      stopRec();
      if (opened) {
        flush();
        if (!document.getElementById('public-landing').hidden) {
          opened = false;
          st.hidden = true;
          homeEl.hidden = false;
          clearMedia();
          doc = blank();
        }
      }
      document.documentElement.classList.remove('in-studio');
    }
  };
  for (const el of [host, document.getElementById('vg-ai-panel'), document.getElementById('public-landing')])
    new MutationObserver(watch).observe(el, { attributes: true, attributeFilter: ['hidden'] });
  watch();
  new ResizeObserver(() => {
    if (shown()) {
      layout();
      ruler();
      renderClips();
      place();
    }
  }).observe(ui.stage);
  new ResizeObserver(() => {
    if (shown()) {
      ruler();
      place();
    }
  }).observe(ui.scroll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !exporting) {
      play(false);
      if (opened) flush();
    }
  });
  addEventListener('pagehide', () => {
    if (opened) flush();
  });
})();
