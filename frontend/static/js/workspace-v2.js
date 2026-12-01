/* Local presentation controls only; no API requests, auth or processing changes. */
(() => {
  'use strict';
  const app = document.getElementById('app-content');
  const layout = app.querySelector('.cvws-layout');
  const splitter = document.getElementById('cv2-splitter');
  const toggle = document.getElementById('cv2-inspector-toggle');
  let width = 390, drag = null;
  // Reuse the actual export controls; do not clone controls or attach duplicate listeners.
  const preview = document.getElementById('preview');
  const exportPanel = document.getElementById('cv2-export');
  const optionsSlot = document.getElementById('cv2-export-options');
  const actionSlot = document.getElementById('cv2-export-action');
  const moved = [
    [document.getElementById('mode-tabs'), optionsSlot],
    [document.getElementById('options').closest('fieldset'), optionsSlot],
    [document.getElementById('download-btn'), actionSlot]
  ].map(([node, slot]) => {
    const anchor = document.createComment('Original export control location');
    node.before(anchor);
    return {node, slot, anchor};
  });
  function placeExport() {
    const inInspector = layout.clientWidth >= 850 && !app.classList.contains('cv2-inspector-closed');
    for (const {node,slot,anchor} of moved) {
      if (inInspector && node.parentNode !== slot) slot.append(node);
      else if (!inInspector && node.previousSibling !== anchor) anchor.after(node);
    }
    exportPanel.hidden = !inInspector || preview.hidden;
  }
  new MutationObserver(placeExport).observe(preview,{attributes:true,attributeFilter:['hidden']});
  function resize(value) {
    const max = Math.max(300, Math.min(580, layout.clientWidth * .44));
    width = Math.round(Math.max(300, Math.min(max, value)));
    app.style.setProperty('--cv2-inspector', width + 'px');
    splitter.setAttribute('aria-valuemax', String(Math.round(max)));
    splitter.setAttribute('aria-valuenow', String(width));
  }
  // Cutavero interaction polish v1: animate real grid tracks, not cloned media controls.
  const inspector = document.getElementById('cv2-inspector');
  let transitionBusy = false;
  toggle.addEventListener('click', () => {
    if (transitionBusy) return;
    transitionBusy = true;
    const wasClosed = app.classList.contains('cv2-inspector-closed');
    const wide = layout.clientWidth >= 850;
    const oldHeight = wasClosed ? 0 : inspector.getBoundingClientRect().height;
    app.classList.add('cv23-moving');
    // Establish the previous layout before changing the grid's target tracks.
    void layout.offsetWidth;
    const closed = app.classList.toggle('cv2-inspector-closed');
    const label = closed ? 'Show inspector' : 'Hide inspector';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.setAttribute('aria-expanded', String(!closed));
    if (!closed) resize(width);
    placeExport();
    inspector.inert = closed;
    splitter.inert = closed;
    const finish = () => {
      app.classList.remove('cv23-moving');
      transitionBusy = false;
    };
    if (!wide && typeof inspector.animate === 'function') {
      const height = closed ? oldHeight : inspector.getBoundingClientRect().height;
      const animation = inspector.animate([
        {height: (closed ? height : 0) + 'px', opacity: closed ? 1 : 0},
        {height: (closed ? 0 : height) + 'px', opacity: closed ? 0 : 1}
      ], {duration: 340, easing: 'cubic-bezier(.22,.8,.25,1)', fill: 'both'});
      animation.finished.then(() => { finish(); animation.cancel(); }, () => finish());
    } else {
      // Also clean up if the user changes route during the transition.
      setTimeout(finish, 360);
    }
  });
  splitter.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = {x: e.clientX, width: app.querySelector('.cvws-enhance').getBoundingClientRect().width};
    splitter.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  splitter.addEventListener('pointermove', e => { if (drag) resize(drag.width + drag.x - e.clientX); });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) splitter.addEventListener(event, () => {drag = null;});
  splitter.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    resize(e.key === 'Home' ? 300 : e.key === 'End' ? 580 : width + (e.key === 'ArrowLeft' ? 20 : -20));
  });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => {if (layout.clientWidth >= 850) resize(width);placeExport();}).observe(layout);
  placeExport();
  const search = document.getElementById('cv2-job-search');
  const list = document.getElementById('cv-jobs-list');
  const note = document.getElementById('cv2-job-no-match');
  function filter() {
    const query = search.value.trim().toLowerCase();
    let visible = 0, total = 0;
    for (const card of list.querySelectorAll('.cv-job-card')) {
      const match = !query || card.textContent.toLowerCase().includes(query);
      card.classList.toggle('cv2-filtered', !match);
      if (!card.hidden) {total++; if (match) visible++;}
    }
    note.hidden = !query || visible > 0 || total === 0;
  }
  search.addEventListener('input', filter);
  new MutationObserver(filter).observe(list,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']});
})();
