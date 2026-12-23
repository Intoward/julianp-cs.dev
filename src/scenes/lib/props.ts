import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, rugTexture } from './textures';

/* Furniture + small props for the hero bedroom. All built from primitives, ~1 unit = 1 m. */

const std = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...o });
const phys = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, metalness: 0, ...o });

function mk(g: THREE.BufferGeometry, m: THREE.Material, cast = true) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = cast;
  x.receiveShadow = true;
  return x;
}
const rbox = (w: number, h: number, d: number, m: THREE.Material, r = 0.01) =>
  mk(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m);
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
};

/* ============================== quilted bed ============================== */
export function makeBed() {
  const bed = new THREE.Group();
  const oak = std('#955739', { roughness: .55 });
  const linen = std('#fff2de', { roughness: 1 });
  const velvet = std('#ac7083', { roughness: .9 });
  const trim = std('#d79985');
  for (const x of [-.55, .55]) {
    for (const z of [-.89, .89]) {
      bed.add(at(mk(new THREE.CylinderGeometry(.058, .043, .19, 12), oak), x, .095, z));
    }
  }
  bed.add(at(rbox(1.34, .16, 2.13, oak, .04), 0, .215, 0));
  bed.add(at(rbox(1.36, .055, 2.15, trim, .02), 0, .295, 0));
  bed.add(at(rbox(1.26, .22, 2.04, linen, .075), 0, .422, 0));
  // Padded channels, taller in the middle.
  for (let i = -3; i <= 3; i++) {
    const h = .77 - i * i * .013;
    bed.add(at(rbox(.2, h, .16, velvet, .078), i * .195, .22 + h / 2, -1.02));
  }

  // A quilt and a folded runner share the mattress profile. Bend over each
  // edge instead of stretching the top surface down the side of a box.
  const drape = (runner: boolean) => {
    const g = new THREE.PlaneGeometry(1, 1, 80, runner ? 24 : 72);
    const { position, uv } = g.attributes;
    const colors = new Float32Array(position.count * 3);
    const coral = new THREE.Color('#d86b62');
    const lilac = new THREE.Color('#9880d3');
    const cream = new THREE.Color('#ffdebd');
    const tint = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i) * 2 - 1, v = 1 - uv.getY(i);
      const side = Math.max(0, (Math.abs(u) - .8) * 5);
      const foot = runner ? 0 : Math.max(0, (v - 8 / 9) * 9);
      const x = THREE.MathUtils.clamp(u, -.8, .8) * .738 + Math.sign(u) * (.086 + (runner ? .038 : 0)) * Math.sin(side * 1.68);
      const z = runner ? .45 + v * .43 + .017 * Math.sin(5 * u) : -.46 + Math.min(8 / 9, v) * 1.61 + .101 * Math.sin(foot * 1.65);
      const stitch = Math.abs(Math.sin(u * Math.PI * 2.5) * Math.sin((z + .46) * 8.8));
      const puff = runner ? .069 + .006 * Math.cos(20 * v) : .049 * Math.sqrt(stitch);
      const hem = runner ? 0 : .034 * Math.exp(-((v - .075) ** 2) * 650);
      const y = .577 + puff + hem - .28 * Math.max(side, foot) ** 1.6
        + .01 * Math.sin(17 * x + 3 * z) + .007 * Math.cos(13 * z - x * 5);
      position.setXYZ(i, x, y, z);
      const stripe = v < .09 || v > .91 || Math.abs(v - .21) < .02 || Math.abs(v - .79) < .02;
      if (runner) tint.copy(stripe ? cream : lilac);
      else tint.copy(v < .135 ? cream : coral).multiplyScalar(.76 + .24 * Math.sqrt(stitch));
      tint.toArray(colors, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    bed.add(mk(g, std('#ffffff', { side: THREE.DoubleSide, vertexColors: true, roughness: 1 })));
  };
  drape(false);
  drape(true);

  const pillow = new THREE.SphereGeometry(1, 40, 24);
  const p = pillow.attributes.position;
  const round = (x: number) => Math.sign(x) * Math.abs(x) ** .59;
  for (let i = 0; i < p.count; i++) {
    const x = round(p.getX(i)), z = round(p.getZ(i));
    p.setXYZ(i, x * .285, .118 * round(p.getY(i)) + .028 * (x * z) ** 2, z * .202);
  }
  pillow.computeVertexNormals();
  for (const s of [-1, 1]) bed.add(at(mk(pillow, linen), s * .3, .665, -.731, .54, s * .09, s * .04));
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, r = i % 2 ? .076 : .143;
    if (i === 0) star.moveTo(0, r);
    else star.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  star.closePath();
  const cushion = new THREE.ExtrudeGeometry(star, { depth: .045, bevelSize: .031, bevelThickness: .047, bevelSegments: 5 });
  bed.add(at(mk(cushion, std('#ffbd4f')), .04, .738, -.555, -.45, .12, -.13));
  return bed;
}

/* ============================== scalloped checker rug ============================== */
export function makeRug() {
  const outline = new THREE.Shape();
  for (let i = 0; i < 240; i++) {
    const a = Math.PI * 2 * i / 240;
    const r = 1.26 + .078 * Math.cos(12 * a);
    if (!i) outline.moveTo(r, 0);
    else outline.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  outline.closePath();
  const geo = new THREE.ExtrudeGeometry(outline, { depth: .014, bevelEnabled: false });
  const rug = mk(geo, std('#ffffff', { map: rugTexture(), roughness: 1 }), false);
  return at(rug, 0, .003, 0, -Math.PI / 2);
}

/* ============================== white glass gaming tower ============================== */
export function makeGamingPC() {
  const object = new THREE.Group();
  const shell = std('#f6f8ff', { roughness: .35, metalness: .12 });
  const dark = std('#292a46', { roughness: .45 });
  const led = new THREE.MeshBasicMaterial({ color: '#75f9ff' });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
    object.add(at(rbox(w, h, d, m), x, y, z));
  box(.295, .58, .49, shell, 0, .315, 0);
  for (const z of [-.192, .192]) box(.26, .038, .052, dark, 0, .019, z);
  box(.25, .526, .012, dark, 0, .316, .246);
  box(.014, .418, .42, dark, .147, .344, -.005);
  for (let i = 0; i < 7; i++) box(.19, .004, .012, dark, 0, .606, i * .035 - .146);
  // Graphics card, illuminated memory, power strip and tinted side window.
  box(.03, .061, .32, shell, .16, .221, -.024);
  box(.008, .012, .255, led, .177, .225, -.035);
  for (const z of [.07, .112]) box(.022, .17, .018, led, .163, .4, z);
  box(.009, .012, .395, led, .149, .091, 0);
  box(.005, .417, .42, phys('#b5d5ff', { transparent: true, opacity: .135, depthWrite: false, roughness: .12 }), .185, .344, -.005);

  // All fan rotors share one clock and one draw material.
  const fans = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 p; void main(){
      p = uv * 2. - 1.;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
    fragmentShader: `varying vec2 p; uniform float time; void main(){
      float r = length(p), a = atan(p.y, p.x + .0001);
      vec3 rgb = .53 + .48 * cos(a + time + vec3(0., 2.094, 4.189));
      float blade = .5 + .5 * sin(7. * (a + .75*r - time*2.));
      float ring = smoothstep(.66, .79, r) * (1. - smoothstep(.91, .97, r));
      vec3 color = rgb*rgb * (ring*2.1 + .37*blade) + .044;
      gl_FragColor = vec4(mix(vec3(.94), color, smoothstep(.17,.28,r)), 1.);
    }`,
  });
  const disc = new THREE.CircleGeometry(.109, 36);
  for (const y of [.19, .442]) object.add(at(mk(disc, fans, false), 0, y, .254));
  const cooler = at(mk(disc, fans, false), .165, .406, -.073, 0, Math.PI / 2);
  cooler.scale.setScalar(.79);
  object.add(cooler);
  return {
    object,
    update(t: number) {
      fans.uniforms.time.value = t;
      led.color.setHSL(.65 + .18 * Math.sin(.8 * t), .94, .7).multiplyScalar(1.65);
    },
  };
}

/* ============================== cube bookshelf ============================== */
export const CUBE = 0.335; // inner cubby size
const OUTER = 0.038;
const INNER = 0.016;
const DEPTH = 0.39;

/**
 * Open cube storage unit (`cols` × `rows` cubbies), white. Origin at the floor,
 * centred, with the back at z = -DEPTH/2. Returns each cubby's floor centre.
 */
export function makeCubeShelf(cols: number, rows: number) {
  const g = new THREE.Group();
  const white = std('#f3f1ec', { roughness: 0.45 });
  const back = std('#e6e2da', { roughness: 0.8 });
  const W = OUTER * 2 + cols * CUBE + (cols - 1) * INNER;
  const H = OUTER * 2 + rows * CUBE + (rows - 1) * INNER;
  // carcass
  g.add(at(rbox(W, OUTER, DEPTH, white, 0.004), 0, OUTER / 2, 0));
  g.add(at(rbox(W, OUTER, DEPTH, white, 0.004), 0, H - OUTER / 2, 0));
  for (const s of [-1, 1]) g.add(at(rbox(OUTER, H, DEPTH, white, 0.004), s * (W / 2 - OUTER / 2), H / 2, 0));
  // dividers
  for (let c = 1; c < cols; c++) {
    const x = -W / 2 + OUTER + c * CUBE + (c - 0.5) * INNER;
    g.add(at(rbox(INNER, H - OUTER * 2, DEPTH - 0.004, white, 0.003), x, H / 2, 0));
  }
  for (let r = 1; r < rows; r++) {
    const y = OUTER + r * CUBE + (r - 0.5) * INNER;
    g.add(at(rbox(W - OUTER * 2, INNER, DEPTH - 0.004, white, 0.003), 0, y, 0));
  }
  g.add(at(mk(new THREE.BoxGeometry(W - 0.01, H - 0.01, 0.008), back, false), 0, H / 2, -DEPTH / 2 + 0.004));

  const cells: THREE.Vector3[][] = [];
  for (let r = 0; r < rows; r++) {
    cells.push([]);
    for (let c = 0; c < cols; c++)
      cells[r].push(new THREE.Vector3(-W / 2 + OUTER + c * (CUBE + INNER) + CUBE / 2, OUTER + r * (CUBE + INNER), 0.01));
  }
  return { object: g, cells, width: W, height: H, depth: DEPTH };
}

/** A cubby's worth of books: a leaning row, sometimes with a short stack lying flat. */
export function makeBooks(seed: number) {
  const r = rng(seed);
  const g = new THREE.Group();
  const palette = ['#2f4a6b', '#7b2d2b', '#c9a26b', '#2e5a43', '#e7dcc8', '#3b3f52', '#a8552f', '#556b8a', '#1f1f24', '#8c6f9e', '#d7b04a'];
  const gold = std('#d9b45a', { metalness: 0.6, roughness: 0.35 });
  const book = (w: number, h: number, d: number) => {
    const b = new THREE.Group();
    b.add(rbox(w, h, d, std(palette[Math.floor(r() * palette.length)], { roughness: 0.75 }), 0.004));
    if (r() < 0.6) for (const y of [h * 0.32, -h * 0.3]) b.add(at(mk(new THREE.BoxGeometry(w * 1.01, 0.006, 0.002), gold, false), 0, y, d / 2 + 0.001));
    return b;
  };
  const left = -CUBE / 2 + 0.012;
  let x = left;
  const stack = r() < 0.5;
  // leave room at the right end for either a flat stack or one leaning book
  const limit = CUBE / 2 - (stack ? 0.13 : 0.12);
  while (x < limit) {
    const w = 0.022 + r() * 0.03;
    const h = 0.2 + r() * 0.1;
    const d = 0.2 + r() * 0.06;
    if (x + w > limit) break;
    g.add(at(book(w, h, d), x + w / 2, h / 2, -0.04 + (r() - 0.5) * 0.02));
    x += w + 0.002;
  }
  if (stack) {
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const h = 0.025 + r() * 0.02;
      const b = book(0.1 + r() * 0.03, h, 0.17 + r() * 0.04);
      at(b, CUBE / 2 - 0.075, y + h / 2, -0.03, 0, (r() - 0.5) * 0.3, 0);
      b.rotation.z = 0;
      g.add(b);
      y += h;
    }
  } else {
    // the last book leans back onto the row: top edge against the neighbour at x,
    // bottom-left corner on the cubby floor
    const h = 0.24;
    const w = 0.03;
    const a = 0.35;
    const lean = book(w, h, 0.21);
    lean.rotation.z = a;
    lean.position.set(x + (h / 2) * Math.sin(a) + w / 2, (h / 2) * Math.cos(a) + (w / 2) * Math.sin(a), -0.04);
    g.add(lean);
  }
  return g;
}

/* ============================== headphones on a stand ============================== */
export function makeHeadphoneStand() {
  const g = new THREE.Group();
  const black = std('#141417', { roughness: 0.45, metalness: 0.2 });
  const soft = std('#202024', { roughness: 0.95 });
  const silver = std('#b9bcc4', { metalness: 0.9, roughness: 0.25 });
  const wood = std('#5c4030', { roughness: 0.5 });
  // stand
  g.add(at(mk(new THREE.CylinderGeometry(0.06, 0.065, 0.014, 32), wood), 0, 0.007, 0));
  g.add(at(mk(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 12), silver), 0, 0.114, 0));
  g.add(at(mk(new THREE.TorusGeometry(0.03, 0.007, 8, 20, Math.PI), wood), 0, 0.2, 0));
  // headphones draped over the cradle
  const hp = new THREE.Group();
  hp.add(mk(new THREE.TorusGeometry(0.075, 0.006, 8, 36, Math.PI), silver)); // band
  const pad = mk(new THREE.TorusGeometry(0.068, 0.011, 8, 28, 1.6), soft); // headband cushion
  pad.rotation.z = Math.PI / 2 - 0.8;
  hp.add(pad);
  for (const s of [-1, 1]) {
    const cup = new THREE.Group();
    cup.add(at(mk(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 28), black), 0, 0, 0, 0, 0, Math.PI / 2));
    cup.add(at(mk(new THREE.TorusGeometry(0.034, 0.011, 10, 28), soft), -s * 0.018, 0, 0, 0, Math.PI / 2));
    cup.add(at(mk(new THREE.TorusGeometry(0.03, 0.003, 6, 28), silver), s * 0.016, 0, 0, 0, Math.PI / 2));
    cup.add(at(mk(new THREE.BoxGeometry(0.006, 0.05, 0.012), silver), s * 0.004, 0.045, 0)); // yoke
    at(cup, s * 0.078, -0.03, 0);
    hp.add(cup);
  }
  hp.position.y = 0.162;
  g.add(hp);
  // a coiled cable dangling down
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const k = i / 60;
    pts.push(new THREE.Vector3(-0.08 + Math.cos(k * 30) * 0.006, 0.1 - k * 0.09, 0.012 + Math.sin(k * 30) * 0.006 + k * 0.04));
  }
  g.add(mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.0025, 5), black, false));
  return g;
}

/* ============================== giant rubber duck ============================== */
export function makeRubberDuck() {
  const g = new THREE.Group();
  const yellow = phys('#ffd23f', { roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const deep = phys('#f2b928', { roughness: 0.35, clearcoat: 0.6 });
  const orange = phys('#ff8a1f', { roughness: 0.3, clearcoat: 0.6 });
  const eyeM = phys('#111114', { roughness: 0.1, clearcoat: 1 });
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const sphere = (r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1) => {
    const x = mk(new THREE.SphereGeometry(r, 32, 20), m);
    x.scale.set(sx, sy, sz);
    return x;
  };
  g.add(at(sphere(0.1, yellow, 1.3, 0.78, 1.0), 0, 0.078, 0)); // body
  g.add(at(mk(new THREE.ConeGeometry(0.045, 0.08, 20), yellow), -0.125, 0.12, 0, 0, 0, 0.95)); // tail
  for (const s of [-1, 1]) g.add(at(sphere(0.05, deep, 1.3, 0.55, 0.35), -0.01, 0.1, s * 0.088, 0, 0, -0.25)); // wings
  g.add(at(sphere(0.068, yellow), 0.065, 0.19, 0)); // head
  g.add(at(sphere(0.034, orange, 1.25, 0.34, 0.95), 0.13, 0.182, 0)); // upper bill
  g.add(at(sphere(0.028, orange, 1.1, 0.26, 0.8), 0.122, 0.168, 0)); // lower bill
  for (const s of [-1, 1]) {
    g.add(at(sphere(0.012, eyeM), 0.112, 0.212, s * 0.036));
    g.add(at(sphere(0.004, white), 0.12, 0.218, s * 0.04));
  }
  g.rotation.y = 0;
  return g;
}

/* ============================== record player ============================== */
let _vinyl: THREE.CanvasTexture | null = null;
function vinylTexture() {
  if (_vinyl) return _vinyl;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0e0e10';
  ctx.fillRect(0, 0, 256, 256);
  // grooves
  for (let rad = 124; rad > 40; rad -= 1.5) {
    ctx.strokeStyle = `rgba(255,255,255,${0.03 + ((rad * 7) % 5) * 0.008})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(128, 128, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  // a sheen wedge so the spin is visible
  const g = ctx.createConicGradient(0, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.14)');
  g.addColorStop(0.08, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  g.addColorStop(0.58, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  // label
  ctx.fillStyle = '#c8402f';
  ctx.beginPath();
  ctx.arc(128, 128, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4e9d6';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SIDE A', 128, 118);
  ctx.fillRect(100, 140, 56, 3);
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(128, 128, 4, 0, Math.PI * 2);
  ctx.fill();
  _vinyl = new THREE.CanvasTexture(c);
  _vinyl.colorSpace = THREE.SRGBColorSpace;
  _vinyl.anisotropy = 4;
  return _vinyl;
}

export function makeRecordPlayer() {
  const g = new THREE.Group();
  const walnut = std('#6b4a33', { roughness: 0.45 });
  const plate = std('#1c1c20', { roughness: 0.5, metalness: 0.3 });
  const alu = std('#c7c9ce', { metalness: 0.95, roughness: 0.25 });
  g.add(at(rbox(0.3, 0.06, 0.26, walnut, 0.008), 0, 0.034, 0));
  g.add(at(rbox(0.296, 0.006, 0.256, plate, 0.003), 0, 0.066, 0));
  for (const [x, z] of [[-0.13, -0.11], [0.13, -0.11], [-0.13, 0.11], [0.13, 0.11]]) g.add(at(mk(new THREE.CylinderGeometry(0.012, 0.012, 0.006, 12), plate), x, 0.003, z));
  const cx = -0.03;
  g.add(at(mk(new THREE.CylinderGeometry(0.104, 0.104, 0.012, 48), alu), cx, 0.075, 0));
  const record = new THREE.Group();
  const top = mk(new THREE.CircleGeometry(0.1, 64), new THREE.MeshStandardMaterial({ map: vinylTexture(), roughness: 0.35, metalness: 0.1 }), false);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.0035;
  record.add(top);
  record.add(mk(new THREE.CylinderGeometry(0.1, 0.1, 0.003, 64, 1, true), std('#0e0e10'), false));
  record.add(at(mk(new THREE.CylinderGeometry(0.004, 0.004, 0.016, 8), alu), 0, 0.006, 0)); // spindle
  record.position.set(cx, 0.083, 0);
  g.add(record);
  // tonearm resting on the record's outer grooves
  const arm = new THREE.Group();
  arm.add(at(mk(new THREE.CylinderGeometry(0.016, 0.02, 0.022, 20), alu), 0, 0.011, 0));
  const len = 0.16;
  arm.add(at(mk(new THREE.CylinderGeometry(0.0035, 0.0035, len, 8), alu), -len / 2, 0.03, 0, 0, 0, Math.PI / 2));
  arm.add(at(rbox(0.026, 0.008, 0.016, plate, 0.002), -len - 0.008, 0.026, 0));
  arm.add(at(mk(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 12), plate), 0.022, 0.03, 0, 0, 0, Math.PI / 2)); // counterweight
  arm.position.set(0.115, 0.069, -0.08);
  arm.rotation.y = -0.62;
  g.add(arm);
  // knobs + power light
  for (const x of [0.1, 0.13]) g.add(at(mk(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 12), alu), x, 0.072, 0.1));
  g.add(at(mk(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a3c' }), false), 0.07, 0.07, 0.11));
  return {
    object: g,
    update(t: number) {
      record.rotation.y = -t * 3.49; // 33⅓ rpm
    },
  };
}

/* ============================== gamer chair ============================== */
/**
 * Racing-style gaming chair facing −x (backrest toward +x), seat top ≈ 0.48.
 * The backrest pivots at x = 0.3 and reclines a little so a seated figure's
 * backpack has room in front of it.
 */
export function makeGamerChair() {
  const g = new THREE.Group();
  const leather = std('#18181d', { roughness: 0.5 });
  const red = std('#b5222e', { roughness: 0.55 });
  const dark = std('#0a0a0c', { roughness: 0.8 });
  const metal = std('#26262b', { metalness: 0.6, roughness: 0.35 });
  const chrome = std('#c9ccd3', { metalness: 1, roughness: 0.18 });

  // five-star base with casters
  g.add(at(mk(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 20), metal), 0, 0.085, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leg = at(rbox(0.3, 0.035, 0.05, metal, 0.012), Math.cos(a) * 0.15, 0.075, Math.sin(a) * 0.15, 0, -a, 0);
    leg.rotateZ(-0.12);
    g.add(leg);
    g.add(at(mk(new THREE.CylinderGeometry(0.024, 0.024, 0.022, 14), dark), Math.cos(a) * 0.29, 0.026, Math.sin(a) * 0.29, Math.PI / 2, -a + Math.PI / 2, 0));
  }
  // gas lift + shroud + tilt mechanism
  g.add(at(mk(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 14), chrome), 0, 0.22, 0));
  g.add(at(mk(new THREE.CylinderGeometry(0.035, 0.04, 0.1, 14), dark), 0, 0.15, 0));
  g.add(at(rbox(0.2, 0.04, 0.2, metal, 0.01), 0.02, 0.33, 0));

  // seat with raised side bolsters and a red insert
  // (runs back to x ≈ 0.3 so it meets the backrest)
  g.add(at(rbox(0.56, 0.09, 0.56, leather, 0.035), 0.02, 0.395, 0));
  g.add(at(rbox(0.42, 0.012, 0.22, red, 0.005), -0.01, 0.442, 0));
  for (const s of [-1, 1]) {
    g.add(at(rbox(0.5, 0.05, 0.07, leather, 0.025), 0.01, 0.445, s * 0.3));
    g.add(at(rbox(0.46, 0.012, 0.012, red, 0.004), 0.01, 0.468, s * 0.3)); // piping
    // recline brackets tying the backrest to the seat frame
    g.add(at(rbox(0.17, 0.04, 0.02, metal, 0.008), 0.29, 0.455, s * 0.29, 0, 0, 0.62));
  }
  // armrests
  for (const s of [-1, 1]) {
    g.add(at(rbox(0.05, 0.2, 0.05, metal, 0.01), 0.06, 0.53, s * 0.36));
    g.add(at(rbox(0.26, 0.035, 0.08, leather, 0.015), 0.0, 0.645, s * 0.36));
  }

  // reclined racing backrest
  const back = new THREE.Group();
  back.position.set(0.3, 0.44, 0);
  back.rotation.z = -0.17;
  g.add(back);
  back.add(at(rbox(0.1, 0.9, 0.5, leather, 0.04), 0.06, 0.47, 0));
  back.add(at(rbox(0.012, 0.62, 0.18, red, 0.005), 0.006, 0.42, 0)); // centre stripe
  for (const s of [-1, 1]) {
    // side bolsters / wings, angled forward
    const wing = at(rbox(0.12, 0.6, 0.08, leather, 0.035), 0.05, 0.36, s * 0.26, 0, -s * 0.28, 0);
    back.add(wing);
    back.add(at(rbox(0.012, 0.5, 0.02, red, 0.004), 0.0, 0.36, s * 0.235, 0, -s * 0.28, 0));
    // shoulder "ears"
    back.add(at(rbox(0.1, 0.14, 0.1, leather, 0.04), 0.06, 0.76, s * 0.21, 0, -s * 0.2, s * 0.08));
    // harness slots
    back.add(at(rbox(0.012, 0.075, 0.034, dark, 0.006), -0.0, 0.72, s * 0.11));
  }
  // head pillow
  back.add(at(rbox(0.06, 0.1, 0.22, red, 0.03), -0.005, 0.8, 0));
  return g;
}
