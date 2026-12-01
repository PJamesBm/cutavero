const $ = (s) => document.querySelector(s);
const state = { url: "", info: null, mode: "video", quality: null, timer: null };

async function api(path, body) {
  const res = await fetch(path, body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : undefined);
  let data = {};
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

function showError(msg) { const e = $("#error"); e.textContent = msg || ""; e.hidden = !msg; }

function fmtDuration(s) {
  if (!s) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

function renderOptions() {
  const list = state.mode === "audio" ? state.info.audio : state.info.qualities;
  const box = $("#options");
  box.replaceChildren();
  state.quality = list[0].id;
  list.forEach((q, i) => {
    const label = document.createElement("label");
    label.className = "chip";
    const input = document.createElement("input");
    input.type = "radio"; input.name = "quality"; input.value = q.id; input.checked = i === 0;
    input.addEventListener("change", () => { state.quality = q.id; });
    const span = document.createElement("span");
    span.textContent = q.label + (q.note ? ` (${q.note})` : "");
    label.append(input, span);
    box.append(label);
  });
}

function renderPreview(info) {
  state.info = info; state.mode = "video";
  $("#title").textContent = info.title;
  $("#source").textContent = info.source;
  $("#duration").textContent = fmtDuration(info.duration);
  const img = $("#thumb");
  img.hidden = !info.thumbnail; $("#thumb-empty").hidden = !!info.thumbnail;
  if (info.thumbnail) img.src = info.thumbnail;
  $("#mode-tabs").hidden = !info.audio.length;
  document.querySelectorAll("#mode-tabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.mode === "video"));
  $("#progress").hidden = true;
  $("#download-btn").disabled = false;
  renderOptions();
  $("#preview").hidden = false;
}

$("#analyze-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  clearInterval(state.timer);
  showError(""); $("#preview").hidden = true;
  const url = $("#url-input").value.trim();
  if (!url) return showError("Paste a video link first.");
  state.url = url;
  $("#loading").hidden = false; $("#analyze-btn").disabled = true;
  try { renderPreview(await api("/api/analyze", { url })); }
  catch (err) { showError(err.message); }
  finally { $("#loading").hidden = true; $("#analyze-btn").disabled = false; }
});

$("#mode-tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  state.mode = b.dataset.mode;
  document.querySelectorAll("#mode-tabs button").forEach((x) => x.setAttribute("aria-selected", x === b));
  renderOptions();
});

function setProgress(pct, msg) { $("#bar-fill").style.width = pct + "%"; $("#progress-msg").textContent = msg; }

$("#download-btn").addEventListener("click", async () => {
  showError("");
  const btn = $("#download-btn");
  btn.disabled = true; $("#progress").hidden = false; $("#save-link").hidden = true;
  setProgress(2, "Starting...");
  try {
    const { job_id } = await api("/api/download", { url: state.url, mode: state.mode, quality: state.quality });
    state.timer = setInterval(async () => {
      try {
        const p = await api("/api/progress/" + job_id);
        setProgress(p.progress, p.message);
        if (p.status === "done") {
          clearInterval(state.timer);
          const link = $("#save-link"); link.href = "/api/file/" + job_id; link.hidden = false;
          btn.disabled = false; window.location.href = link.href;
        } else if (p.status === "error") {
          clearInterval(state.timer); btn.disabled = false;
          $("#progress").hidden = true; showError(p.message);
        }
      } catch (err) { clearInterval(state.timer); btn.disabled = false; showError(err.message); }
    }, 1000);
  } catch (err) { btn.disabled = false; $("#progress").hidden = true; showError(err.message); }
});

/* ---------- Upscaler ---------- */
(function () {
  const fileInput = $("#file-input"), upErr = $("#up-error");
  const upError = (m) => { upErr.textContent = m || ""; upErr.hidden = !m; };
  const upProgress = (pct, msg) => { $("#up-fill").style.width = pct + "%"; $("#up-msg").textContent = msg; };
  let timer = null;

  fileInput.addEventListener("change", () => {
    $("#file-name").textContent = fileInput.files[0] ? fileInput.files[0].name : "Choose a video file";
  });

  function poll(jobId) {
    timer = setInterval(async () => {
      try {
        const p = await api("/api/progress/" + jobId);
        upProgress(p.progress, p.message);
        if (p.status === "done") {
          clearInterval(timer);
          const a = $("#up-save"); a.href = "/api/file/" + jobId; a.hidden = false;
          $("#upscale-btn").disabled = false; window.location.href = a.href;
        } else if (p.status === "error") {
          clearInterval(timer); $("#upscale-btn").disabled = false;
          $("#up-progress").hidden = true; upError(p.message);
        }
      } catch (e) { clearInterval(timer); $("#upscale-btn").disabled = false; upError(e.message); }
    }, 1000);
  }

  $("#upscale-form").addEventListener("submit", (e) => {
    e.preventDefault();
    clearInterval(timer); upError("");
    const file = fileInput.files[0];
    if (!file) return upError("Choose a video file first.");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("target", document.querySelector('input[name="target"]:checked').value);
    $("#upscale-btn").disabled = true; $("#up-save").hidden = true; $("#up-progress").hidden = false;
    upProgress(0, "Uploading... 0%");
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upscale");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) upProgress(ev.loaded / ev.total * 100, `Uploading... ${Math.round(ev.loaded / ev.total * 100)}%`);
    };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch (e) {}
      if (xhr.status !== 200) {
        $("#upscale-btn").disabled = false; $("#up-progress").hidden = true;
        return upError(data.error || "Upload failed. Try again.");
      }
      upProgress(0, "Starting..."); poll(data.job_id);
    };
    xhr.onerror = () => { $("#upscale-btn").disabled = false; $("#up-progress").hidden = true; upError("Upload failed. Check your connection."); };
    xhr.send(fd);
  });
})();
