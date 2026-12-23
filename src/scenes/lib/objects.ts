import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { grassBlockTextures, noiseTexture } from './textures';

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

/* ============================== crewmate (original homage) ============================== */
export function makeCrewmate(color: THREE.ColorRepresentation = '#df1029') {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const suit = phys(color, { roughness: .34, clearcoat: .5, clearcoatRoughness: .27 });
  const shade = phys(new THREE.Color(color).multiplyScalar(.36), { roughness: .48 });
  const seal = std('#180f24', {roughness: .38});

  const torso = mesh(new THREE.CapsuleGeometry(.52, .45, 24, 64), suit);
  torso.scale.set(1, 1, .91);
  torso.position.y = 1.045;
  body.add(torso);

  // A continuous domed lens and recessed gasket following the helmet's curve.
  const lens = new THREE.SphereGeometry(1, 80, 48);
  const points = lens.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** .76;
  const tint = new THREE.Color();
  const sky = new THREE.Color('#87ebff');
  for (let i = 0; i < points.count; i++) {
    const x = round(points.getX(i)), y = round(points.getY(i));
    points.setXYZ(i, x, y, round(points.getZ(i)) - .58*x*x);
    tint.set('#072039').lerp(sky, THREE.MathUtils.smoothstep(y, -.68, .65));
    tint.multiplyScalar(1 - .54*x*x).toArray(colors, i*3);
  }
  lens.computeVertexNormals();
  lens.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const rim = mesh(lens, seal);
  rim.position.set(0, 1.235, .46);
  rim.scale.set(.472, .28, .185);
  const visor = mesh(lens, phys('#ffffff', {
    vertexColors: true, roughness: .16, metalness: .36, clearcoat: 1, clearcoatRoughness: .09,
  }));
  visor.position.set(0, 1.24, .505);
  visor.scale.set(.447, .25, .215);
  body.add(rim, visor);
  const reflection = new THREE.MeshBasicMaterial({color:'#efffff'});
  for (const [x,y,z,w] of [[-.12,1.36,.683,.117],[.045,1.37,.696,.03]]) {
    const glint = mesh(new THREE.SphereGeometry(1, 32, 16), reflection, false);
    glint.scale.set(w,.025,.012);
    glint.rotation.set(-.41,-.23,.1);
    glint.position.set(x,y,z);
    body.add(glint);
  }

  const pack = mesh(new RoundedBoxGeometry(.71,.82,.38,7,.145), suit);
  pack.position.set(0, .965, -.526);
  const seam = mesh(new RoundedBoxGeometry(.72,.83,.16,6,.078), shade);
  seam.position.set(0,.965,-.515);
  body.add(pack,seam);
  for (let i = 0; i < 3; i++) {
    const vent = mesh(new RoundedBoxGeometry(.32,.03,.025,3,.012), shade);
    vent.position.set(0,.81+i*.077,-.71);
    body.add(vent);
  }

  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.24, 0.62, 0);
    const leg = mesh(new THREE.CapsuleGeometry(.213,.257,16,36), suit);
    leg.position.y = -.27;
    leg.scale.z = 1.34;
    const sole = mesh(new RoundedBoxGeometry(.394,.14,.52,6,.07), shade);
    sole.position.set(0,-.546,.024);
    hip.add(leg,sole);
    root.add(hip);
    legs.push(hip);
  }
  const hands: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const h = mesh(new THREE.SphereGeometry(0.11, 16, 12), suit);
    h.position.set(side * 0.46, 0.9, 0.2);
    h.visible = false;
    body.add(h);
    hands.push(h);
  }

  let mode: 'run' | 'sit' | 'float' = 'run';
  const update = (t: number) => {
    if (mode === 'run') {
      const s = Math.sin(t * 11);
      legs[0].rotation.x = s * 0.85;
      legs[1].rotation.x = -s * 0.85;
      body.position.y = Math.abs(Math.cos(t * 11)) * 0.07;
      body.rotation.x = 0.12;
      body.rotation.z = Math.sin(t * 5.5) * 0.04;
    } else if (mode === 'float') {
      legs[0].rotation.x = Math.sin(t * 1.3) * 0.35;
      legs[1].rotation.x = Math.sin(t * 1.3 + 1.4) * 0.35;
      body.rotation.z = Math.sin(t * 0.8) * 0.12;
    } else {
      // seated, typing
      legs[0].rotation.x = legs[1].rotation.x = -1.45;
      body.rotation.set(0.08 + Math.sin(t * 0.7) * 0.015, Math.sin(t * 0.4) * 0.04, 0);
      body.position.y = Math.abs(Math.sin(t * 9)) * 0.012;
      hands[0].position.set(-0.36, 0.86 + Math.max(0, Math.sin(t * 13)) * 0.05, 0.5);
      hands[1].position.set(0.36, 0.86 + Math.max(0, Math.sin(t * 13 + 2.1)) * 0.05, 0.5);
    }
  };
  const setMode = (m: typeof mode) => {
    mode = m;
    hands.forEach((h) => (h.visible = m === 'sit'));
    body.rotation.set(0, 0, 0);
    body.position.y = 0;
  };
  return {
    object: root,
    update,
    setMode,
    setModeOnce(m: typeof mode) {
      if (m !== mode) setMode(m);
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
let _crumb: THREE.Texture | null = null;
export function nuggetGeometry(kind = 0) {
  const s = new THREE.Shape();
  if (kind === 0) {
    // long-neck sauropod
    s.moveTo(-0.62, 0.02);
    s.bezierCurveTo(-0.66, 0.16, -0.5, 0.2, -0.42, 0.18);
    s.bezierCurveTo(-0.34, 0.26, -0.3, 0.46, -0.32, 0.62);
    s.bezierCurveTo(-0.34, 0.74, -0.22, 0.8, -0.14, 0.74);
    s.bezierCurveTo(-0.08, 0.7, -0.1, 0.62, -0.18, 0.6);
    s.bezierCurveTo(-0.16, 0.44, -0.12, 0.32, -0.04, 0.3);
    s.bezierCurveTo(0.18, 0.36, 0.38, 0.3, 0.48, 0.18);
    s.bezierCurveTo(0.6, 0.1, 0.78, 0.06, 0.9, 0.12);
    s.bezierCurveTo(0.8, 0.0, 0.6, -0.02, 0.44, 0.0);
    s.lineTo(0.44, -0.18);
    s.lineTo(0.3, -0.18);
    s.lineTo(0.3, -0.04);
    s.lineTo(-0.2, -0.04);
    s.lineTo(-0.2, -0.18);
    s.lineTo(-0.34, -0.18);
    s.lineTo(-0.34, 0.0);
    s.bezierCurveTo(-0.46, 0.0, -0.58, -0.04, -0.62, 0.02);
  } else {
    // stubby rex
    s.moveTo(-0.5, -0.2);
    s.lineTo(-0.38, -0.2);
    s.lineTo(-0.34, 0.0);
    s.bezierCurveTo(-0.5, 0.06, -0.72, 0.0, -0.84, 0.06);
    s.bezierCurveTo(-0.7, 0.16, -0.46, 0.26, -0.26, 0.34);
    s.bezierCurveTo(-0.22, 0.5, -0.1, 0.62, 0.08, 0.64);
    s.bezierCurveTo(0.24, 0.66, 0.34, 0.6, 0.36, 0.52);
    s.lineTo(0.2, 0.46);
    s.bezierCurveTo(0.14, 0.4, 0.2, 0.36, 0.24, 0.32);
    s.bezierCurveTo(0.2, 0.2, 0.18, 0.06, 0.1, 0.0);
    s.lineTo(0.12, -0.2);
    s.lineTo(-0.02, -0.2);
    s.lineTo(-0.06, -0.02);
    s.bezierCurveTo(-0.2, -0.02, -0.3, -0.06, -0.38, -0.04);
    s.lineTo(-0.5, -0.2);
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 5,
    curveSegments: 18,
  });
  geo.center();
  return geo;
}

export function nuggetMaterial() {
  _crumb ??= noiseTexture(256, 21, 3);
  const crumb = _crumb.clone();
  crumb.repeat.set(3, 3);
  crumb.needsUpdate = true;
  return std('#d99035', { roughness: .82, bumpMap: crumb, bumpScale: .09, emissive: '#3a1c05', emissiveIntensity: .25 });
}

export function makeNugget(kind = 0): Animated {
  const g = new THREE.Group();
  g.add(mesh(nuggetGeometry(kind), nuggetMaterial()));
  return { object: g };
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
