import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SUN_DIR, createSpaceBackdrop, createOrbitalPlanet } from './space.js';
import { makeGlowSprite } from './station.js';
import { seeded, canvasTex, makeWallTexture, makeConeMaterial } from './hangar.js';
import BAKED_TOOLS from './tools.json';
import { createHoloFigure } from './holo-figure.js';

// ---------------------------------------------------------------------------
// DECK 04: the bridge. A wide curved window onto the planet, a forward helm,
// a holo table, the captain's chair on a raised dais, wall stations with live
// screens, and one big red button. Visitors can walk around in here.
// ---------------------------------------------------------------------------

const W = 22, D = 26, H = 8.8;
const R = 13; // window arc radius, centred on the room origin
const A = Math.asin((W / 2) / R); // half angle of the arc
const ZE = -R * Math.cos(A); // where the arc meets the side walls
const WIN_LO = 1.15, WIN_HI = 7.5;
const DAIS_Z = 2.4, DAIS_R1 = 3.2, DAIS_R2 = 2.5, DAIS_H1 = 0.18, DAIS_H2 = 0.36;
const HOLO_Z = -3.4;
const REAT = { x: -3.3, z: -6.4, ry: 0.16 }; // the hologram of Reat on its floor projector
const LAB = { x: -5.9, z: 0.7, ry: 0.42 }; // the experiments terminal, on the open floor left of the dais
const EYE = 1.64;
export const ALERT_SECONDS = 12;

const CYAN = new THREE.Color(0x5ce1ff);
const AMBER = new THREE.Color(0xff9a3c);
const RED = new THREE.Color(0xff1a1a);

const PAL = {
  n: { bg: '#03090f', grid: 'rgba(92,225,255,0.10)', main: '#5ce1ff', dim: 'rgba(92,225,255,0.45)', warm: '#ffad5c', text: '#d4f4ff', head: 'rgba(92,225,255,0.85)' },
  r: { bg: '#130204', grid: 'rgba(255,60,60,0.14)', main: '#ff4040', dim: 'rgba(255,80,80,0.5)', warm: '#ffc0a8', text: '#ffdcd6', head: 'rgba(255,50,50,0.95)' },
};

// colours while the star outside is failing: not the red of the alert, a sick orange
const PAL_NOVA = { bg: '#140702', grid: 'rgba(255,140,50,0.13)', main: '#ff8a30', dim: 'rgba(255,140,60,0.5)', warm: '#fff0d8', text: '#ffe2c4', head: 'rgba(255,130,40,0.95)' };

const REPOS = BAKED_TOOLS.map((t) => t.name).filter(Boolean);

// a point on the window arc at angle phi (0 straight ahead, positive to the right)
const arcPt = (phi, r = R) => new THREE.Vector3(Math.sin(phi) * r, 0, -Math.cos(phi) * r);

export function buildBridge(env, kit) {
  const { newScene, buildPit, buildLift, dot } = kit;
  const scene = newScene(env, 0x060a10, 0.006);
  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = seeded(404);

  // ---------------------------------------------------------------- materials
  const wallMap = makeWallTexture();
  wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping;
  wallMap.repeat.set(3.2, 1.3);
  const floorMap = makeWallTexture();
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(0.22, 0.22);
  const M = {
    wall: new THREE.MeshStandardMaterial({ color: 0x5a6572, map: wallMap, metalness: 0.55, roughness: 0.5 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x343b44, map: floorMap, metalness: 0.7, roughness: 0.32 }),
    ceil: new THREE.MeshStandardMaterial({ color: 0x1a1f26, metalness: 0.6, roughness: 0.55, side: THREE.BackSide }),
    shaft: new THREE.MeshStandardMaterial({ color: 0x20262e, metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3a424c, metalness: 0.8, roughness: 0.35 }),
    hull: new THREE.MeshStandardMaterial({ color: 0x8a96a4, metalness: 0.55, roughness: 0.38 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x15191f, metalness: 0.8, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c2128, metalness: 0.7, roughness: 0.45 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x1d1f25, metalness: 0.15, roughness: 0.62 }),
    leatherHi: new THREE.MeshStandardMaterial({ color: 0x5a3a22, metalness: 0.2, roughness: 0.5 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd6dde6, metalness: 1, roughness: 0.16 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0c1a2a, metalness: 0.9, roughness: 0.04, transparent: true, opacity: 0.14, depthWrite: false }),
  };
  // emissive strips: these are the ones that turn red with the alert
  const stripMat = new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(2.2) });
  const amberMat = new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(2.0) });
  const whiteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.32, 1.45) });
  const STRIP_N = stripMat.color.clone();
  const AMBER_N = amberMat.color.clone();
  const WHITE_N = whiteMat.color.clone();

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // ---------------------------------------------------------------- the shell
  const pz = D / 2 - 2.4;
  const half = 3.4 / 2 + 0.05;
  const a0 = Math.atan2(-ZE, W / 2);
  function roomShape(withPit) {
    // shape space: x as in the world, y = -z, so the arc bulges toward +y
    const s = new THREE.Shape();
    s.moveTo(-W / 2, -D / 2);
    s.lineTo(W / 2, -D / 2);
    s.lineTo(W / 2, -ZE);
    s.absarc(0, 0, R, a0, Math.PI - a0, false);
    s.lineTo(-W / 2, -D / 2);
    if (withPit) {
      const p = new THREE.Path();
      p.moveTo(-half, -pz - half);
      p.lineTo(-half, -pz + half);
      p.lineTo(half, -pz + half);
      p.lineTo(half, -pz - half);
      p.lineTo(-half, -pz - half);
      s.holes.push(p);
    }
    return s;
  }
  const floor = add(new THREE.ShapeGeometry(roomShape(true), 64), M.floor, 0, 0, 0, -Math.PI / 2);
  floor.receiveShadow = true;
  const ceil = add(new THREE.ShapeGeometry(roomShape(false), 64), M.ceil, 0, H, 0, -Math.PI / 2);
  ceil.receiveShadow = true;
  buildPit(scene, pz, M.shaft);
  const lift = buildLift(scene, pz, M);
  const wallLen = D / 2 - ZE;
  for (const s of [-1, 1]) {
    const wm = add(new THREE.PlaneGeometry(wallLen, H), M.wall, s * W / 2, H / 2, (ZE + D / 2) / 2, 0, -s * Math.PI / 2);
    wm.receiveShadow = wm.castShadow = true;
  }
  const backWall = add(new THREE.PlaneGeometry(W, H), M.wall, 0, H / 2, D / 2, 0, Math.PI);
  backWall.receiveShadow = backWall.castShadow = true;
  ceil.castShadow = true;

  // ---------------------------------------------------------------- the window
  const SEG = 8;
  const dPhi = (2 * A) / SEG;
  const chord = 2 * R * Math.sin(dPhi / 2);
  const rIn = R * Math.cos(dPhi / 2);
  const glassMats = new THREE.Group(); // the panes, so the supernova can blow them out
  scene.add(glassMats);
  const panes = [];
  {
    const glassGeo = new THREE.PlaneGeometry(chord, WIN_HI - WIN_LO);
    const sillGeo = new THREE.BoxGeometry(chord + 0.02, WIN_LO, 0.4);
    const headGeo = new THREE.BoxGeometry(chord + 0.02, H - WIN_HI, 0.5);
    for (let i = 0; i < SEG; i++) {
      const phi = -A + dPhi * (i + 0.5);
      const p = arcPt(phi, rIn);
      const gl = add(glassGeo, M.glass, p.x, (WIN_LO + WIN_HI) / 2, p.z, 0, -phi);
      gl.renderOrder = 2;
      glassMats.add(gl);
      panes.push({ pos: new THREE.Vector3(p.x, (WIN_LO + WIN_HI) / 2, p.z), ry: -phi, w: chord, h: WIN_HI - WIN_LO });
      const pi = arcPt(phi, rIn + 0.15);
      add(sillGeo, M.dark, pi.x, WIN_LO / 2, pi.z, 0, -phi).receiveShadow = true;
      add(headGeo, M.dark, pi.x, (H + WIN_HI) / 2, pi.z, 0, -phi).castShadow = true;
      // a lit lip under the glass and a soft light strip along the head
      const lip = arcPt(phi, rIn - 0.22);
      add(new THREE.BoxGeometry(chord, 0.035, 0.05), stripMat, lip.x, WIN_LO + 0.02, lip.z, 0, -phi);
      add(new THREE.BoxGeometry(chord - 0.1, 0.05, 0.06), whiteMat, lip.x, WIN_HI - 0.06, lip.z, 0, -phi);
    }
    // heavy mullions, with a cap and a foot
    const mull = new THREE.InstancedMesh(new RoundedBoxGeometry(0.32, WIN_HI - WIN_LO + 0.3, 0.55, 2, 0.06), M.trim, SEG + 1);
    const mm = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i <= SEG; i++) {
      const phi = -A + dPhi * i;
      const p = arcPt(phi, R - 0.05);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -phi);
      mm.compose(new THREE.Vector3(p.x, (WIN_LO + WIN_HI) / 2, p.z), q, one);
      mull.setMatrixAt(i, mm);
      // a small amber light on each mullion foot
      const fp = arcPt(phi, R - 0.36);
      add(new THREE.BoxGeometry(0.1, 0.1, 0.03), amberMat, fp.x, WIN_LO + 0.25, fp.z, 0, -phi);
    }
    mull.castShadow = true;
    scene.add(mull);
    // a horizontal transom across the panes
    for (let i = 0; i < SEG; i++) {
      const phi = -A + dPhi * (i + 0.5);
      const p = arcPt(phi, rIn - 0.02);
      const tr = add(new THREE.BoxGeometry(chord, 0.12, 0.16), M.trim, p.x, 5.6, p.z, 0, -phi);
      tr.castShadow = true;
    }
  }
  // the console ledge running along the sill
  {
    const ledgeGeo = new THREE.BoxGeometry(chord + 0.03, 0.08, 0.75);
    const ledgeLight = new THREE.BoxGeometry(chord - 0.05, 0.02, 0.03);
    for (let i = 0; i < SEG; i++) {
      const phi = -A + dPhi * (i + 0.5);
      const p = arcPt(phi, rIn - 0.5);
      add(ledgeGeo, M.hull, p.x, WIN_LO - 0.02, p.z, 0, -phi).receiveShadow = true;
      const l = arcPt(phi, rIn - 0.88);
      add(ledgeLight, stripMat, l.x, WIN_LO - 0.1, l.z, 0, -phi);
    }
  }

  // ---------------------------------------------------------------- outside: the planet and the stars
  const sky = createSpaceBackdrop();
  sky.mesh.scale.setScalar(0.34);
  scene.add(sky.mesh);
  const planet = createOrbitalPlanet();
  planet.group.position.set(-6, -29, -84);
  planet.group.rotation.set(0.25, 0.6, -0.18);
  scene.add(planet.group);

  // ---------------------------------------------------------------- screens
  // every screen is a small canvas, redrawn a few at a time each frame
  const screens = [];
  function screen(kind, label, cw = 256, ch = 160) {
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const r = seeded(31 + screens.length * 17);
    const s = { kind, label, g: c.getContext('2d'), w: cw, h: ch, tex, pts: Array.from({ length: 48 }, () => r()), id: String(100 + screens.length * 7) };
    s.mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.35, 1.35, 1.35) });
    screens.push(s);
    drawScreen(s, rnd() * 10, false, false);
    return s.mat;
  }

  let nova = null; // set by the supernova sequence, see setNova
  function drawScreen(s, t, red, flash) {
    const { g, w, h } = s;
    if (nova) red = true;
    const P = nova ? PAL_NOVA : red ? PAL.r : PAL.n;
    g.fillStyle = P.bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = P.grid;
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= w; x += 16) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); }
    for (let y = 0; y <= h; y += 16) { g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); }
    g.stroke();
    const top = Math.round(h * 0.13);
    g.fillStyle = P.head;
    g.fillRect(0, 0, w, top);
    g.fillStyle = P.bg;
    g.font = `700 ${Math.round(top * 0.62)}px Consolas, monospace`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(nova ? 'SOLAR EVENT' : red ? 'CONDITION RED' : s.label, 6, top / 2 + 1);
    g.textAlign = 'right';
    g.fillText(s.id, w - 6, top / 2 + 1);
    const x0 = 6, y0 = top + 6, bw = w - 12, bh = h - top - 12;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const fs = Math.max(9, Math.round(h / 14));
    g.font = `${fs}px Consolas, monospace`;
    const p = s.pts;
    if (s.kind === 'radar') {
      const cx = x0 + bw / 2, cy = y0 + bh / 2, r = Math.min(bw, bh) / 2 - 2;
      g.strokeStyle = P.dim;
      for (const k of [1, 0.66, 0.33]) { g.beginPath(); g.arc(cx, cy, r * k, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
      const a = t * 1.7 + p[0] * 6;
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = red ? `rgba(255,64,64,${0.5 * (1 - k / 14)})` : `rgba(92,225,255,${0.5 * (1 - k / 14)})`;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - k * 0.045) * r, cy + Math.sin(a - k * 0.045) * r); g.stroke();
      }
      const n = red ? 11 : 6;
      for (let i = 0; i < n; i++) {
        const ba = p[i * 2 + 1] * Math.PI * 2, bd = 0.2 + p[i * 2 + 2] * 0.75;
        const age = ((a - ba) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const al = Math.max(0.15, 1 - age / 3.5);
        g.fillStyle = red && i % 2 ? `rgba(255,220,200,${al})` : red ? `rgba(255,64,64,${al})` : i === 0 ? `rgba(255,173,92,${al})` : `rgba(160,240,255,${al})`;
        g.beginPath(); g.arc(cx + Math.cos(ba) * bd * r, cy + Math.sin(ba) * bd * r, 2.6, 0, Math.PI * 2); g.fill();
      }
    } else if (s.kind === 'wave') {
      const cols = [P.main, P.warm, P.dim];
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = cols[k];
        g.lineWidth = k === 0 ? 2 : 1.2;
        g.beginPath();
        const mid = y0 + bh * (0.3 + k * 0.22);
        for (let x = 0; x <= bw; x += 3) {
          const u = x / bw;
          const amp = red ? 1.8 : 1;
          const y = mid + Math.sin(u * (9 + k * 5) + t * (2 + k) + p[k] * 6) * bh * 0.09 * amp + Math.sin(u * 31 - t * 5.3) * bh * 0.025 * amp;
          if (x === 0) g.moveTo(x0 + x, y); else g.lineTo(x0 + x, y);
        }
        g.stroke();
      }
      g.lineWidth = 1;
      g.fillStyle = P.text;
      g.fillText(`${(48 + Math.sin(t) * 3).toFixed(1)} HZ`, x0, y0 + bh);
    } else if (s.kind === 'bars') {
      const labels = ['PWR', 'SHLD', 'NAV', 'COMM', 'LIFE', 'GRAV'];
      const rows = Math.min(labels.length, Math.max(3, Math.floor(bh / (fs + 8))));
      const rh = bh / rows;
      for (let i = 0; i < rows; i++) {
        let v = 0.55 + 0.35 * Math.sin(t * (0.5 + p[i] * 0.9) + p[i + 8] * 9);
        if (red && labels[i] === 'SHLD') v = 1;
        if (red && labels[i] === 'PWR') v = 0.95 + Math.sin(t * 9) * 0.03;
        const y = y0 + i * rh;
        g.fillStyle = P.text;
        g.fillText(labels[i], x0, y + rh * 0.7);
        const bx = x0 + fs * 3.4, bl = bw - fs * 3.4 - fs * 3;
        g.fillStyle = P.grid;
        g.fillRect(bx, y + rh * 0.25, bl, rh * 0.5);
        g.fillStyle = v > 0.85 ? P.warm : P.main;
        const segs = 20;
        for (let k = 0; k < Math.round(v * segs); k++) g.fillRect(bx + (k * bl) / segs, y + rh * 0.25, bl / segs - 2, rh * 0.5);
        g.fillStyle = P.text;
        g.fillText(`${Math.round(v * 100)}`, x0 + bw - fs * 2.2, y + rh * 0.7);
      }
    } else if (s.kind === 'log') {
      const lines = Math.max(3, Math.floor(bh / (fs + 4)));
      const start = Math.floor(t * 1.2 + p[0] * 50);
      for (let i = 0; i < lines; i++) {
        const k = start + i;
        const name = REPOS.length ? REPOS[k % REPOS.length] : 'station';
        const verbs = red ? ['SEAL', 'LOCK', 'ARM', 'ALERT'] : ['SYNC', 'BUILD', 'PING', 'CHECK'];
        const verb = verbs[(k * 7) % verbs.length];
        g.fillStyle = i === lines - 1 ? P.main : P.text;
        const txt = `> ${verb} ${name}`;
        const max = Math.floor((bw - fs * 3) / (fs * 0.55));
        g.fillText(txt.length > max ? txt.slice(0, max - 1) + '.' : txt, x0, y0 + fs + i * (fs + 4));
        g.fillStyle = red ? P.main : P.warm;
        g.textAlign = 'right';
        g.fillText(red ? '!!' : 'OK', x0 + bw, y0 + fs + i * (fs + 4));
        g.textAlign = 'left';
      }
    } else if (s.kind === 'orbit') {
      const cx = x0 + bw * 0.5, cy = y0 + bh * 0.55;
      const pr = Math.min(bw, bh) * 0.2;
      g.fillStyle = red ? 'rgba(255,60,60,0.25)' : 'rgba(92,225,255,0.22)';
      g.beginPath(); g.arc(cx, cy, pr, 0, Math.PI * 2); g.fill();
      g.strokeStyle = P.main;
      g.beginPath(); g.arc(cx, cy, pr, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = P.dim;
      g.beginPath(); g.ellipse(cx, cy, bw * 0.42, bh * 0.36, -0.25, 0, Math.PI * 2); g.stroke();
      const a = t * 0.6 + p[3] * 6;
      const sx = cx + Math.cos(a) * bw * 0.42 * Math.cos(-0.25) - Math.sin(a) * bh * 0.36 * Math.sin(-0.25);
      const sy = cy + Math.cos(a) * bw * 0.42 * Math.sin(-0.25) + Math.sin(a) * bh * 0.36 * Math.cos(-0.25);
      g.fillStyle = P.warm;
      g.beginPath(); g.arc(sx, sy, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = P.text;
      g.fillText(`ALT ${(418.4 + Math.sin(t * 0.3) * 0.3).toFixed(1)} KM`, x0, y0 + fs);
      g.fillText('VEL 7.66 KM/S', x0, y0 + fs * 2.2);
      g.textAlign = 'right';
      g.fillText('INC 51.6', x0 + bw, y0 + fs);
      g.textAlign = 'left';
    } else if (s.kind === 'star') {
      // the experiment on file: a star, its shells and the reading below
      const cx = x0 + bw * 0.5, cy = y0 + bh * 0.46, r = Math.min(bw, bh) * 0.2;
      const beat = 1 + 0.05 * Math.sin(t * 2.4);
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4 * beat);
      grd.addColorStop(0, '#fff6e0'); grd.addColorStop(0.28, '#ffb347'); grd.addColorStop(0.5, 'rgba(255,110,30,0.45)'); grd.addColorStop(1, 'rgba(255,80,10,0)');
      g.fillStyle = grd;
      g.fillRect(x0, y0, bw, bh);
      g.strokeStyle = 'rgba(255,179,92,0.7)';
      for (let k = 0; k < 3; k++) {
        const q = ((t * 0.22 + k / 3) % 1);
        g.globalAlpha = (1 - q) * 0.8;
        g.beginPath(); g.ellipse(cx, cy, r * (1.2 + q * 3), r * (1.2 + q * 3) * 0.42, -0.2, 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = '#ffd9a8';
      g.fillText('EXP 01  SUPERNOVA', x0, y0 + fs);
      g.fillText('STATUS  READY', x0, y0 + bh);
    } else if (s.kind === 'map') {
      // a star chart with a plotted route
      g.fillStyle = P.dim;
      for (let i = 0; i < 40; i++) {
        const x = x0 + p[i] * bw, y = y0 + p[(i + 9) % 48] * bh;
        g.fillRect(x, y, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
      }
      g.strokeStyle = P.warm;
      g.lineWidth = 1.6;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const x = x0 + bw * (0.08 + i * 0.17), y = y0 + bh * (0.25 + 0.5 * p[i + 20]);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.lineWidth = 1;
      const k = Math.floor(t * 0.5) % 6;
      const tx = x0 + bw * (0.08 + k * 0.17), ty = y0 + bh * (0.25 + 0.5 * p[k + 20]);
      g.strokeStyle = P.main;
      const pr = 6 + (t * 12) % 10;
      g.beginPath(); g.arc(tx, ty, pr, 0, Math.PI * 2); g.stroke();
      g.fillStyle = P.text;
      g.fillText(`SECTOR ${String.fromCharCode(65 + k)}${k + 3}`, x0, y0 + bh);
    }
    if (red) {
      g.fillStyle = flash ? P.main : nova ? 'rgba(255,130,40,0.25)' : 'rgba(255,40,40,0.25)';
      const fh = Math.round(h * 0.16);
      g.fillRect(0, h - fh, w, fh);
      g.fillStyle = flash ? P.bg : P.main;
      g.font = `700 ${Math.round(fh * 0.7)}px Consolas, monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(nova ? nova.label : 'RED ALERT', w / 2, h - fh / 2 + 1);
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
    }
    // scanlines
    g.fillStyle = 'rgba(0,0,0,0.2)';
    for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    s.tex.needsUpdate = true;
  }

  // the keypads on the sloped console tops: static, glowing a little
  const padTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#0b0f14';
    g.fillRect(0, 0, w, h);
    const r = seeded(9);
    const cols = ['#1d4b5c', '#2a6f86', '#5a3a1c', '#20323e', '#6a2020'];
    for (let y = 20; y < h - 20; y += 26) {
      for (let x = 20; x < w - 20; x += 30) {
        if (r() < 0.18) continue;
        g.fillStyle = cols[Math.floor(r() * cols.length)];
        g.fillRect(x, y, 22, 16);
        if (r() < 0.35) { g.fillStyle = r() < 0.5 ? '#5ce1ff' : '#ffad5c'; g.fillRect(x + 3, y + 3, 4, 4); }
      }
    }
    g.strokeStyle = 'rgba(140,200,230,0.35)';
    g.strokeRect(8.5, 8.5, w - 17, h - 17);
  });
  const padMat = new THREE.MeshStandardMaterial({ map: padTex, emissive: 0xffffff, emissiveMap: padTex, emissiveIntensity: 1.1, metalness: 0.3, roughness: 0.4 });

  // ---------------------------------------------------------------- consoles
  // a work station: operator on +z, looking toward -z
  function makeConsole(width, opts = {}) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(width, 0.78, 0.66, 2, 0.05), M.hull);
    body.position.y = 0.39;
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.12, 0.6), M.trim);
    kick.position.set(0, 0.06, 0.06);
    g.add(kick);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.025, 0.02), stripMat);
    glow.position.set(0, 0.09, 0.37);
    g.add(glow);
    const desk = new THREE.Group();
    desk.position.set(0, 0.84, 0.02);
    desk.rotation.x = 0.34;
    g.add(desk);
    const top = new THREE.Mesh(new RoundedBoxGeometry(width + 0.06, 0.07, 0.78, 2, 0.03), M.trim);
    top.position.y = -0.03;
    top.castShadow = true;
    desk.add(top);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.12, 0.66), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.006;
    desk.add(pad);
    const deskScreens = opts.deskScreens || [];
    deskScreens.forEach((mat, i) => {
      const n = deskScreens.length;
      const sw = Math.min(0.62, (width - 0.3) / n - 0.06);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.62), mat);
      sc.rotation.x = -Math.PI / 2;
      sc.position.set((i - (n - 1) / 2) * (sw + 0.08), 0.01, -0.1);
      desk.add(sc);
    });
    const ups = opts.upright || [];
    ups.forEach((mat, i) => {
      const n = ups.length;
      const sw = Math.min(0.95, (width - 0.1) / n - 0.06);
      const sh = sw * 0.62;
      const x = (i - (n - 1) / 2) * (sw + 0.07);
      const frame = new THREE.Mesh(new RoundedBoxGeometry(sw + 0.06, sh + 0.06, 0.05, 2, 0.02), M.trim);
      frame.position.set(x, 1.28 + sh / 2, -0.28);
      frame.rotation.x = -0.14;
      frame.castShadow = true;
      g.add(frame);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
      sc.position.set(0, 0, 0.027);
      frame.add(sc);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), M.chrome);
      arm.position.set(x, 1.05, -0.3);
      g.add(arm);
    });
    return g;
  }

  // ---------------------------------------------------------------- chairs
  function makeChair(big) {
    const g = new THREE.Group();
    const s = big ? 1 : 0.82;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.38 * s, 0.1, 28), M.chrome);
    base.position.y = 0.05;
    g.add(base);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 16), M.steel);
    col.position.y = 0.3;
    g.add(col);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.8 * s, 0.17, 0.74 * s, 3, 0.07), big ? M.leatherHi : M.leather);
    seat.position.y = 0.55;
    seat.castShadow = true;
    g.add(seat);
    const shell = new THREE.Mesh(new RoundedBoxGeometry(0.86 * s, 0.1, 0.8 * s, 2, 0.04), M.trim);
    shell.position.y = 0.45;
    g.add(shell);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.78 * s, 1.1 * s, 0.16, 3, 0.07), big ? M.leatherHi : M.leather);
    back.position.set(0, 0.6 + 0.55 * s, 0.36 * s);
    back.rotation.x = 0.16;
    back.castShadow = true;
    g.add(back);
    const backShell = new THREE.Mesh(new RoundedBoxGeometry(0.84 * s, 1.18 * s, 0.1, 2, 0.04), M.trim);
    backShell.position.set(0, 0.6 + 0.55 * s, 0.36 * s + 0.1);
    backShell.rotation.x = 0.16;
    g.add(backShell);
    for (const sx of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.0 * s, 0.02), big ? amberMat : stripMat);
      edge.position.set(sx * 0.42 * s, 0.6 + 0.55 * s, 0.36 * s + 0.16);
      edge.rotation.x = 0.16;
      g.add(edge);
    }
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.46 * s, 0.24, 0.18, 3, 0.07), big ? M.leatherHi : M.leather);
    head.position.set(0, 0.6 + 1.2 * s, 0.36 * s + 0.11);
    head.rotation.x = 0.16;
    g.add(head);
    if (big) {
      for (const sx of [-1, 1]) {
        const arm = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.13, 0.7, 2, 0.04), M.trim);
        arm.position.set(sx * 0.5, 0.82, 0.02);
        arm.castShadow = true;
        g.add(arm);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.12), M.steel);
        post.position.set(sx * 0.5, 0.64, 0.2);
        g.add(post);
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.42), sx < 0 ? screen('wave', 'HELM', 64, 192) : screen('bars', 'SYS', 64, 192));
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(sx * 0.5, 0.89, -0.04);
        g.add(pad);
      }
    }
    return g;
  }

  // ---------------------------------------------------------------- the helm, forward
  const colliders = [];
  const col = (x, z, r) => colliders.push({ x, z, r });
  for (const sx of [-1, 1]) {
    const c = makeConsole(2.1, {
      deskScreens: [screen(sx < 0 ? 'radar' : 'orbit', sx < 0 ? 'HELM' : 'NAV', 256, 160), screen(sx < 0 ? 'wave' : 'map', sx < 0 ? 'THRUST' : 'COURSE', 256, 160)],
      upright: [screen(sx < 0 ? 'map' : 'radar', sx < 0 ? 'NAV PLOT' : 'SENSORS', 320, 200)],
    });
    c.position.set(sx * 2.25, 0, -9.3);
    c.rotation.y = sx * 0.14;
    scene.add(c);
    const ch = makeChair(false);
    ch.position.set(sx * 2.15, 0, -8.35);
    ch.rotation.y = sx * 0.14;
    scene.add(ch);
    col(sx * 1.75, -9.3, 0.55); col(sx * 2.75, -9.35, 0.55); col(sx * 2.15, -8.35, 0.4);
  }

  // ---------------------------------------------------------------- holo table and the hologram over it
  const holoMat = new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(1.6), wireframe: true, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
  const holoFill = new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(0.5), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false });
  const holoLine = new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(2.2), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const HOLO_N = holoMat.color.clone(), HOLO_LN = holoLine.color.clone();
  const holo = new THREE.Group();
  holo.position.set(0, 1.95, HOLO_Z);
  scene.add(holo);
  {
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.0, 0.86, 48), M.hull);
    tb.position.set(0, 0.43, HOLO_Z);
    tb.castShadow = tb.receiveShadow = true;
    scene.add(tb);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.3, 0.08, 48), M.trim);
    lip.position.set(0, 0.9, HOLO_Z);
    scene.add(lip);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.018, 8, 96), stripMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.945, HOLO_Z);
    scene.add(rim);
    const plate = new THREE.Mesh(new THREE.CircleGeometry(1.18, 48), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (g, w) => {
      g.fillStyle = '#04121a'; g.fillRect(0, 0, w, w);
      g.strokeStyle = 'rgba(92,225,255,0.55)';
      for (let r = 40; r < w / 2; r += 36) { g.beginPath(); g.arc(w / 2, w / 2, r, 0, Math.PI * 2); g.stroke(); }
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 40, w / 2 + Math.sin(a) * 40); g.lineTo(w / 2 + Math.cos(a) * (w / 2 - 6), w / 2 + Math.sin(a) * (w / 2 - 6)); g.stroke(); }
    }), color: new THREE.Color(1.4, 1.4, 1.4) }));
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(0, 0.942, HOLO_Z);
    scene.add(plate);
    // base trim ring and a ring of small lights at the foot
    const foot = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.03, 8, 64), amberMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, 0.05, HOLO_Z);
    scene.add(foot);
    col(0, HOLO_Z, 1.4);
    // the hologram: the planet as a wire globe with two orbits and the station on one of them
    const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 3), holoMat);
    holo.add(globe);
    holo.add(new THREE.Mesh(new THREE.SphereGeometry(0.58, 32, 16), holoFill));
    const orbitA = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.006, 6, 128), holoLine);
    orbitA.rotation.set(Math.PI / 2 + 0.5, 0.2, 0);
    holo.add(orbitA);
    const orbitB = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.004, 6, 128), holoLine);
    orbitB.rotation.set(Math.PI / 2 - 0.3, -0.4, 0);
    holo.add(orbitB);
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), holoLine);
    orbitA.add(marker);
    holo.userData = { globe, orbitA, orbitB, marker };
  }
  const holoCone = makeConeMaterial(0x5ce1ff, 0.1);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.9, 1.6, 48, 1, true), holoCone);
  cone.position.set(0, 0.95 + 0.8, HOLO_Z);
  scene.add(cone);
  const HOLO_CONE_N = holoCone.uniforms.uColor.value.clone();

  // ---------------------------------------------------------------- Reat as a hologram, front left of the dais: click to hear a line
  const reat = createHoloFigure({ url: './studio/hologram/reat.glb', height: 1.8, trim: M.trim, hull: M.hull, stripMat });
  reat.group.position.set(REAT.x, 0, REAT.z);
  reat.group.rotation.y = REAT.ry;
  scene.add(reat.group);
  col(REAT.x, REAT.z, 0.72);

  // ---------------------------------------------------------------- the experiments terminal: a console with a bottled star
  const lab = new THREE.Group();
  lab.position.set(LAB.x, 0, LAB.z);
  lab.rotation.y = LAB.ry;
  scene.add(lab);
  const starMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.7, 0.55) });
  const labStar = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), starMat);
  const labGlow = makeGlowSprite(new THREE.Color(1.0, 0.52, 0.16), 0.85);
  const labCoils = [];
  const labHit = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.4, 1.3), new THREE.MeshBasicMaterial({ visible: false }));
  {
    lab.add(makeConsole(1.5, { deskScreens: [screen('star', 'EXPERIMENTS'), screen('wave', 'CORE TEMP')], upright: [screen('star', 'EXPERIMENTS', 512, 320)] }));
    // the containment column beside the console
    const cx = 1.12;
    for (const [y, h, r0, r1, mat] of [[0.36, 0.72, 0.27, 0.31, M.hull], [0.75, 0.08, 0.29, 0.29, M.trim], [1.67, 0.1, 0.24, 0.29, M.trim], [1.76, 0.1, 0.12, 0.2, M.hull]]) {
      const m = add(new THREE.CylinderGeometry(r0, r1, h, 36), mat, cx, y, 0, 0, 0, 0, lab);
      m.castShadow = m.receiveShadow = true;
    }
    const tube = add(new THREE.CylinderGeometry(0.235, 0.235, 0.84, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xffd9b0, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }), cx, 1.2, 0, 0, 0, 0, lab);
    tube.renderOrder = 2;
    for (const y of [0.8, 1.61]) add(new THREE.TorusGeometry(0.245, 0.012, 8, 64), amberMat, cx, y, 0, Math.PI / 2, 0, 0, lab);
    const coilMat = new THREE.MeshStandardMaterial({ color: 0xc88a4a, metalness: 1, roughness: 0.25 });
    for (let i = 0; i < 2; i++) labCoils.push(add(new THREE.TorusGeometry(0.165 - i * 0.03, 0.008, 8, 48), coilMat, cx, 1.2, 0, 0, 0, 0, lab));
    labStar.position.set(cx, 1.2, 0);
    labGlow.position.copy(labStar.position);
    lab.add(labStar, labGlow);
    // a name plate along the front
    const sign = canvasTex(512, 64, (g, w, h) => {
      g.fillStyle = '#120a04'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffb35c'; g.font = '700 34px Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('E X P E R I M E N T S', w / 2, h / 2 + 2);
    });
    add(new THREE.PlaneGeometry(1.2, 0.15), new THREE.MeshBasicMaterial({ map: sign, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, 0.52, 0.335, 0, 0, 0, lab);
    labHit.position.set(0.3, 1.15, 0);
    lab.add(labHit);
    for (const k of [-0.5, 0.25, 1.1]) col(LAB.x + Math.cos(LAB.ry) * k, LAB.z - Math.sin(LAB.ry) * k, 0.5);
  }

  // ---------------------------------------------------------------- the command dais
  {
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(DAIS_R1, DAIS_R1, DAIS_H1, 72), M.dark);
    s1.position.set(0, DAIS_H1 / 2, DAIS_Z);
    s1.receiveShadow = true;
    scene.add(s1);
    const s2 = new THREE.Mesh(new THREE.CylinderGeometry(DAIS_R2, DAIS_R2, DAIS_H2, 72), M.floor);
    s2.position.set(0, DAIS_H2 / 2, DAIS_Z);
    s2.receiveShadow = true;
    scene.add(s2);
    for (const [r, y] of [[DAIS_R1, DAIS_H1], [DAIS_R2, DAIS_H2]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.02, 0.016, 6, 128), y === DAIS_H1 ? stripMat : amberMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, y + 0.004, DAIS_Z);
      scene.add(ring);
    }
    // a railing round the back half of the dais
    const railR = DAIS_R2 - 0.15;
    const rail = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.035, 8, 64, Math.PI * 0.9), M.chrome);
    rail.rotation.set(Math.PI / 2, 0, Math.PI * 0.05);
    rail.position.set(0, DAIS_H2 + 0.95, DAIS_Z);
    scene.add(rail);
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * 0.05 + (i / 6) * Math.PI * 0.9;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.95, 8), M.chrome);
      post.position.set(Math.cos(a) * railR, DAIS_H2 + 0.475, DAIS_Z + Math.sin(a) * railR);
      scene.add(post);
    }
    const glassRail = new THREE.Mesh(new THREE.CylinderGeometry(railR, railR, 0.8, 64, 1, true, -Math.PI * 0.45, Math.PI * 0.9), M.glass);
    glassRail.position.set(0, DAIS_H2 + 0.5, DAIS_Z);
    scene.add(glassRail);
  }
  const captain = makeChair(true);
  captain.position.set(0, DAIS_H2, DAIS_Z + 0.3);
  scene.add(captain);
  col(0, DAIS_Z + 0.35, 0.55);
  // the railing round the back of the dais: step up to the chair from the front
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * 0.05 + (i / 12) * Math.PI * 0.9;
    col(Math.cos(a) * (DAIS_R2 - 0.15), DAIS_Z + Math.sin(a) * (DAIS_R2 - 0.15), 0.12);
  }
  // two officer stations on the dais
  for (const sx of [-1, 1]) {
    const c = makeConsole(1.15, { deskScreens: [screen(sx < 0 ? 'log' : 'bars', sx < 0 ? 'OPS LOG' : 'TACTICAL', 256, 160)], upright: [screen(sx < 0 ? 'orbit' : 'radar', sx < 0 ? 'ORBIT' : 'THREAT', 256, 160)] });
    c.position.set(sx * 1.85, DAIS_H2, DAIS_Z - 1.2);
    c.rotation.y = -sx * 0.55;
    scene.add(c);
    col(sx * 1.85, DAIS_Z - 1.2, 0.6);
  }

  // ---------------------------------------------------------------- the red button on its pedestal
  const btnGrp = new THREE.Group();
  btnGrp.position.set(1.35, DAIS_H2, DAIS_Z + 0.85);
  btnGrp.rotation.y = -0.5;
  scene.add(btnGrp);
  const btnRedMat = new THREE.MeshStandardMaterial({ color: 0x8a0808, emissive: 0xff1010, emissiveIntensity: 0.5, metalness: 0.2, roughness: 0.25 });
  let btnCap, coverPivot;
  {
    const colm = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.92, 0.34, 2, 0.05), M.hull);
    colm.position.y = 0.46;
    colm.castShadow = true;
    btnGrp.add(colm);
    const top = new THREE.Group();
    top.position.y = 0.95;
    top.rotation.x = 0.45;
    btnGrp.add(top);
    const plateTex = canvasTex(256, 256, (g, w) => {
      g.fillStyle = '#141414'; g.fillRect(0, 0, w, w);
      g.save();
      g.beginPath(); g.rect(0, 0, w, w); g.rect(28, 28, w - 56, w - 56); g.clip('evenodd');
      g.fillStyle = '#e8b82a';
      for (let x = -w; x < w * 2; x += 36) { g.beginPath(); g.moveTo(x, w); g.lineTo(x + 18, w); g.lineTo(x + 18 + w, 0); g.lineTo(x + w, 0); g.fill(); }
      g.restore();
      g.fillStyle = '#1c1c1c'; g.fillRect(28, 28, w - 56, w - 56);
      g.fillStyle = '#e8b82a';
      g.font = '700 20px Consolas, monospace';
      g.textAlign = 'center';
      g.fillText('CONDITION RED', w / 2, w - 44);
    });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), [M.trim, M.trim, new THREE.MeshStandardMaterial({ map: plateTex, metalness: 0.3, roughness: 0.5 }), M.trim, M.trim, M.trim]);
    top.add(plate);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.05, 32), M.chrome);
    collar.position.y = 0.045;
    top.add(collar);
    btnCap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), btnRedMat);
    btnCap.scale.y = 0.65;
    btnCap.position.y = 0.07;
    top.add(btnCap);
    // a clear flip cover, hinged at the back
    coverPivot = new THREE.Group();
    coverPivot.position.set(0, 0.03, -0.17);
    top.add(coverPivot);
    const coverMat = new THREE.MeshStandardMaterial({ color: 0xffd0c0, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false });
    const cover = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.15, 0.32, 2, 0.03), coverMat);
    cover.position.set(0, 0.075, 0.17);
    coverPivot.add(cover);
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10), M.chrome);
    hinge.rotation.z = Math.PI / 2;
    coverPivot.add(hinge);
  }
  const btnGlow = makeGlowSprite(new THREE.Color(1, 0.12, 0.08), 0.9);
  btnGrp.add(btnGlow);
  btnGlow.position.set(0, 1.08, 0.06);
  const btnHit = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  btnHit.position.set(0, 1.0, 0);
  btnGrp.add(btnHit);
  col(1.35, DAIS_Z + 0.85, 0.3);
  // the lift rails: walk on to the platform only through its open front
  for (let k = -1.6; k <= 1.61; k += 0.4) { col(-1.62, pz + k, 0.1); col(1.62, pz + k, 0.1); col(k, pz + 1.62, 0.1); }

  // ---------------------------------------------------------------- side stations and wall displays
  const STATION_Z = [-3.6, 0.2, 4.0];
  const RIB_Z = [-5.5, -1.7, 2.1, 5.9, 9.7];
  const kinds = [['radar', 'SENSORS'], ['bars', 'SYSTEMS'], ['log', 'COMMS'], ['wave', 'REACTOR'], ['orbit', 'FLIGHT'], ['map', 'ASTRO']];
  let ki = 0;
  for (const sx of [-1, 1]) {
    for (const z of STATION_Z) {
      const [k1, l1] = kinds[ki++ % kinds.length];
      const [k2, l2] = kinds[(ki + 2) % kinds.length];
      const c = makeConsole(1.9, { deskScreens: [screen(k1, l1), screen(k2, l2)], upright: [screen(kinds[(ki + 4) % 6][0], kinds[(ki + 4) % 6][1], 256, 160), screen(kinds[(ki + 1) % 6][0], kinds[(ki + 1) % 6][1], 256, 160)] });
      c.position.set(sx * (W / 2 - 0.62), 0, z);
      c.rotation.y = -sx * Math.PI / 2;
      scene.add(c);
      col(sx * (W / 2 - 0.62), z - 0.6, 0.55); col(sx * (W / 2 - 0.62), z + 0.6, 0.55);
      // a big display on the wall above
      const [k3, l3] = kinds[(ki + 3) % kinds.length];
      const fr = add(new RoundedBoxGeometry(2.9, 1.7, 0.08, 2, 0.03), M.trim, sx * (W / 2 - 0.05), 4.45, z, 0, -sx * Math.PI / 2);
      fr.receiveShadow = true;
      add(new THREE.PlaneGeometry(2.76, 1.56), screen(k3, l3, 512, 288), sx * (W / 2 - 0.1), 4.45, z, 0, -sx * Math.PI / 2);
      add(new THREE.BoxGeometry(2.6, 0.03, 0.03), stripMat, sx * (W / 2 - 0.12), 3.52, z, 0, -sx * Math.PI / 2);
    }
    // structural ribs with a light each
    for (const z of RIB_Z) {
      const rib = add(new RoundedBoxGeometry(0.5, H, 0.42, 2, 0.06), M.trim, sx * (W / 2 - 0.2), H / 2, z);
      rib.castShadow = rib.receiveShadow = true;
      add(new THREE.BoxGeometry(0.04, 2.2, 0.12), whiteMat, sx * (W / 2 - 0.46), 6.4, z);
      add(new THREE.BoxGeometry(0.03, 0.5, 0.08), amberMat, sx * (W / 2 - 0.46), 0.6, z);
    }
    // a cyan light line low along the wall
    add(new THREE.BoxGeometry(0.03, 0.03, wallLen - 0.4), stripMat, sx * (W / 2 - 0.02), 0.22, (ZE + D / 2) / 2);
  }

  // ---------------------------------------------------------------- ceiling: spokes from a hub over the dais to the window
  {
    const hub = new THREE.Vector3(0, H - 0.15, DAIS_Z);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const spokes = new THREE.InstancedMesh(geo, M.trim, SEG + 1);
    const lights = new THREE.InstancedMesh(geo, whiteMat, SEG + 1);
    const mm = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i <= SEG; i++) {
      const p = arcPt(-A + dPhi * i, R - 0.3);
      p.y = H - 0.15;
      const len = p.distanceTo(hub) - 1.8;
      const dir = p.clone().sub(hub).normalize();
      const mid = hub.clone().addScaledVector(dir, 1.8 + len / 2);
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      mm.compose(mid, q, new THREE.Vector3(0.32, 0.3, len));
      spokes.setMatrixAt(i, mm);
      mm.compose(mid.clone().setY(H - 0.31), q, new THREE.Vector3(0.06, 0.02, len - 0.6));
      lights.setMatrixAt(i, mm);
    }
    scene.add(spokes, lights);
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.16, 12, 72), M.trim);
    hubRing.rotation.x = Math.PI / 2;
    hubRing.position.copy(hub);
    scene.add(hubRing);
    const hubGlow = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.03, 8, 96), whiteMat);
    hubGlow.rotation.x = Math.PI / 2;
    hubGlow.position.set(0, H - 0.3, DAIS_Z);
    scene.add(hubGlow);
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.3, 36), M.trim);
    emitter.position.set(0, H - 0.15, HOLO_Z);
    scene.add(emitter);
    const emitGlow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 36), stripMat);
    emitGlow.rotation.x = Math.PI / 2;
    emitGlow.position.set(0, H - 0.31, HOLO_Z);
    scene.add(emitGlow);
    // cross beams over the back of the room
    for (const z of [5.9, 9.7]) {
      const b = add(new THREE.BoxGeometry(W, 0.4, 0.5), M.trim, 0, H - 0.2, z);
      b.castShadow = true;
      add(new THREE.BoxGeometry(W - 1, 0.02, 0.06), whiteMat, 0, H - 0.41, z);
    }
  }

  // ---------------------------------------------------------------- floor inlays
  {
    const arcLine = (r, mat, w = 0.03) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, 96, 1, a0 + 0.02, Math.PI - 2 * a0 - 0.04), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.006;
      scene.add(ring);
    };
    arcLine(R - 1.55, stripMat);
    arcLine(R - 1.75, amberMat, 0.012);
    for (const sx of [-1, 1]) {
      add(new THREE.PlaneGeometry(0.05, pz - 1.8 - (DAIS_Z + DAIS_R1) - 0.2), stripMat, sx * 0.9, 0.006, (pz - 1.8 + DAIS_Z + DAIS_R1) / 2, -Math.PI / 2);
    }
    // a soft aisle from the dais to the holo table
    add(new THREE.PlaneGeometry(1.6, DAIS_Z - DAIS_R1 - HOLO_Z - 1.4), new THREE.MeshStandardMaterial({ color: 0x1a222c, metalness: 0.8, roughness: 0.25 }), 0, 0.004, (DAIS_Z - DAIS_R1 + HOLO_Z + 1.4) / 2, -Math.PI / 2);
  }

  // ---------------------------------------------------------------- window HUD
  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = 1024; hudCanvas.height = 384;
  const hudG = hudCanvas.getContext('2d');
  const hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.SRGBColorSpace;
  const hudMat = new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.3) });
  {
    const hudPane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.1), hudMat);
    hudPane.position.set(0, 4.3, -(R - 0.6));
    hudPane.renderOrder = 3;
    scene.add(hudPane);
  }
  function drawHud(t, red, flash) {
    const g = hudG, w = 1024, h = 384;
    g.clearRect(0, 0, w, h);
    const c = nova ? 'rgba(255,170,90,0.95)' : red ? 'rgba(255,60,60,0.95)' : 'rgba(120,225,255,0.75)';
    const cd = nova ? 'rgba(255,150,70,0.45)' : red ? 'rgba(255,60,60,0.45)' : 'rgba(120,225,255,0.35)';
    g.strokeStyle = c;
    g.lineWidth = 3;
    const br = 34;
    for (const [x, y, dx, dy] of [[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]]) {
      g.beginPath(); g.moveTo(x, y + dy * br); g.lineTo(x, y); g.lineTo(x + dx * br, y); g.stroke();
    }
    g.lineWidth = 2;
    g.strokeStyle = cd;
    // horizon ladder
    g.beginPath(); g.moveTo(140, h / 2); g.lineTo(w / 2 - 60, h / 2); g.moveTo(w / 2 + 60, h / 2); g.lineTo(w - 140, h / 2); g.stroke();
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      const y = h / 2 + i * 42;
      g.beginPath(); g.moveTo(w / 2 - 110, y); g.lineTo(w / 2 - 70, y); g.moveTo(w / 2 + 70, y); g.lineTo(w / 2 + 110, y); g.stroke();
    }
    // heading tape along the top
    g.font = '18px Consolas, monospace';
    g.textAlign = 'center';
    g.fillStyle = cd;
    const hd = (t * 2.2) % 360;
    for (let k = -6; k <= 6; k++) {
      const v = Math.round(hd / 10) * 10 + k * 10;
      const x = w / 2 + (v - hd) * 7;
      g.fillRect(x, 30, 2, v % 30 === 0 ? 16 : 8);
      if (v % 30 === 0) g.fillText(String((v + 360) % 360).padStart(3, '0'), x, 66);
    }
    // reticle
    g.strokeStyle = c;
    g.beginPath(); g.arc(w / 2, h / 2, 26, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(w / 2 - 44, h / 2); g.lineTo(w / 2 - 30, h / 2); g.moveTo(w / 2 + 30, h / 2); g.lineTo(w / 2 + 44, h / 2); g.moveTo(w / 2, h / 2 + 30); g.lineTo(w / 2, h / 2 + 44); g.stroke();
    g.font = '20px Consolas, monospace';
    g.fillStyle = c;
    g.textAlign = 'left';
    g.fillText('FORWARD VIEW // LOW ORBIT', 30, h - 30);
    g.textAlign = 'right';
    g.fillText(`ALT ${(418.4 + Math.sin(t * 0.3) * 0.3).toFixed(1)} KM  VEL 7.66 KM/S`, w - 30, h - 30);
    if (nova) {
      g.textAlign = 'center';
      g.font = '700 74px Consolas, monospace';
      g.fillStyle = flash ? 'rgba(255,170,90,1)' : 'rgba(255,150,70,0.45)';
      g.fillText(nova.label, w / 2, h / 2 - 76);
      g.font = '24px Consolas, monospace';
      g.fillText(nova.note, w / 2, h / 2 + 100);
    } else if (red) {
      g.textAlign = 'center';
      g.font = '700 92px Consolas, monospace';
      g.fillStyle = flash ? 'rgba(255,50,50,1)' : 'rgba(255,50,50,0.4)';
      g.fillText('RED ALERT', w / 2, h / 2 - 70);
      g.font = '22px Consolas, monospace';
      g.fillStyle = c;
      g.fillText('ALL HANDS TO STATIONS', w / 2, h / 2 + 96);
    }
    hudTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- red alert beacons, dark until needed
  const beacons = [];
  {
    const spots = [];
    for (const sx of [-1, 1]) for (const z of [-1.7, 5.9]) spots.push({ p: new THREE.Vector3(sx * (W / 2 - 0.5), 7.6, z), face: new THREE.Vector3(-sx, 0, 0) });
    for (const phi of [-A + dPhi, A - dPhi]) { const p = arcPt(phi, R - 0.6); p.y = 7.95; spots.push({ p, face: arcPt(phi).normalize().negate() }); }
    const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.02, 0.02) });
    beacons.lensMat = lensMat;
    for (const { p } of spots) {
      const house = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 20), M.trim);
      house.position.copy(p).setY(p.y - 0.06);
      scene.add(house);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
      lens.rotation.x = Math.PI;
      lens.position.copy(p).setY(p.y - 0.11);
      scene.add(lens);
      const glow = makeGlowSprite(new THREE.Color(1, 0.08, 0.05), 1.8);
      glow.position.copy(p).setY(p.y - 0.2);
      glow.material.opacity = 0;
      scene.add(glow);
      const pivot = new THREE.Group();
      pivot.position.copy(p).setY(p.y - 0.18);
      const beamMat = makeConeMaterial(0xff2020, 0);
      const bg = new THREE.CylinderGeometry(0.08, 1.3, 6, 24, 1, true);
      bg.translate(0, -3, 0);
      const beam = new THREE.Mesh(bg, beamMat);
      beam.rotation.z = Math.PI / 2 - 0.35;
      pivot.add(beam);
      scene.add(pivot);
      beacons.push({ glow, pivot, beamMat, phase: rnd() * Math.PI * 2 });
    }
  }

  // ---------------------------------------------------------------- dust in the sunlight
  const dustN = 260;
  const dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dp[i * 3] = (rnd() - 0.5) * 16;
    dp[i * 3 + 1] = 0.5 + rnd() * 6.5;
    dp[i * 3 + 2] = -10 + rnd() * 14;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dot(), color: 0xffe2b8, size: 0.035, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // ---------------------------------------------------------------- light
  const hemi = new THREE.HemisphereLight(0x8aa4c8, 0x0c0a08, 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffeedd, 2.4);
  sun.position.copy(SUN_DIR).multiplyScalar(30).add(new THREE.Vector3(0, 6, -4));
  sun.target.position.set(0, 0, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  const sc = sun.shadow.camera;
  sc.left = -17; sc.right = 17; sc.top = 17; sc.bottom = -17; sc.near = 1; sc.far = 70;
  scene.add(sun, sun.target);
  const key = new THREE.SpotLight(0xe6eeff, 150, 22, 0.75, 0.6, 1.5);
  key.position.set(0, H - 0.4, DAIS_Z + 1.5);
  key.target.position.set(0, 0, DAIS_Z - 1);
  scene.add(key, key.target);
  const holoLight = new THREE.PointLight(0x5ce1ff, 9, 7, 1.6);
  holoLight.position.set(0, 2.0, HOLO_Z);
  scene.add(holoLight);
  const helmFill = new THREE.SpotLight(0xbcd6ff, 70, 18, 0.7, 0.7, 1.6);
  helmFill.position.set(0, H - 0.5, -5.5);
  helmFill.target.position.set(0, 0, -9.5);
  scene.add(helmFill, helmFill.target);
  const reds = [new THREE.PointLight(0xff1a10, 0, 20, 1.5), new THREE.PointLight(0xff1a10, 0, 20, 1.5)];
  reds[0].position.set(-6, 6.5, -1);
  reds[1].position.set(6, 6.5, 4);
  scene.add(...reds);
  const BASE = { hemi: hemi.intensity, sun: sun.intensity, key: key.intensity, holo: holoLight.intensity, helm: helmFill.intensity };

  // ---------------------------------------------------------------- walking
  const daisTop = new THREE.Mesh(new THREE.CircleGeometry(DAIS_R1, 48), new THREE.MeshBasicMaterial({ visible: false }));
  daisTop.rotation.x = -Math.PI / 2;
  daisTop.position.set(0, DAIS_H2, DAIS_Z);
  scene.add(daisTop);
  const walk = {
    eye: EYE,
    hits: [btnHit, reat.hit, labHit, floor, daisTop],
    lab: labHit,
    button: btnHit,
    holo: reat.hit,
    floorY(x, z) {
      const d = Math.hypot(x, z - DAIS_Z);
      return d < DAIS_R2 ? DAIS_H2 : d < DAIS_R1 ? DAIS_H1 : 0;
    },
    collide(nx, nz) {
      for (let pass = 0; pass < 2; pass++) {
        for (const c of colliders) {
          const dx = nx - c.x, dz = nz - c.z;
          const d = Math.hypot(dx, dz);
          const min = c.r + 0.3;
          if (d < min && d > 1e-4) { nx = c.x + (dx / d) * min; nz = c.z + (dz / d) * min; }
        }
      }
      const lim = W / 2 - 0.55;
      nx = Math.max(-lim, Math.min(lim, nx));
      nz = Math.min(pz - 0.2, nz);
      nz = Math.min(nz, pz + 1.1);
      if (nz < 0) {
        const d = Math.hypot(nx, nz);
        const max = R - 1.35;
        if (d > max) { nx *= max / d; nz *= max / d; }
      }
      return [nx, nz];
    },
    start: { x: -2.2, z: 7.2, yaw: Math.PI, pitch: -0.05 },
  };

  // ---------------------------------------------------------------- state and update
  let alertTarget = 0;
  let alertA = 0;
  let alertT = 0;
  let screenIdx = 0;
  let hudT = 0;
  let pressT = 0;
  const tmpC = new THREE.Color();
  drawHud(0, false, false);

  return {
    key: 'command', scene, lift, pz, still: false, walk,
    get alerting() { return alertTarget > 0; },
    reat,
    sky, planet,
    // standing in front of the experiments terminal; the card takes the right side (or the bottom on phones)
    labPose(narrow) {
      const at = (x, y, z) => lab.localToWorld(new THREE.Vector3(x, y, z));
      lab.updateMatrixWorld();
      return narrow
        ? { pos: at(0.35, 2.0, 3.6), look: at(0.35, 0.35, 0), fov: 58 }
        : { pos: at(0.75, 1.78, 2.75), look: at(1.15, 1.2, 0), fov: 50 };
    },
    // the supernova takes over the room: power 1..0, light and heat falling in from the star.
    // null hands everything back; update() rewrites all of it from BASE anyway.
    setNova(s) {
      const was = nova;
      nova = s;
      if (!s && was) {
        sky.mat.uniforms.uSunGain.value = 1;
        glassMats.visible = true;
        planet.group.visible = true;
        sun.color.set(0xffeedd);
        hemi.color.set(0x8aa4c8);
        for (const q of screens) { q.mat.color.setScalar(1.35); drawScreen(q, 0, false, false); }
        padMat.emissiveIntensity = 1.1;
        hudMat.opacity = 1;
        drawHud(0, false, false);
      }
    },
    glass: glassMats,
    panes,
    setAlert(on) {
      alertTarget = on ? 1 : 0;
      if (on) { alertT = 0; pressT = 1; }
      // redraw everything at once so no screen lags behind
      for (const s of screens) drawScreen(s, performance.now() / 1000, on, true);
      drawHud(performance.now() / 1000, on, true);
    },
    view(aspect, narrow) {
      if (narrow) return { pos: new THREE.Vector3(0, 3.6, 8.4), look: new THREE.Vector3(0, 2.4, -10), fov: 70 };
      // the card sits on the right: look past the captain's chair, a little left of the middle
      return { pos: new THREE.Vector3(-2.6, 3.35, 8.0), look: new THREE.Vector3(1.4, 2.35, -10), fov: 56 };
    },
    update(t, dt) {
      alertA += (alertTarget - alertA) * Math.min(1, dt * (alertTarget ? 6 : 2));
      if (alertTarget) alertT += dt;
      pressT = Math.max(0, pressT - dt * 3);
      // one slow pulse a little under one per second; steady when motion is reduced
      const pulse = reduced ? 1 : 0.5 + 0.5 * Math.cos(alertT * Math.PI * 2 * 0.8);
      const flash = reduced ? true : pulse > 0.5;
      const red = alertA > 0.5;

      sky.mat.uniforms.uTime.value = t;
      planet.planetMat.uniforms.uTime.value = t;
      if (planet.auroraMat.uniforms.uTime) planet.auroraMat.uniforms.uTime.value = t;
      planet.group.rotation.y = 0.6 + t * 0.004;

      // lights: the room dims and the red takes over
      const dim = 1 - 0.78 * alertA;
      hemi.intensity = BASE.hemi * (1 - 0.6 * alertA);
      sun.intensity = BASE.sun * (1 - 0.35 * alertA);
      key.intensity = BASE.key * dim;
      helmFill.intensity = BASE.helm * dim;
      holoLight.intensity = BASE.holo * (1 - 0.3 * alertA);
      holoLight.color.copy(CYAN).lerp(RED, alertA);
      for (const r of reds) r.intensity = alertA * (reduced ? 22 : 8 + 30 * pulse);
      stripMat.color.copy(STRIP_N).lerp(tmpC.copy(RED).multiplyScalar(1.2 + 2.4 * pulse), alertA);
      amberMat.color.copy(AMBER_N).lerp(tmpC.copy(RED).multiplyScalar(0.6 + 1.6 * pulse), alertA);
      whiteMat.color.copy(WHITE_N).multiplyScalar(1 - 0.85 * alertA);
      beacons.lensMat.color.setRGB(0.25 + alertA * (1.2 + 2.6 * pulse), 0.02 + alertA * 0.1, 0.02);
      for (const b of beacons) {
        b.pivot.rotation.y = reduced ? b.phase : t * 3.2 + b.phase;
        b.beamMat.uniforms.uStrength.value = alertA * 0.2;
        b.beamMat.uniforms.uTime.value = t;
        b.glow.material.opacity = alertA * (0.55 + 0.45 * pulse);
      }

      // the hologram turns and goes red too
      const hu = holo.userData;
      hu.globe.rotation.y = t * 0.25;
      hu.orbitA.rotation.z = t * 0.5;
      hu.orbitB.rotation.z = -t * 0.3;
      hu.marker.position.set(0.92, 0, 0);
      holo.position.y = 1.95 + Math.sin(t * 0.8) * 0.03;
      holoMat.color.copy(HOLO_N).lerp(tmpC.copy(RED).multiplyScalar(1.8), alertA);
      holoLine.color.copy(HOLO_LN).lerp(tmpC.copy(RED).multiplyScalar(2.4), alertA);
      holoFill.color.copy(CYAN).multiplyScalar(0.5).lerp(tmpC.copy(RED).multiplyScalar(0.5), alertA);
      holoCone.uniforms.uColor.value.copy(HOLO_CONE_N).lerp(RED, alertA);
      holoCone.uniforms.uTime.value = t;
      reat.update(t, dt, alertA, reduced);

      // the button: the cover flips up while the alert runs, the cap glows
      coverPivot.rotation.x += ((alertTarget ? -1.9 : 0) - coverPivot.rotation.x) * Math.min(1, dt * 6);
      btnCap.position.y = 0.07 - pressT * 0.03;
      btnRedMat.emissiveIntensity = 0.45 + (alertTarget ? 1.6 * pulse + 0.6 : 0.25 * (0.5 + 0.5 * Math.sin(t * 2)));
      btnGlow.material.opacity = 0.35 + alertA * 0.6 * pulse;

      // screens: a few per frame
      const n = Math.min(screens.length, 5);
      for (let i = 0; i < n; i++) {
        drawScreen(screens[screenIdx], t, red, flash);
        screenIdx = (screenIdx + 1) % screens.length;
      }
      hudT -= dt;
      if (hudT <= 0) { hudT = 0.12; drawHud(t, red, flash); }
      dust.rotation.y = Math.sin(t * 0.03) * 0.05;

      // the bottled star
      const lp = reduced ? 1 : 1 + 0.06 * Math.sin(t * 5.1) + 0.04 * Math.sin(t * 8.3);
      labStar.scale.setScalar(lp);
      labGlow.material.opacity = 0.75 * lp;
      labCoils[0].rotation.set(t * 0.9, t * 0.5, 0);
      labCoils[1].rotation.set(-t * 0.6, 1.2 + t * 1.1, 0.4);

      if (nova) {
        const p = nova.power;
        hemi.intensity = BASE.hemi * (0.25 + 0.75 * p) + nova.fire * 1.1;
        hemi.color.set(0x8aa4c8).lerp(tmpC.set(0xff8a4a), Math.min(1, nova.fire * 1.5));
        key.intensity = BASE.key * p;
        helmFill.intensity = BASE.helm * p;
        holoLight.intensity = BASE.holo * p;
        sun.color.copy(nova.sunColor);
        sun.intensity = nova.sun;
        whiteMat.color.multiplyScalar(p);
        stripMat.color.multiplyScalar(0.15 + 0.85 * p);
        amberMat.color.multiplyScalar(0.3 + 0.7 * p);
        holoMat.color.multiplyScalar(p); holoLine.color.multiplyScalar(p); holoFill.color.multiplyScalar(p);
        for (const q of screens) q.mat.color.setScalar(1.35 * (0.12 + 0.88 * p));
        padMat.emissiveIntensity = 1.1 * p;
        hudMat.opacity = p;
        sky.mat.uniforms.uSunGain.value = nova.skySun;
      }
    },
  };
}
