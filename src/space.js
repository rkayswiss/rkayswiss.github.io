import * as THREE from 'three';
import { GLSL_COMMON, GLSL_EXTRA } from './glsl.js';

export const SUN_DIR = new THREE.Vector3(0.56, 0.22, -0.80).normalize();

export function createSpaceBackdrop() {
  const geo = new THREE.SphereGeometry(480, 64, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime:   { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
      uSunGain: { value: 1 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
        gl_Position.z = gl_Position.w * 0.999999;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSunGain;
      ${GLSL_COMMON}
      ${GLSL_EXTRA}

      void main() {
        vec3 d = normalize(vDir);
        vec3 col = vec3(0.0035, 0.006, 0.012);

        // Milky Way band with dust lanes
        vec3 galAxis = normalize(vec3(-0.35, 0.72, 0.58));
        float gd = dot(d, galAxis);
        float galPlane = exp(-abs(gd) * 5.5);
        float galCore = exp(-abs(gd) * 16.0);
        float dust = fbm3(d * 5.2);
        float rift = smoothstep(0.42, 0.70, fbm3(d * 9.0 + 3.1));
        vec3 mwCol = mix(vec3(0.020, 0.032, 0.060), vec3(0.075, 0.060, 0.080), dust);
        col += mwCol * galPlane * (0.45 + 0.9 * dust) * (1.0 - rift * 0.75);
        col += vec3(0.10, 0.085, 0.075) * galCore * dust * (1.0 - rift) * 0.55;

        // Faint emission nebula: teal and rose, domain warped, kept low in saturation
        vec3 nq = d * 2.6;
        float nw = fbm3lo(nq * 1.7 + 11.0);
        float neb = fbm3lo(nq + nw * 1.6);
        float nebMask = smoothstep(0.50, 0.85, neb) * smoothstep(-0.25, 0.55, dot(d, normalize(vec3(0.75, 0.35, -0.55))));
        vec3 nebCol = mix(vec3(0.020, 0.075, 0.090), vec3(0.110, 0.035, 0.070), smoothstep(0.35, 0.75, nw));
        col += nebCol * nebMask * 0.18;

        // Starfield: three layers, colour from temperature, a few bright ones
        for (int layer = 0; layer < 3; layer++) {
          float scale = layer == 0 ? 120.0 : (layer == 1 ? 230.0 : 420.0);
          vec3 p = d * scale;
          vec3 id = floor(p);
          vec3 f = fract(p) - 0.5;
          float rnd = hash13(id + float(layer) * 71.0);
          float thresh = layer == 0 ? 0.9968 : (layer == 1 ? 0.9950 : 0.9930);
          // denser near the galactic plane
          thresh -= galPlane * (layer == 2 ? 0.010 : 0.002);
          if (rnd > thresh) {
            vec3 off = vec3(hash13(id + 4.1), hash13(id + 7.7), hash13(id + 2.2)) - 0.5;
            float r = length(f - off * 0.5);
            float mag = pow((rnd - thresh) / (1.0 - thresh), 1.8);
            float core = smoothstep(0.20, 0.0, r);
            float glow = exp(-r * r * 40.0) * 0.25;
            float twinkle = 0.85 + 0.15 * sin(uTime * (1.2 + rnd * 3.0) + rnd * 80.0);
            float temp = hash13(id + 19.3);
            vec3 sCol = temp < 0.35 ? vec3(0.66, 0.80, 1.0) : (temp < 0.8 ? vec3(1.0, 0.97, 0.92) : vec3(1.0, 0.78, 0.55));
            float bright = layer == 0 ? 6.0 : (layer == 1 ? 2.6 : 1.1);
            col += sCol * (core + glow) * (0.25 + mag * bright) * twinkle;
          }
        }

        // Sun: hot disc, tight corona, a restrained wide glow (no brown wash)
        float sDot = max(dot(d, normalize(uSunDir)), 0.0);
        float disc = smoothstep(0.99985, 0.99992, sDot) * 40.0;
        float core = pow(sDot, 2200.0) * 18.0;
        float corona = pow(sDot, 160.0) * 1.6 + pow(sDot, 28.0) * 0.20;
        float wide = pow(sDot, 5.0) * 0.035;
        col += vec3(1.0, 0.95, 0.88) * (disc + core) * uSunGain;
        col += vec3(1.0, 0.74, 0.46) * corona * uSunGain;
        col += vec3(0.55, 0.50, 0.55) * wide * uSunGain;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return { mesh, mat };
}

const PLANET_VERT = /* glsl */`
  varying vec3 vWorldPos;
  varying vec3 vWorldNorm;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNorm = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Shared cloud field so the surface can receive the shadow of the cloud shell
const CLOUD_FN = /* glsl */`
  float cloudField(vec3 pc) {
    float w = fbm3lo(pc * 2.1);
    float c = fbm3(pc * 5.4 + w * 2.2);
    // Latitude bands: storm belts and clear subtropics
    float lat = pc.y;
    float belts = 0.55 + 0.45 * sin(lat * 9.0 + w * 3.0);
    return smoothstep(0.50, 0.78, c * (0.82 + 0.28 * belts));
  }
`;

export function createOrbitalPlanet() {
  const group = new THREE.Group();
  // Positioned lower-right so its curved horizon sweeps dramatically across the frame
  group.position.set(16.5, -34.5, -46.0);

  const radius = 38.0;
  const uniforms = {
    uTime:   { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
  };

  // 1. Surface: domain-warped continents, ice caps, cloud shadows, fine city lights
  const planetMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PLANET_VERT,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      ${GLSL_COMMON}
      ${GLSL_EXTRA}
      ${CLOUD_FN}

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float ndl = dot(N, L);
        float ndv = max(dot(N, V), 0.0);

        float rot = uTime * 0.0045;
        mat2 rM = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec3 pSurf = vLocalPos;
        pSurf.xz = rM * pSurf.xz;

        // Continents
        vec3 q = pSurf * 2.2;
        float w = fbm3lo(q * 1.3 + 7.0);
        float cont = fbm3(q + w * 1.5);
        float landMask = smoothstep(0.505, 0.525, cont);
        float coast = 1.0 - smoothstep(0.0, 0.035, abs(cont - 0.515));
        float shelf = smoothstep(0.44, 0.515, cont) * (1.0 - landMask);
        float mtn = ridged3(pSurf * 9.0 + w);
        float lat = abs(pSurf.y);
        float ice = smoothstep(0.80, 0.88, lat + (mtn - 0.4) * 0.12);

        vec3 deep = vec3(0.006, 0.026, 0.060);
        vec3 shallow = vec3(0.020, 0.085, 0.120);
        vec3 ocean = mix(deep, shallow, shelf);
        float arid = smoothstep(0.35, 0.65, fbm3lo(pSurf * 4.0 + 2.0)) * (1.0 - smoothstep(0.35, 0.65, lat));
        vec3 green = vec3(0.040, 0.070, 0.040);
        vec3 desert = vec3(0.180, 0.130, 0.080);
        vec3 rock = vec3(0.110, 0.100, 0.095);
        vec3 land = mix(green, desert, arid);
        land = mix(land, rock, smoothstep(0.35, 0.65, mtn) * 0.7);
        vec3 albedo = mix(ocean, land, landMask);
        albedo = mix(albedo, vec3(0.62, 0.68, 0.74), ice);

        // Cloud shadow cast by the shell above (offset toward the sun)
        float cRot = uTime * 0.0085;
        mat2 cM = mat2(cos(cRot), -sin(cRot), sin(cRot), cos(cRot));
        vec3 pCloud = vLocalPos + L * 0.012;
        pCloud.xz = cM * pCloud.xz;
        float cShadow = 1.0 - cloudField(pCloud) * 0.65;

        float day = smoothstep(-0.12, 0.28, ndl);
        float tb = (ndl - 0.02) * 5.5;
        float termBand = exp(-(tb * tb));
        vec3 sunTint = mix(vec3(1.0, 0.42, 0.20), vec3(1.0, 0.95, 0.90), smoothstep(-0.02, 0.35, ndl));

        // Ocean glint, softened
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 90.0) * 3.0 + pow(max(dot(N, H), 0.0), 12.0) * 0.12;
        spec *= (1.0 - landMask) * (1.0 - ice) * day * cShadow;
        spec = spec / (1.0 + spec / 2.6);

        vec3 col = albedo * (day * sunTint * 1.5 * cShadow);
        col += vec3(1.0, 0.80, 0.58) * spec;
        // Earthshine / airglow so the night side is never pure black
        col += albedo * vec3(0.04, 0.07, 0.12) * 0.35;

        // City lights: population regions, coasts, rivers of light, fine dots
        float nightMask = smoothstep(0.08, -0.16, ndl);
        float pop = smoothstep(0.56, 0.80, fbm3lo(pSurf * 6.5 + 4.0));
        pop = max(pop, coast * 0.7 * smoothstep(0.50, 0.72, fbm3lo(pSurf * 11.0)));
        float cluster = smoothstep(0.45, 0.85, vnoise3(pSurf * 70.0));
        pop *= 0.35 + 0.65 * cluster;
        pop *= landMask * (1.0 - ice) * (1.0 - smoothstep(0.55, 0.75, mtn) * 0.6);
        float dots = lightDots(pSurf, 260.0, pop * 0.9, 1.0) * 1.6
                   + lightDots(pSurf, 640.0, pop * 0.75, 9.0) * 1.0;
        float sprawl = pop * cluster * smoothstep(0.55, 0.9, vnoise3(pSurf * 160.0)) * 0.05;
        vec3 cityCol = mix(vec3(1.0, 0.62, 0.26), vec3(1.0, 0.86, 0.62), hash13(floor(pSurf * 260.0)));
        float cityVis = nightMask * (0.35 + 0.65 * cShadow);
        col += cityCol * (dots * 7.0 + sprawl * 2.0) * cityVis;

        // Atmospheric scattering on the disc: thickens toward the limb
        float fres = pow(1.0 - ndv, 2.6);
        float limbLight = smoothstep(-0.30, 0.40, ndl);
        vec3 rayleigh = mix(vec3(0.06, 0.32, 0.95), vec3(0.42, 0.78, 1.0), limbLight);
        rayleigh = mix(rayleigh, vec3(1.0, 0.50, 0.22), termBand * 0.6);
        col = mix(col, rayleigh * (0.05 + 1.5 * limbLight), fres * (0.25 + 0.6 * limbLight));
        col += rayleigh * day * 0.035;

        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        if (lum > 14.0) col *= 14.0 / lum;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 192, 128), planetMat);
  group.add(planetMesh);

  // 2. Cloud shell: real parallax over the limb, lightning in night storms
  const cloudMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: PLANET_VERT,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      ${GLSL_COMMON}
      ${GLSL_EXTRA}
      ${CLOUD_FN}

      float flash(float t, float seed) {
        float k = floor(t * 1.3 + seed * 7.0);
        float ph = fract(t * 1.3 + seed * 7.0);
        float on = step(0.80, hash12(vec2(k, seed)));
        return on * (exp(-ph * 26.0) + 0.6 * exp(-abs(ph - 0.12) * 40.0));
      }

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float ndl = dot(N, L);
        float ndv = max(dot(N, V), 0.0);

        float cRot = uTime * 0.0085;
        mat2 cM = mat2(cos(cRot), -sin(cRot), sin(cRot), cos(cRot));
        vec3 pc = vLocalPos;
        pc.xz = cM * pc.xz;
        float dens = cloudField(pc);
        float detail = fbm3lo(pc * 22.0);
        dens *= 0.75 + 0.5 * detail;
        dens = clamp(dens, 0.0, 1.0);

        float day = smoothstep(-0.10, 0.30, ndl);
        float tb = (ndl - 0.03) * 5.0;
        float term = exp(-(tb * tb));
        vec3 sunTint = mix(vec3(1.0, 0.45, 0.20), vec3(1.0, 0.97, 0.94), smoothstep(0.0, 0.35, ndl));
        // fake self-shadowing: thick cores darker, edges silver-lit
        float thick = smoothstep(0.4, 1.0, dens);
        vec3 lit = sunTint * (1.25 - thick * 0.35) * day;
        lit += vec3(1.0, 0.40, 0.16) * term * 0.7 * (1.0 - day * 0.5);
        lit += vec3(0.004, 0.007, 0.013);

        // Lightning in a few night-side storm cells
        vec3 storms[3];
        storms[0] = normalize(vec3(-0.10, 0.60, 0.79));
        storms[1] = normalize(vec3(0.22, 0.46, 0.86));
        storms[2] = normalize(vec3(-0.40, 0.40, 0.82));
        float nightMask = smoothstep(0.05, -0.2, ndl);
        for (int i = 0; i < 3; i++) {
          float dd = 1.0 - dot(N, storms[i]);
          float cell = exp(-dd * 5200.0) * 1.0 + exp(-dd * 900.0) * 0.25;
          lit += vec3(0.65, 0.78, 1.0) * cell * flash(uTime, float(i) + 1.0) * 9.0 * nightMask;
        }

        float edgeFade = smoothstep(0.0, 0.08, ndv);
        float a = dens * 0.92 * edgeFade;
        gl_FragColor = vec4(lit, a);
      }
    `,
  });
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.006, 160, 96), cloudMat);
  group.add(cloudMesh);

  // 3. Aurora curtains on the night side (tilted magnetic axis)
  const auroraUniforms = { ...uniforms, uFade: { value: 1 } };
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: auroraUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: PLANET_VERT,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uFade;
      ${GLSL_COMMON}
      ${GLSL_EXTRA}

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, normalize(uSunDir));
        float ndv = max(dot(N, V), 0.0);
        vec3 axis = normalize(vec3(-0.24, 0.53, 0.82));
        vec3 t1 = normalize(cross(axis, vec3(0.0, 0.0, 1.0)));
        vec3 t2 = cross(axis, t1);
        vec3 p = vLocalPos;
        float la = dot(p, axis);
        float lon = atan(dot(p, t2), dot(p, t1));
        float wobble = 0.025 * sin(lon * 4.0 + uTime * 0.15) + 0.015 * sin(lon * 11.0 - uTime * 0.23);
        float band = la - (0.72 + wobble);
        float oval = exp(-band * band * 2600.0);
        float curtains = fbm3lo(vec3(lon * 9.0, uTime * 0.12, 0.0));
        curtains = smoothstep(0.35, 0.85, curtains) * (0.6 + 0.4 * sin(lon * 60.0 + uTime * 0.7));
        float night = smoothstep(0.05, -0.25, ndl);
        // brighter at grazing angles: the shell is thin, we look through more of it
        float grazing = 0.5 + 0.6 * pow(1.0 - ndv, 2.0);
        vec3 col = mix(vec3(0.10, 1.0, 0.45), vec3(0.55, 0.25, 1.0), smoothstep(-0.004, 0.02, band));
        col *= oval * max(curtains, 0.15) * night * grazing * 1.6;
        gl_FragColor = vec4(col * uFade, 1.0);
      }
    `,
  });
  const auroraMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.018, 160, 96), auroraMat);
  group.add(auroraMesh);

  // 4. Outer atmosphere halo with forward scattering toward the sun
  const haloMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      uniform vec3 uSunDir;
      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float edge = clamp(-dot(N, V), 0.0, 1.0);
        float rim = pow(edge, 6.0);
        float sunSide = smoothstep(-0.35, 0.55, dot(-N, L));
        vec3 col = mix(vec3(0.05, 0.30, 0.95), vec3(0.40, 0.80, 1.0), sunSide);
        float tb2 = (dot(-N, L) - 0.05) * 4.5;
        float term = exp(-(tb2 * tb2));
        col += vec3(1.0, 0.45, 0.16) * term * 0.7;
        // Forward scattering: limb glows gold where we look toward the sun through it
        float fwd = pow(max(dot(-V, L), 0.0), 10.0);
        col += vec3(1.0, 0.72, 0.42) * fwd * 2.4;
        float alpha = rim * (0.18 + 1.25 * sunSide + fwd * 1.6);
        gl_FragColor = vec4(col * alpha * 1.6, alpha);
      }
    `,
  });
  const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.035, 160, 96), haloMat);
  group.add(haloMesh);

  return { group, planetMat, auroraMat };
}
