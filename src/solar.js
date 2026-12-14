import * as THREE from 'three';
import { GLSL_COMMON, GLSL_EXTRA } from './glsl.js';
import { SUN_DIR } from './space.js';
import { makeGlowSprite } from './station.js';

// Key light for the solar map: from the sun's side but swung toward the viewer,
// so the planets read three-quarter lit instead of as thin crescents
const KEY_DIR = new THREE.Vector3(0.53, 0.47, 0.73).normalize();

// type: 0 circuit world, 1 gas giant, 2 ringed ice giant pulsing at 124 BPM, 3 ocean world with lights
export const ABOUT_CHAPTERS = [
  {
    id: 'software',
    code: 'PLANET 01 // ORIGIN',
    title: 'Software Engineer',
    short: 'Software',
    subtitle: '.NET, Windows & Automation',
    body: 'Where it all started: years of building production software on the Microsoft stack. C# and .NET services, Windows systems and automation, MSSQL databases, Selenium driven automation, and the infrastructure behind big data platforms. Software that had to run every single day, quietly and reliably.',
    tags: ['C# / .NET', 'Windows', 'Automation', 'MSSQL', 'Selenium', 'Big Data'],
    color: '#5ce1ff',
    pos: new THREE.Vector3(10.5, 11.5, -52.0),
    radius: 2.4,
    type: 0,
    palette: { a: [0.03, 0.10, 0.20], b: [0.20, 0.42, 0.58], atmo: [0.35, 0.85, 1.0], ring: true },
  },
  {
    id: 'ml',
    code: 'PLANET 02 // LEARNING',
    title: 'Machine Learning Engineer',
    short: 'Machine Learning',
    subtitle: 'Models, Data & Local AI',
    body: 'The next orbit: machine learning. Building the data pipelines models depend on, training them and getting them into real use, and running modern AI locally on my own hardware.',
    tags: ['Machine Learning', 'Model Training', 'Data Pipelines', 'Local AI'],
    color: '#ffb35c',
    pos: new THREE.Vector3(26.5, 6.2, -58.0),
    radius: 2.8,
    type: 1,
    palette: { a: [0.30, 0.14, 0.05], b: [0.92, 0.62, 0.30], atmo: [1.0, 0.68, 0.30], ring: false },
  },
  {
    id: 'music',
    code: 'PLANET 03 // SOUND',
    title: 'Former DJ & Producer',
    short: 'DJ & Producer',
    subtitle: 'A Previous Life in Music',
    body: 'For years I also lived a second life in music, as a DJ and producer of electronic tracks. Reading a room, building tension and letting it drop never really left me. It still shapes how I think about timing, rhythm and atmosphere in everything I make.',
    tags: ['DJ', 'Music Production', 'Electronic', 'Sound Design'],
    color: '#c58cff',
    pos: new THREE.Vector3(12.5, -2.8, -50.0),
    radius: 3.0,
    type: 2,
    palette: { a: [0.10, 0.06, 0.26], b: [0.48, 0.34, 0.86], atmo: [0.72, 0.52, 1.0], ring: true },
  },
  {
    id: 'legacy',
    code: 'PLANET 04 // LEGACY',
    title: 'Why I Build',
    short: 'Why I Build',
    subtitle: 'Tools Worth Leaving Behind',
    body: 'I am seriously ill, and I honestly do not know what I am supposed to leave behind. So I started building the tools I always wished I had, in the hope that they will be useful to someone, and that through them, somebody will remember me.',
    tags: ['Tools I Wished I Had', 'For Whoever Needs Them'],
    color: '#ffd27a',
    pos: new THREE.Vector3(27.0, -9.8, -56.0),
    radius: 2.3,
    type: 3,
    palette: { a: [0.02, 0.07, 0.12], b: [0.10, 0.20, 0.14], atmo: [0.55, 0.80, 1.0], ring: false },
  },
];

const BPM = 124;

const VERT = /* glsl */`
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

function makeSubPlanetMaterial(ch, idx) {
  const pal = ch.palette;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime:   { value: 0 },
      uSunDir: { value: KEY_DIR.clone() },
      uColA:   { value: new THREE.Color(...pal.a) },
      uColB:   { value: new THREE.Color(...pal.b) },
      uAtmo:   { value: new THREE.Color(...pal.atmo) },
      uHover:  { value: 0 },
      uType:   { value: ch.type },
      uSeed:   { value: idx * 17.31 },
      uBeat:   { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uColA;
      uniform vec3 uColB;
      uniform vec3 uAtmo;
      uniform float uHover;
      uniform float uType;
      uniform float uSeed;
      uniform float uBeat;
      ${GLSL_COMMON}
      ${GLSL_EXTRA}

      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float ndl = dot(N, L);
        float ndv = max(dot(N, V), 0.0);
        float fres = pow(1.0 - ndv, 3.0);
        float day = smoothstep(-0.12, 0.30, ndl);
        float night = 1.0 - smoothstep(-0.10, 0.12, ndl);

        float rot = uTime * (uType == 1.0 ? 0.035 : 0.05);
        mat2 rM = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec3 p = vLocalPos;
        p.xz = rM * p.xz;
        vec3 ps = p + uSeed;

        vec3 albedo;
        vec3 emit = vec3(0.0);
        float specMask = 0.0;

        if (uType < 0.5) {
          // Circuit world: frozen cyan crust, glowing data traces on the night side
          float terr = fbm3(ps * 3.0);
          float rid = ridged3(ps * 6.0);
          albedo = mix(uColA, uColB, smoothstep(0.35, 0.75, terr));
          albedo = mix(albedo, vec3(0.70, 0.82, 0.90), smoothstep(0.55, 0.8, rid) * 0.5);
          vec3 g = ps * 26.0;
          vec3 gf = abs(fract(g) - 0.5);
          float px = length(fwidth(g));
          float lineX = smoothstep(px * 1.2, 0.0, gf.x);
          float lineZ = smoothstep(px * 1.2, 0.0, gf.z);
          float lineY = smoothstep(px * 1.2, 0.0, gf.y);
          vec3 cell = floor(g);
          float onA = step(0.62, hash13(cell));
          float onB = step(0.62, hash13(cell + 3.1));
          float traces = max(lineX * onA, lineZ * onB) + lineY * step(0.85, hash13(cell + 7.7));
          float nodes = lightDots(ps, 26.0, 0.35, 2.0);
          float pulse = 0.6 + 0.4 * sin(uTime * 1.5 + hash13(cell) * 6.28);
          float region = smoothstep(0.45, 0.65, terr);
          emit = vec3(0.30, 0.85, 1.0) * (traces * 0.45 + nodes * 2.5) * pulse * region * (0.15 + 0.85 * night);
          specMask = 0.6;
        } else if (uType < 1.5) {
          // Gas giant: warped latitude bands and a long-lived storm
          float lat = p.y;
          float warp = fbm3(vec3(p.x * 2.0, lat * 8.0, p.z * 2.0) + uTime * 0.01);
          float bands = sin(lat * 22.0 + warp * 4.0) * 0.5 + 0.5;
          float fine = fbm3lo(vec3(p.x * 6.0, lat * 40.0, p.z * 6.0) + warp);
          albedo = mix(uColA, uColB, smoothstep(0.15, 0.85, bands * 0.75 + fine * 0.35));
          albedo = mix(albedo, vec3(0.95, 0.88, 0.76), smoothstep(0.80, 0.95, bands) * 0.45);
          // storm
          vec3 sc = normalize(vec3(0.75, -0.32, 0.58));
          float sd = length(p - sc);
          float ang = atan(p.y - sc.y, p.x - sc.x) + sd * 26.0;
          float swirl = smoothstep(0.24, 0.0, sd) * (0.6 + 0.4 * sin(ang * 3.0 + fine * 4.0));
          albedo = mix(albedo, vec3(0.80, 0.30, 0.12), swirl * 0.85);
          albedo = mix(albedo, vec3(1.0, 0.92, 0.80), smoothstep(0.05, 0.0, sd) * 0.6);
        } else if (uType < 2.5) {
          // Ice giant: soft violet layers with a faint pulse on the beat
          float lat = p.y;
          float w = fbm3(ps * 2.5);
          float layers = sin(lat * 10.0 + w * 2.5) * 0.5 + 0.5;
          albedo = mix(uColA, uColB, smoothstep(0.2, 0.9, layers * 0.6 + w * 0.5));
          albedo = mix(albedo, vec3(0.85, 0.80, 1.0), smoothstep(0.75, 0.95, w) * 0.35);
          float eq = exp(-lat * lat * 60.0);
          emit = vec3(0.85, 0.45, 1.0) * eq * uBeat * 0.35 * (0.3 + 0.7 * night);
        } else {
          // Ocean world: small continents and warm lights left on in the dark
          float cont = fbm3(ps * 2.4 + fbm3lo(ps * 3.0) * 1.2);
          float land = smoothstep(0.52, 0.56, cont);
          float lat = abs(p.y);
          vec3 ocean = mix(vec3(0.010, 0.040, 0.090), vec3(0.03, 0.12, 0.18), smoothstep(0.40, 0.52, cont));
          vec3 ground = mix(vec3(0.06, 0.10, 0.05), vec3(0.20, 0.16, 0.10), smoothstep(0.56, 0.75, cont));
          albedo = mix(ocean, ground, land);
          albedo = mix(albedo, vec3(0.75, 0.80, 0.85), smoothstep(0.78, 0.86, lat));
          float clouds = smoothstep(0.52, 0.78, fbm3(ps * 5.0 + vec3(uTime * 0.01, 0.0, 0.0)));
          albedo = mix(albedo, vec3(0.85, 0.88, 0.92), clouds * 0.75);
          float pop = land * smoothstep(0.45, 0.7, fbm3lo(ps * 8.0));
          float lights = lightDots(ps, 120.0, pop * 0.8, 4.0) * 2.0 + lightDots(ps, 300.0, pop * 0.6, 8.0);
          emit = vec3(1.0, 0.74, 0.40) * lights * 6.0 * night * (1.0 - clouds * 0.7);
          specMask = (1.0 - land) * (1.0 - clouds);
        }

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 60.0) * 1.6 * specMask * day;
        spec = spec / (1.0 + spec / 2.0);

        vec3 col = albedo * (day * 1.55 + 0.015) + vec3(1.0, 0.85, 0.65) * spec + emit;
        // terminator warmth and atmospheric rim
        float tb = (ndl - 0.02) * 5.0;
        col += uAtmo * 0.10 * exp(-tb * tb) * (1.0 - fres);
        float limb = smoothstep(-0.35, 0.35, ndl);
        col += uAtmo * fres * (0.25 + 1.2 * limb + uHover * 0.9);

        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        if (lum > 14.0) col *= 14.0 / lum;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function makeHaloMaterial(atmo) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: KEY_DIR.clone() },
      uAtmo:   { value: new THREE.Color(...atmo) },
      uBoost:  { value: 0 },
      uFade:   { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: /* glsl */`
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      uniform vec3 uSunDir;
      uniform vec3 uAtmo;
      uniform float uBoost;
      uniform float uFade;
      void main() {
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float edge = clamp(-dot(N, V), 0.0, 1.0);
        float rim = pow(edge, 5.0);
        float sunSide = smoothstep(-0.4, 0.5, dot(-N, L));
        float fwd = pow(max(dot(-V, L), 0.0), 8.0);
        vec3 col = uAtmo * (0.25 + sunSide * 1.1 + uBoost * 0.8) + vec3(1.0, 0.75, 0.45) * fwd * 1.5;
        float a = rim * uFade;
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
}

function makeRingMaterial(ch, idx) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSunDir:  { value: KEY_DIR.clone() },
      uCenter:  { value: new THREE.Vector3() },
      uRadius:  { value: ch.radius },
      uInner:   { value: 1.35 },
      uOuter:   { value: 2.25 },
      uColor:   { value: new THREE.Color(ch.color) },
      uSeed:    { value: idx * 3.7 + 1.0 },
      uBeat:    { value: 0 },
      uBeatAmt: { value: ch.type === 2 ? 1 : 0 },
      uFade:    { value: 1 },
      uPhase:   { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      uniform vec3 uSunDir;
      uniform vec3 uCenter;
      uniform float uRadius;
      uniform float uInner;
      uniform float uOuter;
      uniform vec3 uColor;
      uniform float uSeed;
      uniform float uBeat;
      uniform float uBeatAmt;
      uniform float uFade;
      uniform float uPhase;
      ${GLSL_COMMON}

      void main() {
        vec3 rel = vWorldPos - uCenter;
        float r = length(rel) / uRadius;
        float u = clamp((r - uInner) / (uOuter - uInner), 0.0, 1.0);
        // Ring structure: many thin ringlets plus a couple of clear gaps
        float ringlets = vnoise2(vec2(u * 90.0, uSeed)) * 0.6 + vnoise2(vec2(u * 23.0, uSeed + 4.0)) * 0.4;
        float dens = smoothstep(0.2, 0.75, ringlets);
        dens *= smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.85, u);
        dens *= 1.0 - exp(-pow((u - 0.62) * 38.0, 2.0)) * 0.95;
        dens *= 1.0 - exp(-pow((u - 0.28) * 60.0, 2.0)) * 0.7;

        // Planet shadow on the ring
        vec3 L = normalize(uSunDir);
        float b = dot(rel, L);
        float c = dot(rel, rel) - uRadius * uRadius;
        float disc = b * b - c;
        float shadow = (disc > 0.0 && b < 0.0) ? 0.12 : 1.0;

        vec3 V = normalize(cameraPosition - vWorldPos);
        float back = pow(max(dot(-V, L), 0.0), 4.0); // forward scattering through the ring
        vec3 base = mix(vec3(0.78, 0.74, 0.70), uColor, 0.55);
        vec3 col = base * (0.55 + 0.9 * abs(dot(vNormalW, L)) + back * 1.8) * shadow;

        // Beat wave travelling outward on the music planet
        float wave = exp(-pow((u - fract(uPhase)) * 9.0, 2.0)) * uBeatAmt;
        col += uColor * wave * (0.6 + uBeat * 1.4) * 1.6;

        float a = dens * 0.85 * uFade;
        gl_FragColor = vec4(col * 1.2, a);
      }
    `,
  });
}

export function createSolarSystem() {
  const root = new THREE.Group();
  root.visible = false;

  // Distant solar-system center along SUN_DIR (sun glow comes from backdrop shader)
  const sunCenter = SUN_DIR.clone().multiplyScalar(115);

  const planetMeshes = [];
  const planetItems = ABOUT_CHAPTERS.map((ch, idx) => {
    const pGroup = new THREE.Group();
    pGroup.position.copy(ch.pos);

    const mat = makeSubPlanetMaterial(ch, idx);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(ch.radius, 96, 64), mat);
    mesh.userData.chapterIndex = idx;
    mesh.rotation.z = 0.25 * (idx % 2 === 0 ? 1 : -1);
    pGroup.add(mesh);
    planetMeshes.push(mesh);

    const haloMat = makeHaloMaterial(ch.palette.atmo);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(ch.radius * 1.12, 64, 32), haloMat);
    pGroup.add(halo);

    let ringMat = null;
    if (ch.palette.ring) {
      ringMat = makeRingMaterial(ch, idx);
      ringMat.uniforms.uInner.value = ch.type === 2 ? 1.30 : 1.40;
      ringMat.uniforms.uOuter.value = ch.type === 2 ? 2.40 : 2.05;
      const rGeo = new THREE.RingGeometry(
        ch.radius * ringMat.uniforms.uInner.value,
        ch.radius * ringMat.uniforms.uOuter.value,
        160, 4
      );
      const ring = new THREE.Mesh(rGeo, ringMat);
      ring.rotation.set(1.22, 0.25 * (idx % 2 === 0 ? 1 : -1), 0.18);
      pGroup.add(ring);
    }

    // Selection reticle around each planet
    const selMat = new THREE.MeshBasicMaterial({
      color: ch.color,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(ch.radius * 1.24, ch.radius * 1.28, 96),
      selMat
    );
    pGroup.add(selRing);

    root.add(pGroup);

    // Tilted orbital ring passing exactly through this planet's position around sunCenter
    const vRad = new THREE.Vector3().subVectors(ch.pos, sunCenter);
    const distFromSun = vRad.length();
    const uAxis = vRad.clone().normalize();
    const eclipticNorm = new THREE.Vector3(-0.18, 0.94, 0.26).normalize();
    const wAxis = new THREE.Vector3().crossVectors(eclipticNorm, uAxis).normalize();
    const pts = [];
    const segs = 160;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      pts.push(
        new THREE.Vector3()
          .copy(sunCenter)
          .addScaledVector(uAxis, Math.cos(a) * distFromSun)
          .addScaledVector(wAxis, Math.sin(a) * distFromSun)
      );
    }
    const orbitCurve = new THREE.CatmullRomCurve3(pts, true);
    const orbitTube = new THREE.Mesh(
      new THREE.TubeGeometry(orbitCurve, 240, 0.035, 5, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(ch.color).lerp(new THREE.Color(0x5ce1ff), 0.6),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    root.add(orbitTube);

    return { ch, pGroup, mesh, mat, haloMat, ringMat, selRing, selMat, orbitTube };
  });

  // ---- Tool satellites orbiting the legacy planet ----
  const legacyItem = planetItems.find((it) => it.ch.id === 'legacy');
  const satRoot = new THREE.Group();
  legacyItem.pGroup.add(satRoot);
  const satBodyMat = new THREE.MeshStandardMaterial({ color: 0xd8a650, metalness: 0.9, roughness: 0.3, envMapIntensity: 2.2 });
  const satPanelMat = new THREE.MeshStandardMaterial({ color: 0x1c3a78, metalness: 0.7, roughness: 0.25, envMapIntensity: 2.4, side: THREE.DoubleSide });
  const satBodyGeo = new THREE.BoxGeometry(0.16, 0.16, 0.24);
  const satPanelGeo = new THREE.BoxGeometry(0.34, 0.01, 0.16);
  const satHitGeo = new THREE.SphereGeometry(0.42, 8, 6);
  const satHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const satellites = [];
  const toolHits = [];

  function addTool(tool) {
    const i = satellites.length;
    const R = legacyItem.ch.radius;
    const orbit = new THREE.Group();
    orbit.rotation.set(0.35 + ((i * 0.83) % 1.1), (i * 1.91) % (Math.PI * 2), (i * 0.47) % 0.6 - 0.3);
    const arm = new THREE.Group();
    orbit.add(arm);
    const sat = new THREE.Group();
    const orbitR = R * (1.7 + i * 0.32);
    sat.position.x = orbitR;
    sat.scale.setScalar(1.8);
    arm.add(sat);
    // Faint gold orbit line
    const ringPts = [];
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR));
    }
    const orbitLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    orbit.add(orbitLine);
    sat.add(new THREE.Mesh(satBodyGeo, satBodyMat));
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(satPanelGeo, satPanelMat);
      p.position.x = sx * 0.26;
      sat.add(p);
    }
    const glow = makeGlowSprite(new THREE.Color(0xffd27a).multiplyScalar(1.6), 0.55);
    sat.add(glow);
    const hit = new THREE.Mesh(satHitGeo, satHitMat);
    hit.userData.toolIndex = i;
    sat.add(hit);
    toolHits.push(hit);
    satRoot.add(orbit);
    satellites.push({
      tool, orbit, arm, sat, glow, orbitLine,
      speed: 0.22 / (1 + i * 0.35),
      phase: i * 2.399,
    });
  }

  function setTools(list) {
    const known = new Set(satellites.map((s) => s.tool.url));
    for (const tool of list) if (!known.has(tool.url)) addTool(tool);
  }

  const tmpW = new THREE.Vector3();

  function update(t, solarBlend, activeIndex, hoverIndex, camera, hoverTool = -1) {
    root.visible = solarBlend > 0.01;
    if (!root.visible) return;

    const beatPhase = (t * BPM) / 60;
    const beat = Math.pow(1 - (beatPhase % 1), 3);

    for (let i = 0; i < planetItems.length; i++) {
      const item = planetItems[i];
      item.mat.uniforms.uTime.value = t;
      item.mat.uniforms.uBeat.value = beat;
      const isActive = i === activeIndex;
      const isHover = i === hoverIndex;
      const hl = isActive ? 1.0 : isHover ? 0.65 : 0.0;
      item.mat.uniforms.uHover.value = hl;
      item.haloMat.uniforms.uBoost.value = hl;
      item.haloMat.uniforms.uFade.value = solarBlend;
      item.orbitTube.material.opacity = (isActive ? 0.5 : 0.14) * solarBlend;

      // Gentle orbital bob
      item.pGroup.position.y = item.ch.pos.y + Math.sin(t * 0.45 + i * 1.7) * 0.16;
      item.focus = (item.focus || 0) + ((isActive ? 1 : 0) - (item.focus || 0)) * 0.08;
      const sc = (0.4 + 0.6 * solarBlend) * (1 + 0.15 * item.focus);
      item.pGroup.scale.setScalar(sc);

      if (item.ringMat) {
        item.pGroup.getWorldPosition(tmpW);
        item.ringMat.uniforms.uCenter.value.copy(tmpW);
        item.ringMat.uniforms.uRadius.value = item.ch.radius * sc;
        item.ringMat.uniforms.uBeat.value = beat;
        item.ringMat.uniforms.uPhase.value = beatPhase * 0.25;
        item.ringMat.uniforms.uFade.value = solarBlend;
      }

      // Billboard selection ring toward camera (kept below)
      item.selRing.quaternion.copy(camera.quaternion);
      item.selMat.opacity = (isActive ? 0.85 : isHover ? 0.45 : 0.0) * solarBlend;
    }

    const legacyActive = planetItems[activeIndex] === legacyItem;
    for (let k = 0; k < satellites.length; k++) {
      const s = satellites[k];
      s.arm.rotation.y = t * s.speed + s.phase;
      s.sat.rotation.set(t * 0.3 + k, t * 0.2, 0);
      const hot = k === hoverTool;
      const pulse = 0.75 + 0.25 * Math.sin(t * 2.2 + k * 1.3);
      s.glow.material.opacity = solarBlend * (hot ? 1.0 : 0.8 * pulse);
      s.glow.scale.setScalar(hot ? 1.4 : 0.85);
      s.orbitLine.material.opacity = solarBlend * (hot ? 0.55 : legacyActive ? 0.28 : 0.12);
    }
  }

  return { root, planetItems, planetMeshes, update, setTools, satellites, toolHits };
}
