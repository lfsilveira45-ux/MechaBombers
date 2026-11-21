import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ArenaTheme } from '../../game/types';
import { getPillarMaps, getSoftBlockMaps } from '../textureGenerator';
import { getOutlineMaterial, attachInvertedHullOutline } from '../outlineUtils';
import { markShared } from './sharedCache';

// Shared Pillar & Soft Block Material Caches
const pillarMaterialCache = new Map<ArenaTheme, { mat: THREE.MeshStandardMaterial; capMat: THREE.MeshStandardMaterial }>();
const softBlockMaterialCache = new Map<ArenaTheme, THREE.MeshStandardMaterial>();
const sharedGemGeom = markShared(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8));
const sharedGemMat = markShared(new THREE.MeshStandardMaterial({
  color: 0xfacc15,
  metalness: 0.85,
  roughness: 0.2,
  emissive: 0xfacc15,
  emissiveIntensity: 0.2,
}));

export function getSharedPillarMaterials(theme: ArenaTheme) {
  let mats = pillarMaterialCache.get(theme);
  if (!mats) {
    const maps = getPillarMaps(theme);
    const isToxic = theme === 'toxic_sewer';
    const isMetallic = theme === 'factory' || theme === 'space_station' || theme === 'cyberpunk' || isToxic;
    const isIcy = theme === 'ice_castle';
    const isCandy = theme === 'candy_park';
    const isMeadow = theme === 'meadow';
    const isLava = theme === 'lava';
    const isFactory = theme === 'factory';
    const isDesert = theme === 'desert';
    const isCyber = theme === 'cyberpunk';
    const isGraveyard = theme === 'haunted_graveyard';
    const isTestRoom = theme === 'test_room';

    const mat = new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(
        isMeadow ? 0.85 : isLava || isFactory || isCyber || isToxic ? 0.82 : isDesert ? 0.78 : isGraveyard ? 0.72 : isTestRoom ? 0.45 : 0.65,
        isMeadow ? 0.85 : isLava || isFactory || isCyber || isToxic ? 0.82 : isDesert ? 0.78 : isGraveyard ? 0.72 : isTestRoom ? 0.45 : 0.65
      ),
      roughnessMap: maps.roughnessMap,
      roughness: isIcy ? 0.22 : isCandy ? 0.20 : isFactory || isCyber || isToxic ? 0.30 : isMetallic ? 0.36 : isLava ? 0.38 : isTestRoom ? 0.45 : isDesert ? 0.56 : isGraveyard ? 0.58 : isMeadow ? 0.72 : 0.62,
      metalness: isFactory || isCyber || isToxic ? 0.66 : isMetallic ? 0.58 : isLava ? 0.42 : isIcy ? 0.16 : isCandy ? 0.08 : isTestRoom ? 0.06 : isDesert ? 0.10 : isGraveyard ? 0.12 : isMeadow ? 0.05 : 0.08,
      envMapIntensity: isMeadow ? 0.22 : isDesert ? 0.34 : isGraveyard ? 0.32 : isTestRoom ? 0.35 : isCandy ? 0.58 : isIcy ? 0.52 : isLava ? 0.55 : isFactory || isCyber || isToxic ? 0.54 : 1.0,
      emissiveMap: maps.emissiveMap || null,
      emissive:
        isLava
          ? 0xff7714
          : isFactory || isCyber
          ? 0x00e5ff
          : isIcy
          ? 0x38d6ff
          : isGraveyard
          ? 0xffc65c
          : isToxic
          ? 0x39ff5a
          : isCandy
          ? 0xfacc15
          : 0x000000,
      emissiveIntensity: isLava ? 2.15 : isFactory || isCyber ? 2.25 : isToxic ? 2.35 : isCandy ? 1.55 : isIcy ? 1.15 : isGraveyard ? 1.35 : 0,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color:
        isLava
          ? 0xff9d2e
          : isFactory
          ? 0x38e8ff
          : isToxic
          ? 0x4ade80
          : isCandy
          ? 0xfacc15
          : isDesert
          ? 0xf5b82e
          : isGraveyard
          ? 0xfbbf24
          : 0x94a3b8,
      roughness: isLava || isFactory || isDesert || isToxic || isCandy ? 0.24 : 0.35,
      metalness: isLava ? 0.55 : isFactory || isToxic ? 0.58 : isDesert ? 0.68 : isCandy ? 0.12 : 0.2,
    });
    markShared(mat);
    markShared(capMat);
    mats = { mat, capMat };
    pillarMaterialCache.set(theme, mats);
  }
  return mats;
}

export function getSharedSoftBlockMaterial(theme: ArenaTheme): THREE.MeshStandardMaterial {
  let mat = softBlockMaterialCache.get(theme);
  if (!mat) {
    const maps = getSoftBlockMaps(theme);
    const isIcy = theme === 'ice_castle';
    const isMetallic = theme === 'factory' || theme === 'space_station';
    const isMeadow = theme === 'meadow';
    const isLava = theme === 'lava';
    const isFactory = theme === 'factory';
    const isDesert = theme === 'desert';
    const isGraveyard = theme === 'haunted_graveyard';
    const isTestRoom = theme === 'test_room';
    mat = markShared(new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(
        isMeadow ? 0.72 : isLava || isFactory ? 0.75 : isDesert || isGraveyard ? 0.70 : isTestRoom ? 0.42 : 0.58,
        isMeadow ? 0.72 : isLava || isFactory ? 0.75 : isDesert || isGraveyard ? 0.70 : isTestRoom ? 0.42 : 0.58
      ),
      roughnessMap: maps.roughnessMap,
      roughness: isIcy ? 0.28 : isTestRoom ? 0.48 : isFactory ? 0.48 : isMetallic ? 0.44 : isLava ? 0.62 : isDesert ? 0.64 : isGraveyard ? 0.68 : isMeadow ? 0.76 : 0.68,
      metalness: isFactory ? 0.42 : isMetallic ? 0.42 : isLava ? 0.24 : isIcy ? 0.14 : isTestRoom ? 0.05 : isDesert || isGraveyard ? 0.08 : isMeadow ? 0.04 : 0.05,
      envMapIntensity: isMeadow ? 0.20 : isTestRoom ? 0.35 : isDesert || isGraveyard ? 0.28 : isLava ? 0.36 : isFactory ? 0.45 : 1.0,
    }));
    softBlockMaterialCache.set(theme, mat);
  }
  return mat;
}

function filterNonIndexedTriangles(
  sourceGeom: THREE.BufferGeometry,
  keepTriangle: (
    y0: number,
    y1: number,
    y2: number,
    nx: number,
    ny: number,
    nz: number
  ) => boolean
): THREE.BufferGeometry {
  const g = sourceGeom.index ? sourceGeom.toNonIndexed() : sourceGeom;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const norm = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;

  const vertCount = pos.count;
  const keptIndices: number[] = [];

  for (let i = 0; i + 2 < vertCount; i += 3) {
    const y0 = pos.getY(i);
    const y1 = pos.getY(i + 1);
    const y2 = pos.getY(i + 2);
    const nx = norm ? (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3 : 0;
    const ny = norm ? (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3 : 0;
    const nz = norm ? (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3 : 0;
    if (keepTriangle(y0, y1, y2, nx, ny, nz)) {
      keptIndices.push(i, i + 1, i + 2);
    }
  }

  const outCount = keptIndices.length;
  const newPos = new Float32Array(outCount * 3);
  const newNorm = norm ? new Float32Array(outCount * 3) : null;
  const newUv = uv ? new Float32Array(outCount * 2) : null;

  for (let k = 0; k < outCount; k++) {
    const srcIdx = keptIndices[k];
    const pOff = k * 3;
    newPos[pOff] = pos.getX(srcIdx);
    newPos[pOff + 1] = pos.getY(srcIdx);
    newPos[pOff + 2] = pos.getZ(srcIdx);
    if (newNorm && norm) {
      newNorm[pOff] = norm.getX(srcIdx);
      newNorm[pOff + 1] = norm.getY(srcIdx);
      newNorm[pOff + 2] = norm.getZ(srcIdx);
    }
    if (newUv && uv) {
      const uOff = k * 2;
      newUv[uOff] = uv.getX(srcIdx);
      newUv[uOff + 1] = uv.getY(srcIdx);
    }
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
  if (newNorm) out.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
  if (newUv) out.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));

  if (g !== sourceGeom) g.dispose();
  sourceGeom.dispose();
  return out;
}

let highDefPillarGeom: THREE.BufferGeometry | null = null;
export function getHighDefPillarGeometry(): THREE.BufferGeometry {
  if (highDefPillarGeom) return highDefPillarGeom;

  // 1. Base plinth (beveled stepped base) - bottom face at y=-0.48 rests flush on groundPlane
  const baseRaw = new THREE.BoxGeometry(0.96, 0.12, 0.96);
  baseRaw.translate(0, -0.42, 0);
  const base1 = filterNonIndexedTriangles(baseRaw, (y0, y1, y2, _nx, ny) => {
    return !(ny < -0.7 && y0 <= -0.47 && y1 <= -0.47 && y2 <= -0.47);
  });

  // 2. Main beveled body with chamfered corners (octagonal prism)
  const body = new THREE.CylinderGeometry(0.60, 0.64, 0.72, 8).toNonIndexed();
  body.rotateY(Math.PI / 8);

  // 3. Top crown plinth
  const crown = new THREE.BoxGeometry(0.96, 0.12, 0.96).toNonIndexed();
  crown.translate(0, 0.42, 0);

  // 4. Center jewel/medallion core in 3D relief
  const gemFront = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8).toNonIndexed();
  gemFront.rotateX(Math.PI / 2);
  gemFront.translate(0, 0, 0.46);

  const gemBack = gemFront.clone();
  gemBack.translate(0, 0, -0.92);

  const gemLeft = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8).toNonIndexed();
  gemLeft.rotateZ(Math.PI / 2);
  gemLeft.translate(-0.46, 0, 0);

  const gemRight = gemLeft.clone();
  gemRight.translate(0.92, 0, 0);

  const merged = BufferGeometryUtils.mergeGeometries(
    [base1, body, crown, gemFront, gemBack, gemLeft, gemRight],
    false
  );
  base1.dispose();
  body.dispose();
  crown.dispose();
  gemFront.dispose();
  gemBack.dispose();
  gemLeft.dispose();
  gemRight.dispose();

  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  highDefPillarGeom = markShared(merged);
  return highDefPillarGeom;
}

let highDefSoftBlockFloorGeom: THREE.BufferGeometry | null = null;
let highDefSoftBlockFullGeom: THREE.BufferGeometry | null = null;
export function getHighDefSoftBlockGeometry(cullGroundBottom = false): THREE.BufferGeometry {
  if (cullGroundBottom && highDefSoftBlockFloorGeom) return highDefSoftBlockFloorGeom;
  if (!cullGroundBottom && highDefSoftBlockFullGeom) return highDefSoftBlockFullGeom;

  // 1. Core block body: top/bottom faces at ±0.46 are 100% enclosed inside topRim/botRim (±0.475)
  const coreRaw = new THREE.BoxGeometry(0.92, 0.92, 0.92);
  const core = filterNonIndexedTriangles(coreRaw, (_y0, _y1, _y2, _nx, ny) => {
    return Math.abs(ny) < 0.7;
  });

  // 2. Corner reinforcement brackets: strip 2 inward faces buried inside core (±0.35 inside ±0.46),
  //    plus ground-flush bottom face when resting on arena floor
  const buildCornerBracket = (cx: number, cz: number) => {
    const raw = new THREE.BoxGeometry(0.12, 0.95, 0.12);
    raw.translate(cx, 0, cz);
    return filterNonIndexedTriangles(raw, (y0, y1, y2, nx, ny, nz) => {
      if ((cx < 0 && nx > 0.7) || (cx > 0 && nx < -0.7)) return false;
      if ((cz < 0 && nz > 0.7) || (cz > 0 && nz < -0.7)) return false;
      if (cullGroundBottom && ny < -0.7 && y0 <= -0.46 && y1 <= -0.46 && y2 <= -0.46) return false;
      return true;
    });
  };
  const corner1 = buildCornerBracket(-0.41, -0.41);
  const corner2 = buildCornerBracket(0.41, -0.41);
  const corner3 = buildCornerBracket(-0.41, 0.41);
  const corner4 = buildCornerBracket(0.41, 0.41);

  // 3. Top and bottom horizontal rim braces
  const topRim = new THREE.BoxGeometry(0.95, 0.08, 0.95).toNonIndexed();
  topRim.translate(0, 0.43, 0);

  const botRimRaw = new THREE.BoxGeometry(0.95, 0.08, 0.95);
  botRimRaw.translate(0, -0.43, 0);
  const botRim = cullGroundBottom
    ? filterNonIndexedTriangles(botRimRaw, (y0, y1, y2, _nx, ny) => {
        return !(ny < -0.7 && y0 <= -0.46 && y1 <= -0.46 && y2 <= -0.46);
      })
    : (() => {
        const nonIdx = botRimRaw.toNonIndexed();
        botRimRaw.dispose();
        return nonIdx;
      })();

  const merged = BufferGeometryUtils.mergeGeometries(
    [core, corner1, corner2, corner3, corner4, topRim, botRim],
    false
  );
  core.dispose();
  corner1.dispose();
  corner2.dispose();
  corner3.dispose();
  corner4.dispose();
  topRim.dispose();
  botRim.dispose();

  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  if (cullGroundBottom) {
    highDefSoftBlockFloorGeom = markShared(merged);
    return highDefSoftBlockFloorGeom;
  }
  highDefSoftBlockFullGeom = markShared(merged);
  return highDefSoftBlockFullGeom;
}

let highDefPillarOutlineGeom: THREE.BufferGeometry | null = null;
export function getHighDefPillarOutlineGeometry(): THREE.BufferGeometry {
  if (highDefPillarOutlineGeom) return highDefPillarOutlineGeom;

  // Clean outer hull envelope matching base, octagonal shaft, and crown without interior caps or tiny gem overhead (~52 tris vs ~172!)
  const baseRaw = new THREE.BoxGeometry(0.96, 0.12, 0.96);
  baseRaw.translate(0, -0.42, 0);
  const baseShell = filterNonIndexedTriangles(baseRaw, (_y0, _y1, _y2, _nx, ny) => Math.abs(ny) < 0.7);

  const bodyRaw = new THREE.CylinderGeometry(0.60, 0.64, 0.72, 8);
  bodyRaw.rotateY(Math.PI / 8);
  const bodyShell = filterNonIndexedTriangles(bodyRaw, (_y0, _y1, _y2, _nx, ny) => Math.abs(ny) < 0.7);

  const crownRaw = new THREE.BoxGeometry(0.96, 0.12, 0.96);
  crownRaw.translate(0, 0.42, 0);
  const crownShell = filterNonIndexedTriangles(crownRaw, (_y0, _y1, _y2, _nx, ny) => ny >= -0.7);

  const geom = BufferGeometryUtils.mergeGeometries([baseShell, bodyShell, crownShell], false);
  baseShell.dispose();
  bodyShell.dispose();
  crownShell.dispose();

  geom.scale(1.045, 1.045, 1.045);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  highDefPillarOutlineGeom = markShared(geom);
  return highDefPillarOutlineGeom;
}

let highDefSoftBlockOutlineFloorGeom: THREE.BufferGeometry | null = null;
let highDefSoftBlockOutlineFullGeom: THREE.BufferGeometry | null = null;
export function getHighDefSoftBlockOutlineGeometry(cullGroundBottom = true): THREE.BufferGeometry {
  if (cullGroundBottom && highDefSoftBlockOutlineFloorGeom) return highDefSoftBlockOutlineFloorGeom;
  if (!cullGroundBottom && highDefSoftBlockOutlineFullGeom) return highDefSoftBlockOutlineFullGeom;

  // Single outer silhouette shell matching the 0.955 outer envelope (10 tris instead of 84!)
  // Eliminates 7 overlapping internal box back-faces that burned fillrate & Early-Z performance.
  const hullSize = 0.955 * 1.045;
  const box = new THREE.BoxGeometry(hullSize, hullSize, hullSize);
  const geom = cullGroundBottom
    ? filterNonIndexedTriangles(box, (_y0, _y1, _y2, _nx, ny) => ny >= -0.7)
    : (() => {
        const nonIdx = box.toNonIndexed();
        box.dispose();
        return nonIdx;
      })();

  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  if (cullGroundBottom) {
    highDefSoftBlockOutlineFloorGeom = markShared(geom);
    return highDefSoftBlockOutlineFloorGeom;
  }
  highDefSoftBlockOutlineFullGeom = markShared(geom);
  return highDefSoftBlockOutlineFullGeom;
}

export function createHardPillarMesh(theme: ArenaTheme): THREE.Group {
  const group = new THREE.Group();
  const mats = getSharedPillarMaterials(theme);
  const geom = getHighDefPillarGeometry();

  const pillar = new THREE.Mesh(geom, mats.mat);
  pillar.position.y = 0.47;
  group.add(pillar);

  attachInvertedHullOutline(group, 1.045, 0x05050b);

  return group;
}

export function createSoftBlockMesh(theme: ArenaTheme): THREE.Group {
  const group = new THREE.Group();
  const mat = getSharedSoftBlockMaterial(theme);
  const geom = getHighDefSoftBlockGeometry(false);

  const block = new THREE.Mesh(geom, mat);
  block.position.y = 0.48;
  group.add(block);

  const outlineMesh = new THREE.Mesh(
    getHighDefSoftBlockOutlineGeometry(false),
    getOutlineMaterial(0x05050b)
  );
  outlineMesh.name = 'soft_block_outline';
  outlineMesh.userData.isOutline = true;
  outlineMesh.position.y = 0.48;
  outlineMesh.castShadow = false;
  outlineMesh.receiveShadow = false;
  group.add(outlineMesh);

  return group;
}

