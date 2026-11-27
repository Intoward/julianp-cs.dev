import * as THREE from 'three';

/** Small seeded PRNG so procedural textures are identical on every load. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, pixel = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (pixel) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
  } else {
    t.anisotropy = 4;
  }
  return t;
}

/* ---------------- voxel grass block (original 16×16 pixel art) ---------------- */
export function grassBlockTextures() {
  const r = rng(7);
  const dirt = ['#7a5232', '#6b4528', '#8a6040', '#5d3b22', '#94693f'];
  const grass = ['#5fae3c', '#6fbf46', '#4f9a32', '#7acb52', '#589f36'];
  const px = (ctx: CanvasRenderingContext2D, x: number, y: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  };
  const pick = (a: string[]) => a[Math.floor(r() * a.length)];

  const [top, tctx] = canvas(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(tctx, x, y, pick(grass));

  const [bottom, bctx] = canvas(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(bctx, x, y, pick(dirt));

  const [side, sctx] = canvas(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      // grass lip with a ragged, hand-placed edge
      const lip = 3 + ((x * 7 + 3) % 5 === 0 ? 1 : 0) + ((x * 3) % 4 === 0 ? 1 : 0);
      px(sctx, x, y, y < lip ? pick(grass) : pick(dirt));
    }
  return { top: tex(top, true), side: tex(side, true), bottom: tex(bottom, true) };
}

/* ---------------- chessboard ---------------- */
export function checkerTexture() {
  const [c, ctx] = canvas(512, 512);
  const s = 512 / 8;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#2a1d16' : '#e8dcc6';
      ctx.fillRect(x * s, y * s, s, s);
    }
  return tex(c);
}

/* ---------------- whiteboard with the Schrödinger & Dirac equations ---------------- */
export function whiteboardTexture() {
  const W = 1024;
  const H = 640;
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#f7f5f0');
  g.addColorStop(1, '#e9e6df');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // faint ghosting of erased marker
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#334';
  for (let i = 0; i < 6; i++) ctx.fillRect(80 + i * 140, 520 + (i % 2) * 20, 110, 12);
  ctx.globalAlpha = 1;

  const ink = '#1f3a8a';
  const red = '#b3261e';
  const serif = '"Instrument Serif", "Times New Roman", serif';
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';

  // Schrödinger: iħ ∂ψ/∂t = Ĥψ
  ctx.font = `italic 64px ${serif}`;
  let x = 72;
  const y1 = 190;
  const draw = (s: string, font = `italic 64px ${serif}`, dy = 0, color = ink) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y1 + dy);
    x += ctx.measureText(s).width;
  };
  draw('iħ ');
  // fraction ∂ψ/∂t
  const fx = x;
  ctx.font = `italic 54px ${serif}`;
  ctx.fillText('∂ψ', fx + 6, y1 - 26);
  ctx.fillText('∂t', fx + 10, y1 + 36);
  ctx.fillRect(fx, y1 - 14, 76, 3);
  x = fx + 92;
  draw(' =  Ĥψ');

  ctx.font = `20px ${'"JetBrains Mono Variable", monospace'}`;
  ctx.fillStyle = '#5a6275';
  ctx.fillText('Schrödinger (1926)', 76, 260);

  // Dirac: (iγ^μ ∂_μ − m) ψ = 0
  x = 72;
  const y2 = 420;
  const d2 = (s: string, size = 64, dy = 0, color = ink) => {
    ctx.font = `italic ${size}px ${serif}`;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y2 + dy);
    x += ctx.measureText(s).width;
  };
  d2('(iγ');
  d2('μ', 38, -30);
  d2('∂');
  d2('μ', 38, 14);
  d2(' − m) ψ = 0');
  // underline in red marker, slightly wavy
  ctx.strokeStyle = red;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const px = 70 + i * 12;
    const py = y2 + 30 + Math.sin(i * 0.9) * 3;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.font = `20px ${'"JetBrains Mono Variable", monospace'}`;
  ctx.fillStyle = '#5a6275';
  ctx.fillText('Dirac (1928)', 76, 490);

  // a doodled wave packet on the right
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 260; i++) {
    const px = 700 + i;
    const t = (i - 130) / 40;
    const py = 300 - Math.cos(i * 0.22) * 70 * Math.exp(-t * t);
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = '#5a6275';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(690, 300);
  ctx.lineTo(975, 300);
  ctx.stroke();
  ctx.font = `italic 40px ${serif}`;
  ctx.fillStyle = red;
  ctx.fillText('|ψ|²', 900, 210);

  // frame
  ctx.strokeStyle = '#b9bcc4';
  ctx.lineWidth = 18;
  ctx.strokeRect(0, 0, W, H);
  return tex(c);
}

/* ---------------- monitor: scrolling code + a training curve ---------------- */
export function makeScreen() {
  const W = 512;
  const H = 320;
  const [c, ctx] = canvas(W, H);
  const t = tex(c);
  const lines = [
    'import torch, torch.nn as nn',
    'from perception import Detector, Tracker',
    '',
    'class FusionNet(nn.Module):',
    '    def __init__(self, c=256):',
    '        super().__init__()',
    '        self.rgb  = Encoder(3, c)',
    '        self.ir   = Encoder(1, c)',
    '        self.head = CrossAttention(c)',
    '',
    '    def forward(self, rgb, ir):',
    '        z = self.head(self.rgb(rgb), self.ir(ir))',
    '        return self.decode(z)',
    '',
    'for step, (x, y) in enumerate(loader):',
    '    loss = criterion(model(*x), y)',
    '    loss.backward(); opt.step()',
    '    if step % 50 == 0:',
    '        log(step, loss.item())',
    '',
    '# ψ(t) = exp(-iHt/ħ) ψ(0)',
  ];
  const colors: Record<string, string> = { kw: '#ff9e64', fn: '#7aa2f7', str: '#9ece6a', cm: '#565f89', tx: '#c0caf5' };
  const kw = /\b(import|from|class|def|return|for|in|if|super|self)\b/g;
  let typed = 0;
  let last = 0;

  const draw = (time: number) => {
    if (time - last < 1 / 18) return;
    last = time;
    typed += 1;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#11131c');
    g.addColorStop(1, '#0b0c12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // left: code
    ctx.font = '12px "JetBrains Mono Variable", monospace';
    const total = lines.join('\n').length;
    let budget = typed % (total + 60);
    const lh = 14.5;
    let y = 22;
    for (const line of lines) {
      if (budget <= 0) break;
      const vis = line.slice(0, Math.max(0, budget));
      budget -= line.length + 1;
      let x = 12;
      const parts = vis.split(/(\s+|[(),.:=*])/);
      for (const p of parts) {
        ctx.fillStyle = p.match(kw) ? colors.kw : p.startsWith('#') ? colors.cm : /^[A-Z]/.test(p) ? colors.fn : colors.tx;
        ctx.fillText(p, x, y);
        x += ctx.measureText(p).width;
      }
      if (budget <= 0 && Math.floor(time * 2) % 2 === 0) {
        ctx.fillStyle = '#ffb25e';
        ctx.fillRect(x + 1, y - 10, 6, 12);
      }
      y += lh;
    }
    // right: live loss curve
    const px = 330;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeRect(px, 20, 170, 120);
    ctx.strokeStyle = '#ffb25e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const n = 60;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const v = Math.exp(-k * 3.2) * 0.85 + 0.08 + Math.sin(i * 1.7 + time * 3) * 0.02 * (1 - k);
      const xx = px + 6 + k * 158;
      const yy = 30 + (1 - v) * 0 + v * 100;
      i ? ctx.lineTo(xx, 150 - yy + 30) : ctx.moveTo(xx, 150 - yy + 30);
    }
    ctx.stroke();
    ctx.fillStyle = '#565f89';
    ctx.fillText('val loss', px + 6, 160);
    // detections panel
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeRect(px, 175, 170, 120);
    ctx.fillStyle = '#16301f';
    ctx.fillRect(px + 1, 176, 168, 118);
    for (let i = 0; i < 4; i++) {
      const bx = px + 18 + ((i * 47 + time * 14) % 130);
      const by = 190 + ((i * 31) % 70) + Math.sin(time * 2 + i) * 4;
      ctx.strokeStyle = i % 2 ? '#9ece6a' : '#ffb25e';
      ctx.strokeRect(bx, by, 22, 18);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = '9px "JetBrains Mono Variable", monospace';
      ctx.fillText(i % 2 ? 'ACP .97' : 'tgt .91', bx, by - 3);
    }
    t.needsUpdate = true;
  };
  draw(0.1);
  return { texture: t, update: draw };
}

/* ---------------- soft cloud sprite ---------------- */
export function cloudTexture(seed = 3, tint = '#ffffff') {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  const r = rng(seed);
  ctx.clearRect(0, 0, S, S);
  for (let i = 0; i < 46; i++) {
    const x = S * (0.22 + r() * 0.56);
    const y = S * (0.38 + r() * 0.3) - Math.abs(x - S / 2) * 0.12;
    const rad = S * (0.08 + r() * 0.14);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, tint);
    g.addColorStop(0.55, tint + 'aa');
    g.addColorStop(1, tint + '00');
    ctx.globalAlpha = 0.16 + r() * 0.2;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = tex(c);
  return t;
}

/* ---------------- tileable noise (bump maps for orange peel / nugget crumb) ---------------- */
export function noiseTexture(size = 256, seed = 11, scale = 1) {
  const [c, ctx] = canvas(size, size);
  const img = ctx.createImageData(size, size);
  const r = rng(seed);
  // value noise, 3 octaves, wrapped
  const grid = (n: number) => Array.from({ length: n * n }, () => r());
  const octs = [8, 24, 64].map((n) => ({ n: Math.max(2, Math.round(n * scale)), g: grid(Math.max(2, Math.round(n * scale))) }));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 0;
      let amp = 0.55;
      for (const o of octs) {
        const fx = (x / size) * o.n;
        const fy = (y / size) * o.n;
        const x0 = Math.floor(fx) % o.n;
        const y0 = Math.floor(fy) % o.n;
        const x1 = (x0 + 1) % o.n;
        const y1 = (y0 + 1) % o.n;
        const sx = fx - Math.floor(fx);
        const sy = fy - Math.floor(fy);
        const a = o.g[y0 * o.n + x0];
        const b = o.g[y0 * o.n + x1];
        const cc = o.g[y1 * o.n + x0];
        const d = o.g[y1 * o.n + x1];
        const u = sx * sx * (3 - 2 * sx);
        const w = sy * sy * (3 - 2 * sy);
        v += amp * (a * (1 - u) * (1 - w) + b * u * (1 - w) + cc * (1 - u) * w + d * u * w);
        amp *= 0.5;
      }
      const i = (y * size + x) * 4;
      const val = Math.min(255, v * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ---------------- night window ---------------- */
export function windowTexture() {
  const [c, ctx] = canvas(256, 384);
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#0b1030');
  g.addColorStop(0.7, '#2a1d4f');
  g.addColorStop(1, '#6b3a5c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);
  const r = rng(5);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
    const s = r() < 0.1 ? 2 : 1;
    ctx.fillRect(r() * 256, r() * 300, s, s);
  }
  // crescent moon
  ctx.fillStyle = '#fff4d6';
  ctx.beginPath();
  ctx.arc(180, 80, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e1335';
  ctx.beginPath();
  ctx.arc(190, 72, 20, 0, Math.PI * 2);
  ctx.fill();
  // distant palm silhouettes
  ctx.fillStyle = '#120a22';
  ctx.fillRect(0, 330, 256, 54);
  return tex(c);
}
