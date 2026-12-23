import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeSkyMaterial, makeSkyQuad } from './sky';
import { buildRoom, type SlotName } from './room';
import { makeArtemis, makeCrewmate, makeEthCrystal, makeGrassBlock, makeNugget, makeOrange, makeRook } from '../lib/objects';
import { loadGLB } from '../lib/loaders';
import { detectTier, type Tier } from '../lib/tier';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const range = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1);

/* ------------------------------------------------------------------
   Scroll choreography (p = 0 → 1 across the pinned hero)
------------------------------------------------------------------- */
export const T = {
  holeEnd: 0.14, // orbiting the event horizon
  plungeEnd: 0.27, // falling in
  tear: [0.217, 0.38] as const, // shatter → mirrored passage → iris
  tunnel: [0.33, 0.7] as const, // wormhole + objects drifting past
  converge: [0.64, 0.78] as const, // objects regroup into a floating constellation
  settle: [0.76, 0.92] as const, // objects fly home into the bedroom
};

export const PHASES = [
  { at: 0, label: 'Event horizon' },
  { at: T.holeEnd, label: 'Spaghettification' },
  { at: T.tear[0] + 0.03, label: 'Reality tear' },
  { at: T.tunnel[0] + 0.04, label: 'Wormhole transit' },
  { at: T.converge[0], label: 'Re-entry' },
  { at: T.settle[0] + 0.06, label: 'Home' },
];

type Flyer = {
  name: SlotName;
  object: THREE.Object3D;
  update?: (t: number, dt: number, cam?: THREE.Camera) => void;
  pass: { a: THREE.Vector3; b: THREE.Vector3; scale: number; spin: THREE.Vector3; window: [number, number]; orient?: 'path' | 'portrait' };
  ring: { pos: THREE.Vector3; scale: number };
};

export class HeroEngine {
  private renderer: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.05, 400);
  private skyScene = new THREE.Scene();
  private skyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private skyRT: THREE.WebGLRenderTarget;
  private sky: THREE.ShaderMaterial;
  private readonly deviceTier = detectTier();
  private tier: Tier = this.deviceTier;
  private flyers: Flyer[] = [];
  private room!: ReturnType<typeof buildRoom>;
  private crew!: ReturnType<typeof makeCrewmate>;
  private rocket!: ReturnType<typeof makeArtemis>;
  private clock = new THREE.Timer();
  private target = 0;
  private p = 0;
  private running = false;
  private visible = true;
  private raf = 0;
  private ready = false;
  private frameTimes: number[] = [];
  private fastWindows = 0;
  private roomAnchor = new THREE.Vector3(0, -1.4, -34);
  private roomCam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 24 };
  private tmp = { v: new THREE.Vector3(), v2: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), s: new THREE.Vector3(), m: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0) };
  onFirstFrame?: () => void;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.tier.level > 0, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.tier.dpr));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = this.tier.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.sky = makeSkyMaterial(this.tier.steps);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sky);
    sq.frustumCulled = false;
    this.skyScene.add(sq);
    this.skyRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.skyRT.texture.colorSpace = THREE.LinearSRGBColorSpace;
    this.scene.add(makeSkyQuad(this.skyRT.texture));

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.7;

    // tunnel lighting (fades out as the room's own lights take over)
    this.tunnelLights = [
      new THREE.HemisphereLight('#cadbff', '#b568aa', .55),
      new THREE.DirectionalLight('#fff1df', 1.65),
      new THREE.DirectionalLight('#74cdff', 3.2),
      new THREE.DirectionalLight('#ff69af', 2.1),
    ];
    this.tunnelLights[1].position.set(3, 5, 4);
    this.tunnelLights[2].position.set(-4, 2, -4);
    this.tunnelLights[3].position.set(4, -1, -3);
    this.tunnelLights.forEach(light => light.userData.powerScale = light.intensity);
    this.scene.add(...this.tunnelLights);
  }
  private tunnelLights: THREE.Light[];

  async init() {
    this.resize();
    const venus = await loadGLB('/models/venus.glb').catch(() => null);
    this.room = buildRoom({ venus });
    this.room.group.position.copy(this.roomAnchor);
    this.scene.add(this.room.group);
    this.room.reveal(0);
    this.buildFlyers();
    this.computeRoomCamera();
    this.composer.render(); // warm shaders
    this.renderer.compile(this.scene, this.camera);
    this.ready = true;
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVis);
  }

  private onVis = () => (document.hidden ? this.stop() : this.visible && this.start());

  private buildFlyers() {
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const rook = makeRook();
    this.crew = makeCrewmate();
    const orange = makeOrange(true);
    const grass = makeGrassBlock();
    this.rocket = makeArtemis(true);
    const nugget = makeNugget(0);
    const eth = makeEthCrystal();
    const ring = (i: number, n: number, r: number, s: number) => {
      const a = (i / n) * Math.PI * 2 + 0.4;
      return { pos: V(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.75, -15), scale: s };
    };
    const w = (i: number): [number, number] => {
      const s = T.tunnel[0] + 0.03 + i * 0.045;
      return [s, s + 0.15];
    };
    this.flyers = [
      { name: 'rook', object: rook.object, pass: { a: V(-26, -30, -130), b: V(-17, -13, 8), scale: 22, spin: V(0, 0.15, 0.05), window: [T.tunnel[0] + 0.0, T.tunnel[0] + 0.17] }, ring: ring(0, 7, 4, 2.2) },
      { name: 'crewmate', object: this.crew.object, update: this.crew.update, pass: { a: V(-25, -10, -22), b: V(23, -3, -17), scale: 3.65, spin: V(0, 0, 0), window: w(1), orient: 'portrait' }, ring: ring(1, 7, 4, 1.35) },
      { name: 'orange', object: orange.object, pass: { a: V(6, 7, -90), b: V(4, -6, 10), scale: 3, spin: V(0.6, 1.2, 0.2), window: w(2) }, ring: ring(2, 7, 4, 1.0) },
      { name: 'grass', object: grass.object, pass: { a: V(-5, 6, -80), b: V(-6, -5, 12), scale: 3.2, spin: V(0.9, 0.7, 0.4), window: w(3) }, ring: ring(3, 7, 4, 1.0) },
      { name: 'rocket', object: this.rocket.object, update: this.rocket.update, pass: { a: V(-16, -47, -55), b: V(23, 21, -20), scale: 12, spin: V(0, 0, 0), window: w(4), orient: 'path' }, ring: ring(4, 7, 4, 2.0) },
      { name: 'nugget', object: nugget.object, pass: { a: V(-5, -7, -66), b: V(-2, 6, 7), scale: 4.35, spin: V(0, 0, 0), window: [w(5)[0], .695], orient: 'portrait' }, ring: ring(5, 7, 4, 1.6) },
      { name: 'eth', object: eth.object, update: eth.update, pass: { a: V(0, 0, -160), b: V(0, 0.3, -9), scale: 3.2, spin: V(0, 0, 0), window: [w(6)[0], .692] }, ring: { pos: V(0, 0.2, -13), scale: 1.6 } },
    ];
    for (const f of this.flyers) {
      f.object.visible = false;
      this.scene.add(f.object);
    }
  }

  private computeRoomCamera() {
    const aspect = this.camera.aspect;
    const fov = aspect < 0.8 ? 30 : 24;
    const t = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const dir = new THREE.Vector3(1, 0.78, 1).normalize();
    const hh = 3.5;
    const hw = 4.9;
    const d = Math.max(hh / t, hw / (t * aspect)) * 1.04;
    const target = this.roomAnchor.clone().add(new THREE.Vector3(0, 1.15, -0.2));
    this.roomCam.pos.copy(target).addScaledVector(dir, d);
    const m = new THREE.Matrix4().lookAt(this.roomCam.pos, target, this.tmp.up);
    this.roomCam.quat.setFromRotationMatrix(m);
    this.roomCam.fov = fov;
  }

  resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const pr = this.renderer.getPixelRatio();
    const sw = Math.max(64, Math.floor(w * pr * this.tier.skyScale));
    const sh = Math.max(64, Math.floor(h * pr * this.tier.skyScale));
    this.skyRT.setSize(sw, sh);
    this.sky.uniforms.uRes.value.set(sw, sh);
    if (!this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.4, 0.3, 1.05);
      this.bloom.enabled = this.tier.bloom;
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    if (this.room) this.computeRoomCamera();
  };

  setProgress(p: number) {
    this.target = clamp(p, 0, 1);
  }
  jump(p: number) {
    this.target = this.p = clamp(p, 0, 1);
  }

  setVisible(v: boolean) {
    this.visible = v;
    v ? this.start() : this.stop();
  }

  start() {
    if (this.running || !this.ready || document.hidden) return;
    this.running = true;
    this.clock.update();
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.frame();
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private first = true;
  private frame() {
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.getElapsed();
    // critically-damped chase of the scroll position for buttery motion
    this.p += (this.target - this.p) * (1 - Math.exp(-dt * 6));
    if (Math.abs(this.target - this.p) < 1e-5) this.p = this.target;
    const p = this.p;

    this.updateSky(p, t, dt);
    this.updateCamera(p, t);
    this.updateFlyers(p, t, dt);
    const roomK = range(p, T.settle[0], T.settle[1]);
    this.room.reveal(roomK);
    this.room.group.visible = roomK > 0;
    if (roomK > 0) this.room.update(t);
    const tl = 1 - smoothstep(p, T.settle[0], T.settle[1]);
    this.tunnelLights.forEach(l => l.intensity = l.userData.powerScale * tl);
    this.scene.environmentIntensity = lerp(0.45, 0.17, smoothstep(p, T.settle[0], T.settle[1]));
    this.bloom.strength = lerp(0.42, 0.22, smoothstep(p, T.settle[0], T.settle[1]));

    this.renderer.setRenderTarget(this.skyRT);
    this.renderer.render(this.skyScene, this.skyCam);
    this.renderer.setRenderTarget(null);
    this.composer.render(dt);

    if (this.first) {
      this.first = false;
      this.onFirstFrame?.();
    }
    this.adapt(dt);
  }

  /** Downshift quickly, but require three smooth samples before restoring detail. */
  private adapt(dt: number) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    const max = this.deviceTier;
    let level = this.tier.level;
    this.fastWindows = avg < 1 / 55 ? this.fastWindows + 1 : 0;
    if (avg > 1 / 40 && level > 0) level = level === 2 ? 1 : 0;
    else if (this.fastWindows >= 3 && level < max.level) level = level === 0 ? 1 : 2;
    else return;
    this.fastWindows = 0;
    const drops = max.level - level;
    this.tier = { ...max, level, skyScale: max.skyScale * .75 ** drops, dpr: Math.max(1, max.dpr - .5 * drops) };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.tier.dpr));
    this.bloom.enabled = max.bloom && level > 0;
    this.resize();
  }

  private flowTime = 0;
  private updateSky(p: number, t: number, dt: number) {
    const u = this.sky.uniforms;
    u.uTime.value = t;
    // orbit → plunge
    const approach = range(p, 0, T.holeEnd);
    const plunge = range(p, T.holeEnd, T.plungeEnd);
    const dist = lerp(lerp(26, 15, ease(approach)), 1.08, Math.pow(plunge, 1.6));
    const el = lerp(0.145, 0.06, approach) + plunge * 0.05;
    u.uLift.value = .16 * (1 - smoothstep(p, .055, .16));
    const az = 0.6 + t * 0.012 + p * 1.2;
    const pos = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(dist);
    const look = new THREE.Vector3(0, 0, 0);
    const m = new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(Math.sin(p * 0.6) * 0.15, 1, 0).normalize());
    u.uCamPos.value.copy(pos);
    u.uCamRot.value.setFromMatrix4(m);
    // keep at least ~42° of horizontal view on portrait screens so the whole disk fits
    const aspect = this.camera.aspect;
    const base = aspect < 1 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(21)) / Math.max(0.45, aspect))) : 42;
    u.uFov.value = Math.tan(THREE.MathUtils.degToRad(lerp(base, Math.max(64, base), plunge) / 2)) * 2;
    u.uHole.value = 1 - smoothstep(plunge, .78, 1);
    u.uTear.value = range(p, T.tear[0], T.tear[1]);
    u.uTunnel.value = smoothstep(u.uTear.value, .53, 1);
    // flow: fast through the tunnel, slowing to a stop on re-entry
    this.flowTime += dt * .32 * (1 - smoothstep(p, T.converge[0], T.settle[0] + .05));
    u.uFlow.value = this.flowTime + p * 11;
    u.uWarm.value = smoothstep(p, T.converge[0], T.settle[1]);
    u.uFade.value = 0;
  }

  private updateCamera(p: number, t: number) {
    const k = ease(range(p, T.settle[0], T.settle[1]));
    const cam = this.camera;
    // tunnel camera: gentle sway; room camera: slow "breathing" drift
    const sway = this.tmp.v.set(Math.sin(t * 0.3) * 0.3, Math.cos(t * 0.25) * 0.2, 0).multiplyScalar(1 - k);
    const tunnelPos = sway;
    const tunnelQuat = this.tmp.q.setFromEuler(new THREE.Euler(Math.sin(t * 0.2) * 0.02, 0, Math.sin(t * 0.17) * 0.05 + p * 0.4 * (1 - k)));
    const drift = this.tmp.v2.set(Math.sin(t * 0.21) * 0.35, Math.sin(t * 0.17) * 0.15, -Math.sin(t * 0.21) * 0.35);
    const roomPos = this.roomCam.pos.clone().add(drift.multiplyScalar(k));
    // arc the camera up and over on the way to the room so the swing reads as intentional
    const arc = Math.sin(k * Math.PI) * 6;
    cam.position.lerpVectors(tunnelPos, roomPos, k).add(new THREE.Vector3(0, arc, 0));
    cam.quaternion.slerpQuaternions(tunnelQuat, this.roomCam.quat, k);
    cam.fov = lerp(62, this.roomCam.fov, k);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  private updateFlyers(p: number, t: number, dt: number) {
    const conv = range(p, T.converge[0], T.converge[1]);
    const settle = range(p, T.settle[0], T.settle[1]);
    const { v, q, s, m } = this.tmp;
    const portraitFit = Math.min(1, this.camera.aspect / .84);
    this.rocket.setThrust(1 - smoothstep(p, .665, .69));

    for (const f of this.flyers) {
      const o = f.object;
      const [a, b] = f.pass.window;
      const u = range(p, a, b);
      const before = p < a;
      // --- tunnel pass ---
      const passPos = new THREE.Vector3().lerpVectors(f.pass.a, f.pass.b, f.name === 'eth' ? ease(u) : u);
      if (f.name === 'nugget') passPos.x *= portraitFit * portraitFit;
      const passQuat = new THREE.Quaternion();
      if (f.pass.orient === 'path') {
        passQuat.setFromUnitVectors(this.tmp.up, v.subVectors(f.pass.b, f.pass.a).normalize());
      } else if (f.pass.orient === 'portrait') {
        // Keep the silhouette legible during the close pass, even on a narrow screen.
        passQuat.setFromRotationMatrix(m.lookAt(this.camera.position, passPos, this.tmp.up));
        const pose = f.name === 'crewmate'
          ? new THREE.Euler(.22, -.51 + .06 * Math.sin(t * .65), -.15, 'ZXY')
          : new THREE.Euler(.18 * Math.sin(t), .42 * Math.sin(t * .8 + u * 4), .26 + .2 * Math.cos(t * .7));
        passQuat.multiply(q.setFromEuler(pose));
      } else {
        passQuat.setFromEuler(new THREE.Euler(t * f.pass.spin.x * 0.6 + u * 3, t * f.pass.spin.y + u * 4, t * f.pass.spin.z));
      }
      // --- floating constellation ---
      const ringPos = f.ring.pos.clone().add(new THREE.Vector3(Math.sin(t * 0.6 + f.ring.pos.x) * 0.25, Math.cos(t * 0.5 + f.ring.pos.y) * 0.25, 0));
      // On portrait screens make the constellation taller instead of clipping its sides.
      ringPos.x *= portraitFit;
      ringPos.y *= 1 + .55 * (1 - portraitFit);
      const ringScale = f.ring.scale * lerp(.48, 1, portraitFit);
      const ringQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 0.4) * 0.3, t * 0.5 + f.ring.pos.x, 0));
      if (f.name === 'rocket') ringQuat.setFromEuler(new THREE.Euler(0, t * 0.4, -0.5));
      if (f.name === 'crewmate') ringQuat.setFromEuler(new THREE.Euler(.18, -.45 + .25 * Math.sin(t * .5), -.12));
      if (f.name === 'nugget') ringQuat.setFromEuler(new THREE.Euler(-.15, .38 * Math.sin(t * .6), .3));
      // enter the ring from just behind/beside the camera
      const enter = ease(conv);
      const fromBehind = f.ring.pos.clone().multiplyScalar(3.2).setZ(6);
      const kPos = new THREE.Vector3().lerpVectors(fromBehind, ringPos, enter);
      // --- room slot (world) ---
      const slot = this.room.slots[f.name];
      slot.updateWorldMatrix(true, false);
      slot.matrixWorld.decompose(v, q, s);
      const slotPos = v.clone();
      const slotQuat = q.clone();
      const slotScale = s.x;

      let pos: THREE.Vector3;
      let quat: THREE.Quaternion;
      let scale: number;
      let visible: boolean;
      if (settle > 0) {
        const e = ease(settle);
        // ballistic-ish arc into place
        pos = new THREE.Vector3().lerpVectors(ringPos, slotPos, e).add(new THREE.Vector3(0, Math.sin(e * Math.PI) * 2.5, 0));
        quat = ringQuat.clone().slerp(slotQuat, e);
        scale = lerp(ringScale, slotScale, Math.pow(e, 0.7));
        visible = true;
      } else if (conv > 0 && (f.name === 'eth' ? true : u >= 1)) {
        pos = f.name === 'eth' ? new THREE.Vector3().lerpVectors(passPos, ringPos, enter) : kPos;
        quat = f.name === 'eth' ? passQuat.clone().slerp(ringQuat, enter) : ringQuat;
        scale = lerp(f.name === 'eth' ? f.pass.scale : ringScale * 0.6, ringScale, enter);
        visible = true;
      } else {
        pos = passPos;
        quat = passQuat;
        scale = f.pass.scale * (f.name === 'rook' ? smoothstep(u, 0, .22) : 1);
        visible = !before && u < 1 && p >= T.tunnel[0] - 0.01;
        if (f.name === 'eth') visible = !before;
      }
      o.visible = visible;
      if (!visible) continue;
      o.position.copy(pos);
      o.quaternion.copy(quat);
      o.scale.setScalar(scale);
      if (f.name === 'crewmate') this.crew.setMode(settle > .92 ? 'sit' : 'float');
      f.update?.(t, dt, this.camera);
    }
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVis);
    this.renderer.dispose();
  }
}
