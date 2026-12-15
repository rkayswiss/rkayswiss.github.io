import * as THREE from 'three';
import { makeHullTextures, makeSolarTexture, makeGlowSprite } from './station.js';

// ---------------------------------------------------------------------------
// Detailed tool satellites: foil wrapped bus, multi panel solar wings on yokes,
// high gain dish with feed, engine bell, thrusters, star trackers, whip
// antennas and blinking navigation lights. Built in model units (bus = 1),
// then scaled down, so they hold up when the camera parks next to a planet.
// ---------------------------------------------------------------------------

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Crinkled multi layer insulation: facets of foil catching the light differently
function makeFoilTexture(base, seed) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rnd = seeded(seed);
  g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 4 + rnd() * 16;
    const k = 0.62 + rnd() * 0.62;
    g.fillStyle = `rgba(${Math.min(255, base[0] * k) | 0},${Math.min(255, base[1] * k) | 0},${Math.min(255, base[2] * k) | 0},0.55)`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2);
    g.lineTo(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2);
    g.closePath();
    g.fill();
  }
  // tape seams
  g.strokeStyle = 'rgba(40,30,15,0.35)';
  g.lineWidth = 2;
  for (const v of [0.33, 0.66]) {
    g.beginPath(); g.moveTo(0, v * S); g.lineTo(S, v * S); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function dishGeometry(radius, depth, segs = 40) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const r = (i / 12) * radius;
    pts.push(new THREE.Vector2(r, (r * r) / (radius * radius) * depth));
  }
  return new THREE.LatheGeometry(pts, segs);
}

function bellGeometry(r0, r1, len) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector2(r0 + (r1 - r0) * Math.pow(t, 1.6), -t * len));
  }
  return new THREE.LatheGeometry(pts, 28);
}

export function createSatelliteKit() {
  const hull = makeHullTextures();
  const solarTex = makeSolarTexture();
  solarTex.repeat.set(1, 1);

  const goldFoil = makeFoilTexture([214, 160, 72], 11);
  const silverFoil = makeFoilTexture([196, 202, 212], 23);
  const mats = {
    gold: new THREE.MeshStandardMaterial({ color: 0xfff0d0, map: goldFoil, bumpMap: goldFoil, bumpScale: 0.5, metalness: 0.85, roughness: 0.34, envMapIntensity: 2.8 }),
    silver: new THREE.MeshStandardMaterial({ map: silverFoil, bumpMap: silverFoil, bumpScale: 0.6, metalness: 0.95, roughness: 0.24, envMapIntensity: 2.4 }),
    hull: new THREE.MeshStandardMaterial({ color: 0xc4ccd6, map: hull.map, roughnessMap: hull.rough, metalness: 0.55, roughness: 0.42, envMapIntensity: 1.9 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x262c35, metalness: 0.7, roughness: 0.36, envMapIntensity: 1.6 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 0.08, roughness: 0.5, envMapIntensity: 1.2, side: THREE.DoubleSide }),
    solar: new THREE.MeshStandardMaterial({ map: solarTex, metalness: 0.75, roughness: 0.2, envMapIntensity: 2.6 }),
    nozzle: new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.9, roughness: 0.3, envMapIntensity: 1.8, side: THREE.DoubleSide }),
    lens: new THREE.MeshStandardMaterial({ color: 0x050a14, metalness: 1.0, roughness: 0.05, envMapIntensity: 3.0 }),
  };

  const geo = {
    bus: new THREE.BoxGeometry(1.0, 1.0, 1.4),
    plate: new THREE.BoxGeometry(1.1, 0.07, 1.5),
    radiator: new THREE.BoxGeometry(0.86, 0.86, 0.03),
    yoke: new THREE.CylinderGeometry(0.035, 0.035, 1, 8).rotateZ(Math.PI / 2),
    hinge: new THREE.BoxGeometry(0.14, 0.14, 0.14),
    panel: new THREE.BoxGeometry(0.94, 0.025, 1.12),
    frame: new THREE.BoxGeometry(1.0, 0.02, 1.18),
    dish: dishGeometry(0.5, 0.16),
    rim: new THREE.TorusGeometry(0.5, 0.018, 6, 40),
    boom: new THREE.CylinderGeometry(0.03, 0.03, 1, 8),
    feed: new THREE.ConeGeometry(0.06, 0.14, 12),
    bell: bellGeometry(0.1, 0.26, 0.38),
    thruster: new THREE.CylinderGeometry(0.03, 0.05, 0.1, 10),
    tracker: new THREE.CylinderGeometry(0.08, 0.08, 0.2, 14),
    trackerLens: new THREE.CircleGeometry(0.065, 14),
    whip: new THREE.CylinderGeometry(0.008, 0.008, 1, 5),
  };

  // variant: integer, picks foil, wing length, dish and wing angle
  function build(variant) {
    const rnd = seeded(variant * 97 + 5);
    const model = new THREE.Group();
    const foil = variant % 3 === 2 ? mats.silver : mats.gold;

    model.add(new THREE.Mesh(geo.bus, foil));
    for (const y of [0.535, -0.535]) {
      const p = new THREE.Mesh(geo.plate, mats.hull);
      p.position.y = y;
      model.add(p);
    }
    const rad = new THREE.Mesh(geo.radiator, mats.white);
    rad.position.z = -0.72;
    model.add(rad);

    // Solar wings on yokes, angled toward the sun
    const segs = 2 + (variant % 2);
    const wingTilt = 0.25 + rnd() * 0.5;
    const wings = [];
    const tips = [];
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.x = side * 0.5;
      const yoke = new THREE.Mesh(geo.yoke, mats.dark);
      yoke.scale.x = 0.45;
      yoke.position.x = side * 0.225;
      wing.add(yoke);
      const hinge = new THREE.Mesh(geo.hinge, mats.dark);
      hinge.position.x = side * 0.47;
      wing.add(hinge);
      for (let k = 0; k < segs; k++) {
        const x = side * (1.04 + k * 1.02);
        const fr = new THREE.Mesh(geo.frame, mats.dark);
        fr.position.set(x, -0.02, 0);
        wing.add(fr);
        const pn = new THREE.Mesh(geo.panel, mats.solar);
        pn.position.set(x, 0.005, 0);
        wing.add(pn);
      }
      wing.rotation.x = wingTilt;
      model.add(wing);
      wings.push(wing);
      tips.push({ wing, x: side * (1.04 + (segs - 1) * 1.02 + 0.5), side });
    }

    // High gain dish on a short boom at the front
    if (variant % 4 !== 3) {
      const mount = new THREE.Group();
      mount.position.set(0, 0.15, 0.7);
      mount.rotation.x = -0.35;
      const boom = new THREE.Mesh(geo.boom, mats.dark);
      boom.rotation.x = Math.PI / 2;
      boom.scale.y = 0.3;
      boom.position.z = 0.15;
      mount.add(boom);
      const dishG = new THREE.Group();
      dishG.position.z = 0.3;
      dishG.rotation.x = -Math.PI / 2;
      dishG.add(new THREE.Mesh(geo.dish, mats.white));
      const rim = new THREE.Mesh(geo.rim, mats.dark);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.16;
      dishG.add(rim);
      const feedBoom = new THREE.Mesh(geo.boom, mats.dark);
      feedBoom.scale.y = 0.4;
      feedBoom.position.y = 0.2;
      dishG.add(feedBoom);
      const feed = new THREE.Mesh(geo.feed, mats.hull);
      feed.position.y = 0.42;
      feed.rotation.x = Math.PI;
      dishG.add(feed);
      mount.add(dishG);
      model.add(mount);
    } else {
      // Compact sensor block instead of a dish
      const sens = new THREE.Mesh(geo.hinge, mats.hull);
      sens.scale.set(3.2, 2.4, 2.2);
      sens.position.z = 0.86;
      model.add(sens);
      const lens = new THREE.Mesh(geo.trackerLens, mats.lens);
      lens.scale.setScalar(2.4);
      lens.position.z = 1.02;
      model.add(lens);
    }

    // Engine bell and attitude thrusters
    const bell = new THREE.Mesh(geo.bell, mats.nozzle);
    bell.position.y = -0.57;
    model.add(bell);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const th = new THREE.Mesh(geo.thruster, mats.nozzle);
        th.position.set(sx * 0.5, -0.5, sz * 0.66);
        th.rotation.z = sx * 0.7;
        model.add(th);
      }
    }

    // Star trackers and whip antennas on top
    for (const sx of [-0.25, 0.25]) {
      const tr = new THREE.Mesh(geo.tracker, mats.hull);
      tr.position.set(sx, 0.66, -0.4);
      tr.rotation.z = sx * 1.6;
      model.add(tr);
      const lens = new THREE.Mesh(geo.trackerLens, mats.lens);
      lens.rotation.x = -Math.PI / 2;
      lens.position.y = 0.101;
      tr.add(lens);
    }
    for (const sx of [-0.35, 0.35]) {
      const w = new THREE.Mesh(geo.whip, mats.dark);
      w.scale.y = 0.7 + rnd() * 0.5;
      w.position.set(sx, 0.57 + w.scale.y * 0.5, 0.5);
      w.rotation.z = -sx * 0.5;
      model.add(w);
    }

    // Navigation lights on the wing tips: red port, green starboard
    const navs = tips.map(({ wing, x, side }) => {
      const s = makeGlowSprite(new THREE.Color(side < 0 ? 0xff3b3b : 0x3bff7a).multiplyScalar(2.2), 0.55);
      s.position.set(x, 0.05, 0);
      wing.add(s);
      return s;
    });

    return { model, wings, wingTilt, navs };
  }

  // Fade every satellite with the map (all variants share these materials)
  function setOpacity(v) {
    for (const m of Object.values(mats)) {
      m.opacity = v;
      m.transparent = v < 0.999;
    }
  }

  return { build, setOpacity };
}
