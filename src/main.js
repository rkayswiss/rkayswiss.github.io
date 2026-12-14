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
  callout.addEventListener('click', () => selectPlanet(idx));
  callout.addEventListener('mouseenter', () => { hoverPlanetIdx = idx; });
  callout.addEventListener('mouseleave', () => { if (hoverPlanetIdx === idx) hoverPlanetIdx = -1; });
  planetLabelsEl.appendChild(callout);
  calloutEls.push(callout);
});
setToolList(BAKED_TOOLS);
selectPlanet(0);

// Optional live refresh: new public repos join the orbit; if GitHub is unreachable the snapshot stays
(async () => {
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
})();

// ---- Tools in orbit (snapshot baked into the build, live list only adds to it) ----
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const prettyName = (n) => n.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const toolDesc = (t) => t.description || (t.language ? `${t.language} project` : 'Tool');

function renderToolList() {
  const ch = ABOUT_CHAPTERS[activePlanetIdx];
  const show = ch && ch.id === 'legacy' && tools.length > 0;
  aboutTools.classList.toggle('visible', show);
  if (!show) return;
  aboutTools.innerHTML = `<div class="about-tools-head">TOOLS IN ORBIT // ${String(tools.length).padStart(2, '0')}</div>` +
    tools.map((t, i) => `<a class="about-tool" data-tool="${i}" href="${escapeHtml(t.url)}" target="_blank" rel="noopener"><span>${escapeHtml(prettyName(t.name))}</span><span class="tool-desc">${escapeHtml(toolDesc(t))}</span></a>`).join('');
  aboutTools.querySelectorAll('.about-tool').forEach((el) => {
    el.addEventListener('mouseenter', () => { hoverTool = Number(el.dataset.tool); });
    el.addEventListener('mouseleave', () => { hoverTool = -1; });
  });
}

function setToolList(list) {
  const known = new Set(tools.map((t) => t.url));
  for (const t of list) if (!known.has(t.url)) tools.push(t);
  solar.setTools(tools);
  renderToolList();
}

function setSolarMode(on) {
  if (on && isPlayerMode) setPlayerMode(false);
  isSolarMode = on;
  holoPanel.classList.toggle('solar-active', on);
  planetLabelsEl.classList.toggle('visible', on);
}

// In-page player for MOD 01: the camera dives toward the home planet while the
// piece plays on a holographic screen beside the menu
const playerEl = document.getElementById('player');
const playerFrame = document.getElementById('player-frame');
const linkAlw = document.getElementById('link-alw');
const PLAYER_SRC = './a-little-weight/';
let isPlayerMode = false;
let playerBlend = 0;
let playerUnloadTimer = 0;

// ---- Ambient sound (off by default, browsers need a click anyway) ----
const ambience = createAmbience();
const btnSound = document.getElementById('btn-sound');
const soundLabel = document.getElementById('sound-label');
btnSound.addEventListener('click', (e) => {
  e.stopPropagation();
  const on = !ambience.enabled;
  ambience.setEnabled(on);
  btnSound.setAttribute('aria-pressed', on ? 'true' : 'false');
  soundLabel.textContent = on ? 'Sound on' : 'Sound off';
});

// Music energy reported by the embedded player (see a-little-weight/index.html)
const music = { level: 0, bass: 0, kick: 0, lastMsg: -1e9, pulse: 0, kickEnv: 0 };
window.addEventListener('message', (e) => {
  if (e.source !== playerFrame.contentWindow || !e.data || e.data.type !== 'alw-audio') return;
  music.level = +e.data.level || 0;
  music.bass = +e.data.bass || 0;
  music.kick = Math.max(music.kick, +e.data.kick || 0);
  music.lastMsg = performance.now();
});

function setPlayerMode(on) {
  if (on === isPlayerMode) return;
  if (on && isSolarMode) setSolarMode(false);
  isPlayerMode = on;
  clearTimeout(playerUnloadTimer);
  if (on) {
    if (!playerFrame.getAttribute('src')) playerFrame.setAttribute('src', PLAYER_SRC);
  } else {
    // Unload after the fade so audio and the second WebGL context stop
    playerUnloadTimer = setTimeout(() => playerFrame.removeAttribute('src'), 700);
  }
  playerEl.classList.toggle('open', on);
  playerEl.setAttribute('aria-hidden', on ? 'false' : 'true');
  ambience.setDucked(on);
  linkAlw.classList.toggle('active', on);
}

linkAlw.addEventListener('click', (e) => {
  // Narrow screens and modified clicks keep the normal link behaviour
  if (window.innerWidth <= 980 || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  setPlayerMode(!isPlayerMode);
});
document.getElementById('btn-player-close').addEventListener('click', () => setPlayerMode(false));

btnAbout.addEventListener('click', () => setSolarMode(true));
btnBack.addEventListener('click', () => setSolarMode(false));
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (isSolarMode) setSolarMode(false);
  if (isPlayerMode) setPlayerMode(false);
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
const moteMat = new THREE.PointsMaterial({
  color: 0x9ce2ff,
  size: 0.08,
  transparent: true,
  opacity: 0.45,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const motes = new THREE.Points(moteGeo, moteMat);
scene.add(motes);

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
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (!post) post = createSpacePostChain(renderer, w, h);
  else post.resize(w, h);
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
  }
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
// Dive toward the home planet for the in-page player
const playerCamPos = new THREE.Vector3(3.0, -2.5, -4.0);
const playerLookAt = new THREE.Vector3(17.0, -6.5, -46.0);
const tmpCamPos = new THREE.Vector3();
const tmpLookAt = new THREE.Vector3();
const tmpProj = new THREE.Vector3();
const tmpSun = new THREE.Vector3();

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

function updateScene(t, dt) {
  simT = t;
  mx += (targetMx - mx) * 0.06;
  my += (targetMy - my) * 0.06;

  // Time-driven flight progress [0..1] over FLIGHT_DUR with quintic ease-in-out
  if (!manualSeek) {
    const dir = isSolarMode ? 1 : -1;
    solarBlend = Math.max(0, Math.min(1, solarBlend + (dir * dt) / FLIGHT_DUR));
    const pdir = isPlayerMode ? 1 : -1;
    playerBlend = Math.max(0, Math.min(1, playerBlend + (pdir * dt) / (FLIGHT_DUR * 0.85)));
  }
  const pb = smootherstep(playerBlend);
  if (!manualSeek && introP < 1) introP = Math.min(1, introP + (dt * introSpeed) / INTRO_DUR);
  if (introP > 0.72) endIntro();
  const ip = 1 - Math.pow(1 - introP, 3); // ease out: fast arrival, gentle settle
  const eb = smootherstep(solarBlend);
  const midBell = Math.sin(eb * Math.PI); // peaks at 1.0 mid-flight, 0 at endpoints

  // Focus nudge toward selected planet when in solar mode
  const activeCh = ABOUT_CHAPTERS[activePlanetIdx];
  const focusShiftX = eb * (activeCh.pos.x - 18.0) * 0.14;
  const focusShiftY = eb * (activeCh.pos.y) * 0.12;

  // Curved first-person spaceflight trajectory + subtle shuttle bank/roll mid-flight
  quadBezier(tmpCamPos, baseCamPos, solarMidPos, solarCamPos, eb);
  quadBezier(tmpLookAt, baseLookAt, solarMidLook, solarLookAt, eb);
  if (ip < 1) {
    // quadratic path from deep space into the regular orbit framing
    quadBezier(tmpIntroA, introCamA, introCamB, tmpCamPos, ip);
    quadBezier(tmpIntroB, introLookA, introLookB, tmpLookAt, ip);
    tmpCamPos.copy(tmpIntroA);
    tmpLookAt.copy(tmpIntroB);
  }
  if (pb > 0) {
    tmpCamPos.lerp(playerCamPos, pb);
    tmpCamPos.y += Math.sin(pb * Math.PI) * 1.2;
    tmpLookAt.lerp(playerLookAt, pb);
  }

  camera.fov = 42 + eb * 6 + midBell * 3.5 - pb * 4 + Math.sin(pb * Math.PI) * 2.5 + (1 - ip) * 10;
  camera.updateProjectionMatrix();

  // Weightless zero-G orbital camera drift + parallax
  camera.position.set(
    tmpCamPos.x + Math.sin(t * 0.14) * 0.65 + mx * (0.85 + eb * 0.6),
    tmpCamPos.y + Math.cos(t * 0.11) * 0.35 - my * (0.45 + eb * 0.4),
    tmpCamPos.z
  );
  const bank = (isSolarMode ? -1 : 1) * midBell * 0.075 + Math.sin(pb * Math.PI) * 0.05 + (reducedMotion ? 0 : (1 - ip) * (1 - ip) * 0.22);
  camera.up.set(Math.sin(bank), Math.cos(bank), 0);
  camera.lookAt(
    tmpLookAt.x + focusShiftX + mx * 0.5,
    tmpLookAt.y + focusShiftY - my * 0.3,
    tmpLookAt.z
  );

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

  backdrop.mat.uniforms.uTime.value = t;
  planet.planetMat.uniforms.uTime.value = t;
  planet.auroraMat.uniforms.uFade.value = (1 - eb) * smootherstep((ip - 0.75) / 0.25) * (1 + music.pulse * 2.5 + music.kickEnv * 3);
  // Smooth the music signal; fade to zero when the player is closed or silent
  const live = isPlayerMode && performance.now() - music.lastMsg < 500;
  music.pulse += ((live ? Math.min(1, music.level * 2.2) : 0) - music.pulse) * Math.min(1, dt * 6);
  music.kickEnv = Math.max(live ? Math.min(1, music.kick) : 0, music.kickEnv * Math.exp(-dt * 7));
  music.kick = 0;
  station.update(t, music.pulse, music.kickEnv);
  // Traffic and the comet belong to the orbit view; keep them out of the solar map
  const trafficOn = eb < 0.35;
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
  solar.update(t, eb, activePlanetIdx, hoverPlanetIdx, camera, hoverTool);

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
  if (isPlayerMode) {
    sensorPill.classList.remove('alert');
    sensorText.textContent = 'DESCENT // A LITTLE WEIGHT';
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
  tmpSun.copy(SUN_DIR).multiplyScalar(400).add(camera.position).project(camera);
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
window.__setPlayer = (on, load = false) => {
  manualSeek = true;
  introP = 1;
  endIntro();
  if (load) setPlayerMode(on);
  else { isPlayerMode = on; playerEl.classList.toggle('open', on); }
  playerBlend = on ? 1.0 : 0.0;
  updateScene(simT, 0.041667);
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
