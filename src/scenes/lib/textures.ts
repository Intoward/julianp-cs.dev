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
  // corners (0,0) and (7,7) are dark so the room's board has a dark a1 ("light on the right")
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#e8dcc6' : '#2a1d16';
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

  drawWhiteboardDoodles(ctx, serif);

  // frame
  ctx.strokeStyle = '#b9bcc4';
  ctx.lineWidth = 18;
  ctx.strokeRect(0, 0, W, H);
  return tex(c);
}

/** Hand-drawn marker doodles + scribbles around the equations (seeded, so it never changes). */
function drawWhiteboardDoodles(ctx: CanvasRenderingContext2D, serif: string) {
  const r = rng(77);
  const blue = '#1f3a8a';
  const red = '#b3261e';
  const green = '#2e7d4f';
  const black = '#26262b';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pen = (color: string, w = 3) => {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = w;
  };
  // a slightly wobbly polyline, like a real marker stroke
  const line = (pts: [number, number][], wobble = 1.2) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = x + (r() - 0.5) * wobble;
      const jy = y + (r() - 0.5) * wobble;
      i ? ctx.lineTo(jx, jy) : ctx.moveTo(jx, jy);
    });
    ctx.stroke();
  };
  const circle = (cx: number, cy: number, rad: number, from = 0, to = Math.PI * 2, sq = 1) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 28; i++) {
      const a = from + ((to - from) * i) / 28;
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * sq]);
    }
    line(pts, 1.4);
  };
  const arrow = (x0: number, y0: number, x1: number, y1: number, bend = 0) => {
    const mx = (x0 + x1) / 2 - (y1 - y0) * bend;
    const my = (y0 + y1) / 2 + (x1 - x0) * bend;
    const pts: [number, number][] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push([(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1]);
    }
    line(pts);
    const a = Math.atan2(y1 - pts[14][1], x1 - pts[14][0]);
    line([[x1 - Math.cos(a - 0.45) * 14, y1 - Math.sin(a - 0.45) * 14], [x1, y1], [x1 - Math.cos(a + 0.45) * 14, y1 - Math.sin(a + 0.45) * 14]]);
  };
  const text = (s: string, x: number, y: number, size: number, color: string, rot = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.font = `italic ${size}px ${serif}`;
    ctx.fillStyle = color;
    ctx.fillText(s, 0, 0);
    ctx.restore();
  };

  // --- top right: a wireframe cube, a smiley and a spiral ---
  pen(black, 3);
  const cube = (x: number, y: number, s: number) => {
    const o = s * 0.45;
    line([[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]);
    line([[x + o, y - o], [x + s + o, y - o], [x + s + o, y + s - o]]);
    line([[x, y], [x + o, y - o]]);
    line([[x + s, y], [x + s + o, y - o]]);
    line([[x + s, y + s], [x + s + o, y + s - o]]);
    ctx.setLineDash([7, 8]);
    line([[x + o, y - o], [x + o, y + s - o], [x + s + o, y + s - o]], 0.4);
    line([[x, y + s], [x + o, y + s - o]], 0.4);
    ctx.setLineDash([]);
  };
  cube(632, 92, 62);
  pen(green, 3);
  circle(796, 92, 34);
  ctx.fillRect(782, 80, 5, 7);
  ctx.fillRect(804, 80, 5, 7);
  circle(796, 94, 20, 0.35, Math.PI - 0.35);
  text('hi!', 840, 70, 30, green, -0.12);
  pen(blue, 2.5);
  const spiral: [number, number][] = [];
  for (let i = 0; i < 70; i++) {
    const a = i * 0.32;
    spiral.push([928 + Math.cos(a) * i * 0.45, 92 + Math.sin(a) * i * 0.45]);
  }
  line(spiral, 0.8);

  // --- right: a two-link robot arm with joint angles ---
  pen(black, 4);
  const base: [number, number] = [700, 588];
  const j1: [number, number] = [748, 505];
  const j2: [number, number] = [848, 482];
  line([[base[0] - 36, base[1] + 14], [base[0] + 36, base[1] + 14]]);
  line([[base[0] - 22, base[1] + 14], [base[0], base[1]], [base[0] + 22, base[1] + 14]]);
  line([base, j1, j2]);
  for (const [x, y] of [base, j1, j2]) circle(x, y, 9);
  // gripper
  line([[j2[0] + 8, j2[1] - 6], [j2[0] + 30, j2[1] - 14], [j2[0] + 40, j2[1] - 4]]);
  line([[j2[0] + 8, j2[1] + 6], [j2[0] + 30, j2[1] + 12], [j2[0] + 40, j2[1] + 4]]);
  pen(red, 2.5);
  circle(base[0], base[1], 34, -Math.PI / 2 - 0.1, -1.08);
  text('θ₁', base[0] + 24, base[1] - 38, 30, red);
  circle(j1[0], j1[1], 30, -0.28, 1.06 + Math.PI);
  text('θ₂', j1[0] - 4, j1[1] - 34, 30, red);
  pen('#5a6275', 2);
  ctx.setLineDash([6, 7]);
  line([[j1[0], j1[1]], [j1[0] + 70, j1[1] - 2]], 0.3);
  ctx.setLineDash([]);
  text('IK?', 905, 540, 34, blue, 0.06);

  // --- top middle: a TODO list ---
  text('todo:', 458, 66, 30, black, -0.03);
  pen(black, 2.5);
  const items = ['train model', 'fix drift', 'coffee'];
  items.forEach((s, i) => {
    const y = 104 + i * 34;
    line([[460, y - 17], [479, y - 17], [479, y + 2], [460, y + 2], [460, y - 17]]);
    text(s, 490, y, 24, black, -0.02);
  });
  pen(green, 3.5);
  line([[462, 162], [469, 171], [486, 144]], 0.6); // "coffee" is done

  // --- bottom: a scribbled-out mistake, a heart, a doodled crewmate ---

  // a scribbled-out first attempt next to the Dirac label
  text('m = E/c', 250, 492, 30, blue, 0.02);
  pen(blue, 3);
  const scrib: [number, number][] = [];
  for (let i = 0; i < 18; i++) scrib.push([244 + i * 6.5, 470 + (i % 2 ? 18 : -2) + (r() - 0.5) * 4]);
  line(scrib, 0.6);

  pen(red, 3);
  const heart: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    heart.push([450 + 16 * Math.sin(t) ** 3 * 1.1, 560 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 1.1]);
  }
  line(heart, 0.6);

  // tiny crewmate doodle in red marker
  pen(red, 3);
  const cx = 528;
  const cy = 560;
  line([[cx - 14, cy + 26], [cx - 14, cy - 8], [cx - 10, cy - 20], [cx, cy - 26], [cx + 10, cy - 24], [cx + 16, cy - 14], [cx + 16, cy + 26], [cx + 6, cy + 26], [cx + 6, cy + 14], [cx - 4, cy + 14], [cx - 4, cy + 26], [cx - 14, cy + 26]], 0.8);
  line([[cx - 14, cy - 4], [cx - 22, cy - 4], [cx - 22, cy + 16], [cx - 14, cy + 16]], 0.8);
  pen(blue, 3);
  line([[cx - 2, cy - 14], [cx + 18, cy - 14], [cx + 20, cy - 8], [cx + 18, cy - 4], [cx - 2, cy - 4], [cx - 4, cy - 9], [cx - 2, cy - 14]], 0.6);
  text('sus', cx + 26, cy + 22, 24, red, 0.1);

  // arrows tying it together
  pen('#5a6275', 2.5);
  arrow(590, 190, 676, 262, 0.18);
  arrow(985, 380, 950, 505, -0.2);
  // a few loose ticks / stars
  pen(blue, 2.5);
  for (const [sx, sy] of [[430, 300], [982, 596], [410, 52]] as [number, number][]) {
    line([[sx - 9, sy], [sx + 9, sy]], 0.5);
    line([[sx, sy - 9], [sx, sy + 9]], 0.5);
    line([[sx - 6, sy - 6], [sx + 6, sy + 6]], 0.5);
  }
}

/* ---------------- wavy, tufted Y2K checkerboard with starbursts ---------------- */
export function rugTexture() {
  const [c, ctx] = canvas(768, 768);
  const r = rng(97);
  ctx.translate(384, 384);
  ctx.scale(275, -275);
  // Warp a square grid around the central chessboard.
  const point = (x: number, y: number) => [x + .096 * Math.sin(5 * y + x), y + .1 * Math.cos(5.6 * x - y)] as const;
  ctx.fillStyle = '#ffeac9';
  ctx.fillRect(-2, -2, 4, 4);
  ctx.fillStyle = '#412962';
  for (let i = -6; i < 6; i++) {
    for (let j = -6; j < 6; j++) {
      if ((i + j) % 2) continue;
      ctx.beginPath();
      for (let k = 0; k <= 48; k++) {
        const x = i + Math.max(0, Math.min(1, k / 12, 3 - k / 12));
        const y = j + Math.max(0, Math.min(1, k / 12 - 1, 4 - k / 12));
        ctx.lineTo(...point(x * .26, y * .26));
      }
      ctx.fill();
    }
  }
  // Outlined waves follow the actual cut edge of the rug.
  for (const [inset, width, color] of [[.104, .245, '#311844'], [.108, .174, '#ef79bd'], [.02, .05, '#b491ff']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 240; i++) {
      const a = i * Math.PI / 120, rad = 1.26 - inset + .078 * Math.cos(12 * a);
      ctx.lineTo(rad * Math.cos(a), rad * Math.sin(a));
    }
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI / 6);
    ctx.translate(1.085, 0);
    ctx.scale(i % 2 ? .13 : .235, i % 2 ? .09 : .15);
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.quadraticCurveTo(-.16, .08, 0, 1);
    ctx.quadraticCurveTo(.16, .08, 1, 0);
    ctx.quadraticCurveTo(.16, -.08, 0, -1);
    ctx.quadraticCurveTo(-.16, -.08, -1, 0);
    ctx.lineJoin = 'round';
    ctx.lineWidth = .23;
    ctx.strokeStyle = '#301341';
    ctx.stroke();
    ctx.fillStyle = i % 2 ? '#fffbdd' : '#ffcb46';
    ctx.fill();
    ctx.restore();
  }
  ctx.resetTransform();
  const img = ctx.getImageData(0, 0, 768, 768);
  for (let i = 0; i < img.data.length; i += 4) {
    const grain = r() * 32 - 16;
    for (let j = 0; j < 3; j++) img.data[i + j] += grain;
  }
  ctx.putImageData(img, 0, 0);
  const map = tex(c);
  // ExtrudeGeometry uses local metres for cap UVs.
  map.offset.set(.5, .5);
  map.repeat.setScalar(275 / 768);
  return map;
}

/* ---------------- monitor: editor, sunset drive and orbital simulation ---------------- */
function sunsetDrive(ctx: CanvasRenderingContext2D, t: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, 201);
  sky.addColorStop(0, '#160c4d');
  sky.addColorStop(.62, '#ad42cf');
  sky.addColorStop(1, '#ff6372');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 201);
  const sun = ctx.createLinearGradient(0, 41, 0, 195);
  sun.addColorStop(0, '#fffdb8');
  sun.addColorStop(1, '#ff7c25');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(256, 133 + 9 * Math.sin(t), 81, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sky;
  for (let i = 0; i < 6; i++) ctx.fillRect(0, 118 + 14 * i, 512, 3 + i);
  ctx.fillStyle = '#240d48';
  ctx.beginPath();
  ctx.moveTo(0, 201);
  for (let x = 0; x <= 512; x += 16) {
    ctx.lineTo(x, 200 - Math.abs(x - 256) * (.31 + .11 * Math.sin(x * .055 + t) + .09 * Math.cos(x * .15)));
  }
  ctx.lineTo(512, 201);
  ctx.fill();
  ctx.fillRect(0, 200, 512, 120);
  ctx.strokeStyle = '#fc70ef';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    ctx.moveTo(256 + 22 * i, 200);
    ctx.lineTo(256 + 110 * i + 40 * Math.sin(t), 320);
  }
  for (let i = 0; i < 7; i++) {
    const y = 200 + 120 * ((i + (t * 2 % 1)) / 7) ** 2;
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
  }
  ctx.stroke();
}

function orbits(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  ctx.translate(256, 160);
  ctx.rotate(-.35);
  const glow = ctx.createRadialGradient(0, 0, 25, 0, 0, 180);
  glow.addColorStop(0, '#4b5bfa');
  glow.addColorStop(1, '#05142e');
  ctx.fillStyle = glow;
  ctx.fillRect(-330, -330, 660, 660);
  for (let i = 0; i < 3; i++) {
    const a = t * (1.7 - .38 * i) + 2 * i, radius = 115 + 55 * i;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * .54, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = '#70e7ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius * .54, 11 + i * 2, 0, 2 * Math.PI);
    ctx.fillStyle = ['#fd8fcc', '#6affcd', '#ffad4a'][i];
    ctx.fill();
  }
  ctx.fillStyle = '#ffeca9';
  ctx.beginPath();
  ctx.arc(0, 0, 43, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}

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

  const editor = (time: number) => {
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
  };
  const draw = (time: number) => {
    if (time - last < 1 / 18) return;
    last = time;
    const phase = time % 21;
    ctx.save();
    if (phase < 9) editor(time);
    else if (phase < 15) sunsetDrive(ctx, time);
    else orbits(ctx, time);
    ctx.restore();
    // A brief dip in brightness between screens.
    const fade = Math.min(phase, Math.abs(phase - 9), Math.abs(phase - 15), 21 - phase);
    if (fade < .22) {
      ctx.fillStyle = `rgba(10,11,30,${1 - fade / .22})`;
      ctx.fillRect(0, 0, W, H);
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

/** Baked flecks of pale breading and darker toasted crumbs at two scales. */
export function breadingTexture() {
  const t = noiseTexture(256, 21, 2.6);
  const ctx = t.image.getContext('2d')!;
  const img = ctx.getImageData(0, 0, 256, 256);
  const r = rng(87);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = img.data[i] / 255 + (r() - .5) * .32;
    img.data[i] = 133 + 174 * v;
    img.data[i + 1] = 47 + 177 * v;
    img.data[i + 2] = 6 + 65 * v;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = r() < .5 ? '#ffdb85bb' : '#8e39077a';
    ctx.beginPath();
    ctx.ellipse(r() * 256, r() * 256, .5 + r() * 1.9, .45 + r(), r() * Math.PI, 0, 2 * Math.PI);
    ctx.fill();
  }
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.setScalar(1.45);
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
