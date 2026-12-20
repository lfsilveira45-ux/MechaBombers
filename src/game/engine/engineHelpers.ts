import { BombEntity, Direction, PlayerStats } from '../types';
import { GameState, getCols, getRows } from './types';

let _engineEntitySeq = 1;

export function nextEngineId(prefix: string): string {
  return `${prefix}_${_engineEntitySeq++}`;
}

export function findPlayerById(players: PlayerStats[], id: number): PlayerStats | undefined {
  for (let i = 0; i < players.length; i++) {
    if (players[i].id === id) return players[i];
  }
  return undefined;
}

export function hasAnyBombAt(bombs: BombEntity[], x: number, y: number): boolean {
  for (let i = 0; i < bombs.length; i++) {
    if (bombs[i].x === x && bombs[i].y === y) return true;
  }
  return false;
}

export function findGroundedBombAt(
  bombs: BombEntity[],
  x: number,
  y: number
): BombEntity | undefined {
  for (let i = 0; i < bombs.length; i++) {
    const b = bombs[i];
    if (!b.isFlying && !b.isHeld && b.x === x && b.y === y) return b;
  }
  return undefined;
}

export function getFacingVector(
  dir: Direction
): { dx: number; dy: number; ndx: number; ndy: number } {
  let dx = 0;
  let dy = 0;
  if (dir === 'up' || dir === 'up_left' || dir === 'up_right') dy = -1;
  else if (dir === 'down' || dir === 'down_left' || dir === 'down_right') dy = 1;

  if (dir === 'left' || dir === 'up_left' || dir === 'down_left') dx = -1;
  else if (dir === 'right' || dir === 'up_right' || dir === 'down_right') dx = 1;

  if (dx === 0 && dy === 0) dy = 1;
  const len = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
  return { dx, dy, ndx: dx / len, ndy: dy / len };
}

export function getAngleFromDirection(dir: Direction): number {
  const { ndx, ndy } = getFacingVector(dir);
  return Math.atan2(ndx, ndy);
}

export function getDirectionFromAngle(angle: number): Direction {
  const vx = Math.sin(angle);
  const vy = Math.cos(angle);
  const octAngle = Math.atan2(vy, vx);
  const oct = Math.round(octAngle / (Math.PI / 4));
  switch (oct) {
    case 0:
      return 'right';
    case 1:
      return 'down_right';
    case 2:
      return 'down';
    case 3:
      return 'down_left';
    case 4:
    case -4:
      return 'left';
    case -3:
      return 'up_left';
    case -2:
      return 'up';
    case -1:
      return 'up_right';
    default:
      return 'down';
  }
}

export function computeClassicHopperLandingSpot(
  state: GameState,
  startX: number,
  startY: number,
  angle: number
): { x: number; y: number } {
  const cols = getCols(state);
  const rows = getRows(state);
  const ndx = Math.sin(angle);
  const ndy = Math.cos(angle);
  const threshold = 0.3827; // sin(22.5 deg) -> clean 8-way grid ray step
  const dx = Math.abs(ndx) >= threshold ? Math.sign(ndx) : 0;
  const dy = Math.abs(ndy) >= threshold ? Math.sign(ndy) : 0;
  const stepX = dx === 0 && dy === 0 ? 0 : dx;
  const stepY = dx === 0 && dy === 0 ? 1 : dy;

  for (let dist = 10; dist >= 1; dist--) {
    const tx = Math.round(startX + stepX * dist);
    const ty = Math.round(startY + stepY * dist);
    if (tx >= 1 && tx <= cols - 2 && ty >= 1 && ty <= rows - 2) {
      const c = state.grid[ty]?.[tx];
      if (c && c.type === 'empty' && !hasAnyBombAt(state.bombs, tx, ty)) {
        return { x: tx, y: ty };
      }
    }
  }
  return { x: Math.round(startX), y: Math.round(startY) };
}
