// PapaiArt — shared page behaviour (nav, lightbox, video, filters, reveal)
document.documentElement.classList.add('js');

// ---------- mobile nav ----------
const nav = document.querySelector('.pa-nav');
const toggle = document.querySelector('.pa-nav__toggle');
if (nav && toggle) {
    toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(open));
        document.body.style.overflow = open ? 'hidden' : '';
    });
}

// ---------- lite YouTube embeds (no third-party request until clicked) ----------
document.querySelectorAll('.pa-video[data-yt]').forEach((el) => {
    const id = el.dataset.yt;
    el.style.backgroundImage = `url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)`;
    el.addEventListener('click', () => {
        if (el.querySelector('iframe')) return;
        const f = document.createElement('iframe');
        f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
        f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
        f.allowFullscreen = true;
        f.title = el.dataset.title || 'Video';
        el.innerHTML = '';
        el.appendChild(f);
    }, { once: true });
});

// ---------- playable cartridges ----------
// A [data-play] card or button starts its game in the big screenshot window at the top of the product page
// (#screen), in place of the picture, and scrolls up to it. The runtime loads only then. The X in the
// window's bar quits the game and puts the picture back.
const gameScreen = document.getElementById('screen');
if (gameScreen) {
    const picture = gameScreen.querySelector(':scope > img');
    const quitGame = () => {
        const f = gameScreen.querySelector('iframe.pa-window__game');
        if (f) {
            if (picture) f.replaceWith(picture); else f.remove();
        }
        gameScreen.querySelector('.pa-window__close')?.remove();
        gameScreen.classList.remove('is-playing');
        document.dispatchEvent(new Event('pa:game-stop'));
        document.querySelectorAll('.pa-video.is-playing').forEach((c) => c.classList.remove('is-playing'));
    };
    const addCloseButton = () => {
        const bar = gameScreen.querySelector('.pa-window__bar');
        if (!bar || bar.querySelector('.pa-window__close')) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pa-window__close';
        b.title = 'Quit the game';
        b.setAttribute('aria-label', 'Quit the game');
        b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
        b.addEventListener('click', quitGame);
        bar.appendChild(b);
    };
    document.querySelectorAll('[data-play]').forEach((el) => {
        el.addEventListener('click', (ev) => {
            ev.preventDefault();
            let f = gameScreen.querySelector('iframe.pa-window__game');
            if (!f) {
                f = document.createElement('iframe');
                f.className = 'pa-window__game';
                f.allow = 'autoplay; fullscreen; gamepad';
                f.allowFullscreen = true;
                if (picture && picture.isConnected) picture.replaceWith(f); else gameScreen.appendChild(f);
                gameScreen.classList.add('is-playing');
                document.dispatchEvent(new Event('pa:game-start')); // the hero animation rests meanwhile
                addCloseButton();
            }
            const url = new URL(el.dataset.play, location.href);
            if (new URLSearchParams(location.search).has('stats')) url.searchParams.set('stats', ''); // the player's frame meter
            if (matchMedia('(pointer: coarse)').matches) {
                // A phone gets the game as a page of its own, in the site's look: there the player can be cross-origin
                // isolated and draw on every core, which a page with video frames cannot be.
                try { sessionStorage.setItem('pj-theme', gameCss(true)); } catch (e) { /* no storage: its own look */ }
                location.href = url.href;
                return;
            }
            const src = url.href;
            if (f.src !== src) {
                f.src = src;
                f.title = el.dataset.title || 'Game';
                f.addEventListener('load', () => f.focus({ preventScroll: true }), { once: true });
            } else {
                f.focus({ preventScroll: true });
            }
            document.querySelectorAll('.pa-video[data-play]').forEach((c) => c.classList.toggle('is-playing', c.dataset.play === el.dataset.play));
            const top = gameScreen.getBoundingClientRect().top + scrollY - (nav ? nav.offsetHeight : 0) - 16;
            const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top, behavior: still ? 'auto' : 'smooth' });
        });
    });
}

// ---------- the game player's look ----------
// The JUICE BASIC player in the game frame calls pjTheme with its document as it starts: its touch controller then
// takes the site's look (square keys, hard shadows, mono capitals) and the palette's accent, and follows the palette
// bar when it changes. A game opened as a page of its own takes the same look from sessionStorage (pj-theme).
const themedGames = new Set();
const GAME_PAD_GRID = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cpath d='M0 0h64v1H0zM0 0v64h1V0z' fill='rgba(255,255,255,0.035)'/%3E%3Cpath d='M31 28h2v8h-2zM28 31h8v2h-8z' fill='rgba(255,255,255,0.11)'/%3E%3C/svg%3E\") 0 0 / 64px 64px";
// The player's --pj-* variables in the site's look and palette; with the fonts: the site's font sheet imported first.
const gameCss = (withFonts) => {
    const cs = getComputedStyle(document.body);
    const get = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
    const bg = get('--cb-bg', '#050506'), ink = get('--cb-ink', '#f4f4ec'), line = get('--cb-border-hi', '#f4f4ec');
    const dim = get('--cb-border', '#2c2c33'), surface = get('--cb-surface', '#0e0e12');
    // the palette's accent; NATIVE: the product's own colour
    const native = document.documentElement.dataset.cbPalette === 'native';
    const accent = native ? get('--p', '#d4ff00') : get('--cb-accent', '#d4ff00');
    const accentInk = native ? get('--p-ink', '#050506') : get('--cb-accent-ink', '#050506');
    const fonts = document.querySelector('link[href*="fonts.googleapis.com/css"]');
    return (withFonts && fonts ? `@import url("${fonts.href}");\n` : '') + `:root {
        --pj-bg: ${bg}; --pj-pad-bg: ${GAME_PAD_GRID}, ${bg};
        --pj-ink: ${ink}; --pj-key: ${surface}; --pj-line: ${line}; --pj-faint: ${bg}; --pj-cross: ${dim};
        --pj-accent: ${accent}; --pj-accent-fill: ${accent}; --pj-accent-ink: ${accentInk};
        --pj-radius: 0; --pj-pill: 0; --pj-round: 0;
        --pj-shadow: 4px 4px 0 ${dim}; --pj-shadow-on: 1px 1px 0 ${line}; --pj-shift-on: 3px;
        --pj-font: 700 13px/1 ${get('--cb-mono', 'monospace')}; --pj-case: uppercase; --pj-tracking: .1em;
    }`;
};
const paintGame = (doc) => {
    if (!doc.defaultView) { themedGames.delete(doc); return; } // its frame is gone
    let style = doc.getElementById('pa-theme');
    if (!style) {
        style = doc.createElement('style');
        style.id = 'pa-theme';
        doc.head.appendChild(style);
        const fonts = document.querySelector('link[href*="fonts.googleapis.com/css"]');
        if (fonts) {
            const link = doc.createElement('link');
            link.rel = 'stylesheet';
            link.crossOrigin = 'anonymous'; // the player's page may be cross-origin isolated (coi-sw.js)
            link.href = fonts.href;
            doc.head.appendChild(link);
        }
    }
    style.textContent = gameCss(false);
};
window.pjTheme = (doc) => { themedGames.add(doc); paintGame(doc); };
new MutationObserver(() => themedGames.forEach(paintGame))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-cb-palette'] });

// ---------- lightbox ----------
const zoomables = [...document.querySelectorAll('[data-zoom]')];
if (zoomables.length) {
    const box = document.createElement('div');
    box.className = 'pa-lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = `
        <img alt="">
        <button class="pa-lightbox__close" aria-label="Close">✕</button>
        <button class="pa-lightbox__prev" aria-label="Previous">‹</button>
        <button class="pa-lightbox__next" aria-label="Next">›</button>
        <div class="pa-lightbox__count"></div>`;
    document.body.appendChild(box);
    const img = box.querySelector('img');
    const count = box.querySelector('.pa-lightbox__count');
    let group = [], idx = 0, lastFocus = null;

    const show = (i) => {
        idx = (i + group.length) % group.length;
        const el = group[idx];
        img.src = el.dataset.zoom;
        img.alt = el.querySelector('img')?.alt || el.alt || '';
        count.textContent = `${idx + 1} / ${group.length}`;
        box.querySelector('.pa-lightbox__prev').hidden = group.length < 2;
        box.querySelector('.pa-lightbox__next').hidden = group.length < 2;
    };
    const open = (el) => {
        const g = el.dataset.group;
        group = g ? zoomables.filter((z) => z.dataset.group === g) : [el];
        lastFocus = document.activeElement;
        show(group.indexOf(el));
        box.classList.add('is-open');
        document.body.style.overflow = 'hidden';
        box.querySelector('.pa-lightbox__close').focus();
    };
    const close = () => {
        box.classList.remove('is-open');
        document.body.style.overflow = '';
        lastFocus?.focus();
    };
    zoomables.forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); open(el); }));
    box.querySelector('.pa-lightbox__close').addEventListener('click', close);
    box.querySelector('.pa-lightbox__prev').addEventListener('click', () => show(idx - 1));
    box.querySelector('.pa-lightbox__next').addEventListener('click', () => show(idx + 1));
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    document.addEventListener('keydown', (e) => {
        if (!box.classList.contains('is-open')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') show(idx - 1);
        if (e.key === 'ArrowRight') show(idx + 1);
    });
}

// ---------- devlog filters ----------
const filters = document.querySelectorAll('.pa-filter');
if (filters.length) {
    const items = document.querySelectorAll('[data-product]');
    const months = document.querySelectorAll('.pa-month');
    const apply = (prod) => {
        filters.forEach((f) => f.classList.toggle('is-active', f.dataset.filter === prod));
        items.forEach((it) => { it.hidden = prod !== 'all' && it.dataset.product !== prod; });
        months.forEach((m) => {
            const grid = m.nextElementSibling;
            m.hidden = grid && ![...grid.children].some((c) => !c.hidden);
            if (grid) grid.hidden = m.hidden;
        });
        const url = new URL(location.href);
        if (prod === 'all') url.searchParams.delete('p'); else url.searchParams.set('p', prod);
        history.replaceState(null, '', url);
    };
    filters.forEach((f) => f.addEventListener('click', () => apply(f.dataset.filter)));
    const initial = new URLSearchParams(location.search).get('p');
    if (initial && document.querySelector(`.pa-filter[data-filter="${CSS.escape(initial)}"]`)) apply(initial);
}

// ---------- reveal on scroll ----------
const reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && reveals.length) {
    const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
            if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
} else {
    reveals.forEach((el) => el.classList.add('is-in'));
}

// ---------- showcase screenshot straightens as it scrolls into view ----------
const showcase = document.querySelector('.prod-showcase .pa-window');
if (showcase && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let ticking = false;
    const update = () => {
        const r = showcase.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.75)));
        showcase.style.setProperty('--tilt', `${(1 - p) * 22}deg`);
        ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
}
