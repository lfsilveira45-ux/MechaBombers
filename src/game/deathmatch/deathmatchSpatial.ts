import { BOMB_OVERLAP_THRESHOLD, GameState, getCols, getRows, setGridCellItem } from '../engine/types';
import { BombEntity, Direction, PlayerStats } from '../types';
import { getDeathmatchArenaDefinition } from './arenaRegistry';
import {
  DEATHMATCH_RESPAWN_ANIM_SECONDS,
  DEATHMATCH_RESPAWN_LEAD_IN_SECONDS,
  DEFENSE_TOWER_COLLIDER_RADIUS,
  DeathmatchRuntimeState,
} from './types';

export const DEATHMATCH_UNMOUNTED_RADIUS = 0.30;
export const DEATHMATCH_MOUNTED_RADIUS = 0.42;
export const DEATHMATCH_KILL_FEED_DURATION_SEC = 3.0;

let _dmIdCounter = 1;

export function nextDeathmatchId(prefix: string): string {
  const id = `${prefix}_${_dmIdCounter++}`;
  if (_dmIdCounter > 2_000_000_000) _dmIdCounter = 1;
  return id;
}

export function nextFlameKey(dm: DeathmatchRuntimeState): number {
  const key = dm.nextFlameRenderKey++;
  if (dm.nextFlameRenderKey > 2_000_000_000) {
    dm.nextFlameRenderKey = 1;
  }
  return key;
}

export function getDeathmatchColliderRadius(player: PlayerStats): number {
  return player.mount !== null ? DEATHMATCH_MOUNTED_RADIUS : DEATHMATCH_UNMOUNTED_RADIUS;
}

export function isDeathmatchSolidCollider(player: PlayerStats): boolean {
  return Boolean(
    player.isAlive &&
      !player.isHopping &&
      !(player.mount === 'blue_raptor' && player.mountJumpTimer && player.mountJumpTimer > 0) &&
      player.isHeldByClamp == null &&
      player.isHeldByGlove == null &&
      !player.punchedFlight &&
      !player.clampThrownFlight &&
      !(player.umbraWarp && player.umbraWarp.phase === 'suck')
  );
}

export function findDmPlayerById(
  players: PlayerStats[],
  id: number | null | undefined
): PlayerStats | undefined {
  if (id == null) return undefined;
  for (let i = 0; i < players.length; i++) {
    if (players[i].id === id) return players[i];
  }
  return undefined;
}

export function getFacingVector(dir: Direction): { dx: number; dy: number; ndx: number; ndy: number } {
  let dx = 0;
  let dy = 0;
  if (dir.includes('up')) dy = -1;
  else if (dir.includes('down')) dy = 1;
  if (dir.includes('left')) dx = -1;
  else if (dir.includes('right')) dx = 1;
  if (dx === 0 && dy === 0) dy = 1;
  const len = Math.hypot(dx, dy) || 1;
  return { dx, dy, ndx: dx / len, ndy: dy / len };
}

export function directionFromVector(vx: number, vy: number): Direction {
  if (Math.abs(vx) < 0.01 && Math.abs(vy) < 0.01) return 'down';
  const angle = Math.atan2(vy, vx);
  const oct = Math.round(angle / (Math.PI / 4));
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

export function getDeathmatchAngleFromDirection(dir: Direction): number {
  const { ndx, ndy } = getFacingVector(dir);
  return Math.atan2(ndx, ndy);
}

export function getDeathmatchDirectionFromAngle(angle: number): Direction {
  return directionFromVector(Math.sin(angle), Math.cos(angle));
}

export function clampToArenaBounds(
  state: GameState,
  x: number,
  y: number,
  pad = 0
): { x: number; y: number } {
  const cols = getCols(state);
  const rows = getRows(state);
  const dm = state.deathmatch;
  const bounds = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow').getBounds(cols, rows);
  return {
    x: Math.max(bounds.minX + pad, Math.min(bounds.maxX - pad, x)),
    y: Math.max(bounds.minY + pad, Math.min(bounds.maxY - pad, y)),
  };
}

export function isDefenseFriendlyFireDisabled(state: GameState): boolean {
  return state.deathmatch?.modeVariant === 'defense';
}

export function resolveDeathmatchSpotAgainstSolidPlayers(
  state: GameState,
  actor: PlayerStats,
  x: number,
  y: number,
  pad = 0.08
): { x: number; y: number } {
  let cur = clampToArenaBounds(state, x, y, pad);
  const rActor = getDeathmatchColliderRadius(actor);
  const defTowers = state.deathmatch?.defense?.towers;
  const towerMinSep = rActor + DEFENSE_TOWER_COLLIDER_RADIUS;
  const towerMinSepSq = towerMinSep * towerMinSep;

  for (let iter = 0; iter < 3; iter++) {
    if (defTowers) {
      for (let ti = 0; ti < 2; ti++) {
        const tw = ti === 0 ? defTowers.blue : defTowers.red;
        const dx = cur.x - tw.x;
        const dy = cur.y - tw.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < towerMinSepSq) {
          const dist = Math.sqrt(distSq);
          const nx = dist > 0.0001 ? dx / dist : actor.team === 'blue' ? 1 : -1;
          const ny = dist > 0.0001 ? dy / dist : 0;
          const push = towerMinSep - dist + 0.005;
          cur = clampToArenaBounds(state, cur.x + nx * push, cur.y + ny * push, pad);
        }
      }
    }

    for (let i = 0; i < state.players.length; i++) {
      const other = state.players[i];
      if (other.id === actor.id || !isDeathmatchSolidCollider(other)) continue;
      const minSep = rActor + getDeathmatchColliderRadius(other);
      const dx = cur.x - other.x;
      const dy = cur.y - other.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minSep * minSep) {
        const dist = Math.sqrt(distSq);
        let nx: number;
        let ny: number;
        if (dist > 0.0001) {
          nx = dx / dist;
          ny = dy / dist;
        } else {
          const fallbackAngle = ((actor.id - other.id) * 1.37) % (Math.PI * 2);
          nx = Math.cos(fallbackAngle);
          ny = Math.sin(fallbackAngle);
        }
        const push = minSep - dist + 0.005;
        cur = clampToArenaBounds(state, cur.x + nx * push, cur.y + ny * push, pad);
      }
    }
  }
  return cur;
}

export function advancePathAvoidingSolidPlayers(
  state: GameState,
  actor: PlayerStats,
  startX: number,
  startY: number,
  ndx: number,
  ndy: number,
  maxDistance: number,
  pad = 0.1
): { x: number; y: number } {
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(state.deathmatch?.arenaId || 'meadow').getBounds(cols, rows);
  const rActor = getDeathmatchColliderRadius(actor);
  const defTowers = state.deathmatch?.defense?.towers;
  const towerMinSep = rActor + DEFENSE_TOWER_COLLIDER_RADIUS;
  const towerMinSepSq = towerMinSep * towerMinSep;
  const stepSize = 0.2;
  const steps = Math.max(1, Math.ceil(maxDistance / stepSize));

  let safeX = startX;
  let safeY = startY;

  for (let s = 1; s <= steps; s++) {
    const d = Math.min(maxDistance, s * stepSize);
    const nx = Math.max(bounds.minX + pad, Math.min(bounds.maxX - pad, startX + ndx * d));
    const ny = Math.max(bounds.minY + pad, Math.min(bounds.maxY - pad, startY + ndy * d));

    let blocked = false;
    if (defTowers) {
      const bdx = nx - defTowers.blue.x;
      const bdy = ny - defTowers.blue.y;
      const rdx = nx - defTowers.red.x;
      const rdy = ny - defTowers.red.y;
      if (bdx * bdx + bdy * bdy < towerMinSepSq || rdx * rdx + rdy * rdy < towerMinSepSq) {
        blocked = true;
      }
    }

    if (!blocked) {
      for (let i = 0; i < state.players.length; i++) {
        const other = state.players[i];
        if (other.id === actor.id || !isDeathmatchSolidCollider(other)) continue;
        const minSep = rActor + getDeathmatchColliderRadius(other);
        const dx = nx - other.x;
        const dy = ny - other.y;
        if (dx * dx + dy * dy < minSep * minSep) {
          blocked = true;
          break;
        }
      }
    }
    if (blocked) break;
    safeX = nx;
    safeY = ny;
    if (Math.abs(nx - (startX + ndx * d)) > 0.01 || Math.abs(ny - (startY + ndy * d)) > 0.01) {
      break;
    }
  }

  return resolveDeathmatchSpotAgainstSolidPlayers(state, actor, safeX, safeY, pad);
}

export function resolveDeathmatchPlayerCollisions(state: GameState): void {
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(state.deathmatch?.arenaId || 'meadow').getBounds(cols, rows);
  const players = state.players;
  const defTowers = state.deathmatch?.defense?.towers;

  for (let iter = 0; iter < 3; iter++) {
    let adjusted = false;
    for (let i = 0; i < players.length; i++) {
      const a = players[i];
      if (!isDeathmatchSolidCollider(a)) continue;
      const ra = getDeathmatchColliderRadius(a);

      if (defTowers) {
        const minSep = ra + DEFENSE_TOWER_COLLIDER_RADIUS;
        const minSepSq = minSep * minSep;
        for (let ti = 0; ti < 2; ti++) {
          const tw = ti === 0 ? defTowers.blue : defTowers.red;
          const dx = a.x - tw.x;
          const dy = a.y - tw.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < minSepSq) {
            adjusted = true;
            const dist = Math.sqrt(distSq);
            const nx = dist > 0.0001 ? dx / dist : a.team === 'blue' ? 1 : -1;
            const ny = dist > 0.0001 ? dy / dist : 0;
            const push = minSep - dist + 0.001;
            a.x = Math.max(bounds.minX, Math.min(bounds.maxX, a.x + nx * push));
            a.y = Math.max(bounds.minY, Math.min(bounds.maxY, a.y + ny * push));
          }
        }
      }

      for (let j = i + 1; j < players.length; j++) {
        const b = players[j];
        if (!isDeathmatchSolidCollider(b)) continue;
        const minSep = ra + getDeathmatchColliderRadius(b);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < minSep * minSep) {
          adjusted = true;
          const dist = Math.sqrt(distSq);
          let nx: number;
          let ny: number;
          if (dist > 0.0001) {
            nx = dx / dist;
            ny = dy / dist;
          } else {
            const ang = ((a.id * 2.13 + b.id * 0.91) % (Math.PI * 2));
            nx = Math.cos(ang);
            ny = Math.sin(ang);
          }
          const halfPush = (minSep - dist) * 0.5 + 0.0005;
          a.x = Math.max(bounds.minX, Math.min(bounds.maxX, a.x - nx * halfPush));
          a.y = Math.max(bounds.minY, Math.min(bounds.maxY, a.y - ny * halfPush));
          b.x = Math.max(bounds.minX, Math.min(bounds.maxX, b.x + nx * halfPush));
          b.y = Math.max(bounds.minY, Math.min(bounds.maxY, b.y + ny * halfPush));
        }
      }
    }
    if (!adjusted) break;
  }
}

export function isRespawnPreAppear(player: PlayerStats): boolean {
  const animTimer = player.respawnAnimTimer || 0;
  if (animTimer <= 0) return false;
  const dur = player.respawnAnimDuration || DEATHMATCH_RESPAWN_ANIM_SECONDS;
  const elapsed = dur - animTimer;
  return elapsed < DEATHMATCH_RESPAWN_LEAD_IN_SECONDS;
}

export function cancelSpawnProtection(_player: PlayerStats, _dm?: DeathmatchRuntimeState): void {
  // Post-respawn immortality, blinking, and body-color particles persist for the full 5s duration.
}

export function isPlayerOverlappingContinuousBomb(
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

export function hasBombTooClose(
  bombs: BombEntity[],
  x: number,
  y: number,
  minDist = 0.78
): boolean {
  const minDistSq = minDist * minDist;
  for (let i = 0; i < bombs.length; i++) {
    const b = bombs[i];
    if (b.isFlying || b.isHeld) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy < minDistSq) return true;
  }
  return false;
}

export function computeDmBombOverlappingPlayers(state: GameState, bx: number, by: number): number[] {
  const overlapping: number[] = [];
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.isAlive && isPlayerOverlappingContinuousBomb(p.x, p.y, bx, by, 0.04)) {
      overlapping.push(p.id);
    }
  }
  return overlapping;
}

export function destroyDeathmatchItemsNearPoint(
  state: GameState,
  fx: number,
  fy: number,
  radius = 0.72
): void {
  if (state.settings.bombsDestroyItems === false) return;
  const keys = state.activeItemKeys;
  if (!keys || keys.length === 0) return;
  const radSq = radius * radius;
  for (let i = keys.length - 1; i >= 0; i--) {
    const key = keys[i];
    const gx = key & 255;
    const gy = key >> 8;
    const dx = gx - fx;
    const dy = gy - fy;
    if (dx * dx + dy * dy < radSq) {
      setGridCellItem(state, gx, gy, null);
    }
  }
}

export function chainBombsNearPoint(
  state: GameState,
  fx: number,
  fy: number,
  triggerOwnerId?: number,
  radius = 0.72
): void {
  const radSq = radius * radius;
  for (let i = 0; i < state.bombs.length; i++) {
    const b = state.bombs[i];
    if (b.isFlying || b.isHeld) continue;
    const dx = b.x - fx;
    const dy = b.y - fy;
    if (dx * dx + dy * dy < radSq) {
      if (triggerOwnerId != null && b.chainOwnerId == null) {
        b.chainOwnerId = triggerOwnerId;
      }
      if (b.isSproutMine) {
        b.sproutMineArmed = false;
      }
      if (b.timer > 0.06) {
        b.timer = 0.06;
      }
    }
  }
}
