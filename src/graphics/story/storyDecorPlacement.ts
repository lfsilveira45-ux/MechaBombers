/**
 * MechaBombers - Story Mode Open-World Decoration Placement & Instancing Kit
 *
 * Guarantees strict non-interference with destructibles, hard blocks, items,
 * puzzles, relay bays, secret vaults, Bomber-One ship, main roads, and the Battle Arena.
 * Batches every sculpted multi-part prop into minimal `THREE.InstancedMesh` draw calls.
 */

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { DecorPlacement } from '../../game/story/storyDecorLayout';
import {
  makeFracturedRockGeo,
  makePinnateFrondGeo,
} from './storySculptKit';
export type { DecorPlacement };

export interface DecorPart {
  geometry: THREE.BufferGeometry;
  matrix?: THREE.Matrix4;
}

export interface DecorLayer {
  material: THREE.Material;
  parts: DecorPart[];
  castShadow?: boolean;
  receiveShadow?: boolean;
  renderOrder?: number;
}

export interface DecorBlueprint {
  layers: DecorLayer[];
  tintPalette?: number[];
}

const MAT_TMP = new THREE.Matrix4();
const POS_TMP = new THREE.Vector3();
const QUAT_TMP = new THREE.Quaternion();
const SCALE_TMP = new THREE.Vector3();
const EULER_TMP = new THREE.Euler();
const COLOR_TMP = new THREE.Color();

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tx(
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  order: THREE.EulerOrder = 'YXZ'
): THREE.Matrix4 {
  EULER_TMP.set(rx, ry, rz, order);
  QUAT_TMP.setFromEuler(EULER_TMP);
  POS_TMP.set(px, py, pz);
  SCALE_TMP.set(sx, sy, sz);
  return new THREE.Matrix4().compose(POS_TMP, QUAT_TMP, SCALE_TMP);
}

/**
 * Normalizes attributes (non-indexed, position + normal + uv only) and merges parts cleanly.
 */
function mergeDecorParts(parts: DecorPart[]): THREE.BufferGeometry | null {
  const prepared: THREE.BufferGeometry[] = [];
  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i].geometry;
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();

    if (parts[i].matrix) {
      g.applyMatrix4(parts[i].matrix!);
    }
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
        g.deleteAttribute(attr);
      }
    }
    prepared.push(g);
  }
  if (prepared.length === 0) return null;
  const merged = BufferGeometryUtils.mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return null;
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Instantiates a multi-material sculpted prop blueprint across all placements with zero extra draw calls per instance.
 */
export function instantiateDecorBlueprint(
  blueprint: DecorBlueprint,
  placements: DecorPlacement[],
  parent: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const palette = blueprint.tintPalette;
  const mergedLayers: Array<{ layer: DecorLayer; geom: THREE.BufferGeometry }> = [];

  for (const layer of blueprint.layers) {
    // Always register material for cleanup (shared sculpt textures are NOT disposed by material.dispose()).
    disposables.push(layer.material);
    if (placements.length === 0) {
      for (const p of layer.parts) p.geometry.dispose();
      continue;
    }
    const geom = mergeDecorParts(layer.parts);
    if (!geom) continue;
    disposables.push(geom);
    mergedLayers.push({ layer, geom });
  }

  if (placements.length === 0) return;

  for (const { layer, geom } of mergedLayers) {
    const mesh = new THREE.InstancedMesh(geom, layer.material, placements.length);
    mesh.castShadow = shadowsEnabled && Boolean(layer.castShadow);
    mesh.receiveShadow = shadowsEnabled && Boolean(layer.receiveShadow ?? true);
    if (layer.renderOrder !== undefined) mesh.renderOrder = layer.renderOrder;

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      POS_TMP.set(p.x, p.yOffset ?? 0, p.z);
      EULER_TMP.set(0, p.rotY, 0);
      QUAT_TMP.setFromEuler(EULER_TMP);
      SCALE_TMP.setScalar(p.scale);
      MAT_TMP.compose(POS_TMP, QUAT_TMP, SCALE_TMP);
      mesh.setMatrixAt(i, MAT_TMP);

      if (palette && palette.length > 0) {
        const idx = (p.tintIndex ?? i) % palette.length;
        COLOR_TMP.setHex(palette[idx]);
        mesh.setColorAt(i, COLOR_TMP);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.computeBoundingSphere();
    parent.add(mesh);
  }
}

/**
 * Splits placements deterministically across 2-3 genuinely distinct asymmetric prop variants
 * while keeping minimal InstancedMesh draw calls.
 */
export function instantiateDecorVariants(
  blueprints: DecorBlueprint[],
  placements: DecorPlacement[],
  parent: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  if (blueprints.length === 0) return;
  if (blueprints.length === 1) {
    instantiateDecorBlueprint(blueprints[0], placements, parent, disposables, shadowsEnabled);
    return;
  }
  const buckets: DecorPlacement[][] = blueprints.map(() => []);
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const hash = Math.abs(Math.imul(Math.round(p.x * 13) ^ Math.round(p.z * 31) ^ i, 2654435761)) >>> 0;
    buckets[hash % blueprints.length].push(p);
  }
  for (let b = 0; b < blueprints.length; b++) {
    instantiateDecorBlueprint(blueprints[b], buckets[b], parent, disposables, shadowsEnabled);
  }
}

export { StoryDecorPlacerCore as StoryDecorPlacer } from '../../game/story/storyDecorLayout';

/**
 * Helper to create a clean fractured geological stone boulder with planar facets and triplanar UVs.
 */
export function makeSculptedBoulderGeo(
  radius: number,
  seed: number,
  flattenY = 0.62
): THREE.BufferGeometry {
  return makeFracturedRockGeo(radius, seed, flattenY, 6);
}

/**
 * Helper to create a 3D pinnate botanical frond with central curved rachis and staggered leaflets.
 */
export function makeFrondShapeGeo(length: number, width: number, seed = 1): THREE.BufferGeometry {
  return makePinnateFrondGeo(length, width, 6, 0.32, seed);
}
