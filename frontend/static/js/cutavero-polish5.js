/* Presentation only. Reveal visible cards once, including dynamically added cards. */
(() => {
  'use strict';
  if (!window.IntersectionObserver || !Element.prototype.animate || !window.matchMedia) return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const selector=['#public-landing .vg-section-heading','#public-landing .vg-feature-grid article','#public-landing .vg-plan-preview','#public-landing .vg-legal','#app-content .vg-platforms','#app-content #preview','#app-content #vg-ai-enhance','#app-content #upscale','#app-content #vg-video-smoothing','#cv-jobs-panel .cv-jobs-stats>div','#cv-jobs-panel .cv-job-card','#cv-jobs-empty','#plan-cards .plan-card','#profile-data .profile-card','#settings-panel .settings-card','#notifications-panel .panel','#admin-stats .admin-stat','#admin-panel .admin-list','#admin-panel .vg-admin-page','#vg-ai-panel .vg-ai-features>div','.vg-short-info section'].join(',');
  const seen=new WeakSet(), observed=new WeakSet(), active=new Set();
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){if(!entry.isIntersecting)continue;const el=entry.target;observer.unobserve(el);seen.add(el);
      if(reduced.matches||el.matches(':focus-within'))continue;
      const animation=el.animate([{opacity:.35,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:420,easing:'cubic-bezier(.2,.75,.25,1)'});
      active.add(animation);animation.finished.then(()=>active.delete(animation),()=>active.delete(animation));
    }
  },{threshold:0.08});
  function register(root){if(!(root instanceof Element))return;const targets=root.matches(selector)?[root,...root.querySelectorAll(selector)]:root.querySelectorAll(selector);for(const el of targets){if(seen.has(el)||observed.has(el))continue;observed.add(el);observer.observe(el);}}
  register(document.body);
  // Only additions, never text/status changes or polling attributes.
  new MutationObserver(records=>{for(const record of records){for(const node of record.addedNodes)register(node);}}).observe(document.body,{childList:true,subtree:true});
  const stop=()=>{if(reduced.matches)for(const animation of active)animation.cancel();};
  if(reduced.addEventListener)reduced.addEventListener('change',stop);else reduced.addListener(stop);
})();
