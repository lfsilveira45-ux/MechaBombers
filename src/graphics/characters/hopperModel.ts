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
  createSpringGeometry,
  createExtrudedShapeGeometry,
  createSymmetricMohawkCrestGeometry,
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildHopperModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('hopper', 0xfacc15, 0x18181b, 0xff22aa, {
    primaryMetalness: 0.30,
    primaryRoughness: 0.16,
    secondaryMetalness: 0.65,
    secondaryRoughness: 0.28,
    coreColor: 0xff22aa,
    coreIntensity: 3.1,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 18), mats.helmetArmor);
  helm.scale.set(0.98, 0.96, 1.0);
  head.add(helm);

  const pinkCrest = new THREE.Mesh(
    createSymmetricMohawkCrestGeometry(0.294, 0.08, 0.022, Math.PI * 0.25, Math.PI * 0.85),
    mats.accent
  );
  head.add(pinkCrest);

  const visor = createVisorScreen('hopper', mats, 0.295, 0.29, 0.295, 0.235, Math.PI * 0.56, -0.01, 0.012);
  head.add(visor);
  headEx.add(visor);

  for (const s of [-1, 1]) {
    const earPod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.055, 14), mats.accent);
    earPod.rotation.z = Math.PI / 2;
    earPod.position.set(s * 0.28, 0.0, 0);
    head.add(earPod);
  }

  const earShellGeom = createExtrudedShapeGeometry(
    [[-0.06, 0], [0.06, 0], [0.11, 0.30], [0.05, 0.54], [-0.05, 0.54], [-0.10, 0.28]],
    0.036,
    0.01
  );
  const earInnerGeom = createExtrudedShapeGeometry(
    [[-0.035, 0.05], [0.035, 0.05], [0.065, 0.28], [0.028, 0.46], [-0.028, 0.46], [-0.06, 0.26]],
    0.024,
    0.006
  );

  for (const s of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.name = s < 0 ? 'leftEar' : 'rightEar';
    earPivot.position.set(s * 0.18, 0.24, -0.04);
    earPivot.rotation.set(-0.36, s * 0.18, -s * 0.45);

    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12), mats.accent);
    hinge.rotation.z = Math.PI / 2;
    earPivot.add(hinge);

    const outerEar = new THREE.Mesh(earShellGeom, mats.primary);
    outerEar.position.set(0, 0.27, 0);
    earPivot.add(outerEar);

    const innerEar = new THREE.Mesh(earInnerGeom, mats.coreEmissive);
    innerEar.position.set(0, 0.27, 0.018);
    earPivot.add(innerEar);

    head.add(earPivot);
    headEx.add(earPivot);
  }

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const slimLathe = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -0.15),
      new THREE.Vector2(0.14, -0.15),
      new THREE.Vector2(0.105, -0.06),
      new THREE.Vector2(0.175, 0.07),
      new THREE.Vector2(0.15, 0.14),
      new THREE.Vector2(0.01, 0.15),
    ],
    14
  );
  const slimBody = new THREE.Mesh(slimLathe, mats.torsoArmor);
  slimBody.scale.set(1.0, 1.0, 0.72);
  torso.add(slimBody);

  const magentaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), mats.coreEmissive);
  magentaCore.scale.set(1.1, 1.0, 0.55);
  magentaCore.position.set(0, 0.05, 0.135);
  torso.add(magentaCore);

  const slimBelt = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 16), mats.accent);
  slimBelt.rotation.x = Math.PI / 2;
  slimBelt.position.y = -0.14;
  torso.add(slimBelt);

  const tailFin = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.primary);
  tailFin.position.set(0, -0.10, -0.14);
  torso.add(tailFin);

  const buildHopperArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const ix = -sign * 0.04;
    const slimShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), mats.primary);
    slimShoulder.position.set(ix, 0.02, 0);
    arm.add(slimShoulder);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.11, 10), mats.chassis);
    upperArm.position.set(ix, -0.07, 0);
    arm.add(upperArm);

    const pinkElbow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mats.accent);
    pinkElbow.position.set(ix, -0.13, 0);
    arm.add(pinkElbow);

    const sleekCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.058, 0.14, 12), mats.gauntletArmor);
    sleekCuff.position.set(ix, -0.20, 0);
    arm.add(sleekCuff);

    const fist = createArticulatedFist(mats, sign, mats.primary, 0.92);
    fist.position.set(ix, -0.31, 0);
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildHopperLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), mats.chassis));

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.09, 12), mats.primary);
    thigh.position.y = -0.05;
    leg.add(thigh);

    const pinkKnee = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), mats.accent);
    pinkKnee.position.set(0, -0.105, 0.045);
    leg.add(pinkKnee);

    const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.145, 10), mats.chrome);
    pistonRod.position.y = -0.195;
    leg.add(pistonRod);

    const springMesh = new THREE.Mesh(createSpringGeometry(0.076, 0.018, 0.13, 3.5, 8, 32), mats.darkMetal);
    springMesh.position.y = -0.195;
    leg.add(springMesh);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.045);

    boot.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.072, 0.24), mats.primary));

    const roundedToe = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.172, 12), mats.primary);
    roundedToe.rotation.z = Math.PI / 2;
    roundedToe.position.set(0, -0.005, 0.11);
    boot.add(roundedToe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.035, 0.275), mats.treadSole);
    sole.position.set(0, -0.0375, 0.015);
    boot.add(sole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'hopper', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildHopperArm('left'),
    buildHopperArm('right'),
    buildHopperLeg('left'),
    buildHopperLeg('right'),
  ]);
}
