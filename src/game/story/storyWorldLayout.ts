/**
 * MechaBombers - Story Mode 10-Biome Authentic World Layout & Spatial Planner
 *
 * Pure deterministic planner (zero Three.js) giving EACH of the 10 Story Mode planets
 * its own bespoke spatial archetype, ground organization, structural dividers, landmarks,
 * and strict zero-clutter placement:
 *
 *  1. meadow (prehistoric_wilds)      — Organic winding dirt trails, dense forest groves, giant ribcage arches, dino skulls & fossils (ZERO buildings/fences/wagons/lights)
 *  2. lava (volcanic_caldera)         — Winding molten magma fissures/channels, basalt bridges, small/med volcanoes & obsidian spires (ZERO buildings/arches/cars/lights)
 *  3. desert (ancient_ruins)          — Sandstone processional causeways, stepped pyramids, ruined temples, obelisks, sphinxes & palm oases (ZERO modern shops/wagons)
 *  4. ice_castle (glacial_citadel)    — Carved ice causeways, crystal bastion partition walls, frozen keeps, crystal ridges & alpine pines (ZERO cars/sleighs)
 *  5. factory (partitioned_factory)   — Enclosed industrial floor divided into walled wings (Logistics, Assembly w/ Robot Arms, Press/Boiler Bay, Dynamos) + tram rails
 *  6. toxic_sewer (biotoxic_facility) — Concrete containment chambers w/ wall dividers, green bio-sludge drainage canals, grate catwalks, bio-vat rows & pipes
 *  7. space_station (orbital_fortress)— Titanium bulkhead compartments (West Hangar w/ docked shuttles, Sensor/Reactor Wings, Core Command)
 *  8. haunted_graveyard (gothic_cemetery) — Cobblestone paths, 6 walled/iron-railed burial plots, ordered tombstone rows, gothic mausoleums & dead oaks (ZERO cars)
 *  9. candy_park (candy_city)         — Neo-Tokyo-style organized street/block city grid with 100% CANDY-themed buildings & carts, BRIGHT DAYLIGHT (ZERO lights/neon/glow!)
 * 10. cyberpunk (cyber_metropolis)    — Night-time Neo Tokyo Neon: wet asphalt streets, crosswalks, signals, neon curbs, skyscrapers, streetlamps, toriis & cyber-cars
 */

import type { ArenaTheme } from '../types';
import { createSectorPuzzleBlueprint, getSecretRoomLayout } from './storyPuzzles';
import type { StorySectorId } from './storyTypes';

export type WorldArchetype =
  | 'prehistoric_wilds'
  | 'volcanic_caldera'
  | 'ancient_ruins'
  | 'glacial_citadel'
  | 'partitioned_factory'
  | 'biotoxic_facility'
  | 'orbital_fortress'
  | 'gothic_cemetery'
  | 'candy_city'
  | 'cyber_metropolis';

export type CorridorSurfaceStyle =
  | 'earth_trail'
  | 'sandstone_causeway'
  | 'candy_promenade'
  | 'factory_catwalk'
  | 'toxic_grate'
  | 'ice_causeway'
  | 'obsidian_bridge'
  | 'crypt_cobble'
  | 'cyber_asphalt'
  | 'space_deck';

export interface CorridorSegmentSpec {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  axis: 'EW' | 'NS';
  isMainArtery: boolean;
}

export interface PlazaSpec {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cx: number;
  cz: number;
  kind: 'landing_pad' | 'central_hub' | 'arena_concourse' | 'puzzle_court' | 'secret_approach';
}

export interface CrosswalkSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  axis: 'EW' | 'NS';
}

export interface DistrictPadSpec {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cx: number;
  cz: number;
  w: number;
  d: number;
  kind: 'sidewalk' | 'candy_block' | 'foundry_bay' | 'citadel_ward';
}

export interface BuildingFootprintSpec {
  bx0: number;
  bz0: number;
  bx1: number;
  bz1: number;
  cx: number;
  cz: number;
  w: number;
  d: number;
  facing: 'N' | 'S' | 'E' | 'W';
  variant: number;
  heightScale: number;
  isSkyline: boolean;
  tintIndex: number;
  biomeRole:
    | 'cyber_tower'
    | 'candy_gingerbread'
    | 'candy_cupcake'
    | 'candy_wafer_tower'
    | 'candy_choco'
    | 'desert_pyramid'
    | 'desert_temple'
    | 'ice_keep'
    | 'gothic_mausoleum'
    | 'factory_hall'
    | 'toxic_pump_station'
    | 'space_module';
}

export interface PartitionWallSpec {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  axis: 'EW' | 'NS';
  style: 'factory_steel' | 'toxic_concrete' | 'space_bulkhead' | 'ice_bastion' | 'graveyard_stone';
  hasDoorFrame?: boolean;
}

export interface CanalOrFissureRunSpec {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  axis: 'EW' | 'NS';
  width: number;
  kind: 'magma_river' | 'sludge_canal';
}

export interface BiomeLandmarkSpec {
  kind:
    | 'rib_arch'
    | 'dino_skull'
    | 'volcano_med'
    | 'volcano_small'
    | 'obsidian_spire'
    | 'obelisk'
    | 'sphinx_statue'
    | 'factory_robot'
    | 'hydraulic_press'
    | 'crate_stack'
    | 'bio_vat_unit'
    | 'ice_turret'
    | 'gargoyle_statue';
  x: number;
  z: number;
  rotY: number;
  scale: number;
  tintIndex: number;
  /** Center solid radius (ignored when pierOffsets handles arch columns) */
  solidRadiusX?: number;
  solidRadiusZ?: number;
  /** Archways keep center walkable and only block left/right piers */
  pierOffsets?: Array<[number, number]>;
}

export interface LinearInfraPlacement {
  x: number;
  z: number;
  rotY: number;
  variant: number;
  tintIndex: number;
  solid: boolean;
  spanX?: number;
  spanZ?: number;
}

export interface FenceStripSpec {
  x: number;
  z: number;
  length: number;
  axis: 'EW' | 'NS';
  kind: 'wrought_iron' | 'hazard_rail' | 'energy_barrier';
}

export interface OrganizedPlotRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  kind:
    | 'forest_grove'
    | 'oasis_ward'
    | 'cemetery_rows'
    | 'caldera_field'
    | 'industrial_yard'
    | 'park_plaza'
    | 'glacier_shelf';
}

export interface StoryWorldInfrastructureLayout {
  sectorId: StorySectorId;
  theme: ArenaTheme;
  archetype: WorldArchetype;
  corridorStyle: CorridorSurfaceStyle;
  cols: number;
  rows: number;
  corridors: CorridorSegmentSpec[];
  plazas: PlazaSpec[];
  crosswalks: CrosswalkSpec[];
  districtPads: DistrictPadSpec[];
  buildings: BuildingFootprintSpec[];
  partitionWalls: PartitionWallSpec[];
  canals: CanalOrFissureRunSpec[];
  landmarks: BiomeLandmarkSpec[];
  curbLights: LinearInfraPlacement[];
  signals: LinearInfraPlacement[];
  vehicles: LinearInfraPlacement[];
  themedProps: LinearInfraPlacement[];
  overheadArches: LinearInfraPlacement[];
  avenueTrees: LinearInfraPlacement[];
  fences: FenceStripSpec[];
  organizedPlots: OrganizedPlotRect[];
  keepClearMask: Uint8Array;
  gameplayKeepClearMask: Uint8Array;
  solidLayoutMask: Uint8Array;
}

export interface BiomeInfraRules {
  archetype: WorldArchetype;
  corridorStyle: CorridorSurfaceStyle;
  allowRandomHardBlocks: boolean;
  hasRaisedSidewalks: boolean;
  hasCrosswalks: boolean;
  hasTrafficSignals: boolean;
  hasCurbLights: boolean;
  hasOverheadArches: boolean;
  hasVehicles: boolean;
  hasEmissiveAccents: boolean;
}

const BIOME_RULES: Record<string, BiomeInfraRules> = {
  meadow: {
    archetype: 'prehistoric_wilds',
    corridorStyle: 'earth_trail',
    allowRandomHardBlocks: true,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // ZERO streetlamps or lantern poles in prehistoric wilds
    hasOverheadArches: false, // uses Giant Ribcage Fossils in `landmarks` instead
    hasVehicles: false, // ZERO cars/wagons
    hasEmissiveAccents: false,
  },
  lava: {
    archetype: 'volcanic_caldera',
    corridorStyle: 'obsidian_bridge',
    allowRandomHardBlocks: true,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // ZERO lamps/braziers on poles
    hasOverheadArches: false, // ZERO pipe/brick arches
    hasVehicles: false, // ZERO vehicles
    hasEmissiveAccents: true, // natural glowing magma fissures/craters
  },
  desert: {
    archetype: 'ancient_ruins',
    corridorStyle: 'sandstone_causeway',
    allowRandomHardBlocks: true,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // fire braziers strictly placed beside temples/courts via relics
    hasOverheadArches: true, // eroded sandstone temple gateways
    hasVehicles: false, // ZERO modern carts/cars
    hasEmissiveAccents: false,
  },
  ice_castle: {
    archetype: 'glacial_citadel',
    corridorStyle: 'ice_causeway',
    allowRandomHardBlocks: true,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // crystal spires only
    hasOverheadArches: true, // glacial fortress ice arches
    hasVehicles: false, // ZERO sleighs/vehicles
    hasEmissiveAccents: true,
  },
  factory: {
    archetype: 'partitioned_factory',
    corridorStyle: 'factory_catwalk',
    allowRandomHardBlocks: false, // partitioned walls + machines replace random rock pimples
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false,
    hasOverheadArches: true, // steel crane gantries spanning factory aisles
    hasVehicles: true, // rail flatbed loaders inside logistics corridor
    hasEmissiveAccents: true,
  },
  toxic_sewer: {
    archetype: 'biotoxic_facility',
    corridorStyle: 'toxic_grate',
    allowRandomHardBlocks: false,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false,
    hasOverheadArches: true, // toxic pipe viaducts
    hasVehicles: false, // ZERO cars
    hasEmissiveAccents: true,
  },
  space_station: {
    archetype: 'orbital_fortress',
    corridorStyle: 'space_deck',
    allowRandomHardBlocks: false,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false,
    hasOverheadArches: true, // pressurized bulkhead gantry arches
    hasVehicles: true, // docked star-fighters / hangar cargo tugs inside Hangar Wing
    hasEmissiveAccents: true,
  },
  haunted_graveyard: {
    archetype: 'gothic_cemetery',
    corridorStyle: 'crypt_cobble',
    allowRandomHardBlocks: true,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // gothic lanterns strictly placed via `lanterns` at key trail junctions
    hasOverheadArches: true, // gothic iron cemetery gates
    hasVehicles: false, // ZERO cars
    hasEmissiveAccents: true,
  },
  candy_park: {
    archetype: 'candy_city',
    corridorStyle: 'candy_promenade',
    allowRandomHardBlocks: false, // organized candy blocks & streets like Neo Tokyo
    hasRaisedSidewalks: true, // wafer/biscuit blocks like Neo Tokyo!
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // ZERO night streetlamps!
    hasOverheadArches: true, // daylight candy-cane arches
    hasVehicles: true, // cheerful daytime candy/ice-cream parade carts
    hasEmissiveAccents: false, // ZERO neon/lights — crisp sunny daytime candy world!
  },
  cyberpunk: {
    archetype: 'cyber_metropolis',
    corridorStyle: 'cyber_asphalt',
    allowRandomHardBlocks: false,
    hasRaisedSidewalks: true,
    hasCrosswalks: true,
    hasTrafficSignals: true,
    hasCurbLights: true,
    hasOverheadArches: true,
    hasVehicles: true,
    hasEmissiveAccents: true,
  },
};

export function getBiomeInfraRules(theme: ArenaTheme): BiomeInfraRules {
  return BIOME_RULES[theme] || BIOME_RULES.meadow;
}

const EXPOSED_BONUS_COORDS: ReadonlyArray<[number, number]> = [
  [18, 8],
  [90, 6],
  [90, 98],
  [175, 28],
  [175, 76],
  [177, 52],
  [18, 96],
  [124, 10],
  [124, 94],
];

function layoutRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function markMaskRect(
  mask: Uint8Array,
  cols: number,
  rows: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number
): void {
  const sx = Math.max(0, Math.floor(x0));
  const sz = Math.max(0, Math.floor(z0));
  const ex = Math.min(cols - 1, Math.ceil(x1));
  const ez = Math.min(rows - 1, Math.ceil(z1));
  for (let z = sz; z <= ez; z++) {
    const off = z * cols;
    for (let x = sx; x <= ex; x++) {
      mask[off + x] = 1;
    }
  }
}

function isRectMasked(
  mask: Uint8Array,
  cols: number,
  rows: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number
): boolean {
  const sx = Math.max(0, Math.floor(x0));
  const sz = Math.max(0, Math.floor(z0));
  const ex = Math.min(cols - 1, Math.ceil(x1));
  const ez = Math.min(rows - 1, Math.ceil(z1));
  if (sx < 2 || sz < 2 || ex >= cols - 2 || ez >= rows - 2) return true;
  for (let z = sz; z <= ez; z++) {
    const off = z * cols;
    for (let x = sx; x <= ex; x++) {
      if (mask[off + x]) return true;
    }
  }
  return false;
}

function carveBlockedIntervalsX(
  xStart: number,
  xEnd: number,
  z0: number,
  z1: number,
  obstacles: Array<{ x0: number; z0: number; x1: number; z1: number }>
): Array<[number, number]> {
  let intervals: Array<[number, number]> = [[xStart, xEnd]];
  for (const ob of obstacles) {
    if (z1 < ob.z0 || z0 > ob.z1) continue;
    const next: Array<[number, number]> = [];
    for (const [a, b] of intervals) {
      if (ob.x1 < a || ob.x0 > b) {
        next.push([a, b]);
      } else {
        if (ob.x0 - 1 >= a + 2) next.push([a, ob.x0 - 1]);
        if (ob.x1 + 1 <= b - 2) next.push([ob.x1 + 1, b]);
      }
    }
    intervals = next;
  }
  return intervals;
}

function carveBlockedIntervalsZ(
  zStart: number,
  zEnd: number,
  x0: number,
  x1: number,
  obstacles: Array<{ x0: number; z0: number; x1: number; z1: number }>
): Array<[number, number]> {
  let intervals: Array<[number, number]> = [[zStart, zEnd]];
  for (const ob of obstacles) {
    if (x1 < ob.x0 || x0 > ob.x1) continue;
    const next: Array<[number, number]> = [];
    for (const [a, b] of intervals) {
      if (ob.z1 < a || ob.z0 > b) {
        next.push([a, b]);
      } else {
        if (ob.z0 - 1 >= a + 2) next.push([a, ob.z0 - 1]);
        if (ob.z1 + 1 <= b - 2) next.push([ob.z1 + 1, b]);
      }
    }
    intervals = next;
  }
  return intervals;
}

export function buildStoryWorldLayout(
  sectorId: StorySectorId,
  theme: ArenaTheme,
  cols = 185,
  rows = 105
): StoryWorldInfrastructureLayout {
  const rules = getBiomeInfraRules(theme);
  const rng = layoutRng(sectorId.length * 4999 + theme.length * 1993 + 911);
  const total = cols * rows;
  const keepClearMask = new Uint8Array(total);
  const gameplayKeepClearMask = new Uint8Array(total);
  const solidLayoutMask = new Uint8Array(total);

  const blueprint = createSectorPuzzleBlueprint(sectorId);
  const sec = blueprint.secret;
  const secretLayout = getSecretRoomLayout(sec.centerX, sec.centerY, cols, rows);

  const hardStructureObstacles: Array<{ x0: number; z0: number; x1: number; z1: number }> = [
    { x0: 131, z0: 35, x1: 169, z1: 69 },
    {
      x0: secretLayout.minX - 1,
      z0: secretLayout.minY - 1,
      x1: secretLayout.maxX + 1,
      z1: secretLayout.maxY + 1,
    },
  ];
  if (blueprint.relayRooms) {
    for (const r of blueprint.relayRooms) {
      hardStructureObstacles.push({
        x0: r.minX,
        z0: r.minY,
        x1: r.maxX,
        z1: r.maxY,
      });
    }
  }

  // Outer perimeter safety margin
  markMaskRect(gameplayKeepClearMask, cols, rows, 0, 0, cols - 1, 2);
  markMaskRect(gameplayKeepClearMask, cols, rows, 0, rows - 3, cols - 1, rows - 1);
  markMaskRect(gameplayKeepClearMask, cols, rows, 0, 0, 2, rows - 1);
  markMaskRect(gameplayKeepClearMask, cols, rows, cols - 3, 0, cols - 1, rows - 1);

  // Bomber-One landing zone + boarding apron
  markMaskRect(gameplayKeepClearMask, cols, rows, 4, 44, 24, 60);
  // Battle Arena + walkway ring + West approach threshold
  markMaskRect(gameplayKeepClearMask, cols, rows, 128, 33, 171, 71);
  // Puzzle nodes & sub-gates
  for (const node of blueprint.puzzle.nodes) {
    markMaskRect(gameplayKeepClearMask, cols, rows, node.x - 4, node.y - 4, node.x + 4, node.y + 4);
  }
  for (const sg of blueprint.puzzle.subGates) {
    markMaskRect(gameplayKeepClearMask, cols, rows, sg.x - 3, sg.y - 4, sg.x + 3, sg.y + 4);
  }
  // Relay bays & door approaches
  if (blueprint.relayRooms) {
    for (const r of blueprint.relayRooms) {
      markMaskRect(gameplayKeepClearMask, cols, rows, r.minX - 2, r.minY - 2, r.maxX + 2, r.maxY + 2);
    }
  }
  // Secret Vault + entrance threshold
  markMaskRect(
    gameplayKeepClearMask,
    cols,
    rows,
    secretLayout.minX - 3,
    secretLayout.minY - 3,
    secretLayout.maxX + 3,
    secretLayout.maxY + 3
  );
  // Exposed frontier bonuses
  for (const [bx, bz] of EXPOSED_BONUS_COORDS) {
    markMaskRect(gameplayKeepClearMask, cols, rows, bx - 2, bz - 2, bx + 2, bz + 2);
  }

  keepClearMask.set(gameplayKeepClearMask);

  const corridors: CorridorSegmentSpec[] = [];
  const plazas: PlazaSpec[] = [
    { x0: 6, z0: 45, x1: 22, z1: 59, cx: 14, cz: 52, kind: 'landing_pad' },
    { x0: 125, z0: 46, x1: 131, z1: 58, cx: 128, cz: 52, kind: 'arena_concourse' },
  ];
  const crosswalks: CrosswalkSpec[] = [];
  const districtPads: DistrictPadSpec[] = [];
  const buildings: BuildingFootprintSpec[] = [];
  const partitionWalls: PartitionWallSpec[] = [];
  const canals: CanalOrFissureRunSpec[] = [];
  const landmarks: BiomeLandmarkSpec[] = [];
  const curbLights: LinearInfraPlacement[] = [];
  const signals: LinearInfraPlacement[] = [];
  const vehicles: LinearInfraPlacement[] = [];
  const themedProps: LinearInfraPlacement[] = [];
  const overheadArches: LinearInfraPlacement[] = [];
  const avenueTrees: LinearInfraPlacement[] = [];
  const fences: FenceStripSpec[] = [];
  const organizedPlots: OrganizedPlotRect[] = [];

  const registerSolidRect = (x0: number, z0: number, x1: number, z1: number) => {
    for (let z = Math.max(0, Math.floor(z0)); z <= Math.min(rows - 1, Math.ceil(z1)); z++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(cols - 1, Math.ceil(x1)); x++) {
        if (!gameplayKeepClearMask[z * cols + x]) {
          solidLayoutMask[z * cols + x] = 1;
          keepClearMask[z * cols + x] = 1;
        }
      }
    }
  };

  const addCorridorRect = (
    xStart: number,
    xEnd: number,
    z0: number,
    z1: number,
    axis: 'EW' | 'NS',
    isMainArtery: boolean
  ) => {
    if (axis === 'EW') {
      const segs = carveBlockedIntervalsX(xStart, xEnd, z0, z1, hardStructureObstacles);
      for (const [sx, ex] of segs) {
        corridors.push({ x0: sx, z0, x1: ex, z1, axis, isMainArtery });
        markMaskRect(keepClearMask, cols, rows, sx - 1, z0 - 1, ex + 1, z1 + 1);
      }
    } else {
      const segs = carveBlockedIntervalsZ(z0, z1, xStart, xEnd, hardStructureObstacles);
      for (const [sz, ez] of segs) {
        corridors.push({ x0: xStart, z0: sz, x1: xEnd, z1: ez, axis, isMainArtery });
        markMaskRect(keepClearMask, cols, rows, xStart - 1, sz - 1, xEnd + 1, ez + 1);
      }
    }
  };

  const addPartitionWall = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    axis: 'EW' | 'NS',
    style: PartitionWallSpec['style'],
    hasDoorFrame = false
  ) => {
    if (isRectMasked(gameplayKeepClearMask, cols, rows, x0, z0, x1, z1)) return;
    partitionWalls.push({ x0, z0, x1, z1, axis, style, hasDoorFrame });
    registerSolidRect(x0, z0, x1, z1);
  };

  const tryPlaceLandmark = (spec: BiomeLandmarkSpec, pad = 1): boolean => {
    const rx = spec.solidRadiusX ?? 1;
    const rz = spec.solidRadiusZ ?? 1;
    const cx = Math.round(spec.x);
    const cz = Math.round(spec.z);
    if (spec.pierOffsets && spec.pierOffsets.length > 0) {
      for (const [ox, oz] of spec.pierOffsets) {
        const px = Math.round(spec.x + ox);
        const pz = Math.round(spec.z + oz);
        if (isRectMasked(gameplayKeepClearMask, cols, rows, px - 1, pz - 1, px + 1, pz + 1)) return false;
        if (isRectMasked(solidLayoutMask, cols, rows, px - 1, pz - 1, px + 1, pz + 1)) return false;
      }
      landmarks.push(spec);
      for (const [ox, oz] of spec.pierOffsets) {
        const px = Math.round(spec.x + ox);
        const pz = Math.round(spec.z + oz);
        registerSolidRect(px, pz, px, pz);
      }
      return true;
    }
    if (isRectMasked(gameplayKeepClearMask, cols, rows, cx - rx - pad, cz - rz - pad, cx + rx + pad, cz + rz + pad)) {
      return false;
    }
    if (isRectMasked(solidLayoutMask, cols, rows, cx - rx - pad, cz - rz - pad, cx + rx + pad, cz + rz + pad)) {
      return false;
    }
    landmarks.push(spec);
    registerSolidRect(cx - rx, cz - rz, cx + rx, cz + rz);
    return true;
  };

  const tryPlaceBuilding = (
    bx0: number,
    bz0: number,
    bx1: number,
    bz1: number,
    facing: BuildingFootprintSpec['facing'],
    biomeRole: BuildingFootprintSpec['biomeRole'],
    variant: number,
    heightScale: number,
    isSkyline: boolean,
    tintIndex: number
  ): boolean => {
    if (bx1 - bx0 < 2 || bz1 - bz0 < 2) return false;
    if (isRectMasked(gameplayKeepClearMask, cols, rows, bx0 - 1, bz0 - 1, bx1 + 1, bz1 + 1)) return false;
    if (isRectMasked(solidLayoutMask, cols, rows, bx0 - 1, bz0 - 1, bx1 + 1, bz1 + 1)) return false;
    buildings.push({
      bx0,
      bz0,
      bx1,
      bz1,
      cx: (bx0 + bx1) * 0.5,
      cz: (bz0 + bz1) * 0.5,
      w: bx1 - bx0 + 1 - 0.14,
      d: bz1 - bz0 + 1 - 0.14,
      facing,
      variant,
      heightScale,
      isSkyline,
      tintIndex,
      biomeRole,
    });
    registerSolidRect(bx0, bz0, bx1, bz1);
    return true;
  };

  // Mark puzzle plazas
  for (const node of blueprint.puzzle.nodes) {
    plazas.push({
      x0: node.x - 2,
      z0: node.y - 2,
      x1: node.x + 2,
      z1: node.y + 2,
      cx: node.x,
      cz: node.y,
      kind: 'puzzle_court',
    });
    markMaskRect(keepClearMask, cols, rows, node.x - 3, node.y - 3, node.x + 3, node.y + 3);
  }
  plazas.push({
    x0: secretLayout.doorX - (secretLayout.openSide === 'west' ? 3 : 2),
    z0: secretLayout.doorY - (secretLayout.openSide === 'west' ? 2 : secretLayout.openSide === 'north' ? 3 : 0),
    x1: secretLayout.doorX + (secretLayout.openSide === 'west' ? 0 : 2),
    z1: secretLayout.doorY + (secretLayout.openSide === 'west' ? 2 : secretLayout.openSide === 'south' ? 3 : 0),
    cx: secretLayout.doorX,
    cz: secretLayout.doorY,
    kind: 'secret_approach',
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PER-BIOME BESPOKE WORLD CONSTRUCTION (NO GENERIC CITY GRID OUTSIDE CITIES!)
  // ═══════════════════════════════════════════════════════════════════════════

  if (theme === 'meadow') {
    // 1. PREHISTORIC WILDERNESS: Winding dirt trails through deep forest groves, giant fossil ribs & dino skulls!
    // Organic staggered stepping dirt trail network linking Bomber-One, Secret Glade (28,16), 3 Totems & Arena
    const organicTrails: Array<[number, number, number, number, 'EW' | 'NS', boolean]> = [
      [20, 50, 44, 53, 'EW', true],
      [42, 46, 70, 49, 'EW', true],
      [68, 48, 94, 52, 'EW', true],
      [92, 51, 130, 54, 'EW', true],
      // North trail toward Totem 1 (52,24), Secret Glade (28,16), and Totem 3 (112,34)
      [26, 22, 29, 48, 'NS', false],
      [27, 22, 55, 25, 'EW', false],
      [51, 24, 54, 48, 'NS', false],
      [53, 32, 114, 35, 'EW', false],
      [110, 34, 113, 52, 'NS', false],
      // South trail toward Totem 2 (86,80) & lower bonuses
      [46, 53, 49, 82, 'NS', false],
      [48, 79, 90, 82, 'EW', false],
      [85, 52, 88, 96, 'NS', false],
      // Outer frontier loops (connecting exposed bonuses at 18,8 / 90,6 / 124,10 / 124,94 / 175,28 / 175,76)
      [18, 7, 126, 9, 'EW', false],
      [18, 95, 126, 97, 'EW', false],
      [88, 8, 91, 26, 'NS', false],
      [123, 8, 126, 96, 'NS', false],
      [125, 27, 176, 30, 'EW', false],
      [125, 74, 176, 77, 'EW', false],
      [174, 28, 176, 76, 'NS', false],
    ];
    for (const [x0, z0, x1, z1, axis, main] of organicTrails) {
      addCorridorRect(x0, x1, z0, z1, axis, main);
    }

    // Giant Prehistoric Ribcage Arches spanning major trails (center open, side bone bases solid)
    const ribSpots: Array<[number, number, number]> = [
      [36, 52, Math.PI / 2],
      [78, 50, Math.PI / 2],
      [104, 52, Math.PI / 2],
      [52, 36, 0],
      [86, 66, 0],
      [112, 42, 0],
    ];
    for (const [rx, rz, ry] of ribSpots) {
      const piers: Array<[number, number]> =
        Math.abs(ry) > 0.5 ? [[0, -3], [0, 3]] : [[-3, 0], [3, 0]];
      tryPlaceLandmark({
        kind: 'rib_arch',
        x: rx,
        z: rz,
        rotY: ry,
        scale: 1.05,
        tintIndex: 0,
        pierOffsets: piers,
      });
    }

    // Colossal Prehistoric Dino Skulls & Spine Fossil Landmarks nestled beside glades
    const skullSpots: Array<[number, number, number, number]> = [
      [36, 34, 0.5, 1.25],
      [66, 20, -0.4, 1.18],
      [98, 22, 0.9, 1.28],
      [34, 72, -0.8, 1.22],
      [68, 88, 0.3, 1.26],
      [106, 72, -0.5, 1.15],
      [148, 20, 0.2, 1.2],
      [152, 84, -0.6, 1.24],
    ];
    for (let i = 0; i < skullSpots.length; i++) {
      const [sx, sz, ry, sc] = skullSpots[i];
      tryPlaceLandmark({
        kind: 'dino_skull',
        x: sx,
        z: sz,
        rotY: ry,
        scale: sc,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // Cohesive Prehistoric Forest Groves surrounding clearings
    const meadowGroves: Array<[number, number, number, number]> = [
      [6, 12, 22, 34],
      [36, 12, 48, 28],
      [58, 14, 82, 29],
      [94, 12, 118, 28],
      [134, 12, 170, 25],
      [26, 62, 44, 86],
      [54, 58, 78, 76],
      [96, 58, 120, 86],
      [134, 78, 170, 92],
      [6, 64, 20, 88],
    ];
    for (const [x0, z0, x1, z1] of meadowGroves) {
      organizedPlots.push({ x0, z0, x1, z1, kind: 'forest_grove' });
    }
  } else if (theme === 'lava') {
    // 2. VOLCANIC CALDERA: Natural obsidian rock paths + meandering glowing MAGMA SULCOS + Small & Medium Volcanoes!
    // Solid ground routes (dark ash / basalt bridges over magma rivers)
    const lavaPaths: Array<[number, number, number, number, 'EW' | 'NS', boolean]> = [
      [20, 50, 130, 54, 'EW', true],
      [28, 14, 120, 17, 'EW', false],
      [38, 25, 118, 28, 'EW', false],
      [40, 76, 118, 79, 'EW', false],
      [20, 92, 126, 95, 'EW', false],
      [34, 16, 37, 94, 'NS', false],
      [63, 15, 66, 92, 'NS', false],
      [82, 8, 86, 96, 'NS', true],
      [113, 15, 117, 92, 'NS', false],
      [125, 10, 128, 94, 'NS', false],
      [126, 28, 176, 31, 'EW', false],
      [126, 73, 176, 76, 'EW', false],
      [174, 28, 176, 76, 'NS', false],
    ];
    for (const [x0, z0, x1, z1, axis, main] of lavaPaths) {
      addCorridorRect(x0, x1, z0, z1, axis, main);
    }

    // Winding glowing lava sulcos/channels cutting through volcanic fields (paths cross right over cleanly!)
    const lavaSulcos: CanalOrFissureRunSpec[] = [
      { x0: 14, z0: 21, x1: 120, z1: 21, axis: 'EW', width: 1.4, kind: 'magma_river' },
      { x0: 26, z0: 41, x1: 122, z1: 41, axis: 'EW', width: 1.6, kind: 'magma_river' },
      { x0: 26, z0: 63, x1: 122, z1: 63, axis: 'EW', width: 1.6, kind: 'magma_river' },
      { x0: 14, z0: 85, x1: 120, z1: 85, axis: 'EW', width: 1.4, kind: 'magma_river' },
      { x0: 48, z0: 10, x1: 48, z1: 92, axis: 'NS', width: 1.4, kind: 'magma_river' },
      { x0: 74, z0: 10, x1: 74, z1: 92, axis: 'NS', width: 1.5, kind: 'magma_river' },
      { x0: 121, z0: 18, x1: 121, z1: 88, axis: 'NS', width: 1.4, kind: 'magma_river' },
      { x0: 136, z0: 18, x1: 168, z1: 18, axis: 'EW', width: 1.3, kind: 'magma_river' },
      { x0: 136, z0: 86, x1: 168, z1: 86, axis: 'EW', width: 1.3, kind: 'magma_river' },
    ];
    canals.push(...lavaSulcos);

    // Medium Active Volcanoes seated at structured caldera pockets flanking fissures
    const medVolcanoSpots: Array<[number, number, number]> = [
      [14, 14, 1.32], [54, 12, 1.24], [94, 14, 1.36], [146, 14, 1.28], [164, 20, 1.34],
      [29, 34, 1.22], [56, 35, 1.35], [104, 34, 1.28],
      [30, 70, 1.32], [56, 70, 1.25], [96, 70, 1.35], [108, 86, 1.26],
      [16, 76, 1.22], [44, 88, 1.34], [78, 88, 1.28], [150, 86, 1.35],
    ];
    for (let i = 0; i < medVolcanoSpots.length; i++) {
      const [vx, vz, sc] = medVolcanoSpots[i];
      tryPlaceLandmark({
        kind: 'volcano_med',
        x: vx,
        z: vz,
        rotY: (i * 1.1) % (Math.PI * 2),
        scale: sc,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // Smaller satellite volcanic cones + jagged obsidian crystal spires
    const smallVolcanoSpots: Array<[number, number, number]> = [
      [22, 30, 0.88], [42, 34, 0.92], [72, 32, 0.85], [90, 32, 0.90], [116, 35, 0.88],
      [42, 68, 0.92], [70, 66, 0.86], [120, 66, 0.90], [24, 82, 0.88], [60, 86, 0.94],
      [100, 90, 0.86], [136, 22, 0.92], [164, 82, 0.90],
    ];
    for (let i = 0; i < smallVolcanoSpots.length; i++) {
      const [vx, vz, sc] = smallVolcanoSpots[i];
      tryPlaceLandmark({
        kind: i % 3 === 1 ? 'obsidian_spire' : 'volcano_small',
        x: vx,
        z: vz,
        rotY: (i * 1.7) % (Math.PI * 2),
        scale: sc,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    organizedPlots.push(
      { x0: 6, z0: 8, x1: 124, z1: 46, kind: 'caldera_field' },
      { x0: 6, z0: 58, x1: 124, z1: 96, kind: 'caldera_field' },
      { x0: 132, z0: 8, x1: 174, z1: 30, kind: 'caldera_field' },
      { x0: 132, z0: 74, x1: 174, z1: 96, kind: 'caldera_field' }
    );
  } else if (theme === 'desert') {
    // 3. ANCIENT RUINS: Processional Sandstone Causeways, Stepped Pyramids, Temple Ruins, Obelisks, Sphinxes & Palm Oases
    const ewAves: Array<[number, number, number, number, boolean]> = [
      [18, 12, 168, 14, false],
      [18, 27, 129, 29, false],
      [20, 50, 131, 54, true],
      [18, 75, 129, 77, false],
      [18, 90, 168, 92, false],
      [126, 28, 175, 31, false],
      [126, 73, 175, 76, false],
    ];
    for (const [x0, z0, x1, z1, main] of ewAves) addCorridorRect(x0, x1, z0, z1, 'EW', main);

    const nsAves: Array<[number, number, number, number, boolean]> = [
      [17, 19, 8, 96, false],
      [48, 52, 12, 92, false],
      [82, 86, 6, 98, true],
      [105, 108, 12, 92, false],
      [127, 130, 12, 92, false],
      [173, 175, 22, 82, false],
    ];
    for (const [x0, z0, x1, z1, main] of nsAves) addCorridorRect(x0, x1, z0, z1, 'NS', main);

    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    // Stepped Pyramids & Ancient Sandstone Temples arranged symmetrically along archeological wings
    const pyramidCoords: Array<[number, number, number, number]> = [
      [24, 4, 38, 10],
      [56, 4, 72, 10],
      [94, 4, 114, 10],
      [136, 6, 152, 14],
      [24, 94, 38, 100],
      [56, 94, 72, 100],
      [94, 94, 114, 100],
      [136, 88, 152, 98],
    ];
    for (let i = 0; i < pyramidCoords.length; i++) {
      const [x0, z0, x1, z1] = pyramidCoords[i];
      tryPlaceBuilding(x0, z0, x1, z1, i < 4 ? 'S' : 'N', 'desert_pyramid', i % 2, 1.3, true, i % 3);
    }

    const templeCoords: Array<[number, number, number, number, BuildingFootprintSpec['facing']]> = [
      [24, 17, 36, 24, 'S'],
      [60, 17, 74, 24, 'S'],
      [92, 17, 102, 24, 'S'],
      [26, 35, 38, 43, 'S'],
      [60, 35, 74, 43, 'S'],
      [92, 35, 102, 43, 'S'],
      [26, 61, 38, 69, 'N'],
      [60, 61, 74, 69, 'N'],
      [92, 61, 102, 69, 'N'],
      [24, 80, 36, 87, 'N'],
      [60, 80, 74, 87, 'N'],
      [92, 80, 102, 87, 'N'],
    ];
    for (let i = 0; i < templeCoords.length; i++) {
      const [x0, z0, x1, z1, f] = templeCoords[i];
      tryPlaceBuilding(x0, z0, x1, z1, f, 'desert_temple', i % 3, 1.0, false, i % 4);
    }

    // Obelisks & Sphinx Guardian Statues flanking main processional causeway
    const sphinxCoords: Array<[number, number, number]> = [
      [34, 48, 0], [34, 56, Math.PI],
      [74, 48, 0], [74, 56, Math.PI],
      [118, 48, 0], [118, 56, Math.PI],
    ];
    for (let i = 0; i < sphinxCoords.length; i++) {
      const [sx, sz, ry] = sphinxCoords[i];
      tryPlaceLandmark({
        kind: 'sphinx_statue',
        x: sx,
        z: sz,
        rotY: ry,
        scale: 1.05,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }
    const obeliskCoords: Array<[number, number]> = [
      [44, 24], [44, 80], [90, 24], [90, 80], [123, 38], [123, 66], [156, 20], [156, 82],
    ];
    for (let i = 0; i < obeliskCoords.length; i++) {
      const [ox, oz] = obeliskCoords[i];
      tryPlaceLandmark({
        kind: 'obelisk',
        x: ox,
        z: oz,
        rotY: (i % 4) * (Math.PI / 2),
        scale: 1.1,
        tintIndex: i % 3,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
    }

    // Sandstone Temple Gateways over main West-East approach
    for (const ax of [32, 114]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
      tryPlaceLandmark({
        kind: 'obelisk',
        x: ax,
        z: 48,
        rotY: 0,
        scale: 0.72,
        tintIndex: 0,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
      tryPlaceLandmark({
        kind: 'obelisk',
        x: ax,
        z: 56,
        rotY: 0,
        scale: 0.72,
        tintIndex: 0,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
    }

    organizedPlots.push(
      { x0: 40, z0: 31, x1: 58, z1: 45, kind: 'oasis_ward' },
      { x0: 40, z0: 59, x1: 58, z1: 73, kind: 'oasis_ward' },
      { x0: 110, z0: 16, x1: 125, z1: 44, kind: 'oasis_ward' },
      { x0: 110, z0: 60, x1: 125, z1: 88, kind: 'oasis_ward' }
    );
  } else if (theme === 'ice_castle') {
    // 4. GLACIAL CITADEL: Carved frost-slate courts + Ice Bastion Partition Walls + Keeps + Crystal Ridges
    for (const [x0, z0, x1, z1, main] of [
      [18, 12, 168, 15, false],
      [18, 25, 129, 28, false],
      [20, 50, 131, 54, true],
      [18, 77, 129, 80, false],
      [18, 90, 168, 93, false],
      [126, 28, 175, 31, false],
      [126, 73, 175, 76, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, z0, x1, z1, main] of [
      [17, 20, 8, 96, false],
      [47, 50, 12, 92, false],
      [82, 86, 6, 98, true],
      [103, 106, 12, 92, false],
      [127, 130, 12, 92, false],
      [172, 175, 22, 82, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    // Carved Glacial Ice Bastion Partition Walls dividing outer frost fields from inner Citadel Courts
    const bastionWalls: Array<[number, number, number, number, 'EW' | 'NS']> = [
      // Western outer citadel ramparts (with wide 4-tile openings at corridors)
      [40, 16, 40, 23, 'NS'],
      [40, 30, 40, 48, 'NS'],
      [40, 56, 40, 75, 'NS'],
      [40, 82, 40, 88, 'NS'],
      // Central citadel cross-bastions
      [52, 36, 78, 36, 'EW'],
      [90, 36, 118, 36, 'EW'],
      [52, 68, 78, 68, 'EW'],
      [90, 68, 118, 68, 'EW'],
      // Inner keep parapet before Battle Arena
      [120, 17, 120, 23, 'NS'],
      [120, 30, 120, 48, 'NS'],
      [120, 56, 120, 75, 'NS'],
      [120, 82, 120, 88, 'NS'],
    ];
    for (const [x0, z0, x1, z1, axis] of bastionWalls) {
      addPartitionWall(x0, z0, x1, z1, axis, 'ice_bastion', true);
    }

    // Ice Bastion Corner Turrets & Frozen Keeps
    const turretCoords: Array<[number, number]> = [
      [40, 29], [40, 76], [120, 29], [120, 76], [80, 36], [88, 36], [80, 68], [88, 68],
    ];
    for (let i = 0; i < turretCoords.length; i++) {
      tryPlaceLandmark({
        kind: 'ice_turret',
        x: turretCoords[i][0],
        z: turretCoords[i][1],
        rotY: 0,
        scale: 1.05,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    const iceKeepSpots: Array<[number, number, number, number, BuildingFootprintSpec['facing']]> = [
      [24, 4, 36, 10, 'S'], [58, 4, 72, 10, 'S'], [96, 4, 112, 10, 'S'], [138, 6, 152, 13, 'S'],
      [24, 94, 36, 100, 'N'], [58, 94, 72, 100, 'N'], [96, 94, 112, 100, 'N'], [138, 89, 152, 97, 'N'],
      [56, 40, 68, 47, 'S'], [56, 57, 68, 64, 'N'],
    ];
    for (let i = 0; i < iceKeepSpots.length; i++) {
      const [x0, z0, x1, z1, f] = iceKeepSpots[i];
      tryPlaceBuilding(x0, z0, x1, z1, f, 'ice_keep', i % 2, i < 8 ? 1.35 : 1.0, i < 8, i % 3);
    }

    // Glacial Ice Archways on Main Approach
    for (const ax of [34, 116]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
      tryPlaceLandmark({ kind: 'ice_turret', x: ax, z: 48, rotY: 0, scale: 0.75, tintIndex: 0, solidRadiusX: 0, solidRadiusZ: 0 });
      tryPlaceLandmark({ kind: 'ice_turret', x: ax, z: 56, rotY: 0, scale: 0.75, tintIndex: 0, solidRadiusX: 0, solidRadiusZ: 0 });
    }

    organizedPlots.push(
      { x0: 6, z0: 14, x1: 37, z1: 42, kind: 'glacier_shelf' },
      { x0: 6, z0: 62, x1: 37, z1: 90, kind: 'glacier_shelf' },
      { x0: 132, z0: 15, x1: 170, z1: 27, kind: 'glacier_shelf' },
      { x0: 132, z0: 77, x1: 170, z1: 89, kind: 'glacier_shelf' }
    );
  } else if (theme === 'factory') {
    // 5. MECHANIZED FACTORY: Real Walled Sector Floor Plan (Logistics, Robotics Assembly, Press/Boiler Wing, Dynamo Wing)
    for (const [x0, z0, x1, z1, main] of [
      [18, 12, 168, 15, false],
      [18, 25, 129, 28, false],
      [20, 50, 131, 54, true],
      [18, 77, 129, 80, false],
      [18, 90, 168, 93, false],
      [126, 28, 175, 31, false],
      [126, 73, 175, 76, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, z0, x1, z1, main] of [
      [21, 24, 8, 96, false],
      [42, 45, 12, 92, false],
      [71, 74, 12, 92, false],
      [82, 86, 6, 98, true],
      [102, 105, 12, 92, false],
      [127, 130, 12, 92, false],
      [172, 175, 22, 82, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    // STRUCTURAL STEEL FACTORY PARTITION WALLS dividing each wing with clean bay doorways!
    const factoryPartitions: Array<[number, number, number, number, 'EW' | 'NS']> = [
      // Sector Divider 1 (x = 40): Separates West Logistics Wing from Central Assembly/Press Halls
      [40, 16, 40, 23, 'NS'],
      [40, 30, 40, 48, 'NS'],
      [40, 56, 40, 75, 'NS'],
      [40, 82, 40, 89, 'NS'],
      // Sector Divider 2 (x = 69): Separates Assembly/Press Halls from Dynamo Reactor Wing
      [69, 16, 69, 23, 'NS'],
      [69, 30, 69, 48, 'NS'],
      [69, 56, 69, 75, 'NS'],
      [69, 82, 69, 89, 'NS'],
      // Horizontal Divider Walls separating North Assembly Wing (z<34), Central Transit Corridor, South Press/Boiler Wing (z>70)
      [25, 34, 39, 34, 'EW'],
      [46, 34, 68, 34, 'EW'],
      [25, 70, 39, 70, 'EW'],
      [46, 70, 68, 70, 'EW'],
      // Inner North/South Sector Walls flanking Main Conveyor Transit
      [46, 46, 68, 46, 'EW'],
      [46, 58, 68, 58, 'EW'],
      // East Dynamo Bulkhead Wall (x = 122)
      [122, 16, 122, 23, 'NS'],
      [122, 30, 122, 48, 'NS'],
      [122, 56, 122, 75, 'NS'],
      [122, 82, 122, 89, 'NS'],
    ];
    for (const [x0, z0, x1, z1, axis] of factoryPartitions) {
      addPartitionWall(x0, z0, x1, z1, axis, 'factory_steel', true);
    }

    // WING 1 (x=25..38): LOGISTICS WAREHOUSE — Organized rows of stacked industrial crate/container banks
    const crateStackSpots: Array<[number, number, number]> = [
      [30, 19, 0], [35, 19, Math.PI / 2], [30, 41, 0], [36, 41, 0],
      [30, 64, 0], [36, 64, Math.PI / 2], [30, 84, 0], [35, 84, 0],
    ];
    for (let i = 0; i < crateStackSpots.length; i++) {
      tryPlaceLandmark({
        kind: 'crate_stack',
        x: crateStackSpots[i][0],
        z: crateStackSpots[i][1],
        rotY: crateStackSpots[i][2],
        scale: 1.05,
        tintIndex: i % 4,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // WING 2 (x=47..67, z=16..32 & 36..44): ROBOTICS ASSEMBLY BAY — Articulated Industrial Robot Arms!
    const robotArmSpots: Array<[number, number, number]> = [
      [50, 19, Math.PI], [58, 19, Math.PI], [65, 19, Math.PI],
      [50, 31, 0], [58, 31, 0], [65, 31, 0],
      [49, 41, Math.PI / 2], [64, 41, -Math.PI / 2],
    ];
    for (let i = 0; i < robotArmSpots.length; i++) {
      tryPlaceLandmark({
        kind: 'factory_robot',
        x: robotArmSpots[i][0],
        z: robotArmSpots[i][1],
        rotY: robotArmSpots[i][2],
        scale: 1.08,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // WING 3 (x=47..67, z=60..88): HYDRAULIC PRESS & BOILER WING — Heavy Hydraulic Presses!
    const pressSpots: Array<[number, number]> = [
      [51, 63], [63, 63], [51, 84], [63, 84], [78, 38], [78, 64],
    ];
    for (let i = 0; i < pressSpots.length; i++) {
      tryPlaceLandmark({
        kind: 'hydraulic_press',
        x: pressSpots[i][0],
        z: pressSpots[i][1],
        rotY: i % 2 === 0 ? 0 : Math.PI,
        scale: 1.08,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // North & South Exterior Factory Assembly Buildings framing perimeter
    const facHalls: Array<[number, number, number, number, BuildingFootprintSpec['facing']]> = [
      [25, 4, 38, 10, 'S'], [48, 4, 66, 10, 'S'], [88, 4, 114, 10, 'S'], [134, 6, 152, 13, 'S'],
      [25, 95, 38, 101, 'N'], [48, 95, 66, 101, 'N'], [88, 95, 114, 101, 'N'], [134, 89, 152, 97, 'N'],
      [108, 37, 119, 44, 'W'], [108, 60, 119, 67, 'W'],
    ];
    for (let i = 0; i < facHalls.length; i++) {
      const [x0, z0, x1, z1, f] = facHalls[i];
      tryPlaceBuilding(x0, z0, x1, z1, f, 'factory_hall', i % 3, i < 8 ? 1.35 : 1.0, i < 8, i % 4);
    }

    // Cargo Rail Flatbeds strictly along main EW & NS factory tram tracks
    const tramLoads: Array<[number, number, number, number, number]> = [
      [30, 52, 0, 1, 0],
      [60, 52, Math.PI, 1, 0],
      [98, 52, 0, 1, 0],
      [118, 52, Math.PI, 1, 0],
      [84, 34, Math.PI / 2, 0, 1],
      [84, 69, -Math.PI / 2, 0, 1],
    ];
    for (let i = 0; i < tramLoads.length; i++) {
      const [vx, vz, ry, sx, sz] = tramLoads[i];
      if (!isRectMasked(gameplayKeepClearMask, cols, rows, vx - sx, vz - sz, vx + sx, vz + sz)) {
        vehicles.push({ x: vx, z: vz, rotY: ry, variant: i % 2, tintIndex: i % 4, solid: true, spanX: sx, spanZ: sz });
        registerSolidRect(vx - sx, vz - sz, vx + sx, vz + sz);
      }
    }

    // Overhead Steel Bridge Crane Gantries spanning central aisles
    for (const ax of [34, 56, 76, 118]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
      tryPlaceLandmark({
        kind: 'crate_stack',
        x: ax,
        z: 48,
        rotY: 0,
        scale: 0.68,
        tintIndex: 0,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
      tryPlaceLandmark({
        kind: 'crate_stack',
        x: ax,
        z: 56,
        rotY: 0,
        scale: 0.68,
        tintIndex: 1,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
    }

    organizedPlots.push(
      { x0: 47, z0: 17, x1: 67, z1: 32, kind: 'industrial_yard' },
      { x0: 47, z0: 72, x1: 67, z1: 87, kind: 'industrial_yard' },
      { x0: 107, z0: 17, x1: 120, z1: 33, kind: 'industrial_yard' },
      { x0: 107, z0: 71, x1: 120, z1: 87, kind: 'industrial_yard' }
    );
  } else if (theme === 'toxic_sewer') {
    // 6. BIOTOXIC LAB & SEWER CONDUITS: Partitioned Containment Walls + Open Acid Sludge Canals + Vat Lab Rows + Grate Bridges
    for (const [x0, z0, x1, z1, main] of [
      [18, 12, 168, 15, false],
      [18, 27, 129, 30, false],
      [20, 50, 131, 54, true],
      [18, 75, 129, 78, false],
      [18, 90, 168, 93, false],
      [126, 28, 175, 31, false],
      [126, 73, 175, 76, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, z0, x1, z1, main] of [
      [21, 24, 8, 96, false],
      [44, 47, 12, 92, false],
      [63, 66, 12, 92, false],
      [82, 86, 6, 98, true],
      [112, 115, 12, 92, false],
      [127, 130, 12, 92, false],
      [172, 175, 22, 82, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    // Concrete Lab Containment Walls
    const toxWalls: Array<[number, number, number, number, 'EW' | 'NS']> = [
      [42, 16, 42, 25, 'NS'], [42, 32, 42, 48, 'NS'], [42, 56, 42, 73, 'NS'], [42, 80, 42, 88, 'NS'],
      [78, 16, 78, 25, 'NS'], [78, 32, 78, 48, 'NS'], [78, 56, 78, 73, 'NS'], [78, 80, 78, 88, 'NS'],
      [48, 36, 77, 36, 'EW'], [48, 68, 77, 68, 'EW'],
      [118, 16, 118, 25, 'NS'], [118, 32, 118, 48, 'NS'], [118, 56, 118, 73, 'NS'], [118, 80, 118, 88, 'NS'],
    ];
    for (const [x0, z0, x1, z1, axis] of toxWalls) {
      addPartitionWall(x0, z0, x1, z1, axis, 'toxic_concrete', true);
    }

    // Glowing Acid-Sludge Drainage Canals flanking main maintenance catwalks
    canals.push(
      { x0: 25, z0: 47, x1: 125, z1: 47, axis: 'EW', width: 1.5, kind: 'sludge_canal' },
      { x0: 25, z0: 57, x1: 125, z1: 57, axis: 'EW', width: 1.5, kind: 'sludge_canal' },
      { x0: 25, z0: 23, x1: 88, z1: 23, axis: 'EW', width: 1.2, kind: 'sludge_canal' },
      { x0: 25, z0: 81, x1: 88, z1: 81, axis: 'EW', width: 1.2, kind: 'sludge_canal' }
    );

    // Aligned Bio-Vat Chamber Rows inside containment wings
    const vatSpots: Array<[number, number]> = [
      [50, 19], [56, 19], [70, 19], [75, 19],
      [50, 41], [58, 41], [70, 41],
      [50, 63], [58, 63], [70, 63],
      [50, 84], [56, 84], [70, 84], [75, 84],
      [110, 41], [110, 63],
    ];
    for (let i = 0; i < vatSpots.length; i++) {
      tryPlaceLandmark({
        kind: 'bio_vat_unit',
        x: vatSpots[i][0],
        z: vatSpots[i][1],
        rotY: 0,
        scale: 1.0,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // Concrete Pump Stations on outer walls
    for (const [x0, z0, x1, z1, f] of [
      [25, 4, 38, 10, 'S'], [52, 4, 70, 10, 'S'], [96, 4, 114, 10, 'S'],
      [52, 95, 70, 101, 'N'], [96, 95, 114, 101, 'N'], [134, 6, 152, 13, 'S'], [134, 89, 152, 97, 'N'],
    ] as Array<[number, number, number, number, BuildingFootprintSpec['facing']]>) {
      tryPlaceBuilding(x0, z0, x1, z1, f, 'toxic_pump_station', 0, 1.1, false, 0);
    }

    for (const ax of [34, 74, 118]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
    }

    organizedPlots.push(
      { x0: 25, z0: 32, x1: 40, z1: 45, kind: 'industrial_yard' },
      { x0: 25, z0: 59, x1: 40, z1: 72, kind: 'industrial_yard' },
      { x0: 120, z0: 18, x1: 126, z1: 46, kind: 'industrial_yard' },
      { x0: 120, z0: 58, x1: 126, z1: 86, kind: 'industrial_yard' }
    );
  } else if (theme === 'space_station') {
    // 7. ORBITAL STAR CITADEL: Armored Titanium Bulkhead Compartments, West Hangar w/ Starfighters, Reactor & Comms Wings
    for (const [x0, z0, x1, z1, main] of [
      [18, 12, 168, 15, false],
      [18, 23, 129, 26, false],
      [20, 50, 131, 54, true],
      [18, 78, 129, 81, false],
      [18, 90, 168, 93, false],
      [126, 28, 175, 31, false],
      [126, 73, 175, 76, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, z0, x1, z1, main] of [
      [21, 24, 8, 96, false],
      [42, 45, 12, 92, false],
      [82, 86, 6, 98, true],
      [115, 118, 12, 92, false],
      [127, 130, 12, 92, false],
      [172, 175, 22, 82, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    // Pressurized Bulkhead Compartment Walls
    const spaceBulkheads: Array<[number, number, number, number, 'EW' | 'NS']> = [
      // West Hangar Bulkhead separating flight deck from Inner Station Wings
      [38, 16, 38, 21, 'NS'], [38, 28, 38, 48, 'NS'], [38, 56, 38, 76, 'NS'], [38, 83, 38, 88, 'NS'],
      // North Comms Array Wing & South Reactor Wing dividers
      [47, 34, 78, 34, 'EW'], [90, 34, 114, 34, 'EW'],
      [47, 70, 78, 70, 'EW'], [90, 70, 114, 70, 'EW'],
      // Inner Core Lock Bulkheads flanking Central 5-Node Imperial Core (72..96)
      [66, 16, 66, 21, 'NS'], [66, 28, 66, 48, 'NS'], [66, 56, 66, 76, 'NS'], [66, 83, 66, 88, 'NS'],
      [121, 16, 121, 21, 'NS'], [121, 28, 121, 48, 'NS'], [121, 56, 121, 76, 'NS'], [121, 83, 121, 88, 'NS'],
    ];
    for (const [x0, z0, x1, z1, axis] of spaceBulkheads) {
      addPartitionWall(x0, z0, x1, z1, axis, 'space_bulkhead', true);
    }

    // Armored Imperial Command & Reactor Modules on Outer Wings
    for (const [x0, z0, x1, z1, f, i] of [
      [25, 4, 38, 10, 'S', 0], [48, 4, 65, 10, 'S', 1], [89, 4, 113, 10, 'S', 2], [134, 6, 152, 13, 'S', 0],
      [25, 95, 38, 101, 'N', 1], [48, 95, 65, 101, 'N', 2], [89, 95, 113, 101, 'N', 0], [134, 89, 152, 97, 'N', 1],
      [47, 59, 62, 66, 'N', 0], [92, 16, 110, 21, 'S', 2],
    ] as Array<[number, number, number, number, BuildingFootprintSpec['facing'], number]>) {
      tryPlaceBuilding(x0, z0, x1, z1, f, 'space_module', i, x0 > 130 || z0 < 10 || z0 > 90 ? 1.35 : 0.98, z0 < 10 || z0 > 90, i);
    }

    // Docked Hangar Munitions Shuttles / Star-Fighters exclusively inside Hangar Slots & Main Runway!
    for (const [vx, vz, ry, sx, sz] of [
      [28, 36, 0, 1, 0], [28, 66, 0, 1, 0], [32, 50, 0, 1, 0],
      [56, 54, Math.PI, 1, 0], [122, 50, Math.PI, 1, 0],
      [84, 29, Math.PI / 2, 0, 1], [84, 74, -Math.PI / 2, 0, 1],
    ] as Array<[number, number, number, number, number]>) {
      if (!isRectMasked(gameplayKeepClearMask, cols, rows, vx - sx, vz - sz, vx + sx, vz + sz)) {
        vehicles.push({ x: vx, z: vz, rotY: ry, variant: 0, tintIndex: (vx + vz) % 4, solid: true, spanX: sx, spanZ: sz });
        registerSolidRect(vx - sx, vz - sz, vx + sx, vz + sz);
      }
    }

    for (const ax of [34, 58, 121]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
    }

    organizedPlots.push(
      { x0: 48, z0: 36, x1: 64, z1: 48, kind: 'industrial_yard' },
      { x0: 92, z0: 60, x1: 112, z1: 68, kind: 'industrial_yard' },
      { x0: 70, z0: 74, x1: 80, z1: 88, kind: 'industrial_yard' },
      { x0: 70, z0: 16, x1: 80, z1: 31, kind: 'industrial_yard' }
    );
  } else if (theme === 'haunted_graveyard') {
    // 8. GOTHIC CEMETERY: Mossy Cobblestone Trails + 6 Walled/Railed Burial Plots + Ordered Tombstone Rows + Mausoleums (ZERO cars!)
    for (const [x0, z0, x1, z1, main] of [
      [18, 12, 168, 14, false],
      [18, 28, 129, 30, false],
      [20, 50, 131, 54, true],
      [18, 74, 129, 76, false],
      [18, 90, 168, 92, false],
      [126, 28, 175, 31, false],
      [126, 73, 175, 76, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, z0, x1, z1, main] of [
      [18, 21, 8, 96, false],
      [48, 51, 12, 92, false],
      [82, 86, 6, 98, true],
      [115, 118, 12, 92, false],
      [127, 130, 12, 92, false],
      [172, 175, 22, 82, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    // 6 Tidy Gothic Burial Quadrants enclosed by wrought-iron railings + low stone posts + aligned tombstone rows!
    const gravePlots: Array<[number, number, number, number]> = [
      [24, 16, 46, 26],
      [54, 16, 78, 26],
      [89, 16, 112, 26],
      [24, 33, 46, 47],
      [24, 57, 46, 71],
      [54, 57, 78, 71],
      [89, 33, 112, 47],
      [54, 79, 78, 88],
      [89, 79, 112, 88],
    ];

    for (let pi = 0; pi < gravePlots.length; pi++) {
      const [x0, z0, x1, z1] = gravePlots[pi];
      const safe = !isRectMasked(gameplayKeepClearMask, cols, rows, x0, z0, x1, z1);
      organizedPlots.push({ x0: x0 + 1, z0: z0 + 1, x1: x1 - 1, z1: z1 - 1, kind: 'cemetery_rows' });

      // Mausoleums ONLY in 3 dedicated crypt quadrants; other 6 hold neat cemetery grave rows!
      if (pi === 1 || pi === 4 || pi === 8) {
        tryPlaceBuilding(
          x0 + 4,
          z0 + 2,
          x1 - 4,
          z1 - 2,
          pi === 1 ? 'S' : 'N',
          'gothic_mausoleum',
          pi % 2,
          1.0,
          false,
          pi % 3
        );
      } else if (safe) {
        const w = x1 - x0;
        const segLen = Math.max(3, w * 0.36);
        fences.push(
          { x: x0 + segLen * 0.5 + 0.5, z: z0, length: segLen, axis: 'EW', kind: 'wrought_iron' },
          { x: x1 - segLen * 0.5 - 0.5, z: z0, length: segLen, axis: 'EW', kind: 'wrought_iron' },
          { x: x0 + segLen * 0.5 + 0.5, z: z1, length: segLen, axis: 'EW', kind: 'wrought_iron' },
          { x: x1 - segLen * 0.5 - 0.5, z: z1, length: segLen, axis: 'EW', kind: 'wrought_iron' }
        );
        // Solid corner stone posts
        for (const px of [x0 + 1, x1 - 1]) {
          for (const pz of [z0, z1]) {
            if (!isRectMasked(gameplayKeepClearMask, cols, rows, px, pz, px, pz)) {
              themedProps.push({ x: px, z: pz, rotY: 0, variant: 98, tintIndex: 0, solid: true });
              registerSolidRect(px, pz, px, pz);
            }
          }
        }
        // Neat aligned rows of glowing rune tombstones & Celtic crosses
        for (let gz = z0 + 2; gz <= z1 - 2; gz += 3) {
          for (let gx = x0 + 3; gx <= x1 - 3; gx += 4) {
            if (isRectMasked(gameplayKeepClearMask, cols, rows, gx - 1, gz - 1, gx + 1, gz + 1)) continue;
            themedProps.push({
              x: gx,
              z: gz,
              rotY: 0,
              variant: (gx + gz) % 2 === 0 ? 50 : 51,
              tintIndex: (gx + gz) % 3,
              solid: true,
            });
            registerSolidRect(gx, gz, gx, gz);
          }
        }
      }
    }

    // Gargoyle statues guarding main cemetery approach
    for (const [gx, gz, ry] of [
      [34, 48, 0], [34, 56, Math.PI], [76, 48, 0], [76, 56, Math.PI], [120, 48, 0], [120, 56, Math.PI],
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'gargoyle_statue',
        x: gx,
        z: gz,
        rotY: ry,
        scale: 1.0,
        tintIndex: 0,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
    }

    for (const ax of [34, 118]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
      registerSolidRect(ax, 49, ax, 49);
      registerSolidRect(ax, 55, ax, 55);
    }
  } else {
    // 9 & 10. URBAN CITY GRID: `candy_park` (DAYLIGHT CANDY CITY, NO LIGHTS!) & `cyberpunk` (NEO-TOKYO NEON!)
    const ewAvenues: Array<{ z0: number; z1: number; xStart: number; xEnd: number; main: boolean }> = [
      { z0: 11, z1: 14, xStart: 16, xEnd: 168, main: false },
      { z0: 25, z1: 28, xStart: 16, xEnd: 129, main: false },
      { z0: 38, z1: 41, xStart: 35, xEnd: 128, main: false },
      { z0: 50, z1: 54, xStart: 20, xEnd: 131, main: true },
      { z0: 63, z1: 66, xStart: 35, xEnd: 128, main: false },
      { z0: 76, z1: 79, xStart: 16, xEnd: 129, main: false },
      { z0: 90, z1: 93, xStart: 16, xEnd: 168, main: false },
      { z0: 30, z1: 33, xStart: 127, xEnd: 175, main: false },
      { z0: 71, z1: 74, xStart: 127, xEnd: 175, main: false },
    ];
    const nsAvenues: Array<{ x0: number; x1: number; zStart: number; zEnd: number; main: boolean }> = [
      { x0: 16, x1: 19, zStart: 8, zEnd: 96, main: false },
      { x0: 35, x1: 38, zStart: 11, zEnd: 93, main: false },
      { x0: 60, x1: 63, zStart: 11, zEnd: 93, main: false },
      { x0: 82, x1: 86, zStart: 6, zEnd: 98, main: true },
      { x0: 114, x1: 117, zStart: 11, zEnd: 93, main: false },
      { x0: 127, x1: 130, zStart: 11, zEnd: 93, main: false },
      { x0: 147, x1: 150, zStart: 11, zEnd: 33, main: false },
      { x0: 147, x1: 150, zStart: 71, zEnd: 93, main: false },
      { x0: 172, x1: 175, zStart: 22, zEnd: 82, main: false },
    ];
    for (const c of ewAvenues) addCorridorRect(c.xStart, c.xEnd, c.z0, c.z1, 'EW', c.main);
    for (const c of nsAvenues) addCorridorRect(c.x0, c.x1, c.zStart, c.zEnd, 'NS', c.main);

    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    const ewInterLines = [12.5, 26.5, 39.5, 52, 64.5, 77.5, 91.5];
    const nsInterLines = [17.5, 36.5, 61.5, 84, 115.5, 128.5];

    if (rules.hasCrosswalks || rules.hasTrafficSignals) {
      for (const iz of ewInterLines) {
        for (const ix of nsInterLines) {
          if (ix < 22 && Math.abs(iz - 52) < 9) continue;
          if (ix >= 126 && iz >= 34 && iz <= 70 && ix !== 128.5) continue;
          const blocked = hardStructureObstacles.some(
            (ob) => ix >= ob.x0 - 2 && ix <= ob.x1 + 2 && iz >= ob.z0 - 2 && iz <= ob.z1 + 2
          );
          if (blocked) continue;
          const hw = ix === 84 ? 2.6 : 2.1;
          const hd = iz === 52 ? 2.6 : 2.1;
          if (rules.hasCrosswalks) {
            crosswalks.push({ x: ix - hw - 0.9, z: iz, width: 1.3, depth: hd * 2 - 0.4, axis: 'EW' });
            crosswalks.push({ x: ix + hw + 0.9, z: iz, width: 1.3, depth: hd * 2 - 0.4, axis: 'EW' });
            crosswalks.push({ x: ix, z: iz - hd - 0.9, width: hw * 2 - 0.4, depth: 1.3, axis: 'NS' });
            crosswalks.push({ x: ix, z: iz + hd + 0.9, width: hw * 2 - 0.4, depth: 1.3, axis: 'NS' });
          }
          if (rules.hasTrafficSignals && (iz === 26.5 || iz === 52 || iz === 77.5)) {
            for (const [cx, cz, ry] of [
              [ix - hw - 1.1, iz - hd - 1.1, 0],
              [ix + hw + 1.1, iz + hd + 1.1, Math.PI],
            ] as Array<[number, number, number]>) {
              const gx = Math.round(cx);
              const gz = Math.round(cz);
              if (!isRectMasked(gameplayKeepClearMask, cols, rows, gx, gz, gx, gz)) {
                signals.push({ x: gx, z: gz, rotY: ry, variant: Math.round(ix + iz) % 2, tintIndex: 0, solid: true });
                registerSolidRect(gx, gz, gx, gz);
              }
            }
          }
        }
      }
    }

    const colBands: Array<{ x0: number; x1: number }> = [
      { x0: 4, x1: 14 }, { x0: 21, x1: 33 }, { x0: 40, x1: 58 }, { x0: 65, x1: 80 },
      { x0: 88, x1: 112 }, { x0: 119, x1: 125 }, { x0: 132, x1: 145 }, { x0: 152, x1: 169 },
    ];
    const rowBands: Array<{ z0: number; z1: number; isSkyline: boolean }> = [
      { z0: 3, z1: 9, isSkyline: true }, { z0: 16, z1: 23, isSkyline: false },
      { z0: 30, z1: 36, isSkyline: false }, { z0: 43, z1: 48, isSkyline: false },
      { z0: 56, z1: 61, isSkyline: false }, { z0: 68, z1: 74, isSkyline: false },
      { z0: 81, z1: 88, isSkyline: false }, { z0: 95, z1: 101, isSkyline: false },
    ];

    const candyRoles: BuildingFootprintSpec['biomeRole'][] = [
      'candy_gingerbread',
      'candy_cupcake',
      'candy_wafer_tower',
      'candy_choco',
    ];

    for (let ri = 0; ri < rowBands.length; ri++) {
      const rb = rowBands[ri];
      for (let ci = 0; ci < colBands.length; ci++) {
        const cb = colBands[ci];
        if (cb.x1 >= 129 && cb.x0 <= 171 && rb.z1 >= 29 && rb.z0 <= 75) continue;
        if (cb.x1 >= 3 && cb.x0 <= 25 && rb.z1 >= 43 && rb.z0 <= 61) continue;
        if (ci >= 6 && rb.z0 >= 29 && rb.z1 <= 75) continue;

        const blockSafe = !isRectMasked(gameplayKeepClearMask, cols, rows, cb.x0, rb.z0, cb.x1, rb.z1);
        const blockW = cb.x1 - cb.x0 + 1;
        const blockD = rb.z1 - rb.z0 + 1;
        if (blockSafe) {
          districtPads.push({
            x0: cb.x0,
            z0: rb.z0,
            x1: cb.x1,
            z1: rb.z1,
            cx: (cb.x0 + cb.x1) * 0.5,
            cz: (rb.z0 + rb.z1) * 0.5,
            w: blockW + 0.85,
            d: blockD + 0.85,
            kind: theme === 'candy_park' ? 'candy_block' : 'sidewalk',
          });
        }

        // Subdivide city blocks cleanly into 1, 2, or 3 buildings facing the streets!
        const innerX0 = cb.x0 + 1;
        const innerX1 = cb.x1 - 1;
        const innerZ0 = rb.z0 + 1;
        const innerZ1 = rb.z1 - 1;
        const innerW = innerX1 - innerX0 + 1;
        const slotsInBlock: Array<[number, number, number, number]> = [];
        if (innerW >= 18) {
          slotsInBlock.push([innerX0, innerZ0, innerX0 + 5, innerZ1]);
          slotsInBlock.push([innerX0 + 8, innerZ0, innerX0 + 13, innerZ1]);
          if (innerX1 - (innerX0 + 16) + 1 >= 4) {
            slotsInBlock.push([innerX0 + 16, innerZ0, Math.min(innerX1, innerX0 + 21), innerZ1]);
          }
        } else if (innerW >= 12) {
          const midGap = innerX0 + Math.floor(innerW / 2) - 1;
          slotsInBlock.push([innerX0, innerZ0, midGap - 1, innerZ1]);
          slotsInBlock.push([midGap + 2, innerZ0, innerX1, innerZ1]);
        } else {
          slotsInBlock.push([innerX0, innerZ0, innerX1, innerZ1]);
        }

        // Keep 15% blocks open as urban plaza / candy fairground park
        if (!rb.isSkyline && (ci + ri) % 5 === 2) {
          organizedPlots.push({ x0: innerX0, z0: innerZ0, x1: innerX1, z1: innerZ1, kind: 'park_plaza' });
          continue;
        }

        for (let si = 0; si < slotsInBlock.length; si++) {
          const [bx0, bz0, bx1, bz1] = slotsInBlock[si];
          const facing: BuildingFootprintSpec['facing'] =
            ci === 5 ? 'W' : ri === 0 || ri === 3 || ri === 5 || ri === 7 ? 'S' : rng() < 0.72 ? 'S' : 'N';
          const role =
            theme === 'candy_park' ? candyRoles[(ci + ri + si) % candyRoles.length] : 'cyber_tower';
          const placed = tryPlaceBuilding(
            bx0,
            bz0,
            bx1,
            bz1,
            facing,
            role,
            (ci + ri + si) % 4,
            rb.isSkyline ? 1.45 + rng() * 0.5 : 0.88 + rng() * 0.32,
            rb.isSkyline,
            Math.floor(rng() * 4)
          );
          if (!placed) {
            organizedPlots.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, kind: 'park_plaza' });
          }
        }
      }
    }

    // Curb streetlamps & sakura planters ONLY in Neo Tokyo (`cyberpunk`)!
    if (theme === 'cyberpunk') {
      const ewLampLines = [
        { z: 10, rotY: 0, x0: 21, x1: 165 },
        { z: 24, rotY: 0, x0: 21, x1: 125 },
        { z: 49, rotY: 0, x0: 24, x1: 125 },
        { z: 55, rotY: Math.PI, x0: 24, x1: 125 },
        { z: 75, rotY: 0, x0: 21, x1: 125 },
        { z: 89, rotY: 0, x0: 21, x1: 165 },
      ];
      for (const line of ewLampLines) {
        for (let x = line.x0; x <= line.x1; x += 7) {
          if (nsInterLines.some((ix) => Math.abs(x - ix) <= 3.5)) continue;
          if (isRectMasked(gameplayKeepClearMask, cols, rows, x, line.z, x, line.z)) continue;
          if (isRectMasked(solidLayoutMask, cols, rows, x, line.z, x, line.z)) continue;
          const isLight = Math.round((x - line.x0) / 7) % 2 === 0;
          if (isLight) {
            curbLights.push({ x, z: line.z, rotY: line.rotY, variant: 0, tintIndex: (x + line.z) % 3, solid: true });
            registerSolidRect(x, line.z, x, line.z);
          } else if (x % 3 === 0 && !isRectMasked(solidLayoutMask, cols, rows, x - 1, line.z - 1, x + 1, line.z + 1)) {
            avenueTrees.push({ x, z: line.z, rotY: rng() * Math.PI * 2, variant: 0, tintIndex: x % 3, solid: true });
            registerSolidRect(x, line.z, x, line.z);
          } else {
            themedProps.push({ x, z: line.z, rotY: line.rotY, variant: x % 2, tintIndex: x % 3, solid: true });
            registerSolidRect(x, line.z, x, line.z);
          }
        }
      }
    }

    // Parked vehicles (Cyber Sedans/Vans in Neo Tokyo; Daytime Ice-Cream/Candy Carts in Mundo Doce)
    const carBays: Array<[number, number, number]> =
      theme === 'candy_park'
        ? [
            [29, 50, 0], [54, 54, Math.PI], [93, 50, 0], [120, 54, Math.PI],
            [73, 28, Math.PI], [104, 25, 0], [48, 79, Math.PI], [103, 79, Math.PI],
            [82, 20, Math.PI / 2], [86, 84, -Math.PI / 2],
          ]
        : [
            [28, 50, 0], [45, 54, Math.PI], [54, 50, 0], [70, 54, Math.PI],
            [93, 50, 0], [106, 54, Math.PI], [121, 50, 0], [44, 25, 0],
            [73, 28, Math.PI], [104, 25, 0], [48, 79, Math.PI], [74, 76, 0],
            [103, 79, Math.PI], [46, 11, 0], [102, 14, Math.PI],
            [82, 19, Math.PI / 2], [86, 84, -Math.PI / 2], [35, 45, Math.PI / 2],
          ];
    for (let i = 0; i < carBays.length; i++) {
      const [vx, vz, ry] = carBays[i];
      const sx = Math.abs(Math.sin(ry)) > 0.5 ? 0 : 1;
      const sz = sx === 1 ? 0 : 1;
      if (isRectMasked(gameplayKeepClearMask, cols, rows, vx - sx, vz - sz, vx + sx, vz + sz)) continue;
      if (isRectMasked(solidLayoutMask, cols, rows, vx - sx, vz - sz, vx + sx, vz + sz)) continue;
      vehicles.push({ x: vx, z: vz, rotY: ry, variant: i % 2, tintIndex: i % 4, solid: true, spanX: sx, spanZ: sz });
      registerSolidRect(vx - sx, vz - sz, vx + sx, vz + sz);
    }

    // Overhead Boulevard Arches (Neon Torii in Cyberpunk; Matte Striped Candy-Cane Archways in Candy Park)
    for (const ax of [30, 56, 76, 121]) {
      if (
        !isRectMasked(gameplayKeepClearMask, cols, rows, ax - 1, 48, ax + 1, 49) &&
        !isRectMasked(gameplayKeepClearMask, cols, rows, ax - 1, 55, ax + 1, 56) &&
        !isRectMasked(solidLayoutMask, cols, rows, ax, 48, ax, 56)
      ) {
        overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
        themedProps.push(
          { x: ax, z: 49, rotY: 0, variant: 99, tintIndex: 0, solid: true },
          { x: ax, z: 55, rotY: 0, variant: 99, tintIndex: 0, solid: true }
        );
        registerSolidRect(ax, 49, ax, 49);
        registerSolidRect(ax, 55, ax, 55);
      }
    }
  }

  return {
    sectorId,
    theme,
    archetype: rules.archetype,
    corridorStyle: rules.corridorStyle,
    cols,
    rows,
    corridors,
    plazas,
    crosswalks,
    districtPads,
    buildings,
    partitionWalls,
    canals,
    landmarks,
    curbLights,
    signals,
    vehicles,
    themedProps,
    overheadArches,
    avenueTrees,
    fences,
    organizedPlots,
    keepClearMask,
    gameplayKeepClearMask,
    solidLayoutMask,
  };
}

export function markStoryWorldKeepClear(
  reservedMask: Uint8Array,
  sectorId: StorySectorId,
  theme: ArenaTheme,
  cols: number,
  rows: number
): void {
  const layout = buildStoryWorldLayout(sectorId, theme, cols, rows);
  for (let i = 0; i < reservedMask.length && i < layout.keepClearMask.length; i++) {
    if (layout.keepClearMask[i] || layout.solidLayoutMask[i]) reservedMask[i] = 1;
  }
}
