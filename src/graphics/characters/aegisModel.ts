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
  createKiteShieldGeometry,
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildAegisModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('aegis', 0xf8fafc, 0x0d9488, 0x00e5ff, {
    primaryMetalness: 0.24,
    primaryRoughness: 0.20,
    secondaryMetalness: 0.48,
    secondaryRoughness: 0.22,
    goldColor: 0xfacc15,
    coreColor: 0x00e5ff,
    energyColor: 0x38bdf8,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.325, 24, 18), mats.helmetArmor);
  helm.scale.set(1.02, 0.98, 1.02);
  head.add(helm);

  const goldBrow = new THREE.Mesh(createSymmetricBrowBandGeometry(0.33, 0.33, 0.028, Math.PI * 0.60, 0.025), mats.gold);
  goldBrow.position.set(0, 0.115, 0.01);
  head.add(goldBrow);

  const knightCrest = new THREE.Mesh(
    createSymmetricMohawkCrestGeometry(0.328, 0.11, 0.042, Math.PI * 0.22, Math.PI * 0.88),
    mats.gold
  );
  head.add(knightCrest);

  const tealPlume = new THREE.Mesh(
    createSymmetricMohawkCrestGeometry(0.34, 0.055, 0.032, Math.PI * 0.30, Math.PI * 0.82),
    mats.secondary
  );
  head.add(tealPlume);

  const chinArmor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.075, 0.10), mats.primary);
  chinArmor.position.set(0, -0.155, 0.27);
  head.add(chinArmor);

  const visor = createVisorScreen('aegis', mats, 0.332, 0.32, 0.332, 0.24, Math.PI * 0.52, -0.005, 0.014);
  head.add(visor);
  headEx.add(visor);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.06, 14), mats.gold);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(s * 0.32, 0.01, 0);
    head.add(ear);

    const earGem = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mats.coreEmissive);
    earGem.position.set(s * 0.355, 0.01, 0);
    head.add(earGem);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.28), mats.torsoArmor);
  chest.position.y = 0.02;
  torso.add(chest);

  const tealBib = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.30), mats.secondary);
  tealBib.position.y = 0.115;
  torso.add(tealBib);

  const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.024, 10, 20), mats.gold);
  goldRim.position.set(0, 0.03, 0.155);
  torso.add(goldRim);

  const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 10), mats.coreEmissive);
  coreOrb.scale.set(1, 1, 0.55);
  coreOrb.position.set(0, 0.03, 0.16);
  torso.add(coreOrb);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.085, 0.26), mats.gold);
  belt.position.y = -0.155;
  torso.add(belt);

  for (const s of [-1, 1]) {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.24), mats.secondary);
    tasset.position.set(s * 0.16, -0.17, 0);
    tasset.rotation.z = s * 0.18;
    torso.add(tasset);
  }

  const hexHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.016, 6, 6),
    mats.specialEnergy
  );
  hexHalo.position.set(0, 0.14, -0.24);
  torso.add(hexHalo);

  const buildAegisArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.chassis));

    const domeP = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      mats.primary
    );
    domeP.position.set(sign * 0.04, 0.04, 0);
    domeP.rotation.z = sign * -0.25;
    arm.add(domeP);

    const goldScrollRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.025, 8, 18), mats.gold);
    goldScrollRim.rotation.x = Math.PI / 2;
    goldScrollRim.position.set(sign * 0.04, 0.0, 0);
    arm.add(goldScrollRim);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.10, 10), mats.chassis);
    bicep.position.y = -0.07;
    arm.add(bicep);

    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.082, 0.15, 12), mats.gauntletArmor);
    gauntlet.position.y = -0.20;
    arm.add(gauntlet);

    const tealCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.095, 0.045, 12), mats.secondary);
    tealCuff.position.y = -0.17;
    arm.add(tealCuff);

    if (side === 'left') {
      const kiteGroup = new THREE.Group();
      kiteGroup.name = 'aegisKiteShield';
      kiteGroup.position.set(-0.15, -0.22, 0.09);
      kiteGroup.rotation.set(0.04, -0.42, 0);

      kiteGroup.add(new THREE.Mesh(createKiteShieldGeometry(0.38, 0.50, 0.036), mats.gold));
      kiteGroup.add(new THREE.Mesh(createKiteShieldGeometry(0.29, 0.40, 0.048), mats.secondary));

      const crestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 0), mats.coreEmissive);
      crestCore.scale.set(0.85, 1.25, 0.45);
      crestCore.position.z = 0.026;
      kiteGroup.add(crestCore);

      arm.add(kiteGroup);
    }

    const fist = createArticulatedFist(mats, sign, mats.primary, 1.08);
    fist.position.y = -0.315;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildAegisLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.10, 12), mats.primary);
    thigh.position.y = -0.058;
    leg.add(thigh);

    const goldKnee = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.06), mats.gold);
    goldKnee.position.set(0, -0.125, 0.065);
    leg.add(goldKnee);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.11, 0.13, 12), mats.primary);
    greave.position.y = -0.20;
    leg.add(greave);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.035);

    boot.add(new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.072, 0.23), mats.primary));

    const tealToe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.09), mats.secondary);
    tealToe.position.set(0, -0.008, 0.10);
    boot.add(tealToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.035, 0.255), mats.treadSole);
    sole.position.set(0, -0.0375, 0.01);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  const aegisBarrier = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.70, 1),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    })
  );
  aegisBarrier.name = 'aegisShield';
  aegisBarrier.position.set(0, 0.62, 0);
  aegisBarrier.visible = false;

  return finalizeCharacterModel(
    root,
    'aegis',
    [
      { group: torso, exclude: torsoEx },
      { group: head, exclude: headEx },
      buildAegisArm('left'),
      buildAegisArm('right'),
      buildAegisLeg('left'),
      buildAegisLeg('right'),
    ],
    [aegisBarrier]
  );
}
