export type Tier = {
  level: 0 | 1 | 2;
  dpr: number;
  skyScale: number;
  steps: number;
  bloom: boolean;
  shadows: boolean;
};

/** Rough GPU/device classification so phones and integrated GPUs stay smooth. */
export function detectTier(): Tier {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch {
    /* ignore */
  }
  const weakGpu = /intel(?!.*arc)|mali|adreno [1-5]|powervr|swiftshader|llvmpipe/i.test(gpu);
  const strongGpu = /apple m\d|apple gpu|nvidia|geforce|rtx|radeon|arc/i.test(gpu);

  if (coarse || weakGpu || cores <= 4 || mem <= 4) {
    return { level: 0, dpr: 1.25, skyScale: 0.42, steps: 90, bloom: !weakGpu, shadows: false };
  }
  if (strongGpu && cores >= 8) {
    return { level: 2, dpr: 2, skyScale: 0.5, steps: 150, bloom: true, shadows: true };
  }
  return { level: 1, dpr: 1.5, skyScale: 0.45, steps: 120, bloom: true, shadows: true };
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
