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
  createExtrudedShapeGeometry,
  createSymmetricBrowBandGeometry,
  createSymmetricMohawkCrestGeometry,
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildNovaModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('nova', 0xf8fafc, 0xdc2626, 0xfacc15, {
    primaryMetalness: 0.24,
    primaryRoughness: 0.18,
    secondaryMetalness: 0.45,
    secondaryRoughness: 0.20,
    goldColor: 0xfacc15,
    coreColor: 0xffaa00,
    coreIntensity: 3.4,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.325, 24, 18), mats.helmetArmor);
  helm.scale.set(1.04, 0.96, 1.0);
  head.add(helm);

  const crimsonCrest = new THREE.Mesh(
    createSymmetricMohawkCrestGeometry(0.33, 0.13, 0.036, Math.PI * 0.22, Math.PI * 0.88),
    mats.secondary
  );
  head.add(crimsonCrest);

  const browRed = new THREE.Mesh(createSymmetricBrowBandGeometry(0.33, 0.33, 0.028, Math.PI * 0.60, 0.035), mats.secondary);
  browRed.position.set(0, 0.115, 0.01);
  head.add(browRed);

  const foreheadGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), mats.gold);
  foreheadGem.scale.set(0.9, 1.35, 0.6);
  foreheadGem.position.set(0, 0.18, 0.295);
  head.add(foreheadGem);

  const cheekBlade = createExtrudedShapeGeometry(
    [[0, 0], [0.06, 0.06], [0.05, 0.17], [-0.04, 0.12], [-0.04, 0.01]],
    0.03,
    0.008
  );
  for (const s of [-1, 1]) {
    const ch = new THREE.Mesh(cheekBlade, mats.primary);
    ch.position.set(s * 0.245, -0.045, 0.15);
    ch.rotation.set(0.08, -s * 0.45, s * 0.08);
    head.add(ch);
  }

  const visor = createVisorScreen('nova', mats, 0.332, 0.32, 0.332, 0.24, Math.PI * 0.54, -0.005, 0.014);
  head.add(visor);
  headEx.add(visor);

  const vFinGeom = createExtrudedShapeGeometry(
    [[0, 0], [0.06, 0.05], [0.09, 0.38], [0.03, 0.44], [-0.015, 0.18]],
    0.026,
    0.007
  );
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.06, 14), mats.secondary);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(s * 0.32, 0.0, 0);
    head.add(ear);

    const vFin = new THREE.Mesh(vFinGeom, mats.gold);
    vFin.position.set(s * 0.28, 0.24, 0.04);
    vFin.rotation.set(0.08, s * 0.18, -s * 0.30);
    head.add(vFin);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const whiteChest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.28), mats.torsoArmor);
  whiteChest.position.y = 0.02;
  torso.add(whiteChest);

  for (const s of [-1, 1]) {
    const redPec = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.10), mats.secondary);
    redPec.position.set(s * 0.125, 0.06, 0.125);
    redPec.rotation.set(0.1, -s * 0.18, -s * 0.22);
    torso.add(redPec);
  }

  const sunRim = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 10, 20), mats.gold);
  sunRim.position.set(0, 0.03, 0.16);
  torso.add(sunRim);

  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 10), mats.coreEmissive);
  sunOrb.scale.set(1, 1, 0.55);
  sunOrb.position.set(0, 0.03, 0.165);
  torso.add(sunOrb);

  const rayGeom = new THREE.ConeGeometry(0.026, 0.095, 4);
  for (let r = 0; r < 4; r++) {
    const ang = (r * Math.PI) / 2;
    const ray = new THREE.Mesh(rayGeom, mats.gold);
    ray.position.set(Math.cos(ang) * 0.095, 0.03 + Math.sin(ang) * 0.095, 0.16);
    ray.rotation.z = ang - Math.PI / 2;
    torso.add(ray);
  }

  const redPelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.095, 0.26), mats.secondary);
  redPelvis.position.y = -0.165;
  torso.add(redPelvis);

  const goldBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.275), mats.gold);
  goldBuckle.position.set(0, -0.165, 0.01);
  torso.add(goldBuckle);

  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 12), mats.secondary);
    pod.position.set(s * 0.14, 0.06, -0.19);
    pod.rotation.x = 0.22;
    torso.add(pod);

    const nozzle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mats.gold);
    nozzle.position.set(s * 0.14, -0.05, -0.21);
    torso.add(nozzle);
  }

  const buildNovaArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.chassis));

    const innerRed = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.17), mats.secondary);
    innerRed.position.set(sign * 0.04, 0.03, 0);
    innerRed.rotation.z = -sign * 0.22;
    arm.add(innerRed);

    const outerWhite = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.19), mats.primary);
    outerWhite.position.set(sign * 0.055, 0.075, 0);
    outerWhite.rotation.z = -sign * 0.28;
    arm.add(outerWhite);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.10, 10), mats.chassis);
    bicep.position.y = -0.07;
    arm.add(bicep);

    const hugeGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.098, 0.16, 12), mats.primary);
    hugeGauntlet.position.y = -0.20;
    arm.add(hugeGauntlet);

    const redCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.116, 0.045, 12), mats.secondary);
    redCuff.position.y = -0.16;
    arm.add(redCuff);

    const fist = createArticulatedFist(mats, sign, mats.primary, 1.22);
    fist.position.y = -0.32;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildNovaLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.068, 0.10, 12), mats.primary);
    thigh.position.y = -0.058;
    leg.add(thigh);

    const redKnee = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), mats.secondary);
    redKnee.scale.set(0.85, 1.3, 0.65);
    redKnee.position.set(0, -0.125, 0.065);
    leg.add(redKnee);

    const whiteShin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.13, 12), mats.primary);
    whiteShin.position.y = -0.20;
    leg.add(whiteShin);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.035);

    boot.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.072, 0.225), mats.secondary));

    const whiteToe = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.172, 12), mats.primary);
    whiteToe.rotation.z = Math.PI / 2;
    whiteToe.position.set(0, -0.005, 0.095);
    boot.add(whiteToe);

    const goldAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.185, 10), mats.gold);
    goldAnkle.rotation.z = Math.PI / 2;
    goldAnkle.position.set(0, 0.025, -0.025);
    boot.add(goldAnkle);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.25), mats.treadSole);
    sole.position.set(0, -0.0375, 0.01);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'nova', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildNovaArm('left'),
    buildNovaArm('right'),
    buildNovaLeg('left'),
    buildNovaLeg('right'),
  ]);
}
