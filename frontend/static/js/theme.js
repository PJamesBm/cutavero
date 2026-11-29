(function () {
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  var theme = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
  var motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  var motion = 'system';
  try { motion = localStorage.getItem('cv-motion-preference') || 'system'; } catch (_) {}
  if (!['system','full','reduced'].includes(motion)) motion = 'system';
  function applyMotion() {
    document.documentElement.dataset.cvMotion = motion === 'system' ? (motionQuery.matches ? 'reduced' : 'full') : motion;
    window.dispatchEvent(new Event('cv-motion-change'));
  }
  applyMotion();
  if (motionQuery.addEventListener) motionQuery.addEventListener('change',applyMotion); else motionQuery.addListener(applyMotion);
  document.addEventListener('DOMContentLoaded',function(){
    const selects=document.querySelectorAll('[data-cv-motion-select]');
    for(const select of selects){select.value=motion;select.addEventListener('change',()=>{motion=select.value;try{localStorage.setItem('cv-motion-preference',motion);}catch(_){}for(const other of selects)other.value=motion;applyMotion();});}
  });
  // Only app documents use a tab-scoped session; suppress landing flash on reload.
  if (/^\/(?:index\.html|signin\.html|signup\.html|admin-login\.html)?$/.test(location.pathname)) {
    try { if(sessionStorage.getItem('cv-session-v1')) document.documentElement.dataset.cvRestoring='true'; } catch (_) {}
  }
  document.addEventListener("DOMContentLoaded", function () {
    document.getElementById("theme-toggle").addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  });
})();
