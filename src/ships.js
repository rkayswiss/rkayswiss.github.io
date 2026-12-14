import * as THREE from 'three';

function makeShipMesh(accentColor) {
  const g = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x3b4758,
    metalness: 0.65,
    roughness: 0.35,
  });

  // Sleek tapered cruiser/dart fuselage aligned along +z
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.05, 6), hullMat);
  body.rotation.x = Math.PI / 2;
  g.add(body);

  // Swept delta wings
  const wings = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.28), hullMat);
  wings.position.set(0, 0, -0.20);
  g.add(wings);

  // Glowing twin ion engines at rear (-z)
  const engMat = new THREE.MeshBasicMaterial({ color: accentColor });
  for (const sx of [-0.08, 0.08]) {
    const eng = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), engMat);
    eng.position.set(sx, 0, -0.52);
    g.add(eng);
  }

  // Soft additive engine plume cone
  const plumeMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.4, 8), plumeMat);
  plume.rotation.x = -Math.PI / 2;
  plume.position.set(0, 0, -1.20);
  g.add(plume);

  return { group: g, engMat, plumeMat };
}

function makeWarpFlash(colorHex) {
  const g = new THREE.Group();
  const c = new THREE.Color(colorHex);

  // Soft radial additive warp burst (no hard sphere edge!)
  const coreMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor:   { value: c },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float hot = exp(-r * r * 14.0) * 4.0;
        float halo = exp(-r * r * 3.5) * 1.2;
        vec3 col = (vec3(0.92, 0.98, 1.0) * hot + uColor * halo) * uOpacity;
        float a = smoothstep(1.0, 0.0, r) * uOpacity;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const core = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), coreMat);
  g.add(core);

  // Expanding thin shockwave ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x9ceeff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 40), ringMat);
  g.add(ring);

  // Hyper-stretch warp light streak
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xc8f4ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.08, 16.0, 8), streakMat);
  streak.rotation.x = Math.PI / 2;
  g.add(streak);

  return { group: g, core, coreMat, ring, ringMat, streak, streakMat };
}

export function createWarpingShips() {
  const root = new THREE.Group();

  // 4 staggered orbital lanes around the planet & station
  const lanes = [
    {
      period: 11.5, offset: 0.5, activeDur: 7.5,
      p0: new THREE.Vector3(-12, 6.2, -32),
      p1: new THREE.Vector3(10.5, 4.4, -23.5),
      color: 0x62e2ff,
      type: 'INBOUND',
    },
    {
      period: 13.0, offset: 4.8, activeDur: 8.2,
      p0: new THREE.Vector3(12.2, 3.8, -23.5),
      p1: new THREE.Vector3(28, 10.5, -42),
      color: 0xffb35c,
      type: 'OUTBOUND',
    },
    {
      period: 15.5, offset: 8.2, activeDur: 9.0,
      p0: new THREE.Vector3(24, -1.5, -36),
      p1: new THREE.Vector3(-4, 2.2, -28),
      color: 0x58d4ff,
      type: 'ORBITAL',
    },
    {
      period: 12.2, offset: 2.2, activeDur: 7.8,
      p0: new THREE.Vector3(4.0, 8.8, -40),
      p1: new THREE.Vector3(18.5, 1.8, -27),
      color: 0x7ae8ff,
      type: 'INBOUND',
    },
  ];

  const vessels = lanes.map((lane) => {
    const ship = makeShipMesh(lane.color);
    const flash = makeWarpFlash(lane.color);
    root.add(ship.group);
    root.add(flash.group);
    const dir = new THREE.Vector3().subVectors(lane.p1, lane.p0).normalize();
    return { lane, ship, flash, dir };
  });

  const tmpPos = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();

  function update(t) {
    let warpEvent = null;

    for (const v of vessels) {
      const { lane, ship, flash, dir } = v;
      const localT = (t + lane.offset) % lane.period;

      if (localT > lane.activeDur) {
        ship.group.visible = false;
        flash.group.visible = false;
        continue;
      }

      const warpInDur = 0.55;
      const warpOutStart = lane.activeDur - 0.55;
      const cruiseU = Math.max(0, Math.min(1, (localT - warpInDur * 0.5) / (lane.activeDur - warpInDur)));

      // Smooth orbital cruise position with subtle arc
      tmpPos.lerpVectors(lane.p0, lane.p1, cruiseU);
      tmpPos.y += Math.sin(cruiseU * Math.PI) * 1.1;

      tmpTarget.copy(tmpPos).add(dir);
      ship.group.visible = true;
      ship.group.position.copy(tmpPos);
      ship.group.lookAt(tmpTarget);

      // Warp-In flash & stretch
      if (localT < warpInDur) {
        const w = 1.0 - localT / warpInDur; // 1 -> 0
        const w2 = w * w;
        ship.group.scale.set(1.0 - w * 0.4, 1.0 - w * 0.4, 1.0 + w2 * 22.0);
        ship.group.position.addScaledVector(dir, -w2 * 14.0);

        flash.group.visible = true;
        flash.group.position.copy(lane.p0);
        flash.group.lookAt(tmpTarget);
        const fPop = Math.sin((localT / warpInDur) * Math.PI);
        flash.core.scale.setScalar(0.6 + fPop * 1.4);
        flash.coreMat.uniforms.uOpacity.value = fPop * 0.95;
        flash.ring.scale.setScalar(0.4 + (1.0 - w) * 3.8);
        flash.ringMat.opacity = w * 0.65;
        flash.streak.scale.set(1, 1, 0.6 + w2 * 1.6);
        flash.streakMat.opacity = fPop * 0.85;

        warpEvent = { active: true, label: `WARP-IN DETECTED // ${lane.type}` };
      }
      // Warp-Out charge, stretch & flash
      else if (localT > warpOutStart) {
        const w = (localT - warpOutStart) / (lane.activeDur - warpOutStart); // 0 -> 1
        const w2 = w * w;
        ship.group.scale.set(1.0 - w * 0.45, 1.0 - w * 0.45, 1.0 + w2 * 28.0);
        ship.group.position.addScaledVector(dir, w2 * 18.0);

        flash.group.visible = true;
        flash.group.position.copy(lane.p1);
        flash.group.lookAt(tmpTarget);
        const fPop = Math.sin(w * Math.PI);
        flash.core.scale.setScalar(0.5 + fPop * 1.6);
        flash.coreMat.uniforms.uOpacity.value = fPop * 1.0;
        flash.ring.scale.setScalar(0.3 + w * 4.2);
        flash.ringMat.opacity = (1.0 - w) * 0.70;
        flash.streak.scale.set(1, 1, 0.5 + w2 * 2.0);
        flash.streakMat.opacity = fPop * 0.90;

        warpEvent = { active: true, label: `WARP-OUT SIGNATURE // JUMP` };
      }
      // Steady orbital cruise
      else {
        ship.group.scale.set(0.85, 0.85, 0.85);
        flash.group.visible = false;
      }
    }

    return warpEvent;
  }

  return { root, update };
}
