/**
 * MechaBombers - Story Mode Custom 3D Destructible Props (20 Sculpted PBR Variants)
 *
 * Strictly used inside Story Mode open-world sectors (`isOpenStoryWorld`).
 * Classic, Deathmatch, Defense, and Training modes keep their existing crate blocks untouched.
 * Each scenario renders 2 completely distinct multi-part sculptural variants batched via
 * `THREE.InstancedMesh` layers so 350+ rich props stay crisp and fast at 60 FPS.
 */

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArenaTheme } from '../../game/types';
import {
  applyTriplanarUVs,
  getSculptTextures,
  makeBeveledBoxGeo,
  makeCrystalShardGeo,
  makeFracturedRockGeo,
  makeSculptedVolcanoGeo,
} from './storySculptKit';

export interface StoryDestructibleSet {
  group: THREE.Group;
  meshes: THREE.InstancedMesh[];
  removeAtKey: (key: number) => boolean;
  getWorldPosAtKey: (key: number, target: THREE.Vector3) => boolean;
  dispose: () => void;
}

interface PartSpec {
  geometry: THREE.BufferGeometry;
  matrix?: THREE.Matrix4;
}

interface LayerSpec {
  material: THREE.Material;
  parts: PartSpec[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}

interface VariantBlueprint {
  layers: LayerSpec[];
  tintPalette: number[];
}

interface VariantInstanceBucket {
  meshes: THREE.InstancedMesh[];
  instanceToKey: number[];
  disposables: Array<{ dispose: () => void }>;
}

const MAT_TMP = new THREE.Matrix4();
const POS_TMP = new THREE.Vector3();
const QUAT_TMP = new THREE.Quaternion();
const SCALE_TMP = new THREE.Vector3();
const EULER_TMP = new THREE.Euler();
const COLOR_TMP = new THREE.Color();

function makeTransform(
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Matrix4 {
  EULER_TMP.set(rx, ry, rz);
  QUAT_TMP.setFromEuler(EULER_TMP);
  POS_TMP.set(px, py, pz);
  SCALE_TMP.set(sx, sy, sz);
  return new THREE.Matrix4().compose(POS_TMP, QUAT_TMP, SCALE_TMP);
}

function normalizeAndMergeParts(parts: PartSpec[]): THREE.BufferGeometry | null {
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
    // Strip extraneous attributes so mergeGeometries never fails
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }
    prepared.push(g);
  }
  if (prepared.length === 0) return null;
  const merged = BufferGeometryUtils.mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return null;
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function addJitter(
  geom: THREE.BufferGeometry,
  amount: number,
  seed: number,
  keepBottomY = true
): THREE.BufferGeometry {
  const pos = geom.getAttribute('position');
  let minY = Infinity;
  if (keepBottomY) {
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < minY) minY = pos.getY(i);
    }
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (keepBottomY && y <= minY + 0.03) continue;
    const h1 = Math.sin(x * 13.7 + y * 19.3 + z * 11.1 + seed) * 0.5;
    const h2 = Math.cos(x * 9.3 + y * 23.1 + z * 17.7 + seed * 1.7) * 0.5;
    const h3 = Math.sin(x * 17.9 + y * 7.3 + z * 21.3 + seed * 2.3) * 0.5;
    pos.setXYZ(i, x + h1 * amount, y + h2 * amount * 0.7, z + h3 * amount);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function createGrainTexture(
  baseHex: string,
  grainHex: string,
  streakAxis: 'horizontal' | 'vertical' | 'speckle',
  seed: number
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  ctx.fillStyle = grainHex;
  if (streakAxis === 'horizontal') {
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = 0.08 + rand() * 0.22;
      const y = Math.floor(rand() * size);
      const h = 1 + Math.floor(rand() * 3);
      ctx.fillRect(0, y, size, h);
    }
  } else if (streakAxis === 'vertical') {
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = 0.08 + rand() * 0.22;
      const x = Math.floor(rand() * size);
      const w = 1 + Math.floor(rand() * 3);
      ctx.fillRect(x, 0, w, size);
    }
  } else {
    for (let i = 0; i < 240; i++) {
      ctx.globalAlpha = 0.06 + rand() * 0.18;
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardBandTexture(c1: string, c2: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, size, 64);
  ctx.fillStyle = c2;
  for (let x = -64; x < size + 64; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 12, 0);
    ctx.lineTo(x - 12, 64);
    ctx.lineTo(x - 24, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodRingTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c89e68';
  ctx.fillRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  for (let r = 60; r > 4; r -= 5) {
    ctx.strokeStyle = r % 10 === 0 ? '#8c5d32' : '#b2824d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCogGeometry(outerR: number, innerR: number, thickness: number, teeth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.50;
    const a3 = a0 + step * 0.72;
    const rIn = outerR * 0.82;
    if (i === 0) shape.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    else shape.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
}

function createCrossShape(w: number, h: number, arm: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const ah = arm / 2;
  s.moveTo(-ah, 0);
  s.lineTo(ah, 0);
  s.lineTo(ah, h * 0.55 - ah);
  s.lineTo(hw, h * 0.55 - ah);
  s.lineTo(hw, h * 0.55 + ah);
  s.lineTo(ah, h * 0.55 + ah);
  s.lineTo(ah, h);
  s.lineTo(-ah, h);
  s.lineTo(-ah, h * 0.55 + ah);
  s.lineTo(-hw, h * 0.55 + ah);
  s.lineTo(-hw, h * 0.55 - ah);
  s.lineTo(-ah, h * 0.55 - ah);
  s.closePath();
  return s;
}

function createThemeVariantBlueprints(
  theme: ArenaTheme,
  ownedTextures: THREE.Texture[]
): VariantBlueprint[] {
  const trackTex = (t: THREE.CanvasTexture) => {
    ownedTextures.push(t);
    return t;
  };

  switch (theme) {
    // ── 1. MEADOW: Fallen Mossy Hollow Log & Tied Dry Branch Bundle ──
    case 'meadow': {
      const barkTex = trackTex(createGrainTexture('#6f4a2d', '#3e2615', 'vertical', 101));
      const ringTex = trackTex(createWoodRingTexture());
      const mossTex = getSculptTextures('moss_turf');
      const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.90, metalness: 0.02 });
      const cutMat = new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.78, metalness: 0.0 });
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x4f9d3a, map: mossTex.map, bumpMap: mossTex.bumpMap, bumpScale: 0.03, roughness: 0.90, metalness: 0.0 });
      const fungiTex = getSculptTextures('bone_carved');
      const fungiMat = new THREE.MeshStandardMaterial({ color: 0xf4e3c1, map: fungiTex.map, bumpMap: fungiTex.bumpMap, bumpScale: 0.02, roughness: 0.62, metalness: 0.02 });
      const petalMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.55, metalness: 0.0, emissive: 0x713f12, emissiveIntensity: 0.1 });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf2f0e6, 0xe8efe0, 0xfff5e4],
        layers: [
          {
            material: barkMat,
            parts: [
              // Main fallen trunk resting horizontally
              { geometry: addJitter(new THREE.CylinderGeometry(0.24, 0.28, 0.84, 10, 3), 0.03, 1.2, false), matrix: makeTransform(0, 0.26, 0, 0, 0.15, Math.PI / 2) },
              // Flared root buttresses
              { geometry: new THREE.ConeGeometry(0.11, 0.34, 6), matrix: makeTransform(-0.34, 0.14, 0.20, 0.55, 0.4, 0.65) },
              { geometry: new THREE.ConeGeometry(0.10, 0.32, 6), matrix: makeTransform(-0.35, 0.14, -0.19, -0.5, -0.3, 0.6) },
              // Broken stub branch sticking upward
              { geometry: new THREE.CylinderGeometry(0.055, 0.09, 0.28, 7), matrix: makeTransform(0.08, 0.49, 0.09, 0.38, 0.2, -0.35) },
              // Leaning small cut stick
              { geometry: new THREE.CylinderGeometry(0.06, 0.065, 0.46, 7), matrix: makeTransform(0.22, 0.12, -0.26, 0.2, 0.5, Math.PI / 2.2) },
            ],
          },
          {
            material: cutMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.21, 0.21, 0.03, 10), matrix: makeTransform(0.41, 0.26, -0.06, 0, 0.15, Math.PI / 2) },
              { geometry: new THREE.CylinderGeometry(0.24, 0.24, 0.03, 10), matrix: makeTransform(-0.41, 0.26, 0.06, 0, 0.15, Math.PI / 2) },
            ],
          },
          {
            material: mossMat,
            parts: [
              { geometry: new THREE.DodecahedronGeometry(0.16, 1), matrix: makeTransform(-0.14, 0.46, 0.02, 0, 0.4, 0, 1.3, 0.42, 0.9) },
              { geometry: new THREE.DodecahedronGeometry(0.13, 1), matrix: makeTransform(0.20, 0.45, -0.05, 0.2, 0.9, 0, 1.1, 0.38, 0.85) },
              { geometry: new THREE.DodecahedronGeometry(0.12, 0), matrix: makeTransform(-0.18, 0.08, 0.28, 0, 0.2, 0, 1.2, 0.55, 0.8) },
              { geometry: new THREE.DodecahedronGeometry(0.11, 0), matrix: makeTransform(0.28, 0.08, 0.23, 0, 0.7, 0, 1.0, 0.55, 0.8) },
            ],
          },
          {
            material: fungiMat,
            parts: [
              // Shelf mushrooms along the damp bark
              { geometry: new THREE.CylinderGeometry(0.09, 0.04, 0.03, 8), matrix: makeTransform(-0.08, 0.29, 0.26, 0.25, 0, 0, 1.2, 1, 0.85) },
              { geometry: new THREE.CylinderGeometry(0.065, 0.03, 0.025, 8), matrix: makeTransform(0.04, 0.22, 0.28, 0.25, 0.3, 0, 1.1, 1, 0.85) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf5efe6, 0xeaece2, 0xfaeed9],
        layers: [
          {
            material: barkMat,
            parts: [
              // Gnarled stump base + stacked dry branch crisscross pile
              { geometry: addJitter(new THREE.CylinderGeometry(0.24, 0.33, 0.34, 9, 2), 0.035, 3.1), matrix: makeTransform(-0.10, 0.17, -0.05) },
              { geometry: new THREE.CylinderGeometry(0.065, 0.075, 0.82, 7), matrix: makeTransform(0.02, 0.14, 0.20, 0.12, 0.45, Math.PI / 2 - 0.18) },
              { geometry: new THREE.CylinderGeometry(0.06, 0.07, 0.78, 7), matrix: makeTransform(0.08, 0.26, -0.04, -0.1, -0.52, Math.PI / 2 + 0.14) },
              { geometry: new THREE.CylinderGeometry(0.05, 0.065, 0.72, 7), matrix: makeTransform(-0.02, 0.39, 0.06, 0.18, 0.85, Math.PI / 2 - 0.28) },
              { geometry: new THREE.CylinderGeometry(0.04, 0.05, 0.56, 6), matrix: makeTransform(0.18, 0.46, 0.12, 0.45, 0.1, -0.45) },
              { geometry: new THREE.CylinderGeometry(0.038, 0.048, 0.50, 6), matrix: makeTransform(-0.16, 0.48, -0.12, -0.35, -0.3, 0.42) },
            ],
          },
          {
            material: cutMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.21, 0.21, 0.025, 9), matrix: makeTransform(-0.10, 0.34, -0.05) },
            ],
          },
          {
            material: mossMat,
            parts: [
              { geometry: new THREE.DodecahedronGeometry(0.14, 1), matrix: makeTransform(0.16, 0.52, 0.06, 0, 0.3, 0, 1.1, 0.72, 1.0) },
              { geometry: new THREE.DodecahedronGeometry(0.12, 1), matrix: makeTransform(-0.22, 0.56, -0.12, 0, 0.9, 0, 1.1, 0.65, 0.9) },
              { geometry: new THREE.DodecahedronGeometry(0.15, 0), matrix: makeTransform(0.16, 0.09, 0.14, 0, 0.1, 0, 1.3, 0.45, 1.0) },
            ],
          },
          {
            material: petalMat,
            parts: [
              { geometry: new THREE.DodecahedronGeometry(0.045, 0), matrix: makeTransform(0.22, 0.57, 0.12) },
              { geometry: new THREE.DodecahedronGeometry(0.04, 0), matrix: makeTransform(0.12, 0.16, 0.23) },
              { geometry: new THREE.DodecahedronGeometry(0.038, 0), matrix: makeTransform(-0.20, 0.60, -0.09) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 2. LAVA: Cracked Basalt Boulder & Glowing Cinder Magma Vent ──
    case 'lava': {
      const scoriaTex = getSculptTextures('volcanic_scoria');
      const basaltMat = new THREE.MeshStandardMaterial({ color: 0x3b3335, map: scoriaTex.map, bumpMap: scoriaTex.bumpMap, bumpScale: 0.045, roughness: 0.88, metalness: 0.12 });
      const obsidianTex = getSculptTextures('dark_slate');
      const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x221930, map: obsidianTex.map, bumpMap: obsidianTex.bumpMap, bumpScale: 0.026, roughness: 0.28, metalness: 0.45 });
      const magmaMat = new THREE.MeshStandardMaterial({
        color: 0xff6b1a,
        emissive: 0xff4500,
        emissiveIntensity: 1.55,
        roughness: 0.35,
        metalness: 0.0,
      });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xecd8d0, 0xded4d4, 0xf7e4dc],
        layers: [
          {
            material: basaltMat,
            parts: [
              { geometry: makeFracturedRockGeo(0.41, 2.3, 0.86, 6), matrix: makeTransform(0, 0.06, 0, 0.08, 0.3, 0) },
              { geometry: makeFracturedRockGeo(0.24, 4.1, 0.80, 5), matrix: makeTransform(-0.24, 0.02, 0.20, 0.1, 0.8, 0.1) },
              { geometry: makeFracturedRockGeo(0.22, 5.7, 0.72, 5), matrix: makeTransform(0.26, 0.02, -0.18, 0.15, 0.2, 0.1) },
            ],
          },
          {
            material: magmaMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.065, 0.34, 0.70, 0.015), matrix: makeTransform(0.02, 0.34, 0, 0.18, 0.42, 0.24) },
              { geometry: makeBeveledBoxGeo(0.64, 0.06, 0.07, 0.015), matrix: makeTransform(-0.04, 0.40, 0.02, -0.12, 0.6, -0.25) },
              { geometry: makeCrystalShardGeo(0.11, 0.22, 6), matrix: makeTransform(0.14, 0.60, -0.05, 0.2, 0.5, 0.1) },
            ],
          },
          {
            material: obsidianMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.085, 0.34, 5), matrix: makeTransform(0.18, 0.52, 0.16, 0.28, 0.1, -0.32) },
              { geometry: makeCrystalShardGeo(0.072, 0.28, 5), matrix: makeTransform(-0.22, 0.46, -0.16, -0.22, 0.4, 0.28) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe8d9d2, 0xf2dfd6, 0xd8cccc],
        layers: [
          {
            material: basaltMat,
            parts: [
              // Sculpted fluted mini cinder cone caldera vent
              { geometry: makeSculptedVolcanoGeo(0.46, 0.24, 0.58, 7.2) },
              { geometry: makeFracturedRockGeo(0.16, 9.1, 0.72, 5), matrix: makeTransform(0.28, 0.01, 0.24, 0.1, 0.4, 0.1) },
              { geometry: makeFracturedRockGeo(0.14, 10.4, 0.68, 5), matrix: makeTransform(-0.30, 0.01, -0.20, 0.1, 0.2, 0.2) },
            ],
          },
          {
            material: magmaMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.16, 0.13, 0.10, 8), matrix: makeTransform(0, 0.48, 0) },
              { geometry: makeCrystalShardGeo(0.08, 0.18, 5), matrix: makeTransform(0.04, 0.56, -0.02, 0.3, 0.2, 0.1) },
              { geometry: makeBeveledBoxGeo(0.06, 0.40, 0.09, 0.015), matrix: makeTransform(0.22, 0.28, 0.12, 0, -0.38, -0.45) },
            ],
          },
          {
            material: obsidianMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.06, 0.22, 5), matrix: makeTransform(-0.20, 0.56, 0.10, 0.2, 0.1, 0.2) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 3. HAUNTED GRAVEYARD: Gothic Tombstone & Crypt Sarcophagus w/ Lantern ──
    case 'haunted_graveyard': {
      const stoneTex = trackTex(createGrainTexture('#6e727d', '#434650', 'speckle', 303));
      const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.86, metalness: 0.06 });
      const slateTex = getSculptTextures('dark_slate');
      const graveMossTex = getSculptTextures('moss_turf');
      const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x474b57, map: slateTex.map, bumpMap: slateTex.bumpMap, bumpScale: 0.032, roughness: 0.82, metalness: 0.1 });
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x457a4d, map: graveMossTex.map, bumpMap: graveMossTex.bumpMap, bumpScale: 0.028, roughness: 0.90, metalness: 0.0 });
      const flameMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xffb703,
        emissiveIntensity: 1.8,
        roughness: 0.3,
        metalness: 0.0,
      });

      const archShape = new THREE.Shape();
      archShape.moveTo(-0.27, 0);
      archShape.lineTo(0.27, 0);
      archShape.lineTo(0.27, 0.50);
      archShape.quadraticCurveTo(0.25, 0.78, 0, 0.82);
      archShape.quadraticCurveTo(-0.25, 0.78, -0.27, 0.50);
      archShape.closePath();

      const crossGeo = new THREE.ExtrudeGeometry(createCrossShape(0.22, 0.34, 0.07), {
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 1,
      });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe4e8f0, 0xd8d3e4, 0xeef0ea],
        layers: [
          {
            material: stoneMat,
            parts: [
              // Slightly tilted weathered gothic headstone
              {
                geometry: new THREE.ExtrudeGeometry(archShape, {
                  depth: 0.14,
                  bevelEnabled: true,
                  bevelThickness: 0.025,
                  bevelSize: 0.022,
                  bevelSegments: 2,
                }),
                matrix: makeTransform(0, 0.14, -0.07, 0.04, 0, -0.07),
              },
            ],
          },
          {
            material: darkStoneMat,
            parts: [
              // Stepped plinth base
              { geometry: new THREE.BoxGeometry(0.76, 0.10, 0.44), matrix: makeTransform(0, 0.05, 0) },
              { geometry: new THREE.BoxGeometry(0.64, 0.08, 0.32), matrix: makeTransform(0, 0.13, 0) },
              // Carved relief cross on front face
              { geometry: crossGeo, matrix: makeTransform(-0.02, 0.32, 0.08, 0.04, 0, -0.07) },
            ],
          },
          {
            material: mossMat,
            parts: [
              { geometry: new THREE.DodecahedronGeometry(0.11, 0), matrix: makeTransform(-0.24, 0.11, 0.18, 0, 0.3, 0, 1.3, 0.52, 0.85) },
              { geometry: new THREE.DodecahedronGeometry(0.09, 0), matrix: makeTransform(0.20, 0.65, -0.01, 0, 0.5, 0, 0.9, 0.55, 0.9) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe2e4ec, 0xd9d2e2, 0xeceee8],
        layers: [
          {
            material: stoneMat,
            parts: [
              // Carved crypt sarcophagus body
              { geometry: new THREE.BoxGeometry(0.56, 0.34, 0.78), matrix: makeTransform(0, 0.25, 0) },
              // Slightly askew peaked lid
              { geometry: new THREE.CylinderGeometry(0.24, 0.33, 0.82, 4), matrix: makeTransform(0.02, 0.48, 0, Math.PI / 2, Math.PI / 4 + 0.08, 0.05, 1.0, 1.0, 0.45) },
            ],
          },
          {
            material: darkStoneMat,
            parts: [
              { geometry: new THREE.BoxGeometry(0.70, 0.10, 0.88), matrix: makeTransform(0, 0.05, 0) },
              // Corner iron/stone finials
              { geometry: new THREE.CylinderGeometry(0.04, 0.05, 0.16, 6), matrix: makeTransform(-0.28, 0.16, 0.36) },
              { geometry: new THREE.CylinderGeometry(0.04, 0.05, 0.16, 6), matrix: makeTransform(0.28, 0.16, -0.36) },
              // Tiny lantern hood
              { geometry: new THREE.ConeGeometry(0.08, 0.07, 6), matrix: makeTransform(-0.14, 0.72, 0.18) },
              { geometry: new THREE.CylinderGeometry(0.06, 0.06, 0.025, 6), matrix: makeTransform(-0.14, 0.56, 0.18) },
            ],
          },
          {
            material: flameMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.042, 0.042, 0.11, 6), matrix: makeTransform(-0.14, 0.63, 0.18) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 4. DESERT: Terracotta Amphora Urns & Carved Obelisk Drum ──
    case 'desert': {
      const sandTex = trackTex(createGrainTexture('#d8b073', '#b08446', 'horizontal', 404));
      const clayTex = trackTex(createGrainTexture('#b95c3a', '#7c341d', 'speckle', 405));
      const sandstoneMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.84, metalness: 0.04 });
      const clayMat = new THREE.MeshStandardMaterial({ map: clayTex, roughness: 0.74, metalness: 0.02 });
      const goldTex = getSculptTextures('gold_carved');
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, map: goldTex.map, bumpMap: goldTex.bumpMap, bumpScale: 0.022, roughness: 0.28, metalness: 0.82 });

      const urnProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.11, 0.0),
        new THREE.Vector2(0.19, 0.16),
        new THREE.Vector2(0.21, 0.30),
        new THREE.Vector2(0.13, 0.44),
        new THREE.Vector2(0.085, 0.52),
        new THREE.Vector2(0.125, 0.58),
        new THREE.Vector2(0.09, 0.60),
      ];

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf8ebda, 0xf2dfc8, 0xfcf2e4],
        layers: [
          {
            material: clayMat,
            parts: [
              { geometry: new THREE.LatheGeometry(urnProfile, 12), matrix: makeTransform(-0.15, 0.0, 0.08, 0, 0.2, 0, 1.08, 1.12, 1.08) },
              { geometry: new THREE.LatheGeometry(urnProfile, 10), matrix: makeTransform(0.21, 0.0, -0.14, 0.08, 0.6, -0.12, 0.76, 0.74, 0.76) },
              // Curved handles on big amphora
              { geometry: new THREE.TorusGeometry(0.09, 0.022, 6, 10, Math.PI), matrix: makeTransform(-0.31, 0.42, 0.08, 0, 0, Math.PI / 2) },
              { geometry: new THREE.TorusGeometry(0.09, 0.022, 6, 10, Math.PI), matrix: makeTransform(0.01, 0.42, 0.08, 0, 0, -Math.PI / 2) },
            ],
          },
          {
            material: sandstoneMat,
            parts: [
              { geometry: new THREE.BoxGeometry(0.36, 0.20, 0.32), matrix: makeTransform(0.16, 0.10, 0.20, 0, 0.25, 0) },
              { geometry: new THREE.CylinderGeometry(0.46, 0.48, 0.04, 10), matrix: makeTransform(0, 0.02, 0, 0, 0, 0, 1.0, 1.0, 0.92) },
            ],
          },
          {
            material: goldMat,
            parts: [
              { geometry: new THREE.TorusGeometry(0.19, 0.022, 6, 12), matrix: makeTransform(-0.15, 0.36, 0.08, Math.PI / 2, 0, 0) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf7e7cf, 0xeed9ba, 0xfaf0df],
        layers: [
          {
            material: sandstoneMat,
            parts: [
              // Sculpted sand drift base
              { geometry: addJitter(new THREE.DodecahedronGeometry(0.44, 1), 0.04, 8.2), matrix: makeTransform(0, 0.07, 0, 0, 0.2, 0, 1.05, 0.24, 0.95) },
              // Tilted carved obelisk drum + pyramidion block
              { geometry: new THREE.CylinderGeometry(0.24, 0.31, 0.56, 4), matrix: makeTransform(-0.04, 0.32, 0, 0.08, Math.PI / 4 + 0.14, -0.10) },
              { geometry: new THREE.ConeGeometry(0.25, 0.24, 4), matrix: makeTransform(-0.07, 0.70, 0.03, 0.08, Math.PI / 4 + 0.14, -0.10) },
            ],
          },
          {
            material: goldMat,
            parts: [
              // Hieroglyph collar band + gleaming capstone tip
              { geometry: new THREE.CylinderGeometry(0.275, 0.285, 0.07, 4), matrix: makeTransform(-0.05, 0.44, 0.01, 0.08, Math.PI / 4 + 0.14, -0.10) },
              { geometry: new THREE.ConeGeometry(0.10, 0.11, 4), matrix: makeTransform(-0.08, 0.77, 0.04, 0.08, Math.PI / 4 + 0.14, -0.10) },
            ],
          },
          {
            material: clayMat,
            parts: [
              { geometry: new THREE.BoxGeometry(0.18, 0.14, 0.16), matrix: makeTransform(0.24, 0.12, 0.18, 0.15, 0.6, 0.2) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 5. CANDY PARK: Giant Frosted Cupcake & Chamfered Ribbon Gift Box ──
    case 'candy_park': {
      const sugarTex = getSculptTextures('candy_sugar');
      const wrapperMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, map: sugarTex.map, bumpMap: sugarTex.bumpMap, bumpScale: 0.02, roughness: 0.56, metalness: 0.04 });
      const icingMat = new THREE.MeshStandardMaterial({ color: 0xfff8f0, map: sugarTex.map, bumpMap: sugarTex.bumpMap, bumpScale: 0.015, roughness: 0.32, metalness: 0.02 });
      const cherryMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.16, metalness: 0.08, emissive: 0x7f1d1d, emissiveIntensity: 0.15 });
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, map: sugarTex.map, bumpMap: sugarTex.bumpMap, bumpScale: 0.015, roughness: 0.26, metalness: 0.35 });
      const boxMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, map: sugarTex.map, bumpMap: sugarTex.bumpMap, bumpScale: 0.02, roughness: 0.38, metalness: 0.05 });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xffeef6, 0xfff6e5, 0xf2faff],
        layers: [
          {
            material: wrapperMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.36, 0.25, 0.38, 14), 1.4), matrix: makeTransform(0, 0.19, 0) },
            ],
          },
          {
            material: icingMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.24, 0.13, 8, 12), 1.6), matrix: makeTransform(0, 0.42, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.15, 0.10, 8, 10), 1.6), matrix: makeTransform(0, 0.56, 0, Math.PI / 2, 0, 0.2) },
              { geometry: new THREE.SphereGeometry(0.10, 10, 8), matrix: makeTransform(0, 0.67, 0) },
            ],
          },
          {
            material: cherryMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.085, 10, 8), matrix: makeTransform(0.03, 0.78, 0.02) },
            ],
          },
          {
            material: ribbonMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.022, 0.022, 0.09, 6), matrix: makeTransform(0.18, 0.53, 0.16, 0.4, 0.3, 0.6) },
              { geometry: new THREE.CylinderGeometry(0.022, 0.022, 0.09, 6), matrix: makeTransform(-0.20, 0.52, -0.10, -0.3, 0.5, -0.5) },
              { geometry: new THREE.CylinderGeometry(0.022, 0.022, 0.09, 6), matrix: makeTransform(-0.08, 0.62, 0.18, 0.6, 0.2, 0.2) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf6f0ff, 0xe8faff, 0xfff0f5],
        layers: [
          {
            material: boxMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.66, 0.46, 0.66, 0.03), matrix: makeTransform(0, 0.23, 0) },
              { geometry: makeBeveledBoxGeo(0.74, 0.14, 0.74, 0.025), matrix: makeTransform(0, 0.52, 0) },
            ],
          },
          {
            material: ribbonMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.14, 0.60, 0.76, 0.015), matrix: makeTransform(0, 0.30, 0) },
              { geometry: makeBeveledBoxGeo(0.76, 0.60, 0.14, 0.015), matrix: makeTransform(0, 0.30, 0) },
              { geometry: new THREE.TorusGeometry(0.11, 0.038, 7, 12), matrix: makeTransform(-0.12, 0.66, 0, 0.2, 0.3, 0.4, 1.25, 0.75, 0.6) },
              { geometry: new THREE.TorusGeometry(0.11, 0.038, 7, 12), matrix: makeTransform(0.12, 0.66, 0, 0.2, -0.3, -0.4, 1.25, 0.75, 0.6) },
            ],
          },
          {
            material: cherryMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.06, 8, 8), matrix: makeTransform(0, 0.63, 0) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 6. FACTORY: Industrial Oil Barrel + Cogwheel & Chamfered Timber/Alloy Crate ──
    case 'factory': {
      const hazTex = trackTex(createHazardBandTexture('#facc15', '#1e293b'));
      const woodTex = getSculptTextures('wood_crate');
      const ironTex = getSculptTextures('riveted_iron');
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, map: ironTex.map, bumpMap: ironTex.bumpMap, bumpScale: 0.035, roughness: 0.38, metalness: 0.74 });
      const timberCrateMat = new THREE.MeshStandardMaterial({ color: 0xd2a46d, map: woodTex.map, bumpMap: woodTex.bumpMap, bumpScale: 0.035, roughness: 0.78, metalness: 0.04 });
      const hazMat = new THREE.MeshStandardMaterial({ map: hazTex, roughness: 0.44, metalness: 0.25 });
      const rustMat = new THREE.MeshStandardMaterial({ color: 0xb45309, map: ironTex.map, bumpMap: ironTex.bumpMap, bumpScale: 0.03, roughness: 0.58, metalness: 0.46 });
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.1,
      });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe8edf2, 0xf2ece4, 0xdce4ea],
        layers: [
          {
            material: steelMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 0.78, 12), 1.4), matrix: makeTransform(-0.08, 0.39, 0) },
              { geometry: new THREE.TorusGeometry(0.285, 0.025, 6, 12), matrix: makeTransform(-0.08, 0.04, 0, Math.PI / 2, 0, 0) },
              { geometry: new THREE.TorusGeometry(0.285, 0.025, 6, 12), matrix: makeTransform(-0.08, 0.28, 0, Math.PI / 2, 0, 0) },
              { geometry: new THREE.TorusGeometry(0.285, 0.025, 6, 12), matrix: makeTransform(-0.08, 0.52, 0, Math.PI / 2, 0, 0) },
              { geometry: new THREE.TorusGeometry(0.285, 0.025, 6, 12), matrix: makeTransform(-0.08, 0.76, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: hazMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.286, 0.286, 0.20, 12, 1, true), matrix: makeTransform(-0.08, 0.40, 0) },
            ],
          },
          {
            material: rustMat,
            parts: [
              { geometry: applyTriplanarUVs(buildCogGeometry(0.24, 0.08, 0.06, 8), 2.0), matrix: makeTransform(0.24, 0.23, 0.10, 0.18, -0.78, 0.12) },
              { geometry: new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), matrix: makeTransform(-0.14, 0.81, 0.06) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf2ede2, 0xf4e8d8, 0xeae6dc],
        layers: [
          {
            material: timberCrateMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.68, 0.64, 0.68, 0.028), matrix: makeTransform(0, 0.32, 0) },
            ],
          },
          {
            material: rustMat,
            parts: [
              // Beveled mitered iron corner frames & diagonal X-brace
              { geometry: makeBeveledBoxGeo(0.76, 0.085, 0.76, 0.015), matrix: makeTransform(0, 0.05, 0) },
              { geometry: makeBeveledBoxGeo(0.76, 0.085, 0.76, 0.015), matrix: makeTransform(0, 0.60, 0) },
              { geometry: makeBeveledBoxGeo(0.075, 0.68, 0.075, 0.012), matrix: makeTransform(0.34, 0.32, 0.34) },
              { geometry: makeBeveledBoxGeo(0.075, 0.68, 0.075, 0.012), matrix: makeTransform(-0.34, 0.32, 0.34) },
              { geometry: makeBeveledBoxGeo(0.075, 0.68, 0.075, 0.012), matrix: makeTransform(0.34, 0.32, -0.34) },
              { geometry: makeBeveledBoxGeo(0.075, 0.68, 0.075, 0.012), matrix: makeTransform(-0.34, 0.32, -0.34) },
              { geometry: makeBeveledBoxGeo(0.72, 0.07, 0.74, 0.012), matrix: makeTransform(0, 0.32, 0, 0, 0, 0.72) },
            ],
          },
          {
            material: ledMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.22, 0.08, 0.72, 0.012), matrix: makeTransform(0, 0.45, 0) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 7. TOXIC SEWER: Bio-Hazard Slime Drum & Broken Ooze Pipe Junction ──
    case 'toxic_sewer': {
      const hazTex = trackTex(createHazardBandTexture('#84cc16', '#1c1917'));
      const grimeTex = trackTex(createGrainTexture('#475554', '#2a3332', 'speckle', 707));
      const drumMat = new THREE.MeshStandardMaterial({ map: grimeTex, roughness: 0.56, metalness: 0.58 });
      const hazMat = new THREE.MeshStandardMaterial({ map: hazTex, roughness: 0.42, metalness: 0.15 });
      const slimeMat = new THREE.MeshStandardMaterial({
        color: 0x84cc16,
        emissive: 0x4ade80,
        emissiveIntensity: 1.35,
        roughness: 0.22,
        metalness: 0.05,
      });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe8f5e0, 0xebf2dc, 0xdcece2],
        layers: [
          {
            material: drumMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.27, 0.29, 0.74, 12), matrix: makeTransform(-0.04, 0.37, 0, 0.04, 0, -0.08) },
              { geometry: new THREE.TorusGeometry(0.28, 0.025, 6, 12), matrix: makeTransform(-0.06, 0.72, 0.01, Math.PI / 2, 0, -0.08) },
              { geometry: new THREE.TorusGeometry(0.29, 0.025, 6, 12), matrix: makeTransform(-0.02, 0.16, 0, Math.PI / 2, 0, -0.08) },
            ],
          },
          {
            material: hazMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.285, 0.285, 0.22, 12, 1, true), matrix: makeTransform(-0.04, 0.42, 0, 0.04, 0, -0.08) },
            ],
          },
          {
            material: slimeMat,
            parts: [
              // Overflowing neon lime puddle & bubbling top ooze
              { geometry: new THREE.CylinderGeometry(0.23, 0.23, 0.05, 10), matrix: makeTransform(-0.07, 0.73, 0.01, 0.04, 0, -0.08) },
              { geometry: new THREE.CylinderGeometry(0.42, 0.45, 0.035, 12), matrix: makeTransform(0.06, 0.02, 0.05, 0, 0, 0, 1.0, 1.0, 0.85) },
              { geometry: new THREE.SphereGeometry(0.075, 8, 8), matrix: makeTransform(0.04, 0.78, 0.03) },
              { geometry: new THREE.SphereGeometry(0.055, 8, 8), matrix: makeTransform(0.28, 0.06, 0.14) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe4f2e6, 0xf0f4e0, 0xd8eae4],
        layers: [
          {
            material: drumMat,
            parts: [
              // Broken flanged sewer pipe junction
              { geometry: new THREE.CylinderGeometry(0.20, 0.20, 0.76, 10), matrix: makeTransform(0, 0.24, 0, 0, 0, Math.PI / 2) },
              { geometry: new THREE.CylinderGeometry(0.27, 0.27, 0.07, 10), matrix: makeTransform(-0.36, 0.24, 0, 0, 0, Math.PI / 2) },
              { geometry: new THREE.CylinderGeometry(0.27, 0.27, 0.07, 10), matrix: makeTransform(0.36, 0.24, 0, 0, 0, Math.PI / 2) },
              // Rising vertical vent collar
              { geometry: new THREE.CylinderGeometry(0.16, 0.18, 0.34, 10), matrix: makeTransform(0, 0.44, 0) },
              { geometry: new THREE.CylinderGeometry(0.22, 0.22, 0.055, 10), matrix: makeTransform(0, 0.60, 0) },
            ],
          },
          {
            material: slimeMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.14, 10, 8), matrix: makeTransform(0, 0.66, 0, 0, 0, 0, 1.0, 0.75, 1.0) },
              { geometry: new THREE.SphereGeometry(0.06, 8, 8), matrix: makeTransform(0.12, 0.76, -0.05) },
              { geometry: new THREE.CylinderGeometry(0.28, 0.30, 0.03, 10), matrix: makeTransform(0, 0.02, 0.14) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 8. ICE CASTLE: Glacial Crystal Spire Cluster & Frosted Rune Monolith ──
    case 'ice_castle': {
      const snowTex = getSculptTextures('snow_drift');
      const iceTex = getSculptTextures('ice_crystal');
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xeff6ff, map: snowTex.map, bumpMap: snowTex.bumpMap, bumpScale: 0.028, roughness: 0.78, metalness: 0.02 });
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        map: iceTex.map,
        bumpMap: iceTex.bumpMap,
        bumpScale: 0.028,
        emissive: 0x0284c7,
        emissiveIntensity: 0.32,
        roughness: 0.18,
        metalness: 0.24,
        transparent: true,
        opacity: 0.9,
      });
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.45,
        roughness: 0.18,
        metalness: 0.1,
      });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe8f6ff, 0xddf2ff, 0xf2faff],
        layers: [
          {
            material: snowMat,
            parts: [
              { geometry: makeFracturedRockGeo(0.42, 12.2, 0.34, 5), matrix: makeTransform(0, 0.01, 0) },
            ],
          },
          {
            material: iceMat,
            parts: [
              { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.18, 0.88, 6), 1.4), matrix: makeTransform(0.0, 0.44, 0.0, 0.08, 0.3, -0.06) },
              { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.13, 0.64, 6), 1.4), matrix: makeTransform(-0.22, 0.32, 0.10, 0.22, 0.9, 0.32) },
              { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.12, 0.56, 6), 1.4), matrix: makeTransform(0.24, 0.28, -0.10, -0.18, 0.4, -0.36) },
              { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.09, 0.42, 5), 1.4), matrix: makeTransform(0.08, 0.22, 0.22, 0.38, 0.2, 0.14) },
            ],
          },
          {
            material: coreMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.10, 0.24, 6), matrix: makeTransform(0.0, 0.38, 0.02, 0.3, 0.4, 0.1) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe6f4ff, 0xdceeff, 0xf0f8ff],
        layers: [
          {
            material: snowMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.68, 0.14, 0.68, 0.025), matrix: makeTransform(0, 0.07, 0) },
            ],
          },
          {
            material: iceMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.34, 0.62, 6), 1.2), matrix: makeTransform(0, 0.42, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.24, 0.20, 6), 1.4), matrix: makeTransform(0, 0.82, 0) },
              { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.06, 0.28, 5), 1.6), matrix: makeTransform(0.28, 0.48, 0, Math.PI, 0, 0) },
              { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.055, 0.24, 5), 1.6), matrix: makeTransform(-0.28, 0.46, 0.06, Math.PI, 0, 0) },
            ],
          },
          {
            material: coreMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.11, 0.30, 6), matrix: makeTransform(0, 0.46, 0.24) },
              { geometry: makeCrystalShardGeo(0.11, 0.30, 6), matrix: makeTransform(0, 0.46, -0.24) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 9. CYBERPUNK: Chamfered Holo-Server Rack & Twin Plasma Battery Pod ──
    case 'cyberpunk': {
      const cyberTex = getSculptTextures('cyber_carbon');
      const alloyTex = getSculptTextures('imperial_alloy');
      const carbonMat = new THREE.MeshStandardMaterial({ color: 0x262c3d, map: cyberTex.map, bumpMap: cyberTex.bumpMap, bumpScale: 0.025, roughness: 0.38, metalness: 0.76 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, map: alloyTex.map, bumpMap: alloyTex.bumpMap, bumpScale: 0.02, roughness: 0.28, metalness: 0.85 });
      const cyanMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.85,
        roughness: 0.22,
        metalness: 0.1,
      });
      const magMat = new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0xf43f5e,
        emissiveIntensity: 1.75,
        roughness: 0.22,
        metalness: 0.1,
      });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xe8f4ff, 0xf5e8ff, 0xe2e8f0],
        layers: [
          {
            material: carbonMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.64, 0.72, 0.56, 0.025), matrix: makeTransform(0, 0.36, 0) },
              { geometry: makeBeveledBoxGeo(0.68, 0.10, 0.62, 0.02), matrix: makeTransform(0, 0.74, 0.02, 0.14, 0, 0) },
            ],
          },
          {
            material: trimMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.72, 0.08, 0.64, 0.015), matrix: makeTransform(0, 0.04, 0) },
              { geometry: makeBeveledBoxGeo(0.06, 0.72, 0.62, 0.012), matrix: makeTransform(-0.33, 0.36, 0) },
              { geometry: makeBeveledBoxGeo(0.06, 0.72, 0.62, 0.012), matrix: makeTransform(0.33, 0.36, 0) },
            ],
          },
          {
            material: cyanMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.46, 0.045, 0.60, 0.01), matrix: makeTransform(0, 0.56, 0) },
              { geometry: makeBeveledBoxGeo(0.46, 0.045, 0.60, 0.01), matrix: makeTransform(0, 0.32, 0) },
            ],
          },
          {
            material: magMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.46, 0.045, 0.60, 0.01), matrix: makeTransform(0, 0.44, 0) },
              { geometry: makeBeveledBoxGeo(0.22, 0.045, 0.60, 0.01), matrix: makeTransform(-0.12, 0.20, 0) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xebf2ff, 0xf6ebff, 0xe4e8f2],
        layers: [
          {
            material: carbonMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.72, 0.12, 0.54, 0.02), matrix: makeTransform(0, 0.06, 0) },
              { geometry: makeBeveledBoxGeo(0.72, 0.10, 0.54, 0.02), matrix: makeTransform(0, 0.70, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 10), 1.6), matrix: makeTransform(-0.18, 0.38, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 10), 1.6), matrix: makeTransform(0.18, 0.38, 0) },
            ],
          },
          {
            material: trimMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.06, 0.68, 0.08, 0.012), matrix: makeTransform(-0.34, 0.38, 0.22) },
              { geometry: makeBeveledBoxGeo(0.06, 0.68, 0.08, 0.012), matrix: makeTransform(0.34, 0.38, 0.22) },
              { geometry: makeBeveledBoxGeo(0.06, 0.68, 0.08, 0.012), matrix: makeTransform(-0.34, 0.38, -0.22) },
              { geometry: makeBeveledBoxGeo(0.06, 0.68, 0.08, 0.012), matrix: makeTransform(0.34, 0.38, -0.22) },
            ],
          },
          {
            material: cyanMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.155, 0.155, 0.30, 10, 1, true), matrix: makeTransform(-0.18, 0.38, 0) },
            ],
          },
          {
            material: magMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.155, 0.155, 0.30, 10, 1, true), matrix: makeTransform(0.18, 0.38, 0) },
            ],
          },
        ],
      };
      return [vA, vB];
    }

    // ── 10. SPACE STATION: Imperial Hex Cargo Pod & Golden Capacitor Relay ──
    case 'space_station':
    default: {
      const alloyTex = getSculptTextures('imperial_alloy');
      const goldTex = getSculptTextures('gold_carved');
      const hullMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, map: alloyTex.map, bumpMap: alloyTex.bumpMap, bumpScale: 0.025, roughness: 0.32, metalness: 0.68 });
      const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, map: alloyTex.map, bumpMap: alloyTex.bumpMap, bumpScale: 0.025, roughness: 0.44, metalness: 0.72 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, map: goldTex.map, bumpMap: goldTex.bumpMap, bumpScale: 0.02, roughness: 0.26, metalness: 0.84 });
      const crimsonMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.75,
        roughness: 0.25,
        metalness: 0.1,
      });

      const vA: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf2f4f8, 0xf8f4e8, 0xe8ecf4],
        layers: [
          {
            material: hullMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.36, 0.39, 0.56, 6), 1.4), matrix: makeTransform(0, 0.36, 0, 0, Math.PI / 6, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.36, 0.12, 6), 1.4), matrix: makeTransform(0, 0.68, 0, 0, Math.PI / 6, 0) },
            ],
          },
          {
            material: slateMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.44, 0.10, 6), 1.4), matrix: makeTransform(0, 0.05, 0, 0, Math.PI / 6, 0) },
            ],
          },
          {
            material: goldMat,
            parts: [
              { geometry: new THREE.TorusGeometry(0.38, 0.03, 6, 6), matrix: makeTransform(0, 0.36, 0, Math.PI / 2, 0, Math.PI / 6) },
              { geometry: makeBeveledBoxGeo(0.08, 0.58, 0.76, 0.015), matrix: makeTransform(0, 0.36, 0) },
            ],
          },
          {
            material: crimsonMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.065, 8, 8), matrix: makeTransform(0, 0.77, 0) },
            ],
          },
        ],
      };

      const vB: VariantBlueprint = {
        tintPalette: [0xffffff, 0xf2f5fa, 0xfff8e6, 0xe8edf4],
        layers: [
          {
            material: slateMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.68, 0.12, 0.68, 0.02), matrix: makeTransform(0, 0.06, 0) },
              { geometry: makeBeveledBoxGeo(0.68, 0.10, 0.68, 0.02), matrix: makeTransform(0, 0.70, 0) },
              { geometry: makeBeveledBoxGeo(0.07, 0.66, 0.07, 0.012), matrix: makeTransform(0.28, 0.38, 0.28) },
              { geometry: makeBeveledBoxGeo(0.07, 0.66, 0.07, 0.012), matrix: makeTransform(-0.28, 0.38, 0.28) },
              { geometry: makeBeveledBoxGeo(0.07, 0.66, 0.07, 0.012), matrix: makeTransform(0.28, 0.38, -0.28) },
              { geometry: makeBeveledBoxGeo(0.07, 0.66, 0.07, 0.012), matrix: makeTransform(-0.28, 0.38, -0.28) },
            ],
          },
          {
            material: hullMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.22, 0.26, 0.14, 8), 1.6), matrix: makeTransform(0, 0.19, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.26, 0.22, 0.14, 8), 1.6), matrix: makeTransform(0, 0.57, 0) },
            ],
          },
          {
            material: goldMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.18, 0.42, 6), matrix: makeTransform(0, 0.38, 0) },
            ],
          },
        ],
      };
      return [vA, vB];
    }
  }
}

/**
 * Returns theme-matched debris particle hex colors when a Story custom destructible explodes.
 */
export function getStoryDestructibleDebrisColors(theme: ArenaTheme): [number, number, number] {
  switch (theme) {
    case 'meadow':
      return [0x6f4a2d, 0x4f9d3a, 0xc89e68];
    case 'lava':
      return [0x352f31, 0xff5a1f, 0x1a1324];
    case 'haunted_graveyard':
      return [0x6e727d, 0x3b3e47, 0x4c7c52];
    case 'desert':
      return [0xb95c3a, 0xd8b073, 0xeab308];
    case 'candy_park':
      return [0xf472b6, 0xfff8f0, 0xfacc15];
    case 'factory':
      return [0x64748b, 0xfacc15, 0xb45309];
    case 'toxic_sewer':
      return [0x475554, 0x84cc16, 0x22c55e];
    case 'ice_castle':
      return [0x7dd3fc, 0xeff6ff, 0x38bdf8];
    case 'cyberpunk':
      return [0x1e2230, 0x06b6d4, 0xec4899];
    case 'space_station':
    default:
      return [0xe2e8f0, 0x334155, 0xfacc15];
  }
}

/**
 * Builds batched multi-layer InstancedMeshes for all soft-block positions in a Story Mode sector.
 * Supports O(1) swap-removal per destroyed cell key (`y * 256 + x`).
 */
export function buildStoryDestructibleSet(
  theme: ArenaTheme,
  positions: Array<{ x: number; y: number }>,
  offsetX: number,
  offsetZ: number
): StoryDestructibleSet {
  const group = new THREE.Group();
  group.name = `story_destructibles_${theme}`;

  const ownedTextures: THREE.Texture[] = [];
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];

  const blueprints = createThemeVariantBlueprints(theme, ownedTextures);
  // Track materials created inside blueprints for guaranteed disposal
  const matSet = new Set<THREE.Material>();
  for (const bp of blueprints) {
    for (const layer of bp.layers) {
      matSet.add(layer.material);
    }
  }
  matSet.forEach((m) => ownedMaterials.push(m));

  // Deterministically partition coordinates across the 2 variants per theme
  const variantCoords: Array<Array<{ x: number; y: number; key: number }>> = blueprints.map(() => []);
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const key = p.y * 256 + p.x;
    const h = Math.abs(Math.imul(p.x * 73856093 ^ p.y * 19349663, 2654435761)) >>> 0;
    const variantIdx = h % blueprints.length;
    variantCoords[variantIdx].push({ x: p.x, y: p.y, key });
  }

  const keyToSlot = new Map<number, { variant: number; index: number }>();
  const keyToPos = new Map<number, { wx: number; wz: number }>();
  const buckets: VariantInstanceBucket[] = [];
  const allMeshes: THREE.InstancedMesh[] = [];

  for (let v = 0; v < blueprints.length; v++) {
    const bp = blueprints[v];
    const coords = variantCoords[v];
    const bucketMeshes: THREE.InstancedMesh[] = [];
    const instanceToKey: number[] = [];

    if (coords.length > 0) {
      // Pre-build merged geometries for each material layer of this variant
      const layerGeoms: Array<{ geom: THREE.BufferGeometry; layer: LayerSpec }> = [];
      for (const layer of bp.layers) {
        const merged = normalizeAndMergeParts(layer.parts);
        if (!merged) continue;
        ownedGeometries.push(merged);
        layerGeoms.push({ geom: merged, layer });
      }

      for (const lg of layerGeoms) {
        const mesh = new THREE.InstancedMesh(lg.geom, lg.layer.material, coords.length);
        mesh.castShadow = lg.layer.castShadow !== false;
        mesh.receiveShadow = lg.layer.receiveShadow !== false;
        mesh.count = coords.length;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

        for (let idx = 0; idx < coords.length; idx++) {
          const c = coords[idx];
          const wx = c.x - offsetX;
          const wz = c.y - offsetZ;
          const h = Math.abs(Math.imul(c.x * 374761393 ^ c.y * 668265263, 1274126177)) >>> 0;
          const yaw =
            theme === 'haunted_graveyard' || theme === 'factory' || theme === 'cyberpunk'
              ? ((h % 4) * Math.PI) / 2 + (((h >> 4) % 11) - 5) * 0.025
              : ((h % 360) * Math.PI) / 180;
          const scale = 0.90 + ((h >> 8) % 21) * 0.01; // 0.90 .. 1.10 organic scale variety

          EULER_TMP.set(0, yaw, 0);
          QUAT_TMP.setFromEuler(EULER_TMP);
          POS_TMP.set(wx, 0, wz);
          SCALE_TMP.set(scale, scale, scale);
          MAT_TMP.compose(POS_TMP, QUAT_TMP, SCALE_TMP);
          mesh.setMatrixAt(idx, MAT_TMP);

          const tintHex = bp.tintPalette[(h >> 16) % bp.tintPalette.length];
          COLOR_TMP.setHex(tintHex);
          mesh.setColorAt(idx, COLOR_TMP);
        }

        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();

        bucketMeshes.push(mesh);
        allMeshes.push(mesh);
        group.add(mesh);
      }

      for (let idx = 0; idx < coords.length; idx++) {
        const c = coords[idx];
        instanceToKey.push(c.key);
        keyToSlot.set(c.key, { variant: v, index: idx });
        keyToPos.set(c.key, { wx: c.x - offsetX, wz: c.y - offsetZ });
      }
    }

    buckets.push({
      meshes: bucketMeshes,
      instanceToKey,
      disposables: [],
    });
  }

  const swapMat = new THREE.Matrix4();
  const swapCol = new THREE.Color();

  const removeAtKey = (key: number): boolean => {
    const slot = keyToSlot.get(key);
    if (!slot) return false;
    const bucket = buckets[slot.variant];
    const lastIdx = bucket.instanceToKey.length - 1;
    if (lastIdx < 0) return false;

    const removeIdx = slot.index;
    if (removeIdx !== lastIdx) {
      const movedKey = bucket.instanceToKey[lastIdx];
      for (let m = 0; m < bucket.meshes.length; m++) {
        const mesh = bucket.meshes[m];
        mesh.getMatrixAt(lastIdx, swapMat);
        mesh.setMatrixAt(removeIdx, swapMat);
        if (mesh.instanceColor) {
          mesh.getColorAt(lastIdx, swapCol);
          mesh.setColorAt(removeIdx, swapCol);
        }
      }
      bucket.instanceToKey[removeIdx] = movedKey;
      keyToSlot.set(movedKey, { variant: slot.variant, index: removeIdx });
    }

    bucket.instanceToKey.pop();
    keyToSlot.delete(key);
    keyToPos.delete(key);

    for (let m = 0; m < bucket.meshes.length; m++) {
      const mesh = bucket.meshes[m];
      mesh.count = bucket.instanceToKey.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return true;
  };

  const getWorldPosAtKey = (key: number, target: THREE.Vector3): boolean => {
    const p = keyToPos.get(key);
    if (!p) return false;
    target.set(p.wx, 0.35, p.wz);
    return true;
  };

  const dispose = () => {
    for (const m of allMeshes) {
      group.remove(m);
      m.dispose();
    }
    for (const g of ownedGeometries) g.dispose();
    for (const m of ownedMaterials) m.dispose();
    for (const t of ownedTextures) t.dispose();
    keyToSlot.clear();
    keyToPos.clear();
  };

  return {
    group,
    meshes: allMeshes,
    removeAtKey,
    getWorldPosAtKey,
    dispose,
  };
}
