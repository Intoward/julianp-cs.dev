import { rng } from '../lib/textures-node';
import { SCENE_FIRE_X, SCENE_LAKE_TOP, SCENE_SHORE } from './campfire';

/**
 * Night sky for the 404 page: twinkling field stars, the number "404" drawn as a
 * constellation (it traces itself in on load), the odd shooting star, and an
 * 8-bit landscape — glowing pixel moon, blocky hills with pines, a lake that
 * reflects the stars / moon / campfire, and the ground. The landscape sits on
 * the campfire canvas' pixel grid so the two layers read as one picture.
 *
 * Nothing is cached in an offscreen canvas: browsers may discard canvas
 * backing stores (background tabs, memory pressure), so the landscape is kept
 * as Path2D geometry and repainted every frame.
 */

type Pt = [number, number];
type Star = { x: number; y: number; s: number; tw: number; ph: number; warm: boolean };
type GlyphStar = Star & { at: number; major: boolean };
type Line = { a: Pt; b: Pt; at0: number; at1: number };
type Glint = { i: number; j: number; tw: number; ph: number; a: number; warm: boolean };
type Wave = { j: number; i0: number; len: number; speed: number };

// Digits in a unit box (width 0.62, height 1). Each is a list of polylines.
const DIGIT_W = 0.62;
const DIGIT_GAP = 0.3;
const FOUR: Pt[][] = [[[0.46, 1], [0.46, 0], [0.02, 0.66], [0.62, 0.66]]];
const ZERO: Pt[][] = [
  (() => {
    const pts: Pt[] = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      pts.push([0.31 + Math.cos(a) * 0.3, 0.5 + Math.sin(a) * 0.5]);
    }
    pts.push(pts[0]);
    return pts;
  })(),
];
const GLYPH = [FOUR, ZERO, FOUR];

const C = {
  ground: '#0c0a17',
  shore: '#18132b',
  reed: '#1c2c2c',
  hillFar: '#0f0d27',
  hillNear: '#0b0a1d',
  hillReflect: '#0e0c26',
  wave: 'rgba(130,146,230,0.45)',
  moon: '#fff1c4',
  moonHi: '#fffbea',
  moonShade: '#ecd391',
  crater: '#dcc07a',
};
// lake bands, far shore → near shore
const LAKE = ['#36418c', '#303a82', '#2c3579', '#283070', '#242b67', '#21275e', '#1e2355', '#1b1f4c', '#181c44', '#15183c'];

/** Stable per-index hash in [0, 1). */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Sky404Opts {
  /** Element whose box the "404" should fill. */
  glyphEl: HTMLElement;
  /** The campfire canvas box in this canvas' CSS px, and its art-pixel size. */
  scene: () => { left: number; top: number; block: number };
  /** Elements the moon must not cover. */
  avoid: () => Element[];
  reduced: boolean;
}

export function startSky404(canvas: HTMLCanvasElement, { glyphEl, scene, avoid, reduced }: Sky404Opts) {
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  let raf = 0;
  let running = false;
  let field: Star[] = [];
  let glyph: GlyphStar[] = [];
  let lines: Line[] = [];
  let shooting: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let t = 0;
  let reveal = reduced ? 10 : 0; // seconds into the constellation trace
  const TRACE = 2.4;

  // art-grid mapping (art px → canvas px), set in layout()
  let g = { left: 0, top: 0, b: 6 };
  const gx = (i: number) => Math.round(g.left + i * g.b);
  const gy = (j: number) => Math.round(g.top + j * g.b);
  const cell = (p: Path2D, i: number, j: number, wi = 1, hj = 1) => p.rect(gx(i), gy(j), gx(i + wi) - gx(i), gy(j + hj) - gy(j));
  let i0 = 0;
  let i1 = 0;

  // landscape geometry
  let hillFar = new Path2D();
  let hillNear = new Path2D();
  let hillReflect = new Path2D();
  let reeds = new Path2D();
  const lakeBands: Path2D[] = [];
  let moonParts: { path: Path2D; color: string }[] = [];
  let halo: { path: Path2D; a: number }[] = [];
  let moon = { i: 0, j: 0, r: 7, x: 0 };
  let glints: Glint[] = [];
  let waves: Wave[] = [];

  const layout = () => {
    const r = rng(404);
    const cr = canvas.getBoundingClientRect();
    const gr = glyphEl.getBoundingClientRect();
    const sc = scene();
    g = { left: sc.left, top: sc.top, b: Math.max(2, sc.block) };
    i0 = Math.floor(-g.left / g.b) - 2;
    i1 = Math.ceil((W - g.left) / g.b) + 2;
    const lakeTop = gy(SCENE_LAKE_TOP);

    // --- the "404" constellation ---
    // Size the 404 to its box, then find a spot on the right for the moon that
    // clears it and the UI; if there is none, shrink the 404 a little and retry.
    const totalW = DIGIT_W * 3 + DIGIT_GAP * 2;
    const R = 7;
    const reach = (R + 6) * g.b;
    const pad = (R + 2) * g.b;
    const navH = 80;
    const ui = avoid().map((el) => {
      const b = el.getBoundingClientRect();
      return { l: b.left - cr.left, r: b.right - cr.left, t: b.top - cr.top, b: b.bottom - cr.top };
    });
    const candidates: Pt[] = [
      [W * 0.84, Math.max(navH + reach, lakeTop * 0.3)],
      [W * 0.86, navH + reach * 0.8],
      [W * 0.88, lakeTop * 0.55],
      [W - reach * 0.7, navH + reach * 0.6],
    ];
    let h = Math.max(60, Math.min(gr.height * 0.78, (gr.width * 0.86) / totalW, 300));
    let ox = 0;
    let oy = 0;
    let gb = { l: 0, r: 0, t: 0, b: 0 };
    let spot: Pt | undefined;
    for (let attempt = 0; attempt < 6; attempt++) {
      ox = gr.left - cr.left + (gr.width - totalW * h) / 2;
      oy = gr.top - cr.top + (gr.height - h) / 2;
      gb = { l: ox - h * 0.12, r: ox + totalW * h + h * 0.12, t: oy - h * 0.12, b: oy + h * 1.12 };
      const blockers = [gb, ...ui];
      spot = candidates.find(
        ([x, y]) =>
          y + pad < lakeTop - 8 * g.b &&
          blockers.every((k) => x + pad < k.l || x - pad > k.r || y + pad < k.t || y - pad > k.b),
      );
      if (spot || h <= 70) break;
      h = Math.max(70, h * 0.88);
    }
    const [mx, my] = spot ?? candidates[0];
    moon = { i: Math.round((mx - g.left) / g.b), j: Math.round((my - g.top) / g.b), r: R, x: mx };
    const spacing = Math.max(9, h / 11);
    glyph = [];
    lines = [];

    const strokes: Pt[][] = [];
    GLYPH.forEach((digit, k) => {
      const dx = ox + k * (DIGIT_W + DIGIT_GAP) * h;
      digit.forEach((poly) => strokes.push(poly.map(([x, y]) => [dx + x * h, oy + y * h] as Pt)));
    });
    let total = 0;
    for (const s of strokes) for (let k = 1; k < s.length; k++) total += Math.hypot(s[k][0] - s[k - 1][0], s[k][1] - s[k - 1][1]);

    let run = 0;
    for (const s of strokes) {
      const closed = s[0][0] === s[s.length - 1][0] && s[0][1] === s[s.length - 1][1];
      for (let k = 0; k < s.length; k++) {
        if (closed && k === s.length - 1) break;
        const [x, y] = s[k];
        glyph.push({ x, y, s: Math.max(2.4, h / 34), tw: 0.5 + r() * 1.2, ph: r() * 10, warm: r() < 0.5, at: run / total, major: true });
        if (k === s.length - 1) break;
        const [nx, ny] = s[k + 1];
        const len = Math.hypot(nx - x, ny - y);
        lines.push({ a: [x, y], b: [nx, ny], at0: run / total, at1: (run + len) / total });
        const n = Math.max(1, Math.round(len / spacing));
        for (let m = 1; m < n; m++) {
          const f = m / n;
          const j = h * 0.012;
          glyph.push({
            x: x + (nx - x) * f + (r() - 0.5) * j,
            y: y + (ny - y) * f + (r() - 0.5) * j,
            s: Math.max(0.9, h / 120) * (0.8 + r() * 0.6),
            tw: 0.8 + r() * 2,
            ph: r() * 10,
            warm: r() < 0.3,
            at: (run + len * f) / total,
            major: false,
          });
        }
        run += len;
      }
    }

    // --- moon: pixel disc, craters, and a stepped/dithered halo ---
    moonParts = [C.moon, C.moonHi, C.moonShade, C.crater].map((color) => ({ path: new Path2D(), color }));
    const craters = new Set(['-2,-3', '-1,-3', '-2,-2', '3,1', '1,3', '2,3', '-4,1', '-3,2', '4,-3']);
    halo = [0.2, 0.11, 0.05].map((a) => ({ path: new Path2D(), a }));
    for (let dj = -R - 7; dj <= R + 7; dj++)
      for (let di = -R - 7; di <= R + 7; di++) {
        const d = Math.hypot(di, dj);
        const ci = moon.i + di;
        const cj = moon.j + dj;
        if (d <= R + 0.35) {
          const k = craters.has(`${di},${dj}`) ? 3 : di + dj > R * 0.55 ? 2 : di + dj < -R * 0.7 && d > R - 2.2 ? 1 : 0;
          cell(moonParts[k].path, ci, cj);
        } else if (d <= R + 2.2) cell(halo[0].path, ci, cj);
        else if (d <= R + 4.4) cell(halo[1].path, ci, cj);
        else if (d <= R + 6.8 && ((ci + cj) & 1)) cell(halo[2].path, ci, cj);
      }

    // --- field stars, thinned behind the glyph and kept off the moon ---
    const n = Math.round((W * lakeTop) / 4200);
    field = [];
    for (let k = 0; k < n; k++) {
      const x = r() * W;
      const y = Math.pow(r(), 1.2) * (lakeTop - 12);
      if (x > gb.l - h * 0.1 && x < gb.r + h * 0.1 && y > gb.t && y < gb.b && r() < 0.8) continue;
      if (Math.hypot(x - mx, y - my) < (R + 4) * g.b) continue;
      field.push({ x, y, s: 0.35 + r() * 1.15, tw: 0.6 + r() * 2.2, ph: r() * 10, warm: r() < 0.3 });
    }

    // --- hills (per art column, stable across resizes) ---
    const ridge = (amp: number, f1: number, f2: number, p: number, lift: number) => (i: number) =>
      Math.max(0, Math.round(lift + amp * (Math.sin(i * f1 + p) * 0.6 + Math.sin(i * f2 + p * 2.3) * 0.4)));
    const far = ridge(4.5, 0.05, 0.13, 1.7, 7);
    const near = ridge(2.5, 0.09, 0.21, 4.2, 3);
    hillFar = new Path2D();
    hillNear = new Path2D();
    hillReflect = new Path2D();
    for (let i = i0; i < i1; i++) {
      const hf = far(i);
      cell(hillFar, i, SCENE_LAKE_TOP - hf, 1, hf);
      cell(hillNear, i, SCENE_LAKE_TOP - near(i), 1, near(i));
      const depth = Math.min(SCENE_SHORE - SCENE_LAKE_TOP - 3, Math.round(Math.max(hf, near(i)) * 0.4));
      cell(hillReflect, i, SCENE_LAKE_TOP, 1, depth);
      // pines on the far ridge
      if (hash(i) < 0.085) {
        const tall = 5 + Math.floor(hash(i + 0.5) * 5);
        const top = SCENE_LAKE_TOP - hf - tall;
        for (let k = 0; k < tall; k++) {
          const wHalf = Math.min(3, Math.floor((k + 1) / 2.2));
          cell(hillFar, i - wHalf, top + k, wHalf * 2 + 1, 1);
        }
      }
    }

    // --- lake bands, reeds on the near shore ---
    lakeBands.length = 0;
    LAKE.forEach((_, k) => {
      const p = new Path2D();
      cell(p, i0, SCENE_LAKE_TOP + k, i1 - i0, 1);
      lakeBands.push(p);
    });
    reeds = new Path2D();
    for (let i = i0; i < i1; i++) {
      if (hash(i * 3.1) > 0.16) continue;
      const tall = 1 + Math.floor(hash(i * 7.7) * 3);
      cell(reeds, i, SCENE_SHORE - tall, 1, tall);
      if (hash(i * 5.3) < 0.5) cell(reeds, i + 1, SCENE_SHORE - 1, 1, 1);
    }

    // --- reflections: the sky squashed upside-down into the lake ---
    const lakeRows = SCENE_SHORE - SCENE_LAKE_TOP;
    glints = [];
    const reflect = (s: Star, a: number) => {
      const i = Math.round((s.x - g.left) / g.b);
      const depth = Math.max(0, Math.min(1, (lakeTop - s.y) / lakeTop));
      const j = SCENE_LAKE_TOP + 1 + Math.floor(depth * (lakeRows - 2));
      const reflectDepth = Math.round(Math.max(far(i), near(i)) * 0.4);
      if (j < SCENE_LAKE_TOP + reflectDepth) return; // hidden in the hills' reflection
      glints.push({ i, j, tw: s.tw, ph: s.ph, a, warm: s.warm });
    };
    field.forEach((s) => s.s > 0.9 && reflect(s, 0.55));
    glyph.forEach((s, k) => (s.major || k % 2 === 0) && reflect(s, s.major ? 0.8 : 0.5));

    waves = [];
    for (let j = SCENE_LAKE_TOP + 1; j < SCENE_SHORE; j++)
      for (let k = 0; k < 4; k++)
        waves.push({ j, i0: r() * (i1 - i0), len: 2 + Math.floor(r() * 4), speed: (r() < 0.5 ? -1 : 1) * (0.6 + r() * 1.4) });
  };

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout();
    if (!running) draw(performance.now(), 0);
  };

  const sparkle = (x: number, y: number, s: number, a: number, warm: boolean) => {
    const c = warm ? '255,226,168' : '232,236,255';
    const grd = ctx.createRadialGradient(x, y, 0, x, y, s * 3);
    grd.addColorStop(0, `rgba(${c},${0.5 * a})`);
    grd.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, y, s * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${c},${a})`;
    ctx.beginPath();
    ctx.moveTo(x, y - s * 1.6);
    ctx.quadraticCurveTo(x + s * 0.15, y - s * 0.15, x + s * 1.6, y);
    ctx.quadraticCurveTo(x + s * 0.15, y + s * 0.15, x, y + s * 1.6);
    ctx.quadraticCurveTo(x - s * 0.15, y + s * 0.15, x - s * 1.6, y);
    ctx.quadraticCurveTo(x - s * 0.15, y - s * 0.15, x, y - s * 1.6);
    ctx.fill();
  };

  /** A shimmering column of broken horizontal streaks on the water. */
  const glade = (ci: number, maxHalf: number, color: string, alpha: number, fromRow: number, step: number) => {
    const lineH = Math.max(1, Math.round(g.b * 0.5));
    ctx.fillStyle = color;
    for (let j = fromRow; j < SCENE_SHORE; j++) {
      const depth = (j - SCENE_LAKE_TOP) / (SCENE_SHORE - SCENE_LAKE_TOP);
      ctx.globalAlpha = alpha * (1 - depth * 0.4);
      const y = gy(j) + Math.round((g.b - lineH) / 2);
      // two broken streaks per row that drift and stretch smoothly (still stepped, 8-bit style)
      for (let k = 0; k < 2; k++) {
        const stretch = 0.5 + 0.5 * Math.sin(step * 0.7 + j * 1.9 + k * 2.3);
        const len = 1 + Math.round(stretch * maxHalf * (1.1 - depth * 0.5));
        const off = Math.round(Math.sin(step * 0.9 + j * 2.1 + k * 2.6) * maxHalf * 0.55) - (k ? 0 : len);
        const x = gx(ci + off);
        ctx.fillRect(x, y, gx(ci + off + len) - x, lineH);
      }
    }
    ctx.globalAlpha = 1;
  };

  let last = performance.now();
  const draw = (now: number, dtOverride?: number) => {
    const raw = dtOverride ?? Math.max(0, (now - last) / 1000);
    last = now;
    t += Math.min(0.05, raw);
    reveal += Math.min(0.5, raw); // follows real time so it finishes on slow / throttled devices
    const p = Math.min(1, Math.max(0, (reveal - 0.3) / TRACE));
    const step = Math.floor(t * 6); // 8-bit water animates at ~6 fps
    const lakeTop = gy(SCENE_LAKE_TOP);

    ctx.clearRect(0, 0, W, H);

    for (const s of field) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph));
      ctx.fillStyle = s.warm ? `rgba(255,232,190,${a})` : `rgba(236,238,255,${a})`;
      ctx.fillRect(s.x, s.y, s.s * 1.4, s.s * 1.4);
    }

    // constellation lines trace in, then settle to a faint glow
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    const settle = Math.min(1, Math.max(0, (reveal - 0.3 - TRACE) / 1.2));
    ctx.strokeStyle = `rgba(255,214,160,${0.42 - settle * 0.2})`;
    ctx.beginPath();
    for (const l of lines) {
      if (p <= l.at0) continue;
      const f = Math.min(1, (p - l.at0) / (l.at1 - l.at0));
      ctx.moveTo(l.a[0], l.a[1]);
      ctx.lineTo(l.a[0] + (l.b[0] - l.a[0]) * f, l.a[1] + (l.b[1] - l.a[1]) * f);
    }
    ctx.stroke();

    for (const s of glyph) {
      if (p < s.at) continue;
      const age = reveal - 0.3 - s.at * TRACE; // brief flare as each star "lights"
      const flare = Math.max(0, 1 - age / 0.45);
      const tw = 0.5 + 0.5 * Math.sin(t * s.tw + s.ph);
      if (s.major) sparkle(s.x, s.y, s.s * (0.85 + 0.15 * tw + flare * 0.6), 0.75 + 0.25 * tw, s.warm);
      else {
        const a = Math.min(1, 0.6 + 0.4 * tw + flare);
        ctx.fillStyle = s.warm ? `rgba(255,228,180,${a})` : `rgba(240,242,255,${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.s * (1 + flare), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!reduced) {
      if (!shooting && reveal > TRACE + 2 && Math.random() < Math.min(0.05, raw) * 0.1) {
        shooting = { x: Math.random() * W * 0.7, y: Math.random() * lakeTop * 0.35, vx: W * (0.45 + Math.random() * 0.3), vy: lakeTop * 0.2, life: 1 };
      }
      if (shooting) {
        const s = shooting;
        const dt = Math.min(0.05, raw);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt * 1.2;
        const grd = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.12, s.y - s.vy * 0.12);
        grd.addColorStop(0, `rgba(255,240,210,${Math.max(0, s.life)})`);
        grd.addColorStop(1, 'rgba(255,240,210,0)');
        ctx.strokeStyle = grd;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12);
        ctx.stroke();
        if (s.life <= 0 || s.y > lakeTop) shooting = null;
      }
    }

    // moon: stepped pixel halo that breathes slowly, then the disc
    const pulse = 0.85 + 0.15 * Math.sin(t * 0.9);
    ctx.fillStyle = 'rgb(255,234,176)';
    for (const h of halo) {
      ctx.globalAlpha = h.a * pulse;
      ctx.fill(h.path);
    }
    ctx.globalAlpha = 1;
    for (const m of moonParts) {
      ctx.fillStyle = m.color;
      ctx.fill(m.path);
    }

    // hills
    ctx.fillStyle = C.hillFar;
    ctx.fill(hillFar);
    ctx.fillStyle = C.hillNear;
    ctx.fill(hillNear);

    // lake
    LAKE.forEach((c, k) => {
      ctx.fillStyle = c;
      ctx.fill(lakeBands[k]);
    });
    ctx.fillStyle = C.hillReflect;
    ctx.fill(hillReflect);

    ctx.fillStyle = C.wave;
    for (const w of waves) {
      const span = i1 - i0;
      const i = i0 + Math.floor((((w.i0 + step * w.speed * 0.25) % span) + span) % span);
      const x = gx(i);
      ctx.fillRect(x, gy(w.j), gx(i + w.len) - x, Math.max(1, Math.round(g.b * 0.34)));
    }

    // star glints: snapped to the grid, wobbling sideways in half-pixel steps
    const gs = Math.max(1.5, g.b * 0.5);
    for (const s of glints) {
      const tw = 0.5 + 0.5 * Math.sin(t * s.tw * 1.6 + s.ph);
      if (tw < 0.25) continue;
      const wob = Math.round(Math.sin(step * 0.7 + s.j * 1.7 + s.ph)) * 0.5;
      ctx.fillStyle = s.warm ? `rgba(255,228,180,${s.a * tw})` : `rgba(236,240,255,${s.a * tw})`;
      ctx.fillRect(gx(s.i) + (wob + 0.25) * g.b, gy(s.j) + (g.b - gs) / 2, gs, gs);
    }

    // moonlight: slow, soft shimmer (updates ~2×/s); the firelight below flickers faster
    glade(moon.i, Math.round(moon.r * 0.75), '#f2e4b8', 0.5, SCENE_LAKE_TOP + 1, Math.floor(t * 2) * 0.5);
    glade(SCENE_FIRE_X, 6, '#ffa24e', 0.55 + 0.2 * Math.sin(step * 2.1), SCENE_LAKE_TOP + 2, step + 7);

    // near shore + ground
    ctx.fillStyle = C.ground;
    ctx.fillRect(0, gy(SCENE_SHORE), W, H - gy(SCENE_SHORE));
    ctx.fillStyle = C.shore;
    ctx.fillRect(0, gy(SCENE_SHORE), W, gy(SCENE_SHORE + 1) - gy(SCENE_SHORE));
    ctx.fillStyle = C.reed;
    ctx.fill(reeds);
  };

  const loop = (now: number) => {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    draw(now);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  ro.observe(glyphEl);
  canvas.addEventListener('contextrestored', () => draw(performance.now(), 0));
  resize();

  return {
    /** Recompute positions (e.g. after fonts load and the layout shifts). */
    relayout: resize,
    start() {
      if (running || reduced) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
