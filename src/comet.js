import * as THREE from 'three';
import { GLSL_COMMON } from './glsl.js';

// Periodic deep-space comet with glowing icy coma + dual ion/dust tail
export function createComet() {
  const root = new THREE.Group();

  // Bright icy-cyan nucleus & coma (triggers bloom + subtle anamorphic streak)
  const comaMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float core = exp(-r * r * 18.0) * 5.5;
        float halo = exp(-r * r * 3.8) * 1.25;
        vec3 col = vec3(0.88, 0.97, 1.0) * core + vec3(0.32, 0.78, 1.0) * halo;
        float alpha = smoothstep(1.0, 0.0, r);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
  const coma = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), comaMat);
  root.add(coma);

  // Dual tail plane (ion tail + slightly curved dust tail) extending along -x
  const tailMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform float uTime;
      ${GLSL_COMMON}

      void main() {
        // vUv.x = 1 at coma head, 0 at far tail tip; vUv.y = 0.5 center
        float along = 1.0 - vUv.x; // 0 at head -> 1 at tip
        float y = (vUv.y - 0.5) * 2.0;

        // Straight crisp blue-cyan ion tail (no pow(negative, 2.0) -> NaN on GPU!)
        float ionWidth = 0.05 + along * 0.22;
        float yn = y / ionWidth;
        float ion = exp(-(yn * yn)) * pow(max(1.0 - along, 0.0), 1.45);
        float streaks = 0.72 + 0.28 * vnoise2(vec2(along * 10.0 - uTime * 0.8, y * 14.0));

        // Gently curved broader silver-amber dust tail
        float dustCenter = along * along * 0.28;
        float dustWidth = 0.09 + along * 0.52;
        float yd = (y - dustCenter) / dustWidth;
        float dust = exp(-(yd * yd)) * pow(max(1.0 - along, 0.0), 1.85);

        vec3 col = vec3(0.32, 0.80, 1.0) * ion * streaks * 1.45
                 + vec3(0.88, 0.84, 0.78) * dust * 0.72;
        float fadeHead = smoothstep(0.0, 0.04, along);
        col *= fadeHead;

        gl_FragColor = vec4(col, clamp(ion + dust, 0.0, 1.0));
      }
    `,
  });
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(18.0, 3.6), tailMat);
  tail.position.set(-8.8, 0, 0);
  root.add(tail);

  const period = 24.0;
  const startPos = new THREE.Vector3(-28, 15.5, -52);
  const endPos = new THREE.Vector3(36, 5.2, -48);

  function update(t, camera) {
    tailMat.uniforms.uTime.value = t;
    // Active for 14s out of every 24s (offset so visible shortly after load!)
    const lt = (t + 5.0) % period;
    const activeDur = 14.0;
    if (lt > activeDur) {
      root.visible = false;
      return false;
    }

    root.visible = true;
    const u = lt / activeDur;
    root.position.lerpVectors(startPos, endPos, u);
    root.position.y += Math.sin(u * Math.PI) * 2.2;

    // Fade in and out smoothly at the edges
    const edgeFade = Math.sin(u * Math.PI);
    root.scale.setScalar(0.75 + 0.35 * edgeFade);

    // Orient tail along travel vector while keeping coma facing camera
    root.rotation.set(0, 0, -0.17);
    if (camera) {
      coma.quaternion.copy(camera.quaternion);
    }
    return u > 0.08 && u < 0.92;
  }

  return { root, update };
}
