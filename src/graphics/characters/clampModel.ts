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

export function buildClampModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('clamp', 0x0d9488, 0xd97706, 0x00f0ff, {
    primaryMetalness: 0.42,
    primaryRoughness: 0.26,
    secondaryMetalness: 0.78,
    secondaryRoughness: 0.26,
    goldColor: 0xf59e0b,
    coreColor: 0x00f0ff,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.325, 22, 16), mats.helmetArmor);
  head.add(helm);

  const copperRidge = new THREE.Mesh(
    createSymmetricMohawkCrestGeometry(0.328, 0.12, 0.032, Math.PI * 0.24, Math.PI * 0.85),
    mats.secondary
  );
  head.add(copperRidge);

  const browGuard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.12), mats.secondary);
  browGuard.position.set(0, 0.135, 0.27);
  head.add(browGuard);

  const visor = createVisorScreen('clamp', mats, 0.33, 0.32, 0.33, 0.25, Math.PI * 0.54, -0.01, 0.014);
  head.add(visor);
  headEx.add(visor);

  for (const s of [-1, 1]) {
    const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.075, 12), mats.secondary);
    turbine.rotation.z = Math.PI / 2;
    turbine.position.set(s * 0.32, 0.0, 0);
    head.add(turbine);

    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mats.coreEmissive);
    bolt.position.set(s * 0.36, 0.0, 0);
    head.add(bolt);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const tealChest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.25, 0.30), mats.torsoArmor);
  tealChest.position.y = 0.02;
  torso.add(tealChest);

  const diagStrap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.075, 0.32), mats.secondary);
  diagStrap.position.y = 0.03;
  diagStrap.rotation.z = 0.32;
  torso.add(diagStrap);

  const gaugeRim = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.022, 8, 16), mats.secondary);
  gaugeRim.position.set(0, 0.03, 0.165);
  torso.add(gaugeRim);

  const gaugeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mats.coreEmissive);
  gaugeGlow.scale.set(1, 1, 0.55);
  gaugeGlow.position.set(0, 0.03, 0.17);
  torso.add(gaugeGlow);

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.12, 12), mats.darkMetal);
  waist.position.y = -0.15;
  torso.add(waist);

  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 12), mats.secondary);
  turret.position.set(0.05, 0.10, -0.22);
  torso.add(turret);

  const craneGroup = new THREE.Group();
  craneGroup.name = 'clamp_scorpion_crane';
  craneGroup.position.set(0.05, 0.12, -0.22);

  const boomCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.11, 0.33, -0.06),
    new THREE.Vector3(0.15, 0.64, 0.16),
    new THREE.Vector3(0.20, 0.72, 0.40),
  ]);
  const boomTube = new THREE.Mesh(new THREE.TubeGeometry(boomCurve, 14, 0.058, 10, false), mats.secondary);
  craneGroup.add(boomTube);

  for (const pt of [new THREE.Vector3(0.11, 0.33, -0.06), new THREE.Vector3(0.15, 0.64, 0.16)]) {
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), mats.darkMetal);
    joint.position.copy(pt);
    craneGroup.add(joint);
  }

  const clawHead = new THREE.Group();
  clawHead.name = 'clamp_claw';
  clawHead.position.set(0.20, 0.72, 0.41);
  clawHead.rotation.set(0.55, -0.15, 0.10);

  clawHead.add(new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.085, 0.12, 12), mats.darkMetal));

  const clawEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), mats.coreEmissive);
  clawEye.position.set(0, -0.04, 0.055);
  clawHead.add(clawEye);

  const jawGeom = createExtrudedShapeGeometry(
    [[-0.032, 0], [0.038, 0], [0.06, 0.13], [0.0, 0.26], [-0.038, 0.15]],
    0.032,
    0.008
  );
  for (let c = 0; c < 3; c++) {
    const angle = (c * Math.PI * 2) / 3;
    const prong = new THREE.Mesh(jawGeom, mats.secondary);
    prong.name = `clawProng_${c}`;
    prong.position.set(Math.cos(angle) * 0.10, -0.13, Math.sin(angle) * 0.10);
    prong.rotation.y = -angle + Math.PI / 2;
    prong.rotation.z = 0.25;
    clawHead.add(prong);
    torsoEx.add(prong);
  }
  craneGroup.add(clawHead);
  torso.add(craneGroup);
  torsoEx.add(craneGroup);

  const buildClampArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const isHeavyRight = side === 'right';
    const pScale = isHeavyRight ? 1.28 : 0.96;

    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.chassis));

    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.18 * pScale, 0.14 * pScale, 0.18 * pScale), mats.secondary);
    pauldron.position.set(sign * 0.04, 0.04, 0);
    arm.add(pauldron);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.10, 10), mats.darkMetal);
    bicep.position.y = -0.07;
    arm.add(bicep);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(
        isHeavyRight ? 0.125 : 0.085,
        isHeavyRight ? 0.105 : 0.072,
        0.16,
        10
      ),
      isHeavyRight ? mats.secondary : mats.gauntletArmor
    );
    forearm.position.y = -0.20;
    arm.add(forearm);

    if (isHeavyRight) {
      const pistonPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 8), mats.chrome);
      pistonPipe.position.set(0.11, -0.17, 0.04);
      arm.add(pistonPipe);
    }

    const fist = createArticulatedFist(mats, sign, mats.secondary, isHeavyRight ? 1.32 : 1.0);
    fist.position.y = -0.32;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildClampLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.10, 10), mats.primary);
    thigh.position.y = -0.058;
    leg.add(thigh);

    const rivetKnee = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), mats.secondary);
    rivetKnee.rotation.z = Math.PI / 2;
    rivetKnee.position.set(0, -0.125, 0.035);
    leg.add(rivetKnee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.11, 0.13, 10), mats.secondary);
    shin.position.y = -0.20;
    leg.add(shin);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.035);

    boot.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.072, 0.23), mats.secondary));

    const tealToe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.09), mats.primary);
    tealToe.position.set(0, -0.008, 0.095);
    boot.add(tealToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.035, 0.255), mats.treadSole);
    sole.position.set(0, -0.0375, 0.01);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'clamp', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildClampArm('left'),
    buildClampArm('right'),
    buildClampLeg('left'),
    buildClampLeg('right'),
  ]);
}
