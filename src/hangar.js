import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeHullTextures, makeGlowSprite } from './station.js';
import { DEVLOG, HOLO_SHOTS, HOLO_REELS, SOURCE } from './studio-content.js';

// ---------------------------------------------------------------------------
// The Reat's Video Studio hangar: its own scene inside the station. A ribbed bay
// with a polished floor, a parked shuttle, three blast doors and two rooms behind
// them. The camera choreography lives here too, main.js only asks for poses.
// ---------------------------------------------------------------------------

const AMBER = new THREE.Color(0xff9a3c);
const AMBER_HOT = new THREE.Color(0xffb35c);
const RED = new THREE.Color(0xff3b30);
const STEEL_LIGHT = new THREE.Color(0xdfe9ff);

// Hangar extents (metres)
const HX = 14;
const HY = 13;
const Z_BACK = -16;
const Z_FRONT = 22;
const DOOR_W = 4.4;
const SHIP_X = -7.2;
const SHIP_Z = 3.5;
const DOOR_H = 5.6;
// the open lift platform on the right of the bay, and how far it climbs before the cut
export const LIFT = { x: 5.2, z: 3.0, size: 3.4, rise: 5.0 };
export const DOORS = [
  { x: -8, key: 'what', label: "WHAT IS REAT'S VIDEO STUDIO", title: "What is Reat's Video Studio", code: 'BAY 01 // BRIEFING', num: '01', locked: false },
  { x: 0, key: 'devlog', label: 'DEV LOG', title: 'Dev Log', code: 'BAY 02 // ARCHIVE', num: '02', locked: false },
  { x: 8, key: 'repo', label: 'GITHUB REPO', title: 'GitHub Repo', code: 'BAY 03 // SOURCE', num: '03', locked: false },
];

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const smoother = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Floor: one big canvas over the whole bay with plates, seams, landing pad and hazard bands
function makeFloorTextures() {
  const W = 2048;
  const H = Math.round(W * ((Z_FRONT - Z_BACK) / (HX * 2)));
  const ppm = W / (HX * 2);
  const toPx = (x, z) => [(x + HX) * ppm, (z - Z_BACK) * ppm];
  const rnd = seeded(12);
  const plates = [];
  const map = canvasTex(W, H, (g) => {
    g.fillStyle = '#3a4048';
    g.fillRect(0, 0, W, H);
    const ps = 2 * ppm;
    for (let y = 0; y < H; y += ps) {
      for (let x = 0; x < W; x += ps) {
        const v = 52 + Math.floor(rnd() * 16);
        plates.push(v);
        g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
        g.fillRect(x + 1.5, y + 1.5, ps - 3, ps - 3);
        // tread pattern on some plates
        if (rnd() < 0.18) {
          g.fillStyle = 'rgba(20,24,30,0.35)';
          for (let k = 6; k < ps - 6; k += 10) g.fillRect(x + 6, y + k, ps - 12, 2);
        }
        // bolts
        g.fillStyle = 'rgba(14,16,20,0.8)';
        for (const [bx, by] of [[6, 6], [ps - 8, 6], [6, ps - 8], [ps - 8, ps - 8]]) g.fillRect(x + bx, y + by, 2.5, 2.5);
      }
    }
    // grime streaks
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(10,12,16,${0.04 + rnd() * 0.08})`;
      const x = rnd() * W;
      const y = rnd() * H;
      g.beginPath();
      g.ellipse(x, y, 20 + rnd() * 90, 6 + rnd() * 26, rnd() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // landing pad around the shuttle
    const [px, py] = toPx(SHIP_X, SHIP_Z);
    g.strokeStyle = 'rgba(232,170,70,0.85)';
    g.lineWidth = 0.14 * ppm;
    g.beginPath();
    g.arc(px, py, 5.2 * ppm, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 0.06 * ppm;
    g.beginPath();
    g.arc(px, py, 4.6 * ppm, 0, Math.PI * 2);
    g.stroke();
    g.font = `700 ${0.9 * ppm}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = 'rgba(232,170,70,0.7)';
    g.textAlign = 'center';
    g.fillText('PAD 3', px, py + 6.6 * ppm);
    // hazard bands in front of the doors
    for (const d of DOORS) {
      const [dx, dy] = toPx(d.x, Z_BACK + 1.2);
      const bw = (DOOR_W + 1.2) * ppm;
      const bh = 0.7 * ppm;
      g.save();
      g.beginPath();
      g.rect(dx - bw / 2, dy - bh / 2, bw, bh);
      g.clip();
      g.fillStyle = '#1a1a1a';
      g.fillRect(dx - bw / 2, dy - bh / 2, bw, bh);
      g.fillStyle = d.locked ? '#a8322c' : '#d8a032';
      for (let k = -bw; k < bw * 2; k += 0.6 * ppm) {
        g.beginPath();
        g.moveTo(dx - bw / 2 + k, dy + bh / 2);
        g.lineTo(dx - bw / 2 + k + 0.3 * ppm, dy + bh / 2);
        g.lineTo(dx - bw / 2 + k + 0.3 * ppm + bh, dy - bh / 2);
        g.lineTo(dx - bw / 2 + k + bh, dy - bh / 2);
        g.fill();
      }
      g.restore();
    }
    // lift pit: a dark recess with grating, hazard frame and a painted label
    {
      const [lx, ly] = toPx(LIFT.x, LIFT.z);
      const half = (LIFT.size / 2) * ppm;
      g.fillStyle = '#0d1014';
      g.fillRect(lx - half, ly - half, half * 2, half * 2);
      g.strokeStyle = 'rgba(70,80,92,0.6)';
      g.lineWidth = 0.04 * ppm;
      for (let k = -half + 0.25 * ppm; k < half; k += 0.25 * ppm) {
        g.beginPath(); g.moveTo(lx + k, ly - half); g.lineTo(lx + k, ly + half); g.stroke();
      }
      const fw = 0.38 * ppm;
      g.save();
      g.beginPath();
      g.rect(lx - half - fw, ly - half - fw, (half + fw) * 2, (half + fw) * 2);
      g.rect(lx - half, ly - half, half * 2, half * 2);
      g.clip('evenodd');
      g.fillStyle = '#1a1a1a';
      g.fillRect(lx - half - fw, ly - half - fw, (half + fw) * 2, (half + fw) * 2);
      g.fillStyle = '#d8a032';
      for (let k = -4 * half; k < 4 * half; k += 0.6 * ppm) {
        g.beginPath();
        g.moveTo(lx + k, ly - half - fw);
        g.lineTo(lx + k + 0.3 * ppm, ly - half - fw);
        g.lineTo(lx + k + 0.3 * ppm + 2 * (half + fw), ly + half + fw);
        g.lineTo(lx + k + 2 * (half + fw), ly + half + fw);
        g.fill();
      }
      g.restore();
      g.font = `700 ${0.75 * ppm}px "Segoe UI", Arial, sans-serif`;
      g.fillStyle = 'rgba(225,170,80,0.6)';
      g.textAlign = 'center';
      g.fillText('LIFT // DECKS', lx, ly + half + fw + 1.0 * ppm);
    }
    // painted bay numbers on the floor
    g.font = `700 ${1.6 * ppm}px "Segoe UI", Arial, sans-serif`;
    for (const d of DOORS) {
      const [dx, dy] = toPx(d.x, Z_BACK + 3.4);
      g.fillStyle = d.locked ? 'rgba(200,70,60,0.5)' : 'rgba(225,170,80,0.55)';
      g.fillText(d.num, dx, dy);
    }
  });
  const rough = canvasTex(512, Math.round(512 * H / W), (g, w, h) => {
    g.fillStyle = '#5a5a5a';
    g.fillRect(0, 0, w, h);
    const r2 = seeded(5);
    for (let i = 0; i < 500; i++) {
      const v = 40 + Math.floor(r2() * 110);
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.beginPath();
      g.ellipse(r2() * w, r2() * h, 4 + r2() * 30, 2 + r2() * 12, r2() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  }, false);
  return { map, rough };
}

// Hangar wall plating: large calm panels with ribs, vents and the odd stencil
export function makeWallTexture() {
  const r = seeded(21);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3c434c';
    g.fillRect(0, 0, w, h);
    const n = 2;
    const ps = w / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = 66 + Math.floor(r() * 10);
        const grad = g.createLinearGradient(0, y * ps, 0, (y + 1) * ps);
        grad.addColorStop(0, `rgb(${v + 6},${v + 10},${v + 16})`);
        grad.addColorStop(1, `rgb(${v - 6},${v - 2},${v + 4})`);
        g.fillStyle = grad;
        g.fillRect(x * ps + 3, y * ps + 3, ps - 6, ps - 6);
        // horizontal stiffening ribs
        g.fillStyle = 'rgba(20,24,30,0.35)';
        g.fillRect(x * ps + 3, y * ps + ps * 0.33, ps - 6, 3);
        g.fillRect(x * ps + 3, y * ps + ps * 0.66, ps - 6, 3);
        g.fillStyle = 'rgba(150,160,175,0.12)';
        g.fillRect(x * ps + 3, y * ps + ps * 0.33 + 3, ps - 6, 1);
        g.fillRect(x * ps + 3, y * ps + ps * 0.66 + 3, ps - 6, 1);
        if (r() < 0.4) {
          // vent grille
          g.fillStyle = 'rgba(16,18,22,0.8)';
          for (let k = 0; k < 6; k++) g.fillRect(x * ps + ps * 0.6, y * ps + ps * 0.1 + k * 7, ps * 0.28, 3);
        }
      }
    }
    g.strokeStyle = 'rgba(10,12,16,0.95)';
    g.lineWidth = 6;
    g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.fillStyle = 'rgba(14,16,20,0.8)';
    for (let y = 10; y < h; y += ps) for (let x = 10; x < w; x += ps) for (const [bx, by] of [[0, 0], [ps - 26, 0], [0, ps - 26], [ps - 26, ps - 26]]) g.fillRect(x + bx, y + by, 5, 5);
  });
}

// Door leaf texture: dark plate, stencil number, hazard chevrons at the bottom
function makeDoorTexture(d) {
  return canvasTex(512, 640, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#59616b');
    grad.addColorStop(1, '#3d434b');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // horizontal plate seams
    g.strokeStyle = 'rgba(18,22,28,0.85)';
    g.lineWidth = 3;
    for (const y of [h * 0.22, h * 0.5, h * 0.78]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // the meeting edge in the middle
    g.fillStyle = 'rgba(12,14,18,0.9)';
    g.fillRect(w / 2 - 3, 0, 6, h);
    // hazard chevrons
    const bandY = h * 0.84;
    const bandH = h * 0.1;
    g.save();
    g.beginPath();
    g.rect(0, bandY, w, bandH);
    g.clip();
    g.fillStyle = '#141414';
    g.fillRect(0, bandY, w, bandH);
    g.fillStyle = d.locked ? '#b5352d' : '#d9a134';
    for (let x = -bandH; x < w + bandH; x += 44) {
      g.beginPath();
      g.moveTo(x, bandY + bandH);
      g.lineTo(x + 22, bandY + bandH);
      g.lineTo(x + 22 + bandH, bandY);
      g.lineTo(x + bandH, bandY);
      g.fill();
    }
    g.restore();
    // stencil number split across both leaves
    g.font = '800 150px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = d.locked ? 'rgba(190,60,50,0.55)' : 'rgba(225,175,90,0.5)';
    g.fillText(d.num, w / 2, h * 0.36);
    // grime
    const r = seeded(d.num.charCodeAt(1));
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(10,12,14,${0.05 + r() * 0.08})`;
      g.fillRect(r() * w, h * 0.55 + r() * h * 0.4, 2 + r() * 40, 1 + r() * 6);
    }
  });
}

// Holographic sign above a door: code line plus title, glows through the bloom
function makeSignTexture(d) {
  return canvasTex(1024, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const col = d.locked ? '255,92,80' : '255,184,104';
    g.strokeStyle = `rgba(${col},0.55)`;
    g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = `rgba(${col},0.08)`;
    g.fillRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center';
    g.fillStyle = `rgba(${col},0.95)`;
    g.font = '500 30px ui-monospace, Consolas, monospace';
    g.fillText(d.code.split('').join(' '), w / 2, 64);
    let size = 64;
    g.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
    while (g.measureText(d.label).width > w - 80 && size > 30) {
      size -= 2;
      g.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
    }
    g.fillStyle = 'rgba(255,244,230,1)';
    g.fillText(d.label, w / 2, 150);
    if (d.locked) {
      g.font = '500 24px ui-monospace, Consolas, monospace';
      g.fillStyle = `rgba(${col},0.9)`;
      g.fillText('A C C E S S   L O C K E D', w / 2, 196);
    }
  });
}

// Big wall sign: the studio logo and wordmark
function makeWallSign() {
  let tex;
  const draw = (g, w, h, logo) => {
    g.clearRect(0, 0, w, h);
    const lx = 40;
    const ls = h - 40;
    if (logo) g.drawImage(logo, lx, 20, ls, ls);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const x0 = lx + ls + 36;
    g.font = '400 112px Georgia, "Times New Roman", serif';
    g.fillStyle = '#fff3e6';
    g.fillText("Reat's ", x0, h / 2);
    let x = x0 + g.measureText("Reat's ").width;
    g.font = 'italic 400 112px Georgia, "Times New Roman", serif';
    g.fillStyle = '#ffa24a';
    g.fillText('Video', x, h / 2);
    x += g.measureText('Video ').width;
    g.font = '400 112px Georgia, "Times New Roman", serif';
    g.fillStyle = '#fff3e6';
    g.fillText('Studio', x, h / 2);
  };
  tex = canvasTex(1400, 200, (g, w, h) => draw(g, w, h, null));
  const img = new Image();
  img.onload = () => {
    const c = tex.image;
    draw(c.getContext('2d'), c.width, c.height, img);
    tex.needsUpdate = true;
  };
  img.src = './studio/logo.svg';
  return tex;
}

// Scrolling text for a room terminal: the dev log archive in Bay 02, the source readout in Bay 03
function makeTerminal(lines, header) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 480;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let last = -1;
  function draw(t) {
    const step = Math.floor(t * 8);
    if (step === last) return;
    last = step;
    g.fillStyle = '#07090c';
    g.fillRect(0, 0, c.width, c.height);
    g.font = '500 24px ui-monospace, Consolas, monospace';
    const lh = 34;
    const off = (t * 22) % (lines.length * lh);
    for (let i = 0; i < 18; i++) {
      const idx = Math.floor(off / lh) + i;
      const ln = lines[idx % lines.length];
      g.fillStyle = ln.c;
      g.fillText(ln.t.slice(0, 44), 24, 40 + i * lh - (off % lh));
    }
    // scanlines and header
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 0; y < c.height; y += 4) g.fillRect(0, y, c.width, 1);
    g.fillStyle = '#0b0e12';
    g.fillRect(0, 0, c.width, 34);
    g.fillStyle = '#ffb35c';
    g.font = '600 18px ui-monospace, Consolas, monospace';
    g.fillText(header, 24, 23);
    if (step % 8 < 4) g.fillRect(24 + 0, c.height - 30, 14, 20);
    tex.needsUpdate = true;
  }
  draw(0);
  return { tex, draw };
}

// Additive light cone (volumetric look): bright at the source, fading with distance and at grazing angles
export function makeConeMaterial(color, strength) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uStrength: { value: strength },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying float vH;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        vH = uv.y;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uTime;
      varying float vH;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        // clamp before pow: at the rim the interpolated values can dip just below zero
        float edge = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.6);
        float fall = pow(clamp(vH, 0.0, 1.0), 1.7);
        float dust = 0.85 + 0.15 * sin(vW.x * 1.7 + vW.z * 1.3 + uTime * 0.6) * sin(vW.y * 2.1 - uTime * 0.4);
        float a = edge * fall * uStrength * dust;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
}

// Animated guide strips on the floor that lead to each door
function makeGuideMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uHot: { value: 0 },
      uLen: { value: 10 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uHot;
      uniform float uLen;
      varying vec2 vUv;
      void main() {
        float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float core = smoothstep(0.0, 0.5, across);
        float d = vUv.y * uLen;
        float dash = smoothstep(0.35, 0.5, fract(d * 0.8 - uTime * (0.9 + uHot * 1.6)));
        float pulse = 0.25 + 0.75 * dash;
        float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float a = core * pulse * endFade * (0.9 + uHot * 1.4);
        gl_FragColor = vec4(uColor * a * 2.2, a);
      }
    `,
  });
}

// Force field shimmer across the hangar mouth
function makeFieldMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float hex = abs(sin(vUv.x * 60.0 + sin(vUv.y * 20.0 + uTime) * 0.6)) * abs(sin(vUv.y * 34.0 - uTime * 0.5));
        float lines = smoothstep(0.92, 1.0, 1.0 - hex);
        float wave = 0.5 + 0.5 * sin(vUv.y * 9.0 - uTime * 1.4);
        float edge = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
        float a = (0.035 + lines * 0.12 * wave) * edge;
        gl_FragColor = vec4(vec3(0.35, 0.75, 1.0) * a, a);
      }
    `,
  });
}

export function makeStarTexture() {
  return canvasTex(1024, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#01030a');
    grad.addColorStop(0.7, '#030a18');
    grad.addColorStop(1, '#0d2a4a');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const r = seeded(77);
    for (let i = 0; i < 900; i++) {
      const b = r();
      g.fillStyle = `rgba(${200 + b * 55},${210 + b * 45},255,${0.25 + b * 0.75})`;
      const s = b > 0.97 ? 2 : 1;
      g.fillRect(r() * w, r() * h * 0.85, s, s);
    }
    // planet limb at the bottom
    const pg = g.createRadialGradient(w * 0.5, h * 2.6, h * 2.05, w * 0.5, h * 2.6, h * 2.25);
    pg.addColorStop(0, 'rgba(40,110,190,1)');
    pg.addColorStop(0.6, 'rgba(90,170,255,0.6)');
    pg.addColorStop(1, 'rgba(90,170,255,0)');
    g.fillStyle = pg;
    g.fillRect(0, 0, w, h);
  });
}

// ---------------------------------------------------------------------------
// Procedural shuttle: lathed fuselage, swept wings, tail fin, canopy, glowing nozzles
// ---------------------------------------------------------------------------
function buildShuttle(hullMat, darkMat, accentMat, glassMat) {
  const ship = new THREE.Group();
  // fuselage along +z (nose at +z)
  const prof = [];
  const L = 8.0;
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const z = -L / 2 + u * L;
    let r;
    if (u < 0.08) r = 0.62 + u * 3.0;
    else if (u < 0.62) r = 0.86;
    else r = 0.86 * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.62) / 0.38, 2.2)));
    prof.push(new THREE.Vector2(Math.max(0.001, r), z));
  }
  const fuseGeo = new THREE.LatheGeometry(prof, 36);
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.scale(1.15, 0.78, 1); // a bit wider than tall
  // Lathe runs around y; after the rotation the profile runs along z with the nose at +z
  const fuse = new THREE.Mesh(fuseGeo, hullMat);
  fuse.castShadow = true;
  fuse.receiveShadow = true;
  ship.add(fuse);

  // canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), glassMat);
  canopy.scale.set(0.95, 0.55, 2.0);
  canopy.position.set(0, 0.42, 1.9);
  ship.add(canopy);

  // wings: extruded swept shape
  const ws = new THREE.Shape();
  ws.moveTo(0, 1.6);
  ws.lineTo(3.6, -0.9);
  ws.lineTo(3.7, -2.0);
  ws.lineTo(0, -2.4);
  ws.lineTo(0, 1.6);
  const wingGeo = new THREE.ExtrudeGeometry(ws, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 2 });
  wingGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, hullMat);
    wing.scale.x = side;
    wing.position.set(side * 0.6, -0.12, -0.6);
    wing.castShadow = true;
    ship.add(wing);
    // accent stripe along the leading edge, derived from the wing shape so it lies on the
    // top skin just behind the edge: shape (0, 1.6) to (3.6, -0.9), moved by the wing's position
    const ax = side * 0.6, az = 1.6 - 0.6;
    const bx = side * (0.6 + 3.6), bz = -0.9 - 0.6;
    const ex = bx - ax, ez = bz - az;
    const edgeLen = Math.hypot(ex, ez);
    const dx = ex / edgeLen, dz = ez / edgeLen;
    const nx = -side * Math.abs(dz), nz = -Math.abs(dx); // points into the wing
    const stripeLen = edgeLen - 0.25;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, stripeLen), accentMat);
    // top skin sits at -0.08 (wing at -0.12 plus bevel); keep the stripe just on it
    stripe.position.set(
      (ax + bx) / 2 + nx * 0.09 - dx * 0.1,
      -0.063,
      (az + bz) / 2 + nz * 0.09 - dz * 0.1,
    );
    stripe.rotation.y = Math.atan2(dx, dz);
    ship.add(stripe);
    // wingtip lights
    const tip = makeGlowSprite(side < 0 ? new THREE.Color(0xff4a3a) : new THREE.Color(0x48ff9a), 0.7);
    tip.position.set(side * 4.35, -0.05, -2.55);
    ship.add(tip);
    ship.userData.tips = (ship.userData.tips || []).concat(tip);
  }
  // tail fin
  const fs = new THREE.Shape();
  fs.moveTo(0, 0);
  fs.lineTo(2.0, 0);
  fs.lineTo(1.95, 1.8);
  fs.lineTo(1.35, 1.8);
  fs.lineTo(0, 0);
  const finGeo = new THREE.ExtrudeGeometry(fs, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  const fin = new THREE.Mesh(finGeo, hullMat);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(-0.05, 0.4, -2.0);
  fin.castShadow = true;
  ship.add(fin);
  // engines and glowing nozzles
  const nozzleGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a3c).multiplyScalar(2.2) });
  for (const x of [-0.55, 0.55]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.6, 24), darkMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(x, -0.05, -4.1);
    pod.castShadow = true;
    ship.add(pod);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), nozzleGlow);
    glow.position.set(x, -0.05, -4.91);
    glow.rotation.y = Math.PI;
    ship.add(glow);
  }
  ship.userData.nozzle = nozzleGlow;
  // landing gear
  for (const [x, z] of [[0, 2.6], [-1.5, -1.6], [1.5, -1.6]]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), darkMat);
    strut.position.set(x, -0.95, z);
    ship.add(strut);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.1, 16), darkMat);
    foot.position.set(x, -1.45, z);
    foot.castShadow = true;
    ship.add(foot);
  }
  // registration band on the fuselage
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.875, 0.875, 0.22, 36, 1, true), accentMat);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1.15, 1, 0.78);
  band.position.z = -1.4;
  ship.add(band);
  ship.position.y = 1.5;
  return ship;
}

export function createHangar(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020306);
  scene.fog = new THREE.FogExp2(0x0b1018, 0.012);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---- materials ----
  const hull = makeHullTextures();
  const wallMap = makeWallTexture();
  wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping;
  wallMap.repeat.set((Z_FRONT - Z_BACK) / 6, HY / 6);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xb8c0ca, map: wallMap, metalness: 0.5, roughness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3a424c, metalness: 0.8, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c2128, metalness: 0.7, roughness: 0.45 });
  const shipMap = makeWallTexture();
  shipMap.wrapS = shipMap.wrapT = THREE.RepeatWrapping;
  shipMap.repeat.set(1.5, 1.5);
  const shipMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, map: shipMap, metalness: 0.35, roughness: 0.32, envMapIntensity: 1.8 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a10, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a1420, metalness: 0.9, roughness: 0.06, envMapIntensity: 2.5 });
  const lampMat = new THREE.MeshBasicMaterial({ color: STEEL_LIGHT.clone().multiplyScalar(3.2) });
  const amberLampMat = new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(2.6) });

  // ---- floor: polished plates over a mirror ----
  const floorTex = makeFloorTextures();
  const floorW = HX * 2;
  const floorD = Z_FRONT - Z_BACK;
  const mirror = new Reflector(new THREE.PlaneGeometry(floorW, floorD), {
    textureWidth: Math.min(1024, Math.floor(window.innerWidth * 0.5)),
    textureHeight: Math.min(1024, Math.floor(window.innerHeight * 0.5)),
    color: 0x8a8f96,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, -0.01, (Z_FRONT + Z_BACK) / 2);
  scene.add(mirror);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(floorW, floorD),
    new THREE.MeshStandardMaterial({
      map: floorTex.map, roughnessMap: floorTex.rough, metalness: 0.55, roughness: 0.5,
      transparent: true, opacity: 0.86,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.copy(mirror.position).setY(0);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- walls and ceiling ----
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(floorD, HY), wallMat);
    w.position.set(side * HX, HY / 2, (Z_FRONT + Z_BACK) / 2);
    w.rotation.y = -side * Math.PI / 2;
    w.receiveShadow = true;
    scene.add(w);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorD), darkMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, HY, (Z_FRONT + Z_BACK) / 2);
  scene.add(ceil);

  // Structural frames: columns, shoulders and ceiling beams in one instanced mesh
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const frames = [];
  const addBox = (x, y, z, sx, sy, sz, rz = 0) => frames.push({ x, y, z, sx, sy, sz, rz });
  for (let z = Z_BACK + 2; z <= Z_FRONT - 1; z += 4) {
    for (const s of [-1, 1]) {
      addBox(s * (HX - 0.45), 4.6, z, 0.9, 9.2, 0.8);
      // shoulder brace up to the ceiling
      const ax = s * (HX - 0.45), ay = 9.2, bx = s * (HX - 4.6), by = HY - 0.35;
      const len = Math.hypot(bx - ax, by - ay);
      addBox((ax + bx) / 2, (ay + by) / 2, z, len, 0.7, 0.7, Math.atan2(by - ay, bx - ax));
      // floor anchor
      addBox(s * (HX - 0.8), 0.25, z, 1.6, 0.5, 1.2);
    }
    addBox(0, HY - 0.35, z, floorW - 8.6, 0.6, 0.6);
  }
  // longitudinal ceiling rails carrying the light strips
  for (const x of [-5, 5]) addBox(x, HY - 0.75, (Z_FRONT + Z_BACK) / 2, 0.5, 0.3, floorD);
  // catwalks along both walls
  for (const s of [-1, 1]) {
    addBox(s * (HX - 1.4), 5.6, (Z_FRONT + Z_BACK) / 2, 2.0, 0.16, floorD);
    addBox(s * (HX - 2.35), 6.55, (Z_FRONT + Z_BACK) / 2, 0.06, 0.06, floorD);
    addBox(s * (HX - 2.35), 6.1, (Z_FRONT + Z_BACK) / 2, 0.04, 0.04, floorD);
    for (let z = Z_BACK + 1; z < Z_FRONT; z += 2) addBox(s * (HX - 2.35), 6.05, z, 0.06, 0.95, 0.06);
  }
  const frameMesh = new THREE.InstancedMesh(boxGeo, steelMat, frames.length);
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    frames.forEach((f, i) => {
      e.set(0, 0, f.rz);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(f.x, f.y, f.z), q, new THREE.Vector3(f.sx, f.sy, f.sz));
      frameMesh.setMatrixAt(i, m);
    });
  }
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  scene.add(frameMesh);

  // Light strips under the rails and lit wall slits between the columns
  const strips = [];
  for (let z = Z_BACK + 4; z <= Z_FRONT - 3; z += 4) {
    for (const x of [-5, 5]) strips.push({ x, y: HY - 0.95, z, sx: 0.28, sy: 0.08, sz: 3.0, amber: false });
    for (const s of [-1, 1]) strips.push({ x: s * (HX - 0.05), y: 2.6, z, sx: 0.05, sy: 0.08, sz: 2.6, amber: true });
  }
  const stripGeo = new THREE.BoxGeometry(1, 1, 1);
  for (const amber of [false, true]) {
    const list = strips.filter((s) => s.amber === amber);
    const mesh = new THREE.InstancedMesh(stripGeo, amber ? amberLampMat : lampMat, list.length);
    const m = new THREE.Matrix4();
    list.forEach((s, i) => {
      m.makeScale(s.sx, s.sy, s.sz);
      m.setPosition(s.x, s.y, s.z);
      mesh.setMatrixAt(i, m);
    });
    scene.add(mesh);
  }

  // ---- lighting ----
  scene.add(new THREE.HemisphereLight(0x6f86a6, 0x14100c, 0.55));
  const key = new THREE.SpotLight(0xe8f0ff, 420, 40, 0.62, 0.55, 1.6);
  key.position.set(SHIP_X + 2, HY - 1, SHIP_Z + 3);
  key.target.position.set(SHIP_X, 0, SHIP_Z);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 30;
  scene.add(key, key.target);
  const wallKey = new THREE.SpotLight(0xffd9b0, 360, 40, 0.78, 0.6, 1.5);
  wallKey.position.set(0, HY - 1, -4);
  wallKey.target.position.set(0, 2.5, Z_BACK);
  wallKey.castShadow = true;
  wallKey.shadow.mapSize.set(1024, 1024);
  wallKey.shadow.bias = -0.0004;
  scene.add(wallKey, wallKey.target);
  const fillR = new THREE.SpotLight(0xbcd2ff, 260, 36, 0.7, 0.7, 1.6);
  fillR.position.set(7, HY - 1, 10);
  fillR.target.position.set(9, 0, 4);
  scene.add(fillR, fillR.target);
  const front = new THREE.PointLight(0x7fb8ff, 40, 26, 2);
  front.position.set(0, 6, Z_FRONT - 2);
  scene.add(front);

  // Volumetric cones under the spot lights
  const cones = [];
  const coneDefs = [
    { from: key.position, to: new THREE.Vector3(SHIP_X, 0, SHIP_Z), r: 5.0, col: 0xbfd6ff, s: 0.11 },
    { from: wallKey.position, to: new THREE.Vector3(0, 0.5, Z_BACK + 3), r: 6.5, col: 0xffd2a0, s: 0.08 },
    { from: fillR.position, to: new THREE.Vector3(9, 0, 4), r: 4.5, col: 0xbfd6ff, s: 0.07 },
  ];
  for (const c of coneDefs) {
    const len = c.from.distanceTo(c.to);
    const geo = new THREE.CylinderGeometry(0.25, c.r, len, 40, 1, true);
    geo.translate(0, -len / 2, 0);
    const mat = makeConeMaterial(c.col, c.s);
    const cone = new THREE.Mesh(geo, mat);
    cone.position.copy(c.from);
    const dir = c.to.clone().sub(c.from).normalize();
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    scene.add(cone);
    cones.push(mat);
  }

  // ---- back wall with three door openings ----
  const backT = 0.8;
  const segs = [];
  const edges = [-HX];
  for (const d of DOORS) edges.push(d.x - DOOR_W / 2 - 0.6, d.x + DOOR_W / 2 + 0.6);
  edges.push(HX);
  for (let i = 0; i < edges.length; i += 2) segs.push([edges[i], edges[i + 1], 0, HY]);
  for (const d of DOORS) segs.push([d.x - DOOR_W / 2 - 0.6, d.x + DOOR_W / 2 + 0.6, DOOR_H + 0.6, HY]);
  const backMap = makeWallTexture();
  const backMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ae, map: backMap, metalness: 0.55, roughness: 0.5 });
  for (const [x0, x1, y0, y1] of segs) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, backT);
    // keep the plate texture at a constant scale
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0) + x0) / 6, (uv.getY(i) * (y1 - y0) + y0) / 6);
    backMap.wrapS = backMap.wrapT = THREE.RepeatWrapping;
    const mesh = new THREE.Mesh(g, backMat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, Z_BACK);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // studio sign across the upper wall
  const wallSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 1.6),
    new THREE.MeshBasicMaterial({ map: makeWallSign(), transparent: true, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.6) })
  );
  wallSign.position.set(0, 10.6, Z_BACK + backT / 2 + 0.02);
  scene.add(wallSign);

  // Doors
  const doors = [];
  const hits = [];
  for (let i = 0; i < DOORS.length; i++) {
    const d = DOORS[i];
    const grp = new THREE.Group();
    grp.position.set(d.x, 0, Z_BACK);
    scene.add(grp);
    // heavy frame
    const fw = 0.5;
    const frameParts = [
      [-(DOOR_W / 2 + fw / 2), DOOR_H / 2, fw, DOOR_H + fw * 2],
      [DOOR_W / 2 + fw / 2, DOOR_H / 2, fw, DOOR_H + fw * 2],
      [0, DOOR_H + fw / 2, DOOR_W + fw * 2, fw],
    ];
    for (const [x, y, w, h] of frameParts) {
      const fm = new THREE.Mesh(new THREE.BoxGeometry(w, h, backT + 0.5), steelMat);
      fm.position.set(x, y, 0.1);
      fm.castShadow = true;
      grp.add(fm);
    }
    // light strip lining the frame
    const col = (d.locked ? RED : AMBER).clone().multiplyScalar(3.0);
    const liningMat = new THREE.MeshBasicMaterial({ color: col });
    for (const [x, y, w, h] of [
      [-(DOOR_W / 2 + 0.03), DOOR_H / 2, 0.06, DOOR_H],
      [DOOR_W / 2 + 0.03, DOOR_H / 2, 0.06, DOOR_H],
      [0, DOOR_H + 0.03, DOOR_W + 0.12, 0.06],
    ]) {
      const lm = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), liningMat);
      lm.position.set(x, y, backT / 2 + 0.36);
      grp.add(lm);
    }
    // sliding leaves
    const tex = makeDoorTexture(d);
    const leaves = [];
    for (const s of [-1, 1]) {
      const t2 = tex.clone();
      t2.needsUpdate = true;
      t2.repeat.set(0.5, 1);
      t2.offset.set(s < 0 ? 0 : 0.5, 0);
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(DOOR_W / 2, DOOR_H, 0.3),
        new THREE.MeshStandardMaterial({ map: t2, metalness: 0.55, roughness: 0.45 })
      );
      leaf.position.set(s * DOOR_W / 4, DOOR_H / 2, 0);
      leaf.castShadow = true;
      leaf.userData.door = i;
      grp.add(leaf);
      leaves.push({ mesh: leaf, side: s });
      hits.push(leaf);
    }
    // invisible hit plane covering the whole doorway (also when open)
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W + 1, DOOR_H + 1), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, DOOR_H / 2, 0.5);
    hit.userData.door = i;
    grp.add(hit);
    hits.push(hit);
    // sign
    const signMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture(d), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      color: new THREE.Color(1.4, 1.4, 1.4),
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.2), signMat);
    sign.position.set(0, DOOR_H + 1.45, backT / 2 + 0.25);
    grp.add(sign);
    // status lamp
    const lamp = makeGlowSprite((d.locked ? RED : AMBER).clone(), 1.1);
    lamp.position.set(DOOR_W / 2 + 0.75, DOOR_H * 0.55, backT / 2 + 0.5);
    grp.add(lamp);
    // door light spilling on the floor
    const pl = new THREE.PointLight(d.locked ? 0xff4a3a : 0xffa050, 14, 9, 2);
    pl.position.set(0, DOOR_H + 0.4, 1.4);
    grp.add(pl);
    // guide strip on the floor from the middle of the bay to the door
    const start = new THREE.Vector3(0, 0.02, 8);
    const end = new THREE.Vector3(d.x, 0.02, Z_BACK + 2.2);
    const len = start.distanceTo(end);
    const gMat = makeGuideMaterial(d.locked ? 0xff3b30 : 0xff9a3c);
    gMat.uniforms.uLen.value = len;
    const guide = new THREE.Mesh(new THREE.PlaneGeometry(0.22, len), gMat);
    guide.rotation.x = -Math.PI / 2;
    guide.position.copy(start).lerp(end, 0.5);
    guide.rotation.z = Math.atan2(end.x - start.x, -(end.z - start.z));
    scene.add(guide);
    doors.push({ ...d, grp, leaves, open: 0, target: 0, hot: 0, signMat, lamp, light: pl, guide: gMat, liningMat, baseLining: col.clone() });
  }

  // ---- room 1: briefing room with floating screens ----
  const roomMap = makeWallTexture();
  roomMap.wrapS = roomMap.wrapT = THREE.RepeatWrapping;
  roomMap.repeat.set(2, 1.5);
  const roomMat = new THREE.MeshStandardMaterial({ color: 0x6a727c, map: roomMap, metalness: 0.5, roughness: 0.6 });
  // Rooms are open at the front so the doorway looks in: floor, ceiling, sides and the far wall
  function addRoom(cx, depth, w, h) {
    const z0 = Z_BACK - backT / 2;
    const zc = z0 - depth / 2;
    const parts = [
      [w, depth, [cx, 0, zc], [-Math.PI / 2, 0, 0]],
      [w, depth, [cx, h, zc], [Math.PI / 2, 0, 0]],
      [depth, h, [cx - w / 2, h / 2, zc], [0, Math.PI / 2, 0]],
      [depth, h, [cx + w / 2, h / 2, zc], [0, -Math.PI / 2, 0]],
      [w, h, [cx, h / 2, z0 - depth], [0, 0, 0]],
    ];
    for (const [pw, ph, p, r] of parts) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), roomMat);
      m.position.set(...p);
      m.rotation.set(...r);
      m.receiveShadow = true;
      scene.add(m);
    }
    const lp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.05, depth * 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2c0).multiplyScalar(1.6) }));
    lp.position.set(cx, h - 0.05, zc);
    scene.add(lp);
  }
  const roomA = { cx: DOORS[0].x, z0: Z_BACK - backT / 2 };
  addRoom(roomA.cx, 15, 7.6, 7.5);
  const roomALight = new THREE.PointLight(0xffd8b0, 60, 16, 2);
  roomALight.position.set(roomA.cx, 6.2, Z_BACK - 6);
  scene.add(roomALight);
  // floor glow ring + holo table
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.9, 40), steelMat);
  table.position.set(roomA.cx + 2.9, 0.45, Z_BACK - 7.0);
  scene.add(table);
  const tableTop = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.05, 48), amberLampMat);
  tableTop.rotation.x = -Math.PI / 2;
  tableTop.position.set(roomA.cx + 2.9, 0.91, Z_BACK - 7.0);
  scene.add(tableTop);
  const holo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.0, 2.6, 40, 1, true),
    makeConeMaterial(0xff9a3c, 0.35)
  );
  holo.rotation.x = Math.PI;
  holo.position.set(roomA.cx + 2.9, 2.2, Z_BACK - 7.0);
  scene.add(holo);
  cones.push(holo.material);
  // Two holo screens: a wide one cycling the screenshots and a portrait one playing the reels.
  // Both fill lazily the first time the room opens; the HTML arrows below them call holoStep.
  const HOLO_SPECS = [
    { kind: 'shots', pos: [-2.3, 3.75, -11.6], ry: 0.16, maxW: 2.6, maxH: 3.2, aspect: 4 / 5 },
    { kind: 'reels', pos: [1.25, 3.75, -11.9], ry: -0.06, maxW: 1.9, maxH: 3.2, aspect: 9 / 16 },
  ];
  const holoFrameMat = () => new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(1.4), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const screens = HOLO_SPECS.map((sp, i) => {
    const g = new THREE.Group();
    g.position.set(roomA.cx + sp.pos[0], sp.pos[1], Z_BACK + sp.pos[2]);
    g.rotation.y = sp.ry;
    // unit planes, scaled to the current picture's aspect inside the spec's box
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), holoFrameMat());
    frame.position.z = -0.01;
    g.add(frame);
    // scan glow behind the frame
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(0.5), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.z = -0.03;
    g.add(halo);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0b0f14, transparent: true });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    g.add(plane);
    scene.add(g);
    const s = { ...sp, i, g, frame, halo, plane, mat, baseY: sp.pos[1], idx: 0, flick: 1, w: 1, h: 1, tex: null };
    fitScreen(s, sp.aspect);
    return s;
  });
  function fitScreen(s, a) {
    let w = s.maxW;
    let h = w / a;
    if (h > s.maxH) { h = s.maxH; w = h * a; }
    s.w = w; s.h = h;
    s.plane.scale.set(w, h, 1);
    s.frame.scale.set(w + 0.12, h + 0.12, 1);
    s.halo.scale.set(w + 0.45, h + 0.45, 1);
  }
  const shotTex = new Map();
  const texLoader = new THREE.TextureLoader();
  let holoVideo = null;
  let holoVideoTex = null;
  // ---- room 2: dev log archive with racks and a terminal ----
  const roomB = { cx: DOORS[1].x };
  addRoom(roomB.cx, 15, 7.6, 7.5);
  const roomBLight = new THREE.PointLight(0xffc89a, 40, 16, 2);
  roomBLight.position.set(roomB.cx, 6.0, Z_BACK - 7);
  scene.add(roomBLight);
  const rackGeo = new THREE.BoxGeometry(1, 1, 1);
  const racks = new THREE.InstancedMesh(rackGeo, darkMat, 12);
  const ledPos = [];
  {
    const m = new THREE.Matrix4();
    let k = 0;
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const z = Z_BACK - 3.2 - j * 1.6;
        m.makeScale(0.9, 4.2, 1.4);
        m.setPosition(roomB.cx + s * 3.2, 2.1, z);
        racks.setMatrixAt(k++, m);
        for (let r = 0; r < 14; r++) for (let c = 0; c < 3; c++) ledPos.push([roomB.cx + s * (3.2 - 0.46), 0.6 + r * 0.24, z - 0.45 + c * 0.45]);
      }
    }
  }
  scene.add(racks);
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.05, 0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), ledPos.length);
  const ledCol = new THREE.Color();
  const ledRnd = seeded(31);
  const ledState = [];
  {
    const m = new THREE.Matrix4();
    ledPos.forEach((p, i) => {
      m.makeTranslation(p[0], p[1], p[2]);
      leds.setMatrixAt(i, m);
      const st = { hue: ledRnd() < 0.8 ? 0 : 1, rate: 0.3 + ledRnd() * 3, ph: ledRnd() * 10 };
      ledState.push(st);
      leds.setColorAt(i, ledCol.set(0x000000));
    });
  }
  scene.add(leds);
  // terminal desk and screens
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.2), steelMat);
  desk.position.set(roomB.cx, 0.45, Z_BACK - 9.6);
  scene.add(desk);
  const logLines = [];
  for (const e of DEVLOG) {
    logLines.push({ t: `> ${e.date}  [${e.tag}]`, c: '#ffb35c' });
    logLines.push({ t: `  ${e.title}`, c: '#f2ebe2' });
    logLines.push({ t: '', c: '#000' });
  }
  const term = makeTerminal(logLines, 'ARCHIVE // DEV LOG // ' + String(DEVLOG.length).padStart(2, '0') + ' ENTRIES');
  const termScreen = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.25), new THREE.MeshBasicMaterial({ map: term.tex, color: new THREE.Color(1.5, 1.5, 1.5) }));
  termScreen.position.set(roomB.cx, 2.45, Z_BACK - 10.25);
  termScreen.rotation.x = -0.12;
  scene.add(termScreen);
  const termGlow = new THREE.PointLight(0xffa860, 16, 7, 2);
  termGlow.position.set(roomB.cx, 2.2, Z_BACK - 9.2);
  scene.add(termGlow);
  const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.1), new THREE.MeshBasicMaterial({ map: makeWallSign(), transparent: true, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.3) }));
  backScreen.position.set(roomB.cx, 5.6, Z_BACK - backT / 2 - 14.9);
  scene.add(backScreen);

  // ---- room 3: the source bay, a terminal that reads out the repository and the release ----
  const roomC = { cx: DOORS[2].x };
  addRoom(roomC.cx, 15, 7.6, 7.5);
  const roomCLight = new THREE.PointLight(0xffc89a, 40, 16, 2);
  roomCLight.position.set(roomC.cx, 6.0, Z_BACK - 7);
  scene.add(roomCLight);
  const srcDesk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.2), steelMat);
  srcDesk.position.set(roomC.cx, 0.45, Z_BACK - 9.6);
  scene.add(srcDesk);
  const srcTerm = makeTerminal(SOURCE.terminal.map((t) => ({ t, c: t.startsWith('$') ? '#ffb35c' : t.startsWith('#') ? '#a8968a' : '#f2ebe2' })),
    `SOURCE // ${SOURCE.repo.toUpperCase()} // ${SOURCE.release.toUpperCase()}`);
  const srcScreen = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.25), new THREE.MeshBasicMaterial({ map: srcTerm.tex, color: new THREE.Color(1.5, 1.5, 1.5) }));
  srcScreen.position.set(roomC.cx, 2.45, Z_BACK - 10.25);
  srcScreen.rotation.x = -0.12;
  scene.add(srcScreen);
  const srcGlow = new THREE.PointLight(0xffa860, 16, 7, 2);
  srcGlow.position.set(roomC.cx, 2.2, Z_BACK - 9.2);
  scene.add(srcGlow);
  const srcSign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.1), new THREE.MeshBasicMaterial({ map: makeWallSign(), transparent: true, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.3) }));
  srcSign.position.set(roomC.cx, 5.6, Z_BACK - backT / 2 - 14.9);
  scene.add(srcSign);

  // ---- hangar mouth: force field and space beyond ----
  const mouthW = 20;
  const mouthH = 9.5;
  for (const [x0, x1, y0, y1] of [[-HX, -mouthW / 2, 0, HY], [mouthW / 2, HX, 0, HY], [-mouthW / 2, mouthW / 2, mouthH, HY]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.8), backMat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, Z_FRONT);
    scene.add(m);
  }
  const fieldMat = makeFieldMaterial();
  const field = new THREE.Mesh(new THREE.PlaneGeometry(mouthW, mouthH), fieldMat);
  field.position.set(0, mouthH / 2, Z_FRONT);
  scene.add(field);
  const space = new THREE.Mesh(new THREE.PlaneGeometry(90, 45), new THREE.MeshBasicMaterial({ map: makeStarTexture(), fog: false }));
  space.position.set(0, 8, Z_FRONT + 26);
  space.rotation.y = Math.PI;
  scene.add(space);
  for (const s of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.1, mouthH, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5ce1ff).multiplyScalar(2.2) }));
    edge.position.set(s * mouthW / 2, mouthH / 2, Z_FRONT - 0.45);
    scene.add(edge);
  }

  // ---- the shuttle on its pad ----
  const shuttle = buildShuttle(shipMat, darkMat, accentMat, glassMat);
  shuttle.position.set(SHIP_X, 1.5, SHIP_Z);
  shuttle.rotation.y = 0.85;
  scene.add(shuttle);
  // cargo: crates and tanks on the right side
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x8a949f, map: wallMap, metalness: 0.4, roughness: 0.6 });
  const crateAmber = new THREE.MeshStandardMaterial({ color: 0xa8641e, metalness: 0.3, roughness: 0.55 });
  const crateDefs = [
    [10.6, 0.7, 6.0, 1.4, 1.4, 1.4, 0.1, 0], [12.1, 0.7, 6.4, 1.4, 1.4, 1.4, -0.05, 1], [11.2, 2.1, 6.2, 1.4, 1.4, 1.4, 0.2, 0],
    [11.8, 0.55, 3.6, 1.8, 1.1, 1.2, 0.0, 1], [10.2, 0.5, 9.4, 1.0, 1.0, 1.0, 0.4, 0], [12.4, 0.9, 10.4, 1.2, 1.8, 1.6, 0.0, 0],
    [-12.2, 0.6, -6.0, 1.2, 1.2, 1.2, 0.2, 1], [-11.6, 0.6, -8.2, 1.6, 1.2, 1.2, -0.1, 0],
  ];
  for (const [x, y, z, sx, sy, sz, ry, a] of crateDefs) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), a ? crateAmber : crateMat);
    c.position.set(x, y, z);
    c.rotation.y = ry;
    c.castShadow = true;
    c.receiveShadow = true;
    scene.add(c);
  }
  for (const [x, z] of [[11.6, -4.5], [11.6, -6.6], [11.6, -8.7]]) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 2.2, 8, 24), steelMat);
    tank.position.set(x, 1.85, z);
    tank.castShadow = true;
    scene.add(tank);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.05, 8, 32), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 2.4, z);
    scene.add(ring);
  }

  // ---- the open lift platform: tread deck, railing on three sides, console and rams ----
  const lift = { y: 0, t: 0, dir: 0, dur: 2.6, hot: 0, cutAt: -1, onCut: null, onDone: null };
  const liftGrp = new THREE.Group();
  liftGrp.position.set(LIFT.x, 0, LIFT.z);
  scene.add(liftGrp);
  const liftDeck = new THREE.Group();
  liftGrp.add(liftDeck);
  {
    const S = LIFT.size;
    const treadTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#4a525c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(20,24,30,0.55)';
      for (let y = 8; y < h; y += 16) for (let x = (y / 16) % 2 ? 4 : 12; x < w; x += 16) g.fillRect(x, y - 2, 8, 3);
      g.strokeStyle = 'rgba(14,16,20,0.8)';
      g.lineWidth = 3;
      g.strokeRect(2, 2, w - 4, h - 4);
    });
    treadTex.wrapS = treadTex.wrapT = THREE.RepeatWrapping;
    treadTex.repeat.set(2, 2);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(S, 0.3, S), steelMat);
    slab.position.y = 0.15;
    slab.castShadow = true;
    slab.receiveShadow = true;
    liftDeck.add(slab);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(S - 0.1, S - 0.1), new THREE.MeshStandardMaterial({ map: treadTex, metalness: 0.6, roughness: 0.5 }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.302;
    top.receiveShadow = true;
    liftDeck.add(top);
    // amber edge light around the deck
    lift.stripMat = new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(2.4) });
    for (const [x, z, sx, sz] of [[0, S / 2, S, 0.06], [0, -S / 2, S, 0.06], [S / 2, 0, 0.06, S], [-S / 2, 0, 0.06, S]]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.05, sz), lift.stripMat);
      st.position.set(x, 0.31, z);
      liftDeck.add(st);
    }
    // railing on the back and both sides, open toward the bay
    const railMat = new THREE.MeshStandardMaterial({ color: 0xd8a032, metalness: 0.5, roughness: 0.45 });
    const posts = [];
    const r = S / 2 - 0.08;
    for (const k of [-1, -0.33, 0.33, 1]) posts.push([k * r, -r], [-r, k * r], [r, k * r]);
    const postGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8);
    for (const [x, z] of posts) {
      const pm = new THREE.Mesh(postGeo, railMat);
      pm.position.set(x, 0.3 + 0.55, z);
      liftDeck.add(pm);
    }
    for (const [x, z, len, ry] of [[0, -r, 2 * r, 0], [-r, 0, 2 * r, Math.PI / 2], [r, 0, 2 * r, Math.PI / 2]]) {
      for (const y of [1.4, 0.88]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 8), railMat);
        rail.rotation.z = Math.PI / 2;
        rail.rotation.y = ry;
        rail.position.set(x, y, z);
        liftDeck.add(rail);
      }
    }
    // control console in the back right corner
    const consoleBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.05, 0.45), darkMat);
    consoleBody.position.set(r - 0.5, 0.3 + 0.52, -r + 0.4);
    consoleBody.castShadow = true;
    liftDeck.add(consoleBody);
    lift.screenTex = canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = '#120a04';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffb35c';
      g.font = '700 22px Consolas, monospace';
      g.fillText('LIFT 03', 18, 36);
      g.font = '14px Consolas, monospace';
      ['05 GATE', '04 COMMAND', '03 QUARTERS', '02 PARTY', '01 MEDIA', '00 HANGAR'].forEach((l, i) => {
        g.fillStyle = i === 5 ? '#ffe2b8' : 'rgba(255,179,92,0.7)';
        g.fillText(`${i === 5 ? '>' : ' '} ${l}`, 18, 62 + i * 21);
      });
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45), new THREE.MeshBasicMaterial({ map: lift.screenTex, color: new THREE.Color(1.5, 1.5, 1.5) }));
    screen.position.set(r - 0.5, 0.3 + 1.1, -r + 0.6);
    screen.rotation.x = -0.6;
    liftDeck.add(screen);
    lift.beacon = makeGlowSprite(AMBER.clone(), 0.9);
    lift.beacon.position.set(r - 0.5, 0.3 + 1.45, -r + 0.35);
    liftDeck.add(lift.beacon);
    // hydraulic rams under the deck, stretched as it climbs
    lift.rams = [];
    for (const [x, z] of [[-0.9, -0.9], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9]]) {
      const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 14), new THREE.MeshStandardMaterial({ color: 0xc8ced6, metalness: 0.95, roughness: 0.18 }));
      ram.position.set(x, 0, z);
      ram.visible = false;
      liftGrp.add(ram);
      lift.rams.push(ram);
    }
    // invisible hit volume for picking
    const hit = new THREE.Mesh(new THREE.BoxGeometry(S + 0.4, 2.2, S + 0.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.1;
    hit.userData.lift = true;
    liftGrp.add(hit);
    lift.hit = hit;
    hits.push(hit);
  }

  // ---- floating dust in the light ----
  const dustN = 700;
  const dustPos = new Float32Array(dustN * 3);
  const dr = seeded(4);
  for (let i = 0; i < dustN; i++) {
    dustPos[i * 3] = (dr() - 0.5) * HX * 2;
    dustPos[i * 3 + 1] = dr() * HY;
    dustPos[i * 3 + 2] = Z_BACK + dr() * (Z_FRONT - Z_BACK);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 400 } },
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform float uScale;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * 0.05 + sin(p.x * 0.7 + uTime * 0.2) * 0.3, 13.0);
        p.x += sin(uTime * 0.13 + p.z) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = smoothstep(0.6, 3.0, d) * (1.0 - smoothstep(18.0, 34.0, d));
        gl_PointSize = clamp(0.05 * uScale / max(d, 0.001), 1.0, 4.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * vA * 0.5;
        gl_FragColor = vec4(vec3(1.0, 0.92, 0.8) * a, a);
      }
    `,
  });
  scene.add(new THREE.Points(dustGeo, dustMat));

  // ---------------------------------------------------------------------------
  // Camera choreography: a queue of segments, each easing from the pose it starts at
  // ---------------------------------------------------------------------------
  const pose = { pos: new THREE.Vector3(0, 6.5, 20.5), look: new THREE.Vector3(0, 3.5, Z_BACK), fov: 56 };
  const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 };
  let queue = [];
  let seg = null;
  let segT = 0;
  let stage = 'off';
  let room = -1;
  let narrow = false;
  let aspect = window.innerWidth / window.innerHeight;
  let onArrive = null;

  function overviewPose() {
    // portrait screens back off so all three doors stay in frame
    const fov = aspect < 1 ? 64 : 48;
    const halfW = 11.2;
    const need = halfW / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
    const z = Math.min(Z_FRONT - 1.5, Z_BACK + Math.max(33, need));
    return { pos: new THREE.Vector3(0, aspect < 1 ? 4.8 : 4.0, z), look: new THREE.Vector3(0, aspect < 1 ? 4.0 : 3.4, Z_BACK), fov };
  }
  function doorPose(i) {
    const x = DOORS[i].x;
    return { pos: new THREE.Vector3(x, 2.6, Z_BACK + 8.5), look: new THREE.Vector3(x, 2.9, Z_BACK), fov: 50 };
  }
  function roomPose(i) {
    const x = DOORS[i].x;
    // the story panel sits right on desktop and at the bottom on phones: aim so the room shows in the free part
    if (narrow) {
      // phones: the panel covers the lower part, so step back and tilt so the briefing room's holo screens sit in the top band
      if (i === 0) return { pos: new THREE.Vector3(x - 0.5, 2.6, Z_BACK - 0.2), look: new THREE.Vector3(x - 0.5, -1.4, Z_BACK - 12), fov: 78 };
      return { pos: new THREE.Vector3(x, 2.6, Z_BACK - 2.0), look: new THREE.Vector3(x - 0.3, 1.0, Z_BACK - 12), fov: 62 };
    }
    return { pos: new THREE.Vector3(x + 0.4, 2.3, Z_BACK - 1.6), look: new THREE.Vector3(x + 3.1, 2.6, Z_BACK - 12), fov: 54 };
  }
  // close up on one holo screen: straight in front of it, near enough that it fills most of the view
  let focus = -1;
  function focusPose(i) {
    const s = screens[i];
    const fov = 40;
    const tn = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const dist = Math.max((s.h / 2) / (0.74 * tn), (s.w / 2) / (0.9 * tn * aspect));
    const c = new THREE.Vector3(roomA.cx + s.pos[0], s.baseY, Z_BACK + s.pos[2]);
    const n = new THREE.Vector3(Math.sin(s.ry), 0, Math.cos(s.ry));
    // aim a little below the middle so the arrows fit under the screen
    const look = c.clone();
    look.y -= s.h * 0.07;
    return { pos: c.clone().addScaledVector(n, dist).setY(look.y), look, fov };
  }
  function focusHolo(i) {
    if (room !== 0 || stage !== 'room') return false;
    focus = i;
    play([{ to: focusPose(i), dur: 1.1, ease: 'inout' }], null);
    return true;
  }
  function unfocusHolo(done) {
    if (focus < 0) { if (done) done(); return; }
    focus = -1;
    play([{ to: roomPose(0), dur: 1.0, ease: 'inout' }], done || null);
  }

  function play(list, done) {
    queue = list.slice();
    seg = null;
    onArrive = done || null;
  }

  function enter(instant = false) {
    stage = 'entering';
    room = -1;
    lift.y = 0; lift.t = 0; lift.dir = 0; lift.onCut = null; lift.onDone = null;
    for (const d of doors) { d.target = 0; d.open = 0; }
    const o = overviewPose();
    if (instant) {
      pose.pos.copy(o.pos); pose.look.copy(o.look); pose.fov = o.fov;
      queue = []; seg = null; stage = 'hangar';
      return;
    }
    pose.pos.set(0, 7.5, Z_FRONT - 0.6);
    pose.look.set(0, 2.5, Z_BACK);
    pose.fov = 64;
    play([{ to: o, dur: 3.0, ease: 'out' }], () => { stage = 'hangar'; });
  }
  function goRoom(i, instant = false, done) {
    if (DOORS[i].locked) return false;
    room = i;
    stage = 'toRoom';
    doors.forEach((d, k) => { d.target = k === i ? 1 : 0; });
    const rp = roomPose(i);
    if (instant) {
      doors[i].open = 1;
      pose.pos.copy(rp.pos); pose.look.copy(rp.look); pose.fov = rp.fov;
      queue = []; seg = null; stage = 'room';
      loadScreens();
      if (done) done();
      return true;
    }
    loadScreens();
    play([
      { to: doorPose(i), dur: 1.5, ease: 'inout' },
      { to: rp, dur: 2.0, ease: 'inout' },
    ], () => { stage = 'room'; if (done) done(); });
    return true;
  }
  function goHangar(done) {
    if (room < 0) return;
    const i = room;
    focus = -1;
    stage = 'toHangar';
    play([
      { to: doorPose(i), dur: 1.6, ease: 'inout', after: () => { doors[i].target = 0; } },
      { to: overviewPose(), dur: 1.5, ease: 'inout' },
    ], () => { stage = 'hangar'; room = -1; if (done) done(); });
  }
  // ---- the lift: step onto the platform, ride up for the cut, come back down ----
  function liftPose(y) {
    const eye = y + 0.3 + 1.68;
    // stand at the open front left corner, the console stays off to the right
    if (narrow) return { pos: new THREE.Vector3(LIFT.x - 0.9, eye + 0.2, LIFT.z + 1.45), look: new THREE.Vector3(LIFT.x - 4.2, eye - 1.1 + y * 0.35, Z_BACK + 4), fov: 66 };
    return { pos: new THREE.Vector3(LIFT.x - 0.8, eye + 0.2, LIFT.z + 1.45), look: new THREE.Vector3(LIFT.x - 7.5, eye - 0.9 + y * 0.35, Z_BACK + 2), fov: 54 };
  }
  function liftApproachPose() {
    return { pos: new THREE.Vector3(LIFT.x + 1.2, 3.0, LIFT.z + 7.0), look: new THREE.Vector3(LIFT.x, 1.0, LIFT.z), fov: 52 };
  }
  function goLift(done) {
    if (stage !== 'hangar') return false;
    stage = 'toLift';
    lift.y = 0; lift.t = 0; lift.dir = 0;
    play([
      { to: liftApproachPose(), dur: 1.5, ease: 'inout' },
      { to: liftPose(0), dur: 1.3, ease: 'inout' },
    ], () => { stage = 'lift'; if (done) done(); });
    return true;
  }
  function leaveLift(done) {
    if (stage !== 'lift') return;
    stage = 'fromLift';
    play([
      { to: liftApproachPose(), dur: 1.2, ease: 'inout' },
      { to: overviewPose(), dur: 1.5, ease: 'inout' },
    ], () => { stage = 'hangar'; if (done) done(); });
  }
  // climb; onCut fires late in the climb so the caller can flash over to a deck
  function rise(onCut) {
    if (stage !== 'lift') return;
    stage = 'rising';
    lift.t = 0; lift.dir = 1; lift.dur = calm ? 1.6 : 2.6;
    lift.onCut = onCut; lift.cutAt = 0.62;
  }
  // back from a deck: the platform comes down with the camera on it
  function arriveByLift(done) {
    room = -1; focus = -1;
    for (const d of doors) { d.target = 0; d.open = 0; }
    queue = []; seg = null; onArrive = null;
    stage = 'lowering';
    lift.t = 1; lift.dir = -1; lift.dur = calm ? 1.4 : 2.2;
    lift.y = LIFT.rise;
    lift.onDone = done || null;
    const p = liftPose(lift.y);
    pose.pos.copy(p.pos); pose.look.copy(p.look); pose.fov = p.fov;
  }
  function stepLift(dt) {
    if (lift.dir === 0) return;
    lift.t = Math.max(0, Math.min(1, lift.t + (lift.dir * dt) / lift.dur));
    lift.y = LIFT.rise * smoother(lift.t);
    if (lift.dir > 0 && lift.onCut && lift.t >= lift.cutAt) { const cb = lift.onCut; lift.onCut = null; cb(); }
    if ((lift.dir > 0 && lift.t >= 1) || (lift.dir < 0 && lift.t <= 0)) {
      const down = lift.dir < 0;
      lift.dir = 0;
      if (down) {
        stage = 'lift';
        if (lift.onDone) { const cb = lift.onDone; lift.onDone = null; cb(); }
      }
    }
  }
  // after a cut away the lift waits at the top until someone rides it down again
  function parkLift() {
    lift.dir = 0; lift.onCut = null;
    lift.t = 0; lift.y = 0;
    stage = 'away';
  }

  function leave() {
    stage = 'leaving';
    play([{ to: { pos: new THREE.Vector3(0, 7.5, Z_FRONT - 0.6), look: new THREE.Vector3(0, 6.5, Z_FRONT + 20), fov: 64 }, dur: 1.4, ease: 'in' }], null);
  }

  // the holo screens fill lazily, the first time the hangar opens a room
  let screensRequested = false;
  function showShot(s) {
    const item = HOLO_SHOTS[s.idx];
    const apply = (tex) => {
      if (HOLO_SHOTS[s.idx] !== item) return;
      s.mat.map = tex;
      s.mat.color.setRGB(1.45, 1.45, 1.45);
      s.mat.needsUpdate = true;
      fitScreen(s, tex.image.width / tex.image.height);
      s.flick = 0;
    };
    if (shotTex.has(item.img)) { apply(shotTex.get(item.img)); return; }
    texLoader.load(`./studio/img/${item.img}.webp`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      shotTex.set(item.img, tex);
      apply(tex);
    });
    // preload the neighbour so the next press is instant
    const nx = HOLO_SHOTS[(s.idx + 1) % HOLO_SHOTS.length];
    if (!shotTex.has(nx.img)) texLoader.load(`./studio/img/${nx.img}.webp`, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; shotTex.set(nx.img, tex); });
  }
  function showReel(s) {
    if (!HOLO_REELS.length) return;
    if (!holoVideo) {
      holoVideo = document.createElement('video');
      holoVideo.muted = true;
      holoVideo.loop = true;
      holoVideo.playsInline = true;
      holoVideo.preload = 'auto';
      holoVideoTex = new THREE.VideoTexture(holoVideo);
      holoVideoTex.colorSpace = THREE.SRGBColorSpace;
    }
    const r = HOLO_REELS[s.idx];
    holoVideo.poster = `./studio/reels/${r.id}.webp`;
    holoVideo.src = `./studio/reels/${r.id}.mp4`;
    s.mat.map = holoVideoTex;
    s.mat.color.setRGB(1.35, 1.35, 1.35);
    s.mat.needsUpdate = true;
    s.flick = 0;
    if (room === 0) holoVideo.play().catch(() => {});
  }
  function loadScreens() {
    if (screensRequested) return;
    screensRequested = true;
    showShot(screens[0]);
    showReel(screens[1]);
  }
  function holoStep(i, dir) {
    const s = screens[i];
    const n = s.kind === 'shots' ? HOLO_SHOTS.length : HOLO_REELS.length;
    if (!n) return;
    s.idx = (s.idx + dir + n) % n;
    if (s.kind === 'shots') showShot(s); else showReel(s);
  }
  function holoInfo(i) {
    const s = screens[i];
    if (s.kind === 'shots') return { index: s.idx, count: HOLO_SHOTS.length, label: HOLO_SHOTS[s.idx]?.cap || '' };
    return { index: s.idx, count: HOLO_REELS.length, label: HOLO_REELS[s.idx]?.title || '', reel: HOLO_REELS[s.idx]?.id };
  }
  function setHoloSound(on) {
    if (!holoVideo) return false;
    holoVideo.muted = !on;
    if (on) { holoVideo.currentTime = 0; holoVideo.play().catch(() => {}); }
    return !holoVideo.muted;
  }
  function pauseHoloVideo() {
    if (holoVideo && !holoVideo.paused) holoVideo.pause();
  }
  // screen position under a holo screen (for the HTML arrows)
  const holoAnchor = new THREE.Vector3();
  function holoScreen(i, w, h, out) {
    const s = screens[i];
    holoAnchor.set(0, -s.h / 2 - 0.08, 0);
    s.g.localToWorld(holoAnchor);
    holoAnchor.project(camera);
    out.x = (holoAnchor.x * 0.5 + 0.5) * w;
    out.y = (-holoAnchor.y * 0.5 + 0.5) * h;
    out.visible = holoAnchor.z < 1;
    return out;
  }

  const ease = {
    inout: smoother,
    out: (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3),
    in: (x) => Math.pow(Math.max(0, Math.min(1, x)), 2.2),
  };

  const tmpV = new THREE.Vector3();
  const drift = new THREE.Vector3();
  function update(t, dt, input) {
    // camera segments
    if (!seg && queue.length) {
      seg = queue.shift();
      segT = 0;
      from.pos.copy(pose.pos);
      from.look.copy(pose.look);
      from.fov = pose.fov;
    }
    if (seg) {
      segT += dt / seg.dur;
      const k = ease[seg.ease || 'inout'](segT);
      pose.pos.lerpVectors(from.pos, seg.to.pos, k);
      // a gentle arc: rise a little mid move
      pose.pos.y += Math.sin(Math.min(1, segT) * Math.PI) * 0.35;
      pose.look.lerpVectors(from.look, seg.to.look, k);
      pose.fov = from.fov + (seg.to.fov - from.fov) * k;
      if (segT >= 1) {
        if (seg.after) seg.after();
        seg = null;
        if (!queue.length && onArrive) { const cb = onArrive; onArrive = null; cb(); }
      }
    }
    // the lift deck, its rams and lights
    stepLift(dt);
    liftDeck.position.y = lift.y;
    for (const ram of lift.rams) {
      ram.visible = lift.y > 0.05;
      ram.scale.y = Math.max(0.01, lift.y + 0.1);
      ram.position.y = (lift.y + 0.1) / 2 - 0.05;
    }
    if ((stage === 'lift' || stage === 'rising' || stage === 'lowering') && !seg && !queue.length) {
      const lp = liftPose(lift.y);
      pose.pos.copy(lp.pos); pose.look.copy(lp.look); pose.fov = lp.fov;
    }
    lift.hot += ((input.liftHot && stage === 'hangar' ? 1 : 0) - lift.hot) * Math.min(1, dt * 6);
    const moving = lift.dir !== 0;
    lift.stripMat.color.copy(AMBER).multiplyScalar(2.2 + lift.hot * 1.4 + (moving ? Math.max(0, Math.sin(t * 9)) * 1.2 : 0));
    lift.beacon.material.opacity = moving ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 7)) : 0.55 + lift.hot * 0.45;
    // doors slide with a heavy ease; the light strip flares while they move
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      const prev = d.open;
      d.open += Math.sign(d.target - d.open) * Math.min(Math.abs(d.target - d.open), dt / 1.25);
      const e = smoother(d.open);
      for (const lf of d.leaves) lf.mesh.position.x = lf.side * (DOOR_W / 4 + e * (DOOR_W / 2 + 0.05));
      const moving = Math.abs(d.open - prev) > 1e-5 ? 1 : 0;
      d.hot += ((input.hover === i && stage === 'hangar' ? 1 : 0) - d.hot) * Math.min(1, dt * 6);
      const flick = d.locked ? 0.75 + 0.25 * Math.sin(t * 3.0) : 1 + d.hot * 0.9 + moving * 0.8;
      d.liningMat.color.copy(d.baseLining).multiplyScalar(flick);
      d.signMat.color.setScalar(1.25 + d.hot * 0.8 + (d.locked ? Math.sin(t * 6) * 0.08 : 0));
      d.lamp.material.color.copy(d.locked ? RED : AMBER_HOT).multiplyScalar(d.locked ? 1.2 + Math.max(0, Math.sin(t * 5)) * 1.6 : 1.6 + d.hot);
      d.light.intensity = (d.locked ? 10 : 14) + d.hot * 18 + moving * 10;
      d.guide.uniforms.uTime.value = t;
      d.guide.uniforms.uHot.value = d.hot;
    }
    for (const c of cones) c.uniforms.uTime.value = t;
    fieldMat.uniforms.uTime.value = t;
    dustMat.uniforms.uTime.value = t;
    shuttle.userData.nozzle.color.setRGB(2.2, 1.05, 0.4).multiplyScalar(0.8 + 0.2 * Math.sin(t * 9) * Math.sin(t * 5.3));
    for (const tip of shuttle.userData.tips) {
      const ph = (t * 0.8) % 1;
      tip.material.opacity = Math.min(1, Math.exp(-ph * 30) * 3);
    }
    for (let i = 0; i < screens.length; i++) {
      const s = screens[i];
      // a calm fade when the picture changes, then the screen holds still so it can be read
      s.flick = Math.min(1, s.flick + dt * 3.2);
      const on = smoother(s.flick);
      s.mat.opacity = on;
      s.plane.scale.y = s.h * (0.9 + 0.1 * on);
      s.frame.material.opacity = 0.4 + 0.15 * on;
      s.halo.material.opacity = 0.03 + 0.04 * on;
    }
    // the reel only runs while someone is in the briefing room
    if (holoVideo) {
      if (room === 0 && stage === 'room') { if (holoVideo.paused && !holoVideo.dataset.hold) holoVideo.play().catch(() => {}); } else if (!holoVideo.paused) { holoVideo.pause(); holoVideo.muted = true; }
    }
    // racks blink, a few LEDs per frame
    const step = Math.floor(t * 10);
    for (let n = 0; n < 40; n++) {
      const i = (step * 37 + n * 101) % ledState.length;
      const st = ledState[i];
      const on = Math.sin(t * st.rate + st.ph) > 0.2;
      ledCol.set(st.hue ? 0x3cff9a : 0xffa040).multiplyScalar(on ? 2.4 : 0.15);
      leds.setColorAt(i, ledCol);
    }
    leds.instanceColor.needsUpdate = true;
    term.draw(t);
    srcTerm.draw(t + 7);

    // drift and parallax on top of the pose
    // close up on a screen the parallax stays small so the picture holds still
    const settle = focus >= 0 ? 0.12 : stage === 'hangar' || stage === 'room' ? 1 : stage === 'lift' ? 0.5 : 0.3;
    drift.set(
      Math.sin(t * 0.21) * 0.12 + input.mx * 0.55 * settle,
      Math.cos(t * 0.17) * 0.08 - input.my * 0.3 * settle,
      0
    );
    camera.position.copy(pose.pos).add(drift);
    tmpV.copy(pose.look);
    tmpV.x += input.mx * 0.35 * settle;
    tmpV.y -= input.my * 0.2 * settle;
    camera.up.set(0, 1, 0);
    camera.lookAt(tmpV);
    if (camera.fov !== pose.fov || camera.aspect !== aspect) {
      camera.fov = pose.fov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }

  function setViewport(w, h, isNarrow) {
    aspect = w / h;
    narrow = isNarrow;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    dustMat.uniforms.uScale.value = h / 2;
    // settle the parked pose for the new shape
    if (stage === 'hangar' && !seg && !queue.length) {
      const o = overviewPose();
      pose.pos.copy(o.pos); pose.look.copy(o.look); pose.fov = o.fov;
    } else if (stage === 'room' && !seg && !queue.length) {
      const r = focus >= 0 ? focusPose(focus) : roomPose(room);
      pose.pos.copy(r.pos); pose.look.copy(r.look); pose.fov = r.fov;
    }
  }

  // screen position of the lift's front edge (for the HTML button)
  const liftAnchor = new THREE.Vector3();
  function liftScreen(w, h, out) {
    liftAnchor.set(LIFT.x, 1.6, LIFT.z + LIFT.size / 2).project(camera);
    out.x = (liftAnchor.x * 0.5 + 0.5) * w;
    out.y = (-liftAnchor.y * 0.5 + 0.5) * h;
    out.visible = liftAnchor.z < 1;
    return out;
  }

  // screen position of a door (for the HTML buttons)
  const doorAnchor = new THREE.Vector3();
  function doorScreen(i, w, h, out) {
    doorAnchor.set(DOORS[i].x, 0, Z_BACK + 0.9).project(camera);
    out.x = (doorAnchor.x * 0.5 + 0.5) * w;
    out.y = (-doorAnchor.y * 0.5 + 0.5) * h;
    out.visible = doorAnchor.z < 1;
    return out;
  }

  return {
    scene,
    camera,
    hits,
    enter,
    goRoom,
    goHangar,
    leave,
    update,
    setViewport,
    doorScreen,
    liftScreen,
    goLift,
    leaveLift,
    rise,
    arriveByLift,
    parkLift,
    holoScreen,
    holoStep,
    focusHolo,
    unfocusHolo,
    get holoFocus() { return focus; },
    holoInfo,
    setHoloSound,
    pauseHoloVideo,
    holdHoloVideo(on) { if (holoVideo) { if (on) { holoVideo.dataset.hold = '1'; holoVideo.pause(); } else delete holoVideo.dataset.hold; } },
    get holoMuted() { return !holoVideo || holoVideo.muted; },
    get stage() { return stage; },
    get room() { return room; },
  };
}
