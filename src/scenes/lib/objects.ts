import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { breadingTexture, grassBlockTextures, noiseTexture } from './textures';

export type Animated = { object: THREE.Object3D; update?: (t: number, dt: number, camera?: THREE.Camera) => void };

const std = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const phys = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, metalness: 0, ...o });

function mesh(g: THREE.BufferGeometry, m: THREE.Material, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = shadow;
  x.receiveShadow = shadow;
  return x;
}

/* ============================== chess rook ============================== */
export function makeRook(color: THREE.ColorRepresentation = '#e8e3d9'): Animated {
  const g = new THREE.Group();
  const mat = phys(color, { roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  // lathe profile (radius, height) — base, collar, tapered tower, flared head.
  // Everything above the base is stretched ×1.4 for Staunton proportions
  // (height ≈ 1.35× base width) so it matches the room's chess set.
  const TOWER = 1.4;
  const ty = (y: number) => (y <= 0.2 ? y : 0.2 + (y - 0.2) * TOWER);
  const pts = [
    [0, 0], [0.5, 0], [0.52, 0.04], [0.5, 0.09], [0.44, 0.12], [0.46, 0.16], [0.4, 0.2],
    [0.33, 0.24], [0.3, 0.3], [0.27, 0.5], [0.26, 0.66], [0.3, 0.7], [0.36, 0.72], [0.38, 0.76],
    [0.36, 0.8], [0.4, 0.84], [0.4, 0.98], [0.3, 0.98], [0.3, 0.9], [0, 0.9],
  ].map(([r, y]) => new THREE.Vector2(r, ty(y)));
  g.add(mesh(new THREE.LatheGeometry(pts, 64), mat));
  // crenellations: 5 merlons as extruded ring sectors
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + 0.16;
    const a1 = a0 + (Math.PI * 2) / n - 0.36;
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.4, a0, a1, false);
    s.absarc(0, 0, 0.29, a1, a0, true);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 12 });
    geo.rotateX(-Math.PI / 2);
    const m = mesh(geo, mat);
    m.position.y = ty(0.97);
    g.add(m);
  }
  return { object: g };
}

/* ============================== inked crewmate ============================== */
// Rounded, almost rectangular forms. Join the longitude seam before computing
// normals so neither the ink contour nor the two-tone fill splits at the back.
function suitForm(w: number, h: number, d: number, top: number, bottom = top) {
  const sphere = new THREE.SphereGeometry(1, 48, 32);
  sphere.deleteAttribute('normal');
  sphere.deleteAttribute('uv');
  const geo = mergeVertices(sphere);
  const p = geo.attributes.position;
  const curve = (n: number, power: number) => Math.sign(n) * Math.pow(Math.abs(n), power);
  for (let i = 0; i < p.count; i++) {
    const exponent = p.getY(i) > 0 ? top : bottom;
    p.setXYZ(i, w * curve(p.getX(i), exponent), h * curve(p.getY(i), exponent), d * curve(p.getZ(i), exponent));
  }
  geo.computeVertexNormals();
  return geo;
}

export function makeCrewmate() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  // View-space key keeps the reference's burgundy shadow on the right
  // even as the character turns through the differently lit environments.
  const paint = (visor: boolean) => new THREE.ShaderMaterial({
    uniforms: {
      sun: { value: visor ? new THREE.Color(.14, .48, .59) : new THREE.Color(.62, 0, 0) },
      shade: { value: visor ? new THREE.Color(.055, .16, .31) : new THREE.Color(.215, .001, .045) },
      cutoff: { value: 0 },
    },
    defines: visor ? { VISOR: 1 } : {},
    vertexShader: `
      varying float light;
      varying vec3 local;
      void main() {
        vec3 eye = normalize(-modelViewMatrix[3].xyz);
        vec3 right = normalize(cross(vec3(0., 1., 0.), eye));
        vec3 up = cross(eye, right);
        light = dot(normalize(normalMatrix * normal), -.51 * right + .36 * up + .78 * eye);
        local = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 sun, shade;
      uniform float cutoff;
      varying float light;
      varying vec3 local;
      void main() {
        float aa = max(.004, fwidth(light) * .55);
        vec3 color = mix(shade, sun, smoothstep(cutoff-aa, cutoff+aa, light));
        #ifdef VISOR
          vec2 inset = abs((local.xy - vec2(-.042, .018)) / vec2(.381, .224));
          float edge = dot(pow(inset, vec2(2.78)), vec2(1.));
          color = mix(sun, shade, smoothstep(.94, 1., edge));
          vec2 p = local.xy - vec2(-.078, .082);
          float spot = length(vec2(p.x, p.y - .34 * p.x) / vec2(.115, .067));
          color = mix(color, vec3(1.04), 1. - smoothstep(.96, 1.04, spot));
        #else
          // One tapered stroke at the top of the leg gap, on the torso only.
          if (local.y < -.48 && local.z > 0.) {
            float s = clamp((local.x + .21) / .31, 0., 1.);
            float line = abs(local.y + .647 - .08 * (1. - s) * (1. - s));
            float width = .028 * smoothstep(0., .24, s) * (1. - smoothstep(.88, 1., s));
            color = mix(color, vec3(.009, .001, .004), smoothstep(0., .01, width - line));
          }
        #endif
        gl_FragColor = vec4(color, 1.);
      }`,
  });
  const suit = paint(false);
  const glass = paint(true);
  const ink = new THREE.MeshBasicMaterial({ color: '#190511', side: THREE.BackSide, depthWrite: false });
  const rim = new THREE.MeshBasicMaterial({ color: '#112e3e' });
  const part = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const fill = mesh(geo, suit);
    fill.position.set(x, y, z);
    const hull = geo.clone();
    const p = hull.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(hull.attributes.normal, i).multiplyScalar(.034);
      p.setXYZ(i, p.getX(i) + v.x, p.getY(i) + v.y, p.getZ(i) + v.z);
    }
    // Paint all the outer strokes first, so the legs join the suit seamlessly.
    const outline = mesh(hull, ink, false);
    outline.renderOrder = -1;
    fill.add(outline);
    return fill;
  };
  body.add(part(suitForm(.474, .656, .418, .72, .36), 0, 1.1, 0));
  const pack = part(suitForm(.452, .356, .171, .55), 0, .93, -.552);
  const packPaint = suit.clone();
  packPaint.uniforms.sun.value.setRGB(.39, 0, .014);
  packPaint.uniforms.cutoff.value = .48;
  pack.material = packPaint;
  pack.renderOrder = -2;
  body.add(pack);
  const visor = mesh(suitForm(.381, .224, .145, .72), glass);
  const gasket = mesh(suitForm(.41, .253, .104, .72), rim);
  visor.position.set(0, 1.34, .465);
  gasket.position.set(-.014, 1.34, .46);
  body.add(visor, gasket);

  // Counter-turn the hips in flight so the gap stays open in three-quarter view.
  const hips = new THREE.Group();
  hips.rotation.y = .38;
  body.add(hips);
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * .283, .62, 0);
    hip.add(part(suitForm(.195, .39, .24, .32, .5), 0, -.2, 0));
    hips.add(hip);
    legs.push(hip);
  }
  const hands: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const h = part(suitForm(.105, .1, .13, .9), side * .36, .9, .5);
    h.visible = false;
    body.add(h);
    hands.push(h);
  }

  let mode: 'sit' | 'float' = 'float';
  const update = (t: number) => {
    if (mode === 'float') {
      legs[0].rotation.x = -.12 + Math.sin(t * 1.3) * .1;
      legs[1].rotation.x = .1 - Math.sin(t * 1.3) * .1;
      body.rotation.set(0, 0, Math.sin(t * .8) * .07);
      body.position.y = .035 * Math.sin(t * 1.4);
    } else {
      // seated, typing
      legs[0].rotation.x = legs[1].rotation.x = -1.45;
      body.rotation.set(0.08 + Math.sin(t * 0.7) * 0.015, Math.sin(t * 0.4) * 0.04, 0);
      body.position.y = Math.abs(Math.sin(t * 9)) * 0.012;
      hands[0].position.set(-.26, 1.12 + Math.max(0, Math.sin(t * 13)) * .05, .81);
      hands[1].position.set(.26, 1.12 + Math.max(0, Math.sin(t * 13 + 2.1)) * .05, .81);
    }
  };
  return {
    object: root,
    update,
    setMode(m: typeof mode) {
      if (mode === m) return;
      mode = m;
      hips.rotation.y = mode === 'sit' ? 0 : .38;
      ink.depthWrite = mode === 'sit';
      suit.uniforms.cutoff.value = mode === 'sit' ? .52 : 0;
      hands.forEach((h) => (h.visible = m === 'sit'));
    },
  };
}

/* ============================== Florida orange ============================== */
let _peel: THREE.Texture | null = null;
export function makeOrange(withLeaves = true): Animated {
  const g = new THREE.Group();
  _peel ??= noiseTexture(256, 4, 2.4);
  const peel = _peel.clone();
  peel.repeat.set(5, 3);
  peel.needsUpdate = true;
  const fruit = mesh(
    new THREE.SphereGeometry(0.5, 64, 48),
    phys('#ff7810', { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.5, bumpMap: peel, bumpScale: .025, sheen: 0.4, sheenColor: new THREE.Color('#ffb86b') }),
  );
  fruit.scale.set(1, 0.94, 1);
  g.add(fruit);
  const cap = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.04, 6), std('#4b6b2a', { roughness: 0.8 }));
  cap.position.y = 0.47;
  g.add(cap);
  const stem = mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.14, 8), std('#5a4a2a', { roughness: 0.9 }));
  stem.position.y = 0.55;
  stem.rotation.z = 0.25;
  g.add(stem);
  if (withLeaves) {
    const leafMat = phys('#2f7a2c', { roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
    const leafs: [number, number, number][] = [
      [0.15, 0.4, 0.2],
      [-0.6, 0.2, -0.4],
      [2.3, 0.5, 0.0],
    ];
    for (const [yaw, tilt, roll] of leafs) {
      const leaf = mesh(makeLeafGeometry(0.42, 0.16), leafMat);
      const pivot = new THREE.Group();
      pivot.position.y = 0.6;
      pivot.rotation.set(tilt, yaw, roll);
      pivot.add(leaf);
      g.add(pivot);
    }
  }
  return { object: g };
}

export function makeLeafGeometry(len = 0.4, wid = 0.15) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(wid, len * 0.35, 0, len);
  s.quadraticCurveTo(-wid, len * 0.35, 0, 0);
  const geo = new THREE.ShapeGeometry(s, 14);
  // curl the leaf: bend along its length and cup across its width
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, -((y / len) ** 2) * len * 0.35 + (x / wid) ** 2 * wid * 0.25);
  }
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/* ============================== voxel grass block ============================== */
export function makeGrassBlock(): Animated {
  const t = grassBlockTextures();
  const side = std('#ffffff', { map: t.side, roughness: 0.95 });
  const mats = [side, side, std('#ffffff', { map: t.top, roughness: 0.95 }), std('#ffffff', { map: t.bottom, roughness: 0.95 }), side, side];
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats);
  m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group();
  m.position.y = 0.5;
  g.add(m);
  return { object: g };
}

/* ============================== Artemis II (SLS Block 1 + Orion) ============================== */
export function makeArtemis(withTrail = true): Animated & { trail?: THREE.Object3D; setThrust: (v: number) => void } {
  const g = new THREE.Group();
  const orange = phys('#d9772b', { roughness: 0.75, sheen: 0.2 });
  const white = phys('#f1efe9', { roughness: 0.35, clearcoat: 0.3 });
  const steel = std('#8d939c', { metalness: 0.8, roughness: 0.3 });
  const dark = std('#2a2b2f', { metalness: 0.5, roughness: 0.5 });
  const seg = 40;

  // core stage
  const core = mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.62, seg), orange);
  core.position.y = 0.06 + 0.31;
  g.add(core);
  const engineSec = mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.05, seg), white);
  engineSec.position.y = 0.06;
  g.add(engineSec);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bell = mesh(new THREE.CylinderGeometry(0.008, 0.016, 0.04, 16, 1, true), dark);
    bell.position.set(Math.cos(a) * 0.022, 0.02, Math.sin(a) * 0.022);
    g.add(bell);
  }
  // twin five-segment solid rocket boosters
  for (const s of [-1, 1]) {
    const b = new THREE.Group();
    b.position.x = s * 0.064;
    const tube = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.5, seg), white);
    tube.position.y = 0.3;
    b.add(tube);
    const nose = mesh(new THREE.ConeGeometry(0.019, 0.06, seg), white);
    nose.position.y = 0.58;
    b.add(nose);
    const skirt = mesh(new THREE.CylinderGeometry(0.019, 0.024, 0.04, seg), white);
    skirt.position.y = 0.05;
    b.add(skirt);
    const band = mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.012, seg), dark);
    band.position.y = 0.13;
    b.add(band);
    for (let i = 1; i <= 4; i++) {
      const joint = mesh(new THREE.CylinderGeometry(.0196,.0196,.004,seg), steel);
      joint.position.y = .055 + i * .098;
      b.add(joint);
    }
    const noz = mesh(new THREE.CylinderGeometry(0.01, 0.017, 0.03, 16, 1, true), dark);
    noz.position.y = 0.017;
    b.add(noz);
    g.add(b);
  }
  // launch vehicle stage adapter → ICPS → Orion + launch abort system
  const lvsa = mesh(new THREE.CylinderGeometry(0.027, 0.042, 0.07, seg), white);
  lvsa.position.y = 0.68 + 0.035;
  g.add(lvsa);
  const icps = mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.05, seg), white);
  icps.position.y = 0.775;
  g.add(icps);
  const sm = mesh(new THREE.CylinderGeometry(0.028, 0.027, 0.055, seg), steel);
  sm.position.y = 0.828;
  g.add(sm);
  const cm = mesh(new THREE.CylinderGeometry(0.01, 0.028, 0.045, seg), white);
  cm.position.y = 0.878;
  g.add(cm);
  const las = mesh(new THREE.CylinderGeometry(0.004, 0.009, 0.08, 16), white);
  las.position.y = 0.94;
  g.add(las);
  const tip = mesh(new THREE.ConeGeometry(0.004, 0.02, 12), dark);
  tip.position.y = 0.99;
  g.add(tip);

  // engine glow
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.22, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  flame.rotation.x = Math.PI;
  flame.position.y = -0.1;
  g.add(flame);

  let trail: THREE.Mesh | undefined;
  let trailMat: THREE.ShaderMaterial | undefined;
  if (withTrail) {
    const geo = new THREE.PlaneGeometry(0.2, 3.2, 1, 96);
    geo.translate(0, -1.6, 0);
    trailMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uThrust: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          vec3 p = position;
          float along = 1.0 - uv.y;               // 0 at nozzle → 1 at tail
          p.x *= .72 + along * 1.8;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uThrust;
        varying vec2 vUv;
        vec3 band(float i){
          if (i < 1.0) return vec3(1.0, 0.18, 0.33);
          if (i < 2.0) return vec3(1.0, 0.55, 0.1);
          if (i < 3.0) return vec3(1.0, 0.92, 0.2);
          if (i < 4.0) return vec3(0.25, 0.9, 0.45);
          if (i < 5.0) return vec3(0.2, 0.65, 1.0);
          return vec3(0.62, 0.35, 1.0);
        }
        void main(){
          float along = 1.0 - vUv.y;
          float i = floor(vUv.x * 6.0);
          vec3 col = band(i);
          // white-hot core right at the nozzle
          col = mix(vec3(1.0, 0.97, 0.88), col, smoothstep(0.0, 0.12, along));
          float a = (1.0 - smoothstep(0.35, 1.0, along)) * uThrust;
          a *= smoothstep(0.,.14,min(vUv.x,1.-vUv.x));
          a *= .92 + .08*sin(along*48.-uTime*7.);
          gl_FragColor = vec4(col * 1.35, a);
        }`,
    });
    trail = new THREE.Mesh(geo, trailMat);
    trail.renderOrder = 2;
    g.add(trail);
  }

  const v = new THREE.Vector3();
  return {
    object: g,
    trail,
    setThrust(x: number) {
      flame.visible = x > 0.01;
      flame.scale.setScalar(0.6 + x * 0.4);
      flame.position.y = -.11 * flame.scale.y;
      if (trailMat) trailMat.uniforms.uThrust.value = x;
      if (trail) trail.visible = x > 0.01;
    },
    update(t, _dt, camera) {
      (flame.material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(t * 40) * 0.15;
      if (trailMat) trailMat.uniforms.uTime.value = t;
      if (trail && camera) {
        // cylindrical billboard: spin the ribbon around the rocket axis to face the camera
        v.copy(camera.position);
        g.worldToLocal(v);
        trail.rotation.y = Math.atan2(v.x, v.z);
      }
    },
  };
}

/* ============================== dino chicken nugget ============================== */
let _crumb: THREE.MeshStandardMaterial | null = null;
const nuggetForms: THREE.BufferGeometry[] = [];
export function nuggetGeometry(kind = 0) {
  const s = new THREE.Shape();
  // Trace the outside in one pass, from the chest up and around to the feet.
  s.moveTo(-.44, -.16);
  if (kind === 0) {
    // Brontosaurus: high snout, narrow neck, then a dip before the rounded back.
    s.bezierCurveTo(-.45, .16, -.54, .22, -.53, .56);
    s.quadraticCurveTo(-.54, .625, -.67, .6);
    s.bezierCurveTo(-.84, .59, -.82, .8, -.64, .835);
    s.bezierCurveTo(-.34, .91, -.34, .72, -.285, .48);
    s.bezierCurveTo(-.23, .245, -.18, .43, .04, .42);
    s.bezierCurveTo(.23, .42, .28, .32, .4, .255);
  } else {
    // Stegosaurus with a low head and four rounded plates.
    s.bezierCurveTo(-.43, .19, -.75, -.045, -.78, .15);
    s.bezierCurveTo(-.81, .345, -.53, .246, -.445, .34);
    s.quadraticCurveTo(-.435, .65, -.25, .46);
    s.quadraticCurveTo(-.15, .83, -.025, .49);
    s.quadraticCurveTo(.12, .795, .185, .43);
    s.quadraticCurveTo(.405, .6, .4, .255);
  }
  s.bezierCurveTo(.57, .16, .69, .25, .796, .31);
  s.bezierCurveTo(.93, .36, .75, .04, .42, .038);
  s.bezierCurveTo(.32, .036, .45, -.25, .32, -.25);
  s.lineTo(.205, -.25);
  s.bezierCurveTo(.087, -.25, .18, .01, .065, -.01);
  s.quadraticCurveTo(-.025, -.035, -.13, -.01);
  s.bezierCurveTo(-.23, .009, -.14, -.25, -.26, -.25);
  s.lineTo(-.37, -.25);
  s.quadraticCurveTo(-.44, -.25, -.44, -.16);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: .075, bevelThickness: .085, bevelSize: .041, bevelSegments: 7, curveSegments: 12,
  });
  geo.center();
  // Slightly uneven crust, continuous across the bevel's UV seams.
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + .006 * Math.sin(40 * y + z * 9), y + .005 * Math.cos(61 * x), z + .006 * Math.sin(34 * x - 42 * y));
  }
  geo.deleteAttribute('normal');
  const smooth = mergeVertices(geo);
  smooth.computeVertexNormals();
  return smooth;
}

export function nuggetMaterial() {
  if (!_crumb) {
    const map = breadingTexture();
    _crumb = std('#ffffff', { map, roughness: .94, bumpMap: map, bumpScale: .055 });
  }
  return _crumb;
}

export function makeNugget(kind = 0): Animated {
  nuggetForms[kind] ??= nuggetGeometry(kind);
  return { object: mesh(nuggetForms[kind], nuggetMaterial()) };
}

/* ============================== prismatic ether crystal ============================== */
export function makeEthCrystal(): Animated & { light: THREE.PointLight } {
  const g = new THREE.Group();
  const crystal = new THREE.MeshPhysicalMaterial({
    color: '#cfc4ff',
    emissive: '#5b48ff',
    emissiveIntensity: 0.55,
    roughness: 0.04,
    metalness: 0.15,
    iridescence: 1,
    iridescenceIOR: 1.7,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 820,

    clearcoat: 1,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
    envMapIntensity: 2.2,
  });
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.86, 4), crystal);
  top.position.y = 0.43 + 0.18;
  g.add(top);
  const mid = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.36, 4), crystal);
  mid.rotation.x = Math.PI;
  mid.position.y = 0; // base meets the upper pyramid's base at y = 0.18
  g.add(mid);
  const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.5, 4, 1, true), crystal.clone());
  chevron.rotation.x = Math.PI;
  chevron.position.y = -0.34;
  (chevron.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide;
  g.add(chevron);
  // inner glow
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#9d8cff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glow.position.y = 0.25;
  g.add(glow);
  const light = new THREE.PointLight('#8f7dff', 2.2, 3.2, 2);
  light.position.y = 0.2;
  g.add(light);
  g.traverse((o) => ((o as THREE.Mesh).castShadow = false));
  return {
    object: g,
    light,
    update(t) {
      g.rotation.y = t * 0.9;
      glow.scale.setScalar(1 + Math.sin(t * 2.4) * 0.08);
      crystal.emissiveIntensity = 0.5 + Math.sin(t * 2.4) * 0.18;
      light.intensity = 0.4 + g.scale.x * 0.5;
    },
  };
}
