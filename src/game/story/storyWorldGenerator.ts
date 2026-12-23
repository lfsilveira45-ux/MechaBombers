/**
 * MechaBombers - Story Mode Open-World Sector & Spaceship Interior Generator
 *
 * 1. Planetary Sectors (185 x 105 vast open canvas-bounded terrain — 6.02x area!):
 *    - Enlarged multi-crew Bomber-One Cruiser parked on the West landing strip (x=9..14, y=50..54, rampX=16, rampY=52).
 *    - Organic clusters of 260–340 custom-modeled destructibles across frontier biomes, keeping roads & puzzle nodes clear.
 *    - Sector-specific carved puzzle relay bays (`relayRooms`) & hidden Secret Vault alcove sealed behind destructibles.
 *    - Enclosed Battle Arena seated on the East side (x=132..168, y=36..68), sealed until the sector's logical puzzle is solved.
 *

 */

import type { GridCell, PowerUpType } from '../types';
import type { GameState } from '../engine/types';
import {
  createSectorPuzzleBlueprint,
  getSecretRoomLayout,
  isArenaEntrySealedByPuzzle,
  isStoryPuzzleGateBlocked,
} from './storyPuzzles';
import { buildStoryWorldLayout, getBiomeInfraRules, markStoryWorldKeepClear } from './storyWorldLayout';
import type {
  StoryArenaBounds,
  StoryInteriorStation,
  StoryRuntimeState,
  StorySectorDef,
} from './storyTypes';

export const STORY_GRID_COLS = 185;
export const STORY_GRID_ROWS = 105;

// Enlarged Multi-Crew Bomber-One Footprint (x=9..14, y=50..54) + Starboard (+Z) Boarding Ramp at (13.06, 55.6)
export const STORY_SHIP_POS = { x: 12.0, y: 52, rampX: 13.06, rampY: 55.6 } as const;

// Enclosed Battle Arena seated on the East side of the 185x105 open-world planetary scenario
export const STORY_ARENA_BOUNDS: StoryArenaBounds = {
  minX: 132,
  maxX: 168,
  minY: 36,
  maxY: 68,
  gateX: 132,
  gateMinY: 50,
  gateMaxY: 54,
  centerX: 150,
  centerY: 52,
};

export const STORY_BOSS_POS = { x: 150, y: 52 } as const;
export const STORY_INTERIOR_CENTER = { x: 12, y: 10.5 } as const;

export const STORY_BOT_PORTALS: ReadonlyArray<{
  id: string;
  x: number;
  y: number;
}> = [
  { id: 'portal_north', x: 150, y: 37 },
  { id: 'portal_east', x: 167, y: 52 },
  { id: 'portal_south', x: 150, y: 67 },
];

export const STORY_SHIP_HULL_TILES: ReadonlyArray<{ x: number; y: number }> = (() => {
  const tiles: Array<{ x: number; y: number }> = [];
  for (let y = 50; y <= 54; y++) {
    for (let x = 9; x <= 14; x++) {
      tiles.push({ x, y });
    }
  }
  return tiles;
})();

// ALL enemy bots spawn strictly INSIDE the enclosed Battle Arena from the 3 Bot Portals
export const STORY_ENEMY_SPAWNS: ReadonlyArray<{
  x: number;
  y: number;
  dir: 'left' | 'down' | 'up' | 'right';
  portalIndex: number;
}> = [
  { x: 150, y: 39, dir: 'down', portalIndex: 0 },
  { x: 165, y: 52, dir: 'left', portalIndex: 1 },
  { x: 150, y: 65, dir: 'up', portalIndex: 2 },
  { x: 141, y: 40, dir: 'left', portalIndex: 0 },
  { x: 159, y: 40, dir: 'left', portalIndex: 1 },
  { x: 141, y: 64, dir: 'left', portalIndex: 2 },
  { x: 159, y: 64, dir: 'left', portalIndex: 1 },
];

// Deterministic PRNG per sector so terrain landmarks & secret caves feel authored and consistent
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Exposed bonus power-ups placed in distant open-world frontier landmarks to reward exploration
const EXPOSED_FRONTIER_BONUSES: ReadonlyArray<{ x: number; y: number; item: PowerUpType }> = [
  { x: 18, y: 8, item: 'speed_up' },
  { x: 90, y: 6, item: 'bomb_up' },
  { x: 90, y: 98, item: 'fire_up' },
  { x: 175, y: 28, item: 'heart' },
  { x: 175, y: 76, item: 'egg' },
  { x: 177, y: 52, item: 'vest' },
  { x: 18, y: 96, item: 'pierce_bomb' },
  { x: 124, y: 10, item: 'full_fire' },
  { x: 124, y: 94, item: 'remote_bomb' },
];

// Giant Mothership Square Surface Base (25x25) — North Bomber-One Flight Deck + Central CIC & Side Bays
export const STORY_INTERIOR_COLS = 25;
export const STORY_INTERIOR_ROWS = 25;
export const STORY_STATION_SHIP_POS = { x: 12.0, y: 4.5, rampX: 13.06, rampY: 7.95 } as const;
export const STORY_INTERIOR_SPAWN = { x: 13.0, y: 8.8 } as const;

export const STORY_STATION_SHIP_HULL_TILES: ReadonlyArray<{ x: number; y: number }> = (() => {
  const tiles: Array<{ x: number; y: number }> = [];
  for (let y = 3; y <= 6; y++) {
    for (let x = 9; x <= 15; x++) {
      tiles.push({ x, y });
    }
  }
  return tiles;
})();

export const STORY_INTERIOR_STATIONS: ReadonlyArray<StoryInteriorStation> = [
  {
    id: 'ship_launch',
    x: 13.06,
    y: 7.95,
    radius: 2.35,
    labelPt: 'BOMBER-ONE · EMBARCAR & DECOLAR',
    labelEn: 'BOMBER-ONE · BOARD & LAUNCH',
    hintPt: 'Embarque na nave no convés norte e escolha o próximo planeta',
    hintEn: 'Board Bomber-One on the North deck and pick the next planet',
    accentColor: '#38bdf8',
  },
  {
    id: 'star_map',
    x: 12,
    y: 13,
    radius: 2.75,
    labelPt: 'MAPA GALÁCTICO & LANÇAMENTO',
    labelEn: 'GALAXY MAP & LAUNCH',
    hintPt: 'Escolha o próximo planeta para a Bomber-One decolar',
    hintEn: 'Select your next planet for Bomber-One launch',
    accentColor: '#facc15',
  },
  {
    id: 'arsenal',
    x: 3.3,
    y: 14.0,
    radius: 2.45,
    labelPt: 'TERMINAL DO ARSENAL',
    labelEn: 'ARMORY TERMINAL',
    hintPt: 'Inspecione melhorias, vidas e progresso',
    hintEn: 'Inspect upgrades, armor & progress',
    accentColor: '#38bdf8',
  },
  {
    id: 'crew_comms',
    x: 20.7,
    y: 14.0,
    radius: 2.45,
    labelPt: 'RÁDIO & ENFERMARIA',
    labelEn: 'COMMS & MED-BAY',
    hintPt: 'Converse com os oficiais da Nave-Mãe',
    hintEn: 'Talk to Mothership officers',
    accentColor: '#34d399',
  },
  {
    id: 'airlock',
    x: 12.0,
    y: 21.8,
    radius: 2.35,
    labelPt: 'COMPORTA DE SAÍDA',
    labelEn: 'EXIT AIRLOCK',
    hintPt: 'Sair para o menu de seleção de modos',
    hintEn: 'Exit to mode selection screen',
    accentColor: '#f87171',
  },
];

function buildFrontierItemPool(sectorOrder: number): PowerUpType[] {
  const pool: PowerUpType[] = [];
  const pushMany = (type: PowerUpType, count: number) => {
    for (let i = 0; i < count; i++) pool.push(type);
  };
  pushMany('bomb_up', 22);
  pushMany('fire_up', 22);
  pushMany('speed_up', 16);
  pushMany('heart', 8);
  pushMany('egg', 8);
  pushMany('vest', 6);
  pushMany('bomb_kick', 5);
  pushMany('bomb_throw', 4);
  pushMany('punch', 4);
  pushMany('pierce_bomb', 4);
  pushMany('remote_bomb', 4);
  pushMany('full_fire', 4);

  if (sectorOrder >= 4) {
    pushMany('rubber_bomb', 3);
    pushMany('full_fire', 3);
    pushMany('heart', 4);
    pushMany('speed_up', 4);
  }
  if (sectorOrder >= 7) {
    pushMany('vest', 4);
    pushMany('heart', 4);
    pushMany('bomb_up', 6);
    pushMany('fire_up', 6);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool;
}

/**
 * Generates a vast 185x105 (6.02x area) open-world planetary sector grid featuring:
 * - Bomber-One landing zone
 * - Sector-specific logical puzzle relay bays & switch clearings
 * - Hidden Secret Vault alcove sealed by breakable props
 * - Organic clusters of custom destructibles across the entire planet
 * - Enclosed Battle Arena on the East side
 */
export function generateStorySectorGrid(sector: StorySectorDef): GridCell[][] {
  const cols = STORY_GRID_COLS;
  const rows = STORY_GRID_ROWS;
  const grid: GridCell[][] = [];
  const rng = mulberry32(sector.order * 9973 + 1337);

  for (let y = 0; y < rows; y++) {
    const row: GridCell[] = [];
    for (let x = 0; x < cols; x++) {
      row.push({
        x,
        y,
        type: 'empty',
        item: null,
      });
    }
    grid.push(row);
  }

  const blueprint = createSectorPuzzleBlueprint(sector.id);

  // Reserved keep-clear mask so roads, spawns, switches, sub-gates, ship & arena entries are NEVER blocked by random rocks/props
  const reserved = new Uint8Array(cols * rows);
  const reserveRect = (x0: number, y0: number, x1: number, y1: number) => {
    const sx = Math.max(0, Math.floor(x0));
    const sy = Math.max(0, Math.floor(y0));
    const ex = Math.min(cols - 1, Math.ceil(x1));
    const ey = Math.min(rows - 1, Math.ceil(y1));
    for (let y = sy; y <= ey; y++) {
      for (let x = sx; x <= ex; x++) {
        reserved[y * cols + x] = 1;
      }
    }
  };

  // Reserve Bomber-One landing strip & starter plaza
  reserveRect(4, 44, 24, 60);
  // Reserve Battle Arena interior + surrounding walkway ring
  const { minX, maxX, minY, maxY, gateX, gateMinY, gateMaxY } = STORY_ARENA_BOUNDS;
  reserveRect(minX - 3, minY - 3, maxX + 3, maxY + 3);
  // Reserve all puzzle nodes & switches with generous clear aprons
  for (const node of blueprint.puzzle.nodes) {
    reserveRect(node.x - 3, node.y - 3, node.x + 3, node.y + 3);
  }
  // Reserve sub-gate openings
  for (const sg of blueprint.puzzle.subGates) {
    reserveRect(sg.x - 2, sg.y - 3, sg.x + 2, sg.y + 3);
  }
  // Reserve Secret Vault chamber + entrance walkway
  const sec = blueprint.secret;
  reserveRect(sec.centerX - 6, sec.centerY - 5, sec.centerX + 6, sec.centerY + 5);

  // Reserve all biome walkways, plazas, wards, structures & fences
  markStoryWorldKeepClear(reserved, sector.id, sector.theme, cols, rows);

  // 1. Carve Battle Arena perimeter walls (leaving West entrance gate open!)
  for (let x = minX; x <= maxX; x++) {
    if (grid[minY]?.[x]) grid[minY][x].type = 'hard_block';
    if (grid[maxY]?.[x]) grid[maxY][x].type = 'hard_block';
  }
  for (let y = minY; y <= maxY; y++) {
    const isGateOpening = y >= gateMinY && y <= gateMaxY;
    if (!isGateOpening && grid[y]?.[gateX]) {
      grid[y][gateX].type = 'hard_block';
    }
    if (grid[y]?.[maxX]) {
      grid[y][maxX].type = 'hard_block';
    }
  }

  // 2. Classic spaced tactical pillar grid inside the Battle Arena (clear of gate & bot portals/spawns)
  for (const py of [43, 47, 57, 61]) {
    for (const px of [139, 145, 150, 155, 161]) {
      if (grid[py]?.[px]) grid[py][px].type = 'hard_block';
    }
  }
  for (const px of [141, 147, 153, 159]) {
    if (grid[52]?.[px]) grid[52][px].type = 'hard_block';
  }

  // 3. Carve puzzle relay bays (`relayRooms`) — solid perimeter with a 3-tile door controlled by `subGates`
  if (blueprint.relayRooms) {
    for (const room of blueprint.relayRooms) {
      reserveRect(room.minX - 2, room.minY - 2, room.maxX + 2, room.maxY + 2);
      for (let x = room.minX; x <= room.maxX; x++) {
        if (grid[room.minY]?.[x]) grid[room.minY][x].type = 'hard_block';
        if (grid[room.maxY]?.[x]) grid[room.maxY][x].type = 'hard_block';
      }
      for (let y = room.minY; y <= room.maxY; y++) {
        const isDoor = y >= room.doorMinY && y <= room.doorMaxY;
        if (!isDoor && grid[y]?.[room.doorX]) grid[y][room.doorX].type = 'hard_block';
        if (grid[y]?.[room.maxX]) grid[y][room.maxX].type = 'hard_block';
      }
      // Subtle corner pillars inside bigger relay bays
      if (room.maxX - room.minX >= 12) {
        for (const ox of [room.minX + 3, room.maxX - 3]) {
          for (const oy of [room.minY + 2, room.maxY - 2]) {
            if (Math.abs(ox - (room.minX + room.maxX) * 0.5) > 2 || Math.abs(oy - (room.minY + room.maxY) * 0.5) > 2) {
              if (grid[oy]?.[ox]) grid[oy][ox].type = 'hard_block';
            }
          }
        }
      }
    }
  }

  // 4. Carve Dedicated Secret Room perimeter (3 hard walls + real 3-tile breakable doorway on openSide!)
  const { minX: vx0, maxX: vx1, minY: vy0, maxY: vy1, openSide } = getSecretRoomLayout(
    sec.centerX,
    sec.centerY,
    cols,
    rows
  );

  for (let x = vx0; x <= vx1; x++) {
    if (openSide === 'north' && x >= sec.centerX - 1 && x <= sec.centerX + 1) {
      if (grid[vy0]?.[x]) grid[vy0][x].type = 'soft_block';
    } else if (grid[vy0]?.[x]) {
      grid[vy0][x].type = 'hard_block';
    }
    if (openSide === 'south' && x >= sec.centerX - 1 && x <= sec.centerX + 1) {
      if (grid[vy1]?.[x]) grid[vy1][x].type = 'soft_block';
    } else if (grid[vy1]?.[x]) {
      grid[vy1][x].type = 'hard_block';
    }
  }
  for (let y = vy0; y <= vy1; y++) {
    if (openSide === 'west' && y >= sec.centerY - 1 && y <= sec.centerY + 1) {
      if (grid[y]?.[vx0]) grid[y][vx0].type = 'soft_block';
    } else if (grid[y]?.[vx0]) {
      grid[y][vx0].type = 'hard_block';
    }
    if (grid[y]?.[vx1]) {
      grid[y][vx1].type = 'hard_block';
    }
  }

  const rules = getBiomeInfraRules(sector.theme);
  const worldLayout = buildStoryWorldLayout(sector.id, sector.theme, cols, rows);

  // 5. Occasional natural rock outcrops ONLY on wild/ruin biomes (ZERO random rock pillars in cities/factories/stations!)
  if (rules.allowRandomHardBlocks) {
    let hardCount = 0;
    for (let attempt = 0; attempt < 110 && hardCount < 10; attempt++) {
      const cx = 6 + Math.floor(rng() * (cols - 12));
      const cy = 5 + Math.floor(rng() * (rows - 10));
      if (reserved[cy * cols + cx]) continue;
      if (grid[cy][cx].type !== 'empty') continue;
      let tooClose = false;
      for (let dy = -2; dy <= 2 && !tooClose; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (grid[cy + dy]?.[cx + dx]?.type === 'hard_block') {
            tooClose = true;
            break;
          }
        }
      }
      if (tooClose) continue;
      grid[cy][cx].type = 'hard_block';
      hardCount++;
    }
  }

  // 6. Starter custom destructible ring flanking Bomber-One landing strip (easy immediate power-ups!)
  const starterProps: ReadonlyArray<[number, number]> = [
    [20, 48], [22, 48], [24, 48],
    [20, 56], [22, 56], [24, 56],
    [27, 46], [27, 58],
  ];
  const itemPool = buildFrontierItemPool(sector.order);
  let poolCursor = 0;

  for (let i = 0; i < starterProps.length; i++) {
    const [sx, sy] = starterProps[i];
    const cell = grid[sy]?.[sx];
    if (cell && cell.type === 'empty') {
      cell.type = 'soft_block';
      if (poolCursor < itemPool.length) {
        cell.item = itemPool[poolCursor++];
      }
    }
  }

  // 7. Organized destructible clusters tucked inside biome wards, plazas, yards & margins
  let placedSoft = starterProps.length;
  const plots = worldLayout.organizedPlots;
  const targetSoft = 205;

  // Phase A: Anchor neat pockets inside biome organizedPlots (forest groves, yards, plazas, caldera fields)
  const structuredOnly =
    sector.theme === 'meadow' ||
    sector.theme === 'desert' ||
    sector.theme === 'candy_park' ||
    sector.theme === 'lava' ||
    sector.theme === 'factory' ||
    sector.theme === 'toxic_sewer' ||
    sector.theme === 'ice_castle' ||
    sector.theme === 'haunted_graveyard' ||
    sector.theme === 'cyberpunk' ||
    sector.theme === 'space_station';
  const phaseACap = structuredOnly ? 175 : 120;
  for (let pi = 0; pi < plots.length && placedSoft < phaseACap; pi++) {
    const plot = plots[pi];
    if (sector.theme === 'desert' && plot.kind === 'oasis_ward') continue;
    const pw = Math.max(2, plot.x1 - plot.x0);
    const pd = Math.max(2, plot.z1 - plot.z0);
    const pockets = structuredOnly
      ? Math.min(5, Math.max(2, Math.floor((pw * pd) / 52)))
      : Math.min(3, Math.max(1, Math.floor((pw * pd) / 85)));
    for (let k = 0; k < pockets && placedSoft < phaseACap; k++) {
      const centerX = plot.x0 + 1 + Math.floor(rng() * Math.max(1, pw - 2));
      const centerY = plot.z0 + 1 + Math.floor(rng() * Math.max(1, pd - 2));
      if (reserved[centerY * cols + centerX]) continue;
      const clusterSize = 3 + Math.floor(rng() * 3);
      for (let m = 0; m < clusterSize && placedSoft < phaseACap; m++) {
        const px = centerX + Math.round((rng() - 0.5) * 4);
        const py = centerY + Math.round((rng() - 0.5) * 4);
        if (px < plot.x0 || px > plot.x1 || py < plot.z0 || py > plot.z1) continue;
        if (reserved[py * cols + px]) continue;
        const cell = grid[py]?.[px];
        if (!cell || cell.type !== 'empty') continue;
        cell.type = 'soft_block';
        placedSoft++;
        if (poolCursor < itemPool.length && rng() < 0.42) {
          cell.item = itemPool[poolCursor++];
        }
      }
    }
  }

  // Phase B: Fill remaining clusters in unoccupied outer margins (skipped for meadow/desert so open sightlines stay true to blueprint)
  const targetClusters = structuredOnly ? 0 : 32;
  for (let c = 0; c < targetClusters && placedSoft < targetSoft; c++) {
    const centerX = 8 + Math.floor(rng() * (cols - 16));
    const centerY = 6 + Math.floor(rng() * (rows - 12));
    if (reserved[centerY * cols + centerX]) continue;

    const clusterSize = 4 + Math.floor(rng() * 4);
    for (let k = 0; k < clusterSize && placedSoft < targetSoft; k++) {
      const ox = Math.round((rng() - 0.5) * 5);
      const oy = Math.round((rng() - 0.5) * 4);
      const px = centerX + ox;
      const py = centerY + oy;
      if (px < 3 || px >= cols - 3 || py < 3 || py >= rows - 3) continue;
      if (reserved[py * cols + px]) continue;
      const cell = grid[py]?.[px];
      if (!cell || cell.type !== 'empty') continue;

      cell.type = 'soft_block';
      placedSoft++;
      if (poolCursor < itemPool.length && rng() < 0.38) {
        cell.item = itemPool[poolCursor++];
      }
    }
  }

  // 8. Tactical destructible cover inside the Battle Arena (32 props, clear of gate & bot portals/spawns)
  const arenaSoftSpots: ReadonlyArray<[number, number]> = [
    [137, 45], [137, 59], [142, 43], [142, 61],
    [143, 49], [143, 55], [147, 45], [147, 59],
    [149, 49], [151, 49], [149, 55], [151, 55],
    [153, 45], [153, 59], [157, 49], [157, 55],
    [158, 43], [158, 61], [163, 45], [163, 59],
    [139, 52], [145, 52], [155, 52], [161, 52],
    [146, 41], [154, 41], [146, 63], [154, 63],
    [148, 47], [152, 47], [148, 57], [152, 57],
  ];
  for (let i = 0; i < arenaSoftSpots.length; i++) {
    const [ax, ay] = arenaSoftSpots[i];
    const cell = grid[ay]?.[ax];
    if (!cell || cell.type !== 'empty') continue;
    cell.type = 'soft_block';
    if (poolCursor < itemPool.length && rng() < 0.42) {
      cell.item = itemPool[poolCursor++];
    }
  }

  // 9. Exposed landmark bonuses in the open frontier
  for (let i = 0; i < EXPOSED_FRONTIER_BONUSES.length; i++) {
    const bonus = EXPOSED_FRONTIER_BONUSES[i];
    const cell = grid[bonus.y]?.[bonus.x];
    if (cell && cell.type === 'empty') {
      cell.item = bonus.item;
    }
  }

  return grid;
}

/**
 * Generates the explorable 25x25 square surface deck aboard the Giant Mothership base.
 */
export function generateStoryShipInteriorGrid(): GridCell[][] {
  const cols = STORY_INTERIOR_COLS;
  const rows = STORY_INTERIOR_ROWS;
  const grid: GridCell[][] = [];

  for (let y = 0; y < rows; y++) {
    const row: GridCell[] = [];
    for (let x = 0; x < cols; x++) {
      const isOuterBulkhead = x === 0 || x === cols - 1 || y === 0 || y === rows - 1;
      const isHoloTable = x === 12 && y === 13;
      const isConcoursePillar = (x === 7 || x === 17) && (y === 10 || y === 18);
      const isNorthSupplyBay = (y === 2 || y === 3) && ((x >= 2 && x <= 4) || (x >= 20 && x <= 22));
      const isWestArmoryBench = x === 1 && y >= 12 && y <= 16;
      const isEastMedBayBench = x === 23 && y >= 12 && y <= 16;

      row.push({
        x,
        y,
        type:
          isOuterBulkhead ||
          isHoloTable ||
          isConcoursePillar ||
          isNorthSupplyBay ||
          isWestArmoryBench ||
          isEastMedBayBench
            ? 'hard_block'
            : 'empty',
        item: null,
      });
    }
    grid.push(row);
  }

  return grid;
}

export function isStoryShipHullTile(story: StoryRuntimeState, gx: number, gy: number): boolean {
  for (let i = 0; i < story.shipHullTiles.length; i++) {
    const t = story.shipHullTiles[i];
    if (t.x === gx && t.y === gy) return true;
  }
  return false;
}

const solidDecorCache = new WeakMap<StoryRuntimeState, { len: number; set: Set<number> }>();

function getSolidDecorSet(story: StoryRuntimeState): Set<number> | null {
  const keys = story.solidDecorTileKeys;
  if (!keys || keys.length === 0) return null;
  const cached = solidDecorCache.get(story);
  if (cached && cached.len === keys.length) return cached.set;
  const set = new Set<number>(keys);
  solidDecorCache.set(story, { len: keys.length, set });
  return set;
}

export function isSecretVaultPerimeterTile(story: StoryRuntimeState | undefined, gx: number, gy: number): boolean {
  if (!story || story.isShipInterior || story.secrets.length === 0) return false;
  for (let i = 0; i < story.secrets.length; i++) {
    const s = story.secrets[i];
    const onXEdge = gx === s.minX || gx === s.maxX;
    const onYEdge = gy === s.minY || gy === s.maxY;
    if ((onXEdge && gy >= s.minY && gy <= s.maxY) || (onYEdge && gx >= s.minX && gx <= s.maxX)) {
      return true;
    }
  }
  return false;
}

/**
 * Fast collision query used by classic movement, kick, punch, throw, and explosion propagation.
 * Blocks Bomber-One hull tiles, solid open-world scenery decorations, locked puzzle sub-gates,
 * AND the Battle Arena entrance gate while either sealed by puzzle or locked during active combat.
 */
export function isStoryTileBlocked(state: GameState, gx: number, gy: number): boolean {
  const story = state.story;
  if (!story) return false;
  if (isStoryShipHullTile(story, gx, gy)) return true;
  if (!story.isShipInterior) {
    const decorSet = getSolidDecorSet(story);
    if (decorSet && decorSet.has(gy * STORY_GRID_COLS + gx)) {
      return true;
    }
  }
  if (isStoryPuzzleGateBlocked(state, gx, gy)) return true;
  const arena = story.arenaBounds;
  if (
    arena &&
    !story.isShipInterior &&
    (story.arenaGateLocked || isArenaEntrySealedByPuzzle(state)) &&
    gx === arena.gateX &&
    gy >= arena.gateMinY &&
    gy <= arena.gateMaxY
  ) {
    return true;
  }
  return false;
}
