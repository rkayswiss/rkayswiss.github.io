import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildGate, R_OUT } from './stargate.js';

// ---------------------------------------------------------------------------
// The far side of the gate: a small jungle clearing on another world. Low sun
// through a dense canopy, dappled shadows, light shafts full of pollen, ferns
// and broad leaves swaying in the wind, a pond, old ruins and an overgrown
// gate to dial home with. The visitor walks freely inside the clearing.
// Everything is drawn here: canvas textures and primitives, no assets.
// ---------------------------------------------------------------------------

const EYE = 1.65;
const BOUND = 11.2; // walkable radius around the clearing centre
const CENTRE = new THREE.Vector2(0, -0.5);
const GATE_Z = -9.2;
const PLINTH = 0.45;
const GATE_Y = PLINTH + R_OUT + 0.16;
const POND = { x: -6.2, z: 3.2, r: 2.3 };
const LOG = { a: new THREE.Vector3(4.4, 0, 6.6), b: new THREE.Vector3(9.6, 0, 1.8), r: 0.5 };
const DHD = new THREE.Vector2(3.1, -6.4);
const HOME = [4, 19, 27, 9, 33, 14, 0]; // the address the gate dials to get back

const smoother = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const sstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
// value noise and fbm for the ground and the bark
function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, o = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < o; i++) { s += vnoise(x * f, z * f) * a; f *= 2.03; a *= 0.5; }
  return s;
}
// ground height: a flat clearing in a bowl, a pond hollow and the gate's plinth area
export function groundHeight(x, z) {
  const r = Math.hypot(x - CENTRE.x, z - CENTRE.y);
  const base = (fbm(x * 0.09 + 3.1, z * 0.09 - 1.7) - 0.5) * 1.1;
  const rim = sstep(10.5, 32, r) * (3.2 + fbm(x * 0.045 + 9, z * 0.045 - 4) * 6.5);
  let h = base * (0.25 + 0.75 * sstep(3, 12, r)) + rim;
  const pd = Math.hypot(x - POND.x, z - POND.z);
  h -= 0.95 * sstep(POND.r + 0.9, POND.r - 0.7, pd);
  const g = sstep(5.2, 3.0, Math.hypot(x, (z - GATE_Z) * 0.75));
  h = h * (1 - g);
  return h;
}

function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---- textures ----
export function leafClusterTex() {
  return canvasTex(512, 512, (g, w) => {
    g.clearRect(0, 0, w, w);
    const r = seeded(21);
    for (let i = 0; i < 150; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 0.6) * w * 0.4;
      const x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d;
      const len = 26 + r() * 34;
      const rot = r() * Math.PI * 2;
      const l = 24 + r() * 26;
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = `hsl(${92 + r() * 34}, ${45 + r() * 25}%, ${l}%)`;
      g.beginPath();
      g.moveTo(0, -len / 2);
      g.quadraticCurveTo(len * 0.36, 0, 0, len / 2);
      g.quadraticCurveTo(-len * 0.36, 0, 0, -len / 2);
      g.fill();
      g.strokeStyle = `hsla(80, 40%, ${l + 18}%, 0.5)`;
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -len / 2); g.lineTo(0, len / 2); g.stroke();
      g.restore();
    }
  });
}
export function frondTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = seeded(5);
    g.strokeStyle = '#3d5a22';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke();
    for (let y = h - 20; y > 10; y -= 11) {
      const k = 1 - y / h;
      const len = (w * 0.46) * Math.sin(Math.min(1, (1 - k) * 1.25) * Math.PI * 0.5 + 0.15) * (0.85 + r() * 0.15);
      for (const s of [-1, 1]) {
        g.fillStyle = `hsl(${96 + r() * 18}, ${50 + r() * 15}%, ${26 + r() * 14 + k * 6}%)`;
        g.beginPath();
        g.moveTo(w / 2, y);
        g.quadraticCurveTo(w / 2 + s * len * 0.6, y - 9, w / 2 + s * len, y - 14);
        g.quadraticCurveTo(w / 2 + s * len * 0.5, y + 2, w / 2, y + 5);
        g.fill();
      }
    }
  });
}
export function broadLeafTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, '#2c5a1c'); grd.addColorStop(0.5, '#4f8a2c'); grd.addColorStop(1, '#2c5a1c');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(w / 2, h - 4);
    g.bezierCurveTo(-w * 0.1, h * 0.7, w * 0.04, h * 0.12, w / 2, 4);
    g.bezierCurveTo(w * 0.96, h * 0.12, w * 1.1, h * 0.7, w / 2, h - 4);
    g.fill();
    g.strokeStyle = 'rgba(190,230,140,0.55)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(w / 2, h - 4); g.lineTo(w / 2, 10); g.stroke();
    g.lineWidth = 1.4;
    for (let y = h - 50; y > 40; y -= 34) {
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * w * 0.25, y - 20, w / 2 + s * w * 0.42, y - 52); g.stroke();
      }
    }
    // a few bite marks and dry tips
    g.globalCompositeOperation = 'destination-out';
    const r = seeded(9);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(r() < 0.5 ? 20 + r() * 30 : w - 20 - r() * 30, 80 + r() * 300, 8 + r() * 10, 0, Math.PI * 2); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  });
}
function grassTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = seeded(14);
    for (let i = 0; i < 46; i++) {
      const x = 20 + r() * (w - 40);
      const top = 20 + r() * 110;
      const bend = (r() - 0.5) * 60;
      g.strokeStyle = `hsl(${62 + r() * 40}, ${38 + r() * 22}%, ${30 + r() * 26}%)`;
      g.lineWidth = 2 + r() * 3;
      g.beginPath();
      g.moveTo(x, h);
      g.quadraticCurveTo(x + bend * 0.3, (h + top) / 2, x + bend, top);
      g.stroke();
    }
  });
}
function barkTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#5a5046';
    g.fillRect(0, 0, w, h);
    const r = seeded(31);
    for (let i = 0; i < 260; i++) {
      const x = r() * w;
      const v = 50 + r() * 50;
      g.strokeStyle = `rgba(${v},${v * 0.9},${v * 0.78},0.5)`;
      g.lineWidth = 1 + r() * 4;
      g.beginPath();
      g.moveTo(x, r() * h);
      g.lineTo(x + (r() - 0.5) * 10, r() * h);
      g.stroke();
    }
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = 'rgba(24,20,16,0.7)';
      g.lineWidth = 1.5 + r() * 2.5;
      const x = r() * w, y = r() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + 30 + r() * 90); g.stroke();
    }
    // moss and lichen
    for (let i = 0; i < 160; i++) {
      g.fillStyle = r() < 0.75 ? `rgba(${70 + r() * 40},${110 + r() * 50},${40 + r() * 20},${0.3 + r() * 0.4})` : `rgba(200,205,180,${0.2 + r() * 0.3})`;
      g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 9, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: true });
}
function groundTex() {
  return canvasTex(1024, 1024, (g, w) => {
    g.fillStyle = '#3e3424';
    g.fillRect(0, 0, w, w);
    const r = seeded(44);
    // soil grain
    for (let i = 0; i < 9000; i++) {
      const v = 30 + r() * 45;
      g.fillStyle = `rgba(${v + 10},${v},${v * 0.6},0.35)`;
      g.fillRect(r() * w, r() * w, 2 + r() * 3, 2 + r() * 3);
    }
    // leaf litter: small dry and green leaves
    for (let i = 0; i < 1400; i++) {
      const x = r() * w, y = r() * w, len = 8 + r() * 18, rot = r() * Math.PI * 2;
      const dry = r() < 0.7;
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillStyle = dry ? `hsl(${25 + r() * 20}, ${35 + r() * 25}%, ${16 + r() * 20}%)` : `hsl(${80 + r() * 30}, ${35 + r() * 20}%, ${18 + r() * 12}%)`;
      g.beginPath(); g.ellipse(0, 0, len / 2, len / 5, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // moss patches
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${60 + r() * 30},${90 + r() * 40},${28 + r() * 18},${0.18 + r() * 0.25})`;
      g.beginPath(); g.arc(r() * w, r() * w, 10 + r() * 40, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: true });
}
function stoneTex(seed = 3) {
  return canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#6c695e';
    g.fillRect(0, 0, w, w);
    const r = seeded(seed);
    for (let i = 0; i < 2400; i++) {
      const v = 70 + r() * 60;
      g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.86},0.3)`;
      g.beginPath(); g.arc(r() * w, r() * w, 1 + r() * 6, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(30,28,22,0.6)';
    for (let i = 0; i < 18; i++) {
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      let x = r() * w, y = r() * w;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(${60 + r() * 30},${100 + r() * 40},${30 + r() * 20},${0.25 + r() * 0.35})`;
      g.beginPath(); g.arc(r() * w, r() * w * 0.6 + w * 0.4 * r(), 3 + r() * 14, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: true });
}
function waterNormalTex() {
  return canvasTex(256, 256, (g, w) => {
    const img = g.createImageData(w, w);
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const s = 8 / w;
        const hx = fbm((x + 1) * s, y * s, 3) - fbm((x - 1) * s, y * s, 3);
        const hy = fbm(x * s, (y + 1) * s, 3) - fbm(x * s, (y - 1) * s, 3);
        const i = (y * w + x) * 4;
        img.data[i] = 128 + hx * 400;
        img.data[i + 1] = 128 + hy * 400;
        img.data[i + 2] = 255;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false, repeat: true });
}
// ---- wind and light through the leaves, added to the standard material ----
export function foliageMaterial(map, { amp = 1, trans = 0.6, shared }) {
  const mat = new THREE.MeshStandardMaterial({
    map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, metalness: 0,
  });
  mat.alphaToCoverage = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.uniforms.uSunView = shared.uSunView;
    sh.uniforms.uSunCol = shared.uSunCol;
    sh.uniforms.uAmp = { value: amp };
    sh.uniforms.uTrans = { value: trans };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uAmp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif
        float sway = uv.y * uv.y * uAmp;
        float ph = uTime * 1.3 + ip.x * 0.37 + ip.z * 0.29;
        float gust = 0.6 + 0.4 * sin(uTime * 0.31 + ip.x * 0.05);
        transformed.x += (sin(ph) * 0.09 + sin(ph * 2.7 + position.y * 3.0) * 0.03) * sway * gust;
        transformed.z += (cos(ph * 0.83) * 0.07 + sin(ph * 3.1 + position.x * 4.0) * 0.025) * sway * gust;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunView;\nuniform vec3 uSunCol;\nuniform float uTrans;')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        {
          // fade out leaves right in front of the eye, so walking through ferns never fills the screen
          float nearFade = smoothstep(0.35, 1.2, length(vViewPosition));
          float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          if (nearFade < dither) discard;
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          // light shining through the leaf when it sits between the eye and the sun
          float back = pow(max(dot(normalize(-vViewPosition), uSunView), 0.0), 4.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * (0.18 + back * 1.4) * uTrans;
        }`);
  };
  mat.customProgramCacheKey = () => `foliage${amp}${trans}`;
  return mat;
}

// a frond bent along its length, base at the origin, growing along +y
export function bentPlane(w, h, segH, curl, cup = 0) {
  const g = new THREE.PlaneGeometry(w, h, 2, segH);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const t = y / h;
    const a = curl * t * t;
    const ny = Math.sin(a) * 0 + y * Math.cos(a * 0.5);
    const nz = -y * Math.sin(a * 0.6) - (x * x) * cup;
    p.setXYZ(i, x, ny, nz);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------
export function createJungle(renderer, { lite = false } = {}) {
  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.05, 420);
  const SUN_DIR = new THREE.Vector3(0.95, 0.62, 0.42).normalize();
  const SUN_COL = new THREE.Color(1.0, 0.84, 0.6);
  const shared = {
    uTime: { value: 0 },
    uSunView: { value: new THREE.Vector3() },
    uSunCol: { value: SUN_COL.clone().multiplyScalar(0.9) },
  };
  const FOG = new THREE.Color(0x9fb08e);
  scene.fog = new THREE.FogExp2(FOG, 0.017);
  const k = lite ? 0.45 : 1;

  // ---- sky: haze at the horizon, a bright sun that the canopy breaks up ----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN_DIR } },
    vertexShader: `varying vec3 vD; void main() { vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      uniform vec3 uSun; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 zen = vec3(0.16, 0.36, 0.52);
        vec3 hor = vec3(0.78, 0.86, 0.66);
        vec3 col = mix(hor, zen, pow(max(h, 0.0), 0.55));
        col = mix(col, vec3(0.22, 0.28, 0.18), smoothstep(0.0, -0.2, d.y));
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.86, 0.6) * (pow(s, 900.0) * 60.0 + pow(s, 60.0) * 2.4 + pow(s, 6.0) * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  // image based light from the same sky over a green ground
  {
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(290, 32), new THREE.MeshBasicMaterial({ color: 0x1f2e14 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    envScene.add(ground);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(envScene, 0.06).texture;
    scene.environmentIntensity = 0.55;
    pm.dispose();
  }

  // ---- light ----
  const sun = new THREE.DirectionalLight(SUN_COL, 4.6);
  sun.position.copy(SUN_DIR).multiplyScalar(50);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 5; sc.far = 110;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xb8d4c0, 0x3a3018, 0.85));

  // ---- ground ----
  const gTex = groundTex();
  gTex.repeat.set(36, 36);
  const groundGeo = new THREE.PlaneGeometry(150, 150, lite ? 140 : 240, lite ? 140 : 240);
  groundGeo.rotateX(-Math.PI / 2);
  {
    const p = groundGeo.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const y = groundHeight(x, z);
      p.setY(i, y);
      // moss where it is wet and shaded, dry soil on the paths
      const m = fbm(x * 0.22 + 5, z * 0.22, 3);
      const path = sstep(2.6, 0.6, Math.abs(x * 0.35 + Math.sin(z * 0.3) * 0.8)) * sstep(-7, 2, z) * sstep(9, 3, z);
      const moss = Math.min(1, Math.max(0, m * 1.6 - 0.45)) * (1 - path * 0.8);
      const wet = sstep(POND.r + 1.6, POND.r, Math.hypot(x - POND.x, z - POND.z));
      col[i * 3] = 0.62 + moss * -0.18 - wet * 0.2;
      col[i * 3 + 1] = 0.6 + moss * 0.22 - wet * 0.1;
      col[i * 3 + 2] = 0.5 - moss * 0.12 - wet * 0.12;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    groundGeo.computeVertexNormals();
  }
  const groundMat = new THREE.MeshStandardMaterial({ map: gTex, bumpMap: gTex, bumpScale: 1.4, vertexColors: true, roughness: 0.95, metalness: 0 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- colliders the visitor cannot walk through ----
  const colliders = [];
  const addCol = (x, z, r) => colliders.push({ x, z, r });

  // ---- trees: buttressed trunks, branches, and a canopy of leaf clusters ----
  const rnd = seeded(2026);
  const trees = [];
  const hero = [[-12.5, -4.5], [12.8, -2], [-10.5, 7.5], [11.5, 8.5], [-4, 12.6], [5.8, 12.4], [-8.6, -11], [8.8, -11.6], [0.5, -15], [-15.5, 2.5], [15.2, 3.4]];
  for (const [x, z] of hero) trees.push({ x, z, h: 20 + rnd() * 8, r: 0.75 + rnd() * 0.35, hero: true });
  for (let i = 0; i < Math.round(130 * (lite ? 0.55 : 1)); i++) {
    const a = rnd() * Math.PI * 2;
    const d = 16 + Math.pow(rnd(), 0.9) * 52;
    trees.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h: 16 + rnd() * 14, r: 0.35 + rnd() * 0.55, hero: false });
  }
  const barkMap = barkTex();
  const trunkGeos = [];
  const canopy = [];
  for (const t of trees) {
    const seg = t.hero ? 22 : 14;
    const geo = new THREE.CylinderGeometry(t.r * 0.45, t.r, t.h, seg, t.hero ? 24 : 12, true);
    geo.translate(0, t.h / 2, 0);
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    const seed = rnd() * 10;
    const lean = new THREE.Vector2((rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.6);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ang = Math.atan2(z, x);
      const rr = Math.hypot(x, z);
      let f = 1 + (vnoise(ang * 2 + seed, y * 0.4) - 0.5) * 0.25;
      // buttress roots fan out at the base
      const fl = Math.exp(-y * (t.hero ? 0.75 : 1.4));
      f *= 1 + fl * (t.hero ? 2.4 : 1.0) * Math.pow(Math.max(0, Math.cos(5 * ang + seed)), 4) + fl * 0.5;
      const k2 = y / t.h;
      p.setXYZ(i, x * f + lean.x * k2 * k2 * 2 + Math.sin(y * 0.15 + seed) * 0.25, y - fl * 0.4, z * f + lean.y * k2 * k2 * 2);
      uv.setXY(i, uv.getX(i) * Math.max(2, Math.round(t.r * 5)), y / 2.5);
      void rr;
    }
    geo.translate(t.x, groundHeight(t.x, t.z), t.z);
    // each tree its own bark: pale grey, warm brown or green with moss, mossier low down
    {
      const tint = [[1.0, 0.98, 0.92], [0.86, 0.74, 0.6], [0.72, 0.86, 0.6], [1.08, 1.06, 1.0]][Math.floor(rnd() * 4)];
      const cp = geo.attributes.position;
      const col = new Float32Array(cp.count * 3);
      const gy = groundHeight(t.x, t.z);
      for (let i = 0; i < cp.count; i++) {
        const y = cp.getY(i) - gy;
        const moss = sstep(4, 0, y) * 0.5 + (vnoise(cp.getX(i) * 1.5, y * 0.6 + seed) > 0.72 ? 0.35 : 0);
        col[i * 3] = tint[0] * (1 - moss * 0.45);
        col[i * 3 + 1] = tint[1] * (1 - moss * 0.08);
        col[i * 3 + 2] = tint[2] * (1 - moss * 0.5);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    trunkGeos.push(geo.toNonIndexed());
    const top = new THREE.Vector3(t.x + lean.x * 2, groundHeight(t.x, t.z) + t.h, t.z + lean.y * 2);
    // branches up into the clusters
    const nCl = t.hero ? 4 : 2 + Math.floor(rnd() * 2);
    for (let c = 0; c < nCl; c++) {
      const a = rnd() * Math.PI * 2;
      const out = (t.hero ? 3.5 : 2.2) + rnd() * 2.5;
      const cc = new THREE.Vector3(top.x + Math.cos(a) * out, top.y - 1.5 + rnd() * 3, top.z + Math.sin(a) * out);
      const from = new THREE.Vector3(top.x, top.y - 3 - rnd() * 3, top.z);
      const dir = cc.clone().sub(from);
      const bl = dir.length();
      const bg = new THREE.CylinderGeometry(t.r * 0.12, t.r * 0.28, bl, 8, 1, true);
      bg.translate(0, bl / 2, 0);
      bg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
      bg.translate(from.x, from.y, from.z);
      bg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(bg.attributes.position.count * 3).fill(0.85), 3));
      trunkGeos.push(bg.toNonIndexed());
      canopy.push({ c: cc, r: (t.hero ? 4.2 : 3.2) + rnd() * 1.6 });
    }
    if (t.hero || Math.hypot(t.x, t.z) < 16) addCol(t.x, t.z, t.r * (t.hero ? 2.2 : 1.6));
  }
  // drop the per-geometry uv mismatch: strip normals and rebuild after merging
  for (const g of trunkGeos) { if (g.attributes.uv == null) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); }
  const trunkGeo = mergeGeometries(trunkGeos.map((g) => { const n = new THREE.BufferGeometry(); n.setAttribute('position', g.attributes.position); n.setAttribute('uv', g.attributes.uv); n.setAttribute('color', g.attributes.color); return n; }));
  trunkGeo.computeVertexNormals();
  const trunks = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ map: barkMap, bumpMap: barkMap, bumpScale: 2.2, color: 0xd8d0c0, vertexColors: true, roughness: 0.92 }));
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  scene.add(trunks);

  // canopy leaf cards
  const leafTex = leafClusterTex();
  const canopyMat = foliageMaterial(leafTex, { amp: 0.6, trans: 0.9, shared });
  canopyMat.color = new THREE.Color(0.82, 0.92, 0.72);
  const perCluster = lite ? 16 : 30;
  const canopyN = canopy.length * perCluster;
  const canopyMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), canopyMat, canopyN);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const v = new THREE.Vector3();
    const e = new THREE.Euler();
    let n = 0;
    for (const cl of canopy) {
      for (let i = 0; i < perCluster; i++) {
        v.set(rnd() - 0.5, (rnd() - 0.5) * 0.55, rnd() - 0.5).normalize().multiplyScalar(Math.pow(rnd(), 0.5) * cl.r);
        v.add(cl.c);
        e.set(-Math.PI / 2 + (rnd() - 0.5) * 1.4, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.8);
        q.setFromEuler(e);
        const sz = 0.8 + rnd() * 0.7;
        s.set(sz, sz, sz);
        m.compose(v, q, s);
        canopyMesh.setMatrixAt(n++, m);
      }
    }
  }
  canopyMesh.castShadow = true;
  canopyMesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.45 });
  canopyMesh.frustumCulled = false;
  scene.add(canopyMesh);

  // lianas hanging from the canopy, sagging between branches or dropping to the ground
  {
    const lg = [];
    let n = 0;
    for (const cl of canopy) {
      if (n >= (lite ? 30 : 64)) break;
      const d = Math.hypot(cl.c.x, cl.c.z);
      if (d > 26 || rnd() < 0.35) continue;
      n++;
      const a = new THREE.Vector3(cl.c.x + (rnd() - 0.5) * cl.r, cl.c.y - cl.r * 0.4, cl.c.z + (rnd() - 0.5) * cl.r);
      const pts = [a];
      if (rnd() < 0.5) {
        // a loop sagging toward a neighbouring point
        const b = a.clone().add(new THREE.Vector3((rnd() - 0.5) * 8, (rnd() - 0.5) * 2, (rnd() - 0.5) * 8));
        const sag = 3 + rnd() * 6;
        for (let i = 1; i <= 10; i++) {
          const t = i / 10;
          pts.push(a.clone().lerp(b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0)));
        }
      } else {
        // straight down, swinging out a little, ending just above the ground
        const end = 0.4 + rnd() * 5;
        const gx = a.x + (rnd() - 0.5) * 1.5, gz = a.z + (rnd() - 0.5) * 1.5;
        const gy = groundHeight(gx, gz) + end;
        for (let i = 1; i <= 8; i++) {
          const t = i / 8;
          pts.push(new THREE.Vector3(a.x + (gx - a.x) * t + Math.sin(t * 5 + n) * 0.35, a.y + (gy - a.y) * t, a.z + (gz - a.z) * t + Math.cos(t * 4 + n) * 0.35));
        }
      }
      lg.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.03 + rnd() * 0.045, 5, false));
    }
    if (lg.length) {
      const lianas = new THREE.Mesh(mergeGeometries(lg), new THREE.MeshStandardMaterial({ color: 0x4a5a2c, roughness: 0.85 }));
      lianas.castShadow = true;
      scene.add(lianas);
    }
  }

  // ---- undergrowth ----
  const free = (x, z, pad = 0) => {
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.4 + pad) return false;
    if (Math.abs(x) < 5 + pad && z < GATE_Z + 3.6 && z > GATE_Z - 2.5) return false;
    if (Math.hypot(x - DHD.x, z - DHD.y) < 1.2 + pad) return false;
    if (Math.hypot(x - 8.25, z - 4.55) < 2.5) return false; // a little space around the hat
    for (const c of colliders) if (Math.hypot(x - c.x, z - c.z) < c.r * 0.8) return false;
    return true;
  };
  // ferns: eight bent fronds around a centre
  const frondGeo = bentPlane(0.55, 1.7, 8, 1.6);
  const fernParts = [];
  for (let i = 0; i < 8; i++) {
    const g = frondGeo.clone();
    g.rotateX(-0.35 - (i % 2) * 0.25);
    g.rotateY((i / 8) * Math.PI * 2 + (i % 2) * 0.3);
    fernParts.push(g);
  }
  const fernGeo = mergeGeometries(fernParts);
  const fernMat = foliageMaterial(frondTex(), { amp: 0.9, trans: 0.7, shared });
  const fernN = Math.round(420 * k);
  const ferns = new THREE.InstancedMesh(fernGeo, fernMat, fernN);
  // broad leaf plants: five cupped leaves on stalks
  const blParts = [];
  for (let i = 0; i < 5; i++) {
    const g = bentPlane(0.9, 1.5, 6, 1.3, 0.35);
    g.translate(0, 0.35, 0);
    g.rotateX(-0.5 - (i % 2) * 0.3);
    g.rotateY((i / 5) * Math.PI * 2);
    blParts.push(g);
  }
  const blGeo = mergeGeometries(blParts);
  const blMat = foliageMaterial(broadLeafTex(), { amp: 0.7, trans: 0.8, shared });
  const blN = Math.round(150 * k);
  const broad = new THREE.InstancedMesh(blGeo, blMat, blN);
  // grass tufts: three crossed cards
  const gParts = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(0.7, 0.55);
    g.translate(0, 0.27, 0);
    g.rotateY((i / 3) * Math.PI);
    gParts.push(g);
  }
  const grassGeo = mergeGeometries(gParts);
  const grassMat = foliageMaterial(grassTex(), { amp: 1.2, trans: 0.5, shared });
  const grassN = Math.round(900 * k);
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, grassN);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler();
    const place = (mesh, n, rMin, rMax, sMin, sMax, pad, bias) => {
      let i = 0, guard = 0;
      while (i < n && guard++ < n * 20) {
        const a = rnd() * Math.PI * 2;
        const d = rMin + Math.pow(rnd(), bias) * (rMax - rMin);
        const x = CENTRE.x + Math.cos(a) * d, z = CENTRE.y + Math.sin(a) * d;
        if (!free(x, z, pad)) continue;
        // keep the middle and the way to the gate fairly open
        if (d < 8 && rnd() < 0.7) continue;
        const sz = sMin + rnd() * (sMax - sMin);
        e.set((rnd() - 0.5) * 0.2, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.2);
        q.setFromEuler(e);
        v.set(x, groundHeight(x, z) - 0.05, z);
        s.set(sz, sz * (0.85 + rnd() * 0.3), sz);
        m.compose(v, q, s);
        mesh.setMatrixAt(i++, m);
      }
      mesh.count = i;
    };
    place(ferns, fernN, 3.5, 24, 0.7, 1.6, 0.2, 0.9);
    place(broad, blN, 5, 20, 0.8, 1.9, 0.4, 0.8);
    place(grass, grassN, 2.5, 16, 0.45, 0.95, 0, 0.8);
    // a fern right next to the hat, so it is half hidden
    v.set(9.4, groundHeight(9.4, 5.2), 5.2); q.identity(); s.setScalar(1.0); m.compose(v, q, s);
    ferns.setMatrixAt(Math.max(0, ferns.count - 1), m);
  }
  for (const mesh of [ferns, broad, grass]) { mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); }

  // ---- rocks with moss on their tops ----
  const stone = stoneTex(7);
  const rockMat = new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 2, vertexColors: true, roughness: 0.9 });
  const rockGeos = [];
  for (const [x, z, r] of [[-3.8, -6.2, 1.0], [5.2, -5.4, 0.8], [-9, -2.4, 1.35], [9.6, -4.4, 1.1], [-2.4, 9.2, 1.0], [2.8, 9.8, 0.7], [-9.4, 6.4, 1.25], [1.6, -3.0, 0.45], [-6.8, 0.4, 0.6], [-4.4, 4.8, 0.5]]) {
    const g = new THREE.IcosahedronGeometry(r, 4);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const sd = rnd() * 9;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const n = v.clone().normalize();
      const f = 1 + (fbm(n.x * 2 + sd, n.z * 2 + n.y * 1.3, 4) - 0.5) * 0.7;
      v.multiplyScalar(f);
      v.y *= 0.62;
      p.setXYZ(i, v.x, v.y, v.z);
      const moss = sstep(0.1, 0.6, n.y + (vnoise(n.x * 6 + sd, n.z * 6) - 0.5) * 0.5);
      col[i * 3] = 0.78 - moss * 0.4;
      col[i * 3 + 1] = 0.76 + moss * 0.0;
      col[i * 3 + 2] = 0.7 - moss * 0.42;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.rotateY(rnd() * Math.PI);
    g.translate(x, groundHeight(x, z) + r * 0.12, z);
    rockGeos.push(g);
    addCol(x, z, r * 1.05 + 0.3);
  }
  const rocks = new THREE.Mesh(mergeGeometries(rockGeos), rockMat);
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);

  // ---- a fallen, mossy log with shelf fungi ----
  {
    const dir = LOG.b.clone().sub(LOG.a);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(LOG.r * 0.85, LOG.r, len, 20, 12, false);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const f = 1 + (vnoise(Math.atan2(z, x) * 2, y * 0.8) - 0.5) * 0.18;
      p.setXYZ(i, x * f, y, z * f);
      const up = sstep(-0.1, 0.5, x / LOG.r); // +x becomes the top after the roll
      col[i * 3] = 0.8 - up * 0.42; col[i * 3 + 1] = 0.74 + up * 0.04; col[i * 3 + 2] = 0.66 - up * 0.42;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const logMat = new THREE.MeshStandardMaterial({ map: barkMap, bumpMap: barkMap, bumpScale: 2, vertexColors: true, roughness: 0.92 });
    const log = new THREE.Mesh(g, logMat);
    const mid = LOG.a.clone().add(LOG.b).multiplyScalar(0.5);
    mid.y = (groundHeight(LOG.a.x, LOG.a.z) + groundHeight(LOG.b.x, LOG.b.z)) / 2 + LOG.r * 0.7;
    log.position.copy(mid);
    log.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    log.rotateY(Math.PI / 2);
    log.castShadow = log.receiveShadow = true;
    scene.add(log);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd8b888, roughness: 0.7, emissive: 0x3a2208, emissiveIntensity: 0.3 });
    for (let i = 0; i < 7; i++) {
      const t = 0.15 + i * 0.11;
      const pnt = LOG.a.clone().lerp(LOG.b, t);
      const shelf = new THREE.Mesh(new THREE.CylinderGeometry(0.18 + rnd() * 0.1, 0.2, 0.05, 16, 1, false, 0, Math.PI), capMat);
      const side = i % 2 ? 1 : -1;
      const nrm = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(side);
      shelf.position.set(pnt.x + nrm.x * (LOG.r - 0.02), mid.y - 0.1 + rnd() * 0.35, pnt.z + nrm.z * (LOG.r - 0.02));
      shelf.rotation.y = Math.atan2(nrm.x, nrm.z) - Math.PI / 2;
      scene.add(shelf);
    }
    for (let i = 0; i <= 6; i++) { const pnt = LOG.a.clone().lerp(LOG.b, i / 6); addCol(pnt.x, pnt.z, LOG.r + 0.35); }
  }

  // ---- the pond: dark water, lily pads, reeds ----
  const waterNrm = waterNormalTex();
  waterNrm.repeat.set(3, 3);
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 0.7, 64), new THREE.MeshPhysicalMaterial({
    color: 0x0c201a, roughness: 0.04, metalness: 0, normalMap: waterNrm, normalScale: new THREE.Vector2(0.25, 0.25),
    clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(POND.x, -0.42, POND.z);
  water.receiveShadow = true;
  scene.add(water);
  addCol(POND.x, POND.z, POND.r + 0.15);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3f7a2a, roughness: 0.5, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * POND.r * 0.85;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.22 + rnd() * 0.18, 20, 0.3, Math.PI * 2 - 0.3), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = rnd() * Math.PI * 2;
    pad.position.set(POND.x + Math.cos(a) * d, -0.41, POND.z + Math.sin(a) * d);
    scene.add(pad);
    if (i % 3 === 0) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), new THREE.MeshStandardMaterial({ color: 0xffd6e8, emissive: 0xff8ab8, emissiveIntensity: 0.3 }));
      flower.position.set(pad.position.x, -0.36, pad.position.z);
      scene.add(flower);
    }
  }
  {
    const reedGeos = [];
    for (let i = 0; i < 60; i++) {
      const a = rnd() * Math.PI * 2, d = POND.r + 0.2 + rnd() * 0.7;
      const x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d;
      const h = 0.8 + rnd() * 1.1;
      const g = new THREE.CylinderGeometry(0.008, 0.016, h, 4, 1, true);
      g.translate(0, h / 2, 0);
      g.rotateZ((rnd() - 0.5) * 0.3);
      g.rotateX((rnd() - 0.5) * 0.3);
      g.translate(x, groundHeight(x, z), z);
      reedGeos.push(g);
    }
    const reeds = new THREE.Mesh(mergeGeometries(reedGeos), new THREE.MeshStandardMaterial({ color: 0x5f7a34, roughness: 0.8 }));
    scene.add(reeds);
  }

  // ---- ruins: the plinth and steps under the gate, broken pillars, fallen blocks ----
  const ruinTex = stoneTex(19);
  const ruinMat = new THREE.MeshStandardMaterial({ map: ruinTex, bumpMap: ruinTex, bumpScale: 2.4, color: 0xc8c2b0, roughness: 0.9 });
  {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, PLINTH, 3.6), ruinMat);
    plinth.position.set(0, PLINTH / 2, GATE_Z);
    plinth.castShadow = plinth.receiveShadow = true;
    scene.add(plinth);
    for (let s = 0; s < 2; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(5 - s * 0.6, PLINTH / 2, 0.6), ruinMat);
      step.position.set(0, PLINTH / 4 + s * PLINTH / 2 - (s ? 0 : 0), GATE_Z + 1.8 + 0.6 * (1 - s) + 0.3);
      step.scale.y = s ? 1 : 1;
      step.position.y = PLINTH / 4 + (s ? PLINTH / 2 : 0);
      step.position.z = GATE_Z + 1.8 + (s ? 0.3 : 0.9);
      step.castShadow = step.receiveShadow = true;
      scene.add(step);
    }
    for (const [x, z, h, tilt] of [[-4.6, GATE_Z + 1.4, 3.2, 0], [4.6, GATE_Z + 1.4, 1.6, 0.15], [-7.2, GATE_Z + 3.4, 2.2, -0.2]]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, h, 14), ruinMat);
      pillar.position.set(x, groundHeight(x, z) + h / 2, z);
      pillar.rotation.z = tilt;
      pillar.castShadow = pillar.receiveShadow = true;
      scene.add(pillar);
      addCol(x, z, 0.75);
    }
    for (const [x, z, ry] of [[6.6, GATE_Z + 3.0, 0.4], [-5.6, -3.6, 1.1], [3.6, 3.2, 2.2]]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), ruinMat);
      block.position.set(x, groundHeight(x, z) + 0.26, z);
      block.rotation.set(0.08, ry, 0.05);
      block.castShadow = block.receiveShadow = true;
      scene.add(block);
      addCol(x, z, 0.75);
    }
  }

  // ---- the overgrown gate and its small dialing stone ----
  const gate = buildGate({ overgrown: true, reduced });
  gate.group.position.set(0, GATE_Y, GATE_Z);
  scene.add(gate.group);
  for (const x of [-3.2, -2.2, 2.2, 3.2]) addCol(x, GATE_Z, 0.75);
  // vines draped over the ring
  {
    const vg = [];
    for (let i = 0; i < 9; i++) {
      const a0 = Math.PI * (0.15 + rnd() * 0.7);
      const pts = [];
      const x0 = Math.cos(a0) * R_OUT, y0 = Math.sin(a0) * R_OUT;
      pts.push(new THREE.Vector3(x0, y0 + 0.15, 0.1));
      const drop = 1 + rnd() * 2.6;
      pts.push(new THREE.Vector3(x0 * 1.04, y0 - drop * 0.4, 0.38));
      pts.push(new THREE.Vector3(x0 * 1.06 + (rnd() - 0.5) * 0.3, y0 - drop, 0.42));
      const curve = new THREE.CatmullRomCurve3(pts);
      vg.push(new THREE.TubeGeometry(curve, 16, 0.035 + rnd() * 0.03, 5, false));
    }
    const vines = new THREE.Mesh(mergeGeometries(vg), new THREE.MeshStandardMaterial({ color: 0x3f5a22, roughness: 0.85 }));
    gate.group.add(vines);
    // leaf cards along the top of the ring
    const ivy = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 0.8), foliageMaterial(leafTex, { amp: 0.3, trans: 0.9, shared }), 60);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 60; i++) {
      const a = Math.PI * (0.05 + rnd() * 0.9) + (i % 4 === 0 ? Math.PI : 0);
      const rr = R_OUT - 0.1 + rnd() * 0.3;
      e.set((rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2, rnd() * Math.PI);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, (rnd() - 0.4) * 0.6), q, new THREE.Vector3(1, 1, 1).multiplyScalar(0.6 + rnd() * 0.7));
      ivy.setMatrixAt(i, m);
    }
    gate.group.add(ivy);
  }
  const dhd = new THREE.Group();
  dhd.position.set(DHD.x, groundHeight(DHD.x, DHD.y), DHD.y);
  dhd.rotation.y = -0.6;
  scene.add(dhd);
  {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 0.9, 18), ruinMat);
    ped.position.y = 0.45;
    ped.castShadow = true;
    dhd.add(ped);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 0.14, 24), ruinMat);
    top.position.y = 0.95;
    top.rotation.x = 0.4;
    dhd.add(top);
    addCol(DHD.x, DHD.y, 0.8);
  }
  const dhdDome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a1006, emissive: 0xff3a14, emissiveIntensity: 0.35, roughness: 0.3 }));
  dhdDome.position.set(0, 1.03, 0.03);
  dhdDome.rotation.x = 0.4;
  dhd.add(dhdDome);
  const dhdHit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
  dhdHit.position.y = 0.8;
  dhd.add(dhdHit);

  // ---- the hat: a brown felt fedora with a pinched crown, and the whip beside it ----
  const hat = new THREE.Group();
  {
    const felt = new THREE.MeshPhysicalMaterial({ color: 0x6a4a2e, roughness: 0.88, sheen: 1, sheenColor: new THREE.Color(0x9a7a56), sheenRoughness: 0.6 });
    const prof = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r = 0.105 - 0.012 * t * t - (t > 0.82 ? (t - 0.82) * 0.3 : 0);
      prof.push(new THREE.Vector2(Math.max(0.001, r), t * 0.135));
    }
    prof.push(new THREE.Vector2(0.001, 0.13));
    const crownGeo = new THREE.LatheGeometry(prof, 48);
    // the crease down the middle and the pinch at the front
    const p = crownGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const t = y / 0.135;
      const crease = Math.exp(-(x * x) / 0.0012) * 0.035 * sstep(0.55, 1, t);
      const pinch = sstep(0.3, 1, t) * sstep(0.0, 0.08, z) * Math.exp(-(x * x) / 0.004) * 0.02;
      p.setXYZ(i, x * (1 - pinch * 9 * Math.sign(z) * 0), y - crease, z - pinch);
    }
    crownGeo.computeVertexNormals();
    const crown = new THREE.Mesh(crownGeo, felt);
    crown.scale.set(1, 1, 1.18);
    crown.castShadow = true;
    hat.add(crown);
    const brimGeo = new THREE.RingGeometry(0.1, 0.205, 64, 3);
    brimGeo.rotateX(-Math.PI / 2);
    const bp = brimGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), z = bp.getZ(i);
      const rr = Math.hypot(x, z);
      const out = sstep(0.11, 0.205, rr);
      // sides curl up, front and back dip a little
      const ang = Math.atan2(z, x);
      bp.setY(i, out * (0.028 * Math.pow(Math.cos(ang), 2) - 0.014 * Math.pow(Math.sin(ang), 2)) * 1.2);
    }
    brimGeo.computeVertexNormals();
    const brim = new THREE.Mesh(brimGeo, new THREE.MeshPhysicalMaterial({ color: 0x6a4a2e, roughness: 0.88, sheen: 1, sheenColor: new THREE.Color(0x9a7a56), side: THREE.DoubleSide }));
    brim.scale.set(1, 1, 1.15);
    brim.castShadow = true;
    hat.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.107, 0.108, 0.03, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x241810, roughness: 0.6 }));
    band.scale.set(1, 1, 1.18);
    band.position.y = 0.02;
    hat.add(band);
    hat.scale.setScalar(2.0);
    // lying on the ground behind the log, tipped onto its side a little
    hat.position.set(8.25, groundHeight(8.25, 4.55) + 0.06, 4.55);
    hat.rotation.set(0.32, 0.9, -0.18);
    scene.add(hat);
    // the whip, coiled
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const a = t * Math.PI * 2 * 3.2;
      const rr = 0.22 - t * 0.06 + Math.sin(t * 40) * 0.004;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, 0.02 + t * 0.05, Math.sin(a) * rr));
    }
    for (let i = 1; i <= 20; i++) pts.push(new THREE.Vector3(0.16 + i * 0.03, 0.04, -0.05 + Math.sin(i * 0.5) * 0.06));
    const whip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.012, 6, false), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.55 }));
    whip.position.set(7.4, groundHeight(7.4, 5.2) + 0.01, 5.2);
    whip.castShadow = true;
    scene.add(whip);
  }

  // ---- light shafts through the canopy gaps ----
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: shared.uTime, uStr: { value: 1 } },
    vertexShader: `
      varying float vT; varying vec3 vN; varying vec3 vV; varying float vDist; varying vec3 vW;
      void main() {
        vT = uv.y;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        vDist = length(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uStr;
      varying float vT; varying vec3 vN; varying vec3 vV; varying float vDist; varying vec3 vW;
      float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float along = smoothstep(0.0, 0.12, vT) * smoothstep(1.0, 0.55, vT);
        float flick = 0.85 + 0.15 * sin(uTime * 0.7 + vW.x * 0.3 + vW.z * 0.2);
        float near = smoothstep(0.6, 3.0, vDist);
        float a = edge * along * flick * near * uStr * 0.16;
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.62) * a, a);
      }`,
  });
  const shafts = new THREE.Group();
  scene.add(shafts);
  const shaftSpots = [[8.25, 4.55, 0.9], [-2.2, 2.6, 1.4], [3.2, -2.6, 1.1], [-5.6, -4.6, 1.3], [0.6, 6.4, 1.0], [-6.2, 3.2, 1.6], [0, GATE_Z + 1.5, 1.8], [6.5, -7.5, 1.2], [-9, 1, 1.1]];
  for (const [x, z, w] of shaftSpots) {
    const len = 30;
    const g = new THREE.CylinderGeometry(w * 0.7, w, len, 24, 1, true);
    g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, shaftMat);
    m.position.set(x, groundHeight(x, z), z);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SUN_DIR);
    m.renderOrder = 5;
    shafts.add(m);
  }

  // ---- pollen in the light and fireflies in the shade ----
  const pointMat = (count, spread, colorA, size, firefly) => {
    const pos = new Float32Array(count * 3);
    const ph = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * spread;
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 0.5;
      pos[i * 3] = x;
      pos[i * 3 + 1] = groundHeight(x, z) + (firefly ? 0.3 + rnd() * 2.2 : 0.4 + rnd() * 9);
      pos[i * 3 + 2] = z;
      ph[i] = rnd() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: shared.uTime, uColor: { value: new THREE.Color(colorA) }, uSize: { value: size }, uScale: { value: window.innerHeight }, uFly: { value: firefly ? 1 : 0 } },
      vertexShader: `
        attribute float aPh; uniform float uTime; uniform float uSize; uniform float uScale; uniform float uFly;
        varying float vA;
        void main() {
          vec3 p = position;
          float t = uTime * (uFly > 0.5 ? 0.5 : 0.18);
          p += vec3(sin(t + aPh) * 0.6, sin(t * 0.7 + aPh * 2.1) * 0.35, cos(t * 0.9 + aPh) * 0.6);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          gl_PointSize = clamp(uSize * uScale / max(d, 0.1), 1.0, 9.0);
          float blink = uFly > 0.5 ? pow(max(sin(uTime * 1.4 + aPh * 6.0), 0.0), 5.0) : 0.55 + 0.45 * sin(uTime * 0.9 + aPh);
          vA = blink * smoothstep(0.4, 2.0, d) * smoothstep(40.0, 12.0, d);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uColor; varying float vA;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, r) * vA;
          gl_FragColor = vec4(uColor * a, a);
        }`,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    return pts;
  };
  const pollen = pointMat(Math.round(900 * k), 14, new THREE.Color(1.6, 1.4, 1.0), 0.035, false);
  const flies = pointMat(Math.round(70 * k), 13, new THREE.Color(2.4, 3.2, 0.9), 0.06, true);
  scene.add(pollen, flies);

  // ---------------------------------------------------------------- the visitor
  const ctl = {
    x: 0, z: GATE_Z + 4, yaw: 0, pitch: -0.04, eyeY: EYE,
    keys: new Set(),
    drag: null, dragged: false,
    target: null,
    tween: null,
    state: 'off', // off, arriving, free, dialing, leaving
    shutAt: -1,
  };
  let onEnterGate = null;
  let onDialing = null;
  const listeners = {};
  gate.on('onSfx', (n, a) => listeners.sfx && listeners.sfx(n, a));
  gate.on('onReady', () => { gate.engage(); });
  gate.on('onOpen', () => {
    if (ctl.state !== 'dialing') return;
    ctl.state = 'leaving';
    // walk to the steps, then into the ring
    const front = new THREE.Vector3(0, groundHeight(0, GATE_Z + 3.4) + EYE, GATE_Z + 3.4);
    ctl.tween = {
      pts: [
        { pos: front, yaw: Math.PI, pitch: 0.06, dur: reduced ? 0.8 : Math.max(1.2, Math.hypot(ctl.x, ctl.z - front.z) / 2.6) },
        { pos: new THREE.Vector3(0, GATE_Y - 0.4, GATE_Z - 0.5), yaw: Math.PI, pitch: 0, dur: reduced ? 0.6 : 1.0, ease: 'in' },
      ],
      i: 0, t: 0, from: null,
      done: () => { gate.touch(); if (onEnterGate) onEnterGate(); },
    };
  });

  function arrive() {
    gate.reset();
    gate.openNow();
    ctl.state = 'arriving';
    ctl.keys.clear();
    ctl.target = null;
    ctl.x = 0; ctl.z = GATE_Z + 0.3;
    ctl.yaw = 0; ctl.pitch = 0;
    ctl.eyeY = GATE_Y - 0.4;
    const out = new THREE.Vector3(0, groundHeight(0, GATE_Z + 4.8) + EYE, GATE_Z + 4.8);
    ctl.tween = {
      pts: [{ pos: out, yaw: 0, pitch: -0.04, dur: reduced ? 1.0 : 2.0, ease: 'out' }],
      i: 0, t: 0, from: null,
      done: () => { ctl.state = 'free'; ctl.shutAt = 1.0; },
    };
  }
  function dialHome() {
    if (ctl.state !== 'free') return false;
    ctl.state = 'dialing';
    ctl.target = null;
    ctl.dialIdx = 0;
    ctl.shutAt = -1;
    if (gate.state !== 'idle' || gate.locked) gate.reset();
    if (onDialing) onDialing();
    // turn toward the gate while it dials
    const yawTo = Math.atan2(0 - ctl.x, GATE_Z - ctl.z);
    ctl.tween = { pts: [{ pos: new THREE.Vector3(ctl.x, ctl.eyeY, ctl.z), yaw: yawTo, pitch: 0.12, dur: 1.0 }], i: 0, t: 0, from: null, done: null };
    return true;
  }

  // ---- input ----
  const canvas = renderer.domElement;
  let active = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (!active) return;
    ctl.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
    ctl.dragged = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!active || !ctl.drag || e.pointerId !== ctl.drag.id) return;
    const dx = e.clientX - ctl.drag.x, dy = e.clientY - ctl.drag.y;
    ctl.drag.x = e.clientX; ctl.drag.y = e.clientY;
    ctl.drag.moved += Math.abs(dx) + Math.abs(dy);
    if (ctl.drag.moved > 6) {
      ctl.dragged = true;
      canvas.style.cursor = 'grabbing';
    }
    if (ctl.state !== 'free' && ctl.state !== 'dialing') return;
    if (ctl.state === 'dialing' && ctl.tween) return;
    const sens = e.pointerType === 'touch' ? 0.0065 : 0.0042;
    ctl.yaw -= dx * sens;
    ctl.pitch = Math.max(-1.05, Math.min(1.1, ctl.pitch - dy * sens));
  });
  window.addEventListener('pointerup', (e) => {
    if (!ctl.drag || e.pointerId !== ctl.drag.id) return;
    ctl.drag = null;
    if (active) canvas.style.cursor = 'grab';
  });
  const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  window.addEventListener('keydown', (e) => {
    if (!active) return;
    const key = e.key.toLowerCase();
    if (!MOVE_KEYS.includes(key)) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    ctl.keys.add(key);
    ctl.target = null;
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => ctl.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => ctl.keys.clear());

  const ray = new THREE.Raycaster();
  // a click or tap on the canvas: the gate or the stone dials home, the ground walks there
  function tap(ndc) {
    if (ctl.state !== 'free') return null;
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([gate.aperture, dhdHit, ground], false);
    const h = hits[0];
    if (!h) return null;
    if (h.object === gate.aperture || h.object === dhdHit) { dialHome(); return 'home'; }
    if (h.distance > 30) return null;
    ctl.target = new THREE.Vector2(h.point.x, h.point.z);
    return 'walk';
  }
  function hover(ndc) {
    if (ctl.state !== 'free') return null;
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects([gate.aperture, dhdHit], false)[0];
    return h && h.distance < 26 ? 'gate' : null;
  }
  function consumeDrag() {
    const d = ctl.dragged;
    ctl.dragged = false;
    return d;
  }

  function collide(nx, nz) {
    for (const c of colliders) {
      const dx = nx - c.x, dz = nz - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + 0.25;
      if (d < min && d > 1e-4) { nx = c.x + (dx / d) * min; nz = c.z + (dz / d) * min; }
    }
    const dx = nx - CENTRE.x, dz = nz - CENTRE.y;
    const d = Math.hypot(dx, dz);
    if (d > BOUND) { nx = CENTRE.x + (dx / d) * BOUND; nz = CENTRE.y + (dz / d) * BOUND; }
    return [nx, nz];
  }

  const dir = new THREE.Vector3();
  const sunScreen = new THREE.Vector3();
  const look = new THREE.Vector3();
  let bob = 0;
  let aspect = window.innerWidth / window.innerHeight;
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

  function update(t, dt) {
    shared.uTime.value = t;
    gate.update(t, dt);
    waterNrm.offset.set(t * 0.012, t * 0.007);
    dhdDome.material.emissiveIntensity = 0.35 + (gate.locked > 0 ? 1.2 + Math.sin(t * 5) * 0.3 : 0);
    if (ctl.shutAt >= 0) {
      ctl.shutAt -= dt;
      if (ctl.shutAt < 0) gate.shutdown();
    }
    // the gate dials home by itself, one symbol after the other
    if (ctl.state === 'dialing' && gate.state === 'idle' && ctl.dialIdx < 7) {
      if (gate.dial(HOME[ctl.dialIdx], reduced ? 0.6 : 0.34)) ctl.dialIdx++;
    }

    let moving = 0;
    if (ctl.tween) {
      const tw = ctl.tween;
      const seg = tw.pts[tw.i];
      if (!tw.from) tw.from = { x: ctl.x, y: ctl.eyeY, z: ctl.z, yaw: ctl.yaw, pitch: ctl.pitch };
      tw.t = Math.min(1, tw.t + dt / seg.dur);
      const e = seg.ease === 'in' ? tw.t * tw.t : seg.ease === 'out' ? 1 - Math.pow(1 - tw.t, 3) : smoother(tw.t);
      ctl.x = tw.from.x + (seg.pos.x - tw.from.x) * e;
      ctl.z = tw.from.z + (seg.pos.z - tw.from.z) * e;
      ctl.eyeY = tw.from.y + (seg.pos.y - tw.from.y) * e;
      ctl.yaw = tw.from.yaw + angDiff(tw.from.yaw, seg.yaw) * e;
      ctl.pitch = tw.from.pitch + (seg.pitch - tw.from.pitch) * e;
      moving = 0.7;
      if (tw.t >= 1) {
        tw.i++; tw.t = 0; tw.from = null;
        if (tw.i >= tw.pts.length) { ctl.tween = null; if (tw.done) tw.done(); }
      }
    } else if (ctl.state === 'free') {
      // keys: W and S walk, A and D step sideways, the arrows turn and walk
      let f = 0, s = 0;
      if (ctl.keys.has('w') || ctl.keys.has('arrowup')) f += 1;
      if (ctl.keys.has('s') || ctl.keys.has('arrowdown')) f -= 1;
      if (ctl.keys.has('a')) s -= 1;
      if (ctl.keys.has('d')) s += 1;
      if (ctl.keys.has('arrowleft')) ctl.yaw += dt * 1.9;
      if (ctl.keys.has('arrowright')) ctl.yaw -= dt * 1.9;
      const fx = Math.sin(ctl.yaw), fz = Math.cos(ctl.yaw);
      let vx = fx * f + -fz * s, vz = fz * f + fx * s;
      if (ctl.target && !f && !s) {
        const dx = ctl.target.x - ctl.x, dz = ctl.target.y - ctl.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35) ctl.target = null;
        else {
          vx = dx / d; vz = dz / d;
          // turn gently toward where we walk
          ctl.yaw += angDiff(ctl.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 2.2);
        }
      }
      const len = Math.hypot(vx, vz);
      if (len > 0) {
        const sp = 3.0 * dt / len;
        const ox = ctl.x, oz = ctl.z;
        [ctl.x, ctl.z] = collide(ctl.x + vx * sp, ctl.z + vz * sp);
        moving = Math.min(1, Math.hypot(ctl.x - ox, ctl.z - oz) / (3.0 * dt + 1e-6));
        if (ctl.target && moving < 0.2) ctl.target = null; // blocked
      }
      const want = groundHeight(ctl.x, ctl.z) + EYE;
      ctl.eyeY += (want - ctl.eyeY) * Math.min(1, dt * 8);
    }
    bob += dt * moving * 7.5;
    const bobY = reduced ? 0 : Math.sin(bob) * 0.035 * moving;
    camera.position.set(ctl.x, ctl.eyeY + bobY, ctl.z);
    dir.set(Math.sin(ctl.yaw) * Math.cos(ctl.pitch), Math.sin(ctl.pitch), Math.cos(ctl.yaw) * Math.cos(ctl.pitch));
    look.copy(camera.position).add(dir);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.aspect = aspect;
    camera.fov = ctl.state === 'leaving' && ctl.tween && ctl.tween.i === 1 ? 64 + ctl.tween.t * 24 : 64;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    shared.uSunView.value.copy(SUN_DIR).transformDirection(camera.matrixWorldInverse);
    sky.position.copy(camera.position);
  }

  // where the sun sits on screen, for the god rays
  const sunInfo = { uv: new THREE.Vector2(), vis: 0 };
  function sunOnScreen() {
    sunScreen.copy(camera.position).addScaledVector(SUN_DIR, 200).project(camera);
    const ahead = dir.dot(SUN_DIR);
    sunInfo.uv.set(sunScreen.x * 0.5 + 0.5, sunScreen.y * 0.5 + 0.5);
    const inside = sstep(1.6, 1.0, Math.abs(sunScreen.x)) * sstep(1.6, 1.0, Math.abs(sunScreen.y));
    sunInfo.vis = ahead > 0 ? inside * sstep(0.0, 0.4, ahead) : 0;
    return sunInfo;
  }

  return {
    scene,
    camera,
    hat,
    gate,
    update,
    arrive,
    dialHome,
    tap,
    hover,
    consumeDrag,
    sunOnScreen,
    setActive(on) {
      active = on;
      canvas.style.cursor = on ? 'grab' : '';
      canvas.style.touchAction = on ? 'none' : '';
      if (!on) { ctl.keys.clear(); ctl.drag = null; ctl.state = 'off'; ctl.tween = null; gate.reset(); }
    },
    setAspect(a) { aspect = a; for (const p of [pollen, flies]) p.material.uniforms.uScale.value = window.innerHeight; },
    on(name, fn) { if (name === 'enter') onEnterGate = fn; else if (name === 'dialing') onDialing = fn; else listeners[name] = fn; },
    get state() { return ctl.state; },
    // look dev: put the visitor somewhere and turn them
    debugPose(x, z, yaw, pitch = 0) { ctl.tween = null; ctl.x = x; ctl.z = z; ctl.yaw = yaw; ctl.pitch = pitch; ctl.eyeY = groundHeight(x, z) + EYE; },
  };
}
