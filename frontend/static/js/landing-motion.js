/* Cutavero public presentation only. No API, auth, storage or workspace changes. */
(() => {
  'use strict';
  if (document.body.dataset.cvPage !== 'home') return;
  const root = document.getElementById('public-landing');
  if (!root || root.classList.contains('cm-ready')) return;
  const top = root.querySelector('.vg-landing-top');
  const intro = top?.querySelector('.vg-intro');
  const demo = top?.querySelector('.cv-hero-demo');
  const cards = [...root.querySelectorAll('#vg-benefits .vg-feature-grid > article')];
  if (!intro || !demo || cards.length !== 4) return;
  const node = (tag, cls, html = '') => {
    const el = document.createElement(tag); el.className = cls; el.innerHTML = html; return el;
  };
  const lineBreak = intro.querySelector('h1 br');
  if (lineBreak) lineBreak.after(document.createTextNode(' '));
  const facts = intro.querySelector('.vg-landing-facts');
  const note = intro.querySelector('.vg-landing-note');
  const stage = node('div','cm-hero-stage cm-stage');
  const tilt = node('div','cm-tilt');
  const halo = node('div','cm-halo'); halo.setAttribute('aria-hidden','true');
  const frame = node('div','cm-frame');
  demo.before(stage); stage.append(halo, tilt); tilt.append(frame); frame.append(demo);
  const rail = node('div','cm-rail','<b>WORKSPACE</b><span class="cm-rail-active"><i>▣</i> Media</span><span><i>✦</i> AI Clips</span><span><i>▤</i> Video editor</span><span><i>≡</i> Jobs</span>');
  rail.setAttribute('aria-hidden','true'); demo.querySelector('.cv-demo-media').before(rail);
  const landscape = demo.querySelector('.cv-demo-media svg');
  // An illustrative scene, not processed output. Reuse the existing accessible SVG.
  if (landscape) landscape.innerHTML = `<defs><linearGradient id="cm-sky" x1="0" y1="0" x2="0.15" y2="1"><stop stop-color="#14223f"/><stop offset=".55" stop-color="#536492"/><stop offset="1" stop-color="#c7aab6"/></linearGradient><radialGradient id="cm-sun"><stop stop-color="#fef0da"/><stop offset="1" stop-color="#d8c4df"/></radialGradient><linearGradient id="cm-water" x2="0" y2="1"><stop stop-color="#7284aa"/><stop offset="1" stop-color="#172d4b"/></linearGradient></defs><rect width="480" height="210" fill="url(#cm-sky)"/><g class="cm-sky"><circle cx="338" cy="69" r="30" fill="url(#cm-sun)"/><path d="M0 130 67 82 109 109 169 47 217 108 259 84 305 121 374 93 480 133V210H0Z" fill="#54678d"/><path d="M0 145 83 108 139 136 221 78 305 140 405 109 480 148V210H0Z" fill="#354c72"/></g><rect y="144" width="480" height="66" fill="url(#cm-water)"/><g class="cm-reflection" opacity=".48" fill="#e1d3e5"><path d="M309 151h59l-14 2h-37zM292 159h93l-23 2h-61zM274 170h119l-35 3h-67zM260 183h152l-30 3H275zM239 201h184l-44 3H259z"/></g><path d="M0 142 36 153 61 179 100 210H0Z" fill="#14283f"/><path d="M480 140 440 158 417 181 384 210H480Z" fill="#182b43"/>`;
  const flag = node('div','cm-float-tag','<span class="cm-dot"></span><span>Source → ready to create</span>'); flag.setAttribute('aria-hidden','true'); frame.append(flag);
  const factRow = node('div','cm-facts'); if(facts) factRow.append(facts); if(note) factRow.append(note); stage.after(factRow);
  const wave = Array.from({length:48}, (_,i)=>`<i style="--h:${18+Math.round(74*Math.abs(Math.sin(i*.71)*Math.cos(i*.14)))}%;--d:${-i*.06}s"></i>`).join('');
  const scenes = [
    `<div class="cm-demo-title">Import media <span>01 / 04</span></div><div class="cm-url"><span>https://… / video</span><b>Analyze</b></div><div class="cm-mini-platforms">${['YouTube','Twitch','TikTok','Instagram','+5'].map(x=>`<span>${x}</span>`).join('')}</div><div class="cm-demo-list"><span>Available source quality</span><div class="cm-choice"><span>720p</span><b>1080p</b><span>1440p</span><span>2160p</span></div></div><div class="cm-progress"><i></i></div>`,
    `<div class="cm-demo-title">Select your moment <span>02 / 04</span></div><div class="cm-film-scene">${landscape?.outerHTML.replaceAll('cm-sky','cm-sky-trim').replaceAll('cm-sun','cm-sun-trim').replaceAll('cm-water','cm-water-trim') || ''}<span class="cm-frame-time">00:08</span></div><div class="cm-ruler"><span>00:00</span><span>00:12</span><span>00:24</span></div><div class="cm-film-strip">${'<i></i>'.repeat(10)}<b></b><em></em></div>`,
    `<div class="cm-demo-title">Extract audio <span>03 / 04</span></div><div class="cm-wave">${wave}</div><div class="cm-ruler"><span>00:00</span><span>Audio preview</span><span>00:24</span></div><div class="cm-choice"><b>MP3</b><span>M4A</span></div><div class="cm-progress"><i></i></div>`,
    `<div class="cm-demo-title">Adaptive restoration <span>04 / 04</span></div><div class="cm-compare"><div class="cm-compare-image"></div><div class="cm-compare-before"></div><i></i><span>Source</span><span>Illustrative output</span></div><div class="cm-model-row"><span>RealBasicVSR</span><span>Real-ESRGAN</span></div><div class="cm-choice"><span>720p</span><span>1080p</span><b>4K*</b></div>`
  ];
  const allStages = [stage];
  cards.forEach((card,i)=>{
    const copy = node('div','cm-feature-copy');
    const label = node('span','cm-index',`0${i+1} / MEDIA TOOLS`); label.setAttribute('aria-hidden','true');
    copy.append(label,...card.children);
    const view = node('div','cm-feature-stage cm-stage'); view.setAttribute('aria-hidden','true');
    const object = node('div','cm-tilt'); const window = node('div','cm-window',`<div class="cm-window-top"><b>cutavero.</b><span>ILLUSTRATIVE PREVIEW</span></div>${scenes[i]}`);
    object.append(window); view.append(object); card.append(copy, view); allStages.push(view);
  });
  const roadmap = root.querySelectorAll('.cv-roadmap article');
  roadmap.forEach((card,i)=>{const graphic=node('div','cm-road-art',i===0?'<div class="cm-clip-phone"><i></i></div><div class="cm-clip-phone"><i></i></div><div class="cm-clip-phone"><i></i></div>':i===1?'<i></i><i></i><i></i><i></i><i></i>':'<div class="cm-track"><i></i><i></i></div><div class="cm-track"><i></i><i></i><i></i></div><div class="cm-track"><i></i></div>');graphic.setAttribute('aria-hidden','true');graphic.classList.add('cm-art-'+i);card.prepend(graphic);});
  root.classList.add('cm-ready');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const full = () => document.documentElement.dataset.cvMotion === 'full' || (!document.documentElement.dataset.cvMotion && !media.matches);
  const active = new Set(); const running = new Set();
  const animate = (el, frames, opts) => {
    if (!full() || !el.animate) return;
    const a = el.animate(frames,opts); running.add(a);
    a.finished.then(()=>running.delete(a),()=>running.delete(a));
  };
  const reveal = el => animate(el,[{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}],{duration:750,easing:'cubic-bezier(.22,.8,.25,1)'});
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(es=>es.forEach(e=>{e.target.classList.toggle('cm-visible',e.isIntersecting);if(e.isIntersecting)active.add(e.target);else active.delete(e.target);}),{threshold:0.03});
    [...allStages,...roadmap].forEach(el=>visibility.observe(el));
    const observer = new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){observer.unobserve(e.target);reveal(e.target);}}),{threshold:.12});
    root.querySelectorAll('.cm-feature-copy,.cm-feature-stage,.cv-roadmap article,.vg-section-heading,.vg-plan-preview').forEach(el=>observer.observe(el));
  } else allStages.forEach(el=>el.classList.add('cm-visible'));
  // Pointer tilt and scroll parallax share one rAF; only visible stages are updated.
  let queued=false; const positions=new Map();
  function render(){queued=false;if(!full() || root.hidden)return;for(const el of active){if(!el.classList.contains('cm-stage'))continue;const r=el.getBoundingClientRect();const p=positions.get(el)||[0,0];const scroll=Math.max(-1,Math.min(1,(r.top+r.height/2-innerHeight/2)/innerHeight));el.style.setProperty('--cm-scroll',`${scroll*12}px`);el.style.setProperty('--cm-rx',`${-p[1]*5}deg`);el.style.setProperty('--cm-ry',`${p[0]*7}deg`);}}
  function schedule(){if(!queued){queued=true;requestAnimationFrame(render);}}
  allStages.forEach(el=>{el.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!full()||innerWidth<800)return;const r=el.getBoundingClientRect();positions.set(el,[(e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5]);schedule();},{passive:true});el.addEventListener('pointerleave',()=>{positions.delete(el);schedule();});});
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});
  function motionChange(){if(!full()){running.forEach(a=>a.cancel());positions.clear();allStages.forEach(el=>['--cm-scroll','--cm-rx','--cm-ry'].forEach(k=>el.style.removeProperty(k)));}else schedule();}
  addEventListener('cv-motion-change',motionChange); media.addEventListener?.('change',motionChange);
  const progress=node('div','cm-reading-progress');progress.setAttribute('aria-hidden','true');root.prepend(progress);
  function reading(){if(root.hidden)return;const rect=root.getBoundingClientRect();const distance=Math.max(1,rect.height-innerHeight);progress.style.setProperty('--cm-progress',String(Math.max(0,Math.min(1,-rect.top/distance))));}
  addEventListener('scroll',reading,{passive:true});reading();
})();
