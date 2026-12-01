(function () {

  const MAX_PREVIEW_DURATION = 120;
  const MAX_PREVIEW_BYTES = 50 * 1024 * 1024;
  const FRAME_COUNT = 10;

  const section = document.querySelector("#trim-controls");
  const timeline = document.querySelector(".trim-timeline");

  let previewUrl = null;
  let previewOffset = 0;
  let previewEnd = 0;
  let generation = 0;
  let playingSelection = false;
  let frameGeneration = 0;
  let previewOperation = null;

  // Create visual editor

  const editor = document.createElement("div");

  editor.className = "visual-editor";

  editor.innerHTML = `
    <div class="visual-toolbar">
      <button type="button"
              id="load-preview"
              class="secondary-btn">
        Load visual preview
      </button>
    </div>

    <p id="visual-status"
       class="visual-status"
       aria-live="polite">
      Load a preview to see the actual video frames.
    </p>

    <div id="visual-player-wrap" hidden>

      <video id="visual-player"
             controls
             playsinline
             preload="metadata">
      </video>

      <div class="visual-playback">

        <span id="visual-time">
          00:00:00
        </span>

        <button type="button"
                id="play-selection"
                class="secondary-btn">
          Preview selection
        </button>

      </div>

    </div>
  `;

  section.prepend(editor);

  const player = $("#visual-player");
  const playerWrap = $("#visual-player-wrap");
  const loadButton = $("#load-preview");
  const status = $("#visual-status");

  // Frame strip

  const frameStrip = document.createElement("div");

  frameStrip.className = "visual-frames";

  timeline.prepend(frameStrip);

  const selection = $("#trim-selection");

  const startHandle = document.createElement("div");
  const endHandle = document.createElement("div");

  startHandle.className = "trim-handle start-handle";
  endHandle.className = "trim-handle end-handle";

  selection.append(startHandle, endHandle);

  const playhead = document.createElement("div");

  playhead.className = "visual-playhead";
  playhead.hidden = true;

  timeline.append(playhead);

  function setStatus(message) {

    status.textContent = message;

  }

  function wait(ms) {

    return new Promise(resolve => {
      setTimeout(resolve, ms);
    });

  }

  // Reset preview

  function clearPreview() {

    if (previewOperation) {
      const old = previewOperation;
      old.cancelled = true;
      old.controller.abort();
      if (old.id) void api('/api/cancel/' + old.id, {}).catch(() => {});
      previewOperation = null;
    }
    generation++;
    frameGeneration++;

    playingSelection = false;

    player.pause();
    player.removeAttribute("src");
    player.load();

    if (previewUrl) {

      URL.revokeObjectURL(previewUrl);

      previewUrl = null;

    }

    frameStrip.replaceChildren();

    playerWrap.hidden = true;
    playhead.hidden = true;

    loadButton.disabled = false;
    loadButton.textContent = "Load visual preview";

    setStatus(
      "Load a preview to see the actual video frames."
    );

  }

  // Reset when another video is analyzed

  $("#analyze-form").addEventListener(
    "submit",
    () => {if(!previewOperation && mediaOperation?.kind==='analyze' && !mediaOperation.cancelRequested)clearPreview();}
  );

  $("#trim-enabled").addEventListener("change", () => {

    if (!$("#trim-enabled").checked) {

      player.pause();

    }

  });

  // Wait for preview processing

  async function waitForJob(jobId, current) {

    while (current === generation) {

      const result = await api(
        "/api/progress/" + jobId
      );

      if (result.status === "done") {

        return;

      }

      if (result.status === "error" || result.status === "cancelled") {

        throw new Error(result.message);

      }

      setStatus(
        "Generating preview... "
        + Math.round(result.progress || 0)
        + "%"
      );

      await wait(1000);

    }

    throw new Error("Preview replaced.");

  }

  // Fetch preview with a browser memory limit

  async function fetchPreview(jobId, current) {

    const { token } = await api(
      "/api/file-ticket/" + jobId,
      {}
    );

    const url = apiUrl(
      "/api/file/" + jobId
    ) + "?token=" + encodeURIComponent(token);

    const response = await fetch(url, {signal: previewOperation?.controller.signal});

    if (!response.ok) {

      throw new Error("Could not retrieve preview.");

    }

    const size = Number(
      response.headers.get("Content-Length") || 0
    );

    if (size > MAX_PREVIEW_BYTES) {

      await response.body?.cancel();

      throw new Error(
        "Preview is too large. Select a shorter section."
      );

    }

    const reader = response.body.getReader();

    const chunks = [];

    let total = 0;

    try {

      while (true) {

        const { done, value } = await reader.read();

        if (done) break;

        total += value.byteLength;

        if (
          total > MAX_PREVIEW_BYTES
          || current !== generation
        ) {

          throw new Error(
            "Preview size limit exceeded or preview replaced."
          );

        }

        chunks.push(value);

      }

    } finally {

      await reader.cancel().catch(() => {});

    }

    return new Blob(chunks, {
      type: response.headers.get("Content-Type")
        || "video/mp4"
    });

  }

  // Load visual preview

  loadButton.addEventListener("click", async () => {

    if (previewOperation) {
      const op=previewOperation;
      if(op.cancelled)return;
      op.cancelled=true;
      loadButton.disabled=true;
      loadButton.textContent='Cancelling…';
      setStatus('Cancelling preview…');
      if(op.id) {
        try {await api('/api/cancel/'+op.id,{});}
        catch(e){op.cancelled=false;loadButton.disabled=false;loadButton.textContent='Cancel';setStatus('Could not confirm cancellation. Try again.');return;}
      }
      op.controller.abort();
      return;
    }
    if (state.busy || !state.info) return;

    if (!readTrimInputs()) return;

    clearPreview();

    const current = generation;

    const duration = state.trim.duration;

    const start = duration <= MAX_PREVIEW_DURATION
      ? 0
      : state.trim.start;

    const end = Math.min(
      duration,
      start + MAX_PREVIEW_DURATION
    );

    // Choose a lightweight available quality

    const qualities = state.info.qualities
      .map(q => Number(q.id))
      .filter(q => Number.isFinite(q) && q <= 480)
      .sort((a, b) => b - a);

    if (!qualities.length) {

      setStatus(
        "No lightweight preview quality is available. "
        + "You can still use timestamp trimming."
      );

      return;

    }

    const op={id:null,cancelled:false,controller:new AbortController()};
    previewOperation=op;
    const endLoading=window.cvLoading.begin({job:{name:state.info.title,source:state.info.source,details:qualities[0]+'p · '+formatTimestamp(start)+' – '+formatTimestamp(end)},title:'Preparing visual preview…',button:'load-preview',status:()=>status.textContent,percent:()=>{const m=status.textContent.match(/(\d+)%/);return m?Number(m[1]):null;}});
    let outcome={status:'error',message:'Preview interrupted.'};
    loadButton.disabled = false;
    loadButton.textContent='Cancel';
    setStatus("Preparing video preview...");

    try {

      const { job_id } = await api(
        "/api/download",
        {
          url: state.url,
          history_name: String(state.info.title||'').slice(0,240),
          mode: "video",
          quality: String(qualities[0]),
          trim: {
            start: start,
            end: end
          }
        }
      );

      op.id=job_id; endLoading.attach(job_id);
      if(op.cancelled || current!==generation) {
        await api('/api/cancel/'+job_id,{});
        if(current===generation) await waitForJob(job_id,current);
        return;
      }
      await waitForJob(job_id, current);
      if(op.cancelled)return;

      const blob = await fetchPreview(
        job_id,
        current
      );

      if (current !== generation) return;

      previewOffset = start;
      previewEnd = end;

      previewUrl = URL.createObjectURL(blob);

      player.src = previewUrl;

      playerWrap.hidden = false;

      setStatus("Loading video player...");
      outcome={status:'done',message:'Visual preview ready.',workspace:true};

    } catch (error) {

      outcome={status:op.cancelled?'cancelled':'error',message:op.cancelled?'Preview cancelled.':error.message};
      if (current === generation) {

        setStatus(op.cancelled?"Preview cancelled.":error.message);

      }

    } finally {

      endLoading(op.cancelled?{status:'cancelled',message:'Preview cancelled.'}:outcome);
      if(previewOperation===op)previewOperation=null;
      if (current === generation) {
        if(op.cancelled)setStatus('Preview cancelled.');
        loadButton.disabled = false;

        loadButton.textContent = "Reload visual preview";

      }

    }

  });

  // Wait until a video frame is ready

  function seekVideo(video, time) {

    return new Promise((resolve, reject) => {

      const timeout = setTimeout(() => {

        video.removeEventListener("seeked", onSeek);

        reject(new Error("Frame extraction timed out."));

      }, 10000);

      function onSeek() {

        clearTimeout(timeout);

        resolve();

      }

      if (
        Math.abs(video.currentTime - time) < 0.01
        && video.readyState >= 2
      ) {

        clearTimeout(timeout);

        resolve();

        return;

      }

      video.addEventListener(
        "seeked",
        onSeek,
        { once: true }
      );

      video.currentTime = time;

    });

  }

  // Extract real video frames using Canvas

  async function generateFrames() {

    const current = ++frameGeneration;

    const source = document.createElement("video");

    source.muted = true;
    source.playsInline = true;
    source.preload = "auto";

    try {

      await new Promise((resolve, reject) => {

        const timeout = setTimeout(() => {

          reject(new Error("Preview loading timed out."));

        }, 15000);

        source.onloadeddata = () => {

          clearTimeout(timeout);

          resolve();

        };

        source.onerror = () => {

          clearTimeout(timeout);

          reject(new Error("Unsupported preview format."));

        };

        source.src = previewUrl;

      });

      if (current !== frameGeneration) return;

      frameStrip.replaceChildren();

      const canvas = document.createElement("canvas");

      canvas.width = 160;
      canvas.height = 90;

      const ctx = canvas.getContext("2d");

      for (let i = 0; i < FRAME_COUNT; i++) {

        if (current !== frameGeneration) return;

        const time = Math.min(
          source.duration - 0.05,
          (i + 0.5) / FRAME_COUNT * source.duration
        );

        await seekVideo(
          source,
          Math.max(0, time)
        );

        if (current !== frameGeneration) return;

        ctx.fillStyle = "#080a0f";

        ctx.fillRect(0, 0, 160, 90);

        const scale = Math.min(
          160 / source.videoWidth,
          90 / source.videoHeight
        );

        const w = source.videoWidth * scale;
        const h = source.videoHeight * scale;

        ctx.drawImage(
          source,
          (160 - w) / 2,
          (90 - h) / 2,
          w,
          h
        );

        const img = document.createElement("img");

        img.src = canvas.toDataURL(
          "image/jpeg",
          0.75
        );

        img.alt = "Frame at " + formatTimestamp(
          previewOffset + time
        );

        frameStrip.append(img);

      }

      // Place frames at the correct position
      // on the full-video timeline.

      frameStrip.style.left =
        previewOffset / state.trim.duration * 100 + "%";

      frameStrip.style.width =
        (previewEnd - previewOffset)
        / state.trim.duration * 100 + "%";

    } catch (error) {

      if (current === frameGeneration) {

        setStatus(
          "Video loaded, but timeline frames "
          + "could not be generated."
        );

      }

    } finally {

      source.removeAttribute("src");

      source.load();

    }

  }

  // Player ready

  player.addEventListener("loadeddata", () => {

    if (!previewUrl) return;

    setStatus(
      "Preview: "
      + formatTimestamp(previewOffset)
      + " – "
      + formatTimestamp(previewEnd)
    );

    playhead.hidden = false;

    generateFrames();

  });

  player.addEventListener("error", () => {

    if (!previewUrl) return;

    setStatus(
      "Your browser cannot play this preview format. "
      + "Timestamp trimming is still available."
    );

  });

  // Playback indicator

  player.addEventListener("timeupdate", () => {

    const time = previewOffset + player.currentTime;

    $("#visual-time").textContent =
      formatTimestamp(time);

    playhead.style.left =
      time / state.trim.duration * 100 + "%";

    if (
      playingSelection
      && time >= state.trim.end
    ) {

      player.pause();

      playingSelection = false;

    }

  });

  // Play only the selected portion

  $("#play-selection").addEventListener(
    "click",
    async () => {

      if (!readTrimInputs()) return;

      if (
        state.trim.start < previewOffset
        || state.trim.end > previewEnd
        || state.trim.end - previewOffset
           > player.duration + 0.2
      ) {

        setStatus(
          "The selection extends beyond the loaded preview. "
          + "Choose a shorter section and reload the preview."
        );

        return;

      }

      try {

        player.currentTime =
          state.trim.start - previewOffset;

        playingSelection = true;

        await player.play();

      } catch (error) {

        playingSelection = false;

        setStatus("Playback could not start.");

      }

    }
  );

  // Draggable trimming handles

  function attachHandle(handle, type) {

    handle.addEventListener("pointerdown", event => {

      if (state.busy) return;

      event.preventDefault();
      event.stopPropagation();

      player.pause();

      handle.setPointerCapture(event.pointerId);

      function move(e) {

        const rect = timeline.getBoundingClientRect();

        const fraction = Math.max(
          0,
          Math.min(
            1,
            (e.clientX - rect.left) / rect.width
          )
        );

        const time = Math.round(
          fraction * state.trim.duration
        );

        if (type === "start") {

          state.trim.start = Math.min(
            time,
            state.trim.end - 1
          );

        } else {

          state.trim.end = Math.max(
            time,
            state.trim.start + 1
          );

        }

        updateTrimUI();

        if (
          previewUrl
          && time >= previewOffset
          && time <= previewEnd
          && player.readyState >= 2
        ) {

          player.currentTime = Math.min(
            player.duration,
            time - previewOffset
          );

        }

      }

      function stop() {

        handle.removeEventListener(
          "pointermove",
          move
        );

        handle.removeEventListener(
          "pointerup",
          stop
        );

        handle.removeEventListener(
          "pointercancel",
          stop
        );

      }

      handle.addEventListener("pointermove", move);

      handle.addEventListener("pointerup", stop);

      handle.addEventListener("pointercancel", stop);

    });

  }

  attachHandle(startHandle, "start");
  attachHandle(endHandle, "end");

  // Click timeline to seek

  timeline.addEventListener("click", event => {

    if (
      !previewUrl
      || state.busy
      || event.target.closest(".trim-handle")
    ) return;

    const rect = timeline.getBoundingClientRect();

    const fraction = Math.max(
      0,
      Math.min(
        1,
        (event.clientX - rect.left) / rect.width
      )
    );

    const time = fraction * state.trim.duration;

    if (time >= previewOffset && time <= previewEnd) {

      player.currentTime = Math.min(
        player.duration,
        time - previewOffset
      );

    }

  });

  window.addEventListener("pagehide", clearPreview);

})();