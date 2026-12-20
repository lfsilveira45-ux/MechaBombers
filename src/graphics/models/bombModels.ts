import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CharacterId } from '../../game/types';
import {
  getVolcanoBombTextures,
  getSproutTurfTextures,
  getSproutLeafTexture,
  getLavaFlowTexture,
  getLavaFlowEmissiveTexture,
  getLavaFlowNormalTexture,
} from '../textureGenerator';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import { markShared, medSphereGeom, lowSphereGeom, lowCylinderGeom } from './sharedCache';
import {
  createStylizedMaterial,
  consolidateSolidMaterialsForBatching,
  cleanupMergedVertexClones,
} from '../stylizedLighting';
import {
  createLatheProfile,
  createLoftedTubeGeometry,
} from './sculptUtils';

// Shared Bomb Geometries & Materials
const bombCollarFlangeGeom = markShared(new THREE.TorusGeometry(0.12, 0.022, 6, 16));
const bombSparkOuterGeom = markShared(new THREE.IcosahedronGeometry(0.075, 0));
const bombSparkInnerGeom = markShared(new THREE.OctahedronGeometry(0.045, 0));
const bombColossalRingGeom = markShared(new THREE.TorusGeometry(0.44, 0.035, 6, 18));
const bombPrismaticGlowGeom = markShared(new THREE.OctahedronGeometry(0.48));

const DYNAMIC_BOMB_PART_NAMES = new Set([
  'spark',
  'bombSphere',
  'novaMissileBody',
  'caldera',
  'leaf1',
  'leaf2',
  'mineSensor',
  'electricSparks',
  'shockLines',
  'colossalRing',
  'lightningAura',
  'prismaticGlow',
]);

function finalizeBombTemplate(group: THREE.Group): THREE.Group {
  attachInvertedHullOutline(group, 1.04, 0x05050b);

  const exclude = new Set<THREE.Object3D>();
  group.traverse((obj) => {
    if (obj !== group && DYNAMIC_BOMB_PART_NAMES.has(obj.name)) {
      exclude.add(obj);
    }
  });

  const createdGeoms: THREE.BufferGeometry[] = [];
  const trackedClones = consolidateSolidMaterialsForBatching(group, exclude);
  mergeStaticGroupMeshes(group, exclude, createdGeoms);
  cleanupMergedVertexClones(trackedClones);
  for (let i = 0; i < createdGeoms.length; i++) {
    createdGeoms[i].userData.isSharedCache = true;
  }
  group.traverse((obj) => {
    if (obj !== group && !DYNAMIC_BOMB_PART_NAMES.has(obj.name)) {
      let underDynamic = false;
      let p = obj.parent;
      while (p && p !== group) {
        if (DYNAMIC_BOMB_PART_NAMES.has(p.name)) {
          underDynamic = true;
          break;
        }
        p = p.parent;
      }
      if (!underDynamic) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
      }
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.geometry) mesh.geometry.userData.isSharedCache = true;
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        for (let mi = 0; mi < mat.length; mi++) {
          if (mat[mi]) mat[mi].userData.isSharedCache = true;
        }
      } else if (mat) {
        mat.userData.isSharedCache = true;
      }
    }
  });
  return group;
}

const stdBombTemplateCache = new Map<string, THREE.Group>();
let volcanoBombTemplate: THREE.Group | null = null;
let sproutMineTemplate: THREE.Group | null = null;
let shockBombTemplate: THREE.Group | null = null;
let rubberBombTemplate: THREE.Group | null = null;
let novaMissileBombTemplate: THREE.Group | null = null;

const cachedColoredBombMats = new Map<string, THREE.MeshStandardMaterial>();

function getCharacterBombMaterial(colorHex?: string): THREE.MeshStandardMaterial {
  const matKey = colorHex || 'default';
  let mat = cachedColoredBombMats.get(matKey);
  if (!mat) {
    mat = markShared(
      createStylizedMaterial('painted_armor', {
        color: colorHex || 0x1e293b,
        ...(colorHex
          ? {
              emissive: colorHex,
              emissiveIntensity: 0.36,
            }
          : {}),
        roughness: 0.2,
        metalness: 0.22,
      })
    );
    cachedColoredBombMats.set(matKey, mat);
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
      iron: getCharacterBombMaterial(),
      brass: createStylizedMaterial('chrome_gold', {
        color: 0xf59e0b,
        roughness: 0.22,
        metalness: 0.85,
      }),
      fuse: createStylizedMaterial('matte', {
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
 * Build 3D Stylized Colored Bomb Model with Brass Collar & Smoking Fuse
 */
export function createBombMesh(colorHex?: string, _charId?: CharacterId): THREE.Group {
  const key = colorHex || 'default';
  let template = stdBombTemplateCache.get(key);
  if (template) return template.clone();

  const bombGroup = new THREE.Group();
  const mats = getStdBombMats();

  const sphereMat = colorHex ? getCharacterBombMaterial(colorHex) : mats.iron;

  const sphere = new THREE.Mesh(medSphereGeom, sphereMat);
  sphere.scale.set(0.38, 0.38, 0.38);
  sphere.position.y = 0.38;
  sphere.castShadow = false;
  sphere.name = 'bombSphere';
  bombGroup.add(sphere);

  // Brass collar with beveled flange
  const collar = new THREE.Mesh(lowCylinderGeom, mats.brass);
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
  const seg1 = new THREE.Mesh(lowCylinderGeom, mats.fuse);
  seg1.scale.set(0.024, 0.08, 0.024);
  seg1.position.set(0.01, 0.81, 0);
  seg1.rotation.z = 0.2;
  fuseCurve.add(seg1);

  const seg2 = new THREE.Mesh(lowCylinderGeom, mats.fuse);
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

  const lightningAura = new THREE.Mesh(lowSphereGeom, mats.lightning);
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

  template = finalizeBombTemplate(bombGroup);
  stdBombTemplateCache.set(key, template);
  return template.clone();
}

// Sculpted Realistic Volcano Cone Geometry (fluted ridges, stratified ledges, organic profile)
const volcanoConeGeom = markShared((() => {
  const geom = new THREE.CylinderGeometry(0.19, 0.47, 0.66, 24, 10, true);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -0.33 .. +0.33
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (y + 0.33) / 0.66)); // 0 = base, 1 = crater top
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      // Natural fluted basalt ridges + jagged rim + concave slope flare near foot
      const ridge = Math.sin(ang * 7) * 0.032 * (1.0 - t * 0.35) + Math.cos(ang * 5 + 0.8) * 0.022;
      const strataStep = Math.sin(t * Math.PI * 6) * 0.014 * (1 - t);
      const footFlare = Math.pow(Math.max(0, 1 - t), 2.2) * 0.045;
      const nr = r + ridge + strataStep + footFlare;
      pos.setX(i, Math.cos(ang) * nr);
      pos.setZ(i, Math.sin(ang) * nr);
      // Irregular jagged crater rim crest
      if (t > 0.92) {
        pos.setY(i, y + Math.sin(ang * 5) * 0.022 + Math.cos(ang * 9) * 0.012);
      }
    }
  }
  geom.computeVertexNormals();
  return geom;
})());

const volcanoCraterBowlGeom = markShared(new THREE.CylinderGeometry(0.185, 0.10, 0.14, 18, 1, true));
const volcanoRimRockGeom = markShared(new THREE.DodecahedronGeometry(0.068, 0));
const volcanoBaseBoulderGeom = markShared(new THREE.DodecahedronGeometry(0.09, 0));
const volcanoCalderaGeom = markShared(new THREE.SphereGeometry(0.17, 14, 10));
const volcanoSparkOuterGeom = markShared(new THREE.IcosahedronGeometry(0.072, 0));
const volcanoSparkInnerGeom = markShared(new THREE.OctahedronGeometry(0.044, 0));

let cachedVolcanoMats: {
  slopeMat: THREE.MeshStandardMaterial;
  rockMat: THREE.MeshStandardMaterial;
  calderaMat: THREE.MeshStandardMaterial;
  sparkOuterMat: THREE.MeshBasicMaterial;
  sparkInnerMat: THREE.MeshBasicMaterial;
} | null = null;

function getVolcanoMats() {
  if (!cachedVolcanoMats) {
    const slopeTex = getVolcanoBombTextures();
    cachedVolcanoMats = {
      slopeMat: createStylizedMaterial('matte', {
        color: 0xffffff,
        map: slopeTex.map,
        normalMap: slopeTex.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        emissiveMap: slopeTex.emissiveMap,
        emissive: 0xffffff,
        emissiveIntensity: 1.75,
        side: THREE.DoubleSide,
      }),
      rockMat: createStylizedMaterial('matte', {
        color: 0x2a1d19,
        flatShading: true,
      }),
      calderaMat: createStylizedMaterial('painted_armor', {
        color: 0xffffff,
        map: getLavaFlowTexture(),
        normalMap: getLavaFlowNormalTexture(),
        normalScale: new THREE.Vector2(0.85, 0.85),
        emissiveMap: getLavaFlowEmissiveTexture(),
        emissive: 0xffffff,
        emissiveIntensity: 2.25,
      }),
      sparkOuterMat: new THREE.MeshBasicMaterial({ color: 0xff6b00 }),
      sparkInnerMat: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    };
    Object.values(cachedVolcanoMats).forEach(markShared);
  }
  return cachedVolcanoMats;
}

/**
 * Bastion Volcano Bomb (Sculpted volcanic basalt peak with flowing lava fissures,
 * jagged obsidian crater rim rocks, and bubbling cellular magma caldera)
 */
export function createVolcanoBombMesh(): THREE.Group {
  if (volcanoBombTemplate) return volcanoBombTemplate.clone();
  const group = new THREE.Group();
  group.name = 'volcano_bomb';
  const vMats = getVolcanoMats();

  const cone = new THREE.Mesh(volcanoConeGeom, vMats.slopeMat);
  cone.position.y = 0.33;
  group.add(cone);

  const craterBowl = new THREE.Mesh(volcanoCraterBowlGeom, vMats.slopeMat);
  craterBowl.position.y = 0.60;
  group.add(craterBowl);

  // Ring of jagged obsidian rocks along the crater lip
  for (let i = 0; i < 9; i++) {
    const ang = (i * Math.PI * 2) / 9 + 0.18;
    const rock = new THREE.Mesh(volcanoRimRockGeom, vMats.rockMat);
    const rad = 0.195 + (i % 2) * 0.015;
    rock.position.set(Math.cos(ang) * rad, 0.64 + (i % 3) * 0.012, Math.sin(ang) * rad);
    rock.scale.set(0.95 + (i % 3) * 0.25, 0.85 + ((i + 1) % 2) * 0.35, 0.85);
    rock.rotation.set(i * 0.9, ang, i * 0.4);
    group.add(rock);
  }

  // Basal cooled basalt boulders anchoring the volcano skirt
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6 + 0.42;
    const boulder = new THREE.Mesh(volcanoBaseBoulderGeom, vMats.rockMat);
    const rad = 0.43 + (i % 2) * 0.04;
    boulder.position.set(Math.cos(ang) * rad, 0.055, Math.sin(ang) * rad);
    boulder.scale.set(1.15, 0.72 + (i % 2) * 0.25, 0.95);
    boulder.rotation.set(i * 0.7, ang, i * 0.5);
    group.add(boulder);
  }

  const caldera = new THREE.Mesh(volcanoCalderaGeom, vMats.calderaMat);
  caldera.scale.set(1.0, 0.45, 1.0);
  caldera.position.y = 0.59;
  caldera.name = 'caldera';
  group.add(caldera);

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0, 0.74, 0);
  const sparkOuter = new THREE.Mesh(volcanoSparkOuterGeom, vMats.sparkOuterMat);
  sparkOuter.name = 'sparkOuter';
  sparkGroup.add(sparkOuter);
  const sparkInner = new THREE.Mesh(volcanoSparkInnerGeom, vMats.sparkInnerMat);
  sparkInner.name = 'sparkInner';
  sparkGroup.add(sparkInner);
  group.add(sparkGroup);

  volcanoBombTemplate = finalizeBombTemplate(group);
  return volcanoBombTemplate.clone();
}

const sproutMoundGeom = markShared(new THREE.SphereGeometry(0.105, 10, 8));
const sproutStemGeom = markShared(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 6));
const sproutLeafGeom = markShared(new THREE.SphereGeometry(0.088, 8, 6));
const sproutSensorGeom = markShared(new THREE.SphereGeometry(0.026, 6, 6));
let cachedSproutMats: {
  turf: THREE.MeshStandardMaterial;
  stem: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  sensor: THREE.MeshBasicMaterial;
} | null = null;
function getSproutMats() {
  if (!cachedSproutMats) {
    const turfTex = getSproutTurfTextures();
    cachedSproutMats = {
      turf: createStylizedMaterial('matte', {
        color: 0xffffff,
        map: turfTex.map,
        normalMap: turfTex.normalMap,
        normalScale: new THREE.Vector2(1.0, 1.0),
      }),
      stem: createStylizedMaterial('foliage', { color: 0x16a34a }),
      leaf: createStylizedMaterial('foliage', {
        color: 0xffffff,
        map: getSproutLeafTexture(),
        emissive: 0x22c55e,
        emissiveIntensity: 0.45,
      }),
      sensor: new THREE.MeshBasicMaterial({ color: 0x22c55e }),
    };
    Object.values(cachedSproutMats).forEach(markShared);
  }
  return cachedSproutMats;
}

/**
 * Sprout Buried Landmine (Tiny soil pinch with a 2-leaf veined plant sprout)
 */
export function createSproutMineMesh(): THREE.Group {
  if (sproutMineTemplate) return sproutMineTemplate.clone();
  const group = new THREE.Group();
  group.name = 'sprout_mine';
  const sMats = getSproutMats();

  const mound = new THREE.Mesh(sproutMoundGeom, sMats.turf);
  mound.scale.set(1.0, 0.32, 1.0);
  mound.position.y = 0.022;
  group.add(mound);

  const stem = new THREE.Mesh(sproutStemGeom, sMats.stem);
  stem.position.y = 0.14;
  group.add(stem);

  const leaf1 = new THREE.Mesh(sproutLeafGeom, sMats.leaf);
  leaf1.scale.set(0.38, 0.12, 0.95);
  leaf1.position.set(0.056, 0.25, 0);
  leaf1.rotation.set(0.2, 0, 0.65);
  leaf1.name = 'leaf1';
  group.add(leaf1);

  const leaf2 = new THREE.Mesh(sproutLeafGeom, sMats.leaf);
  leaf2.scale.set(0.38, 0.12, 0.95);
  leaf2.position.set(-0.056, 0.25, 0);
  leaf2.rotation.set(-0.2, 0, -0.65);
  leaf2.name = 'leaf2';
  group.add(leaf2);

  const sensor = new THREE.Mesh(sproutSensorGeom, sMats.sensor);
  sensor.position.set(0, 0.26, 0);
  sensor.name = 'mineSensor';
  group.add(sensor);

  sproutMineTemplate = finalizeBombTemplate(group);
  return sproutMineTemplate.clone();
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
      iron: createStylizedMaterial('painted_armor', {
        color: 0x0284c7,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.55,
        metalness: 0.65,
        roughness: 0.20,
      }),
      cyan: createStylizedMaterial('chrome_gold', {
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
        metalness: 0.90,
        roughness: 0.14,
      }),
      collar: createStylizedMaterial('metal', {
        color: 0x0284c7,
        metalness: 0.92,
        roughness: 0.12,
      }),
      fuse: createStylizedMaterial('matte', { color: 0x38bdf8, roughness: 0.75 }),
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
  if (shockBombTemplate) return shockBombTemplate.clone();
  const group = new THREE.Group();
  group.name = 'shock_bomb';
  const mats = getShockBombMats();

  const sphere = new THREE.Mesh(medSphereGeom, mats.iron);
  sphere.scale.set(0.38, 0.38, 0.38);
  sphere.position.y = 0.38;
  sphere.castShadow = false;
  sphere.name = 'bombSphere';
  group.add(sphere);

  const collar = new THREE.Mesh(lowCylinderGeom, mats.collar);
  collar.scale.set(0.12, 0.09, 0.12);
  collar.position.y = 0.74;
  group.add(collar);

  const collarFlange = new THREE.Mesh(bombCollarFlangeGeom, mats.collar);
  collarFlange.rotation.x = Math.PI / 2;
  collarFlange.position.y = 0.76;
  group.add(collarFlange);

  const fuseCurve = new THREE.Group();
  fuseCurve.name = 'fuseCurve';
  const seg1 = new THREE.Mesh(lowCylinderGeom, mats.fuse);
  seg1.scale.set(0.024, 0.08, 0.024);
  seg1.position.set(0.01, 0.81, 0);
  seg1.rotation.z = 0.2;
  fuseCurve.add(seg1);

  const seg2 = new THREE.Mesh(lowCylinderGeom, mats.fuse);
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

  for (let s = 0; s < 24; s++) {
    const sparkMesh = new THREE.Mesh(
      shockBombSparkGeoms[s % shockBombSparkGeoms.length],
      shockBombSparkMats[s % shockBombSparkMats.length]
    );
    sparkMesh.name = `fuseBombSpark_${s}`;
    const ang = (s * Math.PI * 2) / 24 + (s % 3) * 0.35;
    const rad = 0.41 + (s % 3) * 0.075;
    const elev = ((s % 5) - 2) * 0.12;
    sparkMesh.position.set(Math.cos(ang) * rad, elev, Math.sin(ang) * rad);
    sparkMesh.rotation.set(s * 0.7, s * 1.1, 0);
    electricSparks.add(sparkMesh);
  }

  const shockLines = new THREE.LineSegments(shockBombLineGeom, shockBombLineMat);
  shockLines.name = 'shockLines';
  electricSparks.add(shockLines);

  // Merge the 10 static spark crystals inside electricSparks by material while preserving shockLines rotation
  const sparkGeoms: THREE.BufferGeometry[] = [];
  mergeStaticGroupMeshes(electricSparks, new Set([shockLines]), sparkGeoms);
  for (let i = 0; i < sparkGeoms.length; i++) {
    sparkGeoms[i].userData.isSharedCache = true;
  }

  group.add(electricSparks);

  shockBombTemplate = finalizeBombTemplate(group);
  return shockBombTemplate.clone();
}

// Shared Rubber Bomb Sculpted Geometries & Materials
const rubberShellGeom = markShared((() => {
  // Molded bouncy gel sphere with sculpted equatorial groove & polar compression curves
  const pts: Array<[number, number]> = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const phi = (t - 0.5) * Math.PI; // -PI/2 .. +PI/2
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    // Subtle ribbed bounce contours along latitude
    const rib = Math.cos(phi * 6) * 0.012 * cosP;
    const eqGroove = -Math.exp(-Math.pow(phi / 0.14, 2)) * 0.028;
    const r = Math.max(0, 0.385 * cosP + rib + eqGroove);
    const y = 0.375 * sinP;
    pts.push([r, y]);
  }
  return createLatheProfile(pts, 28);
})());

const rubberCoreSpiralGeom = markShared((() => {
  // Coiled spring crystal core suspended inside the translucent gel casing
  const pts: THREE.Vector3[] = [];
  const turns = 2.5;
  const segs = 32;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * Math.PI * 2 * turns;
    const r = 0.13 * Math.sin(t * Math.PI * 0.8 + 0.3);
    const y = (t - 0.5) * 0.32;
    pts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
  }
  return createLoftedTubeGeometry(pts, (t) => 0.026 * (0.65 + 0.35 * Math.sin(t * Math.PI)), 28, 10, {
    capStart: true,
    capEnd: true,
    domeStart: 0.02,
    domeEnd: 0.02,
  });
})());

const rubberBumperCombinedGeom = markShared((() => {
  const belt = createLatheProfile(
    [
      [0.355, -0.045],
      [0.388, -0.038],
      [0.402, -0.015],
      [0.402, 0.015],
      [0.388, 0.038],
      [0.355, 0.045],
      [0.355, -0.045],
    ],
    24
  );
  const padTemplate = createLatheProfile(
    [
      [0, -0.02],
      [0.068, -0.018],
      [0.078, 0.0],
      [0.062, 0.022],
      [0.028, 0.032],
      [0, 0.034],
    ],
    12
  );
  const parts: THREE.BufferGeometry[] = [belt];
  const upVec = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  const mat4 = new THREE.Matrix4();
  const scaleVec = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
    quat.setFromUnitVectors(upVec, dir);
    mat4.compose(dir.clone().multiplyScalar(0.37), quat, scaleVec);
    const p = padTemplate.clone();
    p.applyMatrix4(mat4);
    parts.push(p);
  }
  padTemplate.dispose();
  const merged = BufferGeometryUtils.mergeGeometries(parts, false) || belt;
  for (const p of parts) {
    if (p !== merged) p.dispose();
  }
  merged.computeVertexNormals();
  return merged;
})());

const rubberCollarLatheGeom = markShared(
  createLatheProfile(
    [
      [0, -0.04],
      [0.145, -0.04],
      [0.155, -0.01],
      [0.118, 0.01],
      [0.125, 0.045],
      [0.142, 0.055],
      [0.142, 0.082],
      [0.095, 0.095],
      [0.045, 0.095],
      [0, 0.08],
    ],
    22
  )
);

const rubberFuseGeom = markShared((() => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.78, 0),
    new THREE.Vector3(0.02, 0.85, 0.01),
    new THREE.Vector3(0.075, 0.90, 0.035),
    new THREE.Vector3(0.11, 0.88, -0.01),
    new THREE.Vector3(0.155, 0.92, 0.02),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.021, 8, false);
})());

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
      jelly: createStylizedMaterial('gloss_candy', {
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.42,
        roughness: 0.12,
        metalness: 0.12,
        transparent: true,
        opacity: 0.88,
      }),
      core: createStylizedMaterial('crystal', {
        color: 0x6ee7b7,
        emissive: 0x10b981,
        emissiveIntensity: 0.72,
        roughness: 0.18,
      }),
      brass: createStylizedMaterial('chrome_gold', { color: 0xfacc15, metalness: 0.88, roughness: 0.18 }),
      cord: createStylizedMaterial('matte', { color: 0xd97706, roughness: 0.78 }),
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
  if (rubberBombTemplate) return rubberBombTemplate.clone();
  const group = new THREE.Group();
  group.name = 'rubber_bomb';
  const mats = getRubberBombMats();

  const sphere = new THREE.Mesh(rubberShellGeom, mats.jelly);
  sphere.position.y = 0.38;
  sphere.castShadow = false;
  sphere.name = 'bombSphere';
  group.add(sphere);

  const innerCore = new THREE.Mesh(rubberCoreSpiralGeom, mats.core);
  innerCore.name = 'jellyCore';
  sphere.add(innerCore);

  const rubberRib = new THREE.Mesh(rubberBumperCombinedGeom, mats.brass);
  sphere.add(rubberRib);

  const collar = new THREE.Mesh(rubberCollarLatheGeom, mats.brass);
  collar.position.y = 0.715;
  group.add(collar);

  const cordCurveGroup = new THREE.Group();
  cordCurveGroup.name = 'fuseCurve';
  const fuseMesh = new THREE.Mesh(rubberFuseGeom, mats.cord);
  cordCurveGroup.add(fuseMesh);
  group.add(cordCurveGroup);

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0.155, 0.92, 0.02);
  const sparkOuter = new THREE.Mesh(bombSparkOuterGeom, mats.spark);
  sparkOuter.name = 'sparkOuter';
  sparkGroup.add(sparkOuter);
  const sparkInner = new THREE.Mesh(bombSparkInnerGeom, mats.sparkInner);
  sparkInner.name = 'sparkInner';
  sparkGroup.add(sparkInner);
  group.add(sparkGroup);

  rubberBombTemplate = finalizeBombTemplate(group);
  return rubberBombTemplate.clone();
}

// Shared Nova Solar Upward Missile Bomb Geometries & Materials
const novaBombPadGeom = markShared(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 16));
const novaBombNozzleGeom = markShared(new THREE.CylinderGeometry(0.14, 0.19, 0.12, 14));
const novaBombFuselageGeom = markShared(new THREE.CylinderGeometry(0.165, 0.185, 0.44, 16));
const novaBombRingGeom = markShared(new THREE.CylinderGeometry(0.19, 0.19, 0.055, 16));
const novaBombSolarCoreGeom = markShared(new THREE.CylinderGeometry(0.182, 0.182, 0.085, 16));
const novaBombNoseGeom = markShared(new THREE.ConeGeometry(0.178, 0.35, 16));
const novaBombFinGeom = markShared((() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.13);
  shape.lineTo(0.20, -0.15);
  shape.lineTo(0.16, 0.08);
  shape.lineTo(0, 0.18);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  g.translate(0, 0, -0.012);
  g.computeVertexNormals();
  return g;
})());
const novaBombFinAccentGeom = markShared(new THREE.BoxGeometry(0.038, 0.16, 0.032));

let cachedNovaMissileBombMats: {
  white: THREE.MeshStandardMaterial;
  crimson: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  solarCore: THREE.MeshBasicMaterial;
  sparkOuter: THREE.MeshBasicMaterial;
  sparkInner: THREE.MeshBasicMaterial;
} | null = null;

function getNovaMissileBombMats() {
  if (!cachedNovaMissileBombMats) {
    cachedNovaMissileBombMats = {
      white: createStylizedMaterial('painted_armor', {
        color: 0xf8fafc,
        emissive: 0xe2e8f0,
        emissiveIntensity: 0.16,
        roughness: 0.18,
        metalness: 0.24,
      }),
      crimson: createStylizedMaterial('painted_armor', {
        color: 0xdc2626,
        emissive: 0xdc2626,
        emissiveIntensity: 0.34,
        roughness: 0.2,
        metalness: 0.36,
      }),
      gold: createStylizedMaterial('chrome_gold', {
        color: 0xfacc15,
        emissive: 0xeab308,
        emissiveIntensity: 0.35,
        roughness: 0.16,
        metalness: 0.88,
      }),
      darkMetal: createStylizedMaterial('metal', {
        color: 0x1e293b,
        roughness: 0.34,
        metalness: 0.78,
      }),
      solarCore: new THREE.MeshBasicMaterial({ color: 0xffaa00 }),
      sparkOuter: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      sparkInner: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    };
    Object.values(cachedNovaMissileBombMats).forEach(markShared);
  }
  return cachedNovaMissileBombMats;
}

/**
 * Nova Solar Bomb: Vertical Upward-Pointing Armed Missile in Nova's Colors
 * (Pearl White fuselage, Crimson Red warhead + fins, Solar Gold collars, Dark Titanium thruster pad)
 */
export function createNovaMissileBombMesh(): THREE.Group {
  if (novaMissileBombTemplate) return novaMissileBombTemplate.clone();

  const group = new THREE.Group();
  group.name = 'nova_missile_bomb';
  const mats = getNovaMissileBombMats();

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'novaMissileBody';

  // Launch clamp base pad
  const pad = new THREE.Mesh(novaBombPadGeom, mats.darkMetal);
  pad.position.y = 0.04;
  bodyGroup.add(pad);

  // Dark thruster nozzle bell pointing down onto the pad
  const nozzle = new THREE.Mesh(novaBombNozzleGeom, mats.darkMetal);
  nozzle.position.y = 0.13;
  bodyGroup.add(nozzle);

  // Lower gold thruster ring
  const aftCollar = new THREE.Mesh(novaBombRingGeom, mats.gold);
  aftCollar.scale.set(0.96, 0.84, 0.96);
  aftCollar.position.y = 0.21;
  bodyGroup.add(aftCollar);

  // Pearl white armored main fuselage
  const fuselage = new THREE.Mesh(novaBombFuselageGeom, mats.white);
  fuselage.position.y = 0.44;
  bodyGroup.add(fuselage);

  // Incandescent solar energy core band
  const solarCore = new THREE.Mesh(novaBombSolarCoreGeom, mats.solarCore);
  solarCore.position.y = 0.43;
  bodyGroup.add(solarCore);

  // Upper gold warhead collar ring
  const foreCollar = new THREE.Mesh(novaBombRingGeom, mats.gold);
  foreCollar.position.y = 0.67;
  bodyGroup.add(foreCollar);

  // Crimson warhead nose cone pointing straight UP (+Y)
  const nose = new THREE.Mesh(novaBombNoseGeom, mats.crimson);
  nose.position.y = 0.87;
  bodyGroup.add(nose);

  // Four swept crimson delta stabilizing fins with solar gold leading trim
  for (let i = 0; i < 4; i++) {
    const finHolder = new THREE.Group();
    finHolder.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;

    const fin = new THREE.Mesh(novaBombFinGeom, mats.crimson);
    fin.position.set(0.16, 0.31, 0);
    finHolder.add(fin);

    const stripe = new THREE.Mesh(novaBombFinAccentGeom, mats.gold);
    stripe.position.set(0.32, 0.26, 0);
    stripe.rotation.z = 0.24;
    finHolder.add(stripe);

    bodyGroup.add(finHolder);
  }

  group.add(bodyGroup);

  // Fuse tip & live starburst spark at top of warhead nose
  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'spark';
  sparkGroup.position.set(0, 1.08, 0);

  const sparkOuter = new THREE.Mesh(bombSparkOuterGeom, mats.sparkOuter);
  sparkOuter.name = 'sparkOuter';
  sparkGroup.add(sparkOuter);

  const sparkInner = new THREE.Mesh(bombSparkInnerGeom, mats.sparkInner);
  sparkInner.name = 'sparkInner';
  sparkGroup.add(sparkInner);
  group.add(sparkGroup);

  novaMissileBombTemplate = finalizeBombTemplate(group);
  return novaMissileBombTemplate.clone();
}
