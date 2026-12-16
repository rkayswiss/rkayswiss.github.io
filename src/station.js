import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Procedural canvas textures (no external assets: the build inlines one HTML)
// ---------------------------------------------------------------------------

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Hull plating: panel grid with per-panel value shifts, seams and greeble marks.
export function makeHullTextures() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = document.createElement('canvas');
  r.width = r.height = S;
  const gr = r.getContext('2d');
  const rnd = seeded(7);

  g.fillStyle = '#7c8794';
  g.fillRect(0, 0, S, S);
  gr.fillStyle = '#8a8a8a';
  gr.fillRect(0, 0, S, S);

  const cols = 16;
  const rows = 8;
  const pw = S / cols;
  const ph = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const v = 104 + Math.floor(rnd() * 46);
      const tint = rnd() < 0.08 ? [v + 22, v + 8, v - 18] : [v - 6, v, v + 8];
      g.fillStyle = `rgb(${tint[0]},${tint[1]},${tint[2]})`;
      g.fillRect(x * pw + 1, y * ph + 1, pw - 2, ph - 2);
      const rv = 90 + Math.floor(rnd() * 90);
      gr.fillStyle = `rgb(${rv},${rv},${rv})`;
      gr.fillRect(x * pw + 1, y * ph + 1, pw - 2, ph - 2);
      if (rnd() < 0.35) {
        g.fillStyle = 'rgba(30,36,44,0.55)';
        g.fillRect(x * pw + 5, y * ph + 6, pw * 0.35, 3);
      }
    }
  }
  g.strokeStyle = 'rgba(14,18,24,0.9)';
  g.lineWidth = 2;
  for (let x = 0; x <= cols; x++) { g.beginPath(); g.moveTo(x * pw, 0); g.lineTo(x * pw, S); g.stroke(); }
  for (let y = 0; y <= rows; y++) { g.beginPath(); g.moveTo(0, y * ph); g.lineTo(S, y * ph); g.stroke(); }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  const rough = new THREE.CanvasTexture(r);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  return { map, rough };
}

// Habitat windows: rows of lit portholes for the torus (emissive map).
function makeWindowTexture() {
  const W = 1024;
  const H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const rnd = seeded(91);
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  // Two window bands on the outer face of the tube (v around 0.25 and 0.75 hit the sides)
  for (const band of [0.42, 0.58]) {
    for (let x = 2; x < W; x += 6) {
      if (rnd() < 0.22) continue;
      const warm = rnd() < 0.72;
      const b = 0.55 + rnd() * 0.45;
      g.fillStyle = warm
        ? `rgb(${Math.floor(255 * b)},${Math.floor(196 * b)},${Math.floor(120 * b)})`
        : `rgb(${Math.floor(140 * b)},${Math.floor(220 * b)},${Math.floor(255 * b)})`;
      g.fillRect(x, Math.floor(band * H) - 2, 3, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// Solar array: dark blue cells with silver bus bars.
export function makeSolarTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rnd = seeded(33);
  g.fillStyle = '#c6ccd4';
  g.fillRect(0, 0, S, S);
  const n = 16;
  const cs = S / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = rnd() * 14;
      const grad = g.createLinearGradient(x * cs, y * cs, (x + 1) * cs, (y + 1) * cs);
      grad.addColorStop(0, `rgb(${18 + v},${34 + v},${78 + v})`);
      grad.addColorStop(1, `rgb(${10 + v},${20 + v},${52 + v})`);
      g.fillStyle = grad;
      g.fillRect(x * cs + 1.5, y * cs + 1.5, cs - 3, cs - 3);
      g.fillStyle = 'rgba(120,150,200,0.18)';
      g.fillRect(x * cs + 1.5, y * cs + cs * 0.5, cs - 3, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// Soft round sprite used for beacons and strobes.
let glowTex = null;
function getGlowTexture() {
  if (glowTex) return glowTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.12, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

export function makeGlowSprite(color, size) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  return s;
}

// Truss segment along +z made of 4 longerons and X bracing, merged into instances.
function addTruss(parent, mat, length, width, bays) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const count = 4 + bays * 8;
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  let k = 0;
  const h = width / 2;
  const corners = [[h, h], [-h, h], [-h, -h], [h, -h]];
  for (const [x, y] of corners) {
    p.set(x, y, 0);
    s.set(0.06, 0.06, length);
    m.compose(p, q.identity(), s);
    inst.setMatrixAt(k++, m);
  }
  const bay = length / bays;
  const diag = Math.hypot(width, bay);
  const ang = Math.atan2(width, bay);
  const e = new THREE.Euler();
  for (let b = 0; b < bays; b++) {
    const z = -length / 2 + bay * (b + 0.5);
    for (let side = 0; side < 4; side++) {
      // X braces on each face
      for (const sign of [1, -1]) {
        if (side < 2) {
          p.set(0, side === 0 ? h : -h, z);
          e.set(0, sign * ang, 0);
        } else {
          p.set(side === 2 ? h : -h, 0, z);
          e.set(sign * ang, 0, 0);
        }
        q.setFromEuler(e);
        s.set(0.03, 0.03, diag);
        m.compose(p, q, s);
        inst.setMatrixAt(k++, m);
      }
    }
  }
  inst.count = k;
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
  return inst;
}

// ---------------------------------------------------------------------------
// Hero orbital station: rotating habitat torus, docking hub, truss spine,
// solar wings, radiators, comms dish and navigation strobes.
// ---------------------------------------------------------------------------
export function createOrbitalStation() {
  const root = new THREE.Group();
  // Local offset relative to planet.group (16.5, -34.5, -46.0) -> world (11.5, 4.2, -24.0)
  const baseY = 38.7;
  root.position.set(-5.0, baseY, 22.0);
  // Three-quarter view so the torus reads as a volume, not a flat wheel
  root.rotation.set(0.62, -0.95, -0.42);
  root.scale.setScalar(0.8);

  const hullTex = makeHullTextures();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xb4bdc8,
    map: hullTex.map,
    roughnessMap: hullTex.rough,
    metalness: 0.55,
    roughness: 0.42,
    envMapIntensity: 1.9,
  });
  const hullMatTorus = hullMat.clone();
  hullMatTorus.map = hullTex.map.clone();
  hullMatTorus.map.repeat.set(10, 1);
  hullMatTorus.roughnessMap = hullTex.rough.clone();
  hullMatTorus.roughnessMap.repeat.set(10, 1);

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x2a313b,
    metalness: 0.65,
    roughness: 0.38,
    envMapIntensity: 1.6,
  });
  const goldFoilMat = new THREE.MeshStandardMaterial({
    color: 0xc79a4a,
    metalness: 0.92,
    roughness: 0.32,
    envMapIntensity: 2.2,
  });
  const radiatorMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf0,
    metalness: 0.1,
    roughness: 0.55,
    envMapIntensity: 1.2,
  });
  const solarTex = makeSolarTexture();
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarTex,
    color: 0xffffff,
    metalness: 0.75,
    roughness: 0.22,
    envMapIntensity: 2.4,
    side: THREE.DoubleSide,
  });

  // ---- Rotating habitat torus ----
  const ringGroup = new THREE.Group();
  const R = 4.4;
  const winTex = makeWindowTexture();
  winTex.repeat.set(2, 1);
  const torusMat = hullMatTorus;
  torusMat.emissive = new THREE.Color(0xffffff);
  torusMat.emissiveMap = winTex;
  torusMat.emissiveIntensity = 3.2;
  const torus = new THREE.Mesh(new THREE.TorusGeometry(R, 0.36, 28, 160), torusMat);
  ringGroup.add(torus);

  // Habitat modules bolted around the torus
  const modGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.9, 20);
  modGeo.rotateX(Math.PI / 2);
  const nMods = 12;
  const mods = new THREE.InstancedMesh(modGeo, hullMat, nMods);
  const capGeo = new THREE.TorusGeometry(0.5, 0.06, 8, 24);
  const caps = new THREE.InstancedMesh(capGeo, darkMat, nMods * 2);
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < nMods; i++) {
    const a = (i / nMods) * Math.PI * 2;
    const pos = new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0);
    q4.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
    // module axis tangent to the ring: rotate local z to tangent
    const qt = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-Math.sin(a), Math.cos(a), 0)
    );
    m4.compose(pos, qt, one);
    mods.setMatrixAt(i, m4);
    for (const off of [-0.45, 0.45]) {
      const pc = pos.clone().add(new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(off));
      m4.compose(pc, qt, one);
      caps.setMatrixAt(i * 2 + (off < 0 ? 0 : 1), m4);
    }
  }
  ringGroup.add(mods);
  ringGroup.add(caps);

  // Outer conduit ring and inner tether ring
  ringGroup.add(new THREE.Mesh(new THREE.TorusGeometry(R + 0.42, 0.05, 8, 160), darkMat));
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(R - 0.58, 0.07, 8, 120), goldFoilMat);
  ringGroup.add(innerRing);

  // Three pressurised spokes (tubes) with elevator cars
  const spokeGeo = new THREE.CylinderGeometry(0.11, 0.11, R - 0.9, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const sp = new THREE.Mesh(spokeGeo, darkMat);
    sp.position.set(Math.cos(a) * (R / 2 + 0.25), Math.sin(a) * (R / 2 + 0.25), 0);
    sp.rotation.z = a - Math.PI / 2;
    ringGroup.add(sp);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12), hullMat);
    sleeve.position.copy(sp.position).multiplyScalar(0.62);
    sleeve.rotation.z = a - Math.PI / 2;
    ringGroup.add(sleeve);
  }
  root.add(ringGroup);

  // ---- Central hub & docking core (does not rotate) ----
  const hub = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.4, 32), hullMat);
  core.rotation.x = Math.PI / 2;
  hub.add(core);
  const bearing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.12, 12, 40), goldFoilMat);
  hub.add(bearing);
  const dockCone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.6, 0.7, 24), darkMat);
  dockCone.rotation.x = Math.PI / 2;
  dockCone.position.z = 1.55;
  hub.add(dockCone);
  // Hangar bay module on the dock: the camera flies into its lit mouth
  const portBase = new THREE.Color(0x7ad8ff).multiplyScalar(4);
  const portMat = new THREE.MeshBasicMaterial({ color: portBase.clone() });
  const BAY_Z0 = 1.85;
  const BAY_D = 1.35;
  const BAY_W = 1.8;
  const BAY_H = 1.05;
  const OPEN_W = 1.25;
  const OPEN_H = 0.62;
  const bayFront = BAY_Z0 + BAY_D;
  const bayParts = [
    // sides, roof and floor of the module around the mouth
    [-(OPEN_W / 2 + (BAY_W - OPEN_W) / 4), 0, (BAY_W - OPEN_W) / 2, BAY_H],
    [OPEN_W / 2 + (BAY_W - OPEN_W) / 4, 0, (BAY_W - OPEN_W) / 2, BAY_H],
    [0, OPEN_H / 2 + (BAY_H - OPEN_H) / 4, OPEN_W, (BAY_H - OPEN_H) / 2],
    [0, -(OPEN_H / 2 + (BAY_H - OPEN_H) / 4), OPEN_W, (BAY_H - OPEN_H) / 2],
  ];
  for (const [x, y, w, h] of bayParts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, BAY_D), hullMat);
    m.position.set(x, y, BAY_Z0 + BAY_D / 2);
    hub.add(m);
  }
  // armoured lip around the mouth
  for (const [x, y, w, h] of [[0, OPEN_H / 2 + 0.04, OPEN_W + 0.16, 0.08], [0, -OPEN_H / 2 - 0.04, OPEN_W + 0.16, 0.08], [-OPEN_W / 2 - 0.04, 0, 0.08, OPEN_H], [OPEN_W / 2 + 0.04, 0, 0.08, OPEN_H]]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), darkMat);
    lip.position.set(x, y, bayFront + 0.03);
    hub.add(lip);
  }
  // lit interior seen through the mouth: warm bay light and a floor strip
  const bayInner = new THREE.Mesh(
    new THREE.PlaneGeometry(OPEN_W, OPEN_H),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb070).multiplyScalar(1.6) })
  );
  bayInner.position.z = BAY_Z0 + 0.12;
  hub.add(bayInner);
  const bayInnerMat = bayInner.material;
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(BAY_D - 0.12, OPEN_H), darkMat);
    wall.rotation.y = -s * Math.PI / 2;
    wall.position.set(s * OPEN_W / 2, 0, BAY_Z0 + 0.06 + (BAY_D - 0.12) / 2);
    hub.add(wall);
  }
  // force field across the mouth and the light lining that pulses with the music
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(OPEN_W, OPEN_H),
    new THREE.MeshBasicMaterial({ color: 0x2a6a9a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  field.position.z = bayFront - 0.02;
  hub.add(field);
  for (const [x, y, w, h] of [[0, OPEN_H / 2, OPEN_W, 0.018], [0, -OPEN_H / 2, OPEN_W, 0.018], [-OPEN_W / 2, 0, 0.018, OPEN_H], [OPEN_W / 2, 0, 0.018, OPEN_H]]) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), portMat);
    ln.position.set(x, y, bayFront + 0.1);
    hub.add(ln);
  }
  // chaser lights running up both sides of the mouth
  const approach = [];
  for (let k = 0; k < 4; k++) {
    for (const s of [-1, 1]) {
      const sp = makeGlowSprite(new THREE.Color(0xffa040), 0.16);
      sp.position.set(s * (OPEN_W / 2 + 0.16), -OPEN_H / 2 + k * (OPEN_H / 3), bayFront + 0.1);
      hub.add(sp);
      approach.push({ sp, k });
    }
  }
  // where the camera aims when it docks
  const dockAnchor = new THREE.Object3D();
  dockAnchor.position.set(0, 0, bayFront + 0.12);
  hub.add(dockAnchor);
  root.add(hub);

  // ---- Truss spine behind the hub carrying solar wings and radiators ----
  const spine = new THREE.Group();
  spine.position.z = -5.4;
  addTruss(spine, darkMat, 7.0, 0.5, 8);
  root.add(spine);

  // Service module at the end of the spine
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.3, 24), goldFoilMat);
  svc.rotation.x = Math.PI / 2;
  svc.position.z = -9.2;
  root.add(svc);

  // Solar wings: two pairs, each wing several hinged panels
  const wings = new THREE.Group();
  const panelGeo = new THREE.BoxGeometry(1.5, 0.025, 2.6);
  const wingMast = new THREE.CylinderGeometry(0.04, 0.04, 1, 8);
  for (const zc of [-3.2, -7.2]) {
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(side * 0.35, 0, zc);
      for (let k = 0; k < 4; k++) {
        const panel = new THREE.Mesh(panelGeo, solarMat);
        panel.position.set(side * (0.95 + k * 1.58), 0, 0);
        wing.add(panel);
      }
      const mast = new THREE.Mesh(wingMast, darkMat);
      mast.rotation.z = Math.PI / 2;
      mast.scale.y = 6.6;
      mast.position.x = side * 3.3;
      wing.add(mast);
      // tilt arrays to catch the sun
      wing.rotation.x = 0.55;
      wings.add(wing);
    }
  }
  root.add(wings);

  // Radiator fins (bright white panels, perpendicular to the wings)
  for (const side of [-1, 1]) {
    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.2, 1.6), radiatorMat);
    rad.position.set(0, side * 1.45, -5.2);
    root.add(rad);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), darkMat);
    strut.position.set(0, side * 0.45, -5.2);
    root.add(strut);
  }

  // Comms dish on a short boom
  const dishBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), darkMat);
  dishBoom.position.set(0, 0.95, -9.4);
  root.add(dishBoom);
  // The dish hangs from its apex at the boom tip, opening away from the station
  const dishMount = new THREE.Group();
  dishMount.position.set(0, 1.75, -9.4);
  dishMount.rotation.set(-0.9, 0.4, 0);
  root.add(dishMount);
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.32),
    radiatorMat.clone()
  );
  dish.material.side = THREE.DoubleSide;
  dish.rotation.x = Math.PI;
  dish.position.y = 0.62 + 0.06;
  dishMount.add(dish);
  // gimbal block joining boom and dish
  const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 12), darkMat);
  gimbal.position.y = 0.02;
  dishMount.add(gimbal);
  // feed horn on a strut at the focus
  const feedStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), darkMat);
  feedStrut.position.y = 0.06 + 0.17;
  dishMount.add(feedStrut);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.07, 10), darkMat);
  feed.position.y = 0.06 + 0.36;
  dishMount.add(feed);

  // ---- Navigation strobes & beacons (sprites read as real light sources) ----
  const beacons = [];
  const beaconDefs = [
    { parent: hub, pos: [0, BAY_H / 2 + 0.12, bayFront - 0.2], col: 0xffffff, phase: 0.0, rate: 0.9, size: 0.9, strobe: true },
    { parent: root, pos: [0, 0, -9.95], col: 0xff4a3a, phase: 0.45, rate: 0.9, size: 0.7, strobe: true },
    { parent: ringGroup, pos: [R + 0.5, 0, 0], col: 0xff5a3c, phase: 0.2, rate: 0.6, size: 0.55 },
    { parent: ringGroup, pos: [-R - 0.5, 0, 0], col: 0x48ff9a, phase: 0.7, rate: 0.6, size: 0.55 },
    { parent: ringGroup, pos: [0, R + 0.5, 0], col: 0x4de2ff, phase: 0.1, rate: 0.6, size: 0.5 },
    { parent: ringGroup, pos: [0, -R - 0.5, 0], col: 0x4de2ff, phase: 0.6, rate: 0.6, size: 0.5 },
    { parent: wings, pos: [6.9, 0, -3.2], col: 0xff4a3a, phase: 0.3, rate: 1.1, size: 0.5 },
    { parent: wings, pos: [-6.9, 0, -3.2], col: 0x48ff9a, phase: 0.8, rate: 1.1, size: 0.5 },
  ];
  for (const b of beaconDefs) {
    const sprite = makeGlowSprite(new THREE.Color(b.col), b.size);
    sprite.position.set(...b.pos);
    b.parent.add(sprite);
    beacons.push({ sprite, base: new THREE.Color(b.col), ...b });
  }

  // Warm interior glow bleeding out of the hub (gives the core a light source of its own)
  const hubGlow = new THREE.PointLight(0x9fdcff, 6, 9, 2);
  hubGlow.position.set(0, 0, bayFront + 0.6);
  hub.add(hubGlow);

  // pulse: 0..1 music energy from the embedded player (0 when silent)
  function update(t, pulse = 0, kick = 0, dockGlow = 0) {
    torusMat.emissiveIntensity = 3.2 + pulse * 4.0 + kick * 7.0;
    portMat.color.copy(portBase).multiplyScalar(1 + pulse * 1.5 + kick * 4);
    bayInnerMat.color.setRGB(1.0, 0.69, 0.44).multiplyScalar(1.6 + pulse * 0.8 + dockGlow * 2.5);
    for (const a of approach) {
      const ph = (t * 1.2 - a.k * 0.18) % 1;
      const k = Math.exp(-Math.max(0, ph) * 9) * 2.4 + 0.15 + dockGlow;
      a.sp.material.color.setRGB(1.0, 0.63, 0.25).multiplyScalar(k);
      a.sp.material.opacity = Math.min(1, k);
    }
    hubGlow.intensity = 6 + kick * 26;
    ringGroup.rotation.z = t * 0.06;
    root.position.y = baseY + Math.sin(t * 0.25) * 0.14;
    for (const b of beacons) {
      const ph = (t * b.rate + b.phase) % 1;
      let k;
      if (b.strobe) {
        // sharp double flash
        k = Math.exp(-ph * 60) * 3.2 + Math.exp(-Math.max(0, ph - 0.12) * 60) * (ph > 0.12 ? 2.2 : 0);
      } else {
        k = 0.25 + Math.pow(0.5 + 0.5 * Math.sin(ph * Math.PI * 2), 8) * 1.6;
      }
      k += kick * 2.2;
      b.sprite.material.color.copy(b.base).multiplyScalar(k);
      b.sprite.material.opacity = Math.min(1, k);
    }
  }

  return { root, update, dockAnchor };
}
