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
  createSymmetricBrowBandGeometry,
  createSymmetricMohawkCrestGeometry,
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildFuseModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('fuse', 0x18181b, 0xf59e0b, 0xff8c00, {
    primaryMetalness: 0.45,
    primaryRoughness: 0.26,
    secondaryMetalness: 0.55,
    secondaryRoughness: 0.20,
    goldColor: 0xf59e0b,
    coreColor: 0xff8c00,
    coreIntensity: 3.3,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const bombHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 20), mats.helmetArmor);
  head.add(bombHead);

  for (const sx of [-0.082, 0.082]) {
    const stripe = new THREE.Mesh(
      createSymmetricMohawkCrestGeometry(0.343, 0.038, 0.018, Math.PI * 0.24, Math.PI * 0.85, 18),
      mats.coreEmissive
    );
    stripe.position.x = sx;
    head.add(stripe);
  }

  const brow = new THREE.Mesh(createSymmetricBrowBandGeometry(0.342, 0.342, 0.022, Math.PI * 0.56, 0.015), mats.secondary);
  brow.position.set(0, 0.13, 0.01);
  head.add(brow);

  const visor = createVisorScreen('fuse', mats, 0.345, 0.34, 0.345, 0.26, Math.PI * 0.54, 0.0, 0.012);
  head.add(visor);
  headEx.add(visor);

  for (const s of [-1, 1]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.075, 16), mats.primary);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(s * 0.335, 0.0, 0);
    head.add(drum);

    const dialRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 16), mats.secondary);
    dialRing.rotation.y = Math.PI / 2;
    dialRing.position.set(s * 0.372, 0.0, 0);
    head.add(dialRing);

    const centerDot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mats.coreEmissive);
    centerDot.position.set(s * 0.375, 0.0, 0);
    head.add(centerDot);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const cylChest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.25, 16), mats.torsoArmor);
  cylChest.scale.set(1.04, 1.0, 0.84);
  cylChest.position.y = 0.02;
  torso.add(cylChest);

  const hazardCollar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.026, 8, 16), mats.secondary);
  hazardCollar.rotation.x = Math.PI / 2;
  hazardCollar.position.y = 0.135;
  torso.add(hazardCollar);

  const furnaceRim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.02, 8, 16), mats.secondary);
  furnaceRim.position.set(0, 0.03, 0.17);
  torso.add(furnaceRim);

  const furnaceCore = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mats.coreEmissive);
  furnaceCore.scale.set(1, 1, 0.55);
  furnaceCore.position.set(0, 0.03, 0.175);
  torso.add(furnaceCore);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.11, 12), mats.chassis);
  waist.position.y = -0.145;
  torso.add(waist);

  for (const s of [-1, 1]) {
    const cannon = new THREE.Group();
    cannon.position.set(s * 0.26, 0.22, -0.16);
    cannon.rotation.set(0.52, 0, -s * 0.44);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.078, 0.36, 16), mats.primary);
    cannon.add(barrel);

    const hazardBand = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.075, 16), mats.secondary);
    hazardBand.position.y = 0.07;
    cannon.add(hazardBand);

    const muzzleRim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.02, 8, 16), mats.secondary);
    muzzleRim.rotation.x = Math.PI / 2;
    muzzleRim.position.y = 0.18;
    cannon.add(muzzleRim);

    const muzzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), mats.coreEmissive);
    muzzleGlow.scale.y = 0.35;
    muzzleGlow.position.y = 0.175;
    cannon.add(muzzleGlow);

    torso.add(cannon);
  }

  const buildFuseArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const drumCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14), mats.primary);
    drumCap.rotation.z = Math.PI / 2;
    drumCap.position.set(sign * 0.03, 0.03, 0);
    arm.add(drumCap);

    const capStripe = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.018, 6, 14), mats.secondary);
    capStripe.rotation.y = Math.PI / 2;
    capStripe.position.set(sign * 0.05, 0.03, 0);
    arm.add(capStripe);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.10, 10), mats.chassis);
    bicep.position.y = -0.07;
    arm.add(bicep);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.15, 14), mats.gauntletArmor);
    cuff.position.y = -0.20;
    arm.add(cuff);

    const orangeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.04, 14), mats.secondary);
    orangeBand.position.y = -0.23;
    arm.add(orangeBand);

    const fist = createArticulatedFist(mats, sign, mats.secondary, 1.06);
    fist.position.y = -0.315;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildFuseLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.070, 0.10, 12), mats.primary);
    thigh.position.y = -0.058;
    leg.add(thigh);

    const shinShield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.115, 0.16, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      mats.secondary
    );
    shinShield.position.set(0, -0.175, 0.01);
    leg.add(shinShield);

    const innerShin = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.095, 0.14, 10), mats.primary);
    innerShin.position.y = -0.19;
    leg.add(innerShin);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.035);

    const footBase = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.072, 0.23), mats.primary);
    boot.add(footBase);

    const orangeToe = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), mats.secondary);
    orangeToe.scale.set(1.0, 0.65, 1.0);
    orangeToe.position.set(0, -0.005, 0.085);
    boot.add(orangeToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.035, 0.255), mats.treadSole);
    sole.position.set(0, -0.0375, 0.01);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'fuse', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildFuseArm('left'),
    buildFuseArm('right'),
    buildFuseLeg('left'),
    buildFuseLeg('right'),
  ]);
}
