import { GRID_COLS, GRID_ROWS } from '../constants';
import {
  GridCell,
  PlayerStats,
  BombEntity,
  FlameCell,
  DestroyedBlockEffect,
  Direction,
  MountType,
  GameSettings,
  LavaHazard,
  ShockHazard,
  LaserHazard,
  MeteorStrike,
  VolcanoLavaShot,
  MountProjectile,
  MountShockwaveEffect,
  FallingPillar,
  PowerUpType,
} from '../types';
import type { DeathmatchRuntimeState } from '../deathmatch/types';
import type { StoryRuntimeState } from '../story/storyTypes';

export const CARDINAL_DIRS: Direction[] = ['up', 'down', 'left', 'right'];
export const PLAYER_RADIUS = 0.25;
export const BOMB_HALF_EXTENT = 0.42;
export const BOMB_OVERLAP_THRESHOLD = BOMB_HALF_EXTENT + PLAYER_RADIUS; // 0.67
export const MOUNT_TYPES: MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

const _mountShuffleBag: MountType[] = [];

/**
 * Picks a mount uniformly from `pool` using a shuffled bag when all mounts are enabled,
 * guaranteeing every mount hatches before repeating in Battle Mode while preserving randomness.
 */
export function pickFairMountFromPool(pool: readonly MountType[] = MOUNT_TYPES): MountType {
  if (pool.length === 0) return 'blue_raptor';
  if (pool.length === 1) return pool[0];

  if (pool === MOUNT_TYPES || pool.length === MOUNT_TYPES.length) {
    if (_mountShuffleBag.length === 0) {
      for (let i = 0; i < pool.length; i++) {
        _mountShuffleBag.push(pool[i]);
      }
      for (let i = _mountShuffleBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = _mountShuffleBag[i];
        _mountShuffleBag[i] = _mountShuffleBag[j];
        _mountShuffleBag[j] = tmp;
      }
    }
    const picked = _mountShuffleBag.pop();
    if (picked && pool.includes(picked)) {
      return picked;
    }
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

export interface GameState {
  grid: GridCell[][];
  players: PlayerStats[];
  bombs: BombEntity[];
  flames: FlameCell[];
  destroyedBlocks: DestroyedBlockEffect[];
  lavaHazards: LavaHazard[];
  shockHazards: ShockHazard[];
  laserHazards: LaserHazard[];
  meteorStrikes: MeteorStrike[];
  volcanoLavaShots: VolcanoLavaShot[];
  volcanoEruptionTimer: number;
  mountProjectiles?: MountProjectile[];
  mountEffects?: MountShockwaveEffect[];
  timeRemaining: number;
  suddenDeathActive: boolean;
  suddenDeathIndex: number;
  suddenDeathTimer: number;
  suddenDeathBannerTimer?: number;
  suddenDeathBannerShown?: boolean;
  fallingPillars?: FallingPillar[];
  roundState: 'starting' | 'active' | 'round_over' | 'match_over';
  roundStateTimer: number;
  winnerPlayerId: number | null;
  settings: GameSettings;
  isTestRoom?: boolean;
  simTime?: number;
  activeItemKeys?: number[];
  itemRegistryInitialized?: boolean;
  deathmatch?: DeathmatchRuntimeState;
  story?: StoryRuntimeState;
}

export const GRID_KEY_SHIFT = 8;
export const GRID_KEY_STRIDE = 1 << GRID_KEY_SHIFT; // 256 (supports up to 256x128 worlds)
export const GRID_KEY_MASK = GRID_KEY_STRIDE - 1; // 255

export function setGridCellItem(
  state: GameState,
  x: number,
  y: number,
  item: PowerUpType | null
): void {
  const cell = state.grid[y]?.[x];
  if (!cell) return;
  const prev = cell.item;
  if (prev === item && state.itemRegistryInitialized) return;
  cell.item = item;

  if (!state.activeItemKeys) {
    state.activeItemKeys = [];
  }
  const key = (y << GRID_KEY_SHIFT) | (x & GRID_KEY_MASK);
  const keys = state.activeItemKeys;
  const idx = keys.indexOf(key);
  if (item !== null) {
    if (idx === -1) keys.push(key);
  } else if (idx !== -1) {
    const lastIdx = keys.length - 1;
    if (idx !== lastIdx) keys[idx] = keys[lastIdx];
    keys.pop();
  }
}

export function rebuildItemRegistry(state: GameState): void {
  const keys: number[] = state.activeItemKeys ? (state.activeItemKeys.length = 0, state.activeItemKeys) : [];
  const rows = state.grid.length;
  for (let y = 0; y < rows; y++) {
    const row = state.grid[y];
    const cols = row.length;
    for (let x = 0; x < cols; x++) {
      if (row[x].item !== null) {
        keys.push((y << GRID_KEY_SHIFT) | (x & GRID_KEY_MASK));
      }
    }
  }
  state.activeItemKeys = keys;
  state.itemRegistryInitialized = true;
}

export function isPlayerOverlappingBombAABB(
  px: number,
  py: number,
  bx: number,
  by: number,
  eps = 0
): boolean {
  return (
    Math.abs(px - bx) < BOMB_OVERLAP_THRESHOLD + eps &&
    Math.abs(py - by) < BOMB_OVERLAP_THRESHOLD + eps
  );
}

export function getOverlappingPlayerIds(state: GameState, bx: number, by: number): number[] {
  const ids: number[] = [];
  const players = state.players;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.isAlive && isPlayerOverlappingBombAABB(p.x, p.y, bx, by, 0.02)) {
      ids.push(p.id);
    }
  }
  return ids;
}

export function getCols(state?: { grid?: GridCell[][] } | null): number {
  if (state?.grid && state.grid[0]?.length) return state.grid[0].length;
  return GRID_COLS;
}

export function getRows(state?: { grid?: GridCell[][] } | null): number {
  if (state?.grid && state.grid.length) return state.grid.length;
  return GRID_ROWS;
}
