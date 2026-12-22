import * as THREE from 'three';
import { SUN_DIR, createSpaceBackdrop, createOrbitalPlanet } from './space.js';
import { createOrbitalStation } from './station.js';
import { ABOUT_CHAPTERS, makeSubPlanetMaterial, makeHaloMaterial, makeRingMaterial } from './solar.js';
import { NOVA_LINES } from './holo-lines.js';
import { createNoiseTexture, createCellTexture, createRocks, createFireball, createStar, createStreaks, createShell, createTail, doomPlanet, doomModel, fadeable } from './nova-fx.js';

// ---------------------------------------------------------------------------
// The supernova experiment. The whole destruction is one film whose every frame
// is a function of the film time T: camera, light, fire and each single fragment.
// Rewinding time is therefore exactly that: the same film run back to T = 0,
// where nothing has happened. Everything outside the bridge is made of its own
// copies of the planets and the station, so the rest of the site never notices.
//
//   destroy (T 0..END) -> void (the hologram speaks) -> rewind (T END..0) -> done
// ---------------------------------------------------------------------------

const CUT = { star: 7.6, bang: 15.0, ring: 21.4, world: 25.4, bridge: 29.4, home: 35.4, end: 45.0 };
const REWIND = 10.5;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (x) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
const mix = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createSupernova({ renderer, env, lite, calm, sfx, talk }) {
  const noise = createNoiseTexture(64);
  const cells = createCellTexture(64, 7);
  const fire = createFireball(renderer, noise, cells, lite);
  // the inside of a bursting planet, as a cloud of its own
  const burst = createFireball(renderer, noise, cells, lite, 0.5);
  burst.sheet.renderOrder = 1.5;
  const star = createStar(noise, cells, lite);
  const rocks = createRocks(lite ? 260 : 1100, 311, noise, cells);
  const shell = createShell(noise);
  const sparks = createStreaks(lite ? 1400 : 4200, 5, [1.0, 0.34, 0.10], [1.0, 0.86, 0.66]);
  const debris = createStreaks(lite ? 500 : 1500, 71, [1.0, 0.28, 0.06], [1.0, 0.72, 0.4]);
  const tail = createTail(noise);

  // ---------------------------------------------------------------- outside
  const space = new THREE.Scene();
  space.environment = env;
  const sky = createSpaceBackdrop();
  sky.mat.uniforms.uSunGain.value = 0;
  sky.mesh.scale.setScalar(4);
  space.add(sky.mesh);
  const starLight = new THREE.DirectionalLight(0xffffff, 1);
  space.add(starLight, starLight.target);
  const skyFill = new THREE.DirectionalLight(0x6f94c8, 0.5);
  skyFill.position.set(-0.4, 0.3, 1);
  space.add(skyFill);

  // the five worlds of the solar map, doomed
  const worlds = {};
  // the heavy geometry is built piece by piece in warm(), so the page never freezes for long
  const steps = ABOUT_CHAPTERS.map((ch, idx) => () => {
    const group = new THREE.Group();
    const src = makeSubPlanetMaterial(ch, idx);
    const hero = ch.id === 'music' || ch.id === 'software';
    const body = doomPlanet(src, { radius: ch.radius, detail: lite ? 26 : ch.id === 'software' ? 52 : hero ? 40 : 24, pieces: hero ? 210 : 80, seed: 40 + idx, spread: ch.radius * 0.34, sweep: 0.9, noise, cells, relief: ch.type === 1 || ch.type === 2 ? 0.03 : 1 });
    body.u.uHover.value = 0;
    body.mesh.rotation.z = 0.25 * (idx % 2 ? -1 : 1);
    group.add(body.mesh);
    const haloMat = fadeable(makeHaloMaterial(ch.palette.atmo));
    group.add(new THREE.Mesh(new THREE.SphereGeometry(ch.radius * 1.12, 64, 32), haloMat));
    let ring = null;
    if (ch.palette.ring) {
      const mat = fadeable(makeRingMaterial(ch, idx));
      const [a, b] = ch.type === 2 ? [1.30, 2.40] : [1.40, 2.05];
      mat.uniforms.uInner.value = a;
      mat.uniforms.uOuter.value = b;
      ring = new THREE.Mesh(new THREE.RingGeometry(ch.radius * a, ch.radius * b, 160, 4), mat);
      ring.rotation.set(1.22, 0.25 * (idx % 2 ? -1 : 1), 0.18);
      group.add(ring);
    }
    group.visible = false;
    space.add(group);
    worlds[ch.id] = { ch, group, body, haloMat, ring };
  });
  const byType = (t) => worlds[ABOUT_CHAPTERS.find((c) => c.type === t).id];

  // the home world, and the station above it
  let crust, wreck, clouds, aurora, air, stationPose;
  const home = createOrbitalPlanet();
  const homePos = home.group.position.clone();
  steps.push(() => {
    crust = doomPlanet(home.planetMat, { radius: 38, detail: lite ? 34 : 60, pieces: 420, seed: 7, spread: 5.2, sweep: 2.2, noise, cells, relief: 0.07 });
    const surface = home.group.children[0];
    [, clouds, aurora, air] = home.group.children;
    home.group.remove(surface);
    home.group.add(crust.mesh);
    for (const m of [clouds, aurora, air]) fadeable(m.material);
  }, () => {
    const st = createOrbitalStation();
    st.update(0);
    stationPose = { pos: st.root.position.clone(), rot: st.root.rotation.clone(), scale: st.root.scale.x };
    st.root.position.set(0, 0, 0); st.root.rotation.set(0, 0, 0); st.root.scale.setScalar(1);
    wreck = doomModel(st.root, { size: 7, spread: 1.5, sweep: 1.3, cell: 1.25 });
    st.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    wreck.group.position.copy(stationPose.pos);
    wreck.group.rotation.copy(stationPose.rot);
    wreck.group.scale.setScalar(stationPose.scale);
    home.group.add(wreck.group);
  });
  space.add(home.group);
  space.add(star.group, fire.sheet, burst.sheet, shell.mesh, sparks.mesh, debris.mesh, tail.mesh, rocks.mesh);

  // ---------------------------------------------------------------- the dark
  const dark = new THREE.Scene();
  const embers = createStreaks(lite ? 160 : 420, 23, [1.0, 0.30, 0.08], [0.45, 0.75, 1.0]);
  dark.add(embers.mesh);

  // ---------------------------------------------------------------- the bridge windows: cracks, then a storm of splinters
  let bridge = null;
  let crackPanes = [];
  let shards = null;
  function crackTexture(seed) {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    let s = seed;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const cx = S * (0.3 + rnd() * 0.4), cy = S * (0.3 + rnd() * 0.4);
    const spokes = [];
    const n = 17;
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.3, x = cx, y = cy;
      const pts = [[x, y]];
      for (let k = 0; k < 14; k++) { a += (rnd() - 0.5) * 0.34; const l = 12 + rnd() * 40; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); }
      spokes.push(pts);
      for (let k = 1; k < pts.length; k++) {
        g.strokeStyle = `rgba(255,255,255,${1 - k * 0.055})`;
        g.lineWidth = Math.max(0.7, 3.2 - k * 0.2);
        g.beginPath(); g.moveTo(...pts[k - 1]); g.lineTo(...pts[k]); g.stroke();
      }
    }
    // the broken rings between the spokes
    for (let i = 0; i < n; i++) {
      const a = spokes[i], b = spokes[(i + 1) % n];
      for (let k = 1; k < 11; k++) {
        if (rnd() < 0.42) continue;
        g.strokeStyle = `rgba(255,255,255,${0.75 - k * 0.05})`;
        g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(...a[k]); g.lineTo(...b[Math.min(13, k + (rnd() < 0.3 ? 1 : 0))]); g.stroke();
      }
    }
    return { tex: new THREE.CanvasTexture(c), at: new THREE.Vector2(cx / S, 1 - cy / S) };
  }
  function buildWindows(b) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const N = 34;
    const base = [], vel = [], ran = [];
    let s = 99;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    b.panes.forEach((p, i) => {
      const { tex, at } = crackTexture(1000 + i * 77);
      const mat = new THREE.ShaderMaterial({
        uniforms: { tMap: { value: tex }, uAt: { value: at }, uGrow: { value: 0 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */`
          uniform sampler2D tMap; uniform vec2 uAt; uniform float uGrow; varying vec2 vUv;
          void main() {
            float d = length(vUv - uAt);
            float a = texture2D(tMap, vUv).a * smoothstep(uGrow, uGrow - 0.06, d);
            a += exp(-d * 26.0) * 0.5 * step(0.001, uGrow);
            gl_FragColor = vec4(vec3(1.0, 0.86, 0.70) * a * 1.5, 1.0);
          }`,
      });
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(p.w, p.h, 1);
      m.position.copy(p.pos).multiply(V(0.985, 1, 0.985));
      m.rotation.y = p.ry;
      m.renderOrder = 5;
      m.visible = false;
      b.scene.add(m);
      crackPanes.push(m);
      const across = V(Math.cos(p.ry), 0, -Math.sin(p.ry));
      const inward = p.pos.clone().setY(0).normalize().negate();
      for (let k = 0; k < N; k++) {
        const u = rnd() - 0.5, v = rnd() - 0.5;
        const o = p.pos.clone().addScaledVector(across, u * p.w).add(V(0, v * p.h, 0));
        base.push(o.x, o.y, o.z);
        const w = inward.clone().multiplyScalar(6 + rnd() * 13).addScaledVector(across, (u + (rnd() - 0.5) * 0.6) * 5).add(V(0, v * 4 + (rnd() - 0.5) * 2, 0));
        vel.push(w.x, w.y, w.z);
        ran.push(rnd(), rnd(), rnd(), 0.10 + Math.pow(rnd(), 2) * 0.5);
      }
    });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.6, -0.35, 0, 0.7, -0.15, 0, -0.1, 0.65, 0]), 3));
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(new Float32Array(base), 3));
    g.setAttribute('aVel', new THREE.InstancedBufferAttribute(new Float32Array(vel), 3));
    g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(new Float32Array(ran), 4));
    g.instanceCount = base.length / 3;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uAge: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec3 aBase, aVel; attribute vec4 aRnd; uniform float uAge; varying float vG;
        mat3 turn(vec3 a, float g) { float s = sin(g), c = cos(g), k = 1.0 - c; return mat3(a.x*a.x*k+c, a.y*a.x*k+a.z*s, a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s, a.y*a.y*k+c, a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, a.z*a.z*k+c); }
        void main() {
          mat3 R = turn(normalize(aRnd.xyz - 0.5 + 1e-3), uAge * (3.0 + aRnd.x * 11.0) + aRnd.y * 6.28);
          vec3 p = R * (position * aRnd.w * vec3(1.0, 0.6 + aRnd.z, 1.0)) + aBase + aVel * uAge;
          vec3 n = R * vec3(0.0, 0.0, 1.0);
          vec3 v = normalize(cameraPosition - p);
          vG = 0.10 + 2.6 * pow(abs(dot(n, normalize(vec3(0.56, 0.22, -0.8) + v))), 14.0) + 0.5 * pow(1.0 - abs(dot(n, v)), 3.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying float vG; void main() { gl_FragColor = vec4(vec3(1.0, 0.72, 0.46) * vG, 1.0); }',
    });
    shards = new THREE.Mesh(g, mat);
    shards.frustumCulled = false;
    shards.renderOrder = 6;
    shards.visible = false;
    b.scene.add(shards);
  }

  // ---------------------------------------------------------------- camera and per frame results
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 4000);
  const startCam = { pos: V(0, 0, 0), look: V(0, 0, -1), fov: 50 };
  const fx = { flash: V(0, 0, 0), dark: 0, smear: 0, split: 0, cut: false, wave: new THREE.Vector4(0.5, 0.5, 0, 0) };
  const sunInfo = { uv: new THREE.Vector2(0.5, 0.5), vis: 0 };
  const frame = { scene: space, camera, fx, sun: sunInfo };
  const starPos = V(0, 0, 0);
  const novaState = { power: 1, fire: 0, sun: 2.4, sunColor: new THREE.Color(), skySun: 1, label: '', note: '' };
  const q1 = new THREE.Quaternion();
  const v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0);
  const push = V(0, 0, 0);
  let aspect = 1;
  // on the way back film time races: slow waves would turn into flicker and shaking into noise
  let racing = false;

  // hand held unrest and blows, as plain waves over film time
  function shakeAt(T, amp) {
    if (calm || racing || amp <= 0) return v3.set(0, 0, 0);
    return v3.set(
      Math.sin(T * 31.0) * 0.5 + Math.sin(T * 47.3 + 1.0) * 0.32 + Math.sin(T * 12.1) * 0.55,
      Math.sin(T * 36.7 + 2.0) * 0.5 + Math.sin(T * 53.9) * 0.3 + Math.sin(T * 10.3 + 0.7) * 0.5,
      Math.sin(T * 27.1 + 4.0) * 0.4
    ).multiplyScalar(amp);
  }
  function shoot(T, pos, look, fov, shake = 0, roll = 0) {
    const s = shakeAt(T, shake);
    const d = pos.distanceTo(look);
    camera.position.copy(pos).addScaledVector(s, 0.35);
    camera.up.set(Math.sin(roll + s.z * 0.12), Math.cos(roll + s.z * 0.12), 0);
    v2.copy(look).addScaledVector(s, d * 0.07);
    camera.lookAt(v2);
    // tall screens need a wider lens for the same picture
    camera.fov = aspect < 1 ? Math.min(92, fov * (1 + (1 - aspect) * 0.62)) : fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function seat(obj, scene) { if (obj.parent !== scene) scene.add(obj); }
  function hideAll() {
    for (const w of Object.values(worlds)) w.group.visible = false;
    home.group.visible = false;
    star.set(null);
    shell.mesh.visible = sparks.mesh.visible = debris.mesh.visible = tail.mesh.visible = false;
    fire.sheet.visible = burst.sheet.visible = rocks.mesh.visible = false;
    fx.flash.set(0, 0, 0);
    fx.dark = fx.smear = fx.split = 0;
    fx.wave.set(0.5, 0.5, 0, 0);
    sunInfo.vis = 0;
  }
  function flash(k, r = 1, g = 0.95, b = 0.88) { fx.flash.set(r, g, b).multiplyScalar(k * (calm ? 0.05 : 1)); }
  function glare(pos, vis) {
    v1.copy(pos).project(camera);
    const edge = Math.max(Math.abs(v1.x), Math.abs(v1.y));
    sunInfo.uv.set(v1.x * 0.5 + 0.5, v1.y * 0.5 + 0.5);
    sunInfo.vis = v1.z < 1 ? vis * (1 - sm(1, 1.6, edge)) : 0;
  }
  // how one world stands at a moment: burn 0..1, seconds since it began to break
  function pose(w, o) {
    const { group, body, haloMat, ring, ch } = w;
    group.visible = true;
    group.position.copy(o.pos);
    group.scale.setScalar(o.scale ?? 1);
    group.rotation.set(0, o.spin ?? 0, 0);
    group.updateMatrixWorld(true);
    push.copy(o.pos).sub(o.star).normalize();
    body.mesh.getWorldQuaternion(q1).invert();
    body.u.uPush.value.copy(push).applyQuaternion(q1);
    body.u.uSunDir.value.copy(push).negate();
    body.u.uTime.value = o.time;
    body.u.uBurn.value = o.burn;
    body.u.uBreak.value = Math.max(0, o.broke);
    body.u.uWrap.value = o.wrap ?? 0.12;
    body.core.visible = o.broke > 0;
    body.u.uFlare.value = o.flare ?? 0;
    body.u.uMolten.value = o.molten ?? 1;
    haloMat.uniforms.uSunDir.value.copy(push).negate();
    haloMat.uniforms.uScorch.value = sm(0.1, 0.5, o.burn);
    haloMat.uniforms.uKeep.value = (1 + o.burn * 1.4) * (1 - sm(0.45, 0.95, o.burn));
    if (ring) {
      const a = Math.max(0, o.ringAge ?? 0);
      const u = ring.material.uniforms;
      u.uSunDir.value.copy(push).negate();
      u.uCenter.value.copy(group.position);
      u.uRadius.value = ch.radius * group.scale.x * (1 + a * 0.55);
      ring.scale.setScalar(1 + a * 0.55);
      v1.copy(push).applyQuaternion(group.getWorldQuaternion(q1).invert()).multiplyScalar(a * a * ch.radius * 0.7);
      ring.position.copy(v1);
      u.uScorch.value = sm(0, 0.5, a);
      u.uKeep.value = 1 - sm(0.1, 1.3, a);
      ring.visible = u.uKeep.value > 0.002;
    }
  }
  function poseTail(w, starAt, time, gain, len) {
    tail.mesh.visible = gain > 0.002;
    if (!tail.mesh.visible) return;
    push.copy(w.group.position).sub(starAt).normalize();
    tail.mesh.position.copy(w.group.position);
    tail.mesh.quaternion.setFromUnitVectors(v1.set(0, 0, 1), push);
    tail.mesh.scale.setScalar(w.ch.radius * w.group.scale.x * 1.04);
    tail.u.uTime.value = time;
    tail.u.uGain.value = gain;
    tail.u.uLen.value = len;
  }
  function emit(s, o) {
    s.mesh.visible = o.age > 0 && o.age < o.life;
    if (!s.mesh.visible) return;
    const u = s.u;
    u.uOrigin.value.copy(o.at);
    u.uFrom.value = o.from ?? 0;
    u.uAge.value = o.age;
    u.uSpeed.value = o.speed;
    u.uWidth.value = o.width;
    u.uLen.value = o.len ?? 0.12;
    u.uLife.value = o.life;
    u.uInward.value = o.inward ? 1 : 0;
    u.uGain.value = o.gain ?? 1;
    if (o.push) u.uPush.value.copy(o.push); else u.uPush.value.set(0, 0, 0);
  }

  function throwRocks(o) {
    rocks.mesh.visible = o.age > 0 && o.age < o.life;
    if (!rocks.mesh.visible) return;
    const u = rocks.u;
    u.uOrigin.value.copy(o.at);
    u.uFrom.value = o.from;
    u.uAge.value = o.age;
    u.uSpeed.value = o.speed;
    u.uSizeR.value = o.size;
    u.uLife.value = o.life;
    u.uPush.value.copy(o.push);
    u.uSunDir.value.copy(o.star).sub(o.at).normalize();
  }

  function poseHome(o) {
    home.group.visible = true;
    push.copy(o.star).sub(o.about).normalize().negate();
    home.group.updateMatrixWorld(true);
    crust.mesh.getWorldQuaternion(q1).invert();
    crust.u.uPush.value.copy(push).applyQuaternion(q1);
    crust.u.uSunDir.value.copy(push).negate();
    crust.u.uTime.value = o.time;
    crust.u.uBurn.value = o.burn;
    crust.u.uBreak.value = Math.max(0, o.broke);
    crust.core.visible = o.broke > 0;
    crust.u.uFlare.value = o.flare;
    crust.u.uMolten.value = 1;
    const cu = clouds.material.uniforms;
    cu.uTime.value = o.time;
    cu.uSunDir.value.copy(push).negate();
    cu.uKeep.value = 1 - sm(0.12, 0.5, o.burn);
    cu.uScorch.value = sm(0.02, 0.3, o.burn);
    clouds.visible = cu.uKeep.value > 0.002;
    aurora.material.uniforms.uTime.value = o.time;
    aurora.material.uniforms.uKeep.value = 1 + o.flare * 3 - sm(0.1, 0.35, o.burn) * (1 + o.flare * 3);
    air.material.uniforms.uScorch.value = sm(0.02, 0.35, o.burn);
    air.material.uniforms.uKeep.value = (1 + o.flare * 1.5 + sm(0.02, 0.3, o.burn) * 1.2) * (1 - sm(0.45, 0.9, o.burn));
    air.visible = aurora.visible = o.burn < 0.92;
  }

  // ---------------------------------------------------------------- the shots
  const sunAhead = SUN_DIR.clone();

  // 1. on the bridge: something is wrong with the sun
  function shotOmen(T) {
    const k = smoother(T / 5.2);
    const end = v1.set(3.3, 2.15, -2.6).addScaledVector(sunAhead, Math.max(0, T - 2) * 0.16);
    const u = 1 - k;
    const pos = V(
      u * u * startCam.pos.x + 2 * u * k * -0.6 + k * k * end.x,
      u * u * startCam.pos.y + 2 * u * k * 3.5 + k * k * end.y,
      u * u * startCam.pos.z + 2 * u * k * 0.2 + k * k * end.z
    );
    const look = startCam.look.clone().lerp(pos.clone().addScaledVector(sunAhead, 14).add(V(-1.6, -0.4, 0)), smoother(T / 4.2));
    shoot(T, pos, look, mix(startCam.fov, 46, k), 0.02 + 0.10 * sm(3, CUT.star, T) * sm(0.4, 1, T) - 0.02 * (1 - sm(0, 1, T)));
    starPos.copy(sunAhead).multiplyScalar(118);
    seat(star.group, bridge.scene);
    const grow = sm(1.0, CUT.star + 0.6, T);
    star.set({ center: starPos, r: 0.01 + 2.1 * sm(0, 1.4, T) + 16 * grow * grow, time: T * 1.6, cool: 0.9 * sm(0.8, 6.2, T), crush: 0, erupt: 0.4 * sm(3, 7.6, T), lump: 0.10 * grow, gain: 1 + (racing ? 0 : 0.25 * Math.sin(T * 3.1) * grow), glow: sm(0, 1.2, T) });
    // lights sag in slow waves, never a flicker
    const sag = sm(1.6, 6.5, T);
    const wave = racing ? 0.5 : 0.5 + 0.5 * Math.sin(T * 5.0 + Math.sin(T * 2.3) * 1.4);
    Object.assign(novaState, {
      power: 1 - sag * (0.30 + 0.45 * wave),
      fire: 0.35 * sag,
      sun: mix(2.4, 5.2, sag),
      skySun: 1 - sm(0.1, 2.4, T),
      label: 'CORE COLLAPSE',
      note: `STELLAR CORE FAILING IN ${Math.max(0, CUT.bang - T).toFixed(1)} S`,
    });
    novaState.sunColor.set(0xffeedd).lerp(new THREE.Color(1.0, 0.33, 0.10), sag);
    glare(starPos, 1);
    return bridge.scene;
  }

  // 2. the star swells to a giant, falls in on itself, and it is quiet
  function shotStar(T) {
    const t = T - CUT.star;
    starPos.set(0, 0, 0);
    const swell = sm(0, 4.7, t);
    const fall = Math.pow(clamp01((t - 4.65) / 1.25), 2.4);
    const r = mix(mix(9.5, 15.5, swell), 0.32, fall);
    const a = 0.15 + t * 0.045;
    const dist = mix(47, 40, sm(0, 6, t));
    shoot(T, V(Math.sin(a) * dist, 5 - t * 0.35, Math.cos(a) * dist), V(-3.5 * (1 - fall), 0.4, 0), 36, 0.05 + 0.16 * sm(2, 4.7, t) * (1 - sm(5.7, 5.95, t)), 0.05);
    seat(star.group, space);
    star.set({ center: starPos, r, time: 9 + t * mix(1.5, 1.9, swell), cool: 0.85 * (1 - fall) + 0.15 * swell * (1 - fall), crush: sm(3.4, 5.6, t), lump: mix(0.05, 0.20, swell) * (1 - fall), gain: mix(1, 0.62, swell) + fall * 3.2, glow: 1 + fall * 1.5, erupt: 0.9 * sm(0.8, 4.4, t) });
    emit(sparks, { at: starPos, from: 19, age: t - 4.2, life: 1.95, speed: 30, width: 0.03, len: 0.16, inward: true, gain: 1.7 });
    // a small world crosses in front, for scale
    pose(worlds.software, { pos: V(mix(-6.5, 2.5, t / 7.4), mix(-3.4, -2.2, t / 7.4), 23), scale: 0.36, star: starPos, time: T, burn: 0.42 * sm(1.5, 5, t), broke: 0, flare: 0.2 + 0.8 * swell });
    fx.dark = 0.45 * sm(5.6, 6.2, t);
    flash(14 * Math.pow(clamp01((T - (CUT.bang - 0.16)) / 0.16), 2), 0.9, 0.96, 1.05);
    glare(starPos, 1);
    return space;
  }

  // 3. the detonation
  const BANG = [
    { w: () => byType(3), pos: V(33, 9, 38), scale: 1.05 },
    { w: () => byType(4), pos: V(-46, 15, 4), scale: 1.25 },
    { w: () => byType(1), pos: V(-21, -7, 66), scale: 1.0 },
  ];
  const bangR = (t) => 5 + 66 * (1 - Math.exp(-t * 0.46));
  function shotBang(T) {
    const t = T - CUT.bang;
    starPos.set(0, 0, 0);
    const k = 1 - Math.exp(-t * 0.55);
    shoot(T, V(mix(3, -9, k), mix(9, 15, k), mix(92, 138, k)), V(0, 1, 0), 42, 0.45 * Math.exp(-t * 1.1) + 0.04, mix(0.0, -0.06, k));
    const r = bangR(t);
    const heat = Math.exp(-t * 0.62);
    fire.draw(camera, { center: starPos, r, heat, gain: 1.0 + 3.2 * Math.exp(-t * 1.4), thick: 1.0, flow: t * 6 });
    seat(fire.sheet, space);
    shell.mesh.visible = true;
    shell.mesh.position.copy(starPos);
    shell.mesh.scale.setScalar(8 + t * 34);
    shell.u.uGain.value = 0.6 * Math.exp(-t * 0.6);
    shell.u.uTime.value = t;
    emit(sparks, { at: starPos, from: 2, age: t + 0.05, life: 7, speed: 46, width: 0.10, len: 0.20, gain: 2.0 * Math.exp(-t * 0.22) });
    for (const b of BANG) {
      const d = b.pos.length();
      // when the front gets there
      const hit = -Math.log(Math.max(0.02, 1 - (d * 0.93 - 5) / 66)) / 0.46;
      pose(b.w(), { pos: b.pos, scale: b.scale, star: starPos, time: T, burn: sm(hit - 2.2, hit + 0.5, t), broke: t - hit + 0.2, flare: 2.2 * Math.exp(-t * 0.5) });
    }
    flash(14 * Math.exp(-t * 4.2) + 0.35 * Math.exp(-t * 1.6), 0.92, 0.96, 1.05);
    v1.copy(starPos).project(camera);
    fx.wave.set(v1.x * 0.5 + 0.5, v1.y * 0.5 + 0.5, t * 0.62, calm ? 0 : 0.035 * Math.exp(-t * 1.5));
    fx.split = calm ? 0 : 0.006 * Math.exp(-t * 1.3);
    glare(starPos, Math.exp(-t * 0.35));
    return space;
  }

  // 4. and 5. two worlds up close: one loses its rings and air, one goes to pieces
  function shotRing(T) {
    const t = T - CUT.ring;
    const w = byType(2);
    const R = w.ch.radius;
    starPos.set(-0.60, 0.26, -0.755).normalize().multiplyScalar(96);
    const c = mix(0, 1, t / 4);
    shoot(T, V(mix(1.5, 3.0, c) * R, mix(1.0, 0.55, c) * R, mix(5.4, 4.7, c) * R), V(R * 0.35, 0, 0), 38, 0.03 + 0.42 * sm(0.9, 1.3, t) * Math.exp(-Math.max(0, t - 1.3) * 0.7), 0.10 - c * 0.05);
    fire.draw(camera, { center: starPos, r: mix(58, 94, sm(-0.5, 3.4, t)) + Math.max(0, t - 3.2) * 9, heat: mix(0.50, 0.30, c), gain: 1.15, thick: 1.0, flow: 20 + t * 9 });
    seat(fire.sheet, space);
    pose(w, { pos: V(0, 0, 0), star: starPos, time: T, spin: 0.4 + t * 0.03, burn: 0.95 * sm(0.3, 3.3, t), broke: (t - 2.35) * 0.9, flare: 1.4 - c * 0.8, ringAge: (t - 1.05) * 0.75, wrap: 0.42 });
    poseTail(w, starPos, t * 1.6, 0.42 * sm(0.7, 1.6, t) * (1 - 0.6 * sm(2.8, 4, t)), 1 + 3.6 * sm(0.7, 2.4, t));
    push.copy(starPos).normalize().negate();
    emit(debris, { at: w.group.position, from: R * 1.5, age: t - 1.05, life: 3.6, speed: R * 0.8, width: 0.0055 * R, len: 0.16, gain: 1.6, push: push.clone().multiplyScalar(R * 1.9) });
    throwRocks({ at: w.group.position, from: R * 1.9, age: t - 1.05, life: 4, speed: R * 0.5, size: R * 0.045, push: push.clone().multiplyScalar(R * 1.2), star: starPos });
    fx.wave.set(0.5, 0.5, Math.max(0, t - 1.0) * 1.1, calm ? 0 : 0.02 * sm(0.95, 1.05, t) * Math.exp(-Math.max(0, t - 1.0) * 2.2));
    glare(starPos, 0.8);
    return space;
  }
  function shotWorld(T) {
    const t = T - CUT.world;
    const w = worlds.software;
    const R = w.ch.radius;
    starPos.set(0.70, 0.20, -0.68).normalize().multiplyScalar(96);
    const c = t / 4;
    shoot(T, V(mix(-1.9, -0.7, c) * R, mix(-0.4, 0.35, c) * R, mix(3.5, 4.1, c) * R), V(R * 0.18, 0.05 * R, 0), 40, 0.05 + 0.34 * sm(0.5, 0.9, t) * Math.exp(-Math.max(0, t - 0.9) * 0.6), -0.09 + c * 0.05);
    fire.draw(camera, { center: starPos, r: mix(70, 95, c), heat: 0.30, gain: 1.0, thick: 1.0, flow: 60 + t * 9 });
    seat(fire.sheet, space);
    pose(w, { pos: V(0, 0, 0), star: starPos, time: T, spin: 1.1, burn: mix(0.30, 1, sm(-0.3, 1.7, t)), broke: (t - 0.55) * 1.15, flare: 0.7, molten: 1, ringAge: (t - 0.5) * 0.7, wrap: 0.38 });
    poseTail(w, starPos, t * 1.8, 0.34 * sm(0, 0.8, t) * (1 - sm(1.4, 3.2, t)), 3.4);
    push.copy(starPos).normalize().negate();
    emit(debris, { at: w.group.position, from: R * 0.7, age: t - 0.7, life: 4.2, speed: R * 1.1, width: 0.0045 * R, len: 0.15, gain: 2.0, push: push.clone().multiplyScalar(R * 0.9) });
    throwRocks({ at: w.group.position, from: R * 0.86, age: t - 0.75, life: 5, speed: R * 1.15, size: R * 0.13, push: push.clone().multiplyScalar(R * 0.42), star: starPos });
    // the inside comes out: a cloud that swallows the pieces on the far side
    if (t > 0.9) {
      const b = t - 0.9;
      burst.draw(camera, { center: v1.copy(push).multiplyScalar(R * 0.16 * b), r: R * (0.55 + 1.05 * (1 - Math.exp(-b * 0.8))), heat: 0.85 * Math.exp(-b * 0.7), gain: 1.1 * sm(0, 0.35, b), thick: 0.85, flow: 7 + b * 5, front: -0.12 });
    }
    glare(starPos, 0.7);
    return space;
  }

  // 6. back on the bridge: the fire fills the window, then there is no window
  const CRACKS = [[5, 2.1], [6, 3.2], [4, 4.1], [7, 4.4], [3, 4.6], [2, 4.75], [1, 4.85], [0, 4.9]];
  const BLOW = 5.0;
  function shotBridge(T) {
    const t = T - CUT.bridge;
    const c = smoother(t / 5.6);
    const pos = V(mix(3.5, 4.3, c), mix(2.05, 1.7, c), mix(-2.4, 0.9, c));
    shoot(T, pos, pos.clone().addScaledVector(sunAhead, 14).add(V(-3.2, -0.6, 0)), mix(52, 60, c), 0.05 + 0.24 * sm(0, 4.8, t) + 0.5 * sm(BLOW - 0.05, BLOW + 0.05, t), 0.05 * c);
    starPos.copy(sunAhead).multiplyScalar(150);
    seat(home.group, bridge.scene);
    home.group.position.copy(bridge.planet.group.position);
    home.group.rotation.set(0.25, 0.7, -0.18);
    home.group.scale.setScalar(1);
    wreck.group.visible = false;
    poseHome({ star: starPos, about: home.group.position, time: T, burn: mix(0.05, 0.62, sm(0, 5.4, t)), broke: 0, flare: 0.25 + 0.7 * sm(1, 5, t) });
    // until the glass goes the fire stays outside
    fire.draw(camera, { center: starPos, r: mix(74, 141, Math.pow(clamp01(t / 5.2), 1.25)) + 46 * sm(4.3, 5.7, t), heat: mix(0.28, 0.62, sm(2.5, 5.6, t)), gain: mix(1.0, 1.15, sm(3, 5.4, t)), thick: 1.15, flow: 90 + t * 22, near: t > BLOW ? mix(15, 1.2, clamp01((t - BLOW) / 0.5)) : 15 });
    seat(fire.sheet, bridge.scene);
    for (const [i, at] of CRACKS) {
      const m = crackPanes[i];
      const a = t - at;
      m.visible = a > 0 && t < BLOW;
      // cracks run fast, stop, and creep on
      m.material.uniforms.uGrow.value = a <= 0 ? 0 : 0.34 * sm(0, 0.10, a) + 0.75 * sm(0.5, 1.6, a);
    }
    bridge.glass.visible = t < BLOW;
    shards.visible = t > BLOW;
    shards.material.uniforms.uAge.value = Math.max(0, t - BLOW);
    seat(debris.mesh, bridge.scene);
    emit(debris, { at: v1.set(1.5, 8.2, -5), age: t - 2.2, life: 2.6, speed: 3.4, width: 0.012, len: 0.07, gain: 3, push: V(0, -4.5, 0.6) });
    const wave = racing ? 0.5 : 0.5 + 0.5 * Math.sin(T * 4.2 + Math.sin(T * 1.9) * 1.6);
    Object.assign(novaState, {
      power: (0.42 + 0.30 * wave) * (1 - sm(2.6, 4.6, t)),
      fire: 0.4 + 1.5 * sm(0.5, 5.2, t),
      sun: mix(5, 17, sm(0, 5.2, t)),
      skySun: 0,
      label: 'HULL FAILING',
      note: 'BRACE',
    });
    novaState.sunColor.setRGB(1.0, mix(0.42, 0.72, sm(3, 5.4, t)), mix(0.16, 0.45, sm(3, 5.4, t)));
    flash(9 * Math.pow(sm(BLOW + 0.1, CUT.home - CUT.bridge, t), 2), 1, 0.90, 0.76);
    fx.split = calm ? 0 : 0.005 * sm(BLOW - 0.1, BLOW + 0.2, t);
    glare(starPos, 0.6);
    return bridge.scene;
  }

  // 7. the view everybody knows from the front page, and its end
  function shotHome(T) {
    const t = T - CUT.home;
    starPos.copy(sunAhead).multiplyScalar(205);
    const c = t / 9.6;
    shoot(T, V(mix(2.4, -1.5, sm(0, 8, t)), mix(2.4, 1.2, c), mix(3.5, 12, sm(0, 8, t))), V(mix(10.6, 8.6, sm(0, 7, t)), mix(3.6, 0.8, sm(1, 7, t)), -25), mix(38, 47, sm(0, 7, t)),
      0.05 + 0.30 * sm(1.0, 1.4, t) * Math.exp(-Math.max(0, t - 1.4) * 0.5) + 0.30 * sm(4.2, 4.6, t) * Math.exp(-Math.max(0, t - 4.6) * 0.5), 0.05 * sm(1, 7, t));
    seat(home.group, space);
    home.group.position.copy(homePos);
    home.group.rotation.set(0, 0, 0);
    home.group.scale.setScalar(1);
    wreck.group.visible = true;
    home.group.updateMatrixWorld(true);
    const stPos = wreck.group.getWorldPosition(V(0, 0, 0));
    poseHome({ star: starPos, about: stPos, time: 60 + T, burn: sm(0.2, 6.2, t), broke: (t - 4.3) * 0.9, flare: 1.5 * Math.exp(-t * 0.25) });
    // the front: light first, then the blow
    push.copy(starPos).sub(stPos).normalize().negate();
    wreck.group.getWorldQuaternion(q1).invert();
    wreck.u.uPush.value.copy(push).applyQuaternion(q1);
    wreck.u.uBreak.value = Math.max(0, t - 1.25);
    wreck.u.uGlow.value = 0.04 * sm(0, 1.2, t) * (1 - 0.6 * sm(3, 8, t));
    for (const m of wreck.lamps) m.emissiveIntensity = 3.2 * (1 - sm(0.8, 1.5, t));
    starLight.position.copy(starPos);
    starLight.color.setRGB(1, 0.66, 0.38);
    starLight.intensity = mix(7, 3, sm(0, 5, t));
    fire.draw(camera, { center: starPos, r: 118 + 62 * sm(-1.0, 4.8, t) + 95 * sm(6.6, 9.4, t), heat: mix(0.55, 0.14, sm(0, 7.5, t)), gain: mix(1.25, 0.8, sm(4, 8, t)), thick: 1.05, flow: 150 + t * 10 });
    seat(fire.sheet, space);
    seat(debris.mesh, space);
    emit(debris, { at: stPos, from: 2.5, age: t - 1.3, life: 5.5, speed: 6.5, width: 0.022, len: 0.10, gain: 2.0, push: push.clone().multiplyScalar(5) });
    emit(sparks, { at: v1.copy(homePos).add(V(0, 0, 0)), from: 37, age: t - 4.6, life: 5.5, speed: 34, width: 0.05, len: 0.10, gain: 1.7, push: push.clone().multiplyScalar(5) });
    throwRocks({ at: homePos, from: 37, age: t - 4.5, life: 7, speed: 9, size: 1.9, push: push.clone().multiplyScalar(3.5), star: starPos });
    flash(9 * Math.exp(-t * 2.6), 1, 0.90, 0.76);
    fx.wave.set(0.62, 0.55, Math.max(0, t - 1.05) * 0.9, calm ? 0 : 0.026 * sm(1.0, 1.1, t) * Math.exp(-Math.max(0, t - 1.1) * 1.8));
    fx.dark = sm(7.6, 9.45, t);
    glare(starPos, 0.9);
    return space;
  }

  // light trails must not carry over from one shot into the next
  let shot = -1;
  function onShot(n) { fx.cut = n !== shot; shot = n; }

  // the one frame that belongs to film time T
  function film(T, clock, dt) {
    hideAll();
    let scene;
    const inside = T < CUT.star || (T >= CUT.bridge && T < CUT.home);
    if (bridge) {
      for (const m of crackPanes) m.visible = false;
      shards.visible = false;
      bridge.glass.visible = true;
      bridge.planet.group.visible = T < CUT.star;
    }
    onShot([CUT.star, CUT.bang, CUT.ring, CUT.world, CUT.bridge, CUT.home].filter((c) => T >= c).length);
    if (T < CUT.star) scene = shotOmen(T);
    else if (T < CUT.bang) scene = shotStar(T);
    else if (T < CUT.ring) scene = shotBang(T);
    else if (T < CUT.world) scene = shotRing(T);
    else if (T < CUT.bridge) scene = shotWorld(T);
    else if (T < CUT.home) scene = shotBridge(T);
    else scene = shotHome(T);
    if (inside) {
      bridge.setNova(novaState);
      bridge.update(clock + T, dt);
    } else {
      sky.mesh.position.copy(camera.position);
      sky.mat.uniforms.uTime.value = T;
    }
    frame.scene = scene;
    frame.sun = sunInfo;
    return frame;
  }

  // ---------------------------------------------------------------- the hologram in the dark
  const line = (id) => NOVA_LINES.find((l) => l.id === id);
  let figureHome = null;
  function borrowFigure() {
    const g = bridge.reat.group;
    figureHome = { parent: g.parent, pos: g.position.clone(), rot: g.rotation.clone() };
    dark.add(g);
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    bridge.reat.setPad(false);
    bridge.reat.setHold(0);
  }
  function returnFigure() {
    if (!figureHome) return;
    const g = bridge.reat.group;
    figureHome.parent.add(g);
    g.position.copy(figureHome.pos);
    g.rotation.copy(figureHome.rot);
    bridge.reat.setPad(true);
    bridge.reat.setHold(null);
    figureHome = null;
  }
  function voidFrame(t, dt) {
    hideAll();
    onShot(9);
    // he stands from 0.13 to 1.93 m. The slow push in ends where head and feet still have
    // air between the black bars (and above the subtitle), on every shape of screen
    const near = sm(3, 17, t);
    const open = Math.min(0.88, Math.max(0.68, aspect / 2.39));
    const half = Math.tan(17 * Math.PI / 180);
    const z = 0.35 + Math.max(mix(2.75, 2.2, near) / (2 * half * open), mix(1.25, 1.05, near) / (2 * half * aspect));
    camera.position.set(Math.sin(t * 0.12) * 0.12, mix(1.0, 1.12, near), z);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 1.01, 0);
    camera.fov = 34;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // what is left of everything drifts by
    emit(embers, { at: v1.set(0, 1.1, -1.5), from: 0.4, age: 9 + t * 0.6, life: 60, speed: 0.55, width: 0.004, len: 0.05, gain: 0.55 * sm(1.0, 4.0, t) });
    bridge.reat.update(clockNow, dt, 0, calm);
    frame.scene = dark;
    frame.sun = null;
    return frame;
  }

  // ---------------------------------------------------------------- the run
  let phase = 'off'; // off, destroy, void, rewind, leave, back
  let T = 0;
  let clock = 0;
  let clockNow = 0;
  let voidT = 0;
  let mark = 0;       // time inside the current step of the void
  let step = 0;
  let sawRed = false;
  let leaveT = 0;
  let rewindT = 0;
  let onDone = null;
  const clockEl = document.getElementById('nova-clock');
  let framed = false;

  function attach(b) {
    if (bridge) return;
    bridge = b;
    buildWindows(b);
  }
  function settle() {
    if (!bridge) return;
    returnFigure();
    hideAll();
    for (const o of [star.group, fire.sheet, debris.mesh, home.group]) seat(o, space);
    for (const m of crackPanes) m.visible = false;
    shards.visible = false;
    bridge.setNova(null);
  }
  function finish(whole) {
    phase = 'off';
    talk.stop();
    settle();
    document.body.classList.remove('nova-rewind');
    const cb = onDone;
    onDone = null;
    if (cb) cb(whole);
  }
  function rewindAt(p) {
    // spins up quickly, races, and lands softly on the moment before
    const e = p < 0.5 ? 2.2 * p * p : 1 - Math.pow(1 - p, 2.15) * 2.0;
    return CUT.end * (1 - clamp01(e));
  }

  // slower machines get a coarser fire instead of a stuttering film
  let slow = 0;
  function pace(dt) {
    slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24) { slow = 0; fire.coarser(aspect); burst.coarser(aspect); }
  }

  // one real frame of the sequence; returns what to draw
  function update(t, dt) {
    clockNow = t;
    racing = phase === 'rewind';
    pace(dt);
    if (phase === 'destroy') {
      const was = T;
      T = Math.min(CUT.end, T + dt);
      if (!was) sfx.nova('film'); else sfx.novaSync('film', T);
      const f = film(T, clock, dt);
      if (T >= CUT.end) { phase = 'void'; voidT = 0; mark = 0; step = 0; borrowFigure(); sfx.nova('void', 0, 0.8); }
      return f;
    }
    if (phase === 'void') {
      voidT += dt;
      mark += dt;
      const f = voidFrame(voidT, dt);
      const reat = bridge.reat;
      const go = (n) => { step = n; mark = 0; };
      // a clip that stalls must never leave the visitor in the dark
      if (step === 2 && mark > 9) { talk.stop(); go(3); }
      if (step === 4 && mark > 5) { talk.stop(); go(5); }
      if (step === 0) { if (mark > 2.0) { reat.rescan(); go(1); } }
      else if (step === 1) {
        reat.setHold(clamp01(mark / 1.9));
        if (mark > 2.5) { go(2); talk.say(line(sawRed ? 'nova-red' : 'nova-plain'), () => { if (step === 2) go(3); }); }
      } else if (step === 3) { if (mark > 2.0) { go(4); talk.say(line('nova-rewind'), () => { if (step === 4) go(5); }); } }
      else if (step === 5) {
        reat.setHold(1 - clamp01((mark - 0.35) / 0.9));
        if (mark > 1.45) {
          returnFigure();
          phase = 'rewind';
          rewindT = 0;
          document.body.classList.add('nova-rewind');
          sfx.nova('rewind', 0, 0.3);
        }
      }
      return f;
    }
    if (phase === 'rewind') {
      rewindT += dt;
      const p = clamp01(rewindT / REWIND);
      T = rewindAt(p);
      sfx.novaSync('rewind', rewindT);
      const f = film(T, clock, dt);
      const race = Math.sin(Math.PI * Math.pow(p, 0.8));
      // the same white moments come round again within seconds: keep them gentle
      fx.flash.multiplyScalar(0.16);
      fx.smear = calm ? 0 : 0.75 * race;
      fx.split += calm ? 0 : 0.004 * race;
      clockEl.textContent = `Rewinding  T+${T.toFixed(1).padStart(4, '0')} s`;
      if (p >= 1) { finish(true); }
      return f;
    }
    // left early: a short fade, then the untouched bridge
    if (phase === 'leave') {
      leaveT += dt;
      const f = lastWasVoid ? voidFrame(voidT, dt) : film(T, clock, dt);
      fx.dark = Math.max(fx.dark, sm(0, 0.35, leaveT));
      if (leaveT > 0.38) { returnFigure(); phase = 'back'; leaveT = 0; T = 0; }
      return f;
    }
    if (phase === 'back') {
      leaveT += dt;
      const f = film(0, clock, dt);
      fx.dark = 1 - sm(0.05, 0.6, leaveT);
      if (leaveT > 0.6) finish(false);
      return f;
    }
    return frame;
  }
  let lastWasVoid = false;

  return {
    get running() { return phase !== 'off'; },
    get phase() { return phase; },
    get filmTime() { return T; },
    get framed() { return framed; },
    frameFrom(pos, look, fov) { startCam.pos.copy(pos); startCam.look.copy(look); startCam.fov = fov; framed = true; },
    setViewport(a) { aspect = a; fire.resize(a); burst.resize(a); },
    // compile and upload everything while the visitor still reads the terminal
    async warm(b, now) {
      const breath = () => new Promise((res) => setTimeout(res, 16));
      for (const build of steps) { build(); await breath(); }
      attach(b);
      hideAll();
      // shaders depend on the kind of target and on the lamps that are lit, so they are
      // prepared in the background for exactly the frames that will need them
      const tiny = new THREE.WebGLRenderTarget(32, 18, { type: THREE.HalfFloatType, samples: 4 });
      const into = (work) => {
        const prev = renderer.getRenderTarget();
        renderer.setRenderTarget(tiny);
        try { return work(); } finally { renderer.setRenderTarget(prev); }
      };
      const shots = [6, 9, 13, 16, 19, 23, 24.5, 26.5, 28.5, 31, 34, 34.7, 36, 38, 41, 43];
      const pass = async (work) => {
        for (const at of shots) {
          if (phase !== 'off') return;
          const f = film(at, now(), 0);
          const wait = into(() => work(f));
          settle();
          b.update(now(), 0);
          await wait;
          await breath();
        }
      };
      camera.updateMatrixWorld();
      await pass((f) => renderer.compileAsync(f.scene, f.camera));
      // then one hidden frame of every shot: the graphics card has seen everything before it counts
      await pass((f) => { renderer.clear(); renderer.render(f.scene, f.camera); });
      shot = -1;
      tiny.dispose();
    },
    start(b, cam, t, red, done) {
      attach(b);
      startCam.pos.copy(cam.position);
      cam.getWorldDirection(v1);
      startCam.look.copy(cam.position).addScaledVector(v1, 4);
      startCam.fov = cam.fov;
      sawRed = red;
      clock = t;
      T = 0;
      onDone = done;
      phase = 'destroy';
    },
    skip() {
      if (phase === 'off' || phase === 'leave' || phase === 'back') return;
      lastWasVoid = phase === 'void';
      phase = 'leave';
      leaveT = 0;
      talk.stop();
      sfx.novaStop();
      document.body.classList.remove('nova-rewind');
    },
    update,
    // look dev: the frame at film time T, or the void when T is negative
    debug(at, t, hold = 1) {
      if (at < 0) {
        if (!figureHome) borrowFigure();
        bridge.reat.setHold(hold);
        clockNow = t;
        return voidFrame(-at, 0.04);
      }
      returnFigure();
      return film(at, t, 0.04);
    },
  };
}
