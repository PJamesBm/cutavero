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
  // The opening viewport is a single message; the demo is the next chapter.
  const heading = intro.querySelector('h1');
  heading.innerHTML = '<span>Create beyond</span><em>the frame.</em>';
  intro.querySelector('.vg-kicker').textContent = 'THE MEDIA WORKSPACE';
  intro.querySelector('.vg-lead').textContent = 'Download, trim and restore your videos. One place to do more with every frame.';
  const registration = intro.querySelector('.vg-small:not(.vg-landing-note)');
  if (registration) registration.textContent='Free registration';
  const discover = top.querySelector('.vg-discover');
  if (discover) { discover.href='#ca-preview'; discover.innerHTML='<span>Explore Cutavero</span><span aria-hidden="true">↓</span>'; }
  const aura = node('div','ca-aura','<i></i><i></i><i></i><div class="cp-orbit cp-orbit-one"><b></b></div><div class="cp-orbit cp-orbit-two"><b></b></div><div class="cp-orbit cp-orbit-three"><b></b></div><div class="cp-hero-grid"></div>'); aura.setAttribute('aria-hidden','true'); top.prepend(aura);
  const showcase = node('section','ca-showcase','<div class="ca-section-intro"><span>01 / THE WORKSPACE</span><h2>Everything in its place.</h2><p>From the first link to the final export.</p></div>');
  showcase.id='ca-preview'; showcase.append(stage,factRow); top.after(showcase);
  flag.remove();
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
  const roadmap = [...root.querySelectorAll('.cv-roadmap article')];
  const roadArt = [
    `<div class="cp-clip-toolbar"><span>Source / vertical crop</span><span>9:16</span></div><div class="cp-phone-stage"><div class="cp-phone cp-phone-side"><div class="cp-phone-film"></div></div><div class="cp-phone cp-phone-main"><div class="cp-phone-film"><span>01 / HIGHLIGHT</span><b>Make every<br>second count.</b><i></i></div><div class="cp-phone-bar"><span></span><span></span><span></span></div></div><div class="cp-phone cp-phone-side"><div class="cp-phone-film"></div></div></div><div class="cp-clip-timeline"><i></i><i></i><i></i><i></i><i></i><b></b></div>`,
    `<div class="cp-motion-top"><span>Frame interpolation</span><b>30 → 140 FPS*</b></div><div class="cp-motion-strip">${Array.from({length:5},(_,j)=>`<div style="--j:${j}"><i></i><small>${String(j+1).padStart(2,'0')}</small></div>`).join('')}</div><div class="cp-motion-note">*Planned target · illustrative</div>`,
    `<div class="cp-motion-top"><span>Studio / sequence 01</span><b>00:08</b></div><div class="cp-studio-view"><div class="cp-studio-media"><i></i><i></i><i></i></div><div class="cp-studio-canvas"></div><div class="cp-studio-props"><i></i><i></i><i></i></div></div><div class="cp-studio-tracks"><div><i></i><i></i></div><div><i></i><i></i><i></i></div><div><i></i><i></i></div><b></b></div>`
  ];
  roadmap.forEach((card,i)=>{
    const body=node('div','cp-road-copy'); body.append(...card.children);
    const art=node('div','cp-road-art cp-road-art-'+i,roadArt[i]); art.setAttribute('aria-hidden','true');
    card.append(body,art);
  });
  // Membership editorial cards reuse the existing published limits, not invented prices.
  const membership=root.querySelector('.vg-plan-preview');
  if(membership){
    const intro=membership.firstElementChild, plans=membership.querySelector('.vg-mini-plans');
    if(intro&&plans){
      membership.classList.add('cr-membership'); intro.classList.add('cr-plan-intro');
      const description=intro.querySelector('p');
      if(description)description.textContent='Start with free media tools. Unlock AI restoration with Plus or Pro when available.';
      const notes=node('p','cr-plan-note','High-quality mode adapts to the source; processing times vary. Memberships are arranged privately and manually approved. No online checkout.');
      const meta=[['01','Free media tools','500','MiB','5 jobs/day'],['02','AI restoration','1080p','up to','1 AI job/day'],['03','Advanced restoration','4K','up to','3 AI jobs/day']];
      [...plans.children].forEach((card,i)=>{
        const old=card.querySelector('span'); const name=card.querySelector('strong'); if(!old||!name||!meta[i])return;
        const [n,label,metric,unit,limit]=meta[i]; card.classList.add('cr-plan-card');
        const visual=node('div','cr-plan-art',`<div class="cr-plan-orbit"></div><div class="cr-plan-shape"><i></i><i></i><i></i></div><span>${n} / 03</span>`);visual.setAttribute('aria-hidden','true');
        const top=node('div','cr-plan-top');top.append(name,node('small','',label));
        const stats=node('div','cr-plan-stats'); const value=node('div','cr-plan-value');
        value.append(node('b','',metric),node('small','',i===0?unit:'max. output'));
        stats.append(value,node('span','cr-plan-limit',limit));
        old.remove();card.replaceChildren(visual,top,stats);card.setAttribute('aria-label',`${name.textContent}: ${old.textContent}`);
      });
      membership.append(notes);
      const action=node('a','cr-plan-action','Create a free account <span aria-hidden="true">↗</span>');action.href='/signup.html';membership.append(action);
    }
  }
  // Real 3D surfaces: front face, midplate, and backplate all share a centered resting plane.
  allStages.forEach((view,i)=>{
    const shell=view.querySelector('.cm-tilt'); const face=view.querySelector(i===0?'.cm-frame':'.cm-window');
    if(!shell||!face)return;
    const back=node('div','cp-depth-back'); const middle=node('div','cp-depth-mid');
    back.setAttribute('aria-hidden','true'); middle.setAttribute('aria-hidden','true');
    shell.prepend(back,middle); shell.classList.add('cp-depth'); face.classList.add('cp-face');
    const glass=node('div','cp-glass');glass.setAttribute('aria-hidden','true');face.append(glass);
  });
  root.classList.add('cm-ready');
  const full = () => document.documentElement.dataset.cvMotion === 'full'; // cv-full-motion-v1
  const active = new Set(); const running = new Set();
  const animate = (el, frames, opts) => {
    if (!full() || !el.animate) return;
    const a = el.animate(frames,opts); running.add(a);
    a.finished.then(()=>running.delete(a),()=>running.delete(a));
  };
  const reveal = el => animate(el,[{opacity:0,transform:'translateY(38px) scale(.985)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:1050,easing:'cubic-bezier(.16,1,.3,1)'});
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(es=>es.forEach(e=>{e.target.classList.toggle('cm-visible',e.isIntersecting);if(e.isIntersecting)active.add(e.target);else active.delete(e.target);}),{threshold:0.03});
    [...allStages,...roadmap,...root.querySelectorAll('.cr-plan-card'),top].forEach(el=>visibility.observe(el));
    const observer = new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){observer.unobserve(e.target);reveal(e.target);}}),{threshold:.12});
    root.querySelectorAll('.cm-feature-copy,.cm-feature-stage,.cv-roadmap article,.vg-section-heading,.vg-plan-preview,.cr-plan-card,.ca-section-intro').forEach(el=>observer.observe(el));
  } else allStages.forEach(el=>el.classList.add('cm-visible'));
  // Pointer-driven micro-parallax. No permanent tilt; the centered pose returns on leave.
  const pointerMedia=matchMedia('(hover: hover) and (pointer: fine)');
  allStages.forEach(view=>{
    const shell=view.querySelector('.cp-depth'); if(!shell)return;
    let pending=false, targetX=0, targetY=0;
    function apply(){pending=false;const enabled=full()&&pointerMedia.matches;
      shell.style.setProperty('--cp-rx',enabled?`${targetY*-5}deg`:'0deg');
      shell.style.setProperty('--cp-ry',enabled?`${targetX*6}deg`:'0deg');
      shell.style.setProperty('--cp-light-x',`${50+targetX*35}%`);
      shell.style.setProperty('--cp-light-y',`${50+targetY*35}%`);
    }
    function schedule(){if(!pending){pending=true;requestAnimationFrame(apply);}}
    view.addEventListener('pointermove',e=>{if(!full()||!pointerMedia.matches)return;const r=view.getBoundingClientRect();targetX=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));targetY=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1));schedule();},{passive:true});
    view.addEventListener('pointerleave',()=>{targetX=targetY=0;schedule();});
    addEventListener('cv-motion-change',()=>{targetX=targetY=0;schedule();});
  });
  // Scroll reveals use translation and opacity; pointer tilt is independent.
  function motionChange(){if(!full())running.forEach(a=>a.cancel());}
  addEventListener('cv-motion-change',motionChange);
  const progress=node('div','cm-reading-progress');progress.setAttribute('aria-hidden','true');root.prepend(progress);
  function reading(){if(root.hidden)return;const rect=root.getBoundingClientRect();const distance=Math.max(1,rect.height-innerHeight);progress.style.setProperty('--cm-progress',String(Math.max(0,Math.min(1,-rect.top/distance))));}
  addEventListener('scroll',reading,{passive:true});reading();
  // A single rAF for a straight-on, scroll-linked preview reveal. No rotation.
  let framePending=false;
  function updateStage(){framePending=false;if(root.hidden||!full()){frame.style.removeProperty('--ca-scale');return;}const r=stage.getBoundingClientRect();const progress=Math.max(0,Math.min(1,(innerHeight-r.top)/(innerHeight*.65)));frame.style.setProperty('--ca-scale',String(.94+.06*progress));}
  function queueStage(){if(!framePending){framePending=true;requestAnimationFrame(updateStage);}}
  addEventListener('scroll',queueStage,{passive:true});addEventListener('resize',queueStage,{passive:true});addEventListener('cv-motion-change',queueStage);queueStage();
  // Local help assistant: intentionally no remote model, no account access or external requests.
  const faqs = [
    ['Why is Cutavero not working?', 'The processing server may be offline or temporarily unavailable. Try refreshing and retry later. If the issue persists, use Support & feedback from your signed-in account.'],
    ['How do I download a video?', 'Sign in to an approved account, open Media workspace, paste a supported link and select Analyze. Choose an available format and quality, then export. Only process media you own or have permission to use.'],
    ['How does AI enhancement work?', 'Fast AI uses Real-ESRGAN; high-quality mode adapts to your source with RealBasicVSR or Real-ESRGAN. Eligible memberships or trials can restore and upscale footage, within your account limits. Processing time and quality vary.'],
    ['Which platforms are supported?', 'Cutavero features YouTube, Twitch, TikTok, Instagram, Reddit, Facebook, X, Dailymotion and Rumble. Availability and source quality vary.'],
    ['How do memberships work?', 'Registration is free and requires administrator approval. Plus and Pro offer AI restoration when enabled, with account-specific limits. Membership arrangements are made privately with the administrator; there is no online checkout.'],
    ['Can I trim or extract audio?', 'Analyze a supported source in Media workspace. Use the visual trim controls to select a range, or choose MP3 or M4A audio when available.'],
    ['Where are my processing jobs?', 'Open Jobs in the workspace sidebar to see recent processing activity, progress and available actions.'],
    ['When are the editors coming?', 'AI Clip Editor, Video Editor and frame interpolation are upcoming features. Release dates are not confirmed.'],
    ['How do I sign in or recover my password?', 'Use Sign in and the available recovery or verification controls. New registrations need administrator approval. Never share your password with a help assistant.'],
    ['Can I export 4K?', 'AI enhancement can offer output up to 4K on eligible plans or trials, within applicable limits. Downloads depend on the quality available from the source. Upscaling cannot guarantee recovered details.'],
    ['Is my media private?', 'Media is processed temporarily on the server. Cutavero stores account and recent job information to operate the service. Review Privacy in the footer for details.']
  ];
  // A searchable help index with real categories and native expandable answers.
  const faq=node('section','ca-faq cr-faq','<div class="cr-faq-header"><span class="cr-eyebrow">THE HELP DESK / 01</span><h2>Answers, without<br>the detour.</h2><p>Find your answer, or ask Frame for a little help.</p></div><div class="cr-faq-grid"><div class="cr-faq-nav"><label class="cr-faq-search"><span class="cr-search-icon" aria-hidden="true">⌕</span><input type="search" placeholder="Find an answer" aria-label="Search frequently asked questions"></label><div class="cr-faq-categories" role="group" aria-label="FAQ topics"></div><button class="cr-ask-frame" type="button"><span><b>Still curious?</b><small>Ask Frame directly</small></span><span aria-hidden="true">↗</span></button></div><div class="cr-faq-results"><div class="cr-faq-results-top"><span>KNOWLEDGE INDEX</span><span class="cr-faq-count" role="status" aria-live="polite"></span></div><div class="cr-faq-list"></div><p class="cr-faq-empty" hidden>No matching questions. Try a different keyword, or ask Frame.</p></div></div>');faq.id='ca-faq';
  const categories=[['All topics',faqs.map((_,i)=>i)],['Getting started',[1,3,8]],['Media & AI',[2,5,6,9]],['Membership',[4]],['Support & privacy',[0,10]],['What’s next',[7]]];
  const categoryBar=faq.querySelector('.cr-faq-categories'), search=faq.querySelector('input'), list=faq.querySelector('.cr-faq-list');
  let selected=0;const rows=faqs.map(([question,answer],i)=>{
    const d=node('details','ca-faq-item cr-faq-item');
    const q=node('summary','');q.append(node('span','cr-faq-number',String(i+1).padStart(2,'0')),node('span','cr-faq-question',question),node('span','cr-faq-plus','<i></i><i></i>'));q.lastElementChild.setAttribute('aria-hidden','true');q.firstElementChild.setAttribute('aria-hidden','true');
    const a=node('div','cr-faq-answer');a.append(node('p','',answer));d.append(q,a);list.append(d);
    d.addEventListener('toggle',()=>{if(d.open){rows.forEach(other=>{if(other!==d)other.open=false;});animate(a,[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'ease-out'});}});
    return d;
  });
  function filterFAQ(){const term=search.value.trim().toLowerCase();let count=0;rows.forEach((row,i)=>{const shown=categories[selected][1].includes(i)&&(!term||faqs[i].join(' ').toLowerCase().includes(term));row.hidden=!shown;if(!shown)row.open=false;if(shown)count++;});faq.querySelector('.cr-faq-count').textContent=`${count} ${count===1?'answer':'answers'}`;faq.querySelector('.cr-faq-empty').hidden=count!==0;}
  categories.forEach(([label,indices],i)=>{const b=node('button','cr-faq-category');b.type='button';b.append(node('span','',label),node('small','',String(indices.length).padStart(2,'0')));b.setAttribute('aria-pressed',String(i===0));b.addEventListener('click',()=>{selected=i;[...categoryBar.children].forEach((x,j)=>x.setAttribute('aria-pressed',String(j===i)));filterFAQ();});categoryBar.append(b);});
  search.addEventListener('input',()=>{if(selected!==0){selected=0;[...categoryBar.children].forEach((x,j)=>x.setAttribute('aria-pressed',String(j===0)));}filterFAQ();});filterFAQ();root.append(faq);
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){observer.unobserve(e.target);reveal(e.target);}}),{threshold:.12});observer.observe(faq.querySelector('.cr-faq-header'));observer.observe(faq.querySelector('.cr-faq-grid'));}
  const footer=document.querySelector('footer.footer');
  if(footer){const wide=node('div','ca-footer-wide','<div class="ca-footer-brand"><a href="/" class="ca-footer-logo">cutavero<span>.</span></a><p>Make more of every frame.</p></div><div><h3>Explore</h3><a href="#ca-preview">Workspace preview</a><a href="#vg-benefits">Media tools</a><a href="#cv-roadmap-title">What’s next</a></div><div><h3>Get started</h3><a href="/signin.html">Sign in</a><a href="/signup.html">Create account</a><a href="#ca-faq">FAQs</a></div>');footer.prepend(wide);}
  const robot=`<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="cp-shell" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#fff"/><stop offset=".38" stop-color="#a9b8f7"/><stop offset=".78" stop-color="#6272c7"/><stop offset="1" stop-color="#303e83"/></linearGradient><linearGradient id="cp-visor" x2="0" y2="1"><stop stop-color="#233050"/><stop offset="1" stop-color="#080f24"/></linearGradient><linearGradient id="cp-ear" x2="1" y2="1"><stop stop-color="#b8c8ff"/><stop offset="1" stop-color="#5365b1"/></linearGradient><radialGradient id="cp-eye"><stop stop-color="#f6ffff"/><stop offset="1" stop-color="#9faeff"/></radialGradient></defs><g class="cp-bot-head"><path d="M40 13V7" stroke="#99a9ea" stroke-width="2.7" stroke-linecap="round"/><circle class="cp-antenna" cx="40" cy="6" r="3.3" fill="#b5c4ff"/><rect x="4" y="32" width="10" height="23" rx="5" fill="url(#cp-ear)"/><rect x="66" y="32" width="10" height="23" rx="5" fill="url(#cp-ear)"/><path d="M11 36C11 22 22 15 40 15S69 22 69 36V48C69 62 57 70 40 70S11 62 11 48Z" fill="url(#cp-shell)" stroke="#e2e8ff" stroke-opacity=".45"/><path d="M17 36C17 28 24 24 40 24S63 28 63 36V47C63 56 54 60 40 60S17 56 17 47Z" fill="url(#cp-visor)" stroke="#5365a7"/><path d="M21 34Q22 28 33 28H47" fill="none" stroke="#ccd8ff" stroke-opacity=".25" stroke-width="1.5"/><g class="cp-eye-pair"><rect class="cp-eye" x="27" y="36" width="7" height="11" rx="3.5" fill="url(#cp-eye)"/><rect class="cp-eye" x="46" y="36" width="7" height="11" rx="3.5" fill="url(#cp-eye)"/></g><path class="cp-mouth" d="M37 53Q40 55 43 53" fill="none" stroke="#aebcff" stroke-width="1.6" stroke-linecap="round"/></g></svg>`;
  const help=node('aside','ca-help');help.setAttribute('aria-label','Frame support assistant');
  const launch=node('button','ca-launch',robot);launch.type='button';launch.title='Ask Frame';launch.setAttribute('aria-label','Open Frame help assistant');launch.setAttribute('aria-expanded','false');launch.setAttribute('aria-controls','ca-chat');
  const chat=node('section','ca-chat','<header><div><strong>Frame<span>.</span></strong><small>Cutavero help assistant · built-in guide</small></div><button type="button" class="ca-close" aria-label="Close help">×</button></header><div class="ca-messages" role="log" aria-live="polite" aria-relevant="additions"></div><div class="ca-suggestions"></div><form><label class="ca-sr" for="ca-question">Ask about Cutavero</label><input id="ca-question" maxlength="300" placeholder="Ask about Cutavero…" required autocomplete="off"><button type="submit" aria-label="Send question">↑</button></form><small class="ca-chat-note">Built-in answers, not generative AI. No messages sent to a server.</small>');chat.id='ca-chat';chat.hidden=true;help.append(chat,launch);root.append(help);
  const messages=chat.querySelector('.ca-messages'), input=chat.querySelector('input');
  function message(text,user=false){const m=node('div',user?'ca-msg ca-user':'ca-msg');m.textContent=text;messages.append(m);while(messages.children.length>32)messages.firstElementChild.remove();messages.scrollTop=messages.scrollHeight;}
  message('Hey, I’m Frame. Ask me about Cutavero, media tools, membership or troubleshooting.');
  const topics=[
    {re:/offline|error|not work|not load|server|connect|failed|down\b|problem|loading|unavailable|cors|stuck|timeout/i,weight:4},
    {re:/download|analy[sz]e|paste|link|save video|import/i,weight:2},
    {re:/enhanc|restor|upscal|realbasic|esrgan|model|fast ai|quality ai|blurry|blur|sharpen/i,weight:3},
    {re:/platform|youtube|twitch|tiktok|instagram|reddit|facebook|dailymotion|rumble|twitter/i,weight:2},
    {re:/plan|member|price|cost|pay|free|trial|allowance|limit|plus|\bpro\b|subscription|fee|how much/i,weight:3},
    {re:/trim|audio|mp3|m4a|extract|cut a clip|sound/i,weight:3},
    {re:/job|history|progress|queue|cancel|processing status/i,weight:3},
    {re:/editor|coming|future|interpolat|motion|140 fps|roadmap|release date/i,weight:3},
    {re:/sign.?in|log.?in|password|register|account|verification|sign.?up|approval|approve/i,weight:3},
    {re:/4k|2160|1080|720|resolution|quality|hd/i,weight:2},
    {re:/privacy|private|data|safe|store|security/i,weight:3}
  ];
  let lastTopic=-1;
  function response(q){
    if(/^(hi|hey|hello|good (morning|evening|afternoon))[!. ]*$/i.test(q))return 'Hey! I’m Frame. What would you like to know about Cutavero?';
    if(/^(thanks|thank you|ty|salamat)[!. ]*$/i.test(q))return 'You’re welcome! Ask me anything else about Cutavero.';
    if(/who are you|what are you|are you (an? )?ai|your name/i.test(q))return 'I’m Frame, Cutavero’s built-in product guide. I use local product information, not a generative AI model, and I cannot access your account or see the server’s live status.';
    if(/(?:forgot|reset|recover).*(?:password|account)/i.test(q))return faqs[8][1];
    if(/approval|approve|pending|how long.*regist/i.test(q))return 'Registration is free, but accounts still require administrator approval. There is no confirmed approval time. Check your account status after signing in.';
    if(/how much|price|cost|payment|subscription|checkout/i.test(q))return faqs[4][1];
    if(/how long|how fast|duration|processing time/i.test(q)&&(/enhanc|upscal|restor|\bai\b/i.test(q)||lastTopic===2))return 'Enhancement time varies with input duration, resolution, the selected model and server load. There is no guaranteed processing speed. Check Jobs for progress.';
    const matches=topics.map((t,i)=>({i,score:t.re.test(q)?t.weight:0})).filter(t=>t.score).sort((a,b)=>b.score-a.score);
    if(!matches.length){if(lastTopic>=0&&/^(and|what about|how about|tell me more|more|explain|why|how)[?!. ]*$/i.test(q))return faqs[lastTopic][1];return 'I don’t have a reliable answer to that yet. I can explain downloads, trimming, enhancement, accounts, plans, Jobs and troubleshooting. For anything else, use Support & feedback after signing in.';}
    lastTopic=matches[0].i;
    // Related topics may be useful; keep answers concise and don't repeat unrelated overlapping keywords.
    return faqs[lastTopic][1];
  }
  function ask(q){q=q.trim().slice(0,300);if(!q)return;message(q,true);message(response(q));input.value='';input.focus();launch.classList.remove('cp-react');requestAnimationFrame(()=>launch.classList.add('cp-react'));}
  [0,1,2,4,7].forEach(i=>{const b=node('button','',faqs[i][0]);b.type='button';b.addEventListener('click',()=>ask(faqs[i][0]));chat.querySelector('.ca-suggestions').append(b);});
  chat.querySelector('form').addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
  function toggle(open){chat.hidden=!open;launch.setAttribute('aria-expanded',String(open));if(open){if(pointerMedia.matches)input.focus({preventScroll:true});messages.scrollTop=messages.scrollHeight;}else launch.focus();}
  // Cutavero interaction polish v1: follow the mouse throughout the viewport.
  let gazeFrame=0, gazePoint=null;
  function resetGaze(){
    gazePoint=null;
    if(gazeFrame)cancelAnimationFrame(gazeFrame);
    gazeFrame=0;
    launch.style.removeProperty('--cp-eye-x');
    launch.style.removeProperty('--cp-eye-y');
  }
  function drawGaze(){
    gazeFrame=0;
    if(!gazePoint||!full()||root.hidden||!launch.getClientRects().length)return resetGaze();
    const r=launch.getBoundingClientRect();
    const dx=gazePoint.x-r.left-r.width/2,dy=gazePoint.y-r.top-r.height*.52;
    // Normalize the direction and gently ramp up the distance. Eyes stay inside the visor.
    const distance=Math.hypot(dx,dy), divisor=Math.max(32,distance);
    launch.style.setProperty('--cp-eye-x',`${(dx/divisor*5).toFixed(2)}px`);
    launch.style.setProperty('--cp-eye-y',`${(dy/divisor*3.5).toFixed(2)}px`);
  }
  document.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||!full()||root.hidden)return;
    gazePoint={x:e.clientX,y:e.clientY};
    if(!gazeFrame)gazeFrame=requestAnimationFrame(drawGaze);
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',resetGaze);
  window.addEventListener('blur',resetGaze);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)resetGaze();});
  new MutationObserver(()=>{if(root.hidden)resetGaze();}).observe(root,{attributes:true,attributeFilter:['hidden']});
  faq.querySelector('.cr-ask-frame').addEventListener('click',()=>toggle(true));
  launch.addEventListener('click',()=>toggle(chat.hidden));chat.querySelector('.ca-close').addEventListener('click',()=>toggle(false));chat.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();toggle(false);}});
  new MutationObserver(()=>{if(root.hidden){chat.hidden=true;launch.setAttribute('aria-expanded','false');}}).observe(root,{attributes:true,attributeFilter:['hidden']});
  // Landing anchors scroll without changing the hash used by the workspace router.
  function landingAnchor(e){const a=e.target.closest('a[href^="#"]');if(!a||root.hidden||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const id=a.getAttribute('href').slice(1);const target=document.getElementById(id);if(!target||!root.contains(target))return;e.preventDefault();target.scrollIntoView({behavior:full()?'smooth':'instant',block:'start'});}
  root.addEventListener('click',landingAnchor);footer?.addEventListener('click',landingAnchor);
})();
