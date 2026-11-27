import { rng } from '../lib/textures-node';

/**
 * Canvas 2D: a Florida citrus grove at first light. Rows of trees recede to a
 * dawn horizon; small autonomous aerial units drift above the canopy and ground
 * units patrol the rows. Now and then a unit "locks" a speck with a fine thread
 * of light. Deliberately abstract — it suggests the mission without the method.
 */
export function startGrove(canvas: HTMLCanvasElement, opts: { reduced: boolean }) {
  const ctx = canvas.getContext('2d')!;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let raf = 0;
  let running = false;
  const r = rng(2026);

  type Tree = { x: number; z: number; s: number; fruit: { a: number; d: number }[] };
  type Drone = { x: number; y: number; z: number; vx: number; phase: number; lock: number; target: { x: number; y: number } | null };
  type Rover = { row: number; t: number; speed: number };
  type Speck = { x: number; y: number; z: number; life: number };

  const rows = 9;
  const trees: Tree[] = [];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < 26; i++) {
      trees.push({
        x: (i / 25) * 2.4 - 1.2 + (row % 2) * 0.045 + (r() - 0.5) * 0.02,
        z: row,
        s: 0.85 + r() * 0.3,
        fruit: Array.from({ length: 4 + Math.floor(r() * 4) }, () => ({ a: r() * Math.PI * 2, d: 0.35 + r() * 0.5 })),
      });
    }
  }
  trees.sort((a, b) => b.z - a.z);
  const drones: Drone[] = Array.from({ length: 5 }, (_, i) => ({
    x: r() * 2 - 1,
    y: 0.2 + r() * 0.18,
    z: 1.5 + i * 1.3,
    vx: (r() < 0.5 ? -1 : 1) * (0.018 + r() * 0.02),
    phase: r() * 10,
    lock: 0,
    target: null,
  }));
  const rovers: Rover[] = [
    { row: 1.5, t: r(), speed: 0.012 },
    { row: 4.5, t: r(), speed: -0.009 },
  ];
  const specks: Speck[] = Array.from({ length: 26 }, () => ({ x: r() * 2.4 - 1.2, y: 0.05 + r() * 0.25, z: r() * 8, life: 1 }));

  // perspective: depth row z → screen
  const horizon = () => H * 0.56;
  const proj = (x: number, y: number, z: number) => {
    const k = 1 / (1 + z * 0.42);
    return { sx: W / 2 + x * W * 0.62 * k, sy: horizon() + (H * 0.5) * k - y * H * 0.55 * k, k };
  };

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const sky = () => {
    const g = ctx.createLinearGradient(0, 0, 0, horizon());
    g.addColorStop(0, '#0b0820');
    g.addColorStop(0.45, '#3a1748');
    g.addColorStop(0.78, '#b2476f');
    g.addColorStop(1, '#f3a24b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, horizon() + 2);
    // sun glow just below the horizon
    const sg = ctx.createRadialGradient(W * 0.5, horizon() + 10, 0, W * 0.5, horizon() + 10, W * 0.45);
    sg.addColorStop(0, 'rgba(255,214,140,0.85)');
    sg.addColorStop(0.25, 'rgba(255,150,90,0.35)');
    sg.addColorStop(1, 'rgba(255,120,90,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, horizon() + 2);
    // ground
    const gg = ctx.createLinearGradient(0, horizon(), 0, H);
    gg.addColorStop(0, '#2a1426');
    gg.addColorStop(1, '#07050c');
    ctx.fillStyle = gg;
    ctx.fillRect(0, horizon(), W, H - horizon());
  };

  const drawTree = (t: Tree) => {
    const p = proj(t.x, 0, t.z);
    const rad = W * 0.03 * p.k * t.s;
    const shade = 0.12 + (1 - Math.min(1, t.z / rows)) * 0.06;
    ctx.fillStyle = `rgba(${Math.round(20 + shade * 60)},${Math.round(12 + shade * 40)},${Math.round(22 + shade * 30)},1)`;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy - rad * 0.9, rad * 1.15, rad, 0, 0, Math.PI * 2);
    ctx.fill();
    // rim light from the dawn
    ctx.strokeStyle = `rgba(255,170,110,${0.16 * p.k + 0.04})`;
    ctx.lineWidth = Math.max(0.6, rad * 0.06);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy - rad * 0.9, rad * 1.15, rad, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    // fruit
    if (p.k > 0.25) {
      ctx.fillStyle = `rgba(255,150,40,${0.55 + p.k * 0.3})`;
      for (const f of t.fruit) {
        ctx.beginPath();
        ctx.arc(p.sx + Math.cos(f.a) * rad * f.d, p.sy - rad * 0.9 + Math.sin(f.a) * rad * f.d * 0.8, Math.max(0.6, rad * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  let last = performance.now();
  let time = 0;
  const frame = (now: number) => {
    if (running) raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    ctx.clearRect(0, 0, W, H);
    sky();

    // specks (pests) drift between trees
    for (const s of specks) {
      s.x += Math.sin(time * 1.7 + s.z) * 0.0006;
      s.y += Math.cos(time * 2.1 + s.x * 9) * 0.0004;
      if (s.life < 1) s.life += dt * 0.12;
    }

    // painter's order: far rows first, interleaving drones/rovers by depth
    let ti = 0;
    for (let z = rows; z >= 0; z -= 0.5) {
      while (ti < trees.length && trees[ti].z >= z) drawTree(trees[ti++]);
      for (const rv of rovers) {
        if (Math.abs(rv.row - z) < 0.25) {
          rv.t = (rv.t + rv.speed * dt * 6 + 1) % 1;
          const p = proj(rv.t * 2.4 - 1.2, 0, rv.row);
          const w = W * 0.018 * p.k;
          ctx.fillStyle = '#0c0a12';
          ctx.fillRect(p.sx - w, p.sy - w * 0.7, w * 2, w * 0.6);
          ctx.fillStyle = `rgba(255,190,120,${0.7 + Math.sin(time * 6) * 0.3})`;
          ctx.fillRect(p.sx + (rv.speed > 0 ? w * 0.8 : -w), p.sy - w * 0.6, w * 0.2, w * 0.15);
        }
      }
      for (const s of specks) {
        if (Math.abs(s.z - z) < 0.25 && s.life >= 1) {
          const p = proj(s.x, s.y, s.z);
          ctx.fillStyle = 'rgba(255,240,220,0.55)';
          ctx.fillRect(p.sx, p.sy, Math.max(1, 1.6 * p.k), Math.max(1, 1.6 * p.k));
        }
      }
    }

    // aerial units
    for (const d of drones) {
      d.x += d.vx * dt;
      if (d.x > 1.3) d.x = -1.3;
      if (d.x < -1.3) d.x = 1.3;
      const bob = Math.sin(time * 1.6 + d.phase) * 0.012;
      const p = proj(d.x, d.y + bob, d.z);
      // occasionally lock onto the nearest speck
      if (!opts.reduced && d.lock <= 0 && Math.random() < dt * 0.25) {
        const cand = specks.filter((s) => s.life >= 1 && Math.abs(s.z - d.z) < 1.2);
        if (cand.length) {
          const s = cand[Math.floor(Math.random() * cand.length)];
          d.target = { x: s.x, y: s.y };
          d.lock = 1;
          s.life = 0;
          (d as Drone & { tz?: number }).tz = s.z;
        }
      }
      if (d.lock > 0 && d.target) {
        const tp = proj(d.target.x, d.target.y, (d as Drone & { tz?: number }).tz ?? d.z);
        const a = Math.sin(d.lock * Math.PI);
        ctx.strokeStyle = `rgba(255,120,150,${0.75 * a})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.lineTo(tp.sx, tp.sy);
        ctx.stroke();
        const fl = ctx.createRadialGradient(tp.sx, tp.sy, 0, tp.sx, tp.sy, 10 * a + 2);
        fl.addColorStop(0, `rgba(255,236,210,${a})`);
        fl.addColorStop(1, 'rgba(255,150,120,0)');
        ctx.fillStyle = fl;
        ctx.beginPath();
        ctx.arc(tp.sx, tp.sy, 10 * a + 2, 0, Math.PI * 2);
        ctx.fill();
        d.lock -= dt * 1.4;
      }
      const s = Math.max(2, W * 0.006 * p.k);
      const halo = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, s * 6);
      halo.addColorStop(0, 'rgba(255,220,180,0.35)');
      halo.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, s * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#120d18';
      ctx.fillRect(p.sx - s * 1.6, p.sy - s * 0.25, s * 3.2, s * 0.5);
      ctx.fillStyle = Math.sin(time * 8 + d.phase) > 0.6 ? '#ff5a6e' : '#ffd9a6';
      ctx.fillRect(p.sx - s * 0.25, p.sy - s * 0.55, s * 0.5, s * 0.35);
    }

    // atmospheric haze over the horizon
    const hz = ctx.createLinearGradient(0, horizon() - H * 0.05, 0, horizon() + H * 0.12);
    hz.addColorStop(0, 'rgba(243,162,75,0)');
    hz.addColorStop(0.5, 'rgba(243,162,75,0.12)');
    hz.addColorStop(1, 'rgba(243,162,75,0)');
    ctx.fillStyle = hz;
    ctx.fillRect(0, horizon() - H * 0.05, W, H * 0.17);
  };

  resize();
  window.addEventListener('resize', resize);
  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  if (opts.reduced) frame(performance.now());
  return { start: opts.reduced ? () => frame(performance.now()) : start, stop };
}
