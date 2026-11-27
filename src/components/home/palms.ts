// Deterministic palm-tree silhouettes for the sunset backdrop (rendered at build time as SVG).
import { rng } from '../../scenes/lib/textures-node';

type P = { x: number; y: number };

const bez = (a: P, c: P, b: P, t: number): P => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

/** Returns SVG markup for one palm: tapered curved trunk + drooping fronds made of leaflets. */
export function palm(x: number, baseY: number, h: number, lean: number, seed: number) {
  const r = rng(seed);
  const base = { x, y: baseY };
  const top = { x: x + lean * h, y: baseY - h };
  const ctrl = { x: x + lean * h * 0.15 - lean * h * 0.35, y: baseY - h * 0.55 };
  // trunk polygon
  const left: P[] = [];
  const right: P[] = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = bez(base, ctrl, top, t);
    const q = bez(base, ctrl, top, Math.min(1, t + 0.01));
    const ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
    const w = (h * 0.032) * (1 - t * 0.55) + (i % 2 ? h * 0.004 : 0); // ring texture
    left.push({ x: p.x + Math.cos(ang) * w, y: p.y + Math.sin(ang) * w });
    right.push({ x: p.x - Math.cos(ang) * w, y: p.y - Math.sin(ang) * w });
  }
  const trunk = `M${left.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}L${right
    .reverse()
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join('L')}Z`;

  // fronds
  let fronds = '';
  const count = 9 + Math.floor(r() * 3);
  for (let f = 0; f < count; f++) {
    const a = -Math.PI + (f / (count - 1)) * Math.PI + (r() - 0.5) * 0.25; // spread over the upper half
    const L = h * (0.42 + r() * 0.16) * (1 - Math.abs(Math.cos(a)) * 0.05);
    const droop = h * (0.18 + r() * 0.14) * (0.6 + Math.abs(Math.cos(a)) * 0.6);
    const tip = { x: top.x + Math.cos(a) * L, y: top.y + Math.sin(a) * L * 0.55 + droop };
    const c = { x: top.x + Math.cos(a) * L * 0.55, y: top.y + Math.sin(a) * L * 0.55 - h * 0.08 };
    let d = '';
    const segs = 22;
    let prev = top;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const p = bez(top, c, tip, t);
      d += `M${prev.x.toFixed(1)},${prev.y.toFixed(1)}L${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      // leaflets hang down and outward
      const dir = Math.atan2(p.y - prev.y, p.x - prev.x);
      const len = h * 0.085 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + h * 0.01;
      for (const s of [-1, 1]) {
        const la = dir + s * 0.9 + 0.55 * Math.sign(Math.cos(dir) || 1);
        d += `M${p.x.toFixed(1)},${p.y.toFixed(1)}l${(Math.cos(la) * len).toFixed(1)},${(Math.sin(la) * len + len * 0.45).toFixed(1)}`;
      }
      prev = p;
    }
    fronds += `<path d="${d}" />`;
  }
  // coconuts
  const nuts = [0, 1, 2]
    .map((i) => `<circle cx="${(top.x + (i - 1) * h * 0.018).toFixed(1)}" cy="${(top.y + h * 0.02 + (i % 2) * h * 0.012).toFixed(1)}" r="${(h * 0.017).toFixed(1)}"/>`)
    .join('');
  return `<g class="palm"><path class="trunk" d="${trunk}"/><g class="fronds" style="transform-origin:${top.x.toFixed(0)}px ${top.y.toFixed(0)}px">${fronds}</g>${nuts}</g>`;
}
