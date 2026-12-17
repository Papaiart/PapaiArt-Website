// PapaiArt — animated page headers.
// Each page sets <section class="pa-hero" data-hero="..."> and this module draws
// a scene themed after that product behind the hero content.
// 3D scenes use three.js (resolved through the page's import map); the pixel-art
// hero is plain 2D canvas.

const hero = document.querySelector('[data-hero]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------
// shared helpers
// ------------------------------------------------------------------

function makeNoise(seed = 1) {
    const perm = [...Array(256).keys()];
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    const p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
    const g = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
    const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
    const c = (gi, x, y) => {
        let t = 0.5 - x * x - y * y;
        if (t < 0) return 0;
        t *= t;
        return t * t * (gi[0] * x + gi[1] * y);
    };
    return (x, y) => {
        const sk = (x + y) * F2;
        const i = Math.floor(x + sk), j = Math.floor(y + sk);
        const t = (i + j) * G2;
        const x0 = x - (i - t), y0 = y - (j - t);
        const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
        const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
        const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
        const ii = i & 255, jj = j & 255;
        return 70 * (c(g[p[ii + p[jj]] & 7], x0, y0) +
            c(g[p[ii + i1 + p[jj + j1]] & 7], x1, y1) +
            c(g[p[ii + 1 + p[jj + 1]] & 7], x2, y2));
    };
}

const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

function loop(frame) {
    // Runs `frame(t, dt)` only while the hero is on screen, the tab is visible and no game is playing on the page
    // (a game needs all of a phone's processor and graphics).
    let visible = true, playing = false, raf = 0, last = performance.now(), t = 0;
    const tick = (now) => {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        t += dt;
        frame(t, dt);
        raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf && visible && !playing && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    if (reduced) { frame(6, 0); return; }
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    document.addEventListener('pa:game-start', () => { playing = true; stop(); });
    document.addEventListener('pa:game-stop', () => { playing = false; start(); });
    start();
}

function pointerTracker() {
    const p = { x: 0, y: 0, tx: 0, ty: 0 };
    window.addEventListener('pointermove', (e) => {
        p.tx = e.clientX / innerWidth - 0.5;
        p.ty = e.clientY / innerHeight - 0.5;
    }, { passive: true });
    p.step = () => { p.x += (p.tx - p.x) * 0.05; p.y += (p.ty - p.y) * 0.05; };
    return p;
}

// ------------------------------------------------------------------
// 3D runner
// ------------------------------------------------------------------

async function run3D(canvas, build, accent) {
    let THREE;
    try { THREE = await import('three'); } catch (e) { canvas.remove(); return; }
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { canvas.remove(); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const ctx = { THREE, renderer, accent: new THREE.Color(accent), pointer: pointerTracker() };
    const s = await build(ctx);
    const shift = Number(hero.dataset.shift || 0);

    const resize = () => {
        const w = hero.clientWidth, h = hero.clientHeight;
        renderer.setSize(w, h, false);
        s.camera.aspect = w / h;
        if (shift && w > 980) s.camera.setViewOffset(w, h, -w * shift, 0, w, h);
        else s.camera.clearViewOffset();
        s.camera.updateProjectionMatrix();
        // resizing clears the canvas; with reduced motion there is no next frame to repaint it
        if (reduced) frame(6, 0);
    };
    const frame = (t, dt) => {
        ctx.pointer.step();
        s.update(t, dt);
        renderer.render(s.scene, s.camera);
    };
    resize();
    new ResizeObserver(resize).observe(hero);
    loop(frame);
}

function wire(THREE, geo, color, opacity = 0.5, additive = true) {
    return new THREE.LineSegments(
        new THREE.WireframeGeometry(geo),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false })
    );
}

function edges(THREE, geo, color, opacity = 0.8, angle = 1) {
    return new THREE.LineSegments(
        new THREE.EdgesGeometry(geo, angle),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity })
    );
}

function checkerTexture(THREE, a, b, n = 8, size = 128) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const s = size / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 ? a : b;
        g.fillRect(x * s, y * s, s, s);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.anisotropy = 4;
    return tex;
}

// ------------------------------------------------------------------
// 3D scenes
// ------------------------------------------------------------------

const SCENES_3D = {

    // Home page: an endless wireframe landscape with one floating object per product.
    async hub({ THREE, pointer }) {
        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x0a0b10, 14, 70);
        const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);

        const noise = makeNoise(7);
        const geo = new THREE.PlaneGeometry(170, 100, 130, 70);
        geo.rotateX(-Math.PI / 2);
        geo.translate(0, 0, -34);
        const pos = geo.attributes.position;
        const base = Float32Array.from(pos.array);
        const stops = [0x1e9cf0, 0x2fb574, 0xffc800, 0xe8a33d, 0x9d8cff, 0x19b3b3].map((c) => new THREE.Color(c));
        const colors = new Float32Array(pos.count * 3);
        const tmp = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
            const u = (base[i * 3] + 85) / 170 * (stops.length - 1);
            const k = Math.min(stops.length - 2, Math.floor(u));
            tmp.copy(stops[k]).lerp(stops[k + 1], u - k);
            colors.set([tmp.r, tmp.g, tmp.b], i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const land = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, wireframe: true, transparent: true, opacity: 0.32 }));
        scene.add(land);

        const { TeapotGeometry } = await import('three/addons/geometries/TeapotGeometry.js');
        const floaters = [];
        const add = (obj, x, y, z, spin) => { obj.position.set(x, y, z); obj.userData = { y, spin }; scene.add(obj); floaters.push(obj); };

        add(wire(THREE, new TeapotGeometry(0.9, 4), 0x1e9cf0, 0.38), -9.6, 3.3, -4, [0.1, 0.25]);
        add(wire(THREE, new THREE.IcosahedronGeometry(0.85, 1), 0x2fb574, 0.45), 9.4, 2.6, -5, [0.2, 0.15]);

        const sector = new THREE.Shape([[-1, -0.8], [0.4, -1], [1.1, -0.2], [0.8, 0.9], [-0.3, 1.1], [-1.2, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
        add(edges(THREE, new THREE.ExtrudeGeometry(sector, { depth: 0.9, bevelEnabled: false }), 0xffc800, 0.75), -9.6, 4.6, -9, [0.35, 0.2]);

        const csg = new THREE.Group();
        csg.add(edges(THREE, new THREE.BoxGeometry(1.5, 1.5, 1.5), 0xb9adff, 0.8));
        csg.add(edges(THREE, new THREE.BoxGeometry(0.7, 1.9, 0.7), 0xff5a6e, 0.8));
        add(csg, 9.8, 5.2, -10, [0.25, 0.3]);

        add(wire(THREE, new THREE.ConeGeometry(1.1, 1.4, 7, 3), 0xe8a33d, 0.45), -4.6, 5.3, -12, [0, 0.3]);

        const px = new THREE.Group();
        const heart = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
        const cube = new THREE.BoxGeometry(0.2, 0.2, 0.2);
        heart.forEach((row, y) => [...row].forEach((ch, x) => {
            if (ch !== 'X') return;
            const e = edges(THREE, cube, 0x19d3d3, 0.9);
            e.position.set((x - 3) * 0.22, (2.5 - y) * 0.22, 0);
            px.add(e);
        }));
        add(px, 4.8, 5.6, -13, [0, 0.4]);

        // JUICE BASIC: a glass cube with juice in it
        const jb = new THREE.Group();
        jb.add(edges(THREE, new THREE.BoxGeometry(1.2, 1.2, 1.2), 0xb57bff, 0.85));
        const juice = edges(THREE, new THREE.BoxGeometry(1.0, 0.6, 1.0), 0xff9f1c, 0.85);
        juice.position.y = -0.25;
        jb.add(juice);
        add(jb, 0.4, 6.2, -16, [0.15, 0.3]);


        const look = new THREE.Vector3();
        return {
            scene, camera,
            update(t) {
                const off = t * 3.2;
                for (let i = 0; i < pos.count; i++) {
                    const x = base[i * 3], z = base[i * 3 + 2];
                    const n = noise(x * 0.045, (z - off) * 0.045) * 0.65 + noise(x * 0.11, (z - off) * 0.11) * 0.35;
                    const valley = 0.12 + 0.88 * smooth(5, 26, Math.abs(x));
                    pos.array[i * 3 + 1] = -3.6 + Math.pow(n * 0.5 + 0.5, 1.7) * 11 * valley;
                }
                pos.needsUpdate = true;
                floaters.forEach((o, i) => {
                    o.position.y = o.userData.y + Math.sin(t * 0.7 + i * 1.3) * 0.25;
                    o.rotation.x += o.userData.spin[0] * 0.01;
                    o.rotation.y += o.userData.spin[1] * 0.01;
                });
                camera.position.set(pointer.x * 2, 2.4 - pointer.y * 1, 12);
                look.set(pointer.x * 0.6, 1.6, 0);
                camera.lookAt(look);
            },
        };
    },

    // Animation Studio: the Utah teapot with 2D pencil strokes drawn in 3D space around it.
    async animation({ THREE, accent, pointer }) {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
        const { TeapotGeometry } = await import('three/addons/geometries/TeapotGeometry.js');

        const rig = new THREE.Group();
        scene.add(rig);
        const teapot = wire(THREE, new TeapotGeometry(1.25, 6, true, true, true, false, true), 0x5fb8f5, 0.34);
        teapot.position.y = -0.1;
        rig.add(teapot);

        const grid = new THREE.GridHelper(24, 24, 0x2a4f73, 0x16263a);
        grid.position.y = -1.45;
        grid.material.transparent = true;
        grid.material.opacity = 0.6;
        rig.add(grid);
        const axis = (a, b, c) => {
            const g = new THREE.BufferGeometry().setFromPoints([a, b]);
            rig.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.55 })));
        };
        axis(new THREE.Vector3(-12, -1.44, 0), new THREE.Vector3(12, -1.44, 0), 0xe0435a);
        axis(new THREE.Vector3(0, -1.44, -12), new THREE.Vector3(0, -1.44, 12), 0x3d7bff);

        // pencil strokes: thin tubes revealed segment by segment
        const strokes = [];
        const R = (a) => Math.sin(a * 12.9898) * 0.5;
        for (let k = 0; k < 6; k++) {
            const pts = [];
            const r = 1.9 + k * 0.22, y0 = -0.9 + k * 0.38, turns = 0.55 + R(k + 1) * 0.3;
            for (let i = 0; i <= 12; i++) {
                const a = k * 1.3 + i / 12 * Math.PI * 2 * turns;
                pts.push(new THREE.Vector3(Math.cos(a) * r, y0 + Math.sin(i * 0.9 + k) * 0.35, Math.sin(a) * r));
            }
            const curve = new THREE.CatmullRomCurve3(pts);
            const geo = new THREE.TubeGeometry(curve, 160, 0.011 + (k % 2) * 0.006, 5);
            const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: k % 3 === 0 ? 0xffffff : accent, transparent: true, opacity: 0.85 }));
            mesh.userData = { total: geo.index.count, offset: k * 0.9 };
            geo.setDrawRange(0, 0);
            rig.add(mesh);
            strokes.push(mesh);
        }

        // a scene camera gizmo, as seen in the viewport
        const cam = new THREE.Group();
        const c = [[0, 0, 0], [-0.45, 0.28, -0.7], [0.45, 0.28, -0.7], [0.45, -0.28, -0.7], [-0.45, -0.28, -0.7]].map((p) => new THREE.Vector3(...p));
        const segs = [0, 1, 0, 2, 0, 3, 0, 4, 1, 2, 2, 3, 3, 4, 4, 1].map((i) => c[i]);
        segs.push(new THREE.Vector3(-0.2, 0.34, -0.7), new THREE.Vector3(0, 0.52, -0.7), new THREE.Vector3(0, 0.52, -0.7), new THREE.Vector3(0.2, 0.34, -0.7));
        cam.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), new THREE.LineBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.8 })));
        cam.position.set(-3.1, 1.6, 2.4);
        cam.lookAt(0, 0, 0);
        rig.add(cam);

        return {
            scene, camera,
            update(t) {
                teapot.rotation.y = t * 0.18;
                rig.rotation.y = Math.sin(t * 0.12) * 0.35;
                strokes.forEach((m) => {
                    const cyc = ((t * 0.16 + m.userData.offset * 0.1) % 1.25);
                    const on = Math.min(1, cyc / 0.8);
                    const count = Math.floor(on * m.userData.total / 30) * 30;
                    m.geometry.setDrawRange(0, count);
                    m.material.opacity = cyc > 1 ? 0.85 * (1 - (cyc - 1) / 0.25) : 0.85;
                });
                camera.position.set(pointer.x * 1.4, 1.5 - pointer.y * 0.8, 7.2);
                camera.lookAt(0, 0.1, 0);
            },
        };
    },

    // FPS Lab: an endless corridor of door frames over a glowing navigation-cell floor.
    fps({ THREE, pointer }) {
        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x0a0b10, 4, 36);
        const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 100);
        const GREEN = 0x6fd49a, SP = 4, N = 12;

        const world = new THREE.Group();
        scene.add(world);
        const arch = new THREE.Shape();
        arch.moveTo(-2, 0); arch.lineTo(-2, 2.6); arch.absarc(0, 2.6, 2, Math.PI, 0, true); arch.lineTo(2, 0);
        arch.lineTo(2.35, 0); arch.lineTo(2.35, 2.6); arch.absarc(0, 2.6, 2.35, 0, Math.PI, false); arch.lineTo(-2.35, 0);
        const frameGeo = new THREE.EdgesGeometry(new THREE.ExtrudeGeometry(arch, { depth: 0.35, bevelEnabled: false, curveSegments: 16 }), 20);
        for (let i = 0; i < N; i++) {
            const f = new THREE.LineSegments(frameGeo, new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.7 }));
            f.position.set(0, -1.6, -i * SP);
            world.add(f);
        }
        // walls and ceiling rails
        const rails = [];
        [[-2.35, -1.6], [2.35, -1.6], [-2.35, 1], [2.35, 1]].forEach(([x, y]) => rails.push(new THREE.Vector3(x, y, 6), new THREE.Vector3(x, y, -N * SP)));
        scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rails), new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.35 })));

        // nav volume cells on the floor
        const cols = 8, rows = N * 8, cell = 0.5;
        const cells = new THREE.InstancedMesh(new THREE.PlaneGeometry(cell * 0.86, cell * 0.86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), cols * rows);
        const m = new THREE.Matrix4(), col = new THREE.Color();
        let k = 0;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            m.makeTranslation((c - cols / 2 + 0.5) * cell, -1.58, -r * cell + 2);
            cells.setMatrixAt(k, m);
            cells.setColorAt(k++, col.setRGB(0.1, 0.35, 0.2));
        }
        world.add(cells);

        // a nav agent walking the corridor ahead
        const agent = wire(THREE, new THREE.CapsuleGeometry(0.28, 0.8, 3, 8), 0xffffff, 0.6);
        scene.add(agent);

        return {
            scene, camera,
            update(t) {
                const travel = t * 2.6;
                world.position.z = travel % SP;
                let i = 0;
                for (let r = 0; r < rows; r++) {
                    const z = -r * cell + 2 + world.position.z;
                    for (let c = 0; c < cols; c++) {
                        const wave = Math.max(0, Math.sin(z * 0.9 - t * 3 + Math.abs(c - 3.5) * 0.6));
                        cells.setColorAt(i++, col.setRGB(0.05 + wave * 0.25, 0.22 + wave * 0.6, 0.12 + wave * 0.35));
                    }
                }
                cells.instanceColor.needsUpdate = true;
                agent.position.set(Math.sin(t * 0.8) * 1.1, -0.95 + Math.abs(Math.sin(t * 4)) * 0.05, -9 + Math.sin(t * 0.4) * 2);
                agent.rotation.y = t;
                const bob = Math.sin(t * 5.2) * 0.04;
                camera.position.set(pointer.x * 0.8 + Math.sin(t * 2.6) * 0.03, 0.1 + bob - pointer.y * 0.4, 3);
                camera.lookAt(pointer.x * 2.5, 0 - pointer.y * 1.2, -10);
            },
        };
    },

    // Level Editor: sectors drawn on a 2D grid that extrude into walls as the camera tilts to 3D.
    editor({ THREE, pointer }) {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
        const YELLOW = 0xffc800, RED = 0xff2a2a;

        const grid = new THREE.GridHelper(64, 64, 0x2c2c2c, 0x1a1a1a);
        scene.add(grid);

        const sectors = [
            { pts: [[-9, -5], [-3, -5], [-3, -1.5], [-1, -1.5], [-1, 1], [-3, 1], [-3, 4], [-9, 4]], h: 3 },
            { pts: [[-1, -1.5], [3, -1.5], [3, 1], [-1, 1]], h: 2.2 },
            { pts: [[3, -3.5], [5, -5.5], [8, -5.5], [10, -3.5], [10, 3], [8, 5], [5, 5], [3, 3]], h: 3.6 },
            { pts: [[-7, 4], [-5, 4], [-5, 8], [-7, 8]], h: 1.6 },
            { pts: [[5.5, -1.5], [7.5, -1.5], [7.5, 1.5], [5.5, 1.5]], h: 0.8, floor: 0.5 },
        ];
        const rise = new THREE.Group();
        scene.add(rise);
        const vertPts = [];
        sectors.forEach((s, si) => {
            const floor = s.floor || 0;
            const ring = s.pts.map(([x, z]) => new THREE.Vector3(x, floor, z));
            const shape = new THREE.Shape(s.pts.map(([x, z]) => new THREE.Vector2(x, -z)));
            const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a5a1c, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
            fill.position.y = floor + 0.01;
            scene.add(fill);
            const segs = [], tops = [], verts = [];
            ring.forEach((a, i) => {
                const b = ring[(i + 1) % ring.length];
                segs.push(a, b);
                tops.push(new THREE.Vector3(a.x, s.h, a.z), new THREE.Vector3(b.x, s.h, b.z));
                verts.push(a, new THREE.Vector3(a.x, s.h, a.z));
                vertPts.push(a);
            });
            const lineMat = new THREE.LineBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.95 });
            scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), lineMat));
            // top outline and vertical edges scale up from the floor
            const up = new THREE.Group();
            up.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tops), new THREE.LineBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.55 })));
            up.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(verts), new THREE.LineBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.35 })));
            // translucent walls
            const wallGeo = new THREE.BufferGeometry();
            const wp = [];
            ring.forEach((a, i) => {
                const b = ring[(i + 1) % ring.length];
                wp.push(a.x, floor, a.z, b.x, floor, b.z, b.x, s.h, b.z, a.x, floor, a.z, b.x, s.h, b.z, a.x, s.h, a.z);
            });
            wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
            up.add(new THREE.Mesh(wallGeo, new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false })));
            up.userData.floor = floor;
            rise.add(up);
            if (si === 0) {
                const sel = new THREE.BufferGeometry().setFromPoints([ring[0], ring[ring.length - 1]]);
                scene.add(new THREE.Line(sel, new THREE.LineBasicMaterial({ color: RED })));
            }
        });
        const points = new THREE.Points(new THREE.BufferGeometry().setFromPoints(vertPts), new THREE.PointsMaterial({ color: 0xffffff, size: 7, sizeAttenuation: false }));
        points.position.y = 0.02;
        scene.add(points);
        // player start
        const start = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 3).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3dff7a }));
        start.position.set(-6, 0.2, 0);
        scene.add(start);

        return {
            scene, camera,
            update(t) {
                const tilt = 0.5 - 0.5 * Math.cos(t * 0.32);            // 0 = plan view, 1 = 3D
                const ext = smooth(0.15, 0.85, tilt);
                rise.children.forEach((g) => {
                    g.scale.y = Math.max(0.001, ext);
                    g.position.y = g.userData.floor * (1 - ext);
                });
                const yaw = t * 0.07 + pointer.x * 0.6;
                const pitch = THREE.MathUtils.lerp(1.52, 0.62, tilt) - pointer.y * 0.15;
                const dist = THREE.MathUtils.lerp(26, 22, tilt);
                camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
                camera.lookAt(0.5, 0, 0);
                start.rotation.y = t;
            },
        };
    },

    // Level Modeller: a small CSG level. The room blocks itself out, then red negative
    // brushes slide into the walls, carve a doorway and a window, and slide out again
    // (the booleans re-evaluate live). UVs are box-projected in world space, like the tool.
    modeller({ THREE, renderer, pointer }) {
        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x14111c, 24, 56);
        const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        scene.add(new THREE.HemisphereLight(0xd9d0ff, 0x1d1628, 1.25));
        const sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
        sun.position.set(9, 14, 7);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
        sun.shadow.bias = -0.0008;
        scene.add(sun);
        const lamp = new THREE.PointLight(0xffa860, 0, 0, 1.6);
        lamp.position.set(0.6, 2.7, -0.4);
        scene.add(lamp);

        const tex = checkerTexture(THREE, '#8e88a6', '#bbb5cf', 8, 256);
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const TILE = 2;                                   // metres per texture repeat
        const matWall = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 });
        const matFloor = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, color: 0xd8d2ea });

        // Axis-aligned box whose UVs are projected from its coordinates, so textures line up
        // across neighbouring pieces and never stretch when a piece is resized.
        const boxMesh = (mat) => {
            const geo = new THREE.BoxGeometry(1, 1, 1);
            const m = new THREE.Mesh(geo, mat);
            m.userData.unit = Float32Array.from(geo.attributes.position.array);
            m.castShadow = m.receiveShadow = true;
            return m;
        };
        const setBox = (mesh, x0, x1, y0, y1, z0, z1) => {
            const pos = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv, nrm = mesh.geometry.attributes.normal;
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
            const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
            const u = mesh.userData.unit;
            for (let i = 0; i < pos.count; i++) {
                const x = cx + u[i * 3] * sx, y = cy + u[i * 3 + 1] * sy, z = cz + u[i * 3 + 2] * sz;
                pos.setXYZ(i, x, y, z);
                if (Math.abs(nrm.getX(i)) > 0.5) uv.setXY(i, z / TILE, y / TILE);
                else if (Math.abs(nrm.getY(i)) > 0.5) uv.setXY(i, x / TILE, z / TILE);
                else uv.setXY(i, x / TILE, y / TILE);
            }
            pos.needsUpdate = uv.needsUpdate = true;
            mesh.geometry.computeBoundingSphere();
            mesh.visible = sx > 0.01 && sy > 0.01 && sz > 0.01;
        };
        const grow = [];                                  // [object, delay] for the block-out intro
        const box = (b, mat, delay) => {
            const m = boxMesh(mat);
            setBox(m, ...b);
            scene.add(m);
            grow.push([m, delay]);
            return m;
        };

        const grid = new THREE.GridHelper(80, 80, 0x4b4260, 0x251f33);
        grid.position.y = -0.01;
        scene.add(grid);
        const catcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.35 }));
        catcher.receiveShadow = true;
        scene.add(catcher);

        // floor slab and entry steps
        box([-5, 5, 0, 0.4, -4, 4], matFloor, 0);
        box([5, 5.5, 0, 0.27, -0.9, 0.9], matFloor, 0.3);
        box([5.5, 6, 0, 0.13, -0.9, 0.9], matFloor, 0.35);

        // walls (0.4 thick, y 0.4 .. 3.6); each opening has an infill block that a brush carves
        const Y0 = 0.4, Y1 = 3.6;
        box([-5, -2.2, Y0, Y1, -4, -3.6], matWall, 0.4);                  // back wall + window
        box([0.2, 5, Y0, Y1, -4, -3.6], matWall, 0.5);
        box([-2.2, 0.2, Y0, 1.5, -4, -3.6], matWall, 0.55);
        box([-2.2, 0.2, 2.9, Y1, -4, -3.6], matWall, 0.6);
        const winFill = boxMesh(matWall);
        scene.add(winFill);
        box([-5, -4.6, Y0, Y1, -3.6, 4], matWall, 0.7);                   // left wall
        box([4.6, 5, Y0, Y1, -3.6, -0.9], matWall, 0.8);                  // right wall + door
        box([4.6, 5, Y0, Y1, 0.9, 4], matWall, 0.85);
        box([4.6, 5, 2.7, Y1, -0.9, 0.9], matWall, 0.9);
        const doorFill = boxMesh(matWall);
        scene.add(doorFill);
        box([-4.6, -2.3, Y0, 1.3, 3.6, 4], matWall, 1.0);                 // low front parapet
        box([1.1, 4.6, Y0, 1.3, 3.6, 4], matWall, 1.05);

        // columns at the front opening
        [-2.0, 0.5].forEach((x, i) => {
            const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, Y1 - Y0, 24).translate(0, (Y1 - Y0) / 2, 0), matWall);
            c.position.set(x, Y0, 3.8);
            c.castShadow = c.receiveShadow = true;
            scene.add(c);
            grow.push([c, 1.1 + i * 0.05]);
        });

        // spiral staircase in the back-left corner
        const STEPS = 16, sx = -3.25, sz = -2.2;
        for (let i = 0; i < STEPS; i++) {
            const step = boxMesh(matFloor);
            setBox(step, 0.18, 1.3, -0.07, 0.07, -0.26, 0.26);
            const pivot = new THREE.Group();
            pivot.position.set(sx, Y0 + 0.22 + i * (2.9 / STEPS), sz);
            pivot.rotation.y = Math.PI * 0.5 - i * (Math.PI * 1.55 / STEPS);
            pivot.add(step);
            scene.add(pivot);
            grow.push([pivot, 1.2 + i * 0.05, true]);
        }
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, Y1 - Y0 + 0.3, 20).translate(0, (Y1 - Y0 + 0.3) / 2, 0), matFloor);
        pole.position.set(sx, Y0, sz);
        pole.castShadow = true;
        scene.add(pole);
        grow.push([pole, 1.15]);

        // negative brushes: red outline plus a faint fill
        const cutMat = new THREE.LineBasicMaterial({ color: 0xff4d6d, transparent: true });
        const fillMat = new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.07, depthWrite: false });
        const brush = (w, h, d) => {
            const g = new THREE.Group();
            g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), cutMat));
            g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fillMat));
            scene.add(g);
            return g;
        };
        const doorCut = brush(1.0, 2.3, 1.8);
        const winCut = brush(2.4, 1.4, 1.0);

        const bulb = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.22)), new THREE.LineBasicMaterial({ color: 0xffd27a }));
        bulb.position.copy(lamp.position);
        scene.add(bulb);

        const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
        return {
            scene, camera,
            update(t) {
                const intro = reduced ? 99 : t;

                // 1) block-out: pieces grow up from the floor, staggered
                grow.forEach(([o, delay, uniform]) => {
                    const k = Math.max(0.001, ease((intro - delay) / 0.55));
                    if (uniform) o.scale.setScalar(k); else o.scale.y = k;
                });

                // 2) carve: brushes slide in, hold, slide out (10 s loop after the intro)
                const lt = reduced ? 4 : Math.max(0, t - 2.2) % 10;
                const k = ease(lt / 1.8) * (1 - ease((lt - 7.4) / 1.8));
                doorCut.position.set(THREE.MathUtils.lerp(6.9, 4.8, k), Y0 + 1.15, 0);
                winCut.position.set(-1.0, 2.2, THREE.MathUtils.lerp(-5.6, -3.8, k));
                // what is left of each opening = the wall slab minus the brush's extent
                setBox(doorFill, 4.6, Math.min(5, Math.max(4.6, doorCut.position.x - 0.5)), Y0, 2.7, -0.9, 0.9);
                setBox(winFill, -2.2, 0.2, 1.5, 2.9, Math.max(-4, Math.min(-3.6, winCut.position.z + 0.5)), -3.6);
                const walls = ease((intro - 0.9) / 0.55);
                doorFill.scale.y = winFill.scale.y = Math.max(0.001, walls);
                const brushes = ease((intro - 1.8) / 0.5);
                doorCut.visible = winCut.visible = brushes > 0;
                cutMat.opacity = brushes * (0.6 + 0.35 * Math.abs(Math.sin(t * 2.2)));

                // 3) the bake: a warm lamp comes up once the room is carved
                lamp.intensity = 14 * ease((intro - 2.4) / 1.2) * (0.94 + 0.06 * Math.sin(t * 3.1));
                bulb.visible = intro > 2.4;
                bulb.rotation.y = t;

                const yaw = 0.62 + Math.sin(t * 0.09) * 0.28 + pointer.x * 0.45;
                camera.position.set(Math.sin(yaw) * 21, 10.5 - pointer.y * 3, Math.cos(yaw) * 21);
                camera.lookAt(0.4, 1.3, -0.3);
            },
        };
    },

    // Terrain Generator: land rises out of the sea, holds, sinks and regenerates with a new seed.
    terrain({ THREE, pointer }) {
        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x14100c, 26, 70);
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
        scene.add(new THREE.HemisphereLight(0xffe2b8, 0x1d2a33, 1.0));
        const sun = new THREE.DirectionalLight(0xffc98a, 2.6);
        sun.position.set(-12, 9, -6);
        scene.add(sun);

        const S = 34, SEG = 150;
        const geo = new THREE.PlaneGeometry(S, S, SEG, SEG);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: false }));
        scene.add(land);
        const contour = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe8a33d, wireframe: true, transparent: true, opacity: 0.06 }));
        scene.add(contour);

        const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f5d6e, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.82 }));
        water.position.y = 0.6;
        scene.add(water);

        const pal = { sand: new THREE.Color(0xcdb68b), grass: new THREE.Color(0x5d7d3a), forest: new THREE.Color(0x3c5a2b), rock: new THREE.Color(0x7b6b5a), snow: new THREE.Color(0xeeeae2) };
        const c = new THREE.Color();
        let seed = 3, noise = makeNoise(seed), lastCycle = -1;
        const heights = new Float32Array(pos.count);

        const generate = () => {
            for (let i = 0; i < pos.count; i++) {
                const x = pos.array[i * 3], z = pos.array[i * 3 + 2];
                let h = 0, amp = 1, f = 0.06;
                for (let o = 0; o < 5; o++) {
                    const n = 1 - Math.abs(noise(x * f + seed * 10, z * f));
                    h += n * n * amp;
                    amp *= 0.5; f *= 2.05;
                }
                const r = Math.hypot(x, z) / (S * 0.5);
                heights[i] = Math.max(0, h * 6.2 - 1.2) * (1 - smooth(0.55, 1, r)) - smooth(0.7, 1, r) * 1.5;
            }
        };
        generate();

        return {
            scene, camera,
            update(t) {
                const CYCLE = 16, tt = t + CYCLE * 0.3;     // start with the land already risen
                const cycle = Math.floor(tt / CYCLE), ph = (tt % CYCLE) / CYCLE;
                if (cycle !== lastCycle) {
                    if (lastCycle !== -1) { seed++; noise = makeNoise(seed); generate(); }
                    lastCycle = cycle;
                }
                const g = reduced ? 1 : smooth(0, 0.3, ph) * (1 - smooth(0.88, 1, ph));
                for (let i = 0; i < pos.count; i++) {
                    const y = heights[i] * g - 1.4 * (1 - g);
                    pos.array[i * 3 + 1] = y;
                    if (y < 0.9) c.copy(pal.sand);
                    else if (y < 2.2) c.copy(pal.grass).lerp(pal.forest, smooth(1.2, 2.2, y));
                    else if (y < 4.4) c.copy(pal.forest).lerp(pal.rock, smooth(2.2, 3.6, y));
                    else c.copy(pal.rock).lerp(pal.snow, smooth(4.4, 5.4, y));
                    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
                }
                pos.needsUpdate = true;
                geo.attributes.color.needsUpdate = true;
                geo.computeVertexNormals();
                water.position.y = 0.6 + Math.sin(t * 0.8) * 0.04;
                const yaw = t * 0.06 + pointer.x * 0.6;
                camera.position.set(Math.sin(yaw) * 30, 15 - pointer.y * 5, Math.cos(yaw) * 30);
                camera.lookAt(0, 1, 0);
            },
        };
    },

    // JUICE BASIC: the program icon as a low-resolution 3D scene — a thick purplish glass cube
    // of sloshing orange juice with a detailed striped bendy straw, over a grid floor.
    juice({ THREE, renderer, pointer }) {
        renderer.setPixelRatio(0.56);
        renderer.domElement.style.imageRendering = 'pixelated';
        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x090710, 13, 32);
        const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

        scene.add(new THREE.HemisphereLight(0xfff0d8, 0x3a1466, 1.35));
        const sun = new THREE.DirectionalLight(0xfff2dc, 2.5);
        sun.position.set(4, 7, 5);
        scene.add(sun);
        const rimLight = new THREE.DirectionalLight(0xd088ff, 2.2);
        rimLight.position.set(-5, 3.5, -3);
        scene.add(rimLight);
        const backSpec = new THREE.DirectionalLight(0xffffff, 1.1);
        backSpec.position.set(1.5, 5, -6);
        scene.add(backSpec);

        const rig = new THREE.Group();
        scene.add(rig);

        // Helper for rounded-square Shape / Path
        const roundedRect = (Target, half, r) => {
            const p = new Target();
            p.moveTo(-half + r, -half);
            p.lineTo(half - r, -half);
            p.quadraticCurveTo(half, -half, half, -half + r);
            p.lineTo(half, half - r);
            p.quadraticCurveTo(half, half, half - r, half);
            p.lineTo(-half + r, half);
            p.quadraticCurveTo(-half, half, -half, half - r);
            p.lineTo(-half, -half + r);
            p.quadraticCurveTo(-half, -half, -half + r, -half);
            return p;
        };

        // --- 1. Thick-walled purplish crystal glass tumbler ---
        const S = 2.45;
        const T = 0.15;      // glass wall thickness
        const B = 0.18;      // solid glass bottom thickness
        const halfOut = S / 2;
        const halfIn = S / 2 - T;

        const wallShape = roundedRect(THREE.Shape, halfOut, 0.16);
        wallShape.holes.push(roundedRect(THREE.Path, halfIn, 0.08));
        const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
            depth: S - B,
            bevelEnabled: true,
            bevelThickness: 0.035,
            bevelSize: 0.035,
            bevelSegments: 2,
            curveSegments: 6,
        });
        wallGeo.rotateX(-Math.PI / 2);
        wallGeo.translate(0, -S / 2 + B, 0);

        const baseShape = roundedRect(THREE.Shape, halfOut, 0.16);
        const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
            depth: B,
            bevelEnabled: true,
            bevelThickness: 0.03,
            bevelSize: 0.03,
            bevelSegments: 2,
            curveSegments: 6,
        });
        baseGeo.rotateX(-Math.PI / 2);
        baseGeo.translate(0, -S / 2, 0);

        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0xc278ff,
            emissive: 0x421275,
            emissiveIntensity: 0.34,
            roughness: 0.07,
            metalness: 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            reflectivity: 1.0,
            transparent: true,
            opacity: 0.30,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const baseGlassMat = glassMat.clone();
        baseGlassMat.opacity = 0.44;

        const glassWalls = new THREE.Mesh(wallGeo, glassMat);
        glassWalls.renderOrder = 3;
        rig.add(glassWalls);

        const glassBase = new THREE.Mesh(baseGeo, baseGlassMat);
        glassBase.renderOrder = 2;
        rig.add(glassBase);

        // Crisp lavender-violet glass outlines & beveled rim highlights
        const outerEdges = edges(THREE, new THREE.BoxGeometry(S + 0.05, S + 0.05, S + 0.05), 0xe6beff, 0.92);
        outerEdges.renderOrder = 4;
        rig.add(outerEdges);

        const innerRimPts = roundedRect(THREE.Path, halfIn, 0.08).getPoints(24).map(p => new THREE.Vector3(p.x, S / 2 + 0.035, -p.y));
        const innerRim = new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(innerRimPts),
            new THREE.LineBasicMaterial({ color: 0xf7e6ff, transparent: true, opacity: 0.85 })
        );
        innerRim.renderOrder = 4;
        rig.add(innerRim);

        // Glossy vertical reflection streaks on the glass faces
        const sheenMat = new THREE.MeshBasicMaterial({
            color: 0xf3d6ff,
            transparent: true,
            opacity: 0.14,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
        });
        [
            [halfOut + 0.04, 0, halfOut * 0.48, 0],
            [-halfOut * 0.52, 0, halfOut + 0.04, Math.PI / 2],
            [-halfOut - 0.04, 0, -halfOut * 0.48, 0],
            [halfOut * 0.52, 0, -halfOut - 0.04, Math.PI / 2],
        ].forEach(([x, y, z, ry]) => {
            const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.18, S * 0.82), sheenMat);
            streak.position.set(x, y, z);
            streak.rotation.y = ry + Math.PI / 2;
            streak.renderOrder = 4;
            rig.add(streak);
        });

        // Warm internal glow radiating from the orange juice into the purple glass
        const juiceGlow = new THREE.PointLight(0xff7a00, 2.4, 5.5);
        juiceGlow.position.set(0, -0.15, 0);
        rig.add(juiceGlow);

        // --- 2. Vibrant orange sloshing liquid with warm orange-to-gold gradient ---
        const N = 16, W = halfIn * 2 - 0.06, level = 0.22;
        const floorY = -S / 2 + B + 0.03;
        const juiceGeo = new THREE.BoxGeometry(W, 1, W, N, 6, N);
        const jp = juiceGeo.attributes.position;
        const top = [];
        const colors = new Float32Array(jp.count * 3);
        const cBot = new THREE.Color(0xe84d00);
        const cMid = new THREE.Color(0xff840a);
        const cTop = new THREE.Color(0xffce3d);
        const cTmp = new THREE.Color();
        for (let i = 0; i < jp.count; i++) {
            const yNorm = jp.getY(i) + 0.5; // 0..1 before translate
            if (jp.getY(i) > 0.49) top.push(i);
            if (yNorm < 0.55) cTmp.copy(cBot).lerp(cMid, yNorm / 0.55);
            else cTmp.copy(cMid).lerp(cTop, (yNorm - 0.55) / 0.45);
            colors[i * 3] = cTmp.r;
            colors[i * 3 + 1] = cTmp.g;
            colors[i * 3 + 2] = cTmp.b;
        }
        juiceGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        juiceGeo.translate(0, 0.5, 0);

        const juice = new THREE.Mesh(
            juiceGeo,
            new THREE.MeshStandardMaterial({
                vertexColors: true,
                emissive: 0x8f2e00,
                emissiveIntensity: 0.45,
                roughness: 0.22,
                metalness: 0.04,
                flatShading: true,
            })
        );
        juice.position.y = floorY;
        juice.renderOrder = 1;
        rig.add(juice);

        // --- 3. Detailed striped bendy accordion straw ---
        const strawCanvas = document.createElement('canvas');
        strawCanvas.width = 64;
        strawCanvas.height = 64;
        const sctx = strawCanvas.getContext('2d');
        sctx.fillStyle = '#ff981a';
        sctx.fillRect(0, 0, 64, 64);
        // Vertical citrus stripes & crisp specular highlight lines
        const stripes = [
            [0, 10, '#ffd45c'],
            [10, 4, '#fff2b2'],
            [20, 12, '#e66700'],
            [36, 10, '#ffd45c'],
            [46, 3, '#fff6cc'],
            [54, 10, '#d95b00'],
        ];
        stripes.forEach(([x, w, col]) => {
            sctx.fillStyle = col;
            sctx.fillRect(x, 0, w, 64);
        });
        const strawTex = new THREE.CanvasTexture(strawCanvas);
        strawTex.wrapS = THREE.RepeatWrapping;
        strawTex.wrapT = THREE.RepeatWrapping;
        strawTex.colorSpace = THREE.SRGBColorSpace;

        const strawMat = new THREE.MeshStandardMaterial({
            map: strawTex,
            emissive: 0x5c2400,
            emissiveIntensity: 0.35,
            roughness: 0.25,
            metalness: 0.06,
            side: THREE.DoubleSide,
        });
        const ribCreaseMat = new THREE.MeshStandardMaterial({
            color: 0xd96400,
            emissive: 0x451800,
            emissiveIntensity: 0.35,
            roughness: 0.35,
        });
        const strawBoreMat = new THREE.MeshBasicMaterial({ color: 0x3b1200, side: THREE.DoubleSide });
        const strawLipMat = new THREE.MeshStandardMaterial({
            color: 0xffd260,
            emissive: 0x5c2400,
            emissiveIntensity: 0.4,
            roughness: 0.2,
        });

        const strawGroup = new THREE.Group();
        const R = 0.115;

        // Compute exact tilt so the straw rests cleanly against the inner right glass rim
        const p0x = -0.52, p0y = floorY + 0.08, p0z = -0.10;
        const rimAxisX = halfIn - R / Math.cos(0.585) - 0.005; // outer straw wall kisses x = +halfIn
        const rimY = S / 2 + 0.035;
        const dx = rimAxisX - p0x;
        const dy = rimY - p0y;
        const tiltZ = -Math.atan2(dx, dy);
        const distToRim = Math.hypot(dx, dy);
        const lowerLen = distToRim + 0.22;

        // Lower straight tube extending from the bottom-left inside the juice, resting on the right rim
        const lowerTube = new THREE.Mesh(new THREE.CylinderGeometry(R, R, lowerLen, 16, 1, true), strawMat);
        lowerTube.position.y = lowerLen / 2;
        lowerTube.renderOrder = 2;
        strawGroup.add(lowerTube);

        // Subtle inner shadow tube near the bottom opening
        const lowerBore = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.78, R * 0.78, 0.35, 12, 1, true), strawBoreMat);
        lowerBore.position.y = 0.18;
        strawGroup.add(lowerBore);

        // Articulated 6-pleat accordion flex joint curving outward past the rim
        const bendPivot = new THREE.Group();
        bendPivot.position.y = lowerLen;
        strawGroup.add(bendPivot);

        const pleats = 6;
        const bendAngle = -0.74; // curves smoothly outward over the rim
        const bendRadius = 0.42;
        let lastAnchor = bendPivot;

        // Build pleated bellows segments step-by-step along the curve
        for (let k = 0; k < pleats; k++) {
            const seg = new THREE.Group();
            const stepAng = bendAngle / pleats;
            const stepLen = (Math.abs(bendAngle) * bendRadius) / pleats;

            // Upper & lower bevel cones forming one crisp accordion ridge
            const ridgeHi = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.24, R * 0.94, stepLen * 0.5, 16), strawMat);
            ridgeHi.position.y = stepLen * 0.25;
            seg.add(ridgeHi);

            const ridgeLo = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.94, R * 1.24, stepLen * 0.5, 16), ribCreaseMat);
            ridgeLo.position.y = stepLen * 0.75;
            seg.add(ridgeLo);

            const next = new THREE.Group();
            next.position.y = stepLen;
            next.rotation.z = stepAng;
            seg.add(next);
            lastAnchor.add(seg);
            lastAnchor = next;
        }

        // Upper angled mouthpiece tube with hollow rimmed tip
        const upperLen = 0.95;
        const upperTube = new THREE.Mesh(new THREE.CylinderGeometry(R, R, upperLen, 16, 1, true), strawMat);
        upperTube.position.y = upperLen / 2;
        upperTube.renderOrder = 4;
        lastAnchor.add(upperTube);

        const upperBore = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.78, R * 0.78, upperLen * 0.5, 12, 1, true), strawBoreMat);
        upperBore.position.y = upperLen * 0.75;
        lastAnchor.add(upperBore);

        const tipRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.9, R * 0.14, 8, 16), strawLipMat);
        tipRim.rotation.x = Math.PI / 2;
        tipRim.position.y = upperLen;
        tipRim.renderOrder = 4;
        lastAnchor.add(tipRim);

        // Anchor straw so it rests on the inner rim of the glass wall
        strawGroup.position.set(p0x, p0y, p0z);
        strawGroup.rotation.set(0, 0, tiltZ);
        rig.add(strawGroup);

        // --- 4. Bubbles rising through the orange juice ---
        const bubbles = [];
        for (let k = 0; k < 12; k++) {
            const sz = 0.055 + (k % 3) * 0.025;
            const b = new THREE.Mesh(
                new THREE.OctahedronGeometry(sz, 0),
                new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffe8a3 : 0xffbe4d })
            );
            b.userData = {
                x: Math.sin(k * 7.1) * W * 0.36,
                z: Math.cos(k * 3.7) * W * 0.36,
                o: k / 12,
                spd: 0.22 + (k % 4) * 0.04,
            };
            b.renderOrder = 2;
            rig.add(b);
            bubbles.push(b);
        }

        const grid = new THREE.GridHelper(40, 40, 0x7a42cc, 0x2c1a4d);
        grid.position.y = -S / 2 - 0.03;
        scene.add(grid);

        return {
            scene, camera,
            update(t) {
                for (const i of top) {
                    const x = jp.getX(i), z = jp.getZ(i);
                    jp.setY(i, 1 + level + Math.sin(x * 2.2 + t * 2.1) * 0.13 + Math.cos(z * 2.6 - t * 1.7) * 0.10 + Math.sin(t * 0.9) * x * 0.08);
                }
                jp.needsUpdate = true;
                juiceGeo.computeVertexNormals();
                bubbles.forEach((b) => {
                    const ph = (t * b.userData.spd + b.userData.o) % 1;
                    b.position.set(
                        b.userData.x + Math.sin(t * 2.2 + b.userData.o * 12) * 0.05,
                        floorY + 0.06 + ph * (1 + level) * 0.92,
                        b.userData.z
                    );
                });
                rig.rotation.y = t * 0.35 + pointer.x * 0.8;
                rig.position.y = Math.sin(t * 0.8) * 0.08;
                camera.position.set(0, 2.55 - pointer.y * 1.2, 8.2);
                camera.lookAt(0, 0.15, 0);
            },
        };
    },
};

// ------------------------------------------------------------------
// 2D runner + scenes
// ------------------------------------------------------------------

function run2D(canvas, scene, accent) {
    const g = canvas.getContext('2d');
    const state = { w: 0, h: 0, dpr: 1, accent, pointer: pointerTracker() };
    const resize = () => {
        state.dpr = Math.min(devicePixelRatio, 2);
        state.w = hero.clientWidth;
        state.h = hero.clientHeight;
        canvas.width = state.w * state.dpr;
        canvas.height = state.h * state.dpr;
        g.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
        scene.resize?.(state, g);
        if (reduced) scene.draw(g, state, 6, 0);
    };
    const go = () => {
        resize();
        new ResizeObserver(resize).observe(hero);
        loop((t, dt) => { state.pointer.step(); scene.draw(g, state, t, dt); });
    };
    (document.fonts?.ready || Promise.resolve()).then(go);
}

const SCENES_2D = {

    // PixelPaint 98 Pro: a Win98-style window where pixel art gets painted one pixel at a time.
    pixelpaint: (() => {
        // 32x32 character sprite
        const SPRITE = {
            pal: { k: '#000000', p: '#9c1f98', P: '#671465', m: '#bf00ba', t: '#b6a273', T: '#74684c', d: '#332e21' },
            rows: [
                '................................', '.................k..............',
                '................ktkk............', '...............kttttk...........',
                '...............ktdTttk..........', '...............ktdTTttk.........',
                '...............ktdTTdtk.........', '...............ktdkTTdtkkk......',
                '.............kkkktktttttttk.....', '...........kkppkktkttttttttk....',
                '.........kkppppkkttttttttdTtk...', '........kppppppmmkttttTTdkdttk..',
                '.......kppppppmmmmkktTTTdddtdk..', '.......kpppppmmmmmmmkTTTTTtddk..',
                '........kkkkkmmmmmmmmkTTTtddddk.', '........kPPPkkkPPPPPPPkTTdddddk.',
                '......kkPPPPPPPPPPPpppPkTTTdkk..', '....kkpppmpPPPPPPppppppktttkk...',
                '...kpppmmmpppppppppppppkkkk.....', '..kppmmmmpppppmppppppppkPPk.....',
                '.kppmmmppppppmppppppmpkkPPk.....', '.kpmmmppppppmmppppmmpkdkPk......',
                '.kppppppppmmmmmmmmmmkdkPk.......', '.kkkkmmmkkkmmmkkkkkkdkPk........',
                '.kPPPkkkPPPkkkPPPkddkPk.........', '.kPPPPPPPPkddkPPkddkPk..........',
                '..kPPPPPkkTdkPPkTTkPk...........', '...kkkPPTTTkPPkTTkkk............',
                '......kkTTkkkkkTTk..............', '........kk.....kk...............',
                '................................', '................................',
            ],
        };
        const N = SPRITE.rows.length;
        const filled = [];
        SPRITE.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') filled.push([x, y, SPRITE.pal[ch]]); }));
        let cell = 16, ox = 0, oy = 0, win = null;
        return {
            resize(s) {
                const area = Math.min(s.h * 0.62, s.w * (s.w > 980 ? 0.36 : 0.8));
                cell = Math.max(4, Math.floor(area / N));
                const size = cell * N;
                const cx = s.w > 980 ? s.w * 0.72 : s.w / 2;
                ox = Math.round(cx - size / 2);
                oy = Math.round(s.h * 0.5 - size / 2 + 14);
                win = { x: ox - 18, y: oy - 52, w: size + 36, h: size + 88 };
            },
            draw(g, s, t) {
                g.fillStyle = '#006b6b';
                g.fillRect(0, 0, s.w, s.h);
                // desktop dither grid
                g.fillStyle = 'rgba(255,255,255,.035)';
                const step = 24;
                for (let y = 0; y < s.h; y += step) for (let x = (y / step) % 2 ? step / 2 : 0; x < s.w; x += step) g.fillRect(x, y, 3, 3);

                const px = s.pointer.x * 10, py = s.pointer.y * 8;
                g.save();
                g.translate(px, py);
                bevelBox(g, win.x, win.y, win.w, win.h);
                const grad = g.createLinearGradient(win.x, 0, win.x + win.w, 0);
                grad.addColorStop(0, '#000080'); grad.addColorStop(1, '#1084d0');
                g.fillStyle = grad;
                g.fillRect(win.x + 4, win.y + 4, win.w - 8, 22);
                g.fillStyle = '#fff';
                g.font = 'bold 12px Tahoma, Verdana, sans-serif';
                g.textBaseline = 'middle';
                g.fillText('PixelPaint 98 Pro - sprite.png', win.x + 10, win.y + 15);
                ['✕', '□', '_'].forEach((ch, i) => {
                    const bx = win.x + win.w - 24 - i * 20;
                    bevelBox(g, bx, win.y + 7, 16, 14);
                    g.fillStyle = '#000'; g.font = 'bold 10px Tahoma, sans-serif'; g.fillText(ch, bx + 4, win.y + 14);
                });
                g.fillStyle = '#000';
                g.font = '12px Tahoma, Verdana, sans-serif';
                ['File', 'Edit', 'Image', 'Layer', 'Scripts'].reduce((x, m) => { g.fillText(m, x, win.y + 38); return x + g.measureText(m).width + 14; }, win.x + 10);

                const size = cell * N;
                // transparent checkerboard canvas
                for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                    g.fillStyle = (x + y) % 2 ? '#d9d9d9' : '#f2f2f2';
                    g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
                }
                const PER = 14, ph = (t % PER) / PER;
                const shown = Math.floor(smooth(0.02, 0.62, ph) * filled.length);
                const fade = 1 - smooth(0.9, 1, ph);
                g.globalAlpha = fade;
                for (let i = 0; i < shown; i++) {
                    const [x, y, c] = filled[i];
                    g.fillStyle = c;
                    g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
                }
                g.globalAlpha = 1;
                g.strokeStyle = 'rgba(0,0,0,.08)';
                g.lineWidth = 1;
                g.beginPath();
                for (let i = 1; i < N; i++) {
                    g.moveTo(ox + i * cell + 0.5, oy); g.lineTo(ox + i * cell + 0.5, oy + size);
                    g.moveTo(ox, oy + i * cell + 0.5); g.lineTo(ox + size, oy + i * cell + 0.5);
                }
                g.stroke();
                // pencil cursor on the last painted pixel
                const cur = filled[Math.min(filled.length - 1, Math.max(0, shown - 1))];
                if (cur && ph < 0.66) drawPencil(g, ox + cur[0] * cell + cell * 0.6, oy + cur[1] * cell + cell * 0.4);
                // palette strip
                const pal = Object.values(SPRITE.pal);
                pal.forEach((c, i) => { bevelBox(g, win.x + 12 + i * 22, win.y + win.h - 28, 18, 18, true); g.fillStyle = c; g.fillRect(win.x + 15 + i * 22, win.y + win.h - 25, 12, 12); });
                g.restore();
            },
        };
        function bevelBox(g, x, y, w, h, inset = false) {
            g.fillStyle = '#c0c0c0';
            g.fillRect(x, y, w, h);
            g.fillStyle = inset ? '#808080' : '#ffffff';
            g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
            g.fillStyle = inset ? '#ffffff' : '#404040';
            g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
        }
        function drawPencil(g, x, y) {
            g.save();
            g.translate(x, y);
            g.rotate(-Math.PI / 4);
            g.fillStyle = '#1b1b1b'; g.beginPath(); g.moveTo(0, 0); g.lineTo(6, -5); g.lineTo(6, 5); g.fill();
            g.fillStyle = '#f5d7a1'; g.beginPath(); g.moveTo(3, -2.5); g.lineTo(12, -6); g.lineTo(12, 6); g.lineTo(3, 2.5); g.fill();
            g.fillStyle = '#ffd23f'; g.fillRect(12, -6, 30, 12);
            g.fillStyle = '#c9a100'; g.fillRect(12, 2, 30, 4);
            g.fillStyle = '#bdbdbd'; g.fillRect(42, -6, 6, 12);
            g.fillStyle = '#ff8fab'; g.fillRect(48, -6, 8, 12);
            g.strokeStyle = '#1b1b1b'; g.lineWidth = 1.5; g.strokeRect(12, -6, 44, 12);
            g.restore();
        }
    })(),

};

// ------------------------------------------------------------------
// boot
// ------------------------------------------------------------------

if (hero) {
    const canvas = document.createElement('canvas');
    canvas.className = 'pa-hero__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    hero.prepend(canvas);
    const kind = hero.dataset.hero;
    const accent = getComputedStyle(hero).getPropertyValue('--p').trim() || '#1e9cf0';
    if (SCENES_2D[kind]) run2D(canvas, SCENES_2D[kind], accent);
    else if (SCENES_3D[kind]) run3D(canvas, SCENES_3D[kind], accent);
}
