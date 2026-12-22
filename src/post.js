import * as THREE from 'three';
import { GLSL_COMMON } from './glsl.js';

function rt(w, h, opts = {}) {
  return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: !!opts.depth,
    stencilBuffer: false,
    samples: opts.samples || 0,
  });
}

const fsGeo = new THREE.PlaneGeometry(2, 2);
const fsScene = new THREE.Scene();
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsMesh = new THREE.Mesh(fsGeo, new THREE.MeshBasicMaterial());
fsMesh.frustumCulled = false;
fsScene.add(fsMesh);

function fsPass(renderer, target, mat) {
  fsMesh.material = mat;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, fsCam);
}

export function createSpacePostChain(renderer, width, height) {
  let W = width;
  let H = height;

  const maxSamples = Math.min(8, renderer.capabilities.maxSamples || 4);
  let sceneRT = rt(W, H, { samples: maxSamples, depth: true });
  let bloomRTs = [
    rt(W >> 1, H >> 1),
    rt(W >> 2, H >> 2),
    rt(W >> 3, H >> 3),
    rt(W >> 4, H >> 4),
  ];
  let streakRT = rt(W >> 2, H >> 2);
  let streakPrevRT = rt(W >> 2, H >> 2);
  let shaftRT = rt(W >> 2, H >> 2);

  const bloomDownMat = new THREE.ShaderMaterial({
    uniforms: {
      tSrc:   { value: null },
      uTexel: { value: new THREE.Vector2() },
      uFirst: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform sampler2D tSrc;
      uniform vec2 uTexel;
      uniform float uFirst;

      vec3 softThresh(vec3 c) {
        float l = max(c.r, max(c.g, c.b));
        float rq = clamp(l - 0.85, 0.0, 1.6);
        rq = (rq * rq) / 3.2;
        return c * (max(rq, l - 1.05) / max(l, 0.0001));
      }

      vec3 safeCol(vec3 c) {
        // NaN goes to black and infinite half float pixels are capped so they cannot spread
        c = mix(c, vec3(0.0), bvec3(isnan(c.r), isnan(c.g), isnan(c.b)));
        return min(c, vec3(65000.0));
      }

      void main() {
        vec2 t = uTexel;
        vec3 a = safeCol(texture2D(tSrc, vUv + vec2(-t.x, -t.y)).rgb);
        vec3 b = safeCol(texture2D(tSrc, vUv + vec2( t.x, -t.y)).rgb);
        vec3 c = safeCol(texture2D(tSrc, vUv + vec2(-t.x,  t.y)).rgb);
        vec3 d = safeCol(texture2D(tSrc, vUv + vec2( t.x,  t.y)).rgb);
        vec3 e = safeCol(texture2D(tSrc, vUv).rgb);
        vec3 col = (a + b + c + d) * 0.125 + e * 0.5;
        if (uFirst > 0.5) col = softThresh(col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // Anamorphic cyan-blue horizontal streaks (sampled from blurred bloomRTs[2] -> silky smooth, zero dots)
  const streakMat = new THREE.ShaderMaterial({
    uniforms: {
      tSrc:   { value: bloomRTs[2].texture },
      tPrev:  { value: streakPrevRT.texture },
      uTexel: { value: new THREE.Vector2(8 / W, 8 / H) },
      uBlend: { value: 0.25 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform sampler2D tSrc;
      uniform sampler2D tPrev;
      uniform vec2 uTexel;
      uniform float uBlend;

      void main() {
        vec3 acc = vec3(0.0);
        for (int i = -18; i <= 18; i++) {
          float fi = float(i);
          float w = exp(-abs(fi) * 0.14);
          vec2 uv = clamp(vUv + vec2(fi * uTexel.x * 1.45, 0.0), 0.001, 0.999);
          vec3 s = texture2D(tSrc, uv).rgb;
          acc += max(s - 0.35, 0.0) * w;
        }
        vec3 curr = acc * vec3(0.28, 0.56, 1.0) * 0.11;
        vec3 prev = texture2D(tPrev, vUv).rgb;
        gl_FragColor = vec4(mix(prev, curr, uBlend), 1.0);
      }
    `,
  });

  // Sun light shafts: radial blur of the bright sky around the sun, occluded by the station and planet limb
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      tSrc:    { value: bloomRTs[0].texture },
      uSun:    { value: new THREE.Vector2(0.5, 0.5) },
      uAspect: { value: W / H },
      uVis:    { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform sampler2D tSrc;
      uniform vec2 uSun;
      uniform float uAspect;
      uniform float uVis;
      ${GLSL_COMMON}

      vec3 maskAt(vec2 uv) {
        vec2 d = (uv - uSun) * vec2(uAspect, 1.0);
        float fall = exp(-dot(d, d) * 45.0);
        vec3 c = texture2D(tSrc, clamp(uv, 0.001, 0.999)).rgb;
        return min(max(c - vec3(1.2), 0.0), vec3(6.0)) * fall;
      }

      void main() {
        if (uVis <= 0.001) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        const int N = 40;
        vec2 delta = (vUv - uSun) * (1.0 / float(N)) * 0.92;
        float jitter = hash12(gl_FragCoord.xy);
        vec2 uv = vUv - delta * jitter;
        float decay = 1.0;
        vec3 acc = vec3(0.0);
        for (int i = 0; i < N; i++) {
          acc += maskAt(uv) * decay;
          decay *= 0.925;
          uv -= delta;
        }
        acc *= 1.0 / float(N);
        gl_FragColor = vec4(acc * uVis, 1.0);
      }
    `,
  });

  // Final Film Pass (Last Harbor deep-space night grade + halation + CA + 24fps film grain)
  const filmMat = new THREE.ShaderMaterial({
    uniforms: {
      tColor:  { value: sceneRT.texture },
      tBloom0: { value: bloomRTs[0].texture },
      tBloom1: { value: bloomRTs[1].texture },
      tBloom2: { value: bloomRTs[2].texture },
      tBloom3: { value: bloomRTs[3].texture },
      tStreak: { value: streakRT.texture },
      tShaft:  { value: shaftRT.texture },
      uSun:    { value: new THREE.Vector2(0.5, 0.5) },
      uSunVis: { value: 0 },
      uAspect: { value: W / H },
      uRes:    { value: new THREE.Vector2(W, H) },
      uTime:   { value: 0 },
      uGrade:  { value: 0 },
      // the supernova's lens: all zero means the pass behaves as it always did
      uFlash:  { value: new THREE.Vector3() },
      uDark:   { value: 0 },
      uSmear:  { value: 0 },
      uSplit:  { value: 0 },
      uWave:   { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uGrade;
      uniform vec3 uFlash;
      uniform float uDark, uSmear, uSplit;
      uniform vec4 uWave; // centre, radius and strength of a pressure wave bending the picture
      uniform sampler2D tColor;
      uniform sampler2D tBloom0, tBloom1, tBloom2, tBloom3, tStreak, tShaft;
      uniform vec2 uSun;
      uniform float uSunVis;
      uniform float uAspect;
      uniform vec2 uRes;
      uniform float uTime;
      ${GLSL_COMMON}

      vec2 distort(vec2 uv, float k) {
        vec2 p = (uv * 2.0 - 1.0) * 0.965;
        float r2 = p.x * p.x + p.y * p.y * 0.35;
        p *= 1.0 + k * r2;
        return p * 0.5 + 0.5;
      }

      // Lightweight FXAA edge anti-aliasing on high-contrast silhouettes & thin rings
      vec3 sampleFXAA(sampler2D tex, vec2 uv, vec2 invRes) {
        vec3 rgbM  = texture2D(tex, uv).rgb;
        vec3 rgbNW = texture2D(tex, uv + vec2(-1.0, -1.0) * invRes).rgb;
        vec3 rgbNE = texture2D(tex, uv + vec2( 1.0, -1.0) * invRes).rgb;
        vec3 rgbSW = texture2D(tex, uv + vec2(-1.0,  1.0) * invRes).rgb;
        vec3 rgbSE = texture2D(tex, uv + vec2( 1.0,  1.0) * invRes).rgb;

        vec3 lumaW = vec3(0.299, 0.587, 0.114);
        float lM  = dot(rgbM,  lumaW);
        float lNW = dot(rgbNW, lumaW);
        float lNE = dot(rgbNE, lumaW);
        float lSW = dot(rgbSW, lumaW);
        float lSE = dot(rgbSE, lumaW);

        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
        float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        if (lMax - lMin < max(0.03, lMax * 0.10)) return rgbM;

        vec2 dir = vec2(
          -((lNW + lNE) - (lSW + lSE)),
           ((lNW + lSW) - (lNE + lSE))
        );
        float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        dir = clamp(dir * rcpDirMin, vec2(-6.0), vec2(6.0)) * invRes;

        vec3 rgbA = 0.5 * (
          texture2D(tex, clamp(uv + dir * (1.0/3.0 - 0.5), 0.001, 0.999)).rgb +
          texture2D(tex, clamp(uv + dir * (2.0/3.0 - 0.5), 0.001, 0.999)).rgb
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          texture2D(tex, clamp(uv + dir * -0.5, 0.001, 0.999)).rgb +
          texture2D(tex, clamp(uv + dir *  0.5, 0.001, 0.999)).rgb
        );
        float lB = dot(rgbB, lumaW);
        return (lB < lMin || lB > lMax) ? rgbA : rgbB;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = p.x * p.x + p.y * p.y * 0.35;

        // Subtle cine lens distortion + chromatic aberration + FXAA
        vec2 invRes = 1.0 / uRes;
        vec2 vuv = vUv;
        if (uWave.w > 0.0001) {
          vec2 wd = (vUv - uWave.xy) * vec2(uAspect, 1.0);
          float wl = length(wd);
          float wk = (wl - uWave.z) / 0.09;
          vuv -= (wd / max(wl, 1e-4)) / vec2(uAspect, 1.0) * exp(-wk * wk) * uWave.w;
        }
        vec2 uvR = clamp(distort(vuv, 0.032 + 0.0016 + uSplit), 0.001, 0.999);
        vec2 uvG = clamp(distort(vuv, 0.032), 0.001, 0.999);
        vec2 uvB = clamp(distort(vuv, 0.032 - 0.0016 - uSplit), 0.001, 0.999);

        vec3 aaG = sampleFXAA(tColor, uvG, invRes);
        float r = mix(texture2D(tColor, uvR).r, aaG.r, 0.35);
        float g = aaG.g;
        float b = mix(texture2D(tColor, uvB).b, aaG.b, 0.35);
        vec3 col = vec3(r, g, b);
        col = mix(col, vec3(0.0), bvec3(isnan(col.r), isnan(col.g), isnan(col.b)));

        if (uSmear > 0.001) {
          // time running backwards: the picture is pulled toward its middle
          vec3 sm = vec3(0.0);
          float sw = 0.0;
          float j = hash12(gl_FragCoord.xy + fract(uTime) * 61.0);
          for (int i = 0; i < 14; i++) {
            float k = (float(i) + j) / 14.0;
            float w = 1.0 - k * 0.7;
            vec3 s = texture2D(tColor, mix(uvG, vec2(0.5), k * 0.22 * uSmear)).rgb;
            sm += min(s, vec3(12.0)) * w;
            sw += w;
          }
          sm /= sw;
          col = mix(col, sm, min(1.0, uSmear * 1.6));
        }

        // Multi-mip bloom + halation + anamorphic streaks
        vec3 bloom = (
          texture2D(tBloom0, uvG).rgb * 0.40 +
          texture2D(tBloom1, uvG).rgb * 0.30 +
          texture2D(tBloom2, uvG).rgb * 0.20 +
          texture2D(tBloom3, uvG).rgb * 0.10
        );
        col += bloom * 0.30;
        col += vec3(1.0, 0.34, 0.14) * max(bloom - 0.65, 0.0) * 0.09; // warm halation
        col += texture2D(tStreak, uvG).rgb * 0.45;                     // anamorphic streak

        // God rays from the sun, warm
        col += texture2D(tShaft, uvG).rgb * vec3(1.0, 0.86, 0.66) * 0.9;

        // Veiling glare, gated by how bright the sun really is
        if (uSunVis > 0.001) {
          vec3 fl = vec3(0.0);
          float sunLum = dot(texture2D(tBloom3, clamp(uSun, 0.001, 0.999)).rgb, vec3(0.333));
          float gate = clamp(sunLum * 0.2, 0.0, 1.0) * uSunVis;
          // Veiling glare around the sun
          vec2 sd = (vUv - uSun) * vec2(uAspect, 1.0);
          fl += vec3(1.0, 0.82, 0.62) * exp(-dot(sd, sd) * 10.0) * 0.025;
          col += fl * gate;
        }

        col = (col + uFlash) * (1.0 - uDark);

        // Hable filmic tone mapping (Last Harbor exposure 1.75)
        col = hableCurve(col * mix(1.75, 1.5, uGrade)) / hableCurve(vec3(11.2));
        col = clamp(col, 0.0, 1.0);

        // Last Harbor Night / Deep-Space Grade: crisp black point, cool teal shadows, S-curve
        col = max(col - vec3(0.0022), 0.0) * (1.0 / (1.0 - 0.0022));
        col = pow(max(col, 0.0), vec3(0.92));
        float lg = dot(col, vec3(0.2126, 0.7152, 0.0722));
        // space: cool teal shadows; the jungle grade keeps shadows deep green and lights warm gold
        vec3 shadowTint = mix(vec3(0.84, 1.04, 1.06), vec3(0.9, 1.02, 0.92), uGrade);
        vec3 lightTint = mix(vec3(1.04, 1.0, 0.94), vec3(1.08, 1.02, 0.86), uGrade);
        col *= mix(shadowTint, lightTint, smoothstep(0.15, 0.75, lg));
        col = mix(col, col * col * (3.0 - 2.0 * col), mix(0.58, 0.42, uGrade));
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = max(mix(vec3(luma), col, mix(1.22, 1.14, uGrade)), 0.0);

        // Subtle optical vignette
        col *= 1.0 - 0.22 * smoothstep(0.45, 1.45, r2);

        // sRGB
        col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));

        // 24 fps film grain
        float f24 = floor(uTime * 24.0);
        vec2 gp = gl_FragCoord.xy * (1080.0 / uRes.y) / 1.35 + vec2(hash12(vec2(f24, 2.3)), hash12(vec2(f24, 7.9))) * 977.0;
        float gn = vnoise2(gp) + vnoise2(gp * 1.93 + 17.0) * 0.62 + vnoise2(gp * 3.71 + 51.0) * 0.38;
        float grain = (gn - 1.0) * 1.15;
        float resp = mix(0.25, 1.0, 4.0 * luma * (1.0 - luma));
        col += vec3(grain) * 0.026 * resp;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });

  function resize(nw, nh) {
    W = Math.max(2, nw | 0);
    H = Math.max(2, nh | 0);
    sceneRT.setSize(W, H);
    bloomRTs.forEach((b, i) => b.setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1))));
    streakRT.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2));
    streakPrevRT.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2));
    shaftRT.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2));
    shaftMat.uniforms.uAspect.value = W / H;
    filmMat.uniforms.uAspect.value = W / H;
    filmMat.uniforms.uRes.value.set(W, H);
    streakMat.uniforms.uTexel.value.set(8 / W, 8 / H);
  }

  function render(scene, camera, t, dt, sun, grade = 0, fx = null) {
    const fu = filmMat.uniforms;
    if (fx) {
      fu.uFlash.value.copy(fx.flash);
      fu.uDark.value = fx.dark;
      fu.uSmear.value = fx.smear;
      fu.uSplit.value = fx.split;
      fu.uWave.value.copy(fx.wave);
    } else {
      fu.uFlash.value.set(0, 0, 0);
      fu.uDark.value = fu.uSmear.value = fu.uSplit.value = 0;
      fu.uWave.value.w = 0;
    }
    filmMat.uniforms.uTime.value = t;
    filmMat.uniforms.uGrade.value = grade;

    renderer.setRenderTarget(sceneRT);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);

    let srcTex = sceneRT.texture;
    for (let i = 0; i < bloomRTs.length; i++) {
      bloomDownMat.uniforms.tSrc.value = srcTex;
      bloomDownMat.uniforms.uFirst.value = i === 0 ? 1.0 : 0.0;
      const bw = bloomRTs[i].width;
      const bh = bloomRTs[i].height;
      bloomDownMat.uniforms.uTexel.value.set(1 / Math.max(1, bw * 2), 1 / Math.max(1, bh * 2));
      fsPass(renderer, bloomRTs[i], bloomDownMat);
      srcTex = bloomRTs[i].texture;
    }

    streakMat.uniforms.tPrev.value = streakPrevRT.texture;
    streakMat.uniforms.uBlend.value = dt > 0 && !(fx && fx.cut) ? Math.min(1.0, dt / 0.12) : 1.0;
    fsPass(renderer, streakRT, streakMat);
    const tmp = streakPrevRT;
    streakPrevRT = streakRT;
    streakRT = tmp;
    filmMat.uniforms.tStreak.value = streakPrevRT.texture;

    const vis = sun ? sun.vis : 0;
    if (sun) {
      shaftMat.uniforms.uSun.value.copy(sun.uv);
      filmMat.uniforms.uSun.value.copy(sun.uv);
    }
    shaftMat.uniforms.uVis.value = vis;
    filmMat.uniforms.uSunVis.value = vis;
    fsPass(renderer, shaftRT, shaftMat);

    fsPass(renderer, null, filmMat);
  }

  return { render, resize };
}
