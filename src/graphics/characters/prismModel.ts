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
  createSymmetricMohawkCrestGeometry,
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildPrismModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('prism', 0x6b21a8, 0xeab308, 0xe879f9, {
    primaryMetalness: 0.56,
    primaryRoughness: 0.20,
    secondaryMetalness: 0.88,
    secondaryRoughness: 0.16,
    goldColor: 0xfacc15,
    coreColor: 0x00e5ff,
    energyColor: 0xf472b6,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), mats.helmetArmor);
  helm.scale.set(1.0, 1.02, 1.02);
  head.add(helm);

  const crownLoop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 16, Math.PI * 1.25), mats.gold);
  crownLoop.position.set(0, 0.31, 0.02);
  crownLoop.rotation.y = Math.PI / 2;
  crownLoop.rotation.z = -0.2;
  head.add(crownLoop);

  const goldCrest = new THREE.Mesh(createSymmetricMohawkCrestGeometry(0.325, 0.10, 0.032, Math.PI * 0.25, Math.PI * 0.85), mats.gold);
  head.add(goldCrest);

  const foreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), mats.specialEnergy);
  foreGem.scale.set(0.85, 1.3, 0.65);
  foreGem.position.set(0, 0.19, 0.29);
  head.add(foreGem);

  const wingCheek = createExtrudedShapeGeometry(
    [[0, 0], [0.07, 0.05], [0.10, 0.18], [0.02, 0.22], [-0.04, 0.10]],
    0.028,
    0.008
  );
  for (const s of [-1, 1]) {
    const ch = new THREE.Mesh(wingCheek, mats.gold);
    ch.position.set(s * 0.25, -0.04, 0.16);
    ch.rotation.set(0.08, -s * 0.42, s * 0.08);
    head.add(ch);
  }

  const visor = createVisorScreen('prism', mats, 0.326, 0.32, 0.326, 0.245, Math.PI * 0.52, -0.01, 0.014);
  head.add(visor);
  headEx.add(visor);

  const crystalMain = new THREE.ConeGeometry(0.088, 0.38, 5);
  const crystalSub = new THREE.ConeGeometry(0.062, 0.26, 5);
  for (const s of [-1, 1]) {
    const earDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.055, 12), mats.gold);
    earDisc.rotation.z = Math.PI / 2;
    earDisc.position.set(s * 0.32, 0.01, 0);
    head.add(earDisc);

    const earGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), mats.coreEmissive);
    earGem.position.set(s * 0.355, 0.01, 0);
    head.add(earGem);

    const c1 = new THREE.Mesh(crystalMain, mats.specialEnergy);
    c1.position.set(s * 0.29, 0.27, -0.06);
    c1.rotation.set(-0.18, 0, -s * 0.52);
    head.add(c1);

    const c2 = new THREE.Mesh(crystalSub, mats.specialEnergy);
    c2.position.set(s * 0.36, 0.16, -0.08);
    c2.rotation.set(-0.22, 0, -s * 0.94);
    head.add(c2);

    const c3 = new THREE.Mesh(crystalSub, mats.accent);
    c3.position.set(s * 0.20, 0.32, -0.08);
    c3.rotation.set(-0.25, 0, -s * 0.22);
    head.add(c3);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.26, 6), mats.torsoArmor);
  cuirass.scale.set(1.06, 1.0, 0.72);
  cuirass.position.y = 0.02;
  torso.add(cuirass);

  const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.09, 6, 1, true), mats.gold);
  highCollar.position.y = 0.155;
  torso.add(highCollar);

  const diamondBezel = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), mats.gold);
  diamondBezel.scale.set(1.0, 1.25, 0.45);
  diamondBezel.position.set(0, 0.03, 0.155);
  torso.add(diamondBezel);

  const cyanGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), mats.coreEmissive);
  cyanGem.scale.set(0.95, 1.2, 0.65);
  cyanGem.position.set(0, 0.03, 0.175);
  torso.add(cyanGem);

  for (const s of [-1, 1]) {
    const tasset = new THREE.Mesh(
      createExtrudedShapeGeometry([[-0.07, 0], [0.09, 0], [0.11, -0.14], [-0.08, -0.12]], 0.18, 0.008),
      mats.gold
    );
    tasset.position.set(s * 0.155, -0.135, 0);
    tasset.rotation.z = s * 0.26;
    torso.add(tasset);

    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.30, 5), mats.specialEnergy);
    shard.position.set(s * 0.21, 0.20, -0.18);
    shard.rotation.set(-0.25, 0, -s * 0.56);
    torso.add(shard);
  }

  const buildPrismArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mats.chassis));

    const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.16, 6), mats.primary);
    pauldron.position.set(sign * 0.04, 0.05, 0);
    pauldron.rotation.z = -sign * 0.35;
    arm.add(pauldron);

    const goldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 12), mats.gold);
    goldTrim.rotation.x = Math.PI / 2;
    goldTrim.position.set(sign * 0.04, -0.015, 0);
    arm.add(goldTrim);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.22, 5), mats.specialEnergy);
    spike.position.set(sign * 0.08, 0.13, 0);
    spike.rotation.z = -sign * 0.52;
    arm.add(spike);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.10, 8), mats.chassis);
    bicep.position.y = -0.07;
    arm.add(bicep);

    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.075, 0.15, 6), mats.gauntletArmor);
    gauntlet.position.y = -0.20;
    arm.add(gauntlet);

    const wristCrystal = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), mats.specialEnergy);
    wristCrystal.position.set(sign * 0.09, -0.22, 0.02);
    wristCrystal.rotation.z = -sign * 0.88;
    arm.add(wristCrystal);

    const fist = createArticulatedFist(mats, sign, mats.gold, 1.04);
    fist.position.y = -0.315;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildPrismLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.066, 0.10, 6), mats.primary);
    thigh.position.y = -0.058;
    leg.add(thigh);

    const kneeDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), mats.gold);
    kneeDiamond.scale.set(0.85, 1.25, 0.6);
    kneeDiamond.position.set(0, -0.125, 0.065);
    leg.add(kneeDiamond);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.108, 0.13, 6), mats.primary);
    shin.position.y = -0.20;
    leg.add(shin);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.035);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.072, 0.21), mats.gold);
    boot.add(body);

    const purpleToe = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.11, 6), mats.primary);
    purpleToe.rotation.x = Math.PI / 2;
    purpleToe.scale.set(1.0, 1.0, 0.55);
    purpleToe.position.set(0, -0.008, 0.125);
    boot.add(purpleToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.25), mats.treadSole);
    sole.position.set(0, -0.0375, 0.01);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'prism', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildPrismArm('left'),
    buildPrismArm('right'),
    buildPrismLeg('left'),
    buildPrismLeg('right'),
  ]);
}
