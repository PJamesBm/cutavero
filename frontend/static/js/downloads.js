const $ = (s) => document.querySelector(s);

function qualityAllowed(q, mode = state.mode) {
  const plan = currentMembership();
  if (!plan) return false;
  if (mode === 'audio') return ['m4a', 'mp3'].includes(String(q));
  if (q === 'original') return activeUser.role === 'admin';
  return /^\d{1,4}$/.test(String(q)) && Number(q) >= 144 && Number(q) <= plan.height;
}
function refreshMembershipControls() {
  if (state.info && !state.busy) renderOptions();
  updateDownloadButton();
}

const state = {
  url: '',
  info: null,
  mode: 'video',
  quality: null,
  timer: null,
  busy: false,
  trim: {
    enabled: false,
    start: 0,
    end: 0,
    duration: 0,
  },
};

// Backend connection

function apiUrl(path) {
  return API_BASE_URL.replace(/\/+$/, '') + path;
}

async function api(path, body) {
  const headers = {
    ...authHeaders(),
  };

  if (body) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(apiUrl(path), {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = {};

  try {
    data = await res.json();
  } catch (e) {}

  if (res.status === 401) {
    throw new Error('Unauthorized. Please refresh and log in again.');
  }

  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Try again.');
  }

  return data;
}

// Signed download links

function enableSave(link, jobId, onError, auto = true) {
  link.href = '#';
  link.hidden = false;

  let busy = false;

  async function save() {
    if (busy) return;

    busy = true;

    onError('');
    const endLoading = window.cvLoading.begin({ title: 'Preparing your download…' });

    try {
      const { token } = await api('/api/file-ticket/' + jobId, {});

      const url = apiUrl('/api/file/' + jobId) + '?token=' + encodeURIComponent(token);

      window.location.assign(url);
    } catch (err) {
      onError(err.message);
    } finally {
      busy = false;
      endLoading();
    }
  }

  link.onclick = (event) => {
    event.preventDefault();

    save();
  };

  if (auto) save();
}

// Error messages

function showError(msg) {
  const e = $('#error');

  e.textContent = msg || '';
  e.hidden = !msg;
}

function trimError(msg) {
  const e = $('#trim-error');

  e.textContent = msg || '';
  e.hidden = !msg;
}

// Timestamp formatting

function fmtDuration(s) {
  if (!s) return '';

  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);

  const pad = (n) => String(n).padStart(2, '0');

  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

function formatTimestamp(seconds) {
  seconds = Math.max(0, Math.floor(seconds));

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

function parseTimestamp(value) {
  value = value.trim();

  if (!/^\d+(?::\d{1,2}){0,2}$/.test(value)) {
    return NaN;
  }

  const parts = value.split(':').map(Number);

  if (parts.length === 1) {
    return parts[0];
  }

  if (parts.length === 2) {
    if (parts[1] >= 60) return NaN;

    return parts[0] * 60 + parts[1];
  }

  if (parts[1] >= 60 || parts[2] >= 60) {
    return NaN;
  }

  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

// Button state

let mediaOperation = null;
const mediaCurrent = (op) => mediaOperation === op && op.token === accessToken;

function updateDownloadButton() {
  const btn = $('#download-btn');
  const cancelling = mediaOperation?.kind === 'download';
  btn.disabled = cancelling
    ? mediaOperation.cancelRequested
    : state.busy || !state.quality || !qualityAllowed(state.quality);
  btn.textContent = cancelling
    ? mediaOperation.cancelRequested
      ? 'Cancelling…'
      : 'Cancel'
    : state.trim.enabled
      ? 'Download selected clip'
      : 'Download';
  btn.classList.toggle('vg-cancel-action', !!cancelling);
}

function setBusy(busy) {
  state.busy = busy;
  const btn = $('#analyze-btn');
  const analyzing = mediaOperation?.kind === 'analyze';
  btn.disabled = analyzing ? mediaOperation.cancelRequested : busy;
  btn.textContent = analyzing ? (mediaOperation.cancelRequested ? 'Cancelling…' : 'Cancel') : 'Analyze';
  btn.classList.toggle('vg-cancel-action', !!analyzing);
  $('#url-input').disabled = busy;
  document
    .querySelectorAll('#mode-tabs button, #options input, #trim-section input, #trim-section button')
    .forEach((el) => {
      el.disabled = busy;
    });
  if (!busy && state.info) renderOptions();
  updateDownloadButton();
}

function mediaMessage(op, text) {
  if (op.kind === 'analyze') $('#loading span').textContent = text;
  else $('#progress-msg').textContent = text;
}

async function sendMediaCancel(op) {
  if (!op.id || !mediaCurrent(op)) return;
  try {
    await api('/api/cancel/' + op.id, {});
  } catch (err) {
    if (mediaCurrent(op)) {
      op.cancelRequested = false;
      setBusy(true);
      mediaMessage(op, 'Could not confirm cancellation. Click Cancel to retry.');
    }
  }
}

function cancelMedia() {
  const op = mediaOperation;
  if (!op || op.cancelRequested) return;
  op.cancelRequested = true;
  setBusy(true);
  mediaMessage(op, op.id ? 'Cancelling…' : 'Cancelling when the server accepts the request…');
  if (op.id) void sendMediaCancel(op);
}

async function runMedia(kind, payload) {
  const op = { kind, id: null, token: accessToken, cancelRequested: false };
  mediaOperation = op;
  setBusy(true);
  const endLoading = window.cvLoading.begin({
    job: {
      name: kind === 'analyze' ? 'Video link' : state.info?.title || 'Video',
      source:
        kind === 'analyze'
          ? (() => {
              try {
                return new URL(payload.url).hostname;
              } catch (_) {
                return 'Link';
              }
            })()
          : state.info?.source,
      details:
        kind === 'download'
          ? [
              payload.mode === 'audio' ? payload.quality.toUpperCase() : payload.quality + 'p',
              payload.trim ? 'Selected clip' : null,
              state.info?.duration ? fmtDuration(state.info.duration) : null,
            ]
              .filter(Boolean)
              .join(' · ')
          : 'Reading video information',
    },
    title:
      kind === 'analyze'
        ? 'Analyzing your video…'
        : state.mode === 'audio'
          ? 'Extracting audio…'
          : 'Processing your video…',
    button: kind === 'analyze' ? 'analyze-btn' : 'download-btn',
    status: () => (kind === 'analyze' ? $('#loading span').textContent : $('#progress-msg').textContent),
    percent: () => (kind === 'download' ? parseFloat($('#bar-fill').style.width) : null),
  });
  let outcome = { status: 'error', message: 'Processing interrupted.' };
  try {
    const { job_id } = await api(
      kind === 'analyze' ? '/api/analyze/start' : '/api/download',
      kind === 'download'
        ? { ...payload, history_name: String(state.info?.title || '').slice(0, 240) }
        : payload,
    );
    if (!mediaCurrent(op)) return;
    if (!job_id) throw new Error('Could not start processing.');
    op.id = job_id;
    endLoading.attach(job_id);
    if (op.cancelRequested) await sendMediaCancel(op);
    while (mediaCurrent(op)) {
      let p;
      try {
        p = await api('/api/progress/' + job_id);
      } catch (err) {
        if (!mediaCurrent(op)) return;
        if (/not found|expired|unauthorized|not approved/i.test(err.message)) throw err;
        mediaMessage(op, 'Connection interrupted. Retrying…');
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
      if (!mediaCurrent(op)) return;
      if (kind === 'download') setProgress(p.progress, p.message);
      else mediaMessage(op, p.message || 'Analyzing video…');
      if (p.status === 'done') {
        if (kind === 'analyze') {
          if (!p.result) throw new Error('Analysis returned no video details.');
          renderPreview(p.result);
          outcome = {
            status: 'done',
            message: 'Video details ready.',
            name: p.result.title,
            source: p.result.source,
            details: fmtDuration(p.result.duration),
            workspace: true,
          };
        } else {
          outcome = { status: 'done', message: 'File ready to save.', fileId: job_id };
          if (!endLoading.minimized()) enableSave($('#save-link'), job_id, showError);
        }
        return;
      }
      if (p.status === 'cancelled') {
        outcome = { status: 'cancelled', message: 'Processing cancelled.' };
        if (kind === 'analyze') showError('Analysis cancelled.');
        else setProgress(0, 'Download cancelled.');
        return;
      }
      if (p.status === 'error') throw new Error(p.message || 'Processing failed.');
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  } catch (err) {
    if (mediaCurrent(op)) {
      outcome = { status: 'error', message: err.message };
      showError(err.message);
      if (kind === 'download') $('#progress').hidden = true;
    }
  } finally {
    if (mediaOperation === op) {
      mediaOperation = null;
      $('#loading').hidden = true;
      setBusy(false);
    }
    endLoading(outcome);
  }
}

// Trim interface

function updateTrimUI() {
  const t = state.trim;

  $('#trim-start').value = formatTimestamp(t.start);

  $('#trim-end').value = formatTimestamp(t.end);

  $('#trim-start-range').value = t.start;

  $('#trim-end-range').value = t.end;

  $('#trim-length').textContent = formatTimestamp(t.end - t.start);

  $('#trim-total').textContent = formatTimestamp(t.duration);

  const left = t.duration ? (t.start / t.duration) * 100 : 0;

  const width = t.duration ? ((t.end - t.start) / t.duration) * 100 : 0;

  $('#trim-selection').style.left = left + '%';

  $('#trim-selection').style.width = width + '%';

  trimError('');

  updateDownloadButton();
}

function setupTrim(info) {
  const duration = Math.floor(Number(info.duration) || 0);

  const available = info.can_trim === true && Number.isFinite(duration) && duration >= 1;

  state.trim = {
    enabled: false,
    start: 0,
    end: available ? duration : 0,
    duration: available ? duration : 0,
  };

  $('#trim-section').hidden = !available;

  $('#trim-enabled').checked = false;

  $('#trim-controls').hidden = true;

  $('#trim-start-range').max = Math.max(0, duration - 1);

  $('#trim-end-range').max = Math.max(1, duration);

  updateTrimUI();
}

function readTrimInputs() {
  const start = parseTimestamp($('#trim-start').value);

  const end = parseTimestamp($('#trim-end').value);

  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) {
    trimError('Enter valid timestamps using HH:MM:SS.');

    return false;
  }

  if (start < 0 || end <= start || end > state.trim.duration) {
    trimError('Start must be before end, within the video duration.');

    return false;
  }

  state.trim.start = start;
  state.trim.end = end;

  updateTrimUI();

  return true;
}

$('#trim-enabled').addEventListener('change', (e) => {
  state.trim.enabled = e.target.checked;

  $('#trim-controls').hidden = !state.trim.enabled;

  trimError('');

  updateDownloadButton();
});

$('#trim-start-range').addEventListener('input', (e) => {
  state.trim.start = Math.min(Number(e.target.value), state.trim.end - 1);

  updateTrimUI();
});

$('#trim-end-range').addEventListener('input', (e) => {
  state.trim.end = Math.max(Number(e.target.value), state.trim.start + 1);

  updateTrimUI();
});

$('#trim-start').addEventListener('change', readTrimInputs);

$('#trim-end').addEventListener('change', readTrimInputs);

$('#trim-reset').addEventListener('click', () => {
  state.trim.start = 0;

  state.trim.end = state.trim.duration;

  updateTrimUI();
});

// Quality selection

function renderOptions() {
  const all = state.mode === 'audio' ? state.info.audio : state.info.qualities;
  const list = all.filter((q) => qualityAllowed(q.id));
  const previous = state.quality;
  const plan = currentMembership();
  const note = $('#quality-limit-note');
  const locked = all.length - list.length;
  note.hidden = !locked && list.length > 0;
  note.textContent = !list.length
    ? all.some((q) => q.id === 'original')
      ? 'Direct file downloads are currently administrator-only.'
      : 'No available format fits your membership. Try the audio tab if available or contact the administrator.'
    : `${locked} higher or restricted format${locked === 1 ? '' : 's'} unavailable on your current plan (maximum video height: ${plan.height}p).`;

  const box = $('#options');

  box.replaceChildren();

  state.quality = list.some((q) => q.id === previous) ? previous : list[0]?.id || null;

  list.forEach((q, i) => {
    const label = document.createElement('label');

    label.className = 'chip';

    const input = document.createElement('input');

    input.type = 'radio';
    input.name = 'quality';
    input.value = q.id;
    input.checked = q.id === state.quality;
    input.disabled = state.busy;

    input.addEventListener('change', () => {
      state.quality = q.id;

      updateDownloadButton();
    });

    const span = document.createElement('span');

    span.textContent = q.label + (q.note ? ` (${q.note})` : '');

    label.append(input, span);

    box.append(label);
  });

  updateDownloadButton();
}

// Render video preview

function renderPreview(info) {
  state.info = info;
  state.mode = 'video';

  $('#title').textContent = info.title;

  $('#source').textContent = info.source;

  $('#duration').textContent = fmtDuration(info.duration);

  const img = $('#thumb');

  img.hidden = !info.thumbnail;

  $('#thumb-empty').hidden = !!info.thumbnail;

  if (info.thumbnail) {
    img.src = info.thumbnail;
  } else {
    img.removeAttribute('src');
  }

  $('#mode-tabs').hidden = !info.audio.length;

  document.querySelectorAll('#mode-tabs button').forEach((b) => {
    b.setAttribute('aria-selected', b.dataset.mode === 'video');
  });

  $('#progress').hidden = true;

  $('#save-link').hidden = true;

  setupTrim(info);

  renderOptions();

  $('#preview').hidden = false;
}

// Analyze video

$('#analyze-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (mediaOperation?.kind === 'analyze') {
    cancelMedia();
    return;
  }
  if (state.busy) return;
  if (window.cvLoading.hasButton('load-preview'))
    return showError('Finish or cancel the visual preview in Jobs first.');
  showError('');
  const url = $('#url-input').value.trim();
  if (!url) return showError('Paste a video link first.');
  state.url = url;
  state.info = null;
  state.quality = null;
  $('#preview').hidden = true;
  $('#loading span').textContent = 'Reading the link…';
  $('#loading').hidden = false;
  await runMedia('analyze', { url });
});

// Video and audio tabs

$('#mode-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');

  if (!b || state.busy) return;

  state.mode = b.dataset.mode;

  document.querySelectorAll('#mode-tabs button').forEach((x) => {
    x.setAttribute('aria-selected', x === b);
  });

  renderOptions();
});

// Download progress

function setProgress(pct, msg) {
  $('#bar-fill').style.width = Math.max(0, Math.min(100, pct)) + '%';

  $('#progress-msg').textContent = msg;
}

// Start download

$('#download-btn').addEventListener('click', async () => {
  if (mediaOperation?.kind === 'download') {
    cancelMedia();
    return;
  }
  if (state.busy || !state.quality || !qualityAllowed(state.quality)) return;
  if (window.cvLoading.hasButton('load-preview'))
    return showError('Finish or cancel the visual preview in Jobs first.');
  showError('');
  if (state.trim.enabled && !readTrimInputs()) return;
  const payload = { url: state.url, mode: state.mode, quality: state.quality };
  if (state.trim.enabled) payload.trim = { start: state.trim.start, end: state.trim.end };
  $('#progress').hidden = false;
  $('#save-link').hidden = true;
  setProgress(2, 'Starting…');
  await runMedia('download', payload);
});
