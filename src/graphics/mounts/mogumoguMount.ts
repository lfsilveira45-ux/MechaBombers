import * as THREE from 'three';
import {
  createMountMaterialSet,
  createLoftedHullGeom,
  createBeveledPlateGeom,
  createHelicalDrillGeometry,
  createJointHub,
  createClawedFoot,
  createTankTreadAssembly,
  createSculptedSaddle,
} from './mountShared';

export function buildMogumoguMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_mogumogu';

  const mats = createMountMaterialSet({
    primaryColor: 0xf97316,
    secondaryColor: 0x334155,
    accentColor: 0xfef3c7,
    eyeColor: 0xff7b00,
    energyColor: 0xf59e0b,
    ivoryColor: 0xe2e8f0,
    eyeFrameColor: 0x111827,
    primaryMetalness: 0.36,
    primaryRoughness: 0.18,
    secondaryMetalness: 0.62,
    secondaryRoughness: 0.25,
  });

  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  chassis.position.set(0, 0.22, 0.02);
  root.add(chassis);

  const lowerTub = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.21, y: -0.02, rx: 0.145, ry: 0.075 },
        { z: 0.02, y: -0.02, rx: 0.165, ry: 0.088 },
        { z: -0.15, y: -0.015, rx: 0.145, ry: 0.082 },
      ],
      18
    ),
    mats.graphite
  );
  chassis.add(lowerTub);

  const upperFairing = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.21, y: 0.04, rx: 0.142, ry: 0.095 },
        { z: 0.06, y: 0.065, rx: 0.182, ry: 0.118 },
        { z: -0.08, y: 0.055, rx: 0.168, ry: 0.105 },
        { z: -0.19, y: 0.025, rx: 0.142, ry: 0.092 },
      ],
      20
    ),
    mats.primary
  );
  chassis.add(upperFairing);

  for (const s of [-1, 1]) {
    const sideShield = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.105, 0.045], [0.105, 0.055], [0.09, -0.045], [-0.095, -0.04]],
        0.028,
        0.007
      ),
      mats.ivory
    );
    sideShield.rotation.y = s * (Math.PI / 2 - 0.12);
    sideShield.rotation.x = 0.08;
    sideShield.position.set(s * 0.165, 0.045, 0.015);
    chassis.add(sideShield);

    const hatch = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.048, 0.024], [0.048, 0.024], [0.042, -0.024], [-0.042, -0.024]],
        0.012,
        0.003
      ),
      mats.secondary
    );
    hatch.rotation.y = s * (Math.PI / 2 - 0.12);
    hatch.position.set(s * 0.178, 0.048, 0.028);
    chassis.add(hatch);

    const earFin = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.024, 0], [0.024, 0], [0.006, 0.058], [-0.018, 0.052]],
        0.016,
        0.004
      ),
      mats.primary
    );
    earFin.position.set(s * 0.094, 0.132, -0.092);
    earFin.rotation.set(0.26, s * 0.35, -s * 0.38);
    chassis.add(earFin);
  }

  for (const s of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(s * 0.145, 0.072, 0.185);
    chassis.add(pod);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.054, 0.105, 16),
      mats.graphite
    );
    barrel.rotation.x = Math.PI / 2;
    pod.add(barrel);

    const orangeCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.050, 0.011, 8, 18),
      mats.primary
    );
    orangeCollar.position.z = -0.01;
    pod.add(orangeCollar);

    const burnerGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 14, 12),
      mats.energyGlow
    );
    burnerGlow.scale.set(1, 1, 0.55);
    burnerGlow.position.z = 0.052;
    pod.add(burnerGlow);
  }

  const ventGrille = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.022, 0.09),
    mats.graphite
  );
  ventGrille.position.set(0, 0.150, 0.145);
  chassis.add(ventGrille);

  for (let l = -1; l <= 1; l++) {
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(0.135, 0.010, 0.013),
      mats.ivory
    );
    louver.position.set(0, 0.162, 0.145 + l * 0.025);
    chassis.add(louver);
  }

  const saddle = createSculptedSaddle(0xf97316, {
    scale: 0.90,
    stirrupSpreadX: 0.180,
    stirrupDropY: 0.128,
    stirrupForwardZ: -0.165,
  });
  saddle.position.set(0, 0.178, 0.015);
  chassis.add(saddle);

  for (const s of [-1, 1]) {
    const goggleHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.036, 14),
      mats.eyeFrame
    );
    goggleHousing.rotation.z = Math.PI / 2;
    goggleHousing.rotation.y = s * 0.42;
    goggleHousing.position.set(s * 0.125, 0.068, -0.158);
    chassis.add(goggleHousing);

    const eyeLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 14, 12),
      mats.eyeGlow
    );
    eyeLens.scale.set(0.65, 0.9, 1.0);
    eyeLens.position.set(s * 0.135, 0.068, -0.164);
    chassis.add(eyeLens);
  }

  const drillCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.158, 0.058, 24),
    mats.darkSteel
  );
  drillCollar.rotation.x = Math.PI / 2;
  drillCollar.position.set(0, 0.016, -0.21);
  chassis.add(drillCollar);

  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.152, 0.016, 10, 26),
    mats.primary
  );
  collarRing.position.set(0, 0.016, -0.232);
  chassis.add(collarRing);

  const collarGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.144, 0.009, 8, 26),
    mats.energyGlow
  );
  collarGlowRing.position.set(0, 0.016, -0.222);
  chassis.add(collarGlowRing);

  const drill = new THREE.Group();
  drill.name = 'drill';
  drill.position.set(0, 0.016, -0.232);
  chassis.add(drill);

  const helicalCone = new THREE.Mesh(
    createHelicalDrillGeometry(0.144, 0.35, 4.5, 42, 42),
    mats.chrome
  );
  drill.add(helicalCone);

  const drillFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.146, 0.028, 22),
    mats.darkSteel
  );
  drillFlange.rotation.x = Math.PI / 2;
  drillFlange.position.z = -0.012;
  drill.add(drillFlange);

  for (const s of [-1, 1]) {
    const tread = createTankTreadAssembly({
      length: 0.45,
      height: 0.17,
      width: 0.098,
      wheelCount: 3,
      treadMat: mats.tread,
      armorMat: mats.primary,
      darkMat: mats.graphite,
      wheelRingMat: mats.primary,
      wheelGlowMat: mats.energyGlow,
      sideSign: s,
    });
    tread.name = s < 0 ? 'leftTread' : 'rightTread';
    tread.position.set(s * 0.205, 0, 0.02);
    root.add(tread);
  }

  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = s < 0 ? 'leftArm' : 'rightArm';
    arm.position.set(s * 0.185, -0.035, -0.175);
    chassis.add(arm);

    arm.add(createJointHub(0.036, 0.036, mats.graphite, mats.primary, mats.energyGlow));

    const shoulderArmor = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 12),
      mats.primary
    );
    shoulderArmor.scale.set(0.85, 1.1, 1.05);
    shoulderArmor.position.set(s * 0.012, -0.015, 0);
    arm.add(shoulderArmor);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.048, 0.125, 14),
      mats.ivory
    );
    forearm.rotation.x = Math.PI * 0.22;
    forearm.position.set(s * 0.018, -0.072, -0.042);
    arm.add(forearm);

    const wristCuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.011, 8, 16),
      mats.primary
    );
    wristCuff.rotation.x = Math.PI / 2;
    wristCuff.position.set(s * 0.022, -0.132, -0.072);
    arm.add(wristCuff);

    const paw = createClawedFoot({
      toeCount: 3,
      width: 0.128,
      length: 0.135,
      armorMat: mats.ivory,
      clawMat: mats.chrome,
      soleMat: mats.graphite,
    });
    paw.position.set(s * 0.024, -0.180, -0.095);
    arm.add(paw);
  }

  return root;
}
