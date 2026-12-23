/**
 * 8-bit campfire scene for the 404 page: a knight resting on a log, roasting a
 * marshmallow over a procedural pixel fire, pines at his back and a shiba
 * asleep by the flames. Everything is drawn into a tiny 160×56 buffer and
 * scaled up by CSS with `image-rendering: pixelated`.
 *
 * The sky canvas behind (sky404.ts) draws the hills, lake and ground on the
 * same pixel grid, using the row constants exported here.
 */

export const SCENE_W = 160;
export const SCENE_H = 56;
/** Lake spans rows LAKE_TOP..SHORE-1; near ground starts at SHORE. */
export const SCENE_LAKE_TOP = 32;
export const SCENE_SHORE = 42;
/** Row the knight's boots and the fire stones stand on. */
export const SCENE_GROUND = 47;
export const SCENE_FIRE_X = 92;

type RGB = [number, number, number];
type Sprite = { w: number; h: number; px: (RGB | null)[] };

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const OUTLINE = hex('#0b0a14');
const PAL: Record<string, RGB> = {
  K: OUTLINE,
  S: hex('#e4e8f2'), // steel, lit (fire side)
  s: hex('#9aa3b8'), // steel
  d: hex('#5a6178'), // steel, shade
  V: hex('#14111f'), // visor slit
  R: hex('#e0473c'), // plume
  r: hex('#9c2a36'), // plume shade
  C: hex('#7a2033'), // cape
  B: hex('#3d55a8'), // tabard
  b: hex('#27377a'), // tabard shade
  G: hex('#f4c752'), // gold
  O: hex('#4d301e'), // leather / trunk
  W: hex('#6e4226'), // bark
  w: hex('#3f2516'), // bark shade
  L: hex('#c08850'), // end grain
  T: hex('#8a5a34'), // end-grain ring
  m: hex('#fff6e6'), // marshmallow
  t: hex('#e0a860'), // toasted marshmallow
  k: hex('#7b5a3c'), // stick
  P: hex('#1d4240'), // pine
  p: hex('#122a2a'), // pine shade
  q: hex('#2f5c4a'), // pine, fire-lit edge
  A: hex('#e08a3e'), // shiba coat
  a: hex('#a95a28'), // shiba coat shade
  c: hex('#f6e6c8'), // shiba cream (urajiro)
  i: hex('#e9a08f'), // inner ear
  n: hex('#2a1c1c'), // nose
};

/** Parse a string sprite; with `outline`, wrap filled pixels in a 1px dark outline. */
function sprite(rows: string[], outline = true): Sprite {
  const pad = outline ? 1 : 0;
  const iw = Math.max(...rows.map((r) => r.length));
  const w = iw + pad * 2;
  const h = rows.length + pad * 2;
  const px: (RGB | null)[] = new Array(w * h).fill(null);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = PAL[row[x]];
      if (c) px[(y + pad) * w + x + pad] = c;
    }
  });
  if (outline) {
    const filled = px.map((p) => p !== null);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (filled[y * w + x]) continue;
        const n =
          (x > 0 && filled[y * w + x - 1]) ||
          (x < w - 1 && filled[y * w + x + 1]) ||
          (y > 0 && filled[(y - 1) * w + x]) ||
          (y < h - 1 && filled[(y + 1) * w + x]);
        if (n) px[y * w + x] = OUTLINE;
      }
  }
  return { w, h, px };
}

// ---------------------------------------------------------------- art ----

// Knight, seated, facing right (toward the fire). Rows 0–2 hold the plume.
const KNIGHT = [
  '........................',
  '........................',
  '........................',
  '..........dssSS.........',
  '.........dssSSSS........',
  '.........dssSSSSS.......',
  '.........dssSVVVV.......',
  '.........dssSSSSS.......',
  '.........dssSsSsS.......',
  '.........dssSSSS........',
  '..........ddsss.........',
  '.......CCdsSSsBBB.......',
  '......CCdsSSSsBBBB......',
  '......CCbdsSsBBGBB......',
  '......CCbBdsSsBGGGB.....',
  '......CCbBBdsSsBGBB.....',
  '......CCbBBBdsSSSSSSSSs.',
  '......CCbBBBBddssssssSSs',
  '......CCOOdsSSSSSSSSSSs.',
  '.......COOdssssssssssSs.',
  '.......COOddddddddddsSs.',
  '...................dsSs.',
  '...................dsSs.',
  '...................dsSs.',
  '...................dsSd.',
  '..................OOOOOO',
  '..................OOOOOO',
];
// Rows 0..BREATH_SPLIT rise 1px on the in-breath.
const BREATH_SPLIT = 15;

const PLUME = [
  ['......RRRR..', '....RRRRRRR.', '...RRrr..RRR', '..Rrr.......', '..r.........'],
  ['.....RRRRR..', '...RRRRRRRR.', '..RRrr...RRR', '.Rrr........', '.r..........'],
  ['......RRRR..', '...RRRRRRRR.', '..RRrr...RRR', '.Rr.........', '.r..........'],
];

const SWORD = sprite([
  '..G..', '..O..', '..O..', '..O..', 'GGGGG',
  ...Array.from({ length: 14 }, () => '.sSd.'),
  '..S..',
]);

const SEAT_LOG = sprite([
  '.LTL.WWWWWWWWWWWWWWWW.',
  'LTLTLWWWwWWWWWWWWwWWWW',
  'LTTTLWWWWWWWwWWWWWWWWW',
  'LTLTLwWWWWWWWWWWWWwWWW',
  '.LTLwwwwwwwwwwwwwwwwww',
]);

const STONES = sprite([
  '.ssd................dss.',
  'sSssd.dsd.....dssd.sSssd',
  'dssdddsssd...dssssddsssd',
]);

const FIRE_LOGS = sprite(['wW..........Ww', '.wWWw....wWWw.', '...wWWwwWWw...']);

// Sleeping shiba, curled up facing the fire, tail over its hip.
const SHIBA = [
  '.a...a..........',
  'aAa.aAa.....ccA.',
  'AiAAAiA....cAAAa',
  'AKKAKKAAAAAcAAAa',
  'AccAccAAAAAAAAAa',
  'cccnccAAAAAAAAAa',
  '.ccccAAAAAAAAAAa',
  '..ccccccaAAAAAa.',
  '..cccc.cccccccc.',
];
const SHIBA_BREATH_ROW = 6;

const ZZ_SMALL = ['####', '..#.', '.#..', '####'];
const ZZ_BIG = ['#####', '...#.', '..#..', '.#...', '#####'];
const ZZ_COLOR = hex('#dfe4ff');

/** Procedural pixel pine: stacked jagged tiers, fire-lit on the right edge. */
function pine(h: number): string[] {
  const trunk = 3;
  const fh = h - trunk;
  const tiers = h > 36 ? 4 : 3;
  const tierH = fh / tiers;
  const maxHalf = Math.floor(h * 0.26);
  const rows: string[] = [];
  for (let y = 0; y < fh; y++) {
    const k = Math.min(tiers - 1, Math.floor(y / tierH));
    const local = y - k * tierH;
    const half = y === 0 ? 0 : Math.min(maxHalf, Math.round(k * (maxHalf / tiers) + local * 0.62));
    const bottomOfTier = local + 1 >= tierH - 0.5;
    let row = '';
    for (let x = -maxHalf; x <= maxHalf; x++) {
      if (Math.abs(x) > half) row += '.';
      else if (half > 1 && x >= half - 1) row += 'q';
      else if (half > 1 && (x <= -half + 1 || bottomOfTier)) row += 'p';
      else row += 'P';
    }
    rows.push(row);
  }
  for (let y = 0; y < trunk; y++) rows.push('.'.repeat(maxHalf - 1) + 'wOO' + '.'.repeat(maxHalf - 1));
  return rows;
}

// -------------------------------------------------------------- layout ----

const KX = 47; // knight origin (sprite col 0 / row 0, before outline pad)
const KY = 20;
const FIRE_CX = SCENE_FIRE_X;
const FIRE_W = 17;
const FIRE_H = 24;
const FIRE_X0 = FIRE_CX - (FIRE_W >> 1);
const FIRE_BASE = 44; // bottom fire row (y)
const SHIBA_X = 106;
const SHIBA_BOTTOM = 54;

const PINES = [
  // kept fully inside the canvas — its edge is mid-screen on wide displays
  { s: sprite(pine(30)), cx: 9, base: 49 },
  { s: sprite(pine(44)), cx: 21, base: 50 },
  { s: sprite(pine(33)), cx: 35, base: 47 },
];

const FIRE_RAMP: [number, RGB][] = [
  [0.86, hex('#fff4c8')],
  [0.68, hex('#ffd25e')],
  [0.5, hex('#f8922f')],
  [0.32, hex('#dc4a2a')],
  [0.16, hex('#7c1d24')],
];

const GLOW = [hex('#4a2a2c'), hex('#2f1d27'), hex('#1c1422')];

// --------------------------------------------------------------- scene ----

export function startCampfire(canvas: HTMLCanvasElement, reduced: boolean) {
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(SCENE_W, SCENE_H);
  const buf = img.data;

  // Pre-bake knight frames: [breath][plume] with outlines over the composite.
  const knightFrames: Sprite[][] = [0, 1].map((breath) =>
    PLUME.map((plume) => {
      const rows = KNIGHT.map((r) => r.padEnd(24, '.').split(''));
      const out = rows.map((r) => r.map(() => '.'));
      for (let y = BREATH_SPLIT; y < rows.length; y++) out[y] = rows[y].slice();
      for (let y = 0; y <= BREATH_SPLIT; y++) {
        const ty = y - breath;
        if (ty < 0) continue;
        rows[y].forEach((c, x) => {
          if (c !== '.') out[ty][x] = c;
        });
      }
      plume.forEach((r, y) => {
        const ty = y - breath;
        if (ty < 0) return;
        r.split('').forEach((c, x) => {
          if (c !== '.') out[ty][x] = c;
        });
      });
      return sprite(out.map((r) => r.join('')));
    }),
  );

  // Shiba: exhale / inhale (one body row duplicated → back rises a pixel).
  const shibaFrames = [
    sprite(SHIBA),
    sprite([...SHIBA.slice(0, SHIBA_BREATH_ROW), SHIBA[SHIBA_BREATH_ROW], ...SHIBA.slice(SHIBA_BREATH_ROW)]),
  ];

  const put = (x: number, y: number, c: RGB, opacity = 1) => {
    if (x < 0 || y < 0 || x >= SCENE_W || y >= SCENE_H) return;
    const i = (y * SCENE_W + x) * 4;
    buf[i] = c[0];
    buf[i + 1] = c[1];
    buf[i + 2] = c[2];
    buf[i + 3] = 255 * opacity;
  };
  const blit = (s: Sprite, ox: number, oy: number) => {
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) {
        const c = s.px[y * s.w + x];
        if (c) put(ox + x, oy + y, c);
      }
  };
  const glyph = (rows: string[], ox: number, oy: number, opacity: number) =>
    rows.forEach((r, y) => r.split('').forEach((ch, x) => ch === '#' && put(ox + x, oy + y, ZZ_COLOR, opacity)));

  // ---- fire (classic "doom fire" spread, at toy resolution) ----
  const heat = new Float32Array(FIRE_W * FIRE_H);
  const half = (FIRE_W - 1) / 2;
  const stepFire = () => {
    for (let x = 0; x < FIRE_W; x++) {
      const e = Math.abs(x - half) / (half + 0.5);
      heat[(FIRE_H - 1) * FIRE_W + x] = Math.max(0, 1 - e * e * 1.4 + (Math.random() - 0.5) * 0.2);
    }
    for (let y = 0; y < FIRE_H - 1; y++)
      for (let x = 0; x < FIRE_W; x++) {
        const src = heat[(y + 1) * FIRE_W + x];
        const e = Math.abs(x - half) / half;
        const decay = Math.random() * 0.11 + e * 0.05;
        const dx = Math.round(Math.random() * 2 - 1.1); // slight leftward lean
        const tx = Math.min(FIRE_W - 1, Math.max(0, x + dx));
        heat[y * FIRE_W + tx] = Math.max(0, src - decay);
      }
  };
  for (let i = 0; i < 40; i++) stepFire();

  // ---- particles ----
  type Ember = { x: number; y: number; vx: number; vy: number; life: number; max: number };
  const embers: Ember[] = [];
  const ember = hex('#ffb25e');
  const emberCool = hex('#ff7a59');
  type Z = { x: number; y: number; age: number };
  const zs: Z[] = [];
  let zTimer = 0.5;

  // ---- state ----
  let t = 0;
  let tick = 0;
  let flicker = 0;
  let raf = 0;
  let running = false;
  let last = performance.now();
  let acc = 0;
  const FPS = 12;

  const render = () => {
    buf.fill(0);

    // fire-lit near ground, dithered bands
    const r = 30 + flicker * 3;
    for (let y = SCENE_SHORE; y < SCENE_H; y++)
      for (let x = 0; x < SCENE_W; x++) {
        const dx = x - FIRE_CX;
        const dy = (y - (SCENE_GROUND - 1)) * 3;
        const d = Math.sqrt(dx * dx + dy * dy) / r;
        const dither = (x + y) & 1;
        if (d < 0.3 || (d < 0.38 && dither)) put(x, y, GLOW[0]);
        else if (d < 0.58 || (d < 0.68 && dither)) put(x, y, GLOW[1]);
        else if (d < 0.88 || (d < 1.02 && dither)) put(x, y, GLOW[2]);
      }

    for (const p of PINES) blit(p.s, p.cx - (p.s.w >> 1), p.base - p.s.h + 1);

    // breathing (~4s cycle) and plume sway
    const breath = Math.sin(t * 1.55) > 0.15 ? 1 : 0;
    const plume = Math.floor(t * 2.2) % 4 === 3 ? 2 : Math.floor(t * 2.2) % 2;

    blit(SWORD, 39, SCENE_GROUND - SWORD.h + 2);
    blit(SEAT_LOG, 43, 40);
    blit(knightFrames[breath][plume], KX - 1, KY - 1);

    // roasting stick from the gauntlet toward the flames; bobs with the breath
    const hx = KX + 23;
    const hy = KY + 17 - breath;
    const tipX = hx + 12;
    const tipY = hy - 7 - breath;
    for (let i = 1; i <= 12; i++) put(hx + i, Math.round(hy - (i * (hy - tipY)) / 12), PAL.k);
    const mc = (t % 18) / 18 > 0.6 ? PAL.t : PAL.m; // marshmallow slowly toasts and resets
    for (const [mx, my] of [[0, -1], [1, -1], [0, 0], [1, 0], [0, 1], [1, 1]]) put(tipX + mx, tipY + my, mc);
    for (const [ox, oy] of [[-1, 0], [2, 0], [0, -2], [1, -2], [0, 2], [1, 2]]) put(tipX + ox, tipY + oy, OUTLINE);

    // fire
    for (let y = 0; y < FIRE_H; y++)
      for (let x = 0; x < FIRE_W; x++) {
        const v = heat[y * FIRE_W + x];
        for (const [th, c] of FIRE_RAMP)
          if (v >= th) {
            put(FIRE_X0 + x, FIRE_BASE - (FIRE_H - 1) + y, c);
            break;
          }
      }
    blit(FIRE_LOGS, FIRE_CX - 7, FIRE_BASE - 1);
    blit(STONES, FIRE_CX - 12, SCENE_GROUND - 3);

    // sleeping shiba (slower breaths than the knight)
    const sb = Math.sin(t * 1.1) > 0 ? 1 : 0;
    const sh = shibaFrames[sb];
    blit(sh, SHIBA_X - 1, SHIBA_BOTTOM - sh.h + 2);
    for (const z of zs) {
      const fade = Math.max(0, Math.min(1, (3 - z.age) / 1.25));
      const big = z.age > 1.1;
      glyph(big ? ZZ_BIG : ZZ_SMALL, Math.round(z.x), Math.round(z.y) - Number(big), fade * fade * (3 - 2 * fade));
    }

    for (const e of embers) {
      const k = e.life / e.max;
      if (k > 0.15 || (tick & 1)) put(Math.round(e.x), Math.round(e.y), k > 0.5 ? ember : emberCool);
    }

    ctx.putImageData(img, 0, 0);
  };

  const step = (dt: number) => {
    t += dt;
    tick++;
    stepFire();
    flicker = flicker * 0.5 + (Math.random() - 0.5) * 0.9;
    if (embers.length < 14 && Math.random() < 0.55) {
      const max = 1.6 + Math.random() * 2.2;
      embers.push({
        x: FIRE_CX + (Math.random() - 0.5) * 8,
        y: FIRE_BASE - 8 - Math.random() * 6,
        vx: (Math.random() - 0.5) * 3,
        vy: -(7 + Math.random() * 8),
        life: max,
        max,
      });
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.life -= dt;
      e.x += (e.vx + Math.sin(t * 3 + i) * 2.5) * dt;
      e.y += e.vy * dt;
      if (e.life <= 0 || e.y < 0) embers.splice(i, 1);
    }
    // Zz drift up and away from the fire
    zTimer -= dt;
    if (zTimer <= 0) {
      zTimer = 1.6;
      zs.push({ x: SHIBA_X + 4, y: SHIBA_BOTTOM - 14, age: 0 });
    }
    for (let i = zs.length - 1; i >= 0; i--) {
      const z = zs[i];
      z.age += dt;
      z.x += 2.2 * dt;
      z.y -= 3.2 * dt;
      if (z.age > 3) zs.splice(i, 1);
    }
  };

  const frame = (now: number) => {
    if (running) raf = requestAnimationFrame(frame);
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    let changed = false;
    while (acc >= 1 / FPS) {
      acc -= 1 / FPS;
      step(1 / FPS);
      changed = true;
    }
    if (changed) render();
  };

  t = 2; // start mid-breath with the marshmallow already on the stick
  if (reduced) zs.push({ x: SHIBA_X + 7, y: SHIBA_BOTTOM - 18, age: 1.5 });
  render();
  // a 2D canvas can be discarded by the browser (e.g. in a background tab); repaint when restored
  canvas.addEventListener('contextrestored', render);

  return {
    start() {
      if (running || reduced) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
