(() => {
    if (window.__paCbInit) return;
    window.__paCbInit = true;

    const STORAGE_KEY = 'pa_cb_palette';
    const html = document.documentElement;

    const PALETTES = [
        { id: 'volt',    name: 'VOLT',    hex: '#D4FF00', bg: '#d4ff00' },
        { id: 'matrix',  name: 'MATRIX',  hex: '#00FF66', bg: '#00ff66' },
        { id: 'signal',  name: 'SIGNAL',  hex: '#00F0FF', bg: '#00f0ff' },
        { id: 'cobalt',  name: 'COBALT',  hex: '#3B82FF', bg: '#3b82ff' },
        { id: 'ultra',   name: 'ULTRA',   hex: '#A594FF', bg: '#a594ff' },
        { id: 'plasma',  name: 'PLASMA',  hex: '#FF2AE6', bg: '#ff2ae6' },
        { id: 'crimson', name: 'CRIMSON', hex: '#FF003C', bg: '#ff003c' },
        { id: 'hazard',  name: 'HAZARD',  hex: '#FF4D00', bg: '#ff4d00' },
        { id: 'solar',   name: 'SOLAR',   hex: '#FFC800', bg: '#ffc800' },
        { id: 'stark',   name: 'STARK',   hex: '#F4F4EC', bg: '#f4f4ec' },
        { id: 'native',  name: 'NATIVE',  hex: 'AUTO',    bg: 'linear-gradient(135deg,#34c47e 0%,#ffc800 50%,#a594ff 100%)' }
    ];

    const PAL_MAP = Object.fromEntries(PALETTES.map(p => [p.id, p]));

    function setPalette(id) {
        const pal = PAL_MAP[id] || PAL_MAP.volt;
        html.setAttribute('data-cb-palette', pal.id);
        try { localStorage.setItem(STORAGE_KEY, pal.id); } catch (_) {}
        document.querySelectorAll('#cb-palette-bar .cb-pal__swatch').forEach(btn => {
            const active = btn.dataset.pal === pal.id;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', String(active));
        });
        const nameEl = document.getElementById('cb-pal-name');
        const hexEl = document.getElementById('cb-pal-hex');
        if (nameEl) nameEl.textContent = pal.name;
        if (hexEl) hexEl.textContent = pal.hex;
    }

    let initial = 'volt';
    try { initial = localStorage.getItem(STORAGE_KEY) || 'volt'; } catch (_) {}
    setPalette(initial);

    // Inline Cyber Brutalist vector glyphs
    const SVG_GLOBE = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <circle cx="32" cy="32" r="28"/>
        <ellipse cx="32" cy="32" rx="14" ry="28"/>
        <ellipse cx="32" cy="32" rx="28" ry="11"/>
        <line x1="4" y1="32" x2="60" y2="32"/>
        <line x1="32" y1="4" x2="32" y2="60"/>
    </svg>`;

    const SVG_STAR = `<svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">
        <path d="M32 2 L36 24 L56 10 L40 28 L62 32 L40 36 L56 54 L36 40 L32 62 L28 40 L8 54 L24 36 L2 32 L24 28 L8 10 L28 24 Z"/>
    </svg>`;

    const SVG_RETICLE = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
        <circle cx="32" cy="32" r="20"/>
        <circle cx="32" cy="32" r="5" fill="currentColor"/>
        <line x1="32" y1="2" x2="32" y2="18"/>
        <line x1="32" y1="46" x2="32" y2="62"/>
        <line x1="2" y1="32" x2="18" y2="32"/>
        <line x1="46" y1="32" x2="62" y2="32"/>
        <path d="M10 16V10h6M48 10h6v6M54 48v6h-6M16 54h-6v-6"/>
    </svg>`;

    const SVG_HAZARD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
        <polygon points="12,3 22,20 2,20"/>
        <line x1="12" y1="9" x2="12" y2="14"/>
        <rect x="11" y="16" width="2" height="2" fill="currentColor" stroke="none"/>
    </svg>`;

    const SVG_CROSS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
        <line x1="12" y1="2" x2="12" y2="22"/>
        <line x1="2" y1="12" x2="22" y2="12"/>
        <circle cx="12" cy="12" r="5"/>
    </svg>`;

    const SVG_BARCODE = `<svg viewBox="0 0 116 24" fill="currentColor" aria-hidden="true">
        <rect x="0" y="0" width="3" height="24"/>
        <rect x="5" y="0" width="1.5" height="24"/>
        <rect x="9" y="0" width="5" height="24"/>
        <rect x="17" y="0" width="2" height="24"/>
        <rect x="21" y="0" width="1.5" height="24"/>
        <rect x="26" y="0" width="4" height="24"/>
        <rect x="33" y="0" width="2" height="24"/>
        <rect x="37" y="0" width="6" height="24"/>
        <rect x="46" y="0" width="1.5" height="24"/>
        <rect x="50" y="0" width="3" height="24"/>
        <rect x="56" y="0" width="2" height="24"/>
        <rect x="61" y="0" width="5" height="24"/>
        <rect x="69" y="0" width="1.5" height="24"/>
        <rect x="73" y="0" width="3" height="24"/>
        <rect x="79" y="0" width="4" height="24"/>
        <rect x="86" y="0" width="1.5" height="24"/>
        <rect x="90" y="0" width="2" height="24"/>
        <rect x="95" y="0" width="5" height="24"/>
        <rect x="103" y="0" width="2" height="24"/>
        <rect x="107" y="0" width="3" height="24"/>
        <rect x="113" y="0" width="3" height="24"/>
    </svg>`;

    const SVG_DATAMATRIX = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="0" y="0" width="3" height="24"/>
        <rect x="0" y="21" width="24" height="3"/>
        <rect x="6" y="0" width="3" height="3"/><rect x="12" y="0" width="3" height="3"/><rect x="18" y="0" width="6" height="3"/>
        <rect x="6" y="6" width="6" height="3"/><rect x="15" y="6" width="3" height="6"/>
        <rect x="21" y="6" width="3" height="3"/><rect x="21" y="12" width="3" height="3"/>
        <rect x="6" y="12" width="3" height="6"/><rect x="12" y="12" width="3" height="3"/>
        <rect x="12" y="15" width="6" height="3"/><rect x="21" y="18" width="3" height="3"/>
    </svg>`;

    function init() {
        const isDark = document.body.classList.contains('pa-dark');

        if (isDark) {
            // 1. Hero In-Flow Cyber Motifs (Top Symbol Strip + Bottom Spec/Barcode Rail)
            const heroWrap = document.querySelector('.pa-hero .pa-wrap');
            if (heroWrap && !heroWrap.querySelector('.cb-hero-topstrip')) {
                const isProduct = !!document.querySelector('.prod-hero');
                const h1El = heroWrap.querySelector('h1');
                const eyebrowEl = heroWrap.querySelector('.pa-eyebrow');
                let cleanTitle = 'PA-HUB-2026';
                if (isProduct && h1El) {
                    const clone = h1El.cloneNode(true);
                    clone.querySelectorAll('small').forEach(s => s.remove());
                    cleanTitle = clone.textContent.trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase().slice(0, 18) || 'PA-TOOL';
                } else if (eyebrowEl && !document.querySelector('.pa-dock')) {
                    cleanTitle = eyebrowEl.textContent.trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase().slice(0, 18) || 'PA-PAGE';
                }

                const topStrip = document.createElement('div');
                topStrip.className = 'cb-hero-topstrip';
                topStrip.setAttribute('aria-hidden', 'true');
                topStrip.innerHTML = `
                    <div class="cb-hero-topstrip__meta">
                        <b>SYS_ID // ${cleanTitle}</b>
                        <span>47.4979°N 19.0402°E [HU]</span>
                    </div>
                    <div class="cb-hero-topstrip__motifs">
                        <span class="cb-motif-checker"></span>
                        <div class="cb-motif-globe">${SVG_GLOBE}</div>
                        <div class="cb-motif-star">${SVG_STAR}</div>
                        <div class="cb-motif-reticle">${SVG_RETICLE}</div>
                    </div>
                `;
                const origContentCol = isProduct ? heroWrap.querySelector(':scope > div') : heroWrap;
                heroWrap.insertBefore(topStrip, heroWrap.firstChild);

                const specBar = document.createElement('div');
                specBar.className = 'cb-hero-specbar';
                specBar.setAttribute('aria-hidden', 'true');
                specBar.innerHTML = `
                    <div class="cb-hero-specbar__specs">
                        <span><b>KERNEL</b> ${document.querySelector('.pa-hero[data-spec]')?.dataset.spec || 'C++ // VULKAN // GL'}</span>
                        <span><b>STATUS</b> [NATIVE_OK // 0_DRM]</span>
                    </div>
                    <div class="cb-hero-specbar__code">
                        ${SVG_BARCODE}
                        <small>PA//26</small>
                    </div>
                `;
                (origContentCol || heroWrap).appendChild(specBar);
            }

            // 2. Exposed Section Index Stamps with Cyber Symbols
            document.querySelectorAll('section.pa-section').forEach((sec, idx) => {
                if (sec.querySelector('.cb-sec-tag')) return;
                const eyebrow = sec.querySelector('.pa-eyebrow');
                const rawLabel = eyebrow ? eyebrow.textContent.trim().toUpperCase().replace(/\s+/g, '_') : `MODULE_${String(idx + 1).padStart(2, '0')}`;
                const num = String(idx + 1).padStart(2, '0');
                const tag = document.createElement('div');
                tag.className = 'cb-sec-tag';
                tag.setAttribute('aria-hidden', 'true');
                tag.innerHTML = `
                    <span class="cb-sec-tag__left">
                        <span class="cb-sec-tag__glyphs">${SVG_CROSS}${SVG_STAR}</span>
                        <b>[SEC_${num}]</b> // ${rawLabel}
                    </span>
                    <span class="cb-sec-tag__right">
                        <span class="cb-sec-tag__chev">&gt;&gt;&gt;&gt;&gt;</span>
                        <span class="cb-sec-tag__glyphs">${SVG_GLOBE}${SVG_HAZARD}</span>
                        <span>PA-SYS // NATIVE_BIN</span>
                    </span>
                `;
                sec.insertBefore(tag, sec.firstChild);
            });

            // 3. Product Card Barcode + Serial Index Stamps
            document.querySelectorAll('.pa-product').forEach((card, idx) => {
                if (card.querySelector('.cb-card-stamp')) return;
                const stamp = document.createElement('div');
                stamp.className = 'cb-card-stamp';
                stamp.setAttribute('aria-hidden', 'true');
                stamp.innerHTML = `<b>✴ MOD_0${idx + 1} // BIN</b>${SVG_BARCODE}`;
                card.appendChild(stamp);
            });

            // 4. Showcase Window Bar Cyber Telemetry Meta
            document.querySelectorAll('.pa-window__bar').forEach(bar => {
                if (bar.querySelector('.cb-win-meta')) return;
                const meta = document.createElement('div');
                meta.className = 'cb-win-meta';
                meta.setAttribute('aria-hidden', 'true');
                meta.innerHTML = `<span>[LIVE_VIEW]</span>${SVG_RETICLE}<span class="cb-win-checker"></span>`;
                bar.appendChild(meta);
            });

            // 5. Callout Spec Barcode Footer
            document.querySelectorAll('.pa-callout').forEach(callout => {
                if (callout.querySelector('.cb-callout-stamp')) return;
                const stamp = document.createElement('div');
                stamp.className = 'cb-callout-stamp';
                stamp.setAttribute('aria-hidden', 'true');
                stamp.innerHTML = `<span>⌖ SPEC_VERIFIED // 0_DRM</span>${SVG_BARCODE}`;
                callout.appendChild(stamp);
            });

            // 6. Vertical Edge Telemetry Rail
            if (!document.querySelector('.cb-edge-rail')) {
                const rail = document.createElement('div');
                rail.className = 'cb-edge-rail';
                rail.setAttribute('aria-hidden', 'true');
                rail.innerHTML = `<b>✴</b> PAPAIART_SYSTEMS // CYBER_BRUTALIST_UI // <b>⌖</b> [47°29'N 19°02'E] // >>>`;
                document.body.appendChild(rail);
            }
        }

        // 7. Footer Cyber Symbol Colophon
        const footer = document.querySelector('.pa-footer');
        const footerBase = footer?.querySelector('.pa-footer__base');
        if (footer && footerBase && !footer.querySelector('.cb-footer-stamp')) {
            const fStamp = document.createElement('div');
            fStamp.className = 'cb-footer-stamp';
            fStamp.setAttribute('aria-hidden', 'true');
            fStamp.innerHTML = `
                <div class="cb-footer-stamp__sigils">
                    ${SVG_GLOBE}
                    ${SVG_STAR}
                    ${SVG_RETICLE}
                    ${SVG_HAZARD}
                    ${SVG_DATAMATRIX}
                </div>
                <div class="cb-footer-stamp__code">
                    <span>/// PAPAIART // PUB: BABHAR_KFT // HU-2026</span>
                    ${SVG_BARCODE}
                </div>
            `;
            footer.insertBefore(fStamp, footerBase);
        }

        // 8. Sleek Dark Bottom Bar with Small Square Color Swatches
        if (!document.getElementById('cb-palette-bar')) {
            const bar = document.createElement('nav');
            bar.id = 'cb-palette-bar';
            bar.setAttribute('aria-label', 'Color palette switcher');
            bar.innerHTML = `
                <div class="cb-pal__brand">
                    <i class="cb-pal__blink" aria-hidden="true"></i>
                    <span>PAPAIART</span>
                    <span class="cb-pal__coords" id="cb-pal-coords">X:0000 Y:0000</span>
                </div>
                <div class="cb-pal__swatches">
                    <span class="cb-pal__label">PALETTE:</span>
                    ${PALETTES.map(p => `<button type="button" class="cb-pal__swatch" data-pal="${p.id}" title="${p.name} (${p.hex})" aria-label="${p.name}" style="--seg-bg:${p.bg}"></button>`).join('')}
                </div>
                <div class="cb-pal__status">
                    <span class="cb-pal__active-hex" id="cb-pal-hex">#D4FF00</span>
                    <span class="cb-pal__active-name" id="cb-pal-name">VOLT</span>
                </div>
            `;
            bar.addEventListener('click', (e) => {
                const btn = e.target.closest('.cb-pal__swatch');
                if (btn) setPalette(btn.dataset.pal);
            });
            document.body.appendChild(bar);
            setPalette(html.getAttribute('data-cb-palette') || 'volt');

            const coordsEl = document.getElementById('cb-pal-coords');
            window.addEventListener('mousemove', (e) => {
                if (!coordsEl) return;
                const x = String(Math.round(e.clientX)).padStart(4, '0');
                const y = String(Math.round(e.clientY)).padStart(4, '0');
                coordsEl.textContent = `X:${x} Y:${y}`;
            }, { passive: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
