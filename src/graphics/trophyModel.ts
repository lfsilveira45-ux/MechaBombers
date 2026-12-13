/**
 * MechaBombers - 3D Golden Trophy
 * "Os pontos são troféus em 3D, dourados em ouro reluzente.
 * O troféu deve ser composto por uma base de fumaça com fogo com uma bomba em cima,
 * como se a bomba tivesse explodido e congelada nesse momento, se transformando no troféu dourado."
 */

import * as THREE from 'three';
import { createStylizedMaterial } from './stylizedLighting';

// Reusable geometries (flagged as shared cache so scene cleanup never disposes them)
const sphereGeom = new THREE.SphereGeometry(1, 24, 24);
sphereGeom.userData.isSharedCache = true;
const cylinderGeom = new THREE.CylinderGeometry(1, 1, 1, 24);
cylinderGeom.userData.isSharedCache = true;
const coneGeom = new THREE.ConeGeometry(1, 1, 24);
coneGeom.userData.isSharedCache = true;

export function createGoldenTrophyMesh(scale = 1.0): THREE.Group {
  const trophy = new THREE.Group();
  trophy.name = 'golden_trophy';

  // Stylized polished gold material (zero cubemap dependency)
  const goldMat = createStylizedMaterial('chrome_gold', {
    color: 0xffd700,
    metalness: 0.95,
    roughness: 0.12,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
  });

  // Stylized bright gold highlight material
  const goldGlossMat = createStylizedMaterial('chrome_gold', {
    color: 0xfffbeb,
    metalness: 0.98,
    roughness: 0.05,
    emissive: 0xfef08a,
    emissiveIntensity: 0.5,
  });

  // Dark burnished gold pedestal plinth
  const plinthMat = createStylizedMaterial('metal', {
    color: 0x78350f,
    metalness: 0.9,
    roughness: 0.25,
  });

  // 1. Plinth / Pedestal Stand (octagonal/cylindrical bevel)
  const basePlinth = new THREE.Mesh(cylinderGeom, plinthMat);
  basePlinth.scale.set(0.38, 0.08, 0.38);
  basePlinth.position.y = 0.04;
  basePlinth.castShadow = true;
  trophy.add(basePlinth);

  const baseRing = new THREE.Mesh(cylinderGeom, goldGlossMat);
  baseRing.scale.set(0.35, 0.04, 0.35);
  baseRing.position.y = 0.09;
  trophy.add(baseRing);

  // 2. Frozen Smoke & Fire Explosion Base (Nuvens de fumaça e labaredas douradas congeladas)
  const blastGroup = new THREE.Group();
  blastGroup.name = 'blast_base';

  // Clusters of billowing golden smoke spheres
  const smokeOffsets = [
    { x: -0.16, y: 0.18, z: -0.12, r: 0.16 },
    { x: 0.18, y: 0.19, z: -0.10, r: 0.17 },
    { x: -0.12, y: 0.21, z: 0.16, r: 0.15 },
    { x: 0.15, y: 0.20, z: 0.14, r: 0.16 },
    { x: 0.0, y: 0.24, z: -0.18, r: 0.14 },
    { x: -0.22, y: 0.16, z: 0.02, r: 0.15 },
    { x: 0.22, y: 0.17, z: 0.01, r: 0.15 },
    { x: 0.0, y: 0.27, z: 0.19, r: 0.14 },
  ];

  smokeOffsets.forEach((s) => {
    const puff = new THREE.Mesh(sphereGeom, goldMat);
    puff.scale.setScalar(s.r);
    puff.position.set(s.x, s.y, s.z);
    puff.castShadow = true;
    blastGroup.add(puff);
  });

  // Upward curling frozen golden flame tongues (curved rising cones)
  const flameTongues = [
    { x: -0.18, y: 0.32, z: -0.05, rx: 0.2, rz: 0.35, h: 0.28, w: 0.07 },
    { x: 0.19, y: 0.33, z: -0.04, rx: 0.15, rz: -0.35, h: 0.30, w: 0.07 },
    { x: -0.05, y: 0.34, z: 0.18, rx: -0.35, rz: 0.1, h: 0.26, w: 0.065 },
    { x: 0.06, y: 0.35, z: -0.17, rx: 0.35, rz: -0.1, h: 0.28, w: 0.065 },
    { x: 0.12, y: 0.36, z: 0.14, rx: -0.25, rz: -0.25, h: 0.27, w: 0.06 },
    { x: -0.14, y: 0.35, z: 0.12, rx: -0.25, rz: 0.25, h: 0.27, w: 0.06 },
  ];

  flameTongues.forEach((f) => {
    const flame = new THREE.Mesh(coneGeom, goldGlossMat);
    flame.scale.set(f.w, f.h, f.w);
    flame.rotation.x = f.rx;
    flame.rotation.z = f.rz;
    flame.position.set(f.x, f.y, f.z);
    flame.castShadow = true;
    blastGroup.add(flame);
  });

  trophy.add(blastGroup);

  // 3. Classic Bomberman Bomb Perched Atop the Frozen Blast
  const bombGroup = new THREE.Group();
  bombGroup.name = 'bomb_head';
  bombGroup.position.set(0, 0.52, 0);

  // Gleaming golden spherical bomb body
  const bombSphere = new THREE.Mesh(sphereGeom, goldGlossMat);
  bombSphere.scale.set(0.24, 0.24, 0.24);
  bombSphere.castShadow = true;
  bombGroup.add(bombSphere);

  // Gold cylindrical fuse neck collar
  const fuseNeck = new THREE.Mesh(cylinderGeom, goldMat);
  fuseNeck.scale.set(0.08, 0.06, 0.08);
  fuseNeck.position.set(0, 0.23, 0);
  bombGroup.add(fuseNeck);

  // Gold coiled fuse rope
  const fuseRope = new THREE.Mesh(cylinderGeom, goldMat);
  fuseRope.scale.set(0.025, 0.1, 0.025);
  fuseRope.rotation.z = 0.25;
  fuseRope.position.set(0.02, 0.29, 0);
  bombGroup.add(fuseRope);

  // Golden frozen spark star at the tip of the fuse
  const sparkStar = new THREE.Mesh(sphereGeom, goldGlossMat);
  sparkStar.scale.set(0.05, 0.05, 0.05);
  sparkStar.position.set(0.05, 0.35, 0);
  bombGroup.add(sparkStar);

  // Embossed golden 4-point star on front of bomb
  const starFront = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.06, 0),
    goldGlossMat
  );
  starFront.position.set(0, 0.02, 0.24);
  starFront.rotation.y = Math.PI / 4;
  bombGroup.add(starFront);

  trophy.add(bombGroup);

  // Master scale
  trophy.scale.setScalar(scale);

  trophy.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });

  return trophy;
}
