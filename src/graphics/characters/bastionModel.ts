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
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildBastionModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('bastion', 0x292220, 0xd97706, 0xff6a00, {
    primaryMetalness: 0.42,
    primaryRoughness: 0.46,
    secondaryMetalness: 0.72,
    secondaryRoughness: 0.30,
    goldColor: 0xf59e0b,
    coreColor: 0xff8800,
    coreIntensity: 3.4,
    bezelColor: 0x1c1715,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 1), mats.helmetArmor);
  skull.scale.set(1.12, 0.92, 1.04);
  head.add(skull);

  const browArmor = new THREE.Mesh(
    createExtrudedShapeGeometry(
      [[-0.24, 0.02], [-0.10, -0.03], [0, -0.07], [0.10, -0.03], [0.24, 0.02], [0.20, 0.11], [-0.20, 0.11]],
      0.12,
      0.012
    ),
    mats.darkMetal
  );
  browArmor.position.set(0, 0.125, 0.27);
  browArmor.rotation.x = 0.20;
  head.add(browArmor);

  const jawGuard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.095, 0.14), mats.darkMetal);
  jawGuard.position.set(0, -0.155, 0.27);
  head.add(jawGuard);

  for (let g = -1; g <= 1; g++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, 0.03), mats.coreEmissive);
    tooth.position.set(g * 0.065, -0.155, 0.335);
    head.add(tooth);
  }

  const visor = createVisorScreen('bastion', mats, 0.355, 0.28, 0.335, 0.22, Math.PI * 0.50, -0.01, 0.018);
  head.add(visor);
  headEx.add(visor);

  for (const s of [-1, 1]) {
    const hornBaseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(s * 0.17, 0.07, -0.02),
      new THREE.Vector3(s * 0.27, 0.24, -0.04),
    ]);
    const hornBase = new THREE.Mesh(new THREE.TubeGeometry(hornBaseCurve, 10, 0.068, 8, false), mats.darkMetal);
    hornBase.position.set(s * 0.24, 0.16, -0.02);
    head.add(hornBase);

    const hornRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 8, 12), mats.coreEmissive);
    hornRing.position.set(s * 0.43, 0.29, -0.04);
    hornRing.rotation.set(Math.PI / 2, 0, s * 0.55);
    head.add(hornRing);

    const magmaTip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.24, 8), mats.coreEmissive);
    magmaTip.position.set(s * 0.49, 0.45, -0.05);
    magmaTip.rotation.z = s * 0.34;
    magmaTip.rotation.x = -0.16;
    head.add(magmaTip);

    const earSpike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 6), mats.darkMetal);
    earSpike.rotation.z = -s * Math.PI / 2;
    earSpike.position.set(s * 0.39, 0.0, 0);
    head.add(earSpike);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const chestBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.30, 8), mats.torsoArmor);
  chestBarrel.scale.set(1.06, 1.0, 0.72);
  chestBarrel.position.y = 0.02;
  torso.add(chestBarrel);

  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.17, 0.12), mats.primary);
    slab.position.set(s * 0.145, 0.05, 0.145);
    slab.rotation.y = -s * 0.22;
    torso.add(slab);
  }

  const furnaceBezel = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.026, 8, 12), mats.darkMetal);
  furnaceBezel.position.set(0, 0.03, 0.195);
  torso.add(furnaceBezel);

  const furnaceOrb = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), mats.coreEmissive);
  furnaceOrb.scale.set(1, 1, 0.55);
  furnaceOrb.position.set(0, 0.03, 0.20);
  torso.add(furnaceOrb);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.11, 8), mats.darkMetal);
  waist.position.y = -0.155;
  torso.add(waist);

  const magmaBelt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.36), mats.coreEmissive);
  magmaBelt.position.set(0, -0.155, 0.01);
  torso.add(magmaBelt);

  for (const s of [-1, 1]) {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.22, 8), mats.darkMetal);
    chimney.position.set(s * 0.16, 0.14, -0.20);
    chimney.rotation.set(-0.32, 0, -s * 0.30);
    torso.add(chimney);

    const glowCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), mats.coreEmissive);
    glowCap.position.set(s * 0.19, 0.23, -0.24);
    torso.add(glowCap);
  }

  const buildBastionArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const sx = sign * 0.065;
    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mats.chassis));

    const pauldronMain = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mats.primary);
    pauldronMain.scale.set(1.1, 0.9, 1.0);
    pauldronMain.position.set(sx, 0.055, 0);
    arm.add(pauldronMain);

    for (let k = 0; k < 2; k++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 6), mats.coreEmissive);
      spike.position.set(sx + sign * (0.04 + k * 0.06), 0.16 - k * 0.04, 0);
      spike.rotation.z = -sign * (0.25 + k * 0.45);
      arm.add(spike);
    }

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.068, 0.10, 8), mats.darkMetal);
    bicep.position.set(sx * 0.5, -0.07, 0);
    arm.add(bicep);

    const giantForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.095, 0.16, 8), mats.gauntletArmor);
    giantForearm.position.set(sx * 0.5, -0.20, 0);
    arm.add(giantForearm);

    const wristRing = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.018, 6, 10), mats.coreEmissive);
    wristRing.rotation.x = Math.PI / 2;
    wristRing.position.set(sx * 0.5, -0.145, 0);
    arm.add(wristRing);

    const fist = createArticulatedFist(mats, sign, mats.primary, 1.28);
    fist.position.set(sx * 0.5, -0.32, 0);
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildBastionLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const lx = sign * 0.03;
    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.11, 8), mats.primary);
    thigh.position.set(lx, -0.06, 0);
    leg.add(thigh);

    const kneeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.11, 6), mats.darkMetal);
    kneeSpike.rotation.x = Math.PI / 2;
    kneeSpike.position.set(lx, -0.125, 0.095);
    leg.add(kneeSpike);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.13, 8), mats.primary);
    shin.position.set(lx, -0.20, 0);
    leg.add(shin);

    const boot = new THREE.Group();
    boot.position.set(lx, -0.285, 0.035);

    const footArmor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.075, 0.24), mats.primary);
    boot.add(footArmor);

    const toeClaw = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.055, 0.08), mats.darkMetal);
    toeClaw.position.set(0, -0.008, 0.12);
    boot.add(toeClaw);

    const lavaVent = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.05), mats.coreEmissive);
    lavaVent.position.set(0, 0.042, 0.04);
    boot.add(lavaVent);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.035, 0.27), mats.treadSole);
    sole.position.set(0, -0.0375, 0.01);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'bastion', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildBastionArm('left'),
    buildBastionArm('right'),
    buildBastionLeg('left'),
    buildBastionLeg('right'),
  ]);
}
