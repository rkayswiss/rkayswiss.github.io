import * as THREE from 'three';

// ---------------------------------------------------------------------------
// A ring gate as a homage built from primitives: an outer ring, an inner ring
// of glyphs that turns while dialing, nine chevrons of which seven lock, a
// forward burst when it opens and a rippling horizon. The glyphs are drawn
// here from a seed, they are not copies of anything.
// ---------------------------------------------------------------------------

export const GLYPHS = 36;
export const R_OUT = 3.3;
export const R_IN = 2.5;
const TRACK_IN = 2.56;
const TRACK_OUT = 2.98;
const DEPTH = 0.62;
// lock order: right side from the top down, left side from the top down, the top last
const LOCK_ORDER = [1, 2, 3, 8, 7, 6, 0];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const smoother = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// One glyph: two to four strokes from a small vocabulary, in a unit box centred on 0,0
const glyphCache = [];
function glyphStrokes(i) {
  if (glyphCache[i]) return glyphCache[i];
  const r = seeded(1000 + i * 7919);
  const parts = [];
  const n = 2 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const kind = Math.floor(r() * 6);
    const x = (r() - 0.5) * 0.7, y = (r() - 0.5) * 0.7;
    if (kind === 0) parts.push({ k: 'line', a: [x, -0.42], b: [x + (r() - 0.5) * 0.4, 0.42] });
    else if (kind === 1) parts.push({ k: 'line', a: [-0.4, y], b: [0.4, y + (r() - 0.5) * 0.3] });
    else if (kind === 2) parts.push({ k: 'arc', c: [x * 0.6, y * 0.6], r: 0.16 + r() * 0.2, s: r() * Math.PI * 2, e: Math.PI * (0.6 + r() * 1.1) });
    else if (kind === 3) parts.push({ k: 'dot', c: [x, y], r: 0.06 + r() * 0.05 });
    else if (kind === 4) parts.push({ k: 'tri', c: [x * 0.5, y * 0.5], r: 0.18 + r() * 0.12, rot: r() * Math.PI });
    else parts.push({ k: 'line', a: [-0.36, -0.36 + r() * 0.2], b: [0.36, 0.36 - r() * 0.2] });
  }
  glyphCache[i] = parts;
  return parts;
}
export function drawGlyph(g, i, cx, cy, size, rot = 0) {
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  g.scale(size, size);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const p of glyphStrokes(i)) {
    g.beginPath();
    if (p.k === 'line') { g.moveTo(...p.a); g.lineTo(...p.b); g.stroke(); }
    else if (p.k === 'arc') { g.arc(p.c[0], p.c[1], p.r, p.s, p.s + p.e); g.stroke(); }
    else if (p.k === 'dot') { g.arc(p.c[0], p.c[1], p.r, 0, Math.PI * 2); g.fill(); }
    else {
      for (let v = 0; v < 3; v++) {
        const a = p.rot + (v / 3) * Math.PI * 2;
        const x = p.c[0] + Math.cos(a) * p.r, y = p.c[1] + Math.sin(a) * p.r;
        if (v) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath(); g.stroke();
    }
  }
  g.restore();
}
// glyph icons for the DOM dial
export function glyphDataURL(i, color = '#ffb35c', px = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 0.09;
  drawGlyph(g, i, px / 2, px / 2, px * 0.78);
  return c.toDataURL();
}

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// stone and metal face of the outer ring, planar mapped over the gate's square
function ringFaceTex(overgrown) {
  return canvasTex(1024, 1024, (g, w) => {
    const c = w / 2;
    const s = w / (2 * R_OUT);
    const rnd = seeded(overgrown ? 8 : 3);
    g.fillStyle = overgrown ? '#585e52' : '#5d636b';
    g.fillRect(0, 0, w, w);
    // mottling
    for (let i = 0; i < 1800; i++) {
      const v = (overgrown ? 70 : 78) + Math.floor(rnd() * 36);
      g.fillStyle = `rgba(${v},${v + (overgrown ? 6 : 3)},${v + (overgrown ? -4 : 8)},0.25)`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * w, 2 + rnd() * 14, 0, Math.PI * 2);
      g.fill();
    }
    // segment joints and concentric grooves
    g.strokeStyle = 'rgba(20,22,26,0.75)';
    g.lineWidth = 3;
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * R_IN * s, c + Math.sin(a) * R_IN * s);
      g.lineTo(c + Math.cos(a) * R_OUT * s, c + Math.sin(a) * R_OUT * s);
      g.stroke();
    }
    for (const rr of [TRACK_IN - 0.02, TRACK_OUT + 0.03, 3.18]) {
      g.beginPath(); g.arc(c, c, rr * s, 0, Math.PI * 2); g.stroke();
    }
    g.strokeStyle = 'rgba(200,205,210,0.18)';
    g.lineWidth = 1.5;
    for (const rr of [TRACK_OUT + 0.05, 3.2]) { g.beginPath(); g.arc(c, c, rr * s, 0, Math.PI * 2); g.stroke(); }
    if (overgrown) {
      // moss creeping in from the bottom and the joints
      for (let i = 0; i < 900; i++) {
        const a = Math.PI * (0.15 + rnd() * 0.7) + (rnd() < 0.3 ? Math.PI : 0);
        const rr = (R_IN + rnd() * (R_OUT - R_IN)) * s;
        g.fillStyle = `rgba(${60 + rnd() * 30},${90 + rnd() * 40},${30 + rnd() * 20},${0.25 + rnd() * 0.4})`;
        g.beginPath();
        g.arc(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 3 + rnd() * 12, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

// the turning track: glyphs laid out around the ring, carved dark with a lit edge
function trackTex() {
  return canvasTex(1024, 1024, (g, w) => {
    const c = w / 2;
    const s = w / (2 * TRACK_OUT);
    g.fillStyle = '#3d424a';
    g.fillRect(0, 0, w, w);
    const rnd = seeded(12);
    for (let i = 0; i < 1200; i++) {
      const v = 52 + Math.floor(rnd() * 30);
      g.fillStyle = `rgba(${v},${v + 2},${v + 6},0.3)`;
      g.fillRect(rnd() * w, rnd() * w, 3 + rnd() * 6, 3 + rnd() * 6);
    }
    const mid = ((TRACK_IN + TRACK_OUT) / 2) * s;
    for (let i = 0; i < GLYPHS; i++) {
      const a = -Math.PI / 2 + (i / GLYPHS) * Math.PI * 2;
      const x = c + Math.cos(a) * mid, y = c + Math.sin(a) * mid;
      g.lineWidth = 0.11;
      g.strokeStyle = 'rgba(200,210,220,0.35)';
      g.fillStyle = 'rgba(200,210,220,0.35)';
      drawGlyph(g, i, x + 1.2, y + 1.2, 38, a + Math.PI / 2);
      g.strokeStyle = '#15171b';
      g.fillStyle = '#15171b';
      drawGlyph(g, i, x, y, 38, a + Math.PI / 2);
      // dividers between the glyphs
      const b = a + Math.PI / GLYPHS;
      g.strokeStyle = 'rgba(20,22,26,0.7)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(c + Math.cos(b) * TRACK_IN * s, c + Math.sin(b) * TRACK_IN * s);
      g.lineTo(c + Math.cos(b) * TRACK_OUT * s, c + Math.sin(b) * TRACK_OUT * s);
      g.stroke();
    }
  });
}

function annulus(rOut, rIn, depth, bevel = 0.04) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 128 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// ---- event horizon: a dense disc that bursts forward, then settles into rippling water ----
function horizonMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 }, // 0 closed .. 1 established
      uBurst: { value: 0 }, // 0..1 through the forward burst
      uFade: { value: 1 },
      uTouch: { value: 0 }, // a ripple when something passes through
    },
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform float uBurst;
      uniform float uOpen;
      varying vec2 vP;
      varying float vPush;
      varying vec3 vN;
      varying vec3 vV;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        vec3 p = position;
        float r = length(p.xy) / ${R_IN.toFixed(2)};
        vP = p.xy / ${R_IN.toFixed(2)};
        // the burst: a bulge that shoots out and is sucked back
        float b = sin(clamp(uBurst, 0.0, 1.0) * 3.14159);
        float prof = pow(max(0.0, 1.0 - r * r), 0.55);
        float turb = n2(p.xy * 2.2 + uTime * 3.0) * 0.6 + n2(p.xy * 5.0 - uTime * 4.0) * 0.4;
        float push = b * prof * (4.2 + turb * 1.4);
        // settled: slow ripples
        float rip = sin(r * 22.0 - uTime * 2.4) * 0.025 + sin(r * 9.0 - uTime * 1.3 + p.x) * 0.03;
        push += rip * uOpen * (1.0 - b) * smoothstep(1.0, 0.7, r);
        p.z += push;
        vPush = push;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uOpen;
      uniform float uBurst;
      uniform float uFade;
      uniform float uTouch;
      varying vec2 vP;
      varying float vPush;
      varying vec3 vN;
      varying vec3 vV;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += n2(p) * a; p = p * 2.03 + 11.7; a *= 0.5; } return s; }
      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        // caustic water: two warped fbm layers, bright where they fold
        vec2 q = vP * 3.2;
        float t = uTime * 0.35;
        vec2 w = vec2(fbm(q + t), fbm(q + 5.2 - t));
        float c1 = fbm(q * 1.6 + w * 2.2 + t * 0.6);
        float c2 = fbm(q * 3.1 - w * 1.7 - t * 0.9);
        float caust = pow(abs(sin((c1 + c2) * 9.0 + r * 4.0 - uTime * 1.2)), 7.0);
        float ring = sin(r * 26.0 - uTime * 2.6 + c1 * 3.0) * 0.5 + 0.5;
        vec3 deep = vec3(0.04, 0.22, 0.65);
        vec3 mid = vec3(0.18, 0.55, 1.15);
        vec3 hi = vec3(0.75, 0.95, 1.6);
        vec3 col = mix(deep, mid, smoothstep(0.25, 0.85, c1));
        col += hi * caust * 0.9;
        col += mid * ring * 0.12;
        // light gathers in the middle and along the rim
        col += hi * smoothstep(0.35, 0.0, r) * 0.55;
        col += vec3(0.5, 0.8, 1.4) * smoothstep(0.86, 1.0, r) * 0.9;
        // the burst runs white hot and turbulent
        float b = sin(clamp(uBurst, 0.0, 1.0) * 3.14159);
        col = mix(col, vec3(1.1, 1.3, 1.8) * (0.7 + c2 * 0.8), b * 0.75);
        col += vec3(0.4, 0.6, 1.0) * clamp(vPush * 0.15, 0.0, 1.0);
        // a ripple ring from a traveller
        col += vec3(0.6, 0.9, 1.4) * uTouch * smoothstep(0.08, 0.0, abs(r - (1.0 - uTouch))) ;
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        col += vec3(0.3, 0.55, 1.0) * fres * 0.5;
        // opening: the surface grows from the rim inwards as it settles
        float grow = smoothstep(uOpen * 1.2 - 0.2, uOpen * 1.2, 1.0 - r) + step(0.99, uOpen);
        float a = clamp(max(grow, b), 0.0, 1.0) * uFade;
        gl_FragColor = vec4(col * a, a * 0.97);
      }
    `,
  });
}

export function buildGate({ overgrown = false, reduced = false } = {}) {
  const group = new THREE.Group();
  const face = ringFaceTex(overgrown);
  face.repeat.set(1 / (2 * R_OUT), 1 / (2 * R_OUT));
  face.offset.set(0.5, 0.5);
  const ringMat = new THREE.MeshStandardMaterial({ map: face, color: 0xffffff, metalness: overgrown ? 0.25 : 0.55, roughness: overgrown ? 0.85 : 0.5 });
  const outer = new THREE.Mesh(annulus(R_OUT, TRACK_OUT + 0.02, DEPTH), ringMat);
  outer.castShadow = true;
  outer.receiveShadow = true;
  group.add(outer);
  const innerLip = new THREE.Mesh(annulus(TRACK_IN - 0.01, R_IN, DEPTH * 0.92), ringMat);
  innerLip.castShadow = true;
  group.add(innerLip);
  // the turning glyph track sits a little deeper than the faces
  const tt = trackTex();
  tt.repeat.set(1 / (2 * TRACK_OUT), 1 / (2 * TRACK_OUT));
  tt.offset.set(0.5, 0.5);
  const trackMat = new THREE.MeshStandardMaterial({ map: tt, metalness: 0.5, roughness: 0.6 });
  const track = new THREE.Mesh(annulus(TRACK_OUT + 0.01, TRACK_IN, DEPTH * 0.7, 0.0), trackMat);
  group.add(track);
  // back face detail so it reads from behind too
  const backRing = new THREE.Mesh(annulus(R_OUT - 0.25, R_IN + 0.1, 0.08, 0), new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.6, roughness: 0.6 }));
  backRing.position.z = -DEPTH / 2 - 0.04;
  group.add(backRing);

  // chevrons: a block on the rim and a V that points inward, with a lamp inside
  const chevMat = new THREE.MeshStandardMaterial({ color: overgrown ? 0x6a6a5c : 0x7a8088, metalness: 0.6, roughness: 0.45 });
  const vShape = new THREE.Shape();
  vShape.moveTo(-0.36, 0.22); vShape.lineTo(-0.2, 0.22); vShape.lineTo(0, -0.1); vShape.lineTo(0.2, 0.22); vShape.lineTo(0.36, 0.22); vShape.lineTo(0, -0.34); vShape.closePath();
  const vGeo = new THREE.ExtrudeGeometry(vShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  vGeo.translate(0, 0, -0.11);
  const lampShape = new THREE.Shape();
  lampShape.moveTo(-0.15, 0.2); lampShape.lineTo(0, -0.05); lampShape.lineTo(0.15, 0.2); lampShape.closePath();
  const lampGeo = new THREE.ShapeGeometry(lampShape);
  const chevrons = [];
  for (let k = 0; k < 9; k++) {
    const a = Math.PI / 2 - (k / 9) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = a - Math.PI / 2;
    group.add(pivot);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, DEPTH + 0.16), chevMat);
    base.position.set(0, R_OUT - 0.08, 0);
    base.castShadow = true;
    pivot.add(base);
    const vMesh = new THREE.Mesh(vGeo, chevMat);
    vMesh.position.set(0, R_OUT - 0.18, DEPTH / 2 + 0.1);
    pivot.add(vMesh);
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x401808), transparent: true });
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(0, R_OUT - 0.19, DEPTH / 2 + 0.235);
    pivot.add(lamp);
    chevrons.push({ pivot, vMesh, lamp, lampMat, on: 0, target: 0, baseY: R_OUT - 0.18 });
  }

  // the horizon
  const hMat = horizonMaterial();
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(R_IN * 2, R_IN * 2, 140, 140), hMat);
  horizon.position.z = 0.02;
  horizon.visible = false;
  horizon.renderOrder = 2;
  group.add(horizon);
  // invisible disc for clicks on the open middle
  const aperture = new THREE.Mesh(new THREE.CircleGeometry(R_OUT, 40), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
  aperture.userData.gate = true;
  group.add(aperture);
  // a cold light that pulses with the water
  const light = new THREE.PointLight(0x5aa8ff, 0, 22, 1.4);
  light.position.set(0, 0, 2.5);
  group.add(light);

  // ---- state machine ----
  let state = 'idle'; // idle, spinning, locking, ready, opening, open, closing
  let locked = 0;
  let trackAngle = 0;
  let spin = null; // { from, to, t, dur }
  let lockT = -1;
  let openT = -1;
  let closeT = -1;
  let touchT = -1;
  let pending = null;
  let dirSign = 1;
  const listeners = { onLock: null, onReady: null, onOpen: null, onClosed: null, onSfx: null };
  const sfx = (n, a) => { if (listeners.onSfx) listeners.onSfx(n, a); };

  // bring glyph i under the top chevron, then lock the next chevron
  // pace below 1 dials faster, for the gate that dials home by itself
  let pace = 1;
  function dial(i, p = 1) {
    if (state !== 'idle' || locked >= 7) return false;
    pace = p;
    const target = (i / GLYPHS) * Math.PI * 2;
    // turn the long way round alternately, like the real thing, at least a third of a turn
    let delta = target - (trackAngle % (Math.PI * 2));
    delta = ((delta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (dirSign < 0) delta -= Math.PI * 2;
    if (Math.abs(delta) < Math.PI * 0.6) delta += dirSign * Math.PI * 2;
    dirSign = -dirSign;
    const dur = (reduced ? 0.6 : 0.9 + Math.abs(delta) / (Math.PI * 2) * 1.3) * pace;
    spin = { from: trackAngle, to: trackAngle + delta, t: 0, dur };
    state = 'spinning';
    sfx('spin', dur);
    return true;
  }
  // after seven: the visitor opens it
  function engage() {
    if (state !== 'ready') return false;
    state = 'opening';
    openT = 0;
    horizon.visible = true;
    sfx('open');
    return true;
  }
  function shutdown(instant = false) {
    if (state === 'idle' && locked === 0) return;
    if (instant) { reset(); return; }
    if (state === 'closing') return;
    state = 'closing';
    closeT = 0;
    sfx('close');
  }
  function reset() {
    state = 'idle';
    locked = 0;
    spin = null; lockT = -1; openT = -1; closeT = -1;
    for (const c of chevrons) { c.on = 0; c.target = 0; c.vMesh.position.y = c.baseY; }
    hMat.uniforms.uOpen.value = 0;
    hMat.uniforms.uBurst.value = 0;
    hMat.uniforms.uFade.value = 1;
    horizon.visible = false;
    light.intensity = 0;
    if (listeners.onClosed) listeners.onClosed();
  }
  // establish instantly, for arrivals and deep links
  function openNow() {
    for (let k = 0; k < 7; k++) chevrons[LOCK_ORDER[k]].on = chevrons[LOCK_ORDER[k]].target = 1;
    locked = 7;
    state = 'open';
    horizon.visible = true;
    hMat.uniforms.uOpen.value = 1;
    hMat.uniforms.uBurst.value = 0;
    hMat.uniforms.uFade.value = 1;
  }
  function touch() { touchT = 0; }

  function update(t, dt) {
    hMat.uniforms.uTime.value = t;
    if (state === 'spinning' && spin) {
      spin.t = Math.min(1, spin.t + dt / spin.dur);
      const e = spin.t < 1 ? smoother(spin.t) : 1;
      trackAngle = spin.from + (spin.to - spin.from) * e;
      if (spin.t >= 1) { spin = null; state = 'locking'; lockT = 0; sfx('lock'); }
    }
    if (state === 'locking') {
      lockT += dt / ((reduced ? 0.35 : 0.7) * pace);
      // the top chevron drops onto the glyph and rises again
      const top = chevrons[0];
      const k = Math.min(1, lockT);
      top.vMesh.position.y = top.baseY - Math.sin(k * Math.PI) * 0.14;
      if (k > 0.45 && chevrons[LOCK_ORDER[locked]].target === 0) {
        chevrons[LOCK_ORDER[locked]].target = 1;
        chevrons[0].on = Math.max(chevrons[0].on, 0.8);
      }
      if (lockT >= 1) {
        locked++;
        lockT = -1;
        state = locked >= 7 ? 'ready' : 'idle';
        if (listeners.onLock) listeners.onLock(locked);
        if (locked >= 7 && listeners.onReady) listeners.onReady();
      }
    }
    track.rotation.z = trackAngle;
    if (state === 'opening') {
      openT += dt;
      const burstDur = reduced ? 0.6 : 1.6;
      hMat.uniforms.uBurst.value = Math.min(1, openT / burstDur);
      hMat.uniforms.uOpen.value = smoother((openT - burstDur * 0.4) / 1.2);
      if (openT > burstDur + 0.9) { state = 'open'; hMat.uniforms.uBurst.value = 0; hMat.uniforms.uOpen.value = 1; if (listeners.onOpen) listeners.onOpen(); }
    }
    if (state === 'closing') {
      closeT += dt / 0.9;
      hMat.uniforms.uFade.value = 1 - smoother(closeT);
      for (const c of chevrons) c.target = 0;
      if (closeT >= 1) reset();
    }
    if (touchT >= 0) {
      touchT += dt / 0.9;
      hMat.uniforms.uTouch.value = touchT < 1 ? 1 - touchT : 0;
      if (touchT >= 1) touchT = -1;
    }
    for (const c of chevrons) {
      c.on += (c.target - c.on) * Math.min(1, dt * (c.target > c.on ? 9 : 4));
      const flick = c.target > 0 ? 0.92 + 0.08 * Math.sin(t * 13 + c.pivot.rotation.z * 5) : 1;
      c.lampMat.color.setRGB(0.25 + c.on * 3.2 * flick, 0.09 + c.on * 1.3 * flick, 0.03 + c.on * 0.3);
    }
    const live = horizon.visible ? (hMat.uniforms.uOpen.value * 0.8 + Math.sin(Math.min(1, hMat.uniforms.uBurst.value) * Math.PI) * 1.6) * hMat.uniforms.uFade.value : 0;
    light.intensity = live * (34 + Math.sin(t * 2.3) * 5 + Math.sin(t * 5.1) * 3);
  }

  return {
    group,
    aperture,
    horizon,
    update,
    dial,
    engage,
    shutdown,
    openNow,
    touch,
    reset,
    on(name, fn) { listeners[name] = fn; },
    get state() { return state; },
    get locked() { return locked; },
  };
}

// ---- the trip: a tunnel of light the camera falls through ----
export function createWormhole() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x01030a);
  const camera = new THREE.PerspectiveCamera(80, 1, 0.1, 400);
  const LEN = 360;
  const geo = new THREE.CylinderGeometry(3.2, 3.2, LEN, 64, 200, true);
  // bend the tube a little so it is never a straight pipe
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) + Math.sin(y * 0.018) * 4.0);
    pos.setZ(i, pos.getZ(i) + Math.cos(y * 0.013) * 3.0);
  }
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uFade;
      varying vec2 vUv;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        vec2 p = vec2(vUv.x * 12.0 + vUv.y * 9.0 + uTime * 0.7, vUv.y * 140.0 + uTime * 30.0);
        float s = n2(p * vec2(1.0, 0.08)) * 0.6 + n2(p * vec2(2.3, 0.15) + 7.0) * 0.4;
        float streak = pow(s, 3.0) * 2.4;
        float band = 0.5 + 0.5 * sin(vUv.x * 6.2832 * 3.0 + vUv.y * 40.0 + uTime * 2.0);
        vec3 col = mix(vec3(0.05, 0.15, 0.55), vec3(0.35, 0.7, 1.4), s);
        col += vec3(0.6, 0.85, 1.6) * streak;
        col += vec3(0.45, 0.25, 0.9) * band * 0.18;
        gl_FragColor = vec4(col * uFade, 1.0);
      }
    `,
  });
  const tube = new THREE.Mesh(geo, mat);
  tube.rotation.x = Math.PI / 2;
  scene.add(tube);
  let t = 0;
  let dur = 2.6;
  // the centreline after the bend, so the camera follows the tube
  const centre = (z, out) => out.set(Math.sin(-z * 0.018) * 4.0, -Math.cos(-z * 0.013) * 3.0, z);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  return {
    scene,
    camera,
    start(d = 2.6) { t = 0; dur = d; },
    setAspect(asp) { camera.aspect = asp; camera.updateProjectionMatrix(); },
    // returns progress 0..1
    update(time, dt) {
      t += dt;
      const k = Math.min(1, t / dur);
      mat.uniforms.uTime.value = time;
      const z = LEN / 2 - 10 - smoother(k) * (LEN - 40);
      centre(z, a);
      centre(z - 8, b);
      camera.position.copy(a);
      camera.up.set(Math.sin(time * 0.9) * 0.3, 1, 0).normalize();
      camera.lookAt(b);
      camera.fov = 70 + Math.sin(k * Math.PI) * 22;
      camera.updateProjectionMatrix();
      return k;
    },
  };
}
