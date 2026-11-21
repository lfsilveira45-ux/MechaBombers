import * as THREE from 'three';
import { CharacterDef } from '../../game/constants';
import { getSproutBioTankTexture } from '../textureGenerator';
import {
  BASE_HEAD_Y,
  BASE_TORSO_Y,
  BASE_ARM_X,
  BASE_ARM_Y,
  BASE_LEG_X,
  BASE_LEG_Y,
  LimbAssembly,
  createCurvedLeafGeometry,
  createSymmetricMohawkCrestGeometry,
  createVisorScreen,
  createArticulatedFist,
  createMechaMaterials,
  finalizeCharacterModel,
} from './robotShared';

export function buildSproutModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createMechaMaterials('sprout', 0xf8fafc, 0x16a34a, 0x4ade80, {
    primaryMetalness: 0.16,
    primaryRoughness: 0.18,
    secondaryMetalness: 0.28,
    secondaryRoughness: 0.20,
    coreColor: 0x22ff55,
  });

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 26, 20), mats.helmetArmor);
  head.add(dome);

  const hoodBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.322, 0.028, 10, 28, Math.PI * 1.15),
    mats.secondary
  );
  hoodBand.rotation.set(Math.PI * 0.25, 0, -Math.PI * 0.075);
  hoodBand.position.set(0, 0.02, 0.01);
  head.add(hoodBand);

  const hoodCenter = new THREE.Mesh(createSymmetricMohawkCrestGeometry(0.322, 0.14, 0.022, Math.PI * 0.30, Math.PI * 0.85), mats.secondary);
  head.add(hoodCenter);

  const visor = createVisorScreen('sprout', mats, 0.324, 0.32, 0.324, 0.255, Math.PI * 0.56, -0.01, 0.012);
  head.add(visor);
  headEx.add(visor);

  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12, 0, Math.PI), mats.secondary);
    cup.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    cup.position.set(s * 0.30, 0.0, 0);
    head.add(cup);

    const innerOrb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), mats.coreEmissive);
    innerOrb.position.set(s * 0.355, 0.0, 0);
    head.add(innerOrb);
  }

  const sproutTop = new THREE.Group();
  sproutTop.position.set(0, 0.30, 0);
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.015, 0.10, 0),
    new THREE.Vector3(0.02, 0.20, -0.01),
  ]);
  sproutTop.add(new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 10, 0.028, 8, false), mats.secondary));

  const leafGeom = createCurvedLeafGeometry(0.15, 0.33, 0.020);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Mesh(leafGeom, mats.secondary);
    leaf.position.set(s * 0.14, 0.23, 0);
    leaf.rotation.set(-0.18, -s * 0.22, -s * 0.78);
    sproutTop.add(leaf);

    const midRib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.20, 0.026), mats.accent);
    midRib.position.set(s * 0.14, 0.23, 0);
    midRib.rotation.set(-0.18, -s * 0.22, -s * 0.78);
    sproutTop.add(midRib);
  }
  head.add(sproutTop);

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const capsuleLathe = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -0.17),
      new THREE.Vector2(0.16, -0.16),
      new THREE.Vector2(0.21, -0.05),
      new THREE.Vector2(0.215, 0.06),
      new THREE.Vector2(0.16, 0.14),
      new THREE.Vector2(0.01, 0.15),
    ],
    18
  );
  const capsuleBody = new THREE.Mesh(capsuleLathe, mats.torsoArmor);
  capsuleBody.scale.set(1.02, 1.0, 0.80);
  torso.add(capsuleBody);

  const greenCollar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 10, 18), mats.secondary);
  greenCollar.rotation.x = Math.PI / 2;
  greenCollar.position.set(0, 0.135, 0);
  torso.add(greenCollar);

  const bioGem = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), mats.coreEmissive);
  bioGem.scale.set(1, 1.1, 0.55);
  bioGem.position.set(0, 0.03, 0.175);
  torso.add(bioGem);

  const greenBelt = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 8, 18), mats.secondary);
  greenBelt.rotation.x = Math.PI / 2;
  greenBelt.position.set(0, -0.145, 0);
  torso.add(greenBelt);

  const tankTex = getSproutBioTankTexture();
  const tankMat = new THREE.MeshStandardMaterial({
    map: tankTex,
    emissiveMap: tankTex,
    emissive: 0x22c55e,
    emissiveIntensity: 1.45,
    roughness: 0.10,
    metalness: 0.15,
  });

  const tankGroup = new THREE.Group();
  tankGroup.position.set(-0.08, 0.10, -0.24);
  tankGroup.rotation.z = 0.06;

  const glassTank = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.40, 16), tankMat);
  glassTank.name = 'bio_tank_glow';
  tankGroup.add(glassTank);

  for (const cy of [-0.21, 0.21]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.055, 16), mats.secondary);
    cap.position.y = cy;
    tankGroup.add(cap);
  }
  for (let b = 0; b < 4; b++) {
    const ang = (b * Math.PI) / 2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), mats.chassis);
    bar.position.set(Math.cos(ang) * 0.122, 0, Math.sin(ang) * 0.122);
    tankGroup.add(bar);
  }
  torso.add(tankGroup);

  const buildSproutArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const berryPauldron = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), mats.secondary);
    berryPauldron.position.set(sign * 0.03, 0.025, 0);
    arm.add(berryPauldron);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 10), mats.primary);
    upperArm.position.y = -0.07;
    arm.add(upperArm);

    const bulbousCuff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), mats.secondary);
    bulbousCuff.scale.set(1.0, 1.28, 1.0);
    bulbousCuff.position.y = -0.20;
    arm.add(bulbousCuff);

    const wristTrim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 8, 14), mats.primary);
    wristTrim.rotation.x = Math.PI / 2;
    wristTrim.position.y = -0.255;
    arm.add(wristTrim);

    const fist = createArticulatedFist(mats, sign, mats.secondary, 0.98);
    fist.position.y = -0.315;
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  const buildSproutLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mats.primary);
    leg.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.06, 6, 12), mats.secondary);
    thigh.position.y = -0.065;
    leg.add(thigh);

    const roundKnee = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mats.primary);
    roundKnee.scale.set(1.0, 1.0, 0.6);
    roundKnee.position.set(0, -0.125, 0.055);
    leg.add(roundKnee);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.12, 14), mats.secondary);
    greave.position.y = -0.20;
    leg.add(greave);

    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.035);

    const toeDome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), mats.secondary);
    toeDome.scale.set(0.95, 0.65, 1.35);
    toeDome.position.set(0, -0.002, 0.025);
    boot.add(toeDome);

    const whiteSneakerSole = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.035, 0.245), mats.primary);
    whiteSneakerSole.position.set(0, -0.0375, 0.01);
    boot.add(whiteSneakerSole);

    leg.add(boot);
    return { group: leg, exclude: ex };
  };

  return finalizeCharacterModel(root, 'sprout', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildSproutArm('left'),
    buildSproutArm('right'),
    buildSproutLeg('left'),
    buildSproutLeg('right'),
  ]);
}
