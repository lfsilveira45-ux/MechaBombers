import { Direction, PlayerStats } from '../types';
import { MAX_SPEED } from '../constants';

export const GRID_STRIDE = 256;
export const MAX_GRID_CELLS = 256 * 128; // Supports up to 256x128 open-world Story grids cleanly
export const SAFE_TIME = 9999;
export const MAX_TRACKED_BOMBS = 256;
export const SUBTILE_DANGER_RADIUS_SQ = 0.72 * 0.72; // Matches 0.65 kill radius + safety margin

export const CLAIM_ITEM = 1 << 16;
export const CLAIM_BLOCK = 2 << 16;
export const CLAIM_ENEMY = 3 << 16;
export const CLAIM_BOMB = 4 << 16;
export const CLAIM_WANDER = 5 << 16;
export const CLAIM_TILE = 6 << 16;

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
  mountActionCooldown: number;
  lastMoveDir: Direction;
  dirCommitTimer: number;
  blockedTileTimer: number;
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

const [D0, D1, D2, D3] = CARDINAL_DIRS;
export const CARDINAL_DIR_PERMS: ReadonlyArray<ReadonlyArray<{ dx: number; dy: number; dir: Direction }>> = [
  [D0, D1, D2, D3], [D0, D1, D3, D2], [D0, D2, D1, D3], [D0, D2, D3, D1], [D0, D3, D1, D2], [D0, D3, D2, D1],
  [D1, D0, D2, D3], [D1, D0, D3, D2], [D1, D2, D0, D3], [D1, D2, D3, D0], [D1, D3, D0, D2], [D1, D3, D2, D0],
  [D2, D0, D1, D3], [D2, D0, D3, D1], [D2, D1, D0, D3], [D2, D1, D3, D0], [D2, D3, D0, D1], [D2, D3, D1, D0],
  [D3, D0, D1, D2], [D3, D0, D2, D1], [D3, D1, D0, D2], [D3, D1, D2, D0], [D3, D2, D0, D1], [D3, D2, D1, D0],
];

export function getShuffledCardinalDirs(): ReadonlyArray<{ dx: number; dy: number; dir: Direction }> {
  return CARDINAL_DIR_PERMS[(Math.random() * 24) | 0];
}

export function getEffectiveBotSpeed(bot: PlayerStats): number {
  if (bot.curseEffect === 'super_buff') return MAX_SPEED * 1.25;
  if (bot.curseEffect === 'slow_slug') return 1.2;
  return bot.speed * (bot.hasTurboSpeed ? 1.7 : 1.0);
}
