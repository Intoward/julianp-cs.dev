import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<THREE.Group>>();

/** Loads a meshopt-compressed GLB once and returns a fresh clone per call. */
export async function loadGLB(url: string): Promise<THREE.Object3D> {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  if (!cache.has(url)) {
    cache.set(
      url,
      loader.loadAsync(url).then((g) => g.scene),
    );
  }
  const scene = await cache.get(url)!;
  return scene.clone(true);
}
