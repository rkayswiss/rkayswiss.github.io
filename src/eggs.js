// Easter eggs: seven small nods to the things Reat loves, hidden around the station.
// Clicking one collects it (kept in localStorage), a card tells its story, and the
// HUD counts them. Whoever finds all seven gets a last transmission. The gate on
// deck 05 is awarded when someone first travels through it and stays where it is.
// The models are simple homages built from primitives, no original assets.
import * as THREE from 'three';

const STORE_KEY = 'reat.eggs.v1';

export const EGGS = [
  {
    id: 'skull',
    name: 'Servo Skull',
    tag: 'WARHAMMER 40,000',
    text:
      'In the grim darkness of the far future there is only war. Warhammer 40,000 has been with me for years: ' +
      'the lore, the gothic madness and the sheer scale of it all. This little servo skull keeps an eye on the station for me.',
  },
  {
    id: 'enterprise',
    name: 'The Enterprise',
    tag: 'STAR TREK',
    text:
      'I have been a big Star Trek fan ever since I was a kid. First it was the adventures of Kirk and his crew. ' +
      'Later I was fascinated by the utopian United Federation of Planets and its idealistic morals.',
  },
  {
    id: 'record',
    name: 'A Record',
    tag: 'MUSIC',
    text:
      'Before the code there was music. Records taught me timing, layering and patience long before any editor did, ' +
      'and a lot of what I build is still a DJ thinking in beats and bars.',
  },
  {
    id: 'falcon',
    name: 'The Millennium Falcon',
    tag: 'STAR WARS',
    text:
      'A galaxy far, far away is where my imagination went to play. The Falcon is my favourite ship of all: ' +
      'patched together, always one repair away from falling apart, and still the fastest thing out there. A bit like most of my projects.',
  },
  {
    id: 'ring',
    name: 'The One Ring',
    tag: 'THE LORD OF THE RINGS',
    text:
      'Middle-earth is a world I keep coming back to. Its message stayed with me: even the smallest person can change the course of the future. ' +
      'You found it hanging from my terminal. I promise I am not keeping it.',
  },
  {
    id: 'gate',
    name: 'The Stargate',
    tag: 'STARGATE',
    text:
      'A ring of stone that opens a door to another world, seven symbols at a time. ' +
      'You dialed it yourself and stepped through. Somewhere on the other side something is still waiting to be found.',
  },
  {
    id: 'hat',
    name: 'The Fedora',
    tag: 'INDIANA JONES',
    text:
      'Indiana Jones has been a hero of mine ever since I was a kid. ' +
      'I still do not know whether it was the role or the actor.',
  },
];

export const FINAL_TEXT = [
  'You found all seven.',
  'That means you did not just pass through. You flew past every planet, looked behind the crates in the hangar, searched my dev log room, dialed the gate and walked a jungle on another world.',
  'I built this station piece by piece, and knowing that someone took the time to explore every corner of it means more to me than I can say. Thank you.',
];

// ---------------------------------------------------------------- models

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.55, ...o });
}
function glow(color, intensity = 2) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: false });
}

// Warhammer 40k servo skull: bone skull, red bionic eye, small grav plate and hanging cables
export function buildServoSkull() {
  const g = new THREE.Group();
  const bone = std(0xd9ccb0, { metalness: 0.05, roughness: 0.75, emissive: 0x6b604a, emissiveIntensity: 0.55 });
  const metal = std(0x6a6f76, { metalness: 0.85, roughness: 0.35 });
  const brass = std(0xb8893a, { metalness: 0.9, roughness: 0.3 });
  const dark = std(0x141414, { metalness: 0.2, roughness: 0.9 });
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 18), bone);
  cranium.scale.set(0.86, 0.92, 1.05);
  cranium.position.y = 0.12;
  g.add(cranium);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.5), bone);
  face.position.set(0, -0.18, 0.2);
  g.add(face);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.42), bone);
  jaw.position.set(0, -0.45, 0.22);
  g.add(jaw);
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), dark);
    socket.scale.set(1, 0.85, 0.5);
    socket.position.set(s * 0.16, -0.08, 0.45);
    g.add(socket);
  }
  // bionic right eye: brass housing and a red lens
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 16), brass);
  housing.rotation.x = Math.PI / 2;
  housing.position.set(0.16, -0.08, 0.5);
  g.add(housing);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 18), glow(0xff2a1a, 2.6));
  lens.position.set(0.16, -0.08, 0.585);
  g.add(lens);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 3), dark);
  nose.rotation.x = Math.PI;
  nose.position.set(0, -0.22, 0.46);
  g.add(nose);
  // grav plate under the jaw and a little antenna
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.08, 20), metal);
  plate.position.y = -0.58;
  g.add(plate);
  const plateGlow = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), glow(0x5ce1ff, 1.6));
  plateGlow.rotation.x = Math.PI / 2;
  plateGlow.position.y = -0.625;
  g.add(plateGlow);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6), metal);
  ant.position.set(-0.22, 0.62, -0.05);
  ant.rotation.z = 0.35;
  g.add(ant);
  for (const [x, len] of [[-0.14, 0.5], [0.05, 0.75], [0.2, 0.4]]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), dark);
    cable.position.set(x, -0.6 - len / 2, -0.05);
    g.add(cable);
  }
  g.userData.lens = lens;
  return g;
}

// Constitution class style ship: saucer, neck, engineering hull, two nacelles
export function buildEnterprise() {
  const g = new THREE.Group();
  const hull = std(0xd3d7da, { metalness: 0.3, roughness: 0.45 });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.92, 0.12, 40), hull);
  saucer.position.set(0, 0.45, 1.0);
  g.add(saucer);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hull);
  dome.scale.y = 0.45;
  dome.position.set(0, 0.51, 1.0);
  g.add(dome);
  const under = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hull);
  under.scale.y = 0.5;
  under.position.set(0, 0.39, 1.0);
  g.add(under);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.3), hull);
  neck.position.set(0, 0.17, 0.25);
  neck.rotation.x = -0.75;
  g.add(neck);
  const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 1.5, 20), hull);
  eng.rotation.x = Math.PI / 2;
  eng.position.set(0, -0.08, -0.45);
  g.add(eng);
  const dish = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), glow(0xffa860, 1.6));
  dish.position.set(0, -0.08, 0.31);
  g.add(dish);
  for (const s of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.22), hull);
    pylon.position.set(s * 0.32, 0.16, -0.75);
    pylon.rotation.z = -s * 0.75;
    g.add(pylon);
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.7, 16), hull);
    nac.rotation.x = Math.PI / 2;
    nac.position.set(s * 0.55, 0.42, -0.85);
    g.add(nac);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), glow(0xff3020, 2.4));
    cap.position.set(s * 0.55, 0.42, 0.0);
    g.add(cap);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.3), glow(0x4fb0ff, 2.2));
    strip.position.set(s * (0.55 - s * 0.1), 0.42, -0.85);
    g.add(strip);
  }
  return g;
}

// A vinyl record with a red label, faint grooves catching the light
export function buildRecord() {
  const g = new THREE.Group();
  const vinyl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 48), std(0x101012, { metalness: 0.5, roughness: 0.28 }));
  g.add(vinyl);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.024, 32), std(0xc8322a, { metalness: 0.1, roughness: 0.6 }));
  g.add(label);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), std(0x050505));
  g.add(hole);
  const grooveMat = new THREE.MeshBasicMaterial({ color: 0x3a3c44, side: THREE.DoubleSide });
  for (const r of [0.27, 0.34, 0.41, 0.48, 0.55]) {
    for (const y of [0.0105, -0.0105]) {
      const groove = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.006, 64), grooveMat);
      groove.rotation.x = -Math.PI / 2;
      groove.position.y = y;
      g.add(groove);
    }
  }
  return g;
}

// A YT-1300 style freighter: round hull, two forward mandibles, side cockpit, dish, blue engine band
export function buildFalcon() {
  const g = new THREE.Group();
  const hull = std(0xb5b1a6, { metalness: 0.45, roughness: 0.6 });
  const panel = std(0x8a877f, { metalness: 0.4, roughness: 0.7 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.18, 40), hull);
  g.add(disc);
  for (const s of [1, -1]) {
    const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.98, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2), hull);
    bulge.scale.y = 0.16;
    bulge.rotation.x = s > 0 ? 0 : Math.PI;
    bulge.position.y = s * 0.09;
    g.add(bulge);
  }
  for (const s of [-1, 1]) {
    const mand = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.95), hull);
    mand.position.set(s * 0.26, 0, 1.12);
    g.add(mand);
  }
  // cockpit: a tube off the right side ending in a cone
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 14), panel);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(1.02, 0.02, 0.55);
  g.add(tube);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.16), panel);
  arm.position.set(0.85, 0.02, 0.32);
  g.add(arm);
  const cock = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 14), panel);
  cock.rotation.x = Math.PI / 2;
  cock.position.set(1.02, 0.02, 0.95);
  g.add(cock);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), glow(0x9fd8ff, 1.2));
  glass.position.set(1.02, 0.02, 1.085);
  g.add(glass);
  // dish and gun turret
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.06, 0.05, 18), panel);
  dish.position.set(-0.35, 0.26, 0.3);
  dish.rotation.z = 0.4;
  g.add(dish);
  const turret = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x2a2c30, { metalness: 0.6, roughness: 0.3 }));
  turret.position.y = 0.24;
  g.add(turret);
  // engine band along the rear edge
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.985, 0.04, 6, 40, Math.PI * 0.7), glow(0x7fd4ff, 2.6));
  band.rotation.x = Math.PI / 2;
  band.rotation.z = Math.PI + Math.PI * 0.15;
  g.add(band);
  for (const [x, z, sx, sz] of [[-0.5, -0.3, 0.5, 0.3], [0.45, -0.45, 0.35, 0.25], [-0.2, 0.55, 0.3, 0.2]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.02, sz), panel);
    p.position.set(x, 0.2, z);
    g.add(p);
  }
  // three landing legs
  for (const [x, z] of [[0, -0.6], [-0.5, 0.35], [0.5, 0.35]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.36, 8), panel);
    leg.position.set(x, -0.26, z);
    g.add(leg);
  }
  return g;
}

// The One Ring: plain gold, with a faint warm halo so it catches the eye
export function buildRing() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc85a, metalness: 1, roughness: 0.18, emissive: 0x5a3600, emissiveIntensity: 0.9 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 16, 48), gold);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,200,110,0.9)');
  grd.addColorStop(0.35, 'rgba(255,170,60,0.25)');
  grd.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(0.45);
  halo.position.y = 0.03;
  g.add(halo);
  g.userData.halo = halo;
  return g;
}

export const BUILDERS = { skull: buildServoSkull, enterprise: buildEnterprise, record: buildRecord, falcon: buildFalcon, ring: buildRing };

// ---------------------------------------------------------------- hunt state and UI

function loadFound() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return new Set(Array.isArray(v) ? v.filter((id) => EGGS.some((e) => e.id === id)) : []);
  } catch {
    return new Set();
  }
}
function saveFound(set) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify([...set])); } catch { /* private mode: progress lives for this visit only */ }
}

export function createEggHunt({ onFinalOpen, onFinalClose } = {}) {
  const found = loadFound();
  const entries = []; // { id, object, hit, active, collecting }
  const total = EGGS.length;

  const counter = document.getElementById('egg-counter');
  const counterNum = document.getElementById('egg-count');
  const card = document.getElementById('egg-card');
  const cardCode = document.getElementById('egg-card-code');
  const cardTag = document.getElementById('egg-card-tag');
  const cardTitle = document.getElementById('egg-card-title');
  const cardText = document.getElementById('egg-card-text');
  const cardClose = document.getElementById('egg-card-close');
  const final = document.getElementById('egg-final');
  const finalText = document.getElementById('egg-final-text');
  const finalClose = document.getElementById('egg-final-close');
  const finalImg = document.getElementById('egg-final-img');

  finalText.innerHTML = FINAL_TEXT.map((p) => `<p>${p}</p>`).join('') + '<p class="egg-sign">Reat</p>';

  let cardTimer = 0;
  let finalPending = false;

  function renderCounter(bump = false) {
    counterNum.textContent = `${found.size}/${total}`;
    counter.classList.toggle('complete', found.size === total);
    counter.title = found.size === total ? 'Replay the last transmission' : 'Easter eggs found';
    if (bump) {
      counter.classList.remove('bump');
      void counter.offsetWidth;
      counter.classList.add('bump');
    }
  }

  function showCard(egg) {
    const n = found.size;
    cardCode.textContent = `ARTIFACT RECOVERED // ${String(n).padStart(2, '0')} OF ${String(total).padStart(2, '0')}`;
    cardTag.textContent = egg.tag;
    cardTitle.textContent = egg.name;
    cardText.textContent = egg.text;
    card.classList.add('open');
    card.setAttribute('aria-hidden', 'false');
    clearTimeout(cardTimer);
    cardTimer = setTimeout(hideCard, Math.max(9000, egg.text.length * 70));
  }
  function hideCard() {
    clearTimeout(cardTimer);
    if (!card.classList.contains('open')) return;
    card.classList.remove('open');
    card.setAttribute('aria-hidden', 'true');
    if (finalPending) {
      finalPending = false;
      setTimeout(openFinal, 700);
    }
  }

  function openFinal() {
    if (!finalImg.getAttribute('src')) finalImg.src = finalImg.dataset.src;
    final.classList.add('open');
    final.setAttribute('aria-hidden', 'false');
    final.inert = false;
    if (onFinalOpen) onFinalOpen();
  }
  function closeFinal() {
    if (!final.classList.contains('open')) return;
    final.classList.remove('open');
    final.setAttribute('aria-hidden', 'true');
    final.inert = true;
    if (onFinalClose) onFinalClose();
  }

  cardClose.addEventListener('click', (e) => { e.stopPropagation(); hideCard(); });
  finalClose.addEventListener('click', (e) => { e.stopPropagation(); closeFinal(); });
  final.addEventListener('click', (e) => { if (e.target === final) closeFinal(); });
  counter.addEventListener('click', (e) => {
    e.stopPropagation();
    if (found.size === total) openFinal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (final.classList.contains('open')) closeFinal();
    else hideCard();
  });
  final.inert = true;

  // Place an egg: `object` goes into a scene by the caller, `active()` says when it can be clicked,
  // `camera()` gives the camera that sees it. A generous invisible sphere makes small things tappable.
  function add(id, object, { hitRadius = 1, active, camera }) {
    const hit = new THREE.Mesh(new THREE.SphereGeometry(hitRadius, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    object.add(hit);
    const entry = { id, object, hit, active, camera, collecting: -1 };
    entries.push(entry);
    if (found.has(id)) object.visible = false;
    return entry;
  }

  const ray = new THREE.Raycaster();
  function pick(ndc) {
    let best = null;
    let bestD = Infinity;
    for (const e of entries) {
      if (found.has(e.id) || !e.object.visible || !e.active()) continue;
      let p = e.object.parent;
      let shown = true;
      while (p) { if (!p.visible) { shown = false; break; } p = p.parent; }
      if (!shown) continue;
      ray.setFromCamera(ndc, e.camera());
      const h = ray.intersectObject(e.hit, false)[0];
      if (h && h.distance < bestD) { bestD = h.distance; best = e; }
    }
    return best;
  }

  // for eggs that stay in the world: mark found and tell the story, without the beam out
  function award(id) {
    if (found.has(id)) return false;
    found.add(id);
    saveFound(found);
    renderCounter(true);
    if (found.size === total) finalPending = true;
    showCard(EGGS.find((x) => x.id === id));
    return true;
  }

  function collect(entry) {
    if (found.has(entry.id)) return;
    found.add(entry.id);
    saveFound(found);
    entry.collecting = 0;
    renderCounter(true);
    if (found.size === total) finalPending = true;
    showCard(EGGS.find((x) => x.id === entry.id));
  }

  // beam out: a quick spin while it shrinks away
  function update(dt) {
    for (const e of entries) {
      if (e.collecting < 0) continue;
      e.collecting += dt / 0.7;
      const k = Math.min(1, e.collecting);
      const base = e.object.userData.baseScale ?? (e.object.userData.baseScale = e.object.scale.x);
      e.object.scale.setScalar(base * (1 - k * k) * (1 + Math.sin(k * Math.PI) * 0.25));
      e.object.rotation.y += dt * 9 * (1 - k * 0.5);
      if (k >= 1) { e.object.visible = false; e.collecting = -1; }
    }
  }

  renderCounter();

  return {
    add,
    pick,
    collect,
    award,
    update,
    isFound: (id) => found.has(id),
    get busy() { return final.classList.contains('open'); },
  };
}
