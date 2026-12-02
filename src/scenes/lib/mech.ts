import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * An original, angular mech in black / gunmetal with amber sensor eyes.
 * Built entirely from primitives — no licensed designs. ~2 units tall, feet at y = 0.
 */
export function makeMech() {
  const root = new THREE.Group();
  const armor = new THREE.MeshStandardMaterial({ color: '#2b2e35', metalness: 0.72, roughness: 0.32 });
  const plate = new THREE.MeshStandardMaterial({ color: '#4a4f59', metalness: 0.65, roughness: 0.28 });
  const frame = new THREE.MeshStandardMaterial({ color: '#121317', metalness: 0.5, roughness: 0.55 });
  const trim = new THREE.MeshStandardMaterial({ color: '#8a6a3e', metalness: 0.9, roughness: 0.25 });
  const eye = new THREE.MeshBasicMaterial({ color: '#ffb347' });

  const box = (w: number, h: number, d: number, m: THREE.Material, r = 0.02) => {
    const x = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m);
    x.castShadow = x.receiveShadow = true;
    return x;
  };
  /** an angular armor wedge: a box with its top face skewed */
  const wedge = (w: number, h: number, d: number, m: THREE.Material, skew = 0.3) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * (1 - skew)), p.setZ(i, p.getZ(i) * (1 - skew * 0.5));
    g.computeVertexNormals();
    const x = new THREE.Mesh(g, m);
    x.castShadow = x.receiveShadow = true;
    return x;
  };
  const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    return o;
  };

  /* ---- legs ---- */
  const legs: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = at(new THREE.Group(), s * 0.17, 1.02, 0, 0, 0, s * 0.06);
    hip.add(at(box(0.16, 0.16, 0.18, frame), 0, -0.02, 0));
    const thigh = at(box(0.17, 0.38, 0.2, armor, 0.03), 0, -0.24, 0);
    hip.add(thigh);
    hip.add(at(box(0.19, 0.12, 0.22, plate), 0, -0.1, 0.01));
    const knee = at(new THREE.Group(), 0, -0.45, 0, 0.12, 0, 0);
    hip.add(knee);
    knee.add(at(wedge(0.15, 0.16, 0.08, plate, 0.4), 0, 0.02, 0.12, -0.3));
    const shin = at(box(0.2, 0.44, 0.24, armor, 0.03), 0, -0.24, -0.01);
    knee.add(shin);
    knee.add(at(wedge(0.22, 0.3, 0.06, plate, 0.25), 0, -0.2, 0.13, 0.08));
    knee.add(at(box(0.12, 0.06, 0.2, frame), s * 0.11, -0.3, -0.02));
    const ankle = at(new THREE.Group(), 0, -0.48, 0, -0.12, 0, 0);
    knee.add(ankle);
    ankle.add(at(wedge(0.2, 0.1, 0.38, armor, 0.35), 0, -0.02, 0.04));
    ankle.add(at(box(0.18, 0.04, 0.4, frame), 0, -0.07, 0.04));
    root.add(hip);
    legs.push(hip);
    knees.push(knee);
  }

  /* ---- waist + skirt ---- */
  root.add(at(box(0.3, 0.14, 0.22, frame), 0, 1.08, 0));
  root.add(at(wedge(0.18, 0.22, 0.06, plate, 0.45), 0, 0.98, 0.13, 0.15));
  for (const s of [-1, 1]) {
    root.add(at(wedge(0.16, 0.3, 0.05, armor, 0.2), s * 0.2, 0.96, 0.1, 0.2, 0, s * 0.12));
    root.add(at(box(0.05, 0.32, 0.24, armor), s * 0.3, 0.96, 0, 0, 0, s * 0.12));
  }

  /* ---- torso ---- */
  const torso = at(new THREE.Group(), 0, 1.2, 0);
  root.add(torso);
  torso.add(at(box(0.3, 0.22, 0.24, frame), 0, 0.05, 0));
  torso.add(at(wedge(0.46, 0.26, 0.3, armor, -0.25), 0, 0.27, 0.01)); // chest flares outward
  torso.add(at(box(0.16, 0.1, 0.04, plate), -0.11, 0.3, 0.16, 0, 0.25));
  torso.add(at(box(0.16, 0.1, 0.04, plate), 0.11, 0.3, 0.16, 0, -0.25));
  for (let i = 0; i < 3; i++) torso.add(at(box(0.12, 0.012, 0.02, frame), 0, 0.2 - i * 0.025, 0.16)); // vents
  torso.add(at(box(0.06, 0.06, 0.03, eye), 0, 0.42, 0.13)); // core light
  // backpack + wing binders
  torso.add(at(box(0.3, 0.3, 0.16, frame), 0, 0.28, -0.2));
  for (const s of [-1, 1]) {
    const wing = at(new THREE.Group(), s * 0.14, 0.36, -0.26, -0.3, s * 0.35, s * 0.55);
    wing.add(at(wedge(0.08, 0.7, 0.04, armor, 0.7), 0, 0.35, 0));
    wing.add(at(wedge(0.06, 0.55, 0.03, plate, 0.7), s * 0.07, 0.24, -0.02, 0, 0, -s * 0.12));
    wing.add(at(box(0.012, 0.6, 0.045, trim), -s * 0.03, 0.32, 0));
    torso.add(wing);
  }

  /* ---- head ---- */
  const head = at(new THREE.Group(), 0, 0.52, 0.02);
  torso.add(head);
  head.add(at(box(0.08, 0.06, 0.08, frame), 0, -0.03, 0));
  head.add(at(box(0.13, 0.11, 0.13, armor, 0.025), 0, 0.05, 0));
  head.add(at(wedge(0.1, 0.05, 0.05, plate, 0.4), 0, 0.0, 0.07, -0.3)); // faceplate / chin
  for (const s of [-1, 1]) head.add(at(box(0.04, 0.012, 0.02, eye, 0.004), s * 0.028, 0.06, 0.065, 0, 0, -s * 0.18));
  // V-fin crest
  for (const s of [-1, 1]) head.add(at(wedge(0.022, 0.26, 0.012, trim, 0.8), s * 0.07, 0.2, 0.06, 0, 0, -s * 0.85));
  head.add(at(box(0.03, 0.03, 0.02, eye, 0.008), 0, 0.12, 0.07));

  /* ---- arms ---- */
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const shoulder = at(new THREE.Group(), s * 0.3, 0.38, 0, 0, 0, s * 0.1);
    torso.add(shoulder);
    shoulder.add(at(wedge(0.2, 0.18, 0.24, armor, 0.35), s * 0.05, 0.04, 0, 0, 0, s * -0.25));
    shoulder.add(at(box(0.2, 0.04, 0.26, plate), s * 0.06, 0.13, 0, 0, 0, s * -0.3));
    const upper = at(box(0.11, 0.26, 0.12, frame), s * 0.04, -0.16, 0);
    shoulder.add(upper);
    const elbow = at(new THREE.Group(), s * 0.04, -0.3, 0, -0.35, 0, 0);
    shoulder.add(elbow);
    elbow.add(at(box(0.14, 0.3, 0.15, armor, 0.03), 0, -0.15, 0));
    elbow.add(at(wedge(0.06, 0.26, 0.17, plate, 0.3), s * 0.08, -0.15, 0));
    elbow.add(at(box(0.09, 0.09, 0.1, frame), 0, -0.34, 0.01));
    arms.push(shoulder);
    elbows.push(elbow);
  }

  /* ---- extra detail: trim, panel lines, thrusters, shield, sensors ---- */
  const accent = new THREE.MeshStandardMaterial({ color: '#b8402f', metalness: 0.4, roughness: 0.4 });
  const nozzle = new THREE.MeshStandardMaterial({ color: '#3a3d44', metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
  const glow = new THREE.MeshBasicMaterial({ color: '#ffb347' });
  // knee caps with a gold trim line, shin panel lines, toe caps
  knees.forEach((k, i) => {
    const s = i ? 1 : -1;
    k.add(at(box(0.1, 0.018, 0.02, trim, 0.006), 0, 0.05, 0.16, -0.3));
    for (let j = 0; j < 2; j++) k.add(at(box(0.012, 0.18, 0.012, frame, 0.004), (j ? 1 : -1) * 0.05, -0.2, 0.163, 0.08));
    k.add(at(box(0.05, 0.05, 0.02, accent, 0.01), s * 0.09, -0.08, 0.12));
  });
  // hip armour accents and a belt buckle
  for (const s of [-1, 1]) root.add(at(box(0.012, 0.22, 0.03, trim, 0.004), s * 0.31, 0.96, 0.06, 0, 0, s * 0.12));
  root.add(at(box(0.08, 0.05, 0.03, trim, 0.01), 0, 1.09, 0.12));
  // chest: collar plates + intake grilles
  torso.add(at(wedge(0.22, 0.06, 0.12, plate, 0.3), 0, 0.42, 0.06));
  for (const s of [-1, 1]) {
    torso.add(at(box(0.08, 0.06, 0.02, frame, 0.006), s * 0.13, 0.22, 0.165));
    for (let j = 0; j < 3; j++) torso.add(at(box(0.06, 0.006, 0.01, eye, 0.002), s * 0.13, 0.205 + j * 0.016, 0.177));
  }
  // backpack thrusters with a faint glow, plus two side fins
  for (const s of [-1, 1]) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.1, 16, 1, true), nozzle);
    at(bell, s * 0.08, 0.1, -0.24);
    bell.castShadow = true;
    torso.add(bell);
    const flame = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), glow);
    at(flame, s * 0.08, 0.05, -0.24, Math.PI / 2);
    torso.add(flame);
    torso.add(at(wedge(0.03, 0.18, 0.12, armor, 0.5), s * 0.17, 0.3, -0.24, 0, 0, s * 0.3));
  }
  // shoulder stripes
  arms.forEach((sh, i) => {
    const s = i ? 1 : -1;
    sh.add(at(box(0.2, 0.012, 0.03, accent, 0.004), s * 0.06, 0.155, 0.1, 0, 0, s * -0.3));
    sh.add(at(box(0.03, 0.05, 0.03, frame, 0.008), s * 0.12, 0.2, 0, 0, 0, s * -0.3)); // vernier
  });
  // shield on the left forearm
  const shield = new THREE.Group();
  shield.add(at(wedge(0.05, 0.46, 0.24, armor, 0.35), 0, 0, 0, Math.PI));
  shield.add(at(box(0.012, 0.38, 0.03, trim, 0.004), -0.028, 0.02, 0));
  shield.add(at(box(0.014, 0.08, 0.08, accent, 0.01), -0.03, 0.1, 0));
  at(shield, -0.11, -0.16, 0.02, 0, 0, 0.05);
  elbows[0].add(shield);
  // head: side sensors, an antenna and cheek vents
  for (const s of [-1, 1]) {
    head.add(at(box(0.03, 0.05, 0.06, plate, 0.01), s * 0.08, 0.05, 0));
    head.add(at(box(0.012, 0.02, 0.012, eye, 0.003), s * 0.096, 0.05, 0.02));
    head.add(at(box(0.03, 0.008, 0.01, frame, 0.002), s * 0.03, 0.0, 0.09));
  }
  head.add(at(box(0.008, 0.12, 0.008, trim, 0.003), -0.05, 0.15, -0.03, 0, 0, 0.2));

  /* ---- katana-style blade in the right hand, held low ---- */
  const blade = new THREE.Group();
  blade.add(at(box(0.025, 0.16, 0.03, frame), 0, 0, 0));
  blade.add(at(box(0.07, 0.012, 0.05, trim), 0, 0.085, 0));
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.95, 0.045),
    new THREE.MeshStandardMaterial({ color: '#d8dde6', metalness: 1, roughness: 0.12 }),
  );
  edge.position.y = 0.56;
  edge.castShadow = true;
  blade.add(edge);
  blade.position.set(0, -0.36, 0.05);
  blade.rotation.set(1.1, 0, 0.15);
  (arms[1].children.find((c) => c instanceof THREE.Group) as THREE.Group).add(blade);

  // contrapposto stance
  legs[0].rotation.x = 0.12;
  legs[1].rotation.x = -0.1;
  torso.rotation.y = -0.12;
  head.rotation.set(0.08, 0.22, 0);
  arms[0].rotation.set(0.25, 0, 0.18);
  arms[1].rotation.set(-0.15, 0, -0.22);

  return {
    object: root,
    update(t: number) {
      // idle breathing + sensor flicker
      torso.position.y = 1.2 + Math.sin(t * 1.6) * 0.004;
      head.rotation.y = 0.22 + Math.sin(t * 0.37) * 0.05;
      eye.color.setHSL(0.09, 1, 0.6 + Math.sin(t * 3.1) * 0.05);
    },
  };
}
