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
    | 'space_module'
    | 'cyber_comms'
    | 'cyber_control'
    | 'cyber_security'
    | 'cyber_power'
    | 'cyber_garage'
    | 'cyber_lab'
    | 'cyber_commercial'
    | 'space_observatory'
    | 'space_control'
    | 'space_power'
    | 'space_hangar'
    | 'space_biodome'
    | 'space_lab'
    | 'space_ops'
    | 'space_cargo';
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
    | 'conveyor_line'
    | 'energy_reactor'
    | 'power_coil'
    | 'recycling_vat'
    | 'recycling_shredder'
    | 'control_console'
    | 'prototype_capsule'
    | 'lab_workbench'
    | 'parts_rack'
    | 'agv_loader'
    | 'control_terminal'
    | 'bio_vat_unit'
    | 'ice_turret'
    | 'gargoyle_statue'
    | 'candy_cake_hub'
    | 'lava_altar_hub'
    | 'lava_waterfall'
    | 'lava_pool'
    | 'lava_cliff'
    | 'purification_station_hub'
    | 'toxic_pipe_run'
    | 'ice_citadel_hub'
    | 'ice_crystal_cluster'
    | 'ice_conduit_frost'
    | 'ice_conduit_aurora'
    | 'graveyard_hub_statue'
    | 'spectral_lantern'
    | 'spectral_mist'
    | 'cyber_skywalk'
    | 'space_core_hub';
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
    | 'forest_border'
    | 'oasis_ward'
    | 'desert_margin'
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

export interface LavaIslandSpec {
  id: string;
  elevation: number;
  rimHeight: number;
  ridgeVertices: Array<[number, number]>;
  vertices: Array<[number, number]>;
}

export interface LavaBridgeSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  axis: 'EW' | 'NS';
  isMainArtery: boolean;
  style: 'arch_vault' | 'crag_span' | 'stepped_basalt' | 'split_causeway';
}

// 7 Sculpted Volcanic Islands separated by Open Magma Ocean Channels (Setor 04 — Planície Infernal)
export const LAVA_ISLANDS: ReadonlyArray<LavaIslandSpec> = [
  {
    id: 'island_landing',
    elevation: 0,
    rimHeight: 0.24,
    ridgeVertices: [
      [4, 43], [7, 40], [16, 39], [23, 42], [25, 47],
      [25, 57], [23, 62], [16, 65], [7, 64], [4, 60],
    ],
    vertices: [
      [2, 43], [5, 38], [15, 37], [25, 40], [28, 46],
      [28, 58], [25, 64], [15, 67], [5, 66], [2, 61],
    ],
  },
  {
    id: 'island_nw_mech_a',
    elevation: 0,
    rimHeight: 0.34,
    ridgeVertices: [
      [8, 11], [15, 6], [33, 6], [53, 7], [67, 11], [70, 20],
      [69, 31], [63, 34], [55, 34], [45, 33], [38, 40], [33, 39], [28, 34], [14, 33], [9, 27],
    ],
    vertices: [
      [6, 10], [14, 4], [34, 4], [54, 5], [69, 9], [72, 19],
      [71, 32], [65, 36], [56, 36], [45, 35], [39, 43], [32, 42], [27, 36], [13, 35], [7, 28],
    ],
  },
  {
    id: 'island_ne_mech_b',
    elevation: 0,
    rimHeight: 0.32,
    ridgeVertices: [
      [86, 6], [107, 6], [125, 8], [127, 18], [126, 31],
      [120, 34], [104, 34], [95, 33], [89, 28], [86, 15],
    ],
    vertices: [
      [85, 4], [108, 4], [127, 6], [129, 16], [127, 32],
      [121, 36], [105, 36], [95, 35], [88, 29], [84, 12],
    ],
  },
  {
    id: 'island_central_altar',
    elevation: 0,
    rimHeight: 0.3,
    ridgeVertices: [
      [76, 45], [84, 42], [92, 45], [95, 52],
      [92, 59], [84, 62], [76, 59], [74, 52],
    ],
    vertices: [
      [75, 44], [84, 41], [93, 44], [96, 52],
      [93, 60], [84, 63], [75, 60], [74, 52],
    ],
  },
  {
    id: 'island_sw_fossils',
    elevation: 0,
    rimHeight: 0.28,
    ridgeVertices: [
      [11, 75], [24, 72], [48, 72], [66, 73], [69, 82],
      [67, 93], [57, 97], [32, 98], [15, 97], [10, 89],
    ],
    vertices: [
      [9, 74], [24, 70], [48, 70], [67, 72], [70, 82],
      [68, 95], [58, 99], [32, 100], [14, 99], [8, 89],
    ],
  },
  {
    id: 'island_se_mech_c',
    elevation: 0,
    rimHeight: 0.28,
    ridgeVertices: [
      [88, 74], [104, 71], [123, 72], [126, 79], [126, 94],
      [120, 98], [98, 99], [87, 98], [87, 86],
    ],
    vertices: [
      [87, 73], [104, 70], [124, 71], [128, 78], [128, 95],
      [121, 99], [98, 100], [85, 99], [86, 86],
    ],
  },
  {
    id: 'island_east_arena',
    elevation: 0,
    rimHeight: 0.34,
    ridgeVertices: [
      [131, 24], [142, 17], [164, 17], [177, 22], [180, 38],
      [180, 66], [181, 86], [175, 95], [156, 96], [134, 94], [131, 82], [131, 36],
    ],
    vertices: [
      [130, 23], [142, 15], [165, 15], [179, 21], [182, 38],
      [182, 66], [182, 95], [174, 97], [156, 98], [133, 96], [130, 82], [130, 36],
    ],
  },
];

// Natural Volcanic Stone Bridges spanning the Open Magma Ocean Channels
export const LAVA_BRIDGES: ReadonlyArray<LavaBridgeSpec> = [
  { id: 'bridge_west_main', x0: 25, z0: 50, x1: 76, z1: 54, axis: 'EW', isMainArtery: true, style: 'arch_vault' },
  { id: 'bridge_east_arena', x0: 93, z0: 50, x1: 133, z1: 54, axis: 'EW', isMainArtery: true, style: 'arch_vault' },
  { id: 'bridge_north_arch', x0: 68, z0: 30, x1: 91, z1: 34, axis: 'EW', isMainArtery: false, style: 'crag_span' },
  { id: 'bridge_center_north', x0: 82, z0: 32, x1: 86, z1: 44, axis: 'NS', isMainArtery: false, style: 'stepped_basalt' },
  { id: 'bridge_center_south', x0: 82, z0: 61, x1: 86, z1: 75, axis: 'NS', isMainArtery: false, style: 'stepped_basalt' },
  { id: 'bridge_south_strait', x0: 66, z0: 72, x1: 91, z1: 76, axis: 'EW', isMainArtery: false, style: 'crag_span' },
  { id: 'bridge_east_chain', x0: 110, z0: 33, x1: 114, z1: 73, axis: 'NS', isMainArtery: false, style: 'split_causeway' },
  { id: 'bridge_nw_landing', x0: 17, z0: 33, x1: 21, z1: 43, axis: 'NS', isMainArtery: false, style: 'stepped_basalt' },
  { id: 'bridge_sw_landing', x0: 17, z0: 63, x1: 21, z1: 74, axis: 'NS', isMainArtery: false, style: 'stepped_basalt' },
  { id: 'bridge_ne_arena', x0: 123, z0: 27, x1: 133, z1: 30, axis: 'EW', isMainArtery: false, style: 'stepped_basalt' },
  { id: 'bridge_se_arena', x0: 124, z0: 73, x1: 133, z1: 76, axis: 'EW', isMainArtery: false, style: 'stepped_basalt' },
];

export function pointInLavaPolygon(px: number, pz: number, verts: ReadonlyArray<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const [xi, zi] = verts[i];
    const [xj, zj] = verts[j];
    const onEdge =
      Math.abs((xj - xi) * (pz - zi) - (px - xi) * (zj - zi)) <= 1e-4 &&
      px >= Math.min(xi, xj) - 1e-4 &&
      px <= Math.max(xi, xj) + 1e-4 &&
      pz >= Math.min(zi, zj) - 1e-4 &&
      pz <= Math.max(zi, zj) + 1e-4;
    if (onEdge) return true;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isLavaWalkableTile(x: number, z: number): boolean {
  for (let i = 0; i < LAVA_BRIDGES.length; i++) {
    const b = LAVA_BRIDGES[i];
    if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return true;
  }
  for (let i = 0; i < LAVA_ISLANDS.length; i++) {
    if (pointInLavaPolygon(x, z, LAVA_ISLANDS[i].vertices)) return true;
  }
  return false;
}

export interface ToxicCanalTrenchSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  axis: 'EW' | 'NS';
}

export const TOXIC_CANAL_TRENCHES: ReadonlyArray<ToxicCanalTrenchSpec> = [
  { id: 'canal_north_main', x0: 16, z0: 40, x1: 124, z1: 43, axis: 'EW' },
  { id: 'canal_south_main', x0: 16, z0: 61, x1: 124, z1: 64, axis: 'EW' },
  { id: 'canal_west_n', x0: 16, z0: 16, x1: 18, z1: 40, axis: 'NS' },
  { id: 'canal_west_s', x0: 16, z0: 64, x1: 18, z1: 88, axis: 'NS' },
  { id: 'canal_mid_w', x0: 35, z0: 43, x1: 37, z1: 61, axis: 'NS' },
  { id: 'canal_mid_e', x0: 121, z0: 43, x1: 124, z1: 61, axis: 'NS' },
  { id: 'canal_arena_n', x0: 132, z0: 31, x1: 175, z1: 33, axis: 'EW' },
  { id: 'canal_arena_s', x0: 132, z0: 71, x1: 175, z1: 73, axis: 'EW' },
];

export function isToxicCanalTile(x: number, z: number): boolean {
  // Keep dock, arena, relay rooms, secret antidote vault & purification hub core deck clear
  if (x >= 4 && x <= 24 && z >= 44 && z <= 60) return false;
  if (x >= 131 && x <= 169 && z >= 35 && z <= 69) return false;
  if (x >= 24 && x <= 32 && z >= 83 && z <= 89) return false;
  if (x >= 91 && x <= 107 && ((z >= 21 && z <= 35) || (z >= 69 && z <= 83))) return false;
  if (x >= 77 && x <= 91 && z >= 45 && z <= 59) return false;
  for (let i = 0; i < TOXIC_CANAL_TRENCHES.length; i++) {
    const c = TOXIC_CANAL_TRENCHES[i];
    if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1) return true;
  }
  return false;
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
    allowRandomHardBlocks: false, // ZERO square dungeon blocks in open meadows; groves, skulls, ribs & fossil rocks form authentic terrain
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
    allowRandomHardBlocks: false, // Structured caldera crags, lava pools, crystal spires, giant fossils & cliffs replace random grid pillars
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // ZERO lamps/streetlights
    hasOverheadArches: false, // ZERO pipe/brick arches
    hasVehicles: false, // ZERO vehicles
    hasEmissiveAccents: true, // natural glowing magma fissures, lava falls & volcanic crystals
  },
  desert: {
    archetype: 'ancient_ruins',
    corridorStyle: 'sandstone_causeway',
    allowRandomHardBlocks: false,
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
    allowRandomHardBlocks: false,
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
    allowRandomHardBlocks: false,
    hasRaisedSidewalks: false,
    hasCrosswalks: false,
    hasTrafficSignals: false,
    hasCurbLights: false, // gothic lanterns strictly placed via `spectral_lantern` & `lanterns`
    hasOverheadArches: true, // gothic iron cathedral gates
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
  const nodePad = theme === 'desert' ? 2 : 4;
  for (const node of blueprint.puzzle.nodes) {
    markMaskRect(gameplayKeepClearMask, cols, rows, node.x - nodePad, node.y - nodePad, node.x + nodePad, node.y + nodePad);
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
    // 1. PREHISTORIC WILDERNESS (Blueprint Setor 01 — Pradaria Pré-Histórica)
    // Exact Main Dirt Trail (ID 10) & Secondary Sandy Trails (ID 11)
    const organicTrails: Array<[number, number, number, number, 'EW' | 'NS', boolean]> = [
      // ID 10 — Caminho Principal (Marrom)
      [20, 50, 44, 53, 'EW', true],
      [42, 46, 70, 49, 'EW', true],
      [68, 48, 94, 52, 'EW', true],
      [92, 51, 130, 54, 'EW', true],
      // ID 11 — Caminhos Secundários (Trechos internos + entrada da Clareira Secreta)
      [26, 22, 29, 48, 'NS', false],
      [27, 22, 55, 25, 'EW', false],
      [27, 19, 29, 23, 'NS', false],
      [51, 24, 54, 48, 'NS', false],
      [53, 32, 114, 35, 'EW', false],
      [110, 34, 113, 52, 'NS', false],
      [46, 53, 49, 82, 'NS', false],
      [48, 79, 90, 82, 'EW', false],
      [85, 52, 88, 96, 'NS', false],
      // ID 11 — Caminhos Periféricos
      [18, 7, 126, 9, 'EW', false],
      [18, 95, 126, 97, 'EW', false],
      [88, 8, 91, 33, 'NS', false],
      [123, 8, 126, 96, 'NS', false],
      [125, 27, 176, 30, 'EW', false],
      [125, 74, 176, 77, 'EW', false],
      [174, 28, 176, 76, 'NS', false],
    ];
    for (const [x0, z0, x1, z1, axis, main] of organicTrails) {
      addCorridorRect(x0, x1, z0, z1, axis, main);
    }

    // ID 7 — 6 Arcos de Costelas Gigantes spanning major trails (3 distinct anatomical variants; center walkable, side bone piers solid)
    const ribSpots: Array<[number, number, number, number, number]> = [
      [36, 52, Math.PI / 2, 1.24, 0], // Variant A: Tall intact cathedral 5-rib arch
      [78, 50, Math.PI / 2, 1.18, 2], // Variant C: Wide massive 6-rib ancient cage
      [104, 52, Math.PI / 2, 1.16, 1], // Variant B: Leaning weathered 4-rib arch w/ snapped stub
      [52, 36, 0, 1.14, 1],           // Variant B: Weathered north-west pass arch
      [86, 66, 0, 1.22, 0],           // Variant A: Tall south-central arch
      [112, 42, 0, 1.15, 2],          // Variant C: Ancient wide north-east arch
    ];
    for (const [rx, rz, ry, rScale, rVar] of ribSpots) {
      const piers: Array<[number, number]> =
        Math.abs(ry) > 0.5 ? [[0, -3], [0, 3]] : [[-3, 0], [3, 0]];
      if (
        tryPlaceLandmark({
          kind: 'rib_arch',
          x: rx,
          z: rz,
          rotY: ry,
          scale: rScale,
          tintIndex: rVar,
          pierOffsets: piers,
        })
      ) {
        markMaskRect(keepClearMask, cols, rows, rx - 2, rz - 2, rx + 2, rz + 2);
      }
    }

    // ID 8 — 8 Crânios de Dinossauro monumentais (3 espécies distintas, orientações & escalas variadas)
    const skullSpots: Array<[number, number, number, number, number]> = [
      [36, 34, 0.55, 1.62, 0],   // Theropod (T-Rex) tilted toward clearing
      [66, 20, -0.45, 1.56, 1],  // Ceratopsian (Triceratops) frilled skull
      [98, 22, 0.95, 1.68, 2],   // Sauropod (Brachiosaur) crested cranium
      [34, 72, -1.15, 1.58, 1],  // Ceratopsian facing south-west trail
      [68, 88, 0.25, 1.66, 0],   // Theropod jaw half-buried near south trail
      [106, 72, -0.62, 1.54, 2], // Sauropod near Totem II clearing
      [148, 20, 2.35, 1.60, 0],  // Theropod overlooking north arena flank
      [152, 84, -2.15, 1.64, 1], // Ceratopsian overlooking south arena flank
    ];
    for (let i = 0; i < skullSpots.length; i++) {
      const [sx, sz, ry, sc, variant] = skullSpots[i];
      if (
        tryPlaceLandmark({
          kind: 'dino_skull',
          x: sx,
          z: sz,
          rotY: ry,
          scale: sc,
          tintIndex: variant,
          solidRadiusX: 1,
          solidRadiusZ: 1,
        })
      ) {
        markMaskRect(keepClearMask, cols, rows, sx - 2, sz - 2, sx + 2, sz + 2);
      }
    }

    // ID 9 — 10 Bosques / Vegetação Densa (exact blueprint rectangles)
    const meadowGroves: Array<[number, number, number, number]> = [
      [6, 12, 22, 34],
      [36, 12, 48, 28],
      [56, 14, 82, 29],
      [94, 12, 118, 28],
      [134, 12, 170, 25],
      [6, 64, 20, 88],
      [26, 62, 44, 86],
      [54, 58, 78, 76],
      [96, 58, 120, 86],
      [134, 78, 170, 92],
    ];
    for (const [x0, z0, x1, z1] of meadowGroves) {
      organizedPlots.push({ x0, z0, x1, z1, kind: 'forest_grove' });
    }

    // Outer perimeter treeline framing the map borders (outside peripheral paths)
    const borderGroves: Array<[number, number, number, number]> = [
      [3, 3, 181, 6],
      [3, 98, 181, 101],
      [3, 7, 5, 43],
      [3, 61, 5, 97],
      [178, 7, 181, 97],
    ];
    for (const [x0, z0, x1, z1] of borderGroves) {
      organizedPlots.push({ x0, z0, x1, z1, kind: 'forest_border' });
    }
  } else if (theme === 'lava') {
    // 2. PLANÍCIE INFERNAL (Blueprint Setor 04 — Arquipélago Vulcânico em Oceano de Lava)
    // Natural Volcanic Stone Bridges spanning the glowing magma straits between the 7 isolated islands
    for (let i = 0; i < LAVA_BRIDGES.length; i++) {
      const b = LAVA_BRIDGES[i];
      addCorridorRect(b.x0, b.x1, b.z0, b.z1, b.axis, b.isMainArtery);
    }

    // Reserve all on-island exploration trails so random soft_blocks & rocks never block landmarks or bridges
    const lavaIslandTrails: Array<[number, number, number, number]> = [
      [18, 26, 52, 30], // NW Island to 3A (52,28)
      [50, 26, 70, 30], // 3A east toward North Arch Bridge
      [90, 26, 114, 30], // North Arch Bridge east to 3B (112,28)
      [110, 26, 125, 30], // 3B east toward NE Arena bridge
      [18, 72, 68, 76], // SW Island to Ribcage Arch (52,78) & South Bridge
      [50, 72, 54, 83], // Ribcage Arch span
      [88, 72, 114, 76], // South Bridge to 3C ridge
      [110, 72, 114, 82], // 3C (112,78) vertical bay
      [110, 73, 126, 76], // SE Arena bridge approach
      [129, 27, 177, 31], // East Island north promenade (clear of Crystal 148,25)
      [129, 73, 177, 76], // East Island south promenade
      [172, 26, 179, 86], // East Island perimeter cliff path (to heart/vest/egg/secret)
      [130, 82, 170, 86], // SE Dino Skull & Secret Chamber approach
    ];
    for (const [x0, z0, x1, z1] of lavaIslandTrails) {
      markMaskRect(keepClearMask, cols, rows, x0, z0, x1, z1);
      markMaskRect(gameplayKeepClearMask, cols, rows, x0, z0, x1, z1);
    }

    const overlapsLavaCorridor = (cx: number, cz: number, rx: number, rz: number): boolean => {
      for (let i = 0; i < corridors.length; i++) {
        const c = corridors[i];
        if (cx + rx >= c.x0 - 1 && cx - rx <= c.x1 + 1 && cz + rz >= c.z0 - 1 && cz - rz <= c.z1 + 1) {
          return true;
        }
      }
      return false;
    };

    // ID 4 — Praça Central / Altar Vulcânico (X: 78-90, Z: 46-58, Centro: 84, 52)
    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);
    tryPlaceLandmark(
      {
        kind: 'lava_altar_hub',
        x: 84,
        z: 52,
        rotY: 0,
        scale: 1.0,
        tintIndex: 0,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      },
      0
    );

    // Surface lava fissures ONLY inside the broad rock plateaus (the open channels between islands show the live Animated Lava Ocean!)
    const lavaInlandFissures: CanalOrFissureRunSpec[] = [
      { x0: 29, z0: 14, x1: 29, z1: 23, axis: 'NS', width: 2.0, kind: 'magma_river' },
      { x0: 136, z0: 19, x1: 168, z1: 19, axis: 'EW', width: 1.6, kind: 'magma_river' },
      { x0: 134, z0: 80, x1: 164, z1: 80, axis: 'EW', width: 1.6, kind: 'magma_river' },
    ];
    canals.push(...lavaInlandFissures);

    // NW Glowing Lava Waterfall pouring down northern cliff into (29, 18) pool bay
    tryPlaceLandmark({
      kind: 'lava_waterfall',
      x: 28,
      z: 12,
      rotY: 0,
      scale: 1.25,
      tintIndex: 0,
      solidRadiusX: 2,
      solidRadiusZ: 1,
    });

    // ID 7 — Bubbling Volcanic Lava Pools carved into island coves: (29, 18), (54, 90), (120, 86), (28, 84)
    const lavaPoolSpots: Array<[number, number, number, number]> = [
      [29, 18, 1.38, 0.2],
      [54, 90, 1.32, 1.4],
      [120, 86, 1.28, 0.5],
      [28, 84, 1.18, 2.7],
    ];
    for (let i = 0; i < lavaPoolSpots.length; i++) {
      const [px, pz, sc, ry] = lavaPoolSpots[i];
      if (overlapsLavaCorridor(px, pz, 1, 1)) continue;
      if (
        tryPlaceLandmark({
          kind: 'lava_pool',
          x: px,
          z: pz,
          rotY: ry,
          scale: sc,
          tintIndex: i % 3,
          solidRadiusX: 2,
          solidRadiusZ: 1,
        })
      ) {
        markMaskRect(keepClearMask, cols, rows, px - 2, pz - 2, px + 2, pz + 2);
      }
    }

    // ID 8 — Fósseis Colossais: (64, 18), (100, 22), (52, 78), (148, 90)
    // Ribcage Archway at (52, 78) — open center archway straddling trail
    if (
      tryPlaceLandmark({
        kind: 'rib_arch',
        x: 52,
        z: 78,
        rotY: 0,
        scale: 1.22,
        tintIndex: 0,
        pierOffsets: [[-3, 0], [3, 0]],
      })
    ) {
      markMaskRect(keepClearMask, cols, rows, 50, 76, 54, 80);
    }

    // Colossal Dino Skulls at (64, 18), (100, 22), and (148, 90)
    const lavaSkullSpots: Array<[number, number, number, number]> = [
      [64, 18, 0.55, 1.6],
      [100, 22, -0.68, 1.72],
      [148, 90, -0.45, 1.65],
    ];
    for (let i = 0; i < lavaSkullSpots.length; i++) {
      const [sx, sz, ry, sc] = lavaSkullSpots[i];
      if (
        tryPlaceLandmark({
          kind: 'dino_skull',
          x: sx,
          z: sz,
          rotY: ry,
          scale: sc,
          tintIndex: i % 3,
          solidRadiusX: 1,
          solidRadiusZ: 1,
        })
      ) {
        markMaskRect(keepClearMask, cols, rows, sx - 2, sz - 2, sx + 2, sz + 2);
      }
    }

    // ID 6 — Torres de Rocha Cristalina (Glowing crimson-amber volcanic mineral crystal spires)
    const crystalTowerSpots: Array<[number, number, number]> = [
      [36, 40, 1.24],
      [69, 23, 1.12],
      [103, 79, 1.18],
      [148, 25, 1.2],
      [137, 92, 1.1],
      [161, 92, 1.12],
      [166, 19, 1.08],
      [16, 22, 1.06],
    ];
    for (let i = 0; i < crystalTowerSpots.length; i++) {
      const [cx, cz, sc] = crystalTowerSpots[i];
      if (overlapsLavaCorridor(cx, cz, 1, 1)) continue;
      if (
        tryPlaceLandmark({
          kind: 'obsidian_spire',
          x: cx,
          z: cz,
          rotY: (i * 1.37) % (Math.PI * 2),
          scale: sc,
          tintIndex: i % 3,
          solidRadiusX: 1,
          solidRadiusZ: 1,
        })
      ) {
        markMaskRect(keepClearMask, cols, rows, cx - 2, cz - 2, cx + 2, cz + 2);
      }
    }

    // ID 9 — Paredões, Promontórios e Ilhotas Vulcânicas (placed on island edges & rising directly from the outer lava sea!)
    const cliffSpots: Array<[number, number, number, number]> = [
      [10, 14, 1.45, 0.25],
      [10, 32, 1.35, 1.1],
      [10, 70, 1.35, -0.4],
      [78, 13, 1.38, 0.15],
      [140, 10, 1.42, -0.2],
      [161, 10, 1.44, 0.3],
      [77, 86, 1.32, 2.8],
      [133, 92, 1.26, 0.8],
      [44, 42, 1.18, -0.5],
      [62, 62, 1.15, 2.1],
    ];
    for (let i = 0; i < cliffSpots.length; i++) {
      const [rx, rz, sc, ry] = cliffSpots[i];
      if (overlapsLavaCorridor(rx, rz, 2, 1)) continue;
      if (
        tryPlaceLandmark({
          kind: 'lava_cliff',
          x: rx,
          z: rz,
          rotY: ry,
          scale: sc,
          tintIndex: i % 3,
          solidRadiusX: 2,
          solidRadiusZ: 1,
        })
      ) {
        markMaskRect(keepClearMask, cols, rows, rx - 3, rz - 2, rx + 3, rz + 2);
      }
    }

    // Active Volcanoes on outer caldera flanks & volcanic islets surrounding the archipelago
    const outerVolcanoSpots: Array<[number, number, number, boolean]> = [
      [42, 14, 1.32, true],
      [119, 14, 1.34, true],
      [4, 24, 1.18, true],
      [5, 82, 1.16, true],
      [39, 88, 1.26, true],
      [60, 44, 0.96, false],
      [102, 43, 0.98, false],
      [167, 81, 1.22, true],
    ];
    for (let i = 0; i < outerVolcanoSpots.length; i++) {
      const [vx, vz, sc, isMed] = outerVolcanoSpots[i];
      if (overlapsLavaCorridor(vx, vz, 1, 1)) continue;
      tryPlaceLandmark({
        kind: isMed ? 'volcano_med' : 'volcano_small',
        x: vx,
        z: vz,
        rotY: (i * 1.15) % (Math.PI * 2),
        scale: sc,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // Caldera soft-block / rock prop zones strictly INSIDE the 7 solid islands (never floating over open magma!)
    organizedPlots.push(
      { x0: 14, z0: 11, x1: 24, z1: 26, kind: 'caldera_field' },
      { x0: 34, z0: 11, x1: 66, z1: 23, kind: 'caldera_field' },
      { x0: 90, z0: 10, x1: 123, z1: 23, kind: 'caldera_field' },
      { x0: 14, z0: 76, x1: 45, z1: 94, kind: 'caldera_field' },
      { x0: 56, z0: 78, x1: 66, z1: 92, kind: 'caldera_field' },
      { x0: 91, z0: 78, x1: 107, z1: 95, kind: 'caldera_field' },
      { x0: 134, z0: 21, x1: 171, z1: 26, kind: 'caldera_field' },
      { x0: 134, z0: 78, x1: 165, z1: 92, kind: 'caldera_field' }
    );
  } else if (theme === 'desert') {
    // 3. ANCIENT RUINS (Blueprint Setor 02 — Dunas Solares / Planeta Areia-Duo)
    const ewAves: Array<[number, number, number, number, boolean]> = [
      [18, 12, 168, 14, false],
      [18, 27, 129, 29, false],
      [20, 50, 131, 54, true],
      [18, 75, 129, 77, false],
      [18, 90, 168, 92, false],
      [126, 28, 175, 31, false],
      [126, 73, 175, 76, false],
      // Entrance sandstone link into Câmara Secreta do Faraó (174, 16)
      [167, 13, 170, 17, false],
    ];
    for (const [x0, z0, x1, z1, main] of ewAves) addCorridorRect(x0, x1, z0, z1, 'EW', main);

    const nsAves: Array<[number, number, number, number, boolean]> = [
      [17, 19, 8, 96, false],
      [48, 52, 12, 92, false],
      [82, 86, 6, 98, true],
      [105, 108, 12, 92, false],
      [127, 130, 12, 92, false],
      [173, 175, 22, 82, false],
      // South stair apron beneath Câmara Secreta do Faraó
      [173, 175, 19, 23, false],
    ];
    for (const [x0, x1, z0, z1, main] of nsAves) addCorridorRect(x0, x1, z0, z1, 'NS', main);

    // ID 6 — Praça Central / Hub (X: 78–90, Z: 46–58, Centro: 84, 52)
    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    // ID 8 — 8 Pirâmides Escalonadas (3 arquiteturas distintas + variação sutil de altura/erosão)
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
    const pyramidHeights = [1.22, 1.38, 1.28, 1.46, 1.18, 1.34, 1.30, 1.42];
    const pyramidVariants = [0, 1, 2, 0, 2, 1, 0, 2];
    for (let i = 0; i < pyramidCoords.length; i++) {
      const [x0, z0, x1, z1] = pyramidCoords[i];
      tryPlaceBuilding(x0, z0, x1, z1, i < 4 ? 'S' : 'N', 'desert_pyramid', pyramidVariants[i], pyramidHeights[i], true, i % 3);
    }

    // ID 9 — 12 Templos Antigos (6 tipologias arquitetônicas egípcias distintas)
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
    const templeVariants = [0, 1, 2, 3, 4, 5, 4, 0, 3, 5, 2, 1];
    const templeHeights = [1.02, 1.12, 0.96, 1.08, 1.15, 0.94, 1.0, 1.14, 1.04, 0.95, 1.1, 1.06];
    for (let i = 0; i < templeCoords.length; i++) {
      const [x0, z0, x1, z1, f] = templeCoords[i];
      tryPlaceBuilding(x0, z0, x1, z1, f, 'desert_temple', templeVariants[i], templeHeights[i], false, i % 4);
    }

    // ID 10 — 6 Esfinges Guardiãs along main processional road
    const sphinxCoords: Array<[number, number, number, number]> = [
      [34, 48, 0, 1.06], [34, 56, Math.PI, 1.10],
      [74, 48, 0, 1.14], [74, 56, Math.PI, 1.12],
      [118, 48, 0, 1.08], [118, 56, Math.PI, 1.16],
    ];
    for (let i = 0; i < sphinxCoords.length; i++) {
      const [sx, sz, ry, sc] = sphinxCoords[i];
      tryPlaceLandmark({
        kind: 'sphinx_statue',
        x: sx,
        z: sz,
        rotY: ry,
        scale: sc,
        tintIndex: i % 3,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // ID 10 — Exact 8 Obeliscos matching blueprint coordinates
    const obeliskCoords: Array<[number, number, number]> = [
      [44, 24, 1.16],
      [44, 80, 1.12],
      [90, 24, 1.24],
      [90, 80, 1.20],
      [123, 38, 1.10],
      [123, 66, 1.18],
      [156, 20, 1.28],
      [156, 82, 1.22],
    ];
    for (let i = 0; i < obeliskCoords.length; i++) {
      const [ox, oz, sc] = obeliskCoords[i];
      tryPlaceLandmark({
        kind: 'obelisk',
        x: ox,
        z: oz,
        rotY: (i % 4) * (Math.PI / 2),
        scale: sc,
        tintIndex: i % 3,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
    }

    // 2 Sandstone Temple Pylon Gateways over main West-East processional road (between Sphinxes & East avenues)
    for (const ax of [43, 123]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
    }

    // ID 11 — 4 Oásis + Outer Desert Margin Yards (for organized urn/crate cover & ruins)
    organizedPlots.push(
      { x0: 40, z0: 31, x1: 58, z1: 45, kind: 'oasis_ward' },
      { x0: 40, z0: 59, x1: 58, z1: 73, kind: 'oasis_ward' },
      { x0: 110, z0: 16, x1: 125, z1: 44, kind: 'oasis_ward' },
      { x0: 110, z0: 60, x1: 125, z1: 88, kind: 'oasis_ward' },
      { x0: 4, z0: 6, x1: 15, z1: 41, kind: 'desert_margin' },
      { x0: 4, z0: 63, x1: 15, z1: 98, kind: 'desert_margin' },
      { x0: 40, z0: 4, x1: 54, z1: 10, kind: 'desert_margin' },
      { x0: 74, z0: 4, x1: 92, z1: 10, kind: 'desert_margin' },
      { x0: 116, z0: 4, x1: 134, z1: 10, kind: 'desert_margin' },
      { x0: 40, z0: 94, x1: 54, z1: 100, kind: 'desert_margin' },
      { x0: 74, z0: 94, x1: 92, z1: 100, kind: 'desert_margin' },
      { x0: 116, z0: 94, x1: 134, z1: 100, kind: 'desert_margin' },
      { x0: 132, z0: 17, x1: 170, z1: 26, kind: 'desert_margin' },
      { x0: 132, z0: 78, x1: 170, z1: 87, kind: 'desert_margin' },
      { x0: 177, z0: 22, x1: 182, z1: 98, kind: 'desert_margin' }
    );
  } else if (theme === 'ice_castle') {
    // 4. SETOR 06 — CIDADELA GLACIAL (Planeta Crio-Zero Blueprint):
    // Symmetrical carved ice causeways, central snowflake hub (84,52), Frost & Aurora crystal conduits,
    // full bastion rampart walls + watchtowers, royal North/South ice gates, giant crystal clusters,
    // alpine pine garden courtyards & accessible Hidden Crystal Grotto (174,52)!
    for (const [x0, z0, x1, z1, main] of [
      [18, 11, 175, 14, false], // North perimeter ice causeway
      [18, 24, 127, 28, false], // North puzzle avenue (FROST 48,26 <-> AURORA 104,26)
      [20, 50, 131, 54, true],  // Main West-East royal boulevard (Ship -> Hub -> Arena Gate)
      [18, 76, 127, 80, false], // South puzzle avenue (AURORA 48,78 <-> FROST 104,78)
      [18, 90, 175, 93, false], // South perimeter ice causeway
      [124, 28, 175, 31, false], // Arena north flank corridor
      [124, 73, 175, 76, false], // Arena south flank corridor
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, x1, z0, z1, main] of [
      [17, 20, 8, 45, false],   // NW approach to landing pad
      [17, 20, 59, 96, false],  // SW approach from landing pad
      [26, 29, 11, 93, false],  // West outer citadel lane
      [46, 50, 11, 93, false],  // West puzzle avenue (FROST 48,26 <-> AURORA 48,78)
      [82, 86, 6, 98, true],    // Royal North-South axis through Central Hub (84,52)
      [102, 106, 11, 93, false], // East puzzle avenue (AURORA 104,26 <-> FROST 104,78)
      [124, 128, 11, 93, false], // East citadel apron flanking Battle Arena
      [170, 173, 28, 76, false], // Clean east-side access lane straight to Gruta de Cristal Oculta door (170,52)
      [172, 175, 11, 45, false], // NE outer perimeter lane
      [172, 175, 45, 59, false], // East connecting lane bridging NE and SE flanks around grotto
      [172, 175, 59, 93, false], // SE outer perimeter lane
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    // Central Glacial Hub Plaza (X: 78-90, Z: 46-58, Centro: 84, 52)
    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);
    tryPlaceLandmark(
      {
        kind: 'ice_citadel_hub',
        x: 84,
        z: 52,
        rotY: 0,
        scale: 1.0,
        tintIndex: 0,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      },
      0
    );

    // Subtle glowing floor crystal conduits linking FROST (cyan) & AURORA (violet) pads to Central Hub (non-solid ground decals)
    const frostConduitSegments: Array<[number, number, number, number]> = [
      // FROST A (48,26) -> East -> Hub NW
      [51, 26, 78, 26],
      [78, 26, 78, 46],
      // FROST B (104,78) -> West -> Hub SE
      [90, 78, 101, 78],
      [90, 58, 90, 78],
    ];
    for (const [x0, z0, x1, z1] of frostConduitSegments) {
      const horiz = z0 === z1;
      const len = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
      landmarks.push({
        kind: 'ice_conduit_frost',
        x: (x0 + x1) * 0.5,
        z: (z0 + z1) * 0.5,
        rotY: horiz ? 0 : Math.PI / 2,
        scale: Math.max(1, len),
        tintIndex: 0,
      });
    }
    const auroraConduitSegments: Array<[number, number, number, number]> = [
      // AURORA A (104,26) -> West -> Hub NE
      [90, 26, 101, 26],
      [90, 26, 90, 46],
      // AURORA B (48,78) -> East -> Hub SW
      [51, 78, 78, 78],
      [78, 58, 78, 78],
    ];
    for (const [x0, z0, x1, z1] of auroraConduitSegments) {
      const horiz = z0 === z1;
      const len = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
      landmarks.push({
        kind: 'ice_conduit_aurora',
        x: (x0 + x1) * 0.5,
        z: (z0 + z1) * 0.5,
        rotY: horiz ? 0 : Math.PI / 2,
        scale: Math.max(1, len),
        tintIndex: 1,
      });
    }

    // Symmetrical Glacial Watchtowers (`ice_turret`) placed BEFORE rampart walls so bastions join seamlessly into every corner & gate tower
    const turretCoords: Array<[number, number, number]> = [
      // West Rampart corners & avenue flanks
      [33, 16, 1.12], [33, 30, 0.98], [33, 47, 1.04], [33, 57, 1.04], [33, 74, 0.98], [33, 88, 1.12],
      // North & South avenue watchtowers flanking puzzle approaches
      [44, 16, 0.96], [52, 16, 0.96], [100, 16, 0.96], [108, 16, 0.96],
      [44, 88, 0.96], [52, 88, 0.96], [100, 88, 0.96], [108, 88, 0.96],
      // East Rampart corners & Arena approach flanks
      [119, 16, 1.12], [119, 30, 0.98], [119, 47, 1.04], [119, 57, 1.04], [119, 74, 0.98], [119, 88, 1.12],
      // Central Hub 4 diagonal watchtower bastions
      [75, 44, 1.08], [93, 44, 1.08], [75, 60, 1.08], [93, 60, 1.08],
      // Royal North & South Gate flank turrets
      [79, 16, 1.16], [89, 16, 1.16], [79, 88, 1.16], [89, 88, 1.16],
      // Outer East Arena Wing corner watchtowers
      [130, 16, 1.08], [130, 88, 1.08], [169, 16, 1.08], [169, 88, 1.08],
      [130, 26, 0.96], [169, 26, 0.96], [130, 78, 0.96], [169, 78, 0.96],
    ];
    for (let i = 0; i < turretCoords.length; i++) {
      const [tx0, tz0, sc] = turretCoords[i];
      tryPlaceLandmark(
        {
          kind: 'ice_turret',
          x: tx0,
          z: tz0,
          rotY: 0,
          scale: sc,
          tintIndex: i % 3,
          solidRadiusX: 1,
          solidRadiusZ: 1,
        },
        0
      );
    }

    // Carved Glacial Ice Bastion Rampart Walls (Outer perimeter citadel + Inner courtyard cross-bastions + East Arena wings)
    const bastionWalls: Array<[number, number, number, number, 'EW' | 'NS']> = [
      // North citadel rampart wall (openings at X=26..29, 46..50, 82..86 Royal Gate, 102..106, 124..128)
      [33, 16, 44, 16, 'EW'],
      [52, 16, 80, 16, 'EW'],
      [88, 16, 100, 16, 'EW'],
      [108, 16, 119, 16, 'EW'],
      [130, 16, 169, 16, 'EW'],
      // South citadel rampart wall
      [33, 88, 44, 88, 'EW'],
      [52, 88, 80, 88, 'EW'],
      [88, 88, 100, 88, 'EW'],
      [108, 88, 119, 88, 'EW'],
      [130, 88, 169, 88, 'EW'],
      // West citadel outer ramparts (openings at Z=24..28, 50..54, 76..80)
      [33, 17, 33, 22, 'NS'],
      [33, 30, 33, 48, 'NS'],
      [33, 56, 33, 74, 'NS'],
      [33, 82, 33, 87, 'NS'],
      // Inner cross-bastions dividing 4 crystal courts from Central Hub courtyard gardens
      [52, 36, 75, 36, 'EW'],
      [93, 36, 117, 36, 'EW'],
      [52, 68, 75, 68, 'EW'],
      [93, 68, 117, 68, 'EW'],
      // East citadel parapet separating puzzle courts from Battle Arena concourse
      [119, 17, 119, 22, 'NS'],
      [119, 30, 119, 48, 'NS'],
      [119, 56, 119, 74, 'NS'],
      [119, 82, 119, 87, 'NS'],
      // East Arena Wing flank walls (leaving Z=28..31 & Z=73..76 corridors and Secret Grotto corridor X=169..171 open!)
      [130, 17, 130, 26, 'NS'],
      [130, 78, 130, 87, 'NS'],
      [169, 17, 169, 26, 'NS'],
      [169, 78, 169, 87, 'NS'],
    ];
    for (const [x0, z0, x1, z1, axis] of bastionWalls) {
      addPartitionWall(x0, z0, x1, z1, axis, 'ice_bastion', true);
    }

    // Outer Royal Frozen Keeps flanking North & South outer walls (clear of [90,6] & [90,98] bonuses)
    const iceKeepSpots: Array<[number, number, number, number, BuildingFootprintSpec['facing']]> = [
      [28, 4, 42, 9, 'S'],
      [56, 4, 72, 9, 'S'],
      [96, 4, 112, 9, 'S'],
      [138, 4, 154, 9, 'S'],
      [28, 95, 42, 100, 'N'],
      [56, 95, 72, 100, 'N'],
      [96, 95, 112, 100, 'N'],
      [138, 95, 154, 100, 'N'],
    ];
    for (let i = 0; i < iceKeepSpots.length; i++) {
      const [x0, z0, x1, z1, f] = iceKeepSpots[i];
      tryPlaceBuilding(x0, z0, x1, z1, f, 'ice_keep', i % 2, 1.32, true, i % 3);
    }

    // Giant Glowing Frost (cyan, tintIndex 0) & Aurora (violet, tintIndex 1) Crystal Cluster Landmarks
    const crystalClusterSpots: Array<[number, number, number, number]> = [
      // Corner giant crystal ridges matching blueprint edges
      [10, 8, 0, 1.42], [10, 96, 0, 1.42],
      [178, 8, 0, 1.38], [178, 96, 0, 1.38],
      // West arrival forest violet & cyan crystals
      [22, 34, 1, 1.18], [22, 70, 0, 1.18],
      [11, 24, 0, 1.12], [11, 80, 1, 1.12],
      // Inner courtyard crystal clusters framing the Hub & 4 alpine gardens
      [56, 41, 0, 1.05], [66, 62, 1, 1.05],
      [100, 41, 1, 1.05], [110, 62, 0, 1.05],
      // North & South outer alpine flank crystals
      [48, 6, 0, 1.08], [120, 6, 1, 1.08],
      [48, 98, 1, 1.08], [120, 98, 0, 1.08],
      // Dramatic glowing crystal framing near Gruta de Cristal Oculta (174,52)
      [179, 43, 0, 1.24], [179, 61, 1, 1.24],
    ];
    for (let i = 0; i < crystalClusterSpots.length; i++) {
      const [cx, cz, tint, sc] = crystalClusterSpots[i];
      tryPlaceLandmark(
        {
          kind: 'ice_crystal_cluster',
          x: cx,
          z: cz,
          rotY: (i * 1.13) % (Math.PI * 2),
          scale: sc,
          tintIndex: tint,
          solidRadiusX: 1,
          solidRadiusZ: 1,
        },
        0
      );
    }

    // Ornate Glacial Palace Gate Archways spanning Main West/East entrances & Royal North/South Gates
    overheadArches.push(
      { x: 33, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false },
      { x: 119, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false },
      { x: 84, z: 16, rotY: 0, variant: 1, tintIndex: 1, solid: false },
      { x: 84, z: 88, rotY: 0, variant: 1, tintIndex: 1, solid: false }
    );

    // Alpine Pine & Crystal Garden Beds (outer snow borders + 4 inner courtyard gardens around Hub + outer ridge margins)
    organizedPlots.push(
      { x0: 5, z0: 4, x1: 24, z1: 9, kind: 'glacier_shelf' },
      { x0: 44, z0: 3, x1: 54, z1: 9, kind: 'glacier_shelf' },
      { x0: 74, z0: 3, x1: 80, z1: 9, kind: 'glacier_shelf' },
      { x0: 114, z0: 3, x1: 135, z1: 9, kind: 'glacier_shelf' },
      { x0: 156, z0: 3, x1: 179, z1: 9, kind: 'glacier_shelf' },
      { x0: 5, z0: 95, x1: 24, z1: 101, kind: 'glacier_shelf' },
      { x0: 44, z0: 95, x1: 54, z1: 101, kind: 'glacier_shelf' },
      { x0: 74, z0: 95, x1: 80, z1: 101, kind: 'glacier_shelf' },
      { x0: 114, z0: 95, x1: 135, z1: 101, kind: 'glacier_shelf' },
      { x0: 156, z0: 95, x1: 179, z1: 101, kind: 'glacier_shelf' },
      { x0: 6, z0: 12, x1: 23, z1: 42, kind: 'glacier_shelf' },
      { x0: 6, z0: 62, x1: 23, z1: 92, kind: 'glacier_shelf' },
      { x0: 54, z0: 39, x1: 70, z1: 47, kind: 'glacier_shelf' },
      { x0: 54, z0: 57, x1: 70, z1: 65, kind: 'glacier_shelf' },
      { x0: 98, z0: 39, x1: 114, z1: 47, kind: 'glacier_shelf' },
      { x0: 98, z0: 57, x1: 114, z1: 65, kind: 'glacier_shelf' },
      { x0: 132, z0: 18, x1: 168, z1: 26, kind: 'glacier_shelf' },
      { x0: 132, z0: 78, x1: 168, z1: 86, kind: 'glacier_shelf' },
      { x0: 176, z0: 12, x1: 182, z1: 40, kind: 'glacier_shelf' },
      { x0: 176, z0: 64, x1: 182, z1: 92, kind: 'glacier_shelf' }
    );
  } else if (theme === 'factory') {
    // 5. SETOR 05 — FÁBRICA MECANIZADA (PLANETA ÔMEGA):
    // Continuous enclosed 11-sector industrial facility with SHARED structural walls (zero empty gaps),
    // automated sliding doors between adjacent sectors, and room-specific functional machinery:
    //   1. Doca de Chegada (X:3..25)         2. Setor de Montagem (X:25..62, Z:3..33)
    //   3. Setor de Produção (X:62..101, Z:3..33)   4. Setor de Energia (X:101..137, Z:3..33)
    //   5. Setor de Reciclagem (X:137..181, Z:3..35) 6. Sala de Controle (X:25..62, Z:33..71)
    //   7. Subestação + Lab. de Protótipos (X:62..131, Z:33..71)
    //   8. Arena de Batalha (X:132..168, Z:36..68)  9. Depósito de Peças (X:25..62, Z:71..101)
    //   Terminais I / II / III (X:62..132, Z:71..101) 10. Armazém Automatizado (X:132..181, Z:71..101)

    for (const [x0, z0, x1, z1, main] of [
      [18, 15, 177, 19, false],
      [18, 50, 131, 54, true],
      [18, 84, 177, 88, false],
      [82, 90, 177, 93, false],
      [126, 26, 177, 30, false],
      [126, 74, 177, 78, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, x1, z0, z1, main] of [
      [17, 21, 7, 97, false],
      [42, 46, 14, 92, false],
      [71, 75, 14, 94, false],
      [82, 86, 6, 98, false],
      [111, 115, 14, 94, false],
      [127, 131, 18, 86, false],
      [173, 178, 22, 82, false],
      // Clean connecting floor links joining factory puzzle courts to main corridor grid
      [54, 58, 18, 51, false],
      [54, 58, 53, 85, false],
      [91, 95, 18, 51, false],
      [91, 95, 53, 85, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    plazas.push(
      { x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' },
      { x0: 106, z0: 47, x1: 118, z1: 57, cx: 112, cz: 52, kind: 'puzzle_court' }
    );
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);
    markMaskRect(keepClearMask, cols, rows, 105, 46, 119, 58);

    // Helper: Continuous Shared Partition Wall with clean doorway gaps + tile-safe mask splitting
    const addFactorySharedWall = (
      axis: 'EW' | 'NS',
      fixedCoord: number,
      start: number,
      end: number,
      doors: Array<[number, number, boolean]> = []
    ) => {
      const sortedDoors = [...doors].sort((a, b) => a[0] - b[0]);
      const pushClearRun = (runStart: number, runEnd: number, nearDoor: boolean) => {
        if (runEnd < runStart) return;
        let segStart: number | null = null;
        for (let t = runStart; t <= runEnd; t++) {
          const x = axis === 'EW' ? t : fixedCoord;
          const z = axis === 'EW' ? fixedCoord : t;
          const masked = gameplayKeepClearMask[z * cols + x] === 1;
          if (!masked && segStart === null) {
            segStart = t;
          } else if (masked && segStart !== null) {
            const x0 = axis === 'EW' ? segStart : fixedCoord;
            const z0 = axis === 'EW' ? fixedCoord : segStart;
            const x1 = axis === 'EW' ? t - 1 : fixedCoord;
            const z1 = axis === 'EW' ? fixedCoord : t - 1;
            partitionWalls.push({ x0, z0, x1, z1, axis, style: 'factory_steel', hasDoorFrame: nearDoor });
            registerSolidRect(x0, z0, x1, z1);
            segStart = null;
          }
        }
        if (segStart !== null) {
          const x0 = axis === 'EW' ? segStart : fixedCoord;
          const z0 = axis === 'EW' ? fixedCoord : segStart;
          const x1 = axis === 'EW' ? runEnd : fixedCoord;
          const z1 = axis === 'EW' ? fixedCoord : runEnd;
          partitionWalls.push({ x0, z0, x1, z1, axis, style: 'factory_steel', hasDoorFrame: nearDoor });
          registerSolidRect(x0, z0, x1, z1);
        }
      };

      let cursor = start;
      for (const [d0, d1, isMainDoor] of sortedDoors) {
        if (d0 - 1 >= cursor) {
          pushClearRun(cursor, d0 - 1, true);
        }
        // Keep the doorway passage strictly walkable & place integrated sliding industrial door frame
        const mid = (d0 + d1) * 0.5;
        if (axis === 'EW') {
          markMaskRect(keepClearMask, cols, rows, d0 - 1, fixedCoord - 2, d1 + 1, fixedCoord + 2);
          overheadArches.push({
            x: mid,
            z: fixedCoord,
            rotY: 0,
            variant: isMainDoor ? 1 : 0,
            tintIndex: 0,
            solid: false,
          });
        } else {
          markMaskRect(keepClearMask, cols, rows, fixedCoord - 2, d0 - 1, fixedCoord + 2, d1 + 1);
          overheadArches.push({
            x: fixedCoord,
            z: mid,
            rotY: Math.PI / 2,
            variant: isMainDoor ? 1 : 0,
            tintIndex: 0,
            solid: false,
          });
        }
        cursor = d1 + 1;
      }
      if (cursor <= end) {
        pushClearRun(cursor, end, sortedDoors.length > 0);
      }
    };

    // OUTER PERIMETER ENCLOSURE WALLS (zero outer gaps around X:3..181, Z:3..101)
    addFactorySharedWall('EW', 3, 3, 181);
    addFactorySharedWall('EW', 101, 3, 181);
    addFactorySharedWall('NS', 3, 4, 100);
    addFactorySharedWall('NS', 181, 4, 100);

    // SHARED HORIZONTAL ROW DIVIDERS (separating North Wings, Middle Corridor/Control/Lab, South Depots/Terminals)
    addFactorySharedWall('EW', 33, 26, 83, [
      [42, 45, false], // Sala de Controle <-> Montagem
      [71, 74, false], // Subestação Central <-> Produção
    ]);
    addFactorySharedWall('EW', 33, 99, 127, [
      [111, 114, false], // Laboratório <-> Energia
    ]);
    addFactorySharedWall('EW', 35, 172, 180, [
      [174, 177, false], // Reciclagem <-> East Arena Maintenance Passage
    ]);

    addFactorySharedWall('EW', 71, 26, 83, [
      [42, 45, false], // Sala de Controle <-> Depósito de Peças
      [71, 74, false], // Subestação Central <-> Terminal I
    ]);
    addFactorySharedWall('EW', 71, 99, 127, [
      [111, 114, false], // Laboratório <-> Terminal III
    ]);
    addFactorySharedWall('EW', 69, 172, 180, [
      [174, 177, false], // East Arena Maintenance Passage <-> Armazém Automatizado
    ]);

    // SHARED VERTICAL COLUMN DIVIDERS (separating Sector 1..10 cleanly without any floating walls)
    addFactorySharedWall('NS', 25, 4, 100, [
      [16, 19, false], // Doca de Chegada <-> Montagem
      [50, 54, true],  // Bomber-One Arrival Main Gate <-> Sala de Controle
      [84, 87, false], // Doca de Chegada <-> Depósito de Peças
    ]);
    addFactorySharedWall('NS', 62, 4, 100, [
      [16, 19, false], // Montagem <-> Produção
      [50, 54, true],  // Sala de Controle <-> Subestação Central
      [84, 87, false], // Depósito de Peças <-> Terminal I
    ]);
    // Terminal I <-> Terminal II bay divider cleanly south of relayRoom S (Z=86..100)
    addFactorySharedWall('NS', 81, 86, 100, [
      [91, 94, false], // Terminal I <-> Terminal II
    ]);
    addFactorySharedWall('NS', 101, 4, 100, [
      [13, 16, false], // Produção <-> Energia (north of North Relay Bay)
      [50, 54, true],  // Subestação Central <-> Laboratório de Protótipos
      [90, 93, false], // Terminal II <-> Terminal III (south of South Relay Bay)
    ]);
    addFactorySharedWall('NS', 137, 4, 32, [
      [16, 19, false], // Setor de Energia <-> Setor de Reciclagem
    ]);
    addFactorySharedWall('NS', 132, 72, 100, [
      [87, 90, false], // Terminal III <-> Armazém Automatizado
    ]);

    // (1) DOCA DE CHEGADA (X:3..25) — Landing crates & mooring fixtures clear of ship & bonuses (18,8)/(18,96)
    for (const [cx, cz, ry, sc] of [
      [9, 25, 0, 0.95],
      [9, 79, Math.PI / 2, 0.95],
      [10, 94, 0, 1.0],
    ] as Array<[number, number, number, number]>) {
      tryPlaceLandmark({
        kind: 'crate_stack',
        x: cx,
        z: cz,
        rotY: ry,
        scale: sc,
        tintIndex: 0,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // (2) SETOR DE MONTAGEM (X:25..62, Z:3..33) — 4 Articulated Yellow Robot Arms facing assembly axis
    for (const [rx, rz, ry] of [
      [33, 12, 0.25],
      [54, 12, -0.25],
      [33, 27, Math.PI - 0.25],
      [54, 27, Math.PI + 0.25],
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'factory_robot',
        x: rx,
        z: rz,
        rotY: ry,
        scale: 1.28,
        tintIndex: 0,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // (3) SETOR DE PRODUÇÃO (X:62..101, Z:3..33) — Curved automated conveyor belt lines + hydraulic press + North Relay Room
    for (const [cx, cz, ry, ti] of [
      [69, 10, 0, 0],
      [78, 26, Math.PI / 2, 1],
    ] as Array<[number, number, number, number]>) {
      tryPlaceLandmark({
        kind: 'conveyor_line',
        x: cx,
        z: cz,
        rotY: ry,
        scale: 1.08,
        tintIndex: ti,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }
    tryPlaceLandmark({
      kind: 'hydraulic_press',
      x: 68,
      z: 27,
      rotY: Math.PI / 2,
      scale: 1.1,
      tintIndex: 1,
      solidRadiusX: 1,
      solidRadiusZ: 1,
    });

    // (4) SETOR DE ENERGIA (X:101..137, Z:3..33) — Dual Glowing Cyan Energy Reactors + Orange Power Coils
    for (const [ex, ez] of [
      [110, 11],
      [129, 11],
    ] as Array<[number, number]>) {
      tryPlaceLandmark({
        kind: 'energy_reactor',
        x: ex,
        z: ez,
        rotY: 0,
        scale: 1.15,
        tintIndex: 0,
        solidRadiusX: 2,
        solidRadiusZ: 2,
      });
    }
    for (const [px, pz, ti] of [
      [108, 27, 0],
      [129, 27, 1],
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'power_coil',
        x: px,
        z: pz,
        rotY: 0,
        scale: 1.1,
        tintIndex: ti,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // (5) SETOR DE RECICLAGEM (X:137..181, Z:3..35) — Green Translucent Vats + Industrial Shredder
    for (const [vx, vz, ti] of [
      [147, 11, 0],
      [159, 11, 1],
      [171, 11, 2],
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'recycling_vat',
        x: vx,
        z: vz,
        rotY: 0,
        scale: 1.12,
        tintIndex: ti,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }
    for (const [sx, sz, ry] of [
      [148, 27, 0],
      [162, 27, Math.PI],
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'recycling_shredder',
        x: sx,
        z: sz,
        rotY: ry,
        scale: 1.12,
        tintIndex: 0,
        solidRadiusX: 2,
        solidRadiusZ: 1,
      });
    }

    // (6) SALA DE CONTROLE (X:25..62, Z:33..71) — Curved Multi-Monitor Cyber Consoles
    for (const [cx, cz, ry, ti] of [
      [34, 41, 0.2, 0],
      [48, 41, -0.2, 1],
      [34, 63, Math.PI - 0.2, 2],
      [48, 63, Math.PI + 0.2, 3],
    ] as Array<[number, number, number, number]>) {
      tryPlaceLandmark({
        kind: 'control_console',
        x: cx,
        z: cz,
        rotY: ry,
        scale: 1.18,
        tintIndex: ti,
        solidRadiusX: 2,
        solidRadiusZ: 1,
      });
    }

    // (7) SUBESTAÇÃO CENTRAL + LABORATÓRIO DE PROTÓTIPOS (X:62..131, Z:33..71)
    for (const [px, pz] of [
      [71, 41],
      [71, 63],
    ] as Array<[number, number]>) {
      tryPlaceLandmark({
        kind: 'hydraulic_press',
        x: px,
        z: pz,
        rotY: 0,
        scale: 1.1,
        tintIndex: 0,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }
    // Monumental Purple Containment Capsule w/ Humanoid Mecha Prototype!
    tryPlaceLandmark({
      kind: 'prototype_capsule',
      x: 121,
      z: 42,
      rotY: -Math.PI / 4,
      scale: 1.22,
      tintIndex: 0,
      solidRadiusX: 2,
      solidRadiusZ: 2,
    });
    for (const [lx, lz, ry, ti] of [
      [106, 41, 0, 0],
      [106, 63, Math.PI, 1],
      [121, 63, Math.PI, 2],
    ] as Array<[number, number, number, number]>) {
      tryPlaceLandmark({
        kind: 'lab_workbench',
        x: lx,
        z: lz,
        rotY: ry,
        scale: 1.1,
        tintIndex: ti,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // (9) DEPÓSITO DE PEÇAS (X:25..62, Z:71..101) — Heavy Storage Racks & Industrial Crate Banks
    for (const [rx, rz, ry, ti] of [
      [33, 78, Math.PI / 2, 0],
      [33, 94, Math.PI / 2, 1],
      [53, 78, -Math.PI / 2, 2],
      [53, 94, -Math.PI / 2, 0],
    ] as Array<[number, number, number, number]>) {
      tryPlaceLandmark({
        kind: 'parts_rack',
        x: rx,
        z: rz,
        rotY: ry,
        scale: 1.15,
        tintIndex: ti,
        solidRadiusX: 2,
        solidRadiusZ: 1,
      });
    }

    // TERMINAIS I, II, III (X:62..132, Z:71..101) — Sequential Diagnostic Terminals (I -> II -> III)
    for (const [tx, tz, variantIdx] of [
      [69, 94, 0],
      [91, 91, 1],
      [117, 94, 2],
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'control_terminal',
        x: tx,
        z: tz,
        rotY: Math.PI,
        scale: 1.12,
        tintIndex: variantIdx,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
    }

    // (10) ARMAZÉM AUTOMATIZADO (X:132..181, Z:71..101) — Automated Racks, Loading Arm & AGV Cart
    for (const [rx, rz, ry, ti] of [
      [142, 78, 0, 1],
      [158, 78, 0, 2],
    ] as Array<[number, number, number, number]>) {
      tryPlaceLandmark({
        kind: 'parts_rack',
        x: rx,
        z: rz,
        rotY: ry,
        scale: 1.1,
        tintIndex: ti,
        solidRadiusX: 2,
        solidRadiusZ: 1,
      });
    }
    tryPlaceLandmark({
      kind: 'factory_robot',
      x: 141,
      z: 94,
      rotY: -Math.PI / 3,
      scale: 1.15,
      tintIndex: 1,
      solidRadiusX: 1,
      solidRadiusZ: 1,
    });
    tryPlaceLandmark({
      kind: 'agv_loader',
      x: 158,
      z: 94,
      rotY: -Math.PI / 2,
      scale: 1.12,
      tintIndex: 0,
      solidRadiusX: 1,
      solidRadiusZ: 1,
    });

    // Overhead Steel Bridge Crane Gantries spanning central factory logistics spine
    for (const ax of [34, 53, 94]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 2, tintIndex: 0, solid: false });
    }

    organizedPlots.push(
      { x0: 37, z0: 14, x1: 50, z1: 26, kind: 'industrial_yard' },
      { x0: 66, z0: 14, x1: 78, z1: 24, kind: 'industrial_yard' },
      { x0: 114, z0: 14, x1: 126, z1: 26, kind: 'industrial_yard' },
      { x0: 148, z0: 14, x1: 168, z1: 24, kind: 'industrial_yard' },
      { x0: 38, z0: 78, x1: 50, z1: 92, kind: 'industrial_yard' },
      { x0: 144, z0: 82, x1: 162, z1: 89, kind: 'industrial_yard' }
    );
  } else if (theme === 'toxic_sewer') {
    // 6. SETOR 05 — DUTOS TÓXICOS (Planeta Lodo-9 Industrial Containment Complex):
    // Enclosed concrete/steel sectors, physically recessed 3D toxic sludge canal network,
    // elevated grated bridges/catwalks spanning canals, Estação de Purificação Hub (84, 52),
    // Dual Copper Pipe Viaducts (68 & 108), Bio-Vat bays, distinct North/South Pump Stations & flanged pipelines!
    for (const [x0, z0, x1, z1, main] of [
      [18, 12, 175, 15, false],
      [18, 27, 175, 30, false],
      [20, 50, 131, 54, true],
      [18, 75, 175, 78, false],
      [18, 90, 175, 93, false],
      // Clean spur decks linking perimeter bonus alcoves cleanly to grated network
      [17, 7, 23, 9, false],
      [17, 95, 23, 97, false],
      [84, 5, 91, 8, false],
      [84, 96, 91, 99, false],
      [123, 9, 128, 12, false],
      [123, 92, 128, 95, false],
      [172, 50, 178, 54, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, x1, z0, z1, main] of [
      [15, 18, 75, 96, false], // West bypass around Câmara Secreta joining SW corner to main grid
      [21, 24, 8, 96, false],
      [27, 30, 78, 83, false], // Clean approach to Câmara Secreta — Antídoto (28, 86) north door
      [44, 47, 12, 93, false],
      [63, 66, 12, 93, false],
      [73, 76, 28, 77, false], // Grate bridges flanking west side of Estação de Purificação
      [82, 86, 6, 98, true],
      [112, 115, 12, 93, false],
      [127, 130, 12, 93, false],
      [172, 175, 12, 93, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    // Estação de Purificação Central Hub (X: 78-90, Z: 46-58, Centro: 84, 52)
    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);
    tryPlaceLandmark(
      {
        kind: 'purification_station_hub',
        x: 84,
        z: 52,
        rotY: 0,
        scale: 1.0,
        tintIndex: 0,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      },
      0
    );

    // Continuous Outer Containment Complex Walls + Connected Interior Sector Walls (with framed doorways!)
    const toxWalls: Array<[number, number, number, number, 'EW' | 'NS', boolean]> = [
      // Outer reinforced perimeter enclosure surrounding the whole Lodo-9 facility (X:3..180, Z:3..101)
      [3, 3, 180, 3, 'EW', false],
      [3, 101, 180, 101, 'EW', false],
      [3, 4, 3, 42, 'NS', false],
      [3, 62, 3, 100, 'NS', false],
      [180, 4, 180, 100, 'NS', false],
      // Sector dividers connecting North/South containment wings with clean corridor openings
      [42, 16, 42, 26, 'NS', true], [42, 31, 42, 39, 'NS', true], [42, 65, 42, 74, 'NS', true], [42, 79, 42, 89, 'NS', true],
      [78, 16, 78, 26, 'NS', true], [78, 31, 78, 39, 'NS', true], [78, 65, 78, 74, 'NS', true], [78, 79, 78, 89, 'NS', true],
      [118, 16, 118, 26, 'NS', true], [118, 31, 118, 39, 'NS', true], [118, 65, 118, 74, 'NS', true], [118, 79, 118, 89, 'NS', true],
      [141, 16, 141, 26, 'NS', true], [141, 79, 141, 89, 'NS', true],
      // E-W baffle walls framing canal trenches and relay wings
      [25, 35, 41, 35, 'EW', false], [48, 36, 71, 36, 'EW', false],
      [25, 69, 41, 69, 'EW', false], [48, 68, 71, 68, 'EW', false],
      [25, 11, 43, 11, 'EW', false], [92, 11, 111, 11, 'EW', false], [131, 11, 171, 11, 'EW', false],
      [33, 94, 43, 94, 'EW', false], [92, 94, 111, 94, 'EW', false], [131, 94, 171, 94, 'EW', false],
    ];
    for (const [x0, z0, x1, z1, axis, hasDoor] of toxWalls) {
      addPartitionWall(x0, z0, x1, z1, axis, 'toxic_concrete', hasDoor);
    }

    // Physical Recessed 3D Toxic Sludge Canal Arteries & Cross-Trench Network
    for (const c of TOXIC_CANAL_TRENCHES) {
      canals.push({
        x0: c.x0,
        z0: c.z0,
        x1: c.x1,
        z1: c.z1,
        axis: c.axis,
        width: c.axis === 'EW' ? c.z1 - c.z0 + 1 : c.x1 - c.x0 + 1,
        kind: 'sludge_canal',
      });
    }

    // Aligned Bio-Vat Chamber Rows in NW, SW, NE, and SE containment bays
    const vatSpots: Array<[number, number]> = [
      // NW Bay (4 Bio-Vats side-by-side)
      [27, 20], [31, 20], [35, 20], [39, 20],
      // SW Bay clear of Câmara Secreta (24..32, 83..89)
      [28, 72], [33, 72], [38, 72],
      [38, 84], [51, 84], [55, 84], [59, 84],
      // NE Bay above Battle Arena (3 Bio-Vats)
      [146, 20], [154, 20], [162, 20],
      // SE Bay below Battle Arena (3 Bio-Vats)
      [146, 84], [154, 84], [162, 84],
    ];
    for (let i = 0; i < vatSpots.length; i++) {
      if (
        tryPlaceLandmark({
          kind: 'bio_vat_unit',
          x: vatSpots[i][0],
          z: vatSpots[i][1],
          rotY: 0,
          scale: 1.0,
          tintIndex: i % 3,
          solidRadiusX: 1,
          solidRadiusZ: 1,
        })
      ) {
        markMaskRect(keepClearMask, cols, rows, vatSpots[i][0] - 2, vatSpots[i][1] - 2, vatSpots[i][0] + 2, vatSpots[i][1] + 2);
      }
    }

    // Estação de Bombas (Norte = facing 'S', variant 0..1; Sul = facing 'N', variant 2..3 for distinct layouts)
    for (const [x0, z0, x1, z1, f, v] of [
      [26, 4, 40, 10, 'S', 0],
      [52, 4, 74, 10, 'S', 1],
      [95, 4, 114, 10, 'S', 0],
      [134, 4, 158, 10, 'S', 1],
      [34, 95, 47, 100, 'N', 2],
      [52, 95, 74, 100, 'N', 3],
      [95, 95, 114, 100, 'N', 2],
      [134, 95, 158, 100, 'N', 3],
    ] as Array<[number, number, number, number, BuildingFootprintSpec['facing'], number]>) {
      tryPlaceBuilding(x0, z0, x1, z1, f, 'toxic_pump_station', v, 1.0, false, v % 2);
    }

    // Connected 3D Toxic Perimeter & Branch Pipelines (tintIndex: 0=straight sight-glass, 1=90-deg corner elbow, 2=T-junction canal discharge)
    const pipeRuns: Array<[number, number, number, number, number]> = [
      // North perimeter feeder line + elbows
      [12, 7, 0, 1.0, 1],
      [46, 7, 0, 0.95, 0],
      [120, 7, 0, 0.95, 0],
      [165, 7, Math.PI, 1.0, 1],
      // South perimeter feeder line + elbows
      [12, 97, -Math.PI / 2, 1.0, 1],
      [49, 97, 0, 0.92, 0],
      [120, 97, 0, 0.95, 0],
      [165, 97, Math.PI / 2, 1.0, 1],
      // West containment riser feeds
      [10, 20, Math.PI / 2, 0.95, 0],
      [10, 34, Math.PI / 2, 0.95, 2],
      [10, 70, Math.PI / 2, 0.95, 2],
      [10, 84, Math.PI / 2, 0.95, 0],
      // East bay riser feeds & NE/SE canal manifolds
      [135, 20, Math.PI / 2, 0.92, 2],
      [135, 84, Math.PI / 2, 0.92, 2],
    ];
    for (let i = 0; i < pipeRuns.length; i++) {
      const [px, pz, ry, sc, kindIdx] = pipeRuns[i];
      tryPlaceLandmark(
        {
          kind: 'toxic_pipe_run',
          x: px,
          z: pz,
          rotY: ry,
          scale: sc,
          tintIndex: kindIdx,
          solidRadiusX: 1,
          solidRadiusZ: 1,
        },
        0
      );
    }

    // Twin Ribbed Copper/Bronze Pipe Viaduct Arches flanking Estação de Purificação on main Z=52 catwalk
    for (const ax of [68, 108]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
    }

    organizedPlots.push(
      { x0: 26, z0: 31, x1: 40, z1: 34, kind: 'industrial_yard' },
      { x0: 26, z0: 65, x1: 40, z1: 68, kind: 'industrial_yard' },
      { x0: 49, z0: 16, x1: 61, z1: 25, kind: 'industrial_yard' },
      { x0: 49, z0: 32, x1: 61, z1: 35, kind: 'industrial_yard' },
      { x0: 49, z0: 65, x1: 61, z1: 67, kind: 'industrial_yard' },
      { x0: 68, z0: 16, x1: 77, z1: 25, kind: 'industrial_yard' },
      { x0: 68, z0: 80, x1: 77, z1: 88, kind: 'industrial_yard' },
      { x0: 120, z0: 16, x1: 125, z1: 25, kind: 'industrial_yard' },
      { x0: 120, z0: 32, x1: 125, z1: 38, kind: 'industrial_yard' },
      { x0: 120, z0: 65, x1: 125, z1: 73, kind: 'industrial_yard' },
      { x0: 120, z0: 80, x1: 125, z1: 88, kind: 'industrial_yard' }
    );
  } else if (theme === 'space_station') {
    // 10. ESTAÇÃO ORBITAL COSMOS (SETOR FINAL — PLANETA DRONEX)
    // Organic continuous orbital station architecture:
    // - Concentric Central Core Hub at (92, 52) linking Totems I (64,44), II (92,72), III (120,44)
    // - Battle Arena preserved at real gameplay bounds X:132..168, Z:36..68 framed as an orbital ring platform
    // - Bomber-One Arrival Dock preserved at X:4..28, Z:44..64; Secret Vault at (30,88) clear of all modules
    // - Sweeping outer perimeter deck rings + radial bridges connecting all 9 bespoke orbital modules
    for (const [x0, z0, x1, z1, main] of [
      [18, 25, 176, 30, false],
      [56, 42, 128, 46, false],
      [20, 49, 131, 55, true],
      [20, 68, 176, 73, false],
      [18, 95, 168, 98, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    for (const [x0, x1, z0, z1, main] of [
      [22, 27, 8, 96, false],
      [44, 48, 8, 73, false],
      [60, 66, 24, 74, false],
      [80, 86, 6, 30, false],
      [88, 96, 26, 98, true],
      [118, 126, 10, 96, false],
      [152, 158, 8, 96, false],
      [171, 176, 22, 82, false],
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    // Diagonal-feeling stepped orbital bypass pads framing the Core Hub & East Arena ring
    addCorridorRect(74, 83, 35, 41, 'EW', false);
    addCorridorRect(101, 110, 35, 41, 'EW', false);
    addCorridorRect(74, 83, 62, 67, 'EW', false);
    addCorridorRect(101, 110, 62, 67, 'EW', false);

    // Central Station Core Plaza & Monumental 3-Tier Concentric Fusion Hub at (92, 52)
    plazas.push({ x0: 82, z0: 44, x1: 102, z1: 60, cx: 92, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 82, 44, 102, 60);
    tryPlaceLandmark({
      kind: 'space_core_hub',
      x: 92,
      z: 52,
      rotY: 0,
      scale: 1,
      tintIndex: 0,
      solidRadiusX: 1,
      solidRadiusZ: 1,
    });

    // Sleek Pressurized Orbital Bulkheads (short curved-bay wing dividers — zero cramped box rooms!)
    const spaceBulkheads: Array<[number, number, number, number, 'EW' | 'NS']> = [
      // West Arrival Dock blast collars separating flight bay from Inner Orbital Ring
      [34, 34, 34, 46, 'NS'], [34, 58, 34, 66, 'NS'],
      // Flanking wing ribs cradling the Concentric Core Hub
      [52, 34, 72, 34, 'EW'], [104, 34, 116, 34, 'EW'],
      [52, 66, 72, 66, 'EW'], [104, 66, 116, 66, 'EW'],
      // East Orbital Ring collar flanking the Arena Gate approach (clear of arena keep-clear 128..171)
      [127, 34, 127, 46, 'NS'], [127, 58, 127, 66, 'NS'],
    ];
    for (const [x0, z0, x1, z1, axis] of spaceBulkheads) {
      addPartitionWall(x0, z0, x1, z1, axis, 'space_bulkhead', true);
    }

    // 9 Bespoke Orbital Station Modules (Observatório, Depósito N, Torre Controle, Usina, Hangar Mechas,
    // Biodomo, Laboratório, Centro de Operações, Depósito S — clearing Totems, roads, Secret Vault & Arena)
    const spaceModules: Array<[number, number, number, number, BuildingFootprintSpec['facing'], NonNullable<BuildingFootprintSpec['biomeRole']>, number, number, boolean]> = [
      // North Orbital Arc
      [20, 12, 42, 23, 'S', 'space_observatory', 0, 1.22, true],
      [50, 6, 74, 22, 'S', 'space_cargo', 0, 1.08, true],
      [94, 6, 114, 22, 'S', 'space_control', 2, 1.42, true],
      [128, 6, 150, 22, 'S', 'space_power', 0, 1.28, true],
      [160, 6, 178, 24, 'S', 'space_hangar', 1, 1.36, true],
      // South Orbital Arc (Biodome shifted cleanly East of Secret Vault at 30,88)
      [39, 75, 58, 93, 'N', 'space_biodome', 2, 1.15, true],
      [64, 75, 84, 93, 'N', 'space_lab', 0, 1.22, true],
      [100, 75, 120, 93, 'N', 'space_ops', 1, 1.2, true],
      [128, 75, 152, 93, 'N', 'space_cargo', 1, 1.08, true],
    ];
    for (let i = 0; i < spaceModules.length; i++) {
      const [x0, z0, x1, z1, f, role, v, hScale, isTall] = spaceModules[i];
      tryPlaceBuilding(x0, z0, x1, z1, f, role, v, hScale, isTall, i);
    }

    // Docked Orbital Star-Fighters & Munitions Shuttles (sleek winged ships, NOT wheeled sedans!)
    for (const [vx, vz, ry, sx, sz] of [
      [29, 36, 0, 1, 0], [29, 64, 0, 1, 0],
      [56, 52, Math.PI, 1, 0], [122, 52, Math.PI, 1, 0],
      [92, 33, Math.PI / 2, 0, 1], [92, 82, -Math.PI / 2, 0, 1],
      [158, 30, Math.PI * 0.75, 1, 0], [158, 72, -Math.PI * 0.75, 1, 0],
    ] as Array<[number, number, number, number, number]>) {
      if (!isRectMasked(gameplayKeepClearMask, cols, rows, vx - sx, vz - sz, vx + sx, vz + sz)) {
        vehicles.push({ x: vx, z: vz, rotY: ry, variant: (vx + vz) % 2, tintIndex: (vx + vz) % 4, solid: true, spanX: sx, spanZ: sz });
        registerSolidRect(vx - sx, vz - sz, vx + sx, vz + sz);
      }
    }

    // Sleek Orbital Ring Arch Gates framing radial hub bridges & Arena ring approaches
    // variant 0 = titanium orbital arch gate, variant 1 = cyan/violet collar ring
    overheadArches.push(
      { x: 34, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false },
      { x: 58, z: 52, rotY: Math.PI / 2, variant: 1, tintIndex: 0, solid: false },
      { x: 125, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false },
      { x: 92, z: 36, rotY: 0, variant: 1, tintIndex: 1, solid: false },
      { x: 92, z: 64, rotY: 0, variant: 1, tintIndex: 1, solid: false }
    );

    organizedPlots.push(
      { x0: 46, z0: 36, x1: 58, z1: 47, kind: 'industrial_yard' },
      { x0: 102, z0: 59, x1: 116, z1: 65, kind: 'industrial_yard' },
      { x0: 70, z0: 58, x1: 82, z1: 65, kind: 'industrial_yard' },
      { x0: 70, z0: 35, x1: 82, z1: 41, kind: 'industrial_yard' }
    );
  } else if (theme === 'haunted_graveyard') {
    // 8. SETOR 08 — CRIPTA ASSOMBRADA (PLANETA ESPECTRO)
    // Blueprint-aligned cobblestone avenues, central Angel/Reaper Spectral Plaza, 3 mausoleums,
    // gothic stone perimeter walls, wrought-iron burial plots, aligned tombstones, gargoyles,
    // violet spectral lanterns, ground mist wisps, and ornate cathedral gate arches.

    // Horizontal cobblestone avenues (Z: 10–13, 22–25, 35–38, 50–54 main, 67–70, 84–87, 94–97)
    for (const [x0, z0, x1, z1, main] of [
      [18, 10, 168, 13, false],
      [43, 22, 129, 25, false], // Braseiro II (84, 22)
      [18, 35, 129, 38, false],
      [20, 50, 131, 54, true],  // Main ceremonial axis: Nave -> Praca (84,52) -> Arena Gate
      [18, 67, 129, 70, false], // Braseiro III (112, 68)
      [43, 84, 129, 87, false], // Below Braseiro I (58, 78)
      [18, 94, 170, 97, false],
      [127, 30, 175, 33, false], // Arena North bypass & Mausoleu Leste approach
      [127, 71, 175, 74, false], // Arena South bypass
      [158, 86, 170, 90, false], // Clean approach to Cripta Dourada Esquecida door (170, 88)
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'EW', main);
    }
    // Vertical cobblestone avenues (X: 25–27, 56–59, 82–86 main, 110–113, 127–130, 139–142, 158–161, 171–174)
    for (const [x0, x1, z0, z1, main] of [
      [25, 27, 8, 97, false],   // West flank (clear of ship hull X <= 24)
      [56, 59, 10, 97, false],  // Through Braseiro I (58, 78)
      [82, 86, 6, 98, true],    // Main North-South Cathedral Axis
      [110, 113, 10, 97, false], // Through Braseiro III (112, 68)
      [127, 130, 10, 97, false], // Arena West bypass
      [139, 142, 71, 97, false], // South-East lane (blueprint X=140)
      [158, 161, 10, 33, false], // North-East lane (blueprint X=160)
      [158, 161, 71, 97, false], // South-East lane to Secret Crypt
      [171, 174, 22, 82, false], // Far East bypass connecting east bonus pickups
    ] as Array<[number, number, number, number, boolean]>) {
      addCorridorRect(x0, x1, z0, z1, 'NS', main);
    }

    plazas.push({ x0: 78, z0: 46, x1: 90, z1: 58, cx: 84, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 77, 45, 91, 59);

    // Angel/Reaper Spectral Pool centerpiece at (84, 52) — small solid dais keeps all N/S/E/W approaches wide open
    tryPlaceLandmark({
      kind: 'graveyard_hub_statue',
      x: 84,
      z: 52,
      rotY: 0,
      scale: 1.0,
      tintIndex: 0,
      solidRadiusX: 1,
      solidRadiusZ: 1,
    });

    // Gargoyle guardian statues placed BEFORE walls & fences so wall corner positions never skip them!
    for (const [gx, gz, ry] of [
      [76, 44, 0], [92, 44, 0],          // Iconic NW & NE upper plaza corners facing South
      [34, 48, 0], [34, 56, Math.PI],    // West cemetery gate flanks
      [120, 48, 0], [120, 56, Math.PI],  // East cemetery gate flanks
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'gargoyle_statue',
        x: gx,
        z: gz,
        rotY: ry,
        scale: 1.08,
        tintIndex: 0,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
    }

    // Violet spectral iron-post lanterns framing perimeter gates, mausoleums & plaza corners
    for (const [lx, lz] of [
      [29, 14], [54, 14], [77, 14], [91, 14], [114, 14], [131, 14], [156, 14],
      [29, 93], [54, 93], [77, 93], [91, 93], [114, 93], [131, 93], [156, 93],
      [29, 32], [41, 32], [29, 72], [41, 72],
      [132, 29], [146, 29],
      [73, 47], [95, 47], [73, 57], [95, 57],
      [164, 83],
    ] as Array<[number, number]>) {
      tryPlaceLandmark({
        kind: 'spectral_lantern',
        x: lx,
        z: lz,
        rotY: 0,
        scale: 1.0,
        tintIndex: 0,
        solidRadiusX: 0,
        solidRadiusZ: 0,
      });
    }

    // Subtle spectral mist ground decals framing cemetery borders, dead woods & crypt approaches
    for (const [mx, mz, sc] of [
      [34, 15, 2.3], [68, 15, 2.1], [100, 15, 2.1], [148, 15, 2.5],
      [34, 91, 2.3], [68, 91, 2.1], [100, 91, 2.1], [150, 91, 2.3],
      [48, 43, 2.0], [48, 61, 2.0], [102, 43, 2.0], [102, 61, 2.0],
      [164, 92, 2.1], [164, 83, 1.9], [166, 24, 2.0],
      [20, 26, 2.1], [20, 78, 2.1], [136, 30, 1.8],
    ] as Array<[number, number, number]>) {
      tryPlaceLandmark({
        kind: 'spectral_mist',
        x: mx,
        z: mz,
        rotY: ((mx * 7 + mz * 3) % 628) / 100,
        scale: sc,
        tintIndex: (mx + mz) % 2,
        solidRadiusX: -1,
        solidRadiusZ: -1,
      });
    }

    // 3 Secondary Gothic Mausoleums (distinct 3D silhouettes via variant 0/1/2):
    //   Mausoleu Norte (NW), Mausoleu Sul (SW), Mausoleu Leste (NE above Arena)
    tryPlaceBuilding(29, 17, 41, 27, 'S', 'gothic_mausoleum', 0, 1.15, false, 0);
    tryPlaceBuilding(29, 77, 41, 87, 'N', 'gothic_mausoleum', 1, 1.15, false, 1);
    tryPlaceBuilding(133, 16, 145, 26, 'S', 'gothic_mausoleum', 0, 1.18, false, 2);

    // Gothic stone perimeter boundary walls (`graveyard_stone`) with wide gates & bonus openings
    const addStoneWall = (x0: number, z0: number, x1: number, z1: number, axis: 'EW' | 'NS') => {
      if (isRectMasked(gameplayKeepClearMask, cols, rows, x0, z0, x1, z1)) return;
      partitionWalls.push({ x0, z0, x1, z1, axis, style: 'graveyard_stone' });
      registerSolidRect(x0, z0, x1, z1);
    };
    // North perimeter stone wall (clear of bonuses [18,8], [90,6], [124,10] and North Cathedral Gate X=78..88)
    addStoneWall(30, 8, 53, 8, 'EW');
    addStoneWall(62, 8, 77, 8, 'EW');
    addStoneWall(95, 8, 108, 8, 'EW');
    addStoneWall(133, 8, 155, 8, 'EW');
    addStoneWall(164, 8, 175, 8, 'EW');
    // South perimeter stone wall (clear of bonuses [18,96], [90,98], [124,94] and South Cathedral Gate X=78..88)
    addStoneWall(30, 99, 53, 99, 'EW');
    addStoneWall(62, 99, 77, 99, 'EW');
    addStoneWall(95, 99, 108, 99, 'EW');
    addStoneWall(132, 99, 137, 99, 'EW');
    addStoneWall(145, 99, 156, 99, 'EW');
    // Outer West & Far-East flanking stone segments
    addStoneWall(10, 16, 10, 34, 'NS');
    addStoneWall(10, 68, 10, 88, 'NS');
    addStoneWall(177, 12, 177, 23, 'NS');
    addStoneWall(177, 36, 177, 46, 'NS');
    addStoneWall(177, 58, 177, 68, 'NS');

    // Old Gothic Burial Plots enclosed by wrought-iron railings, stone corner piers & organic grave clusters
    const gravePlots: Array<[number, number, number, number]> = [
      [29, 39, 53, 47],   // NW inner beside West gate
      [29, 57, 53, 65],   // SW inner beside West gate
      [62, 15, 79, 21],   // North-Center West
      [89, 15, 107, 21],  // North-Center East
      [62, 27, 79, 33],   // Mid-North West
      [89, 27, 107, 33],  // Mid-North East
      [64, 72, 79, 82],   // Mid-South West (clear of Braseiro I)
      [89, 72, 107, 82],  // Mid-South East
      [44, 72, 52, 82],   // Beside Braseiro I (clear of 58,78)
      [115, 40, 125, 47], // East-Center North
      [116, 57, 125, 63], // East-Center South (clear of Braseiro III & gate)
      [115, 73, 125, 82], // South-East beside Braseiro III (clear of 112,68)
      [148, 16, 156, 26], // East beside Mausoleu Leste
      [145, 78, 156, 89], // South-East crypt approach plot
    ];

    // Deterministic unsigned plot RNG for organic cemetery burial spacing & weathered lean
    const makeGraveRng = (seed: number) => {
      let s = (seed * 747796405 + 2891336453) >>> 0;
      return () => {
        s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
        s = (s ^ (s >>> 13)) >>> 0;
        return s / 4294967296;
      };
    };

    for (let pi = 0; pi < gravePlots.length; pi++) {
      const [x0, z0, x1, z1] = gravePlots[pi];
      if (isRectMasked(gameplayKeepClearMask, cols, rows, x0, z0, x1, z1)) continue;
      organizedPlots.push({ x0: x0 + 1, z0: z0 + 1, x1: x1 - 1, z1: z1 - 1, kind: 'cemetery_rows' });

      const w = x1 - x0;
      const d = z1 - z0;
      const segLenEW = Math.max(2.6, w * 0.34);
      fences.push(
        { x: x0 + segLenEW * 0.5 + 0.4, z: z0, length: segLenEW, axis: 'EW', kind: 'wrought_iron' },
        { x: x1 - segLenEW * 0.5 - 0.4, z: z0, length: segLenEW, axis: 'EW', kind: 'wrought_iron' },
        { x: x0 + segLenEW * 0.5 + 0.4, z: z1, length: segLenEW, axis: 'EW', kind: 'wrought_iron' },
        { x: x1 - segLenEW * 0.5 - 0.4, z: z1, length: segLenEW, axis: 'EW', kind: 'wrought_iron' }
      );
      if (d >= 6) {
        const segLenNS = Math.max(2.0, d * 0.30);
        fences.push(
          { x: x0, z: z0 + segLenNS * 0.5 + 0.45, length: segLenNS, axis: 'NS', kind: 'wrought_iron' },
          { x: x0, z: z1 - segLenNS * 0.5 - 0.45, length: segLenNS, axis: 'NS', kind: 'wrought_iron' },
          { x: x1, z: z0 + segLenNS * 0.5 + 0.45, length: segLenNS, axis: 'NS', kind: 'wrought_iron' },
          { x: x1, z: z1 - segLenNS * 0.5 - 0.45, length: segLenNS, axis: 'NS', kind: 'wrought_iron' }
        );
      }

      // Solid gothic corner stone piers
      for (const px of [x0, x1]) {
        for (const pz of [z0, z1]) {
          if (!isRectMasked(gameplayKeepClearMask, cols, rows, px, pz, px, pz)) {
            themedProps.push({ x: px, z: pz, rotY: 0, variant: 98, tintIndex: (px + pz) % 3, solid: true });
            registerSolidRect(px, pz, px, pz);
          }
        }
      }

      // Clustered irregular weathered headstones, Celtic crosses, broken steles & stone tombs (variants 50..55)
      const grng = makeGraveRng(1800 + pi * 97);
      const placedGraves: Array<{ gx: number; gz: number }> = [];
      for (let gz = z0 + 2; gz <= z1 - 2; gz += 2) {
        for (let gx = x0 + 2; gx <= x1 - 2; gx += 3) {
          if (grng() < 0.18) continue;
          const cx = Math.round(gx + (grng() - 0.5) * 0.75);
          const cz = Math.round(gz + (grng() - 0.5) * 0.45);
          if (cx <= x0 + 1 || cx >= x1 - 1 || cz <= z0 + 1 || cz >= z1 - 1) continue;
          if (isRectMasked(gameplayKeepClearMask, cols, rows, cx, cz, cx, cz)) continue;
          if (placedGraves.some((p) => Math.hypot(p.gx - cx, p.gz - cz) < 2.15)) continue;

          placedGraves.push({ gx: cx, gz: cz });
          const variant = 50 + Math.floor(grng() * 6); // 50..55: 6 distinct gothic grave archetypes
          const baseFacing = cz < 52 ? 0 : Math.PI * 0.04;
          const rotY = baseFacing + (grng() - 0.5) * 0.34;
          themedProps.push({
            x: cx,
            z: cz,
            rotY,
            variant,
            tintIndex: Math.floor(grng() * 4),
            solid: true,
          });
          registerSolidRect(cx, cz, cx, cz);
        }
      }
    }

    // Ornate Gothic Cathedral & Iron Cemetery Gate Archways: West, East, North & South
    for (const ax of [34, 118]) {
      overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: 0, tintIndex: 0, solid: false });
      registerSolidRect(ax, 49, ax, 49);
      registerSolidRect(ax, 55, ax, 55);
    }
    for (const gz of [10, 97]) {
      overheadArches.push({ x: 84, z: gz, rotY: 0, variant: 1, tintIndex: 0, solid: false });
      registerSolidRect(81, gz, 81, gz);
      registerSolidRect(87, gz, 87, gz);
    }
  } else if (theme === 'cyberpunk') {
    // 9. METRÓPOLE NEON (PLANETA CYBER-CORE) — EXACT BLUEPRINT LAYOUT
    // Distinct neon district buildings connected by elevated glowing cyan glass skywalks,
    // Cruzamento Central (92, 52), Totens Neon I (76,36) -> II (96,78) -> III (112,36),
    // cherry blossom sakura courtyards, neon torii arches, streetlamps & parked cyber cars.

    const ewAvenues: Array<{ z0: number; z1: number; xStart: number; xEnd: number; main: boolean }> = [
      { z0: 22, z1: 28, xStart: 16, xEnd: 176, main: false }, // Upper Neon Boulevard
      { z0: 49, z1: 55, xStart: 20, xEnd: 131, main: true },  // Main Ceremonial Avenue: Nave -> Cruzamento (92,52) -> Arena
      { z0: 63, z1: 69, xStart: 24, xEnd: 131, main: false }, // Lower Cross-Avenue
      { z0: 91, z1: 96, xStart: 16, xEnd: 176, main: false }, // South Perimeter Boulevard
      { z0: 14, z1: 18, xStart: 155, xEnd: 170, main: false }, // West approach to Secret Server Vault (174, 16)
    ];
    const nsAvenues: Array<{ x0: number; x1: number; zStart: number; zEnd: number; main: boolean }> = [
      { x0: 25, x1: 32, zStart: 20, zEnd: 96, main: false },  // West Avenue (clear of ship hull X <= 24)
      { x0: 60, x1: 65, zStart: 6, zEnd: 96, main: false },   // West-Central Avenue
      { x0: 88, x1: 97, zStart: 6, zEnd: 98, main: true },    // Grand Central NS Axis (Cruzamento 92,52 & Totem II 96,78)
      { x0: 122, x1: 130, zStart: 6, zEnd: 98, main: false }, // East-Central Avenue (bonus 124,10 & 124,94)
      { x0: 153, x1: 157, zStart: 6, zEnd: 96, main: false }, // Far-East Avenue
      { x0: 171, x1: 176, zStart: 22, zEnd: 82, main: false }, // East edge bypass (secret server & east bonuses)
      // Connect Totem I, Totem III & Secret Server Vault directly into the neon avenue grid
      { x0: 74, x1: 78, zStart: 26, zEnd: 51, main: false },
      { x0: 110, x1: 114, zStart: 26, zEnd: 51, main: false },
      { x0: 167, x1: 170, zStart: 17, zEnd: 24, main: false },
    ];
    for (const c of ewAvenues) addCorridorRect(c.xStart, c.xEnd, c.z0, c.z1, 'EW', c.main);
    for (const c of nsAvenues) addCorridorRect(c.x0, c.x1, c.zStart, c.zEnd, 'NS', c.main);

    // ID 10 — Cruzamento Central at (92, 52)
    plazas.push({ x0: 85, z0: 46, x1: 99, z1: 58, cx: 92, cz: 52, kind: 'central_hub' });
    markMaskRect(keepClearMask, cols, rows, 84, 45, 100, 59);

    // Crosswalks framing the main intersections
    const ewInterLines = [25, 52, 66, 93.5];
    const nsInterLines = [28.5, 62.5, 92.5, 126, 155];
    for (const iz of ewInterLines) {
      for (const ix of nsInterLines) {
        if (ix < 30 && Math.abs(iz - 52) < 9) continue;
        if (ix > 130 && iz >= 34 && iz <= 70) continue;
        const hw = ix === 92.5 ? 3.2 : 2.2;
        const hd = iz === 52 ? 2.8 : 2.2;
        crosswalks.push(
          { x: ix - hw - 0.9, z: iz, width: 1.3, depth: hd * 2 - 0.4, axis: 'EW' },
          { x: ix + hw + 0.9, z: iz, width: 1.3, depth: hd * 2 - 0.4, axis: 'EW' },
          { x: ix, z: iz - hd - 0.9, width: hw * 2 - 0.4, depth: 1.3, axis: 'NS' },
          { x: ix, z: iz + hd + 0.9, width: hw * 2 - 0.4, depth: 1.3, axis: 'NS' }
        );
      }
    }

    // Elevated Glowing Cyan Skywalk Bridges connecting district rooftops (non-solid overhead!)
    for (const [sx, sz, rotY, sc] of [
      [34, 13, 0, 4.6],         // NW Residencial <-> Comunicacoes
      [62.5, 13, 0, 6.2],       // Comunicacoes <-> Comercial Norte
      [92.5, 13, 0, 12.2],      // Comercial Norte <-> Central de Energia
      [126, 13, 0, 12.4],       // Central de Energia <-> Residencial NE
      [154, 13, 0, 5.2],        // Residencial NE <-> Laboratorio Cibernetico
      [47, 26, Math.PI / 2, 10.0], // Comunicacoes <-> Torre de Controle
      [34, 80, 0, 4.8],         // SW Approach <-> Residencial SW
      [62.5, 80, 0, 6.8],       // Residencial SW <-> Comercial Sul
      [133, 80, 0, 5.8],        // Vigilancia <-> Residencial SE
      [157.5, 80, 0, 4.8],      // Residencial SE <-> Garagem de Mechas
    ] as Array<[number, number, number, number]>) {
      tryPlaceLandmark({
        kind: 'cyber_skywalk',
        x: sx,
        z: sz,
        rotY,
        scale: sc,
        tintIndex: 0,
        solidRadiusX: -1,
        solidRadiusZ: -1,
      });
    }

    // Helper for raised sidewalk pads around each blueprint district block
    const placeDistrictBlock = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      facing: BuildingFootprintSpec['facing'],
      role: BuildingFootprintSpec['biomeRole'],
      variant = 0,
      heightScale = 1.2,
      isSkyline = false,
      tintIndex = 0
    ) => {
      if (!isRectMasked(gameplayKeepClearMask, cols, rows, x0 - 1, z0 - 1, x1 + 1, z1 + 1)) {
        districtPads.push({
          x0: x0 - 1,
          z0: z0 - 1,
          x1: x1 + 1,
          z1: z1 + 1,
          cx: (x0 + x1) * 0.5,
          cz: (z0 + z1) * 0.5,
          w: x1 - x0 + 2.6,
          d: z1 - z0 + 2.6,
          kind: 'sidewalk',
        });
      }
      tryPlaceBuilding(x0, z0, x1, z1, facing, role, variant, heightScale, isSkyline, tintIndex);
    };

    // ID 9 — Edificios Residenciais (NW split to keep bonus [18,8] open)
    placeDistrictBlock(6, 6, 14, 18, 'S', 'cyber_tower', 0, 1.35, true, 0);
    placeDistrictBlock(22, 6, 32, 18, 'S', 'cyber_tower', 1, 1.28, true, 1);
    // ID 2 — Centro de Comunicacoes (36–58, 6–20)
    placeDistrictBlock(36, 6, 58, 20, 'S', 'cyber_comms', 0, 1.4, true, 2);
    // ID 8 — Distrito Comercial Norte (66–85, 6–20, clear of bonus [90,6])
    placeDistrictBlock(66, 6, 85, 20, 'S', 'cyber_commercial', 0, 1.32, true, 3);
    // ID 5 — Central de Energia (100–120, 6–20, clear of bonus [124,10])
    placeDistrictBlock(100, 6, 120, 20, 'S', 'cyber_power', 0, 1.45, true, 0);
    // ID 9 — Edificio Residencial NE (134–152, 6–20)
    placeDistrictBlock(134, 6, 152, 20, 'S', 'cyber_tower', 2, 1.38, true, 1);
    // ID 7 — Laboratorio Cibernetico (156–165, 6–20, clear of Secret Server door margin!)
    placeDistrictBlock(156, 6, 165, 20, 'S', 'cyber_lab', 0, 1.42, true, 3);

    // ID 3 — Torre de Controle (36–58, 31–46, clear of Main Boulevard Z=49..55)
    placeDistrictBlock(36, 31, 58, 46, 'S', 'cyber_control', 0, 1.5, false, 0);

    // ID 9 — Edificio Residencial SW (36–58, 72–88)
    placeDistrictBlock(36, 72, 58, 88, 'N', 'cyber_tower', 3, 1.25, false, 2);
    // ID 8 — Distrito Comercial Sul (66–86, 72–88, clear of Totem II at 96,78)
    placeDistrictBlock(66, 72, 86, 88, 'N', 'cyber_commercial', 1, 1.22, false, 3);
    // ID 4 — Centro de Vigilancia (112–129, 73–88, clear of Arena & bonus [124,94])
    placeDistrictBlock(112, 73, 129, 88, 'N', 'cyber_security', 0, 1.35, false, 0);
    // ID 9 — Edificio Residencial SE (136–152, 73–88)
    placeDistrictBlock(136, 73, 152, 88, 'N', 'cyber_tower', 1, 1.28, false, 1);
    // ID 6 — Garagem de Mechas (160–170, 74–88, clear of bonus [175,76])
    placeDistrictBlock(160, 74, 170, 88, 'N', 'cyber_garage', 0, 1.24, false, 2);

    // Traffic signals placed AFTER district buildings so corners never block building placement!
    for (const iz of ewInterLines) {
      if (iz !== 25 && iz !== 52 && iz !== 66) continue;
      for (const ix of nsInterLines) {
        if (ix < 30 && Math.abs(iz - 52) < 9) continue;
        if (ix > 130 && iz >= 34 && iz <= 70) continue;
        const hw = ix === 92.5 ? 3.2 : 2.2;
        const hd = iz === 52 ? 2.8 : 2.2;
        for (const [cx, cz, ry] of [
          [ix - hw - 1.2, iz - hd - 1.2, 0],
          [ix + hw + 1.2, iz + hd + 1.2, Math.PI],
        ] as Array<[number, number, number]>) {
          const gx = Math.round(cx);
          const gz = Math.round(cz);
          if (!isRectMasked(gameplayKeepClearMask, cols, rows, gx, gz, gx, gz) && !isRectMasked(solidLayoutMask, cols, rows, gx, gz, gx, gz)) {
            signals.push({ x: gx, z: gz, rotY: ry, variant: Math.round(ix + iz) % 2, tintIndex: 0, solid: true });
            registerSolidRect(gx, gz, gx, gz);
          }
        }
      }
    }

    // Lush Sakura Pocket Parks flanking Totens Neon I (76,36), III (112,36), Nave borders & South perimeter
    organizedPlots.push(
      { x0: 66, z0: 30, x1: 86, z1: 47, kind: 'park_plaza' },   // Courtyard around Totem I (76, 36)
      { x0: 100, z0: 30, x1: 120, z1: 47, kind: 'park_plaza' }, // Courtyard around Totem III (112, 36)
      { x0: 66, z0: 57, x1: 86, z1: 62, kind: 'park_plaza' },   // South-West Hub Sakuras
      { x0: 100, z0: 57, x1: 120, z1: 62, kind: 'park_plaza' }, // South-East Hub Sakuras
      { x0: 6, z0: 21, x1: 22, z1: 40, kind: 'park_plaza' },    // West-North Cherry Grove
      { x0: 6, z0: 68, x1: 24, z1: 89, kind: 'park_plaza' },    // West-South Cherry Grove
      { x0: 176, z0: 34, x1: 182, z1: 68, kind: 'park_plaza' }, // East border sakura strip
      { x0: 99, z0: 72, x1: 109, z1: 88, kind: 'park_plaza' }   // Plaza right beside Totem II (96, 78)
    );

    // Streetlamps & sakura curb planters lining the avenues
    const ewLampLines = [
      { z: 21, rotY: 0, x0: 22, x1: 168 },
      { z: 48, rotY: 0, x0: 28, x1: 120 },
      { z: 56, rotY: Math.PI, x0: 28, x1: 120 },
      { z: 70, rotY: 0, x0: 28, x1: 120 },
      { z: 90, rotY: 0, x0: 22, x1: 168 },
    ];
    for (const line of ewLampLines) {
      for (let x = line.x0; x <= line.x1; x += 8) {
        if (nsInterLines.some((ix) => Math.abs(x - ix) <= 4.2)) continue;
        if (isRectMasked(gameplayKeepClearMask, cols, rows, x, line.z, x, line.z)) continue;
        if (isRectMasked(solidLayoutMask, cols, rows, x, line.z, x, line.z)) continue;
        const isLight = Math.round((x - line.x0) / 8) % 2 === 0;
        if (isLight) {
          curbLights.push({ x, z: line.z, rotY: line.rotY, variant: 0, tintIndex: (x + line.z) % 3, solid: true });
          registerSolidRect(x, line.z, x, line.z);
        } else if (!isRectMasked(solidLayoutMask, cols, rows, x - 1, line.z - 1, x + 1, line.z + 1)) {
          avenueTrees.push({ x, z: line.z, rotY: rng() * Math.PI * 2, variant: 0, tintIndex: x % 3, solid: true });
          registerSolidRect(x, line.z, x, line.z);
        }
      }
    }

    // Parked Cyber Sedans & Hover-Vans cleanly tucked along wide boulevard curbs
    const carBays: Array<[number, number, number]> = [
      [40, 50, 0], [54, 54, Math.PI], [72, 50, 0], [108, 54, Math.PI], [120, 50, 0],
      [44, 24, 0], [74, 27, Math.PI], [106, 24, 0], [140, 27, Math.PI],
      [46, 65, 0], [76, 68, Math.PI], [142, 65, 0], [46, 93, 0], [106, 95, Math.PI],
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

    // Neon Torii Boulevard Arches flanking main ceremonial approach & Cruzamento Central
    for (const ax of [32, 62, 121]) {
      if (
        !isRectMasked(gameplayKeepClearMask, cols, rows, ax - 1, 48, ax + 1, 49) &&
        !isRectMasked(gameplayKeepClearMask, cols, rows, ax - 1, 55, ax + 1, 56) &&
        !isRectMasked(solidLayoutMask, cols, rows, ax, 49, ax, 49) &&
        !isRectMasked(solidLayoutMask, cols, rows, ax, 55, ax, 55)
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
  } else {
    // 10. URBAN CITY GRID: `candy_park` (DAYLIGHT CANDY CITY, NO LIGHTS!)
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
      // Connect Golden Candy Vault approach cleanly to south wafer avenue
      { x0: 28, x1: 32, zStart: 78, zEnd: 91, main: false },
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

    if (theme === 'candy_park') {
      // ID 4 — Giant Frosted Birthday Cake Hub Monument at (84, 52) inside the wide (78-90, 46-58) central plaza
      tryPlaceLandmark({
        kind: 'candy_cake_hub',
        x: 84,
        z: 52,
        rotY: 0,
        scale: 1.08,
        tintIndex: 0,
        solidRadiusX: 1,
        solidRadiusZ: 1,
      });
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

    // Blueprint Setor 03 Parque Açúcar: exact open Garden/Park blocks (ID 9) vs Building blocks (ID 8)
    const candyGardenKey = new Set<string>([
      '0,0', '0,1', '0,2', '0,6', '0,7',
      '2,0', '6,0',
      '2,1', '6,1',
      '1,2', '3,2', '5,2', '6,2',
      '2,3', '4,3',
      '2,4', '5,4',
      '1,5', '3,5', '4,5',
      '2,6', '6,6',
      '2,7', '6,7',
    ]);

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

        // Subdivide city blocks cleanly: in `candy_park`, build spacious hero confectioneries & asymmetric pairs so buildings read clearly instead of cramped micro-boxes; `cyberpunk` keeps dense high-rise grids.
        const innerX0 = cb.x0 + 1;
        const innerX1 = cb.x1 - 1;
        const innerZ0 = rb.z0 + 1;
        const innerZ1 = rb.z1 - 1;
        const innerW = innerX1 - innerX0 + 1;
        const slotsInBlock: Array<[number, number, number, number]> = [];
        if (theme === 'candy_park') {
          if (innerW >= 18) {
            if ((ci + ri) % 2 === 0) {
              // Single monumental bakery/cupcake mansion + open sweet garden flanks
              slotsInBlock.push([innerX0 + 3, innerZ0, innerX1 - 3, innerZ1]);
              organizedPlots.push(
                { x0: innerX0, z0: innerZ0, x1: innerX0 + 1, z1: innerZ1, kind: 'park_plaza' },
                { x0: innerX1 - 1, z0: innerZ0, x1: innerX1, z1: innerZ1, kind: 'park_plaza' }
              );
            } else {
              // Asymmetric confectionery hall + side patisserie shop
              slotsInBlock.push([innerX0, innerZ0, innerX0 + 10, innerZ1]);
              slotsInBlock.push([innerX0 + 14, innerZ0, innerX1, innerZ1]);
            }
          } else if (innerW >= 12) {
            if ((ci + ri) % 3 === 0) {
              // Spacious single themed cottage/bakery
              slotsInBlock.push([innerX0 + 1, innerZ0, innerX1 - 1, innerZ1]);
            } else {
              const midGap = innerX0 + Math.floor(innerW / 2);
              slotsInBlock.push([innerX0, innerZ0, midGap - 2, innerZ1]);
              slotsInBlock.push([midGap + 1, innerZ0, innerX1, innerZ1]);
            }
          } else {
            slotsInBlock.push([innerX0, innerZ0, innerX1, innerZ1]);
          }
        } else if (innerW >= 18) {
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

        const isParkBlock =
          theme === 'candy_park'
            ? candyGardenKey.has(`${ci},${ri}`)
            : !rb.isSkyline && (ci + ri) % 5 === 2;
        if (isParkBlock) {
          organizedPlots.push({ x0: innerX0, z0: innerZ0, x1: innerX1, z1: innerZ1, kind: 'park_plaza' });
          continue;
        }

        for (let si = 0; si < slotsInBlock.length; si++) {
          const [bx0, bz0, bx1, bz1] = slotsInBlock[si];
          const facing: BuildingFootprintSpec['facing'] =
            ci === 5 ? 'W' : ri === 0 || ri === 3 || ri === 5 || ri === 7 ? 'S' : rng() < 0.72 ? 'S' : 'N';
          const role =
            theme === 'candy_park' ? candyRoles[(ci * 3 + ri + si * 2) % candyRoles.length] : 'cyber_tower';
          const placed = tryPlaceBuilding(
            bx0,
            bz0,
            bx1,
            bz1,
            facing,
            role,
            (ci + ri + si) % 4,
            rb.isSkyline ? 1.45 + rng() * 0.5 : 0.92 + rng() * 0.34,
            rb.isSkyline,
            Math.floor(rng() * 4)
          );
          if (!placed) {
            organizedPlots.push({ x0: bx0, z0: bz0, x1: bx1, z1: bz1, kind: 'park_plaza' });
          }
        }
      }
    }

    if (theme === 'candy_park') {
      // Outer East & Northwest perimeter sweet park gardens so borders feel organic and lush
      organizedPlots.push(
        { x0: 176, z0: 6, x1: 182, z1: 30, kind: 'park_plaza' },
        { x0: 176, z0: 74, x1: 182, z1: 99, kind: 'park_plaza' },
        { x0: 4, z0: 62, x1: 14, z1: 66, kind: 'park_plaza' }
      );
    }

    // Daytime Ice-Cream/Candy Parade Carts in Mundo Doce (6 distinct specialty cart variants: lollipops, cupcakes, bonbons, chocolate, cotton candy, sprinkles)
    const carBays: Array<[number, number, number]> = [
      [29, 50, 0], [54, 54, Math.PI], [93, 50, 0], [120, 54, Math.PI],
      [73, 28, Math.PI], [104, 25, 0], [48, 79, Math.PI], [103, 79, Math.PI],
      [82, 20, Math.PI / 2], [86, 84, -Math.PI / 2],
    ];
    for (let i = 0; i < carBays.length; i++) {
      const [vx, vz, ry] = carBays[i];
      const sx = Math.abs(Math.sin(ry)) > 0.5 ? 0 : 1;
      const sz = sx === 1 ? 0 : 1;
      if (isRectMasked(gameplayKeepClearMask, cols, rows, vx - sx, vz - sz, vx + sx, vz + sz)) continue;
      if (isRectMasked(solidLayoutMask, cols, rows, vx - sx, vz - sz, vx + sx, vz + sz)) continue;
      vehicles.push({
        x: vx,
        z: vz,
        rotY: ry,
        variant: theme === 'candy_park' ? i % 6 : i % 2,
        tintIndex: i % 5,
        solid: true,
        spanX: sx,
        spanZ: sz,
      });
      registerSolidRect(vx - sx, vz - sz, vx + sx, vz + sz);
    }

    // Overhead Boulevard Arches (Neon Torii in Cyberpunk; Striped Candy-Cane Archways at X: 30, 56, 76, 121 in Candy Park)
    const archXs = [30, 56, 76, 121];
    for (let ai = 0; ai < archXs.length; ai++) {
      const ax = archXs[ai];
      if (
        !isRectMasked(gameplayKeepClearMask, cols, rows, ax - 1, 48, ax + 1, 49) &&
        !isRectMasked(gameplayKeepClearMask, cols, rows, ax - 1, 55, ax + 1, 56) &&
        !isRectMasked(solidLayoutMask, cols, rows, ax, 49, ax, 49) &&
        !isRectMasked(solidLayoutMask, cols, rows, ax, 55, ax, 55)
      ) {
        overheadArches.push({ x: ax, z: 52, rotY: Math.PI / 2, variant: ai, tintIndex: ai % 4, solid: false });
        themedProps.push(
          { x: ax, z: 49, rotY: 0, variant: 99, tintIndex: ai, solid: true },
          { x: ax, z: 55, rotY: 0, variant: 99, tintIndex: ai, solid: true }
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
  // Keep open magma ocean straits & open toxic sludge canal trenches clear of destructible blocks
  if (theme === 'lava') {
    for (let z = 0; z < rows; z++) {
      for (let x = 0; x < cols; x++) {
        if (!isLavaWalkableTile(x, z)) {
          reservedMask[z * cols + x] = 1;
        }
      }
    }
  } else if (theme === 'toxic_sewer') {
    for (let z = 0; z < rows; z++) {
      for (let x = 0; x < cols; x++) {
        if (isToxicCanalTile(x, z)) {
          reservedMask[z * cols + x] = 1;
        }
      }
    }
  }
}
