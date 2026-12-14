import * as THREE from 'three';
import { GLSL_COMMON } from './glsl.js';

export const SUN_DIR = new THREE.Vector3(0.56, 0.22, -0.80).normalize();

export function createSpaceBackdrop() {
  const geo = new THREE.SphereGeometry(480, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime:   { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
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
      ${GLSL_COMMON}

      void main() {
        vec3 d = normalize(vDir);
        vec3 col = vec3(0.004, 0.007, 0.014);

        // Subtle Milky Way galactic band tilted across the sky
        vec3 galAxis = normalize(vec3(-0.35, 0.72, 0.58));
        float galPlane = exp(-abs(dot(d, galAxis)) * 6.5);
        float dust = fbm3(d * 5.2);
        float rift = smoothstep(0.35, 0.72, fbm3(d * 11.0 + 3.1));
        vec3 mwCol = mix(vec3(0.018, 0.032, 0.062), vec3(0.065, 0.048, 0.075), dust);
        col += mwCol * galPlane * (0.45 + 0.85 * dust) * (1.0 - rift * 0.55);

        // Crisp multi-scale starfield (2 layers)
        for (int layer = 0; layer < 2; layer++) {
          float scale = layer == 0 ? 185.0 : 340.0;
          vec3 p = d * scale;
          vec3 id = floor(p);
          vec3 f = fract(p) - 0.5;
          float rnd = hash13(id + float(layer) * 71.0);
          float thresh = layer == 0 ? 0.9935 : 0.9965;
          if (rnd > thresh) {
            float r = length(f);
            float core = smoothstep(0.24, 0.01, r);
            float mag = pow((rnd - thresh) / (1.0 - thresh), 1.6);
            float twinkle = 0.85 + 0.15 * sin(uTime * (1.2 + rnd * 3.0) + rnd * 80.0);
            // Realistic star color temperature: blue-white to warm amber
            float temp = hash13(id + 19.3);
            vec3 sCol = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.82, 0.62), temp);
            col += sCol * core * (0.35 + mag * 3.8) * twinkle;
          }
        }

        // Orbital Sun corona peeking over the planet limb
        float sDot = max(dot(d, normalize(uSunDir)), 0.0);
        float core = pow(sDot, 1400.0) * 14.0;
        float corona = pow(sDot, 85.0) * 1.45 + pow(sDot, 12.0) * 0.22;
        vec3 sunCol = vec3(1.0, 0.76, 0.48) * core + vec3(0.95, 0.56, 0.30) * corona;
        col += sunCol;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return { mesh, mat };
}

export function createOrbitalPlanet() {
  const group = new THREE.Group();
  // Positioned lower-right so its curved horizon sweeps dramatically across the frame
  group.position.set(16.5, -34.5, -46.0);

  const radius = 38.0;

  // 1. Planet surface + clouds + night-side city lights
  const planetMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime:   { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */`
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
    `,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      ${GLSL_COMMON}

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float ndl = dot(N, L);
        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - ndv, 3.8);

        // Slow planetary rotation for continents & faster drift for clouds
        float rot = uTime * 0.0045;
        mat2 rM = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec3 pSurf = vLocalPos;
        pSurf.xz = rM * pSurf.xz;

        float cont = fbm3(pSurf * 3.4);
        float landMask = smoothstep(0.49, 0.56, cont);

        // Ocean vs dark continental terrain
        vec3 oceanCol = vec3(0.015, 0.045, 0.088);
        vec3 landCol  = mix(vec3(0.055, 0.068, 0.062), vec3(0.13, 0.11, 0.09), smoothstep(0.55, 0.80, cont));
        vec3 albedo = mix(oceanCol, landCol, landMask);

        // Cloud layer swirling slightly faster
        float cRot = uTime * 0.0085;
        mat2 cM = mat2(cos(cRot), -sin(cRot), sin(cRot), cos(cRot));
        vec3 pCloud = vLocalPos;
        pCloud.xz = cM * pCloud.xz;
        float warp = fbm3(pCloud * 4.2);
        float clouds = smoothstep(0.46, 0.78, fbm3(pCloud * 6.5 + warp * 1.4));

        // Terminator & day illumination (no pow(negative, 2.0)!)
        float day = smoothstep(-0.14, 0.30, ndl);
        float tb = (ndl - 0.02) * 5.5;
        float termBand = exp(-(tb * tb));

        // Ocean specular sun glint (capped softly)
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 48.0) * (1.0 - landMask) * (1.0 - clouds * 0.85) * day;
        spec = spec / (1.0 + spec / 2.2);

        vec3 sunTint = mix(vec3(1.0, 0.45, 0.22), vec3(0.95, 0.92, 0.88), smoothstep(-0.02, 0.35, ndl));
        vec3 surfLit = albedo * (day * sunTint * 1.35 + vec3(0.006, 0.012, 0.022));
        surfLit += vec3(1.0, 0.75, 0.52) * spec * 0.85;

        // Clouds lit on day side, warm orange on terminator, dark silhouette on night
        vec3 cloudLit = mix(vec3(0.012, 0.022, 0.040), sunTint * 1.15, day);
        cloudLit += vec3(1.0, 0.42, 0.18) * termBand * 0.55;
        vec3 col = mix(surfLit, cloudLit, clouds * 0.78);

        // Night-side glowing orbital city webs on continents
        float nightMask = smoothstep(0.06, -0.18, ndl);
        float cityBase = fbm3(pSurf * 22.0);
        float citySpark = fbm3(pSurf * 68.0);
        float cities = landMask * smoothstep(0.56, 0.78, cityBase) * smoothstep(0.50, 0.76, citySpark);
        cities *= (1.0 - clouds * 0.72) * nightMask;
        col += vec3(1.0, 0.66, 0.28) * cities * 2.2;

        // Atmospheric Fresnel limb scatter (cyan-cerulean on day/twilight limb)
        float limbLight = smoothstep(-0.28, 0.45, ndl);
        vec3 atmoCol = mix(vec3(0.10, 0.48, 0.95), vec3(0.45, 0.82, 1.0), limbLight);
        atmoCol = mix(atmoCol, vec3(1.0, 0.52, 0.24), termBand * 0.55);
        col += atmoCol * fresnel * (0.28 + 1.45 * limbLight);

        // Clamp luminance <= 14
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        if (lum > 14.0) col *= 14.0 / lum;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), planetMat);
  group.add(planetMesh);

  // 2. Outer atmospheric glow halo shell (additive BackSide)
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
        // On BackSide, -dot(N, V) is 0 at the outer sphere boundary and increases toward the planet limb
        float edge = clamp(-dot(N, V), 0.0, 1.0);
        float rim = pow(edge, 3.6);
        float sunSide = smoothstep(-0.35, 0.55, dot(-N, L));
        vec3 col = mix(vec3(0.08, 0.38, 0.90), vec3(0.38, 0.82, 1.0), sunSide);
        float tb2 = (dot(-N, L) - 0.05) * 4.5;
        float term = exp(-(tb2 * tb2));
        col += vec3(1.0, 0.48, 0.20) * term * 0.45;
        float alpha = rim * (0.22 + 1.15 * sunSide);
        gl_FragColor = vec4(col * alpha * 1.6, alpha);
      }
    `,
  });
  const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.065, 64, 48), haloMat);
  group.add(haloMesh);

  return { group, planetMat };
}
