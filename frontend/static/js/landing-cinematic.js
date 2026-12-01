/* Decorative public landing scenes. No network, storage, or application state. */
(() => {
    'use strict';
    if (document.body.dataset.cvPage !== 'home') return;
    const landing = document.getElementById('public-landing');
    if (!landing || landing.classList.contains('lc-ready')) return;
    const hero = landing.querySelector('.cv-hero-demo');
    const cards = [...landing.querySelectorAll('#vg-benefits .vg-feature-grid > article')];
    if (!hero || cards.length !== 4) return;
    const make = (tag, className) => {
        const element = document.createElement(tag);
        element.className = className;
        return element;
    };
    const wave = Array.from({ length: 42 }, (_, i) => {
        const height = Math.round(14 + 74 * Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.16)));
        return `<i style="--bar:${height}%;--delay:${-i * 0.07}s"></i>`;
    }).join('');
    const scenes = [
        `<h4>From link to video.</h4>
         <div class="lc-field"><span>Video URL</span><b>Analyze</b></div>
         <div class="lc-chips"><span>YouTube</span><span>Twitch</span><span>TikTok</span><span>Instagram</span><span>+5</span></div>
         <div class="lc-chips"><span>720p</span><span class="lc-active">1080p</span><span>1440p</span><span>2160p</span></div>
         <div class="lc-meter"><i></i></div>`,
        `<h4>Keep the right moment.</h4><div class="lc-landscape"></div>
         <div class="lc-film"><i></i></div><div class="lc-field"><span>00:04</span><span>Selected range</span><span>00:12</span></div>`,
        `<h4>Sound, on its own.</h4><div class="lc-wave">${wave}</div>
         <div class="lc-chips"><span class="lc-active">MP3</span><span>M4A</span></div><div class="lc-meter"><i></i></div>`,
        `<h4>Adaptive restoration.</h4><div class="lc-field"><span>Source video</span><b>Enhance</b></div>
         <div class="lc-models"><div><b>RealBasicVSR</b><small>Supported low-resolution landscape</small></div><div><b>Real-ESRGAN</b><small>Fast mode / fallback</small></div></div>
         <div class="lc-chips"><span>720p</span><span>1080p</span><span>1440p</span><span class="lc-active">2160p*</span></div>
         <div class="lc-meter"><i></i></div><p class="lc-note">*Output subject to membership, trial and source limits.</p>`
    ];
    const stages = [];
    const createStage = () => {
        const stage = make('div', 'lc-stage');
        const object = make('div', 'lc-object');
        stage.append(object);
        stages.push(stage);
        return { stage, object };
    };
    const heroStage = createStage();
    heroStage.stage.classList.add('lc-hero-stage');
    hero.before(heroStage.stage);
    heroStage.object.append(hero);
    cards.forEach((card, index) => {
        const copy = make('div', 'lc-copy');
        const number = make('span', 'lc-index');
        number.textContent = `0${index + 1} / WORKSPACE`;
        number.setAttribute('aria-hidden', 'true');
        const children = [...card.children];
        copy.append(number, ...children);
        const { stage, object } = createStage();
        stage.setAttribute('aria-hidden', 'true');
        const window = make('div', 'lc-window');
        window.innerHTML = '<div class="lc-window-top"><b>cutavero.</b><span>WORKSPACE PREVIEW</span></div>' + scenes[index];
        object.append(window);
        card.append(copy, stage);
    });
    landing.classList.add('lc-ready');
    const fullMotion = () => document.documentElement.dataset.cvMotion === 'full';
    if ('IntersectionObserver' in globalThis) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => entry.target.classList.toggle('lc-visible', entry.isIntersecting));
        }, { threshold: .08 });
        stages.forEach(stage => observer.observe(stage));
        // Reveal complete text, rather than rewriting headings or changing accessible names.
        const reveal = new IntersectionObserver(entries => {
            entries.forEach(({ target, isIntersecting }) => {
                if (!isIntersecting) return;
                reveal.unobserve(target);
                if (fullMotion() && typeof target.animate === 'function') {
                    const animation = target.animate([
                        { opacity: .2, translate: '0 22px', clipPath: 'inset(0 0 100% 0)' },
                        { opacity: 1, translate: '0 0', clipPath: 'inset(0)' }
                    ], { duration: 850, easing: 'cubic-bezier(.2,.75,.25,1)' });
                    const stop = () => { if (!fullMotion()) animation.cancel(); };
                    addEventListener('cv-motion-change', stop);
                    animation.finished.then(() => removeEventListener('cv-motion-change', stop), () => removeEventListener('cv-motion-change', stop));
                }
            });
        }, { threshold: .15 });
        landing.querySelectorAll('.lc-copy h3').forEach(heading => reveal.observe(heading));
    } else {
        stages.forEach(stage => stage.classList.add('lc-visible'));
    }
    stages.forEach(stage => {
        const object = stage.querySelector('.lc-object');
        const reset = () => {
            object.style.removeProperty('--lc-rx');
            object.style.removeProperty('--lc-ry');
        };
        stage.addEventListener('pointermove', event => {
            if (!fullMotion() || event.pointerType !== 'mouse' || innerWidth <= 960) return;
            const rect = stage.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width - .5;
            const y = (event.clientY - rect.top) / rect.height - .5;
            object.style.setProperty('--lc-rx', `${7 - y * 12}deg`);
            object.style.setProperty('--lc-ry', `${-10 + x * 20}deg`);
        }, { passive: true });
        stage.addEventListener('pointerleave', reset);
        addEventListener('cv-motion-change', reset);
    });
})();
