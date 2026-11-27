import * as THREE from 'three';

/**
 * One full-screen shader drives every backdrop of the intro:
 *   1. a Schwarzschild black hole (null-geodesic ray-march, lensed accretion disk, Doppler beaming)
 *   2. reality shattering into Voronoi shards that open onto
 *   3. an ethereal wormhole tunnel, which then cools into
 *   4. the warm darkness the bedroom floats in.
 * Rendered into a reduced-resolution target and composited behind the 3D scene.
 */
export function makeSkyMaterial(steps: number) {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    defines: { STEPS: steps },
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3(0, 1, 20) },
      uCamRot: { value: new THREE.Matrix3() },
      uFov: { value: 1 },
      uHole: { value: 1 },
      uTear: { value: 0 },
      uTunnel: { value: 0 },
      uFlow: { value: 0 },
      uWarm: { value: 0 },
      uFade: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec2 uRes;
      uniform float uTime, uFov, uHole, uTear, uTunnel, uFlow, uWarm, uFade;
      uniform vec3 uCamPos;
      uniform mat3 uCamRot;

      #define PI 3.14159265
      #define TAU 6.2831853

      float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
      float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }

      float vnoise(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }

      /* ---------------- starfield ---------------- */
      vec3 stars(vec3 d) {
        vec3 col = vec3(0.0);
        for (int l = 0; l < 2; l++) {
          float sc = l == 0 ? 120.0 : 260.0;
          vec3 p = d * sc; vec3 id = floor(p); vec3 f = fract(p) - 0.5;
          float h = hash13(id + float(l) * 7.0);
          if (h > 0.965) {
            float s = smoothstep(0.09, 0.0, length(f + (vec3(hash13(id+1.), hash13(id+2.), hash13(id+3.)) - 0.5) * 0.6));
            vec3 tint = mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), hash13(id + 5.0));
            col += tint * s * (0.6 + 2.0 * (h - 0.965) / 0.035) * (l == 0 ? 1.0 : 0.6);
          }
        }
        // a very faint warm galactic band
        float band = exp(-pow(d.y * 3.0 + d.x * 0.6, 2.0) * 4.0) * fbm(d * 6.0);
        col += vec3(0.25, 0.14, 0.08) * band * 0.35;
        return col;
      }

      /* ---------------- accretion disk ---------------- */
      vec3 diskColor(float t) { // t: 0 hot inner → 1 cool outer
        vec3 a = vec3(1.0, 0.95, 0.86);
        vec3 b = vec3(1.0, 0.58, 0.18);
        vec3 c = vec3(0.8, 0.22, 0.03);
        return t < 0.45 ? mix(a, b, t / 0.45) : mix(b, c, (t - 0.45) / 0.55);
      }

      vec4 disk(vec3 p, vec3 rayDir) {
        float r = length(p.xz);
        const float rin = 2.6; const float rout = 13.0;
        if (r < rin || r > rout) return vec4(0.0);
        float t = (r - rin) / (rout - rin);
        float ang = atan(p.z, p.x);
        float omega = 0.9 / pow(r, 1.5);
        vec3 q = vec3(cos(ang - uTime * omega * 6.0) * r, sin(ang - uTime * omega * 6.0) * r, 0.0);
        float n = fbm(vec3(q.xy * 0.55, r * 0.9));
        float streak = fbm(vec3(r * 3.2, ang * 2.0 - uTime * omega * 6.0, 1.7));
        float dens = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.45, 1.0, t)) * pow(0.25 + 0.95 * n, 1.6) * (0.45 + 0.8 * streak);
        // relativistic beaming: disk orbits counter-clockwise about +y
        vec3 vdisk = normalize(vec3(-p.z, 0.0, p.x)) * sqrt(0.5 / r);
        float beta = length(vdisk);
        float gamma = 1.0 / sqrt(1.0 - beta * beta);
        float D = 1.0 / (gamma * (1.0 - dot(vdisk, -rayDir)));
        float I = pow(D, 3.0) * (1.6 / pow(r / rin, 1.4));
        vec3 col = diskColor(clamp(t * 1.15 - (D - 1.0) * 0.3, 0.0, 1.0)) * I * dens * 0.95;
        return vec4(col, clamp(dens * 1.4, 0.0, 1.0));
      }

      vec3 blackHole(vec2 uv) {
        vec3 rd = normalize(uCamRot * vec3(uv * uFov, -1.0));
        vec3 pos = uCamPos;
        vec3 vel = rd;
        vec3 hv = cross(pos, vel);
        float h2 = dot(hv, hv);
        vec3 col = vec3(0.0);
        float alpha = 0.0;
        bool captured = false;
        for (int i = 0; i < STEPS; i++) {
          float r = length(pos);
          float dt = clamp(0.085 * r, 0.03, 1.6);
          vec3 prev = pos;
          vel += -1.5 * h2 * pos / pow(r, 5.0) * dt;
          pos += vel * dt;
          if (prev.y * pos.y < 0.0) {
            vec3 p = mix(prev, pos, prev.y / (prev.y - pos.y));
            vec4 d = disk(p, normalize(vel));
            col += (1.0 - alpha) * d.rgb * d.a;
            alpha += (1.0 - alpha) * d.a;
          }
          if (length(pos) < 1.0) { captured = true; break; }
          if (r > 80.0 || alpha > 0.98) break;
        }
        if (!captured) col += (1.0 - alpha) * stars(normalize(vel));
        // photon-ring glow hugging the shadow
        return col;
      }

      /* ---------------- wormhole tunnel ---------------- */
      // ethereal 4-stop palette: cyan → violet → magenta → gold
      vec3 pal(float t) {
        t = fract(t) * 4.0;
        vec3 c0 = vec3(0.25, 0.9, 1.0), c1 = vec3(0.55, 0.32, 1.0), c2 = vec3(1.0, 0.32, 0.72), c3 = vec3(1.0, 0.78, 0.38);
        if (t < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, t));
        if (t < 2.0) return mix(c1, c2, smoothstep(1.0, 2.0, t));
        if (t < 3.0) return mix(c2, c3, smoothstep(2.0, 3.0, t));
        return mix(c3, c0, smoothstep(3.0, 4.0, t));
      }
      vec3 tunnel(vec2 uv, float warm) {
        float r = length(uv);
        float a = atan(uv.y, uv.x);
        float depth = 0.42 / max(r, 0.02) + uFlow;
        vec3 pc = vec3(cos(a) * 1.6, sin(a) * 1.6, depth);
        vec3 w = vec3(fbm(pc + vec3(0.0, 0.0, uTime * 0.05)), fbm(pc + vec3(5.2, 1.3, 2.8)), 0.0);
        float n = fbm(pc * vec3(1.0, 1.0, 1.4) + w * 2.2);
        float n2 = fbm(pc * 2.6 + vec3(w.yx, 0.0) * 1.5 + 3.0);
        // thin luminous filaments: iso-contours of the domain-warped noise
        float c1 = abs(fract(n * 4.0) - 0.5);
        float c2 = abs(fract(n2 * 5.0 + 0.3) - 0.5);
        float ridge = exp(-c1 * c1 * 130.0);
        float ridge2 = exp(-c2 * c2 * 300.0);
        float hue = n * 1.3 + depth * 0.035 + uTime * 0.015;
        vec3 deep = mix(vec3(0.008, 0.005, 0.03), vec3(0.06, 0.018, 0.1), smoothstep(0.3, 0.7, n));
        vec3 col = deep;
        col += pal(hue) * pow(smoothstep(0.42, 0.82, n), 1.6) * 0.42;
        col += pal(hue + 0.35) * ridge * 0.6 * smoothstep(0.25, 0.6, n);
        col += pal(hue + 0.7) * ridge2 * 0.45;
        float ribs = pow(abs(sin(depth * 3.1 + n * 4.0)), 30.0);
        col += pal(depth * 0.2 + 0.3) * ribs * 0.22;
        float streak = pow(fbm(vec3(a * 9.0, depth * 0.25, 0.0)), 5.0);
        col += vec3(0.85, 0.9, 1.0) * streak * 0.3;
        col *= 0.3 + 0.7 * smoothstep(1.5, 0.15, r);
        float core = exp(-r * 11.0);
        col += vec3(1.0, 0.93, 0.96) * core * 1.4;
        vec3 warmCol = mix(vec3(0.05, 0.03, 0.022), vec3(0.9, 0.55, 0.26), core * 0.9 + n * 0.08);
        return mix(col, warmCol, warm);
      }

      /* ---------------- voronoi for the tear ---------------- */
      vec3 voronoi(vec2 x) { // returns (edge distance, cell hash, cell center dist)
        vec2 n = floor(x); vec2 f = fract(x);
        vec2 mg, mr; float md = 8.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j)); vec2 o = hash22(n + g);
          vec2 r = g + o - f; float d = dot(r, r);
          if (d < md) { md = d; mr = r; mg = g; }
        }
        md = 8.0;
        for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
          vec2 g = mg + vec2(float(i), float(j)); vec2 o = hash22(n + g);
          vec2 r = g + o - f;
          if (dot(mr - r, mr - r) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
        }
        vec2 cell = n + mg + hash22(n + mg);
        return vec3(md, hash12(n + mg), length(cell));
      }

      vec3 roomBackdrop(vec2 uv) {
        float r = length(uv * vec2(0.8, 1.0));
        vec3 c = mix(vec3(0.11, 0.055, 0.035), vec3(0.012, 0.008, 0.008), smoothstep(0.0, 1.15, r));
        return c;
      }

      void main() {
        vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
        vec3 col = vec3(0.0);

        vec3 base = vec3(0.0);
        if (uHole > 0.001) base = blackHole(uv) * uHole;

        if (uTear > 0.001 || uTunnel > 0.001) {
          vec2 tuv = uv;
          // shards: open outward from the centre, each with its own delay
          vec2 wuv = uv * 5.0 + 7.0 + vec2(fbm(vec3(uv * 3.0, 1.0)), fbm(vec3(uv * 3.0, 9.0))) * 1.1;
          vec3 v = voronoi(wuv);
          float delay = v.y * 0.45 + clamp(v.z / 9.0, 0.0, 1.0) * 0.0 + length(uv) * 0.5;
          float open = smoothstep(delay, delay + 0.18, uTear * 1.35);
          float crack = (1.0 - smoothstep(0.0, 0.012 + uTear * 0.03, v.x)) * smoothstep(0.0, 0.08, uTear) * (1.0 - open * 0.9);
          vec3 tun = tunnel(tuv * (1.0 + (1.0 - open) * 0.25), uWarm);
          col = mix(base * (1.0 - smoothstep(0.0, 0.6, uTear) * 0.4), tun, max(open, uTunnel));
          // prismatic crack light
          vec3 prism = pal(v.y + uTime * 0.1 + length(uv)) * 1.3 + vec3(0.35);
          col += prism * crack * (1.0 - uTunnel);
        } else {
          col = base;
        }

        if (uWarm > 0.001) col = mix(col, roomBackdrop(uv), smoothstep(0.55, 1.0, uWarm));
        col *= 1.0 - uFade;
        // gentle vignette
        col *= 1.0 - 0.35 * smoothstep(0.6, 1.3, length(uv));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Fullscreen quad that paints the sky render-target behind the 3D scene. */
export function makeSkyQuad(tex: THREE.Texture) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { tSky: { value: tex } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tSky; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSky, vUv); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1000;
  return m;
}
