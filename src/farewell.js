import * as THREE from 'three';
import { SUN_DIR } from './space.js';
import { GLSL_COMMON, GLSL_EXTRA } from './glsl.js';
import { makeGlowSprite } from './station.js';

// ---------------------------------------------------------------------------
// Farewell: a first person flight past the station, a slalom of swing-bys
// through the five planets, seven ever faster laps around the sun and a
// slingshot into warp. This module holds the timeline, the flight path and
// the effects that only exist for this sequence (a real sun, warp streaks).
// ---------------------------------------------------------------------------

// Must match the solar map's sun centre (solar.js)
const SUN_DIST = 115;
export const SUN_CENTER = SUN_DIR.clone().multiplyScalar(SUN_DIST);
const SUN_R = 8.0;

export const FW = {
  TEXT: 7.5,    // hold on the thank you card while the world falls away
  PATH: 20.0,   // past the station, straight for the sun
  ORBIT: 16.0,  // seven laps around the sun
  WARP: 3.4,    // slingshot, streaks, flash
  BLACK: 2.0,
  RETURN: 1.8,
};
FW.T_PATH = FW.TEXT;
FW.T_ORBIT = FW.T_PATH + FW.PATH;
FW.T_WARP = FW.T_ORBIT + FW.ORBIT;
FW.T_BLACK = FW.T_WARP + FW.WARP;
FW.T_RETURN = FW.T_BLACK + FW.BLACK;
FW.T_END = FW.T_RETURN + FW.RETURN;
const LAPS = 7;
const TOTAL_ANGLE = LAPS * Math.PI * 2;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function createFarewellFX(camera) {
  // ---- A real sun for the approach (the backdrop only paints one at infinity) ----
  const sunGroup = new THREE.Group();
  sunGroup.position.copy(SUN_CENTER);
  sunGroup.visible = false;
  // Solid, so nothing behind it shows through; blended only while fading in
  const sunMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: { uTime: { value: 0 }, uVis: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec3 vLocal;
      varying vec3 vWorld;
      varying vec3 vNorm;
      void main() {
        vLocal = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vLocal;
      varying vec3 vWorld;
      varying vec3 vNorm;
      uniform float uTime;
      uniform float uVis;
      ${GLSL_COMMON}
      ${GLSL_EXTRA}
      void main() {
        vec3 p = vLocal;
        float t = uTime;
        // Granulation: boiling cells at two scales
        float g1 = fbm3(p * 26.0 + vec3(t * 0.12, -t * 0.08, t * 0.05));
        float g2 = fbm3(p * 58.0 - vec3(t * 0.20));
        float gran = smoothstep(0.30, 0.82, g1 * 0.62 + g2 * 0.48);
        // Supergranulation network: bright lanes
        float net = ridged3(p * 8.0 + vec3(t * 0.025));
        // Active regions: bright faculae, dark spots in their middle
        float region = smoothstep(0.60, 0.80, fbm3lo(p * 2.1 + 3.0));
        float fac = region * smoothstep(0.45, 0.85, fbm3(p * 16.0 + vec3(t * 0.06)));
        float spot = region * smoothstep(0.80, 0.90, fbm3lo(p * 6.0 + 11.0));
        vec3 deep = vec3(0.42, 0.05, 0.005);
        vec3 mid = vec3(1.00, 0.28, 0.02);
        vec3 hot = vec3(1.00, 0.58, 0.16);
        vec3 white = vec3(1.00, 0.94, 0.82);
        vec3 col = mix(deep, mid, gran);
        col = mix(col, hot, smoothstep(0.65, 1.0, gran) * 0.7);
        col += hot * smoothstep(0.55, 0.95, net) * 0.35;
        col = mix(col, white * 1.8, fac * 0.85);
        col *= 1.0 - spot * 0.8;
        // Limb darkening toward a deep red edge
        vec3 V = normalize(cameraPosition - vWorld);
        float mu = max(dot(normalize(vNorm), V), 0.0);
        col *= mix(vec3(0.55, 0.14, 0.03), vec3(1.0), pow(mu, 0.45));
        gl_FragColor = vec4(col * 2.6, uVis);
      }
    `,
  });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 160, 96), sunMat);
  sunGroup.add(sunMesh);

  // Corona: glow measured from the view ray's closest pass to the centre, with streamers
  const coronaMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uVis: { value: 0 }, uCenter: { value: SUN_CENTER.clone() }, uR: { value: SUN_R } },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vWorld;
      uniform float uTime;
      uniform float uVis;
      uniform vec3 uCenter;
      uniform float uR;
      ${GLSL_COMMON}
      void main() {
        vec3 rd = normalize(vWorld - cameraPosition);
        vec3 oc = uCenter - cameraPosition;
        float along = dot(oc, rd);
        vec3 closest = cameraPosition + rd * along - uCenter;
        float h = length(closest) / uR;
        if (h < 1.0 || along < 0.0) discard;
        vec3 dir = normalize(closest);
        float streak = fbm3(dir * 5.0 + vec3(uTime * 0.03)) ;
        float fine = fbm3(dir * 22.0 - vec3(uTime * 0.05));
        float x = h - 1.0;
        float glow = exp(-x * 9.0) * 1.2 + exp(-x * 3.2) * (0.08 + 0.30 * streak) + exp(-x * 30.0) * 1.6 * (0.6 + 0.4 * fine);
        vec3 col = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.72, 0.40), exp(-x * 6.0));
        gl_FragColor = vec4(col * glow * uVis, 1.0);
      }
    `,
  });
  const coronaMesh = new THREE.Mesh(new THREE.SphereGeometry(SUN_R * 3.2, 64, 32), coronaMat);
  coronaMesh.renderOrder = 2;
  sunGroup.add(coronaMesh);

  const corona = makeGlowSprite(new THREE.Color(1.0, 0.40, 0.12).multiplyScalar(1.0), SUN_R * 3.4);
  const halo = makeGlowSprite(new THREE.Color(1.0, 0.50, 0.25).multiplyScalar(0.18), SUN_R * 6);
  sunGroup.add(corona, halo);

  // ---- Warp streaks: light trails around the camera, stretched by speed ----
  const N = 1600;
  const seg = new Float32Array(N * 3); // x, y, z of each streak head (camera space)
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.6 + Math.pow(Math.random(), 0.7) * 22;
    seg[i * 3] = Math.cos(a) * r;
    seg[i * 3 + 1] = Math.sin(a) * r;
    seg[i * 3 + 2] = -Math.random() * 200;
  }
  const pos = new Float32Array(N * 6);
  const col = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) {
    const warm = Math.random() < 0.25;
    const c = warm ? [1.0, 0.78, 0.55] : [0.70, 0.84, 1.0];
    col.set([c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0, 0, 0], i * 6);
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streaks = new THREE.LineSegments(sGeo, sMat);
  streaks.frustumCulled = false;
  streaks.visible = false;
  camera.add(streaks);

  function updateStreaks(speed, dt, opacity) {
    streaks.visible = opacity > 0.001;
    sMat.opacity = opacity;
    if (!streaks.visible) return;
    const len = Math.min(140, 0.6 + speed * 0.09);
    for (let i = 0; i < N; i++) {
      // wrap into [-200, 2] however far a frame jumps
      let z = seg[i * 3 + 2] + speed * dt;
      if (z > 2) z = -200 + ((z + 200) % 202);
      seg[i * 3 + 2] = z;
      const x = seg[i * 3];
      const y = seg[i * 3 + 1];
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x; pos[i * 6 + 4] = y; pos[i * 6 + 5] = z - len;
    }
    sGeo.attributes.position.needsUpdate = true;
  }

  function setSun(vis, t) {
    sunGroup.visible = vis > 0.001;
    if (!sunGroup.visible) return;
    sunMat.uniforms.uVis.value = vis;
    sunMat.transparent = vis < 0.999;
    sunMat.uniforms.uTime.value = t;
    coronaMat.uniforms.uVis.value = vis;
    coronaMat.uniforms.uTime.value = t;
    corona.material.opacity = vis;
    halo.material.opacity = vis * 0.8;
    sunMesh.rotation.y = t * 0.01;
  }

  // Put the sun where the painted one sits as seen from the camera at the start
  function placeSun(from) {
    SUN_CENTER.copy(from).addScaledVector(SUN_DIR, SUN_DIST);
    sunGroup.position.copy(SUN_CENTER);
    coronaMat.uniforms.uCenter.value.copy(SUN_CENTER);
  }

  return { sunGroup, setSun, updateStreaks, placeSun };
}

// Flight path from the camera's current pose. o: { start, startLook, stationPos,
// planets: [{ pos, pass }] in flight order }
export function buildFarewellPath(o) {
  const UP = new THREE.Vector3(0, 1, 0);
  const pts = [o.start.clone()];

  // Close pass over the station
  const toSt = o.stationPos.clone().sub(o.start).normalize();
  const sideSt = new THREE.Vector3().crossVectors(toSt, UP).normalize();
  pts.push(o.stationPos.clone().addScaledVector(sideSt, 4.2).addScaledVector(UP, 2.4));

  const prev = pts[pts.length - 1];

  // Orbit frame around the sun, entered tangentially
  const C = SUN_CENTER;
  const n = new THREE.Vector3(-0.18, 0.94, 0.26).normalize();
  const rel = prev.clone().sub(C);
  rel.addScaledVector(n, -rel.dot(n));
  const e1 = rel.normalize();
  const e2 = new THREE.Vector3().crossVectors(n, e1).normalize();
  const R0 = 26;
  const R1 = 16;
  const entry = C.clone().addScaledVector(e1, R0);
  if (e2.dot(entry.clone().sub(prev)) < 0) e2.negate();
  // one long, gentle arc from the station to the sun
  const approach = entry.clone().addScaledVector(e2, -22).addScaledVector(e1, 8);
  pts.push(prev.clone().lerp(approach, 0.5).addScaledVector(UP, 6));
  pts.push(approach);
  pts.push(entry.clone());
  // Keep clear of every body: sample the rough route densely, push samples out
  // of each keep out sphere, relax, repeat, then fit the final curve
  const rough = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  rough.arcLengthDivisions = 4000;
  const keepOut = (o.obstacles || []).concat([{ pos: SUN_CENTER, r: SUN_R * 1.5 }]);
  const M = 720;
  let P = [];
  for (let i = 0; i < M; i++) P.push(rough.getPointAt(i / (M - 1)));
  const pushOut = () => {
    for (let i = 2; i < M - 2; i++) {
      for (const ob of keepOut) {
        const d = P[i].clone().sub(ob.pos);
        const len = d.length();
        if (len < ob.r) P[i].copy(ob.pos).addScaledVector(len > 1e-3 ? d.divideScalar(len) : UP, ob.r);
      }
    }
  };
  for (let it = 0; it < 10; it++) {
    pushOut();
    for (let pass = 0; pass < 4; pass++) {
      const Q = P.map((v) => v.clone());
      for (let i = 2; i < M - 2; i++) Q[i].copy(P[i - 1]).add(P[i]).add(P[i]).add(P[i + 1]).multiplyScalar(0.25);
      P = Q;
    }
  }
  pushOut();
  const fitted = [];
  for (let i = 0; i < M; i += 4) fitted.push(P[i]);
  if (fitted[fitted.length - 1] !== P[M - 1]) fitted.push(P[M - 1]);
  const curve = new THREE.CatmullRomCurve3(fitted, false, 'centripetal');
  // A fine arc length table: the coarse default makes the speed stutter
  curve.arcLengthDivisions = 6000;
  curve.updateArcLengths();
  const L = curve.getLength();

  // Path speed: from rest, accelerating all the way (s = L u^K)
  const K = 1.8;
  const vPathEnd = (K * L) / FW.PATH;
  // Orbit: angular speed starts where the path ends and keeps climbing
  const w0 = vPathEnd / R0;
  const alpha = Math.max(0.05, (2 * (TOTAL_ANGLE - w0 * FW.ORBIT)) / (FW.ORBIT * FW.ORBIT));
  const radiusAt = (th) => R0 + (R1 - R0) * smooth(0, TOTAL_ANGLE, th);
  const wEnd = w0 + alpha * FW.ORBIT;
  const vOrbitEnd = wEnd * R1;

  const tmp = new THREE.Vector3();
  const tan0 = new THREE.Vector3();
  const tan1 = new THREE.Vector3();
  const right = new THREE.Vector3();

  function orbitPose(th, out) {
    const R = radiusAt(th);
    out.pos.copy(C).addScaledVector(e1, Math.cos(th) * R).addScaledVector(e2, Math.sin(th) * R).addScaledVector(n, Math.sin(th * 0.5) * 1.4);
    out.dir.copy(e1).multiplyScalar(-Math.sin(th)).addScaledVector(e2, Math.cos(th)).normalize();
    out.inward.copy(C).sub(out.pos).normalize();
    return out;
  }
  const ob = { pos: new THREE.Vector3(), dir: new THREE.Vector3(), inward: new THREE.Vector3() };
  // The orbit's first gaze and horizon, so the path hands over without a cut
  orbitPose(0, ob);
  const orbitLook0 = ob.pos.clone().addScaledVector(ob.dir, 20).addScaledVector(ob.inward, 26);
  const orbitUp0 = n.clone().multiplyScalar(Math.cos(0.12)).addScaledVector(ob.inward, Math.sin(0.12)).normalize();

  // Returns the camera pose at farewell time t
  function sample(t, out) {
    out.phase = 'text';
    if (t < FW.T_PATH) {
      out.pos.copy(o.start);
      out.look.copy(o.startLook);
      out.up.copy(UP);
      out.fov = o.startFov;
      out.speed = 0;
      return out;
    }
    if (t < FW.T_ORBIT) {
      out.phase = 'path';
      const u = (t - FW.T_PATH) / FW.PATH;
      const s = Math.min(L, L * Math.pow(u, K));
      const a = s / L;
      curve.getPointAt(a, out.pos);
      // Gaze: an average of points ahead, so tight turns read as a glide
      out.look.set(0, 0, 0);
      for (const d of [10, 15, 20, 25]) out.look.add(curve.getPointAt(Math.min(1, (s + d) / L), tmp));
      out.look.multiplyScalar(0.25);
      // ease in from the starting gaze, and toward the sun on the final approach
      out.look.lerp(o.startLook, 1 - smooth(0, 0.12, u));
      out.look.lerp(orbitLook0, smooth(0.55, 1.0, u));
      // bank into the turns, from averaged tangents
      tan0.set(0, 0, 0);
      for (const d of [-6, -3, 0, 3, 6]) tan0.add(curve.getTangentAt(Math.max(0, Math.min(1, (s + d) / L)), tmp));
      tan0.normalize();
      tan1.set(0, 0, 0);
      for (const d of [8, 11, 14, 17, 20]) tan1.add(curve.getTangentAt(Math.max(0, Math.min(1, (s + d) / L)), tmp));
      tan1.normalize();
      right.crossVectors(tan0, UP).normalize();
      const roll = Math.max(-0.5, Math.min(0.5, tan1.sub(tan0).dot(right) * 1.4));
      out.up.copy(UP).applyAxisAngle(tan0, -roll);
      const hand = smooth(0.8, 1.0, u);
      out.up.lerp(orbitUp0, hand).normalize();
      out.speed = (K * L * Math.pow(Math.max(u, 1e-4), K - 1)) / FW.PATH;
      out.fov = o.startFov + (48 - o.startFov) * smooth(0, 0.2, u) + out.speed * 0.25;
      out.fov += (50 - out.fov) * hand;
      return out;
    }
    if (t < FW.T_WARP) {
      out.phase = 'orbit';
      const tau = t - FW.T_ORBIT;
      const th = w0 * tau + 0.5 * alpha * tau * tau;
      orbitPose(th, ob);
      out.pos.copy(ob.pos);
      const k = th / TOTAL_ANGLE;
      out.look.copy(ob.pos).addScaledVector(ob.dir, 20).addScaledVector(ob.inward, 26 + 6 * k);
      const bank = 0.12 + 0.42 * k;
      out.up.copy(n).multiplyScalar(Math.cos(bank)).addScaledVector(ob.inward, Math.sin(bank)).normalize();
      out.speed = (w0 + alpha * tau) * radiusAt(th);
      out.fov = 50 + 24 * smooth(0, 1, k);
      out.lap = k * LAPS;
      return out;
    }
    // Slingshot: leave the last lap on its tangent and keep accelerating
    out.phase = t < FW.T_BLACK ? 'warp' : 'black';
    const tau = Math.min(t, FW.T_BLACK) - FW.T_WARP;
    orbitPose(TOTAL_ANGLE, ob);
    const dist = vOrbitEnd * tau + 30 * (Math.exp(1.8 * tau) - 1);
    out.pos.copy(ob.pos).addScaledVector(ob.dir, dist);
    out.look.copy(out.pos).addScaledVector(ob.dir, 60);
    const bank = 0.54 * (1 - smooth(0, 1.2, tau));
    out.up.copy(n).multiplyScalar(Math.cos(bank)).addScaledVector(ob.inward, Math.sin(bank)).normalize();
    out.speed = vOrbitEnd + 96 * Math.exp(2.4 * tau);
    out.fov = 74 + 46 * smooth(0.2, FW.WARP, tau);
    return out;
  }

  return { sample, length: L };
}

// Overlay levels for a farewell time: thank you card, white flash, black
export function overlayAt(t) {
  const card = smooth(1.3, 2.8, t) * (1 - smooth(6.0, 7.3, t));
  const tau = t - FW.T_WARP;
  const white = tau > 0 ? smooth(2.15, 2.6, tau) * (1 - smooth(2.7, FW.WARP, tau)) : 0;
  const black = tau > 0 ? smooth(2.6, FW.WARP, tau) : 0;
  const bars = smooth(0, 1.2, t);
  // The page stays dark; a last line says how to come back
  const note = smooth(FW.T_BLACK + 1.0, FW.T_BLACK + 3.0, t);
  return { card, white, black, bars, note };
}
