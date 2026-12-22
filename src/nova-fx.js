import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLSL_COMMON, GLSL_EXTRA } from './glsl.js';

// ---------------------------------------------------------------------------
// Building blocks for the supernova (supernova.js). Nothing in here keeps any
// state between frames: every effect is a closed form of the uniforms it gets,
// so the sequence can run backwards as easily as forwards.
// ---------------------------------------------------------------------------

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---- a small tiling 3D noise texture: far cheaper to march through than hashes
export function createNoiseTexture(size = 64) {
  const n = size * size * size;
  const out = new Uint8Array(n * 2);
  const f = new Float32Array(n);
  for (let ch = 0; ch < 2; ch++) {
    f.fill(0);
    const rnd = seeded(11 + ch * 97);
    let amp = 1;
    for (const p of [4, 8, 16, 32]) {
      const lat = new Float32Array(p * p * p);
      for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      const cell = size / p;
      // one axis table for index and smooth weight, shared by x, y and z
      const i0 = new Int32Array(size), i1 = new Int32Array(size), w = new Float32Array(size);
      for (let i = 0; i < size; i++) {
        const u = i / cell;
        i0[i] = Math.floor(u);
        i1[i] = (i0[i] + 1) % p;
        const k = u - i0[i];
        w[i] = k * k * (3 - 2 * k);
      }
      let o = 0;
      for (let z = 0; z < size; z++) {
        const za = i0[z] * p * p, zb = i1[z] * p * p, wz = w[z];
        for (let y = 0; y < size; y++) {
          const ya = i0[y] * p, yb = i1[y] * p, wy = w[y];
          for (let x = 0; x < size; x++) {
            const xa = i0[x], xb = i1[x], wx = w[x];
            const a = lat[za + ya + xa] + (lat[za + ya + xb] - lat[za + ya + xa]) * wx;
            const b = lat[za + yb + xa] + (lat[za + yb + xb] - lat[za + yb + xa]) * wx;
            const c = lat[zb + ya + xa] + (lat[zb + ya + xb] - lat[zb + ya + xa]) * wx;
            const d = lat[zb + yb + xa] + (lat[zb + yb + xb] - lat[zb + yb + xa]) * wx;
            const e = a + (b - a) * wy, g = c + (d - c) * wy;
            f[o++] += (e + (g - e) * wz) * amp;
          }
        }
      }
      amp *= 0.55;
    }
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { if (f[i] < lo) lo = f[i]; if (f[i] > hi) hi = f[i]; }
    for (let i = 0; i < n; i++) out[i * 2 + ch] = Math.round(((f[i] - lo) / (hi - lo)) * 255);
  }
  const tex = new THREE.Data3DTexture(out, size, size, size);
  tex.format = THREE.RGFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

// ---- tiling cell noise: distance to the nearest point, and how far the border
// to the next cell is. Convection cells, lava plates and cracks all come from it.
export function createCellTexture(size = 64, cells = 7) {
  const rnd = seeded(4711);
  const pts = new Float32Array(cells * cells * cells * 3);
  for (let i = 0; i < pts.length; i++) pts[i] = rnd();
  const out = new Uint8Array(size * size * size * 2);
  const k = cells / size;
  let o = 0;
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x * k, py = y * k, pz = z * k;
    const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
    let a = 9, b = 9;
    for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const cx = ix + dx, cy = iy + dy, cz = iz + dz;
      const j = (((cz + cells) % cells) * cells * cells + ((cy + cells) % cells) * cells + ((cx + cells) % cells)) * 3;
      const ex = cx + pts[j] - px, ey = cy + pts[j + 1] - py, ez = cz + pts[j + 2] - pz;
      const d = ex * ex + ey * ey + ez * ez;
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    a = Math.sqrt(a); b = Math.sqrt(b);
    out[o++] = Math.min(255, a * 235);
    out[o++] = Math.min(255, (b - a) * 340);
  }
  const tex = new THREE.Data3DTexture(out, size, size, size);
  tex.format = THREE.RGFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

// what glows at which heat: 0 dark, 0.35 dull red, 0.6 orange, 0.85 yellow, 1.1 white
const HEAT_GLSL = /* glsl */`
  vec3 novaHeat(float k) {
    vec3 c = mix(vec3(0.0), vec3(0.42, 0.028, 0.004), smoothstep(0.05, 0.36, k));
    c = mix(c, vec3(1.7, 0.36, 0.045), smoothstep(0.30, 0.62, k));
    c = mix(c, vec3(3.6, 1.65, 0.42), smoothstep(0.58, 0.88, k));
    return mix(c, vec3(6.0, 4.6, 3.0), smoothstep(0.86, 1.15, k));
  }
`;

// ---- the fireball: a raymarched volume in its own small target, so its cost
// does not grow with the window, laid into the scene at a chosen depth
export function createFireball(renderer, noise, cells, lite, share = 1) {
  let maxPx = (lite ? 130000 : 560000) * share;
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const u = {
    tN: { value: noise },
    tC: { value: cells },
    uCam: { value: new THREE.Vector3() },
    uFwd: { value: new THREE.Vector3() },
    uRight: { value: new THREE.Vector3() },
    uUp: { value: new THREE.Vector3() },
    uCenter: { value: new THREE.Vector3() },
    uR: { value: 1 },
    uHeat: { value: 1 },
    uGain: { value: 1 },
    uThick: { value: 1 },
    uFlow: { value: 0 },
  };
  const march = new THREE.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      varying vec2 vP;
      uniform sampler3D tN, tC;
      uniform vec3 uCam, uFwd, uRight, uUp, uCenter;
      uniform float uR, uHeat, uGain, uThick, uFlow;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 rd = normalize(uFwd + vP.x * uRight + vP.y * uUp);
        vec3 ro = (uCam - uCenter) / uR;
        float b = dot(ro, rd);
        float h = b * b - dot(ro, ro) + 1.0;
        if (h <= 0.0) { gl_FragColor = vec4(0.0); return; }
        h = sqrt(h);
        float t0 = max(-b - h, 0.0), t1 = -b + h;
        if (t1 <= t0) { gl_FragColor = vec4(0.0); return; }
        const int N = ${lite ? 28 : 58};
        float dt = (t1 - t0) / float(N);
        float t = t0 + dt * hash(gl_FragCoord.xy);
        vec3 acc = vec3(0.0);
        float tr = 1.0;
        for (int i = 0; i < N; i++) {
          vec3 p = ro + rd * t;
          t += dt;
          float r = length(p);
          vec3 d = p / max(r, 1e-3);
          // the gas expands evenly, so its shape lives in units of the radius;
          // the big lobes only depend on the direction and make the rim lumpy
          float lobes = texture(tN, d * 0.40 + r * 0.08 + 0.31).g;
          float buds = texture(tN, d * 1.15 + vec3(0.7, r * 0.05, 0.2)).r;
          float tips = texture(tN, d * 3.1 + vec3(0.1, 0.6, r * 0.10)).g;
          float rr = r * (1.0 + (1.0 - lobes) * 0.20 + (1.0 - buds) * 0.26 + (1.0 - tips) * 0.15);
          float shell = smoothstep(0.34, 0.74, rr) * smoothstep(1.0, 0.86, rr);
          float core = smoothstep(0.62, 0.0, rr) * 0.45;
          float body = shell * 1.25 + core;
          if (body < 0.004) continue;
          float w = texture(tN, p * 0.36 + vec3(0.0, uFlow * 0.02, 0.17)).r;
          // fingers stretched along the radius
          vec3 q = d * (0.95 + r * 0.55) + w * 0.30;
          float n = texture(tN, q * 0.95 + vec3(uFlow * 0.012)).r * 0.56
                  + texture(tN, q * 2.55 + 0.4).g * 0.28
                  + texture(tN, p * 5.6 - vec3(uFlow * 0.03)).r * 0.16;
          float fil = 1.0 - abs(2.0 * n - 1.0);
          fil *= fil; fil *= fil * fil;
          // cauliflower heads: every cell is a rising bubble with a dark seam around it
          vec2 bub = texture(tC, q * 0.62 + w * 0.10).rg;
          vec2 bub2 = texture(tC, q * 1.70 + w * 0.16).rg;
          float seam = smoothstep(0.0, 0.42, bub.g) * (0.45 + 0.55 * smoothstep(0.0, 0.50, bub2.g));
          // light comes from inside: what sits behind denser gas stays darker
          float inner = texture(tN, q * 0.95 - d * 0.075 + vec3(uFlow * 0.012)).r;
          float relief = clamp(0.62 + (n - inner * 0.56 - 0.20) * 2.6, 0.22, 1.35) * (0.24 + 0.92 * seam);
          float den = body * smoothstep(0.40, 0.60, n + (seam - 0.6) * 0.16) * uThick;
          den += body * fil * 0.45 * uThick;
          if (den < 0.002) continue;
          // how hot this bit of gas still is: filaments glow, the outside has cooled
          float k = uHeat * 1.05 + (fil - 0.30) * 0.62 + (0.62 - rr) * 0.38 + (w - 0.5) * 0.5;
          vec3 em = mix(vec3(0.060, 0.007, 0.002), vec3(0.95, 0.080, 0.006), smoothstep(-0.10, 0.22, k));
          em = mix(em, vec3(2.7, 0.52, 0.040), smoothstep(0.16, 0.50, k));
          em = mix(em, vec3(4.6, 2.05, 0.48), smoothstep(0.44, 0.84, k));
          em = mix(em, vec3(4.2, 4.6, 5.4), smoothstep(0.82, 1.25, k));
          // ionised gas shows through where the shell is thin
          em *= mix(relief, 1.0, uHeat * 0.75);
          em += vec3(0.01, 0.03, 0.09) * smoothstep(0.42, 0.12, rr) * (1.0 - fil) * (1.0 - uHeat);
          em += mix(vec3(0.85, 0.24, 0.03), vec3(0.8, 0.9, 1.0), uHeat) * smoothstep(0.82, 0.94, rr) * 0.5 * (0.3 + seam);
          float a = 1.0 - exp(-den * dt * 17.0);
          acc += tr * a * em;
          tr *= 1.0 - a * 0.86;
          if (tr < 0.02) break;
        }
        gl_FragColor = vec4(acc * uGain, 1.0 - tr);
      }
    `,
  });
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), march);
  tri.frustumCulled = false;
  const fsScene = new THREE.Scene();
  fsScene.add(tri);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const sheetMat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: target.texture }, uDepth: { value: 50 }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      uniform float uDepth;
      varying vec2 vUv;
      void main() {
        vUv = position.xy * 0.5 + 0.5;
        vec4 c = projectionMatrix * vec4(0.0, 0.0, -uDepth, 1.0);
        gl_Position = vec4(position.xy * c.w, c.z, c.w);
      }
    `,
    fragmentShader: 'uniform sampler2D tMap; uniform float uOpacity; varying vec2 vUv; void main() { gl_FragColor = texture2D(tMap, vUv) * uOpacity; }',
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sheetMat);
  sheet.frustumCulled = false;
  sheet.renderOrder = 1;
  const tmp = new THREE.Vector3();

  return {
    sheet,
    coarser(aspect) {
      if (maxPx < 60000) return;
      maxPx *= 0.6;
      this.resize(aspect);
    },
    resize(aspect) {
      const h = Math.sqrt(maxPx / aspect);
      target.setSize(Math.max(8, Math.round(h * aspect)), Math.max(8, Math.round(h)));
    },
    // o: { center, r, heat, gain, thick, flow, near }
    draw(camera, o) {
      sheet.visible = !!o && o.r > 0.01;
      if (!sheet.visible) return;
      const e = camera.matrixWorld.elements;
      const ky = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      u.uCam.value.copy(camera.position);
      u.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(ky * camera.aspect);
      u.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(ky);
      u.uFwd.value.set(-e[8], -e[9], -e[10]);
      u.uCenter.value.copy(o.center);
      u.uR.value = o.r;
      u.uHeat.value = o.heat;
      u.uGain.value = o.gain ?? 1;
      u.uThick.value = o.thick ?? 1;
      u.uFlow.value = o.flow ?? 0;
      // the sheet follows the front of the cloud, so what the front has passed disappears behind it
      const along = tmp.copy(o.center).sub(camera.position).dot(u.uFwd.value);
      sheetMat.uniforms.uDepth.value = Math.max(o.near ?? 0.6, along - o.r * (o.front ?? 0.78));
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(fsScene, fsCam);
      renderer.setRenderTarget(prev);
    },
  };
}

// ---- the dying star: a boiling surface that swells, reddens and falls in
export function createStar(noise, cells, lite) {
  const group = new THREE.Group();
  const uniforms = {
    tN: { value: noise },
    tC: { value: cells },
    uTime: { value: 0 },
    uCool: { value: 0 },   // 0 yellow star, 1 red supergiant
    uCrush: { value: 0 },  // 1 while it falls in on itself
    uLump: { value: 0 },
    uGain: { value: 1 },
    uCenter: { value: new THREE.Vector3() },
    uR: { value: 1 },
    uGlow: { value: 1 },
  };
  const surf = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uTime, uLump;
      varying vec3 vL; varying vec3 vN; varying vec3 vW;
      ${GLSL_COMMON}
      void main() {
        vL = normalize(position);
        float n = fbm3(vL * 1.7 + uTime * 0.10) - 0.48;
        vec4 wp = modelMatrix * vec4(position * (1.0 + n * uLump), 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      varying vec3 vL; varying vec3 vN; varying vec3 vW;
      uniform sampler3D tN, tC;
      uniform float uTime, uCool, uCrush, uGain;
      ${HEAT_GLSL}
      void main() {
        vec3 p = normalize(vL);
        float t = uTime;
        // slow currents drag everything on the surface along
        vec3 w = vec3(texture(tN, p * 0.55 + t * 0.006).r, texture(tN, p * 0.55 + 0.37).g, texture(tN, p * 0.55 - t * 0.005 + 0.71).r) - 0.5;
        vec3 w2 = vec3(texture(tN, p * 2.1 + 0.2).r, texture(tN, p * 2.1 + 0.5).g, texture(tN, p * 2.1 + 0.8).r) - 0.5;
        vec3 q = p + w * 0.16 + w2 * 0.045;
        // granulation: bright rising cells, dark sinking lanes, in three sizes
        vec2 g0 = texture(tC, q * 0.62 + t * 0.0025).rg;
        vec2 g1 = texture(tC, q * 1.9 + vec3(0.0, t * 0.006, 0.0)).rg;
        vec2 g2 = texture(tC, q * 5.3 - t * 0.010).rg;
        float big = smoothstep(0.02, 0.50, g0.g) * (1.10 - g0.r * 0.7);
        float mid = smoothstep(0.02, 0.45, g1.g) * (1.10 - g1.r * 0.6);
        float fine = smoothstep(0.0, 0.45, g2.g) * (1.10 - g2.r * 0.6);
        float gran = mix(mid * 0.45 + fine * 0.55, big * 0.50 + mid * 0.32 + fine * 0.18, uCool);
        // plasma threads that lie along the currents
        float th = texture(tN, q * vec3(1.6, 5.2, 1.6) + w * 1.6).r;
        float threads = pow(1.0 - abs(2.0 * th - 1.0), 5.0);
        // sunspots: a black heart, a combed grey rim, bright gas crowding around it
        float sp = texture(tN, p * 1.55 + w * 0.12 + 0.13).g * 0.72 + texture(tN, p * 0.7 + 0.55).r * 0.28 + (texture(tN, p * 7.0 + w2 * 0.6).r - 0.5) * 0.075;
        float pen = smoothstep(0.655, 0.685, sp);
        float umb = smoothstep(0.695, 0.720, sp);
        float crowd = smoothstep(0.570, 0.650, sp) * (1.0 - pen);
        float k = 0.44 + 0.56 * gran + 0.13 * threads + 0.20 * crowd * (0.4 + threads);
        k += (texture(tN, p * 0.8 + w * 0.4 + 0.5).r - 0.5) * mix(0.22, 0.44, uCool);
        k *= 1.0 - 0.40 * pen * (0.55 + 0.45 * smoothstep(0.35, 0.65, texture(tN, q * 9.0).g));
        k *= 1.0 - 0.45 * umb;
        k *= mix(1.0, 0.86, uCool);
        float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
        // the edge shows higher, cooler layers
        k *= mix(0.60, 1.0, pow(mu, 0.45));
        vec3 col = novaHeat(k * 1.08) * vec3(1.0, 0.92, 0.85);
        // blue white fire breaks through as the core gives way, along the lanes first
        float lane = 1.0 - min(smoothstep(0.0, 0.50, g0.g), smoothstep(0.0, 0.62, g1.g) * 0.5 + 0.5);
        float br = smoothstep(0.62, 0.98, lane * 0.55 + threads * 0.18 + uCrush * 0.95);
        col = mix(col, vec3(5.0, 6.6, 9.6) * (0.55 + 0.6 * gran), br * smoothstep(0.0, 0.25, uCrush));
        gl_FragColor = vec4(col * uGain * mix(vec3(1.0, 0.72, 0.55), vec3(1.0), pow(mu, 0.5)), 1.0);
      }
    `,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 224, 144), surf);
  group.add(ball);
  const corona = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: 'varying vec3 vW; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      varying vec3 vW;
      uniform sampler3D tN;
      uniform float uTime, uCool, uCrush, uGain, uR, uGlow;
      uniform vec3 uCenter;
      void main() {
        vec3 rd = normalize(vW - cameraPosition);
        vec3 oc = uCenter - cameraPosition;
        float along = dot(oc, rd);
        vec3 c = cameraPosition + rd * along - uCenter;
        float x = length(c) / uR;
        vec3 d = c / max(length(c), 1e-4);
        float s = texture(tN, d * 0.55 + vec3(0.0, uTime * 0.008, 0.0)).r;
        float f = texture(tN, d * 1.9 - x * 0.12 + vec3(uTime * 0.012)).g;
        float o = max(x - 0.96, 0.0);
        // a ragged fringe of small jets right at the edge, long streamers further out
        float jets = texture(tN, d * 7.5 + vec3(uTime * 0.02)).r * texture(tN, d * 3.1 - uTime * 0.015).g;
        float ray = texture(tN, d * 3.4 + 0.3).r;
        float g = exp(-o * (46.0 - 60.0 * jets)) * 2.2 * (0.35 + 2.0 * jets) + exp(-o * 9.0) * 0.75 * (0.4 + f)
                + exp(-o * 2.6) * (0.04 + 1.5 * s * s * f * (0.35 + 1.1 * ray * ray));
        // fades out before the edge of the mesh that carries it
        g *= smoothstep(3.0, 1.7, x);
        vec3 col = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.15, 0.035), uCool);
        col = mix(col, vec3(0.5, 0.75, 1.4), uCrush);
        gl_FragColor = vec4(col * g * uGain * uGlow, 1.0);
      }
    `,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(3.2, 48, 32), corona);
  halo.renderOrder = 2;
  group.add(halo);
  // prominences: bundles of glowing threads that arch from one spot to another
  const ARCHES = lite ? 20 : 44, STRANDS = lite ? 8 : 26, SEG = 44;
  const pg = new THREE.InstancedBufferGeometry();
  const strip = new Float32Array((SEG + 1) * 2 * 3), idx = [];
  for (let i = 0; i <= SEG; i++) {
    strip.set([i / SEG, -1, 0, i / SEG, 1, 0], i * 6);
    if (i < SEG) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  pg.setAttribute('position', new THREE.BufferAttribute(strip, 3));
  pg.setIndex(idx);
  const nA = [], tA = [], rA = [], oA = [];
  const rnd = seeded(77);
  for (let a = 0; a < ARCHES; a++) {
    const z = rnd() * 2 - 1, an = rnd() * Math.PI * 2, rr = Math.sqrt(1 - z * z);
    const n = new THREE.Vector3(Math.cos(an) * rr, z * 0.85, Math.sin(an) * rr).normalize();
    const t = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize();
    const wide = 0.05 + Math.pow(rnd(), 2) * 0.17, high = wide * (0.7 + rnd() * 1.1), ph = rnd() * 6.28;
    for (let k = 0; k < STRANDS; k++) {
      nA.push(n.x, n.y, n.z); tA.push(t.x, t.y, t.z);
      rA.push(wide * (0.78 + rnd() * 0.4), high * (0.55 + rnd() * 0.6), ph, rnd());
      oA.push((rnd() - 0.5) * 2, rnd());
    }
  }
  pg.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(nA), 3));
  pg.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(tA), 3));
  pg.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array(rA), 4));
  pg.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(oA), 2));
  pg.instanceCount = ARCHES * STRANDS;
  const proms = new THREE.Mesh(pg, new THREE.ShaderMaterial({
    uniforms: Object.assign(uniforms, { uErupt: { value: 0 } }),
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 aN, aT; attribute vec4 aQ; attribute vec2 aO;
      uniform float uTime, uErupt;
      varying vec2 vS; varying float vSeed;
      vec3 arch(float s) {
        float a = sin(3.14159 * s);
        float breathe = 0.85 + 0.15 * sin(uTime * 0.35 + aQ.z);
        float throwUp = 1.0 + uErupt * (0.5 + 2.6 * fract(aQ.z * 1.7));
        float ph = (s * 2.0 - 1.0) * aQ.x * (1.0 + 0.35 * uErupt);
        vec3 b = cross(aN, aT);
        vec3 d = normalize(aN * cos(ph) + aT * sin(ph) + b * aO.x * aQ.x * 0.30 * (0.25 + a));
        float h = aQ.y * breathe * throwUp * pow(a, 0.75);
        // the threads are never quite still
        d += b * 0.010 * a * sin(s * 17.0 + uTime * 0.9 + aO.y * 20.0) + aT * 0.008 * a * sin(s * 11.0 - uTime * 0.7 + aO.y * 40.0);
        return d * (0.985 + h);
      }
      void main() {
        float s = position.x;
        vec4 h = modelViewMatrix * vec4(arch(s), 1.0);
        vec4 e = modelViewMatrix * vec4(arch(s + 0.012), 1.0);
        vec3 side = normalize(cross(e.xyz - h.xyz, h.xyz) + 1e-6);
        float w = length(modelViewMatrix[0].xyz) * (0.0007 + 0.0024 * aO.y * aO.y);
        h.xyz += side * position.y * max(w, -h.z * 0.0005);
        vS = position.xy; vSeed = aO.y * 7.0 + aQ.z;
        gl_Position = projectionMatrix * h;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler3D tN; uniform float uTime, uCool, uCrush, uGlow, uErupt;
      varying vec2 vS; varying float vSeed;
      void main() {
        // gas raining down both legs
        float x = abs(vS.x - 0.5);
        float n = texture(tN, vec3(x * 1.5 - uTime * 0.035, vSeed, 0.3)).r;
        float a = pow(max(1.0 - vS.y * vS.y, 0.0), 1.5) * smoothstep(0.30, 0.72, n) * (0.35 + 1.3 * x);
        vec3 col = mix(vec3(1.5, 0.42, 0.08), vec3(1.15, 0.20, 0.03), uCool);
        col = mix(col, vec3(1.6, 2.4, 4.4), uCrush);
        gl_FragColor = vec4(col * a * uGlow * (0.55 + 0.35 * uErupt) * (0.25 + 1.5 * fract(vSeed * 3.7)) * (1.0 - smoothstep(0.55, 0.95, uCrush)), 1.0);
      }
    `,
  }));
  proms.frustumCulled = false;
  proms.renderOrder = 3;
  group.add(proms);
  return {
    group,
    // o: { center, r, time, cool, crush, lump, gain, glow }
    set(o) {
      group.visible = !!o;
      if (!o) return;
      group.position.copy(o.center);
      group.scale.setScalar(o.r);
      uniforms.uCenter.value.copy(o.center);
      uniforms.uR.value = o.r;
      uniforms.uTime.value = o.time;
      uniforms.uCool.value = o.cool;
      uniforms.uCrush.value = o.crush;
      uniforms.uLump.value = o.lump;
      uniforms.uGain.value = o.gain ?? 1;
      uniforms.uGlow.value = o.glow ?? 1;
      uniforms.uErupt.value = o.erupt ?? 0;
    },
  };
}

// ---- breaking things: every piece knows its own centre and a few random numbers,
// the vertex shader flies it away from there as a function of the time since impact
const BREAK_GLSL = /* glsl */`
  attribute vec3 aC;
  attribute vec4 aR;
  uniform float uBreak;   // seconds since the front touched the near side
  uniform float uSweep;   // seconds the front needs to cross the body
  uniform float uSize;    // half the size of the body along the front
  uniform float uSpread;
  uniform vec3 uPush;     // away from the star, in the body's own space
  mat3 novaTurn(vec3 a, float g) {
    float s = sin(g), c = cos(g), k = 1.0 - c;
    return mat3(a.x*a.x*k + c, a.y*a.x*k + a.z*s, a.z*a.x*k - a.y*s,
                a.x*a.y*k - a.z*s, a.y*a.y*k + c, a.z*a.y*k + a.x*s,
                a.x*a.z*k + a.y*s, a.y*a.z*k - a.x*s, a.z*a.z*k + c);
  }
  float novaAge() {
    float d = (dot(aC, uPush) / uSize * 0.5 + 0.5) * uSweep + aR.w * 0.25 * uSweep;
    float a = max(0.0, uBreak - d);
    return a * a / (a + 0.7);
  }
`;
function breakUniforms(o) {
  return {
    uBreak: { value: 0 }, uSweep: { value: o.sweep }, uSize: { value: o.size }, uSpread: { value: o.spread }, uPush: { value: new THREE.Vector3(0, 0, 1) },
  };
}

// a ball cut into jagged pieces that taper toward the middle, so a turning
// piece shows its glowing inside; until it breaks it is a plain sphere
function shatteredSphere(radius, detail, pieces, seed) {
  const src = new THREE.IcosahedronGeometry(1, detail);
  const p = src.attributes.position.array;
  const tris = p.length / 9;
  const rnd = seeded(seed);
  const seeds = [];
  for (let i = 0; i < pieces; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    // uneven weights make big plates next to small splinters
    seeds.push([Math.cos(a) * r, z, Math.sin(a) * r, Math.pow(rnd(), 2) * 0.10, rnd(), rnd(), rnd(), rnd()]);
  }
  // cracks are straight only on average: the ball is cut in slightly bent space
  const wob = (x, y, z) => 0.034 * Math.sin(x * 11 + y * 7 + 1.3) + 0.026 * Math.sin(z * 19 - x * 14) + 0.016 * Math.sin(y * 37 + z * 29) + 0.009 * Math.sin(x * 71 - y * 63);
  const nv = tris * 3;
  const own = new Int32Array(nv);
  const bent = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    const bx = bent[i * 3] = x + wob(x, y, z), by = bent[i * 3 + 1] = y + wob(y, z, x), bz = bent[i * 3 + 2] = z + wob(z, x, y);
    let best = -9;
    for (let k = 0; k < pieces; k++) {
      const c = seeds[k];
      const d = bx * c[0] + by * c[1] + bz * c[2] + c[3];
      if (d > best) { best = d; own[i] = k; }
    }
  }
  // plain growing arrays, packed tightly at the end
  const pos = [], cen = [], nin = [], ran = [];
  const put = (x, y, z, nx, ny, nz, s, inside) => {
    pos.push(x * radius, y * radius, z * radius);
    cen.push(s[0] * radius * 0.82, s[1] * radius * 0.82, s[2] * radius * 0.82);
    nin.push(nx * 127, ny * 127, nz * 127, inside * 127);
    ran.push(s[4] * 255, s[5] * 255, s[6] * 255, s[7] * 255);
  };
  // a point below the surface, k = 0 on top, 1 on the rough underside of the plate
  const under = (v, s, k) => {
    const x = v[0], y = v[1], z = v[2];
    const q = 1 - k * (0.36 - s[4] * 0.12) + k * 1.3 * wob(x * 1.7, y * 1.7, z * 1.7) + (k > 0 && k < 1 ? 0.6 * wob(y * 3, z * 3, x * 3) : 0);
    const m = 0.34 * k * k + (k > 0 && k < 1 ? 1.2 * wob(z * 4, x * 4, y * 4) : 0);
    return [(x + (s[0] - x) * m) * q, (y + (s[1] - y) * m) * q, (z + (s[2] - z) * m) * q];
  };
  const face = (a, b, c, s, ia, ib, ic) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    // normals look out of the piece
    const f = (nx * (a[0] - s[0] * 0.82) + ny * (a[1] - s[1] * 0.82) + nz * (a[2] - s[2] * 0.82) < 0 ? -1 : 1) / l;
    nx *= f; ny *= f; nz *= f;
    put(a[0], a[1], a[2], nx, ny, nz, s, ia);
    put(b[0], b[1], b[2], nx, ny, nz, s, ib);
    put(c[0], c[1], c[2], nx, ny, nz, s, ic);
  };
  const DEPTHS = [0, 0.34, 1];
  const emit = (poly, s) => {
    for (let k = 1; k + 1 < poly.length; k++) {
      const tri = [poly[0].v, poly[k].v, poly[k + 1].v];
      for (const v of tri) put(v[0], v[1], v[2], v[0], v[1], v[2], s, 0);
      const d = tri.map((v) => under(v, s, 1));
      face(d[0], d[1], d[2], s, 1, 1, 1);
    }
    for (let k = 0; k < poly.length; k++) {
      if (!poly[k].cut) continue;
      const a = poly[k].v, b = poly[(k + 1) % poly.length].v;
      for (let h = 0; h + 1 < DEPTHS.length; h++) {
        const h0 = DEPTHS[h], h1 = DEPTHS[h + 1];
        const a0 = under(a, s, h0), b0 = under(b, s, h0), a1 = under(a, s, h1), b1 = under(b, s, h1);
        const i0 = Math.max(0.04, h0), i1 = h1;
        face(a0, b0, a1, s, i0, i0, i1);
        face(b0, b1, a1, s, i0, i1, i1);
      }
    }
  };
  for (let t = 0; t < tris; t++) {
    const set = [...new Set([own[t * 3], own[t * 3 + 1], own[t * 3 + 2]])];
    const corner = (k) => { const o = (t * 3 + k) * 3; return [p[o], p[o + 1], p[o + 2]]; };
    if (set.length === 1) { emit([0, 1, 2].map((k) => ({ v: corner(k), cut: false })), seeds[set[0]]); continue; }
    // a triangle on a border: cut it exactly along the lines between the pieces
    const reach = (k) => { const o = (t * 3 + k) * 3; return set.map((i) => bent[o] * seeds[i][0] + bent[o + 1] * seeds[i][1] + bent[o + 2] * seeds[i][2] + seeds[i][3]); };
    const tri = [0, 1, 2].map((k) => ({ v: corner(k), f: reach(k), cut: false }));
    for (let i = 0; i < set.length; i++) {
      let poly = tri;
      for (let j = 0; j < set.length && poly.length; j++) {
        if (j === i) continue;
        const next = [];
        for (let k = 0; k < poly.length; k++) {
          const a = poly[k], b = poly[(k + 1) % poly.length];
          const da = a.f[i] - a.f[j], db = b.f[i] - b.f[j];
          if (da >= 0) next.push(a);
          if ((da >= 0) !== (db >= 0)) {
            const w = da / (da - db);
            // leaving the piece: the edge that starts here runs along the cut
            next.push({ v: a.v.map((x, n) => x + (b.v[n] - x) * w), f: a.f.map((x, n) => x + (b.f[n] - x) * w), cut: da >= 0 ? true : a.cut });
          }
        }
        poly = next;
      }
      if (poly.length > 2) emit(poly, seeds[set[i]]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(cen), 3));
  g.setAttribute('aNI', new THREE.BufferAttribute(new Int8Array(nin), 4, true));
  g.setAttribute('aR', new THREE.BufferAttribute(new Uint8Array(ran), 4, true));
  src.dispose();
  return g;
}

function swap(code, find, put) {
  if (!code.includes(find)) throw new Error(`supernova: planet shader changed, missing "${find}"`);
  return code.replace(find, () => put);
}

// Take one of the site's planet materials and doom it: the same surface, plus a
// burning front that crosses it and the break up above
export function doomPlanet(srcMat, { radius, detail, pieces, seed, spread, sweep, noise, cells, relief = 1 }) {
  const mat = srcMat.clone();
  const own = { ...breakUniforms({ size: radius, spread, sweep }), uBurn: { value: 0 }, uMolten: { value: 1 }, uFlare: { value: 0 },
    tN: { value: noise }, tC: { value: cells }, uRelief: { value: relief }, uWrap: { value: 0 } };
  Object.assign(mat.uniforms, own);
  mat.transparent = false;
  mat.side = THREE.DoubleSide;
  mat.vertexShader = /* glsl */`
    varying vec3 vWorldPos; varying vec3 vWorldNorm; varying vec3 vLocalPos; varying float vIn; varying float vAge; varying vec3 vRaw;
    attribute vec4 aNI;
    uniform float uBurn;
    ${BREAK_GLSL}
    void main() {
      vLocalPos = normalize(position);
      vIn = aNI.w;
      vRaw = position / uSize;
      float e = novaAge();
      vAge = e;
      mat3 R = novaTurn(normalize(aR.xyz - 0.5 + 1e-3), e * (0.15 + aR.w * 1.1));
      vec3 dir = normalize(aC);
      // the ground heaves where the front passes
      float fr = uBurn * 2.7 - 1.35 - dot(vLocalPos, uPush);
      vec3 at = position * (1.0 + 0.016 * exp(-fr * fr * 26.0) * step(0.0001, uBurn));
      vec3 p = aC + R * (at - aC) + (dir * (0.25 + 0.75 * aR.x) + uPush * (0.25 + 1.1 * aR.y)) * e * uSpread;
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorldPos = wp.xyz;
      vWorldNorm = normalize(mat3(modelMatrix) * (R * aNI.xyz));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const out = srcMat.fragmentShader.includes('gl_FragColor = vec4(col, uVis);') ? 'gl_FragColor = vec4(col, uVis);' : 'gl_FragColor = vec4(col, 1.0);';
  let code = swap(srcMat.fragmentShader, 'void main() {', /* glsl */`
      varying float vIn; varying float vAge; varying vec3 vRaw;
      uniform float uBurn, uMolten, uFlare, uRelief, uWrap, uSize;
      uniform vec3 uPush;
      uniform highp sampler3D tN, tC;
      ${HEAT_GLSL}
      float novaHeight(vec3 q) {
        return texture(tN, q * 1.1).r * 0.55 + texture(tN, q * 3.3).g * 0.27 + texture(tN, q * 9.1).r * 0.13 + texture(tN, q * 23.0).g * 0.05;
      }
      // mountains and valleys that catch the light
      vec3 novaRelief(vec3 n) {
        if (vIn > 0.005) return n;
        vec3 q = vLocalPos, dx = dFdx(q), dy = dFdy(q);
        float h = novaHeight(q), hx = novaHeight(q + dx) - h, hy = novaHeight(q + dy) - h;
        vec3 px = dFdx(vWorldPos), py = dFdy(vWorldPos);
        vec3 r1 = cross(py, n), r2 = cross(n, px);
        float det = dot(px, r1);
        vec3 grad = sign(det) * (hx * r1 + hy * r2) * uRelief * 0.16 * uSize;
        vec3 m = abs(det) * n - grad;
        float l = length(m);
        return l > 1e-12 && l < 1e6 ? m / l : n;
      }
      void main() {`);
  code = swap(code, 'vec3 N = normalize(vWorldNorm);', 'vec3 N = novaRelief(normalize(vWorldNorm));');
  // a wall of fire is a very large lamp: its light reaches around the edge
  code = swap(code, 'float ndl = dot(N, L);', 'float ndl = (dot(N, L) + uWrap) / (1.0 + uWrap);');
  if (code.includes('vec3 p = vLocalPos;') && code.includes('uType')) {
    // gas giants get real eddies in their bands
    code = swap(code, 'vec3 p = vLocalPos;', /* glsl */`vec3 p = vLocalPos;
        if (uType > 0.5 && uType < 2.5) {
          vec3 e1 = vec3(texture(tN, p * vec3(1.0, 2.6, 1.0)).r, texture(tN, p * vec3(1.0, 2.6, 1.0) + 0.4).g, texture(tN, p * vec3(1.0, 2.6, 1.0) + 0.7).r) - 0.5;
          vec3 e2 = vec3(texture(tN, p * vec3(3.4, 8.0, 3.4) + e1 * 0.7).r, texture(tN, p * vec3(3.4, 8.0, 3.4) + 0.4 + e1 * 0.7).g, 0.5) - 0.5;
          p += e1 * 0.085 + e2 * 0.034;
        }`);
  }
  if (code.includes('vec3 H = normalize(L + V);') && code.includes('uType')) {
    code = swap(code, 'vec3 H = normalize(L + V);', /* glsl */`
        if (uType > 0.5 && uType < 2.5) {
          float s1 = texture(tN, p * vec3(1.2, 7.0, 1.2)).r, s2 = texture(tN, p * vec3(4.0, 22.0, 4.0) + 0.3).g;
          albedo *= mix(0.42, 1.55, smoothstep(0.30, 0.70, s1 * 0.62 + s2 * 0.38));
        }
        vec3 H = normalize(L + V);`);
  }
  mat.fragmentShader = swap(code, out, /* glsl */`
        {
          float facing = -dot(vLocalPos, uPush);
          vec3 wv = vec3(texture(tN, vLocalPos * 0.8).r, texture(tN, vLocalPos * 0.8 + 0.4).g, texture(tN, vLocalPos * 0.8 + 0.7).r) - 0.5;
          float n1 = texture(tN, vLocalPos * 2.3 + wv * 0.4).r;
          float n2 = texture(tN, vLocalPos * 7.5).g;
          float front = uBurn * 2.7 - 1.35 + facing + (n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.10;
          float gone = smoothstep(-0.02, 0.07, front);
          float sunward = max(dot(N, normalize(uSunDir)) * 0.75 + 0.25, 0.0);
          // the light arrives first and bleaches the side that looks at the star
          col += (col * 5.0 + vec3(0.20, 0.17, 0.14) * (0.5 + n2)) * uFlare * smoothstep(0.0, 1.0, sunward);
          // forests, cities and air catch fire just ahead of the front
          float ahead = smoothstep(-0.34, -0.02, front) * (1.0 - gone) * step(0.0001, uBurn);
          float spots = smoothstep(0.62, 0.78, texture(tN, vLocalPos * 11.0 + wv).r + ahead * 0.22);
          col = mix(col, col * 0.25, ahead * 0.7) + novaHeat(0.75 * spots * ahead + 0.2 * ahead * n2) * ahead * 1.5;
          // behind it a sea of rock: dark plates drifting apart on glowing seams
          vec3 lp = vLocalPos + wv * 0.10;
          vec2 c1 = texture(tC, lp * 0.62).rg;
          vec2 c2 = texture(tC, lp * 1.75 + 0.3).rg;
          vec2 c3 = texture(tC, lp * 5.2 + 0.6).rg;
          float fresh = exp(-max(front, 0.0) * 2.6);
          float seam = exp(-c1.g * 13.0) + exp(-c2.g * 11.0) * (0.35 + 0.65 * n1) * 0.85 + exp(-c3.g * 7.0) * 0.38 * smoothstep(0.42, 0.66, n1);
          float heat = seam * (0.34 + 0.66 * n1) * (0.58 + 0.42 * fresh) + fresh * (0.10 + 0.80 * n2 * n1) + smoothstep(0.64, 0.86, n1) * 0.34;
          float crust = 0.35 + 0.65 * smoothstep(0.0, 0.5, c2.g) * (0.55 + 0.9 * n2);
          vec3 plate = vec3(0.060, 0.043, 0.036) * crust * (0.25 + 2.6 * sunward);
          vec3 sea = plate + novaHeat(heat * (0.62 + 0.38 * uMolten)) * (0.35 + 0.65 * uMolten);
          col = mix(col, sea, gone);
          float rim = exp(-front * front * 420.0) * 1.0 + exp(-front * front * 46.0) * 0.22;
          col += vec3(4.6, 2.5, 1.05) * rim * (0.35 + 1.3 * n2) * step(0.0001, uBurn);
          if (vIn > 0.005) {
            // broken rock: strata under the crust, molten toward the core
            float n3 = texture(tN, vRaw * 2.6).r, n4 = texture(tN, vRaw * 8.0 + 0.3).g, n5 = texture(tN, vRaw * 21.0).r;
            float depth = clamp(1.0 - length(vRaw), 0.0, 1.0) / 0.42;
            float strata = texture(tN, vec3(length(vRaw) * 9.0, n3 * 0.35, 0.2)).r;
            vec2 k1 = texture(tC, vRaw * 1.6 + n3 * 0.12).rg;
            float cool = smoothstep(0.2, 3.6, vAge);
            float hot = depth * 0.62 + (n3 - 0.5) * 0.7 + exp(-k1.g * 9.0) * 0.42 + (n4 - 0.5) * 0.35 - cool * 0.34;
            vec3 nf = normalize(vWorldNorm + (vec3(n4, n5, n3) - 0.5) * 0.9);
            float lit = 0.18 + 1.9 * max(dot(nf, normalize(uSunDir)) * 0.7 + 0.3, 0.0);
            col = mix(vec3(0.060, 0.040, 0.031), vec3(0.150, 0.092, 0.058), strata) * (0.35 + 1.1 * n5) * lit;
            col += novaHeat(hot) * (0.45 + 0.55 * uMolten) * (0.7 + 0.5 * n4);
          }
          float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
          if (l2 > 12.0) col *= 12.0 / l2;
        }
        gl_FragColor = vec4(col, 1.0);`);
  const mesh = new THREE.Mesh(shatteredSphere(radius, detail, pieces, seed), mat);
  mesh.frustumCulled = false;
  // what the plates were floating on
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.60, 96, 64), new THREE.ShaderMaterial({
    uniforms: { tN: own.tN, tC: own.tC, uBreak: own.uBreak },
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vW; void main() { vL = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler3D tN, tC; uniform float uBreak;
      varying vec3 vL; varying vec3 vN; varying vec3 vW;
      ${HEAT_GLSL}
      void main() {
        float n = texture(tN, vL * 1.4 + uBreak * 0.02).r, m = texture(tN, vL * 4.2 + n * 0.3).g;
        vec2 c = texture(tC, vL * 0.9 + n * 0.12).rg;
        float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
        gl_FragColor = vec4(novaHeat(0.36 + 0.42 * n + 0.34 * m - 0.40 * smoothstep(0.05, 0.5, c.g) + mu * 0.12 - uBreak * 0.03) * smoothstep(0.0, 0.3, uBreak), 1.0);
      }
    `,
  }));
  core.visible = false;
  mesh.add(core);
  return { mesh, mat, core, u: mat.uniforms };
}

// fade a halo, cloud or ring shader out with one extra uniform
export function fadeable(mat) {
  mat.uniforms = { ...mat.uniforms, uKeep: { value: 1 }, uScorch: { value: 0 } };
  const i = mat.fragmentShader.lastIndexOf('}');
  mat.fragmentShader = swap(mat.fragmentShader, 'void main() {', 'uniform float uKeep; uniform float uScorch; void main() {').replace(/}\s*$/, /* glsl */`
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.38, 0.12) * dot(gl_FragColor.rgb, vec3(0.6)) * 2.4, uScorch);
      gl_FragColor *= uKeep;
    }`);
  if (i < 0) throw new Error('supernova: no shader body');
  return mat;
}

// Bake a finished model (the station) into one mesh per material whose pieces can
// fly apart. Small parts stay whole, big ones are cut on a grid.
export function doomModel(root, { size, spread, sweep, cell = 0.75 }) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const byMat = new Map();
  const m = new THREE.Matrix4(), im = new THREE.Matrix4();
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  let serial = 1;
  const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  // which torn piece a spot belongs to: the nearest of a cloud of loosely placed points
  const shardOf = (q, size) => {
    const ix = Math.floor(q.x / size), iy = Math.floor(q.y / size), iz = Math.floor(q.z / size);
    let best = 1e9, id = '';
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) {
      const x = ix + a, y = iy + b, z = iz + e, h = x * 57 + y * 113 + z * 197;
      const d = (x + hash(h, 1) - q.x / size) ** 2 + (y + hash(h, 2) - q.y / size) ** 2 + (z + hash(h, 3) - q.z / size) ** 2 - hash(h, 4) * 0.5;
      if (d < best) { best = d; id = `${x},${y},${z}`; }
    }
    return id;
  };
  // big flat faces are split until a tear through them can be ragged
  const refine = (g, max) => {
    const names = Object.keys(g.attributes);
    const src = names.map((n) => g.attributes[n]);
    const at = names.indexOf('position');
    const out = names.map(() => []);
    const lim = max * max;
    let made = 0;
    const walk = (A, B, C, depth) => {
      const len = (P, Q) => (P[at][0] - Q[at][0]) ** 2 + (P[at][1] - Q[at][1]) ** 2 + (P[at][2] - Q[at][2]) ** 2;
      const ab = len(A, B), bc = len(B, C), ca = len(C, A), top = Math.max(ab, bc, ca);
      if (top <= lim || depth > 9 || made > 60000) { made++; for (const P of [A, B, C]) P.forEach((v, i) => out[i].push(...v)); return; }
      const half = (P, Q) => P.map((v, i) => v.map((x, n) => (x + Q[i][n]) / 2));
      if (top === ab) { const M = half(A, B); walk(A, M, C, depth + 1); walk(M, B, C, depth + 1); }
      else if (top === bc) { const M = half(B, C); walk(A, B, M, depth + 1); walk(A, M, C, depth + 1); }
      else { const M = half(C, A); walk(A, B, M, depth + 1); walk(M, B, C, depth + 1); }
    };
    const vert = (i) => src.map((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)));
    for (let i = 0; i < src[at].count; i += 3) walk(vert(i), vert(i + 1), vert(i + 2), 0);
    const r = new THREE.BufferGeometry();
    names.forEach((n, i) => r.setAttribute(n, new THREE.BufferAttribute(new Float32Array(out[i]), src[i].itemSize)));
    return r;
  };
  const bake = (geo, mat, matrix) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(matrix);
    g = refine(g, cell * 0.42);
    const p = g.attributes.position;
    const n = p.count;
    const cells = new Map();
    const id = new Array(n / 3);
    g.computeBoundingSphere();
    const whole = g.boundingSphere.radius < cell * 0.7;
    const base = serial++;
    for (let t = 0; t < n / 3; t++) {
      c.set(0, 0, 0);
      for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(p, t * 3 + k));
      c.divideScalar(3);
      const k = whole ? 'w' : shardOf(c, cell);
      id[t] = k;
      let e = cells.get(k);
      if (!e) cells.set(k, e = { s: new THREE.Vector3(), n: 0, r: cells.size + base * 57 });
      e.s.add(c); e.n++;
    }
    const cen = new Float32Array(n * 3), ran = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const e = cells.get(id[Math.floor(i / 3)]);
      cen[i * 3] = e.s.x / e.n; cen[i * 3 + 1] = e.s.y / e.n; cen[i * 3 + 2] = e.s.z / e.n;
      for (let k = 0; k < 4; k++) ran[i * 4 + k] = hash(e.r, k + 1);
    }
    g.setAttribute('aC', new THREE.BufferAttribute(cen, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(ran, 4));
    if (!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat).push(g);
  };
  root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); bake(o.geometry, o.material, im.premultiply(m)); }
    } else bake(o.geometry, o.material, m);
  });
  const group = new THREE.Group();
  const u = { ...breakUniforms({ size, spread, sweep }), uGlow: { value: 0 } };
  const lamps = [];
  for (const [src, list] of byMat) {
    const mat = src.clone();
    mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${BREAK_GLSL}\nvarying float vHot; varying float vChar;`)
        .replace('#include <begin_vertex>', /* glsl */`
          float nE = novaAge();
          mat3 nR = novaTurn(normalize(aR.xyz - 0.5 + 1e-3), nE * (0.4 + aR.w * 3.2));
          vec3 transformed = aC + nR * (position - aC) + (normalize(aC + 1e-3) * (aR.x * 0.8) + uPush * (0.4 + 1.5 * aR.y) + (aR.zxy - 0.5) * 0.9) * nE * uSpread;
          vHot = smoothstep(0.0, 0.25, nE) * exp(-nE * 0.32) * (0.3 + aR.z);
          vChar = smoothstep(0.0, 0.9, nE) * (0.62 + 0.36 * aR.y);
        `);
      if (sh.vertexShader.includes('#include <defaultnormal_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace('#include <defaultnormal_vertex>', /* glsl */`
          objectNormal = novaTurn(normalize(aR.xyz - 0.5 + 1e-3), novaAge() * (0.4 + aR.w * 3.2)) * objectNormal;
          #include <defaultnormal_vertex>`);
      }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow;\nvarying float vHot; varying float vChar;')
        .replace('#include <opaque_fragment>', /* glsl */`
          // burnt black, only the freshly torn metal glows
          outgoingLight *= 1.0 - vChar;
          outgoingLight += vec3(1.0, 0.30, 0.07) * vHot * vHot * 0.55 + vec3(1.0, 0.42, 0.16) * uGlow;
          #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'nova-break';
    if (mat.emissive && mat.emissiveMap) lamps.push(mat);
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return { group, u, lamps };
}

// ---- rocks: tumbling boulders and gravel, glowing where they broke off
export function createRocks(count, seed, noise, cells) {
  const rnd = seeded(seed);
  const base = new THREE.IcosahedronGeometry(1, 3);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', base.attributes.position);
  const dir = new Float32Array(count * 3), ran = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    dir.set([Math.cos(a) * r, z, Math.sin(a) * r], i * 3);
    ran.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  g.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3));
  g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(ran, 4));
  g.instanceCount = count;
  const u = {
    tN: { value: noise }, tC: { value: cells },
    uOrigin: { value: new THREE.Vector3() }, uFrom: { value: 0 }, uAge: { value: 0 }, uSpeed: { value: 1 }, uPush: { value: new THREE.Vector3() },
    uSizeR: { value: 0.1 }, uLife: { value: 5 }, uSunDir: { value: new THREE.Vector3(0, 0, 1) }, uTint: { value: new THREE.Color(1, 0.62, 0.36) },
  };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */`
      attribute vec3 aDir; attribute vec4 aRnd;
      uniform vec3 uOrigin, uPush; uniform float uFrom, uAge, uSpeed, uSizeR, uLife;
      varying vec3 vP; varying vec3 vW; varying float vA; varying float vSeed;
      mat3 turn(vec3 a, float g) { float s = sin(g), c = cos(g), k = 1.0 - c; return mat3(a.x*a.x*k+c, a.y*a.x*k+a.z*s, a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s, a.y*a.y*k+c, a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, a.z*a.z*k+c); }
      void main() {
        float a = max(uAge - aRnd.w * 0.35, 0.0);
        float ease = a * a / (a + 0.5);
        vec3 q = position;
        // no two alike: knocked flat, chipped and dented
        vec3 k = aRnd.xyz * 6.0 + 1.0;
        q *= 1.0 + 0.24 * sin(dot(q, k.yzx) * 1.9 + k.x * 3.0) + 0.15 * sin(dot(q, k.zxy) * 3.7 + k.y * 5.0) + 0.07 * sin(dot(q, k) * 7.0);
        for (int i = 0; i < 3; i++) {
          vec3 cn = normalize(sin(k * (2.3 + float(i) * 1.7)) + 1e-3);
          float over = dot(q, cn) - 0.62;
          if (over > 0.0) q -= cn * over;
        }
        q *= mix(vec3(1.0), vec3(1.35, 0.72, 0.95), aRnd.y);
        vP = q; vSeed = aRnd.z;
        float size = uSizeR * (0.10 + 0.95 * pow(aRnd.x, 5.0)) * step(0.0001, uAge) * smoothstep(uLife, uLife * 0.8, uAge);
        mat3 R = turn(normalize(aRnd.xyz - 0.5 + 1e-3), a * (0.5 + 3.0 * aRnd.w * (1.0 - 0.7 * aRnd.x)) + aRnd.y * 6.28);
        vec3 p = R * q * size + uOrigin + aDir * (uFrom * (0.72 + 0.28 * aRnd.y) + uSpeed * (0.15 + 0.85 * aRnd.z * aRnd.z) * ease) + uPush * (0.2 + aRnd.y) * ease;
        vW = p; vA = a;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler3D tN, tC; uniform vec3 uSunDir, uTint;
      varying vec3 vP; varying vec3 vW; varying float vA; varying float vSeed;
      ${HEAT_GLSL}
      void main() {
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        vec3 V = normalize(cameraPosition - vW);
        if (dot(n, V) < 0.0) n = -n;
        vec3 q = vP * 0.35 + vSeed * 3.0;
        float a = texture(tN, q).r, b = texture(tN, q * 4.0).g, c = texture(tN, q * 13.0).r;
        n = normalize(n + (vec3(b, c, a) - 0.5) * 0.8);
        float d = max(dot(n, uSunDir) * 0.8 + 0.2, 0.0);
        vec3 col = mix(vec3(0.045, 0.032, 0.027), vec3(0.15, 0.10, 0.07), b) * (0.4 + c) * (0.12 + 3.0 * d * uTint);
        float cr = exp(-texture(tC, q * 0.8).g * 8.0);
        float cool = exp(-vA * (0.25 + 0.5 * vSeed));
        col += novaHeat((0.55 * cr + 0.75 * smoothstep(0.42, 0.72, a)) * cool * (0.5 + 0.7 * vSeed) + 0.12 * cool);
        col += uTint * pow(1.0 - max(dot(n, V), 0.0), 4.0) * 0.5 * smoothstep(-0.3, 0.6, dot(n, uSunDir));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, u };
}

// ---- streaks: thousands of sparks on straight lines, stretched along their flight
export function createStreaks(count, seed, colA, colB) {
  const rnd = seeded(seed);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]), 3));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  const dir = new Float32Array(count * 3), ran = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    dir.set([Math.cos(a) * r, z, Math.sin(a) * r], i * 3);
    ran.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  g.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3));
  g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(ran, 4));
  g.instanceCount = count;
  const u = {
    uOrigin: { value: new THREE.Vector3() },
    uFrom: { value: 0 },     // radius of the body the sparks leave
    uAge: { value: 0 },
    uSpeed: { value: 10 },
    uPush: { value: new THREE.Vector3() },
    uWidth: { value: 0.05 },
    uLen: { value: 0.12 },
    uLife: { value: 4 },
    uInward: { value: 0 },
    uGain: { value: 1 },
    uA: { value: new THREE.Color(...colA) },
    uB: { value: new THREE.Color(...colB) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 aDir; attribute vec4 aRnd;
      uniform vec3 uOrigin, uPush;
      uniform float uFrom, uAge, uSpeed, uWidth, uLen, uLife, uInward;
      varying vec2 vS; varying float vK; varying float vT;
      vec3 at(float a) {
        float s = 0.18 + 0.82 * aRnd.x * aRnd.x;
        // inward: the sparks fall back into the middle instead
        float d = uInward > 0.5 ? max(0.0, uFrom * (1.0 + aRnd.y * 1.6) - uSpeed * s * a * a) : uFrom + uSpeed * s * a;
        return uOrigin + aDir * d + uPush * (0.3 + aRnd.z) * a;
      }
      void main() {
        float a = uAge - aRnd.w * uLife * 0.12;
        float on = step(0.0, a);
        vec4 h = viewMatrix * vec4(at(max(a, 0.0)), 1.0);
        vec4 b = viewMatrix * vec4(at(max(a - uLen * (0.4 + aRnd.y), 0.0)), 1.0);
        vec3 line = h.xyz - b.xyz;
        vec3 side = cross(line, h.xyz);
        side = normalize(side + 1e-5);
        vec3 p = mix(b.xyz, h.xyz, position.x);
        // never thinner than about a pixel, so distant sparks do not crawl
        float w = max(uWidth * (0.4 + aRnd.z), -p.z * 0.0009);
        p += side * position.y * w;
        vS = position.xy;
        vT = aRnd.y;
        vK = on * smoothstep(uLife * (0.55 + 0.45 * aRnd.w), 0.0, a) * smoothstep(0.3, 2.0, -p.z);
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uA, uB; uniform float uGain;
      varying vec2 vS; varying float vK; varying float vT;
      void main() {
        float a = (1.0 - vS.y * vS.y) * vS.x * vS.x * vK;
        gl_FragColor = vec4(mix(uA, uB, vT) * a * uGain, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  return { mesh, u };
}

// ---- the shock: a thin glass like shell racing ahead of the fire
export function createShell(noise) {
  const u = { tN: { value: noise }, uGain: { value: 1 }, uTint: { value: new THREE.Color(0.6, 0.8, 1.0) }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vL; varying vec3 vW; varying vec3 vN; void main() { vL = position; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler3D tN; uniform float uGain, uTime; uniform vec3 uTint;
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float n = texture(tN, vL * 0.7 + uTime * 0.01).r * 0.6 + texture(tN, vL * 2.6).g * 0.4;
        float g = pow(f, 9.0) * 2.4 + pow(f, 3.0) * 0.16 * n;
        gl_FragColor = vec4(uTint * g * (0.45 + n) * uGain, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return { mesh, u };
}

// ---- a world losing its air: a hood on the lit side that streams away behind it
export function createTail(noise) {
  const u = { tN: { value: noise }, uTime: { value: 0 }, uGain: { value: 0 }, uLen: { value: 4 }, uTint: { value: new THREE.Color(1.0, 0.45, 0.18) } };
  const geo = new THREE.SphereGeometry(1, 96, 96);
  geo.rotateX(Math.PI / 2); // poles along z, z is the way downwind
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uLen;
      varying vec3 vL; varying vec3 vW; varying vec3 vN; varying float vD;
      void main() {
        vL = position;
        float d = max(position.z, 0.0);
        vD = d;
        vec3 p = position;
        p.xy *= 1.06 + d * 0.35;
        p.z = position.z * 1.05 + d * d * uLen;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        // the true normal of the stretched hood, so it can fade out exactly at its outline
        float z = position.z, on = step(0.0, z), q2 = max(1.0 - z * z, 0.0);
        vec3 n = vec3(position.xy * (1.05 + 2.0 * d * uLen), z * (1.06 + d * 0.35) - q2 * 0.35 * on) * vec3(1.06 + d * 0.35, 1.06 + d * 0.35, 1.0);
        vec3 sc = vec3(dot(modelMatrix[0].xyz, modelMatrix[0].xyz), dot(modelMatrix[1].xyz, modelMatrix[1].xyz), dot(modelMatrix[2].xyz, modelMatrix[2].xyz));
        vN = normalize(mat3(modelMatrix) * (n / sc));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler3D tN; uniform float uTime, uGain; uniform vec3 uTint;
      varying vec3 vL; varying vec3 vW; varying vec3 vN; varying float vD;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        vec2 r = normalize(vL.xy + 1e-4);
        float s = texture(tN, vec3(r * 0.9, vD * 0.35 - uTime * 0.35)).r;
        float s2 = texture(tN, vec3(r * 2.6, vD * 0.5 - uTime * 0.6)).g;
        float s3 = texture(tN, vec3(r * 6.0, vD * 0.9 - uTime * 0.9)).r;
        // thickest just inside the outline and gone at the outline itself: gas, not glass
        f = clamp(f, 0.0, 1.0);
        float body = smoothstep(0.10, 0.70, f) * smoothstep(1.0, 0.62, f);
        float a = body * smoothstep(0.38, 0.86, s * 0.50 + s2 * 0.36 + s3 * 0.26) * 1.7;
        a += smoothstep(0.3, 0.8, f) * smoothstep(1.0, 0.70, f) * smoothstep(0.25, -0.9, vL.z) * 0.8 * (0.2 + 1.2 * s2);
        a *= smoothstep(1.0, 0.25, vD) * (0.35 + 0.65 * smoothstep(-1.0, 0.1, vL.z));
        gl_FragColor = vec4(mix(uTint, vec3(1.0, 0.85, 0.7), s2 * 0.4) * a * uGain, 1.0);
      }
    `,
  });
  // three hoods inside each other blur into one body of gas
  const mesh = new THREE.Group();
  for (const [k, l] of [[1, 1], [1.10, 0.86], [1.24, 0.70]]) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(k, k, k * l);
    m.rotation.z = k * 9;
    m.frustumCulled = false;
    m.renderOrder = 3;
    mesh.add(m);
  }
  mesh.visible = false;
  return { mesh, u };
}
