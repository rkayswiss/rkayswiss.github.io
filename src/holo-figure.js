import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { canvasTex, makeConeMaterial } from './hangar.js';

// ---------------------------------------------------------------------------
// Reat as a full size hologram on a floor projector. The model is a textured
// scan (Hunyuan3D, face projected from a photo); here it is drawn as light:
// the texture's brightness tinted cyan, a fresnel rim, scanlines, a little
// flicker and a scan that builds the figure from the feet up. Clicking it
// makes it talk (holo-talk.js); while it talks it burns a bit brighter.
// ---------------------------------------------------------------------------

const CYAN = new THREE.Color(0x5ce1ff);
const RED = new THREE.Color(0xff2a20);
const PAD_TOP = 0.13;

const vert = /* glsl */`
  uniform float uTime;
  uniform float uGlitch;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    // now and then a thin slice of the figure jumps sideways
    float slice = floor(wp.y * 34.0);
    float tick = floor(uTime * 14.0);
    float jump = step(0.985 - uGlitch * 0.12, hash(slice * 7.1 + tick));
    wp.x += jump * (hash(slice + tick * 3.3) - 0.5) * 0.06 * (0.3 + uGlitch);
    vY = wp.y;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const frag = /* glsl */`
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uBoost;
  uniform float uReveal;
  uniform float uBase;
  uniform float uTop;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  void main() {
    float h = (vY - uBase) / (uTop - uBase);
    if (h > uReveal) discard;
    vec3 tex = texture2D(uMap, vUv).rgb;
    float lum = dot(tex, vec3(0.299, 0.587, 0.114));
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
    float scan = 0.86 + 0.14 * sin(vY * 480.0 - uTime * 7.0);
    float band = smoothstep(0.06, 0.0, abs(fract(h * 0.7 - uTime * 0.18) - 0.5) - 0.44);
    float edge = smoothstep(0.035, 0.0, uReveal - h) * step(uReveal, 0.999);
    float flick = 0.93 + 0.07 * sin(uTime * 37.0) * sin(uTime * 23.0);
    vec3 col = uColor * (0.16 + 2.5 * pow(lum, 0.9)) * scan;
    col += uColor * fres * 1.5 + uColor * band * 0.35 + vec3(0.8, 0.95, 1.0) * edge * 2.5;
    col *= flick * (1.0 + uBoost * 0.45);
    float a = clamp(0.42 + 0.5 * fres + 0.4 * lum, 0.0, 1.0) * (0.85 + 0.15 * scan);
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

export function createHoloFigure({ url, height = 1.8, trim, hull, stripMat }) {
  const group = new THREE.Group();

  // ---- the projector pad on the floor
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.1, 48), hull);
  base.position.y = 0.05;
  base.castShadow = base.receiveShadow = true;
  group.add(base);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.04, 48), trim);
  lip.position.y = 0.11;
  group.add(lip);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.585, 0.012, 8, 96), stripMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.1;
  group.add(ring);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), new THREE.MeshBasicMaterial({
    map: canvasTex(256, 256, (g, w) => {
      g.fillStyle = '#04121a'; g.fillRect(0, 0, w, w);
      const grd = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2);
      grd.addColorStop(0, 'rgba(180,240,255,0.9)'); grd.addColorStop(0.35, 'rgba(92,225,255,0.35)'); grd.addColorStop(1, 'rgba(92,225,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, w, w);
      g.strokeStyle = 'rgba(92,225,255,0.5)';
      for (let r = 26; r < w / 2; r += 24) { g.beginPath(); g.arc(w / 2, w / 2, r, 0, Math.PI * 2); g.stroke(); }
    }),
    color: new THREE.Color(1.5, 1.5, 1.5),
  }));
  lens.rotation.x = -Math.PI / 2;
  lens.position.y = PAD_TOP + 0.002;
  group.add(lens);
  const coneMat = makeConeMaterial(0x5ce1ff, 0.12);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, height + 0.15, 48, 1, true), coneMat);
  cone.position.y = PAD_TOP + (height + 0.15) / 2;
  group.add(cone);
  const CONE_N = coneMat.uniforms.uColor.value.clone();

  // ---- something to click: a column round the figure
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, height + 0.2, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = PAD_TOP + (height + 0.2) / 2;
  group.add(hit);

  // ---- the figure, loaded once the bridge is built
  const uniforms = {
    uMap: { value: null },
    uColor: { value: CYAN.clone().multiplyScalar(1.15) },
    uTime: { value: 0 },
    uBoost: { value: 0 },
    uGlitch: { value: 0 },
    uReveal: { value: 0 },
    uBase: { value: 0 },
    uTop: { value: 1 },
  };
  const holoMat = new THREE.ShaderMaterial({
    uniforms, vertexShader: vert, fragmentShader: frag,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, depthFunc: THREE.LessEqualDepth,
  });
  // the depth pass keeps the far side of the body from shining through the near side
  const depthMat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }', colorWrite: false });
  const COLOR_N = uniforms.uColor.value.clone();
  let figure = null;
  const pad = [base, lip, ring, lens, cone];
  let hold = null; // when set, how much of the figure is shown, from the feet up
  let reveal = 0, boost = 0, glitch = 0.6, speaking = false;
  const tmp = new THREE.Color();

  new GLTFLoader().load(url, (gltf) => {
    const src = gltf.scene;
    let mesh = null;
    src.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    if (!mesh) return;
    uniforms.uMap.value = mesh.material.map;
    figure = new THREE.Group();
    src.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(src);
    const s = height / (box.max.y - box.min.y);
    src.scale.multiplyScalar(s);
    src.position.multiplyScalar(s);
    src.position.y += PAD_TOP - box.min.y * s;
    src.position.x -= ((box.min.x + box.max.x) / 2) * s;
    src.position.z -= ((box.min.z + box.max.z) / 2) * s;
    mesh.material = holoMat;
    mesh.renderOrder = 6;
    const pre = new THREE.Mesh(mesh.geometry, depthMat);
    pre.renderOrder = 5;
    mesh.parent.add(pre);
    pre.position.copy(mesh.position); pre.quaternion.copy(mesh.quaternion); pre.scale.copy(mesh.scale);
    figure.add(src);
    group.add(figure);
    reveal = 0;
  });

  return {
    group,
    hit,
    get ready() { return !!figure; },
    // build the figure again from the feet up, then let it speak
    rescan() { reveal = Math.min(reveal, 0.02); glitch = 1; },
    // in the void after the supernova there is no floor and no projector, only the figure
    setPad(on) { for (const o of pad) o.visible = on; },
    setHold(v) { hold = v; },
    setSpeaking(on) { speaking = on; if (on) glitch = Math.max(glitch, 0.8); },
    update(t, dt, alertA, reduced) {
      if (!figure) return;
      group.updateMatrixWorld();
      const wy = group.getWorldPosition(new THREE.Vector3()).y;
      uniforms.uBase.value = wy + PAD_TOP;
      uniforms.uTop.value = wy + PAD_TOP + height;
      reveal = reduced ? 1 : Math.min(1, reveal + dt * 0.55);
      const shown = hold == null ? reveal : hold;
      uniforms.uReveal.value = shown < 1 ? shown * 1.04 : 1.5;
      boost += ((speaking ? 1 : 0) - boost) * Math.min(1, dt * 5);
      glitch = Math.max(speaking ? 0.25 : 0, glitch - dt * 0.8);
      uniforms.uBoost.value = boost * (speaking && !reduced ? 0.75 + 0.25 * Math.sin(t * 19) : 1);
      uniforms.uGlitch.value = reduced ? 0 : glitch;
      uniforms.uTime.value = reduced ? 0 : t;
      uniforms.uColor.value.copy(COLOR_N).lerp(tmp.copy(RED).multiplyScalar(1.2), alertA);
      coneMat.uniforms.uColor.value.copy(CONE_N).lerp(RED, alertA);
      coneMat.uniforms.uStrength.value = 0.12 + boost * 0.06;
      coneMat.uniforms.uTime.value = t;
      figure.position.y = reduced ? 0 : Math.sin(t * 0.9) * 0.008;
    },
  };
}
