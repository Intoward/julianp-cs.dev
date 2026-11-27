import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { checkerTexture, cloudTexture, makeScreen, whiteboardTexture, windowTexture, rng } from '../lib/textures';
import { makeLeafGeometry, makeNugget, makeOrange, makeRook } from '../lib/objects';
import { makeMech } from '../lib/mech';

export type SlotName = 'rook' | 'crewmate' | 'orange' | 'grass' | 'rocket' | 'nugget' | 'eth';

const std = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...o });

function mk(g: THREE.BufferGeometry, m: THREE.Material, cast = true) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = cast;
  x.receiveShadow = true;
  return x;
}
const rbox = (w: number, h: number, d: number, m: THREE.Material, r = 0.03) => mk(new RoundedBoxGeometry(w, h, d, 2, r), m);
const place = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
};

/**
 * Isometric cutaway bedroom. Floor top at y = 0, room spans x,z ∈ [-3, 3];
 * the two walls sit at x = -3 and z = -3 so an iso camera from +x+z looks in.
 */
export function buildRoom(opts: { venus?: THREE.Object3D | null }) {
  const room = new THREE.Group();
  room.name = 'room';
  const animated: ((t: number) => void)[] = [];
  const reveal: { o: THREE.Object3D; delay: number; base: THREE.Vector3 }[] = [];
  const addR = (o: THREE.Object3D, delay: number, parent: THREE.Object3D = room) => {
    parent.add(o);
    reveal.push({ o, delay, base: o.scale.clone() });
    return o;
  };

  /* ---------------- shell ---------------- */
  const shell = new THREE.Group();
  const floorMat = std('#6b4a35', { roughness: 0.55 });
  const wallMat = std('#e9dccb', { roughness: 0.92 });
  const trimMat = std('#d8c7b2', { roughness: 0.8 });
  const slabMat = std('#2a1f1a', { roughness: 0.9 });

  const floor = mk(new THREE.BoxGeometry(6, 0.08, 6), floorMat, false);
  floor.position.y = -0.04;
  shell.add(floor);
  // plank seams
  const seamMat = std('#4d3425', { roughness: 0.8 });
  for (let i = -2; i <= 2; i++) {
    const s = mk(new THREE.BoxGeometry(6, 0.002, 0.01), seamMat, false);
    s.position.set(0, 0.001, i * 1.0 + 0.5);
    shell.add(s);
  }
  const slab = mk(new THREE.BoxGeometry(6.3, 0.34, 6.3), slabMat, false);
  slab.position.set(-0.15, -0.25, -0.15);
  shell.add(slab);
  const wallB = mk(new THREE.BoxGeometry(6.3, 3.6, 0.3), wallMat, false);
  wallB.position.set(-0.15, 1.8, -3.15);
  shell.add(wallB);
  const wallL = mk(new THREE.BoxGeometry(0.3, 3.6, 6), wallMat, false);
  wallL.position.set(-3.15, 1.8, 0);
  shell.add(wallL);
  for (const [w, x, z, ry] of [[6, 0, -2.99, 0], [6, -2.99, 0, Math.PI / 2]] as const) {
    const base = mk(new THREE.BoxGeometry(w, 0.12, 0.03), trimMat, false);
    base.position.set(x, 0.06, z);
    base.rotation.y = ry;
    shell.add(base);
  }
  addR(shell, 0);

  /* ---------------- window (left wall, over the desk) ---------------- */
  const win = new THREE.Group();
  const glass = mk(new THREE.PlaneGeometry(1.3, 1.1), new THREE.MeshBasicMaterial({ map: windowTexture() }), false);
  glass.rotation.y = Math.PI / 2;
  win.add(glass);
  const fr = std('#f2ece3');
  // [z-size, y-size, y, z]: two stiles, two rails, one mullion
  for (const [w, h, y, z] of [[0.06, 1.22, 0, 0.68], [0.06, 1.22, 0, -0.68], [1.42, 0.06, 0.58, 0], [1.42, 0.06, -0.58, 0], [0.035, 1.1, 0, 0]] as const) {
    const b = mk(new THREE.BoxGeometry(0.06, h, w), fr, false);
    b.position.set(0.02, y, z);
    win.add(b);
  }
  const sill = mk(new THREE.BoxGeometry(0.2, 0.05, 1.5), fr, false);
  sill.position.set(0.08, -0.6, 0);
  win.add(sill);
  place(win, -2.99, 1.95, -1.65);
  addR(win, 0.08);

  /* ---------------- desk ---------------- */
  const wood = std('#3b2a20', { roughness: 0.5 });
  const desk = new THREE.Group();
  desk.add(place(rbox(0.85, 0.05, 2.0, wood, 0.02), 0, 0.76, 0));
  for (const z of [-0.92, 0.92]) desk.add(place(rbox(0.75, 0.74, 0.05, wood, 0.015), 0.02, 0.37, z));
  desk.add(place(rbox(0.7, 0.18, 0.5, std('#2e2119'), 0.015), 0.02, 0.62, -0.6));
  // monitor
  const screen = makeScreen();
  const mon = new THREE.Group();
  mon.add(place(rbox(0.05, 0.42, 0.68, std('#111214', { metalness: 0.4, roughness: 0.4 }), 0.015), 0, 0, 0));
  const disp = mk(new THREE.PlaneGeometry(0.64, 0.38), new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }), false);
  disp.rotation.y = Math.PI / 2;
  disp.position.x = 0.027;
  mon.add(disp);
  mon.add(place(rbox(0.04, 0.22, 0.04, std('#1a1b1e'), 0.01), -0.04, -0.27, 0));
  mon.add(place(rbox(0.22, 0.015, 0.2, std('#1a1b1e'), 0.006), -0.02, -0.38, 0));
  place(mon, -0.18, 1.17, 0);
  mon.rotation.y = 0;
  desk.add(mon);
  animated.push((t) => screen.update(t));
  const screenGlow = new THREE.PointLight('#8fb2ff', 1.2, 2.2, 2);
  screenGlow.position.set(0.25, 1.15, 0);
  desk.add(screenGlow);
  // keyboard + mouse
  desk.add(place(rbox(0.18, 0.02, 0.5, std('#1c1d22'), 0.006), 0.18, 0.795, 0));
  desk.add(place(rbox(0.1, 0.025, 0.06, std('#1c1d22'), 0.012), 0.2, 0.795, 0.42));
  // desk lamp
  const lampMat = std('#c9a26b', { metalness: 0.8, roughness: 0.3 });
  const lamp = new THREE.Group();
  lamp.add(place(mk(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 24), lampMat), 0, 0.015, 0));
  const arm = mk(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), lampMat);
  arm.position.set(0.06, 0.25, 0);
  arm.rotation.z = -0.3;
  lamp.add(arm);
  const shade = mk(new THREE.ConeGeometry(0.1, 0.14, 24, 1, true), std('#c9a26b', { metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }));
  shade.position.set(0.16, 0.5, 0);
  shade.rotation.z = 0.9;
  lamp.add(shade);
  const bulb = mk(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd59a' }), false);
  bulb.position.set(0.2, 0.46, 0);
  lamp.add(bulb);
  const lampLight = new THREE.PointLight('#ffb867', 2.4, 3.5, 1.6);
  lampLight.position.set(0.25, 0.4, 0);
  lampLight.castShadow = false;
  lamp.add(lampLight);
  place(lamp, -0.1, 0.785, -0.8);
  desk.add(lamp);
  // plate (dino nuggets land here)
  const plate = mk(new THREE.CylinderGeometry(0.17, 0.13, 0.02, 32), std('#f4f1ea', { roughness: 0.25 }));
  place(plate, 0.12, 0.795, 0.72);
  desk.add(plate);
  for (let i = 0; i < 4; i++) {
    const n = makeNugget(i % 2).object;
    n.scale.setScalar(0.11);
    n.rotation.set(-Math.PI / 2 + 0.1, 0, i * 1.7);
    n.position.set(0.12 + Math.cos(i * 1.9) * 0.07, 0.82 + i * 0.012, 0.72 + Math.sin(i * 1.9) * 0.07);
    addR(n, 0.6 + i * 0.03, desk);
  }
  place(desk, -2.55, 0, -1.6);
  addR(desk, 0.12);

  /* ---------------- chair ---------------- */
  const chair = new THREE.Group();
  const fabric = std('#7b2d2b', { roughness: 0.85 });
  chair.add(place(rbox(0.5, 0.08, 0.5, fabric, 0.03), 0, 0.46, 0));
  chair.add(place(rbox(0.07, 0.6, 0.48, fabric, 0.03), 0.24, 0.78, 0));
  chair.add(place(mk(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8), std('#222')), 0, 0.24, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = mk(new THREE.BoxGeometry(0.3, 0.03, 0.04), std('#222'));
    leg.position.set(Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15);
    leg.rotation.y = -a;
    chair.add(leg);
  }
  place(chair, -1.6, 0, -1.6);
  addR(chair, 0.18);
  const crewSlot = place(new THREE.Group(), -1.62, 0.2, -1.6, -Math.PI / 2);
  crewSlot.scale.setScalar(0.62);
  room.add(crewSlot);

  /* ---------------- bed ---------------- */
  const bed = new THREE.Group();
  bed.add(place(rbox(1.3, 0.3, 2.1, std('#3b2a20', { roughness: 0.6 }), 0.04), 0, 0.15, 0));
  bed.add(place(rbox(1.22, 0.2, 2.0, std('#efe6da', { roughness: 0.95 }), 0.08), 0, 0.4, 0));
  bed.add(place(rbox(1.24, 0.12, 1.3, std('#b75c4b', { roughness: 0.95 }), 0.06), 0, 0.53, 0.35));
  bed.add(place(rbox(0.5, 0.14, 0.34, std('#fbf6ee', { roughness: 1 }), 0.07), -0.3, 0.57, -0.75));
  bed.add(place(rbox(0.5, 0.14, 0.34, std('#fbf6ee', { roughness: 1 }), 0.07), 0.3, 0.57, -0.75));
  place(bed, -2.3, 0, 1.6);
  addR(bed, 0.22);

  /* ---------------- whiteboard (back wall) ---------------- */
  const wb = new THREE.Group();
  wb.add(mk(new THREE.PlaneGeometry(1.9, 1.19), std('#ffffff', { map: whiteboardTexture(), roughness: 0.35 }), false));
  const tray = mk(new THREE.BoxGeometry(1.6, 0.03, 0.08), std('#b9bcc4', { metalness: 0.6, roughness: 0.3 }), false);
  tray.position.set(0, -0.62, 0.04);
  wb.add(tray);
  place(wb, -1.05, 1.95, -2.985);
  addR(wb, 0.26);

  /* ---------------- shelf with the rocket + ether crystal ---------------- */
  const shelf = place(rbox(1.5, 0.05, 0.36, std('#3b2a20', { roughness: 0.5 }), 0.012), 0.95, 2.35, -2.8);
  addR(shelf, 0.3);
  const rocketSlot = place(new THREE.Group(), 0.5, 2.375, -2.8);
  rocketSlot.scale.setScalar(0.75);
  room.add(rocketSlot);
  const ethSlot = place(new THREE.Group(), 1.35, 2.62, -2.8);
  ethSlot.scale.setScalar(0.28);
  room.add(ethSlot);
  // a few books
  const bookCols = ['#2f4a6b', '#7b2d2b', '#c9a26b', '#2e5a43'];
  bookCols.forEach((c, i) => {
    const b = rbox(0.06, 0.26 - (i % 2) * 0.04, 0.22, std(c), 0.006);
    b.position.set(0.82 + i * 0.07, 2.375 + (0.13 - (i % 2) * 0.02), -2.8);
    addR(b, 0.34);
  });

  /* ---------------- mech display (back wall) ---------------- */
  const mechGroup = new THREE.Group();
  const plinth = rbox(0.9, 0.36, 0.6, std('#16171b', { roughness: 0.4, metalness: 0.3 }), 0.03);
  plinth.position.y = 0.18;
  mechGroup.add(plinth);
  const mech = makeMech();
  mech.object.scale.setScalar(0.52);
  mech.object.position.y = 0.36;
  mech.object.rotation.y = 0.25;
  mechGroup.add(mech.object);
  animated.push(mech.update);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.45, 0.8), toneMapped: false });
  const ring = mk(new THREE.TorusGeometry(0.58, 0.018, 12, 96), ringMat, false);
  ring.position.set(0, 0.98, -0.28);
  mechGroup.add(ring);
  const ringLight = new THREE.PointLight('#ffc07a', 1.6, 2.4, 1.8);
  ringLight.position.set(0, 1.0, 0.1);
  mechGroup.add(ringLight);
  place(mechGroup, 0.95, 0, -2.62);
  addR(mechGroup, 0.38);

  /* ---------------- Venus with a continuous light coil + clouds ---------------- */
  const statue = new THREE.Group();
  const ped = mk(new THREE.CylinderGeometry(0.42, 0.46, 0.4, 48), std('#f1ece4', { roughness: 0.35 }));
  ped.position.y = 0.2;
  statue.add(ped);
  const marble = new THREE.MeshPhysicalMaterial({ color: '#f3efe8', roughness: 0.42, clearcoat: 0.25, sheen: 0.4, sheenColor: new THREE.Color('#fff1dc') });
  if (opts.venus) {
    const v = opts.venus;
    v.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = marble;
        m.castShadow = m.receiveShadow = true;
      }
    });
    v.scale.setScalar(1.75);
    v.position.y = 0.4;
    statue.add(v);
  }
  // continuous helix of light wrapping the statue
  const turns = 4.2;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 400; i++) {
    const k = i / 400;
    const a = k * turns * Math.PI * 2;
    const r = 0.36 + Math.sin(k * Math.PI) * 0.05;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0.5 + k * 1.55 + Math.sin(a * 2) * 0.03, Math.sin(a) * r));
  }
  const coilMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.55, 1.15), toneMapped: false });
  const coil = mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.016, 8), coilMat, false);
  statue.add(coil);
  const coilLight = new THREE.PointLight('#fff0d2', 1.3, 2.4, 1.6);
  coilLight.position.y = 1.4;
  statue.add(coilLight);
  // clouds hugging the statue
  const cloudMats = [cloudTexture(3, '#ffffff'), cloudTexture(8, '#fff3ea'), cloudTexture(13, '#f7f0ff')];
  const clouds: THREE.Sprite[] = [];
  const cr = rng(9);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudMats[i % 3], transparent: true, depthWrite: false, opacity: 0.62, color: '#f3ebe2' }));
    const a = (i / 5) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.42, 0.4 + cr() * 0.3 + (i % 3) * 0.3, Math.sin(a) * 0.42);
    s.scale.setScalar(0.5 + cr() * 0.3);
    s.userData.a = a;
    s.userData.y = s.position.y;
    statue.add(s);
    clouds.push(s);
  }
  animated.push((t) => {
    clouds.forEach((s, i) => {
      const a = s.userData.a + t * 0.08;
      s.position.x = Math.cos(a) * 0.44;
      s.position.z = Math.sin(a) * 0.44;
      s.position.y = s.userData.y + Math.sin(t * 0.5 + i) * 0.04;
    });
    coilMat.color.setRGB(1.9, 1.55, 1.15).multiplyScalar(0.92 + Math.sin(t * 1.2) * 0.08);
  });
  place(statue, 2.25, 0, -2.25);
  addR(statue, 0.42);

  /* ---------------- chess table (the giant rook lands here) ---------------- */
  const chess = new THREE.Group();
  const rug = mk(new THREE.CylinderGeometry(1.2, 1.2, 0.01, 64), std('#b4875a', { roughness: 1 }), false);
  rug.position.y = 0.006;
  chess.add(rug);
  const rugIn = mk(new THREE.CylinderGeometry(0.95, 0.95, 0.012, 64), std('#8a4b3a', { roughness: 1 }), false);
  rugIn.position.y = 0.008;
  chess.add(rugIn);
  chess.add(place(mk(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 48), wood), 0, 0.5, 0));
  chess.add(place(mk(new THREE.CylinderGeometry(0.04, 0.06, 0.48, 12), wood), 0, 0.25, 0));
  chess.add(place(mk(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 32), wood), 0, 0.015, 0));
  const board = mk(new THREE.BoxGeometry(0.48, 0.025, 0.48), [
    wood, wood, std('#ffffff', { map: checkerTexture(), roughness: 0.4 }), wood, wood, wood,
  ] as unknown as THREE.Material);
  board.position.y = 0.535;
  board.rotation.y = 0.3;
  chess.add(board);
  const sq = 0.48 / 8;
  const pieceMat = (white: boolean) => new THREE.MeshPhysicalMaterial({ color: white ? '#f4f1ea' : '#1b1b1f', roughness: 0.3, clearcoat: 0.6 });
  const pawnPts = [[0, 0], [0.4, 0], [0.4, 0.1], [0.28, 0.2], [0.16, 0.5], [0.24, 0.56], [0.1, 0.62], [0.2, 0.78], [0.14, 0.92], [0, 0.96]].map(([r, y]) => new THREE.Vector2(r, y));
  const pawnGeo = new THREE.LatheGeometry(pawnPts, 20);
  const pieces: [number, number, boolean][] = [[1, 1, true], [2, 2, true], [5, 1, true], [4, 3, false], [6, 6, false], [3, 6, false], [2, 5, false]];
  const boardGroup = new THREE.Group();
  boardGroup.position.y = 0.548;
  boardGroup.rotation.y = 0.3;
  for (const [cx, cz, w] of pieces) {
    const p = mk(pawnGeo, pieceMat(w));
    p.scale.setScalar(0.06);
    p.position.set((cx - 3.5) * sq, 0, (cz - 3.5) * sq);
    boardGroup.add(p);
  }
  const blackRook = makeRook('#1b1b1f').object;
  blackRook.scale.setScalar(0.07);
  blackRook.position.set((7 - 3.5) * sq, 0, (7 - 3.5) * sq);
  boardGroup.add(blackRook);
  chess.add(boardGroup);
  const rookSlot = new THREE.Group();
  rookSlot.position.set((0 - 3.5) * sq, 0, (0 - 3.5) * sq);
  rookSlot.scale.setScalar(0.07);
  boardGroup.add(rookSlot);
  // stools
  for (const s of [-1, 1]) {
    const st = mk(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 24), std('#c9a26b', { roughness: 0.6 }));
    st.position.set(s * 0.65, 0.18, 0.1 * s);
    chess.add(st);
  }
  place(chess, 0.55, 0, 0.25);
  addR(chess, 0.48);

  /* ---------------- baby orange tree ---------------- */
  const tree = new THREE.Group();
  tree.add(place(mk(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 32), std('#b5674a', { roughness: 0.8 })), 0, 0.18, 0));
  tree.add(place(mk(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 32), std('#3a2a1f', { roughness: 1 })), 0, 0.35, 0));
  const bark = std('#5b4330', { roughness: 0.9 });
  const trunk = mk(new THREE.CylinderGeometry(0.025, 0.04, 0.7, 8), bark);
  trunk.position.y = 0.7;
  tree.add(trunk);
  const leafMat = new THREE.MeshPhysicalMaterial({ color: '#2f7a2c', roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide });
  const leafGeo = makeLeafGeometry(0.16, 0.06);
  const lr = rng(31);
  const canopy = new THREE.Group();
  canopy.position.y = 1.15;
  for (let i = 0; i < 140; i++) {
    const l = mk(leafGeo, leafMat, true);
    const u = lr() * Math.PI * 2;
    const v = Math.acos(2 * lr() - 1);
    const rad = 0.28 + lr() * 0.1;
    l.position.set(Math.sin(v) * Math.cos(u) * rad, Math.cos(v) * rad * 0.8, Math.sin(v) * Math.sin(u) * rad);
    l.lookAt(l.position.clone().multiplyScalar(3));
    l.rotateX(-Math.PI / 2 + (lr() - 0.5));
    canopy.add(l);
  }
  for (let i = 0; i < 3; i++) {
    const o = makeOrange(false).object;
    o.scale.setScalar(0.09);
    const a = i * 2.1 + 0.4;
    o.position.set(Math.cos(a) * 0.3, -0.12 - i * 0.05, Math.sin(a) * 0.3);
    canopy.add(o);
  }
  tree.add(canopy);
  animated.push((t) => {
    canopy.rotation.z = Math.sin(t * 0.6) * 0.02;
    canopy.rotation.x = Math.sin(t * 0.45 + 1) * 0.015;
  });
  const orangeSlot = new THREE.Group();
  orangeSlot.position.set(0.22, -0.2, 0.2);
  orangeSlot.scale.setScalar(0.11);
  canopy.add(orangeSlot);
  place(tree, 2.35, 0, -0.55);
  addR(tree, 0.54);

  /* ---------------- grass block + floor lamp ---------------- */
  const grassSlot = place(new THREE.Group(), 2.15, 0, 1.55, 0.4);
  grassSlot.scale.setScalar(0.5);
  room.add(grassSlot);

  const floorLamp = new THREE.Group();
  floorLamp.add(place(mk(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 24), lampMat), 0, 0.015, 0));
  floorLamp.add(place(mk(new THREE.CylinderGeometry(0.012, 0.012, 1.7, 8), lampMat), 0, 0.85, 0));
  const fshade = mk(new THREE.CylinderGeometry(0.16, 0.24, 0.3, 32, 1, true), std('#f3e3c7', { side: THREE.DoubleSide, emissive: '#ffcf8a', emissiveIntensity: 0.45, roughness: 1 }), false);
  fshade.position.y = 1.72;
  floorLamp.add(fshade);
  const flLight = new THREE.PointLight('#ffbf72', 2.2, 4.5, 1.5);
  flLight.position.y = 1.6;
  floorLamp.add(flLight);
  place(floorLamp, -2.55, 0, 0.1);
  addR(floorLamp, 0.6);

  // fairy lights along the top of the back wall
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }), 28);
  const tmp = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const k = i / 27;
    tmp.position.set(-2.9 + k * 5.8, 3.3 - Math.sin(k * Math.PI * 4) ** 2 * 0.12, -2.95);
    tmp.updateMatrix();
    bulbs.setMatrixAt(i, tmp.matrix);
  }
  addR(bulbs, 0.66);

  /* ---------------- room-wide light ---------------- */
  const hemi = new THREE.HemisphereLight('#ffe3c4', '#2a1a14', 0.55);
  room.add(hemi);
  const key = new THREE.DirectionalLight('#ffd7a8', 1.6);
  key.position.set(4, 7, 5);
  key.target.position.set(0, 0, -1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 20;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  room.add(key, key.target);
  const lights = [hemi, key, lampLight, ringLight, coilLight, flLight, screenGlow];
  const lightBase = lights.map((l) => l.intensity);

  const slots: Record<SlotName, THREE.Object3D> = {
    rook: rookSlot,
    crewmate: crewSlot,
    orange: orangeSlot,
    grass: grassSlot,
    rocket: rocketSlot,
    nugget: (() => {
      const s = place(new THREE.Group(), 0.12, 0.86, 0.66);
      s.scale.setScalar(0.12);
      s.rotation.set(-Math.PI / 2 + 0.15, 0, 0.6);
      desk.add(s);
      return s;
    })(),
    eth: ethSlot,
  };

  const easeBack = (x: number) => {
    const c1 = 1.4;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  return {
    group: room,
    slots,
    /** 0 → nothing, 1 → fully assembled room */
    reveal(k: number) {
      for (const r of reveal) {
        const x = THREE.MathUtils.clamp((k - r.delay) / 0.3, 0, 1);
        const s = x <= 0 ? 0.0001 : easeBack(x);
        r.o.scale.copy(r.base).multiplyScalar(s);
        r.o.visible = x > 0;
      }
      lights.forEach((l, i) => (l.intensity = lightBase[i] * THREE.MathUtils.smoothstep(k, 0.2, 0.9)));
    },
    update(t: number) {
      for (const f of animated) f(t);
    },
  };
}
