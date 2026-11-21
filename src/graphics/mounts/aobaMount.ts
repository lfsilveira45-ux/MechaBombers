import * as THREE from 'three';
import {
  createMountMaterialSet,
  createBeveledPlateGeom,
  createSculptedBladeGeom,
  createLoftedHullGeom,
  createContinuousSplineTail,
  createJointHub,
  createSculptedBeastLeg,
  createSculptedSaddle,
} from './mountShared';

export function buildAobaMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_aoba';

  const mats = createMountMaterialSet({
    primaryColor: 0xf8fafc,
    secondaryColor: 0x0284c7,
    accentColor: 0x38bdf8,
    eyeColor: 0x22d3ee,
    energyColor: 0xf97316,
    eyeFrameColor: 0x0c2442,
    primaryMetalness: 0.28,
    primaryRoughness: 0.17,
    secondaryMetalness: 0.52,
    secondaryRoughness: 0.18,
  });

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.30, 0.02);
  root.add(torso);

  const hullGeom = createLoftedHullGeom(
    [
      { z: 0.16, y: 0.01, rx: 0.068, ry: 0.065 },
      { z: 0.08, y: 0.015, rx: 0.098, ry: 0.092 },
      { z: -0.02, y: 0.015, rx: 0.108, ry: 0.102 },
      { z: -0.12, y: 0.025, rx: 0.092, ry: 0.088 },
      { z: -0.17, y: 0.04, rx: 0.062, ry: 0.058 },
    ],
    20
  );
  torso.add(new THREE.Mesh(hullGeom, mats.primary));

  const harnessPlate = createBeveledPlateGeom(
    [[-0.085, 0.11], [0.085, 0.11], [0.105, -0.04], [0, -0.14], [-0.105, -0.04]],
    0.026,
    0.007
  );
  const dorsalShell = new THREE.Mesh(harnessPlate, mats.secondary);
  dorsalShell.rotation.x = -Math.PI / 2 + 0.14;
  dorsalShell.position.set(0, 0.098, 0.0);
  torso.add(dorsalShell);

  const sternum = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.055, 0.09], [0.055, 0.09], [0.035, -0.10], [-0.035, -0.10]],
      0.028,
      0.006
    ),
    mats.secondary
  );
  sternum.position.set(0, -0.035, -0.11);
  sternum.rotation.x = 0.65;
  torso.add(sternum);

  for (const s of [-1, 1]) {
    const flankPanel = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.09, 0.045], [0.09, 0.035], [0.075, -0.045], [-0.085, -0.035]],
        0.022,
        0.005
      ),
      mats.secondary
    );
    flankPanel.rotation.y = s * (Math.PI / 2 - 0.14);
    flankPanel.position.set(s * 0.098, 0.015, 0.0);
    torso.add(flankPanel);

    const hipCore = createJointHub(0.038, 0.032, mats.graphite, mats.chrome, mats.energyGlow);
    hipCore.position.set(s * 0.102, -0.015, 0.07);
    torso.add(hipCore);
  }

  const saddle = createSculptedSaddle(0x0284c7, {
    scale: 0.90,
    stirrupSpreadX: 0.172,
    stirrupDropY: 0.128,
    stirrupForwardZ: -0.165,
  });
  saddle.position.set(0, 0.114, 0.025);
  torso.add(saddle);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.055, -0.135);
  torso.add(neck);

  for (let i = 0; i < 3; i++) {
    const segY = i * 0.052;
    const segZ = -i * 0.038;
    const pitch = 0.58 - i * 0.12;

    const jointRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.052, 0.034, 16),
      mats.graphite
    );
    jointRing.position.set(0, segY, segZ);
    jointRing.rotation.x = pitch;
    neck.add(jointRing);

    const neckArmor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056 - i * 0.003, 0.062 - i * 0.003, 0.044, 16),
      mats.primary
    );
    neckArmor.scale.set(0.86, 1, 1.08);
    neckArmor.position.set(0, segY + 0.015, segZ - 0.01);
    neckArmor.rotation.x = pitch;
    neck.add(neckArmor);

    const collarFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.092, 0.022, 0.046),
      mats.secondary
    );
    collarFin.position.set(0, segY + 0.022, segZ + 0.005);
    collarFin.rotation.x = pitch;
    neck.add(collarFin);
  }

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.175, -0.108);
  neck.add(head);

  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.055, y: 0.015, rx: 0.072, ry: 0.068 },
      { z: -0.025, y: 0.022, rx: 0.076, ry: 0.066 },
      { z: -0.095, y: 0.016, rx: 0.056, ry: 0.048 },
      { z: -0.175, y: 0.008, rx: 0.038, ry: 0.032 },
      { z: -0.215, y: 0.002, rx: 0.024, ry: 0.020 },
    ],
    18
  );
  head.add(new THREE.Mesh(skullGeom, mats.primary));

  const helmetCap = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.055, 0.07], [0.055, 0.07], [0.038, -0.09], [0, -0.135], [-0.038, -0.09]],
      0.032,
      0.007
    ),
    mats.secondary
  );
  helmetCap.rotation.x = -Math.PI / 2 + 0.08;
  helmetCap.position.set(0, 0.062, -0.058);
  head.add(helmetCap);

  const crestGeom = createSculptedBladeGeom(0.052, 0.155, 0.016, 0.26);
  const toothGeom = new THREE.ConeGeometry(0.007, 0.022, 4);

  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(crestGeom, mats.secondary);
    fin.position.set(s * 0.042, 0.068, 0.015);
    fin.rotation.set(-1.14, s * 0.24, -s * 0.18);
    head.add(fin);

    const trimFin = new THREE.Mesh(
      createSculptedBladeGeom(0.032, 0.095, 0.012, 0.18),
      mats.primary
    );
    trimFin.position.set(s * 0.058, 0.038, 0.022);
    trimFin.rotation.set(-1.35, s * 0.35, -s * 0.25);
    head.add(trimFin);

    const ear = createJointHub(0.026, 0.022, mats.graphite, mats.secondary, mats.energyGlow);
    ear.position.set(s * 0.068, 0.012, 0.028);
    head.add(ear);

    const eyeSocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.036, 0.068),
      mats.eyeFrame
    );
    eyeSocket.position.set(s * 0.060, 0.026, -0.052);
    eyeSocket.rotation.set(0.08, s * 0.24, -s * 0.12);
    head.add(eyeSocket);

    const eyeGlow = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.028, 0.014], [0.026, 0.008], [0.018, -0.014], [-0.022, -0.010]],
        0.014,
        0.003
      ),
      mats.eyeGlow
    );
    eyeGlow.rotation.y = s * (Math.PI / 2 - 0.24);
    eyeGlow.position.set(s * 0.067, 0.026, -0.052);
    head.add(eyeGlow);
  }

  const mouthInterior = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.026, 0.13),
    mats.darkSteel
  );
  mouthInterior.position.set(0, -0.018, -0.115);
  head.add(mouthInterior);

  for (let t = 0; t < 4; t++) {
    const tz = -0.075 - t * 0.032;
    const tx = 0.034 - t * 0.005;
    for (const s of [-1, 1]) {
      const tooth = new THREE.Mesh(toothGeom, mats.ivory);
      tooth.rotation.x = Math.PI;
      tooth.position.set(s * tx, -0.022, tz);
      head.add(tooth);
    }
  }

  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.025, -0.02);
  head.add(jaw);

  const lowerJawGeom = createLoftedHullGeom(
    [
      { z: 0.01, y: -0.012, rx: 0.056, ry: 0.024 },
      { z: -0.075, y: -0.014, rx: 0.044, ry: 0.020 },
      { z: -0.155, y: -0.010, rx: 0.026, ry: 0.015 },
      { z: -0.185, y: -0.006, rx: 0.016, ry: 0.012 },
    ],
    14
  );
  jaw.add(new THREE.Mesh(lowerJawGeom, mats.primary));

  const chinGuard = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.018, 0.065),
    mats.secondary
  );
  chinGuard.position.set(0, -0.020, -0.135);
  jaw.add(chinGuard);

  for (let t = 0; t < 3; t++) {
    const tz = -0.055 - t * 0.032;
    const tx = 0.028 - t * 0.004;
    for (const s of [-1, 1]) {
      const lTooth = new THREE.Mesh(toothGeom, mats.ivory);
      lTooth.position.set(s * tx, 0.004, tz);
      jaw.add(lTooth);
    }
  }

  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = s < 0 ? 'leftArm' : 'rightArm';
    arm.position.set(s * 0.106, -0.004, -0.088);
    torso.add(arm);

    arm.add(createJointHub(0.032, 0.030, mats.graphite, mats.secondary, mats.energyGlow));

    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.030, 12, 10),
      mats.primary
    );
    shoulderCap.scale.set(0.85, 1.0, 1.05);
    shoulderCap.position.set(s * 0.008, 0.005, 0);
    arm.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.017, 0.068, 12),
      mats.primary
    );
    upperArm.position.set(0, -0.032, -0.012);
    upperArm.rotation.x = 0.28;
    arm.add(upperArm);

    const elbowHub = createJointHub(0.022, 0.024, mats.graphite, mats.chrome);
    elbowHub.position.set(0, -0.058, -0.026);
    arm.add(elbowHub);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.019, 0.075, 12),
      mats.secondary
    );
    forearm.position.set(0, -0.066, -0.058);
    forearm.rotation.x = -1.02;
    arm.add(forearm);

    const wristPalm = new THREE.Mesh(
      new THREE.SphereGeometry(0.020, 10, 8),
      mats.primary
    );
    wristPalm.scale.set(1.0, 0.72, 1.25);
    wristPalm.position.set(0, -0.074, -0.090);
    arm.add(wristPalm);

    for (let c = -1; c <= 1; c++) {
      const finger = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.005, 0.024, 8),
        mats.secondary
      );
      finger.rotation.x = -Math.PI * 0.62;
      finger.rotation.z = -c * 0.22;
      finger.position.set(c * 0.012, -0.078, -0.104);
      arm.add(finger);

      const claw = new THREE.Mesh(
        new THREE.ConeGeometry(0.0065, 0.032, 8),
        mats.darkSteel
      );
      claw.rotation.x = -Math.PI * 0.74;
      claw.rotation.z = -c * 0.22;
      claw.position.set(c * 0.016, -0.088, -0.120);
      arm.add(claw);
    }
  }

  for (const s of [-1, 1]) {
    const leg = createSculptedBeastLeg({
      hipHeight: 0.265,
      sideSign: s,
      isFront: false,
      upperRadius: 0.072,
      lowerRadius: 0.033,
      toeCount: 3,
      footWidth: 0.142,
      footLength: 0.168,
      upperMat: mats.primary,
      lowerMat: mats.secondary,
      shieldMat: mats.secondary,
      jointDrumMat: mats.graphite,
      jointRingMat: mats.chrome,
      jointCoreMat: mats.energyGlow,
      clawMat: mats.ivory,
      soleMat: mats.tread,
      upperTiltX: 0.34,
      lowerTiltX: -0.44,
    });
    leg.name = s < 0 ? 'leftLeg' : 'rightLeg';
    leg.position.set(s * 0.136, 0.265, 0.045);
    root.add(leg);
  }

  const tail = createContinuousSplineTail({
    points: [
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, 0.01, 0.10),
      new THREE.Vector3(0, 0.06, 0.19),
      new THREE.Vector3(0, 0.14, 0.25),
      new THREE.Vector3(0, 0.22, 0.28),
    ],
    baseRadius: 0.046,
    tipRadius: 0.012,
    ringCount: 7,
    coreMat: mats.graphite,
    ringMatA: mats.secondary,
    ringMatB: mats.primary,
    glowBandMat: mats.eyeGlow,
  });
  tail.name = 'tail';
  tail.position.set(0, 0.30, 0.14);
  root.add(tail);

  const tailTipBlade = new THREE.Mesh(
    createSculptedBladeGeom(0.042, 0.095, 0.014, 0.2),
    mats.secondary
  );
  tailTipBlade.position.set(0, 0.205, 0.275);
  tailTipBlade.rotation.x = -0.35;
  tail.add(tailTipBlade);

  return root;
}
