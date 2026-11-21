import { Direction, PlayerStats } from '../types';
import { MAX_SPEED } from '../constants';

export const GRID_STRIDE = 64;
export const MAX_GRID_CELLS = 2048; // Supports up to 64x32 grids cleanly
export const SAFE_TIME = 9999;
export const MAX_TRACKED_BOMBS = 256;
export const SUBTILE_DANGER_RADIUS_SQ = 0.72 * 0.72; // Matches 0.65 kill radius + safety margin

export const CLAIM_ITEM = 1 << 12;
export const CLAIM_BLOCK = 2 << 12;
export const CLAIM_ENEMY = 3 << 12;
export const CLAIM_BOMB = 4 << 12;
export const CLAIM_WANDER = 5 << 12;
export const CLAIM_TILE = 6 << 12;

export interface BotPlan {
  mode: 'evading' | 'collecting_item' | 'hunting_block' | 'hunting_enemy' | 'wandering';
  pathQueue: Array<{ x: number; y: number }>;
  safeTile: { x: number; y: number } | null;
  waitingForDetonation: boolean;
  waitTimer: number;
  thinkCooldown: number;
  stationaryTimer: number;
  stuckTimer: number;
  claimedTargetKey: number;
  decisionJitter: number;
  personalitySeed: number;
}

export const CARDINAL_DIRS: Array<{ dx: number; dy: number; dir: Direction }> = [
  { dx: 0, dy: -1, dir: 'up' },
  { dx: 0, dy: 1, dir: 'down' },
  { dx: -1, dy: 0, dir: 'left' },
  { dx: 1, dy: 0, dir: 'right' },
];

export const DIAG_DIRS: Array<{ dx: number; dy: number }> = [
  { dx: -1, dy: -1 },
  { dx: 1, dy: -1 },
  { dx: -1, dy: 1 },
  { dx: 1, dy: 1 },
];

const _scratchDirs = [...CARDINAL_DIRS];

export function getShuffledCardinalDirs(): Array<{ dx: number; dy: number; dir: Direction }> {
  _scratchDirs[0] = CARDINAL_DIRS[0];
  _scratchDirs[1] = CARDINAL_DIRS[1];
  _scratchDirs[2] = CARDINAL_DIRS[2];
  _scratchDirs[3] = CARDINAL_DIRS[3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = _scratchDirs[i];
    _scratchDirs[i] = _scratchDirs[j];
    _scratchDirs[j] = temp;
  }
  return _scratchDirs;
}

export function getEffectiveBotSpeed(bot: PlayerStats): number {
  if (bot.curseEffect === 'super_buff') return MAX_SPEED * 1.25;
  if (bot.curseEffect === 'slow_slug') return 1.2;
  return bot.speed * (bot.hasTurboSpeed ? 1.7 : 1.0);
}
