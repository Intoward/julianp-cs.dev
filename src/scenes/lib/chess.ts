import * as THREE from 'three';

/**
 * A small Staunton-style chess set, modelled in "square units" (1 = one board
 * square) so pieces can be dropped onto any board by scaling with the square size.
 * Proportions follow tournament sets: king ≈ 1.45 squares tall with a base ≈ 75%
 * of a square, down to pawns ≈ 0.72 tall.
 */
export type PieceKind = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

/** Rook scale (in square units) that makes `makeRook()` match this set. */
export const ROOK_SCALE = 0.6;

const mats = new Map<boolean, THREE.MeshPhysicalMaterial>();
export function pieceMaterial(white: boolean) {
  let m = mats.get(white);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color: white ? '#e8e3d9' : '#1b1b1f', roughness: white ? 0.36 : 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    mats.set(white, m);
  }
  return m;
}

const V = (pts: number[][]) => pts.map(([r, y]) => new THREE.Vector2(r, y));
const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
};

/** Shared foot: base disc with a bead and a collar, `R` = base radius. */
const foot = (R: number) => [
  [0, 0], [R, 0], [R, 0.045], [R * 0.93, 0.07], [R * 0.96, 0.095], [R * 0.82, 0.125],
];

const PROFILES: Record<Exclude<PieceKind, 'n'>, number[][]> = {
  p: [
    ...foot(0.27), [0.2, 0.15], [0.13, 0.3], [0.11, 0.37], [0.17, 0.39], [0.17, 0.42], [0.1, 0.44],
    [0.12, 0.47], [0.155, 0.52], [0.165, 0.58], [0.15, 0.64], [0.11, 0.69], [0.06, 0.715], [0, 0.72],
  ],
  r: [], // the rook comes from makeRook() so the flying hero rook matches the set
  b: [
    ...foot(0.33), [0.24, 0.16], [0.14, 0.4], [0.11, 0.62], [0.19, 0.65], [0.19, 0.69], [0.1, 0.71],
    [0.13, 0.75], [0.16, 0.82], [0.155, 0.9], [0.12, 0.98], [0.06, 1.03], [0.035, 1.04],
    [0.05, 1.07], [0.045, 1.11], [0, 1.12],
  ],
  q: [
    ...foot(0.35), [0.26, 0.17], [0.15, 0.45], [0.12, 0.8], [0.21, 0.84], [0.21, 0.88], [0.11, 0.9],
    [0.14, 0.95], [0.21, 1.1], [0.23, 1.15], [0.17, 1.15], [0.12, 1.2], [0.0, 1.22],
  ],
  k: [
    ...foot(0.37), [0.27, 0.17], [0.16, 0.47], [0.13, 0.86], [0.22, 0.9], [0.22, 0.94], [0.12, 0.96],
    [0.15, 1.01], [0.2, 1.14], [0.18, 1.2], [0.1, 1.22], [0.06, 1.24], [0, 1.25],
  ],
};

function lathe(kind: Exclude<PieceKind, 'n'>) {
  return cached(`lathe-${kind}`, () => new THREE.LatheGeometry(V(PROFILES[kind]), 28));
}

function knightHead() {
  return cached('knight-head', () => {
    // side profile of the horse head, nose toward +x
    const pts: [number, number][] = [
      [-0.24, 0], [0.2, 0], [0.15, 0.12], [0.11, 0.22], [0.17, 0.3], [0.29, 0.4], [0.34, 0.48],
      [0.31, 0.55], [0.2, 0.57], [0.13, 0.63], [0.07, 0.72], [0.03, 0.66], [-0.04, 0.71],
      [-0.1, 0.62], [-0.2, 0.52], [-0.27, 0.36], [-0.28, 0.16],
    ];
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -0.09);
    return g;
  });
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = true;
  x.receiveShadow = true;
  return x;
}

/**
 * Build one piece in square units. `facing` is the yaw (radians) the knight's
 * nose points toward; ignored for the other pieces.
 */
export function makePiece(kind: Exclude<PieceKind, 'r'>, white: boolean, facing = 0) {
  const m = pieceMaterial(white);
  const g = new THREE.Group();
  if (kind === 'n') {
    g.add(mesh(cached('knight-base', () => new THREE.LatheGeometry(V([...foot(0.33), [0.26, 0.16], [0.22, 0.2], [0, 0.21]]), 28)), m));
    const head = mesh(knightHead(), m);
    head.position.y = 0.19;
    head.rotation.y = facing;
    g.add(head);
    // eye + mane groove in the opposite tone so the head reads at small size
    const accent = pieceMaterial(!white);
    for (const side of [-1, 1]) {
      const eye = mesh(cached('knight-eye', () => new THREE.SphereGeometry(0.025, 8, 6)), accent);
      eye.position.set(0.14, 0.19 + 0.5, side * 0.125);
      eye.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
      g.add(eye);
    }
    return g;
  }
  g.add(mesh(lathe(kind), m));
  if (kind === 'b') {
    // mitre slit
    const slit = mesh(cached('bishop-slit', () => new THREE.BoxGeometry(0.02, 0.1, 0.34)), pieceMaterial(!white));
    slit.position.y = 0.9;
    slit.rotation.set(0, Math.PI / 4, 0.55);
    g.add(slit);
  } else if (kind === 'q') {
    // coronet of beads + a ball on top
    const bead = cached('queen-bead', () => new THREE.SphereGeometry(0.04, 10, 8));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const b = mesh(bead, m);
      b.position.set(Math.cos(a) * 0.2, 1.17, Math.sin(a) * 0.2);
      g.add(b);
    }
    const top = mesh(cached('queen-top', () => new THREE.SphereGeometry(0.065, 14, 10)), m);
    top.position.y = 1.26;
    g.add(top);
  } else if (kind === 'k') {
    const bar = cached('king-bar', () => new THREE.BoxGeometry(0.06, 0.24, 0.06));
    const up = mesh(bar, m);
    up.position.y = 1.35;
    g.add(up);
    const across = mesh(bar, m);
    across.position.y = 1.38;
    across.rotation.z = Math.PI / 2;
    across.scale.y = 0.65;
    g.add(across);
  }
  return g;
}
