import * as THREE from 'three';
import { SUN_DIR, createSpaceBackdrop, createOrbitalPlanet } from './space.js';
import { createOrbitalStation } from './station.js';
import { createWarpingShips } from './ships.js';
import { createComet } from './comet.js';
import { createSpacePostChain } from './post.js';

const canvas = document.getElementById('bg-canvas');
const holoPanel = document.getElementById('holo-panel');
const sensorPill = document.getElementById('sensor-pill');
const sensorText = document.getElementById('sensor-text');
const hudClock = document.getElementById('hud-clock');
const gatewayLink = document.getElementById('gateway-link');
const gatewayStatus = document.getElementById('gateway-status');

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

const ambient = new THREE.AmbientLight(0x101c2c, 0.55);
scene.add(ambient);

// World elements
const backdrop = createSpaceBackdrop();
scene.add(backdrop.mesh);

const planet = createOrbitalPlanet();
scene.add(planet.group);

const station = createOrbitalStation();
scene.add(station.root);

const ships = createWarpingShips();
scene.add(ships.root);

const comet = createComet();
scene.add(comet.root);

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
  const maxPx = 1800000;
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

// Smooth mouse parallax for camera + 3D Stark holo panel
let targetMx = 0, targetMy = 0;
let mx = 0, my = 0;
window.addEventListener('mousemove', (e) => {
  targetMx = (e.clientX / window.innerWidth) * 2 - 1;
  targetMy = (e.clientY / window.innerHeight) * 2 - 1;
});

let simT = 0;
let manualSeek = false;
let lastReal = performance.now();
let warmFrames = 0;

function updateScene(t, dt) {
  simT = t;
  mx += (targetMx - mx) * 0.06;
  my += (targetMy - my) * 0.06;

  // Weightless zero-G orbital camera drift + parallax
  camera.position.set(
    baseCamPos.x + Math.sin(t * 0.14) * 0.65 + mx * 0.85,
    baseCamPos.y + Math.cos(t * 0.11) * 0.35 - my * 0.45,
    baseCamPos.z
  );
  camera.lookAt(
    baseLookAt.x + mx * 0.5,
    baseLookAt.y - my * 0.3,
    baseLookAt.z
  );

  // Subtle 3D Stark holographic tilt
  holoPanel.style.transform = `perspective(1200px) rotateY(${mx * 4.5}deg) rotateX(${-my * 3.2}deg)`;

  backdrop.mat.uniforms.uTime.value = t;
  planet.planetMat.uniforms.uTime.value = t;
  station.update(t);
  const warpEv = ships.update(t);
  const cometActive = comet.update(t, camera);
  motes.rotation.y = t * 0.008;

  // Reactive HUD telemetry sensor
  if (warpEv && warpEv.active) {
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

  post.render(scene, camera, t, dt);
}

window.__shotReady = false;
window.__seek = (t) => {
  manualSeek = true;
  updateScene(t, 0.041667);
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
