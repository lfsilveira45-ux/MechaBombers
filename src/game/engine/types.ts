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
} from '../types';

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
  return state.players
    .filter((p) => p.isAlive && isPlayerOverlappingBombAABB(p.x, p.y, bx, by, 0.02))
    .map((p) => p.id);
}

export function getCols(state?: { grid?: GridCell[][] } | null): number {
  if (state?.grid && state.grid[0]?.length) return state.grid[0].length;
  return GRID_COLS;
}

export function getRows(state?: { grid?: GridCell[][] } | null): number {
  if (state?.grid && state.grid.length) return state.grid.length;
  return GRID_ROWS;
}
