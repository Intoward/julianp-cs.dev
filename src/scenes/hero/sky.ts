import * as THREE from 'three';

/**
 * One full-screen shader drives every backdrop of the intro:
 *   1. a Schwarzschild black hole (null-geodesic ray-march, lensed accretion disk, Doppler beaming)
 *   2. glass shards revealing a corridor of folding, prismatic mirrors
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
      uLift: { value: 0 },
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
      uniform float uTime, uFov, uLift, uHole, uTear, uTunnel, uFlow, uWarm, uFade;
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
            float s = 1.0 - smoothstep(0.0, 0.155, length(f + (vec3(hash13(id+1.), hash13(id+2.), hash13(id+3.)) - 0.5) * 0.6));
            vec3 tint = mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), hash13(id + 5.0));
            col += tint * s * (0.6 + 2.0 * (h - 0.965) / 0.035) * (l == 0 ? 1.0 : 0.6);
          }
        }
        float dust = fbm(d * 6.0);
        float lat = d.y * 3.0 + d.x * 0.6 + dust - .5;
        float band = exp(-lat * lat * 3.0) * dust * dust;
        col += mix(vec3(.026,.045,.13),vec3(.24,.085,.043),dust) * band;
        col += vec3(.006,.009,.029)*dust;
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
        float streak = fbm(vec3(r * 4.5 + n, q.xy * .24));
        float dens = smoothstep(0.0, 0.045, t) * (1.0 - smoothstep(0.36, 1.0, t))
          * (.42 + .56*n) * (.42 + 1.28*streak);
        // relativistic beaming: disk orbits counter-clockwise about +y
        vec3 vdisk = normalize(vec3(-p.z, 0.0, p.x)) * sqrt(0.5 / r);
        float beta = length(vdisk);
        float gamma = 1.0 / sqrt(1.0 - beta * beta);
        float D = 1.0 / (gamma * (1.0 - dot(vdisk, -rayDir)));
        float I = pow(D, 3.0) * (1.6 / pow(r / rin, 1.4));
        vec3 col = diskColor(clamp(t * 1.35 + .11 - (D - 1.0) * .24, 0.0, 1.0)) * I * dens * 1.32;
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
        float edge = abs(sqrt(h2) - 2.598);
        col += vec3(1.,.59,.26) * (1.3*exp(-edge*65.) + .095*exp(-edge*8.))
          * (1.0-alpha) * smoothstep(3.,8.,length(uCamPos));
        return col;
      }

      /* ---------------- wormhole tunnel ---------------- */
      vec3 tunnel(vec2 uv, float warm) {
        // Map distance logarithmically so the distant folds stay legible.
        uv -= vec2(.12*sin(uFlow*.37),.065*cos(uFlow*.49)) * exp(-3.*length(uv));
        float r = length(uv);
        float z = -log(max(.032,r));
        float a = atan(uv.y, uv.x + .00001);
        float flow = z + uFlow;
        float twist = a + .86*z + .17*sin(flow*2.) + .12*uTime;
        vec2 orbit = vec2(cos(twist),sin(twist));
        vec3 p = vec3(orbit*2.2, flow*1.45);
        float cloud = fbm(p);
        float grain = fbm(p*3.8 + cloud*3.);
        float wave = 7.*flow + 2.*a + 3.8*cloud + .75*grain;
        float fold = .5+.5*cos(wave);
        float silk = fbm(vec3(orbit*16.,flow*.85)+cloud*2.);
        float light = pow(fold,3.) * (.2 + 2.*grain*grain) + .25*cloud;
        float crest = exp(-abs(1.-fold)*90.) * smoothstep(.36,.77,grain);
        vec3 tint = mix(vec3(.23,.055,.95), vec3(.018,.55,1.), smoothstep(-.6,.8,orbit.x));
        tint = mix(tint,vec3(1.,.09,.45), smoothstep(.48,.79,cloud));
        vec3 col = vec3(.004,.003,.023) + tint*(light*(.075+1.75*pow(silk,3.)) + .66*crest);
        col += vec3(.52,.67,1.)*crest*grain;
        // Sparse streaks travel outwards along the walls, wrapping at ±π.
        vec2 grid = vec2((a/TAU+.5)*176.,flow*3.);
        grid.y += hash12(vec2(floor(grid.x),3.));
        vec2 cell = floor(grid);
        vec2 delta = fract(grid)-.5;
        float seed = hash12(cell);
        delta.x += (seed-.5)*.68;
        col += vec3(.65,.81,1.) * step(.76,seed)*exp(-dot(delta*vec2(165.,55.),delta))*.86;
        float core = exp(-r*13.);
        col *= smoothstep(.04,.18,r)*(1.-.68*smoothstep(.42,1.,r));
        col += vec3(.12,.27,.74)*core + vec3(.79,.9,1.)*exp(-r*r*850.)*1.45;
        return mix(col,vec3(.045,.022,.018)+vec3(.95,.42,.18)*core,warm);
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

      mat2 turn(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, s, -s, c);
      }
      vec3 spectrum(float h) {
        vec3 rgb = .5 + .5 * cos(TAU * (h + vec3(.0, .67, .33)));
        return .012 + rgb * rgb;
      }

      // Fold each successive chamber around its own axis. The logarithmic
      // distance makes nearby facets grow faster as they move past the camera.
      vec3 mirrors(vec2 uv, float travel) {
        float r = max(length(uv), .003);
        float angle = atan(uv.y, uv.x + .00001);
        float depth = -log(r) + travel;
        float twist = .45 * sin(depth * 1.8) + .25 * travel;
        vec3 col = vec3(.009, .002, .026);
        for (int i = 0; i < 2; ++i) {
          float layer = float(i);
          float n = i == 0 ? 6. : 9.;
          float a = angle + (i == 0 ? twist : -twist * .67);
          float facet = abs(fract(a * n / TAU + .5) - .5) * 2.;
          float ridge = abs(facet - .52);
          float z = depth + layer * .55 + .36 * facet + .12 * sin(5. * facet + travel);
          vec2 tile = vec2(ridge, fract(z) - .5);
          float cut = abs(tile.y) + .58 * ridge;
          float edge = abs(cut - .34);
          float bevel = exp(-edge * 19.);
          float wire = exp(-edge * 125.) + .45 * exp(-abs(cut - .265) * 175.);
          float veins = vnoise(vec3(tile * vec2(32., 4.), travel)) * .7
                      + vnoise(vec3(tile * vec2(7., 9.), 3.)) * .3;
          float hue = .16 * floor(z) + .35 * facet + .22 * veins + .34 * layer - .3 * travel;
          vec3 tint = spectrum(hue);
          float pane = (.05 + .46 * pow(veins, 3.)) * (1. - smoothstep(.08, .51, cut));
          col += (tint * (pane + bevel * (.12 + veins) + wire) + vec3(.18) * wire)
                 * (i == 0 ? 1. : .46);
        }
        // Bright, refracted caustics on the spine of each mirror.
        float flame = .5 + .5 * cos(12. * (angle + twist) + 3. * sin(6. * depth));
        col += spectrum(depth * .25) * pow(flame, 14.) * .22;
        return col * smoothstep(.022, .17, r) + vec3(.28, .58, 1.) * exp(-r * 26.);
      }

      vec3 transition(vec2 uv) {
        float t = uTear;
        float travel = t * 4.8 + uTime * .115;
        vec2 p = uv - vec2(.105 * sin(t * 10.), .07 * cos(t * 13.)) * sin(PI * t);
        vec3 glass = mirrors(p, travel);
        if (t < .46) {
          // Fractures propagate from the horizon. Each pane still contains a
          // differently tilted view of the disk until the glass falls away.
          vec3 shard = voronoi(turn(.2 * t) * uv * (6. - 6.5 * t) + 2.5);
          float delay = .035 + .1 * shard.y + min(.145, .034 * shard.z);
          float open = smoothstep(delay, delay + .17, t);
          float lift = smoothstep(.0, .24, t);
          vec2 ray = turn((shard.y - .5) * lift) * (uv + lift * .17 * vec2(shard.y - .5, .5 - fract(shard.y * 7.)));
          vec3 diskView = vec3(0.);
          if (uHole > .001) diskView = blackHole(ray) * uHole;
          vec3 tint = spectrum(shard.y + .32 * t);
          float light = exp(-shard.x * 14.) * .34 + exp(-shard.x * 95.) * 1.6;
          diskView *= mix(vec3(1.), .1 + 1.3 * tint, lift);
          glass = mix(diskView, glass, open) + (tint + .14) * light
                * smoothstep(0., .115, t) * (1. - open);
        }
        if (uTunnel > 0.) {
          // An expanding, fluted iris bends the incoming wormhole at its rim.
          float a = atan(p.y, p.x + .00001);
          float r = length(p);
          float radius = uTunnel * (length(.5 * vec2(uRes.x / uRes.y, 1.)) + .42);
          float d = r * (1. + .125 * cos(9. * a + travel) + .035 * sin(18. * a)) - radius;
          float rim = exp(-abs(d) * 28.) * sin(PI * uTunnel);
          vec3 beyond = tunnel(turn(.57 * rim) * mix(p, uv, uTunnel) * (1. + rim * .7), 0.);
          glass = mix(glass, beyond, (1. - smoothstep(-.10, .10, d)) * smoothstep(0., .04, uTunnel))
                + (spectrum(a / TAU + t) + .36) * 2.2 * rim;
        }
        return glass;
      }

      vec3 roomBackdrop(vec2 uv) {
        float r = length(uv * vec2(0.8, 1.0));
        vec3 c = mix(vec3(0.11, 0.055, 0.035), vec3(0.012, 0.008, 0.008), smoothstep(0.0, 1.15, r));
        return c;
      }

      void main() {
        vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
        vec3 col = vec3(0.0);

        if (uWarm >= 1.) {
          col = roomBackdrop(uv);
        } else if (uTunnel >= 1.) {
          col = tunnel(uv, uWarm);
        } else if (uTear > 0.) {
          col = transition(uv);
        } else {
          col = blackHole(uv - vec2(0., uLift));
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
