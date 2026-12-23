import { rng } from '../lib/textures-node';

/** Twinkling night sky: dot stars, four-point sparkle stars, and the odd shooting star. */
export function startNightSky(canvas: HTMLCanvasElement, reduced: boolean) {
  const ctx = canvas.getContext('2d')!;
  const r = rng(11);
  let W = 0;
  let H = 0;
  let raf = 0;
  let running = false;
  type Star = { x: number; y: number; s: number; tw: number; ph: number; sparkle: boolean; warm: boolean };
  let stars: Star[] = [];
  let shooting: { x: number; y: number; vx: number; vy: number; life: number } | null = null;

  const seed = () => {
    const n = Math.round((W * H) / 3900);
    stars = Array.from({ length: n }, () => {
      const sparkle = r() < 0.07;
      return { x: r() * W, y: Math.pow(r(), 1.35) * H * 0.92, s: sparkle ? 4 + r() * 7 : 0.3 + r() * .94, tw: 0.6 + r() * 2.2, ph: r() * 10, sparkle, warm: r() < 0.35 };
    });
  };
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    if (reduced) draw(performance.now());
  };

  const sparkle = (x: number, y: number, s: number, a: number, warm: boolean) => {
    const c = warm ? '255,228,170' : '235,236,255';
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 2.2);
    g.addColorStop(0, `rgba(${c},${0.42 * a})`);
    g.addColorStop(.45, `rgba(${c},${.075 * a})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${c},${a})`;
    ctx.beginPath();
    ctx.moveTo(x, y - s * 1.45);
    ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.12, x + s, y);
    ctx.quadraticCurveTo(x + s * 0.12, y + s * 0.12, x, y + s * 1.45);
    ctx.quadraticCurveTo(x - s * 0.12, y + s * 0.12, x - s, y);
    ctx.quadraticCurveTo(x - s * 0.12, y - s * 0.12, x, y - s * 1.45);
    ctx.fill();
  };

  let t = 0;
  let last = performance.now();
  const draw = (now: number) => {
    if (running) raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      const behindIntro = W <= 900 ? s.y > 125 && s.y < 370 : s.x < W * .53 && s.y > H * .33 && s.y < H * .75;
      const a = (behindIntro ? .25 : 1) * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph)));
      if (s.sparkle) sparkle(s.x, s.y, s.s * (0.85 + 0.15 * a), a, s.warm);
      else {
        ctx.fillStyle = s.warm ? `rgba(255,232,190,${a})` : `rgba(240,240,255,${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!reduced) {
      if (!shooting && Math.random() < dt * 0.12) {
        shooting = { x: r() * W * 0.7, y: r() * H * 0.3, vx: W * (0.5 + r() * 0.3), vy: H * 0.18, life: 1 };
      }
      if (shooting) {
        const s = shooting;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt * 1.1;
        const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.12, s.y - s.vy * 0.12);
        g.addColorStop(0, `rgba(255,240,210,${Math.max(0, s.life)})`);
        g.addColorStop(1, 'rgba(255,240,210,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12);
        ctx.stroke();
        if (s.life <= 0) shooting = null;
      }
    }
  };
  resize();
  window.addEventListener('resize', resize);
  if (!reduced) draw(performance.now());
  return {
    start() {
      if (running || reduced) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(draw);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
