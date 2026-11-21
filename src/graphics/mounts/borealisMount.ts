import * as THREE from 'three';
import {
  createMountMaterialSet,
  createLoftedHullGeom,
  createBeveledPlateGeom,
  createFacetedCrystalGeom,
  createContinuousSplineTail,
  createJointHub,
  createSculptedBeastLeg,
  createSculptedSaddle,
  getCrystalNormalTex,
} from './mountShared';

export function buildBorealisMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_borealis';

  const mats = createMountMaterialSet({
    primaryColor: 0xf1f5f9,
    secondaryColor: 0x0284c7,
    accentColor: 0x38bdf8,
    eyeColor: 0x22d3ee,
    energyColor: 0x67e8f9,
    eyeFrameColor: 0x082f49,
    primaryMetalness: 0.30,
    primaryRoughness: 0.15,
    secondaryMetalness: 0.52,
    secondaryRoughness: 0.17,
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.90,
    normalMap: getCrystalNormalTex(),
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.10,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });

  const sparMat = new THREE.MeshStandardMaterial({
    color: 0x0f294a,
    roughness: 0.26,
    metalness: 0.84,
  });

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.27, 0.02);
  root.add(torso);

  const dragonHull = createLoftedHullGeom(
    [
      { z: 0.16, y: 0.0, rx: 0.078, ry: 0.072 },
      { z: 0.04, y: 0.008, rx: 0.105, ry: 0.098 },
      { z: -0.09, y: 0.015, rx: 0.112, ry: 0.105 },
      { z: -0.18, y: 0.03, rx: 0.075, ry: 0.072 },
    ],
    20
  );
  torso.add(new THREE.Mesh(dragonHull, mats.primary));

  const keelPlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.042, 0.12], [0.042, 0.12], [0.028, -0.12], [-0.028, -0.12]],
      0.024,
      0.005
    ),
    mats.secondary
  );
  keelPlate.rotation.x = Math.PI / 2;
  keelPlate.position.set(0, -0.076, -0.02);
  torso.add(keelPlate);

  const chestCoreBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.008, 8, 16),
    mats.secondary
  );
  chestCoreBezel.position.set(0, 0.015, -0.178);
  torso.add(chestCoreBezel);

  const chestCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 12, 10),
    mats.energyGlow
  );
  chestCore.scale.set(1, 1, 0.6);
  chestCore.position.set(0, 0.015, -0.182);
  torso.add(chestCore);

  const spikeGeom = createFacetedCrystalGeom(0.022, 0.095, 5);
  const dorsalSpikeZ = [-0.115, 0.135, 0.185];
  for (let i = 0; i < dorsalSpikeZ.length; i++) {
    const spike = new THREE.Mesh(spikeGeom, crystalMat);
    spike.position.set(0, 0.085, dorsalSpikeZ[i]);
    spike.rotation.x = -0.62;
    torso.add(spike);
  }

  const saddle = createSculptedSaddle(0x0284c7, {
    scale: 0.88,
    stirrupSpreadX: 0.172,
    stirrupDropY: 0.128,
    stirrupForwardZ: -0.165,
  });
  saddle.position.set(0, 0.108, 0.015);
  torso.add(saddle);

  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.055, -0.145);
  torso.add(neck);

  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046 - i * 0.004, 0.054 - i * 0.004, 0.055, 14),
      i % 2 === 0 ? mats.primary : mats.secondary
    );
    seg.position.set(0, i * 0.048, -i * 0.036);
    seg.rotation.x = 0.48;
    neck.add(seg);

    const neckSpike = new THREE.Mesh(spikeGeom, crystalMat);
    neckSpike.scale.setScalar(0.75);
    neckSpike.position.set(0, i * 0.048 + 0.022, -i * 0.036 + 0.035);
    neckSpike.rotation.x = -0.90;
    neck.add(neckSpike);
  }

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.155, -0.11);
  neck.add(head);

  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.05, y: 0.01, rx: 0.070, ry: 0.062 },
      { z: -0.03, y: 0.012, rx: 0.072, ry: 0.058 },
      { z: -0.115, y: 0.002, rx: 0.048, ry: 0.038 },
      { z: -0.175, y: -0.006, rx: 0.028, ry: 0.022 },
    ],
    18
  );
  head.add(new THREE.Mesh(skullGeom, mats.primary));

  const snoutRidge = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.024, 0.115),
    mats.secondary
  );
  snoutRidge.position.set(0, 0.028, -0.105);
  head.add(snoutRidge);

  const mouthInterior = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.018, 0.095),
    mats.darkSteel
  );
  mouthInterior.position.set(0, -0.018, -0.095);
  head.add(mouthInterior);

  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.022, -0.035);
  head.add(jaw);

  const jawPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.054, 0.020, 0.12),
    mats.secondary
  );
  jawPlate.position.set(0, -0.012, -0.060);
  jaw.add(jawPlate);

  const dragonFangGeom = new THREE.ConeGeometry(0.006, 0.018, 4);
  for (const s of [-1, 1]) {
    const uFang = new THREE.Mesh(dragonFangGeom, crystalMat);
    uFang.rotation.x = Math.PI;
    uFang.position.set(s * 0.020, -0.024, -0.145);
    head.add(uFang);

    const lFang = new THREE.Mesh(dragonFangGeom, crystalMat);
    lFang.position.set(s * 0.017, 0.0, -0.105);
    jaw.add(lFang);
  }

  const hornPrimaryGeom = createFacetedCrystalGeom(0.028, 0.185, 5);
  const hornSubGeom = createFacetedCrystalGeom(0.020, 0.125, 5);
  for (const s of [-1, 1]) {
    const mainHorn = new THREE.Mesh(hornPrimaryGeom, crystalMat);
    mainHorn.position.set(s * 0.038, 0.048, 0.015);
    mainHorn.rotation.set(-1.12, s * 0.22, -s * 0.22);
    head.add(mainHorn);

    const sideHorn = new THREE.Mesh(hornSubGeom, crystalMat);
    sideHorn.position.set(s * 0.058, 0.025, 0.018);
    sideHorn.rotation.set(-1.28, s * 0.42, -s * 0.34);
    head.add(sideHorn);

    const cheekFin = new THREE.Mesh(hornSubGeom, crystalMat);
    cheekFin.scale.setScalar(0.85);
    cheekFin.position.set(s * 0.062, -0.012, 0.015);
    cheekFin.rotation.set(-1.42, s * 0.50, -s * 0.38);
    head.add(cheekFin);

    const eyeFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.030, 0.056),
      mats.eyeFrame
    );
    eyeFrame.position.set(s * 0.058, 0.018, -0.055);
    eyeFrame.rotation.y = s * 0.22;
    head.add(eyeFrame);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.020, 12, 10),
      mats.eyeGlow
    );
    eye.scale.set(0.45, 0.62, 1.15);
    eye.position.set(s * 0.064, 0.018, -0.056);
    eye.rotation.y = s * 0.22;
    head.add(eye);
  }

  const wingMembraneShape = new THREE.Shape();
  wingMembraneShape.moveTo(0, 0);
  wingMembraneShape.lineTo(0.32, 0.24);
  wingMembraneShape.lineTo(0.41, 0.06);
  wingMembraneShape.lineTo(0.28, -0.05);
  wingMembraneShape.lineTo(0.21, -0.13);
  wingMembraneShape.lineTo(0.11, -0.11);
  wingMembraneShape.lineTo(0.04, -0.16);
  wingMembraneShape.closePath();

  const wingMembraneGeom = new THREE.ExtrudeGeometry(wingMembraneShape, {
    depth: 0.008,
    bevelEnabled: false,
  });

  const wingSpurGeom = createFacetedCrystalGeom(0.018, 0.095, 5);

  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.name = s < 0 ? 'leftWing' : 'rightWing';
    wing.position.set(s * 0.098, 0.075, 0.035);
    torso.add(wing);

    wing.add(createJointHub(0.028, 0.028, sparMat, mats.secondary, mats.energyGlow));

    const wingPanel = new THREE.Group();
    wingPanel.rotation.y = s < 0 ? Math.PI + 0.24 : -0.24;
    wingPanel.rotation.x = -0.22;
    wing.add(wingPanel);

    const sparMain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.022, 0.38, 10),
      sparMat
    );
    sparMain.rotation.z = -Math.PI * 0.33;
    sparMain.position.set(0.16, 0.12, 0);
    wingPanel.add(sparMain);

    const wingApexSpur = new THREE.Mesh(wingSpurGeom, crystalMat);
    wingApexSpur.position.set(0.31, 0.23, 0);
    wingApexSpur.rotation.z = -Math.PI * 0.32;
    wingPanel.add(wingApexSpur);

    const finger1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.013, 0.28, 8),
      sparMat
    );
    finger1.rotation.z = -Math.PI * 0.48;
    finger1.position.set(0.23, 0.02, 0);
    wingPanel.add(finger1);

    const finger2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.012, 0.22, 8),
      sparMat
    );
    finger2.rotation.z = -Math.PI * 0.64;
    finger2.position.set(0.15, -0.04, 0);
    wingPanel.add(finger2);

    const finger3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.010, 0.18, 8),
      sparMat
    );
    finger3.rotation.z = -Math.PI * 0.80;
    finger3.position.set(0.07, -0.08, 0);
    wingPanel.add(finger3);

    const membrane = new THREE.Mesh(wingMembraneGeom, crystalMat);
    membrane.position.set(0.01, 0, -0.004);
    wingPanel.add(membrane);
  }

  const legSpecs = [
    { name: 'frontLeftLeg', x: -0.146, z: -0.095, isFront: true },
    { name: 'frontRightLeg', x: 0.146, z: -0.095, isFront: true },
    { name: 'backLeftLeg', x: -0.146, z: 0.125, isFront: false },
    { name: 'backRightLeg', x: 0.146, z: 0.125, isFront: false },
  ];

  for (const spec of legSpecs) {
    const s = Math.sign(spec.x);
    const leg = createSculptedBeastLeg({
      hipHeight: 0.23,
      sideSign: s,
      isFront: spec.isFront,
      upperRadius: spec.isFront ? 0.044 : 0.052,
      lowerRadius: 0.030,
      toeCount: 3,
      footWidth: 0.122,
      footLength: 0.138,
      upperMat: mats.primary,
      lowerMat: mats.secondary,
      shieldMat: mats.secondary,
      jointDrumMat: mats.graphite,
      jointRingMat: mats.secondary,
      jointCoreMat: mats.energyGlow,
      clawMat: crystalMat,
      soleMat: mats.tread,
      upperTiltX: spec.isFront ? -0.10 : 0.32,
      lowerTiltX: spec.isFront ? 0.12 : -0.34,
    });
    leg.name = spec.name;
    leg.position.set(spec.x, 0.23, spec.z);
    root.add(leg);
  }

  const tailPoints = [
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, -0.02, 0.10),
    new THREE.Vector3(0, 0.01, 0.19),
    new THREE.Vector3(0, 0.08, 0.27),
  ];
  const tail = createContinuousSplineTail({
    points: tailPoints,
    baseRadius: 0.042,
    tipRadius: 0.012,
    ringCount: 6,
    coreMat: mats.graphite,
    ringMatA: mats.primary,
    ringMatB: mats.secondary,
  });
  tail.name = 'tail';
  tail.position.set(0, 0.25, 0.15);
  root.add(tail);

  const tailCurve = new THREE.CatmullRomCurve3(tailPoints);
  for (let i = 0; i < 4; i++) {
    const t = 0.18 + i * 0.20;
    const pt = tailCurve.getPointAt(t);
    const spike = new THREE.Mesh(spikeGeom, crystalMat);
    spike.scale.setScalar(0.85 - i * 0.12);
    spike.position.set(pt.x, pt.y + 0.025, pt.z);
    spike.rotation.x = -0.65;
    tail.add(spike);
  }

  const crystalCluster = new THREE.Group();
  crystalCluster.position.set(0, 0.08, 0.27);
  tail.add(crystalCluster);

  const tipCenter = new THREE.Mesh(createFacetedCrystalGeom(0.036, 0.135, 5), crystalMat);
  tipCenter.rotation.x = 1.05;
  crystalCluster.add(tipCenter);

  for (const s of [-1, 1]) {
    const sideShard = new THREE.Mesh(createFacetedCrystalGeom(0.024, 0.095, 5), crystalMat);
    sideShard.rotation.set(0.85, 0, -s * 0.48);
    crystalCluster.add(sideShard);
  }

  return root;
}
