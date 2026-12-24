// Deterministic palm-tree silhouettes for the sunset backdrop (rendered at build time as SVG).
import { rng } from '../../scenes/lib/textures-node';

type P = { x: number; y: number };

const xy = (p: P) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;

// Move along a quadratic curve, then out along its normal by a signed width.
function offset(a: P, c: P, b: P, t: number, width: number): P {
  const s = 1 - t;
  const dx = s * (c.x - a.x) + t * (b.x - c.x);
  const dy = s * (c.y - a.y) + t * (b.y - c.y);
  const k = width / Math.hypot(dx, dy);
  return {
    x: s * s * a.x + 2 * s * t * c.x + t * t * b.x - dy * k,
    y: s * s * a.y + 2 * s * t * c.y + t * t * b.y + dx * k,
  };
}

// Cut a single continuous silhouette around a bent midrib. The underside has
// long, hanging leaflets; the shorter ones on top sweep out towards the tip.
function frond(cx: number, cy: number, x: number, y: number, width: number, count: number) {
  const root = { x: 0, y: 0 }, bend = { x: cx, y: cy }, tip = { x, y };
  const r = rng(x);
  const side = (under: boolean) => {
    const cuts = under ? count : Math.round(count * .68);
    const spread = under ? 1 : -.28;
    const bow = under ? .022 : .004;
    // Map a feathered edge onto the curve, tapering both the sweep and
    // the length of each leaflet as it approaches the fine end of the rib.
    const edge = (t: number, reach: number, bow = 0) => {
      const u = t + Math.sin(Math.PI * t) * ((under ? .105 : .15) * reach + bow);
      const w = (2.8 * (1 - u) + width * reach * Math.sin(Math.PI * u) ** .86) * spread;
      return offset(root, bend, tip, u, w);
    };
    const points = [edge(0, 0)];
    let t = .055, split = 0;
    for (let i = 0; i < cuts; i++) {
      const next = .055 + .9 * (i + .76 + .48 * r()) / cuts;
      const notch = r() < .27 ? .05 : .17 + r() * .42;
      const length = .78 + r() * .36;
      const mid = (t + next) / 2;
      points.push(
        edge(t, split),
        edge((t + mid) / 2, (split + length) / 2, bow),
        edge(mid, length),
        edge((mid + next) / 2, (length + notch) / 2, bow),
      );
      t = next;
      split = notch;
    }
    points.push(edge(1, 0));
    return points;
  };
  // Quadratic curves down to each point and back into the irregular splits.
  const outline = [...side(false), ...side(true).reverse().slice(1)];
  let d = `M${xy(outline[0])}L${xy(outline[1])}`;
  for (let i = 2; i < outline.length - 1; i += 2) d += `Q${xy(outline[i])} ${xy(outline[i + 1])}`;
  return `${d}L${xy(outline[outline.length - 1])}Z`;
}

// Reuse these five blades across all crowns instead of embedding hundreds of
// separate SVG strokes for every tree.
export const fronds = {
  spear: frond(-4, -146, 68, -184, 23, 16),
  high: frond(57, -202, 191, -113, 39, 20),
  arch: frond(127, -177, 272, 25, 58, 27),
  low: frond(177, -47, 220, 148, 56, 24),
  skirt: frond(122, 27, 82, 187, 43, 20),
};

/** Returns SVG markup for one palm: tapered curved trunk + drooping fronds made of leaflets. */
export function palm(x: number, baseY: number, h: number, lean: number, seed: number) {
  const r = rng(seed);
  const base = { x, y: baseY };
  const top = { x: x + lean * h, y: baseY - h };
  const ctrl = { x: x - lean * h * .2, y: baseY - h * .55 };
  // trunk polygon
  const left: P[] = [];
  const right: P[] = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = h * (.024 - .013 * t + (i % 2 ? .0025 : 0));
    left.push(offset(base, ctrl, top, t, w));
    right.push(offset(base, ctrl, top, t, -w));
  }
  const trunk = `M${[...left, ...right.reverse()].map(xy).join('L')}Z`;
  let crown = '';
  for (const sign of [-1, 1]) {
    for (const name of Object.keys(fronds)) {
      const angle = (r() - .5) * 13 + lean * 35;
      const sx = sign * (.79 + r() * .26);
      const sy = (.8 + r() * .28) * (name === 'spear' && sign === 1 ? .72 : 1);
      crown += `<use href="#palm-${name}" transform="rotate(${angle.toFixed(1)}) scale(${sx.toFixed(2)} ${sy.toFixed(2)})"/>`;
    }
  }
  return `<g class="palm"><path d="${trunk}"/>
    <g transform="translate(${xy(top)}) scale(${(h / 600).toFixed(3)})">
      <g class="fronds" style="animation-delay:-${(r() * 7).toFixed(1)}s">${crown}</g>
      <path d="M-18 0Q-6 -11 19 -2L8 27H-6Z"/>
      <circle cx="-10" cy="12" r="11"/><circle cx="11" cy="17" r="9"/>
    </g></g>`;
}
