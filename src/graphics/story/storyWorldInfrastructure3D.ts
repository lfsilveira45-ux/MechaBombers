/**
 * MechaBombers - Story Mode 10-Biome Authentic 3D World Infrastructure & Landmark Renderer
 *
 * Strictly enforces each planet's unique identity without visual cross-contamination:
 *  - meadow (prehistoric_wilds): dirt trails, giant fossil ribcage arches, colossal dino skulls & spines (ZERO buildings/lamps/cars)
 *  - lava (volcanic_caldera): glowing magma sulcos/rivers w/ scorched basalt banks, small/med active volcanoes & obsidian spires (ZERO buildings/lamps/cars)
 *  - desert (ancient_ruins): sandstone causeways, stepped pyramids, ruined colonnade temples, obelisks, sphinxes & carved arches (ZERO modern carts/neon)
 *  - ice_castle (glacial_citadel): frost causeways, carved ice bastion partition walls, turrets, frozen keeps & ice arches
 *  - factory (partitioned_factory): enclosed industrial bays divided by steel partition walls, articulated robot arms, hydraulic presses, crate banks, crane gantries & rail flatbeds
 *  - toxic_sewer (biotoxic_facility): concrete containment walls, open green acid-sludge canals, bio-vat chambers, pump stations & pipe viaducts
 *  - space_station (orbital_fortress): titanium bulkhead compartments, docked star-fighters, armored modules & gantries
 *  - haunted_graveyard (gothic_cemetery): cobblestone trails, walled/iron-railed burial plots, aligned tombstones, mausoleums, gargoyle statues & iron gates
 *  - candy_park (candy_city): organized sunny street/block grid with 100% custom candy buildings & daytime carts (ZERO lights/neon/glow)
 *  - cyberpunk (cyber_metropolis): wet Neo Tokyo Neon avenues, crosswalks, traffic signals, skyscrapers w/ blade signs, toriis, streetlamps & cyber-cars
 */

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArenaTheme } from '../../game/types';
import {
  getBiomeInfraRules,
  isToxicCanalTile,
  LAVA_BRIDGES,
  LAVA_ISLANDS,
  TOXIC_CANAL_TRENCHES,
  type BuildingFootprintSpec,
  type CorridorSurfaceStyle,
  type StoryWorldInfrastructureLayout,
} from '../../game/story/storyWorldLayout';
import type { DecorPlacement } from '../../game/story/storyDecorLayout';
import {
  instantiateDecorBlueprint,
  instantiateDecorVariants,
  tx,
  type DecorBlueprint,
  type DecorPart,
} from './storyDecorPlacement';
import {
  applyTriplanarUVs,
  makeBeveledBoxGeo,
  makeCrystalShardGeo,
  makeFracturedRockGeo,
  makeOrganicSkullGeo,
  makeSculptedLeafGeo,
  makeSculptedVolcanoGeo,
  makeSculptMat,
  makeSpokedGearGeo,
  makeTaperedTubeGeo,
  type SculptSurfaceKind,
} from './storySculptKit';

// ─────────────────────────────────────────────────────────────────────────────
// MODULE-SCOPED PROCEDURAL TEXTURE CACHE (never disposed per sector)
// ─────────────────────────────────────────────────────────────────────────────

const infraTexCache = new Map<string, THREE.CanvasTexture>();

function getCachedCanvasTex(
  key: string,
  size: number,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture {
  const existing = infraTexCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  infraTexCache.set(key, tex);
  return tex;
}

function seededNoise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface ThemeVisualStyle {
  walkwayBase: string;
  walkwayAlt: string;
  edgeAccent: string;
  centerAccent: string;
  padFill: string;
  padLine: string;
  curbHex: number;
  curbEmissive: number;
  curbEmissiveInt: number;
  bldgSurface: SculptSurfaceKind;
  facadePrimary: number;
  facadeSecondary: number;
  roofHex: number;
  trimHex: number;
  windowGlow: string;
  windowDim: string;
  accentPalette: number[];
  lightGlow: number;
  vehicleColors: number[];
}

const THEME_STYLES: Record<string, ThemeVisualStyle> = {
  cyberpunk: {
    walkwayBase: '#111626',
    walkwayAlt: '#1b2238',
    edgeAccent: '#38bdf8',
    centerAccent: '#facc15',
    padFill: '#242b42',
    padLine: '#374263',
    curbHex: 0x06b6d4,
    curbEmissive: 0x0891b2,
    curbEmissiveInt: 0.72,
    bldgSurface: 'cyber_carbon',
    facadePrimary: 0x1a1f36,
    facadeSecondary: 0x22294a,
    roofHex: 0x0f172a,
    trimHex: 0x334155,
    windowGlow: '#38bdf8',
    windowDim: '#ec4899',
    accentPalette: [0x22d3ee, 0xf43f5e, 0xfacc15, 0xa855f7],
    lightGlow: 0x22d3ee,
    vehicleColors: [0x06b6d4, 0xf43f5e, 0xfacc15, 0x8b5cf6],
  },
  meadow: {
    walkwayBase: '#8e6d44',
    walkwayAlt: '#775835',
    edgeAccent: '#5f7d3a',
    centerAccent: '#a58255',
    padFill: '#648f48',
    padLine: '#4c7036',
    curbHex: 0x7c5c3e,
    curbEmissive: 0x000000,
    curbEmissiveInt: 0,
    bldgSurface: 'rock_stratified',
    facadePrimary: 0x8b7e6b,
    facadeSecondary: 0x786c5c,
    roofHex: 0x5c5346,
    trimHex: 0x4b4238,
    windowGlow: '#e5d4b3',
    windowDim: '#5c4932',
    accentPalette: [0xfde047],
    lightGlow: 0x000000,
    vehicleColors: [0x000000],
  },
  desert: {
    walkwayBase: '#c9a165',
    walkwayAlt: '#b0864c',
    edgeAccent: '#e2c792',
    centerAccent: '#d97706',
    padFill: '#d2ae76',
    padLine: '#a47d47',
    curbHex: 0xb88b52,
    curbEmissive: 0x000000,
    curbEmissiveInt: 0,
    bldgSurface: 'sandstone_carved',
    facadePrimary: 0xd4b078,
    facadeSecondary: 0xb68952,
    roofHex: 0xeab308,
    trimHex: 0xa47844,
    windowGlow: '#6b3a12',
    windowDim: '#3f1e06',
    accentPalette: [0xeab308, 0xb8860b, 0x0e7490, 0x9a3412],
    lightGlow: 0x000000,
    vehicleColors: [0x000000],
  },
  candy_park: {
    walkwayBase: '#e6b87d',
    walkwayAlt: '#d49a5c',
    edgeAccent: '#fff1f2',
    centerAccent: '#fef08a',
    padFill: '#f9d6e4',
    padLine: '#f4b4ce',
    curbHex: 0xf3c692,
    curbEmissive: 0x000000, // STRICTLY ZERO EMISSIVE GLOW in daytime Candy World
    curbEmissiveInt: 0,
    bldgSurface: 'candy_sugar',
    facadePrimary: 0xfdf2f8,
    facadeSecondary: 0xfef3c7,
    roofHex: 0xf43f5e,
    trimHex: 0x38bdf8,
    windowGlow: '#7dd3fc',
    windowDim: '#f9a8d4',
    accentPalette: [0xf43f5e, 0x38bdf8, 0x4ade80, 0xfacc15],
    lightGlow: 0x000000,
    vehicleColors: [0xf472b6, 0x38bdf8, 0x4ade80, 0xfbbf24, 0xc084fc],
  },
  factory: {
    walkwayBase: '#27303f',
    walkwayAlt: '#1e2531',
    edgeAccent: '#eab308',
    centerAccent: '#64748b',
    padFill: '#3b4658',
    padLine: '#212936',
    curbHex: 0xeab308,
    curbEmissive: 0x78350f,
    curbEmissiveInt: 0.16,
    bldgSurface: 'riveted_iron',
    facadePrimary: 0x475569,
    facadeSecondary: 0x334155,
    roofHex: 0x1e293b,
    trimHex: 0xf59e0b,
    windowGlow: '#fb923c',
    windowDim: '#64748b',
    accentPalette: [0xf59e0b, 0xef4444, 0x38bdf8, 0xfacc15],
    lightGlow: 0xfdba74,
    vehicleColors: [0xeab308, 0xd97706, 0x475569, 0xe11d48],
  },
  toxic_sewer: {
    walkwayBase: '#1d2b24',
    walkwayAlt: '#15211b',
    edgeAccent: '#84cc16',
    centerAccent: '#334e3e',
    padFill: '#2f4037',
    padLine: '#1a2720',
    curbHex: 0x65a30d,
    curbEmissive: 0x4d7c0f,
    curbEmissiveInt: 0.42,
    bldgSurface: 'dark_slate',
    facadePrimary: 0x334139,
    facadeSecondary: 0x3f4e46,
    roofHex: 0x1e2923,
    trimHex: 0x84cc16,
    windowGlow: '#a3e635',
    windowDim: '#166534',
    accentPalette: [0x84cc16, 0xf59e0b, 0x4ade80, 0x22d3ee],
    lightGlow: 0xa3e635,
    vehicleColors: [0x65a30d],
  },
  ice_castle: {
    walkwayBase: '#4b77a8',
    walkwayAlt: '#375b85',
    edgeAccent: '#e0f2fe',
    centerAccent: '#7dd3fc',
    padFill: '#d9ecff',
    padLine: '#7baad6',
    curbHex: 0xbae6fd,
    curbEmissive: 0x0284c7,
    curbEmissiveInt: 0.22,
    bldgSurface: 'ice_crystal',
    facadePrimary: 0x7ab4ed,
    facadeSecondary: 0x3b4e6b,
    roofHex: 0x1e2c44,
    trimHex: 0xf0f9ff,
    windowGlow: '#bae6fd',
    windowDim: '#38bdf8',
    accentPalette: [0x38bdf8, 0xc084fc, 0xe0f2fe, 0xfbbf24],
    lightGlow: 0x7dd3fc,
    vehicleColors: [0x0284c7],
  },
  lava: {
    walkwayBase: '#24191c',
    walkwayAlt: '#191113',
    edgeAccent: '#78350f',
    centerAccent: '#3f2724',
    padFill: '#322224',
    padLine: '#1f1517',
    curbHex: 0x57534e,
    curbEmissive: 0xc2410c,
    curbEmissiveInt: 0.32,
    bldgSurface: 'volcanic_scoria',
    facadePrimary: 0x2a2024,
    facadeSecondary: 0x3b2928,
    roofHex: 0x181012,
    trimHex: 0x78350f,
    windowGlow: '#ff5a1f',
    windowDim: '#9a3412',
    accentPalette: [0xf97316, 0xef4444, 0xfb923c, 0xfacc15],
    lightGlow: 0xff6a1a,
    vehicleColors: [0xea580c],
  },
  haunted_graveyard: {
    walkwayBase: '#2b3442',
    walkwayAlt: '#202732',
    edgeAccent: '#4b5563',
    centerAccent: '#3f4a59',
    padFill: '#3b4454',
    padLine: '#232934',
    curbHex: 0x475569,
    curbEmissive: 0x581c87,
    curbEmissiveInt: 0.18,
    bldgSurface: 'dark_slate',
    facadePrimary: 0x3f4756,
    facadeSecondary: 0x313846,
    roofHex: 0x1e222b,
    trimHex: 0x64748b,
    windowGlow: '#e879f9',
    windowDim: '#38bdf8',
    accentPalette: [0xa855f7, 0xe879f9, 0x22d3ee, 0x94a3b8],
    lightGlow: 0xe879f9,
    vehicleColors: [0x334155],
  },
  space_station: {
    walkwayBase: '#1b2438',
    walkwayAlt: '#141b2b',
    edgeAccent: '#38bdf8',
    centerAccent: '#facc15',
    padFill: '#334155',
    padLine: '#1e293b',
    curbHex: 0x38bdf8,
    curbEmissive: 0x0284c7,
    curbEmissiveInt: 0.58,
    bldgSurface: 'imperial_alloy',
    facadePrimary: 0x475569,
    facadeSecondary: 0x334155,
    roofHex: 0x1e293b,
    trimHex: 0x38bdf8,
    windowGlow: '#38bdf8',
    windowDim: '#facc15',
    accentPalette: [0x38bdf8, 0xfacc15, 0xa855f7, 0xf43f5e],
    lightGlow: 0x38bdf8,
    vehicleColors: [0xe2e8f0, 0x0284c7, 0xf59e0b, 0x6366f1],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// GEOMETRY MERGING & PROCEDURAL TEXTURE HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function pushNormalizedPart(
  bucket: THREE.BufferGeometry[],
  rawGeo: THREE.BufferGeometry,
  matrix?: THREE.Matrix4,
  uvScaleU = 1,
  uvScaleV = 1
): void {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  rawGeo.dispose();

  if (matrix) g.applyMatrix4(matrix);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const uv = g.getAttribute('uv');
  if (!uv) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  } else if (uvScaleU !== 1 || uvScaleV !== 1) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uvScaleU, uv.getY(i) * uvScaleV);
    }
  }
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  bucket.push(g);
}

function finalizeBucketMesh(
  bucket: THREE.BufferGeometry[],
  material: THREE.Material,
  parent: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  opts?: { castShadow?: boolean; receiveShadow?: boolean; renderOrder?: number }
): THREE.Mesh | null {
  if (bucket.length === 0) {
    material.dispose();
    return null;
  }
  const merged = BufferGeometryUtils.mergeGeometries(bucket, false);
  for (const g of bucket) g.dispose();
  if (!merged) {
    material.dispose();
    return null;
  }
  merged.computeBoundingSphere();
  disposables.push(merged, material);
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = Boolean(opts?.castShadow);
  mesh.receiveShadow = Boolean(opts?.receiveShadow ?? true);
  if (opts?.renderOrder !== undefined) mesh.renderOrder = opts.renderOrder;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  parent.add(mesh);
  return mesh;
}

function getWalkwayTextures(
  theme: ArenaTheme,
  style: CorridorSurfaceStyle,
  isMainArtery: boolean
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const pal = THEME_STYLES[theme] || THEME_STYLES.meadow;
  const key = `walk_v3_${style}_${isMainArtery ? 'main' : 'sec'}`;

  const map = getCachedCanvasTex(key, 256, true, 1, 1, (ctx, sz) => {
    const rng = seededNoise(style.length * 1013 + (isMainArtery ? 19 : 5));
    const baseFill =
      style === 'earth_trail'
        ? isMainArtery
          ? '#7f522b'
          : '#c2a36a'
        : pal.walkwayBase;
    const altFill =
      style === 'earth_trail'
        ? isMainArtery
          ? '#633d1d'
          : '#aa8a52'
        : pal.walkwayAlt;
    ctx.fillStyle = baseFill;
    ctx.fillRect(0, 0, sz, sz);

    if (style === 'earth_trail') {
      // Natural prehistoric dirt road (main: rich earth brown; secondary: lighter sandy-ochre trail) blending into moss verges
      ctx.fillStyle = isMainArtery ? 'rgba(56, 94, 28, 0.58)' : 'rgba(62, 104, 32, 0.66)';
      ctx.fillRect(0, 0, isMainArtery ? 18 : 24, sz);
      ctx.fillRect(sz - (isMainArtery ? 18 : 24), 0, isMainArtery ? 18 : 24, sz);
      for (let i = 0; i < 480; i++) {
        const x = 14 + rng() * (sz - 28);
        const y = rng() * sz;
        ctx.fillStyle =
          rng() < 0.45
            ? altFill
            : rng() < 0.8
            ? isMainArtery
              ? 'rgba(154, 110, 68, 0.30)'
              : 'rgba(222, 198, 148, 0.34)'
            : 'rgba(72, 108, 38, 0.24)';
        ctx.beginPath();
        ctx.ellipse(x, y, 2.5 + rng() * 6, 2 + rng() * 4.5, rng() * 3.14, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle worn wagon/foot rut tracks on main trail
      if (isMainArtery) {
        ctx.fillStyle = 'rgba(76, 44, 18, 0.22)';
        ctx.fillRect(sz * 0.32 - 8, 0, 16, sz);
        ctx.fillRect(sz * 0.68 - 8, 0, 16, sz);
      }
    } else if (style === 'sandstone_causeway') {
      // Weathered carved limestone/sandstone flagstones with sand pooling in joints & encroaching dunes along borders
      ctx.fillStyle = '#d8ba84';
      ctx.fillRect(0, 0, sz, sz);
      const rows = 5;
      const cols = 4;
      const rh = sz / rows;
      const cw = sz / cols;
      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 1 ? cw * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          const tone = rng();
          ctx.fillStyle =
            tone < 0.25
              ? '#c59d63'
              : tone < 0.55
              ? '#d4b074'
              : tone < 0.82
              ? '#dfb97e'
              : '#b88d52';
          ctx.fillRect(x + 2.5, y + 2.5, cw - 5, rh - 5);
          // Subtle top-left bevel highlight & bottom-right shadow
          ctx.fillStyle = 'rgba(255, 240, 200, 0.22)';
          ctx.fillRect(x + 2.5, y + 2.5, cw - 5, 3);
          ctx.fillStyle = 'rgba(84, 52, 22, 0.22)';
          ctx.fillRect(x + 2.5, y + rh - 5.5, cw - 5, 3);
          ctx.strokeStyle = 'rgba(110, 74, 34, 0.38)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2.5, y + 2.5, cw - 5, rh - 5);
          // Occasional hairline fracture across weathered slab
          if (rng() < 0.32) {
            ctx.strokeStyle = 'rgba(92, 58, 24, 0.34)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(x + cw * (0.2 + rng() * 0.5), y + 4);
            ctx.lineTo(x + cw * (0.3 + rng() * 0.4), y + rh * 0.52);
            ctx.lineTo(x + cw * (0.15 + rng() * 0.65), y + rh - 4);
            ctx.stroke();
          }
        }
      }
      // Subtle center processional carved runner band on main road
      if (isMainArtery) {
        ctx.fillStyle = 'rgba(168, 122, 58, 0.26)';
        ctx.fillRect(sz * 0.14, 0, sz * 0.72, sz);
        ctx.fillStyle = 'rgba(217, 174, 78, 0.36)';
        ctx.fillRect(sz * 0.16, 0, 4, sz);
        ctx.fillRect(sz * 0.84 - 4, 0, 4, sz);
      }
      // Wind-blown golden sand drifts softly feathering the causeway edges & crevices
      const edgeL = ctx.createLinearGradient(0, 0, sz * 0.18, 0);
      edgeL.addColorStop(0, 'rgba(222, 186, 120, 0.78)');
      edgeL.addColorStop(1, 'rgba(222, 186, 120, 0)');
      ctx.fillStyle = edgeL;
      ctx.fillRect(0, 0, sz * 0.18, sz);
      const edgeR = ctx.createLinearGradient(sz, 0, sz * 0.82, 0);
      edgeR.addColorStop(0, 'rgba(222, 186, 120, 0.78)');
      edgeR.addColorStop(1, 'rgba(222, 186, 120, 0)');
      ctx.fillStyle = edgeR;
      ctx.fillRect(sz * 0.82, 0, sz * 0.18, sz);
      for (let i = 0; i < 65; i++) {
        ctx.globalAlpha = 0.16 + rng() * 0.24;
        ctx.fillStyle = rng() < 0.55 ? '#e7c98d' : '#b88c52';
        ctx.beginPath();
        ctx.ellipse(rng() * sz, rng() * sz, 3 + rng() * 14, 2 + rng() * 5, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (style === 'ice_causeway') {
      // Sculpted frosted glacial-slate flagstones with beveled snow mortar seams, crystal veins & raised ice curb trim
      ctx.fillStyle = '#33537a';
      ctx.fillRect(0, 0, sz, sz);
      const rows = 6;
      const cols = 4;
      const rh = sz / rows;
      const cw = sz / cols;
      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 1 ? cw * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          const v = rng();
          ctx.fillStyle = v < 0.35 ? '#5584b8' : v < 0.72 ? '#446f9e' : '#395d87';
          ctx.fillRect(x + 2.5, y + 2.5, cw - 5, rh - 5);
          // Subtle inner frost bevel
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.34)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 4, y + 4, cw - 8, rh - 8);
          // Carved deep glacial mortar groove
          ctx.strokeStyle = 'rgba(12, 34, 64, 0.55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
        }
      }
      // Subtle translucent glacial fracture highlights
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 12; i++) {
        const fx = 24 + rng() * (sz - 48);
        const fy = rng() * sz;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + (rng() - 0.5) * 28, fy + 10 + rng() * 18);
        ctx.stroke();
      }
      // Crisp carved ice-marble flanking border curbs
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(0, 0, 14, sz);
      ctx.fillRect(sz - 14, 0, 14, sz);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(14, 0, 4, sz);
      ctx.fillRect(sz - 18, 0, 4, sz);
      if (isMainArtery) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.32)';
        for (let y = 16; y < sz; y += 64) {
          ctx.beginPath();
          ctx.moveTo(sz * 0.5, y);
          ctx.lineTo(sz * 0.5 + 9, y + 12);
          ctx.lineTo(sz * 0.5, y + 24);
          ctx.lineTo(sz * 0.5 - 9, y + 12);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (style === 'crypt_cobble') {
      // Weathered gothic flagstones with chipped mortar joints, mossy crevices & nocturnal ash grit
      const gRows = 7;
      const gCols = 5;
      const rh = sz / gRows;
      const cw = sz / gCols;
      const stoneShades = ['#2c323f', '#252a36', '#333a48', '#202430', '#2b323b'];
      ctx.fillStyle = '#14171f';
      ctx.fillRect(0, 0, sz, sz);
      for (let r = 0; r < gRows; r++) {
        const off = r % 2 === 1 ? cw * 0.45 : (r % 3) * cw * 0.14;
        for (let c = -1; c <= gCols; c++) {
          const jitterW = (rng() - 0.5) * 6;
          const x = c * cw + off + 3;
          const y = r * rh + 3;
          const bw = cw - 6 + jitterW;
          const bh = rh - 6;
          ctx.fillStyle = stoneShades[Math.floor(rng() * stoneShades.length)];
          ctx.fillRect(x, y, bw, bh);
          // Subtle top-left bevel highlight & deep shadow edge
          ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
          ctx.fillRect(x, y, bw, 3);
          ctx.fillRect(x, y, 3, bh);
          ctx.fillStyle = 'rgba(8, 10, 16, 0.44)';
          ctx.fillRect(x, y + bh - 3, bw, 3);
          // Hairline fracture across stone
          if (rng() < 0.35) {
            ctx.strokeStyle = 'rgba(10, 12, 18, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x + rng() * bw * 0.4, y + 2);
            ctx.lineTo(x + bw * (0.3 + rng() * 0.5), y + bh * 0.55);
            ctx.lineTo(x + bw * (0.2 + rng() * 0.6), y + bh - 2);
            ctx.stroke();
          }
        }
      }
      // Subtle creeping dark moss & damp ash along crevices
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = rng() < 0.65 ? 'rgba(54, 78, 52, 0.24)' : 'rgba(20, 18, 28, 0.34)';
        ctx.beginPath();
        ctx.arc(rng() * sz, rng() * sz, 3 + rng() * 9, 0, Math.PI * 2);
        ctx.fill();
      }
      // Weathered stone curb borders
      ctx.fillStyle = '#3b4252';
      ctx.fillRect(0, 0, 11, sz);
      ctx.fillRect(sz - 11, 0, 11, sz);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
      ctx.fillRect(11, 0, 3, sz);
      ctx.fillRect(sz - 14, 0, 3, sz);
      if (isMainArtery) {
        ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
        for (let y = 24; y < sz; y += 64) {
          ctx.beginPath();
          ctx.arc(sz * 0.5, y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'obsidian_bridge') {
      const rows = 5;
      const cols = 4;
      const rh = sz / rows;
      const cw = sz / cols;
      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 1 ? cw * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          ctx.fillStyle = rng() < 0.45 ? pal.walkwayAlt : pal.walkwayBase;
          ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          ctx.strokeStyle = rng() < 0.28 ? 'rgba(249,115,22,0.34)' : 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
        }
      }
      ctx.fillStyle = pal.edgeAccent;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, 0, 12, sz);
      ctx.fillRect(sz - 12, 0, 12, sz);
      ctx.globalAlpha = 1;
    } else if (style === 'toxic_grate') {
      // Heavy industrial diamond/grid steel catwalk grating with recessed shadow slots & yellow/black hazard edging
      ctx.fillStyle = '#09110d';
      ctx.fillRect(0, 0, sz, sz);
      ctx.fillStyle = '#1f2d27';
      ctx.fillRect(14, 0, sz - 28, sz);
      // Dark open grate perforations allowing green canal glow to show slightly underneath
      ctx.fillStyle = '#0a140f';
      const step = 16;
      for (let y = 2; y < sz; y += step) {
        for (let x = 18; x < sz - 22; x += step) {
          ctx.fillRect(x, y, 10, 10);
        }
      }
      // Raised steel cross-bars with bright specular highlight bevel
      ctx.fillStyle = '#33463d';
      for (let y = 0; y <= sz; y += step) {
        ctx.fillRect(14, y - 2, sz - 28, 3);
      }
      for (let x = 14; x <= sz - 14; x += step) {
        ctx.fillRect(x - 1.5, 0, 3, sz);
      }
      // Yellow/black industrial caution chevron curb along both catwalk edges
      for (let y = -16; y < sz + 16; y += 20) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(1, y, 11, 10);
        ctx.fillRect(sz - 12, y + 10, 11, 10);
        ctx.fillStyle = '#111827';
        ctx.fillRect(1, y + 10, 11, 10);
        ctx.fillRect(sz - 12, y, 11, 10);
      }
      // Edge rivet bolts
      ctx.fillStyle = '#64748b';
      for (let y = 8; y < sz; y += 32) {
        ctx.fillRect(15, y, 3, 3);
        ctx.fillRect(sz - 18, y, 3, 3);
      }
    } else if (style === 'factory_catwalk') {
      // Heavy brushed industrial steel floor grating with beveled diamond-deck panels, rivet studs & safety curbs
      ctx.fillStyle = '#0d1520';
      ctx.fillRect(0, 0, sz, sz);
      ctx.fillStyle = '#2b394d';
      ctx.fillRect(14, 0, sz - 28, sz);

      const step = 32;
      for (let y = 0; y < sz; y += step) {
        for (let x = 16; x < sz - 16; x += step) {
          ctx.fillStyle = '#33435a';
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
          ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
          ctx.fillRect(x + 2, y + 2, step - 4, 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.fillRect(x + 6, y + 6, step - 12, step - 12);
        }
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sz * 0.5, 0);
      ctx.lineTo(sz * 0.5, sz);
      ctx.stroke();

      for (let y = -20; y < sz + 20; y += 24) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(2, y, 11, 12);
        ctx.fillRect(sz - 13, y + 12, 11, 12);
        ctx.fillStyle = '#111827';
        ctx.fillRect(2, y + 12, 11, 12);
        ctx.fillRect(sz - 13, y, 11, 12);
      }
    } else if (style === 'candy_promenade') {
      // Golden-baked biscuit & wafer stone street pavers with cream sugar mortar and icing trim (ZERO flat pink checker)
      const rngC = seededNoise(isMainArtery ? 3107 : 3119);
      ctx.fillStyle = '#fff1f2'; // cream icing mortar base
      ctx.fillRect(0, 0, sz, sz);
      const rows = 4;
      const rh = sz / rows;
      const cols = 3;
      const cw = sz / cols;
      const biscuitTones = ['#f0c68b', '#e5b372', '#d8a05d', '#f5d29c'];
      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 1 ? cw * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          const bx = x + 3;
          const by = y + 3;
          const bw = cw - 6;
          const bh = rh - 6;
          ctx.fillStyle = biscuitTones[Math.floor(rngC() * biscuitTones.length)];
          ctx.fillRect(bx, by, bw, bh);
          // Baked biscuit highlight rim & caramel crust shadow
          ctx.fillStyle = 'rgba(255, 248, 225, 0.36)';
          ctx.fillRect(bx, by, bw, 4);
          ctx.fillStyle = 'rgba(138, 76, 26, 0.22)';
          ctx.fillRect(bx, by + bh - 4, bw, 4);
          // Subtle wafer crisp grid dimples inside each biscuit flagstone
          ctx.strokeStyle = 'rgba(160, 92, 34, 0.14)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
          for (let d = 1; d <= 2; d++) {
            ctx.beginPath();
            ctx.arc(bx + (bw * d) / 3, by + bh * 0.5, 2.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(146, 80, 28, 0.22)';
            ctx.fill();
          }
        }
      }
      // Cream sugar & pastel strawberry piped outer curb trims
      ctx.fillStyle = '#fff5f7';
      ctx.fillRect(0, 0, 12, sz);
      ctx.fillRect(sz - 12, 0, 12, sz);
      ctx.fillStyle = '#f9a8d4';
      ctx.fillRect(12, 0, 4, sz);
      ctx.fillRect(sz - 16, 0, 4, sz);
      // Warm vanilla-sugar center dashes on main candy boulevard
      if (isMainArtery) {
        ctx.fillStyle = '#fffbeb';
        for (let y = 10; y < sz; y += 48) {
          ctx.fillRect(sz * 0.5 - 5, y, 10, 24);
        }
      }
    } else if (style === 'space_deck') {
      // Brushed orbital titanium deck plating with recessed seams, rivets, and sleek cyan/gold guidance rails
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(226,232,240,0.05)' : 'rgba(15,23,42,0.14)';
        ctx.fillRect(rng() * sz, rng() * sz, 18 + rng() * 28, 2);
      }
      ctx.strokeStyle = '#0b1220';
      ctx.lineWidth = 4;
      for (let y = 0; y <= sz; y += 64) {
        ctx.strokeRect(10, y, sz - 20, 64);
        ctx.beginPath();
        ctx.moveTo(sz * 0.5, y + 6);
        ctx.lineTo(sz * 0.5, y + 58);
        ctx.stroke();
        // Corner titanium rivets
        ctx.fillStyle = '#64748b';
        for (const rx of [18, sz - 22]) {
          for (const ry of [y + 8, y + 54]) {
            ctx.fillRect(rx, ry, 4, 4);
          }
        }
      }
      // Subtle recessed highlight bevels along plate edges
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1.5;
      for (let y = 0; y < sz; y += 64) {
        ctx.strokeRect(13, y + 3, sz - 26, 58);
      }
      // Sleek orbital lane guide strips
      ctx.fillStyle = pal.edgeAccent;
      ctx.fillRect(8, 0, 5, sz);
      ctx.fillRect(sz - 13, 0, 5, sz);
      ctx.fillStyle = isMainArtery ? 'rgba(56,189,248,0.88)' : 'rgba(168,85,247,0.72)';
      for (let y = 12; y < sz; y += 52) {
        ctx.fillRect(sz * 0.5 - 3, y, 6, 26);
      }
      if (isMainArtery) {
        ctx.fillStyle = 'rgba(250,204,21,0.55)';
        ctx.fillRect(18, 0, 2, sz);
        ctx.fillRect(sz - 20, 0, 2, sz);
      }
    } else {
      // `cyber_asphalt`
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = rng() < 0.5 ? pal.walkwayAlt : 'rgba(255,255,255,0.04)';
        ctx.fillRect(rng() * sz, rng() * sz, 2, 2);
      }
      ctx.fillStyle = pal.edgeAccent;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(8, 0, 5, sz);
      ctx.fillRect(sz - 13, 0, 5, sz);
      ctx.globalAlpha = 1;

      ctx.fillStyle = pal.centerAccent;
      if (isMainArtery) {
        ctx.fillRect(sz * 0.5 - 7, 0, 4, sz);
        ctx.fillRect(sz * 0.5 + 3, 0, 4, sz);
        ctx.fillStyle = 'rgba(255,255,255,0.48)';
        for (let y = 12; y < sz; y += 64) {
          ctx.fillRect(sz * 0.25 - 2, y, 4, 30);
          ctx.fillRect(sz * 0.75 - 2, y, 4, 30);
        }
      } else {
        for (let y = 10; y < sz; y += 64) {
          ctx.fillRect(sz * 0.5 - 3, y, 6, 32);
        }
      }
      ctx.fillStyle = '#090d16';
      ctx.fillRect(20, 40, 22, 14);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 40, 22, 14);
    }
  });

  const bumpMap = getCachedCanvasTex(`walk_bump_v2_${style}`, 256, false, 1, 1, (ctx, sz) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, sz, sz);
    const rng = seededNoise(style.length * 431);
    for (let i = 0; i < 420; i++) {
      const shade = 105 + Math.floor(rng() * 50);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(rng() * sz, rng() * sz, 2 + rng() * 4, 2 + rng() * 4);
    }
  });

  return { map, bumpMap };
}

function getPadTexture(theme: ArenaTheme): THREE.CanvasTexture {
  const pal = THEME_STYLES[theme] || THEME_STYLES.cyberpunk;
  return getCachedCanvasTex(`pad_v3_${theme}`, 256, true, 1, 1, (ctx, sz) => {
    if (theme === 'candy_park') {
      const rng = seededNoise(8803);
      // Soft strawberry-buttercream & pastel wafer garden soil
      ctx.fillStyle = '#f8cfe0';
      ctx.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(255, 241, 245, 0.34)' : 'rgba(244, 152, 198, 0.22)';
        ctx.beginPath();
        ctx.ellipse(rng() * sz, rng() * sz, 10 + rng() * 24, 8 + rng() * 20, rng() * 3.14, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle wafer diagonal lattice
      ctx.strokeStyle = 'rgba(235, 168, 196, 0.28)';
      ctx.lineWidth = 2;
      for (let d = -sz; d < sz * 2; d += 32) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d + sz, sz);
        ctx.moveTo(d + sz, 0);
        ctx.lineTo(d, sz);
        ctx.stroke();
      }
      // Tiny sugar sprinkles speckled softly
      const spColors = ['#f43f5e', '#38bdf8', '#facc15', '#4ade80', '#ffffff'];
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = spColors[i % spColors.length];
        ctx.globalAlpha = 0.55;
        ctx.save();
        ctx.translate(rng() * sz, rng() * sz);
        ctx.rotate(rng() * Math.PI);
        ctx.fillRect(-3, -1.2, 6, 2.4);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      return;
    }
    ctx.fillStyle = pal.padFill;
    ctx.fillRect(0, 0, sz, sz);
    ctx.strokeStyle = pal.padLine;
    ctx.lineWidth = 3;
    const step = 64;
    for (let y = 0; y <= sz; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(sz, y);
      ctx.stroke();
    }
    for (let x = 0; x <= sz; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, sz);
      ctx.stroke();
    }
  });
}

function getCrosswalkTexture(theme: ArenaTheme): THREE.CanvasTexture {
  const pal = THEME_STYLES[theme] || THEME_STYLES.cyberpunk;
  return getCachedCanvasTex(`crosswalk_${theme}`, 128, true, 1, 1, (ctx, sz) => {
    ctx.fillStyle = pal.walkwayBase;
    ctx.fillRect(0, 0, sz, sz);
    ctx.fillStyle = '#e0f2fe';
    for (let x = 6; x < sz; x += 22) {
      ctx.fillRect(x, 8, 12, sz - 16);
    }
  });
}

function getPlazaTexture(theme: ArenaTheme, kind: 'landing_pad' | 'hub'): THREE.CanvasTexture {
  const pal = THEME_STYLES[theme] || THEME_STYLES.meadow;
  return getCachedCanvasTex(`plaza_v3_${theme}_${kind}`, 256, true, 1, 1, (ctx, sz) => {
    ctx.fillStyle = pal.walkwayAlt;
    ctx.fillRect(0, 0, sz, sz);

    if (theme === 'meadow') {
      // Natural prehistoric beaten earth & mossy flagstone clearing (zero artificial geometric circles)
      const rng = seededNoise(kind === 'landing_pad' ? 913 : 977);
      ctx.fillStyle = kind === 'landing_pad' ? '#7a5d3b' : '#8e734b';
      ctx.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = rng() < 0.45 ? '#664a2c' : rng() < 0.8 ? '#a4875a' : 'rgba(72, 112, 38, 0.32)';
        ctx.beginPath();
        ctx.ellipse(rng() * sz, rng() * sz, 3 + rng() * 7, 2.5 + rng() * 5.5, rng() * 3.14, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (theme === 'desert') {
      const rng = seededNoise(kind === 'landing_pad' ? 7711 : 7723);
      ctx.fillStyle = kind === 'landing_pad' ? '#c8a066' : '#d6b276';
      ctx.fillRect(0, 0, sz, sz);
      // Carved masonry tile grid
      const cells = kind === 'landing_pad' ? 6 : 8;
      const step = sz / cells;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          const v = rng();
          ctx.fillStyle =
            v < 0.3 ? 'rgba(154,110,56,0.22)' : v < 0.7 ? 'rgba(232,202,146,0.18)' : 'rgba(196,154,94,0.20)';
          ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
          ctx.strokeStyle = 'rgba(110,72,28,0.28)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(c * step + 2, r * step + 2, step - 4, step - 4);
        }
      }
      // Carved double stone framing border with gold & lapis inlay
      ctx.strokeStyle = '#784c1e';
      ctx.lineWidth = 10;
      ctx.strokeRect(7, 7, sz - 14, sz - 14);
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 18, sz - 36, sz - 36);
      if (kind === 'hub') {
        const cx = sz / 2;
        const cy = sz / 2;
        // Lapis-turquoise outer compass ring
        ctx.strokeStyle = '#0e7490';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#784c1e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.32, 0, Math.PI * 2);
        ctx.stroke();
        // 12-ray carved solar compass inlaid beneath the 3D hub sun disc
        ctx.fillStyle = '#d99b1e';
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const ang = (i * Math.PI) / 12;
          const rad = i % 2 === 0 ? sz * 0.31 : sz * 0.16;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#6c3c0e';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.11, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Subtle sand-swept border on landing apron around Bomber-One
        ctx.strokeStyle = 'rgba(234, 179, 8, 0.52)';
        ctx.setLineDash([12, 8]);
        ctx.lineWidth = 4;
        ctx.strokeRect(32, 32, sz - 64, sz - 64);
        ctx.setLineDash([]);
      }
      // Subtle weathered dust mottling
      for (let i = 0; i < 90; i++) {
        ctx.globalAlpha = 0.08 + rng() * 0.14;
        ctx.fillStyle = rng() < 0.5 ? '#eed6a4' : '#9c6e38';
        ctx.beginPath();
        ctx.ellipse(rng() * sz, rng() * sz, 6 + rng() * 18, 4 + rng() * 12, rng() * 3.14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (theme === 'candy_park') {
      // Bright sunny baked-biscuit & confectioner rosette courtyard (ZERO glow)
      const rng = seededNoise(kind === 'landing_pad' ? 6301 : 6317);
      ctx.fillStyle = kind === 'landing_pad' ? '#ebc085' : '#fdebf3';
      ctx.fillRect(0, 0, sz, sz);
      if (kind === 'landing_pad') {
        // Biscuit flagstone apron with caramel seams & dashed vanilla border
        const step = sz / 6;
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 6; c++) {
            ctx.fillStyle = rng() < 0.5 ? '#efc892' : '#e0af70';
            ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
            ctx.strokeStyle = 'rgba(146, 82, 30, 0.24)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(c * step + 2, r * step + 2, step - 4, step - 4);
          }
        }
        ctx.strokeStyle = '#fff1f2';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, sz - 16, sz - 16);
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 4;
        ctx.strokeRect(18, 18, sz - 36, sz - 36);
        ctx.strokeStyle = '#fef08a';
        ctx.setLineDash([12, 8]);
        ctx.lineWidth = 4;
        ctx.strokeRect(32, 32, sz - 64, sz - 64);
        ctx.setLineDash([]);
      } else {
        // Ornate circular biscuit & frosting plaza medallion for Praça Central
        const cx = sz / 2;
        const cy = sz / 2;
        ctx.strokeStyle = '#e5b372';
        ctx.lineWidth = 12;
        ctx.strokeRect(6, 6, sz - 12, sz - 12);
        // Outer circular golden biscuit mosaic ring
        ctx.fillStyle = '#f4d3a1';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff5f7';
        ctx.lineWidth = 8;
        ctx.stroke();
        // Radial biscuit wedge lines
        ctx.strokeStyle = 'rgba(180, 108, 48, 0.35)';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 16; i++) {
          const ang = (i * Math.PI) / 8;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * sz * 0.28, cy + Math.sin(ang) * sz * 0.28);
          ctx.lineTo(cx + Math.cos(ang) * sz * 0.44, cy + Math.sin(ang) * sz * 0.44);
          ctx.stroke();
        }
        // Pink strawberry frosted mid ring + sprinkle dots
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 4;
        ctx.stroke();
        const dotColors = ['#f43f5e', '#38bdf8', '#facc15', '#4ade80'];
        for (let i = 0; i < 16; i++) {
          const ang = (i * Math.PI) / 8;
          ctx.fillStyle = dotColors[i % dotColors.length];
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * sz * 0.30, cy + Math.sin(ang) * sz * 0.30, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Sky-blue fountain pool halo under the Cake Monument
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.23, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      return;
    }

    if (theme === 'lava') {
      // Scorched volcanic basalt apron / Volcanic Altar circular mosaic for Setor 04
      const rng = seededNoise(kind === 'landing_pad' ? 601 : 617);
      ctx.fillStyle = kind === 'landing_pad' ? '#251a1c' : '#2d1e20';
      ctx.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = rng() < 0.5 ? '#1c1214' : '#3a2829';
        ctx.fillRect(rng() * sz, rng() * sz, 6 + rng() * 14, 6 + rng() * 14);
      }
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, sz - 16, sz - 16);
      if (kind === 'hub') {
        const cx = sz / 2;
        const cy = sz / 2;
        // Carved volcanic altar circular rim + subtle magma rune inlay
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.41, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.31, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (theme === 'toxic_sewer') {
      // Industrial steel deck / Octagonal Estação de Purificação floor apron for Setor 05
      const rng = seededNoise(kind === 'landing_pad' ? 701 : 719);
      ctx.fillStyle = kind === 'landing_pad' ? '#1e2823' : '#1b2620';
      ctx.fillRect(0, 0, sz, sz);
      for (let y = 0; y < sz; y += 32) {
        for (let x = 0; x < sz; x += 32) {
          ctx.fillStyle = rng() < 0.45 ? '#26342c' : '#212e27';
          ctx.fillRect(x + 2, y + 2, 28, 28);
        }
      }
      ctx.strokeStyle = '#65a30d';
      ctx.lineWidth = 5;
      ctx.strokeRect(8, 8, sz - 16, sz - 16);
      if (kind === 'hub') {
        const cx = sz / 2;
        const cy = sz / 2;
        ctx.strokeStyle = '#84cc16';
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4 + Math.PI / 8;
          const px = cx + Math.cos(ang) * sz * 0.41;
          const py = cy + Math.sin(ang) * sz * 0.41;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#365314';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (theme === 'ice_castle') {
      // Sculpted Glacial Frost-Marble & Snowflake Rosette Hub Plaza for Setor 06 Cidadela Glacial
      const rng = seededNoise(kind === 'landing_pad' ? 809 : 829);
      ctx.fillStyle = kind === 'landing_pad' ? '#a5c8eb' : '#bedbf7';
      ctx.fillRect(0, 0, sz, sz);
      // Radial cut stone rings for Hub or crisp tile grid for Landing Dock
      const step = sz / 8;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.fillStyle = rng() < 0.45 ? 'rgba(59, 108, 166, 0.22)' : 'rgba(240, 249, 255, 0.35)';
          ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
          ctx.strokeStyle = 'rgba(12, 54, 96, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(c * step + 2, r * step + 2, step - 4, step - 4);
        }
      }
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, sz - 12, sz - 12);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 16, sz - 32, sz - 32);
      const cx = sz / 2;
      const cy = sz / 2;
      if (kind === 'hub') {
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.43, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.33, 0, Math.PI * 2);
        ctx.fill();
      }
      // 6-point crystalline snowflake medallion
      ctx.strokeStyle = kind === 'hub' ? '#0369a1' : '#0284c7';
      ctx.lineWidth = kind === 'hub' ? 6 : 4;
      ctx.beginPath();
      ctx.arc(cx, cy, sz * (kind === 'hub' ? 0.36 : 0.29), 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const rx = Math.cos(ang) * sz * (kind === 'hub' ? 0.35 : 0.27);
        const ry = Math.sin(ang) * sz * (kind === 'hub' ? 0.35 : 0.27);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + rx, cy + ry);
        ctx.stroke();
        const bx = cx + rx * 0.62;
        const by = cy + ry * 0.62;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang + 0.6) * 20, by + Math.sin(ang + 0.6) * 20);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang - 0.6) * 20, by + Math.sin(ang - 0.6) * 20);
        ctx.stroke();
      }
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx, cy, sz * 0.08, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (theme === 'haunted_graveyard') {
      // Mossy dark cobblestone plaza / Circular glowing violet spectral pool for Praça do Cemitério
      const rng = seededNoise(kind === 'landing_pad' ? 911 : 929);
      ctx.fillStyle = kind === 'landing_pad' ? '#242230' : '#262336';
      ctx.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = rng() < 0.45 ? '#1c1a28' : rng() < 0.8 ? '#312c46' : 'rgba(139, 92, 246, 0.16)';
        ctx.fillRect(rng() * sz, rng() * sz, 6 + rng() * 14, 6 + rng() * 14);
      }
      ctx.strokeStyle = '#4c1d95';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, sz - 16, sz - 16);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(18, 18, sz - 36, sz - 36);
      if (kind === 'hub') {
        const cx = sz / 2;
        const cy = sz / 2;
        // Stone circular terrace ring + luminous violet spectral pool center
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.41, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.31, 0, Math.PI * 2);
        ctx.stroke();
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, sz * 0.25);
        grad.addColorStop(0, '#f0abfc');
        grad.addColorStop(0.55, '#7e22ce');
        grad.addColorStop(1, '#2e1065');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, sz * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    ctx.strokeStyle = pal.edgeAccent;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, sz - 20, sz - 20);

    if (kind === 'landing_pad') {
      ctx.strokeStyle = pal.centerAccent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(sz / 2, sz / 2, sz * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = pal.edgeAccent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sz / 2, sz / 2, sz * 0.28, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function getCandyTileTex(key: string, bg: string, stripe: string, checker = false): THREE.CanvasTexture {
  return getCachedCanvasTex(`candy_tile_${key}`, 256, true, 1, 1, (ctx, sz) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, sz, sz);
    ctx.fillStyle = stripe;
    if (checker) {
      const step = 32;
      for (let y = 0; y < sz; y += step) {
        for (let x = 0; x < sz; x += step) {
          if (((x + y) / step) % 2 === 0) ctx.fillRect(x, y, step, step);
        }
      }
    } else {
      ctx.lineWidth = 10;
      ctx.strokeStyle = stripe;
      for (let d = -sz; d < sz * 2; d += 36) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d + sz, sz);
        ctx.stroke();
      }
    }
  });
}

function getCyberFacadeMaps(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const pal = THEME_STYLES.cyberpunk;
  const map = getCachedCanvasTex('cyber_facade_map', 256, true, 1, 1, (ctx, sz) => {
    ctx.fillStyle = '#181e34';
    ctx.fillRect(0, 0, sz, sz);
    const rng = seededNoise(7709);
    const rows = 4;
    const cols = 4;
    const cw = sz / cols;
    const ch = sz / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 12;
        const wy = r * ch + 16;
        const ww = cw - 24;
        const wh = ch - 30;
        const lit = rng() < 0.74;
        ctx.fillStyle = lit ? (rng() < 0.7 ? pal.windowGlow : pal.windowDim) : '#121728';
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  });

  const emissiveMap = getCachedCanvasTex('cyber_facade_em', 256, true, 1, 1, (ctx, sz) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, sz, sz);
    const rng = seededNoise(7709);
    const rows = 4;
    const cols = 4;
    const cw = sz / cols;
    const ch = sz / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 12;
        const wy = r * ch + 16;
        const ww = cw - 24;
        const wh = ch - 30;
        if (rng() < 0.74) {
          ctx.fillStyle = rng() < 0.7 ? pal.windowGlow : pal.windowDim;
          ctx.fillRect(wx, wy, ww, wh);
        }
      }
    }
  });

  return { map, emissiveMap };
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. WALKWAYS, PLAZAS, CROSSWALKS, RAILS & DISTRICT PADS
// ─────────────────────────────────────────────────────────────────────────────

function buildSurfaceInfrastructure(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const { theme, corridorStyle, corridors, plazas, crosswalks, districtPads } = layout;
  const pal = THEME_STYLES[theme] || THEME_STYLES.meadow;
  const rules = getBiomeInfraRules(theme);

  const ewBucket: THREE.BufferGeometry[] = [];
  const nsBucket: THREE.BufferGeometry[] = [];
  const mainEwBucket: THREE.BufferGeometry[] = [];
  const mainNsBucket: THREE.BufferGeometry[] = [];
  const junctionBucket: THREE.BufferGeometry[] = [];
  const crosswalkBucket: THREE.BufferGeometry[] = [];
  const padBucket: THREE.BufferGeometry[] = [];
  const curbBucket: THREE.BufferGeometry[] = [];
  const landingBucket: THREE.BufferGeometry[] = [];
  const hubBucket: THREE.BufferGeometry[] = [];
  const railMetalBucket: THREE.BufferGeometry[] = [];

  // Meadow gets organic curved dirt ribbons, feathered grass/dirt terrain patches & mossy apron stones (zero boxy rectangles!)
  if (theme === 'meadow') {
    const buildOrganicTrailTex = (isMain: boolean): THREE.CanvasTexture =>
      getCachedCanvasTex(`meadow_organic_trail_v4_${isMain ? 'main' : 'sec'}`, 256, true, 1, 1, (ctx, sz) => {
        const rng = seededNoise(isMain ? 1103 : 1217);
        ctx.clearRect(0, 0, sz, sz);
        // Feathered horizontal alpha gradient (soft dirt-to-grass edges across U axis)
        const grad = ctx.createLinearGradient(0, 0, sz, 0);
        if (isMain) {
          grad.addColorStop(0.0, 'rgba(92, 62, 34, 0)');
          grad.addColorStop(0.14, 'rgba(84, 58, 32, 0.55)');
          grad.addColorStop(0.26, 'rgba(130, 88, 48, 0.94)');
          grad.addColorStop(0.5, 'rgba(146, 102, 58, 0.98)');
          grad.addColorStop(0.74, 'rgba(128, 86, 46, 0.94)');
          grad.addColorStop(0.86, 'rgba(84, 58, 32, 0.55)');
          grad.addColorStop(1.0, 'rgba(92, 62, 34, 0)');
        } else {
          grad.addColorStop(0.0, 'rgba(118, 94, 54, 0)');
          grad.addColorStop(0.18, 'rgba(148, 122, 74, 0.45)');
          grad.addColorStop(0.32, 'rgba(190, 160, 104, 0.84)');
          grad.addColorStop(0.5, 'rgba(204, 174, 118, 0.88)');
          grad.addColorStop(0.68, 'rgba(186, 156, 100, 0.84)');
          grad.addColorStop(0.82, 'rgba(148, 122, 74, 0.45)');
          grad.addColorStop(1.0, 'rgba(118, 94, 54, 0)');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, sz, sz);

        // Organic compacted soil mottling, pebbles & encroaching moss tufts along edges
        for (let i = 0; i < 420; i++) {
          const u = 0.08 + rng() * 0.84;
          const x = u * sz;
          const y = rng() * sz;
          const edgeFade = Math.min(1, Math.min(u, 1 - u) * 5.2);
          ctx.globalAlpha = edgeFade * (0.28 + rng() * 0.42);
          const pick = rng();
          ctx.fillStyle =
            pick < 0.36
              ? isMain ? '#68401e' : '#9c7d48'
              : pick < 0.7
              ? isMain ? '#b4824d' : '#dbc38e'
              : pick < 0.88
              ? '#78716c'
              : '#4d7c2c';
          ctx.beginPath();
          ctx.ellipse(x, y, 2 + rng() * 6.5, 2 + rng() * 5, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle twin worn tracks along main trail
        if (isMain) {
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = '#5c3416';
          ctx.fillRect(sz * 0.33 - 10, 0, 20, sz);
          ctx.fillRect(sz * 0.67 - 10, 0, 20, sz);
        }
        ctx.globalAlpha = 1;
      });

    const buildRibbonGeo = (
      pts: THREE.Vector3[],
      baseWidth: number,
      wobbleAmp: number,
      seed: number,
      yOff: number
    ): THREE.BufferGeometry => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const length = curve.getLength();
      const segs = Math.max(10, Math.min(72, Math.round(length * 1.15)));
      const positions = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const indices: number[] = [];
      const up = new THREE.Vector3(0, 1, 0);
      const tang = new THREE.Vector3();
      const side = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = curve.getPointAt(t);
        curve.getTangentAt(t, tang).normalize();
        side.crossVectors(tang, up).normalize();
        const widthMod =
          baseWidth *
          (1 +
            Math.sin(t * length * 0.24 + seed) * wobbleAmp +
            Math.cos(t * length * 0.58 + seed * 1.7) * (wobbleAmp * 0.45));
        const hw = widthMod * 0.5;
        const li = i * 2;
        const ri = li + 1;
        positions[li * 3] = p.x - side.x * hw;
        positions[li * 3 + 1] = yOff;
        positions[li * 3 + 2] = p.z - side.z * hw;
        positions[ri * 3] = p.x + side.x * hw;
        positions[ri * 3 + 1] = yOff;
        positions[ri * 3 + 2] = p.z + side.z * hw;
        uvs[li * 2] = 0;
        uvs[li * 2 + 1] = (t * length) / 5.5;
        uvs[ri * 2] = 1;
        uvs[ri * 2 + 1] = (t * length) / 5.5;
        if (i < segs) {
          indices.push(li, li + 2, ri, ri, li + 2, ri + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const mainTrailGeo = buildRibbonGeo(
      [
        new THREE.Vector3(18, 0, 52),
        new THREE.Vector3(28, 0, 52.6),
        new THREE.Vector3(38, 0, 51.4),
        new THREE.Vector3(50, 0, 48.2),
        new THREE.Vector3(64, 0, 47.4),
        new THREE.Vector3(78, 0, 50.0),
        new THREE.Vector3(92, 0, 51.6),
        new THREE.Vector3(106, 0, 52.4),
        new THREE.Vector3(119, 0, 52.8),
        new THREE.Vector3(131.5, 0, 52.0),
      ],
      5.4,
      0.16,
      1.3,
      0.018
    );
    const mainTrailMat = new THREE.MeshStandardMaterial({
      map: buildOrganicTrailTex(true),
      transparent: true,
      roughness: 0.92,
      metalness: 0.01,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mainTrailMesh = new THREE.Mesh(mainTrailGeo, mainTrailMat);
    mainTrailMesh.receiveShadow = shadowsEnabled;
    group.add(mainTrailMesh);
    disposables.push(mainTrailGeo, mainTrailMat);

    // Organic secondary curved trails connecting glade, totems, skulls, ribs & perimeter loop
    const secPaths: Array<[Array<[number, number]>, number, number]> = [
      // West north leg -> Clareira Secreta (28,16)
      [[[27.5, 51], [27.0, 41], [28.2, 31], [27.6, 23], [28.0, 17.5]], 3.6, 2.1],
      // Glade -> Totem I (52,24)
      [[[28, 23.5], [36, 23.2], [44, 24.4], [52, 24.0]], 3.4, 3.4],
      // Totem I -> Main Trail (52,48)
      [[[52, 24.5], [52.6, 31], [52.0, 36.5], [52.8, 43], [52.2, 48.5]], 3.5, 4.7],
      // Central ridge: Totem I -> Totem III (112,34)
      [[[52.5, 33.8], [67, 34.4], [82, 32.8], [97, 34.2], [112, 34.0]], 3.3, 5.9],
      // Totem III -> Main Trail (112,52)
      [[[112, 34.0], [111.5, 41.5], [112.2, 47.0], [111.8, 52.5]], 3.4, 6.8],
      // South-west branch -> Totem II (86,80)
      [[[47.5, 50.5], [47.2, 62], [48.2, 74], [48.0, 80.5], [64, 80.8], [76, 79.4], [86, 80.0]], 3.4, 7.6],
      // Central north-south spine: Main Trail -> Rib (86,66) -> Totem II -> South loop
      [[[86, 51.0], [86.4, 59], [86.0, 66.0], [86.6, 73.5], [86.0, 80.5], [86.4, 95.5]], 3.5, 8.9],
      // North connector X=89..91
      [[[89.5, 8.0], [88.8, 17], [90.2, 25], [89.4, 33.5]], 3.1, 9.7],
      // Perimeter north, east, south trails
      [[[18, 8.2], [44, 7.4], [72, 8.8], [100, 7.6], [124.5, 8.4]], 3.1, 10.5],
      [[[18, 95.8], [46, 96.4], [74, 95.2], [102, 96.5], [124.5, 95.6]], 3.1, 11.2],
      [[[124.5, 8.4], [125.2, 28], [124.0, 52], [125.1, 75], [124.5, 95.6]], 3.1, 12.1],
      [[[124.5, 28.5], [148, 27.6], [166, 29.0], [174.8, 28.8]], 3.0, 13.4],
      [[[124.5, 75.5], [148, 76.2], [166, 74.8], [174.8, 75.4]], 3.0, 14.2],
      [[[174.8, 28.8], [175.6, 44], [174.2, 60], [174.8, 75.4]], 3.0, 15.1],
    ];
    const secTrailGeos: THREE.BufferGeometry[] = secPaths.map(([coords, w, sd]) =>
      buildRibbonGeo(
        coords.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        w,
        0.18,
        sd,
        0.015
      )
    );
    const secTrailMat = new THREE.MeshStandardMaterial({
      map: buildOrganicTrailTex(false),
      transparent: true,
      roughness: 0.94,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (const sg of secTrailGeos) {
      const m = new THREE.Mesh(sg, secTrailMat);
      m.receiveShadow = shadowsEnabled;
      group.add(m);
      disposables.push(sg);
    }
    disposables.push(secTrailMat);

    // Soft organic terrain variation patches (mossy shaded grove floors, sunlit grass variations, dirt aprons)
    const patchTex = (key: string, inner: string, mid: string, seed: number): THREE.CanvasTexture =>
      getCachedCanvasTex(key, 128, true, 1, 1, (ctx, sz) => {
        const rng = seededNoise(seed);
        ctx.clearRect(0, 0, sz, sz);
        const cx = sz * 0.5;
        const g = ctx.createRadialGradient(cx, cx, sz * 0.06, cx, cx, sz * 0.49);
        g.addColorStop(0, inner);
        g.addColorStop(0.55, mid);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cx, sz * 0.48, sz * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 42; i++) {
          const a = rng() * Math.PI * 2;
          const d = rng() * sz * 0.34;
          ctx.fillStyle = rng() < 0.5 ? inner : mid;
          ctx.globalAlpha = 0.25 + rng() * 0.28;
          ctx.beginPath();
          ctx.ellipse(cx + Math.cos(a) * d, cx + Math.sin(a) * d, 5 + rng() * 12, 4 + rng() * 10, rng() * 3.14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      });

    const groveMossMat = new THREE.MeshBasicMaterial({
      map: patchTex('meadow_patch_moss_v1', 'rgba(26, 62, 18, 0.56)', 'rgba(42, 88, 26, 0.32)', 201),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const sunlitMeadowMat = new THREE.MeshBasicMaterial({
      map: patchTex('meadow_patch_sun_v1', 'rgba(134, 188, 56, 0.34)', 'rgba(104, 162, 44, 0.16)', 307),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const fossilDirtMat = new THREE.MeshBasicMaterial({
      map: patchTex('meadow_patch_earth_v1', 'rgba(122, 88, 48, 0.62)', 'rgba(148, 114, 68, 0.28)', 409),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(groveMossMat, sunlitMeadowMat, fossilDirtMat);

    const addPatch = (mat: THREE.Material, x: number, z: number, sx: number, sz: number, rot: number, y: number) => {
      const geo = new THREE.PlaneGeometry(sx, sz);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.y = rot;
      group.add(m);
      disposables.push(geo);
    };

    // Shaded mossy earth under the 10 prehistoric forest groves
    const prng = seededNoise(773);
    for (const p of layout.organizedPlots) {
      if (p.kind !== 'forest_grove') continue;
      const cx = (p.x0 + p.x1) * 0.5;
      const cz = (p.z0 + p.z1) * 0.5;
      addPatch(groveMossMat, cx, cz, p.x1 - p.x0 + 5, p.z1 - p.z0 + 5, (prng() - 0.5) * 0.14, 0.009);
    }
    // Warm sunlit grass clearings for natural tonal depth
    for (const [cx, cz, sx, sz] of [
      [42, 42, 22, 16], [68, 42, 26, 18], [98, 44, 24, 18], [66, 66, 20, 16],
      [96, 72, 22, 18], [28, 16, 14, 12], [116, 26, 18, 14], [148, 52, 34, 30],
    ]) {
      addPatch(sunlitMeadowMat, cx, cz, sx, sz, prng() * 0.4, 0.008);
    }
    // Compacted earth mounds under every dinosaur skull & rib arch
    for (const lm of layout.landmarks) {
      if (lm.kind === 'dino_skull') addPatch(fossilDirtMat, lm.x, lm.z, 8.6, 8.0, lm.rotY, 0.012);
      if (lm.kind === 'rib_arch') addPatch(fossilDirtMat, lm.x, lm.z, 9.2, 6.8, lm.rotY, 0.011);
    }
    // Bomber-One organic compacted earth apron + natural boulder rim + discreet warm orientation stones
    addPatch(fossilDirtMat, 14, 52, 22, 18, 0, 0.014);
    const padRockMat = makeSculptMat(0x7c7466, 'rock_stratified', 0.88, 0.04, 0.04);
    const cairnGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.35,
      metalness: 0.05,
    });
    const padRockParts: THREE.BufferGeometry[] = [];
    const padRimCoords: Array<[number, number, number]> = [
      [5.5, 44.5, 0.9], [10.5, 43.2, 0.72], [16.5, 43.4, 0.82], [21.5, 44.8, 0.68],
      [5.5, 59.5, 0.95], [11.0, 60.8, 0.74], [17.0, 60.6, 0.84], [21.5, 59.2, 0.70],
    ];
    for (let i = 0; i < padRimCoords.length; i++) {
      const [rx, rz, sc] = padRimCoords[i];
      pushNormalizedPart(
        padRockParts,
        makeFracturedRockGeo(sc, 811 + i * 19, 0.42, 6),
        tx(rx, 0.08, rz, 0, i * 1.1, 0, 1.35, 0.68, 1.15)
      );
    }
    finalizeBucketMesh(padRockParts, padRockMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    for (const [gx, gz] of [[22.4, 49.2], [22.4, 54.8], [18.0, 49.0], [18.0, 55.0]]) {
      const base = new THREE.Mesh(makeFracturedRockGeo(0.32, Math.round(gx * 10 + gz), 0.4, 5), padRockMat);
      base.position.set(gx, 0.14, gz);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), cairnGlowMat);
      gem.position.set(gx, 0.42, gz);
      group.add(base, gem);
      disposables.push(base.geometry, gem.geometry);
    }
    disposables.push(padRockMat, cairnGlowMat);

    // Scatter small mossy pebbles organically along the main trail borders
    const pebbleGeo = makeFracturedRockGeo(0.24, 907, 0.45, 5);
    const pebbleCount = 74;
    const pebbleInst = new THREE.InstancedMesh(pebbleGeo, padRockMat, pebbleCount);
    const pDummy = new THREE.Object3D();
    for (let i = 0; i < pebbleCount; i++) {
      const t = i / pebbleCount;
      const side = i % 2 === 0 ? 1 : -1;
      const px = 21 + t * 108 + (prng() - 0.5) * 1.6;
      const pz = 52 + Math.sin(t * Math.PI * 2.1 - 0.4) * 2.2 + side * (2.6 + prng() * 1.15);
      pDummy.position.set(px, 0.04, pz);
      pDummy.rotation.set(0, prng() * Math.PI * 2, 0);
      const s = 0.48 + prng() * 0.95;
      pDummy.scale.set(s * 1.25, s * 0.55, s * 1.0);
      pDummy.updateMatrix();
      pebbleInst.setMatrixAt(i, pDummy.matrix);
    }
    pebbleInst.instanceMatrix.needsUpdate = true;
    pebbleInst.computeBoundingSphere();
    group.add(pebbleInst);
    disposables.push(pebbleGeo);
  } else if (theme !== 'lava' && theme !== 'toxic_sewer') {
    for (let i = 0; i < corridors.length; i++) {
      const r = corridors[i];
      const w = r.x1 - r.x0 + 1;
      const d = r.z1 - r.z0 + 1;
      const cx = (r.x0 + r.x1) * 0.5;
      const cz = (r.z0 + r.z1) * 0.5;

      const plane = new THREE.PlaneGeometry(1, 1);
      if (r.axis === 'EW') {
        plane.rotateX(-Math.PI / 2);
        plane.rotateY(Math.PI / 2);
        const yLayer = r.isMainArtery ? 0.040 : 0.016;
        const m = tx(cx, yLayer, cz, 0, 0, 0, w, 1, d);
        if (r.isMainArtery) {
          pushNormalizedPart(mainEwBucket, plane, m, 1, Math.max(1, Math.round(w / 5)));
        } else {
          pushNormalizedPart(ewBucket, plane, m, 1, Math.max(1, Math.round(w / 5)));
        }

        if (r.isMainArtery && theme === 'factory') {
          for (const zOff of [-1.2, 1.2]) {
            pushNormalizedPart(
              railMetalBucket,
              new THREE.BoxGeometry(w - 1.5, 0.036, 0.16),
              tx(cx, 0.062, cz + zOff)
            );
          }
        }
      } else {
        plane.rotateX(-Math.PI / 2);
        const yLayer = r.isMainArtery ? 0.052 : 0.028;
        const m = tx(cx, yLayer, cz, 0, 0, 0, w, 1, d);
        if (r.isMainArtery) {
          pushNormalizedPart(mainNsBucket, plane, m, 1, Math.max(1, Math.round(d / 5)));
        } else {
          pushNormalizedPart(nsBucket, plane, m, 1, Math.max(1, Math.round(d / 5)));
        }
      }
    }
  }

  // City intersection boxes ONLY on urban grid biomes (`cyberpunk` & `candy_park`)
  if (theme === 'cyberpunk' || theme === 'candy_park') {
    const ewInterZs = [12.5, 26.5, 39.5, 52, 64.5, 77.5, 91.5];
    const nsInterXs = [17.5, 36.5, 61.5, 84, 115.5, 128.5];
    for (const iz of ewInterZs) {
      for (const ix of nsInterXs) {
        if (ix < 22 && Math.abs(iz - 52) < 9) continue;
        if (ix >= 126 && iz >= 34 && iz <= 70 && ix !== 128.5) continue;
        const boxW = ix === 84 ? 5.2 : 4.2;
        const boxD = iz === 52 ? 5.2 : 4.2;
        const p = new THREE.PlaneGeometry(boxW, boxD);
        p.rotateX(-Math.PI / 2);
        pushNormalizedPart(junctionBucket, p, tx(ix, 0.064, iz));
      }
    }
  }

  if (rules.hasCrosswalks) {
    for (let i = 0; i < crosswalks.length; i++) {
      const cw = crosswalks[i];
      const p = new THREE.PlaneGeometry(1, 1);
      p.rotateX(-Math.PI / 2);
      if (cw.axis === 'NS') {
        pushNormalizedPart(crosswalkBucket, p, tx(cw.x, 0.080, cw.z, 0, 0, 0, cw.width, 1, cw.depth));
      } else {
        p.rotateY(Math.PI / 2);
        pushNormalizedPart(crosswalkBucket, p, tx(cw.x, 0.080, cw.z, 0, 0, 0, cw.width, 1, cw.depth));
      }
    }
  }

  // Raised city sidewalk/candy block pads (top clearly proud of all flat corridor layers)
  for (let i = 0; i < districtPads.length; i++) {
    const sw = districtPads[i];
    if (theme === 'candy_park') {
      pushNormalizedPart(
        padBucket,
        makeBeveledBoxGeo(sw.w - 0.14, 0.088, sw.d - 0.14, 0.02),
        tx(sw.cx, 0.044, sw.cz),
        Math.max(1, sw.w * 0.35),
        Math.max(1, sw.d * 0.35)
      );
      const trimT = 0.2;
      const trimH = 0.104;
      pushNormalizedPart(curbBucket, makeBeveledBoxGeo(sw.w - 0.25, trimH, trimT, 0.02), tx(sw.cx, 0.052, sw.cz - sw.d * 0.5 + 0.08));
      pushNormalizedPart(curbBucket, makeBeveledBoxGeo(sw.w - 0.25, trimH, trimT, 0.02), tx(sw.cx, 0.052, sw.cz + sw.d * 0.5 - 0.08));
      pushNormalizedPart(curbBucket, makeBeveledBoxGeo(trimT, trimH, sw.d - 0.25, 0.02), tx(sw.cx - sw.w * 0.5 + 0.08, 0.052, sw.cz));
      pushNormalizedPart(curbBucket, makeBeveledBoxGeo(trimT, trimH, sw.d - 0.25, 0.02), tx(sw.cx + sw.w * 0.5 - 0.08, 0.052, sw.cz));
    } else {
      pushNormalizedPart(
        padBucket,
        new THREE.BoxGeometry(sw.w, 0.09, sw.d),
        tx(sw.cx, 0.045, sw.cz),
        Math.max(1, sw.w * 0.35),
        Math.max(1, sw.d * 0.35)
      );
      const trimT = 0.16;
      const trimH = 0.108;
      pushNormalizedPart(curbBucket, new THREE.BoxGeometry(sw.w + trimT, trimH, trimT), tx(sw.cx, 0.054, sw.cz - sw.d * 0.5));
      pushNormalizedPart(curbBucket, new THREE.BoxGeometry(sw.w + trimT, trimH, trimT), tx(sw.cx, 0.054, sw.cz + sw.d * 0.5));
      pushNormalizedPart(curbBucket, new THREE.BoxGeometry(trimT, trimH, sw.d), tx(sw.cx - sw.w * 0.5, 0.054, sw.cz));
      pushNormalizedPart(curbBucket, new THREE.BoxGeometry(trimT, trimH, sw.d), tx(sw.cx + sw.w * 0.5, 0.054, sw.cz));
    }
  }

  if (theme !== 'meadow' && theme !== 'lava' && theme !== 'toxic_sewer') {
    for (let i = 0; i < plazas.length; i++) {
      const pz = plazas[i];
      const pw = pz.x1 - pz.x0 + 1;
      const pd = pz.z1 - pz.z0 + 1;
      const p = new THREE.PlaneGeometry(pw, pd);
      p.rotateX(-Math.PI / 2);
      if (pz.kind === 'landing_pad') {
        pushNormalizedPart(landingBucket, p, tx(pz.cx, 0.072, pz.cz));
      } else {
        pushNormalizedPart(hubBucket, p, tx(pz.cx, 0.072, pz.cz));
      }
    }
  }

  const texSec = getWalkwayTextures(theme, corridorStyle, false);
  const texMain = getWalkwayTextures(theme, corridorStyle, true);
  const padTex = getPadTexture(theme);
  const cwTex = getCrosswalkTexture(theme);
  const landTex = getPlazaTexture(theme, 'landing_pad');
  const hubTex = getPlazaTexture(theme, 'hub');

  const roughness = theme === 'cyberpunk' ? 0.34 : theme === 'ice_castle' ? 0.42 : theme === 'candy_park' ? 0.55 : 0.84;
  const metalness = theme === 'factory' || theme === 'space_station' ? 0.45 : 0.05;

  finalizeBucketMesh(
    ewBucket,
    new THREE.MeshStandardMaterial({
      map: texSec.map,
      bumpMap: texSec.bumpMap,
      bumpScale: 0.025,
      roughness,
      metalness,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    nsBucket,
    new THREE.MeshStandardMaterial({
      map: texSec.map,
      bumpMap: texSec.bumpMap,
      bumpScale: 0.025,
      roughness,
      metalness,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    mainEwBucket,
    new THREE.MeshStandardMaterial({
      map: texMain.map,
      bumpMap: texMain.bumpMap,
      bumpScale: 0.025,
      roughness,
      metalness,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    mainNsBucket,
    new THREE.MeshStandardMaterial({
      map: texMain.map,
      bumpMap: texMain.bumpMap,
      bumpScale: 0.025,
      roughness,
      metalness,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    junctionBucket,
    new THREE.MeshStandardMaterial({
      map: texSec.map,
      color: pal.walkwayBase,
      bumpMap: texSec.bumpMap,
      bumpScale: 0.022,
      roughness,
      metalness,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  if (rules.hasCrosswalks) {
    finalizeBucketMesh(
      crosswalkBucket,
      new THREE.MeshStandardMaterial({
        map: cwTex,
        roughness: 0.52,
        emissive: new THREE.Color(0x0ea5e9),
        emissiveIntensity: 0.16,
        polygonOffset: true,
        polygonOffsetFactor: -7,
        polygonOffsetUnits: -7,
      }),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
  }
  finalizeBucketMesh(
    padBucket,
    new THREE.MeshStandardMaterial({
      map: padTex,
      bumpMap: texSec.bumpMap,
      bumpScale: 0.015,
      roughness: theme === 'candy_park' ? 0.56 : 0.72,
      metalness: metalness * 0.8,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    curbBucket,
    new THREE.MeshStandardMaterial({
      color: pal.curbHex,
      map: padTex,
      bumpMap: texSec.bumpMap,
      bumpScale: 0.02,
      emissive: rules.hasEmissiveAccents ? pal.curbEmissive : 0x000000,
      emissiveIntensity: rules.hasEmissiveAccents ? pal.curbEmissiveInt : 0,
      roughness: 0.42,
      metalness: theme === 'candy_park' ? 0.04 : 0.35,
    }),
    group,
    disposables
  );
  finalizeBucketMesh(
    landingBucket,
    new THREE.MeshStandardMaterial({
      map: landTex,
      bumpMap: texSec.bumpMap,
      bumpScale: 0.018,
      roughness: 0.58,
      metalness: metalness * 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    hubBucket,
    new THREE.MeshStandardMaterial({
      map: hubTex,
      bumpMap: texSec.bumpMap,
      bumpScale: 0.018,
      roughness: 0.6,
      metalness: metalness * 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    railMetalBucket,
    makeSculptMat(0x94a3b8, 'riveted_iron', 0.3, 0.84, 0.025),
    group,
    disposables
  );

  // Desert (Setor 02 — Dunas Solares): natural wind-swept dunes, soft sand variation patches,
  // monument sand drifts, stone-rimmed Bomber-One landing apron & 3D monumental Central Solar Plaza Hub
  if (theme === 'desert') {
    const sandPatchTex = getCachedCanvasTex('desert_sand_patch_v1', 256, true, 1, 1, (ctx, sz) => {
      const g = ctx.createRadialGradient(sz / 2, sz / 2, 12, sz / 2, sz / 2, sz * 0.49);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
      g.addColorStop(0.45, 'rgba(255, 255, 255, 0.42)');
      g.addColorStop(0.8, 'rgba(255, 255, 255, 0.12)');
      g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, sz, sz);
      const rngP = seededNoise(9901);
      // Wind-swept sand ripple striations baked softly into alpha patch
      for (let i = 0; i < 22; i++) {
        const y = sz * 0.15 + i * (sz * 0.7 / 22);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(130,85,35,0.16)';
        ctx.lineWidth = 2.5 + rngP() * 2;
        ctx.beginPath();
        ctx.moveTo(sz * 0.14, y);
        ctx.quadraticCurveTo(sz * 0.5, y + (rngP() - 0.5) * 14, sz * 0.86, y + (rngP() - 0.5) * 8);
        ctx.stroke();
      }
    });

    const patchGeo = new THREE.PlaneGeometry(1, 1);
    patchGeo.rotateX(-Math.PI / 2);
    const sandPatchColors = [0xf0d69b, 0xddb46e, 0xc88d52, 0xe5c488, 0xb57b42];
    const patchDefs: Array<{ x: number; z: number; sx: number; sz: number; rot: number; color: number; op: number }> = [];
    const rngD = seededNoise(2042);

    // Soft layered wind-blown sand drifts across margins & open areas (avoiding arena core)
    for (let i = 0; i < 58; i++) {
      const px = 4 + rngD() * 177;
      const pz = 4 + rngD() * 97;
      if (px > 130 && px < 170 && pz > 34 && pz < 70) continue;
      patchDefs.push({
        x: px,
        z: pz,
        sx: 10 + rngD() * 18,
        sz: 4.5 + rngD() * 9,
        rot: (rngD() - 0.5) * 0.55,
        color: sandPatchColors[i % sandPatchColors.length],
        op: 0.24 + rngD() * 0.22,
      });
    }
    // Sand accumulation skirts piling softly against the 8 pyramids & 12 temples
    for (const b of layout.buildings) {
      if (b.biomeRole === 'desert_pyramid' || b.biomeRole === 'desert_temple') {
        patchDefs.push({
          x: b.cx + (rngD() - 0.5) * 1.6,
          z: b.cz + (b.facing === 'N' ? -b.d * 0.25 : b.d * 0.25),
          sx: b.w * 1.55,
          sz: b.d * 1.45,
          rot: (rngD() - 0.5) * 0.25,
          color: 0xe6c687,
          op: 0.42,
        });
      }
    }
    // Soft feathered sand encroachment near landing pad & outer corners
    const cornerDrifts: Array<[number, number, number, number, number]> = [
      [11, 14, 18, 14, 0.3],
      [12, 92, 20, 14, -0.25],
      [176, 86, 16, 22, 0.12],
      [178, 34, 14, 18, -0.18],
      [14, 52, 22, 18, 0],
    ];
    for (const [dx, dz, sx, sz, rot] of cornerDrifts) {
      patchDefs.push({ x: dx, z: dz, sx, sz, rot, color: 0xe9cb8c, op: 0.36 });
    }

    const patchMat = new THREE.MeshBasicMaterial({
      map: sandPatchTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const patchInst = new THREE.InstancedMesh(patchGeo, patchMat, patchDefs.length);
    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();
    for (let i = 0; i < patchDefs.length; i++) {
      const d = patchDefs[i];
      dummy.position.set(d.x, 0.009 + (i % 5) * 0.0005, d.z);
      dummy.rotation.set(0, d.rot, 0);
      dummy.scale.set(d.sx, 1, d.sz);
      dummy.updateMatrix();
      patchInst.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(d.color);
      patchInst.setColorAt(i, tmpCol);
    }
    patchInst.instanceMatrix.needsUpdate = true;
    if (patchInst.instanceColor) patchInst.instanceColor.needsUpdate = true;
    patchInst.computeBoundingSphere();
    group.add(patchInst);
    disposables.push(patchGeo, patchMat);

    // Low wind-sculpted outer sand dune crests (visual framing along margins, ZERO gameplay collision!)
    const duneMat = makeSculptMat(0xdcb879, 'sandstone_carved', 0.96, 0.0, 0.025);
    const duneBucket: THREE.BufferGeometry[] = [];
    const duneSpots: Array<[number, number, number, number, number, number]> = [
      [8.5, 9.5, 6.2, 0.95, 3.8, 0.25],
      [9.5, 22.0, 5.4, 0.78, 3.2, -0.35],
      [9.2, 34.5, 5.8, 0.85, 3.0, 0.18],
      [9.2, 70.0, 5.6, 0.82, 3.3, -0.22],
      [8.8, 84.5, 6.4, 0.92, 3.8, 0.3],
      [10.0, 95.5, 5.8, 0.85, 3.2, -0.15],
      [46.5, 6.8, 5.5, 0.76, 2.8, 0.12],
      [83.0, 5.8, 7.2, 0.88, 2.6, -0.08],
      [124.5, 6.8, 6.4, 0.84, 2.9, 0.16],
      [46.5, 97.5, 5.8, 0.78, 2.9, -0.14],
      [83.0, 98.2, 7.2, 0.9, 2.7, 0.09],
      [124.5, 97.2, 6.0, 0.8, 2.8, -0.2],
      [179.6, 36.0, 3.8, 0.82, 6.8, 0.06],
      [179.6, 56.0, 4.0, 0.88, 7.4, -0.08],
      [179.6, 78.0, 3.9, 0.84, 6.8, 0.1],
      [148.0, 21.5, 7.0, 0.56, 3.2, 0.14],
      [148.0, 82.5, 7.0, 0.58, 3.4, -0.16],
    ];
    for (let i = 0; i < duneSpots.length; i++) {
      const [dx, dz, sx, sy, sz, rot] = duneSpots[i];
      const dg = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
      const dPos = dg.getAttribute('position');
      for (let v = 0; v < dPos.count; v++) {
        const vx = dPos.getX(v);
        const vy = dPos.getY(v);
        const vz = dPos.getZ(v);
        // Sculpt sharp windward crest along Z ridge
        const ridge = Math.max(0, 1 - Math.abs(vz) * 1.15);
        dPos.setXYZ(v, vx * sx, vy * sy * (0.72 + ridge * 0.36), vz * sz + vy * 0.45);
      }
      dg.computeVertexNormals();
      pushNormalizedPart(duneBucket, applyTriplanarUVs(dg, 0.45), tx(dx, -0.08, dz, 0, rot, 0));
    }
    finalizeBucketMesh(duneBucket, duneMat, group, disposables, { receiveShadow: shadowsEnabled });

    // Bomber-One Desert Landing Apron: subtle stone-rimmed compacted sandstone slabs & 4 golden guide cairns
    const apronStoneBucket: THREE.BufferGeometry[] = [];
    const apronGoldBucket: THREE.BufferGeometry[] = [];
    const apronSandMat = makeSculptMat(0xc49a60, 'sandstone_carved', 0.82, 0.04, 0.035);
    const apronGoldMat = makeSculptMat(0xeab308, 'gold_carved', 0.28, 0.85, 0.02);
    const apronSlabPts: Array<[number, number, number, number]> = [
      [14, 43.2, 18.4, 0.72],
      [14, 60.8, 18.4, 0.72],
      [3.6, 52, 0.72, 16.4],
    ];
    for (const [ax, az, aw, ad] of apronSlabPts) {
      pushNormalizedPart(apronStoneBucket, makeBeveledBoxGeo(aw, 0.14, ad, 0.03), tx(ax, 0.07, az));
    }
    for (const [cx, cz] of [
      [4.2, 43.6],
      [23.2, 43.6],
      [4.2, 60.4],
      [23.2, 60.4],
    ]) {
      pushNormalizedPart(apronStoneBucket, makeBeveledBoxGeo(0.76, 0.42, 0.76, 0.04), tx(cx, 0.21, cz));
      pushNormalizedPart(apronGoldBucket, applyTriplanarUVs(new THREE.ConeGeometry(0.28, 0.44, 4), 1), tx(cx, 0.64, cz, 0, Math.PI / 4, 0));
    }
    finalizeBucketMesh(apronStoneBucket, apronSandMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(apronGoldBucket, apronGoldMat, group, disposables, { castShadow: shadowsEnabled });

    // Central Solar Plaza Hub (X:78-90, Z:46-58, Center:84,52) — True 3D Monumental Architecture (fully walkable center!)
    const hubPlaza = plazas.find((p) => p.kind === 'central_hub');
    if (hubPlaza) {
      const hcx = hubPlaza.cx;
      const hcz = hubPlaza.cz;
      const hubStoneBucket: THREE.BufferGeometry[] = [];
      const hubDarkBucket: THREE.BufferGeometry[] = [];
      const hubGoldBucket: THREE.BufferGeometry[] = [];
      const hubLapisBucket: THREE.BufferGeometry[] = [];
      const hubFlameBucket: THREE.BufferGeometry[] = [];

      // Raised beveled outer step curbing framing the 13x13 hub plaza (gaps left open along EW/NS avenues!)
      const segs: Array<[number, number, number, number]> = [
        [hcx - 4.8, hcz - 6.4, 3.6, 0.52],
        [hcx + 4.8, hcz - 6.4, 3.6, 0.52],
        [hcx - 4.8, hcz + 6.4, 3.6, 0.52],
        [hcx + 4.8, hcz + 6.4, 3.6, 0.52],
        [hcx - 6.4, hcz - 4.8, 0.52, 3.6],
        [hcx - 6.4, hcz + 4.8, 0.52, 3.6],
        [hcx + 6.4, hcz - 4.8, 0.52, 3.6],
        [hcx + 6.4, hcz + 4.8, 0.52, 3.6],
      ];
      for (const [sx, sz, sw, sd] of segs) {
        pushNormalizedPart(hubDarkBucket, makeBeveledBoxGeo(sw, 0.16, sd, 0.03), tx(sx, 0.08, sz));
      }

      // Flush low-relief 3D sculpted Golden Sun Disc with 12 radiating rays cleanly above hubBucket (0.072)
      pushNormalizedPart(
        hubLapisBucket,
        applyTriplanarUVs(new THREE.RingGeometry(2.65, 3.18, 28), 0.8),
        tx(hcx, 0.088, hcz, -Math.PI / 2, 0, 0)
      );
      pushNormalizedPart(
        hubGoldBucket,
        applyTriplanarUVs(new THREE.CylinderGeometry(1.45, 1.62, 0.055, 24), 1),
        tx(hcx, 0.102, hcz)
      );
      pushNormalizedPart(
        hubGoldBucket,
        applyTriplanarUVs(new THREE.TorusGeometry(2.25, 0.09, 6, 28), 1),
        tx(hcx, 0.114, hcz, Math.PI / 2, 0, 0)
      );
      for (let r = 0; r < 12; r++) {
        const ang = (r / 12) * Math.PI * 2;
        const dist = 2.08;
        pushNormalizedPart(
          hubGoldBucket,
          makeBeveledBoxGeo(0.28, 0.05, 1.02, 0.015),
          tx(hcx + Math.sin(ang) * dist, 0.098, hcz + Math.cos(ang) * dist, 0, ang, 0)
        );
      }

      // 4 Monumental Corner Lotus-Capital Brazier Pillars framing the Solar Plaza
      for (const [ox, oz] of [
        [-6.1, -6.1],
        [6.1, -6.1],
        [-6.1, 6.1],
        [6.1, 6.1],
      ]) {
        const px = hcx + ox;
        const pz = hcz + oz;
        pushNormalizedPart(hubDarkBucket, makeBeveledBoxGeo(1.18, 0.34, 1.18, 0.04), tx(px, 0.17, pz));
        pushNormalizedPart(hubStoneBucket, makeBeveledBoxGeo(0.88, 0.28, 0.88, 0.04), tx(px, 0.46, pz));
        pushNormalizedPart(hubStoneBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.26, 0.34, 2.05, 10), 1), tx(px, 1.62, pz));
        // Flared lotus capital & golden collar
        pushNormalizedPart(hubGoldBucket, applyTriplanarUVs(new THREE.TorusGeometry(0.32, 0.05, 6, 12), 1), tx(px, 2.48, pz, Math.PI / 2, 0, 0));
        pushNormalizedPart(hubStoneBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.52, 0.26, 0.38, 10), 1), tx(px, 2.8, pz));
        pushNormalizedPart(hubDarkBucket, makeBeveledBoxGeo(0.96, 0.18, 0.96, 0.03), tx(px, 3.06, pz));
        // Golden brazier bowl & warm flame crystal
        pushNormalizedPart(hubGoldBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.22, 0.32, 8), 1), tx(px, 3.3, pz));
        pushNormalizedPart(hubFlameBucket, makeCrystalShardGeo(0.22, 0.56, 6), tx(px, 3.68, pz));
      }

      finalizeBucketMesh(hubStoneBucket, makeSculptMat(0xd6b078, 'sandstone_carved', 0.72, 0.06, 0.035), group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
      finalizeBucketMesh(hubDarkBucket, makeSculptMat(0xa67c46, 'sandstone_carved', 0.78, 0.05, 0.04), group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
      finalizeBucketMesh(hubGoldBucket, makeSculptMat(0xf5b318, 'gold_carved', 0.24, 0.88, 0.02), group, disposables, { castShadow: shadowsEnabled });
      const hubLapisMat = makeSculptMat(0x0e7490, 'sandstone_carved', 0.36, 0.28, 0.025);
      hubLapisMat.polygonOffset = true;
      hubLapisMat.polygonOffsetFactor = -8;
      hubLapisMat.polygonOffsetUnits = -8;
      finalizeBucketMesh(hubLapisBucket, hubLapisMat, group, disposables);
      finalizeBucketMesh(hubFlameBucket, new THREE.MeshBasicMaterial({ color: 0xffb732 }), group, disposables);
    }
  }

  // Parque Açúcar (Setor 03 — Mundo Doce): rich confectionery terrain transitions (cookie soil, sugar frost, caramel & chocolate patches),
  // soft pastry/frosting relief mounds along margins, colorful street sprinkles, Bomber-One biscuit landing apron & Central Plaza furniture
  if (theme === 'candy_park') {
    const candyPatchTex = getCachedCanvasTex('candy_terrain_patch_v1', 256, true, 1, 1, (ctx, sz) => {
      const g = ctx.createRadialGradient(sz / 2, sz / 2, 10, sz / 2, sz / 2, sz * 0.49);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 0.78)');
      g.addColorStop(0.45, 'rgba(255, 255, 255, 0.44)');
      g.addColorStop(0.8, 'rgba(255, 255, 255, 0.14)');
      g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, sz, sz);
      const rngC = seededNoise(6331);
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(130,68,42,0.16)';
        ctx.beginPath();
        ctx.ellipse(
          sz * (0.2 + rngC() * 0.6),
          sz * (0.2 + rngC() * 0.6),
          4 + rngC() * 11,
          3 + rngC() * 8,
          rngC() * 3.14,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    });

    const cPatchGeo = new THREE.PlaneGeometry(1, 1);
    cPatchGeo.rotateX(-Math.PI / 2);
    const candyPatchColors = [0xffe4ec, 0xe7b87d, 0xd99b56, 0xa7f3d0, 0x8b522c, 0xfde68a];
    const cPatchDefs: Array<{ x: number; z: number; sx: number; sz: number; rot: number; color: number }> = [];
    const rngC = seededNoise(3091);

    // Soft organic confectionery terrain zones across parks, margins & block transitions
    for (let i = 0; i < 66; i++) {
      const px = 4 + rngC() * 177;
      const pz = 4 + rngC() * 97;
      if (px > 130 && px < 170 && pz > 34 && pz < 70) continue;
      cPatchDefs.push({
        x: px,
        z: pz,
        sx: 6.5 + rngC() * 11.5,
        sz: 4.5 + rngC() * 8.5,
        rot: (rngC() - 0.5) * 1.4,
        color: candyPatchColors[i % candyPatchColors.length],
      });
    }
    // Rounded frosting/biscuit flowerbed soil pads inside park_plaza garden blocks
    for (const pl of layout.organizedPlots) {
      if (pl.kind !== 'park_plaza') continue;
      const px = (pl.x0 + pl.x1) * 0.5;
      const pz = (pl.z0 + pl.z1) * 0.5;
      const pw = Math.max(3, pl.x1 - pl.x0);
      const pd = Math.max(3, pl.z1 - pl.z0);
      cPatchDefs.push({
        x: px,
        z: pz,
        sx: pw * 0.94,
        sz: pd * 0.94,
        rot: (rngC() - 0.5) * 0.12,
        color: rngC() < 0.5 ? 0xfce7f3 : 0xd1fae5,
      });
    }

    const cPatchMat = new THREE.MeshBasicMaterial({
      map: candyPatchTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const cPatchInst = new THREE.InstancedMesh(cPatchGeo, cPatchMat, cPatchDefs.length);
    const cDummy = new THREE.Object3D();
    const cCol = new THREE.Color();
    for (let i = 0; i < cPatchDefs.length; i++) {
      const d = cPatchDefs[i];
      cDummy.position.set(d.x, 0.022 + (i % 4) * 0.0005, d.z);
      cDummy.rotation.set(0, d.rot, 0);
      cDummy.scale.set(d.sx, 1, d.sz);
      cDummy.updateMatrix();
      cPatchInst.setMatrixAt(i, cDummy.matrix);
      cCol.setHex(d.color);
      cPatchInst.setColorAt(i, cCol);
    }
    cPatchInst.instanceMatrix.needsUpdate = true;
    if (cPatchInst.instanceColor) cPatchInst.instanceColor.needsUpdate = true;
    cPatchInst.computeBoundingSphere();
    group.add(cPatchInst);
    disposables.push(cPatchGeo, cPatchMat);

    // Sculpted Frosting & Biscuit Perimeter Mounds framing outer edges (visual relief only, ZERO collision impact)
    const moundPinkBucket: THREE.BufferGeometry[] = [];
    const moundChocoBucket: THREE.BufferGeometry[] = [];
    const candyMounds: Array<[number, number, number, number, number, number, boolean]> = [
      [8.5, 9.5, 5.2, 0.72, 3.4, 0.2, false],
      [9.0, 20.5, 4.8, 0.65, 3.2, -0.3, true],
      [9.2, 33.5, 5.0, 0.68, 2.8, 0.15, false],
      [8.8, 82.0, 5.4, 0.75, 3.4, 0.28, false],
      [9.5, 95.5, 5.0, 0.68, 3.0, -0.18, true],
      [48.5, 5.5, 5.6, 0.66, 2.5, 0.08, false],
      [91.5, 5.6, 4.8, 0.62, 2.4, -0.12, true],
      [138.0, 5.8, 5.8, 0.7, 2.6, 0.14, false],
      [48.5, 98.2, 5.4, 0.66, 2.5, -0.1, true],
      [138.0, 98.0, 5.6, 0.72, 2.6, 0.12, false],
      [179.4, 16.5, 3.4, 0.72, 5.6, 0.06, false],
      [179.4, 28.0, 3.4, 0.68, 4.8, -0.1, true],
      [179.4, 78.0, 3.4, 0.74, 5.6, 0.08, false],
      [179.4, 92.0, 3.4, 0.68, 5.0, -0.08, true],
    ];
    for (let i = 0; i < candyMounds.length; i++) {
      const [mx, mz, sx, sy, sz, rot, isChoco] = candyMounds[i];
      const mg = new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5);
      const mPos = mg.getAttribute('position');
      for (let v = 0; v < mPos.count; v++) {
        const vx = mPos.getX(v);
        const vy = mPos.getY(v);
        const vz = mPos.getZ(v);
        const wave = 1 + Math.sin(vx * 3.1 + vz * 2.7) * 0.12;
        mPos.setXYZ(v, vx * sx * wave, vy * sy, vz * sz * wave);
      }
      mg.computeVertexNormals();
      pushNormalizedPart(isChoco ? moundChocoBucket : moundPinkBucket, applyTriplanarUVs(mg, 0.6), tx(mx, -0.06, mz, 0, rot, 0));
    }
    finalizeBucketMesh(moundPinkBucket, makeSculptMat(0xf9a8d4, 'candy_sugar', 0.42, 0.02, 0.02), group, disposables, { receiveShadow: shadowsEnabled });
    finalizeBucketMesh(moundChocoBucket, makeSculptMat(0xd49a5c, 'wood_crate', 0.74, 0.02, 0.025), group, disposables, { receiveShadow: shadowsEnabled });

    // Instanced Colorful Candy Sprinkles scattered organically along biscuit avenue edges & garden borders
    const sprinkleGeo = applyTriplanarUVs(new THREE.CapsuleGeometry(0.055, 0.22, 4, 6), 2.0);
    sprinkleGeo.rotateX(Math.PI / 2);
    const sprinkleMat = makeSculptMat(0xffffff, 'candy_sugar', 0.24, 0.06, 0.01);
    const sprinkleColors = [0xf43f5e, 0x38bdf8, 0xfacc15, 0x4ade80, 0xc084fc, 0xfb923c];
    const sprinklePts: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 160; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const onMain = i < 72;
      const sx = onMain
        ? 23 + (i / 72) * 104 + (rngC() - 0.5) * 1.4
        : 20 + rngC() * 145;
      const sz = onMain
        ? 52 + side * (2.65 + rngC() * 0.55)
        : [10.6, 14.4, 24.6, 28.4, 37.6, 41.4, 62.6, 66.4, 75.6, 79.4, 89.6, 93.4][i % 12] + (rngC() - 0.5) * 0.4;
      if (sx > 130 && sx < 170 && sz > 34 && sz < 70) continue;
      sprinklePts.push([sx, sz, rngC() * Math.PI * 2, i % sprinkleColors.length]);
    }
    const sprinkleInst = new THREE.InstancedMesh(sprinkleGeo, sprinkleMat, sprinklePts.length);
    for (let i = 0; i < sprinklePts.length; i++) {
      const [sx, sz, rot, cIdx] = sprinklePts[i];
      cDummy.position.set(sx, 0.038, sz);
      cDummy.rotation.set(0, rot, 0);
      cDummy.scale.setScalar(0.85 + (i % 3) * 0.22);
      cDummy.updateMatrix();
      sprinkleInst.setMatrixAt(i, cDummy.matrix);
      cCol.setHex(sprinkleColors[cIdx]);
      sprinkleInst.setColorAt(i, cCol);
    }
    sprinkleInst.instanceMatrix.needsUpdate = true;
    if (sprinkleInst.instanceColor) sprinkleInst.instanceColor.needsUpdate = true;
    sprinkleInst.computeBoundingSphere();
    group.add(sprinkleInst);
    disposables.push(sprinkleGeo, sprinkleMat);

    // Bomber-One Biscuit & Icing Landing Apron (X: 4..24, Z: 44..60) with Peppermint Guide Posts
    const apronBiscuitBucket: THREE.BufferGeometry[] = [];
    const apronIcingBucket: THREE.BufferGeometry[] = [];
    const apronCherryBucket: THREE.BufferGeometry[] = [];
    for (const [ax, az, aw, ad] of [
      [14, 43.2, 18.6, 0.72],
      [14, 60.8, 18.6, 0.72],
      [3.6, 52, 0.72, 16.4],
    ] as Array<[number, number, number, number]>) {
      pushNormalizedPart(apronBiscuitBucket, makeBeveledBoxGeo(aw, 0.14, ad, 0.04), tx(ax, 0.07, az));
      pushNormalizedPart(apronIcingBucket, makeBeveledBoxGeo(aw - 0.18, 0.06, ad - 0.18, 0.025), tx(ax, 0.15, az));
    }
    for (const [cx, cz] of [
      [4.2, 43.6],
      [23.2, 43.6],
      [4.2, 60.4],
      [23.2, 60.4],
    ]) {
      pushNormalizedPart(apronBiscuitBucket, makeBeveledBoxGeo(0.74, 0.32, 0.74, 0.05), tx(cx, 0.16, cz));
      pushNormalizedPart(apronIcingBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.14, 0.16, 0.76, 10), 1), tx(cx, 0.7, cz));
      pushNormalizedPart(apronCherryBucket, new THREE.SphereGeometry(0.24, 10, 8), tx(cx, 1.18, cz));
    }
    finalizeBucketMesh(apronBiscuitBucket, makeSculptMat(0xd49a5c, 'wood_crate', 0.68, 0.02, 0.025), group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(apronIcingBucket, makeSculptMat(0xfff1f2, 'candy_sugar', 0.34, 0.04, 0.015), group, disposables, { castShadow: shadowsEnabled });
    finalizeBucketMesh(apronCherryBucket, makeSculptMat(0xf43f5e, 'candy_sugar', 0.2, 0.06, 0.01), group, disposables, { castShadow: shadowsEnabled });

    // Praça Central / Hub (84, 52): Circular Icing Curb Trim, Caramel Benches & Candy Flower Planters in Diagonal Plaza Corners!
    const candyHubPlaza = plazas.find((p) => p.kind === 'central_hub');
    if (candyHubPlaza) {
      const hcx = candyHubPlaza.cx;
      const hcz = candyHubPlaza.cz;
      const plazaBiscuitBucket: THREE.BufferGeometry[] = [];
      const plazaFrostBucket: THREE.BufferGeometry[] = [];
      const plazaMintBucket: THREE.BufferGeometry[] = [];
      const plazaBerryBucket: THREE.BufferGeometry[] = [];

      // Low perimeter scalloped curb brackets leaving EW & NS avenues 100% open
      for (const [sx, sz, sw, sd] of [
        [hcx - 4.7, hcz - 6.35, 3.6, 0.48],
        [hcx + 4.7, hcz - 6.35, 3.6, 0.48],
        [hcx - 4.7, hcz + 6.35, 3.6, 0.48],
        [hcx + 4.7, hcz + 6.35, 3.6, 0.48],
        [hcx - 6.35, hcz - 4.7, 0.48, 3.6],
        [hcx - 6.35, hcz + 4.7, 0.48, 3.6],
        [hcx + 6.35, hcz - 4.7, 0.48, 3.6],
        [hcx + 6.35, hcz + 4.7, 0.48, 3.6],
      ] as Array<[number, number, number, number]>) {
        pushNormalizedPart(plazaBiscuitBucket, makeBeveledBoxGeo(sw, 0.14, sd, 0.04), tx(sx, 0.07, sz));
        pushNormalizedPart(plazaFrostBucket, makeBeveledBoxGeo(sw - 0.12, 0.05, sd - 0.12, 0.02), tx(sx, 0.15, sz));
      }

      // 4 Ornamental Diagonal Corner Candy Benches + Floral Pots (well outside EW/NS avenues!)
      for (const [ox, oz] of [
        [-4.9, -4.9],
        [4.9, -4.9],
        [-4.9, 4.9],
        [4.9, 4.9],
      ]) {
        const px = hcx + ox;
        const pz = hcz + oz;
        const angToHub = Math.atan2(-ox, -oz);
        // Caramel wafer bench angled toward Cake Fountain
        pushNormalizedPart(plazaBiscuitBucket, makeBeveledBoxGeo(1.42, 0.12, 0.54, 0.03), tx(px, 0.36, pz, 0, angToHub, 0));
        pushNormalizedPart(plazaFrostBucket, makeBeveledBoxGeo(1.42, 0.42, 0.12, 0.03), tx(px - Math.sin(angToHub) * 0.22, 0.6, pz - Math.cos(angToHub) * 0.22, 0, angToHub, 0));
        pushNormalizedPart(plazaBiscuitBucket, makeBeveledBoxGeo(0.18, 0.34, 0.44, 0.02), tx(px + Math.cos(angToHub) * 0.52, 0.17, pz - Math.sin(angToHub) * 0.52, 0, angToHub, 0));
        pushNormalizedPart(plazaBiscuitBucket, makeBeveledBoxGeo(0.18, 0.34, 0.44, 0.02), tx(px - Math.cos(angToHub) * 0.52, 0.17, pz + Math.sin(angToHub) * 0.52, 0, angToHub, 0));

        // Flanking Mint Planter Cup with Sugar Flower cluster right outside bench
        const fx = hcx + ox * 1.24;
        const fz = hcz + oz * 1.24;
        pushNormalizedPart(plazaMintBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.46, 0.34, 0.5, 10), 1), tx(fx, 0.25, fz));
        pushNormalizedPart(plazaFrostBucket, applyTriplanarUVs(new THREE.TorusGeometry(0.46, 0.07, 6, 12), 1), tx(fx, 0.5, fz, Math.PI / 2, 0, 0));
        pushNormalizedPart(plazaBerryBucket, new THREE.SphereGeometry(0.22, 8, 6), tx(fx, 0.64, fz));
        pushNormalizedPart(plazaFrostBucket, new THREE.SphereGeometry(0.14, 8, 6), tx(fx + 0.16, 0.56, fz + 0.14));
        pushNormalizedPart(plazaMintBucket, new THREE.SphereGeometry(0.14, 8, 6), tx(fx - 0.16, 0.56, fz - 0.12));
      }

      finalizeBucketMesh(plazaBiscuitBucket, makeSculptMat(0xd49a5c, 'wood_crate', 0.72, 0.02, 0.025), group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
      finalizeBucketMesh(plazaFrostBucket, makeSculptMat(0xfff1f2, 'candy_sugar', 0.32, 0.04, 0.015), group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
      finalizeBucketMesh(plazaMintBucket, makeSculptMat(0x5eead4, 'candy_sugar', 0.3, 0.04, 0.015), group, disposables, { castShadow: shadowsEnabled });
      finalizeBucketMesh(plazaBerryBucket, makeSculptMat(0xf43f5e, 'candy_sugar', 0.2, 0.06, 0.01), group, disposables, { castShadow: shadowsEnabled });
    }
  } else if (theme === 'lava') {
    // PLANÍCIE INFERNAL: 7 Sculpted 3D Volcanic Islands + Rugged Basalt Cliff Skirts plunging into Lava Ocean
    // + 11 Varied Natural Stone Arch/Slab Bridges + Natural Volcanic Landing Plateau
    const lrng = seededNoise(40499);
    const islandTopBucket: THREE.BufferGeometry[] = [];
    const islandCliffBucket: THREE.BufferGeometry[] = [];
    const islandEmberRimBucket: THREE.BufferGeometry[] = [];
    const bridgeDeckBucket: THREE.BufferGeometry[] = [];
    const bridgeArchBucket: THREE.BufferGeometry[] = [];
    const bridgeBoulderBucket: THREE.BufferGeometry[] = [];

    // 1. Extrude each Volcanic Island polygon so walkable top sits flush at Y = -0.004
    // and cantilevered basalt cliff faces plunge deeply below magma ocean (Y = -0.44 -> -1.16)
    for (let i = 0; i < LAVA_ISLANDS.length; i++) {
      const isl = LAVA_ISLANDS[i];
      const shape = new THREE.Shape();
      isl.vertices.forEach(([vx, vz], idx) => {
        if (idx === 0) shape.moveTo(vx, -vz);
        else shape.lineTo(vx, -vz);
      });
      shape.closePath();

      const islGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.92,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.32,
        bevelSegments: 2,
      });
      islGeo.rotateX(-Math.PI / 2);
      islGeo.computeBoundingBox();
      const maxY = islGeo.boundingBox?.max.y ?? 0;
      islGeo.translate(0, -0.004 - maxY, 0);
      pushNormalizedPart(islandTopBucket, applyTriplanarUVs(islGeo.toNonIndexed(), 0.22), tx(0, 0, 0));
      islGeo.dispose();

      // Perimeter jagged basalt cliff ledges, plunging shoreline rocks & incandescent waterline rim glow
      const verts = isl.vertices;
      for (let e = 0; e < verts.length; e++) {
        const [x0, z0] = verts[e];
        const [x1, z1] = verts[(e + 1) % verts.length];
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const steps = Math.max(2, Math.floor(segLen / 3.4));
        const nx = -(z1 - z0) / Math.max(0.01, segLen);
        const nz = (x1 - x0) / Math.max(0.01, segLen);

        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          const bx = x0 + (x1 - x0) * t + (lrng() - 0.5) * 0.45;
          const bz = z0 + (z1 - z0) * t + (lrng() - 0.5) * 0.45;

          // Skip placing raised boulders where any natural stone bridge joins the island shoreline
          let nearBridge = false;
          for (let b = 0; b < LAVA_BRIDGES.length; b++) {
            const br = LAVA_BRIDGES[b];
            if (bx >= br.x0 - 1.5 && bx <= br.x1 + 1.5 && bz >= br.z0 - 1.5 && bz <= br.z1 + 1.5) {
              nearBridge = true;
              break;
            }
          }
          if (nearBridge) continue;

          // Submerged/waterline basalt crag buttress plunging into glowing magma
          const rockS = 0.85 + lrng() * 0.72;
          pushNormalizedPart(
            islandCliffBucket,
            makeFracturedRockGeo(rockS, i * 97 + e * 31 + s * 7, 0.58, 5),
            tx(bx - nx * 0.25, -0.34, bz - nz * 0.25, 0, lrng() * Math.PI * 2, 0, 1.35, 0.92, 1.2)
          );

          // Glowing scorched ember crust shelf right at the magma surface (Y = -0.40)
          if ((s + e) % 2 === 0) {
            pushNormalizedPart(
              islandEmberRimBucket,
              makeFracturedRockGeo(0.65 + lrng() * 0.35, i * 53 + e * 17 + s, 0.35, 5),
              tx(bx - nx * 0.55, -0.41, bz - nz * 0.55, 0, lrng() * Math.PI, 0, 1.4, 0.28, 1.2)
            );
          }
        }
      }
    }

    // 2. Sculpted Natural Volcanic Landing Plateau for Bomber-One (X: 4..24, Z: 44..60)
    // Pure dark stone & scorched basalt landing terrace (zero factory plates or steel ramps)
    for (const [bx, bz, rx, rz, h] of [
      [3.8, 44.2, 1.1, 0.9, 0.48],
      [3.8, 59.8, 1.1, 0.9, 0.46],
      [14.0, 43.2, 2.2, 0.6, 0.26],
      [14.0, 60.8, 2.2, 0.6, 0.26],
      [23.5, 44.0, 0.85, 0.85, 0.38],
      [23.5, 60.0, 0.85, 0.85, 0.38],
    ]) {
      pushNormalizedPart(
        islandCliffBucket,
        makeFracturedRockGeo(0.9, Math.round(bx * 11 + bz), 0.5, 5),
        tx(bx, h * 0.35, bz, 0, lrng() * Math.PI, 0, rx, h, rz)
      );
    }

    // 3. Build 11 Varied 3D Natural Stone Bridges spanning across the Open Magma Channels
    for (let bi = 0; bi < LAVA_BRIDGES.length; bi++) {
      const br = LAVA_BRIDGES[bi];
      const isEW = br.axis === 'EW';
      const len = isEW ? br.x1 - br.x0 + 1 : br.z1 - br.z0 + 1;
      const wid = isEW ? br.z1 - br.z0 + 1 : br.x1 - br.x0 + 1;
      const cx = (br.x0 + br.x1) * 0.5;
      const cz = (br.z0 + br.z1) * 0.5;

      // Segmented interlocking weathered stone bridge slabs (walkable flush at Y = 0.008)
      const slabStep = br.style === 'crag_span' ? 2.4 : br.style === 'stepped_basalt' ? 1.85 : 2.1;
      const slabCount = Math.max(2, Math.round(len / slabStep));
      const slabLen = len / slabCount;

      for (let s = 0; s < slabCount; s++) {
        const along = -len * 0.5 + (s + 0.5) * slabLen;
        const jW = wid + (br.style === 'crag_span' ? Math.sin(s * 1.9 + bi) * 0.42 : (lrng() - 0.5) * 0.28);
        const sx = isEW ? cx + along : cx;
        const sz = isEW ? cz : cz + along;
        const slabW = isEW ? slabLen * 0.96 : jW;
        const slabD = isEW ? jW : slabLen * 0.96;

        // Thick sculpted basalt bridge deck slab dropping down to Y = -0.34
        pushNormalizedPart(
          bridgeDeckBucket,
          makeBeveledBoxGeo(slabW, 0.34, slabD, 0.065),
          tx(sx, -0.162, sz, 0, (lrng() - 0.5) * 0.02, 0),
          Math.max(1, slabW * 0.42),
          Math.max(1, slabD * 0.42)
        );

        // Glowing hot underside ember seam peeking cleanly between stone deck joints
        if (s < slabCount - 1 && (br.style === 'arch_vault' || br.style === 'crag_span')) {
          const jx = isEW ? sx + slabLen * 0.5 : sx;
          const jz = isEW ? sz : sz + slabLen * 0.5;
          pushNormalizedPart(
            islandEmberRimBucket,
            new THREE.BoxGeometry(isEW ? 0.12 : wid * 0.72, 0.08, isEW ? wid * 0.72 : 0.12),
            tx(jx, -0.18, jz)
          );
        }

        // Flanking natural stone parapet boulders on bridge edges (outside walkable corridor!)
        if (s % 2 === 0 || br.style === 'arch_vault') {
          for (const side of [-1, 1]) {
            const pOff = wid * 0.5 + 0.28;
            const px = isEW ? sx + (lrng() - 0.5) * 0.35 : sx + side * pOff;
            const pz = isEW ? sz + side * pOff : sz + (lrng() - 0.5) * 0.35;
            const bSize = br.style === 'crag_span' ? 0.56 + lrng() * 0.22 : 0.42 + lrng() * 0.18;
            pushNormalizedPart(
              bridgeBoulderBucket,
              makeFracturedRockGeo(bSize, bi * 73 + s * 11 + (side > 0 ? 5 : 2), 0.52, 5),
              tx(px, 0.06, pz, 0, lrng() * Math.PI * 2, 0, 1.15, br.isMainArtery ? 0.85 : 0.68, 1.1)
            );
          }
        }
      }

      // Massive Stone Arch Vaults & Basalt Piers supporting the bridge in the Magma Ocean (down to Y = -0.98)
      const pierSpacing = br.style === 'arch_vault' ? 6.5 : 5.4;
      const pierCount = Math.max(2, Math.floor(len / pierSpacing) + 1);
      for (let p = 0; p < pierCount; p++) {
        const pt = pierCount === 1 ? 0.5 : p / (pierCount - 1);
        const along = -len * 0.44 + pt * len * 0.88;
        const px = isEW ? cx + along : cx;
        const pz = isEW ? cz : cz + along;

        // Solid basalt bridge pier plunging into molten magma
        pushNormalizedPart(
          bridgeArchBucket,
          makeBeveledBoxGeo(isEW ? 1.45 : wid + 0.45, 0.82, isEW ? wid + 0.45 : 1.45, 0.12),
          tx(px, -0.58, pz)
        );
        // Sculpted stone arch shoulder brackets flanking the pier
        if (br.style === 'arch_vault' && p < pierCount - 1) {
          const midAlong = along + (len * 0.88) / Math.max(1, pierCount - 1) * 0.5;
          const ax = isEW ? cx + midAlong : cx;
          const az = isEW ? cz : cz + midAlong;
          const archR = Math.min(2.6, pierSpacing * 0.44);
          pushNormalizedPart(
            bridgeArchBucket,
            applyTriplanarUVs(new THREE.TorusGeometry(archR, 0.34, 6, 12, Math.PI), 0.7),
            tx(ax, -0.68, az, 0, isEW ? 0 : Math.PI / 2, 0, 1.0, 0.56, wid * 0.45)
          );
        }
      }
    }

    finalizeBucketMesh(
      islandTopBucket,
      makeSculptMat(0x2a2224, 'volcanic_scoria', 0.91, 0.08, 0.05, 0x1a0602, 0.1),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      islandCliffBucket,
      makeSculptMat(0x1f1719, 'volcanic_scoria', 0.93, 0.1, 0.055, 0x260800, 0.14),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      islandEmberRimBucket,
      makeSculptMat(0xff5208, 'magma', 0.25, 0.06, 0.02, 0xff4000, 1.85),
      group,
      disposables
    );
    finalizeBucketMesh(
      bridgeDeckBucket,
      makeSculptMat(0x453b3a, 'rock_stratified', 0.84, 0.08, 0.045, 0x1c0804, 0.08),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeArchBucket,
      makeSculptMat(0x2b2223, 'volcanic_scoria', 0.88, 0.1, 0.045, 0x280a02, 0.14),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeBoulderBucket,
      makeSculptMat(0x382d2d, 'rock_stratified', 0.88, 0.08, 0.04),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );

    // 4. Instanced Low Volcanic Scree Stones & Ash Pebbles scattered across island surfaces
    const screeGeo = makeFracturedRockGeo(0.26, 709, 0.45, 4);
    const screeMat = makeSculptMat(0x3b3132, 'volcanic_scoria', 0.9, 0.08, 0.03);
    const screeDummy = new THREE.Object3D();
    const screeSpots: Array<[number, number, number, number]> = [];
    for (let i = 0; i < LAVA_ISLANDS.length; i++) {
      const isl = LAVA_ISLANDS[i];
      const verts = isl.ridgeVertices;
      for (let k = 0; k < verts.length; k++) {
        const [vx, vz] = verts[k];
        if (vx >= 131 && vx <= 169 && vz >= 35 && vz <= 69) continue;
        if (vx >= 4 && vx <= 25 && vz >= 44 && vz <= 60) continue;
        for (let m = 0; m < 3; m++) {
          screeSpots.push([
            vx + (lrng() - 0.5) * 3.2,
            vz + (lrng() - 0.5) * 3.2,
            0.6 + lrng() * 0.9,
            lrng() * Math.PI * 2,
          ]);
        }
      }
    }
    if (screeSpots.length > 0) {
      const screeInst = new THREE.InstancedMesh(screeGeo, screeMat, screeSpots.length);
      for (let i = 0; i < screeSpots.length; i++) {
        const [sx, sz, sc, ry] = screeSpots[i];
        screeDummy.position.set(sx, 0.02, sz);
        screeDummy.rotation.set(0, ry, 0);
        screeDummy.scale.set(sc * 1.25, sc * 0.55, sc);
        screeDummy.updateMatrix();
        screeInst.setMatrixAt(i, screeDummy.matrix);
      }
      screeInst.instanceMatrix.needsUpdate = true;
      screeInst.computeBoundingSphere();
      group.add(screeInst);
    }
    disposables.push(screeGeo, screeMat);
  } else if (theme === 'toxic_sewer') {
    // SETOR 05 — DUTOS TÓXICOS:
    // 1) Thick industrial concrete & diamond-steel sector decks (Y = -0.37 .. -0.004) punched out cleanly
    //    around EVERY recessed sludge canal trench and around the Battle Arena so liquid flows visibly below!
    // 2) Heavy retaining concrete/steel canal walls + drain grates + pipe spouts along canal rims.
    // 3) Elevated 3D steel-grated bridges (`Passarela gradeada`) with under-deck I-beam trusses, support piers,
    //    hazard curbs & safety handrails spanning above every canal crossing!
    // 4) Reinforced Bomber-One Industrial Containment Dock & Estação de Purificação approach apron.
    const deckConcreteBucket: THREE.BufferGeometry[] = [];
    const deckTrimBucket: THREE.BufferGeometry[] = [];
    const canalCurbBucket: THREE.BufferGeometry[] = [];
    const bridgeSteelBucket: THREE.BufferGeometry[] = [];
    const bridgeHazardBucket: THREE.BufferGeometry[] = [];
    const bridgeGrateEwBucket: THREE.BufferGeometry[] = [];
    const bridgeGrateNsBucket: THREE.BufferGeometry[] = [];
    const bridgeGrateMainBucket: THREE.BufferGeometry[] = [];
    const bridgeRailBucket: THREE.BufferGeometry[] = [];
    const dockFloorBucket: THREE.BufferGeometry[] = [];
    const hubApronBucket: THREE.BufferGeometry[] = [];

    const xCuts = [2, 15.5, 18.5, 34.5, 37.5, 120.5, 124.5, 131.5, 168.5, 175.5, 181];
    const zCuts = [2, 15.5, 30.5, 33.5, 39.5, 43.5, 60.5, 64.5, 70.5, 73.5, 88.5, 102];

    for (let xi = 0; xi < xCuts.length - 1; xi++) {
      const rx0 = xCuts[xi];
      const rx1 = xCuts[xi + 1];
      const rw = rx1 - rx0;
      const rcx = (rx0 + rx1) * 0.5;
      for (let zi = 0; zi < zCuts.length - 1; zi++) {
        const rz0 = zCuts[zi];
        const rz1 = zCuts[zi + 1];
        const rd = rz1 - rz0;
        const rcz = (rz0 + rz1) * 0.5;

        // Skip Battle Arena interior so Arena Floor stays crisp & untouched
        if (rcx >= 131.5 && rcx <= 168.5 && rcz >= 35.5 && rcz <= 68.5) continue;
        // Skip open recessed canal trench cells so animated glowing toxic liquid at Y=-0.17 shines through!
        if (isToxicCanalTile(Math.round(rcx), Math.round(rcz))) continue;

        pushNormalizedPart(
          deckConcreteBucket,
          new THREE.BoxGeometry(rw, 0.36, rd),
          tx(rcx, -0.184, rcz),
          Math.max(1, Math.round(rw / 6)),
          Math.max(1, Math.round(rd / 6))
        );
      }
    }

    // Raised metallic rim plates lining every canal wall lip + periodic steel drain grates & discharge pipe spouts
    const overlapsCorridorOrPlaza = (px: number, pz: number, pad = 0.55): boolean => {
      for (let k = 0; k < corridors.length; k++) {
        const c = corridors[k];
        if (px >= c.x0 - pad && px <= c.x1 + pad && pz >= c.z0 - pad && pz <= c.z1 + pad) return true;
      }
      for (let k = 0; k < plazas.length; k++) {
        const p = plazas[k];
        if (px >= p.x0 - pad && px <= p.x1 + pad && pz >= p.z0 - pad && pz <= p.z1 + pad) return true;
      }
      return false;
    };

    for (let ci = 0; ci < TOXIC_CANAL_TRENCHES.length; ci++) {
      const tr = TOXIC_CANAL_TRENCHES[ci];
      const isEW = tr.axis === 'EW';
      const len = isEW ? tr.x1 - tr.x0 + 1 : tr.z1 - tr.z0 + 1;
      const halfSpan = (isEW ? tr.z1 - tr.z0 + 1 : tr.x1 - tr.x0 + 1) * 0.5;
      const cx = (tr.x0 + tr.x1) * 0.5;
      const cz = (tr.z0 + tr.z1) * 0.5;
      const segCount = Math.max(2, Math.floor(len / 2.0));
      const segLen = len / segCount;

      for (let s = 0; s < segCount; s++) {
        const along = -len * 0.5 + (s + 0.5) * segLen;
        for (const side of [-1, 1]) {
          const sx = isEW ? cx + along : cx + side * (halfSpan + 0.16);
          const sz = isEW ? cz + side * (halfSpan + 0.16) : cz + along;
          if (sx >= 131 && sx <= 169 && sz >= 35 && sz <= 69) continue;
          if (sx >= 4 && sx <= 24 && sz >= 44 && sz <= 60) continue;
          if (sx >= 77 && sx <= 91 && sz >= 45 && sz <= 59) continue;
          if (overlapsCorridorOrPlaza(sx, sz, 0.55)) continue;

          // Concrete & steel coping curb edging the recessed canal trench
          pushNormalizedPart(
            canalCurbBucket,
            makeBeveledBoxGeo(isEW ? segLen * 0.96 : 0.34, 0.22, isEW ? 0.34 : segLen * 0.96, 0.03),
            tx(sx, 0.04, sz)
          );

          // Steel wall buttress pier descending inside the canal trench down to Y = -0.38
          if (s % 2 === 0) {
            const innerX = isEW ? sx : sx - side * 0.24;
            const innerZ = isEW ? sz - side * 0.24 : sz;
            pushNormalizedPart(
              deckTrimBucket,
              makeBeveledBoxGeo(0.28, 0.42, 0.28, 0.02),
              tx(innerX, -0.17, innerZ)
            );
          }

          // Industrial pipe discharge mouth pouring into the recessed canal every 4 segments
          if (s % 4 === 1 && !overlapsCorridorOrPlaza(sx, sz, 1.0)) {
            const outX = isEW ? sx : sx - side * 0.22;
            const outZ = isEW ? sz - side * 0.22 : sz;
            pushNormalizedPart(
              deckTrimBucket,
              applyTriplanarUVs(new THREE.CylinderGeometry(0.14, 0.16, 0.44, 8), 1),
              tx(outX, -0.05, outZ, isEW ? Math.PI / 2 : 0, 0, isEW ? 0 : Math.PI / 2)
            );
          }
        }
      }
    }

    // Elevated 3D Grated Steel Catwalks & Bridges spanning over Canals (`corridors`)
    const crossesAnyCanal = (x0: number, z0: number, x1: number, z1: number): boolean => {
      for (let i = 0; i < TOXIC_CANAL_TRENCHES.length; i++) {
        const c = TOXIC_CANAL_TRENCHES[i];
        if (x1 >= c.x0 && x0 <= c.x1 && z1 >= c.z0 && z0 <= c.z1) return true;
      }
      return false;
    };

    for (let i = 0; i < corridors.length; i++) {
      const r = corridors[i];
      const w = r.x1 - r.x0 + 1;
      const d = r.z1 - r.z0 + 1;
      const cx = (r.x0 + r.x1) * 0.5;
      const cz = (r.z0 + r.z1) * 0.5;
      const isEW = r.axis === 'EW';
      const len = isEW ? w : d;
      const spanW = isEW ? d : w;
      const deckY = 0.036;

      // Top perforated steel catwalk surface
      const plane = new THREE.PlaneGeometry(1, 1);
      if (isEW) {
        plane.rotateX(-Math.PI / 2);
        plane.rotateY(Math.PI / 2);
        pushNormalizedPart(
          r.isMainArtery ? bridgeGrateMainBucket : bridgeGrateEwBucket,
          plane,
          tx(cx, deckY + 0.002, cz, 0, 0, 0, w, 1, d),
          1,
          Math.max(1, Math.round(w / 4))
        );
      } else {
        plane.rotateX(-Math.PI / 2);
        pushNormalizedPart(
          r.isMainArtery ? bridgeGrateMainBucket : bridgeGrateNsBucket,
          plane,
          tx(cx, deckY + 0.003, cz, 0, 0, 0, w, 1, d),
          1,
          Math.max(1, Math.round(d / 4))
        );
      }

      // Steel under-frame stringer rails along catwalk borders
      const sideRailThick = 0.14;
      for (const side of [-1, 1]) {
        const rx = isEW ? cx : cx + side * (spanW * 0.5 - 0.04);
        const rz = isEW ? cz + side * (spanW * 0.5 - 0.04) : cz;
        pushNormalizedPart(
          bridgeSteelBucket,
          new THREE.BoxGeometry(isEW ? len : sideRailThick, 0.07, isEW ? sideRailThick : len),
          tx(rx, deckY - 0.03, rz)
        );
      }

      // Wherever the catwalk physically crosses a recessed sludge canal, build heavy 3D steel bridge trusses,
      // submerged support piers, and exterior safety guardrails strictly over the open canal span!
      if (crossesAnyCanal(r.x0, r.z0, r.x1, r.z1)) {
        const step = 1.0;
        const steps = Math.max(2, Math.floor(len / step));
        for (let s = 0; s < steps; s++) {
          const along = -len * 0.5 + (s + 0.5) * (len / steps);
          const bx = isEW ? cx + along : cx;
          const bz = isEW ? cz : cz + along;
          if (!isToxicCanalTile(Math.round(bx), Math.round(bz))) continue;

          // Heavy steel girder subframe spanning across the canal void
          pushNormalizedPart(
            bridgeSteelBucket,
            new THREE.BoxGeometry(isEW ? 1.04 : spanW + 0.24, 0.16, isEW ? spanW + 0.24 : 1.04),
            tx(bx, -0.055, bz)
          );

          // Vertical steel piers plunging into the -0.38 canal bed & safety handrails outside walkable deck
          if (s % 2 === 0) {
            for (const side of [-1, 1]) {
              const px = isEW ? bx : bx + side * (spanW * 0.5 + 0.12);
              const pz = isEW ? bz + side * (spanW * 0.5 + 0.12) : bz;
              pushNormalizedPart(
                bridgeSteelBucket,
                makeBeveledBoxGeo(0.24, 0.42, 0.24, 0.02),
                tx(px, -0.22, pz)
              );
              // Safety bridge guardrail post + yellow hazard rail cap (strictly outside corridor width!)
              pushNormalizedPart(
                bridgeRailBucket,
                new THREE.BoxGeometry(0.10, 0.48, 0.10),
                tx(px, 0.26, pz)
              );
              pushNormalizedPart(
                bridgeHazardBucket,
                new THREE.BoxGeometry(isEW ? 1.95 : 0.09, 0.08, isEW ? 0.09 : 1.95),
                tx(px, 0.48, pz)
              );
            }
          }
        }
      }
    }

    // Plazas: Bomber-One Industrial Containment Dock (`landing_pad`) & Estação de Purificação Floor Apron (`central_hub`)
    for (let i = 0; i < plazas.length; i++) {
      const pz = plazas[i];
      const pw = pz.x1 - pz.x0 + 1;
      const pd = pz.z1 - pz.z0 + 1;
      const p = new THREE.PlaneGeometry(pw, pd);
      p.rotateX(-Math.PI / 2);
      if (pz.kind === 'landing_pad') {
        pushNormalizedPart(dockFloorBucket, p, tx(pz.cx, 0.022, pz.cz));
        for (const [bx, bz] of [
          [4.2, 44.2], [23.2, 44.2], [4.2, 59.8], [23.2, 59.8],
        ]) {
          pushNormalizedPart(bridgeSteelBucket, makeBeveledBoxGeo(0.75, 0.45, 0.75, 0.04), tx(bx, 0.225, bz));
          pushNormalizedPart(bridgeHazardBucket, new THREE.CylinderGeometry(0.16, 0.2, 0.36, 8), tx(bx, 0.62, bz));
        }
      } else {
        pushNormalizedPart(hubApronBucket, p, tx(pz.cx, 0.022, pz.cz));
      }
    }

    // 4 Corner bio-containment beacon pylons framing the outer Battle Arena wall corners (132..168, 36..68)
    const arenaBeaconGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.42, 12);
    const arenaBeaconMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    disposables.push(arenaBeaconGeo, arenaBeaconMat);
    for (const [ax, az] of [
      [131.35, 35.35],
      [168.65, 35.35],
      [131.35, 68.65],
      [168.65, 68.65],
    ]) {
      pushNormalizedPart(
        bridgeSteelBucket,
        new THREE.CylinderGeometry(0.46, 0.56, 1.15, 8),
        tx(ax, 0.575, az)
      );
      pushNormalizedPart(
        bridgeHazardBucket,
        new THREE.CylinderGeometry(0.48, 0.48, 0.12, 8),
        tx(ax, 1.18, az)
      );
      pushNormalizedPart(
        bridgeSteelBucket,
        new THREE.CylinderGeometry(0.32, 0.36, 0.20, 8),
        tx(ax, 1.72, az)
      );
      const beaconMesh = new THREE.Mesh(arenaBeaconGeo, arenaBeaconMat);
      beaconMesh.position.set(ax, 1.44, az);
      group.add(beaconMesh);
    }

    const toxSecTex = getWalkwayTextures(theme, corridorStyle, false);
    const toxMainTex = getWalkwayTextures(theme, corridorStyle, true);
    const dockTex = getPlazaTexture(theme, 'landing_pad');
    const hubTexP = getPlazaTexture(theme, 'hub');

    finalizeBucketMesh(
      deckConcreteBucket,
      makeSculptMat(0x232d28, 'dark_slate', 0.84, 0.16, 0.035),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      deckTrimBucket,
      makeSculptMat(0x38463e, 'riveted_iron', 0.48, 0.68, 0.03),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      canalCurbBucket,
      makeSculptMat(0x334139, 'dark_slate', 0.74, 0.24, 0.03),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeSteelBucket,
      makeSculptMat(0x2d3a35, 'riveted_iron', 0.4, 0.78, 0.03),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeRailBucket,
      makeSculptMat(0x475569, 'riveted_iron', 0.36, 0.8, 0.02),
      group,
      disposables,
      { castShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeHazardBucket,
      makeSculptMat(0xeab308, 'riveted_iron', 0.42, 0.42, 0.02),
      group,
      disposables,
      { castShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeGrateEwBucket,
      new THREE.MeshStandardMaterial({ map: toxSecTex.map, bumpMap: toxSecTex.bumpMap, bumpScale: 0.03, roughness: 0.38, metalness: 0.68 }),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeGrateNsBucket,
      new THREE.MeshStandardMaterial({ map: toxSecTex.map, bumpMap: toxSecTex.bumpMap, bumpScale: 0.03, roughness: 0.38, metalness: 0.68 }),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      bridgeGrateMainBucket,
      new THREE.MeshStandardMaterial({ map: toxMainTex.map, bumpMap: toxMainTex.bumpMap, bumpScale: 0.03, roughness: 0.34, metalness: 0.72 }),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      dockFloorBucket,
      new THREE.MeshStandardMaterial({ map: dockTex, roughness: 0.48, metalness: 0.45 }),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      hubApronBucket,
      new THREE.MeshStandardMaterial({ map: hubTexP, roughness: 0.46, metalness: 0.48 }),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
  } else if (theme === 'ice_castle') {
    // Setor 06 — Cidadela Glacial: Sculpted Arrival Dock Platform, Carved Boulevard Curbs,
    // Battle Arena Corner Fortress Turrets & Snowflake Heraldic Banners, and Tundra Snowdrifts
    const iceSlateMat = makeSculptMat(0x2a3f5f, 'dark_slate', 0.72, 0.14, 0.035);
    const iceBlockMat = makeSculptMat(0x7cc4fa, 'ice_crystal', 0.22, 0.12, 0.028);
    const snowCapMat = makeSculptMat(0xf0f9ff, 'snow_drift', 0.56, 0.02, 0.022);
    const bannerBlueMat = makeSculptMat(0x1d4ed8, 'fabric_tatter', 0.64, 0.08, 0.02);
    const crystalGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.7,
      roughness: 0.14,
    });
    const warmFlameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });

    const iceSlateBucket: THREE.BufferGeometry[] = [];
    const iceWallBucket: THREE.BufferGeometry[] = [];
    const iceSnowBucket: THREE.BufferGeometry[] = [];
    const iceGlowBucket: THREE.BufferGeometry[] = [];
    const iceWarmBucket: THREE.BufferGeometry[] = [];
    const iceBannerBucket: THREE.BufferGeometry[] = [];

    // 1. Bomber-One Fortified Glacial Arrival Dock (`X: 4..24, Z: 44..60`, leaving North [17..20], South [17..20], East [50..54] open)
    for (const [ax, az, aw, ad] of [
      [10.0, 44.2, 11.5, 0.65],
      [22.5, 44.2, 3.0, 0.65],
      [10.0, 59.8, 11.5, 0.65],
      [22.5, 59.8, 3.0, 0.65],
      [4.2, 52.0, 0.68, 15.8],
    ]) {
      pushNormalizedPart(iceSlateBucket, makeBeveledBoxGeo(aw, 0.24, ad, 0.03), tx(ax, 0.12, az));
      pushNormalizedPart(iceSnowBucket, makeBeveledBoxGeo(aw - 0.12, 0.10, ad - 0.12, 0.02), tx(ax, 0.28, az));
    }
    // Arrival Dock Corner & Gate Flanking Pylons with warm/cyan beacon braziers
    for (const [px, pz, isGatePillar] of [
      [4.4, 44.4, false],
      [24.0, 44.4, false],
      [4.4, 59.6, false],
      [24.0, 59.6, false],
      [24.0, 48.8, true],
      [24.0, 55.2, true],
    ] as Array<[number, number, boolean]>) {
      const h = isGatePillar ? 1.85 : 1.38;
      pushNormalizedPart(iceSlateBucket, makeBeveledBoxGeo(0.95, 0.34, 0.95, 0.04), tx(px, 0.17, pz));
      pushNormalizedPart(iceWallBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.38, 0.46, h, 8), 1), tx(px, 0.34 + h * 0.5, pz));
      pushNormalizedPart(iceSnowBucket, makeBeveledBoxGeo(0.92, 0.20, 0.92, 0.03), tx(px, 0.34 + h + 0.1, pz));
      pushNormalizedPart(
        isGatePillar ? iceGlowBucket : iceWarmBucket,
        makeCrystalShardGeo(0.24, isGatePillar ? 0.85 : 0.55, 6),
        tx(px, 0.34 + h + 0.48, pz)
      );
    }

    // 2. Battle Arena (`132..168, 36..68`) Glacial Corner Fortress Turrets & Flank Snowflake Banners
    for (const [ax, az] of [
      [131.6, 35.6],
      [168.4, 35.6],
      [131.6, 68.4],
      [168.4, 68.4],
    ]) {
      pushNormalizedPart(iceSlateBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.95, 1.12, 0.62, 8), 1), tx(ax, 0.31, az));
      pushNormalizedPart(iceWallBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.84, 0.94, 2.25, 8), 1), tx(ax, 1.72, az));
      pushNormalizedPart(iceSnowBucket, applyTriplanarUVs(new THREE.CylinderGeometry(1.06, 0.92, 0.38, 8), 1), tx(ax, 2.98, az));
      pushNormalizedPart(iceSlateBucket, applyTriplanarUVs(new THREE.ConeGeometry(1.08, 1.48, 8), 1), tx(ax, 3.88, az));
      pushNormalizedPart(iceSnowBucket, applyTriplanarUVs(new THREE.ConeGeometry(0.84, 0.85, 8), 1), tx(ax, 4.18, az));
      pushNormalizedPart(iceGlowBucket, makeCrystalShardGeo(0.28, 1.05, 6), tx(ax, 4.95, az));
    }
    // Twin Arena Wall Snowflake Heraldic Banners (matching North & South Arena outer walls)
    for (const [bx, bz, flipZ] of [
      [142, 35.35, -1],
      [158, 35.35, -1],
      [142, 68.65, 1],
      [158, 68.65, 1],
    ]) {
      pushNormalizedPart(iceSlateBucket, makeBeveledBoxGeo(1.32, 2.15, 0.42, 0.04), tx(bx, 1.08, bz));
      pushNormalizedPart(iceSnowBucket, makeBeveledBoxGeo(1.48, 0.24, 0.56, 0.03), tx(bx, 2.24, bz));
      pushNormalizedPart(iceBannerBucket, makeBeveledBoxGeo(0.98, 1.45, 0.08, 0.02), tx(bx, 1.15, bz + flipZ * 0.24));
      pushNormalizedPart(iceGlowBucket, makeBeveledBoxGeo(0.14, 0.78, 0.08, 0.01), tx(bx, 1.25, bz + flipZ * 0.30));
      pushNormalizedPart(iceGlowBucket, makeBeveledBoxGeo(0.72, 0.14, 0.08, 0.01), tx(bx, 1.25, bz + flipZ * 0.30));
    }

    // 3. Soft Sculpted Snow Drifts framing outer perimeter pine shelves & wall bases (zero walkway overlap)
    const driftSpots: Array<[number, number, number, number, number]> = [
      [8, 6, 4.6, 0.72, 0.2], [18, 6, 4.2, 0.65, -0.3],
      [8, 98, 4.8, 0.74, -0.25], [18, 98, 4.0, 0.62, 0.35],
      [178, 6, 4.2, 0.68, 0.4], [178, 98, 4.4, 0.7, -0.35],
      [14, 24, 3.6, 0.58, 0.15], [14, 80, 3.8, 0.6, -0.2],
      [62, 43, 2.6, 0.42, 0.3], [62, 61, 2.6, 0.42, -0.25],
      [106, 43, 2.6, 0.42, -0.3], [106, 61, 2.6, 0.42, 0.2],
    ];
    for (let i = 0; i < driftSpots.length; i++) {
      const [dx, dz, rad, h, rot] = driftSpots[i];
      pushNormalizedPart(
        iceSnowBucket,
        makeFracturedRockGeo(rad * 0.5, 409 + i * 17, h, 5),
        tx(dx, -0.02, dz, 0, rot, 0, 1.45, 0.55, 1.05)
      );
    }

    finalizeBucketMesh(iceSlateBucket, iceSlateMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(iceWallBucket, iceBlockMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(iceSnowBucket, snowCapMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(iceBannerBucket, bannerBlueMat, group, disposables);
    finalizeBucketMesh(iceGlowBucket, crystalGlowMat, group, disposables);
    finalizeBucketMesh(iceWarmBucket, warmFlameMat, group, disposables);
    disposables.push(iceSlateMat, iceBlockMat, snowCapMat, bannerBlueMat, crystalGlowMat, warmFlameMat);
  } else if (theme === 'haunted_graveyard') {
    // Setor 08 — Cripta Assombrada: Nocturnal graveyard soil/withered-grass patches, Bomber-One stone threshold,
    // Stepped Circular Central Cemetery Plaza, and Battle Arena Gothic Corner Spires & Violet Banners
    const gravePatchTex = getCachedCanvasTex('graveyard_soil_patch_v1', 256, true, 1, 1, (ctx, sz) => {
      const g = ctx.createRadialGradient(sz / 2, sz / 2, 10, sz / 2, sz / 2, sz * 0.49);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
      g.addColorStop(0.45, 'rgba(255, 255, 255, 0.40)');
      g.addColorStop(0.8, 'rgba(255, 255, 255, 0.12)');
      g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, sz, sz);
      const rngG = seededNoise(8813);
      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 18, 28, 0.25)' : 'rgba(65, 72, 58, 0.18)';
        ctx.beginPath();
        ctx.ellipse(sz * (0.2 + rngG() * 0.6), sz * (0.2 + rngG() * 0.6), 5 + rngG() * 14, 4 + rngG() * 10, rngG() * 3.14, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    const gPatchGeo = new THREE.PlaneGeometry(1, 1);
    gPatchGeo.rotateX(-Math.PI / 2);
    const patchColors = [0x2a2730, 0x38322c, 0x2b332d, 0x1f222c, 0x3a2f2a];
    const gPatchDefs: Array<{ x: number; z: number; sx: number; sz: number; rot: number; color: number }> = [];
    const rngG = seededNoise(8082);
    for (let i = 0; i < 72; i++) {
      const px = 4 + rngG() * 177;
      const pz = 4 + rngG() * 97;
      if (px > 130 && px < 170 && pz > 34 && pz < 70) continue;
      gPatchDefs.push({
        x: px,
        z: pz,
        sx: 6.5 + rngG() * 12,
        sz: 4.5 + rngG() * 8,
        rot: (rngG() - 0.5) * 1.4,
        color: patchColors[i % patchColors.length],
      });
    }
    for (const plot of layout.organizedPlots) {
      gPatchDefs.push({
        x: (plot.x0 + plot.x1) * 0.5,
        z: (plot.z0 + plot.z1) * 0.5,
        sx: plot.x1 - plot.x0 + 1.8,
        sz: plot.z1 - plot.z0 + 1.6,
        rot: 0,
        color: 0x26232a,
      });
    }

    const gPatchMat = new THREE.MeshBasicMaterial({
      map: gravePatchTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const gPatchInst = new THREE.InstancedMesh(gPatchGeo, gPatchMat, gPatchDefs.length);
    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();
    for (let i = 0; i < gPatchDefs.length; i++) {
      const d = gPatchDefs[i];
      dummy.position.set(d.x, 0.008 + (i % 5) * 0.0004, d.z);
      dummy.rotation.set(0, d.rot, 0);
      dummy.scale.set(d.sx, 1, d.sz);
      dummy.updateMatrix();
      gPatchInst.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(d.color);
      gPatchInst.setColorAt(i, tmpCol);
    }
    gPatchInst.instanceMatrix.needsUpdate = true;
    if (gPatchInst.instanceColor) gPatchInst.instanceColor.needsUpdate = true;
    gPatchInst.computeBoundingSphere();
    group.add(gPatchInst);
    disposables.push(gPatchGeo, gPatchMat);

    // Architectural Materials for Cemetery Plaza, Bomber-One Arrival Terrace & Arena Perimeter
    const gDarkStoneMat = makeSculptMat(0x28303d, 'dark_slate', 0.84, 0.08, 0.04);
    const gStoneMat = makeSculptMat(0x475263, 'dark_slate', 0.78, 0.10, 0.04);
    const gIronMat = makeSculptMat(0x1b2029, 'riveted_iron', 0.44, 0.78, 0.03);
    const gBannerMat = makeSculptMat(0x4c1d95, 'fabric_tatter', 0.68, 0.06, 0.02);
    const gVioletGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.85,
      roughness: 0.18,
    });
    const gAmberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    const gDarkBucket: THREE.BufferGeometry[] = [];
    const gStoneBucket: THREE.BufferGeometry[] = [];
    const gIronBucket: THREE.BufferGeometry[] = [];
    const gBannerBucket: THREE.BufferGeometry[] = [];
    const gVioletBucket: THREE.BufferGeometry[] = [];
    const gAmberBucket: THREE.BufferGeometry[] = [];

    // 1. Bomber-One Ancient Stone Cemetery Arrival Court (X: 4..24, Z: 44..60, East open Z: 50..54)
    for (const [ax, az, aw, ad] of [
      [14.0, 43.8, 19.6, 0.62],
      [14.0, 60.2, 19.6, 0.62],
      [3.8, 52.0, 0.64, 16.4],
    ]) {
      pushNormalizedPart(gDarkBucket, makeBeveledBoxGeo(aw, 0.26, ad, 0.03), tx(ax, 0.13, az));
      pushNormalizedPart(gStoneBucket, makeBeveledBoxGeo(aw + 0.1, 0.1, ad + 0.1, 0.02), tx(ax, 0.28, az));
    }
    for (const [px, pz, isGate] of [
      [4.0, 44.0, false],
      [24.0, 44.0, false],
      [4.0, 60.0, false],
      [24.0, 60.0, false],
      [24.0, 48.8, true],
      [24.0, 55.2, true],
    ] as Array<[number, number, boolean]>) {
      const ph = isGate ? 1.95 : 1.45;
      pushNormalizedPart(gDarkBucket, makeBeveledBoxGeo(0.96, 0.34, 0.96, 0.04), tx(px, 0.17, pz));
      pushNormalizedPart(gStoneBucket, makeBeveledBoxGeo(0.68, ph, 0.68, 0.04), tx(px, 0.34 + ph * 0.5, pz));
      pushNormalizedPart(gDarkBucket, makeBeveledBoxGeo(0.84, 0.18, 0.84, 0.03), tx(px, 0.34 + ph + 0.09, pz));
      pushNormalizedPart(gIronBucket, applyTriplanarUVs(new THREE.ConeGeometry(0.42, 0.42, 4), 1), tx(px, 0.34 + ph + 0.66, pz, 0, Math.PI / 4, 0));
      pushNormalizedPart(
        isGate ? gVioletBucket : gAmberBucket,
        makeBeveledBoxGeo(0.32, 0.42, 0.32, 0.02),
        tx(px, 0.34 + ph + 0.34, pz)
      );
    }

    // 2. Praça do Cemitério (Center 84, 52) — Stepped Circular Stone Rings & Outer Rune Curb
    const graveHub = plazas.find((p) => p.kind === 'central_hub');
    if (graveHub) {
      const hcx = graveHub.cx;
      const hcz = graveHub.cz;
      pushNormalizedPart(
        gDarkBucket,
        applyTriplanarUVs(new THREE.RingGeometry(4.95, 5.75, 28), 0.7),
        tx(hcx, 0.086, hcz, -Math.PI / 2, 0, 0)
      );
      pushNormalizedPart(
        gStoneBucket,
        applyTriplanarUVs(new THREE.RingGeometry(3.25, 4.15, 28), 0.8),
        tx(hcx, 0.098, hcz, -Math.PI / 2, 0, 0)
      );
      pushNormalizedPart(
        gVioletBucket,
        new THREE.TorusGeometry(4.78, 0.055, 6, 32),
        tx(hcx, 0.112, hcz, Math.PI / 2, 0, 0)
      );
    }

    // 3. Battle Arena (132..168, 36..68) — Gothic Corner Spire Towers & N/S Heraldic Wall Banners
    for (const [ax, az] of [
      [131.6, 35.6],
      [168.4, 35.6],
      [131.6, 68.4],
      [168.4, 68.4],
    ]) {
      pushNormalizedPart(gDarkBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.98, 1.15, 0.64, 8), 1), tx(ax, 0.32, az));
      pushNormalizedPart(gStoneBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.76, 0.88, 2.35, 8), 1), tx(ax, 1.80, az));
      pushNormalizedPart(gDarkBucket, makeBeveledBoxGeo(1.72, 0.28, 1.72, 0.04), tx(ax, 3.08, az));
      pushNormalizedPart(gIronBucket, applyTriplanarUVs(new THREE.ConeGeometry(1.02, 1.55, 4), 1), tx(ax, 3.98, az, 0, Math.PI / 4, 0));
      pushNormalizedPart(gVioletBucket, makeBeveledBoxGeo(0.36, 0.56, 0.36, 0.03), tx(ax, 2.52, az));
      pushNormalizedPart(gVioletBucket, makeCrystalShardGeo(0.22, 0.72, 6), tx(ax, 4.92, az));
    }
    for (const [bx, bz, flipZ] of [
      [142, 35.35, -1],
      [158, 35.35, -1],
      [142, 68.65, 1],
      [158, 68.65, 1],
    ]) {
      pushNormalizedPart(gDarkBucket, makeBeveledBoxGeo(1.36, 2.15, 0.42, 0.04), tx(bx, 1.08, bz));
      pushNormalizedPart(gStoneBucket, makeBeveledBoxGeo(1.52, 0.24, 0.56, 0.03), tx(bx, 2.24, bz));
      pushNormalizedPart(gBannerBucket, makeBeveledBoxGeo(0.96, 1.44, 0.08, 0.02), tx(bx, 1.15, bz + flipZ * 0.24));
      pushNormalizedPart(gVioletBucket, makeBeveledBoxGeo(0.14, 0.68, 0.08, 0.01), tx(bx, 1.24, bz + flipZ * 0.30));
      pushNormalizedPart(gVioletBucket, makeBeveledBoxGeo(0.46, 0.14, 0.08, 0.01), tx(bx, 1.38, bz + flipZ * 0.30));
    }

    finalizeBucketMesh(gDarkBucket, gDarkStoneMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(gStoneBucket, gStoneMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(gIronBucket, gIronMat, group, disposables, { castShadow: shadowsEnabled });
    finalizeBucketMesh(gBannerBucket, gBannerMat, group, disposables);
    finalizeBucketMesh(gVioletBucket, gVioletGlowMat, group, disposables);
    finalizeBucketMesh(gAmberBucket, gAmberGlowMat, group, disposables);
    disposables.push(gDarkStoneMat, gStoneMat, gIronMat, gBannerMat, gVioletGlowMat, gAmberGlowMat);
  } else if (theme === 'factory') {
    // Fábrica Mecanizada: Bomber-One heavy mooring bay bollards, Central Hub rotary turntable ring,
    // and Battle Arena perimeter steel buttress pylons + glowing cyan/amber status strips!
    const facSteelMat = makeSculptMat(0x283548, 'riveted_iron', 0.38, 0.82, 0.03);
    const facTrimMat = makeSculptMat(0x162030, 'riveted_iron', 0.42, 0.84, 0.03);
    const facHazardMat = makeSculptMat(0xf59e0b, 'riveted_iron', 0.44, 0.38, 0.02);
    const facCyanMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.0,
      roughness: 0.16,
    });
    const facAmberMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });

    const facSteelBucket: THREE.BufferGeometry[] = [];
    const facTrimBucket: THREE.BufferGeometry[] = [];
    const facHazardBucket: THREE.BufferGeometry[] = [];
    const facCyanBucket: THREE.BufferGeometry[] = [];
    const facAmberBucket: THREE.BufferGeometry[] = [];

    // 1. Doca de Chegada (Bomber-One Mooring Stanchions & Guide Beacons)
    for (const [mx, mz, isGate] of [
      [4.2, 44.2, false],
      [4.2, 59.8, false],
      [23.5, 44.2, false],
      [23.5, 59.8, false],
      [23.8, 48.6, true],
      [23.8, 55.4, true],
    ] as Array<[number, number, boolean]>) {
      const h = isGate ? 1.85 : 1.25;
      pushNormalizedPart(facTrimBucket, makeBeveledBoxGeo(0.92, 0.28, 0.92, 0.04), tx(mx, 0.14, mz));
      pushNormalizedPart(facSteelBucket, makeBeveledBoxGeo(0.64, h, 0.64, 0.04), tx(mx, 0.28 + h * 0.5, mz));
      pushNormalizedPart(facHazardBucket, makeBeveledBoxGeo(0.7, 0.14, 0.7, 0.02), tx(mx, 0.36, mz));
      pushNormalizedPart(
        isGate ? facCyanBucket : facAmberBucket,
        makeBeveledBoxGeo(0.32, 0.34, 0.32, 0.02),
        tx(mx, 0.28 + h + 0.17, mz)
      );
    }

    // 2. Central Hub (84, 52) — Rotary Steel Turntable Ring & Flush Conduit Frame
    const facHub = plazas.find((p) => p.kind === 'central_hub');
    if (facHub) {
      pushNormalizedPart(
        facTrimBucket,
        applyTriplanarUVs(new THREE.RingGeometry(4.45, 5.15, 16), 0.7),
        tx(facHub.cx, 0.086, facHub.cz, -Math.PI / 2, 0, 0)
      );
      pushNormalizedPart(
        facCyanBucket,
        new THREE.TorusGeometry(4.42, 0.055, 6, 32),
        tx(facHub.cx, 0.098, facHub.cz, Math.PI / 2, 0, 0)
      );
    }

    // 3. Battle Arena (132..168, 36..68) — Reinforced Steel Corner Pylons & Cyan Wall Beacons
    for (const [ax, az] of [
      [131.5, 35.5],
      [168.5, 35.5],
      [131.5, 68.5],
      [168.5, 68.5],
    ]) {
      pushNormalizedPart(facTrimBucket, makeBeveledBoxGeo(1.75, 0.42, 1.75, 0.05), tx(ax, 0.21, az));
      pushNormalizedPart(facSteelBucket, makeBeveledBoxGeo(1.32, 2.75, 1.32, 0.05), tx(ax, 1.78, az));
      pushNormalizedPart(facHazardBucket, makeBeveledBoxGeo(1.42, 0.18, 1.42, 0.03), tx(ax, 0.56, az));
      pushNormalizedPart(facCyanBucket, makeBeveledBoxGeo(0.54, 0.92, 0.54, 0.03), tx(ax, 3.45, az));
      pushNormalizedPart(facTrimBucket, makeBeveledBoxGeo(1.52, 0.24, 1.52, 0.04), tx(ax, 3.22, az));
    }
    for (const [bx, bz, flipZ] of [
      [142, 35.3, -1],
      [158, 35.3, -1],
      [142, 68.7, 1],
      [158, 68.7, 1],
    ]) {
      pushNormalizedPart(facTrimBucket, makeBeveledBoxGeo(1.5, 2.25, 0.46, 0.04), tx(bx, 1.12, bz));
      pushNormalizedPart(facCyanBucket, makeBeveledBoxGeo(1.1, 0.22, 0.16, 0.02), tx(bx, 1.95, bz + flipZ * 0.22));
      pushNormalizedPart(facAmberBucket, makeBeveledBoxGeo(0.84, 0.14, 0.14, 0.02), tx(bx, 0.72, bz + flipZ * 0.22));
    }

    finalizeBucketMesh(facSteelBucket, facSteelMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(facTrimBucket, facTrimMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(facHazardBucket, facHazardMat, group, disposables);
    finalizeBucketMesh(facCyanBucket, facCyanMat, group, disposables);
    finalizeBucketMesh(facAmberBucket, facAmberMat, group, disposables);
    disposables.push(facSteelMat, facTrimMat, facHazardMat, facCyanMat, facAmberMat);
  } else if (theme === 'space_station') {
    // Orbital Station surface rings, docking collar beacons, Arena ring corner pylons,
    // and flush glowing energy conduits linking Totems I(64,44) -> II(92,72) -> III(120,44) -> Arena(132,52).
    const spTitaniumMat = makeSculptMat(0x94a3b8, 'imperial_alloy', 0.28, 0.84, 0.02);
    const spHullMat = makeSculptMat(0x1e293b, 'cyber_carbon', 0.36, 0.78, 0.02);
    const spGoldMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.24, 0.86, 0.02);
    const spCyanMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.1,
      roughness: 0.14,
    });
    const spVioletMat = new THREE.MeshStandardMaterial({
      color: 0xf3e8ff,
      emissive: 0xa855f7,
      emissiveIntensity: 1.9,
      roughness: 0.16,
    });
    const spGreenMat = new THREE.MeshStandardMaterial({
      color: 0xdcfce7,
      emissive: 0x22c55e,
      emissiveIntensity: 1.85,
      roughness: 0.16,
    });
    const spYellowMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xeab308,
      emissiveIntensity: 1.9,
      roughness: 0.16,
    });

    const spTiBucket: THREE.BufferGeometry[] = [];
    const spHullBucket: THREE.BufferGeometry[] = [];
    const spGoldBucket: THREE.BufferGeometry[] = [];
    const spCyanBucket: THREE.BufferGeometry[] = [];
    const spVioletBucket: THREE.BufferGeometry[] = [];
    const spGreenBucket: THREE.BufferGeometry[] = [];
    const spYellowBucket: THREE.BufferGeometry[] = [];

    // 1. Bomber-One Orbital Docking Collar Beacons (4..28, 44..64)
    for (const [bx, bz, isGate] of [
      [5.5, 45.2, false],
      [5.5, 58.8, false],
      [22.5, 45.2, false],
      [22.5, 58.8, false],
      [24.5, 48.8, true],
      [24.5, 55.2, true],
    ] as Array<[number, number, boolean]>) {
      pushNormalizedPart(spHullBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.46, 0.56, 0.36, 8), 1), tx(bx, 0.18, bz));
      pushNormalizedPart(spTiBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.22, 0.32, isGate ? 2.1 : 1.45, 8), 1), tx(bx, isGate ? 1.25 : 0.92, bz));
      pushNormalizedPart(
        isGate ? spCyanBucket : spVioletBucket,
        new THREE.TorusGeometry(0.32, 0.06, 6, 14),
        tx(bx, isGate ? 1.95 : 1.42, bz, Math.PI / 2, 0, 0)
      );
      pushNormalizedPart(spCyanBucket, new THREE.SphereGeometry(0.2, 8, 6), tx(bx, isGate ? 2.42 : 1.78, bz));
    }

    // 2. Concentric Flush Orbital Core Deck Rings around (92, 52)
    for (const [rad, tube, bucket] of [
      [5.2, 0.09, spGoldBucket],
      [7.4, 0.12, spTiBucket],
      [7.85, 0.06, spCyanBucket],
      [9.4, 0.08, spVioletBucket],
    ] as Array<[number, number, THREE.BufferGeometry[]]>) {
      pushNormalizedPart(
        bucket,
        new THREE.TorusGeometry(rad, tube, 6, 48),
        tx(92, 0.094, 52, Math.PI / 2, 0, 0)
      );
    }
    // 8 subtle radial titanium inlay spokes cleanly seated above Core hubBucket (0.072)
    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2;
      const mx = 92 + Math.cos(ang) * 6.8;
      const mz = 52 + Math.sin(ang) * 6.8;
      pushNormalizedPart(spTiBucket, makeBeveledBoxGeo(3.6, 0.06, 0.28, 0.02), tx(mx, 0.088, mz, 0, -ang, 0));
    }

    // 3. Battle Arena Orbital Ring Corner Pylons & Perimeter Markers (X: 132..168, Z: 36..68)
    for (const [ax, az] of [
      [131.6, 35.6],
      [168.4, 35.6],
      [131.6, 68.4],
      [168.4, 68.4],
    ]) {
      pushNormalizedPart(spHullBucket, applyTriplanarUVs(new THREE.CylinderGeometry(1.15, 1.38, 0.45, 8), 1), tx(ax, 0.22, az));
      pushNormalizedPart(spTiBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.68, 0.92, 2.9, 8), 1), tx(ax, 1.85, az));
      pushNormalizedPart(spGoldBucket, new THREE.TorusGeometry(0.86, 0.09, 6, 16), tx(ax, 0.95, az, Math.PI / 2, 0, 0));
      pushNormalizedPart(spCyanBucket, new THREE.TorusGeometry(0.76, 0.08, 6, 16), tx(ax, 2.65, az, Math.PI / 2, 0, 0));
      pushNormalizedPart(spVioletBucket, new THREE.SphereGeometry(0.36, 10, 8), tx(ax, 3.65, az));
    }
    // Perimeter orbital ring beacon fins along north/south/east walls
    for (const [px, pz, rotY] of [
      [142, 35.2, 0],
      [150, 35.2, 0],
      [158, 35.2, 0],
      [142, 68.8, 0],
      [150, 68.8, 0],
      [158, 68.8, 0],
      [168.8, 44, Math.PI / 2],
      [168.8, 52, Math.PI / 2],
      [168.8, 60, Math.PI / 2],
    ]) {
      pushNormalizedPart(spHullBucket, makeBeveledBoxGeo(1.7, 1.55, 0.46, 0.05), tx(px, 0.78, pz, 0, rotY, 0));
      pushNormalizedPart(spCyanBucket, makeBeveledBoxGeo(1.3, 0.14, 0.56, 0.02), tx(px, 1.48, pz, 0, rotY, 0));
    }

    // 4. Flush Glowing Energy Conduits linking Totem I(64,44) -> II(92,72) -> III(120,44) -> Arena(132,52)
    const addConduitStrip = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      bucket: THREE.BufferGeometry[]
    ) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5) return;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const ang = -Math.atan2(dz, dx);
      pushNormalizedPart(spHullBucket, makeBeveledBoxGeo(dist, 0.05, 0.52, 0.01), tx(mx, 0.082, mz, 0, ang, 0));
      pushNormalizedPart(bucket, new THREE.BoxGeometry(dist, 0.04, 0.18), tx(mx, 0.112, mz, 0, ang, 0));
    };
    // Green I(64,44) -> Core(92,52)
    addConduitStrip(64, 44, 85, 50, spGreenBucket);
    // Yellow II(92,72) -> Core(92,52)
    addConduitStrip(92, 72, 92, 59.5, spYellowBucket);
    // Cyan III(120,44) -> Core(92,52)
    addConduitStrip(120, 44, 99, 50, spCyanBucket);
    // Core(92,52) -> Arena Gate(132,52)
    addConduitStrip(99.5, 52, 130.5, 52, spCyanBucket);
    // Violet link curves flanking the Core plaza
    addConduitStrip(64, 44, 64, 52, spGreenBucket);
    addConduitStrip(120, 44, 120, 52, spCyanBucket);

    finalizeBucketMesh(spTiBucket, spTitaniumMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(spHullBucket, spHullMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(spGoldBucket, spGoldMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
    finalizeBucketMesh(spCyanBucket, spCyanMat, group, disposables);
    finalizeBucketMesh(spVioletBucket, spVioletMat, group, disposables);
    finalizeBucketMesh(spGreenBucket, spGreenMat, group, disposables);
    finalizeBucketMesh(spYellowBucket, spYellowMat, group, disposables);
    disposables.push(spTitaniumMat, spHullMat, spGoldMat, spCyanMat, spVioletMat, spGreenMat, spYellowMat);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. VOLCANIC LAVA SULCOS & BIOTOXIC SLUDGE CANALS
// ─────────────────────────────────────────────────────────────────────────────

function buildCanalsAndFissures(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  if (layout.canals.length === 0) return;
  const isLava = layout.canals[0].kind === 'magma_river';
  // Dutos Tóxicos renders true physically recessed canals + animated GLSL ShaderMaterial sludge inside biotoxicBackground!
  if (!isLava) return;

  const bankBucket: THREE.BufferGeometry[] = [];
  const fluidBucket: THREE.BufferGeometry[] = [];
  const coreBucket: THREE.BufferGeometry[] = [];

  const overlapsWalkway = (px: number, pz: number, pad = 0.65): boolean => {
    for (let k = 0; k < layout.corridors.length; k++) {
      const c = layout.corridors[k];
      if (px >= c.x0 - pad && px <= c.x1 + pad && pz >= c.z0 - pad && pz <= c.z1 + pad) {
        return true;
      }
    }
    for (let k = 0; k < layout.plazas.length; k++) {
      const pzRect = layout.plazas[k];
      if (px >= pzRect.x0 - pad && px <= pzRect.x1 + pad && pz >= pzRect.z0 - pad && pz <= pzRect.z1 + pad) {
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < layout.canals.length; i++) {
    const c = layout.canals[i];
    const isEW = c.axis === 'EW';
    const len = isEW ? c.x1 - c.x0 + 1 : c.z1 - c.z0 + 1;
    const cx = (c.x0 + c.x1) * 0.5;
    const cz = (c.z0 + c.z1) * 0.5;
    const halfW = c.width * 0.5;
    const fluidY = 0.008;
    const coreY = 0.011;

    const streamW = isEW ? len : c.width;
    const streamD = isEW ? c.width : len;
    pushNormalizedPart(
      fluidBucket,
      new THREE.BoxGeometry(streamW, 0.016, streamD),
      tx(cx, fluidY, cz),
      isEW ? Math.max(1, Math.round(len / 4)) : 1,
      isEW ? 1 : Math.max(1, Math.round(len / 4))
    );

    const coreW = isEW ? len : c.width * 0.34;
    const coreD = isEW ? c.width * 0.34 : len;
    pushNormalizedPart(coreBucket, new THREE.BoxGeometry(coreW, 0.02, coreD), tx(cx, coreY, cz));

    const rng = seededNoise(i * 199 + 77);
    const step = 1.65;
    const count = Math.max(2, Math.floor(len / step));
    for (let s = 0; s < count; s++) {
      const along = -len * 0.5 + (s + 0.5) * (len / count);
      for (const side of [-1, 1]) {
        const rockR = 0.28 + rng() * 0.22;
        const ox = isEW ? cx + along : cx + side * (halfW + 0.16 + rng() * 0.15);
        const oz = isEW ? cz + side * (halfW + 0.16 + rng() * 0.15) : cz + along;
        if (overlapsWalkway(ox, oz, 0.72)) continue;
        pushNormalizedPart(
          bankBucket,
          makeFracturedRockGeo(rockR, i * 31 + s * 7 + (side > 0 ? 3 : 11), 0.55, 5),
          tx(ox, 0.02, oz, 0, rng() * Math.PI * 2, 0, 1.35, 0.72, 1.1)
        );
      }
    }
  }

  const bankMat = makeSculptMat(0x1e1619, 'volcanic_scoria', 0.9, 0.14, 0.04);
  const fluidMat = makeSculptMat(0xff5a00, 'magma', 0.26, 0.08, 0.02, 0xff4500, 1.85);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf97316,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  finalizeBucketMesh(bankBucket, bankMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(fluidBucket, fluidMat, group, disposables);
  finalizeBucketMesh(coreBucket, coreMat, group, disposables);
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. SECTOR PARTITION WALLS (FACTORY STEEL / TOXIC CONCRETE / SPACE / ICE)
// ─────────────────────────────────────────────────────────────────────────────

function buildPartitionWalls(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  if (layout.partitionWalls.length === 0) return;

  const wallBuckets: Record<string, THREE.BufferGeometry[]> = {
    factory_steel: [],
    toxic_concrete: [],
    space_bulkhead: [],
    ice_bastion: [],
    graveyard_stone: [],
  };
  const trimBucket: THREE.BufferGeometry[] = [];
  const hazardBucket: THREE.BufferGeometry[] = [];
  const glowBucket: THREE.BufferGeometry[] = [];
  const iceWallSlateBucket: THREE.BufferGeometry[] = [];
  const iceWallCrystalBucket: THREE.BufferGeometry[] = [];

  for (let i = 0; i < layout.partitionWalls.length; i++) {
    const pw = layout.partitionWalls[i];
    const isEW = pw.axis === 'EW';
    const len = isEW ? pw.x1 - pw.x0 + 1 : pw.z1 - pw.z0 + 1;
    const cx = (pw.x0 + pw.x1) * 0.5;
    const cz = (pw.z0 + pw.z1) * 0.5;

    const wallH =
      pw.style === 'factory_steel'
        ? 2.55
        : pw.style === 'space_bulkhead'
        ? 2.25
        : pw.style === 'ice_bastion'
        ? 2.32
        : 2.05;
    const wallT = pw.style === 'ice_bastion' ? 0.96 : pw.style === 'factory_steel' ? 0.94 : 0.88;
    const w = isEW ? len : wallT;
    const d = isEW ? wallT : len;

    pushNormalizedPart(
      wallBuckets[pw.style] ?? wallBuckets.factory_steel,
      makeBeveledBoxGeo(w, wallH, d, 0.05),
      tx(cx, wallH * 0.5, cz),
      Math.max(1, Math.round(w * 0.4)),
      1
    );

    if (pw.style === 'factory_steel') {
      // Heavy riveted industrial complex wall: stepped plinth base, yellow/black caution skirt, top I-beam girder,
      // cyan status conduit strip & heavy structural junction pilasters!
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.18, 0.24, d + 0.18, 0.03), tx(cx, wallH + 0.08, cz));
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.16, 0.22, d + 0.16, 0.03), tx(cx, 0.11, cz));
      pushNormalizedPart(hazardBucket, new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.08), tx(cx, 0.28, cz));
      pushNormalizedPart(glowBucket, new THREE.BoxGeometry(w + 0.06, 0.1, d + 0.06), tx(cx, wallH * 0.68, cz));
      const cols = Math.max(2, Math.floor(len / 3.2) + 1);
      for (let c = 0; c < cols; c++) {
        const off = -len * 0.5 + 0.45 + (c / Math.max(1, cols - 1)) * Math.max(0.2, len - 0.9);
        const px = isEW ? cx + off : cx;
        const pz = isEW ? cz : cz + off;
        pushNormalizedPart(
          trimBucket,
          makeBeveledBoxGeo(isEW ? 0.42 : d + 0.24, wallH + 0.18, isEW ? d + 0.24 : 0.42, 0.03),
          tx(px, (wallH + 0.18) * 0.5, pz)
        );
      }
    } else if (pw.style === 'toxic_concrete') {
      // Heavy interlocking industrial chemical containment wall: stepped base plinth, structural buttress columns,
      // yellow hazard skirting, green bio-telemetry line & top steel feeder conduit pipe!
      const tWallH = 2.32;
      pushNormalizedPart(
        wallBuckets.toxic_concrete,
        makeBeveledBoxGeo(w, tWallH, d, 0.05),
        tx(cx, tWallH * 0.5, cz),
        Math.max(1, Math.round(w * 0.4)),
        1
      );
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.16, 0.22, d + 0.16, 0.03), tx(cx, tWallH + 0.06, cz));
      pushNormalizedPart(hazardBucket, new THREE.BoxGeometry(w + 0.08, 0.22, d + 0.08), tx(cx, 0.11, cz));
      pushNormalizedPart(glowBucket, new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06), tx(cx, 1.48, cz));
      pushNormalizedPart(
        trimBucket,
        applyTriplanarUVs(new THREE.CylinderGeometry(0.18, 0.18, len, 8), 1),
        tx(cx, tWallH + 0.28, cz, isEW ? 0 : Math.PI / 2, 0, isEW ? Math.PI / 2 : 0)
      );
      // Vertical reinforced structural columns along long spans + framing pilasters at wall ends
      const pilCount = Math.max(2, Math.floor(len / 5.5) + 1);
      for (let p = 0; p < pilCount; p++) {
        const off = -len * 0.5 + 0.45 + (p / Math.max(1, pilCount - 1)) * Math.max(0.2, len - 0.9);
        const px = isEW ? cx + off : cx;
        const pz = isEW ? cz : cz + off;
        pushNormalizedPart(
          trimBucket,
          makeBeveledBoxGeo(isEW ? 0.48 : d + 0.24, tWallH + 0.22, isEW ? d + 0.24 : 0.48, 0.03),
          tx(px, (tWallH + 0.22) * 0.5, pz)
        );
      }
    } else if (pw.style === 'space_bulkhead') {
      // Sleek chamfered titanium orbital wing-collar bulkheads with base/top rails, junction pilasters, and glowing mid-conduit
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.2, 0.22, d + 0.2, 0.04), tx(cx, 0.11, cz));
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.18, 0.22, d + 0.18, 0.05), tx(cx, wallH + 0.06, cz));
      pushNormalizedPart(glowBucket, new THREE.BoxGeometry(w + 0.09, 0.12, d + 0.09), tx(cx, 1.38, cz));
      pushNormalizedPart(glowBucket, new THREE.BoxGeometry(w + 0.08, 0.07, d + 0.08), tx(cx, 0.42, cz));
      const ribCount = Math.max(2, Math.floor(len / 3.8) + 1);
      for (let r = 0; r < ribCount; r++) {
        const off = -len * 0.5 + 0.48 + (r / Math.max(1, ribCount - 1)) * Math.max(0.2, len - 0.96);
        const px = isEW ? cx + off : cx;
        const pz = isEW ? cz : cz + off;
        pushNormalizedPart(
          trimBucket,
          makeBeveledBoxGeo(isEW ? 0.44 : d + 0.28, wallH + 0.22, isEW ? d + 0.28 : 0.44, 0.05),
          tx(px, (wallH + 0.22) * 0.5, pz)
        );
      }
    } else if (pw.style === 'ice_bastion') {
      // Monumental glacial fortress ramparts: frozen slate stone plinth, buttress pilasters w/ protruding ice shards,
      // illuminated frosted arrow-slit windows, heavy battlements & snow-laden merlons!
      pushNormalizedPart(iceWallSlateBucket, makeBeveledBoxGeo(w + 0.22, 0.34, d + 0.22, 0.04), tx(cx, 0.17, cz));
      pushNormalizedPart(iceWallSlateBucket, makeBeveledBoxGeo(w + 0.14, 0.20, d + 0.14, 0.03), tx(cx, wallH - 0.06, cz));
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.18, 0.12, d + 0.18, 0.03), tx(cx, wallH + 0.08, cz));

      const buttressCount = Math.max(2, Math.floor(len / 3.4) + 1);
      for (let b = 0; b < buttressCount; b++) {
        const off = -len * 0.5 + 0.5 + (b / Math.max(1, buttressCount - 1)) * Math.max(0.2, len - 1.0);
        const px = isEW ? cx + off : cx;
        const pz = isEW ? cz : cz + off;
        pushNormalizedPart(
          iceWallSlateBucket,
          makeBeveledBoxGeo(isEW ? 0.52 : d + 0.26, wallH + 0.16, isEW ? d + 0.26 : 0.52, 0.04),
          tx(px, (wallH + 0.16) * 0.5, pz)
        );
        // Jutting crystalline ice shards emerging from alternating buttress bases
        if ((b + i) % 2 === 0) {
          const sideSign = (b % 2 === 0 ? 1 : -1);
          pushNormalizedPart(
            iceWallCrystalBucket,
            makeCrystalShardGeo(0.22, 0.92, 6),
            tx(
              isEW ? px : px + sideSign * 0.42,
              0.46,
              isEW ? pz + sideSign * 0.42 : pz,
              isEW ? sideSign * 0.45 : 0,
              b * 0.8,
              isEW ? 0 : -sideSign * 0.45
            )
          );
        }
      }

      // Recessed glowing glacial embrasure slit windows between buttresses
      const winCount = Math.max(1, Math.floor(len / 3.8));
      for (let wIdx = 0; wIdx < winCount; wIdx++) {
        const off = -len * 0.5 + ((wIdx + 0.5) / winCount) * len;
        const wx = isEW ? cx + off : cx;
        const wz = isEW ? cz : cz + off;
        pushNormalizedPart(
          glowBucket,
          new THREE.BoxGeometry(isEW ? 0.24 : d + 0.06, 0.62, isEW ? d + 0.06 : 0.24),
          tx(wx, 1.38, wz)
        );
      }

      // Heavy crenellated battlements with thick snow drift caps
      const merlons = Math.max(2, Math.floor(len / 1.45));
      for (let m = 0; m < merlons; m++) {
        const off = -len * 0.5 + 0.5 + (m / Math.max(1, merlons - 1)) * Math.max(0.2, len - 1.0);
        const mx = isEW ? cx + off : cx;
        const mz = isEW ? cz : cz + off;
        pushNormalizedPart(
          wallBuckets.ice_bastion,
          makeBeveledBoxGeo(isEW ? 0.68 : d * 0.94, 0.56, isEW ? d * 0.94 : 0.68, 0.04),
          tx(mx, wallH + 0.36, mz)
        );
        pushNormalizedPart(
          trimBucket,
          makeBeveledBoxGeo(isEW ? 0.74 : d * 0.98, 0.16, isEW ? d * 0.98 : 0.74, 0.04),
          tx(mx, wallH + 0.68, mz)
        );
      }
    } else if (pw.style === 'graveyard_stone') {
      // Gothic ashlar cemetery wall with beveled coping, stone pilasters & subtle spectral crest line
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.16, 0.24, d + 0.16, 0.04), tx(cx, wallH + 0.06, cz));
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.1, 0.18, d + 0.1, 0.03), tx(cx, 0.09, cz));
      const pillars = Math.max(2, Math.floor(len / 5) + 1);
      for (let p = 0; p < pillars; p++) {
        const off = -len * 0.5 + 0.45 + (p / Math.max(1, pillars - 1)) * Math.max(0.2, len - 0.9);
        const px = isEW ? cx + off : cx;
        const pz = isEW ? cz : cz + off;
        pushNormalizedPart(
          wallBuckets.graveyard_stone,
          makeBeveledBoxGeo(isEW ? 0.62 : d + 0.24, wallH + 0.42, isEW ? d + 0.24 : 0.62, 0.04),
          tx(px, (wallH + 0.42) * 0.5, pz)
        );
        pushNormalizedPart(
          trimBucket,
          applyTriplanarUVs(new THREE.ConeGeometry(0.42, 0.44, 4), 1),
          tx(px, wallH + 0.62, pz, 0, Math.PI / 4, 0)
        );
      }
      pushNormalizedPart(glowBucket, new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), tx(cx, wallH - 0.32, cz));
    }
  }

  finalizeBucketMesh(
    wallBuckets.factory_steel,
    makeSculptMat(0x3f4c5e, 'riveted_iron', 0.44, 0.72, 0.04),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    wallBuckets.toxic_concrete,
    makeSculptMat(0x334038, 'dark_slate', 0.78, 0.18, 0.04),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    wallBuckets.space_bulkhead,
    makeSculptMat(0x475569, 'imperial_alloy', 0.34, 0.74, 0.03),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    wallBuckets.ice_bastion,
    makeSculptMat(0x74b8f2, 'ice_crystal', 0.24, 0.1, 0.03),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    iceWallSlateBucket,
    makeSculptMat(0x2a405e, 'dark_slate', 0.74, 0.12, 0.035),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );
  const iceWallShardMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5e3ff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.55,
    roughness: 0.09,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.9,
  });
  finalizeBucketMesh(iceWallCrystalBucket, iceWallShardMat, group, disposables, { castShadow: shadowsEnabled });
  disposables.push(iceWallShardMat);
  finalizeBucketMesh(
    wallBuckets.graveyard_stone,
    makeSculptMat(0x475569, 'dark_slate', 0.82, 0.1, 0.045),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );

  const trimMat =
    layout.theme === 'ice_castle'
      ? makeSculptMat(0xf0f9ff, 'snow_drift', 0.56, 0.02, 0.02)
      : layout.theme === 'haunted_graveyard'
      ? makeSculptMat(0x334155, 'dark_slate', 0.78, 0.14, 0.04)
      : makeSculptMat(0x1e293b, 'riveted_iron', 0.4, 0.78, 0.03);
  finalizeBucketMesh(trimBucket, trimMat, group, disposables, { castShadow: shadowsEnabled });

  finalizeBucketMesh(
    hazardBucket,
    makeSculptMat(0xeab308, 'riveted_iron', 0.45, 0.38, 0.02),
    group,
    disposables
  );

  const glowHex =
    layout.theme === 'toxic_sewer'
      ? 0x84cc16
      : layout.theme === 'haunted_graveyard'
      ? 0xa855f7
      : 0x38bdf8;
  finalizeBucketMesh(
    glowBucket,
    new THREE.MeshStandardMaterial({ color: glowHex, emissive: glowHex, emissiveIntensity: 1.55, roughness: 0.2 }),
    group,
    disposables
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. BESPOKE BIOME LANDMARKS (RIB ARCHES, DINO SKULLS, VOLCANOES, ROBOTS, VATS, SPHINX)
// ─────────────────────────────────────────────────────────────────────────────

function buildBiomeLandmarks(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  if (layout.landmarks.length === 0) return;

  const byKind = new Map<string, DecorPlacement[]>();
  for (const lm of layout.landmarks) {
    const arr = byKind.get(lm.kind) ?? [];
    arr.push({ x: lm.x, z: lm.z, rotY: lm.rotY, scale: lm.scale, tintIndex: lm.tintIndex });
    byKind.set(lm.kind, arr);
  }

  // 1. Giant Prehistoric Ribcage Archway (Meadow gets 3 distinct anatomical variants; Lava unchanged)
  const ribs = byKind.get('rib_arch');
  if (ribs && ribs.length > 0) {
    const isLavaTheme = layout.theme === 'lava';
    const boneMat = makeSculptMat(isLavaTheme ? 0xe7d6b5 : 0xffffff, 'bone_carved', 0.62, 0.02, 0.042);
    const rockMat = makeSculptMat(
      isLavaTheme ? 0x2b2021 : 0x7c7466,
      isLavaTheme ? 'volcanic_scoria' : 'rock_stratified',
      0.88,
      0.06,
      0.045
    );
    const accentGroundMat = isLavaTheme
      ? makeSculptMat(0x1f1617, 'volcanic_scoria', 0.9, 0.08, 0.03)
      : makeSculptMat(0x4c9a2a, 'moss_turf', 0.92, 0, 0.035);

    if (!isLavaTheme) {
      // 3 distinct asymmetric ribcage arch variants mapped by tintIndex (0, 1, 2)
      const makeMeadowRibArchBp = (variant: 0 | 1 | 2): DecorBlueprint => {
        const ribCount = variant === 0 ? 5 : variant === 1 ? 4 : 6;
        const archSpan = variant === 2 ? 3.25 : 3.05;
        const baseH = variant === 0 ? 4.85 : variant === 1 ? 4.25 : 4.55;
        const tilt = variant === 1 ? 0.14 : variant === 2 ? -0.06 : 0;
        const boneParts: DecorPart[] = [];
        const rockParts: DecorPart[] = [
          { geometry: makeFracturedRockGeo(0.92, 41 + variant * 17, 0.52, 6), matrix: tx(-archSpan, 0.04, 0, 0, 0.4 + variant * 0.5, 0, 1.25, 0.85, 1.95) },
          { geometry: makeFracturedRockGeo(0.92, 67 + variant * 17, 0.52, 6), matrix: tx(archSpan, 0.04, 0, 0, -0.5 - variant * 0.4, 0, 1.25, 0.85, 1.95) },
          { geometry: makeFracturedRockGeo(0.42, 83 + variant * 13, 0.45, 5), matrix: tx(-archSpan - 0.55, 0.02, 1.15, 0, 1.2, 0, 1.1, 0.6, 1.0) },
          { geometry: makeFracturedRockGeo(0.38, 91 + variant * 13, 0.45, 5), matrix: tx(archSpan + 0.5, 0.02, -1.05, 0, 2.1, 0, 1.0, 0.55, 1.1) },
        ];
        const mossParts: DecorPart[] = [
          { geometry: makeFracturedRockGeo(0.62, 91 + variant * 11, 0.22, 5), matrix: tx(-archSpan, 0.48, 0, 0, 0, 0, 1.32, 0.36, 1.85) },
          { geometry: makeFracturedRockGeo(0.62, 97 + variant * 11, 0.22, 5), matrix: tx(archSpan, 0.48, 0, 0, 0, 0, 1.32, 0.36, 1.85) },
        ];

        const zSpan = variant === 2 ? 3.55 : variant === 0 ? 3.1 : 2.65;
        for (let r = 0; r < ribCount; r++) {
          const t = r / (ribCount - 1);
          const zOff = (t - 0.5) * zSpan;
          const belly = Math.sin(t * Math.PI);
          const archH = baseH + belly * (variant === 0 ? 0.55 : 0.42);
          const xSway = Math.sin(r * 1.4 + variant) * 0.12 + tilt * (archH * 0.12);
          const rThickBase = 0.24 + belly * 0.06;
          const isSnappedRight = variant === 1 && r === 2;

          // Left anatomical rib
          boneParts.push({
            geometry: makeTaperedTubeGeo(
              [
                new THREE.Vector3(-archSpan, 0.18, zOff),
                new THREE.Vector3(-archSpan * 0.88, archH * 0.46, zOff + 0.12),
                new THREE.Vector3(-archSpan * 0.48 + xSway * 0.5, archH * 0.92, zOff + 0.18),
                new THREE.Vector3(xSway - 0.08, archH, zOff),
              ],
              rThickBase,
              0.125,
              12,
              8
            ),
          });
          // Right anatomical rib (or dramatic snapped stub on Variant B)
          if (isSnappedRight) {
            boneParts.push({
              geometry: makeTaperedTubeGeo(
                [
                  new THREE.Vector3(archSpan, 0.18, zOff),
                  new THREE.Vector3(archSpan * 0.84, archH * 0.42, zOff - 0.08),
                  new THREE.Vector3(archSpan * 0.62, archH * 0.64, zOff - 0.04),
                ],
                rThickBase,
                0.15,
                8,
                7
              ),
            });
            // Fallen broken rib fragment resting near right pier
            boneParts.push({
              geometry: makeTaperedTubeGeo(
                [
                  new THREE.Vector3(archSpan - 0.45, 0.14, zOff + 0.9),
                  new THREE.Vector3(archSpan - 1.15, 0.28, zOff + 1.45),
                  new THREE.Vector3(archSpan - 1.65, 0.12, zOff + 1.85),
                ],
                0.14,
                0.08,
                7,
                6
              ),
            });
          } else {
            boneParts.push({
              geometry: makeTaperedTubeGeo(
                [
                  new THREE.Vector3(archSpan, 0.18, zOff),
                  new THREE.Vector3(archSpan * 0.88, archH * 0.46, zOff - 0.12),
                  new THREE.Vector3(archSpan * 0.48 + xSway * 0.5, archH * 0.92, zOff - 0.16),
                  new THREE.Vector3(xSway + 0.08, archH, zOff),
                ],
                rThickBase,
                0.125,
                12,
                8
              ),
            });
          }
          // Dorsal vertebra ridge & neural spine boss at summit
          boneParts.push({
            geometry: makeBeveledBoxGeo(0.42, 0.62, 0.4, 0.07),
            matrix: tx(xSway, archH + 0.16, zOff, 0.16 * (t - 0.5), 0, tilt),
          });
          boneParts.push({
            geometry: makeCrystalShardGeo(0.11, 0.42, 5),
            matrix: tx(xSway, archH + 0.52, zOff, -0.22, 0, tilt),
          });
        }
        // Loose fallen vertebra chunk resting at pier base on Variant C
        if (variant === 2) {
          boneParts.push({
            geometry: makeBeveledBoxGeo(0.48, 0.34, 0.44, 0.07),
            matrix: tx(-archSpan + 0.65, 0.18, 1.85, 0.24, 0.8, 0.15),
          });
        }
        return {
          tintPalette: [0xf4ebd2, 0xe2d2b2, 0xd4c2a0],
          layers: [
            { material: rockMat, parts: rockParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
            { material: accentGroundMat, parts: mossParts, receiveShadow: shadowsEnabled },
            { material: boneMat, parts: boneParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
          ],
        };
      };

      for (const v of [0, 1, 2] as const) {
        const subset = ribs.filter((r) => (r.tintIndex ?? 0) % 3 === v);
        if (subset.length > 0) {
          instantiateDecorBlueprint(makeMeadowRibArchBp(v), subset, group, disposables, shadowsEnabled);
        }
      }
    } else {
      // Colossal Volcanic Charred-Bone Ribcage Archways (Planície Infernal)
      const makeLavaRibArchBp = (): DecorBlueprint => {
        const rockParts: DecorPart[] = [
          { geometry: makeFracturedRockGeo(0.95, 41, 0.56, 6), matrix: tx(-3.1, 0.04, 0, 0, 0.4, 0, 1.32, 0.85, 1.75) },
          { geometry: makeFracturedRockGeo(0.92, 67, 0.56, 6), matrix: tx(3.1, 0.04, 0, 0, -0.5, 0, 1.32, 0.85, 1.75) },
          { geometry: makeFracturedRockGeo(0.55, 89, 0.48, 5), matrix: tx(-3.4, 0.42, 0.9, 0, 1.2, 0, 1.1, 0.68, 1.1) },
          { geometry: makeFracturedRockGeo(0.55, 97, 0.48, 5), matrix: tx(3.4, 0.42, -0.85, 0, -1.1, 0, 1.1, 0.68, 1.1) },
        ];
        const accentGroundParts: DecorPart[] = [
          { geometry: makeFracturedRockGeo(0.62, 101, 0.22, 5), matrix: tx(-3.05, 0.35, 0, 0, 0.3, 0, 1.28, 0.34, 1.6) },
          { geometry: makeFracturedRockGeo(0.62, 109, 0.22, 5), matrix: tx(3.05, 0.35, 0, 0, -0.3, 0, 1.28, 0.34, 1.6) },
        ];
        const boneParts: DecorPart[] = [];
        for (let r = 0; r < 5; r++) {
          const t = r / 4;
          const zOff = -1.65 + r * 0.82;
          const archH = 4.65 + Math.sin(t * Math.PI) * 0.65;
          const xSway = Math.sin(r * 1.1) * 0.14;
          const rThick = 0.29 - Math.abs(t - 0.5) * 0.05;
          boneParts.push(
            {
              geometry: makeTaperedTubeGeo(
                [
                  new THREE.Vector3(-3.12, 0.18, zOff),
                  new THREE.Vector3(-2.72, archH * 0.48, zOff + 0.1),
                  new THREE.Vector3(-1.38 + xSway * 0.5, archH * 0.94, zOff + 0.14),
                  new THREE.Vector3(xSway - 0.06, archH, zOff),
                ],
                rThick,
                0.13,
                12,
                8
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [
                  new THREE.Vector3(3.12, 0.18, zOff),
                  new THREE.Vector3(2.72, archH * 0.48, zOff - 0.1),
                  new THREE.Vector3(1.38 + xSway * 0.5, archH * 0.94, zOff - 0.14),
                  new THREE.Vector3(xSway + 0.06, archH, zOff),
                ],
                rThick,
                0.13,
                12,
                8
              ),
            },
            {
              geometry: makeBeveledBoxGeo(0.42, 0.6, 0.38, 0.06),
              matrix: tx(xSway, archH + 0.18, zOff, 0.15, 0, 0),
            },
            {
              geometry: makeCrystalShardGeo(0.11, 0.42, 5),
              matrix: tx(xSway, archH + 0.52, zOff, -0.2, 0, 0),
            }
          );
        }
        return {
          tintPalette: [0xdccfba, 0xcab99f, 0xbfa98b],
          layers: [
            { material: rockMat, parts: rockParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
            { material: accentGroundMat, parts: accentGroundParts },
            { material: boneMat, parts: boneParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
          ],
        };
      };
      instantiateDecorBlueprint(makeLavaRibArchBp(), ribs, group, disposables, shadowsEnabled);
    }
  }

  // 2. Colossal Prehistoric Dino Skulls + Vertebrae Spines (Meadow gets 3 distinct species; Lava unchanged)
  const skulls = byKind.get('dino_skull');
  if (skulls && skulls.length > 0) {
    const isLavaTheme = layout.theme === 'lava';
    const boneMat = makeSculptMat(0xffffff, 'bone_carved', 0.60, 0.02, 0.042);
    const cavityMat = new THREE.MeshStandardMaterial({ color: 0x241d15, roughness: 0.96, metalness: 0.0 });
    disposables.push(cavityMat);
    const rockMat = makeSculptMat(
      isLavaTheme ? 0x2b2021 : 0x7c7466,
      isLavaTheme ? 'volcanic_scoria' : 'rock_stratified',
      0.88,
      0.06,
      0.045
    );
    const accentGroundMat = isLavaTheme
      ? makeSculptMat(0x1f1617, 'volcanic_scoria', 0.9, 0.08, 0.03)
      : makeSculptMat(0x4c9a2a, 'moss_turf', 0.92, 0, 0.035);

    if (!isLavaTheme) {
      const makeMeadowSkullBp = (species: 0 | 1 | 2): DecorBlueprint => {
        const boneParts: DecorPart[] = [];
        const cavityParts: DecorPart[] = [];
        const rockParts: DecorPart[] = [
          { geometry: makeFracturedRockGeo(1.12, 19 + species * 31, 0.45, 6), matrix: tx(0, 0.0, -0.08, 0, species * 0.6, 0, 1.38, 0.36, 1.72) },
          { geometry: makeFracturedRockGeo(0.52, 43 + species * 23, 0.48, 5), matrix: tx(0.95, 0.0, 0.35, 0, 1.1, 0, 1.15, 0.52, 0.95) },
          { geometry: makeFracturedRockGeo(0.44, 71 + species * 17, 0.48, 5), matrix: tx(-0.92, 0.0, -0.58, 0, 2.2, 0, 1.1, 0.46, 1.0) },
        ];
        const mossParts: DecorPart[] = [
          { geometry: makeFracturedRockGeo(0.84, 53 + species * 19, 0.2, 5), matrix: tx(-0.32, 0.22, -0.38, 0, 0.4, 0, 1.25, 0.26, 1.4) },
          { geometry: makeFracturedRockGeo(0.46, 61 + species * 19, 0.22, 4), matrix: tx(0.68, 0.20, 0.18, 0, 1.3, 0, 1.0, 0.22, 0.95) },
        ];

        if (species === 0) {
          // Species A — Theropod (T-Rex): elongated heavy brow skull, recessed dark orbital & nasal fenestrae, hinged jaw + curved fangs
          const craniumGeo = applyTriplanarUVs(makeOrganicSkullGeo(0.52, 0.46, 0.92, 0.56, 0.14), 1);
          boneParts.push(
            { geometry: craniumGeo, matrix: tx(0, 0.78, 0.18, -0.14, 0, 0.08, 1.02, 0.94, 1.32) },
            // Upper snout ridge & heavy brow bosses
            { geometry: makeBeveledBoxGeo(0.54, 0.2, 1.05, 0.06), matrix: tx(0, 1.08, 0.58, 0.08, 0, 0.08) },
            { geometry: makeBeveledBoxGeo(0.24, 0.16, 0.44, 0.05), matrix: tx(-0.36, 1.1, 0.12, -0.08, -0.15, 0.18) },
            { geometry: makeBeveledBoxGeo(0.24, 0.16, 0.44, 0.05), matrix: tx(0.36, 1.1, 0.12, -0.08, 0.15, -0.02) },
            // Hinged cracked lower mandible slightly agape
            { geometry: makeBeveledBoxGeo(0.68, 0.22, 1.32, 0.06), matrix: tx(0.05, 0.26, 0.48, 0.22, 0.06, 0.12) }
          );
          // Deep recessed orbital eye sockets + antorbital fenestrae + nasal openings
          cavityParts.push(
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(-0.42, 0.88, 0.16, 0, 0, 0, 0.52, 0.92, 1.05) },
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(0.42, 0.88, 0.16, 0, 0, 0, 0.52, 0.92, 1.05) },
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(-0.36, 0.78, 0.72, 0, 0, 0, 0.45, 0.78, 1.25) },
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(0.36, 0.78, 0.72, 0, 0, 0, 0.45, 0.78, 1.25) },
            { geometry: new THREE.SphereGeometry(0.1, 8, 6), matrix: tx(-0.18, 0.74, 1.22, 0, 0, 0, 0.55, 0.6, 1.0) },
            { geometry: new THREE.SphereGeometry(0.1, 8, 6), matrix: tx(0.18, 0.74, 1.22, 0, 0, 0, 0.55, 0.6, 1.0) }
          );
          // Interlocking curved serrated fangs
          for (let f = -3; f <= 3; f++) {
            const zF = 0.45 + Math.abs(f) * 0.18;
            const len = f === 0 ? 0.28 : 0.2 + (3 - Math.abs(f)) * 0.03;
            boneParts.push({
              geometry: makeCrystalShardGeo(0.052, len, 5),
              matrix: tx(f * 0.095, 0.54, zF, Math.PI - 0.14, 0, 0),
            });
            if (Math.abs(f) <= 2) {
              boneParts.push({
                geometry: makeCrystalShardGeo(0.044, len * 0.78, 5),
                matrix: tx(f * 0.1 + 0.04, 0.4, zF - 0.08, 0.12, 0, 0.1),
              });
            }
          }
          // Trailing dorsal spine vertebrae + loose fallen bone shards
          for (let v = 0; v < 5; v++) {
            boneParts.push({
              geometry: makeBeveledBoxGeo(0.44 - v * 0.05, 0.46 - v * 0.04, 0.32, 0.06),
              matrix: tx(v * 0.1, 0.38 - v * 0.05, -0.52 - v * 0.46, -0.18, 0.14 * v, 0.06),
            });
          }
          boneParts.push({
            geometry: makeTaperedTubeGeo(
              [new THREE.Vector3(-0.78, 0.12, 0.55), new THREE.Vector3(-1.18, 0.22, 0.92), new THREE.Vector3(-1.32, 0.1, 1.28)],
              0.09,
              0.04,
              6,
              6
            ),
          });
        } else if (species === 1) {
          // Species B — Ceratopsian (Triceratops): broad scalloped bony frill shield, twin sweeping brow horns, nose horn & hooked beak
          const craniumGeo = applyTriplanarUVs(makeOrganicSkullGeo(0.56, 0.48, 0.76, 0.46, 0.18), 1);
          boneParts.push(
            { geometry: craniumGeo, matrix: tx(0, 0.74, 0.26, -0.1, 0, -0.08, 1.04, 0.9, 1.26) },
            // Broad flaring bony shield frill
            { geometry: new THREE.CylinderGeometry(1.06, 0.88, 0.18, 12), matrix: tx(0, 1.08, -0.26, Math.PI / 2 - 0.34, 0, -0.08, 1.15, 1.0, 0.92) },
            // Beaked snout
            { geometry: makeCrystalShardGeo(0.24, 0.52, 6), matrix: tx(0, 0.52, 1.28, Math.PI / 2 + 0.32, 0, 0) },
            // Sweeping twin brow horns + nose horn
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(-0.36, 1.04, 0.22), new THREE.Vector3(-0.56, 1.48, 0.78), new THREE.Vector3(-0.62, 1.66, 1.42)],
                0.15,
                0.024,
                9,
                7
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0.36, 1.04, 0.22), new THREE.Vector3(0.56, 1.48, 0.78), new THREE.Vector3(0.62, 1.66, 1.42)],
                0.15,
                0.024,
                9,
                7
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 0.82, 0.96), new THREE.Vector3(0, 1.12, 1.12), new THREE.Vector3(0, 1.32, 1.24)],
                0.11,
                0.022,
                6,
                6
              ),
            }
          );
          // Scalloped marginal epoccipital bosses around frill crest
          for (let b = -3; b <= 3; b++) {
            const ang = (b / 3) * 1.18;
            boneParts.push({
              geometry: makeCrystalShardGeo(0.095, 0.26, 5),
              matrix: tx(Math.sin(ang) * 1.16, 1.14 + Math.cos(ang) * 0.82, -0.52 - Math.cos(ang) * 0.16, -0.35, 0, -ang * 0.85),
            });
          }
          cavityParts.push(
            { geometry: new THREE.SphereGeometry(0.17, 10, 8), matrix: tx(-0.44, 0.82, 0.34, 0, 0, 0, 0.48, 0.88, 0.95) },
            { geometry: new THREE.SphereGeometry(0.17, 10, 8), matrix: tx(0.44, 0.82, 0.34, 0, 0, 0, 0.48, 0.88, 0.95) },
            { geometry: new THREE.SphereGeometry(0.11, 8, 6), matrix: tx(-0.24, 0.68, 0.98, 0, 0, 0, 0.52, 0.68, 1.0) },
            { geometry: new THREE.SphereGeometry(0.11, 8, 6), matrix: tx(0.24, 0.68, 0.98, 0, 0, 0, 0.52, 0.68, 1.0) }
          );
          // Partially buried lower jaw & scattered rib shard
          boneParts.push({
            geometry: makeBeveledBoxGeo(0.68, 0.22, 0.96, 0.06),
            matrix: tx(0, 0.22, 0.58, 0.1, 0, -0.08),
          });
          boneParts.push({
            geometry: makeTaperedTubeGeo(
              [new THREE.Vector3(0.75, 0.14, -0.55), new THREE.Vector3(1.12, 0.28, -0.92), new THREE.Vector3(1.38, 0.1, -1.24)],
              0.085,
              0.04,
              6,
              6
            ),
          });
        } else {
          // Species C — Sauropod (Brachiosaur): high arched nasal crest dome, recessed eye cavities & long arcing neck vertebrae
          const craniumGeo = applyTriplanarUVs(makeOrganicSkullGeo(0.48, 0.56, 0.66, 0.38, 0.1), 1);
          boneParts.push(
            { geometry: craniumGeo, matrix: tx(0, 0.92, 0.42, -0.22, 0, 0.14, 0.96, 1.04, 1.18) },
            // Signature high rounded nasal arch crest
            { geometry: new THREE.TorusGeometry(0.28, 0.095, 7, 14, Math.PI * 1.1), matrix: tx(0, 1.24, 0.54, 0.25, Math.PI / 2, 0.14) },
            { geometry: makeBeveledBoxGeo(0.48, 0.2, 0.88, 0.07), matrix: tx(0.05, 0.44, 0.68, 0.16, 0.04, 0.14) }
          );
          cavityParts.push(
            { geometry: new THREE.SphereGeometry(0.16, 10, 8), matrix: tx(-0.36, 0.98, 0.4, 0, 0, 0, 0.48, 0.88, 0.95) },
            { geometry: new THREE.SphereGeometry(0.16, 10, 8), matrix: tx(0.36, 0.98, 0.4, 0, 0, 0, 0.48, 0.88, 0.95) },
            { geometry: new THREE.SphereGeometry(0.12, 8, 6), matrix: tx(0, 1.22, 0.64, 0, 0, 0, 0.92, 0.72, 0.62) }
          );
          // Tall sweeping arc of ancient neck vertebrae emerging from earth
          for (let v = 0; v < 6; v++) {
            const t = v / 5;
            boneParts.push({
              geometry: makeBeveledBoxGeo(0.46 - t * 0.06, 0.48 - t * 0.04, 0.36, 0.07),
              matrix: tx(Math.sin(t * 1.6) * 0.24, 0.72 - Math.sin(t * Math.PI * 0.5) * 0.46, -0.18 - v * 0.44, -0.26 + t * 0.18, 0.18 * v, 0.12),
            });
          }
        }

        return {
          tintPalette: [0xf4ebd2, 0xe5d6b7, 0xd8c6a6],
          layers: [
            { material: rockMat, parts: rockParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
            { material: accentGroundMat, parts: mossParts, receiveShadow: shadowsEnabled },
            { material: cavityMat, parts: cavityParts },
            { material: boneMat, parts: boneParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
          ],
        };
      };

      for (const sp of [0, 1, 2] as const) {
        const subset = skulls.filter((s) => (s.tintIndex ?? 0) % 3 === sp);
        if (subset.length > 0) {
          instantiateDecorBlueprint(makeMeadowSkullBp(sp), subset, group, disposables, shadowsEnabled);
        }
      }
    } else {
      // Planície Infernal Colossal Charred Volcanic Fossil Skulls (3 distinct ancient species half-buried in basalt ash)
      const makeLavaSkullBp = (species: 0 | 1 | 2): DecorBlueprint => {
        const boneParts: DecorPart[] = [];
        const cavityParts: DecorPart[] = [];
        const rockParts: DecorPart[] = [
          { geometry: makeFracturedRockGeo(1.16, 19 + species * 31, 0.5, 6), matrix: tx(0, 0.0, -0.08, 0, species * 0.6, 0, 1.4, 0.4, 1.72) },
          { geometry: makeFracturedRockGeo(0.54, 43 + species * 23, 0.5, 5), matrix: tx(0.98, 0.0, 0.35, 0, 1.1, 0, 1.2, 0.54, 1.0) },
          { geometry: makeFracturedRockGeo(0.48, 71 + species * 17, 0.5, 5), matrix: tx(-0.92, 0.0, -0.58, 0, 2.2, 0, 1.15, 0.48, 1.05) },
        ];
        if (species === 0) {
          // NW Tyrant Rex Skull
          const craniumGeo = applyTriplanarUVs(makeOrganicSkullGeo(0.54, 0.48, 0.94, 0.58, 0.14), 1);
          boneParts.push(
            { geometry: craniumGeo, matrix: tx(0, 0.8, 0.2, -0.14, 0, 0.06, 1.06, 0.94, 1.34) },
            { geometry: makeBeveledBoxGeo(0.56, 0.2, 1.08, 0.06), matrix: tx(0, 1.1, 0.6, 0.08, 0, 0.06) },
            { geometry: makeBeveledBoxGeo(0.7, 0.22, 1.34, 0.06), matrix: tx(0.05, 0.26, 0.5, 0.22, 0.06, 0.1) }
          );
          cavityParts.push(
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(-0.42, 0.9, 0.18, 0, 0, 0, 0.52, 0.92, 1.05) },
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(0.42, 0.9, 0.18, 0, 0, 0, 0.52, 0.92, 1.05) },
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(-0.36, 0.8, 0.74, 0, 0, 0, 0.45, 0.78, 1.25) },
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(0.36, 0.8, 0.74, 0, 0, 0, 0.45, 0.78, 1.25) }
          );
          for (let f = -3; f <= 3; f++) {
            const zF = 0.46 + Math.abs(f) * 0.18;
            const len = f === 0 ? 0.28 : 0.2 + (3 - Math.abs(f)) * 0.03;
            boneParts.push({
              geometry: makeCrystalShardGeo(0.052, len, 5),
              matrix: tx(f * 0.095, 0.54, zF, Math.PI - 0.14, 0, 0),
            });
          }
          for (let v = 0; v < 5; v++) {
            boneParts.push({
              geometry: makeBeveledBoxGeo(0.44 - v * 0.05, 0.48 - v * 0.04, 0.34, 0.06),
              matrix: tx(v * 0.1, 0.38 - v * 0.05, -0.52 - v * 0.48, -0.18, 0.14 * v, 0.05),
            });
          }
        } else if (species === 1) {
          // NE Horned Obsidian-Beaked Leviathan Skull w/ sweeping horns & arched spine
          const craniumGeo = applyTriplanarUVs(makeOrganicSkullGeo(0.58, 0.5, 0.82, 0.48, 0.18), 1);
          boneParts.push(
            { geometry: craniumGeo, matrix: tx(0, 0.78, 0.26, -0.12, 0, -0.06, 1.08, 0.94, 1.32) },
            { geometry: new THREE.CylinderGeometry(1.08, 0.88, 0.2, 12), matrix: tx(0, 1.12, -0.26, Math.PI / 2 - 0.32, 0, -0.06, 1.18, 1.0, 0.92) },
            { geometry: makeBeveledBoxGeo(0.74, 0.24, 1.05, 0.06), matrix: tx(0, 0.22, 0.58, 0.12, 0, -0.06) },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(-0.38, 1.08, 0.25), new THREE.Vector3(-0.6, 1.56, 0.84), new THREE.Vector3(-0.68, 1.76, 1.48)],
                0.16,
                0.024,
                9,
                7
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0.38, 1.08, 0.25), new THREE.Vector3(0.6, 1.56, 0.84), new THREE.Vector3(0.68, 1.76, 1.48)],
                0.16,
                0.024,
                9,
                7
              ),
            }
          );
          cavityParts.push(
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(-0.45, 0.85, 0.36, 0, 0, 0, 0.48, 0.88, 0.95) },
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(0.45, 0.85, 0.36, 0, 0, 0, 0.48, 0.88, 0.95) }
          );
          for (let v = 0; v < 5; v++) {
            boneParts.push({
              geometry: makeBeveledBoxGeo(0.44 - v * 0.04, 0.46 - v * 0.03, 0.34, 0.06),
              matrix: tx(-v * 0.12, 0.36 - v * 0.04, -0.58 - v * 0.46, -0.15, -0.12 * v, 0),
            });
          }
        } else {
          // SE Wyrm / Dragon Skull w/ flanking rib stubs & horned crown
          const craniumGeo = applyTriplanarUVs(makeOrganicSkullGeo(0.52, 0.48, 0.88, 0.52, 0.15), 1);
          boneParts.push(
            { geometry: craniumGeo, matrix: tx(0, 0.82, 0.32, -0.16, 0, 0.08, 1.05, 0.92, 1.38) },
            { geometry: makeBeveledBoxGeo(0.76, 0.24, 1.18, 0.06), matrix: tx(0.04, 0.24, 0.56, 0.14, 0.04, 0.08) },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(-0.34, 1.12, 0.12), new THREE.Vector3(-0.56, 1.56, -0.34), new THREE.Vector3(-0.72, 1.78, -0.82)],
                0.15,
                0.024,
                8,
                6
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0.34, 1.12, 0.12), new THREE.Vector3(0.56, 1.56, -0.34), new THREE.Vector3(0.72, 1.78, -0.82)],
                0.15,
                0.024,
                8,
                6
              ),
            }
          );
          cavityParts.push(
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(-0.4, 0.88, 0.32, 0, 0, 0, 0.5, 0.88, 1.0) },
            { geometry: new THREE.SphereGeometry(0.18, 10, 8), matrix: tx(0.4, 0.88, 0.32, 0, 0, 0, 0.5, 0.88, 1.0) }
          );
          for (let r = 0; r < 3; r++) {
            const zr = -0.65 - r * 0.62;
            boneParts.push({
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 0.42, zr), new THREE.Vector3(0.68, 0.66, zr - 0.1), new THREE.Vector3(1.12, 0.12, zr - 0.18)],
                0.14,
                0.05,
                8,
                6
              ),
            });
          }
        }
        return {
          tintPalette: [0xdccfba, 0xcab99f, 0xbfa98b],
          layers: [
            { material: rockMat, parts: rockParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
            { material: accentGroundMat, parts: [{ geometry: makeFracturedRockGeo(0.78, 53 + species * 11, 0.22, 5), matrix: tx(-0.32, 0.22, -0.32, 0, 0, 0, 1.15, 0.26, 1.35) }] },
            { material: cavityMat, parts: cavityParts },
            { material: boneMat, parts: boneParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
          ],
        };
      };
      for (const sp of [0, 1, 2] as const) {
        const subset = skulls.filter((s) => (s.tintIndex ?? 0) % 3 === sp);
        if (subset.length > 0) {
          instantiateDecorBlueprint(makeLavaSkullBp(sp), subset, group, disposables, shadowsEnabled);
        }
      }
    }
  }

  // 3 & 4. Medium & Small Active Volcanoes (Lava)
  for (const kind of ['volcano_med', 'volcano_small'] as const) {
    const list = byKind.get(kind);
    if (!list || list.length === 0) continue;
    const isMed = kind === 'volcano_med';
    const rockMat = makeSculptMat(0xffffff, 'volcanic_scoria', 0.88, 0.12, 0.05);
    const lavaMat = makeSculptMat(0xff5a00, 'magma', 0.22, 0.06, 0.03, 0xff4500, 1.9);
    const glassMat = makeSculptMat(0x141118, 'ice_crystal', 0.16, 0.55, 0.02);

    const makeVolcanoBp = (seed: number, h: number, baseR: number, topR: number): DecorBlueprint => ({
      tintPalette: [0x2a1f22, 0x352527, 0x22181a],
      layers: [
        {
          material: rockMat,
          castShadow: shadowsEnabled,
          parts: [{ geometry: makeSculptedVolcanoGeo(baseR, topR, h, seed) }],
        },
        {
          material: lavaMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(topR * 0.82, topR * 0.5, 0.2, 12), 1), matrix: tx(0, h - 0.1, 0) },
            // Flowing molten spill tongue down flank
            {
              geometry: makeTaperedTubeGeo(
                [
                  new THREE.Vector3(0, h - 0.08, topR * 0.72),
                  new THREE.Vector3(0.18, h * 0.55, baseR * 0.55),
                  new THREE.Vector3(0.08, 0.05, baseR * 0.96),
                ],
                topR * 0.28,
                topR * 0.16,
                10,
                6
              ),
            },
          ],
        },
        {
          material: glassMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeCrystalShardGeo(0.24, isMed ? 0.95 : 0.65, 6), matrix: tx(-baseR * 0.6, 0.3, -baseR * 0.35, 0.22, 0.4, -0.25) },
            { geometry: makeCrystalShardGeo(0.2, isMed ? 0.82 : 0.54, 6), matrix: tx(baseR * 0.55, 0.25, baseR * 0.35, -0.18, 1.1, 0.22) },
          ],
        },
      ],
    });

    instantiateDecorVariants(
      [
        makeVolcanoBp(301, isMed ? 3.1 : 1.95, isMed ? 1.48 : 1.08, isMed ? 0.58 : 0.4),
        makeVolcanoBp(419, isMed ? 2.8 : 1.75, isMed ? 1.42 : 1.02, isMed ? 0.54 : 0.38),
      ],
      list,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 5. Volcanic Translucent Glowing Crystal Rock Towers (ID 6 — Torres de Rocha Cristalina)
  const obsidian = byKind.get('obsidian_spire');
  if (obsidian && obsidian.length > 0) {
    const baseRockMat = makeSculptMat(0x221719, 'volcanic_scoria', 0.9, 0.12, 0.045);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xff3b0f,
      emissive: 0xd92600,
      emissiveIntensity: 1.35,
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.9,
    });
    const amberTipMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde047,
      emissive: 0xf97316,
      emissiveIntensity: 2.05,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.94,
    });
    const makeCrystalBp = (seed: number, tallH: number): DecorBlueprint => ({
      layers: [
        {
          material: baseRockMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeFracturedRockGeo(1.05, seed, 0.45, 6), matrix: tx(0, 0.06, 0, 0, 0.2, 0, 1.35, 0.58, 1.35) },
            { geometry: makeFracturedRockGeo(0.68, seed + 19, 0.46, 5), matrix: tx(-0.65, 0.04, 0.38, 0, 1.1, 0, 1.15, 0.5, 1.15) },
            { geometry: makeFracturedRockGeo(0.56, seed + 37, 0.44, 5), matrix: tx(0.62, 0.02, -0.32, 0, -0.7, 0, 1.1, 0.44, 1.05) },
          ],
        },
        {
          material: crystalMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeCrystalShardGeo(0.48, tallH, 6), matrix: tx(0, tallH * 0.48, 0, 0.06, 0.2, -0.05) },
            { geometry: makeCrystalShardGeo(0.34, tallH * 0.72, 6), matrix: tx(-0.54, tallH * 0.33, 0.26, 0.28, 0.8, 0.34) },
            { geometry: makeCrystalShardGeo(0.32, tallH * 0.65, 6), matrix: tx(0.5, tallH * 0.3, -0.24, -0.24, -0.5, -0.32) },
            { geometry: makeCrystalShardGeo(0.25, tallH * 0.48, 5), matrix: tx(0.2, tallH * 0.23, 0.48, 0.36, 0.3, 0.18) },
            { geometry: makeCrystalShardGeo(0.22, tallH * 0.42, 5), matrix: tx(-0.22, tallH * 0.2, -0.44, -0.32, 1.4, -0.2) },
          ],
        },
        {
          material: amberTipMat,
          parts: [
            { geometry: makeCrystalShardGeo(0.2, tallH * 0.36, 6), matrix: tx(0, tallH * 0.86, 0, 0.06, 0.2, -0.05) },
            { geometry: makeCrystalShardGeo(0.14, tallH * 0.26, 5), matrix: tx(-0.62, tallH * 0.6, 0.34, 0.28, 0.8, 0.34) },
          ],
        },
      ],
    });
    instantiateDecorVariants([makeCrystalBp(88, 3.45), makeCrystalBp(137, 3.15)], obsidian, group, disposables, shadowsEnabled);
  }

  // 6. Ancient Desert Obelisks (3 distinct carved monolith variants w/ hieroglyph bands & sand drift)
  const obelisks = byKind.get('obelisk');
  if (obelisks && obelisks.length > 0) {
    const sandMat = makeSculptMat(0xd6b078, 'sandstone_carved', 0.74, 0.05, 0.04);
    const darkSandMat = makeSculptMat(0x9b6e39, 'sandstone_carved', 0.84, 0.04, 0.045);
    const goldMat = makeSculptMat(0xf5b318, 'gold_carved', 0.22, 0.90, 0.02);
    const driftMat = makeSculptMat(0xe2c489, 'sandstone_carved', 0.95, 0.0, 0.02);
    const makeObeliskVariant = (variant: number): DecorBlueprint => {
      const h = variant === 0 ? 3.55 : variant === 1 ? 4.15 : 3.15;
      const topR = variant === 1 ? 0.20 : 0.25;
      const baseR = variant === 1 ? 0.40 : 0.44;
      const shaftParts: DecorPart[] = [
        { geometry: makeBeveledBoxGeo(1.42, 0.34, 1.42, 0.05), matrix: tx(0, 0.17, 0) },
        { geometry: makeBeveledBoxGeo(1.08, 0.32, 1.08, 0.045), matrix: tx(0, 0.48, 0) },
        { geometry: makeBeveledBoxGeo(0.86, 0.16, 0.86, 0.03), matrix: tx(0, 0.70, 0) },
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(topR, baseR, h, 4), 0.9), matrix: tx(0, 0.78 + h * 0.5, 0, 0, Math.PI / 4, 0) },
      ];
      // Carved sunken hieroglyphic frieze panels & corner collar bands on all 4 faces
      const glyphParts: DecorPart[] = [];
      for (let f = 0; f < 4; f++) {
        const ang = (f * Math.PI) / 2;
        const off = baseR * 0.62;
        glyphParts.push({
          geometry: makeBeveledBoxGeo(0.18, h * 0.74, 0.05, 0.01),
          matrix: tx(Math.sin(ang) * off, 0.78 + h * 0.48, Math.cos(ang) * off, 0, ang, 0),
        });
      }
      glyphParts.push({ geometry: makeBeveledBoxGeo(0.96, 0.09, 0.96, 0.02), matrix: tx(0, 0.64, 0) });
      // Golden pyramidion cap & collar ring (variant 2 slightly weathered/tilted remnant)
      const goldParts: DecorPart[] = [
        { geometry: applyTriplanarUVs(new THREE.TorusGeometry(topR * 0.86, 0.045, 6, 4), 1), matrix: tx(0, 0.78 + h - 0.06, 0, Math.PI / 2, 0, Math.PI / 4) },
        { geometry: makeBeveledBoxGeo(0.24, 0.18, 0.24, 0.02), matrix: tx(0, 0.78 + h * 0.62, 0) },
        {
          geometry: applyTriplanarUVs(new THREE.ConeGeometry(topR * 1.12, variant === 2 ? 0.52 : 0.74, 4), 1),
          matrix: tx(variant === 2 ? 0.03 : 0, 0.78 + h + (variant === 2 ? 0.24 : 0.35), 0, 0, Math.PI / 4, variant === 2 ? 0.08 : 0),
        },
      ];
      // Subtle wind-blown sand drift banked at plinth foot
      const driftParts: DecorPart[] = [
        { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.92, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), 0.7), matrix: tx(0.32, 0.0, -0.26, 0, variant * 1.1, 0, 1.15, 0.22, 0.88) },
      ];
      return {
        tintPalette: [0xdcb87c, 0xcba164, 0xe5c894],
        layers: [
          { material: sandMat, castShadow: shadowsEnabled, parts: shaftParts },
          { material: darkSandMat, castShadow: shadowsEnabled, parts: glyphParts },
          { material: goldMat, castShadow: shadowsEnabled, parts: goldParts },
          { material: driftMat, parts: driftParts },
        ],
      };
    };
    instantiateDecorVariants(
      [makeObeliskVariant(0), makeObeliskVariant(1), makeObeliskVariant(2)],
      obelisks,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 7. Ancient Desert Sphinx Guardian Statues (3 subtly varied sculpted monuments)
  const sphinxes = byKind.get('sphinx_statue');
  if (sphinxes && sphinxes.length > 0) {
    const sandMat = makeSculptMat(0xd6b078, 'sandstone_carved', 0.76, 0.04, 0.04);
    const darkSandMat = makeSculptMat(0x9d703b, 'sandstone_carved', 0.84, 0.03, 0.045);
    const goldMat = makeSculptMat(0xf5b318, 'gold_carved', 0.24, 0.88, 0.02);
    const driftMat = makeSculptMat(0xe2c489, 'sandstone_carved', 0.95, 0.0, 0.02);
    const makeSphinxVariant = (variant: number): DecorBlueprint => {
      const hasErosion = variant === 2;
      const bodyParts: DecorPart[] = [
        // Stepped carved monument plinth
        { geometry: makeBeveledBoxGeo(1.78, 0.26, 2.52, 0.04), matrix: tx(0, 0.13, 0) },
        { geometry: makeBeveledBoxGeo(1.52, 0.18, 2.24, 0.035), matrix: tx(0, 0.34, 0) },
        // Anatomical crouching lion ribcage, narrow waist & rounded muscular haunches
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.44, 0.52, 1.38, 12), 0.9), matrix: tx(0, 0.78, -0.22, Math.PI / 2, 0, 0, 1.08, 1.0, 0.84) },
        { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.56, 12, 9), 0.9), matrix: tx(0, 0.78, -0.68, 0, 0, 0, 1.06, 0.84, 0.95) },
        // Broad lion chest & shoulder mantle
        { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.52, 12, 9), 0.9), matrix: tx(0, 0.92, 0.28, 0, 0, 0, 1.12, 0.92, 0.84) },
        // Curled sculpted lion tail hugging the right haunch
        {
          geometry: makeTaperedTubeGeo(
            [
              new THREE.Vector3(0.18, 0.62, -1.04),
              new THREE.Vector3(0.56, 0.54, -0.92),
              new THREE.Vector3(0.62, 0.60, -0.52),
            ],
            0.09,
            0.055,
            8,
            6
          ),
        },
        // Outstretched muscular forelegs & sculpted lion paws with claw knuckles
        { geometry: makeBeveledBoxGeo(0.32, 0.28, 0.98, 0.07), matrix: tx(-0.38, 0.54, 0.72) },
        { geometry: makeBeveledBoxGeo(0.32, 0.28, 0.98, 0.07), matrix: tx(0.38, 0.54, 0.72) },
        { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.20, 8, 6), 1), matrix: tx(-0.38, 0.49, 1.16, 0, 0, 0, 0.96, 0.66, 1.24) },
        { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.20, 8, 6), 1), matrix: tx(0.38, 0.49, 1.16, 0, 0, 0, 0.96, 0.66, 1.24) },
        // Carved sculpted Pharaonic neck & head (brow ridge, cheekbones, chin)
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.34, 0.38, 10), 1), matrix: tx(0, 1.28, 0.32) },
        { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.36, 12, 10), 1), matrix: tx(0, 1.56, 0.36, 0, 0, 0, 0.92, 1.06, 0.98) },
        // Subtle stylized nose bridge & brow ridge
        { geometry: makeBeveledBoxGeo(0.46, 0.09, 0.14, 0.02), matrix: tx(0, 1.66, 0.64) },
        ...(hasErosion ? [] : [{ geometry: makeBeveledBoxGeo(0.11, 0.22, 0.12, 0.02), matrix: tx(0, 1.54, 0.70) }]),
        // Sculpted Nemes headdress crown dome + tapered side lappets draping across chest
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.38, 0.62, 0.66, 8), 0.9), matrix: tx(0, 1.52, 0.18, -0.18, Math.PI / 8, 0, 1.12, 1.0, 0.68) },
        { geometry: makeBeveledBoxGeo(0.26, 0.78, 0.24, 0.045), matrix: tx(-0.36, 1.24, 0.42, 0.08, 0, -0.12) },
        { geometry: makeBeveledBoxGeo(0.26, 0.78, 0.24, 0.045), matrix: tx(0.36, 1.24, 0.42, 0.08, 0, 0.12) },
        // Rear Nemes ponytail
        { geometry: makeBeveledBoxGeo(0.22, 0.54, 0.18, 0.04), matrix: tx(0, 1.12, -0.06, 0.22, 0, 0) },
      ];
      const darkParts: DecorPart[] = [
        // Recessed horizontal Nemes stripes & chin false beard
        { geometry: makeBeveledBoxGeo(0.96, 0.08, 0.34, 0.015), matrix: tx(0, 1.68, 0.26) },
        { geometry: makeBeveledBoxGeo(1.06, 0.08, 0.34, 0.015), matrix: tx(0, 1.46, 0.22) },
        { geometry: makeBeveledBoxGeo(0.14, 0.34, 0.14, 0.02), matrix: tx(0, 1.24, 0.62, 0.16, 0, 0) },
        // Hind tucked claws
        { geometry: makeBeveledBoxGeo(0.24, 0.18, 0.42, 0.04), matrix: tx(-0.48, 0.5, -0.58) },
        { geometry: makeBeveledBoxGeo(0.24, 0.18, 0.42, 0.04), matrix: tx(0.48, 0.5, -0.58) },
      ];
      const goldParts: DecorPart[] = [
        // Royal golden Usekh chest collar
        { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.40, 0.075, 6, 14, Math.PI), 1), matrix: tx(0, 1.16, 0.46, Math.PI / 2 - 0.3, 0, 0) },
        // Golden headband & royal Uraeus cobra crest
        { geometry: makeBeveledBoxGeo(0.68, 0.08, 0.12, 0.015), matrix: tx(0, 1.78, 0.56) },
        { geometry: makeCrystalShardGeo(0.085, 0.30, 5), matrix: tx(0, 1.98, 0.62, 0.25, 0, 0) },
        ...(variant === 1
          ? [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), 1), matrix: tx(0, 2.24, 0.56, Math.PI / 2, 0, 0) }]
          : []),
      ];
      const driftParts: DecorPart[] = [
        { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.85, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), 0.7), matrix: tx(variant === 0 ? -0.42 : 0.44, 0.0, -0.35, 0, variant * 0.9, 0, 1.35, 0.22, 1.1) },
      ];
      return {
        tintPalette: [0xdcb87c, 0xcfa468, 0xc4955c],
        layers: [
          { material: sandMat, castShadow: shadowsEnabled, parts: bodyParts },
          { material: darkSandMat, castShadow: shadowsEnabled, parts: darkParts },
          { material: goldMat, castShadow: shadowsEnabled, parts: goldParts },
          { material: driftMat, parts: driftParts },
        ],
      };
    };
    instantiateDecorVariants(
      [makeSphinxVariant(0), makeSphinxVariant(1), makeSphinxVariant(2)],
      sphinxes,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 8. Factory Articulated Industrial Assembly Robot Arms (Multi-axis yellow arms w/ chrome pistons & pincers)
  const robots = byKind.get('factory_robot');
  if (robots && robots.length > 0) {
    const paintMat = makeSculptMat(0xffffff, 'riveted_iron', 0.34, 0.56, 0.03);
    const steelMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.42, 0.84, 0.03);
    const chromeMat = makeSculptMat(0xe2e8f0, 'riveted_iron', 0.22, 0.92, 0.01);
    const sparkMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2 });
    instantiateDecorBlueprint(
      {
        tintPalette: [0xf59e0b, 0xf97316, 0xeab308],
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.92, 1.04, 0.3, 12), 1), matrix: tx(0, 0.15, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.64, 0.52, 12), 1), matrix: tx(0, 0.56, 0) },
              // Shoulder & elbow rotary drum servos
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 10), 1), matrix: tx(0, 0.92, 0, 0, 0, Math.PI / 2) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 10), 1), matrix: tx(0, 2.38, 0.46, 0, 0, Math.PI / 2) },
              // Wrist head & twin gripping claws
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 10), 1), matrix: tx(0, 1.72, 1.24, 0.3, 0, 0) },
              { geometry: makeBeveledBoxGeo(0.09, 0.42, 0.18, 0.02), matrix: tx(-0.16, 1.42, 1.38, 0.35, 0, 0.14) },
              { geometry: makeBeveledBoxGeo(0.09, 0.42, 0.18, 0.02), matrix: tx(0.16, 1.42, 1.38, 0.35, 0, -0.14) },
            ],
          },
          {
            material: paintMat,
            castShadow: shadowsEnabled,
            parts: [
              // Heavy shoulder boom angled upward
              { geometry: makeBeveledBoxGeo(0.42, 1.56, 0.42, 0.05), matrix: tx(0, 1.62, 0.24, 0.32, 0, 0) },
              // Forearm boom reaching forward
              { geometry: makeBeveledBoxGeo(0.32, 1.26, 0.32, 0.04), matrix: tx(0, 2.02, 0.88, 1.15, 0, 0) },
            ],
          },
          {
            material: chromeMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.075, 0.075, 0.96, 8), 1), matrix: tx(-0.24, 1.45, -0.04, 0.32, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.075, 0.075, 0.96, 8), 1), matrix: tx(0.24, 1.45, -0.04, 0.32, 0, 0) },
            ],
          },
          {
            material: sparkMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.12, 8, 6), matrix: tx(0, 1.22, 1.48) },
              { geometry: makeBeveledBoxGeo(0.26, 0.1, 0.14, 0.02), matrix: tx(0, 2.48, 0.46) },
            ],
          },
        ],
      },
      robots,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 9. Factory Heavy Hydraulic Press Towers
  const presses = byKind.get('hydraulic_press');
  if (presses && presses.length > 0) {
    const steelMat = makeSculptMat(0x334155, 'riveted_iron', 0.4, 0.78, 0.04);
    const hazardMat = makeSculptMat(0xeab308, 'riveted_iron', 0.44, 0.42, 0.02);
    const forgeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.75, roughness: 0.25 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.38, 3.1, 1.18, 0.04), matrix: tx(-0.78, 1.65, 0) },
              { geometry: makeBeveledBoxGeo(0.38, 3.1, 1.18, 0.04), matrix: tx(0.78, 1.65, 0) },
              { geometry: makeBeveledBoxGeo(2.08, 0.62, 1.28, 0.05), matrix: tx(0, 3.35, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 1.1, 12), 1), matrix: tx(0, 2.48, 0) },
            ],
          },
          {
            material: hazardMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(2.04, 0.36, 1.32, 0.04), matrix: tx(0, 0.18, 0) },
              { geometry: makeBeveledBoxGeo(1.12, 0.28, 0.92, 0.04), matrix: tx(0, 1.85, 0) },
            ],
          },
          {
            material: forgeMat,
            parts: [{ geometry: makeBeveledBoxGeo(0.92, 0.34, 0.72, 0.03), matrix: tx(0, 0.52, 0) }],
          },
        ],
      },
      presses,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10. Factory Logistics Stacked Crate & Shipping Container Banks
  const crates = byKind.get('crate_stack');
  if (crates && crates.length > 0) {
    const crateMat = makeSculptMat(0xffffff, 'wood_crate', 0.72, 0.15, 0.04);
    const frameMat = makeSculptMat(0x334155, 'riveted_iron', 0.44, 0.72, 0.03);
    instantiateDecorBlueprint(
      {
        tintPalette: [0xd97706, 0x2563eb, 0x475569, 0xdc2626],
        layers: [
          {
            material: crateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.12, 0.98, 1.12, 0.04), matrix: tx(-0.34, 0.49, 0.12) },
              { geometry: makeBeveledBoxGeo(0.96, 0.92, 0.96, 0.04), matrix: tx(0.56, 0.46, -0.18, 0, 0.18, 0) },
              { geometry: makeBeveledBoxGeo(0.88, 0.86, 0.88, 0.04), matrix: tx(-0.18, 1.38, 0.04, 0, -0.22, 0) },
            ],
          },
          {
            material: frameMat,
            parts: [{ geometry: makeBeveledBoxGeo(2.08, 0.1, 1.48, 0.02), matrix: tx(0.08, 0.05, 0) }],
          },
        ],
      },
      crates,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10B. Setor de Produção — Automated Conveyor Assembly Line Banks w/ Crates & Rollers
  const conveyors = byKind.get('conveyor_line');
  if (conveyors && conveyors.length > 0) {
    const steelMat = makeSculptMat(0x283548, 'riveted_iron', 0.42, 0.82, 0.03);
    const hazardMat = makeSculptMat(0xf59e0b, 'riveted_iron', 0.44, 0.36, 0.02);
    const beltMat = makeSculptMat(0x0f172a, 'dark_slate', 0.78, 0.18, 0.02);
    const cyanLedMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 2.0 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(3.2, 0.28, 1.44, 0.03), matrix: tx(0, 0.76, 0) },
              { geometry: makeBeveledBoxGeo(0.24, 0.72, 1.24, 0.02), matrix: tx(-1.3, 0.36, 0) },
              { geometry: makeBeveledBoxGeo(0.24, 0.72, 1.24, 0.02), matrix: tx(0, 0.36, 0) },
              { geometry: makeBeveledBoxGeo(0.24, 0.72, 1.24, 0.02), matrix: tx(1.3, 0.36, 0) },
              // Overhead scanner arch
              { geometry: makeBeveledBoxGeo(0.24, 1.25, 0.2, 0.02), matrix: tx(0.15, 1.45, -0.68) },
              { geometry: makeBeveledBoxGeo(0.24, 1.25, 0.2, 0.02), matrix: tx(0.15, 1.45, 0.68) },
              { geometry: makeBeveledBoxGeo(0.36, 0.24, 1.58, 0.02), matrix: tx(0.15, 2.06, 0) },
            ],
          },
          {
            material: beltMat,
            parts: [{ geometry: makeBeveledBoxGeo(3.04, 0.08, 1.12, 0.02), matrix: tx(0, 0.92, 0) }],
          },
          {
            material: hazardMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(3.24, 0.14, 0.12, 0.02), matrix: tx(0, 0.94, 0.64) },
              { geometry: makeBeveledBoxGeo(3.24, 0.14, 0.12, 0.02), matrix: tx(0, 0.94, -0.64) },
              { geometry: makeBeveledBoxGeo(0.56, 0.52, 0.56, 0.04), matrix: tx(-0.85, 1.22, 0) },
              { geometry: makeBeveledBoxGeo(0.52, 0.48, 0.52, 0.04), matrix: tx(0.85, 1.2, 0.08, 0, 0.2, 0) },
            ],
          },
          {
            material: cyanLedMat,
            parts: [{ geometry: makeBeveledBoxGeo(0.18, 0.08, 1.1, 0.01), matrix: tx(0.15, 1.92, 0) }],
          },
        ],
      },
      conveyors,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10C. Setor de Energia — Towering Cyan Cylindrical Energy Reactors
  const reactors = byKind.get('energy_reactor');
  if (reactors && reactors.length > 0) {
    const steelMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.36, 0.84, 0.03);
    const chromeMat = makeSculptMat(0x94a3b8, 'riveted_iron', 0.24, 0.9, 0.02);
    const coreGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.35,
      roughness: 0.14,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      roughness: 0.08,
      metalness: 0.14,
      transparent: true,
      opacity: 0.32,
      clearcoat: 0.9,
      depthWrite: false,
    });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.52, 1.66, 0.42, 12), 1), matrix: tx(0, 0.21, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.42, 1.48, 0.38, 12), 1), matrix: tx(0, 3.65, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.75, 1.05, 0.44, 12), 1), matrix: tx(0, 4.02, 0) },
              // 4 vertical armor ribs around the glass containment core
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(-1.28, 1.98, 0) },
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(1.28, 1.98, 0) },
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(0, 1.98, -1.28) },
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(0, 1.98, 1.28) },
            ],
          },
          {
            material: chromeMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.36, 0.08, 8, 20), 1), matrix: tx(0, 0.95, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.36, 0.08, 8, 20), 1), matrix: tx(0, 2.02, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.36, 0.08, 8, 20), 1), matrix: tx(0, 3.08, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: coreGlowMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.76, 0.76, 3.15, 16), 1), matrix: tx(0, 1.98, 0) },
              { geometry: new THREE.SphereGeometry(0.45, 12, 8), matrix: tx(0, 4.35, 0) },
            ],
          },
          {
            material: glassMat,
            renderOrder: 3,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.18, 1.18, 3.12, 18), 1), matrix: tx(0, 1.98, 0) }],
          },
        ],
      },
      reactors,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10D. Setor de Energia — High-Voltage Orange/Copper Power Coils
  const coils = byKind.get('power_coil');
  if (coils && coils.length > 0) {
    const steelMat = makeSculptMat(0x283548, 'riveted_iron', 0.42, 0.82, 0.03);
    const copperMat = makeSculptMat(0xea580c, 'gold_carved', 0.28, 0.88, 0.02);
    const arcMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.2 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.48, 0.34, 1.48, 0.05), matrix: tx(0, 0.17, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.32, 0.42, 2.15, 12), 1), matrix: tx(0, 1.35, 0) },
            ],
          },
          {
            material: copperMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.58, 0.12, 8, 18), 1), matrix: tx(0, 0.78, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.52, 0.11, 8, 18), 1), matrix: tx(0, 1.24, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.46, 0.1, 8, 18), 1), matrix: tx(0, 1.7, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.54, 0.14, 8, 18), 1), matrix: tx(0, 2.48, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: arcMat,
            parts: [{ geometry: new THREE.SphereGeometry(0.28, 10, 8), matrix: tx(0, 2.68, 0) }],
          },
        ],
      },
      coils,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10E. Setor de Reciclagem — Emerald-Green Translucent Recycling Cylinders & Rotary Shredder
  const recVats = byKind.get('recycling_vat');
  if (recVats && recVats.length > 0) {
    const steelMat = makeSculptMat(0x28352f, 'riveted_iron', 0.42, 0.78, 0.03);
    const hazardMat = makeSculptMat(0xeab308, 'riveted_iron', 0.44, 0.4, 0.02);
    const greenCoreMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 1.8,
      roughness: 0.18,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x86efac,
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.02, 1.12, 0.34, 12), 1), matrix: tx(0, 0.17, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.98, 1.02, 0.32, 12), 1), matrix: tx(0, 2.68, 0) },
              { geometry: makeBeveledBoxGeo(0.2, 2.28, 0.2, 0.02), matrix: tx(-0.88, 1.45, 0) },
              { geometry: makeBeveledBoxGeo(0.2, 2.28, 0.2, 0.02), matrix: tx(0.88, 1.45, 0) },
            ],
          },
          {
            material: hazardMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.98, 0.06, 6, 16), 1), matrix: tx(0, 0.4, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.94, 0.06, 6, 16), 1), matrix: tx(0, 2.48, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: greenCoreMat,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.64, 0.64, 2.08, 14), 1), matrix: tx(0, 1.42, 0) }],
          },
          {
            material: glassMat,
            renderOrder: 3,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.82, 0.82, 2.12, 16), 1), matrix: tx(0, 1.42, 0) }],
          },
        ],
      },
      recVats,
      group,
      disposables,
      shadowsEnabled
    );
  }

  const shredders = byKind.get('recycling_shredder');
  if (shredders && shredders.length > 0) {
    const steelMat = makeSculptMat(0x334155, 'riveted_iron', 0.42, 0.8, 0.03);
    const hazardMat = makeSculptMat(0x22c55e, 'riveted_iron', 0.4, 0.45, 0.02);
    const bladeMat = makeSculptMat(0x94a3b8, 'riveted_iron', 0.25, 0.92, 0.02);
    const greenGlowMat = new THREE.MeshStandardMaterial({ color: 0xbef264, emissive: 0x4ade80, emissiveIntensity: 1.9 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(2.6, 0.92, 1.65, 0.05), matrix: tx(0, 0.46, 0) },
              { geometry: makeBeveledBoxGeo(2.2, 0.68, 1.42, 0.04), matrix: tx(0, 1.24, 0) },
            ],
          },
          {
            material: hazardMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.95, 0.72, 0.95, 0.04), matrix: tx(1.38, 0.36, 0) },
              { geometry: makeBeveledBoxGeo(2.48, 0.14, 1.7, 0.02), matrix: tx(0, 0.88, 0) },
            ],
          },
          {
            material: bladeMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 1.15, 10), 1), matrix: tx(-0.35, 1.56, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 1.15, 10), 1), matrix: tx(0.35, 1.56, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: greenGlowMat,
            parts: [{ geometry: makeBeveledBoxGeo(0.84, 0.32, 0.12, 0.02), matrix: tx(0, 0.56, 0.86) }],
          },
        ],
      },
      shredders,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10F. Sala de Controle — Curved Multi-Monitor Cyber Command Consoles
  const consoles = byKind.get('control_console');
  if (consoles && consoles.length > 0) {
    const steelMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.38, 0.82, 0.03);
    const deskMat = makeSculptMat(0x334155, 'dark_slate', 0.48, 0.55, 0.02);
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.0,
      roughness: 0.12,
    });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.7 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(2.85, 0.86, 1.15, 0.05), matrix: tx(0, 0.43, 0) },
              { geometry: makeBeveledBoxGeo(0.95, 0.78, 0.85, 0.04), matrix: tx(-1.12, 0.39, 0.28, 0, 0.38, 0) },
              { geometry: makeBeveledBoxGeo(0.95, 0.78, 0.85, 0.04), matrix: tx(1.12, 0.39, 0.28, 0, -0.38, 0) },
              // Monitor back bezels
              { geometry: makeBeveledBoxGeo(1.38, 0.96, 0.14, 0.03), matrix: tx(0, 1.48, -0.26, 0.1, 0, 0) },
              { geometry: makeBeveledBoxGeo(1.06, 0.84, 0.12, 0.03), matrix: tx(-1.26, 1.42, 0.04, 0.1, 0.42, 0) },
              { geometry: makeBeveledBoxGeo(1.06, 0.84, 0.12, 0.03), matrix: tx(1.26, 1.42, 0.04, 0.1, -0.42, 0) },
            ],
          },
          {
            material: deskMat,
            parts: [{ geometry: makeBeveledBoxGeo(2.96, 0.1, 1.24, 0.02), matrix: tx(0, 0.88, 0.05) }],
          },
          {
            material: screenMat,
            parts: [
              { geometry: makeBeveledBoxGeo(1.22, 0.78, 0.06, 0.01), matrix: tx(0, 1.48, -0.18, 0.1, 0, 0) },
              { geometry: makeBeveledBoxGeo(0.92, 0.68, 0.06, 0.01), matrix: tx(-1.22, 1.42, 0.11, 0.1, 0.42, 0) },
              { geometry: makeBeveledBoxGeo(0.92, 0.68, 0.06, 0.01), matrix: tx(1.22, 1.42, 0.11, 0.1, -0.42, 0) },
              { geometry: makeBeveledBoxGeo(0.86, 0.05, 0.34, 0.01), matrix: tx(0, 0.94, 0.32) },
            ],
          },
          {
            material: accentMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.32, 0.06, 0.24, 0.01), matrix: tx(-0.76, 0.94, 0.34) },
              { geometry: makeBeveledBoxGeo(0.32, 0.06, 0.24, 0.01), matrix: tx(0.76, 0.94, 0.34) },
            ],
          },
        ],
      },
      consoles,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10G. Laboratório de Protótipos — Towering Purple Containment Capsule w/ Humanoid Mecha Prototype!
  const capsules = byKind.get('prototype_capsule');
  if (capsules && capsules.length > 0) {
    const steelMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.36, 0.86, 0.03);
    const mechArmorMat = makeSculptMat(0x6d28d9, 'imperial_alloy', 0.28, 0.68, 0.02);
    const mechTrimMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.28, 0.84, 0.02);
    const violetGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xa855f7,
      emissiveIntensity: 2.35,
      roughness: 0.14,
    });
    const redVisorMat = new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      emissive: 0xef4444,
      emissiveIntensity: 2.5,
    });
    const glassChamberMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8b4fe,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.3,
      clearcoat: 0.9,
      depthWrite: false,
    });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              // Heavy stepped pedestal & top dome cap
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.72, 1.92, 0.44, 14), 1), matrix: tx(0, 0.22, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.48, 1.62, 0.34, 14), 1), matrix: tx(0, 0.6, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.52, 1.56, 0.42, 14), 1), matrix: tx(0, 3.85, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.92, 1.24, 0.48, 12), 1), matrix: tx(0, 4.28, 0) },
              // 4 reinforced external structural stanchions
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(-1.42, 2.2, 0) },
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(1.42, 2.2, 0) },
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(0, 2.2, -1.42) },
              { geometry: makeBeveledBoxGeo(0.24, 3.2, 0.24, 0.03), matrix: tx(0, 2.2, 1.42) },
            ],
          },
          {
            material: mechArmorMat,
            castShadow: shadowsEnabled,
            parts: [
              // Suspended Mecha Prototype Inside Capsule: Torso, Shoulders, Head, Arms, Legs!
              { geometry: makeBeveledBoxGeo(0.92, 0.96, 0.62, 0.06), matrix: tx(0, 2.22, 0) },
              { geometry: makeBeveledBoxGeo(0.46, 0.46, 0.46, 0.05), matrix: tx(-0.68, 2.48, 0) },
              { geometry: makeBeveledBoxGeo(0.46, 0.46, 0.46, 0.05), matrix: tx(0.68, 2.48, 0) },
              { geometry: makeBeveledBoxGeo(0.44, 0.42, 0.44, 0.05), matrix: tx(0, 2.94, 0.02) },
              { geometry: makeBeveledBoxGeo(0.28, 0.72, 0.28, 0.04), matrix: tx(-0.74, 1.94, 0.08, -0.25, 0, 0.14) },
              { geometry: makeBeveledBoxGeo(0.28, 0.72, 0.28, 0.04), matrix: tx(0.74, 1.94, 0.08, -0.25, 0, -0.14) },
              { geometry: makeBeveledBoxGeo(0.32, 0.78, 0.34, 0.04), matrix: tx(-0.26, 1.38, 0) },
              { geometry: makeBeveledBoxGeo(0.32, 0.78, 0.34, 0.04), matrix: tx(0.26, 1.38, 0) },
            ],
          },
          {
            material: mechTrimMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.38, 0.26, 0.1, 0.02), matrix: tx(0, 2.24, 0.32) },
              { geometry: makeBeveledBoxGeo(0.24, 0.14, 0.08, 0.01), matrix: tx(-0.68, 2.68, 0.18) },
              { geometry: makeBeveledBoxGeo(0.24, 0.14, 0.08, 0.01), matrix: tx(0.68, 2.68, 0.18) },
            ],
          },
          {
            material: violetGlowMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.44, 0.08, 8, 24), 1), matrix: tx(0, 0.82, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.44, 0.08, 8, 24), 1), matrix: tx(0, 3.62, 0, Math.PI / 2, 0, 0) },
              { geometry: new THREE.CylinderGeometry(0.68, 0.82, 0.16, 16), matrix: tx(0, 0.84, 0) },
            ],
          },
          {
            material: redVisorMat,
            parts: [{ geometry: makeBeveledBoxGeo(0.32, 0.1, 0.08, 0.01), matrix: tx(0, 2.94, 0.24) }],
          },
          {
            material: glassChamberMat,
            renderOrder: 3,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.28, 1.28, 2.86, 20), 1), matrix: tx(0, 2.22, 0) }],
          },
        ],
      },
      capsules,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10H. Laboratório de Protótipos — High-Tech Diagnostic Lab Workbenches
  const labBenches = byKind.get('lab_workbench');
  if (labBenches && labBenches.length > 0) {
    const steelMat = makeSculptMat(0x283548, 'riveted_iron', 0.4, 0.8, 0.03);
    const monitorMat = new THREE.MeshStandardMaterial({ color: 0xf5d0fe, emissive: 0xc084fc, emissiveIntensity: 1.9 });
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.9 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(2.3, 0.88, 1.08, 0.04), matrix: tx(0, 0.44, 0) },
              { geometry: makeBeveledBoxGeo(1.02, 0.72, 0.14, 0.02), matrix: tx(-0.48, 1.32, -0.3) },
              { geometry: makeBeveledBoxGeo(0.92, 0.66, 0.14, 0.02), matrix: tx(0.56, 1.29, -0.26, 0, -0.28, 0) },
            ],
          },
          {
            material: monitorMat,
            parts: [{ geometry: makeBeveledBoxGeo(0.88, 0.56, 0.06, 0.01), matrix: tx(-0.48, 1.32, -0.22) }],
          },
          {
            material: cyanMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.78, 0.52, 0.06, 0.01), matrix: tx(0.54, 1.29, -0.18, 0, -0.28, 0) },
              { geometry: new THREE.CylinderGeometry(0.16, 0.18, 0.44, 10), matrix: tx(0.05, 1.12, 0.18) },
            ],
          },
        ],
      },
      labBenches,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10I. Depósito de Peças & Armazém — Heavy Multi-Tier Industrial Parts Racks
  const racks = byKind.get('parts_rack');
  if (racks && racks.length > 0) {
    const rackSteelMat = makeSculptMat(0x283548, 'riveted_iron', 0.42, 0.82, 0.03);
    const binMat = makeSculptMat(0xffffff, 'wood_crate', 0.64, 0.2, 0.03);
    instantiateDecorBlueprint(
      {
        tintPalette: [0xf59e0b, 0xf97316, 0x3b82f6],
        layers: [
          {
            material: rackSteelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.18, 2.55, 0.18, 0.02), matrix: tx(-1.35, 1.28, -0.58) },
              { geometry: makeBeveledBoxGeo(0.18, 2.55, 0.18, 0.02), matrix: tx(1.35, 1.28, -0.58) },
              { geometry: makeBeveledBoxGeo(0.18, 2.55, 0.18, 0.02), matrix: tx(-1.35, 1.28, 0.58) },
              { geometry: makeBeveledBoxGeo(0.18, 2.55, 0.18, 0.02), matrix: tx(1.35, 1.28, 0.58) },
              { geometry: makeBeveledBoxGeo(2.88, 0.12, 1.28, 0.02), matrix: tx(0, 0.16, 0) },
              { geometry: makeBeveledBoxGeo(2.88, 0.12, 1.28, 0.02), matrix: tx(0, 1.24, 0) },
              { geometry: makeBeveledBoxGeo(2.88, 0.12, 1.28, 0.02), matrix: tx(0, 2.32, 0) },
            ],
          },
          {
            material: binMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.06, 0.78, 0.96, 0.03), matrix: tx(-0.65, 0.62, 0) },
              { geometry: makeBeveledBoxGeo(1.06, 0.78, 0.96, 0.03), matrix: tx(0.65, 0.62, 0) },
              { geometry: makeBeveledBoxGeo(0.96, 0.76, 0.92, 0.03), matrix: tx(-0.62, 1.68, 0) },
              { geometry: makeBeveledBoxGeo(0.96, 0.76, 0.92, 0.03), matrix: tx(0.62, 1.68, 0) },
            ],
          },
        ],
      },
      racks,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10J. Armazém Automatizado — Autonomous Ground Vehicle (AGV) Cargo Loader
  const agvs = byKind.get('agv_loader');
  if (agvs && agvs.length > 0) {
    const bodyMat = makeSculptMat(0xf59e0b, 'imperial_alloy', 0.34, 0.52, 0.03);
    const steelMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.48, 0.76, 0.02);
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 2.0 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: bodyMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(2.2, 0.42, 1.38, 0.05), matrix: tx(0, 0.38, 0) },
              { geometry: makeBeveledBoxGeo(0.55, 0.56, 1.18, 0.04), matrix: tx(0.74, 0.78, 0) },
            ],
          },
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.18, 0.78, 1.06, 0.04), matrix: tx(-0.34, 0.98, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), 1), matrix: tx(-0.75, 0.22, 0.68, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), 1), matrix: tx(-0.75, 0.22, -0.68, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), 1), matrix: tx(0.75, 0.22, 0.68, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), 1), matrix: tx(0.75, 0.22, -0.68, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: cyanMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.08, 0.18, 0.92, 0.01), matrix: tx(1.08, 0.42, 0) },
              { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(0.74, 1.18, 0) },
            ],
          },
        ],
      },
      agvs,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 10K. Terminais I, II, III — Sequenced Diagnostic Pedestal Terminals with I / II / III Light Bars
  const terminals = byKind.get('control_terminal');
  if (terminals && terminals.length > 0) {
    const steelMat = makeSculptMat(0x283548, 'riveted_iron', 0.36, 0.84, 0.03);
    const violetCoreMat = new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xa855f7,
      emissiveIntensity: 2.25,
      roughness: 0.14,
    });
    const cyanRingMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.0,
    });
    const makeTerminalBp = (romanCount: number): DecorBlueprint => {
      const romanParts: DecorPart[] = [];
      const spacing = 0.26;
      const startX = -((romanCount - 1) * spacing) * 0.5;
      for (let r = 0; r < romanCount; r++) {
        romanParts.push({
          geometry: makeBeveledBoxGeo(0.12, 0.58, 0.08, 0.01),
          matrix: tx(startX + r * spacing, 1.56, 0.56),
        });
      }
      return {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.18, 1.32, 0.34, 12), 1), matrix: tx(0, 0.17, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.92, 1.05, 0.42, 12), 1), matrix: tx(0, 0.54, 0) },
              { geometry: makeBeveledBoxGeo(1.06, 0.92, 0.52, 0.04), matrix: tx(0, 1.48, 0.28) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.66, 0.72, 0.22, 12), 1), matrix: tx(0, 2.38, -0.05) },
            ],
          },
          {
            material: violetCoreMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.08, 0.08, 8, 20), 1), matrix: tx(0, 0.38, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.46, 0.46, 1.48, 14), 1), matrix: tx(0, 1.52, -0.06) },
            ],
          },
          {
            material: cyanRingMat,
            parts: [
              ...romanParts,
              { geometry: new THREE.SphereGeometry(0.24, 10, 8), matrix: tx(0, 2.66, -0.05) },
            ],
          },
        ],
      };
    };
    for (let idx = 0; idx < 3; idx++) {
      const subset = terminals.filter((t) => (t.tintIndex ?? 0) === idx);
      if (subset.length > 0) {
        instantiateDecorBlueprint(makeTerminalBp(idx + 1), subset, group, disposables, shadowsEnabled);
      }
    }
  }

  // 11. Toxic Lab Aligned Bio-Mutagen Containment Vat Chambers (Translucent Armored Glass + Bio-Specimen Core)
  const vats = byKind.get('bio_vat_unit');
  if (vats && vats.length > 0) {
    const steelMat = makeSculptMat(0x28352f, 'riveted_iron', 0.42, 0.76, 0.03);
    const hazardMat = makeSculptMat(0xeab308, 'riveted_iron', 0.44, 0.4, 0.02);
    const bronzeMat = makeSculptMat(0xb45309, 'riveted_iron', 0.34, 0.78, 0.02);
    const fluidCoreMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 1.55,
      roughness: 0.16,
      transparent: true,
      opacity: 0.78,
    });
    const bubbleSpecMat = new THREE.MeshStandardMaterial({
      color: 0xecfccb,
      emissive: 0x84cc16,
      emissiveIntensity: 2.3,
      roughness: 0.12,
    });
    const glassSleeveMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9f99d,
      roughness: 0.08,
      metalness: 0.12,
      transmission: 0.0,
      transparent: true,
      opacity: 0.28,
      clearcoat: 0.85,
      depthWrite: false,
    });

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              // Octagonal pedestal sump & bolted top cap assembly
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.96, 1.06, 0.36, 8), 1), matrix: tx(0, 0.18, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.94, 0.98, 0.32, 8), 1), matrix: tx(0, 2.58, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.44, 0.56, 0.26, 8), 1), matrix: tx(0, 2.86, 0) },
              // 4 external tie-rods & mid-height clamping collar
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.075, 0.075, 2.16, 6), 1), matrix: tx(-0.82, 1.4, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.075, 0.075, 2.16, 6), 1), matrix: tx(0.82, 1.4, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.075, 0.075, 2.16, 6), 1), matrix: tx(0, 1.4, 0.82) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.075, 0.075, 2.16, 6), 1), matrix: tx(0, 1.4, -0.82) },
              // Front monitoring console box
              { geometry: makeBeveledBoxGeo(0.56, 0.62, 0.34, 0.03), matrix: tx(0, 0.45, 0.94) },
            ],
          },
          {
            material: hazardMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.96, 0.06, 6, 8), 1), matrix: tx(0, 0.37, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.86, 0.05, 6, 8), 1), matrix: tx(0, 2.42, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: bronzeMat,
            castShadow: shadowsEnabled,
            parts: [
              // Top curved feeder elbow & pressure gauge valve
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 8), 1), matrix: tx(0.28, 2.98, 0, 0, 0, Math.PI / 2) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.16, 0.04, 6, 10), 1), matrix: tx(0.62, 2.98, 0, 0, Math.PI / 2, 0) },
            ],
          },
          {
            material: fluidCoreMat,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.62, 0.62, 1.98, 14), 1), matrix: tx(0, 1.38, 0) }],
          },
          {
            material: bubbleSpecMat,
            parts: [
              // Suspended internal bio-specimen & rising glowing chemical bubbles + console meter bar
              { geometry: new THREE.DodecahedronGeometry(0.26, 0), matrix: tx(0, 1.32, 0, 0.3, 0.6, 0) },
              { geometry: new THREE.SphereGeometry(0.15, 8, 6), matrix: tx(0.22, 1.88, 0.16) },
              { geometry: new THREE.SphereGeometry(0.13, 8, 6), matrix: tx(-0.2, 0.92, -0.14) },
              { geometry: new THREE.BoxGeometry(0.36, 0.14, 0.06), matrix: tx(0, 0.62, 1.1) },
            ],
          },
          {
            material: glassSleeveMat,
            renderOrder: 3,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.76, 0.76, 2.08, 16), 1), matrix: tx(0, 1.38, 0) }],
          },
        ],
      },
      vats,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 12. Glacial Bastion Watchtowers — 3 Distinct Medieval Pointed-Roof & Spire Silhouettes
  const turrets = byKind.get('ice_turret');
  if (turrets && turrets.length > 0) {
    const slateMat = makeSculptMat(0x283e5c, 'dark_slate', 0.72, 0.12, 0.035);
    const iceMat = makeSculptMat(0x5fa8f0, 'ice_crystal', 0.22, 0.14, 0.03);
    const roofSlateMat = makeSculptMat(0x1d2d4a, 'dark_slate', 0.62, 0.16, 0.03);
    const snowMat = makeSculptMat(0xf0f9ff, 'snow_drift', 0.56, 0.02, 0.02);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.7, roughness: 0.14 });
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.85, roughness: 0.2 });
    const bannerMat = makeSculptMat(0x1d4ed8, 'fabric_tatter', 0.62, 0.08, 0.02);

    const turretVariants: DecorBlueprint[] = [
      // Variant 0: Heavy Corner Keep Watchtower w/ cantilevered gallery & steep conical snow-laden slate roof
      {
        layers: [
          {
            material: slateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.98, 1.18, 0.64, 8), 1), matrix: tx(0, 0.32, 0) },
              { geometry: makeBeveledBoxGeo(0.32, 2.3, 0.32, 0.03), matrix: tx(0.78, 1.48, 0.78) },
              { geometry: makeBeveledBoxGeo(0.32, 2.3, 0.32, 0.03), matrix: tx(-0.78, 1.48, 0.78) },
              { geometry: makeBeveledBoxGeo(0.32, 2.3, 0.32, 0.03), matrix: tx(0.78, 1.48, -0.78) },
              { geometry: makeBeveledBoxGeo(0.32, 2.3, 0.32, 0.03), matrix: tx(-0.78, 1.48, -0.78) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.16, 0.94, 0.44, 8), 1), matrix: tx(0, 2.74, 0) },
            ],
          },
          {
            material: iceMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.86, 0.96, 2.15, 8), 1), matrix: tx(0, 1.65, 0) },
              { geometry: makeBeveledBoxGeo(0.46, 0.45, 0.46, 0.03), matrix: tx(0, 3.16, 0.96) },
              { geometry: makeBeveledBoxGeo(0.46, 0.45, 0.46, 0.03), matrix: tx(0, 3.16, -0.96) },
              { geometry: makeBeveledBoxGeo(0.46, 0.45, 0.46, 0.03), matrix: tx(0.96, 3.16, 0) },
              { geometry: makeBeveledBoxGeo(0.46, 0.45, 0.46, 0.03), matrix: tx(-0.96, 3.16, 0) },
            ],
          },
          {
            material: roofSlateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(1.24, 1.82, 8), 1), matrix: tx(0, 3.85, 0) },
            ],
          },
          {
            material: snowMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.06, 0.12, 6, 8), 1), matrix: tx(0, 2.98, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.96, 1.05, 8), 1), matrix: tx(0, 4.24, 0) },
            ],
          },
          {
            material: lanternMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.22, 0.56, 0.14, 0.02), matrix: tx(0, 1.82, 0.90) },
              { geometry: makeBeveledBoxGeo(0.22, 0.56, 0.14, 0.02), matrix: tx(0, 1.82, -0.90) },
              { geometry: makeBeveledBoxGeo(0.14, 0.56, 0.22, 0.02), matrix: tx(0.90, 1.82, 0) },
              { geometry: makeBeveledBoxGeo(0.14, 0.56, 0.22, 0.02), matrix: tx(-0.90, 1.82, 0) },
            ],
          },
          {
            material: coreMat,
            parts: [{ geometry: makeCrystalShardGeo(0.32, 1.18, 6), matrix: tx(0, 5.15, 0) }],
          },
        ],
      },
      // Variant 1: Tall Slender Spire Turret w/ hexagonal frost shaft, steep pyramid slate spire & twin banners
      {
        layers: [
          {
            material: slateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.9, 1.12, 0.72, 6), 1), matrix: tx(0, 0.36, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.06, 0.86, 0.36, 6), 1), matrix: tx(0, 3.1, 0) },
            ],
          },
          {
            material: iceMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.76, 0.86, 2.38, 6), 1), matrix: tx(0, 1.86, 0) },
            ],
          },
          {
            material: roofSlateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(1.12, 2.25, 6), 1), matrix: tx(0, 4.38, 0) },
            ],
          },
          {
            material: snowMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.98, 0.11, 6, 6), 1), matrix: tx(0, 3.28, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.84, 1.35, 6), 1), matrix: tx(0, 4.82, 0) },
            ],
          },
          {
            material: bannerMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.46, 0.92, 0.08, 0.02), matrix: tx(0, 2.25, 0.84) },
              { geometry: makeBeveledBoxGeo(0.46, 0.92, 0.08, 0.02), matrix: tx(0, 2.25, -0.84) },
            ],
          },
          {
            material: coreMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.28, 1.15, 6), matrix: tx(0, 5.82, 0) },
              { geometry: makeBeveledBoxGeo(0.18, 0.66, 0.12, 0.02), matrix: tx(0.78, 1.48, 0) },
              { geometry: makeBeveledBoxGeo(0.18, 0.66, 0.12, 0.02), matrix: tx(-0.78, 1.48, 0) },
            ],
          },
        ],
      },
      // Variant 2: Broad Crenellated Guard Bastion w/ jutting ice crystal buttresses & dome lantern
      {
        layers: [
          {
            material: slateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.96, 0.56, 1.96, 0.06), matrix: tx(0, 0.28, 0) },
              { geometry: makeBeveledBoxGeo(2.08, 0.28, 2.08, 0.04), matrix: tx(0, 2.65, 0) },
            ],
          },
          {
            material: iceMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.68, 2.05, 1.68, 0.06), matrix: tx(0, 1.56, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.78, 0.95, 0.72, 8), 1), matrix: tx(0, 3.16, 0) },
            ],
          },
          {
            material: snowMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.46, 0.44, 0.46, 0.04), matrix: tx(0.84, 3.0, 0.84) },
              { geometry: makeBeveledBoxGeo(0.46, 0.44, 0.46, 0.04), matrix: tx(-0.84, 3.0, 0.84) },
              { geometry: makeBeveledBoxGeo(0.46, 0.44, 0.46, 0.04), matrix: tx(0.84, 3.0, -0.84) },
              { geometry: makeBeveledBoxGeo(0.46, 0.44, 0.46, 0.04), matrix: tx(-0.84, 3.0, -0.84) },
            ],
          },
          {
            material: lanternMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.28, 0.62, 0.14, 0.02), matrix: tx(0, 1.65, 0.86) },
              { geometry: makeBeveledBoxGeo(0.28, 0.62, 0.14, 0.02), matrix: tx(0, 1.65, -0.86) },
              { geometry: makeBeveledBoxGeo(0.14, 0.62, 0.28, 0.02), matrix: tx(0.86, 1.65, 0) },
              { geometry: makeBeveledBoxGeo(0.14, 0.62, 0.28, 0.02), matrix: tx(-0.86, 1.65, 0) },
            ],
          },
          {
            material: coreMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.46, 1.68, 6), matrix: tx(0, 4.18, 0) },
              { geometry: makeCrystalShardGeo(0.22, 0.92, 5), matrix: tx(0.94, 0.68, 0.94, 0.35, 0, -0.35) },
              { geometry: makeCrystalShardGeo(0.22, 0.92, 5), matrix: tx(-0.94, 0.68, -0.94, -0.35, 0, 0.35) },
            ],
          },
        ],
      },
    ];

    instantiateDecorVariants(turretVariants, turrets, group, disposables, shadowsEnabled);
  }

  // 13. Gothic Cemetery Gargoyle Guardian Statues (Crouched winged stone guardians on tiered plinths)
  const gargoyles = byKind.get('gargoyle_statue');
  if (gargoyles && gargoyles.length > 0) {
    const stoneMat = makeSculptMat(0x4b5563, 'dark_slate', 0.78, 0.12, 0.04);
    const darkPlinthMat = makeSculptMat(0x28303d, 'dark_slate', 0.84, 0.08, 0.04);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf0abfc, emissive: 0xa855f7, emissiveIntensity: 1.8 });
    const buildStoneWing = (side: -1 | 1, span = 0.96, height = 0.68): THREE.BufferGeometry => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(side * span * 0.34, height * 0.52, side * span * 0.72, height * 0.96);
      s.lineTo(side * span * 1.12, height * 0.48);
      s.quadraticCurveTo(side * span * 0.88, height * 0.12, side * span * 0.90, -height * 0.30);
      s.quadraticCurveTo(side * span * 0.64, -height * 0.02, side * span * 0.56, -height * 0.42);
      s.quadraticCurveTo(side * span * 0.32, -height * 0.06, side * span * 0.22, -height * 0.34);
      s.lineTo(0, -height * 0.14);
      s.closePath();
      const g = applyTriplanarUVs(new THREE.ExtrudeGeometry(s, { depth: 0.065, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), 1.2);
      g.translate(0, 0, -0.032);
      return g;
    };
    const leftWing = buildStoneWing(-1);
    const rightWing = buildStoneWing(1);

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: darkPlinthMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.08, 0.24, 1.08, 0.04), matrix: tx(0, 0.12, 0) },
              { geometry: makeBeveledBoxGeo(0.84, 0.76, 0.84, 0.05), matrix: tx(0, 0.62, 0) },
              { geometry: makeBeveledBoxGeo(0.98, 0.16, 0.98, 0.03), matrix: tx(0, 1.04, 0) },
            ],
          },
          {
            material: stoneMat,
            castShadow: shadowsEnabled,
            parts: [
              // Crouched monster torso & haunches gripping top slab
              { geometry: makeBeveledBoxGeo(0.54, 0.58, 0.48, 0.06), matrix: tx(0, 1.38, 0.02, 0.34, 0, 0) },
              { geometry: makeBeveledBoxGeo(0.22, 0.36, 0.28, 0.04), matrix: tx(-0.24, 1.24, -0.14, -0.35, 0, 0) },
              { geometry: makeBeveledBoxGeo(0.22, 0.36, 0.28, 0.04), matrix: tx(0.24, 1.24, -0.14, -0.35, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.11, 0.48, 6), 1), matrix: tx(-0.22, 1.32, 0.26, -0.18, 0, 0.1) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.11, 0.48, 6), 1), matrix: tx(0.22, 1.32, 0.26, -0.18, 0, -0.1) },
              // Horned skull & curled demonic crest horns
              { geometry: applyTriplanarUVs(makeOrganicSkullGeo(0.24, 0.24, 0.32, 0.2, 0.1), 1), matrix: tx(0, 1.78, 0.24) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.075, 0.34, 5), 1), matrix: tx(-0.16, 1.98, 0.16, -0.35, 0, 0.45) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.075, 0.34, 5), 1), matrix: tx(0.16, 1.98, 0.16, -0.35, 0, -0.45) },
              // Swept gothic bat-like stone wings
              { geometry: leftWing, matrix: tx(-0.22, 1.62, -0.12, 0.12, -0.38, 0.22) },
              { geometry: rightWing, matrix: tx(0.22, 1.62, -0.12, 0.12, 0.38, -0.22) },
            ],
          },
          {
            material: eyeMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.045, 6, 4), matrix: tx(-0.1, 1.82, 0.48) },
              { geometry: new THREE.SphereGeometry(0.045, 6, 4), matrix: tx(0.1, 1.82, 0.48) },
            ],
          },
        ],
      },
      gargoyles,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 14. Candy Park Monumental 3-Tier Cake Fountain Hub (ID 4 — ZERO emissive glow!)
  const cakeHubs = byKind.get('candy_cake_hub');
  if (cakeHubs && cakeHubs.length > 0) {
    const basinRimMat = makeSculptMat(0xfff1f2, 'candy_sugar', 0.32, 0.04, 0.015);
    const poolWaterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.86,
    });
    const spongeMat = makeSculptMat(0xfde68a, 'candy_sugar', 0.56, 0.02, 0.025);
    const chocoFillingMat = makeSculptMat(0x6b3a1e, 'candy_sugar', 0.44, 0.04, 0.02);
    const frostingMat = makeSculptMat(0xfff5f7, 'candy_sugar', 0.26, 0.04, 0.015);
    const strawberryMat = makeSculptMat(0xf472b6, 'candy_sugar', 0.24, 0.04, 0.015);
    const cherryRedMat = makeSculptMat(0xe11d48, 'candy_sugar', 0.14, 0.08, 0.01);
    const goldMintMat = makeSculptMat(0x34d399, 'candy_sugar', 0.28, 0.04, 0.015);

    const dripParts: DecorPart[] = [];
    const rosetteParts: DecorPart[] = [];
    const waferCurlParts: DecorPart[] = [];
    const berryTrimParts: DecorPart[] = [];
    const candleStickParts: DecorPart[] = [];

    // Sculpted scalloped frosting drips & piping rosettes ringing all 3 cake tiers
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const dLen = 0.24 + (k % 3) * 0.12;
      dripParts.push({
        geometry: applyTriplanarUVs(new THREE.CapsuleGeometry(0.085, dLen, 4, 6), 1),
        matrix: tx(Math.cos(a) * 1.48, 1.15 - dLen * 0.45, Math.sin(a) * 1.48),
      });
      if (k % 2 === 0) {
        rosetteParts.push({
          geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.11, 0), 1),
          matrix: tx(Math.cos(a) * 1.42, 1.32, Math.sin(a) * 1.42),
        });
      }
    }
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.15;
      const dLen = 0.2 + (k % 2) * 0.11;
      dripParts.push({
        geometry: applyTriplanarUVs(new THREE.CapsuleGeometry(0.072, dLen, 4, 6), 1),
        matrix: tx(Math.cos(a) * 1.07, 2.02 - dLen * 0.42, Math.sin(a) * 1.07),
      });
      berryTrimParts.push({
        geometry: new THREE.SphereGeometry(0.11, 8, 6),
        matrix: tx(Math.cos(a) * 0.98, 2.16, Math.sin(a) * 0.98),
      });
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const dLen = 0.16 + (k % 2) * 0.08;
      dripParts.push({
        geometry: applyTriplanarUVs(new THREE.CapsuleGeometry(0.06, dLen, 4, 6), 1),
        matrix: tx(Math.cos(a) * 0.67, 2.8 - dLen * 0.4, Math.sin(a) * 0.67),
      });
      waferCurlParts.push({
        geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 6), 1),
        matrix: tx(Math.cos(a) * 0.56, 3.04, Math.sin(a) * 0.56, 0.25, a, 0.35),
      });
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.25;
      candleStickParts.push({
        geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.052, 0.055, 0.52, 8), 1),
        matrix: tx(Math.cos(a) * 0.36, 3.12, Math.sin(a) * 0.36),
      });
      berryTrimParts.push({
        geometry: new THREE.OctahedronGeometry(0.095, 0),
        matrix: tx(Math.cos(a) * 0.36, 3.45, Math.sin(a) * 0.36),
      });
    }
    // 4 sculpted water spout arcs curving into the fountain basin
    const waterSpoutParts: DecorPart[] = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      waterSpoutParts.push({
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(ca * 1.44, 0.92, sa * 1.44),
            new THREE.Vector3(ca * 1.72, 1.18, sa * 1.72),
            new THREE.Vector3(ca * 1.98, 0.72, sa * 1.98),
            new THREE.Vector3(ca * 2.1, 0.22, sa * 2.1),
          ],
          0.065,
          0.04,
          10,
          6
        ),
      });
    }

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: basinRimMat,
            castShadow: shadowsEnabled,
            parts: [
              // Ornate circular cake fountain plinth & scalloped rim
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(2.38, 2.55, 0.32, 22), 1), matrix: tx(0, 0.16, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(2.32, 0.16, 8, 24), 1), matrix: tx(0, 0.34, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.52, 1.62, 0.22, 18), 1), matrix: tx(0, 0.38, 0) },
            ],
          },
          {
            material: poolWaterMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(2.22, 2.22, 0.08, 22), 1), matrix: tx(0, 0.28, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.88, 0.032, 6, 22), 1), matrix: tx(0, 0.33, 0, Math.PI / 2, 0, 0) },
              ...waterSpoutParts,
            ],
          },
          {
            material: spongeMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.44, 1.48, 0.82, 20), 1), matrix: tx(0, 0.86, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.64, 0.67, 0.72, 18), 1), matrix: tx(0, 2.48, 0) },
            ],
          },
          {
            material: chocoFillingMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.46, 1.46, 0.12, 20), 1), matrix: tx(0, 0.84, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.06, 1.06, 0.1, 18), 1), matrix: tx(0, 1.68, 0) },
              ...waferCurlParts,
            ],
          },
          {
            material: strawberryMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.04, 1.08, 0.8, 18), 1), matrix: tx(0, 1.7, 0) },
              ...candleStickParts,
            ],
          },
          {
            material: frostingMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.48, 1.46, 0.18, 20), 1), matrix: tx(0, 1.24, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.44, 0.13, 8, 22), 1), matrix: tx(0, 1.26, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.08, 1.06, 0.16, 18), 1), matrix: tx(0, 2.08, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.04, 0.11, 8, 20), 1), matrix: tx(0, 2.08, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.68, 0.66, 0.14, 16), 1), matrix: tx(0, 2.86, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.64, 0.09, 8, 18), 1), matrix: tx(0, 2.86, 0, Math.PI / 2, 0, 0) },
              ...dripParts,
              ...rosetteParts,
            ],
          },
          {
            material: cherryRedMat,
            castShadow: shadowsEnabled,
            parts: [
              // Crown Giant Strawberry & Glossy Cherries
              { geometry: new THREE.ConeGeometry(0.28, 0.56, 10), matrix: tx(0, 3.24, 0, Math.PI, 0, 0) },
              { geometry: new THREE.SphereGeometry(0.24, 12, 10), matrix: tx(0, 3.12, 0) },
              ...berryTrimParts,
            ],
          },
          {
            material: goldMintMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeSculptedLeafGeo(0.42, 0.22, 0.2, 0.16, 4, 5), matrix: tx(0.14, 3.44, 0.12, -0.3, 0.4, 0) },
              { geometry: makeSculptedLeafGeo(0.42, 0.22, 0.2, -0.16, 4, 5), matrix: tx(-0.14, 3.44, -0.1, -0.3, -2.5, 0) },
            ],
          },
        ],
      },
      cakeHubs,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 15. Infernal Plain Central Volcanic Altar Hub (ID 4 — Praça Central / Altar Vulcânico)
  const lavaHubs = byKind.get('lava_altar_hub');
  if (lavaHubs && lavaHubs.length > 0) {
    const stoneMat = makeSculptMat(0x524542, 'rock_stratified', 0.86, 0.08, 0.04);
    const darkBasaltMat = makeSculptMat(0x231a1c, 'volcanic_scoria', 0.9, 0.1, 0.045);
    const lavaGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff6210,
      emissive: 0xff4000,
      emissiveIntensity: 2.05,
      roughness: 0.18,
    });
    const flameCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 2.35,
      roughness: 0.12,
    });

    const torchStoneParts: DecorPart[] = [];
    const torchFlameParts: DecorPart[] = [];
    const conduitGlowParts: DecorPart[] = [];
    // Monumental stepped circular-octagonal outer sanctuary plinth + 4 cardinal magma rune channels
    const stepStoneParts: DecorPart[] = [
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(4.45, 4.78, 0.12, 16), 1), matrix: tx(0, 0.06, 0) },
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(3.25, 3.55, 0.16, 12), 1), matrix: tx(0, 0.14, 0) },
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.75, 1.98, 0.44, 8), 1), matrix: tx(0, 0.36, 0) },
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.36, 1.56, 0.48, 8), 1), matrix: tx(0, 0.8, 0) },
      { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.22, 0.18, 8, 12), 1), matrix: tx(0, 1.12, 0, Math.PI / 2, 0, 0) },
    ];
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2;
      conduitGlowParts.push({
        geometry: new THREE.BoxGeometry(0.24, 0.06, 3.1),
        matrix: tx(Math.sin(ang) * 3.1, 0.13, Math.cos(ang) * 3.1, 0, ang, 0),
      });
    }

    // 8 Perimeter Carved Volcanic Brazier Obelisks angled cleanly outside N/S/E/W bridges
    const torchAngles = [0.61, 1.01, 2.13, 2.53, 3.75, 4.15, 5.27, 5.67];
    for (const ang of torchAngles) {
      const px = Math.cos(ang) * 5.25;
      const pz = Math.sin(ang) * 5.25;
      torchStoneParts.push(
        { geometry: makeFracturedRockGeo(0.64, Math.round(ang * 100), 0.52, 5), matrix: tx(px, 0.12, pz, 0, ang, 0, 1.15, 0.55, 1.15) },
        { geometry: makeBeveledBoxGeo(0.76, 0.24, 0.76, 0.04), matrix: tx(px, 0.28, pz, 0, ang, 0) },
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.26, 0.34, 1.24, 6), 1), matrix: tx(px, 0.98, pz, 0, ang, 0) },
        { geometry: makeBeveledBoxGeo(0.72, 0.22, 0.72, 0.04), matrix: tx(px, 1.66, pz, 0, ang, 0) }
      );
      torchFlameParts.push(
        { geometry: makeCrystalShardGeo(0.24, 0.88, 6), matrix: tx(px, 2.14, pz) }
      );
    }

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: stoneMat,
            castShadow: shadowsEnabled,
            receiveShadow: shadowsEnabled,
            parts: stepStoneParts,
          },
          {
            material: darkBasaltMat,
            castShadow: shadowsEnabled,
            parts: torchStoneParts,
          },
          {
            material: lavaGlowMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.06, 0.9, 0.18, 12), 1), matrix: tx(0, 1.08, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(4.42, 0.09, 6, 24), 1), matrix: tx(0, 0.12, 0, Math.PI / 2, 0, 0) },
              ...conduitGlowParts,
            ],
          },
          {
            material: flameCoreMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.42, 1.85, 6), matrix: tx(0, 1.82, 0) },
              { geometry: makeCrystalShardGeo(0.26, 1.15, 5), matrix: tx(-0.34, 1.48, 0.2, 0.24, 0.4, 0.26) },
              { geometry: makeCrystalShardGeo(0.24, 1.08, 5), matrix: tx(0.32, 1.44, -0.22, -0.22, -0.5, -0.25) },
              ...torchFlameParts,
            ],
          },
        ],
      },
      lavaHubs,
      group,
      disposables,
      shadowsEnabled
    );

    // Warm magma hearth PointLight illuminating central Altar steps & surrounding rocks
    for (const hub of lavaHubs) {
      const altarLight = new THREE.PointLight(0xff6b1a, 2.85, 16, 1.8);
      altarLight.position.set(hub.x, 2.6, hub.z);
      group.add(altarLight);
    }
  }

  // 16. Infernal Plain Glowing NW Lava Waterfall (cascading down stepped basalt cliff into magma bay)
  const lavaFalls = byKind.get('lava_waterfall');
  if (lavaFalls && lavaFalls.length > 0) {
    const cliffMat = makeSculptMat(0x23191b, 'volcanic_scoria', 0.92, 0.1, 0.05);
    const fallMat = makeSculptMat(0xff5a00, 'magma', 0.2, 0.06, 0.02, 0xff4500, 2.05);
    const crestMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 2.35,
      roughness: 0.14,
    });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: cliffMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeFracturedRockGeo(1.85, 201, 0.68, 6), matrix: tx(-1.75, 1.9, -0.5, 0, 0.4, 0, 1.32, 2.15, 1.2) },
              { geometry: makeFracturedRockGeo(1.8, 211, 0.68, 6), matrix: tx(1.75, 1.95, -0.5, 0, -0.5, 0, 1.32, 2.2, 1.2) },
              { geometry: makeFracturedRockGeo(1.6, 223, 0.6, 6), matrix: tx(0, 2.2, -1.15, 0, 0.1, 0, 2.1, 1.95, 1.05) },
            ],
          },
          {
            material: fallMat,
            parts: [
              { geometry: makeBeveledBoxGeo(2.35, 3.85, 0.56, 0.14), matrix: tx(0, 1.95, 0.44, 0.2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(2.1, 2.3, 0.14, 16), 1), matrix: tx(0, 0.06, 1.75) },
            ],
          },
          {
            material: crestMat,
            parts: [
              { geometry: makeBeveledBoxGeo(1.22, 3.65, 0.36, 0.08), matrix: tx(0, 1.98, 0.58, 0.2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.25, 1.32, 0.16, 14), 1), matrix: tx(0, 0.1, 1.75) },
            ],
          },
        ],
      },
      lavaFalls,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 17. Infernal Plain Bubbling Lava Pools (ID 7 — Poças de Lava)
  const lavaPools = byKind.get('lava_pool');
  if (lavaPools && lavaPools.length > 0) {
    const rimRockMat = makeSculptMat(0x271c1e, 'volcanic_scoria', 0.9, 0.12, 0.04);
    const poolLavaMat = makeSculptMat(0xff5a00, 'magma', 0.22, 0.06, 0.02, 0xff4500, 1.85);
    const corePoolMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 2.15,
      roughness: 0.14,
    });
    const rimParts: DecorPart[] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      rimParts.push({
        geometry: makeFracturedRockGeo(0.55 + (k % 3) * 0.12, 310 + k * 13, 0.52, 5),
        matrix: tx(Math.cos(a) * 1.95, 0.06, Math.sin(a) * 1.45, 0, a, 0, 1.15, 0.58, 1.1),
      });
    }
    instantiateDecorBlueprint(
      {
        layers: [
          { material: rimRockMat, castShadow: shadowsEnabled, parts: rimParts },
          {
            material: poolLavaMat,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.75, 1.85, 0.09, 16), 1), matrix: tx(0, 0.045, 0, 0, 0, 0, 1.08, 1, 0.82) }],
          },
          {
            material: corePoolMat,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.95, 1.05, 0.11, 12), 1), matrix: tx(0, 0.055, 0, 0, 0, 0, 1.08, 1, 0.82) }],
          },
        ],
      },
      lavaPools,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 18. Infernal Plain Volcanic Cliffs & Crag Ridges (ID 9 — Paredões e Rochas)
  const lavaCliffs = byKind.get('lava_cliff');
  if (lavaCliffs && lavaCliffs.length > 0) {
    const cliffRockMat = makeSculptMat(0xffffff, 'volcanic_scoria', 0.9, 0.1, 0.05);
    const emberSeamMat = makeSculptMat(0xff5a00, 'magma', 0.3, 0.04, 0.02, 0xff4500, 1.65);
    const makeCliffBp = (seed: number): DecorBlueprint => ({
      tintPalette: [0x2b2022, 0x362628, 0x22181a],
      layers: [
        {
          material: cliffRockMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeFracturedRockGeo(1.45, seed, 0.72, 6), matrix: tx(0, 1.25, 0, 0, 0.2, 0, 1.65, 1.85, 1.15) },
            { geometry: makeFracturedRockGeo(1.18, seed + 17, 0.68, 6), matrix: tx(-1.35, 0.85, 0.2, 0, 0.9, 0, 1.25, 1.4, 1.05) },
            { geometry: makeFracturedRockGeo(1.12, seed + 31, 0.66, 6), matrix: tx(1.32, 0.75, -0.15, 0, -0.7, 0, 1.2, 1.32, 1.05) },
          ],
        },
        {
          material: emberSeamMat,
          parts: [
            { geometry: makeBeveledBoxGeo(1.9, 0.14, 1.05, 0.02), matrix: tx(0, 0.55, 0.25, 0.08, 0.2, 0) },
          ],
        },
      ],
    });
    instantiateDecorVariants([makeCliffBp(503), makeCliffBp(547)], lavaCliffs, group, disposables, shadowsEnabled);
  }

  // 19. Monumental Central Estação de Purificação Hub (Setor 05 at 84, 52)
  const purifHubs = byKind.get('purification_station_hub');
  if (purifHubs && purifHubs.length > 0) {
    const steelMat = makeSculptMat(0x28352f, 'riveted_iron', 0.42, 0.76, 0.03);
    const bronzeMat = makeSculptMat(0xb45309, 'riveted_iron', 0.32, 0.8, 0.02);
    const hazardMat = makeSculptMat(0xeab308, 'riveted_iron', 0.42, 0.38, 0.02);
    const oozeMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 1.65,
      roughness: 0.16,
      transparent: true,
      opacity: 0.8,
    });
    const coreGlowMat = new THREE.MeshStandardMaterial({
      color: 0xecfccb,
      emissive: 0x84cc16,
      emissiveIntensity: 2.35,
      roughness: 0.12,
    });
    const chamberGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9f99d,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.28,
      clearcoat: 0.9,
      depthWrite: false,
    });

    const pipeIntakeParts: DecorPart[] = [];
    const pillarParts: DecorPart[] = [];
    const hazardCornerParts: DecorPart[] = [];
    const consoleGlowParts: DecorPart[] = [];
    for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      const px = Math.cos(ang) * 4.85;
      const pz = Math.sin(ang) * 4.85;
      pillarParts.push(
        { geometry: makeBeveledBoxGeo(0.84, 1.38, 0.84, 0.05), matrix: tx(px, 0.69, pz) },
        { geometry: makeBeveledBoxGeo(1.02, 0.24, 1.02, 0.03), matrix: tx(px, 0.12, pz) }
      );
      hazardCornerParts.push(
        { geometry: makeBeveledBoxGeo(0.88, 0.14, 0.88, 0.02), matrix: tx(px, 1.44, pz) }
      );
      consoleGlowParts.push(
        { geometry: new THREE.SphereGeometry(0.18, 8, 6), matrix: tx(px, 1.66, pz) }
      );
      // Heavy diagonal intake conduit ducts linking perimeter canals into central reactor drum
      pipeIntakeParts.push(
        {
          geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.28, 3.65, 12), 1),
          matrix: tx(Math.cos(ang) * 3.15, 0.62, Math.sin(ang) * 3.15, 0, -ang + Math.PI / 2, Math.PI / 2),
        },
        {
          geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), 1),
          matrix: tx(Math.cos(ang) * 2.1, 0.62, Math.sin(ang) * 2.1, 0, -ang + Math.PI / 2, Math.PI / 2),
        }
      );
    }

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.96, 2.15, 0.42, 8), 1), matrix: tx(0, 0.21, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.56, 1.72, 0.46, 8), 1), matrix: tx(0, 0.64, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.42, 1.52, 0.32, 8), 1), matrix: tx(0, 2.34, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.75, 0.96, 0.42, 8), 1), matrix: tx(0, 2.68, 0) },
              // 4 external reactor support struts around glass tank
              ...([0, 1, 2, 3].map((k) => {
                const a = (k * Math.PI) / 2 + Math.PI / 4;
                return {
                  geometry: makeBeveledBoxGeo(0.24, 1.56, 0.24, 0.02),
                  matrix: tx(Math.cos(a) * 1.28, 1.56, Math.sin(a) * 1.28, 0, a, 0),
                };
              })),
              ...pillarParts,
            ],
          },
          {
            material: bronzeMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.26, 0.14, 8, 16), 1), matrix: tx(0, 0.92, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.26, 0.14, 8, 16), 1), matrix: tx(0, 2.12, 0, Math.PI / 2, 0, 0) },
              ...pipeIntakeParts,
            ],
          },
          {
            material: hazardMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.88, 0.08, 6, 8), 1), matrix: tx(0, 0.42, 0, Math.PI / 2, 0, 0) },
              ...hazardCornerParts,
            ],
          },
          {
            material: oozeMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.06, 1.06, 1.38, 16), 1), matrix: tx(0, 1.52, 0) },
            ],
          },
          {
            material: coreGlowMat,
            parts: [
              { geometry: new THREE.OctahedronGeometry(0.46, 1), matrix: tx(0, 3.12, 0) },
              { geometry: new THREE.SphereGeometry(0.22, 10, 8), matrix: tx(0.22, 1.32, 0.18) },
              { geometry: new THREE.SphereGeometry(0.16, 8, 6), matrix: tx(-0.24, 1.72, -0.14) },
              ...consoleGlowParts,
            ],
          },
          {
            material: chamberGlassMat,
            renderOrder: 3,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.22, 1.22, 1.46, 16), 1), matrix: tx(0, 1.54, 0) },
            ],
          },
        ],
      },
      purifHubs,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 20. Connected Multi-Part 3D Toxic Pipelines (`toxic_pipe_run`: 0=Sight-Glass Feeder, 1=90-deg Elbow, 2=T-Junction Canal Drop)
  const toxicPipes = byKind.get('toxic_pipe_run');
  if (toxicPipes && toxicPipes.length > 0) {
    const cradleMat = makeSculptMat(0x28352f, 'dark_slate', 0.72, 0.25, 0.03);
    const flangeMat = makeSculptMat(0xb45309, 'riveted_iron', 0.32, 0.8, 0.02);
    const hazardPipeMat = makeSculptMat(0xeab308, 'riveted_iron', 0.42, 0.42, 0.02);
    const greenPipeMat = makeSculptMat(0x4d7c0f, 'toxic_ooze', 0.28, 0.38, 0.02, 0x4ade80, 0.65);
    const innerLiquidMat = new THREE.MeshStandardMaterial({
      color: 0xbef264,
      emissive: 0x84cc16,
      emissiveIntensity: 2.0,
      roughness: 0.14,
    });
    const sightGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9f99d,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });

    const straightList = toxicPipes.filter((p) => (p.tintIndex ?? 0) === 0);
    const elbowList = toxicPipes.filter((p) => (p.tintIndex ?? 0) === 1);
    const junctionList = toxicPipes.filter((p) => (p.tintIndex ?? 0) === 2);

    if (straightList.length > 0) {
      instantiateDecorBlueprint(
        {
          layers: [
            {
              material: cradleMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: makeBeveledBoxGeo(0.58, 0.58, 1.24, 0.03), matrix: tx(-2.2, 0.29, 0) },
                { geometry: makeBeveledBoxGeo(0.58, 0.58, 1.24, 0.03), matrix: tx(2.2, 0.29, 0) },
              ],
            },
            {
              material: greenPipeMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 2.25, 12), 1), matrix: tx(-2.1, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 2.25, 12), 1), matrix: tx(2.1, 0.84, 0, 0, 0, Math.PI / 2) },
              ],
            },
            {
              material: innerLiquidMat,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 2.05, 12), 1), matrix: tx(0, 0.84, 0, 0, 0, Math.PI / 2) },
              ],
            },
            {
              material: sightGlassMat,
              renderOrder: 3,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.41, 0.41, 2.0, 14), 1), matrix: tx(0, 0.84, 0, 0, 0, Math.PI / 2) },
              ],
            },
            {
              material: flangeMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 12), 1), matrix: tx(-2.2, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.52, 0.52, 0.22, 12), 1), matrix: tx(-0.98, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.52, 0.52, 0.22, 12), 1), matrix: tx(0.98, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 12), 1), matrix: tx(2.2, 0.84, 0, 0, 0, Math.PI / 2) },
                // Overhead bronze hand-wheel shutoff valve
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 6), 1), matrix: tx(-1.6, 1.32, 0) },
                { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.24, 0.05, 6, 12), 1), matrix: tx(-1.6, 1.54, 0, Math.PI / 2, 0, 0) },
              ],
            },
            {
              material: hazardPipeMat,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.45, 0.45, 0.26, 12), 1), matrix: tx(0, 0.84, 0, 0, 0, Math.PI / 2) },
              ],
            },
          ],
        },
        straightList,
        group,
        disposables,
        shadowsEnabled
      );
    }

    if (elbowList.length > 0) {
      instantiateDecorBlueprint(
        {
          layers: [
            {
              material: cradleMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: makeBeveledBoxGeo(1.1, 0.58, 1.1, 0.03), matrix: tx(0, 0.29, 0) },
                { geometry: makeBeveledBoxGeo(0.58, 0.58, 1.18, 0.03), matrix: tx(1.9, 0.29, 0) },
                { geometry: makeBeveledBoxGeo(1.18, 0.58, 0.58, 0.03), matrix: tx(0, 0.29, 1.9) },
              ],
            },
            {
              material: greenPipeMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 2.8, 12), 1), matrix: tx(1.4, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 2.8, 12), 1), matrix: tx(0, 0.84, 1.4, Math.PI / 2, 0, 0) },
                { geometry: new THREE.SphereGeometry(0.48, 12, 10), matrix: tx(0, 0.84, 0) },
              ],
            },
            {
              material: flangeMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 12), 1), matrix: tx(1.9, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 12), 1), matrix: tx(0, 0.84, 1.9, Math.PI / 2, 0, 0) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.14, 0.14, 0.52, 8), 1), matrix: tx(0, 1.38, 0) },
              ],
            },
            {
              material: innerLiquidMat,
              parts: [{ geometry: new THREE.SphereGeometry(0.2, 8, 8), matrix: tx(0, 1.66, 0) }],
            },
          ],
        },
        elbowList,
        group,
        disposables,
        shadowsEnabled
      );
    }

    if (junctionList.length > 0) {
      instantiateDecorBlueprint(
        {
          layers: [
            {
              material: cradleMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: makeBeveledBoxGeo(0.58, 0.58, 1.18, 0.03), matrix: tx(-1.95, 0.29, 0) },
                { geometry: makeBeveledBoxGeo(0.58, 0.58, 1.18, 0.03), matrix: tx(1.95, 0.29, 0) },
                { geometry: makeBeveledBoxGeo(1.18, 0.52, 1.18, 0.03), matrix: tx(0, 0.26, 0) },
              ],
            },
            {
              material: greenPipeMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 5.8, 12), 1), matrix: tx(0, 0.84, 0, 0, 0, Math.PI / 2) },
                // Side T-branch discharge spout
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.32, 0.32, 1.65, 10), 1), matrix: tx(0, 0.84, 0.85, Math.PI / 2, 0, 0) },
              ],
            },
            {
              material: flangeMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 12), 1), matrix: tx(-1.95, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.54, 0.24, 12), 1), matrix: tx(1.95, 0.84, 0, 0, 0, Math.PI / 2) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.44, 0.44, 0.22, 10), 1), matrix: tx(0, 0.84, 1.6, Math.PI / 2, 0, 0) },
              ],
            },
            {
              material: innerLiquidMat,
              parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.24, 0.25, 10), 1), matrix: tx(0, 0.72, 1.72, Math.PI / 2, 0, 0) }],
            },
          ],
        },
        junctionList,
        group,
        disposables,
        shadowsEnabled
      );
    }
  }

  // 21. Glacial Citadel Central Circular Snowflake Plaza Hub (Setor 06 Hub at 84, 52)
  const iceHubs = byKind.get('ice_citadel_hub');
  if (iceHubs && iceHubs.length > 0) {
    const slateMat = makeSculptMat(0x283e5c, 'dark_slate', 0.72, 0.14, 0.035);
    const frostStoneMat = makeSculptMat(0x7cc4fa, 'ice_crystal', 0.24, 0.14, 0.03);
    const snowTrimMat = makeSculptMat(0xf0f9ff, 'snow_drift', 0.5, 0.03, 0.02);
    const goldMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.22, 0.84, 0.02);
    const frostGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.0,
      roughness: 0.12,
    });
    const auroraGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf3e8ff,
      emissive: 0xc084fc,
      emissiveIntensity: 1.9,
      roughness: 0.14,
    });

    const perimeterPillarsSlate: DecorPart[] = [];
    const perimeterPillarsIce: DecorPart[] = [];
    const perimeterPillarsSnow: DecorPart[] = [];
    const perimeterCrystalFrost: DecorPart[] = [];
    const perimeterCrystalAurora: DecorPart[] = [];
    const radialRibs: DecorPart[] = [];

    // 6-point carved walkable snowflake radial floor ribs
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      radialRibs.push({
        geometry: makeBeveledBoxGeo(0.24, 0.04, 10.6, 0.01),
        matrix: tx(0, 0.045, 0, 0, ang, 0),
      });
    }

    // 8 Perimeter colonnade watch-obelisks at diagonal plaza rim (leaving wide cardinal N/S/E/W avenues unobstructed!)
    const rimAngles = [
      Math.PI * 0.16,
      Math.PI * 0.34,
      Math.PI * 0.66,
      Math.PI * 0.84,
      Math.PI * 1.16,
      Math.PI * 1.34,
      Math.PI * 1.66,
      Math.PI * 1.84,
    ];
    for (let i = 0; i < rimAngles.length; i++) {
      const ang = rimAngles[i];
      const rad = 5.45;
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      perimeterPillarsSlate.push({
        geometry: makeBeveledBoxGeo(0.72, 0.32, 0.72, 0.04),
        matrix: tx(px, 0.16, pz),
      });
      perimeterPillarsIce.push({
        geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.32, 1.35, 6), 1),
        matrix: tx(px, 0.98, pz),
      });
      perimeterPillarsSnow.push({
        geometry: makeBeveledBoxGeo(0.62, 0.16, 0.62, 0.03),
        matrix: tx(px, 1.72, pz),
      });
      if (i % 2 === 0) {
        perimeterCrystalFrost.push({
          geometry: makeCrystalShardGeo(0.22, 0.88, 6),
          matrix: tx(px, 2.22, pz),
        });
      } else {
        perimeterCrystalAurora.push({
          geometry: makeCrystalShardGeo(0.22, 0.88, 6),
          matrix: tx(px, 2.22, pz),
        });
      }
    }

    // 4 Arched central sanctuary buttress ribs framing the dual-crystal hub spire (within r <= 1.25 solid center)
    const centerButtresses: DecorPart[] = [];
    for (let k = 0; k < 4; k++) {
      const ang = Math.PI * 0.25 + (k * Math.PI) * 0.5;
      centerButtresses.push({
        geometry: makeBeveledBoxGeo(0.24, 1.55, 0.42, 0.03),
        matrix: tx(Math.cos(ang) * 0.92, 1.22, Math.sin(ang) * 0.92, 0, -ang + Math.PI / 2, 0.28),
      });
    }

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: slateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(5.6, 5.75, 0.05, 24), 1), matrix: tx(0, 0.025, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.58, 1.76, 0.34, 8), 1), matrix: tx(0, 0.17, 0) },
              ...perimeterPillarsSlate,
            ],
          },
          {
            material: frostStoneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(4.45, 4.6, 0.06, 24), 1), matrix: tx(0, 0.035, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.24, 1.42, 0.46, 8), 1), matrix: tx(0, 0.55, 0) },
              ...centerButtresses,
              ...perimeterPillarsIce,
            ],
          },
          {
            material: snowTrimMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(5.45, 0.09, 6, 28), 1), matrix: tx(0, 0.05, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.52, 0.09, 6, 12), 1), matrix: tx(0, 0.34, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(1.18, 0.08, 6, 12), 1), matrix: tx(0, 0.80, 0, Math.PI / 2, 0, 0) },
              ...radialRibs,
              ...perimeterPillarsSnow,
            ],
          },
          {
            material: goldMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(2.75, 0.06, 6, 24), 1), matrix: tx(0, 0.06, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.86, 0.07, 6, 14), 1), matrix: tx(0, 0.86, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.68, 0.05, 6, 14), 1), matrix: tx(0, 1.88, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: frostGlowMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.48, 2.75, 6), matrix: tx(0, 2.38, 0) },
              { geometry: makeCrystalShardGeo(0.26, 1.45, 5), matrix: tx(-0.38, 1.62, 0.22, 0.24, 0.35, 0.28) },
              { geometry: makeCrystalShardGeo(0.26, 1.45, 5), matrix: tx(0.38, 1.62, -0.22, -0.24, -0.4, -0.28) },
              ...perimeterCrystalFrost,
            ],
          },
          {
            material: auroraGlowMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.24, 1.32, 5), matrix: tx(0.32, 1.54, 0.30, 0.2, -0.4, -0.22) },
              { geometry: makeCrystalShardGeo(0.24, 1.32, 5), matrix: tx(-0.32, 1.54, -0.30, -0.2, 0.4, 0.22) },
              ...perimeterCrystalAurora,
            ],
          },
        ],
      },
      iceHubs,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 22. Giant Glowing Frost (cyan) & Aurora (violet) Translucent Crystal Cluster Landmarks
  const iceClusters = byKind.get('ice_crystal_cluster');
  if (iceClusters && iceClusters.length > 0) {
    const snowBaseMat = makeSculptMat(0xdbeafe, 'snow_drift', 0.62, 0.04, 0.03);
    const slateBaseMat = makeSculptMat(0x283e5c, 'dark_slate', 0.78, 0.1, 0.035);
    const frostClusterMat = new THREE.MeshPhysicalMaterial({
      color: 0x93e2ff,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.05,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.88,
    });
    const auroraClusterMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0d5ff,
      emissive: 0xa855f7,
      emissiveIntensity: 1.05,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.88,
    });
    const frostPlacements = iceClusters.filter((p) => (p.tintIndex ?? 0) === 0);
    const auroraPlacements = iceClusters.filter((p) => (p.tintIndex ?? 0) !== 0);
    const buildClusterBp = (crystalMat: THREE.Material): DecorBlueprint => ({
      layers: [
        {
          material: slateBaseMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeFracturedRockGeo(0.88, 709, 0.34, 6), matrix: tx(0, 0.14, 0, 0, 0.5, 0, 1.32, 0.52, 1.24) },
          ],
        },
        {
          material: snowBaseMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeFracturedRockGeo(0.95, 701, 0.36, 6), matrix: tx(0.12, 0.18, -0.08, 0, 0.3, 0, 1.28, 0.48, 1.18) },
          ],
        },
        {
          material: crystalMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeCrystalShardGeo(0.46, 2.55, 6), matrix: tx(0, 1.28, 0, 0.06, 0.2, -0.05) },
            { geometry: makeCrystalShardGeo(0.32, 1.75, 5), matrix: tx(-0.56, 0.92, 0.28, 0.22, 0.5, 0.32) },
            { geometry: makeCrystalShardGeo(0.30, 1.65, 5), matrix: tx(0.54, 0.86, -0.26, -0.2, -0.6, -0.34) },
            { geometry: makeCrystalShardGeo(0.24, 1.25, 5), matrix: tx(0.22, 0.66, 0.55, 0.34, 0.25, -0.16) },
            { geometry: makeCrystalShardGeo(0.22, 1.18, 5), matrix: tx(-0.36, 0.58, -0.42, -0.3, 0.7, 0.28) },
            { geometry: makeCrystalShardGeo(0.18, 0.88, 5), matrix: tx(0.48, 0.44, 0.34, 0.38, -0.3, -0.35) },
          ],
        },
      ],
    });
    if (frostPlacements.length > 0) {
      instantiateDecorBlueprint(buildClusterBp(frostClusterMat), frostPlacements, group, disposables, shadowsEnabled);
    }
    if (auroraPlacements.length > 0) {
      instantiateDecorBlueprint(buildClusterBp(auroraClusterMat), auroraPlacements, group, disposables, shadowsEnabled);
    }
  }

  // 23. Glowing Sculpted Crystal Conduit Channels (non-solid ground decals connecting FROST & AURORA pads to Hub)
  const frostConduits = byKind.get('ice_conduit_frost');
  const auroraConduits = byKind.get('ice_conduit_aurora');
  const buildConduits = (items: DecorPlacement[] | undefined, color: number, emissive: number) => {
    if (!items || items.length === 0) return;
    const curbBucket: THREE.BufferGeometry[] = [];
    const veinBucket: THREE.BufferGeometry[] = [];
    for (const seg of items) {
      const horiz = Math.abs(seg.rotY) < 0.4;
      const len = Math.max(1, seg.scale);
      pushNormalizedPart(
        curbBucket,
        new THREE.BoxGeometry(horiz ? len : 0.62, 0.018, horiz ? 0.62 : len),
        tx(seg.x, 0.015, seg.z)
      );
      pushNormalizedPart(
        veinBucket,
        new THREE.BoxGeometry(horiz ? len : 0.26, 0.024, horiz ? 0.26 : len),
        tx(seg.x, 0.024, seg.z)
      );
    }
    finalizeBucketMesh(
      curbBucket,
      makeSculptMat(0x284366, 'dark_slate', 0.55, 0.16, 0.02),
      group,
      disposables
    );
    finalizeBucketMesh(
      veinBucket,
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 1.85,
        roughness: 0.16,
      }),
      group,
      disposables
    );
  };
  buildConduits(frostConduits, 0xbae6fd, 0x38bdf8);
  buildConduits(auroraConduits, 0xf3e8ff, 0xc084fc);

  // 24. Praça do Cemitério — Monumental Spectral Pool + Cloaked Winged Hooded Gothic Angel/Reaper + 4 Braziers
  const graveHubs = byKind.get('graveyard_hub_statue');
  if (graveHubs && graveHubs.length > 0) {
    const stoneMat = makeSculptMat(0x64748b, 'dark_slate', 0.74, 0.14, 0.04);
    const darkStoneMat = makeSculptMat(0x2d3748, 'dark_slate', 0.82, 0.10, 0.04);
    const cloakStoneMat = makeSculptMat(0x3f4756, 'dark_slate', 0.78, 0.08, 0.045);
    const ironMat = makeSculptMat(0x1b1e28, 'riveted_iron', 0.44, 0.76, 0.03);
    const poolGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe9d5ff,
      emissive: 0x9333ea,
      emissiveIntensity: 1.9,
      roughness: 0.18,
    });
    const amberFlameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    });

    const buildAngelWing = (side: -1 | 1): THREE.BufferGeometry => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(side * 0.62, 0.82, side * 1.55, 1.52);
      s.lineTo(side * 1.88, 0.88);
      s.quadraticCurveTo(side * 1.46, 0.38, side * 1.38, -0.44);
      s.quadraticCurveTo(side * 0.94, -0.12, side * 0.76, -0.82);
      s.quadraticCurveTo(side * 0.38, -0.28, side * 0.22, -0.92);
      s.lineTo(0, -0.42);
      s.closePath();
      const g = applyTriplanarUVs(
        new THREE.ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 1 }),
        1.1
      );
      g.translate(0, 0, -0.055);
      return g;
    };
    const leftWing = buildAngelWing(-1);
    const rightWing = buildAngelWing(1);

    const brazierPedestals: DecorPart[] = [];
    const brazierBowls: DecorPart[] = [];
    const brazierFlames: DecorPart[] = [];
    for (let i = 0; i < 4; i++) {
      const ang = Math.PI * 0.25 + i * Math.PI * 0.5;
      const px = Math.cos(ang) * 4.55;
      const pz = Math.sin(ang) * 4.55;
      brazierPedestals.push(
        { geometry: makeBeveledBoxGeo(0.76, 0.34, 0.76, 0.04), matrix: tx(px, 0.17, pz) },
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.32, 0.92, 8), 1), matrix: tx(px, 0.8, pz) },
        { geometry: makeBeveledBoxGeo(0.62, 0.14, 0.62, 0.03), matrix: tx(px, 1.28, pz) }
      );
      brazierBowls.push({
        geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.44, 0.22, 0.30, 8), 1),
        matrix: tx(px, 1.44, pz),
      });
      brazierFlames.push(
        { geometry: makeCrystalShardGeo(0.22, 0.74, 6), matrix: tx(px, 1.84, pz) },
        { geometry: makeCrystalShardGeo(0.14, 0.46, 5), matrix: tx(px + 0.1, 1.72, pz - 0.08, 0.15, 0.5, -0.15) }
      );
    }

    // Drapery folds & pedestal pilasters around hooded guardian
    const pedestalPilasters: DecorPart[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      pedestalPilasters.push({
        geometry: makeBeveledBoxGeo(0.18, 0.96, 0.24, 0.025),
        matrix: tx(Math.sin(a) * 0.76, 0.82, Math.cos(a) * 0.76, 0, a, 0),
      });
    }

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: darkStoneMat,
            castShadow: shadowsEnabled,
            parts: [
              // Two-tiered circular fountain rim + central octagonal pedestal base
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(2.35, 2.58, 0.26, 20), 1), matrix: tx(0, 0.13, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(2.08, 0.20, 8, 24), 1), matrix: tx(0, 0.30, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.86, 1.04, 0.34, 8), 1), matrix: tx(0, 0.46, 0) },
              ...pedestalPilasters,
              ...brazierPedestals,
            ],
          },
          {
            material: cloakStoneMat,
            castShadow: shadowsEnabled,
            parts: [
              // Flowing pleated gothic stone cloak & hooded cowl
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.36, 0.78, 1.98, 12), 1), matrix: tx(0, 2.26, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.54, 0.78, 10), 1), matrix: tx(0, 3.24, 0.02, 0.14, 0, 0) },
              { geometry: makeBeveledBoxGeo(0.86, 0.34, 0.46, 0.06), matrix: tx(0, 2.84, 0.04) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.11, 0.15, 0.72, 6), 1), matrix: tx(-0.32, 2.54, 0.22, -0.45, 0.2, 0.28) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.11, 0.15, 0.72, 6), 1), matrix: tx(0.32, 2.54, 0.22, -0.45, -0.2, -0.28) },
            ],
          },
          {
            material: stoneMat,
            castShadow: shadowsEnabled,
            parts: [
              // Central stepped octagonal column + shadowed cowl skull + outstretched stone wings
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.76, 0.92, 0.98, 8), 1), matrix: tx(0, 0.86, 0) },
              { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.28, 10, 8), 1), matrix: tx(0, 3.22, 0.12) },
              { geometry: leftWing, matrix: tx(-0.26, 2.92, -0.26, 0.08, -0.32, 0.16) },
              { geometry: rightWing, matrix: tx(0.26, 2.92, -0.26, 0.08, 0.32, -0.16) },
            ],
          },
          {
            material: ironMat,
            castShadow: shadowsEnabled,
            parts: [
              // Carved scythe relic held diagonally + hanging hand lantern
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.045, 0.045, 3.28, 6), 1), matrix: tx(0.48, 2.38, 0.28, 0, 0, -0.2) },
              { geometry: makeBeveledBoxGeo(0.96, 0.15, 0.08, 0.02), matrix: tx(0.18, 3.84, 0.28, 0, 0, 0.3) },
              ...brazierBowls,
            ],
          },
          {
            material: poolGlowMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(1.94, 1.94, 0.12, 22), matrix: tx(0, 0.26, 0) },
              { geometry: new THREE.TorusGeometry(0.58, 0.045, 6, 18), matrix: tx(0, 3.44, 0.14, Math.PI * 0.46, 0, 0) },
              { geometry: new THREE.SphereGeometry(0.05, 6, 4), matrix: tx(-0.1, 3.24, 0.35) },
              { geometry: new THREE.SphereGeometry(0.05, 6, 4), matrix: tx(0.1, 3.24, 0.35) },
            ],
          },
          {
            material: amberFlameMat,
            parts: brazierFlames,
          },
        ],
      },
      graveHubs,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 25. Violet Spectral Iron-Post Lanterns framing cemetery paths & gates
  const spectralLanterns = byKind.get('spectral_lantern');
  if (spectralLanterns && spectralLanterns.length > 0) {
    const ironPostMat = makeSculptMat(0x1f2937, 'riveted_iron', 0.42, 0.78, 0.03);
    const violetGlassMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xa855f7,
      emissiveIntensity: 2.0,
      roughness: 0.18,
    });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: ironPostMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.46, 0.24, 0.46, 0.04), matrix: tx(0, 0.12, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.11, 2.55, 8), 1), matrix: tx(0, 1.4, 0) },
              { geometry: makeBeveledBoxGeo(0.48, 0.1, 0.48, 0.02), matrix: tx(0, 2.68, 0) },
              { geometry: makeBeveledBoxGeo(0.54, 0.14, 0.54, 0.03), matrix: tx(0, 3.22, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.32, 0.36, 4), 1), matrix: tx(0, 3.45, 0, 0, Math.PI / 4, 0) },
            ],
          },
          {
            material: violetGlassMat,
            parts: [{ geometry: makeBeveledBoxGeo(0.34, 0.46, 0.34, 0.03), matrix: tx(0, 2.95, 0) }],
          },
        ],
      },
      spectralLanterns,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 26. Ground-level Spectral Mist Wisps (soft feathered canvas gradient clouds)
  const mistWisps = byKind.get('spectral_mist');
  if (mistWisps && mistWisps.length > 0) {
    const softMistTex = getCachedCanvasTex('graveyard_soft_mist_wisp_v1', 256, true, 1, 1, (ctx, sz) => {
      const g = ctx.createRadialGradient(sz / 2, sz / 2, 4, sz / 2, sz / 2, sz * 0.48);
      g.addColorStop(0.0, 'rgba(192, 132, 252, 0.52)');
      g.addColorStop(0.45, 'rgba(139, 92, 246, 0.24)');
      g.addColorStop(0.8, 'rgba(88, 28, 135, 0.06)');
      g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, sz, sz);
    });
    const mistMat = new THREE.MeshBasicMaterial({
      map: softMistTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const p1 = new THREE.PlaneGeometry(3.8, 3.2);
    p1.rotateX(-Math.PI / 2);
    const p2 = new THREE.PlaneGeometry(2.6, 2.4);
    p2.rotateX(-Math.PI / 2);
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: mistMat,
            parts: [
              { geometry: p1, matrix: tx(0, 0.055, 0) },
              { geometry: p2, matrix: tx(0.75, 0.14, 0.42) },
            ],
          },
        ],
      },
      mistWisps,
      group,
      disposables,
      false
    );
  }

  // 27. Elevated Glowing Cyan Glass Skywalk Bridges (non-solid overhead connectors for Metrópole Neon!)
  const cyberSkywalks = byKind.get('cyber_skywalk');
  if (cyberSkywalks && cyberSkywalks.length > 0) {
    const steelMat = makeSculptMat(0x1e293b, 'imperial_alloy', 0.34, 0.78, 0.03);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.55,
      transparent: true,
      opacity: 0.72,
      roughness: 0.14,
      metalness: 0.2,
    });
    const railGlowMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.0, 0.24, 1.38, 0.03), matrix: tx(0, 4.12, 0) },
              { geometry: makeBeveledBoxGeo(1.0, 0.14, 1.44, 0.02), matrix: tx(0, 5.26, 0) },
            ],
          },
          {
            material: glassMat,
            parts: [
              { geometry: new THREE.BoxGeometry(0.98, 0.96, 0.08), matrix: tx(0, 4.72, -0.62) },
              { geometry: new THREE.BoxGeometry(0.98, 0.96, 0.08), matrix: tx(0, 4.72, 0.62) },
            ],
          },
          {
            material: railGlowMat,
            parts: [
              { geometry: new THREE.BoxGeometry(1.0, 0.09, 0.12), matrix: tx(0, 4.26, -0.66) },
              { geometry: new THREE.BoxGeometry(1.0, 0.09, 0.12), matrix: tx(0, 4.26, 0.66) },
              { geometry: new THREE.BoxGeometry(1.0, 0.09, 0.12), matrix: tx(0, 5.2, -0.66) },
              { geometry: new THREE.BoxGeometry(1.0, 0.09, 0.12), matrix: tx(0, 5.2, 0.66) },
            ],
          },
        ],
      },
      cyberSkywalks,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 28. Núcleo Central da Estação Orbital (92, 52) — monumental 3-tier concentric orbital core with titanium rings,
  // radial spokes, gold gimbals, plasma arcs & 4 outer maintenance pylons
  const spaceHubs = byKind.get('space_core_hub');
  if (spaceHubs && spaceHubs.length > 0) {
    const alloyMat = makeSculptMat(0x334155, 'imperial_alloy', 0.32, 0.82, 0.025);
    const titaniumMat = makeSculptMat(0x94a3b8, 'imperial_alloy', 0.24, 0.88, 0.02);
    const goldMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.22, 0.88, 0.02);
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.15,
      roughness: 0.14,
    });
    const violetGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf3e8ff,
      emissive: 0xa855f7,
      emissiveIntensity: 2.0,
      roughness: 0.16,
    });
    const spokeParts: DecorPart[] = [];
    const pylonAlloyParts: DecorPart[] = [];
    const pylonTiParts: DecorPart[] = [];
    const pylonGlows: DecorPart[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const sx = Math.cos(ang) * 2.55;
      const sz = Math.sin(ang) * 2.55;
      spokeParts.push({
        geometry: makeBeveledBoxGeo(1.75, 0.22, 0.28, 0.03),
        matrix: tx(sx, 0.32, sz, 0, -ang, 0),
      });
    }
    for (let i = 0; i < 4; i++) {
      const ang = Math.PI * 0.25 + i * Math.PI * 0.5;
      const px = Math.cos(ang) * 4.45;
      const pz = Math.sin(ang) * 4.45;
      pylonAlloyParts.push(
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.56, 0.72, 0.42, 8), 1), matrix: tx(px, 0.21, pz) },
        { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.38, 1.85, 8), 1), matrix: tx(px, 1.32, pz) }
      );
      pylonTiParts.push(
        { geometry: makeBeveledBoxGeo(0.95, 0.18, 0.24, 0.03), matrix: tx(Math.cos(ang) * 3.85, 0.75, Math.sin(ang) * 3.85, 0, -ang, 0.28) },
        { geometry: new THREE.TorusGeometry(0.38, 0.06, 6, 12), matrix: tx(px, 2.05, pz, Math.PI / 2, 0, 0) }
      );
      pylonGlows.push(
        { geometry: new THREE.SphereGeometry(0.28, 10, 8), matrix: tx(px, 2.48, pz) }
      );
    }
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: alloyMat,
            castShadow: shadowsEnabled,
            parts: [
              // Tier 1 outer plinth + Tier 2 mid dais + Tier 3 inner emitter collar
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(3.35, 3.65, 0.34, 24), 1), matrix: tx(0, 0.17, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(2.15, 2.45, 0.46, 18), 1), matrix: tx(0, 0.54, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.22, 1.48, 0.52, 12), 1), matrix: tx(0, 0.98, 0) },
              ...pylonAlloyParts,
            ],
          },
          {
            material: titaniumMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: new THREE.TorusGeometry(3.5, 0.18, 8, 32), matrix: tx(0, 0.22, 0, Math.PI / 2, 0, 0) },
              { geometry: new THREE.TorusGeometry(2.25, 0.14, 8, 24), matrix: tx(0, 0.68, 0, Math.PI / 2, 0, 0) },
              ...spokeParts,
              ...pylonTiParts,
            ],
          },
          {
            material: goldMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: new THREE.TorusGeometry(1.88, 0.1, 8, 24), matrix: tx(0, 2.45, 0, 0.38, 0.25, 0.22) },
              { geometry: new THREE.TorusGeometry(1.36, 0.085, 8, 20), matrix: tx(0, 3.55, 0, -0.45, 0.6, 0.18) },
              { geometry: new THREE.TorusGeometry(2.95, 0.09, 6, 28), matrix: tx(0, 0.4, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: cyanGlowMat,
            parts: [
              { geometry: new THREE.CylinderGeometry(0.42, 0.58, 2.65, 14), matrix: tx(0, 2.25, 0) },
              { geometry: new THREE.SphereGeometry(0.76, 16, 12), matrix: tx(0, 3.62, 0) },
              { geometry: new THREE.TorusGeometry(1.55, 0.075, 6, 24), matrix: tx(0, 1.24, 0, Math.PI / 2, 0, 0) },
              { geometry: new THREE.TorusGeometry(2.68, 0.065, 6, 28), matrix: tx(0, 0.36, 0, Math.PI / 2, 0, 0) },
              ...pylonGlows,
            ],
          },
          {
            material: violetGlowMat,
            parts: [
              { geometry: new THREE.TorusGeometry(1.18, 0.07, 6, 20), matrix: tx(0, 3.62, 0, 0.68, 0.32, 0) },
              { geometry: new THREE.TorusGeometry(1.02, 0.055, 6, 20), matrix: tx(0, 3.62, 0, -0.58, -0.42, 0.4) },
              { geometry: new THREE.TorusGeometry(3.26, 0.06, 6, 32), matrix: tx(0, 0.18, 0, Math.PI / 2, 0, 0) },
            ],
          },
        ],
      },
      spaceHubs,
      group,
      disposables,
      shadowsEnabled
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. BESPOKE BIOME ARCHITECTURE (ZERO GENERIC BOXES, ZERO LIGHTS IN CANDY!)
// ─────────────────────────────────────────────────────────────────────────────

function makeFlutedCupWallGeo(rTop: number, rBottom: number, height: number, pleats = 16): THREE.BufferGeometry {
  const geom = new THREE.CylinderGeometry(rTop, rBottom, height, pleats * 2, 2, false);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const ang = Math.atan2(z, x);
      const t = (y + height * 0.5) / height;
      const amp = 0.045 + t * 0.05;
      const scale = (r + Math.cos(ang * pleats) * amp) / r;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geom.computeVertexNormals();
  return applyTriplanarUVs(geom, 1);
}

function buildCandyCityStructures(
  buildings: BuildingFootprintSpec[],
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  // 100% Matte/Satin Sunny Candy Architecture — STRICTLY ZERO EMISSIVE LIGHTS OR NEON GLOW!
  const creamWallMat = makeSculptMat(0xfff5f7, 'candy_sugar', 0.48, 0.02, 0.018);
  const gingerMat = makeSculptMat(0xc87439, 'wood_crate', 0.74, 0.02, 0.03);
  const pinkGlazeMat = makeSculptMat(0xf472b6, 'candy_sugar', 0.24, 0.04, 0.02);
  const mintGlazeMat = makeSculptMat(0x5eead4, 'candy_sugar', 0.26, 0.04, 0.02);
  const chocoMat = makeSculptMat(0x5c341b, 'candy_sugar', 0.48, 0.04, 0.028);
  const cherryMat = makeSculptMat(0xe11d48, 'candy_sugar', 0.14, 0.06, 0.01);
  const waferConeMat = makeSculptMat(0xf0bd6a, 'wood_crate', 0.66, 0.02, 0.025);
  const caramelMat = makeSculptMat(0xe89b38, 'candy_sugar', 0.3, 0.05, 0.015);
  const stripeMat = new THREE.MeshStandardMaterial({
    map: getCandyTileTex('facade_stripe', '#fdf2f8', '#f43f5e', false),
    roughness: 0.42,
    metalness: 0.02,
  });
  const glassWindowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.16,
    metalness: 0.14,
  });

  const creamBucket: THREE.BufferGeometry[] = [];
  const gingerBucket: THREE.BufferGeometry[] = [];
  const pinkBucket: THREE.BufferGeometry[] = [];
  const mintBucket: THREE.BufferGeometry[] = [];
  const chocoBucket: THREE.BufferGeometry[] = [];
  const cherryBucket: THREE.BufferGeometry[] = [];
  const waferBucket: THREE.BufferGeometry[] = [];
  const caramelBucket: THREE.BufferGeometry[] = [];
  const stripeBucket: THREE.BufferGeometry[] = [];
  const winBucket: THREE.BufferGeometry[] = [];

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const hBase = b.isSkyline ? 4.3 + (b.heightScale - 1.4) * 2.1 : 2.55 + (b.heightScale - 0.9) * 1.35;
    const glazingBucket = i % 2 === 0 ? pinkBucket : mintBucket;
    const fDir = b.facing === 'N' ? -1 : b.facing === 'S' ? 1 : b.facing === 'W' ? -1 : 1;
    const faceAlongZ = b.facing === 'N' || b.facing === 'S';

    // Helper: add facing shop doorway/vitrine/awning oriented properly toward facing street
    const addFrontShopfront = (frontDist: number, span: number, awningY: number, isBakery: boolean) => {
      const fx = faceAlongZ ? b.cx : b.cx + fDir * frontDist;
      const fz = faceAlongZ ? b.cz + fDir * frontDist : b.cz;
      const rotY = b.facing === 'N' ? Math.PI : b.facing === 'S' ? 0 : b.facing === 'W' ? -Math.PI / 2 : Math.PI / 2;
      // Biscuit threshold step
      pushNormalizedPart(waferBucket, makeBeveledBoxGeo(span * 0.72, 0.14, 0.65, 0.03), tx(fx, 0.07, fz, 0, rotY, 0));
      // Recessed biscuit-framed door + glass showcase window
      pushNormalizedPart(chocoBucket, makeBeveledBoxGeo(0.76, 1.05, 0.16, 0.02), tx(fx - (faceAlongZ ? span * 0.2 : 0), 0.56, fz - (faceAlongZ ? 0 : span * 0.2), 0, rotY, 0));
      pushNormalizedPart(caramelBucket, makeBeveledBoxGeo(0.56, 0.88, 0.19, 0.02), tx(fx - (faceAlongZ ? span * 0.2 : 0), 0.54, fz - (faceAlongZ ? 0 : span * 0.2), 0, rotY, 0));
      // Bakery glass showcase vitrine w/ mini pastries inside
      const vx = fx + (faceAlongZ ? span * 0.2 : 0);
      const vz = fz + (faceAlongZ ? 0 : span * 0.2);
      pushNormalizedPart(winBucket, makeBeveledBoxGeo(Math.min(1.4, span * 0.36), 0.68, 0.18, 0.02), tx(vx, 0.66, vz, 0, rotY, 0));
      if (isBakery) {
        // Mini tarts/cakes sitting on shopfront sill
        pushNormalizedPart(pinkBucket, new THREE.SphereGeometry(0.14, 8, 6), tx(vx, 0.44, vz));
        pushNormalizedPart(creamBucket, new THREE.SphereGeometry(0.12, 8, 6), tx(vx + (faceAlongZ ? 0.22 : 0), 0.44, vz + (faceAlongZ ? 0 : 0.22)));
      }
      // Sloped striped storefront canopy awning
      const ax = faceAlongZ ? b.cx : b.cx + fDir * (frontDist + 0.32);
      const az = faceAlongZ ? b.cz + fDir * (frontDist + 0.32) : b.cz;
      pushNormalizedPart(stripeBucket, makeBeveledBoxGeo(span * 0.84, 0.14, 0.72, 0.03), tx(ax, awningY, az, faceAlongZ ? fDir * 0.26 : 0, rotY, faceAlongZ ? 0 : -fDir * 0.26));
      // Twin candy columns supporting awning corners
      for (const side of [-1, 1]) {
        const cx = ax + (faceAlongZ ? side * span * 0.36 : fDir * 0.22);
        const cz = az + (faceAlongZ ? fDir * 0.22 : side * span * 0.36);
        pushNormalizedPart(creamBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.085, 0.1, awningY - 0.1, 8), 1), tx(cx, (awningY - 0.1) * 0.5, cz));
      }
    };

    if (b.biomeRole === 'candy_cupcake') {
      // Giant Fluted Cupcake Hall w/ Sculpted Ribbed Liner, Two-Tier Swirled Frosting, Dripping Drips & Strawberry Crown
      const rad = Math.min(b.w, b.d) * 0.48;
      const bodyH = Math.max(1.65, hBase * 0.56);
      pushNormalizedPart(
        i % 2 === 0 ? waferBucket : mintBucket,
        makeFlutedCupWallGeo(rad * 1.04, rad * 0.84, bodyH, 16),
        tx(b.cx, bodyH * 0.5, b.cz)
      );
      // Sponge/choco collar & double cream swirl domes
      pushNormalizedPart(chocoBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 1.06, rad * 1.06, 0.18, 16), 1), tx(b.cx, bodyH + 0.06, b.cz));
      pushNormalizedPart(creamBucket, applyTriplanarUVs(new THREE.SphereGeometry(rad * 1.08, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), 1), tx(b.cx, bodyH + 0.08, b.cz));
      pushNormalizedPart(pinkBucket, applyTriplanarUVs(new THREE.SphereGeometry(rad * 0.72, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.54), 1), tx(b.cx, bodyH + rad * 0.52, b.cz));
      // Frosting drips ringing cup lip
      for (let d = 0; d < 10; d++) {
        const ang = (d / 10) * Math.PI * 2;
        const dH = 0.28 + (d % 2) * 0.16;
        pushNormalizedPart(
          creamBucket,
          applyTriplanarUVs(new THREE.CapsuleGeometry(0.11, dH, 4, 6), 1),
          tx(b.cx + Math.cos(ang) * rad * 1.04, bodyH - dH * 0.25, b.cz + Math.sin(ang) * rad * 1.04)
        );
      }
      // Crown glossy strawberry + mint leaf garnish
      pushNormalizedPart(cherryBucket, new THREE.ConeGeometry(0.36, 0.68, 10), tx(b.cx, bodyH + rad * 1.16, b.cz, Math.PI, 0, 0));
      pushNormalizedPart(mintBucket, new THREE.SphereGeometry(0.16, 8, 6), tx(b.cx + 0.18, bodyH + rad * 1.44, b.cz + 0.12));
      addFrontShopfront(rad * 0.88, Math.min(b.w, rad * 1.55), Math.min(1.42, bodyH * 0.78), true);
    } else if (b.biomeRole === 'candy_wafer_tower') {
      if (b.variant % 2 === 1) {
        // Ornate Patisserie / Confeitaria Bakery Hall w/ Tiled Biscuit Mansard Eaves, Balcony Trim & Giant Macaron Sign
        const wallH = Math.min(2.6, hBase * 0.72);
        pushNormalizedPart(creamBucket, makeBeveledBoxGeo(b.w, wallH, b.d, 0.06), tx(b.cx, wallH * 0.5, b.cz));
        // Caramel wafer corner pilasters & stringcourse belt
        for (const cxOff of [-b.w * 0.48, b.w * 0.48]) {
          for (const czOff of [-b.d * 0.48, b.d * 0.48]) {
            pushNormalizedPart(waferBucket, makeBeveledBoxGeo(0.42, wallH + 0.1, 0.42, 0.04), tx(b.cx + cxOff, wallH * 0.5, b.cz + czOff));
          }
        }
        pushNormalizedPart(pinkBucket, makeBeveledBoxGeo(b.w + 0.34, 0.28, b.d + 0.34, 0.05), tx(b.cx, wallH + 0.1, b.cz));
        // Sloped tiled frosting mansard crown + giant rooftop macaron display sign
        pushNormalizedPart(mintBucket, makeBeveledBoxGeo(b.w * 0.86, 0.72, b.d * 0.86, 0.08), tx(b.cx, wallH + 0.54, b.cz));
        pushNormalizedPart(creamBucket, makeBeveledBoxGeo(b.w * 0.9, 0.16, b.d * 0.9, 0.04), tx(b.cx, wallH + 0.92, b.cz));
        pushNormalizedPart(pinkBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.66, 0.66, 0.22, 14), 1), tx(b.cx, wallH + 1.38, b.cz, Math.PI / 2, 0, 0));
        pushNormalizedPart(creamBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 14), 1), tx(b.cx, wallH + 1.38, b.cz, Math.PI / 2, 0, 0));
        pushNormalizedPart(cherryBucket, new THREE.SphereGeometry(0.24, 8, 6), tx(b.cx, wallH + 2.08, b.cz));
        addFrontShopfront((faceAlongZ ? b.d : b.w) * 0.5, Math.min(b.w, b.d) * 0.85, 1.48, true);
      } else {
        // Multi-Tier Wafer Patisserie Tower + Sculpted Triple-Scoop Ice-Cream Cone Roof!
        const tiers = b.isSkyline ? 4 : 3;
        const tierH = hBase / tiers;
        for (let t = 0; t < tiers; t++) {
          const shrink = 1 - t * 0.08;
          const target = t % 3 === 0 ? waferBucket : t % 3 === 1 ? creamBucket : glazingBucket;
          pushNormalizedPart(
            target,
            makeBeveledBoxGeo(b.w * shrink, tierH - 0.08, b.d * shrink, 0.06),
            tx(b.cx, t * tierH + tierH * 0.5, b.cz)
          );
          // Dripping frosting ledge between wafer tiers
          pushNormalizedPart(
            t % 2 === 0 ? creamBucket : pinkBucket,
            makeBeveledBoxGeo(b.w * shrink + 0.24, 0.16, b.d * shrink + 0.24, 0.04),
            tx(b.cx, (t + 1) * tierH - 0.02, b.cz)
          );
        }
        const scoopR = Math.min(b.w, b.d) * 0.34;
        pushNormalizedPart(pinkBucket, new THREE.SphereGeometry(scoopR, 12, 10), tx(b.cx, hBase + scoopR * 0.55, b.cz));
        pushNormalizedPart(mintBucket, new THREE.SphereGeometry(scoopR * 0.78, 12, 9), tx(b.cx - scoopR * 0.36, hBase + scoopR * 0.96, b.cz + scoopR * 0.18));
        pushNormalizedPart(
          waferBucket,
          applyTriplanarUVs(new THREE.ConeGeometry(scoopR * 0.88, scoopR * 1.95, 10), 1),
          tx(b.cx + 0.12, hBase + scoopR * 1.88, b.cz, 0, 0, 0.16)
        );
        addFrontShopfront((faceAlongZ ? b.d : b.w) * 0.5, Math.min(b.w, b.d) * 0.82, 1.38, false);
      }
    } else if (b.biomeRole === 'candy_choco') {
      // Cocoa Bar Masonry Villa w/ Embossed Chocolate Squares, Caramel Columns & Dripping Strawberry Icing Eaves!
      const wallH = Math.min(2.85, hBase * 0.82);
      pushNormalizedPart(chocoBucket, makeBeveledBoxGeo(b.w, wallH, b.d, 0.05), tx(b.cx, wallH * 0.5, b.cz));
      // Embossed chocolate-bar tablet blocks along side/front upper walls
      const chocoCols = Math.max(2, Math.floor(b.w / 2.2));
      for (let c = 0; c < chocoCols; c++) {
        const txPos = b.cx - b.w * 0.36 + (c / Math.max(1, chocoCols - 1)) * (b.w * 0.72);
        pushNormalizedPart(caramelBucket, makeBeveledBoxGeo(0.74, 0.56, b.d + 0.12, 0.03), tx(txPos, wallH * 0.74, b.cz));
      }
      // Thick overflowing pink/cream glaze overhang + dripping icicle teardrops
      const roofGlaze = i % 2 === 0 ? pinkBucket : caramelBucket;
      pushNormalizedPart(roofGlaze, makeBeveledBoxGeo(b.w + 0.42, 0.36, b.d + 0.42, 0.09), tx(b.cx, wallH + 0.12, b.cz));
      const dripCount = Math.max(4, Math.round(b.w / 1.4));
      for (let d = 0; d < dripCount; d++) {
        const dx = b.cx - b.w * 0.42 + (d / Math.max(1, dripCount - 1)) * (b.w * 0.84);
        const dropLen = 0.24 + (d % 3) * 0.12;
        pushNormalizedPart(roofGlaze, applyTriplanarUVs(new THREE.CapsuleGeometry(0.11, dropLen, 4, 6), 1), tx(dx, wallH - dropLen * 0.3, b.cz + b.d * 0.5 + 0.12));
        pushNormalizedPart(roofGlaze, applyTriplanarUVs(new THREE.CapsuleGeometry(0.11, dropLen, 4, 6), 1), tx(dx, wallH - dropLen * 0.3, b.cz - b.d * 0.5 - 0.12));
      }
      // Second-tier Cocoa-Truffle Pavilion + Glossy Cherry Cupola
      pushNormalizedPart(creamBucket, makeBeveledBoxGeo(b.w * 0.62, 0.58, b.d * 0.62, 0.07), tx(b.cx, wallH + 0.55, b.cz));
      pushNormalizedPart(cherryBucket, new THREE.SphereGeometry(0.36, 10, 8), tx(b.cx, wallH + 1.05, b.cz));
      addFrontShopfront((faceAlongZ ? b.d : b.w) * 0.5, Math.min(b.w, b.d) * 0.84, 1.42, true);
    } else {
      // `candy_gingerbread`: Detailed Cinnamon Cottage w/ True Twin Overhanging Gable Roof Slabs, Dripping Icing Eaves, Candy Chimney & Peppermint Crest
      const wallH = Math.min(2.25, hBase * 0.7);
      pushNormalizedPart(gingerBucket, makeBeveledBoxGeo(b.w, wallH, b.d, 0.06), tx(b.cx, wallH * 0.5, b.cz));
      // Corner biscuit pilasters framing cottage facade
      for (const cxOff of [-b.w * 0.48, b.w * 0.48]) {
        for (const czOff of [-b.d * 0.48, b.d * 0.48]) {
          pushNormalizedPart(waferBucket, makeBeveledBoxGeo(0.36, wallH + 0.08, 0.36, 0.03), tx(b.cx + cxOff, wallH * 0.5, b.cz + czOff));
        }
      }
      // Gable triangular core + true twin pitched overhanging icing roof slopes (ZERO 4-sided pyramid cones!)
      const gableSpan = faceAlongZ ? b.w : b.d;
      const ridgeLen = faceAlongZ ? b.d : b.w;
      const roofH = Math.min(1.55, gableSpan * 0.34);
      const slopeW = Math.hypot(gableSpan * 0.54, roofH);
      const slopeAngle = Math.atan2(roofH, gableSpan * 0.5);
      // Solid biscuit attic fill triangle (stepped gable core)
      pushNormalizedPart(gingerBucket, makeBeveledBoxGeo(b.w * 0.72, roofH * 0.72, b.d * 0.72, 0.04), tx(b.cx, wallH + roofH * 0.34, b.cz));
      if (faceAlongZ) {
        pushNormalizedPart(creamBucket, makeBeveledBoxGeo(slopeW, 0.22, ridgeLen + 0.48, 0.05), tx(b.cx - gableSpan * 0.26, wallH + roofH * 0.5, b.cz, 0, 0, slopeAngle));
        pushNormalizedPart(creamBucket, makeBeveledBoxGeo(slopeW, 0.22, ridgeLen + 0.48, 0.05), tx(b.cx + gableSpan * 0.26, wallH + roofH * 0.5, b.cz, 0, 0, -slopeAngle));
        pushNormalizedPart(stripeBucket, makeTaperedTubeGeo([new THREE.Vector3(b.cx, wallH + roofH + 0.08, b.cz - ridgeLen * 0.54), new THREE.Vector3(b.cx, wallH + roofH + 0.08, b.cz + ridgeLen * 0.54)], 0.16, 0.16, 8, 8));
      } else {
        pushNormalizedPart(creamBucket, makeBeveledBoxGeo(ridgeLen + 0.48, 0.22, slopeW, 0.05), tx(b.cx, wallH + roofH * 0.5, b.cz - gableSpan * 0.26, -slopeAngle, 0, 0));
        pushNormalizedPart(creamBucket, makeBeveledBoxGeo(ridgeLen + 0.48, 0.22, slopeW, 0.05), tx(b.cx, wallH + roofH * 0.5, b.cz + gableSpan * 0.26, slopeAngle, 0, 0));
        pushNormalizedPart(stripeBucket, makeTaperedTubeGeo([new THREE.Vector3(b.cx - ridgeLen * 0.54, wallH + roofH + 0.08, b.cz), new THREE.Vector3(b.cx + ridgeLen * 0.54, wallH + roofH + 0.08, b.cz)], 0.16, 0.16, 8, 8));
      }
      // Brick-wafer chimney w/ fluffy cream marshmallow smoke puff
      pushNormalizedPart(chocoBucket, makeBeveledBoxGeo(0.56, 0.96, 0.56, 0.04), tx(b.cx + b.w * 0.26, wallH + roofH * 0.68, b.cz - b.d * 0.22));
      pushNormalizedPart(creamBucket, new THREE.DodecahedronGeometry(0.32, 1), tx(b.cx + b.w * 0.26, wallH + roofH * 0.68 + 0.64, b.cz - b.d * 0.22));
      // Gable peppermint medallion
      pushNormalizedPart(
        cherryBucket,
        new THREE.CylinderGeometry(0.36, 0.36, 0.14, 14),
        tx(b.cx + (faceAlongZ ? 0 : fDir * (b.w * 0.42)), wallH + roofH * 0.38, b.cz + (faceAlongZ ? fDir * (b.d * 0.42) : 0), faceAlongZ ? Math.PI / 2 : 0, 0, faceAlongZ ? 0 : Math.PI / 2)
      );
      addFrontShopfront((faceAlongZ ? b.d : b.w) * 0.5, Math.min(b.w, b.d) * 0.84, 1.38, false);
    }
  }

  finalizeBucketMesh(creamBucket, creamWallMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(gingerBucket, gingerMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(pinkBucket, pinkGlazeMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(mintBucket, mintGlazeMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(chocoBucket, chocoMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(cherryBucket, cherryMat, group, disposables, { castShadow: shadowsEnabled });
  finalizeBucketMesh(waferBucket, waferConeMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(caramelBucket, caramelMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(stripeBucket, stripeMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(winBucket, glassWindowMat, group, disposables);
}

function buildBiomeStructures(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const { theme, buildings } = layout;
  if (buildings.length === 0) return;

  if (theme === 'candy_park') {
    buildCandyCityStructures(buildings, group, disposables, shadowsEnabled);
    return;
  }

  const pal = THEME_STYLES[theme] || THEME_STYLES.cyberpunk;
  const primaryBucket: THREE.BufferGeometry[] = [];
  const secondaryBucket: THREE.BufferGeometry[] = [];
  const roofBucket: THREE.BufferGeometry[] = [];
  const trimBucket: THREE.BufferGeometry[] = [];
  const accentBuckets: THREE.BufferGeometry[][] = pal.accentPalette.map(() => []);

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const role = b.biomeRole;

    if (role === 'desert_pyramid') {
      // 3 Distinct Monumental Stepped Pyramids w/ Tomb Portals, Pylons, Stairs & Gold/Weathered Apexes
      const pv = b.variant % 3;
      const frontDir = b.facing === 'N' ? -1 : 1;
      const minDim = Math.min(b.w, b.d);
      const tiers = pv === 1 ? 6 : pv === 0 ? 5 : 4;
      const baseH = pv === 1 ? minDim * 0.88 : pv === 0 ? minDim * 0.78 : minDim * 0.64;
      const totalH = Math.min(6.4, baseH * b.heightScale);
      const tH = totalH / tiers;

      for (let t = 0; t < tiers; t++) {
        const s = 1 - t * (0.76 / tiers);
        const tw = b.w * s;
        const td = b.d * s;
        pushNormalizedPart(
          t % 2 === 0 ? primaryBucket : secondaryBucket,
          makeBeveledBoxGeo(tw, tH * 1.02, td, 0.06),
          tx(b.cx, t * tH + tH * 0.5, b.cz)
        );
        // Subtle protruding carved terrace cornice ledge every other course
        if (t < tiers - 1 && (t % 2 === 1 || pv === 1)) {
          pushNormalizedPart(
            trimBucket,
            makeBeveledBoxGeo(tw + 0.18, 0.12, td + 0.18, 0.025),
            tx(b.cx, (t + 1) * tH, b.cz)
          );
        }
      }

      // Corner stepped buttress pilasters framing the lower slopes (Variant 0 & 1)
      if (pv !== 2) {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            pushNormalizedPart(
              trimBucket,
              makeBeveledBoxGeo(0.95, tH * 2.1, 0.95, 0.05),
              tx(b.cx + sx * (b.w * 0.44), tH * 1.05, b.cz + sz * (b.d * 0.44))
            );
          }
        }
      }

      // Monumental front tomb portal with flanking battered pylons & stepped stair ramp
      const pz = b.cz + frontDir * (b.d * 0.5);
      for (const sx of [-1.25, 1.25]) {
        pushNormalizedPart(
          secondaryBucket,
          makeBeveledBoxGeo(0.88, pv === 1 ? 2.85 : 2.25, 1.15, 0.05),
          tx(b.cx + sx, (pv === 1 ? 2.85 : 2.25) * 0.5, pz - frontDir * 0.15)
        );
      }
      // Golden doorway lintel beam & dark recessed tomb entrance
      pushNormalizedPart(
        trimBucket,
        makeBeveledBoxGeo(3.45, 0.42, 1.28, 0.04),
        tx(b.cx, pv === 1 ? 2.75 : 2.2, pz - frontDir * 0.15)
      );
      pushNormalizedPart(
        roofBucket,
        makeBeveledBoxGeo(1.75, 0.24, 0.22, 0.02),
        tx(b.cx, pv === 1 ? 2.75 : 2.2, pz + frontDir * 0.42)
      );
      pushNormalizedPart(
        accentBuckets[3],
        makeBeveledBoxGeo(1.52, 1.85, 0.35, 0.03),
        tx(b.cx, 0.92, pz - frontDir * 0.1)
      );
      // 3-step ceremonial front staircase
      for (let st = 0; st < 3; st++) {
        pushNormalizedPart(
          primaryBucket,
          makeBeveledBoxGeo(2.45 - st * 0.22, 0.18, 0.52, 0.025),
          tx(b.cx, 0.09 + st * 0.18, pz + frontDir * (0.95 - st * 0.38))
        );
      }

      // Crowning Pyramidion Apex (Variant 0: golden cap, Variant 1: gilded sanctum shrine, Variant 2: weathered stepped crown)
      if (pv === 1) {
        pushNormalizedPart(
          primaryBucket,
          makeBeveledBoxGeo(minDim * 0.26, 0.72, minDim * 0.26, 0.04),
          tx(b.cx, totalH + 0.34, b.cz)
        );
        pushNormalizedPart(
          roofBucket,
          applyTriplanarUVs(new THREE.ConeGeometry(minDim * 0.19, 0.92, 4), 1),
          tx(b.cx, totalH + 1.15, b.cz, 0, Math.PI / 4, 0)
        );
      } else if (pv === 2) {
        pushNormalizedPart(
          trimBucket,
          makeBeveledBoxGeo(minDim * 0.28, 0.42, minDim * 0.28, 0.04),
          tx(b.cx, totalH + 0.2, b.cz)
        );
        pushNormalizedPart(
          roofBucket,
          applyTriplanarUVs(new THREE.ConeGeometry(minDim * 0.17, 0.62, 4), 1),
          tx(b.cx, totalH + 0.7, b.cz, 0, Math.PI / 4, 0)
        );
      } else {
        pushNormalizedPart(
          roofBucket,
          applyTriplanarUVs(new THREE.ConeGeometry(minDim * 0.23, 1.08, 4), 1),
          tx(b.cx, totalH + 0.52, b.cz, 0, Math.PI / 4, 0)
        );
      }
      // Subtle turquoise solar band inset on Variant 1
      if (pv === 1) {
        pushNormalizedPart(
          accentBuckets[2],
          makeBeveledBoxGeo(b.w * 0.72, 0.16, b.d * 0.72, 0.02),
          tx(b.cx, tH * 2.02, b.cz)
        );
      }
    } else if (role === 'desert_temple') {
      // 6 Distinct Ancient Egyptian Temple Typologies (b.variant % 6)
      const tv = b.variant % 6;
      const frontDir = b.facing === 'N' ? -1 : 1;
      const hMul = Math.max(0.88, Math.min(1.22, b.heightScale));

      // Common raised 2-step carved limestone platform
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w, 0.24, b.d, 0.04), tx(b.cx, 0.12, b.cz));
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.94, 0.22, b.d * 0.94, 0.035), tx(b.cx, 0.35, b.cz));
      const floorY = 0.46;

      // Front 3-step entrance staircase
      for (let st = 0; st < 3; st++) {
        pushNormalizedPart(
          secondaryBucket,
          makeBeveledBoxGeo(2.6 - st * 0.2, 0.14, 0.42, 0.02),
          tx(b.cx, 0.07 + st * 0.14, b.cz + frontDir * (b.d * 0.49 - st * 0.28))
        );
      }

      const addFlutedCol = (cx: number, cz: number, ch: number, withCap = true): void => {
        pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.31, ch, 10), 1), tx(cx, floorY + ch * 0.5, cz));
        if (withCap) {
          pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.44, 0.24, 0.34, 10), 1), tx(cx, floorY + ch + 0.12, cz));
          pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.TorusGeometry(0.28, 0.045, 6, 10), 1), tx(cx, floorY + ch - 0.06, cz, Math.PI / 2, 0, 0));
        }
      };

      if (tv === 0) {
        // Typology 0: Monumental Pylon Hypostyle Temple
        const pH = 3.25 * hMul;
        const pZ = b.cz + frontDir * (b.d * 0.34);
        for (const sx of [-b.w * 0.28, b.w * 0.28]) {
          pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.34, pH, 1.35, 0.05), tx(b.cx + sx, floorY + pH * 0.5, pZ));
          pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.38, 0.28, 1.56, 0.04), tx(b.cx + sx, floorY + pH + 0.12, pZ));
          pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.22, 0.18, 0.16, 0.02), tx(b.cx + sx, floorY + pH * 0.65, pZ + frontDir * 0.66));
        }
        // Central lintel & winged golden emblem over doorway
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.38, 0.54, 1.24, 0.04), tx(b.cx, floorY + pH * 0.78, pZ));
        pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), 1), tx(b.cx, floorY + pH * 0.78, pZ + frontDir * 0.62, Math.PI / 2, 0, 0));
        // Interior colonnade + rear sanctuary cella
        const colH = 2.3 * hMul;
        for (const sx of [-b.w * 0.34, -b.w * 0.12, b.w * 0.12, b.w * 0.34]) {
          addFlutedCol(b.cx + sx, b.cz - frontDir * (b.d * 0.04), colH, true);
        }
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.82, colH + 0.3, b.d * 0.32, 0.05), tx(b.cx, floorY + (colH + 0.3) * 0.5, b.cz - frontDir * (b.d * 0.28)));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.9, 0.3, b.d * 0.68, 0.04), tx(b.cx, floorY + colH + 0.36, b.cz - frontDir * (b.d * 0.1)));
      } else if (tv === 1) {
        // Typology 1: Peristyle Sun Sanctuary (open-sky colonnaded court w/ central golden sun altar)
        const colH = 2.35 * hMul;
        const colsX = Math.max(3, Math.floor(b.w / 2.5));
        for (let cx = 0; cx < colsX; cx++) {
          const ox = -b.w * 0.38 + (cx / (colsX - 1)) * (b.w * 0.76);
          addFlutedCol(b.cx + ox, b.cz - b.d * 0.34, colH, true);
          addFlutedCol(b.cx + ox, b.cz + b.d * 0.34, colH, true);
        }
        addFlutedCol(b.cx - b.w * 0.38, b.cz, colH, true);
        addFlutedCol(b.cx + b.w * 0.38, b.cz, colH, true);
        // Perimeter open-court architrave beams
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.88, 0.34, 0.72, 0.035), tx(b.cx, floorY + colH + 0.32, b.cz - b.d * 0.34));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.88, 0.34, 0.72, 0.035), tx(b.cx, floorY + colH + 0.32, b.cz + b.d * 0.34));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(0.72, 0.34, b.d * 0.78, 0.035), tx(b.cx - b.w * 0.38, floorY + colH + 0.32, b.cz));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(0.72, 0.34, b.d * 0.78, 0.035), tx(b.cx + b.w * 0.38, floorY + colH + 0.32, b.cz));
        // Central golden Solar Altar plinth
        pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(1.75, 0.56, 1.75, 0.04), tx(b.cx, floorY + 0.28, b.cz));
        pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.56, 0.42, 0.68, 12), 1), tx(b.cx, floorY + 0.9, b.cz));
      } else if (tv === 2) {
        // Typology 2: Half-Buried Ruined Colonnade (varied broken drums, partial collapsed lintel)
        const colH = 2.25 * hMul;
        const colsX = Math.max(3, Math.floor(b.w / 2.4));
        for (let cx = 0; cx < colsX; cx++) {
          const ox = -b.w * 0.38 + (cx / (colsX - 1)) * (b.w * 0.76);
          const intact = cx < Math.ceil(colsX * 0.6);
          const hF = intact ? colH : colH * (0.38 + ((cx * 3) % 3) * 0.16);
          addFlutedCol(b.cx + ox, b.cz - b.d * 0.32, hF, intact);
          const hB = cx % 2 === 0 ? colH * 0.55 : colH * 0.96;
          addFlutedCol(b.cx + ox, b.cz + b.d * 0.32, hB, cx % 2 === 1);
        }
        // Surviving half-roof architrave spanning left/west side only
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.48, 0.34, b.d * 0.76, 0.04), tx(b.cx - b.w * 0.18, floorY + colH + 0.3, b.cz));
        // Fallen column drum resting on right side of terrace
        pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.29, 1.35, 10), 1), tx(b.cx + b.w * 0.22, floorY + 0.29, b.cz + 0.2, 0.05, 0.6, Math.PI / 2));
        // Sand drift bank creeping over eastern corner
        pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.SphereGeometry(1.85, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), 0.7), tx(b.cx + b.w * 0.32, floorY - 0.1, b.cz - b.d * 0.12, 0, 0.3, 0, 1.25, 0.42, 1.1));
      } else if (tv === 3) {
        // Typology 3: Guardian Statues Portal Temple (battered sanctuary + twin seated colossi flanking stairs)
        const h = 2.85 * hMul;
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.86, h, b.d * 0.68, 0.06), tx(b.cx, floorY + h * 0.5, b.cz - frontDir * (b.d * 0.1)));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.94, 0.34, b.d * 0.78, 0.04), tx(b.cx, floorY + h + 0.15, b.cz - frontDir * (b.d * 0.1)));
        pushNormalizedPart(accentBuckets[2], makeBeveledBoxGeo(b.w * 0.88, 0.16, b.d * 0.70, 0.02), tx(b.cx, floorY + h - 0.18, b.cz - frontDir * (b.d * 0.1)));
        // Recessed portal + winged golden sun-disc lintel
        const pz = b.cz + frontDir * (b.d * 0.24);
        pushNormalizedPart(accentBuckets[3], makeBeveledBoxGeo(1.75, 1.95, 0.32, 0.03), tx(b.cx, floorY + 0.98, pz));
        pushNormalizedPart(roofBucket, makeBeveledBoxGeo(2.85, 0.28, 0.28, 0.02), tx(b.cx, floorY + 2.15, pz + frontDir * 0.12));
        // Twin seated guardian colossi flanking entrance
        for (const sx of [-1.95, 1.95]) {
          const gx = b.cx + sx;
          const gz = b.cz + frontDir * (b.d * 0.34);
          pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(0.95, 1.15, 0.95, 0.05), tx(gx, floorY + 0.57, gz));
          pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(0.68, 1.18, 0.58, 0.05), tx(gx, floorY + 1.48, gz - frontDir * 0.12));
          pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.SphereGeometry(0.32, 8, 6), 1), tx(gx, floorY + 2.28, gz - frontDir * 0.08));
          pushNormalizedPart(roofBucket, makeBeveledBoxGeo(0.76, 0.16, 0.42, 0.02), tx(gx, floorY + 2.38, gz - frontDir * 0.08));
        }
      } else if (tv === 4) {
        // Typology 4: Twin-Shrine Double Court Temple joined by elevated frieze bridge
        const h = 2.65 * hMul;
        for (const sx of [-b.w * 0.26, b.w * 0.26]) {
          pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.36, h, b.d * 0.72, 0.05), tx(b.cx + sx, floorY + h * 0.5, b.cz - frontDir * 0.25));
          pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.42, 0.28, b.d * 0.8, 0.04), tx(b.cx + sx, floorY + h + 0.14, b.cz - frontDir * 0.25));
          pushNormalizedPart(accentBuckets[3], makeBeveledBoxGeo(1.15, 1.45, 0.28, 0.02), tx(b.cx + sx, floorY + 0.75, b.cz + frontDir * (b.d * 0.36 - 0.25)));
          // Front portico columns
          addFlutedCol(b.cx + sx - b.w * 0.11, b.cz + frontDir * (b.d * 0.32), h - 0.3, true);
          addFlutedCol(b.cx + sx + b.w * 0.11, b.cz + frontDir * (b.d * 0.32), h - 0.3, true);
        }
        // Central connecting bridge lintel with golden sun relief
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.32, 0.62, b.d * 0.34, 0.04), tx(b.cx, floorY + h - 0.3, b.cz - frontDir * 0.15));
        pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 14), 1), tx(b.cx, floorY + h + 0.26, b.cz - frontDir * 0.15, Math.PI / 2, 0, 0));
      } else {
        // Typology 5: Stepped Altar Kiosk Pavilion (open sides w/ low screen walls & tiered cavetto roof)
        const colH = 2.4 * hMul;
        const hw = b.w * 0.38;
        const hd = b.d * 0.36;
        for (const sx of [-hw, hw]) {
          for (const sz of [-hd, hd]) {
            pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(0.76, colH, 0.76, 0.04), tx(b.cx + sx, floorY + colH * 0.5, b.cz + sz));
            pushNormalizedPart(roofBucket, makeBeveledBoxGeo(0.92, 0.16, 0.92, 0.02), tx(b.cx + sx, floorY + colH + 0.08, b.cz + sz));
          }
        }
        // Low carved intercolumnar screen walls
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(0.32, 0.92, hd * 1.9, 0.03), tx(b.cx - hw, floorY + 0.46, b.cz));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(0.32, 0.92, hd * 1.9, 0.03), tx(b.cx + hw, floorY + 0.46, b.cz));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(hw * 1.85, 0.92, 0.32, 0.03), tx(b.cx, floorY + 0.46, b.cz - frontDir * hd));
        // Inner golden stele monument
        pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(1.1, 1.55, 0.46, 0.04), tx(b.cx, floorY + 0.78, b.cz));
        pushNormalizedPart(roofBucket, makeBeveledBoxGeo(0.72, 1.12, 0.52, 0.03), tx(b.cx, floorY + 0.85, b.cz));
        // Tiered cavetto cornice roof overhang
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.9, 0.28, b.d * 0.84, 0.04), tx(b.cx, floorY + colH + 0.24, b.cz));
        pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.74, 0.34, b.d * 0.68, 0.04), tx(b.cx, floorY + colH + 0.52, b.cz));
        pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.38, 0.26, b.d * 0.34, 0.03), tx(b.cx, floorY + colH + 0.78, b.cz));
      }
    } else if (role === 'ice_keep') {
      // Medieval Frozen Keep Citadel Hall w/ battered granite plinth, buttressed corner turrets,
      // steeply pitched frosted slate roof draped in snow, glowing arched windows & crystal crown!
      const h = b.isSkyline ? 4.2 : 2.95;
      const roofH = 2.05;
      const frontDir = b.facing === 'N' ? -1 : 1;
      // Foundation plinth
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.98, 0.36, b.d * 0.96, 0.05), tx(b.cx, 0.18, b.cz));
      // Main glacier-stone hall shaft
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.88, h, b.d * 0.84, 0.06), tx(b.cx, 0.36 + h * 0.5, b.cz));
      // Steep pitched dark-slate hip roof + snow crown cap
      const g = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.64, roofH, 4);
      g.rotateY(Math.PI / 4);
      pushNormalizedPart(
        roofBucket,
        g,
        tx(b.cx, 0.36 + h + roofH * 0.48, b.cz, 0, 0, 0, b.w / Math.max(b.w, b.d), 1, b.d / Math.max(b.w, b.d))
      );
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.94, 0.20, b.d * 0.90, 0.04), tx(b.cx, 0.36 + h + 0.06, b.cz));
      // 4 Buttressed corner turrets with steep pointed conical snow roofs
      for (const sx of [-b.w * 0.43, b.w * 0.43]) {
        for (const sz of [-b.d * 0.41, b.d * 0.41]) {
          pushNormalizedPart(
            secondaryBucket,
            applyTriplanarUVs(new THREE.CylinderGeometry(0.46, 0.56, h + 0.85, 8), 1),
            tx(b.cx + sx, (h + 0.85) * 0.5, b.cz + sz)
          );
          pushNormalizedPart(
            roofBucket,
            applyTriplanarUVs(new THREE.ConeGeometry(0.64, 1.35, 8), 1),
            tx(b.cx + sx, h + 1.48, b.cz + sz)
          );
          pushNormalizedPart(
            trimBucket,
            applyTriplanarUVs(new THREE.TorusGeometry(0.52, 0.08, 6, 8), 1),
            tx(b.cx + sx, h + 0.86, b.cz + sz, Math.PI / 2, 0, 0)
          );
        }
      }
      // Illuminated Gothic arched lancet windows facing outer courtyard + glowing portal frame
      const fz = b.cz + frontDir * (b.d * 0.43);
      for (const ox of [-b.w * 0.22, 0, b.w * 0.22]) {
        pushNormalizedPart(
          accentBuckets[ox === 0 ? 0 : 1 % accentBuckets.length],
          makeBeveledBoxGeo(ox === 0 ? 0.95 : 0.36, ox === 0 ? 1.52 : 1.05, 0.16, 0.03),
          tx(b.cx + ox, ox === 0 ? 1.05 : 1.95, fz)
        );
      }
      // Center crystal finial spire atop keep ridge
      pushNormalizedPart(accentBuckets[0], makeCrystalShardGeo(Math.min(b.w, b.d) * 0.16, 1.45, 6), tx(b.cx, 0.36 + h + roofH + 0.55, b.cz));
    } else if (role === 'gothic_mausoleum') {
      // 3 distinct secondary mausoleums: variant 0 (Mausoléu Norte), 1 (Mausoléu Sul ruined crypt), 2 (Mausoléu Leste belfry)
      const fDir = b.facing === 'N' ? -1 : 1;
      const fz = fDir * (b.d * 0.44);
      if (b.variant === 1) {
        // Mausoléu Sul: Older sunken, heavily buttressed stone tomb with weathered gable & iron-barred crypt doorway
        const h = 2.45;
        pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 1.0, 0.36, b.d * 0.96, 0.05), tx(b.cx, 0.18, b.cz));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.88, h, b.d * 0.82, 0.06), tx(b.cx, 0.36 + h * 0.5, b.cz));
        for (const sx of [-b.w * 0.42, -b.w * 0.18, b.w * 0.18, b.w * 0.42]) {
          pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(0.52, h + 0.15, b.d * 0.92, 0.04), tx(b.cx + sx, h * 0.5 + 0.15, b.cz));
        }
        // Cracked pitched vault roof + low stone parapet
        const gable = new THREE.CylinderGeometry(b.d * 0.48, b.d * 0.48, b.w * 0.92, 3);
        gable.rotateZ(Math.PI / 2);
        pushNormalizedPart(roofBucket, gable, tx(b.cx, 0.36 + h + 0.55, b.cz, 0, 0, 0, 1, 0.65, 1.08));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.92, 0.24, 0.28, 0.03), tx(b.cx, 0.36 + h + 0.12, b.cz + fDir * b.d * 0.42));
        // Broken weathered urns atop front corners
        for (const sx of [-b.w * 0.42, b.w * 0.42]) {
          pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.34, 0.55, 6), 1), tx(b.cx + sx, h + 0.55, b.cz + fz));
        }
        // Recessed iron-barred crypt arch
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(2.05, 1.85, 0.38, 0.04), tx(b.cx, 1.12, b.cz + fz));
        pushNormalizedPart(accentBuckets[1], makeBeveledBoxGeo(1.36, 1.48, 0.16, 0.03), tx(b.cx, 1.02, b.cz + fz + fDir * 0.1));
      } else if (b.variant === 2) {
        // Mausoléu Leste: Cross-vaulted chapel tomb crowned with tall central octagonal lantern belfry spire
        const h = 2.65;
        pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.98, 0.32, b.d * 0.94, 0.04), tx(b.cx, 0.16, b.cz));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.88, h, b.d * 0.80, 0.06), tx(b.cx, 0.32 + h * 0.5, b.cz));
        // Central octagonal tower rising from roof center
        const belfryH = 1.95;
        pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(1.18, 1.38, belfryH, 8), 1), tx(b.cx, 0.32 + h + belfryH * 0.5, b.cz));
        pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.ConeGeometry(1.48, 1.85, 8), 1), tx(b.cx, 0.32 + h + belfryH + 0.92, b.cz));
        pushNormalizedPart(accentBuckets[2 % accentBuckets.length], makeCrystalShardGeo(0.24, 0.68, 6), tx(b.cx, 0.32 + h + belfryH + 1.98, b.cz));
        // Front portico & side glowing lancet windows
        for (const ox of [-b.w * 0.28, b.w * 0.28]) {
          pushNormalizedPart(accentBuckets[2 % accentBuckets.length], makeBeveledBoxGeo(0.32, 1.15, 0.16, 0.02), tx(b.cx + ox, 1.65, b.cz + fz));
        }
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(1.88, 2.05, 0.36, 0.04), tx(b.cx, 1.2, b.cz + fz));
        pushNormalizedPart(accentBuckets[0], makeBeveledBoxGeo(1.24, 1.62, 0.16, 0.03), tx(b.cx, 1.04, b.cz + fz + fDir * 0.1));
      } else {
        // Mausoléu Norte (variant 0): Classical stepped portico with twin fluted front pillars, rose crest & twin spires
        const h = 2.72;
        pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.98, 0.34, b.d * 0.94, 0.04), tx(b.cx, 0.17, b.cz));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.88, h, b.d * 0.82, 0.06), tx(b.cx, 0.34 + h * 0.5, b.cz));
        for (const sx of [-b.w * 0.42, b.w * 0.42]) {
          for (const sz of [-b.d * 0.38, b.d * 0.38]) {
            pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(0.68, h + 0.72, 0.68, 0.04), tx(b.cx + sx, (h + 0.72) * 0.5, b.cz + sz));
            pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.ConeGeometry(0.48, 1.18, 4), 1), tx(b.cx + sx, h + 1.3, b.cz + sz, 0, Math.PI / 4, 0));
          }
        }
        // Twin front portico columns flanking entrance
        for (const px of [-1.25, 1.25]) {
          pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.19, 0.24, h - 0.15, 10), 1), tx(b.cx + px, 0.34 + (h - 0.15) * 0.5, b.cz + fz + fDir * 0.26));
        }
        const roofH = 1.78;
        const g = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.66, roofH, 4);
        g.rotateY(Math.PI / 4);
        pushNormalizedPart(roofBucket, g, tx(b.cx, 0.34 + h + roofH * 0.5, b.cz, 0, 0, 0, b.w / Math.max(b.w, b.d), 1, b.d / Math.max(b.w, b.d)));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(0.22, 1.05, 0.22, 0.02), tx(b.cx, 0.34 + h + roofH + 0.42, b.cz));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(0.66, 0.18, 0.18, 0.02), tx(b.cx, 0.34 + h + roofH + 0.64, b.cz));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(1.78, 1.92, 0.32, 0.04), tx(b.cx, 1.15, b.cz + fz));
        pushNormalizedPart(accentBuckets[0], makeBeveledBoxGeo(1.22, 1.54, 0.16, 0.03), tx(b.cx, 1.02, b.cz + fz + fDir * 0.1));
        pushNormalizedPart(accentBuckets[0], applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12), 1), tx(b.cx, h + 0.42, b.cz + fz + fDir * 0.08, Math.PI / 2, 0, 0));
      }
    } else if (role === 'factory_hall') {
      const h = b.isSkyline ? 4.2 : 2.75;
      pushNormalizedPart(
        i % 2 === 0 ? primaryBucket : secondaryBucket,
        makeBeveledBoxGeo(b.w, h, b.d, 0.05),
        tx(b.cx, h * 0.5, b.cz)
      );
      // Sawtooth roof bays & smokestacks
      for (const ox of [-b.w * 0.25, b.w * 0.25]) {
        pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.42, 0.62, b.d * 0.88, 0.04), tx(b.cx + ox, h + 0.3, b.cz));
        pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.32, 1.65, 10), 1), tx(b.cx + ox, h + 1.15, b.cz));
      }
      const fz = b.facing === 'N' ? -b.d * 0.5 - 0.04 : b.d * 0.5 + 0.04;
      pushNormalizedPart(accentBuckets[i % accentBuckets.length], new THREE.BoxGeometry(b.w * 0.64, 0.22, 0.12), tx(b.cx, 1.65, b.cz + fz));
    } else if (role === 'toxic_pump_station') {
      // Estação de Bombas Norte (facing 'S', variant 0..1) vs. Estação de Bombas Sul (facing 'N', variant 2..3)
      const isSouthBank = b.facing === 'N' || b.variant >= 2;
      const h = isSouthBank ? 2.2 : 2.05;
      const fz = b.facing === 'N' ? -b.d * 0.45 : b.d * 0.45;
      pushNormalizedPart(
        isSouthBank ? secondaryBucket : primaryBucket,
        makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.86, 0.06),
        tx(b.cx, h * 0.5, b.cz)
      );

      if (!isSouthBank) {
        // ESTAÇÃO DE BOMBAS NORTE: Twin horizontal centrifuge intake drums + cooling fin deck + green pressure line
        for (const ox of [-b.w * 0.3, b.w * 0.3]) {
          pushNormalizedPart(
            secondaryBucket,
            applyTriplanarUVs(new THREE.CylinderGeometry(0.85, 0.92, h * 0.92, 12), 1),
            tx(b.cx + ox, h * 0.46, b.cz)
          );
          pushNormalizedPart(
            roofBucket,
            applyTriplanarUVs(new THREE.CylinderGeometry(0.56, 0.64, 0.56, 10), 1),
            tx(b.cx + ox, h + 0.24, b.cz)
          );
          pushNormalizedPart(
            trimBucket,
            applyTriplanarUVs(new THREE.TorusGeometry(0.66, 0.08, 6, 12), 1),
            tx(b.cx + ox, h + 0.05, b.cz, Math.PI / 2, 0, 0)
          );
        }
        // Central radiator cooling louvers & orange hazard pressure manifold
        for (let r = -1; r <= 1; r++) {
          pushNormalizedPart(
            roofBucket,
            makeBeveledBoxGeo(0.28, 0.52, b.d * 0.72, 0.03),
            tx(b.cx + r * 0.85, h + 0.25, b.cz)
          );
        }
        pushNormalizedPart(
          accentBuckets[1],
          makeBeveledBoxGeo(b.w * 0.54, 0.68, 0.24, 0.04),
          tx(b.cx, 1.05, b.cz + fz)
        );
        pushNormalizedPart(
          accentBuckets[0],
          applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, b.w + 0.8, 10), 1),
          tx(b.cx, 1.74, b.cz, 0, 0, Math.PI / 2)
        );
      } else {
        // ESTAÇÃO DE BOMBAS SUL: Spherical recovery accumulator dome + 4 vertical hydraulic compressor pistons + twin exhaust stacks
        pushNormalizedPart(
          roofBucket,
          new THREE.SphereGeometry(Math.min(b.w, b.d) * 0.38, 14, 10),
          tx(b.cx, h + 0.28, b.cz)
        );
        pushNormalizedPart(
          trimBucket,
          applyTriplanarUVs(new THREE.TorusGeometry(Math.min(b.w, b.d) * 0.42, 0.1, 6, 16), 1),
          tx(b.cx, h + 0.14, b.cz, Math.PI / 2, 0, 0)
        );
        // Vertical compressor cylinders & tall industrial exhaust stacks flanking center dome
        for (const ox of [-b.w * 0.36, -b.w * 0.22, b.w * 0.22, b.w * 0.36]) {
          const isOuter = Math.abs(ox) > b.w * 0.3;
          pushNormalizedPart(
            isOuter ? primaryBucket : trimBucket,
            applyTriplanarUVs(new THREE.CylinderGeometry(isOuter ? 0.34 : 0.44, isOuter ? 0.4 : 0.48, isOuter ? 1.55 : 0.92, 10), 1),
            tx(b.cx + ox, h + (isOuter ? 0.72 : 0.44), b.cz)
          );
          if (isOuter) {
            pushNormalizedPart(
              accentBuckets[1],
              new THREE.CylinderGeometry(0.38, 0.38, 0.18, 10),
              tx(b.cx + ox, h + 1.42, b.cz)
            );
          }
        }
        // Dual amber pressure gauges + bottom sludge return header pipe
        pushNormalizedPart(
          accentBuckets[1],
          makeBeveledBoxGeo(b.w * 0.62, 0.56, 0.24, 0.04),
          tx(b.cx, 1.15, b.cz + fz)
        );
        pushNormalizedPart(
          accentBuckets[2 % accentBuckets.length],
          applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.24, b.w + 0.8, 10), 1),
          tx(b.cx, 0.42, b.cz + fz * 0.85, 0, 0, Math.PI / 2)
        );
      }
    } else if (role === 'space_module') {
      const h = b.isSkyline ? 4.1 : 2.65;
      const rad = Math.min(b.w, b.d) * 0.46;
      pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.96, rad * 1.04, h, 8), 1), tx(b.cx, h * 0.5, b.cz, 0, Math.PI / 8, 0));
      pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.68, rad * 0.78, 0.78, 8), 1), tx(b.cx, h + 0.36, b.cz, 0, Math.PI / 8, 0));
      pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.06, 0.1, 2.1, 6), 1), tx(b.cx + rad * 0.32, h + 1.25, b.cz));
      pushNormalizedPart(accentBuckets[i % accentBuckets.length], new THREE.TorusGeometry(rad * 1.02, 0.11, 6, 16), tx(b.cx, h * 0.74, b.cz, Math.PI / 2, 0, 0));
    } else if (role === 'space_observatory') {
      // ID 2 — Observatório Espacial: octagonal twin-deck pod + tilted parabolic dish w/ tripod feed horn + glowing cyan dome
      const h = 3.0;
      const rad = Math.min(b.w, b.d) * 0.44;
      pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 1.18, rad * 1.26, 0.75, 10), 1), tx(b.cx, 0.38, b.cz));
      pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.96, rad * 1.06, h - 0.5, 12), 1), tx(b.cx - b.w * 0.12, h * 0.52, b.cz));
      // Swivel collar + dish pedestal
      pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.52, rad * 0.66, 1.45, 14), 1), tx(b.cx - b.w * 0.14, h + 0.85, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(rad * 0.98, 0.12, 6, 20), tx(b.cx - b.w * 0.12, h - 0.1, b.cz, Math.PI / 2, 0, 0));
      // Giant angled parabolic deep-space dish + tripod feed horn
      const dishX = b.cx - b.w * 0.14;
      const dishY = h + 2.35;
      pushNormalizedPart(
        trimBucket,
        applyTriplanarUVs(new THREE.ConeGeometry(rad * 0.82, 1.45, 20, 1, true), 1),
        tx(dishX, dishY, b.cz, 0.58, 0.38, -0.25)
      );
      pushNormalizedPart(
        accentBuckets[0],
        new THREE.TorusGeometry(rad * 0.8, 0.1, 6, 20),
        tx(dishX + 0.15, dishY + 0.5, b.cz + 0.35, Math.PI / 2 + 0.58, 0.38, -0.25)
      );
      pushNormalizedPart(trimBucket, new THREE.CylinderGeometry(0.06, 0.08, 1.55, 6), tx(dishX + 0.3, dishY + 1.05, b.cz + 0.45, 0.55, 0, -0.25));
      pushNormalizedPart(accentBuckets[0], new THREE.SphereGeometry(0.24, 10, 8), tx(dishX + 0.5, dishY + 1.55, b.cz + 0.72));
      // Secondary glowing cyan lens dome pod
      pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.62, rad * 0.72, h * 0.88, 10), 1), tx(b.cx + b.w * 0.25, h * 0.44, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.SphereGeometry(rad * 0.54, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), tx(b.cx + b.w * 0.25, h * 0.88, b.cz));
    } else if (role === 'space_control') {
      // ID 3 — Torre de Controle da Estação: fortified octagonal spire + glowing blue radar ring + tall comms mast
      const h = 3.55;
      const rad = Math.min(b.w, b.d) * 0.44;
      pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 1.12, rad * 1.24, 0.9, 8), 1), tx(b.cx, 0.45, b.cz, 0, Math.PI / 8, 0));
      pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.78, rad * 0.98, h, 8), 1), tx(b.cx, h * 0.5 + 0.5, b.cz, 0, Math.PI / 8, 0));
      pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.52, rad * 0.66, 2.35, 8), 1), tx(b.cx, h + 1.55, b.cz, 0, Math.PI / 8, 0));
      // Cantilevered observation ring + glowing cyan glass band
      pushNormalizedPart(accentBuckets[0], applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.82, rad * 0.54, 0.78, 12), 1), tx(b.cx, h + 2.95, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(rad * 0.96, 0.14, 8, 24), tx(b.cx, h + 2.65, b.cz, Math.PI / 2, 0, 0));
      pushNormalizedPart(accentBuckets[2 % accentBuckets.length], new THREE.TorusGeometry(rad * 0.76, 0.1, 6, 18), tx(b.cx, h + 1.15, b.cz, Math.PI / 2, 0, 0));
      pushNormalizedPart(trimBucket, new THREE.CylinderGeometry(0.08, 0.16, 3.2, 6), tx(b.cx, h + 4.75, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.SphereGeometry(0.26, 10, 8), tx(b.cx, h + 6.45, b.cz));
    } else if (role === 'space_power') {
      // ID 5 — Usina de Energia Orbital: octagonal power bay + twin cylindrical fusion reactors + cooling manifold
      const h = 2.85;
      const rad = Math.min(b.w, b.d) * 0.44;
      pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 1.12, rad * 1.2, 0.85, 10), 1), tx(b.cx, 0.42, b.cz));
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.88, h, b.d * 0.72, 0.24), tx(b.cx, h * 0.5 + 0.35, b.cz));
      for (const ox of [-b.w * 0.25, b.w * 0.25]) {
        pushNormalizedPart(accentBuckets[0], applyTriplanarUVs(new THREE.CylinderGeometry(1.75, 1.92, 3.35, 16), 1), tx(b.cx + ox, h + 1.75, b.cz));
        pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(2.15, 2.05, 0.42, 16), 1), tx(b.cx + ox, h + 3.45, b.cz));
        pushNormalizedPart(trimBucket, new THREE.TorusGeometry(2.02, 0.14, 8, 18), tx(b.cx + ox, h + 1.25, b.cz, Math.PI / 2, 0, 0));
        pushNormalizedPart(accentBuckets[2 % accentBuckets.length], new THREE.TorusGeometry(1.98, 0.12, 8, 18), tx(b.cx + ox, h + 2.35, b.cz, Math.PI / 2, 0, 0));
      }
      // Horizontal cooling manifold bridging twin reactors
      pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, b.w * 0.48, 10), 1), tx(b.cx, h + 2.95, b.cz, 0, 0, Math.PI / 2));
      pushNormalizedPart(accentBuckets[1 % accentBuckets.length], new THREE.TorusGeometry(0.54, 0.08, 6, 12), tx(b.cx, h + 2.95, b.cz, 0, Math.PI / 2, 0));
    } else if (role === 'space_hangar') {
      // ID 6 — Hangar de Mechas: rounded bay + twin launch gantries housing 2 articulated standing mechas
      const h = 3.2;
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.88, 0.28), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.BoxGeometry(b.w + 0.16, 0.16, b.d * 0.88 + 0.14), tx(b.cx, h - 0.18, b.cz));
      // Three steel gantry frames flanking 2 standing mecha bays
      for (const ox of [-b.w * 0.38, 0, b.w * 0.38]) {
        pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.1, 2.85, b.d * 0.72, 0.06), tx(b.cx + ox, h + 1.4, b.cz));
      }
      // Overhead cross-gantry crane beam
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.86, 0.36, 0.65, 0.04), tx(b.cx, h + 2.85, b.cz));
      for (const mx of [-b.w * 0.19, b.w * 0.19]) {
        const mz = b.cz;
        // Articulated mecha legs + torso + pauldrons + head + visor + forearm blasters
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(0.52, 1.05, 0.58, 0.04), tx(b.cx + mx - 0.42, h + 0.55, mz));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(0.52, 1.05, 0.58, 0.04), tx(b.cx + mx + 0.42, h + 0.55, mz));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(1.42, 1.28, 0.98, 0.08), tx(b.cx + mx, h + 1.68, mz));
        pushNormalizedPart(roofBucket, makeBeveledBoxGeo(0.65, 0.62, 0.75, 0.06), tx(b.cx + mx - 0.98, h + 1.98, mz));
        pushNormalizedPart(roofBucket, makeBeveledBoxGeo(0.65, 0.62, 0.75, 0.06), tx(b.cx + mx + 0.98, h + 1.98, mz));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(0.42, 0.92, 0.42, 0.04), tx(b.cx + mx - 0.98, h + 1.25, mz + 0.18));
        pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(0.42, 0.92, 0.42, 0.04), tx(b.cx + mx + 0.98, h + 1.25, mz + 0.18));
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(0.76, 0.68, 0.72, 0.06), tx(b.cx + mx, h + 2.65, mz));
        pushNormalizedPart(accentBuckets[mx < 0 ? 1 : 0], new THREE.BoxGeometry(0.62, 0.2, 0.16), tx(b.cx + mx, h + 2.66, mz + 0.36));
      }
    } else if (role === 'space_biodome') {
      // ID 8 — Biodomo: armored greenhouse ring enclosing a geodesic glass dome w/ steel ribs + green & pink sakura trees + shrubs!
      const rad = Math.min(b.w, b.d) * 0.46;
      pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 1.05, rad * 1.12, 0.96, 20), 1), tx(b.cx, 0.48, b.cz));
      pushNormalizedPart(trimBucket, new THREE.TorusGeometry(rad * 1.03, 0.22, 8, 24), tx(b.cx, 0.98, b.cz, Math.PI / 2, 0, 0));
      // Geodesic structural steel meridian ribs over the dome
      for (let r = 0; r < 4; r++) {
        pushNormalizedPart(
          roofBucket,
          new THREE.TorusGeometry(rad * 0.99, 0.09, 6, 24, Math.PI),
          tx(b.cx, 0.96, b.cz, 0, (r / 4) * Math.PI, 0)
        );
      }
      // Translucent glass geodesic dome rendered directly into group so interior trees shine clearly!
      const domeMesh = new THREE.Mesh(
        new THREE.SphereGeometry(rad * 0.97, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.32,
          transparent: true,
          opacity: 0.3,
          roughness: 0.08,
          metalness: 0.18,
          depthWrite: false,
        })
      );
      domeMesh.position.set(b.cx, 0.96, b.cz);
      group.add(domeMesh);
      disposables.push(domeMesh.geometry, domeMesh.material as THREE.Material);
      // Lush green earth floor + twin interior trees (green oak + blooming pink sakura!) + flowering shrubs
      const floorMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.94, rad * 0.94, 0.18, 20),
        makeSculptMat(0x22c55e, 'moss_turf', 0.85, 0.02, 0.02)
      );
      floorMesh.position.set(b.cx, 1.02, b.cz);
      group.add(floorMesh);
      disposables.push(floorMesh.geometry, floorMesh.material as THREE.Material);
      const trunkMat = makeSculptMat(0x5c3c24, 'bark', 0.86, 0.02, 0.02);
      const greenLeafMat = makeSculptMat(0x16a34a, 'foliage_leaf', 0.72, 0.02, 0.02);
      const sakuraLeafMat = makeSculptMat(0xf472b6, 'sakura_blossom', 0.58, 0.02, 0.02, 0xf472b6, 0.32);
      for (const [txOff, tzOff, sc, mat] of [
        [-rad * 0.34, -rad * 0.14, 1.08, greenLeafMat],
        [rad * 0.3, rad * 0.14, 1.0, sakuraLeafMat],
      ] as Array<[number, number, number, THREE.Material]>) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * sc, 0.32 * sc, 2.2 * sc, 8), trunkMat);
        trunk.position.set(b.cx + txOff, 2.1 * sc, b.cz + tzOff);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55 * sc, 1), mat);
        crown.position.set(b.cx + txOff, 3.65 * sc, b.cz + tzOff);
        group.add(trunk, crown);
        disposables.push(trunk.geometry, crown.geometry);
      }
      for (const [sxOff, szOff, sr, mat] of [
        [-rad * 0.12, rad * 0.42, 0.72, greenLeafMat],
        [rad * 0.42, -rad * 0.32, 0.68, sakuraLeafMat],
        [-rad * 0.48, rad * 0.25, 0.62, sakuraLeafMat],
      ] as Array<[number, number, number, THREE.Material]>) {
        const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(sr, 1), mat);
        shrub.position.set(b.cx + sxOff, 1.48, b.cz + szOff);
        group.add(shrub);
        disposables.push(shrub.geometry);
      }
      disposables.push(trunkMat, greenLeafMat, sakuraLeafMat);
      pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(rad * 1.06, 0.1, 6, 24), tx(b.cx, 0.2, b.cz, Math.PI / 2, 0, 0));
    } else if (role === 'space_lab') {
      // ID 7 — Laboratório de Pesquisa: cylindrical alloy bay + translucent violet containment capsule + glowing core!
      const h = 2.95;
      const rad = Math.min(b.w, b.d) * 0.45;
      pushNormalizedPart(primaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.96, rad * 1.06, h, 10), 1), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(accentBuckets[2 % accentBuckets.length], new THREE.TorusGeometry(rad * 1.0, 0.12, 6, 20), tx(b.cx, h - 0.12, b.cz, Math.PI / 2, 0, 0));
      pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.68, rad * 0.72, 0.45, 14), 1), tx(b.cx, h + 3.15, b.cz));
      pushNormalizedPart(trimBucket, new THREE.TorusGeometry(rad * 0.66, 0.13, 8, 18), tx(b.cx, h + 1.55, b.cz, Math.PI / 2, 0, 0));
      // Translucent glass containment chamber + vivid glowing violet plasma core inside
      const glassChamber = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.58, rad * 0.58, 3.0, 16),
        new THREE.MeshStandardMaterial({
          color: 0xf3e8ff,
          emissive: 0xa855f7,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.34,
          roughness: 0.08,
          metalness: 0.2,
          depthWrite: false,
        })
      );
      glassChamber.position.set(b.cx, h + 1.5, b.cz);
      const plasmaCore = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.28, rad * 0.28, 2.55, 12),
        new THREE.MeshStandardMaterial({
          color: 0xf5d0fe,
          emissive: 0xc026d3,
          emissiveIntensity: 2.25,
          roughness: 0.12,
        })
      );
      plasmaCore.position.set(b.cx, h + 1.5, b.cz);
      group.add(glassChamber, plasmaCore);
      disposables.push(glassChamber.geometry, glassChamber.material as THREE.Material, plasmaCore.geometry, plasmaCore.material as THREE.Material);
    } else if (role === 'space_ops') {
      // ID 4 — Centro de Operações: curved octagonal mission hall + glowing cyan holo arc + dual radar dishes
      const h = 3.1;
      const rad = Math.min(b.w, b.d) * 0.46;
      pushNormalizedPart(secondaryBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 1.0, rad * 1.12, h, 8), 1), tx(b.cx, h * 0.5, b.cz, 0, Math.PI / 8, 0));
      pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(rad * 0.72, rad * 0.84, 1.05, 8), 1), tx(b.cx, h + 0.5, b.cz, 0, Math.PI / 8, 0));
      pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(rad * 0.82, 0.13, 6, 20, Math.PI), tx(b.cx, h + 1.32, b.cz - b.d * 0.08, 0, 0, 0));
      pushNormalizedPart(accentBuckets[0], applyTriplanarUVs(new THREE.CylinderGeometry(0.95, 1.15, 1.65, 12), 1), tx(b.cx, h + 1.55, b.cz + b.d * 0.06));
      pushNormalizedPart(accentBuckets[2 % accentBuckets.length], new THREE.TorusGeometry(1.38, 0.08, 6, 18), tx(b.cx, h + 1.85, b.cz + b.d * 0.06, Math.PI / 2, 0, 0));
      for (const rx of [-rad * 0.62, rad * 0.62]) {
        pushNormalizedPart(trimBucket, new THREE.CylinderGeometry(0.08, 0.12, 1.4, 6), tx(b.cx + rx, h + 1.45, b.cz - rad * 0.25));
        pushNormalizedPart(trimBucket, new THREE.ConeGeometry(0.65, 0.38, 12, 1, true), tx(b.cx + rx, h + 2.15, b.cz - rad * 0.25, 0.65, 0, 0));
      }
    } else if (role === 'space_cargo') {
      // ID 9 — Depósito de Carga (distinct North & South bays!):
      const isNorth = b.cz < 50;
      const h = 2.45;
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.88, 0.22), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.BoxGeometry(b.w + 0.14, 0.14, b.d * 0.88 + 0.12), tx(b.cx, h - 0.12, b.cz));
      if (isNorth) {
        // North Cargo: stepped overhead loading gantry + stacked cyan & amber orbital shipping containers
        for (const ox of [-b.w * 0.36, b.w * 0.36]) {
          pushNormalizedPart(roofBucket, makeBeveledBoxGeo(0.7, 2.35, b.d * 0.78, 0.05), tx(b.cx + ox, h + 1.15, b.cz));
        }
        pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.84, 0.32, 0.62, 0.04), tx(b.cx, h + 2.35, b.cz));
        for (const ox of [-b.w * 0.22, 0, b.w * 0.22]) {
          for (const oz of [-b.d * 0.2, b.d * 0.2]) {
            pushNormalizedPart(
              Math.abs(ox) > 0.1 ? trimBucket : accentBuckets[1 % accentBuckets.length],
              makeBeveledBoxGeo(b.w * 0.2, 1.15, b.d * 0.32, 0.05),
              tx(b.cx + ox, h + 0.58, b.cz + oz)
            );
          }
        }
      } else {
        // South Cargo: twin horizontal cryogenic fuel silos + gantry bridge + caution cargo crates
        for (const oz of [-b.d * 0.22, b.d * 0.22]) {
          pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.CylinderGeometry(1.05, 1.05, b.w * 0.72, 14), 1), tx(b.cx - b.w * 0.08, h + 1.02, b.cz + oz, 0, 0, Math.PI / 2));
          pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(1.08, 0.09, 6, 16), tx(b.cx - b.w * 0.28, h + 1.02, b.cz + oz, 0, Math.PI / 2, 0));
          pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(1.08, 0.09, 6, 16), tx(b.cx + b.w * 0.12, h + 1.02, b.cz + oz, 0, Math.PI / 2, 0));
        }
        pushNormalizedPart(accentBuckets[1 % accentBuckets.length], makeBeveledBoxGeo(b.w * 0.2, 1.5, b.d * 0.62, 0.05), tx(b.cx + b.w * 0.34, h + 0.75, b.cz));
      }
    } else if (role === 'cyber_comms') {
      // ID 2 — Centro de Comunicações: stepped cyber tower + giant angled parabolic satellite dish + antenna mast
      const h = 4.2;
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.92, 0.08), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(Math.min(b.w, b.d) * 0.24, Math.min(b.w, b.d) * 0.3, 1.4, 10), 1), tx(b.cx - b.w * 0.14, h + 0.65, b.cz));
      // Parabolic satellite dish tilted skyward
      pushNormalizedPart(
        trimBucket,
        applyTriplanarUVs(new THREE.ConeGeometry(Math.min(b.w, b.d) * 0.34, 1.15, 16, 1, true), 1),
        tx(b.cx - b.w * 0.14, h + 2.0, b.cz, 0.55, 0.35, -0.25)
      );
      pushNormalizedPart(trimBucket, new THREE.CylinderGeometry(0.08, 0.12, 3.2, 6), tx(b.cx + b.w * 0.28, h + 1.6, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.BoxGeometry(b.w + 0.16, 0.18, b.d + 0.16), tx(b.cx, h - 0.16, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.SphereGeometry(0.35, 10, 8), tx(b.cx + b.w * 0.28, h + 3.25, b.cz));
    } else if (role === 'cyber_control') {
      // ID 3 — Torre de Controle: armored control complex + tall lattice radio spire + glowing radar ring
      const h = 3.85;
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.92, 0.08), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.56, 1.65, b.d * 0.56, 0.06), tx(b.cx, h + 0.8, b.cz));
      pushNormalizedPart(trimBucket, new THREE.CylinderGeometry(0.18, 0.55, 4.6, 4), tx(b.cx + b.w * 0.22, h + 3.0, b.cz, 0, Math.PI / 4, 0));
      pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(Math.min(b.w, b.d) * 0.28, 0.14, 8, 18), tx(b.cx, h + 1.75, b.cz, Math.PI / 2, 0, 0));
      pushNormalizedPart(accentBuckets[1 % accentBuckets.length], new THREE.BoxGeometry(b.w * 0.84, 0.26, 0.2), tx(b.cx, 1.75, b.cz + b.d * 0.5));
    } else if (role === 'cyber_security') {
      // ID 4 — Centro de Vigilância: fortress surveillance hub + glowing blue shield hologram emblem
      const h = 3.9;
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.92, 0.1), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.72, 0.95, b.d * 0.72, 0.06), tx(b.cx, h + 0.45, b.cz));
      const fz = b.facing === 'N' ? -b.d * 0.48 - 0.15 : b.d * 0.48 + 0.15;
      pushNormalizedPart(accentBuckets[0], makeBeveledBoxGeo(2.3, 2.5, 0.24, 0.08), tx(b.cx, h + 1.65, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.BoxGeometry(b.w * 0.82, 0.22, 0.18), tx(b.cx, 1.85, b.cz + fz));
      pushNormalizedPart(accentBuckets[0], new THREE.BoxGeometry(b.w + 0.14, 0.16, b.d + 0.14), tx(b.cx, h - 0.18, b.cz));
    } else if (role === 'cyber_power') {
      // ID 5 — Central de Energia: heavy plant hall + twin glowing cyan fusion reactor cylinders
      const h = 3.2;
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.95, h, b.d * 0.92, 0.08), tx(b.cx, h * 0.5, b.cz));
      for (const ox of [-b.w * 0.24, b.w * 0.24]) {
        pushNormalizedPart(accentBuckets[0], applyTriplanarUVs(new THREE.CylinderGeometry(1.55, 1.72, 3.1, 14), 1), tx(b.cx + ox, h + 1.5, b.cz));
        pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(1.85, 1.85, 0.36, 14), 1), tx(b.cx + ox, h + 3.1, b.cz));
        pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.TorusGeometry(1.75, 0.16, 8, 16), 1), tx(b.cx + ox, h + 1.5, b.cz, Math.PI / 2, 0, 0));
      }
    } else if (role === 'cyber_garage') {
      // ID 6 — Garagem de Mechas: wide armored bay + glowing magenta mecha-helm crest
      const h = 3.35;
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.92, 0.08), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.82, 0.72, b.d * 0.82, 0.06), tx(b.cx, h + 0.34, b.cz));
      // Twin angled mecha ear crests on roof
      for (const ox of [-1.25, 1.25]) {
        pushNormalizedPart(accentBuckets[1 % accentBuckets.length], makeBeveledBoxGeo(0.7, 1.45, 0.65, 0.05), tx(b.cx + ox, h + 1.2, b.cz, 0, 0, ox < 0 ? 0.28 : -0.28));
      }
      const fz = b.facing === 'N' ? -b.d * 0.48 : b.d * 0.48;
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.68, 2.05, 0.28, 0.04), tx(b.cx, 1.05, b.cz + fz));
      pushNormalizedPart(accentBuckets[1 % accentBuckets.length], new THREE.BoxGeometry(b.w + 0.14, 0.16, b.d + 0.14), tx(b.cx, h - 0.15, b.cz));
    } else if (role === 'cyber_lab') {
      // ID 7 — Laboratório Cibernético: glass lab block + glowing magenta holographic orb dome on roof
      const h = 4.15;
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w * 0.92, h, b.d * 0.9, 0.08), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(roofBucket, applyTriplanarUVs(new THREE.CylinderGeometry(Math.min(b.w, b.d) * 0.38, Math.min(b.w, b.d) * 0.42, 0.85, 12), 1), tx(b.cx, h + 0.42, b.cz));
      pushNormalizedPart(accentBuckets[1 % accentBuckets.length], new THREE.SphereGeometry(Math.min(b.w, b.d) * 0.34, 14, 10), tx(b.cx, h + 1.85, b.cz));
      pushNormalizedPart(accentBuckets[0], new THREE.TorusGeometry(Math.min(b.w, b.d) * 0.42, 0.12, 8, 18), tx(b.cx, h + 1.85, b.cz, 0.55, 0, 0.35));
    } else if (role === 'cyber_commercial') {
      // ID 8 — Distrito Comercial: vibrant neon arcade tower w/ glowing magenta billboard crown
      const h = 4.05;
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.92, 0.06), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.84, 0.65, b.d * 0.82, 0.04), tx(b.cx, h + 0.32, b.cz));
      const aCol = accentBuckets[1 % accentBuckets.length];
      pushNormalizedPart(aCol, makeBeveledBoxGeo(b.w * 0.68, 1.85, 0.32, 0.05), tx(b.cx, h + 1.45, b.cz));
      const fz = b.facing === 'N' ? -b.d * 0.48 - 0.12 : b.d * 0.48 + 0.12;
      pushNormalizedPart(aCol, new THREE.BoxGeometry(b.w * 0.86, 0.28, 0.18), tx(b.cx, 1.85, b.cz + fz));
      pushNormalizedPart(accentBuckets[0], new THREE.BoxGeometry(b.w + 0.14, 0.16, b.d + 0.14), tx(b.cx, h - 0.16, b.cz));
    } else {
      // `cyber_tower` — Neo Tokyo Neon wet skyscrapers w/ kanji blade signs & glowing window matrices!
      const h = b.isSkyline ? 6.2 + (b.heightScale - 1.4) * 3.8 : 2.8 + (b.heightScale - 0.85) * 3.2;
      pushNormalizedPart(
        b.tintIndex % 2 === 0 ? primaryBucket : secondaryBucket,
        new THREE.BoxGeometry(b.w * 0.94, h, b.d * 0.94),
        tx(b.cx, h * 0.5, b.cz),
        Math.max(1, Math.round(b.w * 0.25)),
        Math.max(1, Math.round(h * 0.35))
      );
      pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.66, b.isSkyline ? 1.4 : 0.75, b.d * 0.66, 0.05), tx(b.cx, h + 0.45, b.cz));
      pushNormalizedPart(trimBucket, new THREE.CylinderGeometry(0.04, 0.07, b.isSkyline ? 2.4 : 1.15, 6), tx(b.cx + b.w * 0.2, h + (b.isSkyline ? 1.8 : 1.0), b.cz));

      const aBucket = accentBuckets[(b.tintIndex + i) % accentBuckets.length];
      const signZ = b.facing === 'N' ? -b.d * 0.5 - 0.14 : b.d * 0.5 + 0.14;
      const signX = b.facing === 'E' ? b.w * 0.5 + 0.14 : b.facing === 'W' ? -b.w * 0.5 - 0.14 : 0;
      if (b.facing === 'S' || b.facing === 'N') {
        pushNormalizedPart(aBucket, new THREE.BoxGeometry(b.w * 0.76, 0.22, 0.14), tx(b.cx, 1.65, b.cz + signZ));
        const bladeH = Math.min(2.6, h * 0.52);
        pushNormalizedPart(
          aBucket,
          new THREE.BoxGeometry(0.18, bladeH, 0.4),
          tx(b.cx + (i % 2 === 0 ? b.w * 0.38 : -b.w * 0.38), 1.9 + bladeH * 0.5, b.cz + signZ * 1.12)
        );
      } else {
        pushNormalizedPart(aBucket, new THREE.BoxGeometry(0.14, 0.22, b.d * 0.76), tx(b.cx + signX, 1.65, b.cz));
      }
      pushNormalizedPart(aBucket, new THREE.BoxGeometry(b.w + 0.12, 0.12, b.d + 0.12), tx(b.cx, h - 0.12, b.cz));
    }
  }

  const isCyber = theme === 'cyberpunk';
  const rules = getBiomeInfraRules(theme);
  if (isCyber) {
    const cyberMaps = getCyberFacadeMaps();
    finalizeBucketMesh(
      primaryBucket,
      new THREE.MeshStandardMaterial({
        color: pal.facadePrimary,
        map: cyberMaps.map,
        emissive: 0xffffff,
        emissiveMap: cyberMaps.emissiveMap,
        emissiveIntensity: 0.92,
        roughness: 0.35,
        metalness: 0.42,
      }),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      secondaryBucket,
      new THREE.MeshStandardMaterial({
        color: pal.facadeSecondary,
        map: cyberMaps.map,
        emissive: 0xffffff,
        emissiveMap: cyberMaps.emissiveMap,
        emissiveIntensity: 0.88,
        roughness: 0.38,
        metalness: 0.38,
      }),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
  } else {
    finalizeBucketMesh(
      primaryBucket,
      makeSculptMat(pal.facadePrimary, pal.bldgSurface, 0.68, theme === 'factory' || theme === 'space_station' ? 0.55 : 0.1, 0.04),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
    finalizeBucketMesh(
      secondaryBucket,
      makeSculptMat(pal.facadeSecondary, pal.bldgSurface, 0.72, theme === 'factory' || theme === 'space_station' ? 0.5 : 0.1, 0.04),
      group,
      disposables,
      { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
    );
  }

  finalizeBucketMesh(
    roofBucket,
    makeSculptMat(pal.roofHex, theme === 'desert' ? 'gold_carved' : pal.bldgSurface, 0.48, theme === 'desert' ? 0.85 : 0.25, 0.03),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );

  finalizeBucketMesh(
    trimBucket,
    makeSculptMat(pal.trimHex, theme === 'desert' ? 'sandstone_carved' : 'riveted_iron', 0.52, theme === 'desert' ? 0.08 : 0.55, 0.03),
    group,
    disposables,
    { castShadow: shadowsEnabled }
  );

  for (let ni = 0; ni < accentBuckets.length; ni++) {
    const hex = pal.accentPalette[ni];
    finalizeBucketMesh(
      accentBuckets[ni],
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: rules.hasEmissiveAccents ? hex : 0x000000,
        emissiveIntensity: rules.hasEmissiveAccents ? (isCyber ? 1.85 : 1.15) : 0,
        roughness: 0.24,
      }),
      group,
      disposables
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. FENCES, ARCHES, GRAVES, SIGNALS, LAMPS & VEHICLES
// ─────────────────────────────────────────────────────────────────────────────

function toDecorPlacements(list: StoryWorldInfrastructureLayout['curbLights']): DecorPlacement[] {
  return list.map((p) => ({ x: p.x, z: p.z, rotY: p.rotY, scale: 1, tintIndex: p.tintIndex }));
}

function buildPerimeterFences(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  if (layout.fences.length === 0) return;
  const kind = layout.fences[0].kind;
  const bucket: THREE.BufferGeometry[] = [];
  const curbBucket: THREE.BufferGeometry[] = [];
  const glowBucket: THREE.BufferGeometry[] = [];

  for (let i = 0; i < layout.fences.length; i++) {
    const f = layout.fences[i];
    const len = f.length;
    if (kind === 'wrought_iron') {
      // Weathered stone curb plinth + spiked wrought-iron pickets + spearhead finials + scrollwork rails
      pushNormalizedPart(
        curbBucket,
        makeBeveledBoxGeo(f.axis === 'EW' ? len + 0.08 : 0.22, 0.16, f.axis === 'NS' ? len + 0.08 : 0.22, 0.025),
        tx(f.x, 0.08, f.z)
      );
      const spikes = Math.max(4, Math.round(len / 0.56));
      for (let s = 0; s < spikes; s++) {
        const ox = -len * 0.5 + (s / (spikes - 1)) * len;
        const px = f.x + (f.axis === 'EW' ? ox : 0);
        const pz = f.z + (f.axis === 'NS' ? ox : 0);
        pushNormalizedPart(bucket, new THREE.CylinderGeometry(0.028, 0.036, 0.84, 5), tx(px, 0.52, pz));
        pushNormalizedPart(bucket, new THREE.ConeGeometry(0.052, 0.18, 4), tx(px, 1.02, pz));
      }
      for (const ry of [0.28, 0.78]) {
        pushNormalizedPart(
          bucket,
          new THREE.BoxGeometry(f.axis === 'EW' ? len : 0.06, 0.055, f.axis === 'NS' ? len : 0.06),
          tx(f.x, ry, f.z)
        );
      }
      if (len >= 2.2) {
        const ringGeo = new THREE.TorusGeometry(0.14, 0.022, 5, 10);
        if (f.axis === 'NS') ringGeo.rotateY(Math.PI / 2);
        pushNormalizedPart(bucket, ringGeo, tx(f.x, 0.54, f.z));
      }
    } else {
      const posts = Math.max(2, Math.round(len / 2.0));
      for (let p = 0; p < posts; p++) {
        const ox = -len * 0.5 + (p / (posts - 1)) * len;
        pushNormalizedPart(
          bucket,
          new THREE.BoxGeometry(0.12, 0.66, 0.12),
          tx(f.x + (f.axis === 'EW' ? ox : 0), 0.33, f.z + (f.axis === 'NS' ? ox : 0))
        );
      }
      const railGeo = new THREE.BoxGeometry(f.axis === 'EW' ? len : 0.07, 0.08, f.axis === 'NS' ? len : 0.07);
      pushNormalizedPart(kind === 'energy_barrier' ? glowBucket : bucket, railGeo, tx(f.x, 0.52, f.z));
    }
  }

  const fenceMat =
    kind === 'wrought_iron'
      ? makeSculptMat(0x1b2029, 'riveted_iron', 0.44, 0.78, 0.025)
      : makeSculptMat(0xeab308, 'riveted_iron', 0.42, 0.45, 0.02);

  finalizeBucketMesh(bucket, fenceMat, group, disposables, { castShadow: shadowsEnabled });
  finalizeBucketMesh(
    curbBucket,
    makeSculptMat(0x3a4352, 'dark_slate', 0.82, 0.08, 0.03),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    glowBucket,
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.65, roughness: 0.2 }),
    group,
    disposables
  );
}

function buildCurbLights(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const placements = toDecorPlacements(layout.curbLights);
  if (placements.length === 0) return;

  const poleMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.36, 0.72, 0.02);
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  instantiateDecorBlueprint(
    {
      layers: [
        {
          material: poleMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.16, 0.22, 0.32, 8), 1), matrix: tx(0, 0.16, 0) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.065, 0.095, 2.75, 8), 1), matrix: tx(0, 1.52, 0) },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 2.8, 0), new THREE.Vector3(0, 3.08, 0.24), new THREE.Vector3(0, 3.0, 0.64)],
                0.052,
                0.036,
                6,
                6
              ),
            },
            { geometry: makeBeveledBoxGeo(0.24, 0.08, 0.4, 0.02), matrix: tx(0, 3.02, 0.64) },
          ],
        },
        {
          material: glowMat,
          parts: [{ geometry: makeBeveledBoxGeo(0.2, 0.08, 0.32, 0.02), matrix: tx(0, 2.95, 0.64) }],
        },
      ],
    },
    placements,
    group,
    disposables,
    shadowsEnabled
  );
}

function buildTrafficSignals(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const placements = toDecorPlacements(layout.signals);
  if (placements.length === 0) return;

  const mastMat = makeSculptMat(0x334155, 'riveted_iron', 0.38, 0.72, 0.02);
  const redMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.9, roughness: 0.2 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.9, roughness: 0.2 });

  instantiateDecorBlueprint(
    {
      layers: [
        {
          material: mastMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.32, 0.62, 0.32, 0.03), matrix: tx(0, 0.31, 0) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 8), 1), matrix: tx(0, 1.85, 0) },
            { geometry: makeBeveledBoxGeo(1.35, 0.09, 0.09, 0.02), matrix: tx(0.62, 3.25, 0) },
            { geometry: makeBeveledBoxGeo(0.24, 0.56, 0.2, 0.025), matrix: tx(0.95, 3.05, 0) },
          ],
        },
        {
          material: redMat,
          parts: [
            { geometry: new THREE.SphereGeometry(0.065, 8, 6), matrix: tx(0.95, 3.19, 0.11) },
            { geometry: new THREE.SphereGeometry(0.065, 8, 6), matrix: tx(0.95, 3.19, -0.11) },
          ],
        },
        {
          material: greenMat,
          parts: [
            { geometry: new THREE.SphereGeometry(0.065, 8, 6), matrix: tx(0.95, 2.94, 0.11) },
            { geometry: new THREE.SphereGeometry(0.065, 8, 6), matrix: tx(0.95, 2.94, -0.11) },
          ],
        },
      ],
    },
    placements,
    group,
    disposables,
    shadowsEnabled
  );
}

function buildOverheadArches(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const placements = toDecorPlacements(layout.overheadArches);
  if (placements.length === 0) return;

  const theme = layout.theme;
  const pal = THEME_STYLES[theme] || THEME_STYLES.cyberpunk;
  const rules = getBiomeInfraRules(theme);

  if (theme === 'candy_park') {
    // Sunny Continuous Curved Red-and-White Peppermint Candy-Cane Archways (ID 6, X: 30, 56, 76, 121 — ZERO lights/emissive glow!)
    const caneTex = getCandyTileTex('arch_cane_spiral_v2', '#fff5f7', '#e11d48', false);
    caneTex.repeat.set(6, 2);
    const caneMat = new THREE.MeshStandardMaterial({
      map: caneTex,
      roughness: 0.22,
      metalness: 0.06,
    });
    const biscuitBaseMat = makeSculptMat(0xd49a5c, 'wood_crate', 0.68, 0.02, 0.025);
    const frostingCollarMat = makeSculptMat(0xfff1f2, 'candy_sugar', 0.28, 0.04, 0.015);
    const mintBowMat = makeSculptMat(0x34d399, 'candy_sugar', 0.28, 0.04, 0.015);

    // Build continuous smooth semicircular arch spline from left plinth through crown to right plinth
    const archPts: THREE.Vector3[] = [];
    const spanX = 3.0;
    archPts.push(new THREE.Vector3(-spanX, 0.45, 0));
    archPts.push(new THREE.Vector3(-spanX, 2.35, 0));
    const arcSteps = 14;
    for (let s = 0; s <= arcSteps; s++) {
      const th = Math.PI - (s / arcSteps) * Math.PI;
      archPts.push(new THREE.Vector3(Math.cos(th) * spanX, 2.55 + Math.sin(th) * 2.75, 0));
    }
    archPts.push(new THREE.Vector3(spanX, 2.35, 0));
    archPts.push(new THREE.Vector3(spanX, 0.45, 0));
    const archCurve = new THREE.CatmullRomCurve3(archPts);
    const archTubeGeo = applyTriplanarUVs(new THREE.TubeGeometry(archCurve, 44, 0.34, 14, false), 0.75);

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: caneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: archTubeGeo },
              // Peppermint swirl crest medallion at arch apex
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 16), 1), matrix: tx(0, 5.45, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: biscuitBaseMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.06, 0.38, 1.06, 0.06), matrix: tx(-spanX, 0.19, 0) },
              { geometry: makeBeveledBoxGeo(1.06, 0.38, 1.06, 0.06), matrix: tx(spanX, 0.19, 0) },
            ],
          },
          {
            material: frostingCollarMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.39, 0.1, 8, 16), 1), matrix: tx(-spanX, 0.46, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.39, 0.1, 8, 16), 1), matrix: tx(spanX, 0.46, 0, Math.PI / 2, 0, 0) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.64, 0.075, 8, 18), 1), matrix: tx(0, 5.45, 0) },
            ],
          },
          {
            material: mintBowMat,
            castShadow: shadowsEnabled,
            parts: [
              // Sculpted mint-green ribbon bow flanking both legs + crest
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.2, 0.065, 6, 12), 1), matrix: tx(-0.72, 5.26, 0.16, 0.2, 0.3, 0.35, 1.25, 0.75, 0.6) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.2, 0.065, 6, 12), 1), matrix: tx(0.72, 5.26, 0.16, 0.2, -0.3, -0.35, 1.25, 0.75, 0.6) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.2, 0.065, 6, 12), 1), matrix: tx(-0.72, 5.26, -0.16, -0.2, -0.3, 0.35, 1.25, 0.75, 0.6) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.2, 0.065, 6, 12), 1), matrix: tx(0.72, 5.26, -0.16, -0.2, 0.3, -0.35, 1.25, 0.75, 0.6) },
            ],
          },
        ],
      },
      placements,
      group,
      disposables,
      shadowsEnabled
    );
    return;
  }

  if (theme === 'desert') {
    const stoneMat = makeSculptMat(0xd4b078, 'sandstone_carved', 0.72, 0.06, 0.035);
    const trimStoneMat = makeSculptMat(0xa67c46, 'sandstone_carved', 0.78, 0.05, 0.04);
    const goldEmblemMat = makeSculptMat(0xf5b318, 'gold_carved', 0.22, 0.88, 0.02);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb732 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: stoneMat,
            castShadow: shadowsEnabled,
            parts: [
              // Twin battered Egyptian pylon towers
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.68, 0.92, 4.35, 4), 1), matrix: tx(-3.2, 2.18, 0, 0, Math.PI / 4, 0, 1.15, 1, 0.95) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.68, 0.92, 4.35, 4), 1), matrix: tx(3.2, 2.18, 0, 0, Math.PI / 4, 0, 1.15, 1, 0.95) },
              // Grand carved architrave lintel spanning processional road
              { geometry: makeBeveledBoxGeo(7.6, 0.92, 1.02, 0.05), matrix: tx(0, 4.38, 0) },
            ],
          },
          {
            material: trimStoneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.62, 0.42, 1.44, 0.05), matrix: tx(-3.2, 0.21, 0) },
              { geometry: makeBeveledBoxGeo(1.62, 0.42, 1.44, 0.05), matrix: tx(3.2, 0.21, 0) },
              // Twin pylon cavetto cornice crowns & main roof cornice
              { geometry: makeBeveledBoxGeo(1.52, 0.30, 1.32, 0.04), matrix: tx(-3.2, 4.46, 0) },
              { geometry: makeBeveledBoxGeo(1.52, 0.30, 1.32, 0.04), matrix: tx(3.2, 4.46, 0) },
              { geometry: makeBeveledBoxGeo(8.2, 0.34, 1.24, 0.04), matrix: tx(0, 4.96, 0) },
              // Recessed carved wall niche strips on towers
              { geometry: makeBeveledBoxGeo(0.28, 2.8, 1.12, 0.02), matrix: tx(-3.2, 2.2, 0) },
              { geometry: makeBeveledBoxGeo(0.28, 2.8, 1.12, 0.02), matrix: tx(3.2, 2.2, 0) },
            ],
          },
          {
            material: goldEmblemMat,
            castShadow: shadowsEnabled,
            parts: [
              // Sculpted Winged Golden Sun Disc over central road span
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.46, 0.46, 1.16, 16), 1), matrix: tx(0, 4.38, 0, Math.PI / 2, 0, 0) },
              { geometry: makeBeveledBoxGeo(3.6, 0.22, 1.1, 0.025), matrix: tx(0, 4.42, 0) },
              { geometry: makeBeveledBoxGeo(2.8, 0.14, 1.06, 0.02), matrix: tx(0, 4.22, 0) },
              // Flanking brazier bowls atop pylon crowns
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.36, 0.2, 0.32, 8), 1), matrix: tx(-3.2, 4.78, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.36, 0.2, 0.32, 8), 1), matrix: tx(3.2, 4.78, 0) },
            ],
          },
          {
            material: flameMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.2, 0.5, 6), matrix: tx(-3.2, 5.14, 0) },
              { geometry: makeCrystalShardGeo(0.2, 0.5, 6), matrix: tx(3.2, 5.14, 0) },
            ],
          },
        ],
      },
      placements,
      group,
      disposables,
      shadowsEnabled
    );
    return;
  }

  if (theme === 'toxic_sewer') {
    // Ribbed Copper/Bronze Pipe Viaduct Arches flanking Estação de Purificação over Z=50..54 catwalk
    const darkSteelMat = makeSculptMat(0x28352d, 'riveted_iron', 0.52, 0.72, 0.03);
    const copperPipeMat = makeSculptMat(0xb45309, 'riveted_iron', 0.3, 0.82, 0.02);
    const bronzeBandMat = makeSculptMat(0xd97706, 'gold_carved', 0.26, 0.84, 0.02);
    const toxicGaugeMat = new THREE.MeshStandardMaterial({
      color: 0xa3e635,
      emissive: 0x84cc16,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const bandParts: DecorPart[] = [];
    for (let bx = -2.2; bx <= 2.2; bx += 0.88) {
      bandParts.push({
        geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.76, 0.76, 0.2, 14), 1),
        matrix: tx(bx, 3.65, 0, 0, 0, Math.PI / 2),
      });
    }
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: darkSteelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.15, 3.8, 1.15, 0.05), matrix: tx(-3.15, 1.9, 0) },
              { geometry: makeBeveledBoxGeo(1.15, 3.8, 1.15, 0.05), matrix: tx(3.15, 1.9, 0) },
              { geometry: makeBeveledBoxGeo(1.42, 0.45, 1.42, 0.05), matrix: tx(-3.15, 0.22, 0) },
              { geometry: makeBeveledBoxGeo(1.42, 0.45, 1.42, 0.05), matrix: tx(3.15, 0.22, 0) },
            ],
          },
          {
            material: copperPipeMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.64, 0.64, 6.4, 14), 1), matrix: tx(0, 3.65, 0, 0, 0, Math.PI / 2) },
            ],
          },
          {
            material: bronzeBandMat,
            castShadow: shadowsEnabled,
            parts: bandParts,
          },
          {
            material: toxicGaugeMat,
            parts: [
              { geometry: makeBeveledBoxGeo(1.6, 0.22, 0.14, 0.02), matrix: tx(0, 3.65, 0.66) },
              { geometry: makeBeveledBoxGeo(1.6, 0.22, 0.14, 0.02), matrix: tx(0, 3.65, -0.66) },
            ],
          },
        ],
      },
      placements,
      group,
      disposables,
      shadowsEnabled
    );
    return;
  }

  if (theme === 'ice_castle') {
    // Monumental Glacial Citadel Gatehouses (Variant 0) & Towering Winged Royal North/South Palace Gates (Variant 1)
    const slateMat = makeSculptMat(0x283e5c, 'dark_slate', 0.72, 0.14, 0.035);
    const frostStoneMat = makeSculptMat(0x5fa8f0, 'ice_crystal', 0.22, 0.14, 0.03);
    const snowCapMat = makeSculptMat(0xf0f9ff, 'snow_drift', 0.52, 0.03, 0.02);
    const goldMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.2, 0.85, 0.02);
    const bannerMat = makeSculptMat(0x1d4ed8, 'fabric_tatter', 0.6, 0.08, 0.02);
    const glowIceMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.85,
      roughness: 0.14,
    });
    const auroraGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf3e8ff,
      emissive: 0xc084fc,
      emissiveIntensity: 1.7,
      roughness: 0.16,
    });

    // Build shared arched voussoir curve parts + hanging soffit icicles
    const makeArchStoneParts = (spanHalf: number, springY: number, archH: number): {
      stone: DecorPart[];
      snow: DecorPart[];
      icicles: DecorPart[];
    } => {
      const stone: DecorPart[] = [];
      const snow: DecorPart[] = [];
      const icicles: DecorPart[] = [];
      const count = 11;
      for (let k = 0; k < count; k++) {
        const t = k / (count - 1);
        const ang = Math.PI * (1 - t);
        const ax = Math.cos(ang) * spanHalf;
        const ay = springY + Math.sin(ang) * archH;
        const rotZ = ang - Math.PI / 2;
        stone.push({
          geometry: makeBeveledBoxGeo(0.68, 0.72, 1.18, 0.04),
          matrix: tx(ax, ay, 0, 0, 0, rotZ),
        });
        snow.push({
          geometry: makeBeveledBoxGeo(0.74, 0.20, 1.24, 0.03),
          matrix: tx(Math.cos(ang) * (spanHalf + 0.34), springY + Math.sin(ang) * (archH + 0.36), 0, 0, 0, rotZ),
        });
        if (k >= 2 && k <= 8 && k % 2 === 0) {
          const ic = new THREE.ConeGeometry(0.09, 0.52, 5);
          ic.rotateX(Math.PI);
          icicles.push({
            geometry: ic,
            matrix: tx(Math.cos(ang) * (spanHalf - 0.36), springY + Math.sin(ang) * (archH - 0.34) - 0.22, 0.36),
          });
        }
      }
      return { stone, snow, icicles };
    };

    const stdArch = makeArchStoneParts(2.9, 2.75, 1.75);
    const royalArch = makeArchStoneParts(3.05, 2.85, 2.05);

    const archVariants: DecorBlueprint[] = [
      // Variant 0: Main West/East Avenue Arched Ice-Stone Gatehouse
      {
        layers: [
          {
            material: slateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.42, 0.45, 1.42, 0.04), matrix: tx(-3.1, 0.225, 0) },
              { geometry: makeBeveledBoxGeo(1.42, 0.45, 1.42, 0.04), matrix: tx(3.1, 0.225, 0) },
              ...stdArch.stone,
            ],
          },
          {
            material: frostStoneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.16, 3.65, 1.16, 0.05), matrix: tx(-3.1, 2.25, 0) },
              { geometry: makeBeveledBoxGeo(1.16, 3.65, 1.16, 0.05), matrix: tx(3.1, 2.25, 0) },
              { geometry: makeBeveledBoxGeo(7.6, 0.68, 1.12, 0.05), matrix: tx(0, 4.72, 0) },
            ],
          },
          {
            material: snowCapMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(8.1, 0.24, 1.28, 0.04), matrix: tx(0, 5.14, 0) },
              ...stdArch.snow,
            ],
          },
          {
            material: goldMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.46, 0.46, 1.24, 12), 1), matrix: tx(0, 4.55, 0, Math.PI / 2, 0, 0) },
            ],
          },
          {
            material: glowIceMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.42, 1.48, 6), matrix: tx(0, 5.82, 0) },
              { geometry: makeCrystalShardGeo(0.24, 0.96, 6), matrix: tx(-3.1, 4.56, 0) },
              { geometry: makeCrystalShardGeo(0.24, 0.96, 6), matrix: tx(3.1, 4.56, 0) },
              ...stdArch.icicles,
            ],
          },
        ],
      },
      // Variant 1: Monumental Royal North & South Ice Palace Gate (heroic crystal crown, twin banners & snowflake crest!)
      {
        layers: [
          {
            material: slateMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.56, 0.52, 1.56, 0.05), matrix: tx(-3.2, 0.26, 0) },
              { geometry: makeBeveledBoxGeo(1.56, 0.52, 1.56, 0.05), matrix: tx(3.2, 0.26, 0) },
              ...royalArch.stone,
            ],
          },
          {
            material: frostStoneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.26, 4.15, 1.24, 0.05), matrix: tx(-3.2, 2.58, 0) },
              { geometry: makeBeveledBoxGeo(1.26, 4.15, 1.24, 0.05), matrix: tx(3.2, 2.58, 0) },
              { geometry: makeBeveledBoxGeo(8.1, 0.88, 1.22, 0.05), matrix: tx(0, 5.18, 0) },
              { geometry: makeBeveledBoxGeo(4.4, 0.72, 1.05, 0.04), matrix: tx(0, 5.88, 0) },
            ],
          },
          {
            material: snowCapMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(8.5, 0.26, 1.38, 0.04), matrix: tx(0, 5.72, 0) },
              ...royalArch.snow,
            ],
          },
          {
            material: bannerMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.92, 2.15, 0.12, 0.02), matrix: tx(-4.85, 2.35, 0.52) },
              { geometry: makeBeveledBoxGeo(0.92, 2.15, 0.12, 0.02), matrix: tx(4.85, 2.35, 0.52) },
              { geometry: makeBeveledBoxGeo(0.92, 2.15, 0.12, 0.02), matrix: tx(-4.85, 2.35, -0.52) },
              { geometry: makeBeveledBoxGeo(0.92, 2.15, 0.12, 0.02), matrix: tx(4.85, 2.35, -0.52) },
            ],
          },
          {
            material: goldMat,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.68, 0.09, 6, 14), 1), matrix: tx(0, 5.05, 0.64) },
              { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.68, 0.09, 6, 14), 1), matrix: tx(0, 5.05, -0.64) },
            ],
          },
          {
            material: glowIceMat,
            parts: [
              // Towering central & flanking crystal palace crown spikes
              { geometry: makeCrystalShardGeo(0.62, 2.55, 6), matrix: tx(0, 7.15, 0) },
              { geometry: makeCrystalShardGeo(0.42, 1.85, 6), matrix: tx(-1.15, 6.42, 0, 0, 0, 0.22) },
              { geometry: makeCrystalShardGeo(0.42, 1.85, 6), matrix: tx(1.15, 6.42, 0, 0, 0, -0.22) },
              { geometry: makeCrystalShardGeo(0.32, 1.38, 5), matrix: tx(-2.15, 5.95, 0, 0, 0, 0.34) },
              { geometry: makeCrystalShardGeo(0.32, 1.38, 5), matrix: tx(2.15, 5.95, 0, 0, 0, -0.34) },
              // Glowing 3D cross-arm snowflake keystone emblem
              { geometry: makeBeveledBoxGeo(0.16, 1.05, 0.12, 0.01), matrix: tx(0, 5.05, 0.68) },
              { geometry: makeBeveledBoxGeo(0.16, 1.05, 0.12, 0.01), matrix: tx(0, 5.05, 0.68, 0, 0, Math.PI / 3) },
              { geometry: makeBeveledBoxGeo(0.16, 1.05, 0.12, 0.01), matrix: tx(0, 5.05, 0.68, 0, 0, -Math.PI / 3) },
              ...royalArch.icicles,
            ],
          },
          {
            material: auroraGlowMat,
            parts: [
              { geometry: makeCrystalShardGeo(0.32, 1.36, 6), matrix: tx(-3.2, 5.25, 0) },
              { geometry: makeCrystalShardGeo(0.32, 1.36, 6), matrix: tx(3.2, 5.25, 0) },
            ],
          },
        ],
      },
    ];

    instantiateDecorVariants(archVariants, placements, group, disposables, shadowsEnabled);
    return;
  }

  if (theme === 'haunted_graveyard') {
    // Ornate Gothic Cathedral & Wrought-Iron Cemetery Gate Archways w/ Violet Lantern Finials
    const stoneMat = makeSculptMat(0x475569, 'dark_slate', 0.8, 0.12, 0.04);
    const ironMat = makeSculptMat(0x1f2937, 'riveted_iron', 0.44, 0.78, 0.03);
    const violetGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.95,
      roughness: 0.18,
    });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: stoneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.18, 4.35, 1.12, 0.05), matrix: tx(-3.1, 2.18, 0) },
              { geometry: makeBeveledBoxGeo(1.18, 4.35, 1.12, 0.05), matrix: tx(3.1, 2.18, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.75, 1.25, 4), 1), matrix: tx(-3.1, 4.95, 0, 0, Math.PI / 4, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.75, 1.25, 4), 1), matrix: tx(3.1, 4.95, 0, 0, Math.PI / 4, 0) },
              { geometry: makeBeveledBoxGeo(7.5, 0.78, 0.88, 0.05), matrix: tx(0, 4.42, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.65, 1.5, 4), 1), matrix: tx(0, 5.5, 0, 0, Math.PI / 4, 0) },
            ],
          },
          {
            material: ironMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.42, 0.44, 1.32, 0.05), matrix: tx(-3.1, 0.22, 0) },
              { geometry: makeBeveledBoxGeo(1.42, 0.44, 1.32, 0.05), matrix: tx(3.1, 0.22, 0) },
              {
                geometry: makeTaperedTubeGeo(
                  [new THREE.Vector3(-2.6, 3.3, 0), new THREE.Vector3(-1.4, 4.18, 0), new THREE.Vector3(0, 4.38, 0), new THREE.Vector3(1.4, 4.18, 0), new THREE.Vector3(2.6, 3.3, 0)],
                  0.14,
                  0.14,
                  16,
                  8
                ),
              },
              { geometry: makeBeveledBoxGeo(0.18, 0.92, 0.18, 0.02), matrix: tx(0, 6.25, 0) },
              { geometry: makeBeveledBoxGeo(0.58, 0.16, 0.16, 0.02), matrix: tx(0, 6.45, 0) },
            ],
          },
          {
            material: violetGlowMat,
            parts: [
              { geometry: makeBeveledBoxGeo(0.38, 0.5, 0.38, 0.03), matrix: tx(-3.1, 3.92, 0.58) },
              { geometry: makeBeveledBoxGeo(0.38, 0.5, 0.38, 0.03), matrix: tx(3.1, 3.92, 0.58) },
              { geometry: makeBeveledBoxGeo(0.38, 0.5, 0.38, 0.03), matrix: tx(-3.1, 3.92, -0.58) },
              { geometry: makeBeveledBoxGeo(0.38, 0.5, 0.38, 0.03), matrix: tx(3.1, 3.92, -0.58) },
              { geometry: makeBeveledBoxGeo(0.82, 0.42, 0.96, 0.03), matrix: tx(0, 4.44, 0) },
            ],
          },
        ],
      },
      placements,
      group,
      disposables,
      shadowsEnabled
    );
    return;
  }

  if (theme === 'space_station') {
    // Sleek curved Titanium Orbital Ring Arch Gates (variant 0) & Violet Collar Rings (variant 1)
    const titaniumMat = makeSculptMat(0x94a3b8, 'imperial_alloy', 0.28, 0.84, 0.02);
    const alloyMat = makeSculptMat(0x1e293b, 'cyber_carbon', 0.36, 0.78, 0.02);
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.15,
      roughness: 0.14,
    });
    const violetGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf3e8ff,
      emissive: 0xa855f7,
      emissiveIntensity: 2.05,
      roughness: 0.16,
    });

    const ringGatePlacements: DecorPlacement[] = [];
    const collarPlacements: DecorPlacement[] = [];
    for (let i = 0; i < layout.overheadArches.length; i++) {
      const a = layout.overheadArches[i];
      const p: DecorPlacement = { x: a.x, z: a.z, rotY: a.rotY, scale: 1, tintIndex: a.tintIndex };
      if (a.variant === 1) collarPlacements.push(p);
      else ringGatePlacements.push(p);
    }

    if (ringGatePlacements.length > 0) {
      instantiateDecorBlueprint(
        {
          layers: [
            {
              material: alloyMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.48, 0.62, 0.5, 8), 1), matrix: tx(-3.2, 0.25, 0) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.48, 0.62, 0.5, 8), 1), matrix: tx(3.2, 0.25, 0) },
              ],
            },
            {
              material: titaniumMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: new THREE.TorusGeometry(3.2, 0.28, 10, 28, Math.PI), matrix: tx(0, 0.45, 0, 0, 0, 0) },
                { geometry: new THREE.TorusGeometry(3.48, 0.12, 8, 28, Math.PI), matrix: tx(0, 0.45, 0, 0, 0, 0) },
              ],
            },
            {
              material: cyanGlowMat,
              parts: [
                { geometry: new THREE.TorusGeometry(2.92, 0.08, 6, 28, Math.PI), matrix: tx(0, 0.45, 0, 0, 0, 0) },
                { geometry: new THREE.SphereGeometry(0.24, 8, 6), matrix: tx(0, 3.85, 0) },
              ],
            },
          ],
        },
        ringGatePlacements,
        group,
        disposables,
        shadowsEnabled
      );
    }

    if (collarPlacements.length > 0) {
      instantiateDecorBlueprint(
        {
          layers: [
            {
              material: alloyMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.38, 0.48, 0.42, 8), 1), matrix: tx(-2.85, 0.21, 0) },
                { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.38, 0.48, 0.42, 8), 1), matrix: tx(2.85, 0.21, 0) },
              ],
            },
            {
              material: titaniumMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: new THREE.TorusGeometry(2.85, 0.2, 8, 24, Math.PI), matrix: tx(0, 0.4, 0, 0, 0, 0) },
              ],
            },
            {
              material: violetGlowMat,
              parts: [
                { geometry: new THREE.TorusGeometry(2.62, 0.075, 6, 24, Math.PI), matrix: tx(0, 0.4, 0, 0, 0, 0) },
              ],
            },
          ],
        },
        collarPlacements,
        group,
        disposables,
        shadowsEnabled
      );
    }
    return;
  }

  if (theme === 'factory') {
    // Integrated Sliding Industrial Sector Doors (variant 0: Bay Door, variant 1: Main Central Blast Door,
    // variant 2: Overhead Steel Bridge Crane Gantry)
    const darkSteelMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.4, 0.84, 0.03);
    const frameSteelMat = makeSculptMat(0x475569, 'riveted_iron', 0.38, 0.78, 0.03);
    const hazardMat = makeSculptMat(0xf59e0b, 'riveted_iron', 0.42, 0.35, 0.02);
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.14,
    });
    const amberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.18,
    });

    const bayDoorPlacements: DecorPlacement[] = [];
    const mainDoorPlacements: DecorPlacement[] = [];
    const gantryPlacements: DecorPlacement[] = [];
    for (let i = 0; i < layout.overheadArches.length; i++) {
      const a = layout.overheadArches[i];
      const p: DecorPlacement = { x: a.x, z: a.z, rotY: a.rotY, scale: 1, tintIndex: a.tintIndex };
      if (a.variant === 1) mainDoorPlacements.push(p);
      else if (a.variant === 2) gantryPlacements.push(p);
      else bayDoorPlacements.push(p);
    }

    const makeSlidingDoorBp = (halfClear: number, doorH: number): DecorBlueprint => ({
      layers: [
        {
          material: darkSteelMat,
          castShadow: shadowsEnabled,
          parts: [
            // Twin side stanchions + retracted sliding door leaves parted neatly at flanks
            { geometry: makeBeveledBoxGeo(0.74, doorH, 1.12, 0.04), matrix: tx(-halfClear - 0.36, doorH * 0.5, 0) },
            { geometry: makeBeveledBoxGeo(0.74, doorH, 1.12, 0.04), matrix: tx(halfClear + 0.36, doorH * 0.5, 0) },
            { geometry: makeBeveledBoxGeo(halfClear * 2 + 1.6, 0.62, 1.18, 0.04), matrix: tx(0, doorH + 0.3, 0) },
          ],
        },
        {
          material: frameSteelMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.45, doorH - 0.2, 0.38, 0.02), matrix: tx(-halfClear + 0.16, (doorH - 0.2) * 0.5, 0) },
            { geometry: makeBeveledBoxGeo(0.45, doorH - 0.2, 0.38, 0.02), matrix: tx(halfClear - 0.16, (doorH - 0.2) * 0.5, 0) },
          ],
        },
        {
          material: hazardMat,
          parts: [
            { geometry: makeBeveledBoxGeo(0.22, doorH * 0.65, 1.18, 0.02), matrix: tx(-halfClear - 0.36, doorH * 0.36, 0) },
            { geometry: makeBeveledBoxGeo(0.22, doorH * 0.65, 1.18, 0.02), matrix: tx(halfClear + 0.36, doorH * 0.36, 0) },
          ],
        },
        {
          material: cyanGlowMat,
          parts: [
            { geometry: makeBeveledBoxGeo(halfClear * 1.45, 0.18, 1.24, 0.02), matrix: tx(0, doorH + 0.12, 0) },
            { geometry: makeBeveledBoxGeo(0.14, doorH * 0.68, 0.42, 0.01), matrix: tx(-halfClear + 0.32, doorH * 0.45, 0) },
            { geometry: makeBeveledBoxGeo(0.14, doorH * 0.68, 0.42, 0.01), matrix: tx(halfClear - 0.32, doorH * 0.45, 0) },
          ],
        },
        {
          material: amberGlowMat,
          parts: [{ geometry: makeBeveledBoxGeo(0.95, 0.16, 1.24, 0.02), matrix: tx(0, doorH + 0.52, 0) }],
        },
      ],
    });

    if (bayDoorPlacements.length > 0) {
      instantiateDecorBlueprint(makeSlidingDoorBp(2.1, 2.75), bayDoorPlacements, group, disposables, shadowsEnabled);
    }
    if (mainDoorPlacements.length > 0) {
      instantiateDecorBlueprint(makeSlidingDoorBp(2.65, 3.15), mainDoorPlacements, group, disposables, shadowsEnabled);
    }
    if (gantryPlacements.length > 0) {
      instantiateDecorBlueprint(
        {
          layers: [
            {
              material: darkSteelMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: makeBeveledBoxGeo(0.55, 4.4, 0.55, 0.04), matrix: tx(-3.2, 2.2, 0) },
                { geometry: makeBeveledBoxGeo(0.55, 4.4, 0.55, 0.04), matrix: tx(3.2, 2.2, 0) },
                { geometry: makeBeveledBoxGeo(7.1, 0.48, 0.66, 0.04), matrix: tx(0, 4.45, 0) },
              ],
            },
            {
              material: hazardMat,
              castShadow: shadowsEnabled,
              parts: [
                { geometry: makeBeveledBoxGeo(6.8, 0.24, 0.72, 0.02), matrix: tx(0, 4.18, 0) },
                { geometry: makeBeveledBoxGeo(0.82, 0.42, 0.78, 0.03), matrix: tx(0, 3.92, 0) },
              ],
            },
            {
              material: cyanGlowMat,
              parts: [{ geometry: makeBeveledBoxGeo(2.8, 0.14, 0.74, 0.01), matrix: tx(0, 4.45, 0) }],
            },
          ],
        },
        gantryPlacements,
        group,
        disposables,
        shadowsEnabled
      );
    }
    return;
  }

  const pillarMat = makeSculptMat(
    theme === 'cyberpunk' ? 0xdc2626 : pal.facadePrimary,
    pal.bldgSurface,
    0.55,
    0.45,
    0.02
  );
  const darkCapMat = makeSculptMat(pal.roofHex, 'dark_slate', 0.48, 0.35, 0.02);
  const trimBeamMat = rules.hasEmissiveAccents
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: pal.accentPalette[0],
        emissiveIntensity: theme === 'cyberpunk' ? 1.85 : 1.0,
        roughness: 0.2,
      })
    : makeSculptMat(pal.trimHex, pal.bldgSurface, 0.42, 0.3, 0.02);

  instantiateDecorBlueprint(
    {
      layers: [
        {
          material: pillarMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.3, 4.4, 10), 1), matrix: tx(-3.0, 2.2, 0) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.3, 4.4, 10), 1), matrix: tx(3.0, 2.2, 0) },
            { geometry: makeBeveledBoxGeo(6.8, 0.28, 0.38, 0.04), matrix: tx(0, 3.85, 0) },
          ],
        },
        {
          material: darkCapMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.75, 0.45, 0.75, 0.05), matrix: tx(-3.0, 0.22, 0) },
            { geometry: makeBeveledBoxGeo(0.75, 0.45, 0.75, 0.05), matrix: tx(3.0, 0.22, 0) },
            { geometry: makeBeveledBoxGeo(7.6, 0.34, 0.56, 0.05), matrix: tx(0, 4.55, 0) },
          ],
        },
        {
          material: trimBeamMat,
          parts: [{ geometry: makeBeveledBoxGeo(4.8, 0.4, 0.24, 0.03), matrix: tx(0, 4.2, 0) }],
        },
      ],
    },
    placements,
    group,
    disposables,
    shadowsEnabled
  );
}

function buildAvenuePlanters(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const placements = toDecorPlacements(layout.avenueTrees);
  if (placements.length === 0) return;
  const pal = THEME_STYLES[layout.theme] || THEME_STYLES.cyberpunk;

  instantiateDecorBlueprint(
    {
      layers: [
        {
          material: makeSculptMat(pal.padFill, 'dark_slate', 0.68, 0.15, 0.02),
          castShadow: shadowsEnabled,
          parts: [{ geometry: makeBeveledBoxGeo(1.06, 0.34, 1.06, 0.05), matrix: tx(0, 0.17, 0) }],
        },
        {
          material: makeSculptMat(0x5c3c24, 'bark', 0.85, 0.04, 0.03),
          castShadow: shadowsEnabled,
          parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.11, 0.16, 1.55, 7), 1), matrix: tx(0, 1.02, 0) }],
        },
        {
          material: makeSculptMat(0xf472b6, 'sakura_blossom', 0.58, 0.04, 0.02, 0xf472b6, 0.25),
          castShadow: shadowsEnabled,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.66, 1), 1), matrix: tx(0, 2.02, 0, 0, 0.3, 0, 1.12, 0.88, 1.12) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.46, 1), 1), matrix: tx(0.28, 2.24, -0.18, 0.2, 0, 0, 1.05, 0.82, 1.05) },
          ],
        },
      ],
    },
    placements,
    group,
    disposables,
    shadowsEnabled
  );
}

function buildThemedStreetAndPlotProps(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const pal = THEME_STYLES[layout.theme] || THEME_STYLES.cyberpunk;

  // Gothic Cemetery Tombstones, Celtic Crosses, Broken Steles & Kerbed Tombs (`variant === 50..55`)
  const graves = layout.themedProps.filter((p) => p.variant >= 50 && p.variant <= 55);
  if (graves.length > 0) {
    const stoneMat = makeSculptMat(0xffffff, 'dark_slate', 0.80, 0.08, 0.035);
    const soilMat = makeSculptMat(0x2a2321, 'rock_stratified', 0.94, 0.02, 0.03);
    const mossMat = makeSculptMat(0x3a4d36, 'moss_turf', 0.92, 0.0, 0.025);
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0xa855f7,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    });
    const candleMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });
    const palette = [0x64748b, 0x475569, 0x5c6674, 0x52525b];

    // 50: Tall Gothic Arched Headstone w/ carved cross relief & flickering candle
    const bp50: DecorBlueprint = {
      tintPalette: palette,
      layers: [
        {
          material: soilMat,
          parts: [{ geometry: makeBeveledBoxGeo(0.76, 0.14, 0.92, 0.04), matrix: tx(0, 0.07, 0.22) }],
        },
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.74, 0.20, 0.42, 0.03), matrix: tx(0, 0.10, -0.14) },
            { geometry: makeBeveledBoxGeo(0.56, 0.88, 0.22, 0.04), matrix: tx(0, 0.64, -0.14) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8), 1), matrix: tx(0, 1.08, -0.14, Math.PI / 2, 0, 0) },
          ],
        },
        {
          material: runeMat,
          parts: [
            { geometry: makeBeveledBoxGeo(0.10, 0.36, 0.04, 0.01), matrix: tx(0, 0.72, -0.02) },
            { geometry: makeBeveledBoxGeo(0.24, 0.09, 0.04, 0.01), matrix: tx(0, 0.80, -0.02) },
          ],
        },
        {
          material: candleMat,
          parts: [{ geometry: new THREE.CylinderGeometry(0.035, 0.045, 0.14, 6), matrix: tx(0.22, 0.22, 0.04) }],
        },
      ],
    };

    // 51: Celtic Stone Ring-Cross Monument on stepped plinth w/ mossy mound
    const bp51: DecorBlueprint = {
      tintPalette: palette,
      layers: [
        {
          material: mossMat,
          parts: [{ geometry: makeFracturedRockGeo(0.32, 31, 0.35, 5), matrix: tx(-0.18, 0.14, 0.12) }],
        },
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.72, 0.20, 0.52, 0.03), matrix: tx(0, 0.10, 0) },
            { geometry: makeBeveledBoxGeo(0.20, 1.06, 0.18, 0.03), matrix: tx(0, 0.72, -0.06, -0.05, 0, 0.03) },
            { geometry: makeBeveledBoxGeo(0.62, 0.17, 0.17, 0.03), matrix: tx(0, 0.94, -0.06, -0.05, 0, 0.03) },
            { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.19, 0.04, 6, 12), 1), matrix: tx(0, 0.94, -0.06, -0.05, 0, 0) },
          ],
        },
      ],
    };

    // 52: Weathered Inscribed Stele Slab w/ iron corner bollards
    const bp52: DecorBlueprint = {
      tintPalette: palette,
      layers: [
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.84, 0.16, 0.62, 0.03), matrix: tx(0, 0.08, 0) },
            { geometry: makeBeveledBoxGeo(0.66, 0.72, 0.20, 0.04), matrix: tx(0, 0.52, -0.10) },
            { geometry: makeBeveledBoxGeo(0.74, 0.14, 0.26, 0.03), matrix: tx(0, 0.92, -0.10) },
          ],
        },
        {
          material: candleMat,
          parts: [{ geometry: new THREE.CylinderGeometry(0.04, 0.045, 0.15, 6), matrix: tx(-0.20, 0.24, 0.14) }],
        },
      ],
    };

    // 53: Fractured Leaning Broken Obelisk / Cracked Stele
    const bp53: DecorBlueprint = {
      tintPalette: palette,
      layers: [
        {
          material: mossMat,
          parts: [{ geometry: makeFracturedRockGeo(0.28, 73, 0.38, 5), matrix: tx(0.14, 0.12, 0.18) }],
        },
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.70, 0.22, 0.70, 0.04), matrix: tx(0, 0.11, 0) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.16, 0.24, 0.92, 4), 1), matrix: tx(0, 0.64, 0, 0.06, Math.PI / 4, -0.14) },
            { geometry: makeFracturedRockGeo(0.22, 19, 0.42, 5), matrix: tx(-0.24, 0.16, 0.26) },
          ],
        },
      ],
    };

    // 54: Raised Kerbed Stone Box Tomb / Sarcophagus Slab w/ skull crest
    const bp54: DecorBlueprint = {
      tintPalette: palette,
      layers: [
        {
          material: soilMat,
          parts: [{ geometry: makeBeveledBoxGeo(0.84, 0.18, 1.06, 0.03), matrix: tx(0, 0.09, 0) }],
        },
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.72, 0.34, 0.98, 0.04), matrix: tx(0, 0.32, 0) },
            { geometry: makeBeveledBoxGeo(0.58, 0.14, 0.84, 0.04), matrix: tx(0, 0.56, 0) },
            { geometry: applyTriplanarUVs(makeOrganicSkullGeo(0.12, 0.11, 0.13, 0.2, 0.1), 1), matrix: tx(0, 0.72, 0.22) },
          ],
        },
      ],
    };

    // 55: Mourning Urn / Memorial Column Plinth
    const bp55: DecorBlueprint = {
      tintPalette: palette,
      layers: [
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.68, 0.22, 0.68, 0.04), matrix: tx(0, 0.11, 0) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.18, 0.24, 0.62, 8), 1), matrix: tx(0, 0.52, 0) },
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.21, 8, 6), 1), matrix: tx(0, 0.96, 0, 0, 0, 0, 0.92, 1.24, 0.92) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.14, 0.09, 0.16, 8), 1), matrix: tx(0, 1.24, 0) },
          ],
        },
        {
          material: runeMat,
          parts: [{ geometry: new THREE.TorusGeometry(0.19, 0.025, 5, 12), matrix: tx(0, 0.82, 0, Math.PI / 2, 0, 0) }],
        },
      ],
    };

    const graveBps = [bp50, bp51, bp52, bp53, bp54, bp55];
    for (let v = 50; v <= 55; v++) {
      const subset = graves.filter((p) => p.variant === v);
      if (subset.length > 0) {
        instantiateDecorBlueprint(graveBps[v - 50], toDecorPlacements(subset), group, disposables, shadowsEnabled);
      }
    }
  }

  // Cemetery plot corner stone piers (`variant === 98`) with gothic urn & dim candle glow
  const posts = layout.themedProps.filter((p) => p.variant === 98);
  if (posts.length > 0) {
    instantiateDecorBlueprint(
      {
        tintPalette: [0x475569, 0x3b4454, 0x525d6e],
        layers: [
          {
            material: makeSculptMat(0xffffff, 'dark_slate', 0.80, 0.08, 0.035),
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.66, 0.24, 0.66, 0.04), matrix: tx(0, 0.12, 0) },
              { geometry: makeBeveledBoxGeo(0.50, 1.04, 0.50, 0.04), matrix: tx(0, 0.76, 0) },
              { geometry: makeBeveledBoxGeo(0.62, 0.16, 0.62, 0.03), matrix: tx(0, 1.34, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.32, 0.36, 4), 1), matrix: tx(0, 1.60, 0, 0, Math.PI / 4, 0) },
            ],
          },
        ],
      },
      toDecorPlacements(posts),
      group,
      disposables,
      shadowsEnabled
    );
  }

  // Cyberpunk urban kiosks (`variant === 0 || 1`)
  const kiosks = layout.themedProps.filter((p) => p.variant === 0 || p.variant === 1);
  if (kiosks.length > 0) {
    const bodyMat = makeSculptMat(0xffffff, 'imperial_alloy', 0.44, 0.48, 0.02);
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: pal.accentPalette[0],
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    const kioskBp: DecorBlueprint = {
      tintPalette: [0x22d3ee, 0xf43f5e, 0xfacc15, 0x94a3b8],
      layers: [
        { material: bodyMat, castShadow: shadowsEnabled, parts: [{ geometry: makeBeveledBoxGeo(0.76, 1.38, 0.56, 0.04), matrix: tx(0, 0.69, 0) }] },
        { material: screenMat, parts: [{ geometry: makeBeveledBoxGeo(0.56, 0.68, 0.08, 0.02), matrix: tx(0, 0.86, 0.27) }] },
      ],
    };
    instantiateDecorBlueprint(kioskBp, toDecorPlacements(kiosks), group, disposables, shadowsEnabled);
  }
}

function buildBiomeVehicles(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const placements = toDecorPlacements(layout.vehicles);
  if (placements.length === 0) return;
  const theme = layout.theme;
  const pal = THEME_STYLES[theme] || THEME_STYLES.cyberpunk;
  const rules = getBiomeInfraRules(theme);
  if (!rules.hasVehicles) return;

  const isCyber = theme === 'cyberpunk';
  const isSpace = theme === 'space_station';
  const isFactory = theme === 'factory';

  if (theme === 'candy_park') {
    // 6 Distinct Specialty Candy Parade Carts (ID 7 — Lollipops, Cupcakes, Bonbons, Chocolate, Cotton-Candy, Ice-Cream/Sprinkles — ZERO lights/neon!)
    const whiteSugarMat = makeSculptMat(0xfff5f7, 'candy_sugar', 0.4, 0.04, 0.02);
    const biscuitFrameMat = makeSculptMat(0xd49a5c, 'wood_crate', 0.68, 0.02, 0.025);
    const chocoBodyMat = makeSculptMat(0x5c341b, 'candy_sugar', 0.48, 0.04, 0.02);
    const pinkCanopyMat = new THREE.MeshStandardMaterial({
      map: getCandyTileTex('cart_canopy_pink', '#fff1f2', '#f43f5e', false),
      roughness: 0.44,
    });
    const mintCanopyMat = new THREE.MeshStandardMaterial({
      map: getCandyTileTex('cart_canopy_mint', '#f0fdfa', '#06b6d4', true),
      roughness: 0.44,
    });
    const lemonCanopyMat = new THREE.MeshStandardMaterial({
      map: getCandyTileTex('cart_canopy_lemon', '#fefce8', '#f59e0b', false),
      roughness: 0.44,
    });
    const wheelMat = makeSculptMat(0xf472b6, 'candy_sugar', 0.36, 0.04, 0.02);
    const pinkTreatMat = makeSculptMat(0xf472b6, 'candy_sugar', 0.2, 0.05, 0.01);
    const mintTreatMat = makeSculptMat(0x34d399, 'candy_sugar', 0.22, 0.05, 0.01);
    const cherryTreatMat = makeSculptMat(0xe11d48, 'candy_sugar', 0.14, 0.08, 0.01);
    const lemonTreatMat = makeSculptMat(0xfacc15, 'candy_sugar', 0.22, 0.05, 0.01);

    const makeBaseChassis = (): DecorPart[] => [
      // Wafer chassis apron + push handle bar
      { geometry: makeBeveledBoxGeo(1.96, 0.56, 0.96, 0.05), matrix: tx(0, 0.56, 0) },
      { geometry: makeBeveledBoxGeo(2.08, 0.12, 1.04, 0.03), matrix: tx(0, 0.86, 0) },
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.038, 0.038, 0.84, 6), 1), matrix: tx(-1.14, 0.78, 0, Math.PI / 2, 0, 0) },
      { geometry: makeBeveledBoxGeo(0.24, 0.06, 0.06, 0.015), matrix: tx(-1.02, 0.78, 0.38) },
      { geometry: makeBeveledBoxGeo(0.24, 0.06, 0.06, 0.015), matrix: tx(-1.02, 0.78, -0.38) },
      // 4 canopy posts
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.042, 0.042, 0.86, 6), 1), matrix: tx(-0.82, 1.32, 0.38) },
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.042, 0.042, 0.86, 6), 1), matrix: tx(0.82, 1.32, 0.38) },
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.042, 0.042, 0.86, 6), 1), matrix: tx(-0.82, 1.32, -0.38) },
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.042, 0.042, 0.86, 6), 1), matrix: tx(0.82, 1.32, -0.38) },
    ];
    const makeWheels = (): DecorPart[] => [
      { geometry: makeSpokedGearGeo(0.29, 0.09, 0.12, 8), matrix: tx(-0.68, 0.29, 0.52, Math.PI / 2, 0, 0) },
      { geometry: makeSpokedGearGeo(0.29, 0.09, 0.12, 8), matrix: tx(-0.68, 0.29, -0.52, Math.PI / 2, 0, 0) },
      { geometry: makeSpokedGearGeo(0.29, 0.09, 0.12, 8), matrix: tx(0.68, 0.29, 0.52, Math.PI / 2, 0, 0) },
      { geometry: makeSpokedGearGeo(0.29, 0.09, 0.12, 8), matrix: tx(0.68, 0.29, -0.52, Math.PI / 2, 0, 0) },
    ];

    // Variant 0: Carrinho de Pirulitos (Lollipop Cart)
    const lollyCartBp: DecorBlueprint = {
      layers: [
        { material: whiteSugarMat, castShadow: shadowsEnabled, parts: makeBaseChassis() },
        { material: pinkCanopyMat, castShadow: shadowsEnabled, parts: [{ geometry: makeBeveledBoxGeo(2.28, 0.2, 1.18, 0.06), matrix: tx(0, 1.78, 0) }] },
        { material: wheelMat, parts: makeWheels() },
        {
          material: cherryTreatMat,
          castShadow: shadowsEnabled,
          parts: [
            // Giant display lollipop crest + counter lollipop pops
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14), 1), matrix: tx(0, 2.38, 0, Math.PI / 2, 0, 0) },
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(-0.42, 1.12, 0.12) },
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(0.18, 1.15, -0.14) },
          ],
        },
        {
          material: lemonTreatMat,
          parts: [
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(-0.12, 1.16, 0.18) },
            { geometry: new THREE.SphereGeometry(0.14, 8, 6), matrix: tx(0.48, 1.12, 0.12) },
          ],
        },
      ],
    };

    // Variant 1: Carrinho de Cupcakes (Cupcake Bakery Cart)
    const cupcakeCartBp: DecorBlueprint = {
      layers: [
        { material: biscuitFrameMat, castShadow: shadowsEnabled, parts: makeBaseChassis() },
        { material: mintCanopyMat, castShadow: shadowsEnabled, parts: [{ geometry: makeBeveledBoxGeo(2.26, 0.22, 1.18, 0.06), matrix: tx(0, 1.78, 0) }] },
        { material: wheelMat, parts: makeWheels() },
        {
          material: whiteSugarMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54), 1), matrix: tx(0, 2.02, 0) },
            { geometry: new THREE.SphereGeometry(0.16, 8, 6), matrix: tx(-0.35, 1.02, 0.1) },
            { geometry: new THREE.SphereGeometry(0.16, 8, 6), matrix: tx(0.35, 1.02, -0.1) },
          ],
        },
        {
          material: cherryTreatMat,
          parts: [
            { geometry: new THREE.SphereGeometry(0.15, 8, 6), matrix: tx(0, 2.46, 0) },
            { geometry: new THREE.SphereGeometry(0.08, 6, 5), matrix: tx(-0.35, 1.18, 0.1) },
            { geometry: new THREE.SphereGeometry(0.08, 6, 5), matrix: tx(0.35, 1.18, -0.1) },
          ],
        },
      ],
    };

    // Variant 2: Carrinho de Bombons & Jujubas (Domed Bonbon Dispenser Wagon)
    const bonbonCartBp: DecorBlueprint = {
      layers: [
        { material: whiteSugarMat, castShadow: shadowsEnabled, parts: makeBaseChassis() },
        {
          material: mintTreatMat,
          castShadow: shadowsEnabled,
          parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.56, 0.62, 0.34, 14), 1), matrix: tx(0, 1.9, 0, 0, 0, Math.PI / 2, 1, 2.0, 0.9) }],
        },
        { material: wheelMat, parts: makeWheels() },
        {
          material: pinkTreatMat,
          parts: [
            { geometry: new THREE.SphereGeometry(0.28, 10, 8), matrix: tx(-0.42, 1.14, 0) },
            { geometry: new THREE.SphereGeometry(0.24, 10, 8), matrix: tx(0.42, 1.12, 0) },
          ],
        },
        {
          material: lemonTreatMat,
          parts: [
            { geometry: new THREE.SphereGeometry(0.26, 10, 8), matrix: tx(0, 1.16, 0.08) },
            { geometry: new THREE.OctahedronGeometry(0.22, 0), matrix: tx(0, 2.28, 0) },
          ],
        },
      ],
    };

    // Variant 3: Carrinho de Chocolate & Trufas (Cocoa & Caramel Glaze Cart)
    const chocoCartBp: DecorBlueprint = {
      layers: [
        { material: chocoBodyMat, castShadow: shadowsEnabled, parts: makeBaseChassis() },
        { material: pinkCanopyMat, castShadow: shadowsEnabled, parts: [{ geometry: makeBeveledBoxGeo(2.28, 0.22, 1.18, 0.07), matrix: tx(0, 1.78, 0) }] },
        { material: biscuitFrameMat, parts: makeWheels() },
        {
          material: chocoBodyMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.54, 0.22, 0.36, 0.03), matrix: tx(-0.36, 1.02, 0.08) },
            { geometry: makeBeveledBoxGeo(0.44, 0.22, 0.32, 0.03), matrix: tx(0.38, 1.02, -0.06) },
            { geometry: new THREE.SphereGeometry(0.36, 10, 8), matrix: tx(0, 2.1, 0) },
          ],
        },
        {
          material: lemonTreatMat,
          parts: [{ geometry: new THREE.OctahedronGeometry(0.16, 0), matrix: tx(0, 2.52, 0) }],
        },
      ],
    };

    // Variant 4: Carrinho de Algodão-Doce (Cotton-Candy Cloud Spinner)
    const cottonCartBp: DecorBlueprint = {
      layers: [
        { material: whiteSugarMat, castShadow: shadowsEnabled, parts: makeBaseChassis() },
        { material: lemonCanopyMat, castShadow: shadowsEnabled, parts: [{ geometry: applyTriplanarUVs(new THREE.ConeGeometry(1.18, 0.56, 10), 1), matrix: tx(0, 2.04, 0) }] },
        { material: wheelMat, parts: makeWheels() },
        {
          material: pinkTreatMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: new THREE.DodecahedronGeometry(0.34, 1), matrix: tx(-0.36, 1.24, 0) },
            { geometry: new THREE.DodecahedronGeometry(0.28, 1), matrix: tx(0.38, 1.2, 0.14) },
          ],
        },
        {
          material: mintTreatMat,
          parts: [{ geometry: new THREE.DodecahedronGeometry(0.3, 1), matrix: tx(0.14, 1.28, -0.14) }],
        },
      ],
    };

    // Variant 5: Carrinho de Sorvete & Granulado (Waffle Ice-Cream Cart)
    const iceCreamCartBp: DecorBlueprint = {
      layers: [
        { material: biscuitFrameMat, castShadow: shadowsEnabled, parts: makeBaseChassis() },
        { material: pinkCanopyMat, castShadow: shadowsEnabled, parts: [{ geometry: makeBeveledBoxGeo(2.26, 0.2, 1.18, 0.06), matrix: tx(0, 1.78, 0) }] },
        { material: wheelMat, parts: makeWheels() },
        {
          material: pinkTreatMat,
          castShadow: shadowsEnabled,
          parts: [{ geometry: new THREE.SphereGeometry(0.36, 10, 8), matrix: tx(0, 2.1, 0) }],
        },
        {
          material: mintTreatMat,
          parts: [{ geometry: new THREE.SphereGeometry(0.28, 10, 8), matrix: tx(-0.22, 2.34, 0.1) }],
        },
        {
          material: biscuitFrameMat,
          parts: [{ geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.32, 0.72, 10), 1), matrix: tx(0.12, 2.66, 0, 0, 0, 0.22) }],
        },
      ],
    };

    const cartBps = [lollyCartBp, cupcakeCartBp, bonbonCartBp, chocoCartBp, cottonCartBp, iceCreamCartBp];
    const buckets: DecorPlacement[][] = cartBps.map(() => []);
    for (let i = 0; i < layout.vehicles.length; i++) {
      const v = layout.vehicles[i];
      const slot = Math.abs(v.variant) % cartBps.length;
      buckets[slot].push({ x: v.x, z: v.z, rotY: v.rotY, scale: 1, tintIndex: v.tintIndex });
    }
    for (let b = 0; b < cartBps.length; b++) {
      if (buckets[b].length > 0) {
        instantiateDecorBlueprint(cartBps[b], buckets[b], group, disposables, shadowsEnabled);
      }
    }
    return;
  }

  const bodyMat = makeSculptMat(0xffffff, isCyber || isSpace ? 'cyber_carbon' : 'riveted_iron', 0.3, 0.65, 0.02);
  const wheelMat = makeSculptMat(0x111827, 'riveted_iron', 0.72, 0.32, 0.02);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.34,
    roughness: 0.12,
    metalness: 0.85,
  });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: pal.lightGlow,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });

  if (isSpace) {
    // Docked orbital star-fighters & landing-gear munitions shuttles (NO wheeled street cars!)
    const wingMat = makeSculptMat(0x94a3b8, 'imperial_alloy', 0.28, 0.84, 0.02);
    const ionMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.14,
    });
    const fighterBp: DecorBlueprint = {
      tintPalette: pal.vehicleColors,
      layers: [
        {
          material: bodyMat,
          castShadow: shadowsEnabled,
          parts: [
            // Sleek tapered fuselage + nose cone
            { geometry: makeBeveledBoxGeo(2.3, 0.42, 0.72, 0.12), matrix: tx(-0.15, 0.62, 0) },
            { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.38, 1.15, 8), 1), matrix: tx(1.48, 0.58, 0, 0, 0, -Math.PI / 2) },
            // Twin dorsal tail fins
            { geometry: makeBeveledBoxGeo(0.7, 0.65, 0.09, 0.02), matrix: tx(-1.05, 0.98, 0.42, 0.18, 0, 0.2) },
            { geometry: makeBeveledBoxGeo(0.7, 0.65, 0.09, 0.02), matrix: tx(-1.05, 0.98, -0.42, -0.18, 0, 0.2) },
          ],
        },
        {
          material: wingMat,
          castShadow: shadowsEnabled,
          parts: [
            // Swept delta wings + landing skids
            { geometry: makeBeveledBoxGeo(1.15, 0.1, 2.55, 0.03), matrix: tx(-0.32, 0.56, 0) },
            { geometry: makeBeveledBoxGeo(0.12, 0.42, 0.12, 0.02), matrix: tx(0.55, 0.22, 0) },
            { geometry: makeBeveledBoxGeo(0.12, 0.42, 0.12, 0.02), matrix: tx(-0.55, 0.22, 0.55) },
            { geometry: makeBeveledBoxGeo(0.12, 0.42, 0.12, 0.02), matrix: tx(-0.55, 0.22, -0.55) },
          ],
        },
        {
          material: glassMat,
          parts: [{ geometry: makeBeveledBoxGeo(0.95, 0.3, 0.52, 0.11), matrix: tx(0.28, 0.88, 0) }],
        },
        {
          material: ionMat,
          parts: [
            { geometry: new THREE.CylinderGeometry(0.18, 0.14, 0.22, 10), matrix: tx(-1.35, 0.58, 0.24, 0, 0, Math.PI / 2) },
            { geometry: new THREE.CylinderGeometry(0.18, 0.14, 0.22, 10), matrix: tx(-1.35, 0.58, -0.24, 0, 0, Math.PI / 2) },
          ],
        },
      ],
    };
    const shuttleBp: DecorBlueprint = {
      tintPalette: pal.vehicleColors,
      layers: [
        {
          material: bodyMat,
          castShadow: shadowsEnabled,
          parts: [
            // Armored cargo hull + stubby thruster wings
            { geometry: makeBeveledBoxGeo(2.55, 0.82, 1.24, 0.14), matrix: tx(-0.1, 0.72, 0) },
            { geometry: makeBeveledBoxGeo(0.85, 0.52, 1.02, 0.1), matrix: tx(1.32, 0.58, 0) },
          ],
        },
        {
          material: wingMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(1.1, 0.14, 2.25, 0.04), matrix: tx(-0.35, 0.52, 0) },
            { geometry: makeBeveledBoxGeo(0.14, 0.36, 0.14, 0.02), matrix: tx(0.85, 0.18, 0.45) },
            { geometry: makeBeveledBoxGeo(0.14, 0.36, 0.14, 0.02), matrix: tx(0.85, 0.18, -0.45) },
            { geometry: makeBeveledBoxGeo(0.14, 0.36, 0.14, 0.02), matrix: tx(-0.85, 0.18, 0.48) },
            { geometry: makeBeveledBoxGeo(0.14, 0.36, 0.14, 0.02), matrix: tx(-0.85, 0.18, -0.48) },
          ],
        },
        {
          material: glassMat,
          parts: [{ geometry: makeBeveledBoxGeo(0.32, 0.32, 0.88, 0.04), matrix: tx(1.56, 0.74, 0) }],
        },
        {
          material: ionMat,
          parts: [
            { geometry: new THREE.CylinderGeometry(0.24, 0.18, 0.25, 12), matrix: tx(-1.42, 0.66, 0.36, 0, 0, Math.PI / 2) },
            { geometry: new THREE.CylinderGeometry(0.24, 0.18, 0.25, 12), matrix: tx(-1.42, 0.66, -0.36, 0, 0, Math.PI / 2) },
          ],
        },
      ],
    };
    instantiateDecorVariants([fighterBp, shuttleBp], placements, group, disposables, shadowsEnabled);
  } else if (isCyber) {
    const sedanBp: DecorBlueprint = {
      tintPalette: pal.vehicleColors,
      layers: [
        {
          material: bodyMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(2.38, 0.44, 1.04, 0.08), matrix: tx(0, 0.38, 0) },
            { geometry: makeBeveledBoxGeo(0.24, 0.07, 1.0, 0.02), matrix: tx(-1.02, 0.68, 0) },
          ],
        },
        { material: glassMat, parts: [{ geometry: makeBeveledBoxGeo(1.16, 0.34, 0.86, 0.09), matrix: tx(-0.08, 0.72, 0) }] },
        {
          material: wheelMat,
          parts: [
            { geometry: makeSpokedGearGeo(0.24, 0.09, 0.18, 8), matrix: tx(-0.72, 0.24, 0.5, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.24, 0.09, 0.18, 8), matrix: tx(-0.72, 0.24, -0.5, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.24, 0.09, 0.18, 8), matrix: tx(0.72, 0.24, 0.5, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.24, 0.09, 0.18, 8), matrix: tx(0.72, 0.24, -0.5, Math.PI / 2, 0, 0) },
          ],
        },
        {
          material: headLightMat,
          parts: [
            { geometry: makeBeveledBoxGeo(0.06, 0.09, 0.24, 0.01), matrix: tx(1.18, 0.42, 0.32) },
            { geometry: makeBeveledBoxGeo(0.06, 0.09, 0.24, 0.01), matrix: tx(1.18, 0.42, -0.32) },
          ],
        },
        { material: tailLightMat, parts: [{ geometry: makeBeveledBoxGeo(0.06, 0.08, 0.82, 0.01), matrix: tx(-1.18, 0.44, 0) }] },
      ],
    };
    const vanBp: DecorBlueprint = {
      tintPalette: pal.vehicleColors,
      layers: [
        {
          material: bodyMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(2.46, 0.78, 1.08, 0.07), matrix: tx(-0.08, 0.62, 0) },
            { geometry: makeBeveledBoxGeo(0.68, 0.54, 1.02, 0.06), matrix: tx(0.92, 0.48, 0) },
          ],
        },
        { material: glassMat, parts: [{ geometry: makeBeveledBoxGeo(0.22, 0.34, 0.94, 0.03), matrix: tx(1.02, 0.72, 0) }] },
        {
          material: wheelMat,
          parts: [
            { geometry: makeSpokedGearGeo(0.26, 0.1, 0.18, 8), matrix: tx(-0.78, 0.26, 0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.26, 0.1, 0.18, 8), matrix: tx(-0.78, 0.26, -0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.26, 0.1, 0.18, 8), matrix: tx(0.78, 0.26, 0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.26, 0.1, 0.18, 8), matrix: tx(0.78, 0.26, -0.52, Math.PI / 2, 0, 0) },
          ],
        },
        {
          material: headLightMat,
          parts: [
            { geometry: makeBeveledBoxGeo(0.06, 0.1, 0.26, 0.01), matrix: tx(1.26, 0.42, 0.34) },
            { geometry: makeBeveledBoxGeo(0.06, 0.1, 0.26, 0.01), matrix: tx(1.26, 0.42, -0.34) },
          ],
        },
      ],
    };
    instantiateDecorVariants([sedanBp, vanBp], placements, group, disposables, shadowsEnabled);
  } else if (isFactory) {
    const drumMat = makeSculptMat(0x334155, 'riveted_iron', 0.42, 0.68, 0.02);
    const flatbedBp: DecorBlueprint = {
      tintPalette: pal.vehicleColors,
      layers: [
        {
          material: bodyMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(2.48, 0.28, 1.08, 0.04), matrix: tx(0, 0.34, 0) },
            { geometry: makeBeveledBoxGeo(0.62, 0.68, 1.02, 0.04), matrix: tx(0.88, 0.68, 0) },
          ],
        },
        {
          material: drumMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 10), 1), matrix: tx(-0.72, 0.78, -0.22) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 10), 1), matrix: tx(-0.12, 0.78, 0.22) },
          ],
        },
        {
          material: wheelMat,
          parts: [
            { geometry: makeSpokedGearGeo(0.24, 0.1, 0.16, 8), matrix: tx(-0.82, 0.24, 0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.24, 0.1, 0.16, 8), matrix: tx(-0.82, 0.24, -0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.24, 0.1, 0.16, 8), matrix: tx(0.82, 0.24, 0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.24, 0.1, 0.16, 8), matrix: tx(0.82, 0.24, -0.52, Math.PI / 2, 0, 0) },
          ],
        },
        { material: headLightMat, parts: [{ geometry: makeBeveledBoxGeo(0.06, 0.12, 0.36, 0.01), matrix: tx(1.22, 0.58, 0) }] },
      ],
    };
    instantiateDecorBlueprint(flatbedBp, placements, group, disposables, shadowsEnabled);
  }
}

export function buildStoryWorldInfrastructure(
  layout: StoryWorldInfrastructureLayout,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const infraGroup = new THREE.Group();
  infraGroup.name = `story_world_infra_${layout.theme}`;

  buildSurfaceInfrastructure(layout, infraGroup, disposables, shadowsEnabled);
  buildCanalsAndFissures(layout, infraGroup, disposables, shadowsEnabled);
  buildPartitionWalls(layout, infraGroup, disposables, shadowsEnabled);
  buildPerimeterFences(layout, infraGroup, disposables, shadowsEnabled);
  buildBiomeLandmarks(layout, infraGroup, disposables, shadowsEnabled);
  buildBiomeStructures(layout, infraGroup, disposables, shadowsEnabled);
  buildCurbLights(layout, infraGroup, disposables, shadowsEnabled);
  buildTrafficSignals(layout, infraGroup, disposables, shadowsEnabled);
  buildOverheadArches(layout, infraGroup, disposables, shadowsEnabled);
  buildAvenuePlanters(layout, infraGroup, disposables, shadowsEnabled);
  buildThemedStreetAndPlotProps(layout, infraGroup, disposables, shadowsEnabled);
  buildBiomeVehicles(layout, infraGroup, disposables, shadowsEnabled);

  infraGroup.matrixAutoUpdate = false;
  infraGroup.updateMatrix();
  group.add(infraGroup);
}
