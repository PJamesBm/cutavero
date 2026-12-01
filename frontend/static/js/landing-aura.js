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
  const previewLink = node('a','ca-preview-link','See it in action <span aria-hidden="true">↓</span>');
  previewLink.href = '#ca-preview'; intro.querySelector('.vg-cta').append(previewLink);
  const discover = top.querySelector('.vg-discover');
  if (discover) { discover.href='#ca-preview'; discover.innerHTML='<span>Explore Cutavero</span><span aria-hidden="true">↓</span>'; }
  const aura = node('div','ca-aura','<i></i><i></i><i></i>'); aura.setAttribute('aria-hidden','true'); top.prepend(aura);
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
    [...allStages,...roadmap,top].forEach(el=>visibility.observe(el));
    const observer = new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){observer.unobserve(e.target);reveal(e.target);}}),{threshold:.12});
    root.querySelectorAll('.cm-feature-copy,.cm-feature-stage,.cv-roadmap article,.vg-section-heading,.vg-plan-preview,.ca-section-intro').forEach(el=>observer.observe(el));
  } else allStages.forEach(el=>el.classList.add('cm-visible'));
  // Scroll reveals use translation and opacity, never panel rotation.
  function motionChange(){if(!full())running.forEach(a=>a.cancel());}
  addEventListener('cv-motion-change',motionChange); media.addEventListener?.('change',motionChange);
  const progress=node('div','cm-reading-progress');progress.setAttribute('aria-hidden','true');root.prepend(progress);
  function reading(){if(root.hidden)return;const rect=root.getBoundingClientRect();const distance=Math.max(1,rect.height-innerHeight);progress.style.setProperty('--cm-progress',String(Math.max(0,Math.min(1,-rect.top/distance))));}
  addEventListener('scroll',reading,{passive:true});reading();
  // A single rAF for a straight-on, scroll-linked preview reveal. No rotation.
  let framePending=false;
  function updateStage(){framePending=false;if(root.hidden||!full()){frame.style.removeProperty('--ca-scale');return;}const r=stage.getBoundingClientRect();const progress=Math.max(0,Math.min(1,(innerHeight-r.top)/(innerHeight*.65)));frame.style.setProperty('--ca-scale',String(.94+.06*progress));}
  function queueStage(){if(!framePending){framePending=true;requestAnimationFrame(updateStage);}}
  addEventListener('scroll',queueStage,{passive:true});addEventListener('resize',queueStage,{passive:true});addEventListener('cv-motion-change',queueStage);media.addEventListener?.('change',queueStage);queueStage();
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
  const faq=node('section','ca-faq','<div class="ca-section-intro"><span>HELP & SUPPORT</span><h2>Good to know.</h2></div>');faq.id='ca-faq';
  [0,1,2,4,7].forEach(i=>{const d=node('details','ca-faq-item');const q=node('summary','',faqs[i][0]);const a=node('p','',faqs[i][1]);d.append(q,a);faq.append(d);});
  root.append(faq);
  const footer=document.querySelector('footer.footer');
  if(footer){const wide=node('div','ca-footer-wide','<div class="ca-footer-brand"><a href="/" class="ca-footer-logo">cutavero<span>.</span></a><p>Make more of every frame.</p></div><div><h3>Explore</h3><a href="#ca-preview">Workspace preview</a><a href="#vg-benefits">Media tools</a><a href="#cv-roadmap-title">What’s next</a></div><div><h3>Get started</h3><a href="/signin.html">Sign in</a><a href="/signup.html">Create account</a><a href="#ca-faq">FAQs</a></div>');footer.prepend(wide);}
  const robot='<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="ca-bot-shell" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e3e7ff"/><stop offset="1" stop-color="#6979df"/></linearGradient></defs><path d="M32 8v8" stroke="#aab5ff" stroke-width="2"/><circle cx="32" cy="7" r="3" fill="#c6d0ff"/><rect x="10" y="18" width="44" height="32" rx="15" fill="url(#ca-bot-shell)"/><rect x="16" y="23" width="32" height="21" rx="9" fill="#101529"/><path d="M23 31l4 4-4 4m12-8 4 4-4 4" stroke="#b8c6ff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 29v10m50-10v10" stroke="#a4afff" stroke-width="4" stroke-linecap="round"/><path d="M26 55h12" stroke="#9eabff" stroke-width="3" stroke-linecap="round"/></svg>';
  const help=node('aside','ca-help');help.setAttribute('aria-label','Frame support assistant');
  const launch=node('button','ca-launch',robot);launch.type='button';launch.title='Ask Frame';launch.setAttribute('aria-label','Open Frame help assistant');launch.setAttribute('aria-expanded','false');launch.setAttribute('aria-controls','ca-chat');
  const chat=node('section','ca-chat','<header><div><strong>Frame<span>.</span></strong><small>Cutavero help assistant · built-in guide</small></div><button type="button" class="ca-close" aria-label="Close help">×</button></header><div class="ca-messages" role="log" aria-live="polite" aria-relevant="additions"></div><div class="ca-suggestions"></div><form><label class="ca-sr" for="ca-question">Ask about Cutavero</label><input id="ca-question" maxlength="300" placeholder="Ask about Cutavero…" required autocomplete="off"><button type="submit" aria-label="Send question">↑</button></form><small class="ca-chat-note">Built-in answers, not generative AI. No messages sent to a server.</small>');chat.id='ca-chat';chat.hidden=true;help.append(chat,launch);root.append(help);
  const messages=chat.querySelector('.ca-messages'), input=chat.querySelector('input');
  function message(text,user=false){const m=node('div',user?'ca-msg ca-user':'ca-msg');m.textContent=text;messages.append(m);while(messages.children.length>32)messages.firstElementChild.remove();messages.scrollTop=messages.scrollHeight;}
  message('Hey, I’m Frame. Ask me about Cutavero, media tools, membership or troubleshooting.');
  const patterns=[/offline|error|not work|server|connect|failed|down\b|problem|loading|unavailable/i,/download|analy[sz]e|paste|link|save video/i,/enhanc|restor|upscal|realbasic|esrgan|model|fast ai|quality ai/i,/platform|youtube|twitch|tiktok|instagram|reddit|facebook|dailymotion|rumble/i,/plan|member|price|cost|pay|free|trial|allowance|limit|plus|\bpro\b/i,/trim|audio|mp3|m4a|extract/i,/job|history|progress|queue/i,/editor|coming|future|interpolat|motion|140 fps/i,/sign.?in|log.?in|password|register|account|verification|sign.?up/i,/4k|2160|1080|720|resolution|quality/i,/privacy|private|data|safe|store/i];
  function ask(q){q=q.trim().slice(0,300);if(!q)return;message(q,true);const matches=patterns.map((p,i)=>p.test(q)?i:-1).filter(i=>i>=0);const priority=[0,10,8,7,3,5,6,4,9,2,1];const found=priority.find(i=>matches.includes(i));message(found===undefined?'I can help with Cutavero’s media tools, AI enhancement, accounts, memberships, jobs and troubleshooting. I don’t have a reliable answer to that question. Try rephrasing it or use Support & feedback after signing in.':faqs[found][1]);input.value='';}
  [0,1,2].forEach(i=>{const b=node('button','',faqs[i][0]);b.type='button';b.addEventListener('click',()=>ask(faqs[i][0]));chat.querySelector('.ca-suggestions').append(b);});
  chat.querySelector('form').addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
  function toggle(open){chat.hidden=!open;launch.setAttribute('aria-expanded',String(open));if(open){input.focus();messages.scrollTop=messages.scrollHeight;}else launch.focus();}
  launch.addEventListener('click',()=>toggle(chat.hidden));chat.querySelector('.ca-close').addEventListener('click',()=>toggle(false));chat.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();toggle(false);}});
  new MutationObserver(()=>{if(root.hidden){chat.hidden=true;launch.setAttribute('aria-expanded','false');}}).observe(root,{attributes:true,attributeFilter:['hidden']});
  // Landing anchors scroll without changing the hash used by the workspace router.
  function landingAnchor(e){const a=e.target.closest('a[href^="#"]');if(!a||root.hidden||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const id=a.getAttribute('href').slice(1);const target=document.getElementById(id);if(!target||!root.contains(target))return;e.preventDefault();target.scrollIntoView({behavior:full()?'smooth':'instant',block:'start'});}
  root.addEventListener('click',landingAnchor);footer?.addEventListener('click',landingAnchor);
})();
