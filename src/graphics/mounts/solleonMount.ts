import * as THREE from 'three';
import {
  createMountMaterialSet,
  createLoftedHullGeom,
  createBeveledPlateGeom,
  createSculptedBladeGeom,
  createContinuousSplineTail,
  createSculptedBeastLeg,
  createSculptedSaddle,
} from './mountShared';

export function buildSolleonMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_solleon';

  const mats = createMountMaterialSet({
    primaryColor: 0xf8fafc,
    secondaryColor: 0xf59e0b,
    accentColor: 0xfde047,
    eyeColor: 0xff7b00,
    energyColor: 0xf59e0b,
    goldColor: 0xfbbf24,
    eyeFrameColor: 0x451a03,
    primaryMetalness: 0.28,
    primaryRoughness: 0.17,
    secondaryMetalness: 0.88,
    secondaryRoughness: 0.15,
  });

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.27, 0.02);
  root.add(torso);

  const felineHull = createLoftedHullGeom(
    [
      { z: 0.19, y: 0.015, rx: 0.105, ry: 0.095 },
      { z: 0.08, y: 0.008, rx: 0.095, ry: 0.088 },
      { z: -0.04, y: 0.015, rx: 0.132, ry: 0.118 },
      { z: -0.15, y: 0.025, rx: 0.138, ry: 0.122 },
      { z: -0.22, y: 0.035, rx: 0.092, ry: 0.085 },
    ],
    22
  );
  torso.add(new THREE.Mesh(felineHull, mats.primary));

  const bellyFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.092, 0.24, 14),
    mats.graphite
  );
  bellyFrame.rotation.x = Math.PI / 2;
  bellyFrame.position.set(0, -0.035, 0.03);
  torso.add(bellyFrame);

  const dorsalTrim = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.036, 0.13], [0.036, 0.13], [0.030, -0.13], [-0.030, -0.13]],
      0.022,
      0.005
    ),
    mats.gold
  );
  dorsalTrim.rotation.x = -Math.PI / 2;
  dorsalTrim.position.set(0, 0.108, 0.03);
  torso.add(dorsalTrim);

  const breastCrest = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.056, 0),
    mats.gold
  );
  breastCrest.scale.set(1.2, 1.15, 0.5);
  breastCrest.position.set(0, 0.005, -0.22);
  torso.add(breastCrest);

  const saddle = createSculptedSaddle(0xf59e0b, {
    scale: 0.90,
    stirrupSpreadX: 0.176,
    stirrupDropY: 0.128,
    stirrupForwardZ: -0.165,
  });
  saddle.position.set(0, 0.122, 0.078);
  torso.add(saddle);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.12, -0.215);
  torso.add(head);

  const mane = new THREE.Group();
  mane.name = 'mane';
  mane.position.set(0, 0.005, 0.03);
  head.add(mane);

  const rearBladeGeom = createSculptedBladeGeom(0.085, 0.215, 0.028, 0.08);
  for (let i = 0; i < 12; i++) {
    const theta = (i / 12) * Math.PI * 2;
    const blade = new THREE.Mesh(rearBladeGeom, mats.gold);
    blade.position.set(Math.sin(theta) * 0.082, Math.cos(theta) * 0.082, 0.035);
    blade.rotation.z = -theta;
    blade.rotation.x = -0.44;
    mane.add(blade);
  }

  const midBladeGeom = createSculptedBladeGeom(0.068, 0.165, 0.022, 0.06);
  for (let i = 0; i < 10; i++) {
    const theta = ((i + 0.5) / 10) * Math.PI * 2;
    const blade = new THREE.Mesh(midBladeGeom, mats.accent);
    blade.position.set(Math.sin(theta) * 0.072, Math.cos(theta) * 0.072, 0.008);
    blade.rotation.z = -theta;
    blade.rotation.x = -0.28;
    mane.add(blade);
  }

  const frontBladeGeom = createSculptedBladeGeom(0.048, 0.115, 0.018, 0.04);
  for (let i = 0; i < 8; i++) {
    const theta = (i / 8) * Math.PI * 2;
    const blade = new THREE.Mesh(frontBladeGeom, mats.gold);
    blade.position.set(Math.sin(theta) * 0.068, Math.cos(theta) * 0.068, -0.015);
    blade.rotation.z = -theta;
    blade.rotation.x = -0.14;
    mane.add(blade);
  }

  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.04, y: 0.01, rx: 0.095, ry: 0.088 },
      { z: -0.035, y: 0.008, rx: 0.092, ry: 0.084 },
      { z: -0.10, y: -0.014, rx: 0.056, ry: 0.046 },
      { z: -0.145, y: -0.020, rx: 0.042, ry: 0.034 },
    ],
    18
  );
  head.add(new THREE.Mesh(skullGeom, mats.primary));

  const diadem = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.036, 0.04], [0.036, 0.04], [0.022, -0.045], [-0.022, -0.045]],
      0.018,
      0.004
    ),
    mats.gold
  );
  diadem.rotation.x = -Math.PI / 2 + 0.35;
  diadem.position.set(0, 0.065, -0.062);
  head.add(diadem);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.02, 0.022, 4),
    mats.graphite
  );
  nose.rotation.x = -Math.PI / 2;
  nose.rotation.z = Math.PI / 4;
  nose.position.set(0, -0.006, -0.148);
  head.add(nose);

  const mouthInterior = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.018, 0.065),
    mats.darkSteel
  );
  mouthInterior.position.set(0, -0.026, -0.088);
  head.add(mouthInterior);

  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.032, -0.052);
  head.add(jaw);

  const lowerChin = new THREE.Mesh(
    new THREE.BoxGeometry(0.062, 0.024, 0.072),
    mats.gold
  );
  lowerChin.position.set(0, -0.016, -0.044);
  jaw.add(lowerChin);

  const fangGeom = new THREE.ConeGeometry(0.007, 0.020, 4);
  for (const s of [-1, 1]) {
    const upperFang = new THREE.Mesh(fangGeom, mats.ivory);
    upperFang.rotation.x = Math.PI;
    upperFang.position.set(s * 0.024, -0.034, -0.118);
    head.add(upperFang);

    const lowerFang = new THREE.Mesh(fangGeom, mats.ivory);
    lowerFang.position.set(s * 0.020, -0.002, -0.066);
    jaw.add(lowerFang);
  }

  for (const s of [-1, 1]) {
    const cheekGuard = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.036, 0.022], [0.032, 0.015], [0.022, -0.020], [-0.032, -0.014]],
        0.016,
        0.004
      ),
      mats.primary
    );
    cheekGuard.rotation.y = s * (Math.PI / 2 - 0.32);
    cheekGuard.position.set(s * 0.072, -0.020, -0.048);
    head.add(cheekGuard);

    const ear = new THREE.Mesh(
      new THREE.ConeGeometry(0.026, 0.045, 8),
      mats.primary
    );
    ear.position.set(s * 0.068, 0.092, -0.012);
    ear.rotation.z = -s * 0.28;
    head.add(ear);

    const eyeFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.028, 0.036),
      mats.eyeFrame
    );
    eyeFrame.position.set(s * 0.050, 0.022, -0.088);
    eyeFrame.rotation.set(0, s * 0.28, s * 0.14);
    head.add(eyeFrame);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 14, 10),
      mats.eyeGlow
    );
    eye.scale.set(1.05, 0.68, 0.65);
    eye.position.set(s * 0.054, 0.022, -0.096);
    eye.rotation.set(0, s * 0.28, s * 0.14);
    head.add(eye);
  }

  const legSpecs = [
    { name: 'frontLeftLeg', x: -0.168, z: -0.105, isFront: true },
    { name: 'frontRightLeg', x: 0.168, z: -0.105, isFront: true },
    { name: 'backLeftLeg', x: -0.158, z: 0.145, isFront: false },
    { name: 'backRightLeg', x: 0.158, z: 0.145, isFront: false },
  ];

  for (const spec of legSpecs) {
    const s = Math.sign(spec.x);
    const leg = createSculptedBeastLeg({
      hipHeight: 0.23,
      sideSign: s,
      isFront: spec.isFront,
      upperRadius: spec.isFront ? 0.054 : 0.060,
      lowerRadius: 0.038,
      toeCount: 4,
      footWidth: spec.isFront ? 0.138 : 0.132,
      footLength: 0.142,
      upperMat: mats.primary,
      lowerMat: mats.gold,
      shieldMat: mats.gold,
      jointDrumMat: mats.graphite,
      jointRingMat: mats.gold,
      jointCoreMat: mats.energyGlow,
      clawMat: mats.gold,
      soleMat: mats.tread,
      upperTiltX: spec.isFront ? -0.10 : 0.30,
      lowerTiltX: spec.isFront ? 0.12 : -0.32,
    });
    leg.name = spec.name;
    leg.position.set(spec.x, 0.23, spec.z);
    root.add(leg);
  }

  const tail = createContinuousSplineTail({
    points: [
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, -0.03, 0.10),
      new THREE.Vector3(0, 0.03, 0.18),
      new THREE.Vector3(0, 0.15, 0.21),
      new THREE.Vector3(0, 0.23, 0.19),
    ],
    baseRadius: 0.026,
    tipRadius: 0.012,
    ringCount: 6,
    coreMat: mats.graphite,
    ringMatA: mats.primary,
    ringMatB: mats.gold,
  });
  tail.name = 'tail';
  tail.position.set(0, 0.27, 0.17);
  root.add(tail);

  const tuftGroup = new THREE.Group();
  tuftGroup.position.set(0, 0.23, 0.19);
  tail.add(tuftGroup);

  const tuftGeom = createSculptedBladeGeom(0.044, 0.115, 0.016, 0.14);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(tuftGeom, b % 2 === 0 ? mats.gold : mats.accent);
    blade.rotation.z = (b - 1.5) * 0.26;
    blade.rotation.x = -0.25;
    tuftGroup.add(blade);
  }

  return root;
}
