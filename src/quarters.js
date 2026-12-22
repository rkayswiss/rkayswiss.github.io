import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SUN_DIR, createSpaceBackdrop, createOrbitalPlanet } from './space.js';
import { seeded, canvasTex } from './hangar.js';
import { foliageMaterial, bentPlane, frondTex, broadLeafTex, leafClusterTex } from './jungle.js';

// ---------------------------------------------------------------------------
// DECK 03: the living quarters. Hydroponic racks and grow towers on the left, a
// citrus tree in the middle, a round lounge in front of the big window, the
// galley and the bunks on the right. The one deck that is warm on purpose.
// ---------------------------------------------------------------------------

const W = 21, D = 24, H = 6.4;
const WIN = { lo: 0.85, hi: 5.35, w: 4.55, gap: 0.42, n: 4 };
const TREE = { x: -2.7, z: -3.6, r: 1.25 };
const LOUNGE = { x: 2.7, z: -6.5 };
const EYE = 1.64;

const roundRect = (Ctor, x, y, w, h, r) => {
  const s = new Ctor();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};

// ---- textures ----
function plankTex() {
  const r = seeded(61);
  const t = canvasTex(1024, 1024, (g, w) => {
    const rows = 16, ph = w / rows;
    for (let i = 0; i < rows; i++) {
      let x = -r() * 400;
      while (x < w) {
        const len = 300 + r() * 340;
        const l = 33 + r() * 11;
        g.fillStyle = `hsl(${25 + r() * 6}, ${34 + r() * 10}%, ${l}%)`;
        g.fillRect(x, i * ph, len, ph);
        for (let k = 0; k < 9; k++) {
          g.strokeStyle = `hsla(22, 40%, ${l - 14}%, ${0.12 + r() * 0.22})`;
          g.lineWidth = 0.8 + r() * 1.4;
          const y = i * ph + r() * ph;
          g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y + r() * 8 - 4, x + len * 0.6, y + r() * 8 - 4, x + len, y); g.stroke();
        }
        g.fillStyle = 'rgba(18,10,6,0.75)';
        g.fillRect(x, i * ph, 2, ph);
        x += len;
      }
      g.fillStyle = 'rgba(18,10,6,0.75)';
      g.fillRect(0, i * ph, w, 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function panelTex() {
  const r = seeded(33);
  const t = canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#c9c4ba';
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const v = 196 + r() * 12;
      g.fillStyle = `rgb(${v + 4},${v},${v - 9})`;
      g.fillRect(i * 256 + 3, j * 256 + 3, 250, 250);
      g.fillStyle = 'rgba(70,62,52,0.5)';
      for (const [x, y] of [[14, 14], [238, 14], [14, 238], [238, 238]]) { g.beginPath(); g.arc(i * 256 + x, j * 256 + y, 2.6, 0, 7); g.fill(); }
    }
    g.fillStyle = 'rgba(52,46,40,0.75)';
    for (const k of [0, 256]) { g.fillRect(k, 0, 3, w); g.fillRect(0, k, w, 3); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function fabricTex() {
  const r = seeded(8);
  const t = canvasTex(128, 128, (g, w) => {
    for (let y = 0; y < w; y += 4) for (let x = 0; x < w; x += 4) {
      const v = 200 + r() * 40 + (((x + y) / 4) % 2 ? 12 : -12);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 4, 4);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}
function rugTex() {
  return canvasTex(512, 512, (g, w) => {
    const c = w / 2;
    const rings = [['#6e2f22', 256], ['#d9c3a0', 238], ['#8a3d2a', 226], ['#c98a4a', 170], ['#7a3324', 160], ['#d9c3a0', 92], ['#345048', 84], ['#c98a4a', 34]];
    for (const [col, r] of rings) { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#e2cfae';
    for (let i = 0; i < 28; i++) {
      g.save(); g.translate(c, c); g.rotate((i / 28) * Math.PI * 2); g.translate(0, -198);
      g.beginPath(); g.moveTo(0, -20); g.lineTo(12, 0); g.lineTo(0, 20); g.lineTo(-12, 0); g.fill();
      g.restore();
    }
    const r = seeded(4);
    for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,240,215,0.07)'; g.fillRect(r() * w, r() * w, 3, 2); }
  });
}
// water running along the channels: soft streaks that scroll
function flowTex() {
  const r = seeded(19);
  const t = canvasTex(256, 16, (g, w, h) => {
    g.fillStyle = '#2f9aa6';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(200,255,250,${0.12 + r() * 0.4})`;
      g.fillRect(r() * w, r() * h, 12 + r() * 40, 2);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
const blobTex = () => canvasTex(128, 128, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,0.72)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
});

// the screen on Reat's desk: a console frame in warm pastels round one sentence
function deskScreenTex() {
  return canvasTex(1024, 704, (g, w, h) => {
    const C = { amber: '#ff9c3a', peach: '#ffc48a', lilac: '#c79ae0', blue: '#8fa8ff', red: '#d8594a', text: '#ffd9a8' };
    const rr = (x, y, rw, rh, r, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, rw, rh, r); g.fill(); };
    // tall narrow lettering without needing a font file
    const label = (s, x, y, size, col, align = 'left', squeeze = 0.72) => {
      g.save();
      g.translate(x, y); g.scale(squeeze, 1);
      g.font = `700 ${size}px "Arial Narrow", Arial, sans-serif`;
      g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col;
      g.fillText(s, 0, 0);
      g.restore();
    };
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    // the two elbows: a thick corner with a round inner edge
    const elbow = (y, dir, col) => {
      g.save();
      g.translate(24, y); g.scale(1, dir);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 150); g.lineTo(0, 70); g.arcTo(0, 0, 70, 0, 70);
      g.lineTo(330, 0); g.lineTo(330, 46); g.lineTo(210, 46);
      g.arcTo(170, 46, 170, 86, 40); g.lineTo(170, 150);
      g.closePath(); g.fill();
      g.restore();
    };
    elbow(24, 1, C.amber);
    elbow(h - 24, -1, C.lilac);
    // top and bottom bars
    let x = 364;
    for (const [bw, col] of [[150, C.peach], [60, C.red], [210, C.blue]]) { rr(x, 24, bw, 46, 0, col); x += bw + 10; }
    label('REAT KAY', w - 24, 48, 58, C.amber, 'right');
    x = 364;
    for (const [bw, col] of [[90, C.amber], [300, C.peach], [70, C.lilac]]) { rr(x, h - 70, bw, 46, 0, col); x += bw + 10; }
    rr(x, h - 70, w - 24 - x, 46, [0, 23, 23, 0], C.red);
    // the side column
    [['03-0711', C.peach, 96], ['47-1138', C.blue, 74], ['20-0042', C.red, 96], ['88-1701', C.amber, 0]].reduce((y, [s, col, bh], i, all) => {
      const hh = i === all.length - 1 ? h - 184 - y : bh;
      rr(24, y, 170, hh, 0, col);
      label(s, 182, y + hh - 20, 28, '#000', 'right');
      return y + hh + 10;
    }, 184);
    // the one thing it has to say
    label('PERSONAL LOG', 250, 176, 40, C.lilac);
    rr(560, 162, 440, 26, 13, C.lilac);
    label('Remember me', 250, 300, 128, C.text, 'left', 0.88);
    label('as silly dude', 250, 432, 128, C.text, 'left', 0.88);
    for (let i = 0; i < 6; i++) rr(250 + i * 70, 538, 58, 26, 13, [C.amber, C.peach, C.blue, C.lilac, C.amber, C.red][i]);
    label('END OF ENTRY', w - 24, 552, 40, C.amber, 'right');
  });
}

export function buildQuarters(env, kit) {
  const { newScene, buildPit, buildLift, dot } = kit;
  const scene = newScene(env, 0x14100c, 0.004);
  scene.environmentIntensity = 0.38;
  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = seeded(303);

  // ---------------------------------------------------------------- materials
  const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const glowMat = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  const planks = plankTex();
  planks.repeat.set(0.25, 0.25);
  const grain = plankTex();
  grain.repeat.set(0.6, 0.3);
  const panels = panelTex();
  panels.repeat.set(0.4, 0.4);
  const weave = fabricTex();
  const M = {
    floor: std(0xd2b190, 0.58, 0, { map: planks }),
    wall: std(0xe0c8ba, 0.7, 0.05, { map: panels }),
    ceil: std(0xc4ac9c, 0.85, 0, { map: panels, side: THREE.BackSide }),
    shaft: std(0x20262e, 0.5, 0.7, { side: THREE.DoubleSide }),
    steel: std(0x3a424c, 0.35, 0.8),
    white: std(0xd8d4ca, 0.45, 0.05),
    trim: std(0x2a2724, 0.5, 0.4),
    wood: std(0xc99a68, 0.5, 0, { map: grain }),
    darkWood: std(0x7a5638, 0.55, 0, { map: grain }),
    brass: std(0xc99a4e, 0.28, 0.95),
    chrome: std(0xd6dde6, 0.18, 1),
    sofa: std(0x4f7a6e, 0.92, 0, { map: weave }),
    rust: std(0xb5542f, 0.92, 0, { map: weave }),
    ochre: std(0xd39a3a, 0.92, 0, { map: weave }),
    cream: std(0xe6dcc6, 0.92, 0, { map: weave }),
    navy: std(0x35506e, 0.92, 0, { map: weave }),
    soil: std(0x2c1d14, 1),
    clay: std(0xb0623e, 0.8),
    stone: std(0x4a4d4c, 0.35, 0.1),
    glass: std(0x0c1a2a, 0.04, 0.9, { transparent: true, opacity: 0.1, depthWrite: false }),
  };
  const warm = glowMat(0xffb26a, 2.0);
  const lampMat = glowMat(0xffc488, 2.3);
  const growMat = glowMat(0xfff0e2, 1.9);
  const flow = flowTex();
  flow.repeat.set(4, 1);
  const waterMat = new THREE.MeshBasicMaterial({ map: flow, color: new THREE.Color(0.8, 0.95, 0.95) });

  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const rbox = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const cyl = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
  const cast = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  // many copies of one part, gathered first and drawn in one call
  const batch = (geo, mat, { shadow = false } = {}) => {
    const list = [];
    const o = new THREE.Object3D();
    return {
      put(x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0, color = null) {
        o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz, 'YXZ'); o.updateMatrix();
        list.push([o.matrix.clone(), color]);
      },
      done() {
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        const tinted = list.some((l) => l[1]);
        const white = new THREE.Color(1, 1, 1);
        list.forEach(([m, c], i) => { im.setMatrixAt(i, m); if (tinted) im.setColorAt(i, c || white); });
        im.castShadow = shadow;
        im.receiveShadow = true;
        scene.add(im);
        return im;
      },
    };
  };
  // soft contact shadows, so nothing seems to float
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false });
  const blobs = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat);
  const blob = (x, z, w, d = w, y = 0.012) => blobs.put(x, y, z, w, 1, d);

  const point = (c, i, dist, x, y, z) => { const l = new THREE.PointLight(c, i, dist, 1.6); l.position.set(x, y, z); scene.add(l); return l; };

  // colliders for walking: circles and boxes
  const circles = [];
  const rects = [];
  const colC = (x, z, r) => circles.push({ x, z, r });
  const colR = (x0, x1, z0, z1) => rects.push({ x0, x1, z0, z1 });

  // ---------------------------------------------------------------- the shell
  const pz = D / 2 - 2.4;
  const half = 3.4 / 2 + 0.05;
  const plan = new THREE.Shape([[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const ceil = add(new THREE.ShapeGeometry(plan.clone()), M.ceil, 0, H, 0, -Math.PI / 2);
  ceil.castShadow = true;
  plan.holes.push(new THREE.Path([[-half, -pz - half], [-half, -pz + half], [half, -pz + half], [half, -pz - half]].map(([x, y]) => new THREE.Vector2(x, y))));
  const floor = add(new THREE.ShapeGeometry(plan), M.floor, 0, 0, 0, -Math.PI / 2);
  floor.receiveShadow = true;
  buildPit(scene, pz, M.shaft);
  const lift = buildLift(scene, pz, M);
  const wallGeo = (w) => {
    const g = new THREE.PlaneGeometry(w, H);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * H);
    return g;
  };
  for (const s of [-1, 1]) cast(add(wallGeo(D), M.wall, s * W / 2, H / 2, 0, 0, -s * Math.PI / 2));
  cast(add(wallGeo(W), M.wall, 0, H / 2, D / 2, 0, Math.PI));

  // the window wall: one thick panel with four rounded openings
  {
    const s = new THREE.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
    const total = WIN.n * WIN.w + (WIN.n - 1) * WIN.gap;
    for (let i = 0; i < WIN.n; i++) {
      const x = -total / 2 + i * (WIN.w + WIN.gap);
      s.holes.push(roundRect(THREE.Path, x, WIN.lo, WIN.w, WIN.hi - WIN.lo, 0.55));
      const f = roundRect(THREE.Shape, x - 0.07, WIN.lo - 0.07, WIN.w + 0.14, WIN.hi - WIN.lo + 0.14, 0.62);
      f.holes.push(roundRect(THREE.Path, x + 0.03, WIN.lo + 0.03, WIN.w - 0.06, WIN.hi - WIN.lo - 0.06, 0.52));
      add(new THREE.ExtrudeGeometry(f, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }), M.brass, 0, 0, -D / 2 + 0.4);
      const gl = add(new THREE.PlaneGeometry(WIN.w, WIN.hi - WIN.lo), M.glass, x + WIN.w / 2, (WIN.lo + WIN.hi) / 2, -D / 2 + 0.12);
      gl.renderOrder = 2;
    }
    cast(add(new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false, curveSegments: 10 }), M.wall, 0, 0, -D / 2));
    // a cushioned bench under the glass
    cast(add(rbox(13.6, 0.42, 0.72, 0.03), M.wood, 0.4, 0.21, -D / 2 + 0.8));
    for (let i = 0; i < 6; i++) add(rbox(2.2, 0.13, 0.68, 0.05), M.cream, 0.4 + (i - 2.5) * 2.25, 0.48, -D / 2 + 0.8).receiveShadow = true;
    add(box(13.4, 0.03, 0.03), warm, 0.4, 0.05, -D / 2 + 1.18);
    colR(-6.4, 7.2, -D / 2, -D / 2 + 1.16);
  }
  // outside
  const sky = createSpaceBackdrop();
  sky.mesh.scale.setScalar(0.34);
  scene.add(sky.mesh);
  const planet = createOrbitalPlanet();
  planet.group.position.set(-6, -29, -84);
  planet.group.rotation.set(0.25, 0.6, -0.18);
  scene.add(planet.group);

  // ceiling beams with a warm line under each
  const beamZ = [-8.6, -5.2, -1.8, 1.6, 5.0];
  for (const z of beamZ) {
    add(rbox(W, 0.34, 0.34, 0.04), M.darkWood, 0, H - 0.17, z);
    add(box(W - 1.2, 0.02, 0.05), warm, 0, H - 0.35, z);
  }
  // skirting light along both side walls and a wood rail
  for (const s of [-1, 1]) {
    add(box(0.05, 0.16, D), M.darkWood, s * (W / 2 - 0.025), 0.08, 0);
    add(box(0.12, 0.1, D), M.darkWood, s * (W / 2 - 0.06), 4.9, 0);
    add(box(0.03, 0.03, D - 0.6), warm, s * (W / 2 - 0.05), 4.99, 0);
  }

  // ---------------------------------------------------------------- foliage shared by every plant on the deck
  const shared = { uTime: { value: 0 }, uSunView: { value: new THREE.Vector3(0, 0, -1) }, uSunCol: { value: new THREE.Color(0.5, 0.46, 0.38) } };
  const amp = reduced ? 0 : 0.35;
  const leafMat = foliageMaterial(broadLeafTex(), { amp, trans: 0.8, shared });
  const frondMat = foliageMaterial(frondTex(), { amp, trans: 0.7, shared });
  const crownMat = foliageMaterial(leafClusterTex(), { amp: amp * 0.8, trans: 0.9, shared });
  const rosette = (n, w, h, curl, cup, lean, lift0 = 0) => {
    const parts = [];
    for (let i = 0; i < n; i++) {
      const g = bentPlane(w, h, 4, curl, cup);
      const inner = i % 2;
      g.scale(1 - inner * 0.25, 1 - inner * 0.2, 1);
      g.translate(0, lift0, 0);
      g.rotateX(-lean + inner * lean * 0.55);
      g.rotateY((i / n) * Math.PI * 2 + inner * 0.2);
      parts.push(g);
    }
    return mergeGeometries(parts);
  };
  const lettuce = batch(rosette(10, 0.26, 0.3, 1.1, 0.9, 0.85), leafMat);
  const herb = batch(rosette(9, 0.17, 0.42, 1.3, 0, 0.55), frondMat);
  const chard = batch(rosette(6, 0.2, 0.46, 0.9, 0.5, 0.4), leafMat);
  const fern = batch(rosette(10, 0.4, 1.05, 1.6, 0, 0.6), frondMat, { shadow: true });
  const bigLeaf = batch(rosette(7, 0.55, 1.15, 1.3, 0.35, 0.55, 0.2), leafMat, { shadow: true });
  const berry = batch(new THREE.SphereGeometry(1, 10, 8), std(0xffffff, 0.35));
  const RED = new THREE.Color(0xd8231a), ORANGE = new THREE.Color(0xff8a1c);
  // the leaf textures are already green: keep the tints pale, or the grade turns them neon
  const LEAF = new THREE.Color(1.25, 0.86, 1.3);
  const tint = (h, s, l) => new THREE.Color().setHSL(h, s * 0.3, l).multiplyScalar(1.6).multiply(LEAF);

  // ---------------------------------------------------------------- hydroponic racks along the left wall
  const RX = -W / 2 + 0.78;
  const RACKS = [-9.0, -5.4, -1.8, 1.8];
  const TIERS = [0.55, 1.55, 2.55, 3.55];
  const LEN = 3.3;
  {
    const post = batch(box(0.06, 4.25, 0.06), M.white, { shadow: true });
    const tray = batch(rbox(0.96, 0.17, LEN, 0.05), M.white, { shadow: true });
    const lid = batch(box(0.84, 0.02, LEN - 0.14), M.soil);
    const strip = batch(box(0.07, 0.025, LEN - 0.3), growMat);
    const hood = batch(box(0.7, 0.05, LEN - 0.1), M.white);
    const tube = batch(cyl(0.028, 0.028, LEN - 0.1, 10).rotateX(Math.PI / 2), waterMat);
    const riser = batch(cyl(0.035, 0.035, 4.1, 10), M.brass);
    const names = ['LEAFY GREENS', 'KITCHEN HERBS', 'RED LETTUCE', 'STRAWBERRIES'];
    RACKS.forEach((z, k) => {
      for (const sx of [-0.42, 0.42]) for (const sz of [-1, 1]) post.put(RX + sx, 2.12, z + sz * (LEN / 2 - 0.05));
      riser.put(RX + 0.5, 2.05, z + LEN / 2 + 0.1);
      TIERS.forEach((y, i) => {
        tray.put(RX, y, z);
        lid.put(RX, y + 0.085, z);
        tube.put(RX + 0.5, y - 0.02, z);
        hood.put(RX, y + 0.86, z);
        strip.put(RX + 0.24, y + 0.825, z);
        strip.put(RX - 0.2, y + 0.825, z);
        const kind = (i + k) % 4;
        const n = kind === 1 ? 10 : 8;
        for (const row of [-0.24, 0.2]) for (let j = 0; j < n; j++) {
          const pz0 = z + ((j + 0.5) / n - 0.5) * (LEN - 0.25) + (rnd() - 0.5) * 0.05;
          const x = RX + row + (rnd() - 0.5) * 0.05;
          const s = 0.95 + rnd() * 0.35, ry = rnd() * 6.28;
          if (kind === 0) chard.put(x, y + 0.09, pz0, s, s, s, ry, 0, 0, tint(0.27 + rnd() * 0.05, 0.4, 0.5));
          else if (kind === 1) herb.put(x, y + 0.09, pz0, s, s, s, ry, 0, 0, tint(0.24 + rnd() * 0.1, 0.35, 0.52));
          else if (kind === 2) lettuce.put(x, y + 0.09, pz0, s, s, s, ry, 0, 0, rnd() < 0.7 ? new THREE.Color(3.2, 0.32, 2.4) : tint(0.25, 0.5, 0.55));
          else {
            lettuce.put(x, y + 0.09, pz0, s * 0.95, s, s * 0.95, ry, 0, 0, tint(0.3, 0.45, 0.45));
            if (row > 0) for (let b = 0; b < 3; b++) berry.put(RX + 0.42 + rnd() * 0.12, y + 0.06 + rnd() * 0.16, pz0 + (rnd() - 0.5) * 0.3, 0.032, 0.042, 0.032, 0, 0, 0, RED);
          }
        }
      });
      const tag = canvasTex(512, 64, (g, w, h) => {
        g.fillStyle = '#20302a'; g.fillRect(0, 0, w, h);
        g.font = '600 30px Consolas, monospace'; g.textBaseline = 'middle';
        g.fillStyle = '#e8c98a'; g.fillText(`G${k + 1}`, 16, h / 2 + 2);
        g.fillStyle = '#d9ecd6'; g.fillText(names[k], 92, h / 2 + 2);
      });
      add(new THREE.PlaneGeometry(1.7, 0.21), new THREE.MeshBasicMaterial({ map: tag }), RX + 0.49, 4.32, z, 0, Math.PI / 2);
      blob(RX, z, 1.7, 4.2);
    });
    [post, tray, lid, strip, hood, tube, riser].forEach((b) => b.done());
    // supply line over the racks
    add(cyl(0.06, 0.06, 15.4, 12), M.brass, RX + 0.5, 4.15, -2.7, Math.PI / 2);
    colR(-W / 2, RX + 0.52, -10.8, 3.6);
  }

  // ---------------------------------------------------------------- grow towers: planted columns standing in water
  const towers = [[-6.7, -8.6], [-5.7, -6.1], [-6.8, -3.4], [-5.9, -0.5], [-6.9, 2.2]];
  {
    const column = batch(cyl(0.17, 0.2, 3.5, 20), M.white, { shadow: true });
    const tub = batch(cyl(0.56, 0.48, 0.5, 32, 1), M.white, { shadow: true });
    const rim = batch(new THREE.TorusGeometry(0.54, 0.035, 8, 40).rotateX(Math.PI / 2), M.brass);
    const pool = batch(new THREE.CircleGeometry(0.52, 32).rotateX(-Math.PI / 2), waterMat);
    const cup = batch(cyl(0.075, 0.05, 0.14, 10), M.white);
    const cap = batch(new THREE.SphereGeometry(0.18, 18, 8, 0, 7, 0, Math.PI / 2), M.brass);
    towers.forEach(([x, z], k) => {
      column.put(x, 2.1, z);
      tub.put(x, 0.25, z);
      rim.put(x, 0.5, z);
      pool.put(x, 0.485, z);
      cap.put(x, 3.85, z);
      blob(x, z, 1.9);
      colC(x, z, 0.56);
      for (let i = 0; i < 40; i++) {
        const a = i * 2.05 + k;
        const y = 0.85 + (i / 40) * 2.85;
        const cx = x + Math.cos(a) * 0.23, cz = z + Math.sin(a) * 0.23;
        cup.put(cx, y, cz, 1, 1, 1, -a + Math.PI / 2, 0.75);
        const px = x + Math.cos(a) * 0.29, pzz = z + Math.sin(a) * 0.29;
        const s = 0.8 + rnd() * 0.4;
        const kind = (k + Math.floor(i / 10)) % 3;
        const args = [px, y + 0.05, pzz, s, s, s, -a + Math.PI / 2, 0.7, 0];
        if (kind === 0) lettuce.put(...args, tint(0.24 + rnd() * 0.05, 0.5, 0.56));
        else if (kind === 1) herb.put(...args, tint(0.3, 0.4, 0.5));
        else {
          lettuce.put(...args, rnd() < 0.5 ? new THREE.Color(3.0, 0.36, 2.2) : tint(0.28, 0.5, 0.5));
          if (rnd() < 0.6) berry.put(x + Math.cos(a) * 0.42, y - 0.03, z + Math.sin(a) * 0.42, 0.04, 0.04, 0.04, 0, 0, 0, RED);
        }
      }
    });
    [column, tub, rim, pool, cup, cap].forEach((b) => b.done());
  }

  // ---------------------------------------------------------------- the citrus tree, in a round planter with a bench
  {
    const { x, z, r } = TREE;
    cast(add(cyl(r, r - 0.1, 0.62, 56), M.white, x, 0.31, z));
    add(new THREE.CircleGeometry(r - 0.08, 48), M.soil, x, 0.625, z, -Math.PI / 2).receiveShadow = true;
    const seat = new THREE.Shape();
    seat.absarc(0, 0, r + 0.42, 0, Math.PI * 2, false);
    const inner = new THREE.Path();
    inner.absarc(0, 0, r - 0.06, 0, Math.PI * 2, true);
    seat.holes.push(inner);
    cast(add(new THREE.ExtrudeGeometry(seat, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 40 }), M.wood, x, 0.44, z, -Math.PI / 2));
    add(new THREE.TorusGeometry(r + 0.12, 0.018, 6, 72), warm, x, 0.38, z, Math.PI / 2);
    blob(x, z, 4.6);
    colC(x, z, r + 0.42);
    // trunk and branches as tubes, the crown as crossed leaf cards round the branch ends
    const v = (a, b, c) => new THREE.Vector3(a, b, c);
    const bark = std(0x6b4c35, 0.95);
    const limb = (pts, r0) => cast(add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, r0, 10), bark, x, 0.58, z));
    limb([v(0, -0.1, 0), v(0.08, 0.6, 0.03), v(-0.05, 1.25, 0.05), v(0.06, 1.95, 0)], 0.115);
    const ends = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const reach = 0.75 + rnd() * 0.45, up = 2.45 + rnd() * 0.75;
      const e = v(Math.cos(a) * reach, up, Math.sin(a) * reach);
      limb([v(0, 1.2 + (i % 3) * 0.22, 0.03), v(e.x * 0.45, 1.9 + (i % 2) * 0.2, e.z * 0.45), e], 0.045);
      ends.push(e);
    }
    ends.push(v(0, 3.3, 0), v(0.1, 2.75, 0.1));
    const crown = batch(new THREE.PlaneGeometry(1, 1), crownMat, { shadow: true });
    for (const e of ends) {
      for (let k = 0; k < 15; k++) {
        const d = v(rnd() - 0.5, (rnd() - 0.5) * 0.8, rnd() - 0.5).multiplyScalar(1.15);
        const s = 0.6 + rnd() * 0.45;
        const l = 0.42 + (d.y + 0.5) * 0.22;
        crown.put(x + e.x + d.x, 0.58 + e.y + d.y, z + e.z + d.z, s, s, s, rnd() * 6.28, (rnd() - 0.5) * 2, rnd() * 6.28, tint(0.27, 0.3, l));
      }
      for (let k = 0; k < 4; k++) {
        const a = rnd() * 6.28;
        berry.put(x + e.x + Math.cos(a) * 0.55, 0.58 + e.y - 0.15 - rnd() * 0.4, z + e.z + Math.sin(a) * 0.55, 0.078, 0.078, 0.078, 0, 0, 0, ORANGE);
      }
    }
    crown.done();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, rr = 0.8 + (i % 2) * 0.12;
      (i % 3 === 0 ? bigLeaf : fern).put(x + Math.cos(a) * rr, 0.6, z + Math.sin(a) * rr, 0.5 + rnd() * 0.15, undefined, undefined, rnd() * 6.28);
    }
  }

  // ---------------------------------------------------------------- the lounge
  const pillowGeo = rbox(0.46, 0.46, 0.17, 0.08);
  {
    const { x, z } = LOUNGE;
    add(new THREE.CircleGeometry(3.05, 64), std(0xffffff, 1, 0, { map: rugTex() }), x, 0.014, z, -Math.PI / 2).receiveShadow = true;
    // a curved sofa in cushions, its back to the window, open toward the room
    const sector = (ri, ro, a, b, h, y, mat, bevel = 0.05) => {
      const s = new THREE.Shape();
      const pa = bevel / ((ri + ro) / 2);
      s.absarc(0, 0, ro - bevel, a + pa, b - pa, false);
      s.absarc(0, 0, ri + bevel, b - pa, a + pa, true);
      const g = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 });
      return cast(add(g, mat, x, y + bevel, z, -Math.PI / 2));
    };
    const A0 = THREE.MathUtils.degToRad(-32), A1 = THREE.MathUtils.degToRad(154), N = 6;
    sector(1.85, 2.8, A0, A1, 0.2, 0.06, M.darkWood, 0.02);
    for (let i = 0; i < N; i++) {
      const a = A0 + ((A1 - A0) * i) / N, b = A0 + ((A1 - A0) * (i + 1)) / N;
      sector(1.72, 2.62, a, b, 0.24, 0.25, M.sofa, 0.065);
      sector(2.5, 2.82, a, b, 0.62, 0.3, M.sofa, 0.075);
      const m = (a + b) / 2;
      colC(x + Math.cos(m) * 2.35, z - Math.sin(m) * 2.35, 0.62);
      blob(x + Math.cos(m) * 2.35, z - Math.sin(m) * 2.35, 1.8, 1.8, 0.02);
    }
    for (const [deg, mat, off] of [[-22, M.rust, 0], [-8, M.cream, 0.1], [52, M.ochre, 0], [84, M.rust, 0], [96, M.cream, 0.1], [142, M.ochre, 0]]) {
      const a = THREE.MathUtils.degToRad(deg);
      const p = cast(add(pillowGeo, mat, x + Math.cos(a) * (2.34 - off), 0.7, z - Math.sin(a) * (2.34 - off)));
      p.rotation.set(-0.3, a + Math.PI * 1.5, (rnd() - 0.5) * 0.4, 'YXZ');
    }
    // a throw blanket over the backrest
    sector(2.46, 2.86, 1.05, 1.32, 0.66, 0.3, M.cream, 0.08);
    // the table: a wood disc on a brass drum, with mugs, books and a plant
    cast(add(cyl(0.8, 0.78, 0.07, 56), M.wood, x, 0.42, z));
    cast(add(cyl(0.42, 0.5, 0.36, 40), M.brass, x, 0.2, z));
    blob(x, z, 2.3, 2.3, 0.02);
    colC(x, z, 0.8);
    const mug = (mx, my, mz, mat, ry = 0) => {
      add(cyl(0.045, 0.04, 0.1, 18), mat, mx, my + 0.05, mz);
      add(new THREE.CircleGeometry(0.038, 16), std(0x2a140a, 0.2), mx, my + 0.095, mz, -Math.PI / 2);
      add(new THREE.TorusGeometry(0.028, 0.009, 6, 14), mat, mx + Math.cos(ry) * 0.05, my + 0.05, mz - Math.sin(ry) * 0.05, 0, ry);
    };
    mug(x + 0.38, 0.455, z + 0.3, M.clay, 0.6);
    mug(x - 0.44, 0.455, z - 0.12, M.white, 2.4);
    [[M.navy, 0], [M.rust, 0.22], [M.cream, -0.1]].forEach(([mat, ry], i) => add(box(0.3, 0.035, 0.22), mat, x - 0.18, 0.475 + i * 0.037, z + 0.38, 0, ry));
    add(cyl(0.11, 0.08, 0.15, 20), M.clay, x + 0.12, 0.53, z - 0.25);
    herb.put(x + 0.12, 0.6, z - 0.25, 1, 1, 1, 0.4, 0, 0, tint(0.3, 0.4, 0.5));
    // two poufs on the open side
    for (const [px, pzz, mat] of [[x - 2.0, z + 1.75, M.ochre], [x + 0.35, z + 2.35, M.rust]]) {
      const p = cast(add(new THREE.SphereGeometry(0.42, 28, 18), mat, px, 0.24, pzz));
      p.scale.y = 0.56;
      blob(px, pzz, 1.3, 1.3, 0.02);
      colC(px, pzz, 0.42);
    }
    // three pendants of different length
    for (const [dx, dz, y, r] of [[-0.55, 0.15, 3.35, 0.3], [0.25, -0.4, 3.75, 0.22], [0.6, 0.35, 3.05, 0.25]]) {
      add(cyl(0.012, 0.012, H - y - r * 0.6, 6), M.trim, x + dx, (H + y + r * 0.6) / 2, z + dz);
      add(new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xb0623e, 0.55, 0.1, { side: THREE.DoubleSide }), x + dx, y, z + dz);
      add(new THREE.SphereGeometry(r * 0.42, 18, 12), lampMat, x + dx, y + 0.02, z + dz);
    }
    // a guitar leaning on the end of the bench
    const gt = new THREE.Group();
    gt.position.set(-5.0, 0.03, -10.45);
    gt.rotation.set(-0.24, 0.35, 0.05);
    scene.add(gt);
    const body = new THREE.Shape();
    body.moveTo(0, 0);
    body.bezierCurveTo(0.27, 0, 0.27, 0.32, 0.15, 0.36);
    body.bezierCurveTo(0.13, 0.4, 0.21, 0.42, 0.19, 0.54);
    body.bezierCurveTo(0.17, 0.66, 0.06, 0.66, 0, 0.64);
    body.bezierCurveTo(-0.06, 0.66, -0.17, 0.66, -0.19, 0.54);
    body.bezierCurveTo(-0.21, 0.42, -0.13, 0.4, -0.15, 0.36);
    body.bezierCurveTo(-0.27, 0.32, -0.27, 0, 0, 0);
    cast(add(new THREE.ExtrudeGeometry(body, { depth: 0.1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), std(0xd48a3e, 0.3), 0, 0, 0, 0, 0, 0, gt));
    add(new THREE.CircleGeometry(0.06, 24), std(0x120a06, 0.9), 0, 0.42, 0.114, 0, 0, 0, gt);
    add(box(0.055, 0.62, 0.03), M.darkWood, 0, 0.8, 0.12, 0, 0, 0, gt);
    add(box(0.08, 0.17, 0.025), M.darkWood, 0, 1.18, 0.11, -0.12, 0, 0, gt);
    add(box(0.12, 0.02, 0.02), M.darkWood, 0, 0.2, 0.12, 0, 0, 0, gt);
  }

  // ---------------------------------------------------------------- the galley: counter on the wall, a bar toward the lounge
  const GX = W / 2;
  {
    const z0 = -10.9, z1 = -4.3, zc = (z0 + z1) / 2, len = z1 - z0;
    cast(add(box(0.68, 0.88, len), std(0x4c6a5c, 0.6), GX - 0.36, 0.44, zc));
    cast(add(rbox(0.78, 0.06, len + 0.06, 0.02), M.wood, GX - 0.39, 0.92, zc));
    const doorB = batch(rbox(0.03, 0.72, 0.98, 0.012), std(0x58786a, 0.55));
    const pull = batch(box(0.025, 0.02, 0.34), M.brass);
    const upper = batch(rbox(0.42, 0.85, 1.04, 0.02), std(0x58786a, 0.55), { shadow: true });
    for (let i = 0; i < 6; i++) {
      const z = z0 + (i + 0.5) * (len / 6);
      doorB.put(GX - 0.71, 0.45, z);
      pull.put(GX - 0.74, 0.72, z);
      if (i !== 2 && i !== 3) { upper.put(GX - 0.22, 2.45, z); pull.put(GX - 0.445, 2.1, z); }
    }
    [doorB, pull, upper].forEach((b) => b.done());
    // tiled splashback with a light under the cupboards
    const tile = canvasTex(256, 256, (g, w) => {
      g.fillStyle = '#b9a688'; g.fillRect(0, 0, w, w);
      const r = seeded(70);
      for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
        const l = 78 + r() * 10;
        g.fillStyle = `hsl(38, 34%, ${l}%)`;
        g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28);
      }
    });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
    tile.repeat.set(7, 1.1);
    add(new THREE.PlaneGeometry(len, 1.08), std(0xffffff, 0.25, 0, { map: tile }), GX - 0.012, 1.49, zc, 0, -Math.PI / 2);
    add(box(0.05, 0.02, len - 0.2), warm, GX - 0.32, 2.01, zc);
    // open shelves in the middle: mugs, jars
    for (const y of [2.18, 2.62]) add(box(0.3, 0.04, 2.16), M.wood, GX - 0.16, y, zc).castShadow = true;
    const jar = batch(cyl(0.055, 0.055, 0.17, 14), std(0xffffff, 0.35));
    const jc = [0xb0623e, 0xe6dcc6, 0x35506e, 0xd39a3a, 0x58786a].map((c) => new THREE.Color(c));
    for (const y of [2.2, 2.64]) for (let i = 0; i < 11; i++) jar.put(GX - 0.17, y + 0.085, zc - 0.95 + i * 0.19, 1, 0.65 + rnd() * 0.5, 1, 0, 0, 0, jc[Math.floor(rnd() * 5)]);
    jar.done();
    // the coffee machine
    const cm = new THREE.Group();
    cm.position.set(GX - 0.42, 0.95, zc - 0.55);
    cm.rotation.y = -Math.PI / 2;
    scene.add(cm);
    cast(add(rbox(0.6, 0.13, 0.42, 0.02), M.chrome, 0, 0.065, 0.02, 0, 0, 0, cm));
    cast(add(rbox(0.6, 0.42, 0.2, 0.03), std(0xa8321c, 0.25, 0.2), 0, 0.3, -0.1, 0, 0, 0, cm));
    cast(add(rbox(0.62, 0.13, 0.42, 0.03), M.chrome, 0, 0.5, 0.02, 0, 0, 0, cm));
    for (const s of [-0.14, 0.14]) {
      add(cyl(0.045, 0.04, 0.07, 18), M.chrome, s, 0.41, 0.1, 0, 0, 0, cm);
      add(cyl(0.013, 0.016, 0.19, 10), M.darkWood, s, 0.385, 0.22, Math.PI / 2, 0, 0, cm);
      add(cyl(0.04, 0.034, 0.075, 16), M.cream, s, 0.17, 0.1, 0, 0, 0, cm);
    }
    add(new THREE.CircleGeometry(0.035, 20), glowMat(0xffe2b0, 1.5), 0, 0.5, 0.232, 0, 0, 0, cm);
    // sink, kettle, fruit
    add(rbox(0.44, 0.03, 0.66, 0.012), M.chrome, GX - 0.42, 0.945, zc + 1.7);
    add(box(0.34, 0.01, 0.54), M.trim, GX - 0.42, 0.964, zc + 1.7);
    const tapCurve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.34, 0], [-0.09, 0.42, 0], [-0.2, 0.36, 0], [-0.2, 0.28, 0]].map((p) => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(tapCurve, 24, 0.015, 8), M.brass, GX - 0.16, 0.95, zc + 1.7);
    // the bar
    const bx = 7.35, b0 = -9.7, b1 = -5.2, bc = (b0 + b1) / 2;
    const slat = batch(box(0.05, 0.94, 0.07), M.darkWood);
    cast(add(box(0.6, 0.98, b1 - b0), M.trim, bx, 0.49, bc));
    for (let z = b0 + 0.06; z < b1; z += 0.13) slat.put(bx - 0.31, 0.49, z);
    for (let k = -0.24; k < 0.3; k += 0.13) slat.put(bx + k, 0.49, b1 + 0.02, 1, 1, 1, Math.PI / 2);
    slat.done();
    cast(add(rbox(1.0, 0.07, b1 - b0 + 0.3, 0.03), M.stone, bx - 0.08, 1.02, bc));
    add(box(0.02, 0.025, b1 - b0), warm, bx - 0.36, 0.955, bc);
    blob(bx, bc, 1.8, 6);
    colR(bx - 0.56, bx + 0.36, b0 - 0.15, b1 + 0.15);
    colR(GX - 0.8, GX, z0 - 1, z1);
    add(cyl(0.2, 0.11, 0.1, 28), M.clay, bx, 1.1, b1 - 0.5);
    for (const [dx, dy, dz] of [[-0.07, 0.17, 0.02], [0.07, 0.17, 0.05], [0, 0.17, -0.08], [0, 0.26, 0.01]]) berry.put(bx + dx, 1.02 + dy, b1 - 0.5 + dz, 0.075, 0.075, 0.075, 0, 0, 0, ORANGE);
    for (const z of [-8.9, -7.45, -6.0]) {
      const sx = bx - 0.95;
      cast(add(cyl(0.21, 0.19, 0.09, 28), M.rust, sx, 0.74, z));
      add(cyl(0.025, 0.025, 0.7, 10), M.brass, sx, 0.36, z);
      add(cyl(0.19, 0.21, 0.025, 28), M.trim, sx, 0.013, z);
      add(new THREE.TorusGeometry(0.13, 0.01, 6, 24), M.brass, sx, 0.28, z, Math.PI / 2);
      blob(sx, z, 0.8);
      colC(sx, z, 0.2);
      add(cyl(0.01, 0.01, H - 2.75, 6), M.trim, bx, (H + 2.75) / 2, z);
      add(new THREE.ConeGeometry(0.2, 0.2, 28, 1, true), std(0xc99a4e, 0.35, 0.8, { side: THREE.DoubleSide }), bx, 2.68, z);
      add(new THREE.SphereGeometry(0.065, 14, 10), lampMat, bx, 2.6, z);
    }
  }

  // ---------------------------------------------------------------- the bunks: six rounded niches with a light each
  {
    const z0 = -2.9, cw = 2.42, n = 3, depth = 1.25;
    const len = cw * n, fx = GX - depth;
    const s = new THREE.Shape([[0, 0], [len, 0], [len, 2.95], [0, 2.95]].map(([x, y]) => new THREE.Vector2(x, y)));
    const mats = [M.navy, M.rust, M.ochre, M.sofa, M.cream, M.navy];
    const lipY = [0.42, 1.72];
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const u = i * cw + 0.14, y = lipY[j], w = cw - 0.28, h = 1.08;
      s.holes.push(roundRect(THREE.Path, u, y, w, h, 0.24));
      const zc = z0 + i * cw + cw / 2;
      add(box(depth - 0.1, 0.05, cw), M.wood, GX - depth / 2, y - 0.03, zc);
      cast(add(rbox(0.98, 0.17, w - 0.04, 0.06), M.cream, GX - 0.58, y + 0.08, zc));
      add(rbox(1.0, 0.1, w * 0.62, 0.05), mats[i * 2 + j], GX - 0.6, y + 0.17, zc + w * 0.17).receiveShadow = true;
      add(rbox(0.6, 0.14, 0.4, 0.07), M.white, GX - 0.55, y + 0.21, zc - w / 2 + 0.3, 0.12);
      add(box(0.03, 0.03, w - 0.5), warm, GX - 0.05, y + 0.92, zc);
      add(box(0.12, 0.02, 0.4), M.wood, GX - 0.07, y + 0.6, zc - 0.5);
    }
    // the front panel stands along z; its shape space runs from high z to low z once turned
    const front = add(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }), M.white, fx, 0, z0 + len, 0, Math.PI / 2);
    cast(front);
    for (let i = 0; i <= n; i++) add(box(depth, 2.95, 0.08), M.white, GX - depth / 2, 1.475, z0 + i * cw);
    add(box(depth + 0.12, 0.08, len + 0.1), M.wood, GX - depth / 2 - 0.04, 2.98, z0 + len / 2).castShadow = true;
    // ladder rungs between the columns
    const rung = batch(cyl(0.018, 0.018, 0.34, 8).rotateX(Math.PI / 2), M.brass);
    const stile = batch(cyl(0.02, 0.02, 2.0, 8), M.brass);
    for (const i of [1, 2]) {
      const z = z0 + i * cw;
      for (const d of [-0.17, 0.17]) stile.put(fx - 0.09, 1.1, z + d);
      for (let k = 0; k < 6; k++) rung.put(fx - 0.09, 0.35 + k * 0.3, z);
    }
    rung.done(); stile.done();
    for (let i = 0; i < 6; i++) fern.put(GX - 0.7, 3.02, z0 + 0.6 + i * 1.22, 0.62 + rnd() * 0.2, undefined, undefined, rnd() * 6);
    blob(fx, z0 + len / 2, 1.2, len + 0.8);
    colR(fx - 0.12, GX, z0 - 0.1, z0 + len + 0.1);

    // lockers, up to Reat's corner
    const locker = batch(rbox(0.6, 2.1, 0.62, 0.025), std(0x7d8f88, 0.5, 0.3), { shadow: true });
    const vent = batch(box(0.012, 0.018, 0.34), M.trim);
    const lk = batch(box(0.03, 0.16, 0.025), M.brass);
    for (let i = 0; i < 3; i++) {
      const z = z0 + len + 0.75 + i * 0.66;
      locker.put(GX - 0.32, 1.07, z);
      for (let k = 0; k < 5; k++) vent.put(GX - 0.625, 1.78 + k * 0.045, z);
      lk.put(GX - 0.635, 1.12, z + 0.22);
    }
    [locker, vent, lk].forEach((b) => b.done());
    colR(GX - 0.66, GX, z0 + len, z0 + len + 2.45);
  }

  // ---------------------------------------------------------------- left of the lift: nutrient tanks and a potting bench
  {
    const cols = [0x3fae7a, 0x3f9ab8, 0xd39a3a];
    cols.forEach((c, i) => {
      const z = 4.75 + i * 0.95, x = -W / 2 + 0.62;
      add(cyl(0.34, 0.34, 1.35, 28), std(c, 0.12, 0, { emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.82 }), x, 0.95, z);
      cast(add(cyl(0.38, 0.4, 0.26, 28), M.white, x, 0.13, z));
      cast(add(cyl(0.38, 0.38, 0.14, 28), M.white, x, 1.7, z));
      add(cyl(0.03, 0.03, 2.4, 10), M.brass, x, 2.95, z);
      blob(x, z, 1.4);
    });
    add(cyl(0.05, 0.05, 3.6, 10), M.brass, -W / 2 + 0.62, 4.15, 5.3, Math.PI / 2);
    colR(-W / 2, -W / 2 + 1.05, 4.3, 7.1);
    cast(add(rbox(0.8, 0.07, 2.6, 0.02), M.wood, -W / 2 + 0.45, 0.92, 9.0));
    for (const z of [7.85, 10.15]) for (const x of [0.12, 0.78]) add(box(0.07, 0.9, 0.07), M.darkWood, -W / 2 + x, 0.45, z);
    add(box(0.7, 0.04, 2.4), M.wood, -W / 2 + 0.45, 0.32, 9.0);
    for (let i = 0; i < 6; i++) {
      const z = 7.95 + i * 0.4, s = 0.85 + rnd() * 0.3;
      add(cyl(0.12 * s, 0.085 * s, 0.2 * s, 18), M.clay, -W / 2 + 0.42 + (i % 2) * 0.16, 0.955 + 0.1 * s, z);
      (i % 2 ? herb : chard).put(-W / 2 + 0.42 + (i % 2) * 0.16, 0.95 + 0.18 * s, z, s);
    }
    blob(-W / 2 + 0.5, 9, 1.4, 3.2);
    colR(-W / 2, -W / 2 + 0.88, 7.6, 10.4);
  }

  // big pots in the corners and by the bar
  for (const [x, z, s, kind] of [[-7.9, -10.9, 1.25, 0], [8.3, -11.0, 1.05, 1], [6.1, -3.9, 1.0, 0], [-3.2, 8.6, 1.1, 1], [9.85, 8.7, 1.1, 0], [-3.4, 11.1, 1.0, 1]]) {
    cast(add(cyl(0.36 * s, 0.26 * s, 0.6 * s, 32), kind ? M.white : M.clay, x, 0.3 * s, z));
    add(new THREE.CircleGeometry(0.33 * s, 28), M.soil, x, 0.585 * s, z, -Math.PI / 2);
    (kind ? fern : bigLeaf).put(x, 0.56 * s, z, s * 1.15, undefined, undefined, rnd() * 6);
    (kind ? fern : bigLeaf).put(x, 0.56 * s, z, s * 0.85, s * 1.35, s * 0.85, rnd() * 6);
    blob(x, z, 1.5 * s);
    colC(x, z, 0.38 * s);
  }

  // hanging planters on two beams, with vines trailing down
  {
    const trough = batch(rbox(2.3, 0.2, 0.3, 0.05), M.white, { shadow: true });
    const cord = batch(cyl(0.008, 0.008, 0.75, 5), M.trim);
    const vineGeo = bentPlane(0.13, 0.17, 2, 0.6, 0.6);
    const vine = batch(vineGeo, leafMat, { shadow: false });
    for (const [x, z] of [[-7.6, -8.6], [-1.6, -8.6], [6.9, -8.6], [-4.4, 1.6], [6.6, 1.6]]) {
      const y = H - 1.15;
      trough.put(x, y, z);
      for (const s of [-1, 1]) cord.put(x + s * 0.95, y + 0.42, z);
      for (let i = 0; i < 4; i++) herb.put(x - 0.85 + i * 0.57, y + 0.08, z, 0.95, 0.95, 0.95, rnd() * 6, 0, 0, tint(0.27, 0.4, 0.5));
      for (let i = 0; i < 9; i++) {
        const vx = x - 1.05 + i * 0.26, side = i % 2 ? 1 : -1;
        const L = 0.45 + rnd() * 1.0;
        for (let k = 0; k < L / 0.075; k++) {
          vine.put(vx + Math.sin(k * 0.5 + i) * 0.05, y + 0.08 - k * 0.075, z + side * 0.17 + Math.cos(k * 0.7 + i) * 0.03, 0.7 + rnd() * 0.5, undefined, undefined, rnd() * 6.28, -2.2 + rnd() * 0.8, 0, tint(0.26 + rnd() * 0.05, 0.45, 0.45 + rnd() * 0.15));
        }
      }
    }
    [trough, cord, vine].forEach((b) => b.done());
  }

  // ---------------------------------------------------------------- Reat's own corner beside the lift: pictures, a desk and a bed
  {
    const wz = D / 2;
    const load = new THREE.TextureLoader();
    const lit = glowMat(0xffd9a8, 1.6);
    const mount = std(0x8c8478, 0.95);
    // frames hang on the back wall and look into the room
    for (const [file, x, y, w, h] of [['reat-closeup', 7.35, 2.35, 1.19, 1.2], ['reat-sketch', 5.8, 2.35, 0.85, 1.5], ['reat-grimace', 4.2, 2.35, 1.05, 1.4]]) {
      const tex = load.load(`./studio/quarters/${file}.webp`);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      cast(add(rbox(w + 0.2, h + 0.2, 0.06, 0.015), M.darkWood, x, y, wz - 0.035));
      add(new THREE.PlaneGeometry(w + 0.12, h + 0.12), mount, x, y, wz - 0.068, 0, Math.PI);
      add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.62, 0.62, 0.62) }), x, y, wz - 0.071, 0, Math.PI);
      // a small brass picture light over each
      const top = y + h / 2 + 0.24;
      add(cyl(0.022, 0.022, 0.42, 12), M.brass, x, top, wz - 0.17, 0, 0, Math.PI / 2);
      add(box(0.36, 0.012, 0.02), lit, x, top - 0.022, wz - 0.17);
      add(cyl(0.009, 0.009, 0.17, 8), M.brass, x, top, wz - 0.085, Math.PI / 2);
    }

    // the desk, with the terminal turned toward whoever walks up
    const dx = 5.5, dz = wz - 0.52;
    cast(add(rbox(2.3, 0.07, 0.86, 0.03), M.wood, dx, 0.76, dz));
    for (const s of [-1, 1]) cast(add(rbox(0.09, 0.73, 0.74, 0.03), M.darkWood, dx + s * 1.0, 0.365, dz));
    add(box(1.95, 0.34, 0.04), M.darkWood, dx, 0.55, dz + 0.3);
    add(box(1.9, 0.015, 0.02), warm, dx, 0.718, dz - 0.36);
    blob(dx, dz, 3, 1.7);
    colR(dx - 1.15, dx + 1.15, wz - 0.95, wz);
    const pc = new THREE.Group();
    pc.position.set(dx, 0.795, dz - 0.06);
    pc.rotation.y = Math.PI;
    scene.add(pc);
    const shell = std(0x24262b, 0.35, 0.5);
    cast(add(rbox(0.74, 0.045, 0.4, 0.02), shell, 0, 0.023, 0.06, 0, 0, 0, pc));
    const lid = new THREE.Group();
    lid.position.set(0, 0.04, -0.1);
    lid.rotation.x = -0.24;
    pc.add(lid);
    cast(add(rbox(0.8, 0.57, 0.05, 0.025), shell, 0, 0.29, 0, 0, 0, 0, lid));
    add(new THREE.PlaneGeometry(0.742, 0.51), new THREE.MeshBasicMaterial({ map: deskScreenTex(), color: new THREE.Color(0.95, 0.95, 0.95) }), 0, 0.29, 0.0265, 0, 0, 0, lid);
    [0xff9c3a, 0xc79ae0, 0x8fa8ff, 0xffc48a, 0xd8594a].forEach((c, i) => add(box(0.1, 0.006, 0.05), glowMat(c, 0.8), -0.24 + i * 0.12, 0.047, 0.19, 0, 0, 0, pc));
    // tea, a few books and a lamp
    add(cyl(0.05, 0.04, 0.1, 24), std(0xffffff, 0.08, 0, { transparent: true, opacity: 0.35 }), dx - 0.62, 0.85, dz - 0.12);
    add(cyl(0.043, 0.036, 0.07, 24), std(0x8a4413, 0.2), dx - 0.62, 0.837, dz - 0.12);
    [[M.rust, 0.1], [M.navy, -0.15], [M.ochre, 0.05]].forEach(([mat, ry], i) => cast(add(box(0.3, 0.04, 0.21), mat, dx + 0.78, 0.815 + i * 0.041, dz + 0.1, 0, ry)));
    add(cyl(0.09, 0.1, 0.02, 24), M.brass, dx - 0.9, 0.805, dz + 0.16);
    add(cyl(0.01, 0.01, 0.34, 8), M.brass, dx - 0.9, 0.97, dz + 0.16);
    add(new THREE.SphereGeometry(0.09, 20, 14), lampMat, dx - 0.9, 1.18, dz + 0.16);
    // the chair stands pushed aside, so the screen stays free
    const ch = new THREE.Group();
    ch.position.set(dx + 1.05, 0, dz - 1.15);
    ch.rotation.y = 0.75;
    scene.add(ch);
    cast(add(rbox(0.54, 0.12, 0.52, 0.05), M.rust, 0, 0.48, 0, 0, 0, 0, ch));
    cast(add(rbox(0.52, 0.56, 0.1, 0.05), M.rust, 0, 0.84, -0.25, -0.14, 0, 0, ch));
    add(cyl(0.03, 0.03, 0.4, 12), M.brass, 0, 0.23, 0, 0, 0, 0, ch);
    add(cyl(0.25, 0.27, 0.03, 32), M.trim, 0, 0.016, 0, 0, 0, 0, ch);
    blob(dx + 1.05, dz - 1.15, 1.1);
    colC(dx + 1.05, dz - 1.15, 0.28);

    // the bed along the wall, headboard in the corner
    const bx = GX - 1.2, bz = wz - 0.82;
    cast(add(rbox(2.25, 0.26, 1.5, 0.04), M.darkWood, bx, 0.23, bz));
    add(box(2.05, 0.02, 1.3), warm, bx, 0.07, bz);
    cast(add(rbox(2.14, 0.24, 1.4, 0.09), M.cream, bx, 0.45, bz));
    cast(add(rbox(1.45, 0.14, 1.48, 0.07), M.navy, bx - 0.36, 0.54, bz));
    cast(add(rbox(0.42, 0.155, 1.49, 0.07), M.ochre, bx - 0.78, 0.545, bz));
    for (const s of [-1, 1]) add(rbox(0.42, 0.17, 0.6, 0.08), M.white, bx + 0.78, 0.63, bz + s * 0.34, 0, 0, 0.22).castShadow = true;
    cast(add(rbox(0.1, 1.05, 1.56, 0.04), M.darkWood, GX - 0.07, 0.6, bz));
    add(box(0.02, 0.025, 1.3), warm, GX - 0.13, 1.08, bz);
    blob(bx, bz, 3, 2.3);
    colR(bx - 1.13, GX, bz - 0.75, wz);
    point(0xffc890, 12, 7, 6.4, 3.0, wz - 2.2);
  }

  // the deck name over the lift
  {
    const t = canvasTex(1024, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center';
      g.fillStyle = '#ffe6c0';
      g.font = 'italic 400 118px Georgia, "Times New Roman", serif';
      g.fillText('Living Quarters', w / 2, 130);
      g.font = '600 32px Consolas, monospace';
      g.fillText('DECK 03   MIND THE PLANTS', w / 2, 205);
    });
    add(new THREE.PlaneGeometry(4.8, 1.2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.3) }), 0, 3.5, D / 2 - 0.08, 0, Math.PI);
  }
  [lettuce, herb, chard, fern, bigLeaf, berry, blobs].forEach((b) => b.done());

  // ---------------------------------------------------------------- pollen in the sunlight
  const N = 220;
  const dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { dp[i * 3] = (rnd() - 0.5) * 17; dp[i * 3 + 1] = 0.4 + rnd() * 5; dp[i * 3 + 2] = -11 + rnd() * 16; }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dot(), color: 0xffdca8, size: 0.03, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // ---------------------------------------------------------------- light
  scene.add(new THREE.HemisphereLight(0xffe6cc, 0x6a4c34, 1.15));
  const sun = new THREE.DirectionalLight(0xffd2a0, 8.5);
  // a little steeper than the real sun outside, so the windows land on the floor
  sun.position.set(12.5, 12.5, -28);
  sun.target.position.set(0, 0, -3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 70 });
  // nothing in here moves enough to need a new shadow every frame
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  scene.add(sun, sun.target);
  point(0xfff0e0, 20, 11, -7.9, 2.7, -7.2);
  point(0xfff0e0, 20, 11, -7.9, 2.7, 0.4);
  point(0xffb878, 22, 10, LOUNGE.x, 2.75, LOUNGE.z);
  point(0xffc48c, 18, 9, 8.4, 2.5, -7.4);
  point(0xffb878, 16, 10, 7.6, 2.6, 1.2);
  point(0xffcf9c, 26, 14, 0, 4.6, 8.6);
  const house = new THREE.SpotLight(0xffe4c4, 110, 20, 0.85, 0.8, 1.5);
  house.position.set(0, H - 0.4, 5);
  house.target.position.set(-1, 0, -1.5);
  scene.add(house, house.target);
  // the leaves need the sun in view space to glow against the light
  scene.onBeforeRender = (r, s, cam) => { shared.uSunView.value.copy(SUN_DIR).transformDirection(cam.matrixWorldInverse); };

  // ---------------------------------------------------------------- walking
  for (let k = -1.6; k <= 1.61; k += 0.4) { colC(-1.62, pz + k, 0.1); colC(1.62, pz + k, 0.1); colC(k, pz + 1.62, 0.1); }
  const PAD = 0.3;
  const walk = {
    eye: EYE,
    hits: [floor],
    floorY: () => 0,
    collide(nx, nz) {
      for (let pass = 0; pass < 2; pass++) {
        for (const c of circles) {
          const dx = nx - c.x, dz = nz - c.z;
          const d = Math.hypot(dx, dz), min = c.r + PAD;
          if (d < min && d > 1e-4) { nx = c.x + (dx / d) * min; nz = c.z + (dz / d) * min; }
        }
        for (const r of rects) {
          const l = nx - (r.x0 - PAD), rr = r.x1 + PAD - nx, f = nz - (r.z0 - PAD), b = r.z1 + PAD - nz;
          const m = Math.min(l, rr, f, b);
          if (m <= 0) continue;
          if (m === l) nx -= l; else if (m === rr) nx += rr; else if (m === f) nz -= f; else nz += b;
        }
      }
      const lx = W / 2 - 0.5, lz = D / 2 - 0.5;
      return [Math.max(-lx, Math.min(lx, nx)), Math.max(-lz, Math.min(lz, nz))];
    },
  };

  return {
    key: 'quarters', scene, lift, pz, still: false, walk,
    view(aspect, narrow) {
      if (narrow) return { pos: new THREE.Vector3(0.8, 3.0, 8.4), look: new THREE.Vector3(-2.7, 0.5, -8), fov: 76 };
      // the card sits on the right: the garden and the lounge share the left part
      return { pos: new THREE.Vector3(0.9, 2.75, 6.4), look: new THREE.Vector3(1.3, 1.85, -10), fov: 58 };
    },
    update(t, dt) {
      shared.uTime.value = t;
      sky.mat.uniforms.uTime.value = t;
      planet.planetMat.uniforms.uTime.value = t;
      if (planet.auroraMat.uniforms.uTime) planet.auroraMat.uniforms.uTime.value = t;
      planet.group.rotation.y = 0.6 + t * 0.004;
      if (!reduced) {
        flow.offset.x = -t * 0.25;
        dust.position.y = Math.sin(t * 0.12) * 0.15;
        dust.rotation.y = Math.sin(t * 0.03) * 0.05;
      }
    },
  };
}
