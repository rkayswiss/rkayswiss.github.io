import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeGlowSprite } from './station.js';
import { seeded, canvasTex, makeWallTexture, makeConeMaterial } from './hangar.js';
import { buildGate, drawGlyph, GLYPHS, R_OUT } from './stargate.js';
import { buildBridge } from './bridge.js';

// ---------------------------------------------------------------------------
// The decks above Hangar 03. The lift platform in the hangar climbs, the view
// flashes over, and the camera arrives on the lift of one of these rooms. Each
// deck is its own small scene, built the first time someone goes there.
// ---------------------------------------------------------------------------

export const DECKS = [
  { key: 'media', num: '01', code: 'DECK 01 // MEDIA BAY', title: 'Media Bay', building: false },
  { key: 'party', num: '02', code: 'DECK 02 // PARTY DECK', title: 'Party Deck', building: false },
  { key: 'quarters', num: '03', code: 'DECK 03 // LIVING QUARTERS', title: 'Living Quarters', building: true },
  { key: 'command', num: '04', code: 'DECK 04 // COMMAND DECK', title: 'Command Deck', building: false },
  { key: 'gate', num: '05', code: 'DECK 05 // GATE ROOM', title: 'Gate Room', building: false },
];
export const deckLevel = (key) => (key === 'hangar' ? 0 : DECKS.findIndex((d) => d.key === key) + 1);

const AMBER = new THREE.Color(0xff9a3c);
const CYAN = new THREE.Color(0x5ce1ff);
const LIFT_S = 3.4;
const DROP = 4.5; // how far below the floor the lift starts when it comes up
const CLIMB = 3.0; // how far above the floor it starts when it comes down

const smoother = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// a soft round dot, so point sprites read as specks of light and not as squares
let dotTex = null;
function dot() {
  if (!dotTex) {
    dotTex = canvasTex(64, 64, (g, w) => {
      const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.8)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, w);
    });
  }
  return dotTex;
}

// yellow and black diagonal stripes, for tape and frames
function hazardTex(w = 512, h = 64, yellow = '#e8b82a') {
  const tex = canvasTex(w, h, (g) => {
    g.fillStyle = '#141414';
    g.fillRect(0, 0, w, h);
    g.fillStyle = yellow;
    for (let x = -h; x < w + h; x += h * 1.2) {
      g.beginPath();
      g.moveTo(x, h); g.lineTo(x + h * 0.6, h); g.lineTo(x + h * 1.2, 0); g.lineTo(x + h * 0.6, 0);
      g.fill();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// A room open toward +z with a lift pit in the floor near the front wall.
// Floor around the pit, walls, ceiling and a short shaft below the pit.
function buildShell(scene, o) {
  const { w, d, h, wallMat, floorMat, ceilMat, shaftMat } = o;
  const pz = d / 2 - 2.4;
  const half = LIFT_S / 2 + 0.05;
  // floor in four pieces so the pit stays open
  const fl = (x0, x1, z0, z1) => {
    if (x1 - x0 <= 0 || z1 - z0 <= 0) return;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floorMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    m.receiveShadow = true;
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0) + x0) / 4, (uv.getY(i) * (z1 - z0) + z0) / 4);
    scene.add(m);
  };
  fl(-w / 2, w / 2, -d / 2, pz - half);
  fl(-w / 2, w / 2, pz + half, d / 2);
  fl(-w / 2, -half, pz - half, pz + half);
  fl(half, w / 2, pz - half, pz + half);
  const walls = [
    [w, h, [0, h / 2, -d / 2], [0, 0, 0]],
    [w, h, [0, h / 2, d / 2], [0, Math.PI, 0]],
    [d, h, [-w / 2, h / 2, 0], [0, Math.PI / 2, 0]],
    [d, h, [w / 2, h / 2, 0], [0, -Math.PI / 2, 0]],
  ];
  for (const [pw, ph, p, r] of walls) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), wallMat);
    m.position.set(...p);
    m.rotation.set(...r);
    m.receiveShadow = true;
    scene.add(m);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = h;
  scene.add(ceil);
  buildPit(scene, pz, shaftMat);
  return pz;
}

// the shaft under the lift pit, its marker lights and the hazard frame round it
function buildPit(scene, pz, shaftMat) {
  const half = LIFT_S / 2 + 0.05;
  // shaft under the pit with a few amber marker lights
  const sh = DROP + 1.5;
  for (const [x, z, ry] of [[0, pz - half, 0], [0, pz + half, Math.PI], [-half, pz, Math.PI / 2], [half, pz, -Math.PI / 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, sh), shaftMat);
    m.position.set(x, -sh / 2, z);
    m.rotation.y = ry;
    scene.add(m);
  }
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), shaftMat);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.set(0, -sh, pz);
  scene.add(bottom);
  const markMat = new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(2.2) });
  for (let y = -0.6; y > -sh; y -= 1.2) {
    for (const s of [-1, 1]) {
      const mk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.5), markMat);
      mk.position.set(s * (half - 0.03), y, pz);
      scene.add(mk);
    }
  }
  // hazard frame around the pit
  const ht = hazardTex();
  ht.repeat.set(6, 1);
  const frameMat = new THREE.MeshStandardMaterial({ map: ht, metalness: 0.3, roughness: 0.6 });
  for (const [x, z, sx, sz] of [[0, pz - half - 0.18, half * 2 + 0.72, 0.36], [0, pz + half + 0.18, half * 2 + 0.72, 0.36], [-half - 0.18, pz, 0.36, half * 2], [half + 0.18, pz, 0.36, half * 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), frameMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(sx, sz, 1);
    m.position.set(x, 0.005, z);
    scene.add(m);
  }
}

// the lift deck itself, the same model as in the hangar but open toward the room (-z)
function buildLift(scene, pz, mats) {
  const S = LIFT_S;
  const grp = new THREE.Group();
  grp.position.set(0, 0, pz);
  scene.add(grp);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(S, 0.3, S), mats.steel);
  slab.position.y = 0.15 - 0.3;
  grp.add(slab);
  const stripMat = new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(2.4) });
  for (const [x, z, sx, sz] of [[0, S / 2, S, 0.06], [0, -S / 2, S, 0.06], [S / 2, 0, 0.06, S], [-S / 2, 0, 0.06, S]]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.05, sz), stripMat);
    st.position.set(x, 0.01, z);
    grp.add(st);
  }
  const railMat = new THREE.MeshStandardMaterial({ color: 0xd8a032, metalness: 0.5, roughness: 0.45 });
  const r = S / 2 - 0.08;
  const postGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8);
  for (const k of [-1, -0.33, 0.33, 1]) {
    for (const [x, z] of [[k * r, r], [-r, k * r], [r, k * r]]) {
      const pm = new THREE.Mesh(postGeo, railMat);
      pm.position.set(x, 0.55, z);
      grp.add(pm);
    }
  }
  for (const [x, z, ry] of [[0, r, 0], [-r, 0, Math.PI / 2], [r, 0, Math.PI / 2]]) {
    for (const y of [1.1, 0.58]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2 * r, 8), railMat);
      rail.rotation.z = Math.PI / 2;
      rail.rotation.y = ry;
      rail.position.set(x, y, z);
      grp.add(rail);
    }
  }
  return { grp, stripMat };
}

function baseMaterials(tint, floorTint) {
  const wallMap = makeWallTexture();
  wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping;
  wallMap.repeat.set(3, 1.4);
  const floorMap = makeWallTexture();
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping;
  return {
    wall: new THREE.MeshStandardMaterial({ color: tint, map: wallMap, metalness: 0.5, roughness: 0.6 }),
    floor: new THREE.MeshStandardMaterial({ color: floorTint, map: floorMap, metalness: 0.55, roughness: 0.45 }),
    ceil: new THREE.MeshStandardMaterial({ color: 0x15191f, metalness: 0.6, roughness: 0.55 }),
    shaft: new THREE.MeshStandardMaterial({ color: 0x20262e, metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3a424c, metalness: 0.8, roughness: 0.35 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c2128, metalness: 0.7, roughness: 0.45 }),
  };
}

function newScene(env, fogColor, fogDensity) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020306);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);
  scene.environment = env;
  scene.environmentIntensity = 0.3;
  return scene;
}

// ---- DECK 01: Media Bay, a projector throwing the live pieces onto a wide screen ----
const SCREEN = { w: 10.5, h: 4.5, y: 4.3 };
function buildMedia(env) {
  const W = 18, D = 22, H = 8.5;
  const scene = newScene(env, 0x070a10, 0.014);
  const m = baseMaterials(0x4a5462, 0x3a4048);
  const pz = buildShell(scene, { w: W, d: D, h: H, wallMat: m.wall, floorMat: m.floor, ceilMat: m.ceil, shaftMat: m.shaft });
  const lift = buildLift(scene, pz, m);
  const sz = -D / 2 + 0.3;

  // screen: a dark matte panel in a heavy bezel; the live page sits over it in HTML
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(SCREEN.w + 0.6, SCREEN.h + 0.6, 0.3), m.dark);
  bezel.position.set(0, SCREEN.y, sz - 0.1);
  scene.add(bezel);
  const screenMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x0b1824) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat);
  screen.position.set(0, SCREEN.y, sz + 0.06);
  scene.add(screen);
  const edgeMat = new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(1.6) });
  for (const [x, y, sx, sy] of [[0, SCREEN.h / 2 + 0.12, SCREEN.w + 0.3, 0.04], [0, -SCREEN.h / 2 - 0.12, SCREEN.w + 0.3, 0.04], [SCREEN.w / 2 + 0.12, 0, 0.04, SCREEN.h + 0.3], [-SCREEN.w / 2 - 0.12, 0, 0.04, SCREEN.h + 0.3]]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.04), edgeMat);
    e.position.set(x, SCREEN.y + y, sz + 0.08);
    scene.add(e);
  }
  // acoustic panels along the side walls
  const panelGeo = new THREE.BoxGeometry(0.2, 2.4, 1.7);
  const panels = new THREE.InstancedMesh(panelGeo, new THREE.MeshStandardMaterial({ color: 0x1e2633, roughness: 0.9, metalness: 0.1 }), 16);
  {
    const mm = new THREE.Matrix4();
    let k = 0;
    for (const s of [-1, 1]) for (let j = 0; j < 8; j++) {
      mm.makeTranslation(s * (W / 2 - 0.12), 3.0 + (j % 2) * 0.35, -D / 2 + 2 + j * 2.3);
      panels.setMatrixAt(k++, mm);
    }
  }
  scene.add(panels);
  // two rows of lounge seats
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.75, metalness: 0.15 });
  const seatGeo = new THREE.BoxGeometry(1.3, 0.45, 1.0);
  const backGeo = new THREE.BoxGeometry(1.3, 0.75, 0.22);
  for (const [z, n] of [[-1.0, 5], [2.0, 6]]) {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.6;
      const seat = new THREE.Mesh(seatGeo, seatMat);
      seat.position.set(x, 0.38, z);
      scene.add(seat);
      const back = new THREE.Mesh(backGeo, seatMat);
      back.position.set(x, 0.85, z + 0.46);
      back.rotation.x = -0.18;
      scene.add(back);
    }
  }
  // aisle lights
  const aisleMat = new THREE.MeshBasicMaterial({ color: AMBER.clone().multiplyScalar(1.8) });
  for (let z = -D / 2 + 2; z < pz - 2; z += 1.6) {
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.08), aisleMat);
      a.position.set(s * 6.2, 0.02, z);
      scene.add(a);
    }
  }
  // projector on a ceiling mount behind the seats
  const lens = new THREE.Vector3(0, H - 1.25, 4.6);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 1.1), m.dark);
  body.position.set(lens.x, lens.y, lens.z + 0.55);
  scene.add(body);
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, H - lens.y - 0.3, 8), m.steel);
  mount.position.set(lens.x, (H + lens.y + 0.3) / 2, lens.z + 0.55);
  scene.add(mount);
  const lensMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 24), new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(2.6) }));
  lensMesh.rotation.x = Math.PI / 2;
  lensMesh.position.copy(lens);
  scene.add(lensMesh);
  const lensGlow = makeGlowSprite(CYAN.clone(), 1.6);
  lensGlow.position.copy(lens).add(new THREE.Vector3(0, 0, -0.15));
  scene.add(lensGlow);
  // the beam: a pyramid from the lens to the four screen corners
  const beamMat = makeConeMaterial(0x8fdcff, 0.09);
  {
    const c = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => new THREE.Vector3(x * SCREEN.w / 2, SCREEN.y + y * SCREEN.h / 2, sz + 0.07));
    const pos = [];
    const uv = [];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4];
      pos.push(lens.x, lens.y, lens.z - 0.12, a.x, a.y, a.z, b.x, b.y, b.z);
      uv.push(0.5, 1, 0, 0, 1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, beamMat));
  }
  // dust drifting through the beam
  const dustN = 320;
  const dp = new Float32Array(dustN * 3);
  const rnd = seeded(77);
  for (let i = 0; i < dustN; i++) {
    const k = rnd();
    dp[i * 3] = (rnd() - 0.5) * SCREEN.w * k * 0.9;
    dp[i * 3 + 1] = lens.y + (SCREEN.y - lens.y) * k + (rnd() - 0.5) * SCREEN.h * k * 0.9;
    dp[i * 3 + 2] = lens.z + (sz - lens.z) * k;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dot(), color: 0x9fdcff, size: 0.06, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  scene.add(new THREE.HemisphereLight(0x6f86a6, 0x100c08, 0.4));
  const house = new THREE.SpotLight(0xffd9b0, 120, 26, 0.8, 0.7, 1.6);
  house.position.set(0, H - 0.4, 3);
  house.target.position.set(0, 0, 0);
  scene.add(house, house.target);
  const spill = new THREE.PointLight(0x7fd0ff, 0, 18, 1.6);
  spill.position.set(0, SCREEN.y, sz + 3.5);
  scene.add(spill);

  let live = 0;
  return {
    key: 'media', scene, lift, pz, still: true,
    screenCorners: [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => new THREE.Vector3(x * SCREEN.w / 2, SCREEN.y + y * SCREEN.h / 2, sz + 0.06)),
    view(aspect, narrow) {
      const fov = narrow ? 62 : 40;
      const tn = Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const fw = narrow ? 0.9 : 0.8;
      const fh = narrow ? 0.46 : 0.6;
      let dist = Math.max((SCREEN.w / 2) / (fw * tn * aspect), (SCREEN.h / 2) / (fh * tn));
      dist = Math.min(dist, pz + 1.2 - sz);
      // lift the picture a little above the middle so the bar fits below it
      const off = (narrow ? 0.3 : 0.12) * dist * tn;
      const y = SCREEN.y - off;
      return { pos: new THREE.Vector3(0, y, sz + dist), look: new THREE.Vector3(0, y, sz), fov };
    },
    setLive(on) { live = on ? 1 : 0; },
    update(t, dt) {
      beamMat.uniforms.uTime.value = t;
      // the screen and the room pick up a soft flickering light while a piece plays
      const target = live ? 14 + Math.sin(t * 7.3) * 2.5 + Math.sin(t * 13.1) * 1.5 : 0;
      spill.intensity += (target - spill.intensity) * Math.min(1, dt * 4);
      beamMat.uniforms.uStrength.value = 0.05 + 0.05 * live;
      dust.rotation.z = Math.sin(t * 0.05) * 0.01;
    },
  };
}

// ---- DECK 02: Party Deck, lights, a mirror ball and the music on Spotify ----
function buildParty(env) {
  const W = 20, D = 22, H = 8.5;
  const scene = newScene(env, 0x0b0612, 0.02);
  const m = baseMaterials(0x2a2436, 0x15141c);
  m.floor.metalness = 0.7;
  m.floor.roughness = 0.25;
  const pz = buildShell(scene, { w: W, d: D, h: H, wallMat: m.wall, floorMat: m.floor, ceilMat: m.ceil, shaftMat: m.shaft });
  const lift = buildLift(scene, pz, m);
  const FZ = -2.5;

  // dance floor of glowing tiles
  const N = 7;
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1.12, 0.08, 1.12), new THREE.MeshBasicMaterial({ color: 0xffffff }), N * N);
  {
    const mm = new THREE.Matrix4();
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      mm.makeTranslation((i - (N - 1) / 2) * 1.2, 0.04, FZ + (j - (N - 1) / 2) * 1.2);
      tiles.setMatrixAt(i * N + j, mm);
      tiles.setColorAt(i * N + j, new THREE.Color(0x000000));
    }
  }
  scene.add(tiles);
  const tileCol = new THREE.Color();

  // mirror ball and the specks it throws around the room
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 3), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1, roughness: 0.12, flatShading: true, envMapIntensity: 2.4 }));
  ball.position.set(0, 6.0, FZ);
  scene.add(ball);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, H - 6.85, 6), m.steel);
  rod.position.set(0, (H + 6.85) / 2, FZ);
  scene.add(rod);
  const specks = new THREE.Group();
  specks.position.copy(ball.position);
  {
    const n = 520;
    const p = new Float32Array(n * 3);
    const c = new Float32Array(n * 3);
    const rnd = seeded(9);
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const dist = 6 + rnd() * 4;
      p[i * 3] = Math.cos(a) * r * dist;
      p[i * 3 + 1] = -Math.abs(u) * dist * 0.6;
      p[i * 3 + 2] = Math.sin(a) * r * dist;
      col.setHSL(rnd() < 0.5 ? 0.86 : 0.52, 0.8, 0.7);
      c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    specks.add(new THREE.Points(g, new THREE.PointsMaterial({ map: dot(), size: 0.16, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
  scene.add(specks);

  // DJ booth with two decks, speaker stacks either side
  const boothZ = -D / 2 + 2.2;
  const booth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 1.3), m.dark);
  booth.position.set(0, 0.58, boothZ);
  scene.add(booth);
  const boothStripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3cc8).multiplyScalar(2.2) });
  const boothStrip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.04), boothStripMat);
  boothStrip.position.set(0, 0.75, boothZ + 0.67);
  scene.add(boothStrip);
  const platters = [];
  for (const s of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0x0c0c10, metalness: 0.4, roughness: 0.3 }));
    pl.position.set(s * 1.1, 1.18, boothZ);
    scene.add(pl);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20), new THREE.MeshBasicMaterial({ color: s < 0 ? 0xff3cc8 : 0x5ce1ff }));
    label.position.set(s * 1.1, 1.19, boothZ);
    scene.add(label);
    platters.push(pl, label);
  }
  const speakerTex = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#0d0e12';
    g.fillRect(0, 0, w, h);
    for (const [cy, r] of [[h * 0.22, w * 0.22], [h * 0.62, w * 0.38]]) {
      g.fillStyle = '#1b1d24';
      g.beginPath(); g.arc(w / 2, cy, r + 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#07080a';
      g.beginPath(); g.arc(w / 2, cy, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#23252d';
      g.beginPath(); g.arc(w / 2, cy, r * 0.3, 0, Math.PI * 2); g.fill();
    }
  });
  const speakers = [];
  for (const s of [-1, 1]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 1.1), [m.dark, m.dark, m.dark, m.dark, new THREE.MeshStandardMaterial({ map: speakerTex, roughness: 0.8 }), m.dark]);
    sp.position.set(s * 3.6, 1.4, boothZ + 0.1);
    scene.add(sp);
    speakers.push(sp);
  }
  // neon sign over the booth
  const signTex = canvasTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = 'italic 700 128px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ff3cc8';
    g.shadowBlur = 36;
    g.fillStyle = '#ffd0f2';
    g.fillText('Party Deck', w / 2, h / 2);
    g.shadowBlur = 12;
    g.fillText('Party Deck', w / 2, h / 2);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.6, 1.6, 1.6) }));
  sign.position.set(0, 5.0, -D / 2 + 0.05);
  scene.add(sign);
  // neon lines along the walls
  const neonA = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3cc8).multiplyScalar(2.0) });
  const neonB = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5ce1ff).multiplyScalar(2.0) });
  for (const s of [-1, 1]) {
    for (const [y, mat] of [[2.2, neonA], [2.5, neonB], [7.2, neonA]]) {
      const n = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, D - 1), mat);
      n.position.set(s * (W / 2 - 0.05), y, 0);
      scene.add(n);
    }
  }
  // lasers fanning out from the booth
  const lasers = [];
  const laserGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6);
  laserGeo.translate(0, 0.5, 0);
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? 0x46ff9a : 0xff3cc8).multiplyScalar(2.4), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
    const l = new THREE.Mesh(laserGeo, mat);
    l.position.set(0, 1.3, boothZ + 0.2);
    l.scale.y = 26;
    scene.add(l);
    lasers.push({ l, ph: i * 0.63, base: (i - 4.5) * 0.16 });
  }
  // moving heads: light cones sweeping from the ceiling
  const heads = [];
  for (const [x, z, col] of [[-6, -6, 0xff3cc8], [6, -6, 0x5ce1ff], [-6, 4, 0x9a6bff], [6, 4, 0xff9a3c]]) {
    const len = 9;
    const geo = new THREE.CylinderGeometry(0.15, 1.8, len, 32, 1, true);
    geo.translate(0, -len / 2, 0);
    const mat = makeConeMaterial(col, 0.12);
    const cone = new THREE.Mesh(geo, mat);
    cone.position.set(x, H - 0.2, z);
    scene.add(cone);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), m.dark);
    head.position.set(x, H - 0.25, z);
    scene.add(head);
    heads.push({ cone, mat, ph: x * 0.3 + z * 0.17 });
  }

  scene.add(new THREE.HemisphereLight(0x6a4c8a, 0x0a0610, 0.3));
  const pls = [];
  for (const [x, z, col] of [[-5, -4, 0xff3cc8], [5, -4, 0x5ce1ff], [0, 3, 0x9a6bff]]) {
    const pl = new THREE.PointLight(col, 30, 16, 1.6);
    pl.position.set(x, 3.5, z);
    scene.add(pl);
    pls.push(pl);
  }
  const ballSpot = new THREE.SpotLight(0xffffff, 140, 14, 0.18, 0.4, 1.5);
  ballSpot.position.set(4, H - 0.3, FZ + 3);
  ballSpot.target = ball;
  scene.add(ballSpot);

  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return {
    key: 'party', scene, lift, pz, still: false,
    view(aspect, narrow) {
      if (narrow) return { pos: new THREE.Vector3(0, 4.4, pz - 0.2), look: new THREE.Vector3(0, 1.2, FZ - 3), fov: 70 };
      // the music panel sits on the right: keep the floor and the booth in the left part
      return { pos: new THREE.Vector3(2.6, 3.4, 6.2), look: new THREE.Vector3(5.0, 2.6, -D / 2), fov: 58 };
    },
    update(t, dt) {
      const k = reduced ? 0.25 : 1;
      const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 2.0)), 6) * k;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const wave = Math.sin(t * 2.2 * k + i * 0.9 + j * 0.6) * 0.5 + 0.5;
        tileCol.setHSL((t * 0.06 * k + (i + j) * 0.045) % 1, 0.85, 0.12 + 0.32 * wave * (0.6 + 0.4 * beat));
        tiles.setColorAt(i * N + j, tileCol);
      }
      tiles.instanceColor.needsUpdate = true;
      ball.rotation.y += dt * 0.4 * k;
      specks.rotation.y = ball.rotation.y;
      for (const p of platters) p.rotation.y += dt * 3.5 * k;
      for (const s of speakers) s.scale.setScalar(1 + beat * 0.012);
      for (const L of lasers) {
        L.l.rotation.z = L.base + Math.sin(t * 0.9 * k + L.ph) * 0.35;
        L.l.rotation.x = 1.22 + Math.sin(t * 0.7 * k + L.ph * 1.7) * 0.18;
        L.l.material.opacity = 0.45 + 0.45 * beat;
      }
      for (const h of heads) {
        h.cone.rotation.z = Math.sin(t * 0.6 * k + h.ph) * 0.55;
        h.cone.rotation.x = Math.cos(t * 0.45 * k + h.ph * 1.3) * 0.45;
        h.mat.uniforms.uTime.value = t;
      }
      pls.forEach((pl, i) => { pl.intensity = 18 + 22 * (0.5 + 0.5 * Math.sin(t * (1.3 + i * 0.4) * k + i)) + beat * 20; });
      boothStripMat.color.setRGB(1, 0.24, 0.78).multiplyScalar(1.6 + beat * 2.0);
    },
  };
}

// ---- DECK 03: still being built ----
function buildSite(env, variant) {
  const W = 16, D = 18, H = 7.5;
  const scene = newScene(env, 0x0d0c0a, 0.018);
  const m = baseMaterials(0x7a7064, 0x4a463f);
  const pz = buildShell(scene, { w: W, d: D, h: H, wallMat: m.wall, floorMat: m.floor, ceilMat: m.ceil, shaftMat: m.shaft });
  const lift = buildLift(scene, pz, m);
  const rnd = seeded(17);

  // bare studs on the far wall where the plating is still missing
  const studMat = new THREE.MeshStandardMaterial({ color: 0x5c626a, metalness: 0.7, roughness: 0.4 });
  const studs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, H, 0.22), studMat, 14);
  {
    const mm = new THREE.Matrix4();
    for (let i = 0; i < 14; i++) {
      mm.makeTranslation(-W / 2 + 0.6 + i * ((W - 1.2) / 13), H / 2, -D / 2 + 0.35);
      studs.setMatrixAt(i, mm);
    }
  }
  scene.add(studs);
  const voidWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0x050608 }));
  voidWall.position.set(0, H / 2, -D / 2 + 0.02);
  scene.add(voidWall);
  // a few plates already up, some leaning against the wall
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x8a8378, map: m.wall.map, metalness: 0.5, roughness: 0.55 });
  for (let i = 0; i < 14; i++) {
    if (rnd() < 0.45) continue;
    const x = -W / 2 + 1.0 + i * ((W - 1.2) / 13);
    const ph = 1.6 + rnd() * 2.4;
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.05, ph, 0.06), plateMat);
    p.position.set(x, ph / 2 + (rnd() < 0.3 ? 2.6 : 0), -D / 2 + 0.52);
    scene.add(p);
  }
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.6, 0.06), plateMat);
    p.position.set(-W / 2 + 1.2 + i * 0.25, 1.25, -2 + i * 1.2);
    p.rotation.set(0, Math.PI / 2, -0.28);
    scene.add(p);
  }

  // scaffold tower on the right
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.85, roughness: 0.3 });
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.8 });
  {
    const X0 = W / 2 - 4.2, Z0 = -D / 2 + 1.2;
    const pipes = [];
    for (const i of [0, 1, 2]) for (const j of [0, 1]) pipes.push([X0 + i * 1.6, 2.6 * 1.5, Z0 + j * 1.5, 0.05, 2.6 * 3, 0.05]);
    for (const lv of [1, 2, 3]) {
      for (const j of [0, 1]) pipes.push([X0 + 1.6, lv * 2.6 - 0.05, Z0 + j * 1.5, 3.2, 0.05, 0.05]);
      for (const i of [0, 1, 2]) pipes.push([X0 + i * 1.6, lv * 2.6 - 0.05, Z0 + 0.75, 0.05, 0.05, 1.5]);
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pipeMat, pipes.length);
    const mm = new THREE.Matrix4();
    pipes.forEach(([x, y, z, sx, sy, sz], i) => {
      mm.makeScale(sx, sy, sz);
      mm.setPosition(x, y, z);
      im.setMatrixAt(i, mm);
    });
    scene.add(im);
    for (const lv of [1, 2]) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 1.5), plankMat);
      pl.position.set(X0 + 1.6, lv * 2.6 + 0.02, Z0 + 0.75);
      scene.add(pl);
    }
  }

  // tape across the room, a sign and a warning beacon
  const tapeTex = hazardTex(512, 64);
  tapeTex.repeat.set(8, 1);
  const tapeMat = new THREE.MeshBasicMaterial({ map: tapeTex, side: THREE.DoubleSide, color: new THREE.Color(1.15, 1.15, 1.15) });
  const tapeZ = 1.2;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0xe8b82a, roughness: 0.6 }));
    post.position.set(s * 5.2, 0.55, tapeZ);
    scene.add(post);
  }
  for (const [y, tilt] of [[1.0, 0.02], [0.62, -0.03]]) {
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.12), tapeMat);
    tape.position.set(0, y, tapeZ);
    tape.rotation.z = tilt;
    scene.add(tape);
  }
  const signTex = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#e8b82a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#141414';
    g.fillRect(22, 22, w - 44, h - 44);
    g.fillStyle = '#e8b82a';
    g.textAlign = 'center';
    g.font = '700 54px Consolas, monospace';
    g.fillText('UNDER CONSTRUCTION', w / 2, 140);
    g.font = '400 italic 104px Georgia, "Times New Roman", serif';
    g.fillStyle = '#fff1d0';
    g.fillText('Living Quarters', w / 2, 290);
    g.font = '30px Consolas, monospace';
    g.fillStyle = 'rgba(232,184,42,0.85)';
    g.fillText('HARD HATS BEYOND THIS POINT', w / 2, 400);
  });
  const signGrp = new THREE.Group();
  signGrp.position.set(-1.6, 0, -2.6);
  signGrp.rotation.y = 0.18;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), new THREE.MeshBasicMaterial({ map: signTex, color: new THREE.Color(1.05, 1.05, 1.05) }));
  board.position.y = 1.65;
  signGrp.add(board);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.08), pipeMat);
    leg.position.set(s * 1.2, 1.2, -0.05);
    signGrp.add(leg);
  }
  scene.add(signGrp);
  const beaconPos = new THREE.Vector3(4.6, 2.0, -1.0);
  const beaconPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8), pipeMat);
  beaconPost.position.set(beaconPos.x, 0.9, beaconPos.z);
  scene.add(beaconPost);
  const beaconGlow = makeGlowSprite(AMBER.clone(), 1.4);
  beaconGlow.position.copy(beaconPos);
  scene.add(beaconGlow);
  const beamGeo = new THREE.CylinderGeometry(0.1, 1.4, 7, 24, 1, true);
  beamGeo.translate(0, -3.5, 0);
  const beamMat = makeConeMaterial(0xff9a3c, 0.16);
  const beamPivot = new THREE.Group();
  beamPivot.position.copy(beaconPos);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.rotation.z = Math.PI / 2 - 0.12;
  beamPivot.add(beam);
  scene.add(beamPivot);
  const beaconLight = new THREE.PointLight(0xff9a3c, 0, 12, 1.6);
  beaconLight.position.copy(beaconPos);
  scene.add(beaconLight);

  // crates, a cable drum and the start of the furniture
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x8a949f, map: m.wall.map, metalness: 0.4, roughness: 0.6 });
  for (const [x, y, z, s, ry] of [[-5.6, 0.5, -5.5, 1.0, 0.3], [-4.5, 0.6, -6.2, 1.2, -0.2], [-5.0, 1.6, -5.9, 0.9, 0.5], [1.8, 0.45, -6.4, 0.9, 0.1]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    c.position.set(x, y, z);
    c.rotation.y = ry;
    scene.add(c);
  }
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.7, 24), new THREE.MeshStandardMaterial({ color: 0x6a4424, roughness: 0.8 }));
  drum.rotation.x = Math.PI / 2;
  drum.position.set(-3.4, 0.6, -6.9);
  scene.add(drum);
  {
    // bunk frames, not yet dressed
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 0.8, roughness: 0.35 });
    for (const bz of [-6.6, -3.8]) {
      const grp = new THREE.Group();
      grp.position.set(-W / 2 + 1.4, 0, bz);
      for (const [x, z] of [[-0.5, -1], [0.5, -1], [-0.5, 1], [0.5, 1]]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.4, 0.07), frameMat);
        p.position.set(x, 1.2, z);
        grp.add(p);
      }
      for (const y of [0.45, 1.6]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 2.06), frameMat);
        b.position.y = y;
        grp.add(b);
      }
      scene.add(grp);
    }
  }
  // sparks from a welder up on the scaffold
  const sparkN = 90;
  const sp = new Float32Array(sparkN * 3);
  const sv = [];
  const sparkOrigin = new THREE.Vector3(W / 2 - 2.6, 5.3, -D / 2 + 0.9);
  for (let i = 0; i < sparkN; i++) sv.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: -rnd() * 1.5 });
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ map: dot(), color: 0xffc070, size: 0.09, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(sparks);
  const weldGlow = makeGlowSprite(new THREE.Color(0xbfe4ff), 1.2);
  weldGlow.position.copy(sparkOrigin);
  scene.add(weldGlow);

  scene.add(new THREE.HemisphereLight(0x8a96aa, 0x1a140c, 0.5));
  for (const [x, z] of [[-4, 2], [4, -3]]) {
    const work = new THREE.SpotLight(0xfff0d8, 160, 22, 0.75, 0.6, 1.5);
    work.position.set(x, H - 0.3, z);
    work.target.position.set(x * 0.3, 0, z - 3);
    scene.add(work, work.target);
  }

  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return {
    key: variant, scene, lift, pz, still: false,
    view(aspect, narrow) {
      if (narrow) return { pos: new THREE.Vector3(0.4, 3.4, pz - 0.4), look: new THREE.Vector3(0, 1.2, -D / 2 + 2), fov: 70 };
      // the card sits on the right: aim a little right so the site fills the left part
      return { pos: new THREE.Vector3(1.6, 3.1, pz - 0.8), look: new THREE.Vector3(2.4, 2.1, -D / 2), fov: 60 };
    },
    update(t, dt) {
      beamPivot.rotation.y = t * (reduced ? 0.6 : 2.4);
      beamMat.uniforms.uTime.value = t;
      const pulse = 0.5 + 0.5 * Math.sin(t * (reduced ? 0.6 : 2.4) * 2);
      beaconGlow.material.opacity = 0.5 + 0.5 * pulse;
      beaconLight.intensity = 6 + 10 * pulse;
      // the welder works in bursts
      const on = Math.sin(t * 1.3) > -0.2 && !reduced;
      weldGlow.material.opacity = on ? 0.5 + Math.random() * 0.5 : 0;
      for (let i = 0; i < sparkN; i++) {
        const s = sv[i];
        s.life -= dt;
        if (s.life <= 0) {
          if (!on) { sp[i * 3 + 1] = -50; continue; }
          s.x = sparkOrigin.x; s.y = sparkOrigin.y; s.z = sparkOrigin.z;
          s.vx = (Math.random() - 0.5) * 2.4; s.vy = Math.random() * 1.6; s.vz = Math.random() * 1.8;
          s.life = 0.6 + Math.random() * 0.9;
        }
        s.vy -= 9.8 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        if (s.y < 0.02) { s.y = 0.02; s.vy *= -0.3; s.vx *= 0.6; s.vz *= 0.6; }
        sp[i * 3] = s.x; sp[i * 3 + 1] = s.y; sp[i * 3 + 2] = s.z;
      }
      sparkGeo.attributes.position.needsUpdate = true;
    },
  };
}

// ---- DECK 05: the gate room, a ring on a dais, a ramp and a dialing pedestal ----
const GATE_Z = -9.5;
const DAIS = 0.7;
export const GATE_Y = DAIS + R_OUT + 0.16;
function buildGateRoom(env) {
  const W = 24, D = 28, H = 11.5;
  const scene = newScene(env, 0x060a12, 0.016);
  const m = baseMaterials(0x46505c, 0x343a42);
  const pz = buildShell(scene, { w: W, d: D, h: H, wallMat: m.wall, floorMat: m.floor, ceilMat: m.ceil, shaftMat: m.shaft });
  const lift = buildLift(scene, pz, m);
  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // concrete dais with a front step and a long ramp down toward the room
  const concrete = new THREE.MeshStandardMaterial({ color: 0x5a5e62, map: makeWallTexture(), metalness: 0.15, roughness: 0.85 });
  const dais = new THREE.Mesh(new THREE.BoxGeometry(10, DAIS, 3.4), concrete);
  dais.position.set(0, DAIS / 2, GATE_Z);
  dais.receiveShadow = dais.castShadow = true;
  scene.add(dais);
  const rampLen = 6.2;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, Math.hypot(rampLen, DAIS)), m.steel);
  ramp.rotation.x = Math.atan2(DAIS, rampLen);
  ramp.position.set(0, DAIS / 2, GATE_Z + 1.7 + rampLen / 2);
  ramp.receiveShadow = true;
  scene.add(ramp);
  // ramp grating lines and rails
  const railMat = new THREE.MeshStandardMaterial({ color: 0x2c333c, metalness: 0.85, roughness: 0.3 });
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, Math.hypot(rampLen, DAIS), 8), railMat);
    rail.rotation.x = Math.PI / 2 + Math.atan2(DAIS, rampLen);
    rail.position.set(sx * 2.05, DAIS / 2 + 1.0, GATE_Z + 1.7 + rampLen / 2);
    scene.add(rail);
    for (let k = 0; k <= 3; k++) {
      const z = GATE_Z + 1.7 + (k / 3) * rampLen;
      const y = DAIS * (1 - k / 3);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 8), railMat);
      post.position.set(sx * 2.05, y + 0.5, z);
      scene.add(post);
    }
  }
  const gl = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5ab4ff).multiplyScalar(1.6) });
  for (let k = 0; k < 7; k++) {
    for (const sx of [-1, 1]) {
      const z = GATE_Z + 2.2 + k * 0.82;
      const y = DAIS * (1 - (z - GATE_Z - 1.7) / rampLen) + 0.08;
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.3), gl);
      l.position.set(sx * 1.85, y, z);
      l.rotation.x = Math.atan2(DAIS, rampLen);
      scene.add(l);
    }
  }

  // the gate itself on two heavy feet
  const gate = buildGate({ reduced });
  gate.group.position.set(0, GATE_Y, GATE_Z);
  scene.add(gate.group);
  for (const sx of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.2), m.dark);
    foot.position.set(sx * 1.6, DAIS + 0.25, GATE_Z);
    foot.castShadow = true;
    scene.add(foot);
  }

  // blast door panels and a back wall frame behind the gate
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(12, 9.5, 0.3), m.dark);
  backPlate.position.set(0, 4.75, -D / 2 + 0.2);
  scene.add(backPlate);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.7, roughness: 0.4 });
  for (let x = -W / 2 + 1.2; x <= W / 2 - 1.2; x += 2.4) {
    if (Math.abs(x) < 6.5) continue;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 0.5), ribMat);
    rib.position.set(x, H / 2, -D / 2 + 0.3);
    scene.add(rib);
  }
  for (const sx of [-1, 1]) {
    for (let z = -D / 2 + 3; z < pz - 2; z += 3.2) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 0.5), ribMat);
      rib.position.set(sx * (W / 2 - 0.3), H / 2, z);
      scene.add(rib);
    }
  }
  // overhead pipes
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x404850, metalness: 0.8, roughness: 0.35 });
  for (const [x, y, r] of [[-5, H - 0.6, 0.22], [-4.3, H - 0.9, 0.14], [5.2, H - 0.7, 0.26], [4.4, H - 1.05, 0.12]]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, D, 12), pipeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, y, 0);
    scene.add(pipe);
  }
  // the control room window high on the left wall, lit consoles behind glass
  const winTex = canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#04070c';
    g.fillRect(0, 0, w, h);
    const r = seeded(51);
    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 54;
      g.fillStyle = `rgba(${60 + r() * 60},${150 + r() * 80},255,0.85)`;
      g.fillRect(x, 70 + r() * 30, 40, 26);
      g.fillStyle = 'rgba(255,170,80,0.8)';
      for (let k = 0; k < 4; k++) g.fillRect(x + 4 + k * 9, 112, 5, 4);
    }
    g.fillStyle = 'rgba(120,170,220,0.08)';
    g.fillRect(0, 0, w, 60);
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), new THREE.MeshBasicMaterial({ map: winTex, color: new THREE.Color(1.6, 1.6, 1.6) }));
  win.position.set(-W / 2 + 0.02, 7.2, -4);
  win.rotation.y = Math.PI / 2;
  scene.add(win);
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.0, 9.4), m.dark);
  winFrame.position.set(-W / 2 + 0.05, 7.2, -4);
  scene.add(winFrame);
  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), new THREE.MeshStandardMaterial({ color: 0x0a1420, metalness: 1, roughness: 0.05, transparent: true, opacity: 0.35 }));
  winGlass.position.set(-W / 2 + 0.25, 7.2, -4);
  winGlass.rotation.y = Math.PI / 2;
  scene.add(winGlass);
  // floor markings in front of the ramp
  const markTex = canvasTex(512, 512, (g, w) => {
    g.clearRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,190,90,0.9)';
    g.lineWidth = 10;
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.44, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4;
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.38, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,190,90,0.9)';
    g.font = '700 30px Consolas, monospace';
    g.textAlign = 'center';
    g.fillText('EMBARKATION', w / 2, w / 2 + 10);
  });
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: markTex, transparent: true, depthWrite: false, opacity: 0.55 }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, 0.01, GATE_Z + 1.7 + rampLen + 2.6);
  scene.add(mark);

  // dialing pedestal: a sloped dome with two rings of glyph keys and a red centre
  const dhd = new THREE.Group();
  dhd.position.set(3.6, 0, GATE_Z + 1.7 + rampLen + 1.8);
  dhd.rotation.y = -0.5;
  scene.add(dhd);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.95, 24), m.dark);
  ped.position.y = 0.48;
  ped.castShadow = true;
  dhd.add(ped);
  const top = new THREE.Group();
  top.position.y = 1.0;
  top.rotation.x = 0.45;
  dhd.add(top);
  const topBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.8, 0.16, 36), m.steel);
  top.add(topBase);
  const keyTex = canvasTex(1024, 1024, (g, w) => {
    g.fillStyle = '#1a1d22';
    g.fillRect(0, 0, w, w);
    const c = w / 2;
    g.lineWidth = 0.1;
    for (let i = 0; i < GLYPHS; i++) {
      const ring = i < 18 ? 0 : 1;
      const k = i % 18;
      const a = (k / 18) * Math.PI * 2;
      const rr = ring ? w * 0.27 : w * 0.41;
      g.fillStyle = '#2c3038';
      g.beginPath(); g.arc(c + Math.cos(a) * rr, c + Math.sin(a) * rr, w * 0.055, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d8b070';
      g.fillStyle = '#d8b070';
      drawGlyph(g, i, c + Math.cos(a) * rr, c + Math.sin(a) * rr, w * 0.07, a + Math.PI / 2);
    }
  });
  const keys = new THREE.Mesh(new THREE.CircleGeometry(0.78, 48), new THREE.MeshStandardMaterial({ map: keyTex, metalness: 0.5, roughness: 0.5, emissive: 0xff8a30, emissiveMap: keyTex, emissiveIntensity: 0 }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.y = 0.085;
  top.add(keys);
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x5a0a06, emissive: 0xff2a10, emissiveIntensity: 0.15, metalness: 0.2, roughness: 0.25 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.y = 0.08;
  top.add(dome);

  // light: cool overheads, a warm key over the ramp and shadow casting on the gate
  scene.add(new THREE.HemisphereLight(0x7f95b5, 0x0d0b08, 0.45));
  const key = new THREE.SpotLight(0xdfe8ff, 260, 30, 0.55, 0.6, 1.5);
  key.position.set(-4, H - 0.5, 3);
  key.target.position.set(0, GATE_Y - 1, GATE_Z);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const rim = new THREE.SpotLight(0xffb070, 90, 26, 0.6, 0.7, 1.6);
  rim.position.set(6, H - 0.8, GATE_Z + 4);
  rim.target.position.set(0, GATE_Y, GATE_Z);
  scene.add(rim, rim.target);
  for (const sx of [-1, 1]) {
    const wash = new THREE.SpotLight(0x8fb4ff, 50, 16, 0.5, 0.8, 1.6);
    wash.position.set(sx * 6.5, 0.3, GATE_Z + 3.5);
    wash.target.position.set(sx * 2, 7, GATE_Z - 1);
    scene.add(wash, wash.target);
  }
  const cone = makeConeMaterial(0xbfd6ff, 0.05);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, H - 1, 32, 1, true), cone);
  beam.position.set(-2, H / 2 - 0.2, GATE_Z + 2.5);
  beam.rotation.z = -0.32;
  scene.add(beam);

  let ready = 0;
  let pressT = 0;
  return {
    key: 'gate', scene, lift, pz, still: false, gate,
    view(aspect, narrow) {
      if (narrow) return { pos: new THREE.Vector3(0, 2.6, pz - 0.6), look: new THREE.Vector3(0, GATE_Y + 0.6, GATE_Z), fov: 72 };
      // the dial panel sits on the right: hold the gate a little left of the middle
      return { pos: new THREE.Vector3(1.2, 2.3, pz - 1.2), look: new THREE.Vector3(2.0, GATE_Y - 0.2, GATE_Z), fov: 54 };
    },
    // the walk up the ramp and through the ring
    walkPath() {
      return [
        { to: { pos: new THREE.Vector3(0, DAIS + 1.75, GATE_Z + 3.0), look: new THREE.Vector3(0, GATE_Y - 0.1, GATE_Z), fov: 58 }, dur: reduced ? 1.0 : 2.1, ease: 'inout' },
        { to: { pos: new THREE.Vector3(0, GATE_Y - 0.4, GATE_Z - 0.6), look: new THREE.Vector3(0, GATE_Y - 0.4, GATE_Z - 8), fov: 86 }, dur: reduced ? 0.6 : 0.9, ease: 'in' },
      ];
    },
    // stepping out of the ring after the trip home
    exitPose() { return { pos: new THREE.Vector3(0, GATE_Y - 0.4, GATE_Z + 0.4), look: new THREE.Vector3(0, DAIS + 1.4, GATE_Z + 12), fov: 70 }; },
    exitPath() {
      return [
        { to: { pos: new THREE.Vector3(0, DAIS + 1.75, GATE_Z + 4.2), look: new THREE.Vector3(0, 1.4, pz), fov: 60 }, dur: reduced ? 1.0 : 2.2, ease: 'out' },
      ];
    },
    setReady(on) { ready = on ? 1 : 0; },
    press() { pressT = 1; },
    update(t, dt) {
      gate.update(t, dt);
      cone.uniforms.uTime.value = t;
      pressT = Math.max(0, pressT - dt * 2.5);
      keys.material.emissiveIntensity = 0.12 + pressT * 0.9 + gate.locked * 0.04;
      const want = ready || gate.state === 'open' || gate.state === 'opening' ? 1.6 + Math.sin(t * 4) * 0.4 : 0.15;
      domeMat.emissiveIntensity += (want - domeMat.emissiveIntensity) * Math.min(1, dt * 5);
    },
  };
}

// ---------------------------------------------------------------------------
// Controller: which deck is showing, where its camera is, and the lift ride
// ---------------------------------------------------------------------------
export function createDecks(renderer) {
  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 200);
  let env = null;
  const built = {};
  let cur = null;
  let stage = 'off'; // off, arriving, toView, deck, toLift, lift, departing, walking, roam
  let aspect = window.innerWidth / window.innerHeight;
  let narrow = window.innerWidth <= 980;
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 54 };
  const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 54 };
  let queue = [];
  let seg = null;
  let segT = 0;
  let onArrive = null;
  const lift = { y: 0, from: 0, to: 0, t: 1, dur: 2.2, onCut: null, cutAt: -1, onDone: null };

  function get(key) {
    if (!built[key]) {
      if (!env) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      }
      built[key] = key === 'media' ? buildMedia(env) : key === 'party' ? buildParty(env) : key === 'gate' ? buildGateRoom(env)
        : key === 'command' ? buildBridge(env, { newScene, buildPit, buildLift, dot }) : buildSite(env, key);
    }
    return built[key];
  }
  // build every deck ahead of time and let the GPU compile them while the visitor looks around
  function prepare() {
    for (const d of DECKS) {
      const deck = get(d.key);
      if (renderer.compileAsync) renderer.compileAsync(deck.scene, camera).catch(() => {});
    }
  }

  function liftPose(y) {
    const eye = y + 1.68;
    return { pos: new THREE.Vector3(0.4, eye, cur.pz + 1.0), look: new THREE.Vector3(0, eye - 0.3 - y * 0.2, cur.pz - 12), fov: narrow ? 66 : 56 };
  }
  function viewPose() { return cur.view(aspect, narrow); }
  function setPose(p) { pose.pos.copy(p.pos); pose.look.copy(p.look); pose.fov = p.fov; }
  function play(list, done) { queue = list.slice(); seg = null; onArrive = done || null; }
  function rideTo(to, dur) { lift.from = lift.y; lift.to = to; lift.t = 0; lift.dur = dur; }

  // come up from below (or down from above) on the lift, then step into the room
  function arrive(key, fromAbove, done, instant = false) {
    cur = get(key);
    queue = []; seg = null; onArrive = null;
    lift.onCut = null; lift.onDone = null;
    if (instant) {
      lift.y = 0; lift.t = 1;
      setPose(viewPose());
      stage = 'deck';
      if (done) done();
      return;
    }
    lift.y = fromAbove ? CLIMB : -DROP;
    rideTo(0, calm ? 1.3 : 2.2);
    stage = 'arriving';
    setPose(liftPose(lift.y));
    lift.onDone = () => {
      stage = 'toView';
      play([{ to: viewPose(), dur: 1.8, ease: 'inout' }], () => { stage = 'deck'; if (done) done(); });
    };
  }
  function toLift(done) {
    if (stage !== 'deck') return;
    stage = 'toLift';
    play([{ to: liftPose(0), dur: 1.5, ease: 'inout' }], () => { stage = 'lift'; if (done) done(); });
  }
  function backToDeck(done) {
    if (stage !== 'lift') return;
    stage = 'toView';
    play([{ to: viewPose(), dur: 1.5, ease: 'inout' }], () => { stage = 'deck'; if (done) done(); });
  }
  // ride away from this deck; onCut fires late so the caller can flash over
  function depart(up, onCut) {
    if (stage !== 'lift') return;
    stage = 'departing';
    rideTo(up ? CLIMB : -DROP, calm ? 1.4 : 2.3);
    lift.onCut = onCut;
    lift.cutAt = 0.62;
  }
  // gate room: up the ramp and into the horizon; done fires as the camera reaches it
  function walkIn(done) {
    if (stage !== 'deck' || !cur.walkPath) return;
    stage = 'walking';
    play(cur.walkPath(), done);
  }
  // back through the gate: stand in the ring, the gate shuts behind, walk down the ramp
  function arriveByGate(done) {
    cur = get('gate');
    queue = []; seg = null; onArrive = null;
    lift.onCut = null; lift.onDone = null;
    lift.y = 0; lift.t = 1;
    setPose(cur.exitPose());
    stage = 'walking';
    play(cur.exitPath().concat([{ to: viewPose(), dur: 1.6, ease: 'inout' }]), () => { stage = 'deck'; if (done) done(); });
  }
  function leave() {
    if (stage === 'roam') canvas.style.cursor = '';
    stage = 'off';
    lift.onCut = null; lift.onDone = null;
    queue = []; seg = null; onArrive = null;
  }

  // ---- walking around a deck that allows it (the bridge): keys, drag to look, click to walk ----
  const roam = { x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.6, fov: 56, keys: new Set(), drag: null, dragged: false, target: null, bob: 0 };
  const canvas = renderer.domElement;
  const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  canvas.addEventListener('pointerdown', (e) => {
    if (stage !== 'roam') return;
    roam.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
    roam.dragged = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (stage !== 'roam' || !roam.drag || e.pointerId !== roam.drag.id) return;
    const dx = e.clientX - roam.drag.x, dy = e.clientY - roam.drag.y;
    roam.drag.x = e.clientX; roam.drag.y = e.clientY;
    roam.drag.moved += Math.abs(dx) + Math.abs(dy);
    if (roam.drag.moved > 6) { roam.dragged = true; canvas.style.cursor = 'grabbing'; }
    const sens = e.pointerType === 'touch' ? 0.0065 : 0.0042;
    roam.yaw -= dx * sens;
    roam.pitch = Math.max(-1.0, Math.min(1.0, roam.pitch - dy * sens));
  });
  window.addEventListener('pointerup', (e) => {
    if (!roam.drag || e.pointerId !== roam.drag.id) return;
    roam.drag = null;
    if (stage === 'roam') canvas.style.cursor = 'grab';
  });
  window.addEventListener('keydown', (e) => {
    if (stage !== 'roam') return;
    const k = e.key.toLowerCase();
    if (!MOVE_KEYS.includes(k)) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    roam.keys.add(k);
    roam.target = null;
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => roam.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => roam.keys.clear());

  function startRoam() {
    if (stage !== 'deck' || !cur.walk) return false;
    const w = cur.walk;
    [roam.x, roam.z] = w.collide(pose.pos.x, pose.pos.z);
    roam.eye = pose.pos.y;
    const dx = pose.look.x - pose.pos.x, dy = pose.look.y - pose.pos.y, dz = pose.look.z - pose.pos.z;
    roam.yaw = Math.atan2(dx, dz);
    roam.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    roam.fov = pose.fov;
    roam.keys.clear();
    roam.target = null;
    roam.drag = null;
    stage = 'roam';
    canvas.style.cursor = 'grab';
    return true;
  }
  function stopRoam(done) {
    if (stage !== 'roam') return;
    pose.pos.copy(camera.position);
    camera.getWorldDirection(tmpV);
    pose.look.copy(camera.position).add(tmpV);
    pose.fov = camera.fov;
    roam.keys.clear();
    roam.drag = null;
    canvas.style.cursor = '';
    stage = 'toView';
    play([{ to: viewPose(), dur: 1.6, ease: 'inout' }], () => { stage = 'deck'; if (done) done(); });
  }
  const ray = new THREE.Raycaster();
  // a click on the deck: 'button' for the red button, 'holo' for the hologram, 'walk' when it sets a place to walk to
  function tap(ndc) {
    if (!cur || !cur.walk || (stage !== 'deck' && stage !== 'roam')) return null;
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(stage === 'roam' ? cur.walk.hits : [cur.walk.button, cur.walk.holo].filter(Boolean), false)[0];
    if (!h) return null;
    if (h.object === cur.walk.button) return 'button';
    if (h.object === cur.walk.holo) return 'holo';
    if (h.distance > 30) return null;
    roam.target = new THREE.Vector2(h.point.x, h.point.z);
    return 'walk';
  }
  function hoverButton(ndc) {
    if (!cur || !cur.walk || (stage !== 'deck' && stage !== 'roam')) return false;
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(cur.walk.hits, false)[0];
    return !!h && (h.object === cur.walk.button || h.object === cur.walk.holo);
  }
  function consumeDrag() {
    const d = roam.dragged;
    roam.dragged = false;
    return d;
  }
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  const roamDir = new THREE.Vector3();
  function roamStep(dt) {
    const w = cur.walk;
    let f = 0, s = 0;
    if (roam.keys.has('w') || roam.keys.has('arrowup')) f += 1;
    if (roam.keys.has('s') || roam.keys.has('arrowdown')) f -= 1;
    if (roam.keys.has('a')) s -= 1;
    if (roam.keys.has('d')) s += 1;
    if (roam.keys.has('arrowleft')) roam.yaw += dt * 1.9;
    if (roam.keys.has('arrowright')) roam.yaw -= dt * 1.9;
    const fx = Math.sin(roam.yaw), fz = Math.cos(roam.yaw);
    let vx = fx * f + -fz * s, vz = fz * f + fx * s;
    if (roam.target && !f && !s) {
      const dx = roam.target.x - roam.x, dz = roam.target.y - roam.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) roam.target = null;
      else {
        vx = dx / d; vz = dz / d;
        roam.yaw += angDiff(roam.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 2.2);
      }
    }
    let moving = 0;
    const len = Math.hypot(vx, vz);
    if (len > 0) {
      const sp = 2.6 * dt / len;
      const ox = roam.x, oz = roam.z;
      [roam.x, roam.z] = w.collide(roam.x + vx * sp, roam.z + vz * sp);
      moving = Math.min(1, Math.hypot(roam.x - ox, roam.z - oz) / (2.6 * dt + 1e-6));
      if (roam.target && moving < 0.2) roam.target = null; // blocked
    }
    const want = w.floorY(roam.x, roam.z) + w.eye;
    roam.eye += (want - roam.eye) * Math.min(1, dt * 7);
    roam.fov += ((narrow ? 72 : 64) - roam.fov) * Math.min(1, dt * 3);
    roam.bob += dt * moving * 7.2;
    const bobY = calm ? 0 : Math.sin(roam.bob) * 0.03 * moving;
    camera.position.set(roam.x, roam.eye + bobY, roam.z);
    roamDir.set(Math.sin(roam.yaw) * Math.cos(roam.pitch), Math.sin(roam.pitch), Math.cos(roam.yaw) * Math.cos(roam.pitch));
    tmpV.copy(camera.position).add(roamDir);
    camera.up.set(0, 1, 0);
    camera.lookAt(tmpV);
    camera.fov = roam.fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  const ease = {
    inout: smoother,
    out: (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3),
    in: (x) => Math.pow(Math.max(0, Math.min(1, x)), 2.2),
  };
  const drift = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  function update(t, dt, input) {
    if (!cur) return;
    // lift ride
    if (lift.t < 1) {
      lift.t = Math.min(1, lift.t + dt / lift.dur);
      lift.y = lift.from + (lift.to - lift.from) * smoother(lift.t);
      if (lift.onCut && lift.t >= lift.cutAt) { const cb = lift.onCut; lift.onCut = null; cb(); }
      if (lift.t >= 1 && lift.onDone) { const cb = lift.onDone; lift.onDone = null; cb(); }
    }
    cur.lift.grp.position.y = lift.y;
    const riding = lift.t < 1;
    cur.lift.stripMat.color.copy(AMBER).multiplyScalar(2.2 + (riding ? Math.max(0, Math.sin(t * 9)) * 1.4 : 0));
    if ((stage === 'arriving' || stage === 'departing' || stage === 'lift') && !seg && !queue.length) setPose(liftPose(lift.y));
    if (stage === 'roam') {
      roamStep(dt);
      cur.update(t, dt);
      return;
    }
    // camera segments
    if (!seg && queue.length) {
      seg = queue.shift();
      segT = 0;
      from.pos.copy(pose.pos); from.look.copy(pose.look); from.fov = pose.fov;
    }
    if (seg) {
      segT += dt / seg.dur;
      const k = ease[seg.ease || 'inout'](segT);
      pose.pos.lerpVectors(from.pos, seg.to.pos, k);
      if (stage !== 'walking') pose.pos.y += Math.sin(Math.min(1, segT) * Math.PI) * 0.2;
      else pose.pos.y += Math.abs(Math.sin(segT * Math.PI * 5)) * 0.035;
      pose.look.lerpVectors(from.look, seg.to.look, k);
      pose.fov = from.fov + (seg.to.fov - from.fov) * k;
      if (segT >= 1) {
        seg = null;
        if (!queue.length && onArrive) { const cb = onArrive; onArrive = null; cb(); }
      }
    }
    cur.update(t, dt);
    // the Media Bay holds still so the picture on the screen stays put
    const settle = stage === 'deck' ? (cur.still ? 0 : 0.8) : stage === 'lift' ? 0.4 : stage === 'walking' ? 0 : 0.2;
    drift.set(
      Math.sin(t * 0.21) * 0.08 * settle + input.mx * 0.4 * settle,
      Math.cos(t * 0.17) * 0.05 * settle - input.my * 0.22 * settle,
      0
    );
    camera.position.copy(pose.pos).add(drift);
    tmpV.copy(pose.look);
    tmpV.x += input.mx * 0.3 * settle;
    tmpV.y -= input.my * 0.16 * settle;
    camera.up.set(0, 1, 0);
    camera.lookAt(tmpV);
    if (camera.fov !== pose.fov || camera.aspect !== aspect) {
      camera.fov = pose.fov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  function setViewport(w, h, isNarrow) {
    aspect = w / h;
    narrow = isNarrow;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    if (!cur || seg || queue.length) return;
    if (stage === 'deck') setPose(viewPose());
    else if (stage === 'lift') setPose(liftPose(lift.y));
  }

  // where the Media Bay screen lands on the page, in CSS pixels
  const corner = new THREE.Vector3();
  function screenRect(w, h, out) {
    if (!cur || !cur.screenCorners) { out.visible = false; return out; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of cur.screenCorners) {
      corner.copy(c).project(camera);
      const x = (corner.x * 0.5 + 0.5) * w;
      const y = (-corner.y * 0.5 + 0.5) * h;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    out.x = x0; out.y = y0; out.w = x1 - x0; out.h = y1 - y0;
    out.visible = stage === 'deck';
    return out;
  }

  return {
    camera,
    get scene() { return cur ? cur.scene : null; },
    get key() { return cur ? cur.key : null; },
    get stage() { return stage; },
    prepare,
    arrive,
    toLift,
    backToDeck,
    depart,
    leave,
    walkIn,
    arriveByGate,
    get gateDeck() { return built.gate || null; },
    get commandDeck() { return built.command || null; },
    startRoam,
    stopRoam,
    tap,
    hoverButton,
    consumeDrag,
    update,
    setViewport,
    screenRect,
    setLive(on) { const d = built.media; if (d) d.setLive(on); },
  };
}
