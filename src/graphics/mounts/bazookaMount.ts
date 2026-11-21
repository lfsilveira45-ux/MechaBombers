import * as THREE from 'three';
import {
  createMountMaterialSet,
  createLoftedHullGeom,
  createDetailedCannonAssembly,
  createSculptedBeastLeg,
  createSculptedSaddle,
} from './mountShared';

export function buildBazookaMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_bazooka';

  const mats = createMountMaterialSet({
    primaryColor: 0x76c81d,
    secondaryColor: 0x3f7d12,
    accentColor: 0x9333ea,
    eyeColor: 0xe879f9,
    energyColor: 0xff7b00,
    ivoryColor: 0xfefce8,
    goldColor: 0xd97706,
    eyeFrameColor: 0x4c1d95,
    primaryMetalness: 0.22,
    primaryRoughness: 0.17,
    secondaryMetalness: 0.28,
    secondaryRoughness: 0.22,
  });

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.24, 0.03);
  root.add(torso);

  const frogBodyGeom = createLoftedHullGeom(
    [
      { z: 0.22, y: 0.0, rx: 0.145, ry: 0.105 },
      { z: 0.08, y: 0.02, rx: 0.225, ry: 0.155 },
      { z: -0.06, y: 0.03, rx: 0.215, ry: 0.148 },
      { z: -0.17, y: 0.04, rx: 0.165, ry: 0.115 },
    ],
    24
  );
  torso.add(new THREE.Mesh(frogBodyGeom, mats.primary));

  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 22, 16),
    mats.ivory
  );
  belly.scale.set(0.96, 0.62, 1.08);
  belly.position.set(0, -0.056, -0.01);
  torso.add(belly);

  for (const s of [-1, 1]) {
    const flankStud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.044, 0.022, 14),
      mats.accent
    );
    flankStud.rotation.z = Math.PI / 2;
    flankStud.position.set(s * 0.205, 0.015, 0.045);
    torso.add(flankStud);
  }

  const saddle = createSculptedSaddle(0x9333ea, {
    scale: 0.90,
    archClearanceHeight: 0.036,
    stirrupSpreadX: 0.196,
    stirrupDropY: 0.128,
    stirrupForwardZ: -0.165,
  });
  saddle.position.set(0, 0.174, 0.065);
  torso.add(saddle);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.085, -0.14);
  torso.add(head);

  const upperSkull = new THREE.Mesh(
    new THREE.SphereGeometry(0.184, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.primary
  );
  upperSkull.scale.set(1.12, 0.78, 1.08);
  upperSkull.position.set(0, 0.005, -0.03);
  head.add(upperSkull);

  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.162, 18, 14),
    mats.darkSteel
  );
  mouthCavity.scale.set(1.04, 0.54, 0.96);
  mouthCavity.position.set(0, 0.0, -0.025);
  head.add(mouthCavity);

  const crownStud = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 12, 10),
    mats.accent
  );
  crownStud.scale.set(1.2, 0.6, 1.1);
  crownStud.position.set(0, 0.132, -0.045);
  head.add(crownStud);

  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(
      new THREE.SphereGeometry(0.011, 8, 8),
      mats.secondary
    );
    nostril.position.set(s * 0.038, 0.055, -0.195);
    head.add(nostril);

    const eyeSocket = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 18, 16),
      mats.primary
    );
    eyeSocket.position.set(s * 0.105, 0.132, -0.055);
    head.add(eyeSocket);

    const eyeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.012, 10, 20),
      mats.accent
    );
    eyeRing.position.set(s * 0.115, 0.138, -0.088);
    eyeRing.rotation.y = s * 0.35;
    head.add(eyeRing);

    const eyeDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 16, 14),
      mats.eyeGlow
    );
    eyeDome.scale.set(0.85, 1.05, 0.72);
    eyeDome.position.set(s * 0.116, 0.138, -0.095);
    eyeDome.rotation.y = s * 0.35;
    head.add(eyeDome);

    const pupil = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.052, 0.016),
      mats.eyeFrame
    );
    pupil.position.set(s * 0.128, 0.138, -0.122);
    pupil.rotation.y = s * 0.35;
    head.add(pupil);
  }

  const toothGeom = new THREE.ConeGeometry(0.007, 0.018, 4);
  for (let i = -3; i <= 3; i++) {
    const angle = (i / 3.5) * 1.05;
    const tooth = new THREE.Mesh(toothGeom, mats.ivory);
    tooth.rotation.x = Math.PI;
    tooth.position.set(Math.sin(angle) * 0.132, 0.002, -0.025 - Math.cos(angle) * 0.128);
    head.add(tooth);
  }

  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.005, 0.035);
  head.add(jaw);

  const jawUnder = new THREE.Mesh(
    new THREE.SphereGeometry(0.184, 22, 16, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
    mats.ivory
  );
  jawUnder.scale.set(1.08, 0.65, 1.06);
  jawUnder.position.set(0, 0.004, -0.065);
  jaw.add(jawUnder);

  const jawLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.174, 0.024, 10, 24, Math.PI),
    mats.primary
  );
  jawLip.rotation.x = Math.PI / 2;
  jawLip.rotation.z = Math.PI;
  jawLip.scale.set(1.08, 1.02, 1);
  jawLip.position.set(0, 0.003, -0.065);
  jaw.add(jawLip);

  for (let i = -2; i <= 2; i++) {
    const angle = (i / 2.8) * 0.90;
    const lTooth = new THREE.Mesh(toothGeom, mats.ivory);
    lTooth.position.set(Math.sin(angle) * 0.124, 0.006, -0.065 - Math.cos(angle) * 0.122);
    jaw.add(lTooth);
  }

  const internalCannon = createDetailedCannonAssembly({
    length: 0.24,
    baseRadius: 0.048,
    muzzleRadius: 0.062,
    bodyMat: mats.gold,
    ringMat: mats.chrome,
    darkMat: mats.graphite,
    glowMat: mats.energyGlow,
    rings: 2,
  });
  internalCannon.name = 'internalCannon';
  internalCannon.position.set(0, -0.015, 0.05);
  internalCannon.scale.setScalar(0.01);
  internalCannon.visible = false;
  head.add(internalCannon);

  for (const s of [-1, 1]) {
    const frontLeg = createSculptedBeastLeg({
      hipHeight: 0.185,
      sideSign: s,
      isFront: true,
      upperRadius: 0.048,
      lowerRadius: 0.038,
      toeCount: 3,
      footWidth: 0.132,
      footLength: 0.135,
      upperMat: mats.primary,
      lowerMat: mats.primary,
      shieldMat: mats.accent,
      jointDrumMat: mats.graphite,
      jointRingMat: mats.accent,
      clawMat: mats.ivory,
      soleMat: mats.ivory,
      upperTiltX: -0.16,
      lowerTiltX: 0.18,
    });
    frontLeg.name = s < 0 ? 'frontLeftLeg' : 'frontRightLeg';
    frontLeg.position.set(s * 0.225, 0.185, -0.105);
    frontLeg.rotation.z = -s * 0.15;
    root.add(frontLeg);
  }

  for (const s of [-1, 1]) {
    const hindLeg = createSculptedBeastLeg({
      hipHeight: 0.205,
      sideSign: s,
      isFront: false,
      upperRadius: 0.075,
      lowerRadius: 0.045,
      toeCount: 3,
      footWidth: 0.156,
      footLength: 0.165,
      upperMat: mats.primary,
      lowerMat: mats.primary,
      shieldMat: mats.secondary,
      jointDrumMat: mats.graphite,
      jointRingMat: mats.accent,
      clawMat: mats.ivory,
      soleMat: mats.ivory,
      upperTiltX: 0.36,
      lowerTiltX: -0.44,
    });
    hindLeg.name = s < 0 ? 'backLeftLeg' : 'backRightLeg';
    hindLeg.position.set(s * 0.245, 0.205, 0.125);
    hindLeg.rotation.z = -s * 0.16;
    root.add(hindLeg);
  }

  return root;
}
