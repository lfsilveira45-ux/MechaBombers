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
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildVektorModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('vektor', 0xf8fafc, 0x1d4ed8, 0x00e5ff, {
    primaryMetalness: 0.22,
    primaryRoughness: 0.18,
    secondaryMetalness: 0.50,
    secondaryRoughness: 0.20,
    coreColor: 0x00e5ff,
    energyColor: 0x38bdf8,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 18), mats.helmetArmor);
  dome.scale.set(0.96, 0.96, 1.08);
  head.add(dome);

  const foreFin = new THREE.Mesh(
    createExtrudedShapeGeometry(
      [
        [0, 0],
        [0.05, 0.04],
        [0.025, 0.19],
        [-0.025, 0.19],
        [-0.05, 0.04],
      ],
      0.04,
      0.008
    ),
    mats.secondary
  );
  foreFin.position.set(0, 0.22, 0.22);
  foreFin.rotation.x = -0.35;
  head.add(foreFin);

  const brow = new THREE.Mesh(createSymmetricBrowBandGeometry(0.30, 0.33, 0.026, Math.PI * 0.62, 0.045), mats.secondary);
  brow.position.set(0, 0.105, 0.01);
  head.add(brow);

  const chin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 6), mats.primary);
  chin.rotation.x = Math.PI * 0.55;
  chin.position.set(0, -0.155, 0.27);
  head.add(chin);

  const cheekBlade = createExtrudedShapeGeometry(
    [[0, 0], [0.05, 0.05], [0.035, 0.14], [-0.03, 0.11], [-0.03, 0.01]],
    0.025,
    0.006
  );
  for (const s of [-1, 1]) {
    const ch = new THREE.Mesh(cheekBlade, mats.primary);
    ch.position.set(s * 0.23, -0.055, 0.15);
    ch.rotation.set(0.12, -s * 0.50, s * 0.10);
    head.add(ch);
  }

  const visor = createVisorScreen('vektor', mats, 0.305, 0.30, 0.34, 0.235, Math.PI * 0.54, 0.0, 0.012);
  head.add(visor);
  headEx.add(visor);

  const earJetUpper = createExtrudedShapeGeometry(
    [[0, 0], [0.055, 0.05], [0.11, 0.34], [0.04, 0.36], [-0.02, 0.14]],
    0.024,
    0.007
  );
  const earJetLower = createExtrudedShapeGeometry(
    [[0, 0], [0.06, 0.02], [0.18, 0.28], [0.07, 0.24], [-0.02, 0.08]],
    0.018,
    0.005
  );
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.06, 14), mats.secondary);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(s * 0.30, 0.01, 0);
    head.add(pod);

    const upperBlade = new THREE.Mesh(earJetUpper, mats.primary);
    upperBlade.position.set(s * 0.28, 0.19, -0.05);
    upperBlade.rotation.set(-0.38, s * 0.24, -s * 0.28);
    head.add(upperBlade);

    const lowerWing = new THREE.Mesh(earJetLower, mats.specialEnergy);
    lowerWing.position.set(s * 0.32, 0.12, -0.09);
    lowerWing.rotation.set(-0.42, s * 0.32, -s * 0.52);
    head.add(lowerWing);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const chestLathe = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -0.15),
      new THREE.Vector2(0.115, -0.14),
      new THREE.Vector2(0.14, -0.05),
      new THREE.Vector2(0.215, 0.06),
      new THREE.Vector2(0.20, 0.13),
      new THREE.Vector2(0.11, 0.15),
      new THREE.Vector2(0.01, 0.15),
    ],
    10
  );
  const chest = new THREE.Mesh(chestLathe, mats.torsoArmor);
  chest.scale.set(1.08, 1.0, 0.72);
  torso.add(chest);

  for (const s of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.12), mats.secondary);
    intake.position.set(s * 0.105, 0.095, 0.095);
    intake.rotation.set(0.18, -s * 0.25, -s * 0.22);
    torso.add(intake);
  }

  const hexRim = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.032, 6), mats.secondary);
  hexRim.rotation.x = Math.PI / 2;
  hexRim.position.set(0, 0.04, 0.152);
  torso.add(hexRim);

  const hexGem = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 6), mats.coreEmissive);
  hexGem.rotation.x = Math.PI / 2;
  hexGem.position.set(0, 0.04, 0.158);
  torso.add(hexGem);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 14), mats.chassis);
  neck.position.set(0, 0.16, 0);
  torso.add(neck);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.105, 0.09, 8), mats.secondary);
  pelvis.position.set(0, -0.165, 0);
  torso.add(pelvis);

  const wingBladeGeom = createExtrudedShapeGeometry(
    [[0, 0], [0.10, 0.12], [0.28, 0.56], [0.10, 0.46], [-0.03, 0.16]],
    0.018,
    0.005
  );
  for (const s of [-1, 1]) {
    const thrusterPod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 8), mats.secondary);
    thrusterPod.position.set(s * 0.11, 0.06, -0.16);
    thrusterPod.rotation.set(0.28, 0, -s * 0.28);
    torso.add(thrusterPod);

    const wing = new THREE.Mesh(wingBladeGeom, mats.specialEnergy);
    wing.name = 'wing_glow';
    wing.position.set(s * 0.25, 0.24, -0.22);
    wing.rotation.set(-0.24, -s * 0.26, -s * 0.48);
    torso.add(wing);
  }

  const buildVektorArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mats.chassis));

    const wingPauldron = new THREE.Mesh(
      createExtrudedShapeGeometry(
        [[0, -0.03], [0.14 * sign, 0.01], [0.19 * sign, 0.11], [0.06 * sign, 0.12], [-0.03 * sign, 0.05]],
        0.13,
        0.01
      ),
      mats.primary
    );
    wingPauldron.position.set(sign * 0.04, 0.03, 0);
    arm.add(wingPauldron);

    const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.145), mats.secondary);
    wingEdge.position.set(sign * 0.08, 0.08, 0);
    wingEdge.rotation.z = sign * 0.28;
    arm.add(wingEdge);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.10, 10), mats.chassis);
    bicep.position.y = -0.07;
    arm.add(bicep);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.15, 8), mats.gauntletArmor);
    forearm.position.y = -0.20;
    arm.add(forearm);

    const cuffFin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.09), mats.secondary);
    cuffFin.position.set(sign * 0.065, -0.19, -0.01);
    arm.add(cuffFin);

    const fist = createArticulatedFist(mats, sign, mats.secondary, 0.96);
    fist.position.y = -0.31;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildVektorLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.10, 10), mats.primary);
    thigh.position.y = -0.055;
    leg.add(thigh);

    const kneeFin = new THREE.Mesh(
      createExtrudedShapeGeometry([[-0.04, 0], [0.04, 0], [0.025, 0.11], [-0.025, 0.11]], 0.04, 0.006),
      mats.secondary
    );
    kneeFin.position.set(0, -0.11, 0.06);
    leg.add(kneeFin);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.084, 0.14, 10), mats.primary);
    shin.position.y = -0.195;
    leg.add(shin);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.045);

    const shoeMain = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.068, 0.21), mats.secondary);
    boot.add(shoeMain);

    const pointedToe = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.12, 6), mats.primary);
    pointedToe.rotation.x = Math.PI / 2;
    pointedToe.scale.set(1.0, 1.0, 0.58);
    pointedToe.position.set(0, -0.008, 0.14);
    boot.add(pointedToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.25), mats.treadSole);
    sole.position.set(0, -0.0375, 0.015);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'vektor', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildVektorArm('left'),
    buildVektorArm('right'),
    buildVektorLeg('left'),
    buildVektorLeg('right'),
  ]);
}
