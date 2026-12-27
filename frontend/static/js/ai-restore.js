(() => {
  const el = (id) => document.getElementById(id);
  const panel = el('vg-ai-enhance'),
    locked = el('upscale'),
    form = el('vg-enhance-form');
  const file = el('vg-enhance-file'),
    mode = el('vg-enhance-mode'),
    target = el('vg-enhance-target');
  const start = el('vg-enhance-start'),
    progress = el('vg-enhance-progress'),
    bar = el('vg-enhance-bar');
  const msg = el('vg-enhance-message'),
    error = el('vg-enhance-error'),
    cancel = el('vg-enhance-cancel'),
    save = el('vg-enhance-save');
  let job = null,
    busy = false,
    session = '',
    allowed = false,
    serial = 0,
    pollTimer = null,
    source = null,
    metaSerial = 0;
  let adaptive = false,
    trt = false,
    videoVsr = false,
    videoVsr480 = false,
    revision = '';
  const useVideoVsr = () =>
    videoVsr &&
    source &&
    source.height >= 144 &&
    source.height <= (videoVsr480 ? 480 : 240) &&
    source.width >= source.height &&
    source.width <= (source.height <= 240 ? 512 : source.height <= 360 ? 640 : 854);
  let policy = null,
    remaining = 0,
    trial = false,
    cancelRequested = false,
    submitting = false,
    uploadOperation = null;
  const modelButtons = [...panel.querySelectorAll('[data-vge-mode]')],
    targetButtons = [...panel.querySelectorAll('[data-vge-target]')];
  function syncChoices() {
    const qualityLabel = panel.querySelector('[data-vge-mode="quality"] span');
    if (qualityLabel)
      qualityLabel.textContent = videoVsr
        ? source
          ? useVideoVsr()
            ? 'RealBasicVSR · video restoration'
            : 'Real-ESRGAN x4plus · FP16'
          : 'RealBasicVSR / x4plus · adaptive'
        : trt
          ? 'Real-ESRGAN x4plus · FP16'
          : adaptive
            ? 'Adaptive restoration · x2 / x4plus'
            : 'Adaptive restoration · server selected';
    const engine = panel.querySelector('.vge-engine');
    const info = el('vg-enhance-engine-info');
    if (engine)
      engine.textContent = videoVsr
        ? 'RealBasicVSR + Real-ESRGAN'
        : revision
          ? 'AI restoration'
          : 'Adaptive AI';
    if (info)
      info.textContent =
        mode.value === 'fast'
          ? 'Real-ESRGAN General x4v3 · faster frame restoration.'
          : videoVsr
            ? source
              ? useVideoVsr()
                ? 'RealBasicVSR · temporal video restoration.'
                : 'Real-ESRGAN x4plus · this source is outside the RealBasicVSR input range.'
              : 'RealBasicVSR for supported low-resolution landscape footage; x4plus for other inputs. Choose a source to identify the engine.'
            : trt
              ? 'Real-ESRGAN x4plus · FP16 restoration.'
              : adaptive
                ? 'Real-ESRGAN · adaptive x2 or x4 restoration.'
                : 'The server has not reported a recognized model revision. The backend selects the engine.';
    for (const b of modelButtons) {
      b.disabled = mode.disabled;
      b.setAttribute('aria-pressed', String(b.dataset.vgeMode === mode.value));
    }
    for (const b of targetButtons) {
      const o = [...target.options].find((o) => o.value === b.dataset.vgeTarget);
      b.disabled = target.disabled || !!o?.disabled;
      b.setAttribute('aria-pressed', String(b.dataset.vgeTarget === target.value));
      b.title = o?.disabled ? 'Unavailable for this source or membership.' : '';
    }
    el('vg-enhance-filename').textContent = file.files[0]?.name || 'Drop in a clip';
  }
  for (const b of modelButtons)
    b.onclick = () => {
      if (!b.disabled) {
        mode.value = b.dataset.vgeMode;
        options();
      }
    };
  for (const b of targetButtons)
    b.onclick = () => {
      if (!b.disabled) {
        target.value = b.dataset.vgeTarget;
        targetInfo();
        controls();
      }
    };
  const eligible = () => activeUser?.status === 'approved' && !activeUser.verification_required;
  const same = (t) => t === accessToken && eligible();
  const limitsText = () =>
    policy
      ? `Up to ${policy.seconds} seconds, ${policy.upload_mib} MiB, ${policy.input_short}p input and ${policy.fps} FPS.`
      : '';
  const quotaText = () =>
    trial
      ? remaining === 1
        ? '1 free launch AI job available · up to 4K. Accepted jobs count even if cancelled or unsuccessful.'
        : 'Your one-time AI gift has been used or expired. Choose a membership for continued access.'
      : remaining === null
        ? 'No daily AI limit (administrator).'
        : policy
          ? `${remaining} of ${policy.daily} AI ${policy.daily === 1 ? 'job' : 'jobs'} available today · resets at midnight UTC (8 AM Philippine time). Accepted jobs count even if cancelled or unsuccessful.`
          : '';
  const sourceError = () => {
    const f = file.files[0];
    if (!policy) return '';
    if (f && f.size > policy.upload_mib * 1048576) return `Maximum upload is ${policy.upload_mib} MiB.`;
    if (
      source &&
      (source.duration > policy.seconds + 0.05 ||
        Math.max(source.width, source.height) > policy.input_long ||
        Math.min(source.width, source.height) > policy.input_short)
    )
      return `Use a clip up to ${policy.seconds} seconds and ${policy.input_short}p.`;
    return '';
  };
  const showError = (text) => {
    error.textContent = text || '';
    error.hidden = !text;
  };
  let endEnhance = null,
    enhanceOutcome = null,
    resumed = false;
  function syncEnhanceLoader() {
    if (busy && !endEnhance)
      endEnhance = window.cvLoading.begin({
        job: {
          name: file.files[0]?.name || 'AI video enhancement',
          source: 'Local video',
          details: [
            mode.value === 'fast' ? 'Fast AI' : 'High-quality AI',
            target.value === 'restore' ? 'Restore quality' : target.value + 'p',
            source ? source.duration.toFixed(1) + 's' : null,
            file.files[0] ? (file.files[0].size / 1048576).toFixed(1) + ' MiB' : null,
          ]
            .filter(Boolean)
            .join(' · '),
        },
        title: 'Enhancing your video…',
        minimized: resumed,
        button: 'vg-enhance-start',
        status: () => msg.textContent,
        percent: () => (submitting ? null : bar.value),
      });
    if (busy && job && endEnhance) endEnhance.attach(job);
    if (!busy && endEnhance) {
      endEnhance(enhanceOutcome || { status: 'error', message: 'Processing interrupted.' });
      endEnhance = null;
      enhanceOutcome = null;
      resumed = false;
    }
  }
  function controls() {
    syncEnhanceLoader();
    [file, mode, target].forEach((x) => (x.disabled = busy || !allowed || (trial && remaining === 0)));
    start.disabled = busy
      ? cancelRequested
      : !allowed ||
        remaining === 0 ||
        !!sourceError() ||
        !file.files.length ||
        !!(source && !dimensions(target.value));
    start.textContent = busy ? (cancelRequested ? 'Cancelling…' : 'Cancel') : 'Enhance video';
    start.classList.toggle('vg-cancel-action', busy);
    cancel.hidden = true;
    el('vg-enhance-quota').textContent = quotaText();
    el('vg-trial-plans').hidden = !trial || remaining !== 0;
    syncChoices();
  }
  el('vg-trial-plans').onclick = () => el('open-plans').click();
  function reset() {
    clearTimeout(pollTimer);
    uploadOperation?.controller.abort();
    uploadOperation = null;
    job = null;
    busy = false;
    cancelRequested = false;
    submitting = false;
    source = null;
    metaSerial++;
    form.reset();
    options();
    progress.hidden = true;
    save.hidden = true;
    save.onclick = null;
    showError('');
    bar.value = 0;
    msg.textContent = '';
    controls();
  }
  function dimensions(value) {
    if (!source || !source.width || !source.height) return null;
    if (value === 'restore')
      return Math.max(source.width, source.height) <= (policy?.target === 1080 ? 1920 : 3840) &&
        Math.min(source.width, source.height) <= (policy?.target || 2160)
        ? [source.width, source.height]
        : null;
    const short = Math.min(source.width, source.height),
      n = Number(value);
    if (n <= short) return null;
    const w = Math.round((source.width * n) / short / 2) * 2,
      h = Math.round((source.height * n) / short / 2) * 2;
    return Math.max(w, h) <= (policy?.target === 1080 ? 1920 : 3840) &&
      Math.min(w, h) <= (policy?.target || 2160)
      ? [w, h]
      : null;
  }
  function targetInfo() {
    const hint = el('vg-enhance-target-info');
    if (!source) {
      hint.textContent = 'Choose a video to see its output dimensions.';
      return;
    }
    if (sourceError()) {
      hint.textContent = sourceError();
      return;
    }
    const dims = dimensions(target.value);
    if (!dims) {
      hint.textContent = 'Choose an output within your plan and aspect ratio limits.';
      return;
    }
    const native =
      mode.value === 'fast' ||
      trt ||
      (adaptive && target.value !== 'restore' && (dims[0] > source.width * 2 || dims[1] > source.height * 2))
        ? 4
        : 2;
    const hybrid =
      target.value !== 'restore' && Number(target.value) > Math.min(source.width, source.height) * native;
    const model =
      mode.value === 'fast'
        ? 'General x4v3'
        : useVideoVsr()
          ? 'RealBasicVSR'
          : trt || adaptive
            ? `Real-ESRGAN x${native}plus`
            : 'Server-selected AI';
    hint.textContent = `Output: ${dims[0]} × ${dims[1]} · ${model}. ${hybrid && (trt || adaptive || mode.value === 'fast') ? `Native ${native}× AI + Lanczos to target; some details are reconstructed, not recovered.` : 'AI restoration + resize as needed.'}`;
  }
  function options() {
    for (const o of target.options) {
      o.disabled =
        (o.value !== 'restore' && !!policy && Number(o.value) > policy.target) ||
        (!!source && !dimensions(o.value));
    }
    if (target.selectedOptions[0]?.disabled) target.value = 'restore';
    targetInfo();
    controls();
  }
  window.vgSyncAi = async () => {
    const token = accessToken,
      seq = ++serial;
    if (session !== token) {
      session = token;
      allowed = false;
      adaptive = false;
      trt = false;
      videoVsr = false;
      videoVsr480 = false;
      revision = '';
      policy = null;
      remaining = 0;
      trial = false;
      reset();
    }
    if (!eligible()) {
      allowed = false;
      panel.hidden = true;
      locked.hidden = false;
      reset();
      return;
    }
    if (!allowed && !busy) {
      panel.hidden = true;
      locked.hidden = false;
    }
    try {
      const data = await api('/api/upscale/status');
      if (seq !== serial || !same(token)) return;
      revision = typeof data.model_revision === 'string' ? data.model_revision : '';
      adaptive = revision === 'adaptive-x4-v1';
      videoVsr480 = data.model_revision === 'realbasicvsr-480-local-v2';
      videoVsr = videoVsr480 || data.model_revision === 'realbasicvsr-low-local-v1';
      trt = videoVsr || data.model_revision === 'trt-x4-local-v1';
      allowed = !!data.enabled && !!data.policy;
      policy = data.policy || null;
      remaining = data.remaining;
      trial = data.tier === 'trial';
      panel.hidden = !(allowed || busy || job);
      locked.hidden = !panel.hidden;
      el('vg-enhance-access').textContent =
        data.tier === 'admin' ? 'ADMINISTRATOR ACCESS' : trial ? 'FREE LAUNCH GIFT' : 'MEMBER ACCESS';
      el('vg-enhance-limits').textContent =
        limitsText() +
        (policy ? ` Output up to ${policy.target}p · ${policy.runtime / 60}-minute safety timeout.` : '');
      el('upscale-status-title').textContent = data.members_enabled ? 'Membership required' : 'Coming soon';
      el('vg-upscale-lock-label').textContent = data.members_enabled ? 'MEMBERS ONLY' : 'COMING SOON';
      el('vg-upscale-lock-copy').textContent = data.members_enabled
        ? 'AI enhancement is included with active Plus and Pro memberships. If eligible for the free launch gift, claim it from the gift icon. Open membership plans to send an inquiry.'
        : 'AI enhancement is temporarily unavailable.';
      if (!file.files.length) el('vg-enhance-info').textContent = limitsText();
      options();
      if (data.job_id && !job && !submitting) {
        job = data.job_id;
        resumed = true;
        busy = true;
        panel.hidden = false;
        locked.hidden = true;
        progress.hidden = false;
        save.hidden = true;
        poll(job, token);
      }
      controls();
    } catch (e) {
      if (seq === serial && same(token)) {
        if (!busy) {
          allowed = false;
          panel.hidden = true;
          locked.hidden = false;
        }
        controls();
      }
    }
  };
  file.onchange = () => {
    source = null;
    options();
    const f = file.files[0],
      seq = ++metaSerial;
    const info = el('vg-enhance-info');
    info.textContent = limitsText();
    controls();
    if (!f) return;
    const url = URL.createObjectURL(f),
      v = document.createElement('video');
    v.preload = 'metadata';
    const clean = () => {
      v.removeAttribute('src');
      v.load();
      URL.revokeObjectURL(url);
    };
    v.onloadedmetadata = () => {
      if (seq === metaSerial) {
        source = { width: v.videoWidth, height: v.videoHeight, duration: v.duration };
        info.textContent = `Source: ${source.width} × ${source.height} · ${Number.isFinite(source.duration) ? source.duration.toFixed(1) + 's' : 'unknown duration'} · ${(f.size / 1048576).toFixed(1)} MiB`;
        options();
      }
      clean();
    };
    v.onerror = clean;
    v.src = url;
  };
  mode.onchange = options;
  target.onchange = () => {
    targetInfo();
    controls();
  };
  async function poll(id, token) {
    clearTimeout(pollTimer);
    if (!same(token) || job !== id) return;
    try {
      const d = await api('/api/progress/' + id);
      if (!same(token) || job !== id) return;
      bar.value = d.progress || 0;
      msg.textContent = d.message || d.status;
      if (d.status === 'done' || d.status === 'error' || d.status === 'cancelled') {
        const minimized = endEnhance?.minimized();
        enhanceOutcome = {
          status: d.status,
          message: d.status === 'done' ? 'File ready to save.' : d.message || d.status,
          fileId: d.status === 'done' ? id : null,
        };
        busy = false;
        job = null;
        cancelRequested = false;
        submitting = false;
        controls();
        window.vgSyncAi();
        window.vgSyncGift?.();
        if (d.status === 'done') {
          bar.value = 100;
          if (!minimized) enableSave(save, id, showError);
        } else if (d.status === 'error') showError(d.message || 'AI enhancement failed.');
        return;
      }
    } catch (e) {
      if (!same(token) || job !== id) return;
      if (/not found|expired|unauthorized/i.test(e.message)) {
        enhanceOutcome = { status: 'error', message: e.message };
        busy = false;
        job = null;
        cancelRequested = false;
        submitting = false;
        controls();
        showError(e.message);
        return;
      }
      msg.textContent = 'Connection interrupted. Retrying progress…';
    }
    pollTimer = setTimeout(() => poll(id, token), 2000);
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) {
      requestCancel();
      return;
    }
    if (!allowed || !eligible() || remaining === 0) return;
    const f = file.files[0],
      token = accessToken;
    showError('');
    if (!f) return showError('Choose a video.');
    if (sourceError()) return showError(sourceError());
    if (source && !dimensions(target.value))
      return showError('Choose a larger resolution within your plan limits, or Restore quality.');
    const body = new FormData();
    body.append('video', f);
    body.append('mode', mode.value);
    body.append('target', target.value);
    busy = true;
    job = null;
    cancelRequested = false;
    submitting = true;
    save.hidden = true;
    save.onclick = null;
    bar.value = 0;
    progress.hidden = false;
    msg.textContent = 'Uploading video…';
    controls();
    const op = { key: crypto.randomUUID().replace(/-/g, ''), controller: new AbortController() };
    uploadOperation = op;
    try {
      const r = await fetch(apiUrl('/api/upscale?request_id=' + op.key), {
        method: 'POST',
        headers: authHeaders(),
        body,
        cache: 'no-store',
        signal: op.controller.signal,
      });
      const d = await r.json().catch(() => ({}));
      if (!same(token) || uploadOperation !== op) return;
      if (!r.ok || !d.job_id) throw new Error(d.error || 'Unable to start AI job.');
      uploadOperation = null;
      job = d.job_id;
      submitting = false;
      if (remaining !== null) remaining = Math.max(0, remaining - 1);
      controls();
      window.vgSyncGift?.();
      if (cancelRequested) await sendCancel(job, token);
      poll(job, token);
    } catch (e) {
      if (same(token) && uploadOperation === op) {
        uploadOperation = null;
        enhanceOutcome = { status: 'error', message: e.message };
        busy = false;
        submitting = false;
        cancelRequested = false;
        controls();
        showError(e.message);
        msg.textContent = 'Unable to start processing.';
        window.vgSyncAi();
      }
    }
  };
  async function sendCancel(id, token) {
    try {
      await api('/api/cancel/' + id, {});
      if (same(token) && job === id) msg.textContent = 'Cancellation requested…';
    } catch (e) {
      if (same(token) && job === id) {
        cancelRequested = false;
        controls();
        showError('Could not confirm cancellation. Click Cancel to retry.');
        msg.textContent = 'Could not confirm cancellation. Click Cancel to retry.';
      }
    }
  }
  async function requestCancel() {
    if (!busy || cancelRequested) return;
    cancelRequested = true;
    controls();
    showError('');
    msg.textContent = 'Cancelling…';
    const token = accessToken;
    if (job) {
      void sendCancel(job, token);
      return;
    }
    const op = uploadOperation;
    if (!op) return;
    try {
      const data = await api('/api/upscale/request-cancel/' + op.key, {});
      if (!same(token)) return;
      // A normal upload response may have arrived while cancellation was sent.
      if (uploadOperation !== op) return;
      uploadOperation = null;
      op.controller.abort();
      submitting = false;
      if (data.job_id) {
        job = data.job_id;
        poll(job, token);
      } else {
        enhanceOutcome = { status: 'cancelled', message: 'Upload cancelled.' };
        busy = false;
        cancelRequested = false;
        job = null;
        bar.value = 0;
        msg.textContent = 'Upload cancelled.';
        controls();
        window.vgSyncAi();
        window.vgSyncGift?.();
      }
    } catch (e) {
      if (same(token) && uploadOperation === op) {
        cancelRequested = false;
        controls();
        showError('Could not confirm cancellation. Click Cancel to retry.');
        msg.textContent = 'Could not confirm cancellation. Click Cancel to retry.';
      }
    }
  }
  cancel.onclick = requestCancel;
  window.vgSyncAi();
})();
