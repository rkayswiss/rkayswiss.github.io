import * as THREE from 'three';
import { SUN_DIR, createSpaceBackdrop, createOrbitalPlanet } from './space.js';
import { createOrbitalStation } from './station.js';
import { createWarpingShips } from './ships.js';
import { createComet } from './comet.js';
import { createSpacePostChain } from './post.js';
import { ABOUT_CHAPTERS, createSolarSystem } from './solar.js';
import { createSpaceEnvironment } from './env.js';
import BAKED_TOOLS from './tools.json';
import { createAmbience } from './ambience.js';
import { createSfx } from './sfx.js';
import { createJungle } from './jungle.js';
import { createWormhole } from './stargate.js';
import { FW, SUN_CENTER, createFarewellFX, buildFarewellPath, overlayAt } from './farewell.js';
import { createHangar, DOORS } from './hangar.js';
import { createStudioUI } from './studio-ui.js';
import { createDecks, DECKS, deckLevel } from './decks.js';
import { ALERT_SECONDS } from './bridge.js';
import { createDeckUI } from './deck-ui.js';
import { createSupernova } from './supernova.js';
import { createComm } from './comm.js';
import { createEggHunt, BUILDERS } from './eggs.js';
import { createConsent } from './consent.js';
import { createHoloTalk } from './holo-talk.js';

// index.html already shows the page for reading, nothing here should start
if (window.__readingPage) throw new Error('No graphics card, station not started');

// Asked first: nothing outside this site loads before the visitor agrees
const consent = createConsent();

const canvas = document.getElementById('bg-canvas');
const holoPanel = document.getElementById('holo-panel');
const sensorPill = document.getElementById('sensor-pill');
const sensorText = document.getElementById('sensor-text');
const hudClock = document.getElementById('hud-clock');
const gatewayLink = document.getElementById('gateway-link');
const gatewayStatus = document.getElementById('gateway-status');
const btnAbout = document.getElementById('btn-about');
const btnBack = document.getElementById('btn-back');
const aboutCode = document.getElementById('about-code');
const aboutTitle = document.getElementById('about-title');
const aboutSub = document.getElementById('about-sub');
const aboutBody = document.getElementById('about-body');
const aboutTags = document.getElementById('about-tags');
const planetPills = document.getElementById('planet-pills');
const planetLabelsEl = document.getElementById('planet-labels');
const aboutTools = document.getElementById('about-tools');
const toolLabel = document.getElementById('tool-label');
const btnOrbit = document.getElementById('btn-orbit');
const planetWindow = document.getElementById('planet-window');
const pwScroll = document.getElementById('pw-scroll');
const pwCode = document.getElementById('pw-code');
const pwTitle = document.getElementById('pw-title');
const pwSub = document.getElementById('pw-sub');
const pwBody = document.getElementById('pw-body');
const pwTags = document.getElementById('pw-tags');
const pwTools = document.getElementById('pw-tools');

// Resolve live Gateway URL from ./gateway.json (maintained by The Gateway), fallback to contact.md
(async () => {
  try {
    const resp = await fetch(`./gateway.json?t=${Date.now()}`, { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (data.status === 'ONLINE' && data.url) {
        gatewayLink.href = data.url;
        gatewayStatus.textContent = 'UPLINK LIVE';
        return;
      }
      if (data.status === 'OFFLINE') {
        gatewayStatus.textContent = 'OFFLINE';
        return;
      }
    }
  } catch {
    // fallback below
  }
  // the GitHub fallback is an outside request, so it waits for consent like the rest
  if (!consent.has('media')) {
    gatewayStatus.textContent = 'CONTACT.MD';
    return;
  }
  try {
    const resp = await fetch('https://raw.githubusercontent.com/trontronicent/trontronicent/main/contact.md');
    if (resp.ok) {
      const txt = await resp.text();
      const m = txt.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (m) {
        gatewayLink.href = m[0];
        gatewayStatus.textContent = 'UPLINK LIVE';
        return;
      }
    }
    gatewayStatus.textContent = 'CONTACT.MD';
  } catch {
    gatewayStatus.textContent = 'CONTACT.MD';
  }
})();

// Renderer
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setClearColor(0x020408, 1);
renderer.autoClear = false;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
// Only the hangar casts shadows; the orbit scene has no shadow lights, so this costs nothing there
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.2, 800);
const baseCamPos = new THREE.Vector3(0, 1.5, 10.0);
const baseLookAt = new THREE.Vector3(6.2, -1.2, -26.0);
camera.position.copy(baseCamPos);
camera.lookAt(baseLookAt);

// Orbital lighting
const sunLight = new THREE.DirectionalLight(0xffb878, 2.8);
sunLight.position.copy(SUN_DIR).multiplyScalar(100);
scene.add(sunLight);

const planetBounce = new THREE.DirectionalLight(0x3a82c4, 0.95);
planetBounce.position.set(12, -25, -20);
scene.add(planetBounce);

const ambient = new THREE.AmbientLight(0x101c2c, 0.35);
scene.add(ambient);

// Cool earthshine fill from the camera side so backlit hulls keep their form
const fill = new THREE.DirectionalLight(0x6f94c8, 0.55);
fill.position.set(-0.4, 0.3, 1.0);
scene.add(fill);

scene.environment = createSpaceEnvironment(renderer);

// World elements
const backdrop = createSpaceBackdrop();
scene.add(backdrop.mesh);

const planet = createOrbitalPlanet();
scene.add(planet.group);

// Attach space station directly to home planet so it stays locked in low orbit during solar zoom-out
const station = createOrbitalStation();
planet.group.add(station.root);

const ships = createWarpingShips();
scene.add(ships.root);

const comet = createComet();
scene.add(comet.root);

const solar = createSolarSystem();
scene.add(solar.root);

// Build planet submenu pills (left panel) and 3D-projected callouts (right side)
let isSolarMode = false;
let tools = [];
let hoverTool = -1;
let solarBlend = 0;
let activePlanetIdx = 0;
let hoverPlanetIdx = -1;
// Orbit view: the camera parks beside one planet and its full story opens in its own window
let isOrbit = false;
let orbitBlend = 0;
let orbitPrimed = false;

const pillBtns = [];
const calloutEls = [];

function selectPlanet(idx) {
  activePlanetIdx = idx;
  const ch = ABOUT_CHAPTERS[idx];
  aboutCode.textContent = ch.code;
  aboutTitle.textContent = ch.title;
  aboutSub.textContent = ch.subtitle;
  aboutBody.textContent = ch.body;
  aboutTags.innerHTML = ch.tags.map((t) => `<span class="about-tag">${t}</span>`).join('');
  renderToolList();
  if (isOrbit) renderPlanetWindow();
  pillBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
  calloutEls.forEach((c, i) => c.classList.toggle('active', i === idx));
}

ABOUT_CHAPTERS.forEach((ch, idx) => {
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'planet-pill';
  pill.textContent = `0${idx + 1} · ${ch.short}`;
  pill.addEventListener('click', () => selectPlanet(idx));
  planetPills.appendChild(pill);
  pillBtns.push(pill);

  const callout = document.createElement('button');
  callout.type = 'button';
  callout.className = 'planet-callout';
  callout.innerHTML = `<span class="planet-dot" style="color:${ch.color};background:${ch.color}"></span><span>0${idx + 1} // ${ch.title}</span>`;
  callout.addEventListener('click', () => { selectPlanet(idx); setOrbit(true); });
  callout.addEventListener('mouseenter', () => { hoverPlanetIdx = idx; });
  callout.addEventListener('mouseleave', () => { if (hoverPlanetIdx === idx) hoverPlanetIdx = -1; });
  planetLabelsEl.appendChild(callout);
  calloutEls.push(callout);
});
setToolList(BAKED_TOOLS);
selectPlanet(0);

// Optional live refresh: new public repos join the orbit; if GitHub is unreachable the snapshot stays.
// Only with consent for outside media, otherwise the snapshot baked into the build is all there is.
let toolsRefreshed = false;
const refreshTools = async () => {
  if (toolsRefreshed || !consent.has('media')) return;
  toolsRefreshed = true;
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch('https://api.github.com/users/trontronicent/repos?per_page=100&sort=pushed', { signal: ctrl.signal });
    if (!r.ok) return;
    const live = (await r.json())
      .filter((x) => !x.fork && !x.archived && !x.private && x.name !== 'trontronicent' && x.name !== 'trontronicent.github.io')
      .map((x) => ({ name: x.name, description: x.description || '', url: x.html_url, language: x.language || '', pushed: x.pushed_at }));
    setToolList(live);
  } catch {
    // snapshot only
  }
};
refreshTools();
consent.onChange(refreshTools);
document.getElementById('btn-privacy').addEventListener('click', () => consent.open());

// ---- Tools in orbit (snapshot baked into the build, live list only adds to it) ----
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const prettyName = (n) => n.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const toolDesc = (t) => t.description || (t.language ? `${t.language} project` : 'Tool');

function fillToolList(el) {
  const ch = ABOUT_CHAPTERS[activePlanetIdx];
  const show = ch && ch.id === 'legacy' && tools.length > 0;
  el.classList.toggle('visible', show);
  if (!show) return;
  el.innerHTML = `<div class="about-tools-head">TOOLS IN ORBIT // ${String(tools.length).padStart(2, '0')}</div>` +
    tools.map((t, i) => `<a class="about-tool" data-tool="${i}" href="${escapeHtml(t.url)}" target="_blank" rel="noopener"><span>${escapeHtml(prettyName(t.name))}</span><span class="tool-desc">${escapeHtml(toolDesc(t))}</span></a>`).join('');
  el.querySelectorAll('.about-tool').forEach((a) => {
    a.addEventListener('mouseenter', () => { hoverTool = Number(a.dataset.tool); });
    a.addEventListener('mouseleave', () => { hoverTool = -1; });
  });
}

function renderToolList() {
  fillToolList(aboutTools);
  if (isOrbit) fillToolList(pwTools);
}

// Long form text: `details` holds paragraphs, `{ h: '...' }` entries become small headings
function renderPlanetWindow() {
  const ch = ABOUT_CHAPTERS[activePlanetIdx];
  planetWindow.style.setProperty('--accent', ch.color);
  pwCode.textContent = ch.code;
  pwTitle.textContent = ch.title;
  pwSub.textContent = ch.subtitle;
  const blocks = ch.details && ch.details.length ? ch.details : [ch.body];
  pwBody.innerHTML = blocks.map((b) => (typeof b === 'string' ? `<p>${escapeHtml(b)}</p>` : `<h3>${escapeHtml(b.h)}</h3>`)).join('');
  pwTags.innerHTML = ch.tags.map((t) => `<span class="about-tag">${escapeHtml(t)}</span>`).join('');
  fillToolList(pwTools);
  pwScroll.scrollTop = 0;
}

function setOrbit(on) {
  if (on && !isSolarMode) setSolarMode(true);
  if (on === isOrbit) return;
  isOrbit = on;
  if (on) renderPlanetWindow();
  document.body.classList.toggle('orbit-active', on);
  planetWindow.classList.toggle('open', on);
  planetWindow.setAttribute('aria-hidden', on ? 'false' : 'true');
}

function stepPlanet(d) {
  const n = ABOUT_CHAPTERS.length;
  selectPlanet((activePlanetIdx + d + n) % n);
}

function setToolList(list) {
  const known = new Set(tools.map((t) => t.url));
  for (const t of list) if (!known.has(t.url)) tools.push(t);
  solar.setTools(tools);
  renderToolList();
}

function setSolarMode(on) {
  if (!on && isOrbit) setOrbit(false);
  isSolarMode = on;
  holoPanel.classList.toggle('solar-active', on);
  document.body.classList.toggle('solar-mode', on);
  planetLabelsEl.classList.toggle('visible', on);
}

// ---- Ambient sound (off by default, browsers need a click anyway) ----
const ambience = createAmbience();
const sfx = createSfx(() => ambience.enabled);
// Welcome hologram: offered once the opening flight is over
const comm = createComm({
  canShow: () => studio.stage === 'off' && !fw.running,
  onAudio: (on) => ambience.setDucked(on),
});

// ---- Easter eggs: seven small homages hidden around the station ----
const eggs = createEggHunt({
  onFinalOpen: () => { comm.dismiss(); ambience.setDucked(true); },
  onFinalClose: () => ambience.setDucked(false),
});
const inOrbitView = () => studio.stage === 'off' && !isSolarMode && solarBlend < 0.05 && !fw.running && introP >= 1;
const inSolarMap = () => studio.stage === 'off' && isSolarMode && solarBlend > 0.9 && !fw.running;
// a servo skull drifting in front of the station
const eggSkull = BUILDERS.skull();
eggSkull.scale.setScalar(0.42);
scene.add(eggSkull);
eggs.add('skull', eggSkull, { hitRadius: 1.6, active: inOrbitView, camera: () => camera });
// the Enterprise on a slow patrol through the solar map
const eggShip = BUILDERS.enterprise();
eggShip.scale.setScalar(2.0);
eggShip.visible = false;
scene.add(eggShip);
eggs.add('enterprise', eggShip, { hitRadius: 1.9, active: inSolarMap, camera: () => camera });
// a record circling the music planet like a small moon
const musicItem = solar.planetItems.find((it) => it.ch.id === 'music');
const eggRecord = BUILDERS.record();
eggRecord.scale.setScalar(1.6);
musicItem.pGroup.add(eggRecord);
eggs.add('record', eggRecord, { hitRadius: 0.9, active: inSolarMap, camera: () => camera });
let eggFalcon = null;
let eggRing = null;
function placeHangarEggs(h) {
  // the Falcon parked between the cargo and the tanks
  eggFalcon = BUILDERS.falcon();
  eggFalcon.scale.setScalar(1.15);
  eggFalcon.position.set(8.3, 0.52, 1.2);
  eggFalcon.rotation.y = 0.45;
  h.scene.add(eggFalcon);
  eggs.add('falcon', eggFalcon, { hitRadius: 1.3, active: () => studio.stage === 'inside' && studio.where === 'hangar' && h.stage === 'hangar', camera: () => h.camera });
  // the One Ring on a chain, hanging from the corner of the dev log terminal
  eggRing = BUILDERS.ring();
  eggRing.position.set(DOORS[1].x + 1.5, 3.12, -16 - 10.1);
  eggRing.rotation.x = -Math.PI / 2;
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 5), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.3 }));
  chain.rotation.x = Math.PI / 2;
  chain.position.z = 0.15 + 0.18;
  eggRing.add(chain);
  h.scene.add(eggRing);
  eggs.add('ring', eggRing, { hitRadius: 0.4, active: () => studio.stage === 'inside' && studio.where === 'hangar' && h.stage === 'room' && h.room === 1, camera: () => h.camera });
}
function updateEggs(t, dt, eb) {
  eggs.update(dt);
  const drift = reducedMotion ? 0 : 1;
  if (!eggs.isFound('skull')) {
    eggSkull.visible = eb < 0.25 && !fw.running;
    eggSkull.position.set(3.95 + Math.sin(t * 0.13) * 0.35 * drift, 1.05 + Math.sin(t * 0.41) * 0.12 * drift, -1.5 + Math.cos(t * 0.11) * 0.4 * drift);
    eggSkull.rotation.set(Math.sin(t * 0.3) * 0.12 * drift, -0.55 + Math.sin(t * 0.17) * 0.5 * drift, Math.sin(t * 0.23) * 0.08 * drift);
    const lens = eggSkull.userData.lens;
    lens.visible = (t % 7) > 0.18;
  }
  if (!eggs.isFound('enterprise')) {
    eggShip.visible = eb > 0.2 && !fw.running;
    const a = t * 0.045;
    eggShip.position.set(28 + Math.cos(a) * 25, 3.5 + Math.sin(a * 2) * 2.5, -46 + Math.sin(a) * 11);
    const dx = -Math.sin(a) * 25, dz = Math.cos(a) * 11;
    eggShip.rotation.set(0, Math.atan2(dx, dz), -0.12);
  }
  if (!eggs.isFound('record')) {
    const a = t * 0.16 + 1.2;
    const r = musicItem.ch.radius * 1.75;
    eggRecord.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.22 + 0.9, Math.sin(a) * r);
    eggRecord.rotation.set(0.5, t * 3.5, 0.35);
  }
  if (eggRing && !eggs.isFound('ring')) {
    eggRing.userData.halo.material.opacity = 0.4 + Math.sin(t * 1.7) * 0.2;
    eggRing.rotation.y = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.06;
  }
}
const btnSound = document.getElementById('btn-sound');
const soundLabel = document.getElementById('sound-label');
btnSound.addEventListener('click', (e) => {
  e.stopPropagation();
  const on = !ambience.enabled;
  ambience.setEnabled(on);
  if (!on) sfx.stopJungle();
  else if (studio.where === 'jungle') sfx.startJungle();
  btnSound.setAttribute('aria-pressed', on ? 'true' : 'false');
  soundLabel.textContent = on ? 'Sound on' : 'Sound off';
});

// Music energy for the offline reel capture (see window.__frame)
const music = { kick: 0, pulse: 0, kickEnv: 0 };

btnAbout.addEventListener('click', () => setSolarMode(true));
btnBack.addEventListener('click', () => setSolarMode(false));
btnOrbit.addEventListener('click', () => setOrbit(true));
document.getElementById('pw-back').addEventListener('click', () => setOrbit(false));
document.getElementById('pw-prev').addEventListener('click', () => stepPlanet(-1));
document.getElementById('pw-next').addEventListener('click', () => stepPlanet(1));
window.addEventListener('keydown', (e) => {
  if (isOrbit && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    stepPlanet(e.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (e.key !== 'Escape') return;
  if (studio.stage === 'inside') {
    if (studio.cutT >= 0) return;
    // in the jungle and in transit Escape only closes cards; the way back is the gate
    if (studio.where === 'jungle' || studio.where === 'wormhole') return;
    if (studio.where === 'supernova') { nova.skip(); return; }
    if (studio.where === 'deck') {
      if (decks.stage === 'lab') closeLab();
      else if (decks.stage === 'roam') stopWalk();
      else if (decks.stage === 'deck') deckToLift();
      else if (decks.stage === 'lift') pickDeck(decks.key);
      return;
    }
    if (studioUI.lightboxOpen) studioUI.closeLightbox();
    else if (studioUI.holoFocused) studioUI.unfocusHolo();
    else if (hangar.stage === 'room') backToHangar();
    else if (hangar.stage === 'lift') stepOffLift();
    else if (hangar.stage === 'hangar') undock();
    return;
  }
  if (fw.running) { abortFarewell(); return; }
  if (isOrbit) { setOrbit(false); return; }
  if (isSolarMode) setSolarMode(false);
});

// Subtle zero-G orbital dust motes catching sunlight
const moteCount = 160;
const motePos = new Float32Array(moteCount * 3);
for (let i = 0; i < moteCount; i++) {
  motePos[i * 3 + 0] = (Math.random() - 0.5) * 44;
  motePos[i * 3 + 1] = (Math.random() - 0.5) * 24;
  motePos[i * 3 + 2] = -5 - Math.random() * 40;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
// Round, soft motes with a capped screen size: a mote drifting right past the
// lens fades away instead of filling the frame as a square
const moteMat = new THREE.ShaderMaterial({
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  uniforms: {
    uColor: { value: new THREE.Color(0x9ce2ff) },
    uOpacity: { value: 0.45 },
    uScale: { value: 400 },
  },
  vertexShader: /* glsl */`
    uniform float uScale;
    varying float vFade;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float dist = -mv.z;
      vFade = smoothstep(1.5, 5.0, dist);
      gl_PointSize = clamp(0.08 * uScale / max(dist, 0.001), 1.0, 5.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uColor;
    uniform float uOpacity;
    varying float vFade;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float a = smoothstep(0.5, 0.1, length(c));
      gl_FragColor = vec4(uColor * a * uOpacity * vFade, a * uOpacity * vFade);
    }
  `,
});
const motes = new THREE.Points(moteGeo, moteMat);
scene.add(motes);

// ---- Farewell: UI off, cinema bars, a thank you, then a flight into warp ----
scene.add(camera);
const fwFx = createFarewellFX(camera);
scene.add(fwFx.sunGroup);
const fwBars = document.getElementById('fw-bars');
const fwCard = document.getElementById('fw-card');
const fwFlash = document.getElementById('fw-flash');
const fwBlack = document.getElementById('fw-black');
const fwNote = document.getElementById('fw-note');
// Where the station waits at the start of the route, and the home world's size meanwhile
const FW_STATION_AT = new THREE.Vector3(5.0, -1.5, -16.0);
const FW_HOME_SCALE = 0.55;
const fw = { running: false, t: 0, planetPos: new THREE.Vector3(), sounded: false };
const fwPose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), up: new THREE.Vector3(), fov: 42, speed: 0, phase: 'text', lap: 0 };
let fwPath = null;

function startFarewell() {
  if (fw.running || studio.stage !== 'off') return;
  comm.dismiss();
  if (isOrbit) setOrbit(false);
  if (isSolarMode) setSolarMode(false);
  // Find where the home world must sit so its station waits at FW_STATION_AT
  const saveP = planet.group.position.clone();
  const saveS = planet.group.scale.x;
  planet.group.position.set(0, 0, 0);
  planet.group.scale.setScalar(FW_HOME_SCALE);
  planet.group.updateMatrixWorld(true);
  const off = station.root.getWorldPosition(new THREE.Vector3());
  planet.group.position.copy(saveP);
  planet.group.scale.setScalar(saveS);
  planet.group.updateMatrixWorld(true);
  fw.planetPos.copy(FW_STATION_AT).sub(off);
  const fwd = camera.getWorldDirection(new THREE.Vector3());
  fwFx.placeSun(camera.position);
  fwPath = buildFarewellPath({
    start: camera.position.clone(),
    startLook: camera.position.clone().addScaledVector(fwd, 30),
    startFov: camera.fov,
    stationPos: FW_STATION_AT.clone(),
    // keep clear of the home world
    obstacles: [{ pos: fw.planetPos.clone(), r: 38 * FW_HOME_SCALE * 1.12 }],
  });
  fw.running = true;
  fw.t = 0;
  fw.sounded = false;
  document.body.classList.add('farewell');
}

// Escape cuts straight to the dark ending
function abortFarewell() {
  if (fw.running && fw.t < FW.T_BLACK) fw.t = FW.T_BLACK + 0.05;
}
document.getElementById('btn-farewell').addEventListener('click', startFarewell);

// ---- Reat's Video Studio: dock with the station and walk through its hangar ----
// stage: off -> dock (flight into the bay mouth) -> inside (hangar scene) -> undock (flight back out)
const studio = { stage: 'off', p: 0, flash: 0, leaveT: -1, hover: -1, liftHover: false, pendingRoom: null, where: 'hangar', cutT: -1, cutFn: null };
const calmMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DOCK_DUR = calmMotion ? 2.2 : 3.6;
const UNDOCK_DUR = calmMotion ? 2.0 : 3.0;
const dockFlash = document.getElementById('dock-flash');
const btnStudio = document.getElementById('btn-studio');
const stageEl = document.querySelector('.stage');
let hangar = null;
function ensureHangar() {
  if (hangar) return hangar;
  hangar = createHangar(renderer);
  hangar.setViewport(window.innerWidth, window.innerHeight, window.innerWidth <= 980);
  placeHangarEggs(hangar);
  return hangar;
}
const studioUI = createStudioUI({
  onDoor: (i) => openDoor(i),
  onLift: () => openLift(),
  onBack: () => backToHangar(),
  onUndock: () => undock(),
  onGoto: (key) => {
    // from one room straight into the other: back through the hangar, then the other door
    const i = DOORS.findIndex((d) => d.key === key);
    if (i >= 0) backToHangar(() => openDoor(i));
  },
  // a reel with sound is playing: duck the ambience under it
  onMedia: (on) => ambience.setDucked(on),
  holo: {
    step: (i, dir) => hangar.holoStep(i, dir),
    info: (i) => hangar.holoInfo(i),
    sound: (on) => hangar.setHoloSound(on),
    hold: (on) => hangar.holdHoloVideo(on),
    focus: (i) => hangar.focusHolo(i),
    unfocus: () => hangar.unfocusHolo(),
    get muted() { return hangar.holoMuted; },
  },
});

function setStudioHash(h) {
  try { history.replaceState(null, '', h ? `#${h}` : `${location.pathname}${location.search}`); } catch { /* file:// */ }
}

function startDock(instant = false) {
  if (studio.stage !== 'off' || fw.running) return;
  comm.dismiss();
  if (isOrbit) setOrbit(false);
  if (isSolarMode) setSolarMode(false);
  ensureHangar();
  leaveJungle();
  studio.where = 'hangar';
  studio.cutT = -1;
  studio.cutFn = null;
  setAway(false);
  document.body.classList.remove('studio-lift');
  deckUI.hideLift();
  deckUI.closeDeck();
  studioUI.setLoc('HANGAR 03 // DOCKED');
  introP = 1;
  endIntro();
  // the menu is invisible while docked: keep it from taking clicks and focus
  stageEl.inert = true;
  document.body.classList.add('studio-active');
  btnStudio.classList.add('active');
  if (instant) {
    studio.stage = 'inside';
    studio.p = 1;
    hangar.enter(true);
    enteredHangar();
    return;
  }
  studio.stage = 'dock';
  studio.p = 0;
  setStudioHash('studio');
}

function enteredHangar() {
  document.body.classList.add('studio-inside');
  studioUI.showHud(true);
  studioUI.showDoors(true);
  setStudioHash('studio');
}

function openDoor(i) {
  if (studio.stage !== 'inside' || !hangar || hangar.stage !== 'hangar') return;
  const d = DOORS[i];
  if (d.locked) {
    studioUI.say('BAY 03 // SEALED FOR NOW');
    ambience.warp(0, false, true);
    return;
  }
  studioUI.showDoors(false);
  hangar.goRoom(i, false, () => studioUI.openRoom(d.key));
  setStudioHash(`studio/${d.key}`);
}

function backToHangar(then) {
  if (!hangar || hangar.stage !== 'room') return;
  studioUI.closeRoom();
  hangar.goHangar(() => {
    studioUI.showDoors(true);
    if (then) then();
  });
  setStudioHash('studio');
}

// ---- The lift: from the hangar floor up to the decks, and between them ----
let decks = null;
function ensureDecks() {
  if (decks) return decks;
  decks = createDecks(renderer);
  decks.setViewport(window.innerWidth, window.innerHeight, window.innerWidth <= 980);
  return decks;
}
const deckUI = createDeckUI({
  consent,
  onPick: (key) => pickDeck(key),
  onStepOff: () => { if (studio.where === 'deck') pickDeck(decks.key); else stepOffLift(); },
  onToLift: () => deckToLift(),
  onMedia: (on) => ambience.setDucked(on),
  onDial: (i) => dialGlyph(i),
  onEngage: (what) => engageGate(what),
  onThrough: () => stepThrough(),
  onHome: () => { if (jungle) jungle.dialHome(); },
  onAlert: () => { const b = bridgeDeck(); if (b) setAlert(!b.alerting); },
  onWalk: (on) => (on ? startWalk() : stopWalk()),
  onLab: (on) => (on ? openLab() : closeLab()),
  onNova: () => startNova(),
  onSound: () => { if (!ambience.enabled) btnSound.click(); deckUI.labState({ sound: ambience.enabled }); },
});

// ---- The bridge on deck 04: the red alert and walking around ----
let alertTimer = 0;
let redPressed = false; // the visitor pushed the red button at least once in this visit
function bridgeDeck() { return decks && decks.commandDeck; }
// standing on a deck that can be walked: the bridge or the living quarters
function onWalkDeck() {
  return studio.stage === 'inside' && studio.where === 'deck' && decks && (decks.key === 'command' || decks.key === 'quarters') && (decks.stage === 'deck' || decks.stage === 'roam') && studio.cutT < 0;
}
function onBridge() { return onWalkDeck() && decks.key === 'command'; }
function setAlert(on) {
  const b = bridgeDeck();
  if (!b || b.alerting === on || (on && !onBridge())) return;
  b.setAlert(on);
  deckUI.alertState(on);
  clearTimeout(alertTimer);
  if (on) {
    redPressed = true;
    sfx.play('alert', ALERT_SECONDS);
    alertTimer = setTimeout(() => setAlert(false), ALERT_SECONDS * 1000);
  } else {
    sfx.play('alertOff');
  }
}
function startWalk() {
  if (!onWalkDeck() || decks.stage !== 'deck') return;
  if (decks.startRoam()) deckUI.roamMode(true);
}
// the hologram of Reat: a click and it says one of its lines
const holoTalk = createHoloTalk({
  onSpeaking: (on) => {
    const b = bridgeDeck();
    if (b && b.reat) b.reat.setSpeaking(on);
    ambience.setDucked(on || studio.where === 'supernova');
  },
});
function stopWalk() {
  if (!onWalkDeck() || decks.stage !== 'roam') return;
  deckUI.roamMode(false);
  decks.stopRoam();
}

// ---- The experiments terminal: one button, one star less, and back again ----
let nova = null;
let novaReady = null;
let novaArmed = false;
let novaRuns = 0;
const novaSkip = document.getElementById('nova-skip');
novaSkip.addEventListener('click', () => { if (nova) nova.skip(); });
function ensureNova() {
  if (!nova) {
    const lite = window.innerWidth <= 980 || window.matchMedia('(pointer: coarse)').matches;
    nova = createSupernova({ renderer, env: scene.environment, lite, calm: calmMotion, sfx, talk: holoTalk });
    nova.setViewport(window.innerWidth / window.innerHeight);
    sfx.novaLoad();
    novaReady = nova.warm(bridgeDeck(), () => simT).catch(() => {}).then(() => { novaArmed = true; });
  }
  return novaReady;
}
function openLab() {
  if (!onBridge()) return;
  const walking = decks.stage === 'roam';
  if (!decks.toLab(() => {
    deckUI.labState({ busy: !novaArmed, runs: novaRuns, sound: ambience.enabled });
    deckUI.labOpen(true);
    // building the doomed worlds takes a moment: let the panel slide in first
    setTimeout(() => ensureNova().then(() => deckUI.labState({ busy: false })), 450);
  })) return;
  if (walking) deckUI.roamMode(false);
  deckUI.labOpen(false);
}
function closeLab() {
  if (studio.where !== 'deck' || decks.stage !== 'lab') return;
  deckUI.labOpen(false);
  decks.leaveLab(() => deckUI.openDeck('command'));
}
function startNova() {
  if (!nova || studio.where !== 'deck' || decks.stage !== 'lab' || studio.cutT >= 0) return;
  const red = redPressed;
  setAlert(false);
  holoTalk.stop();
  holoTalk.prime();
  deckUI.labOpen(false);
  studio.where = 'supernova';
  ambience.setDucked(true);
  document.body.style.cursor = '';
  document.body.classList.add('nova');
  fwBars.style.transition = 'opacity 1.2s';
  fwBars.style.opacity = '1';
  novaSkip.focus({ preventScroll: true });
  const t0 = simT;
  nova.start(bridgeDeck(), decks.camera, t0, red, (whole) => {
    // the clock goes back as well: nothing on the bridge jumps
    simT = t0;
    studio.where = 'deck';
    ambience.setDucked(false);
    document.body.classList.remove('nova');
    fwBars.style.opacity = '0';
    setTimeout(() => { if (studio.where !== 'supernova') fwBars.style.transition = ''; }, 1300);
    if (whole) novaRuns++;
    deckUI.labState({ runs: novaRuns, sound: ambience.enabled });
    deckUI.labOpen(true);
  });
}

// ---- The gate on deck 05, the trip through it and the jungle on the other side ----
const reducedTrip = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let gateWired = false;
function gateDeck() { return decks && decks.gateDeck; }
function wireGate() {
  const gd = gateDeck();
  if (!gd || gateWired) return;
  gateWired = true;
  gd.gate.on('onSfx', (n, a) => sfx.play(n, a));
  gd.gate.on('onLock', (n) => {
    gd.setReady(n >= 7);
    deckUI.gateState(n >= 7 ? 'ready' : 'idle', n);
  });
  gd.gate.on('onOpen', () => deckUI.gateState('open', 7));
  gd.gate.on('onClosed', () => { gd.setReady(false); deckUI.gateState('idle', 0); });
}
function gateIdleOnDeck() {
  return studio.stage === 'inside' && studio.where === 'deck' && decks && decks.key === 'gate' && decks.stage === 'deck' && studio.cutT < 0;
}
function dialGlyph(i) {
  const gd = gateDeck();
  if (!gd || !gateIdleOnDeck()) return false;
  if (!gd.gate.dial(i)) return false;
  gd.press();
  deckUI.gateState('spinning', gd.gate.locked);
  warmJungle();
  return true;
}
function engageGate(what) {
  const gd = gateDeck();
  if (!gd || !gateIdleOnDeck()) return;
  if (what === 'reset') { gd.gate.shutdown(); return; }
  if (gd.gate.engage()) { gd.setReady(false); deckUI.gateState('opening', 7); warmJungle(); }
}
let jungle = null;
let jungleWarm = false;
function ensureJungle() {
  if (jungle) return jungle;
  const lite = window.innerWidth <= 980 || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  jungle = createJungle(renderer, { lite });
  jungle.setAspect(window.innerWidth / window.innerHeight);
  jungle.on('sfx', (n, a) => sfx.play(n, a));
  jungle.on('dialing', () => deckUI.jungleDialing());
  jungle.on('enter', () => startTravel('gate'));
  // the last egg: the hat lies somewhere in the clearing
  eggs.add('hat', jungle.hat, { hitRadius: 0.5, active: () => studio.stage === 'inside' && studio.where === 'jungle' && jungle.state === 'free', camera: () => jungle.camera });
  return jungle;
}
// build the jungle and let the GPU compile it while the visitor dials
function warmJungle() {
  if (jungleWarm) return;
  jungleWarm = true;
  (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(() => {
    const j = ensureJungle();
    j.update(0, 0);
    if (renderer.compileAsync) renderer.compileAsync(j.scene, j.camera).catch(() => {});
  });
}
let wormhole = null;
function stepThrough() {
  const gd = gateDeck();
  if (!gd || !gateIdleOnDeck() || gd.gate.state !== 'open') return;
  deckUI.closeDeck();
  ensureJungle();
  studioUI.setLoc('DECK 05 // EMBARKATION');
  decks.walkIn(() => { gd.gate.touch(); startTravel('jungle'); });
}
function startTravel(dest) {
  if (!wormhole) wormhole = createWormhole();
  wormhole.setAspect(window.innerWidth / window.innerHeight);
  const dur = reducedTrip ? 1.3 : 2.6;
  wormhole.start(dur);
  studio.where = 'wormhole';
  studio.travelTo = dest;
  studio.travelDone = false;
  studio.flash = 1;
  sfx.play('travel', dur);
  if (dest === 'gate') { sfx.stopJungle(); deckUI.showJungle(false); }
  ambience.setDucked(true);
  studioUI.setLoc('SUBSPACE // IN TRANSIT');
}
function finishTravel() {
  setStudioHash('studio/gate');
  if (studio.travelTo === 'jungle') {
    const gd = gateDeck();
    if (gd) gd.gate.reset();
    decks.leave();
    deckUI.closeDeck();
    studio.where = 'jungle';
    jungle.setActive(true);
    jungle.arrive();
    deckUI.showJungle(true);
    studioUI.setLoc('P4R 7K2 // UNCHARTED');
    sfx.startJungle();
    // the gate counts once someone has really been through it
    setTimeout(() => { if (studio.where === 'jungle') eggs.award('gate'); }, reducedTrip ? 1200 : 2600);
    return;
  }
  // home again: out of the ring on deck 05, which shuts behind
  leaveJungle();
  studio.where = 'deck';
  ambience.setDucked(false);
  const d = deckByKey('gate');
  studioUI.setLoc(d.code);
  decks.arriveByGate(() => deckUI.openDeck('gate'));
  wireGate();
  const gd = gateDeck();
  gd.gate.reset();
  gd.gate.openNow();
  deckUI.gateState('open', 7);
  setTimeout(() => { if (gd.gate.state === 'open') gd.gate.shutdown(); }, reducedTrip ? 600 : 1500);
}
function leaveJungle() {
  if (!jungle) return;
  jungle.setActive(false);
  deckUI.showJungle(false);
  sfx.stopJungle();
}
const deckByKey = (key) => DECKS.find((d) => d.key === key);
// flash the view white, swap what is behind it, then let it fade
function cutTo(fn) {
  studio.cutT = 0;
  studio.cutFn = fn;
}
function setAway(on) {
  document.body.classList.toggle('studio-away', on);
}

function openLift() {
  if (studio.stage !== 'inside' || studio.where !== 'hangar' || !hangar || hangar.stage !== 'hangar') return;
  studioUI.showDoors(false);
  document.body.classList.add('studio-lift');
  studioUI.setLoc('LIFT 03 // PLATFORM');
  hangar.goLift(() => deckUI.showLift('hangar'));
  // build the decks now, while the camera walks over
  const d = ensureDecks();
  (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => d.prepare());
}
function stepOffLift() {
  if (studio.where !== 'hangar' || hangar.stage !== 'lift') return;
  deckUI.hideLift();
  hangar.leaveLift(() => {
    document.body.classList.remove('studio-lift');
    studioUI.setLoc('HANGAR 03 // DOCKED');
    studioUI.showDoors(true);
  });
}
function arriveAt(key, fromAbove, instant = false) {
  studio.where = 'deck';
  setAway(true);
  document.body.classList.remove('studio-lift');
  const d = deckByKey(key);
  studioUI.setLoc(d.code);
  setStudioHash(`studio/${key}`);
  ensureDecks().arrive(key, fromAbove, () => {
    if (key === 'gate') {
      wireGate();
      gateDeck().gate.reset();
      deckUI.gateState('idle', 0);
    }
    deckUI.openDeck(key);
    // the projector runs hot while a piece is up on the screen
    if (key === 'media') decks.setLive(true);
  }, instant);
}
function pickDeck(key) {
  if (studio.stage !== 'inside' || studio.cutT >= 0) return;
  if (studio.where === 'hangar') {
    if (hangar.stage !== 'lift' || key === 'hangar') return;
    deckUI.hideLift();
    hangar.rise(() => cutTo(() => { hangar.parkLift(); arriveAt(key, false); }));
    return;
  }
  // on a deck, standing on its lift
  if (decks.stage !== 'lift') return;
  deckUI.hideLift();
  const here = decks.key;
  if (key === here) {
    decks.backToDeck(() => deckUI.openDeck(here));
    return;
  }
  const up = deckLevel(key) > deckLevel(here);
  if (key === 'hangar') {
    decks.depart(false, () => cutTo(() => {
      decks.leave();
      studio.where = 'hangar';
      setAway(false);
      document.body.classList.add('studio-lift');
      studioUI.setLoc('LIFT 03 // PLATFORM');
      setStudioHash('studio');
      hangar.arriveByLift(() => deckUI.showLift('hangar'));
    }));
    return;
  }
  decks.depart(up, () => cutTo(() => arriveAt(key, !up)));
}
function deckToLift() {
  if (studio.where !== 'deck' || decks.stage !== 'deck') return;
  setAlert(false);
  deckUI.closeDeck();
  decks.setLive(false);
  if (decks.key === 'gate' && gateDeck()) gateDeck().gate.shutdown();
  decks.toLift(() => deckUI.showLift(decks.key));
}

function undock() {
  if (studio.stage !== 'inside' || studio.leaveT >= 0 || studio.where !== 'hangar') return;
  studioUI.closeRoom();
  studioUI.showDoors(false);
  studioUI.showHud(false);
  hangar.leave();
  studio.leaveT = 0;
}

btnStudio.addEventListener('click', () => startDock(false));

// Post chain
let post = null;
function handleResize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.max(2, Math.floor(window.innerWidth * dpr));
  let h = Math.max(2, Math.floor(window.innerHeight * dpr));
  const maxPx = 4200000;
  if (w * h > maxPx) {
    const s = Math.sqrt(maxPx / (w * h));
    w = Math.floor(w * s);
    h = Math.floor(h * s);
  }
  renderer.setSize(w, h, false);
  moteMat.uniforms.uScale.value = h / 2;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (!post) post = createSpacePostChain(renderer, w, h);
  else post.resize(w, h);
  if (hangar) hangar.setViewport(window.innerWidth, window.innerHeight, window.innerWidth <= 980);
  if (decks) decks.setViewport(window.innerWidth, window.innerHeight, window.innerWidth <= 980);
  if (nova) nova.setViewport(window.innerWidth / window.innerHeight);
  if (jungle) jungle.setAspect(window.innerWidth / window.innerHeight);
  if (wormhole) wormhole.setAspect(window.innerWidth / window.innerHeight);
}
window.addEventListener('resize', handleResize);
handleResize();

// Compile every shader up front (solar map included) so the first flight does not stall
solar.root.visible = true;
renderer.compile(scene, camera);
solar.root.visible = false;

// Smooth mouse parallax + 3D planet raycasting
let targetMx = 0, targetMy = 0;
let mx = 0, my = 0;
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

window.addEventListener('mousemove', (e) => {
  targetMx = (e.clientX / window.innerWidth) * 2 - 1;
  targetMy = (e.clientY / window.innerHeight) * 2 - 1;
  pointerNDC.set(targetMx, -targetMy);

  if (studio.stage === 'inside') {
    studio.hover = -1;
    studio.liftHover = false;
    if (studio.where === 'jungle') {
      if (e.target === canvas && !e.buttons) document.body.style.cursor = jungle.hover(pointerNDC) ? 'pointer' : '';
      return;
    }
    if (studio.where === 'deck' && e.target === canvas && onWalkDeck()) {
      if (e.buttons) return;
      document.body.style.cursor = decks.hoverButton(pointerNDC) ? 'pointer' : decks.stage === 'roam' ? 'grab' : '';
      return;
    }
    if (studio.where === 'deck' && e.target === canvas && gateIdleOnDeck() && gateDeck().gate.state === 'open') {
      raycaster.setFromCamera(pointerNDC, decks.camera);
      document.body.style.cursor = raycaster.intersectObject(gateDeck().gate.aperture, false)[0] ? 'pointer' : '';
      return;
    }
    if (studio.where === 'hangar' && hangar.stage === 'hangar' && e.target === canvas) {
      raycaster.setFromCamera(pointerNDC, hangar.camera);
      const hit = raycaster.intersectObjects(hangar.hits, false)[0];
      if (hit && hit.object.userData.lift) studio.liftHover = true;
      else if (hit) studio.hover = hit.object.userData.door;
    }
    document.body.style.cursor = studio.liftHover ? 'pointer' : studio.hover >= 0 ? (DOORS[studio.hover].locked ? 'not-allowed' : 'pointer') : '';
    return;
  }

  if (isSolarMode && solarBlend > 0.5) {
    raycaster.setFromCamera(pointerNDC, camera);
    const toolHit = raycaster.intersectObjects(solar.toolHits, false)[0];
    const hits = toolHit ? [] : raycaster.intersectObjects(solar.planetMeshes, false);
    hoverTool = toolHit ? toolHit.object.userData.toolIndex : -1;
    if (toolHit) {
      const t = tools[hoverTool];
      toolLabel.innerHTML = `${escapeHtml(prettyName(t.name))}<small>${escapeHtml(toolDesc(t))} · open on GitHub</small>`;
      hoverPlanetIdx = -1;
      document.body.style.cursor = 'pointer';
    } else if (hits.length > 0) {
      hoverPlanetIdx = hits[0].object.userData.chapterIndex;
      document.body.style.cursor = 'pointer';
    } else {
      hoverPlanetIdx = -1;
      document.body.style.cursor = '';
    }
  } else {
    hoverPlanetIdx = -1;
    hoverTool = -1;
    document.body.style.cursor = '';
  }
});

window.addEventListener('click', (e) => {
  // the end of a look around in the jungle is not a click
  if (studio.stage === 'inside' && studio.where === 'jungle' && jungle.consumeDrag()) return;
  if (e.target === canvas && !eggs.busy) {
    pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    const egg = eggs.pick(pointerNDC);
    if (egg) { eggs.collect(egg); return; }
  }
  if (studio.stage === 'inside') {
    if (e.target === canvas && studio.where === 'jungle') {
      pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
      jungle.tap(pointerNDC);
      return;
    }
    if (e.target === canvas && onWalkDeck()) {
      if (decks.consumeDrag()) return;
      pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
      const what = decks.tap(pointerNDC);
      if (what === 'button') setAlert(!bridgeDeck().alerting);
      else if (what === 'holo') holoTalk.speak();
      else if (what === 'lab') openLab();
      return;
    }
    if (e.target === canvas && studio.where === 'deck' && gateIdleOnDeck() && gateDeck().gate.state === 'open') {
      pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
      raycaster.setFromCamera(pointerNDC, decks.camera);
      if (raycaster.intersectObject(gateDeck().gate.aperture, false)[0]) stepThrough();
      return;
    }
    if (e.target !== canvas || !hangar || studio.where !== 'hangar' || hangar.stage !== 'hangar') return;
    pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    raycaster.setFromCamera(pointerNDC, hangar.camera);
    const hit = raycaster.intersectObjects(hangar.hits, false)[0];
    if (hit && hit.object.userData.lift) openLift();
    else if (hit) openDoor(hit.object.userData.door);
    return;
  }
  if (!isSolarMode || solarBlend < 0.5) return;
  if (e.target !== canvas) return;
  pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  raycaster.setFromCamera(pointerNDC, camera);
  const toolHit = raycaster.intersectObjects(solar.toolHits, false)[0];
  if (toolHit) {
    const t = tools[toolHit.object.userData.toolIndex];
    if (t) window.open(t.url, '_blank', 'noopener');
    return;
  }
  const hits = raycaster.intersectObjects(solar.planetMeshes, false);
  if (hits.length > 0) {
    selectPlanet(hits[0].object.userData.chapterIndex);
    setOrbit(true);
  }
});

// eggs under the pointer win the cursor over whatever the scene handler chose
window.addEventListener('mousemove', (e) => {
  if (e.target === canvas && !eggs.busy && eggs.pick(pointerNDC)) document.body.style.cursor = 'pointer';
});

let simT = 0;
let manualSeek = false;
let lastReal = performance.now();
let warmFrames = 0;
const FLIGHT_DUR = 2.6; // ~2.6s cinematic spaceflight transition
const solarCamPos = new THREE.Vector3(-8.5, 3.8, 34.0);
const solarMidPos = new THREE.Vector3(-12.5, 7.2, 20.5); // sweeping arc past the orbital station
const solarLookAt = new THREE.Vector3(5.5, -0.5, -56.0);
const solarMidLook = new THREE.Vector3(9.5, 1.8, -36.0);

// The solar map framing adapts to the window: keep the designed view when everything
// fits, otherwise pull back and slide until every planet (and its label) is inside the
// free area beside or below the info panel.
const solarCamFit = solarCamPos.clone();
const solarLookFit = solarLookAt.clone();
let solarFitKey = '';
let solarFitSlack = 1;
let frameNo = 0;
function fitSolarCamera() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const pr = document.getElementById('holo-panel').getBoundingClientRect();
  const key = `${W}x${H}:${Math.round(pr.right)}:${Math.round(pr.bottom)}`;
  if (key === solarFitKey) return;
  solarFitKey = key;
  const toX = (px) => (px / W) * 2 - 1;
  const toY = (py) => 1 - (py / H) * 2;
  const pad = 24;
  const labelsOn = W > 640;
  const labW = labelsOn ? (210 / W) * 2 : 0;
  const labH = labelsOn ? (14 / H) * 2 : 0;
  const dir = solarLookAt.clone().sub(solarCamPos).normalize();
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, dir).normalize();
  const ky = Math.tan(THREE.MathUtils.degToRad(48 / 2));
  const kx = ky * (W / H);
  const bodies = ABOUT_CHAPTERS.map((ch) => ({ q: ch.pos, r: ch.radius * 1.2 * (ch.palette.ring ? 1.8 : 1.0) }));
  // For a free area and a pull back d, find the lateral shift that keeps every body inside
  const solve = (A, d) => {
    const P = solarCamPos.clone().addScaledVector(dir, -d);
    let sxLo = -Infinity, sxHi = Infinity, syLo = -Infinity, syHi = Infinity;
    for (const b of bodies) {
      const v = b.q.clone().sub(P);
      const z = v.dot(dir);
      const x = v.dot(right);
      const y = v.dot(up);
      sxHi = Math.min(sxHi, x - b.r - A.xL * z * kx);
      sxLo = Math.max(sxLo, x + b.r - (A.xR - labW) * z * kx);
      syHi = Math.min(syHi, y - b.r - (A.yB + labH) * z * ky);
      syLo = Math.max(syLo, y + b.r - (A.yT - labH) * z * ky);
    }
    return sxLo <= sxHi && syLo <= syHi ? { P, d, sx: Math.min(sxHi, Math.max(sxLo, 0)), sy: Math.min(syHi, Math.max(syLo, 0)) } : null;
  };
  const fitIn = (A) => {
    const f0 = solve(A, 0);
    if (f0) return f0;
    let lo = 0, hi = 20;
    while (!solve(A, hi) && hi < 400) hi *= 2;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (solve(A, m)) hi = m; else lo = m; }
    return solve(A, hi);
  };
  // Candidate free areas (NDC): beside the panel and below it; take the one that needs less pull back
  const base = { xL: toX(pad), xR: toX(W - pad), yT: toY(110), yB: toY(H - 90) };
  const areas = [];
  if (W - pr.right > W * 0.25) areas.push({ ...base, xL: toX(pr.right + pad) });
  if (H - pr.bottom > H * 0.25) areas.push({ ...base, yT: Math.min(base.yT, toY(pr.bottom + pad)) });
  let fit = null;
  for (const A of areas) {
    const f = fitIn(A);
    if (f && (!fit || f.d < fit.d)) fit = f;
  }
  // no usable room (phones, where the panel fills the screen): keep the designed view
  if (!fit) fit = { P: solarCamPos.clone(), d: 0, sx: 0, sy: 0 };
  const d = fit.d;
  solarCamFit.copy(fit.P).addScaledVector(right, fit.sx).addScaledVector(up, fit.sy);
  solarLookFit.copy(solarLookAt).addScaledVector(dir, -d).addScaledVector(right, fit.sx).addScaledVector(up, fit.sy);
  solarFitSlack = d > 0 || fit.sx !== 0 || fit.sy !== 0 ? 0.25 : 1;
}
const tmpCamPos = new THREE.Vector3();
const tmpLookAt = new THREE.Vector3();
const tmpProj = new THREE.Vector3();
const tmpSun = new THREE.Vector3();
const orbitFocus = new THREE.Vector3();
const orbitGoal = new THREE.Vector3();
const orbitCam = new THREE.Vector3();
const orbitLook = new THREE.Vector3();
const orbitDir = new THREE.Vector3();
const orbitRight = new THREE.Vector3();
const orbitUpV = new THREE.Vector3(0, 1, 0);
let orbitRadius = 3;

// Opening flight: from deep space past the sun's glare down to the station.
// Plays on every page load, skippable. With reduced motion it runs shorter and without the roll.
const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const INTRO_DUR = reducedMotion ? 4.0 : 5.5;
const introCamA = new THREE.Vector3(-34.0, 26.0, 150.0);
const introCamB = new THREE.Vector3(-16.0, 12.0, 48.0);
const introLookA = new THREE.Vector3(30.0, 18.0, -80.0);
const introLookB = new THREE.Vector3(14.0, 2.0, -40.0);
const tmpIntroA = new THREE.Vector3();
const tmpIntroB = new THREE.Vector3();
let introP = 0;
let introSpeed = 1;
function endIntro() {
  if (!document.body.classList.contains('intro')) return;
  document.body.classList.remove('intro');
  // the privacy question comes first, the welcome call once it is answered
  if (consent.decided()) comm.offer();
  else {
    consent.offer();
    let called = false;
    consent.onChange(() => { if (!called) { called = true; comm.offer(); } });
  }
}
if (introP >= 1) endIntro();
const skipIntro = () => { if (introP < 1) introSpeed = 5; };
window.addEventListener('pointerdown', skipIntro);
window.addEventListener('keydown', skipIntro);
window.addEventListener('wheel', skipIntro, { passive: true });
const sunInfo = { uv: new THREE.Vector2(), vis: 0 };

function smootherstep(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function quadBezier(out, p0, p1, p2, t) {
  const u = 1 - t;
  out.set(
    u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z
  );
  return out;
}

// Flight between the live orbit pose and the bay mouth on the station's hub.
// The path is a cubic bezier along the dock axis, the roll settles onto the station's up.
const liveLook = new THREE.Vector3();
const dockPos = new THREE.Vector3();
const dockN = new THREE.Vector3();
const dockUp = new THREE.Vector3();
const dockA = new THREE.Vector3();
const dockB = new THREE.Vector3();
const dockC = new THREE.Vector3();
const dockLook = new THREE.Vector3();
const dockStartPos = new THREE.Vector3();
const dockStartLook = new THREE.Vector3();
function cubicBezier(out, p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return out.set(
    a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    a * p0.y + b * p1.y + c * p2.y + d * p3.y,
    a * p0.z + b * p1.z + c * p2.z + d * p3.z
  );
}
function dockFlight(dt) {
  if (!manualSeek) {
    if (studio.stage === 'dock') studio.p = Math.min(1, studio.p + dt / DOCK_DUR);
    else studio.p = Math.max(0, studio.p - dt / UNDOCK_DUR);
  }
  const p = studio.p;
  // eases in, then keeps its speed into the mouth so the cut lands mid motion
  const s = p * p * (2 - p);
  station.root.updateMatrixWorld(true);
  station.dockAnchor.getWorldPosition(dockPos);
  dockN.set(0, 0, 1).transformDirection(station.dockAnchor.matrixWorld);
  dockUp.set(0, 1, 0).transformDirection(station.dockAnchor.matrixWorld);
  dockStartPos.copy(camera.position);
  dockStartLook.copy(liveLook);
  dockA.copy(dockPos).addScaledVector(dockN, 9).addScaledVector(dockUp, 1.4);
  dockB.copy(dockPos).addScaledVector(dockN, 2.6);
  dockC.copy(dockPos).addScaledVector(dockN, -0.35);
  cubicBezier(tmpCamPos, dockStartPos, dockA, dockB, dockC, s);
  // look: from the live target to the mouth, then down the dock axis
  dockLook.copy(dockPos).addScaledVector(dockN, -6);
  const kl = smootherstep(p / 0.55);
  tmpLookAt.copy(dockStartLook).lerp(dockLook, kl);
  camera.position.copy(tmpCamPos);
  const roll = smootherstep((p - 0.25) / 0.6) * (calmMotion ? 0.5 : 0.85);
  camera.up.set(0, 1, 0).lerp(dockUp, roll).normalize();
  camera.lookAt(tmpLookAt);
  camera.fov = camera.fov + (46 - camera.fov) * smootherstep(p / 0.5) + smootherstep((p - 0.82) / 0.18) * 22;
  camera.updateProjectionMatrix();
  // white out right before the bay mouth fills the frame
  studio.flash = smootherstep((p - 0.84) / 0.16);
  dockFlash.style.opacity = studio.flash.toFixed(3);
  if (studio.stage === 'dock' && p >= 1) {
    studio.stage = 'inside';
    hangar.enter(false);
    enteredHangar();
  } else if (studio.stage === 'undock' && p <= 0) {
    studio.stage = 'off';
    dockFlash.style.opacity = '0';
    document.body.classList.remove('studio-active');
    btnStudio.classList.remove('active');
    stageEl.inert = false;
    setStudioHash('');
  }
}

// One frame inside the hangar or on a deck: their own scenes through the same post chain
const doorProject = (i, w, h, out) => hangar.doorScreen(i, w, h, out);
const holoProject = (i, w, h, out) => hangar.holoScreen(i, w, h, out);
const liftProject = (w, h, out) => hangar.liftScreen(w, h, out);
const mediaRect = { x: 0, y: 0, w: 0, h: 0, visible: false };
function studioFrame(t, dt) {
  mx += (targetMx - mx) * 0.06;
  my += (targetMy - my) * 0.06;
  const was = studio.where;
  const onDeck = was === 'deck';
  if (onDeck) decks.update(t, dt, { mx, my });
  if (holoTalk.speaking && !onBridge() && was !== 'supernova') holoTalk.stop();
  else if (was === 'hangar') hangar.update(t, dt, { mx, my, hover: studio.hover >= 0 ? studio.hover : studioUI.hoverButton, liftHot: studio.liftHover || studioUI.hoverLift });
  // the flash from the cut fades as the bay opens up; on the way out it builds again
  if (studio.leaveT >= 0) {
    studio.leaveT += dt;
    studio.flash = smootherstep(studio.leaveT / 1.1);
    if (studio.leaveT >= 1.15) {
      studio.leaveT = -1;
      document.body.classList.remove('studio-inside');
      studio.stage = 'undock';
      studio.p = 1;
    }
  } else if (studio.cutT >= 0) {
    // a lift cut: white out, swap the scene behind the flash, then fade back in
    studio.cutT += dt;
    studio.flash = Math.max(studio.flash, smootherstep(studio.cutT / 0.4));
    if (studio.cutT >= 0.42) {
      const fn = studio.cutFn;
      studio.cutT = -1;
      studio.cutFn = null;
      if (fn) fn();
    }
  } else {
    studio.flash = Math.max(0, studio.flash - dt / 0.9);
  }
  dockFlash.style.opacity = studio.flash.toFixed(3);
  sensorPill.classList.remove('alert');
  hudClock.textContent = `SYS.TIME ${new Date().toISOString().slice(11, 19)} UTC`;
  if (studio.where === 'wormhole') {
    const k = wormhole.update(t, was === 'wormhole' ? dt : 0);
    sensorPill.classList.add('alert');
    sensorText.textContent = 'SUBSPACE // IN TRANSIT';
    if (k >= 1 && !studio.travelDone && studio.cutT < 0) { studio.travelDone = true; cutTo(finishTravel); }
    post.render(wormhole.scene, wormhole.camera, t, dt, null);
    return;
  }
  if (studio.where === 'supernova') {
    const f = nova.update(t, dt);
    post.render(f.scene, f.camera, t, dt, f.sun, 0, f.fx);
    return;
  }
  if (studio.where === 'jungle') {
    jungle.update(t, was === 'jungle' ? dt : 0);
    sensorText.textContent = jungle.state === 'dialing' || jungle.state === 'leaving' ? 'GATE ACTIVE // DIALING HOME' : 'P4R 7K2 // UNCHARTED';
    post.render(jungle.scene, jungle.camera, t, dt, jungle.sunOnScreen(), 1);
    return;
  }
  if (studio.where === 'deck') {
    // the cut may just have swapped us over: make sure the deck camera has a pose before drawing
    if (!onDeck) decks.update(t, 0, { mx, my });
    deckUI.placeMedia(decks.screenRect(window.innerWidth, window.innerHeight, mediaRect));
    const red = decks.key === 'command' && bridgeDeck() && bridgeDeck().alerting;
    sensorPill.classList.toggle('alert', !!red);
    sensorText.textContent = red ? 'DECK 04 // RED ALERT' : deckByKey(decks.key).code;
    post.render(decks.scene, decks.camera, t, dt, null);
    return;
  }
  if (was !== 'hangar') hangar.update(t, 0, { mx, my, hover: -1, liftHot: false });
  studioUI.placeDoors(doorProject, studio.hover, liftProject, studio.liftHover);
  studioUI.placeHolo(holoProject);
  const room = hangar.stage === 'room' || hangar.stage === 'toRoom' ? DOORS[hangar.room] : null;
  const onLift = ['toLift', 'lift', 'rising', 'lowering', 'fromLift'].includes(hangar.stage);
  sensorText.textContent = room ? `${room.code}` : onLift ? 'LIFT 03 // PLATFORM' : 'DOCKED // HANGAR 03';
  post.render(hangar.scene, hangar.camera, t, dt, null);
}

function updateScene(t, dt) {
  simT = t;
  if (fw.running && !manualSeek) fw.t += dt;
  // Once the screen is black the page stays dark: no more rendering, only the last line
  if (fw.running && fw.t > FW.T_BLACK + 0.2) {
    const ov = overlayAt(fw.t);
    fwBlack.style.opacity = '1';
    fwFlash.style.opacity = '0';
    fwNote.style.opacity = ov.note.toFixed(3);
    if (!fw.quiet) { fw.quiet = true; ambience.setDucked(true); }
    return;
  }
  if (studio.stage === 'inside') { eggs.update(dt); studioFrame(t, dt); return; }
  // The farewell owns the scene until then
  const fwScene = fw.running;
  if (fwScene) fwPath.sample(fw.t, fwPose);
  mx += (targetMx - mx) * 0.06;
  my += (targetMy - my) * 0.06;

  // Time-driven flight progress [0..1] over FLIGHT_DUR with quintic ease-in-out
  if (!manualSeek) {
    const dir = isSolarMode ? 1 : -1;
    solarBlend = Math.max(0, Math.min(1, solarBlend + (dir * dt) / FLIGHT_DUR));
    const odir = isOrbit && solarBlend > 0.6 ? 1 : -1;
    orbitBlend = Math.max(0, Math.min(1, orbitBlend + (odir * dt) / (FLIGHT_DUR * 0.8)));
  }
  const ob = smootherstep(orbitBlend);
  if (!manualSeek && introP < 1) introP = Math.min(1, introP + (dt * introSpeed) / INTRO_DUR);
  if (introP > 0.72) endIntro();
  const ip = 1 - Math.pow(1 - introP, 3); // ease out: fast arrival, gentle settle
  const eb = smootherstep(solarBlend);
  const midBell = Math.sin(eb * Math.PI); // peaks at 1.0 mid-flight, 0 at endpoints

  // Focus nudge toward selected planet when in solar mode
  const activeCh = ABOUT_CHAPTERS[activePlanetIdx];
  if (eb > 0 && (frameNo++ % 20 === 0 || !solarFitKey)) fitSolarCamera();
  const focusShiftX = eb * (1 - ob) * (activeCh.pos.x - 18.0) * 0.14 * solarFitSlack;
  const focusShiftY = eb * (1 - ob) * (activeCh.pos.y) * 0.12 * solarFitSlack;

  // Curved first-person spaceflight trajectory + subtle shuttle bank/roll mid-flight
  quadBezier(tmpCamPos, baseCamPos, solarMidPos, solarCamFit, eb);
  quadBezier(tmpLookAt, baseLookAt, solarMidLook, solarLookFit, eb);
  if (ip < 1) {
    // quadratic path from deep space into the regular orbit framing
    quadBezier(tmpIntroA, introCamA, introCamB, tmpCamPos, ip);
    quadBezier(tmpIntroB, introLookA, introLookB, tmpLookAt, ip);
    tmpCamPos.copy(tmpIntroA);
    tmpLookAt.copy(tmpIntroB);
  }

  if (orbitBlend > 0) {
    // Park beside the selected planet, seen from the lit side, with the planet left of centre
    // so the story window on the right never covers it. The focus eases between planets.
    const item = solar.planetItems[activePlanetIdx];
    item.pGroup.getWorldPosition(orbitGoal);
    const goalR = activeCh.radius * item.pGroup.scale.x * (activeCh.palette.ring ? 1.75 : 1.0);
    if (!orbitPrimed) { orbitFocus.copy(orbitGoal); orbitRadius = goalR; orbitPrimed = true; }
    const k = manualSeek ? 1 : Math.min(1, dt * 2.2);
    orbitFocus.lerp(orbitGoal, k);
    orbitRadius += (goalR - orbitRadius) * k;
    const narrow = window.innerWidth <= 980;
    // portrait: back off until the planet fits the width, with some air either side
    const fitW = camera.aspect < 1 ? 1.4 / (Math.tan(THREE.MathUtils.degToRad(17)) * camera.aspect) : 0;
    const dist = orbitRadius * Math.max(narrow ? 6.2 : 5.0, fitW);
    const sway = reducedMotion ? 0 : Math.sin(t * 0.07) * 0.32;
    orbitDir.copy(solarCamPos).sub(orbitFocus).normalize().applyAxisAngle(orbitUpV, -0.38 + sway);
    orbitCam.copy(orbitFocus).addScaledVector(orbitDir, dist);
    orbitCam.y += orbitRadius * 0.35;
    orbitRight.crossVectors(orbitUpV, orbitDir).normalize();
    const halfH = Math.tan(THREE.MathUtils.degToRad(20)) * dist;
    orbitLook.copy(orbitFocus);
    // narrow: the planet sits in the band above the story window
    if (narrow) orbitLook.y -= halfH * (camera.aspect < 1 ? 0.5 : 0.42);
    else orbitLook.addScaledVector(orbitRight, halfH * camera.aspect * 0.42);
    tmpCamPos.lerp(orbitCam, ob);
    tmpCamPos.y += Math.sin(ob * Math.PI) * 2.0;
    tmpLookAt.lerp(orbitLook, ob);
  } else orbitPrimed = false;

  camera.fov = 42 + eb * 6 - ob * 8 + midBell * 3.5 + (1 - ip) * 10;
  camera.updateProjectionMatrix();

  // Weightless zero-G orbital camera drift + parallax
  camera.position.set(
    tmpCamPos.x + Math.sin(t * 0.14) * 0.65 * (1 - ob * 0.6) + mx * (0.85 + eb * 0.6) * (1 - ob * 0.55),
    tmpCamPos.y + Math.cos(t * 0.11) * 0.35 * (1 - ob * 0.6) - my * (0.45 + eb * 0.4) * (1 - ob * 0.55),
    tmpCamPos.z
  );
  const bank = (isSolarMode ? -1 : 1) * midBell * 0.075 + (reducedMotion ? 0 : (1 - ip) * (1 - ip) * 0.22);
  camera.up.set(Math.sin(bank), Math.cos(bank), 0);
  liveLook.set(
    tmpLookAt.x + focusShiftX + mx * 0.5,
    tmpLookAt.y + focusShiftY - my * 0.3,
    tmpLookAt.z
  );
  camera.lookAt(liveLook);
  if (studio.stage === 'dock' || studio.stage === 'undock') dockFlight(dt);
  if (fwScene) {
    camera.position.copy(fwPose.pos);
    camera.up.copy(fwPose.up);
    // Portrait screens are narrow: turn the gaze further toward the sun so it stays in frame
    if (camera.aspect < 1) {
      const toSun = smootherstep((fw.t - (FW.T_PATH + FW.PATH * 0.45)) / (FW.PATH * 0.55)) * (1 - smootherstep((fw.t - FW.T_WARP) / 0.8));
      fwPose.look.lerp(SUN_CENTER, toSun * (1 - camera.aspect) * 0.75);
    }
    camera.lookAt(fwPose.look);
    camera.fov = fwPose.fov * (camera.aspect < 1 ? 1 + (1 - camera.aspect) * 0.25 : 1);
    camera.updateProjectionMatrix();
  }
  // The sky is at infinity: keep it centred on the camera
  backdrop.mesh.position.copy(camera.position);

  // Subtle 3D Stark holographic tilt
  holoPanel.style.transform = `perspective(1200px) rotateY(${mx * 4.5}deg) rotateX(${-my * 3.2}deg)`;

  // Smoothly recede home planet & station to lower-left in solar system view so all 4 submenu planets shine cleanly
  planet.group.position.set(
    16.5 - eb * 22.0,
    -34.5 - eb * 14.0,
    -46.0 - eb * 44.0
  );
  const homeScale = 1.0 - eb * 0.45;
  planet.group.scale.setScalar(homeScale);
  if (fwScene) {
    const k = smootherstep(fw.t / 5.5);
    planet.group.position.lerp(fw.planetPos, k);
    planet.group.scale.setScalar(homeScale + (FW_HOME_SCALE - homeScale) * k);
  }

  backdrop.mat.uniforms.uTime.value = t;
  planet.planetMat.uniforms.uTime.value = t;
  planet.auroraMat.uniforms.uFade.value = (1 - eb) * smootherstep((ip - 0.75) / 0.25) * (1 + music.pulse * 2.5 + music.kickEnv * 3);
  // the station only pulses to music in the offline reel capture
  if (reelMusic) {
    music.pulse = reelMusic.pulse;
    music.kickEnv = reelMusic.kick;
  } else {
    music.pulse = 0;
    music.kickEnv = 0;
  }
  music.kick = 0;
  station.update(t, music.pulse, music.kickEnv, studio.stage === 'off' ? 0 : smootherstep(studio.p));
  // Traffic and the comet belong to the orbit view; keep them out of the solar map
  const trafficOn = eb < 0.35 && !fwScene;
  ships.root.visible = trafficOn;
  const warpEv = trafficOn ? ships.update(t) : null;
  if (warpEv && warpEv.events && !manualSeek) {
    for (const ev of warpEv.events) {
      tmpProj.copy(ev.pos).project(camera);
      if (Math.abs(tmpProj.x) < 1.3 && tmpProj.z < 1) ambience.warp(tmpProj.x, ev.type === 'out');
    }
  }
  const cometActive = comet.update(t, camera) && trafficOn;
  if (!trafficOn) comet.root.visible = false;
  if (fwScene) {
    // no planets on the way out: only the station, the sun and the dark
    solar.update(t, eb, activePlanetIdx, -1, camera, -1, 1);
  } else {
    solar.update(t, eb, activePlanetIdx, hoverPlanetIdx, camera, hoverTool, ob);
  }
  updateEggs(t, dt, eb);
  // Farewell effects: the real sun, warp streaks, overlays and the whoosh
  const fwSun = fwScene ? smootherstep((fw.t - 2.0) / 4.0) : 0;
  fwFx.setSun(fwSun, t);
  backdrop.mat.uniforms.uSunGain.value = 1 - fwSun;
  if (fwScene) {
    // Streaks only once the last lap is done and the slingshot fires
    const op = fwPose.phase === 'warp' || fwPose.phase === 'black' ? smootherstep((fw.t - FW.T_WARP) / 0.6) : 0;
    fwFx.updateStreaks(fwPose.speed, dt, op);
    if (fw.t > FW.T_WARP + 2.2 && !fw.sounded) { fw.sounded = true; ambience.warp(0, true, true); }
  } else fwFx.updateStreaks(0, dt, 0);
  if (fw.running) {
    const ov = overlayAt(fw.t);
    fwBars.style.opacity = ov.bars.toFixed(3);
    fwCard.style.opacity = ov.card.toFixed(3);
    fwFlash.style.opacity = ov.white.toFixed(3);
    fwBlack.style.opacity = ov.black.toFixed(3);
  }

  // Floating label for the hovered tool satellite
  const sat = hoverTool >= 0 && eb > 0.5 ? solar.satellites[hoverTool] : null;
  toolLabel.classList.toggle('visible', !!sat);
  if (sat) {
    sat.sat.getWorldPosition(tmpProj).project(camera);
    toolLabel.style.left = `${((tmpProj.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px`;
    toolLabel.style.top = `${((-tmpProj.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px`;
    if (!toolLabel.innerHTML) toolLabel.textContent = prettyName(tools[hoverTool].name);
    aboutTools.querySelectorAll('.about-tool').forEach((el) => el.classList.toggle('hot', Number(el.dataset.tool) === hoverTool));
  }
  motes.rotation.y = t * 0.008;

  // Project 3D planet positions to 2D callout labels on the right side
  if (eb > 0.05) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    solar.planetItems.forEach((item, i) => {
      tmpProj.copy(item.pGroup.position);
      tmpProj.x += item.ch.radius * (item.ch.palette.ring ? 2.5 : 1.6);
      tmpProj.project(camera);
      const sx = (tmpProj.x * 0.5 + 0.5) * w;
      const sy = (-tmpProj.y * 0.5 + 0.5) * h;
      calloutEls[i].style.left = `${sx.toFixed(1)}px`;
      calloutEls[i].style.top = `${sy.toFixed(1)}px`;
    });
  }

  // Reactive HUD telemetry sensor
  if (studio.stage === 'dock' || studio.stage === 'undock') {
    sensorPill.classList.add('alert');
    sensorText.textContent = studio.stage === 'dock' ? 'DOCKING // HANGAR 03' : 'UNDOCKING // HANGAR 03';
  } else if (isOrbit) {
    sensorPill.classList.remove('alert');
    sensorText.textContent = `ORBIT LOCK // ${activeCh.code}`;
  } else if (isSolarMode) {
    sensorPill.classList.remove('alert');
    sensorText.textContent = `SOLAR MAP // ${activeCh.code}`;
  } else if (warpEv && warpEv.active) {
    sensorPill.classList.add('alert');
    sensorText.textContent = warpEv.label;
  } else if (cometActive) {
    sensorPill.classList.remove('alert');
    sensorText.textContent = 'COMET TRACKING // SECTOR 07';
  } else {
    sensorPill.classList.remove('alert');
    sensorText.textContent = 'ORBIT NOMINAL // RELAY 04';
  }

  // UTC clock
  const now = new Date();
  hudClock.textContent = `SYS.TIME ${now.toISOString().slice(11, 19)} UTC`;

  // Sun screen position for god rays and lens flare
  if (fwSun > 0.5) tmpSun.copy(SUN_CENTER).project(camera);
  else tmpSun.copy(SUN_DIR).multiplyScalar(400).add(camera.position).project(camera);
  const inFront = tmpSun.z < 1.0;
  sunInfo.uv.set(tmpSun.x * 0.5 + 0.5, tmpSun.y * 0.5 + 0.5);
  const edge = Math.max(Math.abs(tmpSun.x), Math.abs(tmpSun.y));
  sunInfo.vis = inFront ? 1.0 - smootherstep((edge - 1.0) / 0.6) : 0;
  post.render(scene, camera, t, dt, sunInfo);
}

window.__shotReady = false;
window.__seek = (t) => {
  manualSeek = true;
  introP = 1;
  endIntro();
  updateScene(t, 0.041667);
};
window.__introAt = (p) => {
  manualSeek = true;
  introP = p;
  updateScene(simT, 0.041667);
};
// Offline video capture: one deterministic frame with intro progress, music
// energy and a horizontal view shift for portrait framing.
let reelMusic = null;
window.__frame = (o) => {
  manualSeek = true;
  introP = o.intro;
  reelMusic = { pulse: o.pulse || 0, kick: o.kick || 0 };
  const w = window.innerWidth;
  const h = window.innerHeight;
  const z = o.zoom || 1;
  if (o.shiftX || o.shiftY || z !== 1) {
    camera.setViewOffset(w, h, (o.shiftX || 0) * w + (w * (1 - z)) / 2, (o.shiftY || 0) * h + (h * (1 - z)) / 2, w * z, h * z);
  } else camera.clearViewOffset();
  updateScene(o.t, o.dt);
};
window.__setSolar = (on, idx = 0) => {
  manualSeek = true;
  introP = 1;
  endIntro();
  setSolarMode(on);
  solarBlend = on ? 1.0 : 0.0;
  selectPlanet(idx);
  updateScene(simT, 0.041667);
};
window.__farewellAt = (sec, dt = 0.041667, reps = 3) => {
  manualSeek = true;
  introP = 1;
  endIntro();
  if (!fw.running) startFarewell();
  fw.t = sec;
  for (let i = 0; i < reps; i++) updateScene(simT + dt, dt);
};
window.__setOrbit = (idx) => {
  manualSeek = true;
  introP = 1;
  endIntro();
  setSolarMode(true);
  solarBlend = 1.0;
  selectPlanet(idx);
  setOrbit(idx >= 0);
  orbitBlend = idx >= 0 ? 1.0 : 0.0;
  for (let i = 0; i < 40; i++) updateScene(simT, 0.041667);
};

// Look dev hook: dock:<0..1>, hangar, hover:<door>, what, devlog
window.__setHangar = (what) => {
  manualSeek = true;
  introP = 1;
  endIntro();
  const [kind, arg] = String(what).split(':');
  if (kind === 'dock') {
    if (studio.stage === 'off') startDock(false);
    studio.p = Number(arg);
    for (let i = 0; i < 3; i++) updateScene(simT, 0.041667);
    return;
  }
  if (studio.stage !== 'inside') { studio.stage = 'off'; startDock(true); }
  studio.flash = 0;
  if (kind === 'hover') studio.hover = Number(arg);
  if (kind === 'what' || kind === 'devlog' || kind === 'repo') {
    const i = DOORS.findIndex((d) => d.key === kind);
    if (hangar.room !== i) { hangar.goRoom(i, true); studioUI.showDoors(false); studioUI.openRoom(kind); }
  }
  for (let i = 0; i < 40; i++) updateScene(simT + i * 0.041667, 0.041667);
};

// Look dev hook: straight into the jungle, optionally at a pose (x, z, yaw, pitch)
window.__jungle = (x, z, yaw, pitch) => {
  if (studio.stage !== 'inside') { introP = 1; endIntro(); startDock(true); }
  if (studio.where !== 'jungle') {
    studioUI.closeRoom();
    studioUI.showDoors(false);
    hangar.parkLift();
    setAway(true);
    ensureDecks();
    ensureJungle();
    studio.travelTo = 'jungle';
    finishTravel();
  }
  if (x != null) jungle.debugPose(x, z, yaw, pitch);
};

// Look dev hook: one still of the supernova at film time T on the bridge, negative for the dark after it
window.__nova = async (T, hold = 1) => {
  manualSeek = true;
  ensureDecks();
  if (!nova) await ensureNova();
  studio.where = 'supernova';
  studio.flash = 0;
  dockFlash.style.opacity = '0';
  document.body.classList.add('nova');
  fwBars.style.opacity = '1';
  if (!nova.framed) { const l = bridgeDeck().labPose(false); nova.frameFrom(l.pos, l.look, l.fov); }
  const f = nova.debug(T, 20, hold);
  post.render(f.scene, f.camera, 20 + T, 0.04, f.sun, 0, f.fx);
};

// Deep links: #studio, #studio/what, #studio/devlog, #studio/repo and #studio/<deck> skip the intro and open the hangar
(() => {
  const m = location.hash.match(/^#studio(?:\/(what|devlog|repo|media|party|quarters|command|gate))?$/);
  if (!m) return;
  introP = 1;
  endIntro();
  startDock(true);
  if (m[1] && deckByKey(m[1])) {
    studioUI.showDoors(false);
    hangar.parkLift();
    arriveAt(m[1], false, true);
  } else if (m[1]) {
    const i = DOORS.findIndex((d) => d.key === m[1]);
    hangar.goRoom(i, true, () => { studioUI.showDoors(false); studioUI.openRoom(m[1]); });
    setStudioHash(`studio/${m[1]}`);
  }
})();

// Build and compile the hangar ahead of time so docking never stalls on shaders:
// as soon as the pointer or focus reaches the menu entry, or once the intro is over and the page idles
let hangarWarm = false;
function warmHangar() {
  if (hangarWarm) return;
  hangarWarm = true;
  ensureHangar();
  if (renderer.compileAsync) renderer.compileAsync(hangar.scene, hangar.camera).catch(() => {});
}
btnStudio.addEventListener('pointerenter', warmHangar);
btnStudio.addEventListener('focus', warmHangar);
(function idleWarm() {
  if (hangarWarm) return;
  if (introP < 1) { setTimeout(idleWarm, 1000); return; }
  (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => setTimeout(warmHangar, 3000));
})();
window.addEventListener('hashchange', () => {
  if (/^#studio/.test(location.hash) && studio.stage === 'off') startDock(false);
});

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, Math.max(0.001, (now - lastReal) / 1000));
  lastReal = now;
  if (!manualSeek) {
    updateScene(simT + dt, dt);
  }
  if (warmFrames < 3) {
    warmFrames++;
    if (warmFrames === 3) window.__shotReady = true;
  }
}

requestAnimationFrame(animate);
