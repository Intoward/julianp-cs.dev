import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { loadGLB } from '../lib/loaders';
import { cloudTexture, rng } from '../lib/textures';
import { detectTier } from '../lib/tier';

/**
 * Neon-classical cloudscape: Michelangelo's David (public-domain scan) and two
 * sparse columns drifting in blue/pink clouds, haloed by neon rings.
 */
export class Cloudscape {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  private timer = new THREE.Timer();
  private raf = 0;
  private running = false;
  private clouds: THREE.Sprite[] = [];
  private rings: THREE.Mesh[] = [];
  private bust = new THREE.Group();
  private pointer = new THREE.Vector2();
  private look = new THREE.Vector2();

  constructor(private canvas: HTMLCanvasElement) {
    const tier = detectTier();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, tier.level ? 1.75 : 1.25));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.9, 0.6, 0.85));
    this.composer.addPass(new OutputPass());
    this.camera.position.set(0, 1.0, 10.5);
    this.camera.lookAt(0, 1.35, 0);
    window.addEventListener('pointermove', this.onPointer, { passive: true });
  }

  private onPointer = (e: PointerEvent) => {
    this.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };

  async init() {
    const marble = new THREE.MeshStandardMaterial({ color: '#d9d4e8', roughness: 0.55, metalness: 0 });
    const [david, column] = await Promise.all([
      loadGLB('/models/david.glb').catch(() => null),
      loadGLB('/models/column.glb').catch(() => null),
    ]);
    const paint = (o: THREE.Object3D, m: THREE.Material) =>
      o.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = m;
      });

    if (david) {
      paint(david, marble);
      david.scale.setScalar(2.35);
      david.position.set(0, -1.05, 0);
      this.bust.add(david);
    }
    this.scene.add(this.bust);

    if (column) {
      const colMat = new THREE.MeshStandardMaterial({ color: '#cfc8e6', roughness: 0.6 });
      for (const [x, z, s, ry] of [[-3.7, -3.0, 4.4, 0.3], [3.5, -4.6, 3.6, 1.1]] as const) {
        const c = column.clone(true);
        paint(c, colMat);
        c.scale.setScalar(s);
        c.position.set(x, -2.2, z);
        c.rotation.y = ry;
        this.scene.add(c);
      }
    }

    // light: magenta key from the left, cyan rim from the right, violet fill
    const key = new THREE.PointLight('#ff3fb4', 60, 30, 2);
    key.position.set(-4, 3, 4);
    const rim = new THREE.PointLight('#3fd4ff', 45, 30, 2);
    rim.position.set(2.6, 2.2, -1.2);
    const top = new THREE.DirectionalLight('#b9a6ff', 0.9);
    top.position.set(0, 6, 3);
    this.scene.add(key, rim, top, new THREE.AmbientLight('#2a1d5c', 0.9));

    // neon halos
    const neon = (color: string, r: number, tube: number) =>
      new THREE.Mesh(new THREE.TorusGeometry(r, tube, 16, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false }));
    const halo = neon('#ff4fd8', 1.55, 0.022);
    halo.position.set(0, 0.6, -1.1);
    const halo2 = neon('#59c8ff', 0.95, 0.016);
    halo2.position.set(0.6, 1.05, -0.9);
    const halo3 = neon('#9a7bff', 0.5, 0.012);
    halo3.position.set(-0.75, 1.35, -0.7);
    this.rings.push(halo, halo2, halo3);
    this.scene.add(halo, halo2, halo3);

    // a neon frame line on the horizon
    const line = new THREE.Mesh(new THREE.BoxGeometry(14, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4fd8').multiplyScalar(1.6), toneMapped: false }));
    line.position.set(0, -0.6, -6);
    this.scene.add(line);

    // stylized clouds — layered sprites tinted between periwinkle and pink
    const texes = [cloudTexture(3), cloudTexture(8), cloudTexture(13), cloudTexture(21)];
    const r = rng(77);
    const palette = ['#8fa8ff', '#b59cff', '#ff9bd2', '#ffc2e4', '#7fc8ff'];
    for (let i = 0; i < 46; i++) {
      const front = i < 18;
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texes[i % texes.length],
          color: palette[Math.floor(r() * palette.length)],
          transparent: true,
          opacity: front ? 0.95 : 0.75,
          depthWrite: false,
        }),
      );
      const z = front ? 1 + r() * 3 : -6 + r() * 6;
      s.position.set((r() - 0.5) * (front ? 13 : 20), -1.5 - r() * 1.4 + (front ? 0 : 1.2), z);
      const sc = (front ? 3.2 : 4.5) + r() * 3;
      s.scale.set(sc * 1.6, sc, 1);
      s.userData = { x: s.position.x, speed: 0.04 + r() * 0.08, phase: r() * 6 };
      this.scene.add(s);
      this.clouds.push(s);
    }
    // sparkles
    const pts = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) {
      pts[i * 3] = (r() - 0.5) * 22;
      pts[i * 3 + 1] = r() * 9 - 1;
      pts[i * 3 + 2] = -8 + r() * 10;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffe8ff', size: 0.035, transparent: true, opacity: 0.8 })));

    this.resize();
    window.addEventListener('resize', this.resize);
  }

  resize = () => {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.9 ? 46 : 32;
    this.camera.updateProjectionMatrix();
  };

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (ts: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.timer.update(ts);
      const t = this.timer.getElapsed();
      this.look.lerp(this.pointer, 0.04);
      this.camera.position.x = this.look.x * 0.6;
      this.camera.position.y = 1.0 - this.look.y * 0.25;
      this.camera.lookAt(0, 1.35, 0);
      this.bust.rotation.y = Math.sin(t * 0.25) * 0.18 + this.look.x * 0.15;
      this.bust.position.y = Math.sin(t * 0.6) * 0.05;
      this.rings.forEach((m, i) => {
        m.rotation.y = Math.sin(t * (0.3 + i * 0.1)) * 0.35;
        m.rotation.x = Math.cos(t * (0.25 + i * 0.07)) * 0.15;
      });
      for (const c of this.clouds) {
        const u = c.userData as { x: number; speed: number; phase: number };
        c.position.x = u.x + Math.sin(t * u.speed + u.phase) * 0.8;
      }
      this.composer.render();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
