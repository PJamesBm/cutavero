// Workspace layout: navigation, search, Home, and the Download and Restore pages.
(() => {
  'use strict';
  const id = (q) => document.getElementById(q),
    $ = (q, el = document) => el.querySelector(q),
    $$ = (q, el = document) => [...el.querySelectorAll(q)],
    root = document.documentElement;
  const node = (tag, cls, html = '') => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      e.innerHTML = html;
      return e;
    },
    app = id('app-content');
  if (!app) return;
  const seen = (el) => !!el && el.getClientRects().length > 0,
    member = () => typeof currentMembership === 'function' && !!currentMembership(),
    press = (b) => {
      b = typeof b === 'string' ? id(b) : b;
      if (b && !b.disabled) b.click();
    };
  const NAMES = { home: 'Home', download: 'Download', restore: 'Restore' },
    STILL = /[?&]still\b/.test(location.search);

  // Views
  let view = 'home';
  try {
    view = NAMES[sessionStorage.getItem('cv-view')] ? sessionStorage.getItem('cv-view') : 'home';
  } catch (_) {}
  function setView(v) {
    view = v;
    app.dataset.view = v;
    $('.cvws-header h1').textContent = NAMES[v];
    try {
      sessionStorage.setItem('cv-view', v);
    } catch (_) {}
    mark();
    band();
  }
  const open = (v) => {
    if (v === 'studio') return press('cv2-side-video');
    if (v === 'jobs') return press('vg-side-jobs');
    goToWorkspace();
    setView(v);
  };
  const side = {
    home: id('vg-side-home'),
    download: id('cs-download'),
    restore: id('cs-restore'),
    account: id('cs-account'),
  };
  function mark() {
    const onApp = !app.hidden,
      acct = ['profile-panel', 'plans-panel', 'settings-panel', 'notifications-panel'].some(
        (p) => !id(p).hidden,
      );
    for (const [k, b] of Object.entries(side)) {
      const on = k === 'account' ? acct : onApp && view === k;
      b.classList.toggle('is-on', on);
      if (k !== 'home') on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    }
    for (const b of $$('.cs-acct button')) {
      const on = !id(b.dataset.panel).hidden;
      b.setAttribute('aria-pressed', String(on));
      b.hidden = id(b.dataset.open).hidden;
    }
    const find = $('.cb-find');
    if (find) find.hidden = !member();
  }
  side.home.addEventListener('click', () => setView('home'));
  id('vg-open-workspace').addEventListener('click', () => setView('home'));
  side.download.onclick = () => open('download');
  side.restore.onclick = () => open('restore');
  side.account.onclick = () => press(id('open-profile').hidden ? 'open-settings' : 'open-profile');
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) open(b.dataset.go);
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('.cv-job-actions button') && /workspace/i.test(e.target.textContent))
      setView('download');
    if (e.target.closest('#cv-jobs-start')) setView('download');
    if (e.target.closest('#vg-gift-claim,#vg-gift-toggle')) setView('restore');
    if (e.target.closest('.nav .logo') && member()) setView('home');
  });

  // Account tabs
  const acct = node(
    'nav',
    'cs-tabs cs-acct',
    [
      ['Usage', 'open-profile', 'profile-panel'],
      ['Plans', 'open-plans', 'plans-panel'],
      ['Settings', 'open-settings', 'settings-panel'],
      ['Notifications', 'open-notifications', 'notifications-panel'],
    ]
      .map(([n, o, p]) => `<button type="button" data-open="${o}" data-panel="${p}">${n}</button>`)
      .join(''),
  );
  acct.setAttribute('aria-label', 'Account pages');
  id('settings-panel').before(acct);
  acct.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && id(b.dataset.panel).hidden) press(b.dataset.open);
  });
  const settings = id('settings-panel'),
    setTab = (t) => {
      settings.dataset.tab = t;
      $$('[data-set]', settings).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.set === t)));
    };
  settings.addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]');
    if (b) setTab(b.dataset.set);
  });
  setTab('profile');
  for (const b of ['vg-open-support', 'vg-inquiry-inbox'])
    id(b).addEventListener(
      'click',
      () => {
        setTab('support');
        setTimeout(() => setTab('support'), 0);
      },
      true,
    );
  new MutationObserver(() => {
    $('[data-set=support]', settings).hidden = id('user-support').hidden;
    if (id('user-support').hidden && settings.dataset.tab === 'support') setTab('profile');
  }).observe(id('user-support'), { attributes: true, attributeFilter: ['hidden'] });
  for (const p of [
    'app-content',
    'profile-panel',
    'plans-panel',
    'settings-panel',
    'notifications-panel',
    'cv-jobs-panel',
    'vg-ai-panel',
    'open-profile',
    'open-plans',
  ])
    new MutationObserver(() => {
      mark();
      band();
    }).observe(id(p), { attributes: true, attributeFilter: ['hidden'] });

  // Download
  const preview = id('preview'),
    dl = $('[data-view=download]', app),
    wrap = id('visual-player-wrap');
  if (wrap) $('.thumb', preview).append(wrap);
  const amb = () => {
    dl.classList.toggle('is-loaded', !preview.hidden);
    dl.classList.toggle('is-reading', !id('loading').hidden);
    if (!preview.hidden && !app.hidden && view !== 'download') setView('download');
  };
  for (const e of [preview, id('loading')])
    new MutationObserver(amb).observe(e, { attributes: true, attributeFilter: ['hidden'] });
  amb();
  const ruler = node('canvas', 'cb-ruler');
  ruler.setAttribute('aria-hidden', 'true');
  $('.trim-timeline').before(ruler);
  function drawRuler() {
    const d = typeof state !== 'undefined' ? state.trim.duration : 0,
      w = ruler.clientWidth;
    if (!d || !w) return;
    const r = Math.min(2, devicePixelRatio || 1);
    ruler.width = w * r;
    ruler.height = 24 * r;
    const g = ruler.getContext('2d');
    g.scale(r, r);
    g.fillStyle = getComputedStyle(app).getPropertyValue('--sub');
    g.font = '11px "Mona Sans",sans-serif';
    const step =
      [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600].find((s) => (s / d) * w > 90) || 7200;
    for (let t = 0; t <= d; t += step) {
      const x = (t / d) * w;
      g.globalAlpha = 0.3;
      g.fillRect(Math.min(x, w - 1), 8, 1, 16);
      g.globalAlpha = 0.9;
      if (x < w - 40) g.fillText(formatTimestamp(t).replace(/^00:/, ''), x + 5, 15);
    }
  }
  new ResizeObserver(drawRuler).observe(ruler);
  new MutationObserver(drawRuler).observe(id('trim-total'), { childList: true });
  new MutationObserver(drawRuler).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  // "Edit in Studio" uses the same signed ticket as a normal download
  const base = window.enableSave;
  if (typeof base === 'function')
    window.enableSave = (link, job, onError, auto) => {
      const out = base(link, job, onError, auto);
      let b = link.nextElementSibling;
      if (!b?.classList.contains('cs-studio')) {
        b = node('button', 'account-button cs-studio', 'Edit in Studio');
        b.type = 'button';
        link.after(b);
      }
      b.onclick = async () => {
        if (b.disabled) return;
        b.disabled = true;
        onError('');
        const end = window.cvLoading.begin({ title: 'Opening in Studio' });
        try {
          const { token } = await api('/api/file-ticket/' + job, {}),
            r = await fetch(apiUrl('/api/file/' + job) + '?token=' + encodeURIComponent(token));
          if (!r.ok) throw Error('That file is no longer available.');
          const blob = await r.blob(),
            n = (/filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(r.headers.get('content-disposition') || '') ||
              [])[1],
            name = n
              ? decodeURIComponent(n)
              : (link.closest('.cv-job-card')
                  ? $('.cv-job-name', link.closest('.cv-job-card')).textContent
                  : id('title').textContent) || 'Cutavero file',
            type =
              blob.type && blob.type !== 'application/octet-stream'
                ? blob.type
                : /\.(mp3|m4a)$/i.test(name)
                  ? 'audio/mpeg'
                  : 'video/mp4';
          end();
          press('cv2-side-video');
          await window.CutaveroStudio.fromFile(new File([blob], name, { type }));
        } catch (e) {
          onError(e.message || 'That file couldn’t be opened in Studio.');
        } finally {
          end();
          b.disabled = false;
        }
      };
      return out;
    };

  // Home
  const quick = $('.cs-quick');
  quick.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = id('cs-link').value.trim();
    setView('download');
    id('url-input').value = v;
    id('cs-link').value = '';
    v ? press('analyze-btn') : id('url-input').focus();
  });
  // Cell backgrounds, stopped when hidden
  const cellsAt = (c, o) => {
      try {
        return window.CutaveroCells?.create(c, o);
      } catch (_) {
        return null;
      }
    },
    dlCells = cellsAt($('.cs-field'), {
      mode: 'rise',
      cell: 15,
      lens: 190,
      host: $('[data-view=download]', app),
    }),
    drop1 = $('.vge-upload'),
    rsCells = cellsAt($('.vge-cells'), { cell: 13, lens: 150, roam: true, host: drop1 });
  dlCells?.use('/static/img/world-2.webp');
  rsCells?.use('/static/img/world-1.webp');
  function band() {
    const on = !document.hidden && !app.hidden;
    if (on && view === 'download' && id('preview').hidden) dlCells?.start();
    else dlCells?.stop();
    if (on && view === 'restore' && !id('vg-ai-enhance').hidden) rsCells?.start();
    else rsCells?.stop();
  }
  document.addEventListener('visibilitychange', band);
  for (const e of [id('preview'), id('vg-ai-enhance')])
    new MutationObserver(band).observe(e, { attributes: true, attributeFilter: ['hidden'] });
  // Preview the chosen clip locally
  let clipUrl = '';
  id('vg-enhance-file').addEventListener('change', () => {
    const f = id('vg-enhance-file').files[0];
    if (clipUrl) URL.revokeObjectURL(clipUrl);
    clipUrl = '';
    drop1.classList.toggle('has-clip', !!f);
    if (!f) return rsCells?.use('/static/img/world-1.webp', { roam: true });
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    const url = (clipUrl = URL.createObjectURL(f));
    v.onloadeddata = () => {
      v.currentTime = Math.min(0.4, (v.duration || 1) / 3);
    };
    v.onseeked = () => {
      if (url !== clipUrl) return;
      const c = document.createElement('canvas'),
        k = Math.min(1, 1280 / v.videoWidth);
      c.width = v.videoWidth * k;
      c.height = v.videoHeight * k;
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      rsCells?.use(c, { roam: false });
    };
    v.src = url;
  });
  const enhBar = id('vg-enhance-bar'),
    enhBox = id('vg-enhance-progress');
  new MutationObserver(() => {
    drop1.classList.toggle('is-working', !enhBox.hidden && enhBar.value < 100);
    rsCells?.clear(enhBox.hidden ? 0 : enhBar.value / 100);
  }).observe(enhBox, { attributes: true, subtree: true, attributeFilter: ['value', 'hidden'] });
  const targets = $('.vge-targets');
  window.CutaveroFrames?.(
    targets,
    $$('button', targets).map((el) => ({ el, size: parseInt(el.dataset.vgeTarget) || 0 })),
  );
  // Quality picker
  const opts = id('options');
  let laying = false;
  function lay() {
    if (laying) return;
    laying = true;
    const L = $$('label', opts),
      sound = L.length && L.every((l) => /m4a|mp3/i.test(l.firstElementChild.value));
    opts.classList.toggle('fr-sound', !!sound);
    for (const l of L) {
      const sp = l.lastElementChild;
      if (sp.dataset.split) continue;
      sp.dataset.split = 1;
      const m = /^(.*?)\s*\((.+)\)$/.exec(sp.textContent);
      if (m) {
        sp.textContent = m[1];
        const sm = node('small');
        sm.textContent = m[2];
        sp.append(' ', sm);
      }
    }
    opts.classList.toggle('fr', !sound);
    if (!sound && L.length)
      window.CutaveroFrames?.(
        opts,
        L.map((el) => ({ el, size: parseInt(el.firstElementChild.value) || 99999 })),
      );
    laying = false;
  }
  new MutationObserver(lay).observe(opts, { childList: true });
  lay();
  // Thumbnail glow
  const thumb = id('thumb'),
    spill = $('.cs-spill'),
    shine = () => {
      spill.style.backgroundImage =
        thumb.hidden || !thumb.src ? '' : `url("${thumb.src.replace(/"/g, '%22')}")`;
    };
  new MutationObserver(shine).observe(thumb, { attributes: true, attributeFilter: ['src', 'hidden'] });
  const esc = (t) => {
      const d = document.createElement('div');
      d.textContent = t;
      return d.innerHTML.replace(/"/g, '&quot;');
    },
    text = (el, q) => $(q, el)?.textContent.trim() || '';
  function hello() {
    const h = new Date().getHours(),
      n = ((typeof activeUser !== 'undefined' && activeUser?.name) || '').split(' ')[0];
    id('cs-hello').textContent =
      `Good ${h < 5 ? 'evening' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${n ? ', ' + n : ''}`;
  }
  async function recent() {
    const box = $('.cs-projects'),
      all = member() ? ((await window.CutaveroStudio?.projects()) || []).slice(0, 4) : [];
    box.innerHTML = all.length
      ? all
          .map(
            (p) =>
              `<button type="button" data-project="${p.id}"><img src="${p.thumb || '/static/img/world-0.webp'}" alt=""><b>${esc(p.name)}</b></button>`,
          )
          .join('')
      : '<p>Your Studio projects show up here, ready to pick up again.</p>';
  }
  $('.cs-projects').addEventListener('click', (e) => {
    const b = e.target.closest('[data-project]');
    if (b) {
      press('cv2-side-video');
      window.CutaveroStudio.openProject(b.dataset.project);
    }
  });
  const list = id('cv-jobs-list');
  let was = '';
  function sync() {
    let html = '';
    for (const c of $$('.cv-job-card', list).slice(0, 4)) {
      const tag = $('.cv-job-tag', c)?.dataset.status || '',
        pct = tag === 'done' ? 100 : parseInt(text(c, '.cv-job-line span:last-child')) || 0;
      html += `<article data-s="${tag}"><i style="--p:${pct}"></i><b>${esc(text(c, '.cv-job-name'))}</b><span>${esc(text(c, '.cv-job-tag'))}</span></article>`;
    }
    if (html !== was || !$('.cs-list').innerHTML) {
      was = html;
      $('.cs-list').innerHTML = html || '<p>Downloads and restorations you start show up here.</p>';
    }
    const n = parseInt(id('cv-jobs-active').textContent) || 0,
      cnt = id('cv-jobs-count');
    if (cnt.textContent !== String(n || '') && n) cnt.textContent = n;
    const srv = id('server-status'),
      on = srv.classList.contains('online'),
      off = srv.classList.contains('offline');
    id('cs-server').dataset.s = on ? 'on' : off ? 'off' : '';
    $('#cs-server b').textContent = on ? 'Server online' : off ? 'Server offline' : 'Connecting';
    const q = id('vg-enhance-quota')?.textContent || '',
      m = /(\d+) of (\d+)/.exec(q),
      plan = text(document, '#account-plan');
    const meters = `${plan ? `<div><span>Plan</span><b>${esc(plan)}</b></div>` : ''}${m ? `<div><span>AI restorations left</span><b>${m[1]} of ${m[2]}</b><i style="--p:${(m[1] / Math.max(1, m[2])) * 100}%"></i></div>` : ''}<div><span>Server</span><b>${on ? 'Online' : off ? 'Offline' : 'Connecting'}</b></div>`;
    if ($('.cs-meters').dataset.h !== meters) {
      $('.cs-meters').dataset.h = meters;
      $('.cs-meters').innerHTML = meters;
    }
  }
  for (const [el, o] of [
    [list, { childList: true, subtree: true, characterData: true, attributes: true }],
    [id('server-status'), { attributes: true }],
    [id('cv-jobs-active'), { childList: true, characterData: true, subtree: true }],
    [id('vg-enhance-quota'), { childList: true, characterData: true, subtree: true }],
    [id('account-plan'), { childList: true, characterData: true, subtree: true }],
  ])
    if (el) new MutationObserver(sync).observe(el, o);
  const arrive = () => {
    if (!app.hidden) {
      hello();
      recent();
      sync();
    }
  };
  new MutationObserver(arrive).observe(app, { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('cv-projects', recent);
  // Activity search
  const search = id('cv2-job-search'),
    nomatch = id('cv2-job-no-match'),
    filter = () => {
      const q = search.value.trim().toLowerCase();
      let vis = 0,
        all = 0;
      for (const c of $$('.cv-job-card', list)) {
        const ok = !q || c.textContent.toLowerCase().includes(q);
        if (c.classList.contains('cv2-filtered') === ok) c.classList.toggle('cv2-filtered', !ok);
        if (!c.hidden) {
          all++;
          if (ok) vis++;
        }
      }
      nomatch.hidden = !q || vis > 0 || !all;
    };
  search.addEventListener('input', filter);
  new MutationObserver(filter).observe(list, { childList: true });

  // Collapse plan details
  const fold = () => {
    for (const a of $$('#plan-cards .vg-plan-ai')) {
      if (a.parentNode.tagName === 'DETAILS') continue;
      const d = node('details', 'cs-fine', '<summary>AI details and limits</summary>');
      a.before(d);
      d.append(a);
    }
  };
  new MutationObserver(fold).observe(id('plan-cards'), { childList: true, subtree: true });
  fold();

  // Command palette
  const pal = node(
    'div',
    'cb-pal',
    '<div class="cb-box" role="dialog" aria-modal="true" aria-label="Search"><input type="text" role="combobox" aria-expanded="true" aria-controls="cb-res" aria-label="Search, or paste a link" placeholder="Search, or paste a link" autocomplete="off" spellcheck="false"><div id="cb-res" role="listbox"></div></div>',
  );
  pal.hidden = true;
  document.body.append(pal);
  const field = $('input', pal),
    res = $('#cb-res', pal);
  let items = [],
    cur = 0,
    back = null,
    projs = [];
  function commands() {
    const c = [
        ['Home', 'start', () => open('home')],
        [
          'Download a video',
          'link import url youtube',
          () => {
            open('download');
            id('url-input').focus();
          },
        ],
        ['Restore old footage', 'ai enhance upscale', () => open('restore')],
        ['Studio', 'video editor edit', () => open('studio')],
        ['Clips', 'ai highlights concept', () => press('vg-side-ai')],
        ['Activity', 'jobs queue history', () => open('jobs')],
        ...projs.map((p) => [
          `Open “${p.name}”`,
          'project studio edit',
          () => {
            open('studio');
            window.CutaveroStudio.openProject(p.id);
          },
        ]),
      ],
      S = window.CutaveroStudio;
    if (S?.opened && seen(id('cv2-video-view')))
      c.unshift(
        ['Split at the playhead', 'studio cut', () => S.do('split')],
        ['Add a title', 'studio text', () => S.do('title')],
        ['Watch full screen', 'studio preview cinema', () => S.do('cinema')],
        ['Export this edit', 'studio save render', () => S.do('export')],
      );
    c.push(
      ['Switch light and dark', 'theme mode', () => press('theme-toggle')],
      ['Usage', 'profile account limits', () => press('open-profile')],
      ['Plans', 'membership plus pro upgrade', () => press('open-plans')],
      ['Settings', 'name password sessions', () => press('open-settings')],
      ['Notifications', 'updates', () => press('open-notifications')],
      ['Get support', 'help feedback bug', () => press('vg-open-support')],
    );
    if (!id('open-admin').hidden) c.push(['Admin', 'users approvals', () => press('open-admin')]);
    c.push(['Log out', 'sign out', () => press('logout-account')]);
    return c;
  }
  function find() {
    const v = field.value.trim(),
      q = v.toLowerCase();
    items = /^https?:\/\/\S+$/i.test(v)
      ? [
          [
            'Read this link',
            '',
            () => {
              open('download');
              id('url-input').value = v;
              press('analyze-btn');
            },
          ],
        ]
      : commands()
          .map((c) => {
            const n = c[0].toLowerCase(),
              all = n + ' ' + c[1];
            return {
              c,
              s: !q
                ? 1
                : n.startsWith(q)
                  ? 4
                  : n.includes(q)
                    ? 3
                    : q.split(/\s+/).every((w) => all.includes(w))
                      ? 2
                      : 0,
            };
          })
          .filter((x) => x.s)
          .sort((a, b) => b.s - a.s)
          .map((x) => x.c);
    cur = 0;
    res.replaceChildren(
      ...items.slice(0, 7).map((c, i) => {
        const b = node('div');
        b.id = 'cb-r' + i;
        b.setAttribute('role', 'option');
        b.textContent = c[0];
        b.onpointermove = () => {
          if (cur !== i) {
            cur = i;
            hl();
          }
        };
        b.onclick = () => run(i);
        return b;
      }),
    );
    if (!items.length) res.append(node('p', '', 'Nothing matches that.'));
    hl();
  }
  const hl = () => {
    [...res.children].forEach((e, i) => e.setAttribute('aria-selected', String(i === cur)));
    field.setAttribute('aria-activedescendant', 'cb-r' + cur);
  };
  async function palette(on) {
    if (on === !pal.hidden || (on && !member())) return;
    pal.hidden = !on;
    if (on) {
      back = document.activeElement;
      field.value = '';
      find();
      field.focus();
      projs = ((await window.CutaveroStudio?.projects()) || []).slice(0, 3);
      if (!field.value) find();
    } else back?.focus?.({ preventScroll: true });
  }
  const run = (i) => {
    const c = items[i];
    palette(false);
    c?.[2]();
  };
  field.addEventListener('input', find);
  pal.addEventListener('pointerdown', (e) => {
    if (e.target === pal) palette(false);
  });
  pal.addEventListener('keydown', (e) => {
    const n = Math.max(1, Math.min(items.length, 7));
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      palette(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      hl();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(cur);
    } else if (e.key === 'Tab') e.preventDefault();
  });
  $('.cb-find').onclick = () => palette(true);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      if (member()) {
        e.preventDefault();
        palette(pal.hidden);
      }
      return;
    }
    if (
      !pal.hidden ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !seen(app) ||
      view !== 'download' ||
      document.querySelector('dialog[open]') ||
      e.target.matches?.('input,textarea,select,button,a,[role=tab]')
    )
      return;
    const v = id('visual-player'),
      k = e.key.toLowerCase(),
      t = typeof state !== 'undefined' ? state.trim : null;
    if (k === ' ' && v?.src && seen(v)) {
      e.preventDefault();
      v.paused ? v.play() : v.pause();
    } else if ((k === 'i' || k === 'o') && t?.enabled) {
      const p = $('.visual-playhead'),
        at = parseFloat(p?.style.left);
      if (Number.isFinite(at) && !p.hidden) {
        const r = id(k === 'i' ? 'trim-start-range' : 'trim-end-range');
        r.value = Math.round((at / 100) * t.duration);
        r.dispatchEvent(new Event('input'));
      }
    }
  });

  // Drag, drop and paste
  const drop = node(
    'div',
    'cb-drop',
    '<strong>Drop it here</strong><span>Videos open in Restore. Links open in Download.</span>',
  );
  app.append(drop);
  let depth = 0;
  const off = () => {
    depth = 0;
    app.classList.remove('is-drop');
  };
  app.addEventListener('dragenter', (e) => {
    e.preventDefault();
    depth++;
    app.classList.add('is-drop');
  });
  app.addEventListener('dragover', (e) => e.preventDefault());
  app.addEventListener('dragleave', () => {
    if (--depth <= 0) off();
  });
  app.addEventListener('drop', (e) => {
    e.preventDefault();
    off();
    const f = [...e.dataTransfer.files].find((x) => /\.(mp4|mov|mkv|webm|m4v|avi)$/i.test(x.name)),
      u = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (f) {
      setView('restore');
      if (!id('vg-ai-enhance').hidden) {
        const d = new DataTransfer(),
          inp = id('vg-enhance-file');
        d.items.add(f);
        inp.files = d.files;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } else if (/^https?:\/\//i.test(u)) {
      setView('download');
      id('url-input').value = u.split('\n')[0].trim();
      id('url-input').focus();
    }
  });
  document.addEventListener('paste', (e) => {
    if (!seen(app) || e.target.matches?.('input,textarea') || id('url-input').disabled) return;
    const u = e.clipboardData.getData('text').trim();
    if (/^https?:\/\/\S+$/i.test(u)) {
      setView('download');
      id('url-input').value = u;
      id('url-input').focus();
    }
  });
  setView(view);
  arrive();
})();
