import * as THREE from 'three';

// Sleek distant orbital ring / deep-space relay silhouette (upper-right third)
export function createOrbitalStation() {
  const root = new THREE.Group();
  root.position.set(11.5, 4.2, -24.0);
  root.rotation.set(0.34, -0.45, -0.22);

  // Metal-without-glare dark titanium material (per references/hero-materials.md)
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x262f3b,
    metalness: 0.58,
    roughness: 0.38,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x121720,
    metalness: 0.45,
    roughness: 0.55,
  });

  // Main rotating habitat ring
  const ringGroup = new THREE.Group();
  const mainRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.14, 14, 72), hullMat);
  ringGroup.add(mainRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.05, 10, 64), darkTrimMat);
  ringGroup.add(innerRing);

  // 4 radial docking spokes
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.09, 0.09), darkTrimMat);
    spoke.rotation.z = ang;
    ringGroup.add(spoke);
  }

  // Ring rim micro-windows / cyan light strips
  const winMat = new THREE.MeshBasicMaterial({ color: 0x72d8ff });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.16), winMat);
    strip.position.set(Math.cos(ang) * 4.4, Math.sin(ang) * 4.4, 0);
    strip.rotation.z = ang + Math.PI / 2;
    ringGroup.add(strip);
  }
  root.add(ringGroup);

  // Central vertical comms spire & docking core
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 2.2, 16), hullMat);
  core.rotation.x = Math.PI / 2;
  root.add(core);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.18, 6.2, 12), darkTrimMat);
  spire.rotation.x = Math.PI / 2;
  root.add(spire);

  // Pulsing navigation beacons (amber + cyan)
  const beacons = [];
  const beaconPositions = [
    { pos: [0, 0, 3.15], col: 0xff9a44, phase: 0.0 },
    { pos: [0, 0, -3.15], col: 0x4de2ff, phase: 1.8 },
    { pos: [4.56, 0, 0], col: 0xff6b35, phase: 0.9 },
    { pos: [-4.56, 0, 0], col: 0x4de2ff, phase: 2.7 },
  ];
  for (const b of beaconPositions) {
    const mat = new THREE.MeshBasicMaterial({ color: b.col });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), mat);
    mesh.position.set(...b.pos);
    (Math.abs(b.pos[0]) > 1 ? ringGroup : root).add(mesh);
    beacons.push({ mesh, mat, baseColor: new THREE.Color(b.col), phase: b.phase });
  }

  function update(t) {
    ringGroup.rotation.z = t * 0.095;
    root.position.y = 4.2 + Math.sin(t * 0.25) * 0.14;
    for (const b of beacons) {
      const pulse = 0.35 + 1.85 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + b.phase), 6.0);
      b.mat.color.copy(b.baseColor).multiplyScalar(pulse);
    }
  }

  return { root, update };
}
