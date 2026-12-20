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
    walkwayBase: '#cfa462',
    walkwayAlt: '#b88b4b',
    edgeAccent: '#e6c58b',
    centerAccent: '#d97706',
    padFill: '#d9b578',
    padLine: '#b28b4f',
    curbHex: 0xd97706,
    curbEmissive: 0x000000,
    curbEmissiveInt: 0,
    bldgSurface: 'sandstone_carved',
    facadePrimary: 0xd6ae6f,
    facadeSecondary: 0xc29557,
    roofHex: 0xeab308,
    trimHex: 0xf59e0b,
    windowGlow: '#78350f',
    windowDim: '#451a03',
    accentPalette: [0xf59e0b, 0xd97706, 0x0284c7, 0xb45309],
    lightGlow: 0x000000,
    vehicleColors: [0x000000],
  },
  candy_park: {
    walkwayBase: '#f472b6',
    walkwayAlt: '#ec4899',
    edgeAccent: '#fff1f2',
    centerAccent: '#fef08a',
    padFill: '#fbcfe8',
    padLine: '#f9a8d4',
    curbHex: 0xfff1f2,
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
    vehicleColors: [0xf472b6, 0x38bdf8, 0x4ade80, 0xfbbf24],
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
    accentPalette: [0x84cc16, 0xa855f7, 0x4ade80, 0x22d3ee],
    lightGlow: 0xa3e635,
    vehicleColors: [0x65a30d],
  },
  ice_castle: {
    walkwayBase: '#3b5982',
    walkwayAlt: '#2e4669',
    edgeAccent: '#bae6fd',
    centerAccent: '#7dd3fc',
    padFill: '#8bb8e0',
    padLine: '#5c8cb8',
    curbHex: 0x38bdf8,
    curbEmissive: 0x0284c7,
    curbEmissiveInt: 0.3,
    bldgSurface: 'ice_crystal',
    facadePrimary: 0x93c5fd,
    facadeSecondary: 0x60a5fa,
    roofHex: 0x1d4ed8,
    trimHex: 0xe0f2fe,
    windowGlow: '#bae6fd',
    windowDim: '#38bdf8',
    accentPalette: [0x38bdf8, 0xc084fc, 0xe0f2fe, 0x7dd3fc],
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
  const key = `walk_v2_${style}_${isMainArtery ? 'main' : 'sec'}`;

  const map = getCachedCanvasTex(key, 256, true, 1, 1, (ctx, sz) => {
    const rng = seededNoise(style.length * 1013 + (isMainArtery ? 19 : 5));
    ctx.fillStyle = pal.walkwayBase;
    ctx.fillRect(0, 0, sz, sz);

    if (style === 'earth_trail') {
      // Natural muddy prehistoric forest dirt trail blending into moss verges — NO rectangular stripes!
      ctx.fillStyle = 'rgba(65, 102, 36, 0.72)';
      ctx.fillRect(0, 0, 28, sz);
      ctx.fillRect(sz - 28, 0, 28, sz);
      for (let i = 0; i < 460; i++) {
        const x = 16 + rng() * (sz - 32);
        const y = rng() * sz;
        ctx.fillStyle =
          rng() < 0.45
            ? pal.walkwayAlt
            : rng() < 0.8
            ? 'rgba(182, 152, 108, 0.25)'
            : 'rgba(84, 118, 48, 0.28)';
        ctx.beginPath();
        ctx.ellipse(x, y, 2.5 + rng() * 6, 2 + rng() * 4.5, rng() * 3.14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (
      style === 'sandstone_causeway' ||
      style === 'ice_causeway' ||
      style === 'crypt_cobble' ||
      style === 'obsidian_bridge'
    ) {
      const rows = style === 'crypt_cobble' ? 8 : 5;
      const cols = style === 'crypt_cobble' ? 6 : 4;
      const rh = sz / rows;
      const cw = sz / cols;
      for (let r = 0; r < rows; r++) {
        const off = r % 2 === 1 ? cw * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          ctx.fillStyle = rng() < 0.45 ? pal.walkwayAlt : pal.walkwayBase;
          ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          ctx.strokeStyle =
            style === 'obsidian_bridge' && rng() < 0.28
              ? 'rgba(249,115,22,0.34)'
              : 'rgba(0,0,0,0.28)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
        }
      }
      ctx.fillStyle = pal.edgeAccent;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, 0, 12, sz);
      ctx.fillRect(sz - 12, 0, 12, sz);
      ctx.globalAlpha = 1;
    } else if (style === 'factory_catwalk' || style === 'toxic_grate') {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      const step = style === 'toxic_grate' ? 18 : 32;
      for (let y = 0; y <= sz; y += step) {
        ctx.beginPath();
        ctx.moveTo(16, y);
        ctx.lineTo(sz - 16, y);
        ctx.stroke();
      }
      for (let x = 16; x <= sz - 16; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, sz);
        ctx.stroke();
      }
      for (let y = -20; y < sz + 20; y += 24) {
        ctx.fillStyle = pal.edgeAccent;
        ctx.fillRect(2, y, 12, 12);
        ctx.fillRect(sz - 14, y + 10, 12, 12);
      }
    } else if (style === 'candy_promenade') {
      // Bright daytime pastel wafer stone street matching Neo Tokyo grid geometry without dark asphalt
      const cw = 32;
      const rh = 32;
      for (let y = 0; y < sz; y += rh) {
        for (let x = 0; x < sz; x += cw) {
          ctx.fillStyle = ((x + y) / 32) % 2 === 0 ? '#f472b6' : '#f9a8d4';
          ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
        }
      }
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(0, 0, 14, sz);
      ctx.fillRect(sz - 14, 0, 14, sz);
      // Soft cream dashed center ribbon on main candy boulevard
      if (isMainArtery) {
        ctx.fillStyle = '#fef08a';
        for (let y = 12; y < sz; y += 52) {
          ctx.fillRect(sz * 0.5 - 4, y, 8, 28);
        }
      }
    } else if (style === 'space_deck') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      for (let y = 0; y <= sz; y += 64) {
        ctx.strokeRect(10, y, sz - 20, 64);
      }
      ctx.fillStyle = pal.edgeAccent;
      ctx.fillRect(10, 0, 5, sz);
      ctx.fillRect(sz - 15, 0, 5, sz);
      ctx.fillStyle = isMainArtery ? pal.centerAccent : pal.edgeAccent;
      for (let y = 14; y < sz; y += 56) {
        ctx.fillRect(sz * 0.5 - 3, y, 6, 26);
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
  return getCachedCanvasTex(`pad_v2_${theme}`, 256, true, 1, 1, (ctx, sz) => {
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
  return getCachedCanvasTex(`plaza_v2_${theme}_${kind}`, 256, true, 1, 1, (ctx, sz) => {
    ctx.fillStyle = pal.walkwayAlt;
    ctx.fillRect(0, 0, sz, sz);

    if (theme === 'meadow') {
      // Natural beaten stone-and-earth clearing circle (no neon lines)
      const rng = seededNoise(913);
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = rng() < 0.5 ? '#6d5030' : '#9c7c52';
        ctx.beginPath();
        ctx.arc(rng() * sz, rng() * sz, 3 + rng() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(196, 174, 134, 0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(sz / 2, sz / 2, sz * 0.36, 0, Math.PI * 2);
      ctx.stroke();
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
  const mainBucket: THREE.BufferGeometry[] = [];
  const junctionBucket: THREE.BufferGeometry[] = [];
  const crosswalkBucket: THREE.BufferGeometry[] = [];
  const padBucket: THREE.BufferGeometry[] = [];
  const curbBucket: THREE.BufferGeometry[] = [];
  const landingBucket: THREE.BufferGeometry[] = [];
  const hubBucket: THREE.BufferGeometry[] = [];
  const railMetalBucket: THREE.BufferGeometry[] = [];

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
      const m = tx(cx, 0.012, cz, 0, 0, 0, w, 1, d);
      if (r.isMainArtery) {
        pushNormalizedPart(mainBucket, plane, m, 1, Math.max(1, Math.round(w / 5)));
      } else {
        pushNormalizedPart(ewBucket, plane, m, 1, Math.max(1, Math.round(w / 5)));
      }

      if (r.isMainArtery && theme === 'factory') {
        for (const zOff of [-1.2, 1.2]) {
          pushNormalizedPart(
            railMetalBucket,
            new THREE.BoxGeometry(w - 1.5, 0.026, 0.14),
            tx(cx, 0.02, cz + zOff)
          );
        }
      }
    } else {
      plane.rotateX(-Math.PI / 2);
      const m = tx(cx, 0.013, cz, 0, 0, 0, w, 1, d);
      if (r.isMainArtery) {
        pushNormalizedPart(mainBucket, plane, m, 1, Math.max(1, Math.round(d / 5)));
      } else {
        pushNormalizedPart(nsBucket, plane, m, 1, Math.max(1, Math.round(d / 5)));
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
        pushNormalizedPart(junctionBucket, p, tx(ix, 0.015, iz));
      }
    }
  }

  if (rules.hasCrosswalks) {
    for (let i = 0; i < crosswalks.length; i++) {
      const cw = crosswalks[i];
      const p = new THREE.PlaneGeometry(1, 1);
      p.rotateX(-Math.PI / 2);
      if (cw.axis === 'NS') {
        pushNormalizedPart(crosswalkBucket, p, tx(cw.x, 0.019, cw.z, 0, 0, 0, cw.width, 1, cw.depth));
      } else {
        p.rotateY(Math.PI / 2);
        pushNormalizedPart(crosswalkBucket, p, tx(cw.x, 0.019, cw.z, 0, 0, 0, cw.width, 1, cw.depth));
      }
    }
  }

  // Raised city sidewalk/candy block pads
  for (let i = 0; i < districtPads.length; i++) {
    const sw = districtPads[i];
    pushNormalizedPart(
      padBucket,
      new THREE.BoxGeometry(sw.w, 0.036, sw.d),
      tx(sw.cx, 0.018, sw.cz),
      Math.max(1, sw.w * 0.35),
      Math.max(1, sw.d * 0.35)
    );
    const trimT = 0.14;
    const trimH = 0.044;
    pushNormalizedPart(curbBucket, new THREE.BoxGeometry(sw.w + trimT, trimH, trimT), tx(sw.cx, 0.022, sw.cz - sw.d * 0.5));
    pushNormalizedPart(curbBucket, new THREE.BoxGeometry(sw.w + trimT, trimH, trimT), tx(sw.cx, 0.022, sw.cz + sw.d * 0.5));
    pushNormalizedPart(curbBucket, new THREE.BoxGeometry(trimT, trimH, sw.d), tx(sw.cx - sw.w * 0.5, 0.022, sw.cz));
    pushNormalizedPart(curbBucket, new THREE.BoxGeometry(trimT, trimH, sw.d), tx(sw.cx + sw.w * 0.5, 0.022, sw.cz));
  }

  for (let i = 0; i < plazas.length; i++) {
    const pz = plazas[i];
    const pw = pz.x1 - pz.x0 + 1;
    const pd = pz.z1 - pz.z0 + 1;
    const p = new THREE.PlaneGeometry(pw, pd);
    p.rotateX(-Math.PI / 2);
    if (pz.kind === 'landing_pad') {
      pushNormalizedPart(landingBucket, p, tx(pz.cx, 0.021, pz.cz));
    } else {
      pushNormalizedPart(hubBucket, p, tx(pz.cx, 0.021, pz.cz));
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
    new THREE.MeshStandardMaterial({ map: texSec.map, bumpMap: texSec.bumpMap, bumpScale: 0.025, roughness, metalness }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    nsBucket,
    new THREE.MeshStandardMaterial({ map: texSec.map, bumpMap: texSec.bumpMap, bumpScale: 0.025, roughness, metalness }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    mainBucket,
    new THREE.MeshStandardMaterial({ map: texMain.map, bumpMap: texMain.bumpMap, bumpScale: 0.025, roughness, metalness }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    junctionBucket,
    new THREE.MeshStandardMaterial({ color: pal.walkwayBase, bumpMap: texSec.bumpMap, bumpScale: 0.02, roughness, metalness }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  if (rules.hasCrosswalks) {
    finalizeBucketMesh(
      crosswalkBucket,
      new THREE.MeshStandardMaterial({ map: cwTex, roughness: 0.52, emissive: new THREE.Color(0x0ea5e9), emissiveIntensity: 0.16 }),
      group,
      disposables,
      { receiveShadow: shadowsEnabled }
    );
  }
  finalizeBucketMesh(
    padBucket,
    new THREE.MeshStandardMaterial({ map: padTex, roughness: theme === 'candy_park' ? 0.56 : 0.72, metalness: metalness * 0.8 }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    curbBucket,
    new THREE.MeshStandardMaterial({
      color: pal.curbHex,
      emissive: rules.hasEmissiveAccents ? pal.curbEmissive : 0x000000,
      emissiveIntensity: rules.hasEmissiveAccents ? pal.curbEmissiveInt : 0,
      roughness: 0.4,
      metalness: theme === 'candy_park' ? 0.04 : 0.35,
    }),
    group,
    disposables
  );
  finalizeBucketMesh(
    landingBucket,
    new THREE.MeshStandardMaterial({ map: landTex, roughness: 0.58, metalness: metalness * 0.6 }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    hubBucket,
    new THREE.MeshStandardMaterial({ map: hubTex, roughness: 0.6, metalness: metalness * 0.5 }),
    group,
    disposables,
    { receiveShadow: shadowsEnabled }
  );
  finalizeBucketMesh(
    railMetalBucket,
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.82 }),
    group,
    disposables
  );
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

  const bankBucket: THREE.BufferGeometry[] = [];
  const fluidBucket: THREE.BufferGeometry[] = [];
  const coreBucket: THREE.BufferGeometry[] = [];
  const isLava = layout.canals[0].kind === 'magma_river';

  for (let i = 0; i < layout.canals.length; i++) {
    const c = layout.canals[i];
    const isEW = c.axis === 'EW';
    const len = isEW ? c.x1 - c.x0 + 1 : c.z1 - c.z0 + 1;
    const cx = (c.x0 + c.x1) * 0.5;
    const cz = (c.z0 + c.z1) * 0.5;
    const halfW = c.width * 0.5;

    // Fluid stream bed
    const streamW = isEW ? len : c.width;
    const streamD = isEW ? c.width : len;
    pushNormalizedPart(
      fluidBucket,
      new THREE.BoxGeometry(streamW, 0.032, streamD),
      tx(cx, 0.016, cz),
      isEW ? Math.max(1, Math.round(len / 4)) : 1,
      isEW ? 1 : Math.max(1, Math.round(len / 4))
    );

    // Bright molten white-hot / neon toxic center vein
    const coreW = isEW ? len : c.width * 0.32;
    const coreD = isEW ? c.width * 0.32 : len;
    pushNormalizedPart(coreBucket, new THREE.BoxGeometry(coreW, 0.04, coreD), tx(cx, 0.02, cz));

    if (isLava) {
      // Natural irregular scorched obsidian rock ridges along BOTH banks of the lava sulco!
      const rng = seededNoise(i * 199 + 77);
      const step = 1.65;
      const count = Math.max(2, Math.floor(len / step));
      for (let s = 0; s < count; s++) {
        const along = -len * 0.5 + (s + 0.5) * (len / count);
        for (const side of [-1, 1]) {
          const rockR = 0.28 + rng() * 0.22;
          const ox = isEW ? cx + along : cx + side * (halfW + 0.16 + rng() * 0.15);
          const oz = isEW ? cz + side * (halfW + 0.16 + rng() * 0.15) : cz + along;
          pushNormalizedPart(
            bankBucket,
            makeFracturedRockGeo(rockR, i * 31 + s * 7 + (side > 0 ? 3 : 11), 0.55, 5),
            tx(ox, 0.02, oz, 0, rng() * Math.PI * 2, 0, 1.35, 0.72, 1.1)
          );
        }
      }
    } else {
      // Concrete sludge canal retaining walls + steel cross-pipes
      const wallThick = 0.24;
      const wallH = 0.24;
      for (const side of [-1, 1]) {
        const ox = isEW ? cx : cx + side * (halfW + wallThick * 0.5);
        const oz = isEW ? cz + side * (halfW + wallThick * 0.5) : cz;
        pushNormalizedPart(
          bankBucket,
          makeBeveledBoxGeo(isEW ? len : wallThick, wallH, isEW ? wallThick : len, 0.03),
          tx(ox, wallH * 0.5, oz)
        );
      }
    }
  }

  const bankMat = isLava
    ? makeSculptMat(0x1e1619, 'volcanic_scoria', 0.9, 0.14, 0.04)
    : makeSculptMat(0x28352d, 'dark_slate', 0.72, 0.22, 0.03);

  const fluidMat = makeSculptMat(
    isLava ? 0xff5a00 : 0x65a30d,
    isLava ? 'magma' : 'toxic_ooze',
    0.26,
    0.08,
    0.02,
    isLava ? 0xff4500 : 0x4ade80,
    isLava ? 1.85 : 1.55
  );

  const coreMat = new THREE.MeshStandardMaterial({
    color: isLava ? 0xfef08a : 0xbef264,
    emissive: isLava ? 0xf97316 : 0x84cc16,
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
  };
  const trimBucket: THREE.BufferGeometry[] = [];
  const hazardBucket: THREE.BufferGeometry[] = [];
  const glowBucket: THREE.BufferGeometry[] = [];

  for (let i = 0; i < layout.partitionWalls.length; i++) {
    const pw = layout.partitionWalls[i];
    const isEW = pw.axis === 'EW';
    const len = isEW ? pw.x1 - pw.x0 + 1 : pw.z1 - pw.z0 + 1;
    const cx = (pw.x0 + pw.x1) * 0.5;
    const cz = (pw.z0 + pw.z1) * 0.5;

    const wallH = pw.style === 'factory_steel' ? 2.4 : pw.style === 'space_bulkhead' ? 2.25 : 2.05;
    const wallT = 0.88;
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
      // Top I-beam girder + yellow hazard baseboard + vertical structural pilasters
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.14, 0.22, d + 0.14, 0.03), tx(cx, wallH + 0.06, cz));
      pushNormalizedPart(hazardBucket, new THREE.BoxGeometry(w + 0.06, 0.26, d + 0.06), tx(cx, 0.13, cz));
      const cols = Math.max(2, Math.floor(len / 3));
      for (let c = 0; c < cols; c++) {
        const off = -len * 0.5 + 0.6 + (c / Math.max(1, cols - 1)) * Math.max(0.2, len - 1.2);
        pushNormalizedPart(
          trimBucket,
          makeBeveledBoxGeo(isEW ? 0.34 : d + 0.22, wallH + 0.1, isEW ? d + 0.22 : 0.34, 0.03),
          tx(isEW ? cx + off : cx, wallH * 0.5, isEW ? cz : cz + off)
        );
      }
    } else if (pw.style === 'toxic_concrete') {
      // Heavy containment cap + top sludge conduit pipe + green bio-hazard trim
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.12, 0.18, d + 0.12, 0.03), tx(cx, wallH + 0.04, cz));
      pushNormalizedPart(glowBucket, new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04), tx(cx, 1.35, cz));
      pushNormalizedPart(
        trimBucket,
        applyTriplanarUVs(new THREE.CylinderGeometry(0.16, 0.16, len, 8), 1),
        tx(cx, wallH + 0.24, cz, isEW ? 0 : Math.PI / 2, 0, isEW ? Math.PI / 2 : 0)
      );
    } else if (pw.style === 'space_bulkhead') {
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.14, 0.2, d + 0.14, 0.04), tx(cx, wallH + 0.05, cz));
      pushNormalizedPart(glowBucket, new THREE.BoxGeometry(w + 0.06, 0.1, d + 0.06), tx(cx, 1.48, cz));
    } else if (pw.style === 'ice_bastion') {
      // Crenellated ice battlements + snow-capped merlons
      const merlons = Math.max(2, Math.floor(len / 1.5));
      for (let m = 0; m < merlons; m++) {
        const off = -len * 0.5 + 0.55 + (m / Math.max(1, merlons - 1)) * Math.max(0.2, len - 1.1);
        pushNormalizedPart(
          wallBuckets.ice_bastion,
          makeBeveledBoxGeo(isEW ? 0.65 : d * 0.9, 0.55, isEW ? d * 0.9 : 0.65, 0.04),
          tx(isEW ? cx + off : cx, wallH + 0.24, isEW ? cz : cz + off)
        );
      }
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(w + 0.08, 0.16, d + 0.08, 0.03), tx(cx, 0.08, cz));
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
    makeSculptMat(0x7dd3fc, 'ice_crystal', 0.26, 0.08, 0.03),
    group,
    disposables,
    { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled }
  );

  const trimMat =
    layout.theme === 'ice_castle'
      ? makeSculptMat(0xe0f2fe, 'snow_drift', 0.55, 0.02, 0.02)
      : makeSculptMat(0x1e293b, 'riveted_iron', 0.4, 0.78, 0.03);
  finalizeBucketMesh(trimBucket, trimMat, group, disposables, { castShadow: shadowsEnabled });

  finalizeBucketMesh(
    hazardBucket,
    makeSculptMat(0xeab308, 'riveted_iron', 0.45, 0.38, 0.02),
    group,
    disposables
  );

  const glowHex = layout.theme === 'toxic_sewer' ? 0x84cc16 : 0x38bdf8;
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

  // 1. Giant Prehistoric Ribcage Archway (Meadow)
  const ribs = byKind.get('rib_arch');
  if (ribs && ribs.length > 0) {
    const boneMat = makeSculptMat(0xf2e7ce, 'bone_carved', 0.58, 0.02, 0.035);
    const rockMat = makeSculptMat(0x7c7466, 'rock_stratified', 0.88, 0.02, 0.04);
    const mossMat = makeSculptMat(0x4c9a2a, 'moss_turf', 0.92, 0, 0.03);
    const boneParts: DecorPart[] = [];
    const rockParts: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.82, 41, 0.52, 6), matrix: tx(-3.0, 0.08, 0, 0, 0.4, 0, 1.15, 0.92, 1.65) },
      { geometry: makeFracturedRockGeo(0.82, 67, 0.52, 6), matrix: tx(3.0, 0.08, 0, 0, -0.5, 0, 1.15, 0.92, 1.65) },
    ];
    const mossParts: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.54, 91, 0.2, 5), matrix: tx(-3.0, 0.55, 0, 0, 0, 0, 1.2, 0.4, 1.5) },
      { geometry: makeFracturedRockGeo(0.54, 97, 0.2, 5), matrix: tx(3.0, 0.55, 0, 0, 0, 0, 1.2, 0.4, 1.5) },
    ];
    for (let r = 0; r < 4; r++) {
      const zOff = -1.25 + r * 0.84;
      const archH = 4.45 + (r === 1 || r === 2 ? 0.35 : 0);
      // Left rib rising to overhead vertebra
      boneParts.push({
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(-3.05, 0.25, zOff),
            new THREE.Vector3(-2.65, 2.35, zOff + 0.08),
            new THREE.Vector3(-1.35, archH - 0.15, zOff + 0.12),
            new THREE.Vector3(-0.08, archH, zOff),
          ],
          0.22,
          0.11,
          12,
          8
        ),
      });
      // Right rib rising to overhead vertebra
      boneParts.push({
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(3.05, 0.25, zOff),
            new THREE.Vector3(2.65, 2.35, zOff - 0.08),
            new THREE.Vector3(1.35, archH - 0.15, zOff - 0.12),
            new THREE.Vector3(0.08, archH, zOff),
          ],
          0.22,
          0.11,
          12,
          8
        ),
      });
      // Dorsal spine vertebra boss at summit
      boneParts.push({
        geometry: makeBeveledBoxGeo(0.36, 0.52, 0.34, 0.06),
        matrix: tx(0, archH + 0.15, zOff, 0.14, 0, 0),
      });
    }
    instantiateDecorBlueprint(
      {
        layers: [
          { material: rockMat, parts: rockParts, castShadow: shadowsEnabled },
          { material: mossMat, parts: mossParts },
          { material: boneMat, parts: boneParts, castShadow: shadowsEnabled },
        ],
      },
      ribs,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 2. Colossal Prehistoric Dino Skulls + Vertebrae Spines (Meadow)
  const skulls = byKind.get('dino_skull');
  if (skulls && skulls.length > 0) {
    const boneMat = makeSculptMat(0xffffff, 'bone_carved', 0.56, 0.02, 0.035);
    const rockMat = makeSculptMat(0x7c7466, 'rock_stratified', 0.88, 0.02, 0.04);
    const mossMat = makeSculptMat(0x4c9a2a, 'moss_turf', 0.92, 0, 0.03);
    const skullGeo = applyTriplanarUVs(makeOrganicSkullGeo(0.54, 0.48, 0.74, 0.42, 0.16), 1);

    const boneParts: DecorPart[] = [
      { geometry: skullGeo, matrix: tx(0, 0.82, 0.35, -0.18, 0, 0, 1.05, 0.92, 1.38) },
      { geometry: makeBeveledBoxGeo(0.84, 0.28, 1.1, 0.06), matrix: tx(0, 0.22, 0.62, 0.1, 0, 0) },
      // Curved Triceratops-style horns
      {
        geometry: makeTaperedTubeGeo(
          [new THREE.Vector3(-0.36, 1.1, 0.35), new THREE.Vector3(-0.56, 1.55, 0.85), new THREE.Vector3(-0.62, 1.72, 1.38)],
          0.14,
          0.025,
          8,
          6
        ),
      },
      {
        geometry: makeTaperedTubeGeo(
          [new THREE.Vector3(0.36, 1.1, 0.35), new THREE.Vector3(0.56, 1.55, 0.85), new THREE.Vector3(0.62, 1.72, 1.38)],
          0.14,
          0.025,
          8,
          6
        ),
      },
    ];
    // Conical fangs along jaw
    for (let f = -2; f <= 2; f++) {
      boneParts.push({
        geometry: makeCrystalShardGeo(0.055, 0.22, 5),
        matrix: tx(f * 0.14, 0.42, 0.95, Math.PI, 0, 0),
      });
    }
    // Trailing buried dorsal spine vertebrae
    for (let v = 0; v < 4; v++) {
      boneParts.push({
        geometry: makeBeveledBoxGeo(0.42 - v * 0.05, 0.45 - v * 0.04, 0.34, 0.05),
        matrix: tx(v * 0.08, 0.36 - v * 0.05, -0.45 - v * 0.48, -0.2, 0.12 * v, 0),
      });
    }
    instantiateDecorBlueprint(
      {
        tintPalette: [0xf4ebd2, 0xe8dcc2, 0xdcd0b6],
        layers: [
          {
            material: rockMat,
            castShadow: shadowsEnabled,
            parts: [{ geometry: makeFracturedRockGeo(1.05, 19, 0.48, 6), matrix: tx(0, 0.02, -0.1, 0, 0, 0, 1.25, 0.42, 1.55) }],
          },
          {
            material: mossMat,
            parts: [{ geometry: makeFracturedRockGeo(0.75, 53, 0.2, 5), matrix: tx(-0.35, 0.25, -0.35, 0, 0, 0, 1.1, 0.28, 1.3) }],
          },
          { material: boneMat, parts: boneParts, castShadow: shadowsEnabled },
        ],
      },
      skulls,
      group,
      disposables,
      shadowsEnabled
    );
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

  // 5. Obsidian Crystal Spires (Lava)
  const obsidian = byKind.get('obsidian_spire');
  if (obsidian && obsidian.length > 0) {
    const glassMat = makeSculptMat(0x18131d, 'ice_crystal', 0.14, 0.65, 0.02);
    const emberMat = makeSculptMat(0xff5a00, 'magma', 0.25, 0.05, 0.02, 0xff4500, 1.75);
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: glassMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeCrystalShardGeo(0.46, 3.25, 6), matrix: tx(0, 1.45, 0, 0.06, 0.2, -0.05) },
              { geometry: makeCrystalShardGeo(0.32, 2.2, 6), matrix: tx(-0.48, 0.95, 0.22, 0.25, 0.8, 0.3) },
              { geometry: makeCrystalShardGeo(0.28, 1.9, 6), matrix: tx(0.46, 0.85, -0.2, -0.22, -0.5, -0.28) },
            ],
          },
          {
            material: emberMat,
            parts: [{ geometry: makeFracturedRockGeo(0.74, 88, 0.24, 5), matrix: tx(0, 0.04, 0, 0, 0, 0, 1.2, 0.35, 1.2) }],
          },
        ],
      },
      obsidian,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 6. Ancient Desert Obelisks
  const obelisks = byKind.get('obelisk');
  if (obelisks && obelisks.length > 0) {
    const sandMat = makeSculptMat(0xd6ae6f, 'sandstone_carved', 0.72, 0.06, 0.04);
    const goldMat = makeSculptMat(0xfbbf24, 'gold_carved', 0.22, 0.88, 0.02);
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: sandMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(1.18, 0.42, 1.18, 0.04), matrix: tx(0, 0.21, 0) },
              { geometry: makeBeveledBoxGeo(0.86, 0.32, 0.86, 0.04), matrix: tx(0, 0.56, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.38, 3.3, 4), 1), matrix: tx(0, 2.35, 0, 0, Math.PI / 4, 0) },
            ],
          },
          {
            material: goldMat,
            castShadow: shadowsEnabled,
            parts: [{ geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.32, 0.62, 4), 1), matrix: tx(0, 4.3, 0, 0, Math.PI / 4, 0) }],
          },
        ],
      },
      obelisks,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 7. Ancient Desert Sphinx Guardian Statues
  const sphinxes = byKind.get('sphinx_statue');
  if (sphinxes && sphinxes.length > 0) {
    const sandMat = makeSculptMat(0xd6ae6f, 'sandstone_carved', 0.72, 0.06, 0.04);
    const goldMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.24, 0.88, 0.02);
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: sandMat,
            castShadow: shadowsEnabled,
            parts: [
              // Plinth & crouching lion body
              { geometry: makeBeveledBoxGeo(1.56, 0.32, 2.3, 0.04), matrix: tx(0, 0.16, 0) },
              { geometry: makeBeveledBoxGeo(1.02, 0.76, 1.48, 0.08), matrix: tx(0, 0.68, -0.18) },
              // Outstretched lion paws
              { geometry: makeBeveledBoxGeo(0.32, 0.26, 0.86, 0.06), matrix: tx(-0.34, 0.42, 0.68) },
              { geometry: makeBeveledBoxGeo(0.32, 0.26, 0.86, 0.06), matrix: tx(0.34, 0.42, 0.68) },
              // Pharaonic head & Nemes headdress wings
              { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.42, 10, 8), 1), matrix: tx(0, 1.44, 0.38) },
              { geometry: makeBeveledBoxGeo(1.12, 0.72, 0.52, 0.06), matrix: tx(0, 1.42, 0.26) },
            ],
          },
          {
            material: goldMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.68, 0.18, 0.12, 0.02), matrix: tx(0, 1.02, 0.6) },
              { geometry: makeCrystalShardGeo(0.08, 0.26, 5), matrix: tx(0, 1.88, 0.64, 0.3, 0, 0) },
            ],
          },
        ],
      },
      sphinxes,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 8. Factory Articulated Industrial Assembly Robot Arms
  const robots = byKind.get('factory_robot');
  if (robots && robots.length > 0) {
    const paintMat = makeSculptMat(0xffffff, 'riveted_iron', 0.36, 0.62, 0.03);
    const steelMat = makeSculptMat(0x1e293b, 'riveted_iron', 0.42, 0.82, 0.03);
    const sparkMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0 });
    instantiateDecorBlueprint(
      {
        tintPalette: [0xeab308, 0xf97316, 0xe11d48],
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.84, 0.96, 0.32, 12), 1), matrix: tx(0, 0.16, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.46, 0.56, 0.64, 12), 1), matrix: tx(0, 0.62, 0) },
              // Elbow & wrist rotary servos
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.24, 0.54, 10), 1), matrix: tx(0, 2.22, 0.52, 0, 0, Math.PI / 2) },
              // Dual welding pincers
              { geometry: makeBeveledBoxGeo(0.08, 0.36, 0.16, 0.02), matrix: tx(-0.14, 1.48, 1.32, 0.4, 0, 0) },
              { geometry: makeBeveledBoxGeo(0.08, 0.36, 0.16, 0.02), matrix: tx(0.14, 1.48, 1.32, 0.4, 0, 0) },
            ],
          },
          {
            material: paintMat,
            castShadow: shadowsEnabled,
            parts: [
              // Lower shoulder arm angled up & forward
              { geometry: makeBeveledBoxGeo(0.38, 1.42, 0.38, 0.05), matrix: tx(0, 1.56, 0.26, 0.36, 0, 0) },
              // Upper forearm reaching down to weld table
              { geometry: makeBeveledBoxGeo(0.28, 1.18, 0.28, 0.04), matrix: tx(0, 1.92, 0.94, 1.18, 0, 0) },
            ],
          },
          {
            material: sparkMat,
            parts: [{ geometry: new THREE.SphereGeometry(0.11, 8, 6), matrix: tx(0, 1.28, 1.46) }],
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

  // 11. Toxic Lab Aligned Bio-Mutagen Containment Vat Chambers
  const vats = byKind.get('bio_vat_unit');
  if (vats && vats.length > 0) {
    const steelMat = makeSculptMat(0x334139, 'riveted_iron', 0.44, 0.72, 0.03);
    const oozeMat = makeSculptMat(0x84cc16, 'toxic_ooze', 0.18, 0.05, 0.02, 0x4ade80, 1.75);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xd9f99d, emissive: 0x65a30d, emissiveIntensity: 2.0 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: steelMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.92, 1.02, 0.36, 12), 1), matrix: tx(0, 0.18, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.9, 0.96, 0.36, 12), 1), matrix: tx(0, 2.52, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.07, 0.07, 2.1, 6), 1), matrix: tx(-0.78, 1.38, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.07, 0.07, 2.1, 6), 1), matrix: tx(0.78, 1.38, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.07, 0.07, 2.1, 6), 1), matrix: tx(0, 1.38, 0.78) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.07, 0.07, 2.1, 6), 1), matrix: tx(0, 1.38, -0.78) },
            ],
          },
          {
            material: oozeMat,
            parts: [{ geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.72, 0.72, 2.0, 14), 1), matrix: tx(0, 1.36, 0) }],
          },
          {
            material: coreMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.22, 8, 6), matrix: tx(0.14, 1.1, 0.12) },
              { geometry: new THREE.SphereGeometry(0.16, 8, 6), matrix: tx(-0.18, 1.72, -0.08) },
            ],
          },
        ],
      },
      vats,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 12. Ice Bastion Corner Turrets
  const turrets = byKind.get('ice_turret');
  if (turrets && turrets.length > 0) {
    const iceMat = makeSculptMat(0x60a5fa, 'ice_crystal', 0.25, 0.12, 0.03);
    const snowMat = makeSculptMat(0xe0f2fe, 'snow_drift', 0.56, 0.02, 0.02);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.4, roughness: 0.2 });
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: iceMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.84, 0.98, 2.4, 8), 1), matrix: tx(0, 1.2, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.06, 0.88, 0.42, 8), 1), matrix: tx(0, 2.55, 0) },
            ],
          },
          {
            material: snowMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.4, 0.36, 0.4, 0.03), matrix: tx(-0.74, 2.9, 0) },
              { geometry: makeBeveledBoxGeo(0.4, 0.36, 0.4, 0.03), matrix: tx(0.74, 2.9, 0) },
              { geometry: makeBeveledBoxGeo(0.4, 0.36, 0.4, 0.03), matrix: tx(0, 2.9, -0.74) },
              { geometry: makeBeveledBoxGeo(0.4, 0.36, 0.4, 0.03), matrix: tx(0, 2.9, 0.74) },
            ],
          },
          {
            material: coreMat,
            parts: [{ geometry: makeCrystalShardGeo(0.36, 1.45, 6), matrix: tx(0, 3.42, 0) }],
          },
        ],
      },
      turrets,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 13. Gothic Cemetery Gargoyle Guardian Statues
  const gargoyles = byKind.get('gargoyle_statue');
  if (gargoyles && gargoyles.length > 0) {
    const stoneMat = makeSculptMat(0x4b5563, 'dark_slate', 0.78, 0.1, 0.04);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xa855f7, emissiveIntensity: 1.65 });
    const buildStoneWing = (side: -1 | 1, span = 0.85, height = 0.56): THREE.BufferGeometry => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(side * span * 0.34, height * 0.48, side * span * 0.7, height * 0.9);
      s.lineTo(side * span * 1.08, height * 0.46);
      s.quadraticCurveTo(side * span * 0.86, height * 0.12, side * span * 0.88, -height * 0.28);
      s.quadraticCurveTo(side * span * 0.64, -height * 0.02, side * span * 0.56, -height * 0.4);
      s.quadraticCurveTo(side * span * 0.32, -height * 0.06, side * span * 0.22, -height * 0.34);
      s.lineTo(0, -height * 0.14);
      s.closePath();
      const g = applyTriplanarUVs(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), 1.2);
      g.translate(0, 0, -0.03);
      return g;
    };
    const leftWing = buildStoneWing(-1);
    const rightWing = buildStoneWing(1);

    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: stoneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.92, 0.96, 0.92, 0.05), matrix: tx(0, 0.48, 0) },
              { geometry: makeBeveledBoxGeo(0.54, 0.64, 0.48, 0.06), matrix: tx(0, 1.24, 0.04, 0.25, 0, 0) },
              { geometry: applyTriplanarUVs(makeOrganicSkullGeo(0.24, 0.24, 0.3, 0.2, 0.1), 1), matrix: tx(0, 1.68, 0.22) },
              { geometry: leftWing, matrix: tx(-0.22, 1.48, -0.14, 0.1, -0.4, 0.2) },
              { geometry: rightWing, matrix: tx(0.22, 1.48, -0.14, 0.1, 0.4, -0.2) },
            ],
          },
          {
            material: eyeMat,
            parts: [
              { geometry: new THREE.SphereGeometry(0.045, 6, 4), matrix: tx(-0.1, 1.72, 0.46) },
              { geometry: new THREE.SphereGeometry(0.045, 6, 4), matrix: tx(0.1, 1.72, 0.46) },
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
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. BESPOKE BIOME ARCHITECTURE (ZERO GENERIC BOXES, ZERO LIGHTS IN CANDY!)
// ─────────────────────────────────────────────────────────────────────────────

function buildCandyCityStructures(
  buildings: BuildingFootprintSpec[],
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  // 100% Matte/Satin Sunny Candy Architecture — STRICTLY ZERO EMISSIVE LIGHTS OR NEON GLOW!
  const creamWallMat = makeSculptMat(0xfff1f2, 'candy_sugar', 0.56, 0.02, 0.02);
  const gingerMat = makeSculptMat(0xc27038, 'wood_crate', 0.78, 0.02, 0.03);
  const pinkGlazeMat = makeSculptMat(0xf472b6, 'candy_sugar', 0.24, 0.04, 0.02);
  const mintGlazeMat = makeSculptMat(0x5eead4, 'candy_sugar', 0.26, 0.04, 0.02);
  const chocoMat = makeSculptMat(0x5c341b, 'candy_sugar', 0.52, 0.04, 0.03);
  const cherryMat = makeSculptMat(0xe11d48, 'candy_sugar', 0.14, 0.06, 0.01);
  const waferConeMat = makeSculptMat(0xfbbf24, 'wood_crate', 0.68, 0.02, 0.025);
  const stripeMat = new THREE.MeshStandardMaterial({
    map: getCandyTileTex('facade_stripe', '#fdf2f8', '#f43f5e', false),
    roughness: 0.44,
    metalness: 0.02,
  });
  const glassWindowMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.18,
    metalness: 0.12,
  });

  const creamBucket: THREE.BufferGeometry[] = [];
  const gingerBucket: THREE.BufferGeometry[] = [];
  const pinkBucket: THREE.BufferGeometry[] = [];
  const mintBucket: THREE.BufferGeometry[] = [];
  const chocoBucket: THREE.BufferGeometry[] = [];
  const cherryBucket: THREE.BufferGeometry[] = [];
  const waferBucket: THREE.BufferGeometry[] = [];
  const stripeBucket: THREE.BufferGeometry[] = [];
  const winBucket: THREE.BufferGeometry[] = [];

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const hBase = b.isSkyline ? 4.6 + (b.heightScale - 1.4) * 2.4 : 2.3 + (b.heightScale - 0.85) * 1.4;
    const glazingBucket = i % 2 === 0 ? pinkBucket : mintBucket;

    if (b.biomeRole === 'candy_cupcake') {
      // Giant Fluted Cupcake Shop w/ Cream Frosting Swirl Dome & Cherry Spire!
      const rad = Math.min(b.w, b.d) * 0.46;
      const bodyH = hBase * 0.58;
      pushNormalizedPart(
        i % 2 === 0 ? stripeBucket : mintBucket,
        applyTriplanarUVs(new THREE.CylinderGeometry(rad, rad * 0.84, bodyH, 14), 1),
        tx(b.cx, bodyH * 0.5, b.cz)
      );
      pushNormalizedPart(
        creamBucket,
        applyTriplanarUVs(new THREE.SphereGeometry(rad * 1.04, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 1),
        tx(b.cx, bodyH - 0.05, b.cz)
      );
      pushNormalizedPart(
        pinkBucket,
        applyTriplanarUVs(new THREE.SphereGeometry(rad * 0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 1),
        tx(b.cx, bodyH + rad * 0.45, b.cz)
      );
      pushNormalizedPart(cherryBucket, new THREE.SphereGeometry(0.32, 10, 8), tx(b.cx, bodyH + rad * 0.96, b.cz));
      // Ground shop windows facing avenue
      const fz = b.facing === 'N' ? -rad : rad;
      pushNormalizedPart(winBucket, makeBeveledBoxGeo(rad * 0.8, 0.72, 0.14, 0.02), tx(b.cx, 0.65, b.cz + fz * 0.88));
    } else if (b.biomeRole === 'candy_wafer_tower') {
      // Stacked Pastel Wafer Skyscraper + Upside-down Ice-Cream Cone Roof!
      const tiers = b.isSkyline ? 4 : 3;
      const tierH = hBase / tiers;
      for (let t = 0; t < tiers; t++) {
        const shrink = 1 - t * 0.06;
        const target = t % 3 === 0 ? waferBucket : t % 3 === 1 ? creamBucket : glazingBucket;
        pushNormalizedPart(
          target,
          makeBeveledBoxGeo(b.w * shrink, tierH - 0.05, b.d * shrink, 0.06),
          tx(b.cx, t * tierH + tierH * 0.5, b.cz)
        );
      }
      const scoopR = Math.min(b.w, b.d) * 0.36;
      pushNormalizedPart(pinkBucket, new THREE.SphereGeometry(scoopR, 12, 10), tx(b.cx, hBase + scoopR * 0.55, b.cz));
      pushNormalizedPart(
        waferBucket,
        applyTriplanarUVs(new THREE.ConeGeometry(scoopR * 0.9, scoopR * 1.9, 10), 1),
        tx(b.cx, hBase + scoopR * 1.85, b.cz, 0, 0, 0.15)
      );
    } else if (b.biomeRole === 'candy_choco') {
      // Cocoa Bar Masonry Villa w/ Dripping Pink Strawberry Icing Roof!
      pushNormalizedPart(chocoBucket, makeBeveledBoxGeo(b.w, hBase, b.d, 0.05), tx(b.cx, hBase * 0.5, b.cz));
      pushNormalizedPart(
        pinkBucket,
        makeBeveledBoxGeo(b.w + 0.24, 0.38, b.d + 0.24, 0.08),
        tx(b.cx, hBase + 0.15, b.cz)
      );
      pushNormalizedPart(
        cherryBucket,
        makeBeveledBoxGeo(b.w * 0.65, 0.55, b.d * 0.65, 0.08),
        tx(b.cx, hBase + 0.55, b.cz)
      );
      const wz = b.facing === 'N' ? -b.d * 0.5 : b.d * 0.5;
      pushNormalizedPart(winBucket, makeBeveledBoxGeo(b.w * 0.58, 0.65, 0.12, 0.02), tx(b.cx, 0.72, b.cz + wz));
      pushNormalizedPart(stripeBucket, makeBeveledBoxGeo(b.w * 0.85, 0.18, 0.45, 0.03), tx(b.cx, 1.32, b.cz + wz * 1.06));
    } else {
      // `candy_gingerbread`: Cinnamon Cottage + Frosting Gable Roof + Peppermint Medallion
      const wallH = Math.min(2.2, hBase * 0.72);
      pushNormalizedPart(gingerBucket, makeBeveledBoxGeo(b.w, wallH, b.d, 0.05), tx(b.cx, wallH * 0.5, b.cz));
      const roofH = Math.min(1.5, Math.min(b.w, b.d) * 0.34);
      const gable = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.72, roofH, 4);
      gable.rotateY(Math.PI / 4);
      pushNormalizedPart(
        creamBucket,
        gable,
        tx(b.cx, wallH + roofH * 0.5, b.cz, 0, 0, 0, b.w / Math.max(b.w, b.d), 1, b.d / Math.max(b.w, b.d))
      );
      // Striped peppermint awning & daytime skylight windows
      const fz = b.facing === 'N' ? -b.d * 0.5 - 0.12 : b.d * 0.5 + 0.12;
      pushNormalizedPart(stripeBucket, makeBeveledBoxGeo(b.w * 0.8, 0.22, 0.48, 0.04), tx(b.cx, 1.36, b.cz + fz));
      pushNormalizedPart(winBucket, makeBeveledBoxGeo(b.w * 0.54, 0.62, 0.1, 0.02), tx(b.cx, 0.7, b.cz + fz * 0.82));
      pushNormalizedPart(
        cherryBucket,
        new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12),
        tx(b.cx, wallH + roofH * 0.35, b.cz + (b.facing === 'N' ? -b.d * 0.35 : b.d * 0.35), Math.PI / 2, 0, 0)
      );
    }
  }

  finalizeBucketMesh(creamBucket, creamWallMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(gingerBucket, gingerMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(pinkBucket, pinkGlazeMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(mintBucket, mintGlazeMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(chocoBucket, chocoMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
  finalizeBucketMesh(cherryBucket, cherryMat, group, disposables, { castShadow: shadowsEnabled });
  finalizeBucketMesh(waferBucket, waferConeMat, group, disposables, { castShadow: shadowsEnabled, receiveShadow: shadowsEnabled });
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
      // 4-Tier Stepped Ancient Sandstone Pyramid + Golden Apex
      const tiers = 4;
      const totalH = Math.min(5.2, Math.min(b.w, b.d) * 0.72);
      const tH = totalH / tiers;
      for (let t = 0; t < tiers; t++) {
        const s = 1 - t * 0.22;
        pushNormalizedPart(
          t % 2 === 0 ? primaryBucket : secondaryBucket,
          makeBeveledBoxGeo(b.w * s, tH, b.d * s, 0.05),
          tx(b.cx, t * tH + tH * 0.5, b.cz)
        );
      }
      // Golden pyramidion cap & dark doorway recess
      pushNormalizedPart(
        roofBucket,
        applyTriplanarUVs(new THREE.ConeGeometry(Math.min(b.w, b.d) * 0.22, 0.95, 4), 1),
        tx(b.cx, totalH + 0.45, b.cz, 0, Math.PI / 4, 0)
      );
      const pz = b.facing === 'N' ? -b.d * 0.5 : b.d * 0.5;
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(1.4, 1.3, 0.55, 0.04), tx(b.cx, 0.65, b.cz + pz));
    } else if (role === 'desert_temple') {
      // Ancient Colonnade Sandstone Ruin Temple (stepped platform + perimeter columns + lintel)
      pushNormalizedPart(secondaryBucket, makeBeveledBoxGeo(b.w, 0.38, b.d, 0.04), tx(b.cx, 0.19, b.cz));
      const colH = 2.15;
      const colsX = Math.max(2, Math.floor(b.w / 2.2));
      const colsZ = Math.max(2, Math.floor(b.d / 2.2));
      for (let cx = 0; cx < colsX; cx++) {
        const ox = -b.w * 0.4 + (cx / Math.max(1, colsX - 1)) * (b.w * 0.8);
        for (const oz of [-b.d * 0.38, b.d * 0.38]) {
          const brokenH = (cx + i) % 3 === 1 ? colH * 0.68 : colH;
          pushNormalizedPart(
            primaryBucket,
            applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.28, brokenH, 10), 1),
            tx(b.cx + ox, 0.38 + brokenH * 0.5, b.cz + oz)
          );
        }
      }
      for (let cz = 1; cz < colsZ - 1; cz++) {
        const oz = -b.d * 0.38 + (cz / Math.max(1, colsZ - 1)) * (b.d * 0.76);
        for (const ox of [-b.w * 0.4, b.w * 0.4]) {
          pushNormalizedPart(
            primaryBucket,
            applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.28, colH, 10), 1),
            tx(b.cx + ox, 0.38 + colH * 0.5, b.cz + oz)
          );
        }
      }
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(b.w * 0.9, 0.32, b.d * 0.86, 0.04), tx(b.cx, 0.38 + colH + 0.14, b.cz));
    } else if (role === 'ice_keep') {
      const h = b.isSkyline ? 4.4 : 2.9;
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.9, h, b.d * 0.9, 0.06), tx(b.cx, h * 0.5, b.cz));
      for (const sx of [-b.w * 0.42, b.w * 0.42]) {
        for (const sz of [-b.d * 0.42, b.d * 0.42]) {
          pushNormalizedPart(
            secondaryBucket,
            applyTriplanarUVs(new THREE.CylinderGeometry(0.42, 0.5, h + 0.65, 6), 1),
            tx(b.cx + sx, (h + 0.65) * 0.5, b.cz + sz)
          );
        }
      }
      pushNormalizedPart(roofBucket, makeCrystalShardGeo(Math.min(b.w, b.d) * 0.26, 1.5, 6), tx(b.cx, h + 0.7, b.cz));
    } else if (role === 'gothic_mausoleum') {
      const h = 2.45;
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.9, h, b.d * 0.86, 0.06), tx(b.cx, h * 0.5, b.cz));
      const roofH = 1.45;
      const g = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.68, roofH, 4);
      g.rotateY(Math.PI / 4);
      pushNormalizedPart(
        roofBucket,
        g,
        tx(b.cx, h + roofH * 0.5, b.cz, 0, 0, 0, b.w / Math.max(b.w, b.d), 1, b.d / Math.max(b.w, b.d))
      );
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(0.18, 0.85, 0.18, 0.02), tx(b.cx, h + roofH + 0.35, b.cz));
      pushNormalizedPart(trimBucket, makeBeveledBoxGeo(0.55, 0.16, 0.16, 0.02), tx(b.cx, h + roofH + 0.52, b.cz));
      const fz = b.facing === 'N' ? -b.d * 0.44 : b.d * 0.44;
      pushNormalizedPart(accentBuckets[0], makeBeveledBoxGeo(0.95, 1.35, 0.14, 0.03), tx(b.cx, 0.82, b.cz + fz));
    } else if (role === 'factory_hall' || role === 'toxic_pump_station') {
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
    } else if (role === 'space_module') {
      const h = b.isSkyline ? 4.1 : 2.65;
      pushNormalizedPart(primaryBucket, makeBeveledBoxGeo(b.w * 0.94, h, b.d * 0.94, 0.12), tx(b.cx, h * 0.5, b.cz));
      pushNormalizedPart(roofBucket, makeBeveledBoxGeo(b.w * 0.64, 0.72, b.d * 0.64, 0.08), tx(b.cx, h + 0.34, b.cz));
      pushNormalizedPart(trimBucket, applyTriplanarUVs(new THREE.CylinderGeometry(0.05, 0.08, 1.8, 6), 1), tx(b.cx + b.w * 0.2, h + 1.1, b.cz));
      pushNormalizedPart(accentBuckets[i % accentBuckets.length], new THREE.BoxGeometry(b.w + 0.1, 0.14, b.d + 0.1), tx(b.cx, h * 0.72, b.cz));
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
  const glowBucket: THREE.BufferGeometry[] = [];

  for (let i = 0; i < layout.fences.length; i++) {
    const f = layout.fences[i];
    const len = f.length;
    if (kind === 'wrought_iron') {
      const spikes = Math.max(3, Math.round(len / 0.8));
      for (let s = 0; s < spikes; s++) {
        const ox = -len * 0.5 + (s / (spikes - 1)) * len;
        pushNormalizedPart(
          bucket,
          new THREE.CylinderGeometry(0.03, 0.04, 0.78, 5),
          tx(f.x + (f.axis === 'EW' ? ox : 0), 0.39, f.z + (f.axis === 'NS' ? ox : 0))
        );
      }
      for (const ry of [0.22, 0.64]) {
        pushNormalizedPart(
          bucket,
          new THREE.BoxGeometry(f.axis === 'EW' ? len : 0.06, 0.05, f.axis === 'NS' ? len : 0.06),
          tx(f.x, ry, f.z)
        );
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
      ? makeSculptMat(0x1f2937, 'dark_slate', 0.45, 0.68, 0.02)
      : makeSculptMat(0xeab308, 'riveted_iron', 0.42, 0.45, 0.02);

  finalizeBucketMesh(bucket, fenceMat, group, disposables, { castShadow: shadowsEnabled });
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
    // Sunny Striped Peppermint Candy-Cane Archway — ZERO lights/emissive glow!
    const caneMat = new THREE.MeshStandardMaterial({
      map: getCandyTileTex('arch_cane', '#fff1f2', '#f43f5e', false),
      roughness: 0.34,
      metalness: 0.04,
    });
    const mintCapMat = makeSculptMat(0x5eead4, 'candy_sugar', 0.35, 0.02, 0.02);
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: caneMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.32, 3.6, 12), 1), matrix: tx(-3.0, 1.8, 0) },
              { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.32, 3.6, 12), 1), matrix: tx(3.0, 1.8, 0) },
              {
                geometry: makeTaperedTubeGeo(
                  [new THREE.Vector3(-3.0, 3.5, 0), new THREE.Vector3(-1.8, 4.9, 0), new THREE.Vector3(0, 5.2, 0), new THREE.Vector3(1.8, 4.9, 0), new THREE.Vector3(3.0, 3.5, 0)],
                  0.28,
                  0.28,
                  18,
                  10
                ),
              },
            ],
          },
          {
            material: mintCapMat,
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.84, 0.44, 0.84, 0.06), matrix: tx(-3.0, 0.22, 0) },
              { geometry: makeBeveledBoxGeo(0.84, 0.44, 0.84, 0.06), matrix: tx(3.0, 0.22, 0) },
              { geometry: new THREE.CylinderGeometry(0.54, 0.54, 0.22, 14), matrix: tx(0, 5.2, 0, Math.PI / 2, 0, 0) },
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

  const pillarMat = makeSculptMat(
    theme === 'cyberpunk' ? 0xdc2626 : pal.facadePrimary,
    pal.bldgSurface,
    0.55,
    theme === 'desert' ? 0.08 : 0.45,
    0.02
  );
  const darkCapMat = makeSculptMat(pal.roofHex, theme === 'desert' ? 'gold_carved' : 'dark_slate', 0.48, 0.35, 0.02);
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

  // Ordered Cemetery Grave Rows (`variant === 50 || 51`)
  const graves = layout.themedProps.filter((p) => p.variant === 50 || p.variant === 51);
  if (graves.length > 0) {
    const stoneMat = makeSculptMat(0x64748b, 'dark_slate', 0.78, 0.08, 0.03);
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.25,
      roughness: 0.3,
    });
    const slabBp: DecorBlueprint = {
      tintPalette: [0x64748b, 0x475569, 0x71717a],
      layers: [
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.76, 0.18, 0.56, 0.03), matrix: tx(0, 0.09, 0) },
            { geometry: makeBeveledBoxGeo(0.54, 0.78, 0.22, 0.04), matrix: tx(0, 0.56, -0.08) },
          ],
        },
        {
          material: runeMat,
          parts: [{ geometry: makeBeveledBoxGeo(0.14, 0.32, 0.04, 0.01), matrix: tx(0, 0.62, 0.04) }],
        },
      ],
    };
    const crossBp: DecorBlueprint = {
      tintPalette: [0x64748b, 0x475569, 0x52525b],
      layers: [
        {
          material: stoneMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(0.68, 0.2, 0.48, 0.03), matrix: tx(0, 0.1, 0) },
            { geometry: makeBeveledBoxGeo(0.18, 0.98, 0.18, 0.03), matrix: tx(0, 0.68, -0.06) },
            { geometry: makeBeveledBoxGeo(0.56, 0.16, 0.16, 0.03), matrix: tx(0, 0.88, -0.06) },
          ],
        },
      ],
    };
    instantiateDecorVariants([slabBp, crossBp], toDecorPlacements(graves), group, disposables, shadowsEnabled);
  }

  // Cemetery plot corner stone posts (`variant === 98`)
  const posts = layout.themedProps.filter((p) => p.variant === 98);
  if (posts.length > 0) {
    instantiateDecorBlueprint(
      {
        layers: [
          {
            material: makeSculptMat(0x475569, 'dark_slate', 0.78, 0.08, 0.03),
            castShadow: shadowsEnabled,
            parts: [
              { geometry: makeBeveledBoxGeo(0.52, 1.15, 0.52, 0.04), matrix: tx(0, 0.58, 0) },
              { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.38, 0.36, 4), 1), matrix: tx(0, 1.32, 0, 0, Math.PI / 4, 0) },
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

  const isCyberOrSpace = theme === 'cyberpunk' || theme === 'space_station';
  const isFactory = theme === 'factory';

  if (theme === 'candy_park') {
    // Sunny Pastel Daytime Ice-Cream & Candy Parade Carts (ZERO lights/neon!)
    const cartBodyMat = makeSculptMat(0xffffff, 'candy_sugar', 0.46, 0.04, 0.02);
    const canopyMat = new THREE.MeshStandardMaterial({
      map: getCandyTileTex('cart_canopy', '#fff1f2', '#38bdf8', true),
      roughness: 0.48,
    });
    const wheelMat = makeSculptMat(0xf472b6, 'candy_sugar', 0.45, 0.04, 0.02);
    const cherryMat = makeSculptMat(0xe11d48, 'candy_sugar', 0.16, 0.06, 0.01);

    const candyCartBp: DecorBlueprint = {
      tintPalette: pal.vehicleColors,
      layers: [
        {
          material: cartBodyMat,
          castShadow: shadowsEnabled,
          parts: [
            { geometry: makeBeveledBoxGeo(2.08, 0.62, 0.98, 0.06), matrix: tx(0, 0.58, 0) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.05, 0.05, 0.86, 6), 1), matrix: tx(-0.82, 1.28, 0.38) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.05, 0.05, 0.86, 6), 1), matrix: tx(0.82, 1.28, 0.38) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.05, 0.05, 0.86, 6), 1), matrix: tx(-0.82, 1.28, -0.38) },
            { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.05, 0.05, 0.86, 6), 1), matrix: tx(0.82, 1.28, -0.38) },
          ],
        },
        {
          material: canopyMat,
          castShadow: shadowsEnabled,
          parts: [{ geometry: makeBeveledBoxGeo(2.26, 0.24, 1.18, 0.06), matrix: tx(0, 1.72, 0) }],
        },
        {
          material: cherryMat,
          parts: [{ geometry: new THREE.SphereGeometry(0.3, 10, 8), matrix: tx(0, 2.02, 0) }],
        },
        {
          material: wheelMat,
          parts: [
            { geometry: makeSpokedGearGeo(0.28, 0.09, 0.12, 8), matrix: tx(-0.7, 0.28, 0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.28, 0.09, 0.12, 8), matrix: tx(-0.7, 0.28, -0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.28, 0.09, 0.12, 8), matrix: tx(0.7, 0.28, 0.52, Math.PI / 2, 0, 0) },
            { geometry: makeSpokedGearGeo(0.28, 0.09, 0.12, 8), matrix: tx(0.7, 0.28, -0.52, Math.PI / 2, 0, 0) },
          ],
        },
      ],
    };
    instantiateDecorBlueprint(candyCartBp, placements, group, disposables, shadowsEnabled);
    return;
  }

  const bodyMat = makeSculptMat(0xffffff, isCyberOrSpace ? 'cyber_carbon' : 'riveted_iron', 0.3, 0.65, 0.02);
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

  if (isCyberOrSpace) {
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
