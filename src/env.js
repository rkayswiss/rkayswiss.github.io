import * as THREE from 'three';
import { SUN_DIR } from './space.js';

// Procedural reflection environment for the metal hulls: black space, a hot sun
// disc with a warm glow, and the blue earthshine of the planet below.
export function createSpaceEnvironment(renderer) {
  const envScene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
      uPlanetDir: { value: new THREE.Vector3(0.11, -0.86, -0.5).normalize() },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 uSunDir;
      uniform vec3 uPlanetDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = vec3(0.004, 0.006, 0.010);
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.86, 0.66) * pow(s, 900.0) * 260.0;
        col += vec3(1.0, 0.70, 0.42) * pow(s, 40.0) * 2.2;
        col += vec3(0.9, 0.55, 0.30) * pow(s, 6.0) * 0.18;
        // Planet disc below: blue day crescent toward the sun, dark night side
        float pd = dot(d, normalize(uPlanetDir));
        float disc = smoothstep(0.55, 0.62, pd);
        float lit = clamp(dot(d, normalize(uSunDir)) * 0.5 + 0.55, 0.0, 1.0);
        col = mix(col, vec3(0.03, 0.09, 0.18) * (0.35 + lit * 1.6), disc);
        // Atmosphere limb ring of the planet
        float limb = exp(-pow((pd - 0.585) * 32.0, 2.0));
        col += vec3(0.25, 0.6, 1.0) * limb * (0.25 + lit * 1.4);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0, 0.1, 100);
  pmrem.dispose();
  mat.dispose();
  return rt.texture;
}
