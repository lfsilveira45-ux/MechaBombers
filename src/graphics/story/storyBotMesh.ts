/**
 * MechaBombers - Custom Simple Thematic Mecha Bots (NON-Roster Enemies & Ship Crew)
 * Builds distinct lightweight multi-part mecha droids in sector theme colors
 * so Story Mode never reuses any of the 10 playable MechaBombers characters as enemies.
 */

import * as THREE from 'three';
import type { StoryMinionArchetype } from '../../game/story/storyTypes';

function buildPartGroup(name: string, mesh: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.add(mesh);
  return g;
}

export function createStoryBotMesh(
  archetype: StoryMinionArchetype,
  primaryHex: string,
  secondaryHex: string,
  visorHex: string
): THREE.Group {
  const root = new THREE.Group();
  root.name = `story_bot_${archetype}`;
  root.userData.isStoryCustomMesh = true;
  root.userData.storyArchetype = archetype;

  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    metalness: archetype === 'tank' ? 0.55 : 0.35,
    roughness: archetype === 'tank' ? 0.36 : 0.42,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    metalness: 0.48,
    roughness: 0.32,
  });
  const darkJointMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.7,
    roughness: 0.42,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorHex,
    emissive: visorHex,
    emissiveIntensity: 1.55,
    roughness: 0.16,
  });

  // Grounding feet / Legs
  const legW = archetype === 'tank' ? 0.16 : 0.13;
  const legH = archetype === 'scout' ? 0.30 : 0.26;
  const legGeo = new THREE.BoxGeometry(legW, legH, legW * 1.15);

  const leftLeg = new THREE.Group();
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.15, 0.28, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, darkJointMat);
  leftLegMesh.position.y = -0.14;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.15, 0.28, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, darkJointMat);
  rightLegMesh.position.y = -0.14;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  root.add(rightLeg);

  // Chassis Torso
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.48, 0);

  if (archetype === 'tank') {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.40, 0.44), primaryMat);
    chest.castShadow = true;
    torso.add(chest);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.48), secondaryMat);
    torso.add(chestPlate);
  } else if (archetype === 'striker') {
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 6), primaryMat);
    chest.castShadow = true;
    torso.add(chest);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.28, 0.30), secondaryMat);
    fin.position.set(0, 0.06, -0.14);
    torso.add(fin);
  } else if (archetype === 'scout') {
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.17, 0.34, 10), primaryMat);
    chest.castShadow = true;
    torso.add(chest);
    const jetpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.16), secondaryMat);
    jetpack.position.set(0, 0.02, -0.2);
    torso.add(jetpack);
  } else {
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.36, 12), primaryMat);
    chest.castShadow = true;
    torso.add(chest);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.08, 12), secondaryMat);
    belt.position.y = -0.12;
    torso.add(belt);
  }
  root.add(torso);

  // Arms
  const armGeo =
    archetype === 'tank'
      ? new THREE.BoxGeometry(0.16, 0.30, 0.16)
      : new THREE.CylinderGeometry(0.065, 0.075, 0.28, 8);
  const leftArm = new THREE.Group();
  leftArm.name = 'leftArm';
  leftArm.position.set(archetype === 'tank' ? -0.36 : -0.30, 0.56, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, secondaryMat);
  leftArmMesh.position.y = -0.12;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.name = 'rightArm';
  rightArm.position.set(archetype === 'tank' ? 0.36 : 0.30, 0.56, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, secondaryMat);
  rightArmMesh.position.y = -0.12;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);
  root.add(rightArm);

  // Head + Visor + Archetype Silhouette Accessory
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.84, 0);

  if (archetype === 'tank') {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.38), primaryMat);
    dome.castShadow = true;
    head.add(dome);
    const cyclops = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), visorMat);
    cyclops.rotation.x = Math.PI * 0.5;
    cyclops.position.set(0, 0.02, 0.18);
    head.add(cyclops);
  } else if (archetype === 'striker') {
    const helm = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), primaryMat);
    helm.scale.set(1.05, 0.92, 1.12);
    helm.castShadow = true;
    head.add(helm);
    const visorBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.12), visorMat);
    visorBar.position.set(0, 0.02, 0.19);
    head.add(visorBar);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), secondaryMat);
    crest.position.set(0, 0.25, 0);
    head.add(crest);
  } else if (archetype === 'scout') {
    const podHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), primaryMat);
    podHead.castShadow = true;
    head.add(podHead);
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.11, 0.12), visorMat);
    goggles.position.set(0, 0.02, 0.17);
    head.add(goggles);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.20, 6), secondaryMat);
      ear.position.set(s * 0.18, 0.18, 0);
      ear.rotation.z = -s * 0.35;
      head.add(ear);
    }
  } else {
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.30, 14), primaryMat);
    dome.castShadow = true;
    head.add(dome);
    const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.10), visorMat);
    visorBand.position.set(0, 0.02, 0.18);
    head.add(visorBand);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.20, 6), secondaryMat);
    antenna.position.set(0, 0.24, 0);
    head.add(antenna);
    const tipOrb = buildPartGroup('tipOrb', new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), visorMat));
    tipOrb.position.set(0, 0.35, 0);
    head.add(tipOrb);
  }

  root.add(head);
  return root;
}
