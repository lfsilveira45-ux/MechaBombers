import * as THREE from 'three';
import { CharacterDef } from '../../game/constants';
import {
  BASE_HEAD_Y,
  BASE_TORSO_Y,
  BASE_ARM_X,
  BASE_ARM_Y,
  BASE_LEG_X,
  BASE_LEG_Y,
  LimbAssembly,
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildEchoModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('echo', 0xf8fafc, 0x1d4ed8, 0x00e5ff, {
    primaryMetalness: 0.22,
    primaryRoughness: 0.18,
    secondaryMetalness: 0.45,
    secondaryRoughness: 0.22,
    coreColor: 0x00e5ff,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const lowerWhiteDome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 16), mats.helmetArmor);
  head.add(lowerWhiteDome);

  const blueCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.328, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    mats.secondary
  );
  head.add(blueCap);

  const visor = createVisorScreen('echo', mats, 0.325, 0.32, 0.325, 0.245, Math.PI * 0.54, -0.015, 0.014);
  head.add(visor);
  headEx.add(visor);

  for (const s of [-1, 1]) {
    const headset = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.075, 14), mats.secondary);
    headset.rotation.z = Math.PI / 2;
    headset.position.set(s * 0.32, 0.0, 0);
    head.add(headset);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 14), mats.primary);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(s * 0.355, 0.0, 0);
    head.add(rim);
  }

  const dishGroup = new THREE.Group();
  dishGroup.name = 'dishGroup';
  dishGroup.position.set(0.17, 0.30, -0.02);
  dishGroup.rotation.set(0.36, 0, -0.38);

  dishGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.12, 12), mats.secondary));

  const bowlPoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.12, 0.02),
    new THREE.Vector2(0.22, 0.08),
    new THREE.Vector2(0.26, 0.14),
    new THREE.Vector2(0.23, 0.145),
    new THREE.Vector2(0.11, 0.04),
    new THREE.Vector2(0.01, 0.02),
  ];
  const dishBowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPoints, 20), mats.secondary);
  dishBowl.position.y = 0.08;
  dishGroup.add(dishBowl);

  const dishRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.016, 8, 20), mats.coreEmissive);
  dishRing.rotation.x = Math.PI / 2;
  dishRing.position.y = 0.22;
  dishGroup.add(dishRing);

  const strutGeom = new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6);
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI * 2) / 3;
    const strut = new THREE.Mesh(strutGeom, mats.primary);
    strut.position.set(Math.cos(ang) * 0.095, 0.21, Math.sin(ang) * 0.095);
    strut.rotation.z = Math.cos(ang) * 0.55;
    strut.rotation.x = -Math.sin(ang) * 0.55;
    dishGroup.add(strut);
  }

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mats.coreEmissive);
  beacon.position.y = 0.31;
  dishGroup.add(beacon);

  head.add(dishGroup);
  headEx.add(dishGroup);

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const underVest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.25, 0.27), mats.secondary);
  underVest.position.y = 0.02;
  torso.add(underVest);

  for (const s of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.19, 0.08), mats.primary);
    plate.position.set(s * 0.115, 0.03, 0.13);
    torso.add(plate);
  }

  const sonarCore = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mats.coreEmissive);
  sonarCore.scale.set(1, 1, 0.55);
  sonarCore.position.set(0, 0.03, 0.175);
  torso.add(sonarCore);

  const utilityBelt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.26), mats.primary);
  utilityBelt.position.y = -0.155;
  torso.add(utilityBelt);

  for (const s of [-1, 1]) {
    const jetPod = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.24, 12), mats.secondary);
    jetPod.position.set(s * 0.14, 0.05, -0.20);
    jetPod.rotation.x = 0.24;
    torso.add(jetPod);

    const sonicWing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.14), mats.coreEmissive);
    sonicWing.position.set(s * 0.22, 0.04, -0.24);
    sonicWing.rotation.y = s * 0.35;
    torso.add(sonicWing);
  }

  const buildEchoArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const domeP = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), mats.secondary);
    domeP.position.set(sign * 0.03, 0.03, 0);
    arm.add(domeP);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.10, 10), mats.primary);
    bicep.position.y = -0.07;
    arm.add(bicep);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.082, 0.15, 14), mats.secondary);
    cuff.position.y = -0.20;
    arm.add(cuff);

    const whiteBand = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 14), mats.primary);
    whiteBand.position.y = -0.155;
    arm.add(whiteBand);

    const fist = createArticulatedFist(mats, sign, mats.secondary, 1.08);
    fist.position.y = -0.315;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildEchoLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.10, 12), mats.primary);
    thigh.position.y = -0.058;
    leg.add(thigh);

    const blueShin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.14, 12), mats.secondary);
    blueShin.position.y = -0.19;
    leg.add(blueShin);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.035);

    boot.add(new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.072, 0.22), mats.secondary));

    const whiteToe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.166, 12), mats.primary);
    whiteToe.rotation.z = Math.PI / 2;
    whiteToe.position.set(0, -0.005, 0.095);
    boot.add(whiteToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.035, 0.245), mats.treadSole);
    sole.position.set(0, -0.0375, 0.01);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'echo', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildEchoArm('left'),
    buildEchoArm('right'),
    buildEchoLeg('left'),
    buildEchoLeg('right'),
  ]);
}
