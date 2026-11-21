import * as THREE from 'three';
import { getRubberBombTexture } from '../textureGenerator';
import { attachInvertedHullOutline } from '../outlineUtils';
import { markShared, sphereGeom, cylinderGeom } from './sharedCache';

// Shared Bomb Geometries & Materials
const bombCollarFlangeGeom = markShared(new THREE.TorusGeometry(0.12, 0.022, 8, 20));
const bombSparkOuterGeom = markShared(new THREE.IcosahedronGeometry(0.075, 0));
const bombSparkInnerGeom = markShared(new THREE.OctahedronGeometry(0.045, 0));
const bombColossalRingGeom = markShared(new THREE.TorusGeometry(0.44, 0.035, 8, 24));
const bombPrismaticGlowGeom = markShared(new THREE.OctahedronGeometry(0.48));

const cachedColoredBombMats = new Map<string, THREE.MeshStandardMaterial>();

function getSolidBombMaterial(colorHex?: string): THREE.MeshStandardMaterial {
  const key = colorHex || 'default';
  let mat = cachedColoredBombMats.get(key);
  if (!mat) {
    const color = colorHex || '#1e293b';
    mat = markShared(
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: colorHex ? 0.14 : 0.04,
        roughness: 0.24,
        metalness: 0.36,
      })
    );
    cachedColoredBombMats.set(key, mat);
  }
  return mat;
}

let cachedStdBombMats: {
  iron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  fuse: THREE.MeshStandardMaterial;
  spark: THREE.MeshBasicMaterial;
  sparkHot: THREE.MeshBasicMaterial;
  colossal: THREE.MeshBasicMaterial;
  lightning: THREE.MeshBasicMaterial;
  prismatic: THREE.MeshBasicMaterial;
} | null = null;

function getStdBombMats() {
  if (!cachedStdBombMats) {
    cachedStdBombMats = {
      iron: getSolidBombMaterial(),
      brass: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.22,
        metalness: 0.85,
      }),
      fuse: new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.75,
      }),
      spark: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      sparkHot: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      colossal: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      lightning: new THREE.MeshBasicMaterial({ color: 0xff6600, wireframe: true, transparent: true, opacity: 0.85 }),
      prismatic: new THREE.MeshBasicMaterial({ color: 0x06b6d4, wireframe: true, transparent: true, opacity: 0.8 }),
    };
    Object.values(cachedStdBombMats).forEach(markShared);
  }
  return cachedStdBombMats;
}

/**
 * Build 3D Solid Colored Bomb Model with Brass Collar & Smoking Fuse
 */
export function createBombMesh(colorHex?: string): THREE.Group {
  const bombGroup = new THREE.Group();
  const mats = getStdBombMats();

  const sphereMat = colorHex ? getSolidBombMaterial(colorHex) : mats.iron;

  const sphere = new THREE.Mesh(sphereGeom, sphereMat);
  sphere.scale.set(0.38, 0.38, 0.38);
  sphere.position.y = 0.38;
  sphere.castShadow = false;
  sphere.name = 'bombSphere';
  bombGroup.add(sphere);

  // Brass collar with beveled flange
  const collar = new THREE.Mesh(cylinderGeom, mats.brass);
  collar.scale.set(0.12, 0.09, 0.12);
  collar.position.y = 0.74;
  bombGroup.add(collar);

  const collarFlange = new THREE.Mesh(bombCollarFlangeGeom, mats.brass);
  collarFlange.rotation.x = Math.PI / 2;
  collarFlange.position.y = 0.76;
  bombGroup.add(collarFlange);

  // Curved segmented fuse
  const fuseCurve = new THREE.Group();
  fuseCurve.name = 'fuseCurve';
  const seg1 = new THREE.Mesh(cylinderGeom, mats.fuse);
  seg1.scale.set(0.024, 0.08, 0.024);
  seg1.position.set(0.01, 0.81, 0);
  seg1.rotation.z = 0.2;
  fuseCurve.add(seg1);

  const seg2 = new THREE.Mesh(cylinderGeom, mats.fuse);
  seg2.scale.set(0.022, 0.08, 0.022);
  seg2.position.set(0.04, 0.87, 0);
  seg2.rotation.z = 0.55;
  fuseCurve.add(seg2);
  bombGroup.add(fuseCurve);

  // Spark burst (compound starburst)
  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0.08, 0.92, 0);

  const sparkOuter = new THREE.Mesh(bombSparkOuterGeom, mats.spark);
  sparkOuter.name = 'sparkOuter';
  sparkGroup.add(sparkOuter);

  const sparkInner = new THREE.Mesh(bombSparkInnerGeom, mats.sparkHot);
  sparkInner.name = 'sparkInner';
  sparkGroup.add(sparkInner);

  bombGroup.add(sparkGroup);

  const colossalRing = new THREE.Mesh(bombColossalRingGeom, mats.colossal);
  colossalRing.name = 'colossalRing';
  colossalRing.rotation.x = Math.PI / 2;
  colossalRing.position.y = 0.38;
  colossalRing.visible = false;
  bombGroup.add(colossalRing);

  const lightningAura = new THREE.Mesh(sphereGeom, mats.lightning);
  lightningAura.name = 'lightningAura';
  lightningAura.scale.set(0.46, 0.46, 0.46);
  lightningAura.position.y = 0.38;
  lightningAura.visible = false;
  bombGroup.add(lightningAura);

  const prismaticGlow = new THREE.Mesh(bombPrismaticGlowGeom, mats.prismatic);
  prismaticGlow.name = 'prismaticGlow';
  prismaticGlow.position.y = 0.38;
  prismaticGlow.visible = false;
  bombGroup.add(prismaticGlow);

  attachInvertedHullOutline(bombGroup, 1.04, 0x05050b);

  return bombGroup;
}

// Shared Volcano, Sprout & Shock Bomb Geometries/Materials
const volcanoConeGeom = markShared(new THREE.CylinderGeometry(0.18, 0.44, 0.65, 12));
const volcanoFissureGeom = markShared(new THREE.CylinderGeometry(0.185, 0.445, 0.63, 12));
const volcanoRimGeom = markShared(new THREE.TorusGeometry(0.18, 0.038, 8, 20));
const volcanoCalderaGeom = markShared(new THREE.SphereGeometry(0.16, 12, 10));
const volcanoSparkOuterGeom = markShared(new THREE.IcosahedronGeometry(0.08, 0));
const volcanoSparkInnerGeom = markShared(new THREE.OctahedronGeometry(0.05, 0));
const volcanoRockMat = markShared(new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: 0.92, metalness: 0.15 }));
const volcanoMagmaFissureMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff3b00, wireframe: true }));
const volcanoCraterLavaMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff5500 }));
const volcanoSparkOuterMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff7700 }));
const volcanoSparkInnerMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffea00 }));

/**
 * Bastion Volcano Bomb (3D Volcanic caldera with molten fissures and bubbling crater)
 */
export function createVolcanoBombMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'volcano_bomb';

  const cone = new THREE.Mesh(volcanoConeGeom, volcanoRockMat);
  cone.position.y = 0.32;
  group.add(cone);

  const fissures = new THREE.Mesh(volcanoFissureGeom, volcanoMagmaFissureMat);
  fissures.position.y = 0.32;
  group.add(fissures);

  const craterRim = new THREE.Mesh(volcanoRimGeom, volcanoRockMat);
  craterRim.rotation.x = Math.PI / 2;
  craterRim.position.y = 0.64;
  group.add(craterRim);

  const caldera = new THREE.Mesh(volcanoCalderaGeom, volcanoCraterLavaMat);
  caldera.scale.set(1.0, 0.45, 1.0);
  caldera.position.y = 0.60;
  caldera.name = 'caldera';
  group.add(caldera);

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0, 0.72, 0);
  sparkGroup.add(new THREE.Mesh(volcanoSparkOuterGeom, volcanoSparkOuterMat));
  sparkGroup.add(new THREE.Mesh(volcanoSparkInnerGeom, volcanoSparkInnerMat));
  group.add(sparkGroup);

  attachInvertedHullOutline(group, 1.04, 0x05050b);

  return group;
}

const sproutMoundGeom = markShared(new THREE.SphereGeometry(0.26, 12, 8));
const sproutStemGeom = markShared(new THREE.CylinderGeometry(0.022, 0.026, 0.32, 8));
const sproutLeafGeom = markShared(new THREE.SphereGeometry(0.09, 8, 8));
const sproutSensorGeom = markShared(new THREE.SphereGeometry(0.03, 8, 8));
const sproutTurfMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2b180d, roughness: 0.95 }));
const sproutStemMat = markShared(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }));
const sproutLeafMat = markShared(new THREE.MeshStandardMaterial({
  color: 0x4ade80,
  emissive: 0x22c55e,
  emissiveIntensity: 0.6,
  roughness: 0.3,
}));
const sproutSensorMat = markShared(new THREE.MeshBasicMaterial({ color: 0x22c55e }));

/**
 * Sprout Buried Landmine (Turf mound with a 2-leaf plant sprout extending above ground)
 */
export function createSproutMineMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'sprout_mine';

  const mound = new THREE.Mesh(sproutMoundGeom, sproutTurfMat);
  mound.scale.set(1.0, 0.45, 1.0);
  mound.position.y = 0.08;
  group.add(mound);

  const stem = new THREE.Mesh(sproutStemGeom, sproutStemMat);
  stem.position.y = 0.24;
  group.add(stem);

  const leaf1 = new THREE.Mesh(sproutLeafGeom, sproutLeafMat);
  leaf1.scale.set(0.35, 0.12, 0.9);
  leaf1.position.set(0.06, 0.38, 0);
  leaf1.rotation.set(0.2, 0, 0.65);
  leaf1.name = 'leaf1';
  group.add(leaf1);

  const leaf2 = new THREE.Mesh(sproutLeafGeom, sproutLeafMat);
  leaf2.scale.set(0.35, 0.12, 0.9);
  leaf2.position.set(-0.06, 0.38, 0);
  leaf2.rotation.set(-0.2, 0, -0.65);
  leaf2.name = 'leaf2';
  group.add(leaf2);

  const sensor = new THREE.Mesh(sproutSensorGeom, sproutSensorMat);
  sensor.position.set(0, 0.39, 0);
  sensor.name = 'mineSensor';
  group.add(sensor);

  attachInvertedHullOutline(group, 1.04, 0x05050b);

  return group;
}

const shockBombSparkGeoms = [
  markShared(new THREE.OctahedronGeometry(0.028, 0)),
  markShared(new THREE.OctahedronGeometry(0.040, 0)),
  markShared(new THREE.OctahedronGeometry(0.052, 0)),
];
const shockBombSparkMats = [
  markShared(new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.92 })),
  markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })),
  markShared(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 })),
  markShared(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.92 })),
];
const shockBombLineGeom = markShared((() => {
  const linePoints: number[] = [];
  for (let l = 0; l < 8; l++) {
    const a1 = (l * Math.PI) / 4;
    const a2 = a1 + 0.45;
    linePoints.push(
      Math.cos(a1) * 0.44, ((l % 3) - 1) * 0.15, Math.sin(a1) * 0.44,
      Math.cos(a1 + 0.22) * 0.48, ((l % 2) - 0.5) * 0.25, Math.sin(a1 + 0.22) * 0.48,
      Math.cos(a1 + 0.22) * 0.48, ((l % 2) - 0.5) * 0.25, Math.sin(a1 + 0.22) * 0.48,
      Math.cos(a2) * 0.43, -((l % 3) - 1) * 0.15, Math.sin(a2) * 0.43
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(linePoints, 3));
  return g;
})());
const shockBombLineMat = markShared(new THREE.LineBasicMaterial({
  color: 0x00f0ff,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
}));

let cachedShockBombMats: {
  iron: THREE.MeshStandardMaterial;
  cyan: THREE.MeshStandardMaterial;
  collar: THREE.MeshStandardMaterial;
  fuse: THREE.MeshStandardMaterial;
  spark: THREE.MeshBasicMaterial;
  sparkHot: THREE.MeshBasicMaterial;
} | null = null;

function getShockBombMats() {
  if (!cachedShockBombMats) {
    cachedShockBombMats = {
      iron: new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.75,
        metalness: 0.65,
        roughness: 0.20,
      }),
      cyan: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
        metalness: 0.90,
        roughness: 0.14,
      }),
      collar: new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        metalness: 0.92,
        roughness: 0.12,
      }),
      fuse: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.75 }),
      spark: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
      sparkHot: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    };
    Object.values(cachedShockBombMats).forEach(markShared);
  }
  return cachedShockBombMats;
}

/**
 * Fuse Electric Blue Shock Bomb:
 * Solid electric blue metallic sphere with frantic electric sparks buzzing around it.
 */
export function createShockBombMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shock_bomb';
  const mats = getShockBombMats();

  const sphere = new THREE.Mesh(sphereGeom, mats.iron);
  sphere.scale.set(0.38, 0.38, 0.38);
  sphere.position.y = 0.38;
  sphere.castShadow = false;
  sphere.name = 'bombSphere';
  group.add(sphere);

  const collar = new THREE.Mesh(cylinderGeom, mats.collar);
  collar.scale.set(0.12, 0.09, 0.12);
  collar.position.y = 0.74;
  group.add(collar);

  const collarFlange = new THREE.Mesh(bombCollarFlangeGeom, mats.collar);
  collarFlange.rotation.x = Math.PI / 2;
  collarFlange.position.y = 0.76;
  group.add(collarFlange);

  const fuseCurve = new THREE.Group();
  fuseCurve.name = 'fuseCurve';
  const seg1 = new THREE.Mesh(cylinderGeom, mats.fuse);
  seg1.scale.set(0.024, 0.08, 0.024);
  seg1.position.set(0.01, 0.81, 0);
  seg1.rotation.z = 0.2;
  fuseCurve.add(seg1);

  const seg2 = new THREE.Mesh(cylinderGeom, mats.fuse);
  seg2.scale.set(0.022, 0.08, 0.022);
  seg2.position.set(0.04, 0.87, 0);
  seg2.rotation.z = 0.55;
  fuseCurve.add(seg2);
  group.add(fuseCurve);

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0.08, 0.92, 0);

  const sparkOuter = new THREE.Mesh(bombSparkOuterGeom, mats.spark);
  sparkOuter.name = 'sparkOuter';
  sparkGroup.add(sparkOuter);

  const sparkInner = new THREE.Mesh(bombSparkInnerGeom, mats.sparkHot);
  sparkInner.name = 'sparkInner';
  sparkGroup.add(sparkInner);
  group.add(sparkGroup);

  const electricSparks = new THREE.Group();
  electricSparks.name = 'electricSparks';
  electricSparks.position.y = 0.38;

  for (let s = 0; s < 10; s++) {
    const sparkMesh = new THREE.Mesh(
      shockBombSparkGeoms[s % shockBombSparkGeoms.length],
      shockBombSparkMats[s % shockBombSparkMats.length]
    );
    sparkMesh.name = `fuseBombSpark_${s}`;
    const ang = (s * Math.PI * 2) / 10;
    const rad = 0.44 + (s % 2) * 0.08;
    sparkMesh.position.set(Math.cos(ang) * rad, ((s % 4) - 1.5) * 0.16, Math.sin(ang) * rad);
    electricSparks.add(sparkMesh);
  }

  const shockLines = new THREE.LineSegments(shockBombLineGeom, shockBombLineMat);
  shockLines.name = 'shockLines';
  electricSparks.add(shockLines);

  group.add(electricSparks);

  attachInvertedHullOutline(group, 1.04, 0x05050b);

  return group;
}

// Shared Rubber Bomb Geometries & Materials
const rubberRibGeom = markShared(new THREE.TorusGeometry(0.38, 0.024, 8, 28));
let cachedRubberBombMats: {
  jelly: THREE.MeshStandardMaterial;
  core: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  cord: THREE.MeshStandardMaterial;
  spark: THREE.MeshBasicMaterial;
  sparkInner: THREE.MeshBasicMaterial;
} | null = null;

function getRubberBombMats() {
  if (!cachedRubberBombMats) {
    cachedRubberBombMats = {
      jelly: new THREE.MeshStandardMaterial({
        map: getRubberBombTexture(),
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.42,
        roughness: 0.08,
        metalness: 0.12,
        transparent: true,
        opacity: 0.92,
      }),
      core: new THREE.MeshStandardMaterial({
        color: 0x6ee7b7,
        emissive: 0x10b981,
        emissiveIntensity: 0.65,
        roughness: 0.15,
      }),
      brass: new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.15 }),
      cord: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 }),
      spark: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      sparkInner: new THREE.MeshBasicMaterial({ color: 0x6ee7b7 }),
    };
    Object.values(cachedRubberBombMats).forEach(markShared);
  }
  return cachedRubberBombMats;
}

/**
 * High-Definition Rubber / Jelly Bomb 3D Mesh
 */
export function createRubberBombMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'rubber_bomb';
  const mats = getRubberBombMats();

  const sphere = new THREE.Mesh(sphereGeom, mats.jelly);
  sphere.scale.set(0.38, 0.38, 0.38);
  sphere.position.y = 0.38;
  sphere.castShadow = false;
  sphere.name = 'bombSphere';
  group.add(sphere);

  const innerCore = new THREE.Mesh(sphereGeom, mats.core);
  innerCore.scale.set(0.24, 0.24, 0.24);
  innerCore.name = 'jellyCore';
  sphere.add(innerCore);

  const rubberRib = new THREE.Mesh(rubberRibGeom, mats.brass);
  rubberRib.rotation.x = Math.PI / 2;
  sphere.add(rubberRib);

  const collar = new THREE.Mesh(cylinderGeom, mats.brass);
  collar.scale.set(0.12, 0.09, 0.12);
  collar.position.y = 0.74;
  group.add(collar);

  const collarFlange = new THREE.Mesh(bombCollarFlangeGeom, mats.brass);
  collarFlange.rotation.x = Math.PI / 2;
  collarFlange.position.y = 0.76;
  group.add(collarFlange);

  const cordCurveGroup = new THREE.Group();
  cordCurveGroup.name = 'fuseCurve';

  const cord1 = new THREE.Mesh(cylinderGeom, mats.cord);
  cord1.scale.set(0.026, 0.09, 0.026);
  cord1.position.set(0.02, 0.81, 0);
  cord1.rotation.z = 0.35;
  cordCurveGroup.add(cord1);

  const cord2 = new THREE.Mesh(cylinderGeom, mats.cord);
  cord2.scale.set(0.024, 0.10, 0.024);
  cord2.position.set(0.06, 0.88, 0.02);
  cord2.rotation.z = 0.85;
  cordCurveGroup.add(cord2);

  const cord3 = new THREE.Mesh(cylinderGeom, mats.cord);
  cord3.scale.set(0.022, 0.08, 0.022);
  cord3.position.set(0.12, 0.90, 0.03);
  cord3.rotation.z = 1.35;
  cordCurveGroup.add(cord3);

  group.add(cordCurveGroup);

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0.16, 0.90, 0.03);
  sparkGroup.add(new THREE.Mesh(bombSparkOuterGeom, mats.spark));
  sparkGroup.add(new THREE.Mesh(bombSparkInnerGeom, mats.sparkInner));
  group.add(sparkGroup);

  attachInvertedHullOutline(group, 1.04, 0x05050b);

  return group;
}
