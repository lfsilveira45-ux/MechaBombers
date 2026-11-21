import * as THREE from 'three';
import {
  createMountMaterialSet,
  createLoftedHullGeom,
  createBeveledPlateGeom,
  createContinuousSplineTail,
  createSculptedBeastLeg,
  createSculptedSaddle,
} from './mountShared';

export function buildUmbraMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_umbra';

  const mats = createMountMaterialSet({
    primaryColor: 0x131622,
    secondaryColor: 0x262d3d,
    accentColor: 0x7e22ce,
    eyeColor: 0xe879f9,
    energyColor: 0xd946ef,
    ivoryColor: 0xcbd5e1,
    eyeFrameColor: 0x05050b,
    primaryMetalness: 0.45,
    primaryRoughness: 0.25,
    secondaryMetalness: 0.65,
    secondaryRoughness: 0.30,
    clearcoat: 0.72,
  });

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.25, 0.02);
  root.add(torso);

  const pantherHull = createLoftedHullGeom(
    [
      { z: 0.19, y: 0.02, rx: 0.088, ry: 0.078 },
      { z: 0.08, y: 0.015, rx: 0.072, ry: 0.068 },
      { z: -0.05, y: 0.012, rx: 0.098, ry: 0.092 },
      { z: -0.15, y: 0.018, rx: 0.102, ry: 0.094 },
      { z: -0.21, y: 0.025, rx: 0.068, ry: 0.062 },
    ],
    22
  );
  torso.add(new THREE.Mesh(pantherHull, mats.primary));

  const dorsalSpine = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.024, 0.13], [0.024, 0.13], [0.020, -0.13], [-0.020, -0.13]],
      0.018,
      0.004
    ),
    mats.accent
  );
  dorsalSpine.rotation.x = -Math.PI / 2;
  dorsalSpine.position.set(0, 0.092, 0.02);
  torso.add(dorsalSpine);

  for (const s of [-1, 1]) {
    const sidePlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.075, 0.032], [0.075, 0.028], [0.065, -0.030], [-0.070, -0.026]],
        0.016,
        0.004
      ),
      mats.secondary
    );
    sidePlate.rotation.y = s * (Math.PI / 2 - 0.12);
    sidePlate.position.set(s * 0.094, 0.018, -0.07);
    torso.add(sidePlate);

    const energySlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.012, 0.115),
      mats.energyGlow
    );
    energySlit.position.set(s * 0.098, 0.022, -0.07);
    energySlit.rotation.y = s * 0.12;
    torso.add(energySlit);
  }

  const saddle = createSculptedSaddle(0xa855f7, {
    scale: 0.88,
    stirrupSpreadX: 0.170,
    stirrupDropY: 0.128,
    stirrupForwardZ: -0.165,
  });
  saddle.position.set(0, 0.104, 0.025);
  torso.add(saddle);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.045, -0.185);
  torso.add(neck);

  for (let i = 0; i < 2; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052 - i * 0.004, 0.062 - i * 0.004, 0.048, 14),
      i === 0 ? mats.primary : mats.secondary
    );
    seg.position.set(0, i * 0.025, -i * 0.032);
    seg.rotation.x = 0.88;
    neck.add(seg);

    const collarTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.055 - i * 0.004, 0.008, 8, 16),
      mats.accent
    );
    collarTrim.position.set(0, i * 0.025, -i * 0.032);
    collarTrim.rotation.x = -0.35;
    neck.add(collarTrim);
  }

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.055, -0.068);
  neck.add(head);

  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.045, y: 0.006, rx: 0.076, ry: 0.068 },
      { z: -0.025, y: 0.004, rx: 0.078, ry: 0.066 },
      { z: -0.085, y: -0.012, rx: 0.048, ry: 0.040 },
      { z: -0.122, y: -0.018, rx: 0.034, ry: 0.028 },
    ],
    18
  );
  head.add(new THREE.Mesh(skullGeom, mats.primary));

  const browMask = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.056, 0.036], [0.056, 0.036], [0.038, -0.038], [-0.038, -0.038]],
      0.018,
      0.004
    ),
    mats.accent
  );
  browMask.rotation.x = -Math.PI / 2 + 0.30;
  browMask.position.set(0, 0.054, -0.038);
  head.add(browMask);

  const lowerJaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.054, 0.018, 0.068),
    mats.secondary
  );
  lowerJaw.position.set(0, -0.042, -0.08);
  head.add(lowerJaw);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.ConeGeometry(0.026, 0.076, 4),
      mats.primary
    );
    ear.position.set(s * 0.056, 0.082, 0.008);
    ear.rotation.set(-0.22, s * 0.22, -s * 0.34);
    head.add(ear);

    const earInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.013, 0.050, 4),
      mats.energyGlow
    );
    earInner.position.set(s * 0.056, 0.08, -0.004);
    earInner.rotation.set(-0.22, s * 0.22, -s * 0.34);
    head.add(earInner);

    const eye = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.018, 0.010], [0.018, 0.005], [0.012, -0.008], [-0.014, -0.006]],
        0.012,
        0.002
      ),
      mats.eyeGlow
    );
    eye.position.set(s * 0.048, 0.016, -0.076);
    eye.rotation.set(0, s * 0.42, s * 0.18);
    head.add(eye);

    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(0.006, 0.022, 6),
      mats.ivory
    );
    fang.rotation.x = Math.PI;
    fang.position.set(s * 0.020, -0.040, -0.106);
    head.add(fang);
  }

  const legSpecs = [
    { name: 'frontLeftLeg', x: -0.140, z: -0.105, isFront: true },
    { name: 'frontRightLeg', x: 0.140, z: -0.105, isFront: true },
    { name: 'backLeftLeg', x: -0.140, z: 0.14, isFront: false },
    { name: 'backRightLeg', x: 0.140, z: 0.14, isFront: false },
  ];

  for (const spec of legSpecs) {
    const s = Math.sign(spec.x);
    const leg = createSculptedBeastLeg({
      hipHeight: 0.225,
      sideSign: s,
      isFront: spec.isFront,
      upperRadius: spec.isFront ? 0.043 : 0.049,
      lowerRadius: 0.026,
      toeCount: 3,
      footWidth: 0.120,
      footLength: 0.136,
      upperMat: mats.primary,
      lowerMat: mats.secondary,
      shieldMat: mats.accent,
      jointDrumMat: mats.graphite,
      jointRingMat: mats.accent,
      jointCoreMat: mats.energyGlow,
      clawMat: mats.ivory,
      soleMat: mats.tread,
      upperTiltX: spec.isFront ? -0.12 : 0.34,
      lowerTiltX: spec.isFront ? 0.14 : -0.36,
    });
    leg.name = spec.name;
    leg.position.set(spec.x, 0.225, spec.z);
    root.add(leg);
  }

  const tail = createContinuousSplineTail({
    points: [
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, -0.01, 0.10),
      new THREE.Vector3(0, 0.06, 0.18),
      new THREE.Vector3(0, 0.18, 0.20),
      new THREE.Vector3(0, 0.27, 0.15),
      new THREE.Vector3(0, 0.29, 0.07),
    ],
    baseRadius: 0.025,
    tipRadius: 0.013,
    ringCount: 7,
    coreMat: mats.primary,
    ringMatA: mats.accent,
    ringMatB: mats.secondary,
    glowBandMat: mats.energyGlow,
  });
  tail.name = 'tail';
  tail.position.set(0, 0.255, 0.165);
  root.add(tail);

  const tailTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 10),
    mats.energyGlow
  );
  tailTip.scale.set(0.85, 0.85, 1.5);
  tailTip.position.set(0, 0.29, 0.067);
  tailTip.rotation.x = 0.25;
  tail.add(tailTip);

  return root;
}
