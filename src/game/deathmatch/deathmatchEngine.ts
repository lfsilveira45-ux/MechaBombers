import {
  BASE_SPEED,
  BOMB_FUSE_TIME,
  FLAME_DURATION,
  getCharacterBombColor,
} from '../constants';
import { sound } from '../../audio/soundEngine';
import {
  BOMB_OVERLAP_THRESHOLD,
  GameState,
  PLAYER_RADIUS,
  getCols,
  getRows,
  setGridCellItem,
} from '../engine/types';
import { checkCurseTransfers, collectItem } from '../engine/movementSystem';
import { firePakupakuMissile, fireBazookaBlast } from '../engine/abilitySystem';
import {
  BombEntity,
  Direction,
  FlameCell,
  MountType,
  PlayerStats,
  PowerUpType,
} from '../types';
import { getDeathmatchArenaDefinition } from './arenaRegistry';
import {
  DEATHMATCH_RESPAWN_ANIM_SECONDS,
  DEATHMATCH_RESPAWN_LEAD_IN_SECONDS,
  DEATHMATCH_RESPAWN_SECONDS,
  DEATHMATCH_SPAWN_SHIELD_SECONDS,
  DEATHMATCH_SPAWN_WARNING_SECONDS,
  DEFENSE_SHIELD_INTERVAL_SEC,
  DEFENSE_SHIELD_OPEN_DURATION_SEC,
  DEFENSE_TOWER_COLLIDER_RADIUS,
  DeathmatchDamageSource,
  DeathmatchRuntimeState,
  KillAttributionEvent,
  TeamId,
} from './types';
import {
  clampDropsPerRain,
  getEnabledDeathmatchItems,
  getEnabledDeathmatchMounts,
} from './validation';

const CARDINAL_DIRS: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
  { dx: 0, dy: -1, dir: 'up' },
  { dx: 0, dy: 1, dir: 'down' },
  { dx: -1, dy: 0, dir: 'left' },
  { dx: 1, dy: 0, dir: 'right' },
];

const PRISMATIC_DIAG_DIRS: ReadonlyArray<{ dx: number; dy: number; angle: number; dir: Direction }> = [
  { dx: -1, dy: -1, angle: Math.PI * 0.75, dir: 'up_left' },
  { dx: 1, dy: -1, angle: Math.PI * 1.25, dir: 'up_right' },
  { dx: -1, dy: 1, angle: Math.PI * 0.25, dir: 'down_left' },
  { dx: 1, dy: 1, angle: Math.PI * 1.75, dir: 'down_right' },
];

export const DEATHMATCH_UNMOUNTED_RADIUS = 0.30;
export const DEATHMATCH_MOUNTED_RADIUS = 0.42;
export const DEATHMATCH_KILL_FEED_DURATION_SEC = 3.0;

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

function findPlayerById(players: PlayerStats[], id: number | null | undefined): PlayerStats | undefined {
  if (id == null) return undefined;
  for (let i = 0; i < players.length; i++) {
    if (players[i].id === id) return players[i];
  }
  return undefined;
}

function getFacingVector(dir: Direction): { dx: number; dy: number; ndx: number; ndy: number } {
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

function directionFromVector(vx: number, vy: number): Direction {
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

function clampToArenaBounds(
  state: GameState,
  x: number,
  y: number,
  pad = 0
): { x: number; y: number } {
  const cols = getCols(state);
  const rows = getRows(state);
  const dm = state.deathmatch;
  const arenaDef = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow');
  const bounds = arenaDef.getBounds(cols, rows);
  return {
    x: Math.max(bounds.minX + pad, Math.min(bounds.maxX - pad, x)),
    y: Math.max(bounds.minY + pad, Math.min(bounds.maxY - pad, y)),
  };
}

function isDefenseFriendlyFireDisabled(state: GameState): boolean {
  return state.deathmatch?.modeVariant === 'defense';
}

function getDefenseTowersList(state: GameState) {
  const def = state.deathmatch?.defense;
  if (!def) return [];
  return [def.towers.blue, def.towers.red];
}

export function triggerDefenseCoinToss(state: GameState): boolean {
  const coin = state.deathmatch?.defense?.coinToss;
  if (!coin || coin.phase !== 'waiting_toss') return false;
  coin.phase = 'spinning';
  coin.phaseTimer = coin.spinDuration;
  sound.playGloveThrow();
  return true;
}

function damageDefenseTower(
  state: GameState,
  targetTeam: TeamId,
  attackerId: number | null,
  attackKey: string,
  damage: number,
  cooldownSec = 1.0
): boolean {
  const dm = state.deathmatch;
  const defense = dm?.defense;
  if (!dm || !defense || state.roundState !== 'active') return false;
  const tower = defense.towers[targetTeam];
  if (!tower || !tower.shieldOpen || tower.hp <= 0) return false;
  if (attackerId == null) return false;
  const attacker = findPlayerById(state.players, attackerId);
  // Towers NEVER take damage from defenders
  if (!attacker || !attacker.team || attacker.team === tower.team) return false;
  if ((tower.hitSourceTimers[attackKey] ?? 0) > 0) return false;

  tower.hitSourceTimers[attackKey] = cooldownSec;
  tower.hp = Math.max(0, tower.hp - damage);
  tower.lastHitFlashTimer = 0.25;
  sound.playMountHit();

  if (tower.hp <= 0) {
    const winner: TeamId = tower.team === 'blue' ? 'red' : 'blue';
    dm.winnerTeam = winner;
    defense.destroyedTowerTeam = tower.team;
    defense.destructionElapsed = 0;
    defense.winnerAnnounced = false;
    state.roundState = 'match_over';
    state.roundStateTimer = 4.35;
    sound.stopMusic();
    sound.playTowerCrystalOverload();
  }
  return true;
}

function resolveDeathmatchSpotAgainstSolidPlayers(
  state: GameState,
  actor: PlayerStats,
  x: number,
  y: number,
  pad = 0.08
): { x: number; y: number } {
  let cur = clampToArenaBounds(state, x, y, pad);
  const rActor = getDeathmatchColliderRadius(actor);
  const towers = getDefenseTowersList(state);

  for (let iter = 0; iter < 3; iter++) {
    for (let t = 0; t < towers.length; t++) {
      const tw = towers[t];
      const minSep = rActor + DEFENSE_TOWER_COLLIDER_RADIUS;
      const dx = cur.x - tw.x;
      const dy = cur.y - tw.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minSep * minSep) {
        const dist = Math.sqrt(distSq);
        const nx = dist > 0.0001 ? dx / dist : actor.team === 'blue' ? 1 : -1;
        const ny = dist > 0.0001 ? dy / dist : 0;
        const push = minSep - dist + 0.005;
        cur = clampToArenaBounds(state, cur.x + nx * push, cur.y + ny * push, pad);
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

function advancePathAvoidingSolidPlayers(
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
  const stepSize = 0.2;
  const steps = Math.max(1, Math.ceil(maxDistance / stepSize));

  let safeX = startX;
  let safeY = startY;

  for (let s = 1; s <= steps; s++) {
    const d = Math.min(maxDistance, s * stepSize);
    const nx = Math.max(bounds.minX + pad, Math.min(bounds.maxX - pad, startX + ndx * d));
    const ny = Math.max(bounds.minY + pad, Math.min(bounds.maxY - pad, startY + ndy * d));

    let blocked = false;
    const towers = getDefenseTowersList(state);
    for (let t = 0; t < towers.length; t++) {
      const tw = towers[t];
      const minSep = rActor + DEFENSE_TOWER_COLLIDER_RADIUS;
      const dx = nx - tw.x;
      const dy = ny - tw.y;
      if (dx * dx + dy * dy < minSep * minSep) {
        blocked = true;
        break;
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
  const towers = getDefenseTowersList(state);

  for (let iter = 0; iter < 3; iter++) {
    let adjusted = false;
    for (let i = 0; i < players.length; i++) {
      const a = players[i];
      if (!isDeathmatchSolidCollider(a)) continue;
      const ra = getDeathmatchColliderRadius(a);

      for (let t = 0; t < towers.length; t++) {
        const tw = towers[t];
        const minSep = ra + DEFENSE_TOWER_COLLIDER_RADIUS;
        const dx = a.x - tw.x;
        const dy = a.y - tw.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < minSep * minSep) {
          adjusted = true;
          const dist = Math.sqrt(distSq);
          const nx = dist > 0.0001 ? dx / dist : a.team === 'blue' ? 1 : -1;
          const ny = dist > 0.0001 ? dy / dist : 0;
          const push = minSep - dist + 0.001;
          a.x = Math.max(bounds.minX, Math.min(bounds.maxX, a.x + nx * push));
          a.y = Math.max(bounds.minY, Math.min(bounds.maxY, a.y + ny * push));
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

function nextFlameKey(dm: DeathmatchRuntimeState): number {
  const key = dm.nextFlameRenderKey++;
  if (dm.nextFlameRenderKey > 2_000_000_000) {
    dm.nextFlameRenderKey = 1;
  }
  return key;
}

function isPlayerOverlappingContinuousBomb(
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

function hasBombTooClose(bombs: BombEntity[], x: number, y: number, minDist = 0.78): boolean {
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

function computeDmBombOverlappingPlayers(state: GameState, bx: number, by: number): number[] {
  const overlapping: number[] = [];
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.isAlive && isPlayerOverlappingContinuousBomb(p.x, p.y, bx, by, 0.04)) {
      overlapping.push(p.id);
    }
  }
  return overlapping;
}

function collectDeathmatchItemAt(state: GameState, player: PlayerStats, gx: number, gy: number): void {
  const cell = state.grid[gy]?.[gx];
  if (!cell || !cell.item) return;
  const dm = state.deathmatch;

  if (cell.item === 'egg') {
    if (player.mount !== null) {
      return;
    }
    const enabledMounts = dm ? getEnabledDeathmatchMounts(dm.mountEggConfig) : [];
    const pool: MountType[] =
      enabledMounts.length > 0 ? enabledMounts : ['blue_raptor'];
    const randomMount = pool[Math.floor(Math.random() * pool.length)];

    player.mount = randomMount;
    player.isElevatedOnBlock = false;
    player.mountingTimer = 0.55;
    player.mountMaxCooldown =
      randomMount === 'blue_raptor' ? 1.0 : 30.0;
    const savedCd = player.mountCooldowns?.[randomMount] ?? 0;
    player.mountCooldown = Math.min(player.mountMaxCooldown, Math.max(0, savedCd));
    setGridCellItem(state, gx, gy, null);
    sound.playMountPickup();
    return;
  }

  collectItem(player, cell.item);
  setGridCellItem(state, gx, gy, null);
}

function pickupDeathmatchItemsNearPlayer(state: GameState, player: PlayerStats): void {
  const keys = state.activeItemKeys;
  if (!keys || keys.length === 0) return;

  const pickupRadiusSq = 0.62 * 0.62;
  for (let i = keys.length - 1; i >= 0; i--) {
    const key = keys[i];
    const gx = key & 63;
    const gy = key >> 6;
    const dx = player.x - gx;
    const dy = player.y - gy;
    if (dx * dx + dy * dy <= pickupRadiusSq) {
      collectDeathmatchItemAt(state, player, gx, gy);
    }
  }
}

/**
 * Free 360° continuous planar movement (zero grid-snapping or corridor alignment)
 */
export function moveDeathmatchPlayer(
  state: GameState,
  player: PlayerStats,
  direction: Direction,
  deltaTime: number,
  speedScale = 1.0,
  analogX = 0,
  analogY = 0
): void {
  const isVektorPrep = Boolean(player.vektorPrepTimer && player.vektorPrepTimer > 0);
  const isHopperGroundPrep = Boolean(
    player.isHopping &&
      player.hopperJumpTimer !== undefined &&
      (player.hopperDuration || 1.85) - player.hopperJumpTimer <= 0.7
  );

  if (
    player.isAlive &&
    state.roundState === 'active' &&
    player.stunTimer <= 0 &&
    !(player.frozenTimer && player.frozenTimer > 0) &&
    player.isHeldByClamp == null &&
    !player.clampThrownFlight &&
    player.isHeldByGlove == null &&
    !player.punchedFlight &&
    !(player.umbraWarp && player.umbraWarp.phase !== 'fade') &&
    (isVektorPrep || isHopperGroundPrep)
  ) {
    const aimMag = Math.hypot(analogX, analogY);
    if (aimMag > 0.1) {
      const nextAngle = Math.atan2(analogX, analogY);
      player.specialAimAngle = nextAngle;
      player.direction = directionFromVector(analogX, analogY);
    } else if (direction !== 'none') {
      const nextAngle = getDeathmatchAngleFromDirection(direction);
      player.specialAimAngle = nextAngle;
      player.direction = direction;
    }
    if (isHopperGroundPrep && player.specialAimAngle !== undefined) {
      const aimNdx = Math.sin(player.specialAimAngle);
      const aimNdy = Math.cos(player.specialAimAngle);
      const target = clampToArenaBounds(
        state,
        (player.hopperStartX ?? player.x) + aimNdx * 8.0,
        (player.hopperStartY ?? player.y) + aimNdy * 8.0,
        0.15
      );
      player.hopperTargetX = target.x;
      player.hopperTargetY = target.y;
    }
    player.isMoving = false;
    return;
  }

  if (
    !player.isAlive ||
    state.roundState !== 'active' ||
    isRespawnPreAppear(player) ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0) ||
    player.isHopping ||
    (player.mountJumpTimer && player.mountJumpTimer > 0) ||
    Boolean(player.pendingMountAttack) ||
    player.isHeldByClamp != null ||
    player.clampThrownFlight ||
    player.isHeldByGlove != null ||
    player.punchedFlight ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    player.isMoving = false;
    return;
  }

  if (direction === 'none' && Math.hypot(analogX, analogY) < 0.05) {
    player.isMoving = false;
    return;
  }

  let vx = analogX;
  let vy = analogY;
  const analogMag = Math.hypot(vx, vy);

  if (analogMag > 0.05) {
    vx /= analogMag;
    vy /= analogMag;
  } else {
    if (direction.includes('up')) vy = -1;
    else if (direction.includes('down')) vy = 1;
    if (direction.includes('left')) vx = -1;
    else if (direction.includes('right')) vx = 1;
    const mag = Math.hypot(vx, vy);
    if (mag <= 0) {
      player.isMoving = false;
      return;
    }
    vx /= mag;
    vy /= mag;
  }

  player.direction = analogMag > 0.05 ? directionFromVector(vx, vy) : direction;
  player.isMoving = true;

  // Update bomb overlap grace list before resolving collision
  for (let i = 0; i < state.bombs.length; i++) {
    const b = state.bombs[i];
    if (b.overlappingPlayerIds && b.overlappingPlayerIds.length > 0) {
      const idx = b.overlappingPlayerIds.indexOf(player.id);
      if (idx !== -1 && !isPlayerOverlappingContinuousBomb(player.x, player.y, b.x, b.y, 0.05)) {
        b.overlappingPlayerIds.splice(idx, 1);
      }
    }
  }

  let effectiveSpeed = player.speed * speedScale;
  if (player.hasTurboSpeed) effectiveSpeed *= 1.6;
  if (player.mount === 'blue_raptor') effectiveSpeed += 1.4;
  else if (player.mount === 'golden_lion' || player.mount === 'shadow_panther') effectiveSpeed += 0.9;
  else if (player.mount) effectiveSpeed += 0.45;
  if (player.curseEffect === 'slow_slug') effectiveSpeed *= 0.48;
  else if (player.curseEffect === 'super_buff') effectiveSpeed *= 1.45;

  const step = effectiveSpeed * deltaTime;
  const cols = getCols(state);
  const rows = getRows(state);
  const arenaDef = getDeathmatchArenaDefinition(state.deathmatch?.arenaId || 'meadow');
  const bounds = arenaDef.getBounds(cols, rows);

  // Axis-separated continuous move + bomb & solid character/mount circle push resolution
  const rawNextX = Math.max(bounds.minX, Math.min(bounds.maxX, player.x + vx * step));
  const rawNextY = Math.max(bounds.minY, Math.min(bounds.maxY, player.y + vy * step));

  let curX = rawNextX;
  let curY = rawNextY;
  const actorSolid = isDeathmatchSolidCollider(player);
  const actorRadius = getDeathmatchColliderRadius(player);

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < state.bombs.length; i++) {
      const b = state.bombs[i];
      if (b.isFlying || b.isHeld || b.isSproutMine) continue;
      if (b.overlappingPlayerIds && b.overlappingPlayerIds.includes(player.id)) continue;

      const dx = curX - b.x;
      const dy = curY - b.y;
      const distSq = dx * dx + dy * dy;
      const minSep = PLAYER_RADIUS + 0.42;
      if (distSq < minSep * minSep) {
        // Kick bomb if player has bomb_kick and is moving toward bomb
        const intoDot = (b.x - player.x) * vx + (b.y - player.y) * vy;
        if (pass === 0 && player.hasKick && !b.isMoving && intoDot > 0.15) {
          b.isMoving = true;
          b.moveDirection = directionFromVector(b.x - player.x, b.y - player.y);
          b.moveSpeed = 8.0;
          sound.playBombKick();
        } else {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = minSep - dist;
            curX += (dx / dist) * push;
            curY += (dy / dist) * push;
          } else {
            curX -= vx * step;
            curY -= vy * step;
          }
        }
      }
    }

    const towers = getDefenseTowersList(state);
    for (let t = 0; t < towers.length; t++) {
      const tw = towers[t];
      const minSep = actorRadius + DEFENSE_TOWER_COLLIDER_RADIUS;
      const dx = curX - tw.x;
      const dy = curY - tw.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minSep * minSep) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minSep - dist;
          curX += (dx / dist) * push;
          curY += (dy / dist) * push;
        } else {
          curX -= vx * step;
          curY -= vy * step;
        }
      }
    }

    if (actorSolid) {
      for (let i = 0; i < state.players.length; i++) {
        const other = state.players[i];
        if (other.id === player.id || !isDeathmatchSolidCollider(other)) continue;
        const minSep = actorRadius + getDeathmatchColliderRadius(other);
        const dx = curX - other.x;
        const dy = curY - other.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < minSep * minSep) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = minSep - dist;
            curX += (dx / dist) * push;
            curY += (dy / dist) * push;
          } else {
            curX -= vx * step;
            curY -= vy * step;
          }
        }
      }
    }

    curX = Math.max(bounds.minX, Math.min(bounds.maxX, curX));
    curY = Math.max(bounds.minY, Math.min(bounds.maxY, curY));
  }

  player.x = curX;
  player.y = curY;

  pickupDeathmatchItemsNearPlayer(state, player);
  checkCurseTransfers(state);
}

/**
 * Place bomb at continuous position (zero cell-grid snapping)
 */
export function tryPlaceDeathmatchBomb(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const dm = state.deathmatch;
  const player = findPlayerById(state.players, playerId);
  if (
    !player ||
    !player.isAlive ||
    isRespawnPreAppear(player) ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0) ||
    player.isHeldByClamp != null ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    return false;
  }

  if (player.curseEffect === 'bomb_block') return false;

  const effectiveMaxBombs = player.novaBuffActive ? player.maxBombs + 1 : player.maxBombs;
  if (player.activeBombs >= effectiveMaxBombs) return false;

  const now = performance.now() * 0.001;
  if (player.echoCadenceActive && now - player.lastBombPlacedTime < 0.22) {
    return false;
  }
  player.lastBombPlacedTime = now;

  const clamped = clampToArenaBounds(state, player.x, player.y, 0.15);
  const bx = Math.round(clamped.x * 100) / 100;
  const by = Math.round(clamped.y * 100) / 100;

  if (hasBombTooClose(state.bombs, bx, by, 0.78)) return false;

  cancelSpawnProtection(player, dm);

  let fireRad = player.fireRadius;
  let isColossal = false;
  let isPrismatic = false;
  let isLightning = false;
  let isNovaEmpowered = false;
  let isEchoBomb = false;
  let bombTimer = BOMB_FUSE_TIME;
  let sourceAbilityOwnerId: number | undefined = undefined;
  let sourceAbilityType: string | undefined = undefined;

  if (player.character === 'bastion' && player.specialPrepared) {
    fireRad = Math.min(20, player.fireRadius * 2);
    isColossal = true;
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'bastion_colossal';
    player.specialPrepared = false;
  } else if (player.character === 'prism' && player.specialPrepared) {
    isPrismatic = true;
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'prism_x';
    player.specialPrepared = false;
  } else if (player.character === 'fuse' && player.specialPrepared) {
    bombTimer = 0.7;
    isLightning = true;
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'fuse_lightning';
    player.specialPrepared = false;
  } else if (player.character === 'echo' && player.specialPrepared) {
    isEchoBomb = true;
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'echo_bomb';
    player.specialPrepared = false;
  } else if (player.novaBuffActive) {
    fireRad = Math.min(18, Math.ceil(player.fireRadius * 1.5));
    isNovaEmpowered = true;
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'nova_core';
  } else if (player.echoCadenceActive) {
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'echo_cadence';
  }

  const bomb: BombEntity = {
    id: `dm_bomb_${Date.now()}_${Math.random()}`,
    x: bx,
    y: by,
    ownerId: player.id,
    fireRadius: fireRad,
    timer: bombTimer,
    isMoving: false,
    moveDirection: 'none',
    moveSpeed: 7.5,
    pierce: player.hasPierce,
    isRubber: player.hasRubber,
    bounceRemaining: player.hasRubber ? 4 : 0,
    overlappingPlayerIds: computeDmBombOverlappingPlayers(state, bx, by),
    colorHex: getCharacterBombColor(player.character),
    isColossal,
    isPrismatic,
    isLightning,
    isNovaEmpowered,
    isEchoBomb,
    sourceAbilityOwnerId,
    sourceAbilityType,
    plantedAtTime: dm?.elapsedSec ?? 0,
  };

  state.bombs.push(bomb);
  player.activeBombs++;
  sound.playBombDrop();
  return true;
}

export function handleDeathmatchBombButtonAction(
  state: GameState,
  playerId: number,
  isHeld: boolean
): boolean {
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || state.roundState !== 'active') return false;

  if (isHeld) {
    const justPressed = !player.isHoldingBombButton;
    player.isHoldingBombButton = true;
    if (justPressed) {
      return tryPlaceDeathmatchBomb(state, playerId);
    }
    return false;
  }

  player.isHoldingBombButton = false;
  return false;
}

export function handleDeathmatchGloveButtonAction(
  state: GameState,
  playerId: number,
  isPressed: boolean,
  isHeld: boolean
): boolean {
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || state.roundState !== 'active' || (player.vektorPrepTimer && player.vektorPrepTimer > 0)) return false;
  const dm = state.deathmatch;

  if (!isHeld && (player.heldBomb || player.heldPlayerId != null)) {
    cancelSpawnProtection(player, dm);
    throwDeathmatchHeldTarget(state, player);
    player.isHoldingGloveButton = false;
    return true;
  }

  if (isPressed && player.hasThrow && !player.heldBomb && player.heldPlayerId == null) {
    // 1. Try grab grounded bomb near feet
    for (let i = 0; i < state.bombs.length; i++) {
      const b = state.bombs[i];
      if (!b.isFlying && !b.isHeld && !b.isSproutMine) {
        const dx = b.x - player.x;
        const dy = b.y - player.y;
        if (dx * dx + dy * dy <= 0.72 * 0.72) {
          cancelSpawnProtection(player, dm);
          b.isHeld = true;
          b.isMoving = false;
          b.heldByPlayerId = player.id;
          player.heldBomb = b;
          player.isHoldingGloveButton = true;
          sound.playGloveGrab();
          return true;
        }
      }
    }
    // 2. Try grab adjacent opponent (or ally when FF enabled)
    for (let i = 0; i < state.players.length; i++) {
      const other = state.players[i];
      if (other.id === player.id || !other.isAlive || other.mount || other.isHeldByGlove != null) continue;
      if (isDefenseFriendlyFireDisabled(state) && other.team && player.team && other.team === player.team) continue;
      const dx = other.x - player.x;
      const dy = other.y - player.y;
      if (dx * dx + dy * dy <= 0.85 * 0.85) {
        cancelSpawnProtection(player, dm);
        player.heldPlayerId = other.id;
        player.heldPlayerTimer = 5.0;
        other.isHeldByGlove = player.id;
        player.isHoldingGloveButton = true;
        sound.playGloveGrab();
        return true;
      }
    }
  }

  player.isHoldingGloveButton = isHeld;
  return false;
}

function throwDeathmatchHeldTarget(state: GameState, player: PlayerStats): void {
  const { ndx, ndy } = getFacingVector(player.direction);
  const clampedTarget = clampToArenaBounds(state, player.x + ndx * 4.5, player.y + ndy * 4.5, 0.25);

  if (player.heldBomb) {
    const bomb = player.heldBomb;
    player.heldBomb = null;
    bomb.isHeld = false;
    bomb.heldByPlayerId = null;
    bomb.isFlying = true;
    bomb.flyTimer = 0;
    bomb.flyDuration = 0.45;
    bomb.flyStartX = player.x;
    bomb.flyStartY = player.y;
    bomb.flyTargetX = clampedTarget.x;
    bomb.flyTargetY = clampedTarget.y;
    bomb.flyDirX = ndx;
    bomb.flyDirY = ndy;
    bomb.flyThrowerId = player.id;
    bomb.flyLastHitPlayerId = null;
    bomb.flyArcHeight = 2.0;
    bomb.flyBounceHops = 0;
    sound.playGloveThrow();
    return;
  }

  if (player.heldPlayerId != null) {
    const target = findPlayerById(state.players, player.heldPlayerId);
    player.heldPlayerId = null;
    player.heldPlayerTimer = 0;
    if (target) {
      target.isHeldByGlove = null;
      target.punchedFlight = {
        timer: 0,
        duration: 0.45,
        startX: target.x,
        startY: target.y,
        targetX: clampedTarget.x,
        targetY: clampedTarget.y,
      };
      sound.playGloveThrow();
    }
  }
}

export function triggerDeathmatchPunchAction(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || player.abilityCooldown > 0 || player.stunTimer > 0 || (player.vektorPrepTimer && player.vektorPrepTimer > 0)) {
    return false;
  }
  if (!player.hasPunch) return false;

  cancelSpawnProtection(player, state.deathmatch);
  player.abilityCooldown = 0.38;
  player.punchAnimationTimer = 0.22;
  sound.playPunchSwing();

  const { ndx, ndy } = getFacingVector(player.direction);
  const reachCenterX = player.x + ndx * 0.9;
  const reachCenterY = player.y + ndy * 0.9;

  for (let i = 0; i < state.bombs.length; i++) {
    const b = state.bombs[i];
    if (b.isFlying || b.isHeld || b.isSproutMine) continue;
    const dx = b.x - reachCenterX;
    const dy = b.y - reachCenterY;
    if (dx * dx + dy * dy <= 0.85 * 0.85) {
      const target = clampToArenaBounds(state, b.x + ndx * 4.5, b.y + ndy * 4.5, 0.2);
      b.isMoving = false;
      b.isFlying = true;
      b.flyTimer = 0;
      b.flyDuration = 0.42;
      b.flyStartX = b.x;
      b.flyStartY = b.y;
      b.flyTargetX = target.x;
      b.flyTargetY = target.y;
      b.flyDirX = ndx;
      b.flyDirY = ndy;
      b.flyThrowerId = player.id;
      b.flyArcHeight = 1.9;
      b.flyBounceHops = 0;
      sound.playPunchImpact();
      return true;
    }
  }

  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (other.id === player.id || !other.isAlive || other.isInvulnerable) continue;
    if (isDefenseFriendlyFireDisabled(state) && other.team && player.team && other.team === player.team) continue;
    const dx = other.x - reachCenterX;
    const dy = other.y - reachCenterY;
    if (dx * dx + dy * dy <= 0.85 * 0.85) {
      const target = clampToArenaBounds(state, other.x + ndx * 4.0, other.y + ndy * 4.0, 0.15);
      other.stunTimer = 0.7;
      other.punchedFlight = {
        timer: 0,
        duration: 0.45,
        startX: other.x,
        startY: other.y,
        targetX: target.x,
        targetY: target.y,
      };
      sound.playPunchImpact();
      return true;
    }
  }

  return true;
}

export function executeDeathmatchVektorDash(state: GameState, player: PlayerStats): boolean {
  const aimAngle = player.specialAimAngle ?? getDeathmatchAngleFromDirection(player.direction);
  const ndx = Math.sin(aimAngle);
  const ndy = Math.cos(aimAngle);
  player.direction = directionFromVector(ndx, ndy);
  player.specialAimAngle = undefined;

  const originX = player.x;
  const originY = player.y;
  let lastX = originX;
  let lastY = originY;
  const rawPoints: Array<{ x: number; y: number }> = [];
  for (let step = 1; step <= 10; step++) {
    const p = clampToArenaBounds(state, originX + ndx * step, originY + ndy * step, 0.05);
    if (Math.hypot(p.x - lastX, p.y - lastY) < 0.25 && step > 1) break;
    lastX = p.x;
    lastY = p.y;
    rawPoints.push(p);
  }
  if (rawPoints.length === 0) {
    sound.playSpecialAbility('vektor');
    return false;
  }

  // Body collision: Vektor cannot teleport/pass through solid players/mounts/towers
  const safeBodyEnd = advancePathAvoidingSolidPlayers(
    state,
    player,
    originX,
    originY,
    ndx,
    ndy,
    Math.hypot(lastX - originX, lastY - originY),
    0.05
  );

  // Align the laser trail end strictly with Vektor's exact stopping point
  const finalEndX = safeBodyEnd.x;
  const finalEndY = safeBodyEnd.y;
  const finalTrailDist = Math.hypot(finalEndX - originX, finalEndY - originY);
  if (finalTrailDist < 0.15) {
    sound.playSpecialAbility('vektor');
    return false;
  }

  const points: Array<{ x: number; y: number }> = [];
  for (const pt of rawPoints) {
    if (Math.hypot(pt.x - originX, pt.y - originY) <= finalTrailDist + 0.05) {
      points.push(pt);
    }
  }
  if (
    points.length === 0 ||
    Math.hypot(points[points.length - 1].x - finalEndX, points[points.length - 1].y - finalEndY) > 0.2
  ) {
    points.push({ x: finalEndX, y: finalEndY });
  }

  const trailId = `dm_vtrail_${Date.now()}_${player.id}_${Math.random().toString(36).slice(2, 7)}`;

  for (const pt of points) {
    state.laserHazards.push({
      id: `dm_laser_${Date.now()}_${Math.random()}`,
      x: pt.x,
      y: pt.y,
      timer: 3.0,
      ownerId: player.id,
      trailId,
      startX: originX,
      startY: originY,
      endX: finalEndX,
      endY: finalEndY,
    });
    for (let pi = 0; pi < state.players.length; pi++) {
      const other = state.players[pi];
      if (other.id === player.id || !other.isAlive) continue;
      const dx = other.x - pt.x;
      const dy = other.y - pt.y;
      if (dx * dx + dy * dy < 0.45 * 0.45) {
        applyDeathmatchDamage(state, other, player.id, 'laser', true);
      }
    }
  }

  player.vektorDashStartX = originX;
  player.vektorDashStartY = originY;
  player.x = finalEndX;
  player.y = finalEndY;
  player.vektorDashTimer = 0.35;
  sound.playSpecialAbility('vektor');
  return true;
}

function triggerDeathmatchAegisShieldBurst(state: GameState, player: PlayerStats): void {
  const burstRadius = 2.25;
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (other.id === player.id || !other.isAlive) continue;
    if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) continue;
    if (Math.hypot(other.x - player.x, other.y - player.y) <= burstRadius) {
      applyDeathmatchDamage(state, other, player.id, 'aegis_burst', true);
    }
  }
  const towers = getDefenseTowersList(state);
  const burstKey = `aegis_${Date.now()}_${player.id}`;
  for (let t = 0; t < towers.length; t++) {
    const tw = towers[t];
    if (Math.hypot(tw.x - player.x, tw.y - player.y) <= burstRadius + DEFENSE_TOWER_COLLIDER_RADIUS) {
      damageDefenseTower(state, tw.team, player.id, burstKey, 40, 1.0);
    }
  }
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: `dm_aegis_burst_${Date.now()}_${player.id}_${Math.random()}`,
    type: 'aegis_burst',
    ownerId: player.id,
    x: player.x,
    y: player.y,
    radius: burstRadius,
    timer: 0,
    duration: 0.58,
  });
  sound.playSpecialAbility('aegis');
  sound.playExplosion();
}

export function triggerDeathmatchSpecialAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const dm = state.deathmatch;
  const player = findPlayerById(state.players, playerId);
  if (
    !player ||
    !player.isAlive ||
    isRespawnPreAppear(player) ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0) ||
    player.isHeldByClamp != null ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    return false;
  }
  if (player.specialCooldown > 0 && !(player.character === 'clamp' && player.clampHeldTarget)) {
    return false;
  }

  cancelSpawnProtection(player, dm);
  const { ndx, ndy } = getFacingVector(player.direction);

  switch (player.character) {
    case 'vektor': {
      player.vektorPrepTimer = 2.0;
      player.vektorPrepDuration = 2.0;
      player.specialAimAngle = getDeathmatchAngleFromDirection(player.direction);
      player.isMoving = false;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playSpecialAbility('vektor');
      return true;
    }

    case 'bastion': {
      const pos = clampToArenaBounds(state, player.x, player.y, 0.15);
      if (hasBombTooClose(state.bombs, pos.x, pos.y, 0.75)) return false;
      state.bombs.push({
        id: `dm_volcano_${Date.now()}_${Math.random()}`,
        x: pos.x,
        y: pos.y,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: BOMB_FUSE_TIME,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 7.5,
        pierce: player.hasPierce,
        isVolcanoBomb: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'bastion_volcano',
        overlappingPlayerIds: computeDmBombOverlappingPlayers(state, pos.x, pos.y),
        colorHex: getCharacterBombColor(player.character),
      });
      player.activeBombs++;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playBombDrop();
      return true;
    }

    case 'sprout': {
      const pos = clampToArenaBounds(state, player.x, player.y, 0.15);
      state.bombs.push({
        id: `dm_mine_${Date.now()}_${Math.random()}`,
        x: pos.x,
        y: pos.y,
        ownerId: player.id,
        fireRadius: Math.max(2, player.fireRadius),
        timer: 30.0,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 0,
        pierce: true,
        isSproutMine: true,
        sproutMineArmed: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'sprout_mine',
        colorHex: getCharacterBombColor(player.character),
      });
      player.specialCooldown = player.specialMaxCooldown;
      sound.playBombDrop();
      return true;
    }

    case 'prism': {
      player.specialPrepared = true;
      player.specialCooldown = player.specialMaxCooldown;
      return true;
    }

    case 'fuse': {
      const pos = clampToArenaBounds(state, player.x, player.y, 0.15);
      if (hasBombTooClose(state.bombs, pos.x, pos.y, 0.75)) return false;
      state.bombs.push({
        id: `dm_shock_${Date.now()}_${Math.random()}`,
        x: pos.x,
        y: pos.y,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: 0.9,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 7.5,
        pierce: player.hasPierce,
        isElectricShockBomb: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'fuse_shock',
        overlappingPlayerIds: computeDmBombOverlappingPlayers(state, pos.x, pos.y),
        colorHex: getCharacterBombColor(player.character),
      });
      player.activeBombs++;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playBombDrop();
      return true;
    }

    case 'aegis': {
      player.isShieldedByAegis = true;
      player.specialActiveTimer = 3.5;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playSpecialAbility('aegis');
      return true;
    }

    case 'hopper': {
      const aimAngle = getDeathmatchAngleFromDirection(player.direction);
      player.specialAimAngle = aimAngle;
      const target = clampToArenaBounds(
        state,
        player.x + Math.sin(aimAngle) * 8.0,
        player.y + Math.cos(aimAngle) * 8.0,
        0.15
      );
      player.isHopping = true;
      player.hopperDuration = 1.85;
      player.hopperJumpTimer = 1.85;
      player.hopperStartX = player.x;
      player.hopperStartY = player.y;
      player.hopperTargetX = target.x;
      player.hopperTargetY = target.y;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playSpecialAbility('hopper');
      return true;
    }

    case 'echo': {
      player.specialPrepared = true;
      player.specialCooldown = player.specialMaxCooldown;
      return true;
    }

    case 'clamp': {
      if (player.clampHeldTarget) {
        const held = player.clampHeldTarget;
        player.clampHeldTarget = null;
        player.clampHoldTimer = 0;
        player.clampThrowTimer = 0.25;
        player.specialCooldown = player.isAi ? 12.0 : 0.0;
        const target = clampToArenaBounds(state, player.x + ndx * 9.0, player.y + ndy * 9.0, 0.2);

        if (held.type === 'bomb') {
          const bomb = state.bombs.find((b) => b.id === held.id);
          if (bomb) {
            bomb.isHeld = false;
            bomb.heldByPlayerId = null;
            bomb.isFlying = true;
            bomb.flyTimer = 0;
            bomb.flyDuration = 0.52;
            bomb.flyStartX = player.x + ndx * 0.7;
            bomb.flyStartY = player.y + ndy * 0.7;
            bomb.flyTargetX = target.x;
            bomb.flyTargetY = target.y;
            bomb.flyDirX = ndx;
            bomb.flyDirY = ndy;
            bomb.flyThrowerId = player.id;
            bomb.flyArcHeight = 2.4;
            bomb.flyBounceHops = 0;
            sound.playClampThrow();
          }
        } else if (typeof held.id === 'number') {
          const victim = findPlayerById(state.players, held.id);
          if (victim) {
            victim.isHeldByClamp = null;
            victim.clampThrownFlight = {
              timer: 0,
              duration: 0.6,
              startX: player.x + ndx * 0.7,
              startY: player.y + ndy * 0.7,
              targetX: target.x,
              targetY: target.y,
            };
            sound.playClampThrow();
          }
        }
        return true;
      }

      // Try grab bomb or player in front cone within 2.0u
      player.clampGrabTimer = 0.22;
      for (let i = 0; i < state.bombs.length; i++) {
        const b = state.bombs[i];
        if (b.isFlying || b.isHeld || b.isSproutMine) continue;
        const dx = b.x - player.x;
        const dy = b.y - player.y;
        if (dx * dx + dy * dy <= 2.1 * 2.1 && dx * ndx + dy * ndy > -0.2) {
          b.isHeld = true;
          b.heldByPlayerId = player.id;
          player.clampHeldTarget = { type: 'bomb', id: b.id };
          player.clampHoldTimer = 5.0;
          sound.playClampGrab();
          return true;
        }
      }
      for (let i = 0; i < state.players.length; i++) {
        const other = state.players[i];
        if (other.id === player.id || !other.isAlive || other.isHeldByClamp != null) continue;
        if (isDefenseFriendlyFireDisabled(state) && other.team && player.team && other.team === player.team) continue;
        const dx = other.x - player.x;
        const dy = other.y - player.y;
        if (dx * dx + dy * dy <= 2.1 * 2.1 && dx * ndx + dy * ndy > -0.2) {
          other.isHeldByClamp = player.id;
          player.clampHeldTarget = { type: 'player', id: other.id };
          player.clampHoldTimer = 5.0;
          sound.playClampGrab();
          return true;
        }
      }
      return false;
    }

    case 'nova': {
      const pos = clampToArenaBounds(state, player.x, player.y, 0.15);
      if (hasBombTooClose(state.bombs, pos.x, pos.y, 0.75)) return false;
      state.bombs.push({
        id: `dm_nova_${Date.now()}_${Math.random()}`,
        x: pos.x,
        y: pos.y,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: BOMB_FUSE_TIME,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 7.5,
        pierce: player.hasPierce,
        isNovaSolarBomb: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'nova_solar',
        overlappingPlayerIds: computeDmBombOverlappingPlayers(state, pos.x, pos.y),
        colorHex: getCharacterBombColor(player.character),
      });
      player.activeBombs++;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playBombDrop();
      return true;
    }
  }

  return false;
}

function executeDeathmatchPakupakuMissile(state: GameState, player: PlayerStats): void {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountProjectiles) state.mountProjectiles = [];
  const spawnX = player.x + ndx * 0.48;
  const spawnY = player.y + ndy * 0.48;
  state.mountProjectiles.push({
    id: `dm_missile_${Date.now()}_${Math.random()}`,
    type: 'missile',
    ownerId: player.id,
    x: spawnX,
    y: spawnY,
    startX: spawnX,
    startY: spawnY,
    dx: ndx,
    dy: ndy,
    speed: 9.8,
    maxDistance: 14.0,
    traveledDistance: 0,
    explodeRadius: 4,
    flightHeight: 0.99,
  });
  sound.playMountProjectileMissile(0);
  sound.playMissileJetThrust(0);
}

function executeDeathmatchMogumoguDrill(state: GameState, player: PlayerStats): void {
  const dm = state.deathmatch;
  const { ndx, ndy } = getFacingVector(player.direction);
  const dest = advancePathAvoidingSolidPlayers(
    state,
    player,
    player.x,
    player.y,
    ndx,
    ndy,
    1.4,
    0.1
  );
  player.x = dest.x;
  player.y = dest.y;

  for (const other of state.players) {
    if (!other.isAlive || other.id === player.id) continue;
    if (other.team && player.team && other.team === player.team) continue;
    const dist = Math.hypot(other.x - player.x, other.y - player.y);
    if (dist <= 1.35) {
      applyDeathmatchDamage(state, other, player.id, 'mount_shadow', true);
    }
  }
  const drillTowers = getDefenseTowersList(state);
  const drillKey = `drill_${player.id}_${Math.floor((dm?.elapsedSec ?? 0) * 10)}`;
  for (let t = 0; t < drillTowers.length; t++) {
    const tw = drillTowers[t];
    if (Math.hypot(tw.x - player.x, tw.y - player.y) <= DEFENSE_TOWER_COLLIDER_RADIUS + 1.35) {
      damageDefenseTower(state, tw.team, player.id, drillKey, 45, 0.8);
    }
  }

  for (let i = 0; i < state.bombs.length; i++) {
    const b = state.bombs[i];
    if (!b.isFlying && !b.isHeld && !b.isSproutMine) {
      const dx = b.x - player.x;
      const dy = b.y - player.y;
      if (dx * dx + dy * dy <= 1.2 * 1.2) {
        b.isMoving = true;
        b.moveDirection = directionFromVector(ndx, ndy);
        b.moveSpeed = 8.5;
      }
    }
  }
}

function executeDeathmatchBazookaBlast(state: GameState, player: PlayerStats): void {
  const dm = state.deathmatch;
  const { ndx, ndy } = getFacingVector(player.direction);
  const startX = player.x + ndx;
  const startY = player.y + ndy;
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow').getBounds(cols, rows);
  const beamAttackId = `dm_bazooka_${Date.now()}_${Math.random()}`;
  let steps = 0;
  for (let r = 1; r <= 10; r++) {
    const fx = player.x + ndx * r;
    const fy = player.y + ndy * r;
    if (fx < bounds.minX - 0.3 || fx > bounds.maxX + 0.3 || fy < bounds.minY - 0.3 || fy > bounds.maxY + 0.3) {
      break;
    }
    steps = r;
    chainBombsNearPoint(state, fx, fy, player.id);
    destroyDeathmatchItemsNearPoint(state, fx, fy);
    state.flames.push({
      x: fx,
      y: fy,
      timer: FLAME_DURATION,
      isCenter: r === 1,
      flameType: r === 1 ? 'center' : r === 10 ? 'tip' : 'trail',
      direction: player.direction,
      sourceOwnerId: player.id,
      isSpecialAbilityFlame: true,
      isMountFlame: true,
      colorTheme: '#e879f9',
      distance: r - 1,
      originX: startX,
      originY: startY,
      staggerDelay: (r - 1) * 0.015,
      renderKey: dm ? nextFlameKey(dm) : undefined,
      attackId: beamAttackId,
    });
  }
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: beamAttackId,
    type: 'bazooka_beam',
    ownerId: player.id,
    x: player.x + ndx * 0.45,
    y: player.y + ndy * 0.45,
    dx: ndx,
    dy: ndy,
    radius: 0.45,
    length: Math.max(1.2, steps),
    timer: 0,
    duration: 0.65,
    direction: player.direction,
  });
  sound.playMountProjectilePlasma();
  sound.playExplosion();
}

function executeDeathmatchSolleonRoar(state: GameState, player: PlayerStats): void {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: `dm_solleon_${Date.now()}_${Math.random()}`,
    type: 'solleon_roar',
    ownerId: player.id,
    x: player.x + ndx * 0.42,
    y: player.y + ndy * 0.42,
    dx: ndx,
    dy: ndy,
    radius: 0.35,
    timer: 0,
    duration: 0.75,
    direction: player.direction,
  });
  sound.playMountAbility('golden_lion');
}

function executeDeathmatchBorealisFrost(state: GameState, player: PlayerStats): void {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: `dm_borealis_${Date.now()}_${Math.random()}`,
    type: 'borealis_frost',
    ownerId: player.id,
    x: player.x + ndx * 0.46,
    y: player.y + ndy * 0.46,
    dx: ndx,
    dy: ndy,
    radius: 4.5,
    timer: 0,
    duration: 0.75,
    direction: player.direction,
  });
  sound.playMountAbility('frost_dragon');
  sound.playMountProjectileFrost();
}

export function triggerDeathmatchMountAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const dm = state.deathmatch;
  const player = findPlayerById(state.players, playerId);
  if (
    !player ||
    !player.isAlive ||
    !player.mount ||
    isRespawnPreAppear(player) ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0) ||
    player.isHeldByClamp != null ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    return false;
  }
  if (player.mountCooldown > 0 || player.pendingMountAttack) return false;

  cancelSpawnProtection(player, dm);
  const { ndx, ndy } = getFacingVector(player.direction);

  switch (player.mount) {
    case 'blue_raptor': {
      // Tactical agility jump forward without instant teleportation
      const dest = advancePathAvoidingSolidPlayers(
        state,
        player,
        player.x,
        player.y,
        ndx,
        ndy,
        2.2,
        0.1
      );
      const jumpDur = 0.42;
      player.mountJumpStartX = player.x;
      player.mountJumpStartY = player.y;
      player.mountJumpTargetX = dest.x;
      player.mountJumpTargetY = dest.y;
      player.mountJumpTimer = jumpDur;
      player.mountJumpDuration = jumpDur;
      player.mountAbilityAnimationTimer = jumpDur;
      player.mountAbilityAnimDuration = jumpDur;
      player.mountCooldown = 1.0;
      player.mountMaxCooldown = 1.0;
      player.isMoving = false;
      sound.playMountAbility(player.mount);
      return true;
    }

    case 'green_turtle': {
      player.pendingMountAttack = { mount: 'green_turtle', timer: 0, duration: 0.42 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.85;
      player.mountAbilityAnimDuration = 0.85;
      player.isMoving = false;
      sound.playMountAbility(player.mount);
      return true;
    }

    case 'pink_digger': {
      player.pendingMountAttack = { mount: 'pink_digger', timer: 0, duration: 0.28 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.68;
      player.mountAbilityAnimDuration = 0.68;
      player.isMoving = false;
      sound.playMountAbility(player.mount);
      return true;
    }

    case 'red_flyer': {
      player.pendingMountAttack = { mount: 'red_flyer', timer: 0, duration: 0.42 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.95;
      player.mountAbilityAnimDuration = 0.95;
      player.isMoving = false;
      sound.playMountAbility(player.mount);
      return true;
    }

    case 'golden_lion': {
      player.pendingMountAttack = { mount: 'golden_lion', timer: 0, duration: 0.30 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.85;
      player.mountAbilityAnimDuration = 0.85;
      player.isMoving = false;
      return true;
    }

    case 'frost_dragon': {
      player.pendingMountAttack = { mount: 'frost_dragon', timer: 0, duration: 0.35 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.90;
      player.mountAbilityAnimDuration = 0.90;
      player.isMoving = false;
      return true;
    }

    case 'shadow_panther': {
      const dest = clampToArenaBounds(state, player.x + ndx * 3.4, player.y + ndy * 3.4, 0.15);
      const originX = player.x;
      const originY = player.y;
      player.umbraWarp = {
        phase: 'suck',
        timer: 0,
        duration: 1.0,
        originX,
        originY,
        targetX: dest.x,
        targetY: dest.y,
      };
      if (!state.mountEffects) state.mountEffects = [];
      state.mountEffects.push({
        id: `dm_umbra_${Date.now()}_${Math.random()}`,
        type: 'umbra_blackhole',
        ownerId: player.id,
        x: originX,
        y: originY,
        radius: 1.05,
        timer: 0,
        duration: 1.0,
        phase: 'suck',
      });
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 2.0;
      sound.playMountAbility(player.mount);
      return true;
    }
  }

  return false;
}

export function triggerDeathmatchPlayerAction(state: GameState, playerId: number): boolean {
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || state.roundState !== 'active') return false;
  if (player.hasPunch) return triggerDeathmatchPunchAction(state, playerId);
  if (player.mount) return triggerDeathmatchMountAbility(state, playerId);
  return triggerDeathmatchSpecialAbility(state, playerId);
}

function destroyDeathmatchItemsNearPoint(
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
    const gx = key & 63;
    const gy = key >> 6;
    const dx = gx - fx;
    const dy = gy - fy;
    if (dx * dx + dy * dy < radSq) {
      setGridCellItem(state, gx, gy, null);
    }
  }
}

function chainBombsNearPoint(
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

export function detonateDeathmatchBomb(state: GameState, bomb: BombEntity): void {
  const dm = state.deathmatch;
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow').getBounds(cols, rows);
  const owner = findPlayerById(state.players, bomb.ownerId);
  if (owner && !bomb.isSproutMine) {
    owner.activeBombs = Math.max(0, owner.activeBombs - 1);
  }

  const effectiveAttributionId =
    bomb.chainOwnerId ?? bomb.flyThrowerId ?? bomb.sourceAbilityOwnerId ?? bomb.ownerId;
  const isSpecial = Boolean(bomb.sourceAbilityOwnerId != null || bomb.isVolcanoBomb || bomb.isSproutMine || bomb.isElectricShockBomb || bomb.isNovaSolarBomb || bomb.isPrismatic || bomb.isEchoBomb);
  const colorTheme = bomb.isPrismatic
    ? 'prismatic'
    : bomb.isColossal
    ? 'colossal_red'
    : bomb.isElectricShockBomb
    ? 'electric_shock'
    : bomb.isNovaEmpowered || bomb.isNovaSolarBomb
    ? 'nova_core'
    : bomb.isLightning
    ? bomb.colorHex || getCharacterBombColor('fuse')
    : bomb.colorHex || (owner ? getCharacterBombColor(owner.character) : undefined);

  const spawnFlame = (
    fx: number,
    fy: number,
    dir: Direction,
    flameType: 'center' | 'trail' | 'tip',
    distance: number,
    isDiagonal = false,
    angle?: number
  ) => {
    chainBombsNearPoint(state, fx, fy, effectiveAttributionId);
    destroyDeathmatchItemsNearPoint(state, fx, fy);
    state.flames.push({
      x: fx,
      y: fy,
      timer: FLAME_DURATION,
      isCenter: flameType === 'center',
      flameType,
      direction: dir,
      sourceOwnerId: effectiveAttributionId,
      chainOwnerId: bomb.chainOwnerId,
      isSpecialAbilityFlame: isSpecial,
      isDiagonal,
      colorTheme,
      distance,
      angle,
      originX: bomb.x,
      originY: bomb.y,
      staggerDelay: distance * 0.032,
      renderKey: dm ? nextFlameKey(dm) : undefined,
      attackId: bomb.id,
    });

    if (bomb.isVolcanoBomb) {
      state.lavaHazards.push({
        id: `dm_lava_${Date.now()}_${Math.random()}`,
        x: fx,
        y: fy,
        timer: 7.0,
        ownerId: bomb.ownerId,
      });
    } else if (bomb.isElectricShockBomb) {
      state.shockHazards.push({
        id: `dm_shock_${Date.now()}_${Math.random()}`,
        x: fx,
        y: fy,
        timer: 5.0,
        ownerId: bomb.ownerId,
      });
    }
  };

  spawnFlame(bomb.x, bomb.y, 'down', 'center', 0);

  for (const d of CARDINAL_DIRS) {
    for (let r = 1; r <= bomb.fireRadius; r++) {
      const fx = bomb.x + d.dx * r;
      const fy = bomb.y + d.dy * r;
      if (fx < bounds.minX - 0.35 || fx > bounds.maxX + 0.35 || fy < bounds.minY - 0.35 || fy > bounds.maxY + 0.35) {
        break;
      }
      spawnFlame(fx, fy, d.dir, r === bomb.fireRadius ? 'tip' : 'trail', r);
    }
  }

  if (bomb.isPrismatic) {
    for (const d of PRISMATIC_DIAG_DIRS) {
      for (let r = 1; r <= bomb.fireRadius; r++) {
        const fx = bomb.x + d.dx * r;
        const fy = bomb.y + d.dy * r;
        if (fx < bounds.minX - 0.35 || fx > bounds.maxX + 0.35 || fy < bounds.minY - 0.35 || fy > bounds.maxY + 0.35) {
          break;
        }
        spawnFlame(fx, fy, d.dir, r === bomb.fireRadius ? 'tip' : 'trail', r, true, d.angle);
      }
    }
  }

  if (bomb.isNovaSolarBomb) {
    for (let m = 0; m < 3; m++) {
      const tx = Math.max(1, Math.min(cols - 2, Math.random() * (cols - 2)));
      const ty = Math.max(1, Math.min(rows - 2, Math.random() * (rows - 2)));
      state.meteorStrikes.push({
        id: `dm_meteor_${Date.now()}_${m}_${Math.random()}`,
        targetX: tx,
        targetY: ty,
        currentX: tx,
        currentY: ty,
        currentZ: 9.0,
        timer: 0,
        duration: 0.85,
        ownerId: bomb.ownerId,
      });
    }
  }

  if (bomb.isEchoBomb) {
    const rad = Math.max(2, bomb.fireRadius);
    const perimeterOrigins = [
      { x: bomb.x, y: Math.max(0.2, bounds.minY + 0.15), dx: 0, dy: 1, dir: 'down' as Direction },
      { x: bomb.x, y: Math.min(rows - 1.2, bounds.maxY - 0.15), dx: 0, dy: -1, dir: 'up' as Direction },
      { x: Math.max(0.2, bounds.minX + 0.15), y: bomb.y, dx: 1, dy: 0, dir: 'right' as Direction },
      { x: Math.min(cols - 1.2, bounds.maxX - 0.15), y: bomb.y, dx: -1, dy: 0, dir: 'left' as Direction },
    ];
    for (const po of perimeterOrigins) {
      for (let r = 0; r < rad; r++) {
        const fx = po.x + po.dx * r;
        const fy = po.y + po.dy * r;
        if (fx < bounds.minX - 0.3 || fx > bounds.maxX + 0.3 || fy < bounds.minY - 0.3 || fy > bounds.maxY + 0.3) {
          break;
        }
        spawnFlame(fx, fy, po.dir, r === rad - 1 ? 'tip' : r === 0 ? 'center' : 'trail', r);
      }
    }
  }

  sound.playExplosion();
  if (bomb.isVolcanoBomb || bomb.isColossal) {
    sound.playSpecialAbility('bastion');
  } else if (bomb.isElectricShockBomb || bomb.isLightning) {
    sound.playSpecialAbility('fuse');
  } else if (bomb.isNovaSolarBomb || bomb.isNovaEmpowered) {
    sound.playSpecialAbility('nova');
  } else if (bomb.isPrismatic) {
    sound.playSpecialAbility('prism');
  } else if (bomb.isEchoBomb) {
    sound.playSpecialAbility('echo');
  } else if (bomb.isSproutMine) {
    sound.playSpecialAbility('sprout');
  }
}

/**
 * Permanent Friendly Fire + Exact Kill Attribution & Scoring
 */
export function applyDeathmatchDamage(
  state: GameState,
  victim: PlayerStats,
  rawKillerId: number | null,
  source: DeathmatchDamageSource,
  allowSelfImmune = false
): 'ignored' | 'shielded' | 'killed' {
  const allowTimeoutBombKill = state.roundState === 'match_over' && Boolean(state.deathmatch?.timeOutActive);
  if (!victim.isAlive || (state.roundState !== 'active' && !allowTimeoutBombKill)) return 'ignored';

  // Spawn shield protects victim until timer expires or offensive action cancels it
  if ((victim.spawnProtectionTimer || 0) > 0) return 'ignored';
  if (victim.isInvulnerable && victim.invulnerableTimer > 0) return 'ignored';
  if (victim.isShieldedByAegis) return 'ignored';
  if (victim.vektorDashTimer && victim.vektorDashTimer > 0) return 'ignored';

  // Caster self-immunity applies ONLY to the caster themselves (never to teammates!)
  if (allowSelfImmune && rawKillerId != null && rawKillerId === victim.id) {
    return 'ignored';
  }

  // Friendly fire is disabled in Defensive Mode
  if (isDefenseFriendlyFireDisabled(state) && rawKillerId != null && rawKillerId !== victim.id) {
    const killer = findPlayerById(state.players, rawKillerId);
    if (killer && killer.team && victim.team && killer.team === victim.team) {
      return 'ignored';
    }
  }

  // Mount absorbs 1 hit cleanly
  if (victim.mount) {
    victim.mount = null;
    victim.pendingMountAttack = null;
    victim.mountAbilityAnimationTimer = 0;
    victim.mountAbilityAnimDuration = undefined;
    victim.isElevatedOnBlock = false;
    victim.isInvulnerable = true;
    victim.invulnerableTimer = 1.8;
    sound.playMountDeath();
    return 'shielded';
  }

  // Heart absorbs 1 hit cleanly
  if (victim.hasHeart) {
    victim.hasHeart = false;
    victim.isInvulnerable = true;
    victim.invulnerableTimer = 2.5;
    victim.heartSaved = true;
    victim.heartEffectTimer = 3.0;
    sound.playMountHit();
    return 'shielded';
  }

  // Lethal Elimination
  victim.isAlive = false;
  victim.deathTimer = 1.2;
  victim.respawnTimer = DEATHMATCH_RESPAWN_SECONDS;
  victim.respawnAnimTimer = 0;
  victim.isMoving = false;
  victim.mount = null;
  victim.pendingMountAttack = null;
  victim.mountAbilityAnimationTimer = 0;
  victim.mountAbilityAnimDuration = undefined;
  victim.isElevatedOnBlock = false;
  victim.stunTimer = 0;
  victim.frozenTimer = 0;
  victim.curseEffect = 'none';
  victim.curseTimer = 0;
  victim.diarrheaTimer = 0;
  victim.isShieldedByAegis = false;
  victim.specialActiveTimer = 0;
  victim.vektorPrepTimer = 0;
  victim.vektorDashTimer = 0;
  victim.specialAimAngle = undefined;
  victim.hasTurboSpeed = false;
  victim.novaBuffActive = false;
  victim.specialPrepared = false;

  if (victim.heldBomb) {
    const hb = victim.heldBomb;
    victim.heldBomb = null;
    hb.isHeld = false;
    hb.heldByPlayerId = null;
    hb.x = victim.x;
    hb.y = victim.y;
    hb.timer = Math.min(hb.timer, 0.5);
  }
  if (victim.clampHeldTarget) {
    if (victim.clampHeldTarget.type === 'bomb') {
      const b = state.bombs.find((bomb) => bomb.id === victim.clampHeldTarget?.id);
      if (b) {
        b.isHeld = false;
        b.heldByPlayerId = null;
      }
    } else if (typeof victim.clampHeldTarget.id === 'number') {
      const heldP = findPlayerById(state.players, victim.clampHeldTarget.id);
      if (heldP) heldP.isHeldByClamp = null;
    }
    victim.clampHeldTarget = null;
  }

  const dm = state.deathmatch;
  if (dm) {
    const killer = findPlayerById(state.players, rawKillerId);
    const killerId = killer ? killer.id : null;
    const victimTeam: TeamId = victim.team || 'blue';
    const killerTeam: TeamId | null = killer?.team || null;

    const isSelfKill = killerId === null || killerId === victim.id;
    const isFriendlyFire = !isSelfKill && killerTeam === victimTeam;
    const pointsAwarded: 0 | 1 = !isSelfKill && !isFriendlyFire && killerTeam ? 1 : 0;

    const vStats = dm.playerStats[victim.id];
    if (vStats) {
      vStats.deaths++;
      vStats.respawnTimer = DEATHMATCH_RESPAWN_SECONDS;
      vStats.spawnProtectionTimer = 0;
      vStats.lastKillerId = killerId;
      vStats.lastDamageSource = source;
    }

    if (isSelfKill) {
      if (vStats) vStats.selfKills++;
    } else if (isFriendlyFire && killerId != null) {
      const kStats = dm.playerStats[killerId];
      if (kStats) kStats.friendlyFireKills++;
    } else if (killerId != null && killerTeam) {
      const kStats = dm.playerStats[killerId];
      if (kStats) kStats.kills++;
      dm.teamScores[killerTeam] += 1;
    }

    const evt: KillAttributionEvent = {
      id: `kill_${dm.totalEventsCount + 1}_${victim.id}`,
      victimId: victim.id,
      killerId,
      victimTeam,
      killerTeam,
      damageSource: source,
      timestamp: dm.elapsedSec,
      pointsAwarded,
      isFriendlyFire,
      isSelfKill,
    };
    dm.totalEventsCount++;
    dm.killFeed.unshift(evt);
    if (dm.killFeed.length > 18) dm.killFeed.length = 18;
  }

  sound.playPlayerDie();
  return 'killed';
}

function findSafeRespawnPosition(state: GameState, player: PlayerStats): { x: number; y: number } {
  const cols = getCols(state);
  const rows = getRows(state);
  const dm = state.deathmatch;
  const arenaDef = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow');
  const bounds = arenaDef.getBounds(cols, rows);
  const team: TeamId = player.team || 'blue';
  const zone = arenaDef.getTeamSpawnZone(team, cols, rows);

  // In Defensive Mode, every character respawns strictly on their side in front of their own tower
  if (dm?.modeVariant === 'defense' && dm.defense) {
    const ownTower = dm.defense.towers[team];
    const dirSign = team === 'blue' ? 1 : -1;
    const dxOffsets = [1.65, 2.25, 1.35];
    const dyOffsets = [0, -1.05, 1.05, -2.0, 2.0, -2.9, 2.9];
    const towerCandidates: Array<{ x: number; y: number; priorityBonus: number }> = [];

    for (let xi = 0; xi < dxOffsets.length; xi++) {
      for (let yi = 0; yi < dyOffsets.length; yi++) {
        const cx = Math.max(bounds.minX + 0.5, Math.min(bounds.maxX - 0.5, ownTower.x + dirSign * dxOffsets[xi]));
        const cy = Math.max(bounds.minY + 0.5, Math.min(bounds.maxY - 0.5, ownTower.y + dyOffsets[yi]));
        // Small preference for center-front slots when equally safe
        const priorityBonus = -xi * 0.12 - Math.abs(dyOffsets[yi]) * 0.05;
        towerCandidates.push({ x: cx, y: cy, priorityBonus });
      }
    }

    let bestTowerX = Math.max(bounds.minX + 0.5, Math.min(bounds.maxX - 0.5, ownTower.x + dirSign * 1.65));
    let bestTowerY = Math.max(bounds.minY + 0.5, Math.min(bounds.maxY - 0.5, ownTower.y));
    let bestTowerScore = -Infinity;

    for (const c of towerCandidates) {
      let minHazardDist = Infinity;
      for (const p of state.players) {
        if (p.id !== player.id && p.isAlive) {
          const d = Math.hypot(p.x - c.x, p.y - c.y);
          if (d < minHazardDist) minHazardDist = d;
        }
      }
      for (const b of state.bombs) {
        const d = Math.hypot(b.x - c.x, b.y - c.y);
        if (d < minHazardDist) minHazardDist = d;
      }
      for (const f of state.flames) {
        const d = Math.hypot(f.x - c.x, f.y - c.y);
        if (d < minHazardDist) minHazardDist = d;
      }
      for (const l of state.lavaHazards) {
        const d = Math.hypot(l.x - c.x, l.y - c.y);
        if (d < minHazardDist) minHazardDist = d;
      }
      for (const s of state.shockHazards) {
        const d = Math.hypot(s.x - c.x, s.y - c.y);
        if (d < minHazardDist) minHazardDist = d;
      }
      for (const lz of state.laserHazards) {
        const d = Math.hypot(lz.x - c.x, lz.y - c.y);
        if (d < minHazardDist) minHazardDist = d;
      }

      const clampedSafety = Number.isFinite(minHazardDist) ? Math.min(minHazardDist, 2.6) : 2.6;
      const score = clampedSafety + c.priorityBonus;
      if (score > bestTowerScore) {
        bestTowerScore = score;
        bestTowerX = c.x;
        bestTowerY = c.y;
      }
    }

    return {
      x: Math.round(bestTowerX * 100) / 100,
      y: Math.round(bestTowerY * 100) / 100,
    };
  }

  let bestX = team === 'blue' ? 2.0 : cols - 3.0;
  let bestY = rows * 0.5;
  let bestScore = -Infinity;

  // Candidate grid: 60% inside own team half + 40% across full arena fallback
  const candidates: Array<{ x: number; y: number; homeBonus: number }> = [];
  for (let i = 0; i < 24; i++) {
    const cx = zone.minX + Math.random() * Math.max(1, zone.maxX - zone.minX);
    const cy = zone.minY + Math.random() * Math.max(1, zone.maxY - zone.minY);
    candidates.push({ x: cx, y: cy, homeBonus: 1.5 });
  }
  for (let i = 0; i < 16; i++) {
    const cx = bounds.minX + 0.75 + Math.random() * Math.max(1, bounds.maxX - bounds.minX - 1.5);
    const cy = bounds.minY + 0.75 + Math.random() * Math.max(1, bounds.maxY - bounds.minY - 1.5);
    candidates.push({ x: cx, y: cy, homeBonus: 0 });
  }

  for (const c of candidates) {
    let minHazardDist = Infinity;

    for (const p of state.players) {
      if (p.id !== player.id && p.isAlive) {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d < minHazardDist) minHazardDist = d;
      }
    }
    for (const b of state.bombs) {
      const d = Math.hypot(b.x - c.x, b.y - c.y);
      if (d < minHazardDist) minHazardDist = d;
    }
    for (const f of state.flames) {
      const d = Math.hypot(f.x - c.x, f.y - c.y);
      if (d < minHazardDist) minHazardDist = d;
    }
    for (const l of state.lavaHazards) {
      const d = Math.hypot(l.x - c.x, l.y - c.y);
      if (d < minHazardDist) minHazardDist = d;
    }
    for (const s of state.shockHazards) {
      const d = Math.hypot(s.x - c.x, s.y - c.y);
      if (d < minHazardDist) minHazardDist = d;
    }
    for (const lz of state.laserHazards) {
      const d = Math.hypot(lz.x - c.x, lz.y - c.y);
      if (d < minHazardDist) minHazardDist = d;
    }

    const score = (Number.isFinite(minHazardDist) ? Math.min(minHazardDist, 12) : 12) + c.homeBonus;
    if (score > bestScore) {
      bestScore = score;
      bestX = c.x;
      bestY = c.y;
    }
  }

  return {
    x: Math.round(Math.max(bounds.minX + 0.4, Math.min(bounds.maxX - 0.4, bestX)) * 100) / 100,
    y: Math.round(Math.max(bounds.minY + 0.4, Math.min(bounds.maxY - 0.4, bestY)) * 100) / 100,
  };
}

function respawnDeathmatchPlayer(state: GameState, player: PlayerStats): void {
  const rawPos = findSafeRespawnPosition(state, player);
  player.isAlive = true;
  player.deathTimer = 0;
  player.respawnTimer = 0;
  player.respawnAnimDuration = DEATHMATCH_RESPAWN_ANIM_SECONDS;
  player.respawnAnimTimer = DEATHMATCH_RESPAWN_ANIM_SECONDS;
  player.mount = null;
  player.pendingMountAttack = null;
  player.mountAbilityAnimationTimer = 0;
  player.mountAbilityAnimDuration = undefined;
  player.isElevatedOnBlock = false;
  player.mountingTimer = 0;
  player.isHopping = false;
  player.isHeldByGlove = null;
  player.isHeldByClamp = null;
  player.punchedFlight = null;
  player.clampThrownFlight = null;
  player.umbraWarp = null;
  const pos = resolveDeathmatchSpotAgainstSolidPlayers(state, player, rawPos.x, rawPos.y, 0.15);
  player.x = pos.x;
  player.y = pos.y;
  player.direction = player.team === 'red' ? 'left' : 'right';
  player.isMoving = false;
  // 0.25s ring lead-in + full 5.0s post-appearance immortality, blinking, and body-color particles
  const totalRespawnProtection = DEATHMATCH_SPAWN_SHIELD_SECONDS + DEATHMATCH_RESPAWN_LEAD_IN_SECONDS;
  player.spawnProtectionTimer = totalRespawnProtection;
  player.isInvulnerable = false;
  player.invulnerableTimer = 0;
  player.stunTimer = 0;
  player.frozenTimer = 0;
  player.isShieldedByAegis = false;
  player.specialActiveTimer = 0;
  player.vektorPrepTimer = 0;
  player.vektorDashTimer = 0;
  player.specialAimAngle = undefined;
  player.curseEffect = 'none';
  player.curseTimer = 0;
  player.diarrheaTimer = 0;
  player.heldBomb = null;
  player.heldPlayerId = null;
  player.clampHeldTarget = null;

  const loseItems = state.deathmatch?.loseItemsOnDeath ?? true;
  if (loseItems) {
    player.maxBombs = 1;
    player.fireRadius = 1;
    player.speed = BASE_SPEED;
    player.hasKick = false;
    player.hasThrow = false;
    player.hasPunch = false;
    player.hasHeart = false;
    player.hasRemote = false;
    player.hasPierce = false;
    player.hasRubber = false;
  }
  player.activeBombs = state.bombs.filter((b) => b.ownerId === player.id && !b.isSproutMine).length;

  const dm = state.deathmatch;
  if (dm && dm.playerStats[player.id]) {
    dm.playerStats[player.id].respawnTimer = 0;
    dm.playerStats[player.id].spawnProtectionTimer = totalRespawnProtection;
  }
}

function findSafeSpawnCoordinates(
  state: GameState,
  count: number,
  extraReserved: Array<{ x: number; y: number }> = []
): Array<{ x: number; y: number }> {
  const cols = getCols(state);
  const rows = getRows(state);
  const dm = state.deathmatch;
  const pending = dm?.pendingSpawns || [];

  const isCellSafe = (gx: number, gy: number, chosen: Array<{ x: number; y: number }>): boolean => {
    const cell = state.grid[gy]?.[gx];
    if (!cell || cell.type !== 'empty' || cell.item !== null) return false;

    for (const p of pending) {
      if (Math.hypot(p.x - gx, p.y - gy) < 1.35) return false;
    }
    for (const r of extraReserved) {
      if (Math.hypot(r.x - gx, r.y - gy) < 1.35) return false;
    }
    for (const c of chosen) {
      if (Math.hypot(c.x - gx, c.y - gy) < 1.75) return false;
    }
    for (const pl of state.players) {
      if (pl.isAlive && Math.hypot(pl.x - gx, pl.y - gy) < 1.35) return false;
    }
    for (const b of state.bombs) {
      if (Math.hypot(b.x - gx, b.y - gy) < 1.25) return false;
    }
    for (const f of state.flames) {
      if (Math.hypot(f.x - gx, f.y - gy) < 1.15) return false;
    }
    for (const l of state.lavaHazards) {
      if (Math.hypot(l.x - gx, l.y - gy) < 1.15) return false;
    }
    for (const s of state.shockHazards) {
      if (Math.hypot(s.x - gx, s.y - gy) < 1.15) return false;
    }
    for (const lz of state.laserHazards) {
      if (Math.hypot(lz.x - gx, lz.y - gy) < 1.15) return false;
    }
    const towers = getDefenseTowersList(state);
    for (let t = 0; t < towers.length; t++) {
      if (Math.hypot(towers[t].x - gx, towers[t].y - gy) < DEFENSE_TOWER_COLLIDER_RADIUS + 0.65) {
        return false;
      }
    }
    return true;
  };

  const candidates: Array<{ x: number; y: number }> = [];
  for (let y = 1; y <= rows - 2; y++) {
    for (let x = 1; x <= cols - 2; x++) {
      candidates.push({ x, y });
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const chosen: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < candidates.length && chosen.length < count; i++) {
    const c = candidates[i];
    if (isCellSafe(c.x, c.y, chosen)) {
      chosen.push(c);
    }
  }

  return chosen;
}

function countActiveAndPendingEggs(state: GameState): number {
  let count = 0;
  const keys = state.activeItemKeys || [];
  for (let i = 0; i < keys.length; i++) {
    const gx = keys[i] & 63;
    const gy = keys[i] >> 6;
    if (state.grid[gy]?.[gx]?.item === 'egg') count++;
  }
  const pending = state.deathmatch?.pendingSpawns || [];
  for (let i = 0; i < pending.length; i++) {
    if (pending[i].kind === 'egg') count++;
  }
  return count;
}

function resolveMatchWinner(dm: DeathmatchRuntimeState): TeamId | 'draw' {
  if (dm.modeVariant === 'defense' && dm.defense) {
    const blueHp = dm.defense.towers.blue.hp;
    const redHp = dm.defense.towers.red.hp;
    if (blueHp > redHp) return 'blue';
    if (redHp > blueHp) return 'red';
    if (dm.teamScores.blue > dm.teamScores.red) return 'blue';
    if (dm.teamScores.red > dm.teamScores.blue) return 'red';
    return 'draw';
  }
  if (dm.teamScores.blue > dm.teamScores.red) return 'blue';
  if (dm.teamScores.red > dm.teamScores.blue) return 'red';
  return 'draw';
}

export function updateDeathmatchGame(state: GameState, deltaTime: number): void {
  const dm = state.deathmatch;
  if (!dm) return;

  if (state.roundState === 'starting') {
    if (dm.defense && dm.defense.coinToss.phase !== 'done') {
      const coin = dm.defense.coinToss;
      if (coin.phase === 'assigning_faces') {
        coin.phaseTimer -= deltaTime;
        if (coin.phaseTimer <= 0) {
          coin.phase = 'waiting_toss';
          coin.phaseTimer = 0;
          sound.playMenuSelect();
        }
        return;
      }
      if (coin.phase === 'waiting_toss') {
        return;
      }
      if (coin.phase === 'spinning') {
        coin.phaseTimer -= deltaTime;
        if (coin.phaseTimer <= 0) {
          coin.phase = 'result';
          coin.phaseTimer = coin.resultDuration;
          sound.playMountPickup();
        }
        return;
      }
      if (coin.phase === 'result') {
        coin.phaseTimer -= deltaTime;
        if (coin.phaseTimer <= 0) {
          coin.phase = 'done';
          coin.phaseTimer = 0;
          state.roundState = 'active';
          state.roundStateTimer = 0;
          sound.playWhistleStart();
        }
        return;
      }
    }

    state.roundStateTimer -= deltaTime;
    if (state.roundStateTimer <= 0) {
      state.roundState = 'active';
      sound.playWhistleStart();
    }
    return;
  }

  if (state.roundState === 'round_over' || state.roundState === 'match_over') {
    if (dm.timeOutActive && dm.modeVariant !== 'defense') {
      dm.timeOutMinTimer = Math.max(0, (dm.timeOutMinTimer ?? 0) - deltaTime);
      dm.timeOutMaxTimer = Math.max(0, (dm.timeOutMaxTimer ?? 0) - deltaTime);

      if (dm.killFeed.length > 0) {
        dm.elapsedSec += deltaTime;
        dm.killFeed = dm.killFeed.filter(
          (evt) => dm.elapsedSec - evt.timestamp < DEATHMATCH_KILL_FEED_DURATION_SEC
        );
      }

      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        p.isMoving = false;
        if (!p.isAlive && p.deathTimer > 0) {
          p.deathTimer = Math.max(0, p.deathTimer - deltaTime);
        }
      }

      stepDeathmatchBombsAndHazards(state, deltaTime, dm, true);
      dm.winnerTeam = resolveMatchWinner(dm);

      const hasPendingBombs = state.bombs.some((b) => !b.isSproutMine || b.timer <= 0.15);
      const hasPendingBlasts =
        hasPendingBombs ||
        state.flames.length > 0 ||
        state.meteorStrikes.length > 0 ||
        (state.mountProjectiles?.length || 0) > 0;

      if ((dm.timeOutMinTimer > 0 || hasPendingBlasts) && dm.timeOutMaxTimer > 0) {
        state.roundStateTimer = Math.max(0.25, dm.timeOutMinTimer);
      } else {
        if (!dm.timeOutFanfarePlayed) {
          dm.timeOutFanfarePlayed = true;
          sound.playVictoryFanfare();
        }
        state.roundStateTimer = 0;
      }
      return;
    }

    state.roundStateTimer = Math.max(0, state.roundStateTimer - deltaTime);
    if (dm.defense?.destroyedTowerTeam) {
      dm.defense.destructionElapsed += deltaTime;
      if (!dm.defense.winnerAnnounced && dm.defense.destructionElapsed >= 2.65) {
        dm.defense.winnerAnnounced = true;
        sound.playVictoryFanfare();
      }
    }
    return;
  }

  // 1. Match Clock (Classic Deathmatch only; Defensive Mode has NO match clock and lasts until a tower falls)
  dm.elapsedSec += deltaTime;
  if (dm.killFeed.length > 0) {
    dm.killFeed = dm.killFeed.filter(
      (evt) => dm.elapsedSec - evt.timestamp < DEATHMATCH_KILL_FEED_DURATION_SEC
    );
  }

  const defense = dm.defense;
  if (defense) {
    const towerList = [defense.towers.blue, defense.towers.red];
    for (let t = 0; t < towerList.length; t++) {
      const tw = towerList[t];
      if (tw.lastHitFlashTimer > 0) {
        tw.lastHitFlashTimer = Math.max(0, tw.lastHitFlashTimer - deltaTime);
      }
      for (const key in tw.hitSourceTimers) {
        const nextVal = tw.hitSourceTimers[key] - deltaTime;
        if (nextVal <= 0) delete tw.hitSourceTimers[key];
        else tw.hitSourceTimers[key] = nextVal;
      }
    }

    if (defense.activeOpenTeam !== null) {
      // Open window ticks down for 20s before closing shield again
      defense.openWindowRemaining -= deltaTime;
      if (defense.openWindowRemaining <= 0) {
        defense.towers[defense.activeOpenTeam].shieldOpen = false;
        defense.activeOpenTeam = null;
        defense.openWindowRemaining = 0;
        defense.nextCycleRemaining = DEFENSE_SHIELD_INTERVAL_SEC;
        sound.playBombBounce();
      }
    } else {
      defense.nextCycleRemaining -= deltaTime;
      if (defense.nextCycleRemaining <= 0) {
        const openTeam = defense.nextOpeningTeam;
        const otherTeam: TeamId = openTeam === 'blue' ? 'red' : 'blue';
        defense.activeOpenTeam = openTeam;
        defense.openWindowRemaining = DEFENSE_SHIELD_OPEN_DURATION_SEC;
        defense.towers[openTeam].shieldOpen = true;
        defense.towers[otherTeam].shieldOpen = false;
        defense.nextOpeningTeam = otherTeam;
        defense.cycleCount++;
        sound.playSpawnWarning('egg');
      }
    }
  }

  if (dm.modeVariant !== 'defense') {
    state.timeRemaining = Math.max(0, state.timeRemaining - deltaTime);
    if (state.timeRemaining <= 0) {
      state.timeRemaining = 0;
      state.roundState = 'match_over';
      dm.timeOutActive = true;
      dm.timeOutMinTimer = 2.1;
      dm.timeOutMaxTimer = 6.0;
      dm.timeOutFanfarePlayed = false;
      state.roundStateTimer = 2.1;

      // Freeze all characters instantaneously; drop any held bombs so released bombs can detonate
      for (let i = 0; i < state.players.length; i++) {
        const pl = state.players[i];
        pl.isMoving = false;
        pl.clampHeldTarget = null;
        if (pl.heldBomb) {
          const hb = pl.heldBomb;
          pl.heldBomb = null;
          hb.isHeld = false;
          hb.heldByPlayerId = null;
          hb.x = pl.x;
          hb.y = pl.y;
        }
      }
      for (let i = 0; i < state.bombs.length; i++) {
        const b = state.bombs[i];
        if (b.isHeld) {
          b.isHeld = false;
          b.heldByPlayerId = null;
        }
      }

      dm.winnerTeam = resolveMatchWinner(dm);
      sound.stopMusic();
      sound.playWhistleStart();
      return;
    }
  }

  // 2. Active HUD Alert Banner decay
  if (dm.activeHudAlert) {
    dm.activeHudAlert.timer -= deltaTime;
    if (dm.activeHudAlert.timer <= 0) dm.activeHudAlert = null;
  }

  // 3. Player Timers, Infinite 5s Respawn & Temporary Spawn Shield
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (!p.isAlive) {
      if (p.deathTimer > 0) p.deathTimer = Math.max(0, p.deathTimer - deltaTime);
      const nextRespawn = Math.max(0, (p.respawnTimer ?? DEATHMATCH_RESPAWN_SECONDS) - deltaTime);
      p.respawnTimer = nextRespawn;
      if (dm.playerStats[p.id]) dm.playerStats[p.id].respawnTimer = nextRespawn;

      if (nextRespawn <= 0) {
        respawnDeathmatchPlayer(state, p);
      }
      continue;
    }

    if ((p.respawnAnimTimer || 0) > 0) {
      p.respawnAnimTimer = Math.max(0, (p.respawnAnimTimer || 0) - deltaTime);
    }

    if ((p.spawnProtectionTimer || 0) > 0) {
      p.spawnProtectionTimer = Math.max(0, (p.spawnProtectionTimer || 0) - deltaTime);
      if (dm.playerStats[p.id]) dm.playerStats[p.id].spawnProtectionTimer = p.spawnProtectionTimer;
    }

    if (p.isInvulnerable) {
      p.invulnerableTimer -= deltaTime;
      if (p.invulnerableTimer <= 0) {
        p.invulnerableTimer = 0;
        p.isInvulnerable = false;
      }
    }

    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - deltaTime);
    if (p.frozenTimer && p.frozenTimer > 0) p.frozenTimer = Math.max(0, p.frozenTimer - deltaTime);
    if (p.abilityCooldown > 0) p.abilityCooldown = Math.max(0, p.abilityCooldown - deltaTime);
    if (p.specialCooldown > 0) p.specialCooldown = Math.max(0, p.specialCooldown - deltaTime);
    if (p.mountCooldown > 0) p.mountCooldown = Math.max(0, p.mountCooldown - deltaTime);
    if (p.mountingTimer && p.mountingTimer > 0) p.mountingTimer = Math.max(0, p.mountingTimer - deltaTime);
    if (p.mountAbilityAnimationTimer && p.mountAbilityAnimationTimer > 0) {
      p.mountAbilityAnimationTimer = Math.max(0, p.mountAbilityAnimationTimer - deltaTime);
    }
    if (p.pendingMountAttack) {
      const pa = p.pendingMountAttack;
      pa.timer += deltaTime;
      if (
        !p.isAlive ||
        p.stunTimer > 0 ||
        (p.frozenTimer && p.frozenTimer > 0) ||
        !p.mount ||
        p.isHeldByClamp != null ||
        p.isHeldByGlove != null ||
        p.umbraWarp
      ) {
        p.pendingMountAttack = null;
        p.mountAbilityAnimationTimer = 0;
      } else {
        p.isMoving = false;
        if (pa.timer >= pa.duration) {
          if (pa.mount === 'green_turtle') {
            executeDeathmatchPakupakuMissile(state, p);
          } else if (pa.mount === 'pink_digger') {
            executeDeathmatchMogumoguDrill(state, p);
          } else if (pa.mount === 'red_flyer') {
            executeDeathmatchBazookaBlast(state, p);
          } else if (pa.mount === 'golden_lion') {
            executeDeathmatchSolleonRoar(state, p);
          } else if (pa.mount === 'frost_dragon') {
            executeDeathmatchBorealisFrost(state, p);
          }
          p.pendingMountAttack = null;
        }
      }
    }
    if (p.punchAnimationTimer && p.punchAnimationTimer > 0) {
      p.punchAnimationTimer = Math.max(0, p.punchAnimationTimer - deltaTime);
    }
    if (p.vektorDashTimer && p.vektorDashTimer > 0) {
      p.vektorDashTimer = Math.max(0, p.vektorDashTimer - deltaTime);
    }
    if (p.vektorPrepTimer && p.vektorPrepTimer > 0) {
      p.vektorPrepTimer -= deltaTime;
      p.isMoving = false;
      if (p.vektorPrepTimer <= 0) {
        p.vektorPrepTimer = 0;
        executeDeathmatchVektorDash(state, p);
      }
    }
    if (p.heartEffectTimer > 0) {
      p.heartEffectTimer = Math.max(0, p.heartEffectTimer - deltaTime);
      if (p.heartEffectTimer <= 0) p.heartSaved = false;
    }
    if (p.specialActiveTimer > 0) {
      const wasShieldedByAegis = p.isShieldedByAegis;
      p.specialActiveTimer -= deltaTime;
      if (p.specialActiveTimer <= 0) {
        p.specialActiveTimer = 0;
        p.isShieldedByAegis = false;
        p.hasTurboSpeed = false;
        p.novaBuffActive = false;
        if (wasShieldedByAegis && p.isAlive) {
          triggerDeathmatchAegisShieldBurst(state, p);
        }
      }
    }
    if (p.curseTransferCooldown && p.curseTransferCooldown > 0) {
      p.curseTransferCooldown = Math.max(0, p.curseTransferCooldown - deltaTime);
    }
    if (p.curseEffect !== 'none') {
      p.curseTimer -= deltaTime;
      if (p.curseEffect === 'diarrhea') {
        p.diarrheaTimer -= deltaTime;
        if (p.diarrheaTimer <= 0) {
          p.diarrheaTimer = 0.7;
          tryPlaceDeathmatchBomb(state, p.id);
        }
      }
      if (p.curseTimer <= 0) {
        p.curseEffect = 'none';
        p.curseTimer = 0;
      }
    }

    // Held bomb/player timer safety
    if (p.heldPlayerId != null) {
      p.heldPlayerTimer = (p.heldPlayerTimer || 0) - deltaTime;
      const held = findPlayerById(state.players, p.heldPlayerId);
      if (held && held.isAlive) {
        held.x = p.x;
        held.y = p.y;
      }
      if (!held || !held.isAlive || (p.heldPlayerTimer || 0) <= 0) {
        throwDeathmatchHeldTarget(state, p);
      }
    }
    if (p.clampHeldTarget) {
      p.clampHoldTimer = (p.clampHoldTimer || 0) - deltaTime;
      if ((p.clampHoldTimer || 0) <= 0) {
        triggerDeathmatchSpecialAbility(state, p.id);
      }
    }

    // Smooth jump interpolation for Aoba (blue_raptor)
    if (p.mountJumpTimer && p.mountJumpTimer > 0) {
      p.mountJumpTimer -= deltaTime;
      const dur = p.mountJumpDuration || 0.42;
      const prog = Math.min(1.0, Math.max(0, 1.0 - Math.max(0, p.mountJumpTimer) / dur));
      const moveProg = prog <= 0.24 ? 0 : Math.min(1.0, (prog - 0.24) / 0.66);
      if (p.mountJumpStartX !== undefined && p.mountJumpTargetX !== undefined) {
        p.x = p.mountJumpStartX + (p.mountJumpTargetX - p.mountJumpStartX) * moveProg;
      }
      if (p.mountJumpStartY !== undefined && p.mountJumpTargetY !== undefined) {
        p.y = p.mountJumpStartY + (p.mountJumpTargetY - p.mountJumpStartY) * moveProg;
      }
      p.isMoving = false;
      if (p.mountJumpTimer <= 0) {
        p.mountJumpTimer = 0;
        const landed = resolveDeathmatchSpotAgainstSolidPlayers(
          state,
          p,
          p.mountJumpTargetX ?? p.x,
          p.mountJumpTargetY ?? p.y,
          0.1
        );
        p.x = landed.x;
        p.y = landed.y;
        p.mountJumpStartX = undefined;
        p.mountJumpStartY = undefined;
        p.mountJumpTargetX = undefined;
        p.mountJumpTargetY = undefined;
      }
    }

    // Flight interpolation: Hopper, Clamp throw, Punch knockback, Umbra warp
    if (p.isHopping && p.hopperJumpTimer !== undefined) {
      p.hopperJumpTimer -= deltaTime;
      const dur = p.hopperDuration || 1.85;
      const elapsed = dur - p.hopperJumpTimer;
      if (elapsed > 0.7) {
        const flightT = Math.min(1.0, (elapsed - 0.7) / Math.max(0.1, dur - 0.7));
        p.x = (p.hopperStartX ?? p.x) + ((p.hopperTargetX ?? p.x) - (p.hopperStartX ?? p.x)) * flightT;
        p.y = (p.hopperStartY ?? p.y) + ((p.hopperTargetY ?? p.y) - (p.hopperStartY ?? p.y)) * flightT;
      }
      if (p.hopperJumpTimer <= 0) {
        p.isHopping = false;
        p.specialAimAngle = undefined;
        const landed = resolveDeathmatchSpotAgainstSolidPlayers(
          state,
          p,
          p.hopperTargetX ?? p.x,
          p.hopperTargetY ?? p.y,
          0.1
        );
        p.x = landed.x;
        p.y = landed.y;
        sound.playHopperLand();
      }
    }
    if (p.clampThrownFlight) {
      p.clampThrownFlight.timer += deltaTime;
      const t = Math.min(1, p.clampThrownFlight.timer / p.clampThrownFlight.duration);
      p.x = p.clampThrownFlight.startX + (p.clampThrownFlight.targetX - p.clampThrownFlight.startX) * t;
      p.y = p.clampThrownFlight.startY + (p.clampThrownFlight.targetY - p.clampThrownFlight.startY) * t;
      if (t >= 1) {
        const landed = resolveDeathmatchSpotAgainstSolidPlayers(state, p, p.x, p.y, 0.1);
        p.x = landed.x;
        p.y = landed.y;
        p.clampThrownFlight = null;
        p.stunTimer = Math.max(p.stunTimer, 0.75);
      }
    }
    if (p.punchedFlight) {
      p.punchedFlight.timer += deltaTime;
      const t = Math.min(1, p.punchedFlight.timer / p.punchedFlight.duration);
      p.x = p.punchedFlight.startX + (p.punchedFlight.targetX - p.punchedFlight.startX) * t;
      p.y = p.punchedFlight.startY + (p.punchedFlight.targetY - p.punchedFlight.startY) * t;
      if (t >= 1) {
        const landed = resolveDeathmatchSpotAgainstSolidPlayers(state, p, p.x, p.y, 0.1);
        p.x = landed.x;
        p.y = landed.y;
        p.punchedFlight = null;
        p.stunTimer = Math.max(p.stunTimer, 0.7);
      }
    }
    if (p.umbraWarp) {
      p.umbraWarp.timer += deltaTime;
      if (p.umbraWarp.phase === 'suck' && p.umbraWarp.timer >= 0.45) {
        const originX = p.umbraWarp.originX;
        const originY = p.umbraWarp.originY;
        const emerged = resolveDeathmatchSpotAgainstSolidPlayers(
          state,
          p,
          p.umbraWarp.targetX,
          p.umbraWarp.targetY,
          0.1
        );
        p.x = emerged.x;
        p.y = emerged.y;
        p.umbraWarp.phase = 'emerge';
        // Detonate shadow blast at origin (umbra user immune)
        for (const other of state.players) {
          if (other.id !== p.id && other.isAlive && Math.hypot(other.x - originX, other.y - originY) <= 1.35) {
            applyDeathmatchDamage(state, other, p.id, 'mount_shadow', true);
          }
        }
        const shadowTowers = getDefenseTowersList(state);
        const shadowKey = `umbra_${p.id}_${Math.floor(dm.elapsedSec * 10)}`;
        for (let t = 0; t < shadowTowers.length; t++) {
          const tw = shadowTowers[t];
          if (Math.hypot(tw.x - originX, tw.y - originY) <= DEFENSE_TOWER_COLLIDER_RADIUS + 1.35) {
            damageDefenseTower(state, tw.team, p.id, shadowKey, 45, 0.9);
          }
        }
        chainBombsNearPoint(state, originX, originY, p.id, 1.35);
        destroyDeathmatchItemsNearPoint(state, originX, originY, 1.35);
      } else if (p.umbraWarp.phase === 'emerge' && p.umbraWarp.timer >= 0.8) {
        p.umbraWarp.phase = 'fade';
      } else if (p.umbraWarp.phase === 'fade' && p.umbraWarp.timer >= 1.15) {
        p.umbraWarp = null;
      }
    }
  }

  // Enforce symmetric solid character & mount separation in Arena Deathmatch
  resolveDeathmatchPlayerCollisions(state);

  // 4-7. Bombs, Flames, Special Hazards, Mount Projectiles & Shockwave Effects
  stepDeathmatchBombsAndHazards(state, deltaTime, dm, false);

  // 8. Item Rain System ("Chuva de Itens")
  dm.itemRainTimer -= deltaTime;
  if (dm.itemRainTimer <= 0) {
    dm.itemRainTimer = dm.itemRainInterval;
    const pool = getEnabledDeathmatchItems(dm.itemRainConfig);
    if (pool.length > 0) {
      const qty = clampDropsPerRain(dm.itemRainConfig.dropsPerRain);
      const coords = findSafeSpawnCoordinates(state, qty);
      if (coords.length > 0) {
        for (const coord of coords) {
          const itemType = pool[Math.floor(Math.random() * pool.length)];
          dm.pendingSpawns.push({
            id: `dm_rain_${dm.audioSeq}_${coord.x}_${coord.y}_${Math.random()}`,
            kind: 'item',
            x: coord.x,
            y: coord.y,
            itemType,
            timer: DEATHMATCH_SPAWN_WARNING_SECONDS,
            duration: DEATHMATCH_SPAWN_WARNING_SECONDS,
          });
        }
        dm.audioSeq++;
        dm.audioTriggers.push({ kind: 'item_warning', seq: dm.audioSeq });
        dm.activeHudAlert = {
          id: `alert_rain_${dm.audioSeq}`,
          kind: 'item_rain',
          timer: 2.8,
          count: coords.length,
        };
        sound.playSpawnWarning('item');
      }
    }
  }

  // 9. Independent Mount Egg System
  if (dm.mountEggConfig.enabled) {
    const activeEggs = countActiveAndPendingEggs(state);
    if (activeEggs < dm.mountEggConfig.maxActiveEggs) {
      dm.eggSpawnTimer -= deltaTime;
      if (dm.eggSpawnTimer <= 0) {
        dm.eggSpawnTimer = dm.eggSpawnInterval;
        const enabledMounts = getEnabledDeathmatchMounts(dm.mountEggConfig);
        if (enabledMounts.length > 0) {
          const coords = findSafeSpawnCoordinates(state, 1);
          if (coords.length > 0) {
            dm.pendingSpawns.push({
              id: `dm_egg_${dm.audioSeq}_${coords[0].x}_${coords[0].y}_${Math.random()}`,
              kind: 'egg',
              x: coords[0].x,
              y: coords[0].y,
              itemType: 'egg' as PowerUpType,
              timer: DEATHMATCH_SPAWN_WARNING_SECONDS,
              duration: DEATHMATCH_SPAWN_WARNING_SECONDS,
            });
            dm.audioSeq++;
            dm.audioTriggers.push({ kind: 'egg_warning', seq: dm.audioSeq });
            dm.activeHudAlert = {
              id: `alert_egg_${dm.audioSeq}`,
              kind: 'egg_spawn',
              timer: 2.8,
              count: 1,
            };
            sound.playSpawnWarning('egg');
          }
        }
      }
    }
  }

  // 10. Resolve Pending Spawn Pre-Warnings -> Actual Items/Eggs on Arena
  for (let i = dm.pendingSpawns.length - 1; i >= 0; i--) {
    const sp = dm.pendingSpawns[i];
    sp.timer -= deltaTime;
    if (sp.timer <= 0) {
      const cell = state.grid[sp.y]?.[sp.x];
      if (cell && cell.type === 'empty' && !cell.item) {
        setGridCellItem(state, sp.x, sp.y, sp.itemType);
      }
      dm.pendingSpawns.splice(i, 1);
    }
  }
}

function stepDeathmatchBombsAndHazards(
  state: GameState,
  deltaTime: number,
  dm: DeathmatchRuntimeState,
  isTimeOut: boolean
): void {
  const defense = dm.defense;
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(dm.arenaId).getBounds(cols, rows);
  const toDetonate: BombEntity[] = [];

  for (let i = state.bombs.length - 1; i >= 0; i--) {
    const b = state.bombs[i];
    if (b.isHeld) {
      const holder = findPlayerById(state.players, b.heldByPlayerId);
      if (!holder || !holder.isAlive || isTimeOut) {
        b.isHeld = false;
        b.heldByPlayerId = null;
      } else {
        b.x = holder.x;
        b.y = holder.y;
        continue;
      }
    }

    if (b.isFlying && b.flyTimer !== undefined && b.flyDuration) {
      b.flyTimer += deltaTime;
      const t = Math.min(1, b.flyTimer / b.flyDuration);
      b.x = (b.flyStartX ?? b.x) + ((b.flyTargetX ?? b.x) - (b.flyStartX ?? b.x)) * t;
      b.y = (b.flyStartY ?? b.y) + ((b.flyTargetY ?? b.y) - (b.flyStartY ?? b.y)) * t;
      if (t >= 1) {
        b.isFlying = false;
        const landed = clampToArenaBounds(state, b.x, b.y, 0.15);
        b.x = landed.x;
        b.y = landed.y;
        if (!isTimeOut) {
          const thrower = b.flyThrowerId != null ? findPlayerById(state.players, b.flyThrowerId) : undefined;
          for (const p of state.players) {
            if (p.isAlive && Math.hypot(p.x - b.x, p.y - b.y) < 0.72) {
              if (isDefenseFriendlyFireDisabled(state) && thrower?.team && p.team && thrower.team === p.team && thrower.id !== p.id) {
                continue;
              }
              if ((p.spawnProtectionTimer || 0) <= 0 && !p.isInvulnerable) {
                p.stunTimer = Math.max(p.stunTimer, 0.85);
              }
            }
          }
        }
      }
      continue;
    }

    if (b.isMoving && b.moveDirection !== 'none') {
      const { ndx, ndy } = getFacingVector(b.moveDirection);
      const nx = b.x + ndx * b.moveSpeed * deltaTime;
      const ny = b.y + ndy * b.moveSpeed * deltaTime;

      let blocked =
        nx < bounds.minX + 0.1 ||
        nx > bounds.maxX - 0.1 ||
        ny < bounds.minY + 0.1 ||
        ny > bounds.maxY - 0.1;

      if (!blocked) {
        const moveTowers = getDefenseTowersList(state);
        for (let t = 0; t < moveTowers.length; t++) {
          const tw = moveTowers[t];
          if (Math.hypot(tw.x - nx, tw.y - ny) < DEFENSE_TOWER_COLLIDER_RADIUS + 0.36) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const ob of state.bombs) {
          if (ob.id !== b.id && !ob.isFlying && !ob.isHeld && Math.hypot(ob.x - nx, ob.y - ny) < 0.82) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) {
        for (const p of state.players) {
          if (p.isAlive && Math.hypot(p.x - nx, p.y - ny) < 0.58) {
            blocked = true;
            break;
          }
        }
      }

      if (blocked) {
        if (b.isRubber && (b.bounceRemaining || 0) > 0) {
          b.bounceRemaining = (b.bounceRemaining || 0) - 1;
          const card = CARDINAL_DIRS[Math.floor(Math.random() * CARDINAL_DIRS.length)];
          b.moveDirection = card.dir;
          sound.playBombBounce();
        } else {
          b.isMoving = false;
          b.moveDirection = 'none';
        }
      } else {
        b.x = nx;
        b.y = ny;
      }
    }

    // Sprout buried proximity mine triggers only on other players (when match is active)
    if (!isTimeOut && b.isSproutMine && b.sproutMineArmed) {
      let triggered = false;
      for (const p of state.players) {
        if (p.id !== b.ownerId && p.isAlive && (p.spawnProtectionTimer || 0) <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < 0.68) {
          triggered = true;
          break;
        }
      }
      if (triggered) {
        toDetonate.push(b);
        state.bombs.splice(i, 1);
        continue;
      }
    }

    if (!b.isSproutMine || b.timer <= 0.15) {
      b.timer -= deltaTime;
      if (b.timer <= 0) {
        toDetonate.push(b);
        state.bombs.splice(i, 1);
      }
    }
  }

  for (const b of toDetonate) {
    detonateDeathmatchBomb(state, b);
  }

  // 5. Flames & Continuous Hit Detection
  for (let i = state.flames.length - 1; i >= 0; i--) {
    const f = state.flames[i];
    f.timer -= deltaTime;

    const attributionId = f.chainOwnerId ?? f.sourceOwnerId ?? null;
    const isSelfImmune = Boolean(f.isSpecialAbilityFlame);
    const dmgSource: DeathmatchDamageSource =
      f.chainOwnerId != null
        ? 'chained_bomb'
        : f.isMountFlame
        ? 'mount_plasma'
        : f.isSpecialAbilityFlame
        ? 'special_bomb'
        : 'bomb';

    for (const p of state.players) {
      if (!p.isAlive) continue;
      const dx = p.x - f.x;
      const dy = p.y - f.y;
      if (dx * dx + dy * dy < 0.65 * 0.65) {
        applyDeathmatchDamage(state, p, attributionId, dmgSource, isSelfImmune);
      }
    }

    if (defense && !isTimeOut) {
      const fTowers = [defense.towers.blue, defense.towers.red];
      for (let t = 0; t < fTowers.length; t++) {
        const tw = fTowers[t];
        if (Math.hypot(tw.x - f.x, tw.y - f.y) <= DEFENSE_TOWER_COLLIDER_RADIUS + 0.62) {
          damageDefenseTower(
            state,
            tw.team,
            attributionId,
            f.attackId || `flame_${Math.floor(dm.elapsedSec)}`,
            f.isSpecialAbilityFlame ? 55 : 40,
            1.0
          );
        }
      }
    }

    if (f.timer <= 0) {
      state.flames.splice(i, 1);
    }
  }

  // 6. Special Hazards (Lava, Shock, Laser, Meteors)
  for (let i = state.lavaHazards.length - 1; i >= 0; i--) {
    const h = state.lavaHazards[i];
    h.timer -= deltaTime;
    if (!isTimeOut) {
      for (const p of state.players) {
        if (p.isAlive && Math.hypot(p.x - h.x, p.y - h.y) < 0.62) {
          applyDeathmatchDamage(state, p, h.ownerId, 'lava', true);
        }
      }
      if (defense) {
        const lTowers = [defense.towers.blue, defense.towers.red];
        for (let t = 0; t < lTowers.length; t++) {
          const tw = lTowers[t];
          if (Math.hypot(tw.x - h.x, tw.y - h.y) <= DEFENSE_TOWER_COLLIDER_RADIUS + 0.6) {
            damageDefenseTower(state, tw.team, h.ownerId, `lava_${h.ownerId}`, 15, 0.65);
          }
        }
      }
    }
    if (h.timer <= 0) state.lavaHazards.splice(i, 1);
  }

  for (let i = state.shockHazards.length - 1; i >= 0; i--) {
    const h = state.shockHazards[i];
    h.timer -= deltaTime;
    if (!isTimeOut) {
      for (const p of state.players) {
        if (p.isAlive && Math.hypot(p.x - h.x, p.y - h.y) < 0.62) {
          applyDeathmatchDamage(state, p, h.ownerId, 'shock', true);
        }
      }
      if (defense) {
        const sTowers = [defense.towers.blue, defense.towers.red];
        for (let t = 0; t < sTowers.length; t++) {
          const tw = sTowers[t];
          if (Math.hypot(tw.x - h.x, tw.y - h.y) <= DEFENSE_TOWER_COLLIDER_RADIUS + 0.6) {
            damageDefenseTower(state, tw.team, h.ownerId, `shock_${h.ownerId}`, 15, 0.65);
          }
        }
      }
    }
    if (h.timer <= 0) state.shockHazards.splice(i, 1);
  }

  for (let i = state.laserHazards.length - 1; i >= 0; i--) {
    const h = state.laserHazards[i];
    h.timer -= deltaTime;
    if (!isTimeOut) {
      for (const p of state.players) {
        if (p.isAlive && Math.hypot(p.x - h.x, p.y - h.y) < 0.58) {
          applyDeathmatchDamage(state, p, h.ownerId, 'laser', true);
        }
      }
      if (defense) {
        const lzTowers = [defense.towers.blue, defense.towers.red];
        for (let t = 0; t < lzTowers.length; t++) {
          const tw = lzTowers[t];
          if (Math.hypot(tw.x - h.x, tw.y - h.y) <= DEFENSE_TOWER_COLLIDER_RADIUS + 0.58) {
            damageDefenseTower(state, tw.team, h.ownerId, h.trailId || h.id, 45, 3.5);
          }
        }
      }
    }
    if (h.timer <= 0) state.laserHazards.splice(i, 1);
  }

  for (let i = state.meteorStrikes.length - 1; i >= 0; i--) {
    const m = state.meteorStrikes[i];
    m.timer += deltaTime;
    const t = Math.min(1, m.timer / m.duration);
    m.currentZ = 9.0 * (1 - t);
    if (t >= 1) {
      const owner = state.players.find((p) => p.id === m.ownerId);
      const rad = owner ? owner.fireRadius : 3;
      const meteorBomb: BombEntity = {
        id: m.id,
        x: m.targetX,
        y: m.targetY,
        ownerId: m.ownerId,
        fireRadius: rad,
        timer: 0,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 0,
        pierce: false,
        colorHex: getCharacterBombColor('nova'),
        sourceAbilityOwnerId: m.ownerId,
        sourceAbilityType: 'nova_meteor_impact',
      };
      detonateDeathmatchBomb(state, meteorBomb);
      sound.playNovaMeteorImpact();
      state.meteorStrikes.splice(i, 1);
    }
  }

  // 7. Mount Projectiles & Shockwave Effects
  if (state.mountProjectiles) {
    for (let i = state.mountProjectiles.length - 1; i >= 0; i--) {
      const proj = state.mountProjectiles[i];
      const step = proj.speed * deltaTime;
      proj.x += proj.dx * step;
      proj.y += proj.dy * step;
      proj.traveledDistance += step;

      let hit =
        proj.traveledDistance >= proj.maxDistance ||
        proj.x < bounds.minX - 0.3 ||
        proj.x > bounds.maxX + 0.3 ||
        proj.y < bounds.minY - 0.3 ||
        proj.y > bounds.maxY + 0.3;

      if (!hit) {
        const mTowers = getDefenseTowersList(state);
        for (let t = 0; t < mTowers.length; t++) {
          const tw = mTowers[t];
          if (Math.hypot(tw.x - proj.x, tw.y - proj.y) < DEFENSE_TOWER_COLLIDER_RADIUS + 0.35) {
            hit = true;
            break;
          }
        }
      }

      if (!hit) {
        for (const p of state.players) {
          if (p.id !== proj.ownerId && p.isAlive && Math.hypot(p.x - proj.x, p.y - proj.y) < 0.7) {
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        const expX = Math.max(bounds.minX, Math.min(bounds.maxX, proj.x));
        const expY = Math.max(bounds.minY, Math.min(bounds.maxY, proj.y));
        const rad = proj.explodeRadius || 3;
        for (const d of CARDINAL_DIRS) {
          for (let r = 0; r <= rad; r++) {
            const fx = expX + d.dx * r;
            const fy = expY + d.dy * r;
            if (fx < bounds.minX - 0.3 || fx > bounds.maxX + 0.3 || fy < bounds.minY - 0.3 || fy > bounds.maxY + 0.3) {
              break;
            }
            chainBombsNearPoint(state, fx, fy, proj.ownerId);
            destroyDeathmatchItemsNearPoint(state, fx, fy);
            for (const p of state.players) {
              if (p.isAlive && Math.hypot(p.x - fx, p.y - fy) < 0.72) {
                applyDeathmatchDamage(state, p, proj.ownerId, 'mount_missile', true);
              }
            }
            state.flames.push({
              x: fx,
              y: fy,
              timer: FLAME_DURATION,
              isCenter: r === 0,
              flameType: r === 0 ? 'center' : r === rad ? 'tip' : 'trail',
              direction: d.dir,
              sourceOwnerId: proj.ownerId,
              isSpecialAbilityFlame: true,
              isMountFlame: true,
              distance: r,
              renderKey: nextFlameKey(dm),
              attackId: proj.id,
            });
          }
        }
        sound.playExplosion();
        state.mountProjectiles.splice(i, 1);
      }
    }
  }

  if (state.mountEffects && !isTimeOut) {
    const ffDisabled = isDefenseFriendlyFireDisabled(state);
    for (let i = state.mountEffects.length - 1; i >= 0; i--) {
      const eff = state.mountEffects[i];
      eff.timer += deltaTime;
      const t = Math.min(1, eff.timer / eff.duration);
      const effOwner = findPlayerById(state.players, eff.ownerId);

      if (eff.type === 'solleon_roar') {
        eff.radius = 0.4 + t * 3.8;
        for (const p of state.players) {
          if (p.id === eff.ownerId || !p.isAlive) continue;
          if (ffDisabled && effOwner?.team && p.team && effOwner.team === p.team) continue;
          const dx = p.x - eff.x;
          const dy = p.y - eff.y;
          const dist = Math.hypot(dx, dy);
          if (dist < eff.radius && dist > 0.01) {
            const pushed = clampToArenaBounds(
              state,
              p.x + (dx / dist) * 6.5 * deltaTime,
              p.y + (dy / dist) * 6.5 * deltaTime,
              0.1
            );
            p.x = pushed.x;
            p.y = pushed.y;
            p.stunTimer = Math.max(p.stunTimer, 0.35);
          }
        }
        if (defense) {
          const rTowers = [defense.towers.blue, defense.towers.red];
          for (let tt = 0; tt < rTowers.length; tt++) {
            const tw = rTowers[tt];
            if (Math.hypot(tw.x - eff.x, tw.y - eff.y) <= eff.radius + DEFENSE_TOWER_COLLIDER_RADIUS) {
              damageDefenseTower(state, tw.team, eff.ownerId, eff.id, 35, 1.0);
            }
          }
        }
        for (const b of state.bombs) {
          if (!b.isFlying && !b.isHeld && !b.isSproutMine) {
            const dx = b.x - eff.x;
            const dy = b.y - eff.y;
            if (Math.hypot(dx, dy) < eff.radius) {
              b.isMoving = true;
              b.moveDirection = directionFromVector(dx, dy);
              b.moveSpeed = 8.5;
            }
          }
        }
      } else if (eff.type === 'borealis_frost') {
        const ndx = eff.dx ?? 0;
        const ndy = eff.dy ?? 1;
        for (const p of state.players) {
          if (p.id === eff.ownerId || !p.isAlive || (p.spawnProtectionTimer || 0) > 0) continue;
          if (ffDisabled && effOwner?.team && p.team && effOwner.team === p.team) continue;
          const dx = p.x - eff.x;
          const dy = p.y - eff.y;
          const proj = dx * ndx + dy * ndy;
          const perp = Math.abs(dx * -ndy + dy * ndx);
          if (proj >= 0 && proj <= eff.radius && perp <= 0.95) {
            const wasFrozen = (p.frozenTimer || 0) > 0;
            p.frozenTimer = 4.0;
            if (!wasFrozen) {
              sound.playFrostFreeze();
            }
          }
        }
        if (defense) {
          const fTowers = [defense.towers.blue, defense.towers.red];
          for (let tt = 0; tt < fTowers.length; tt++) {
            const tw = fTowers[tt];
            const dx = tw.x - eff.x;
            const dy = tw.y - eff.y;
            const proj = dx * ndx + dy * ndy;
            const perp = Math.abs(dx * -ndy + dy * ndx);
            if (proj >= -DEFENSE_TOWER_COLLIDER_RADIUS && proj <= eff.radius + DEFENSE_TOWER_COLLIDER_RADIUS && perp <= 0.95 + DEFENSE_TOWER_COLLIDER_RADIUS) {
              damageDefenseTower(state, tw.team, eff.ownerId, eff.id, 25, 1.0);
            }
          }
        }
      }

      if (eff.timer >= eff.duration) {
        state.mountEffects.splice(i, 1);
      }
    }
  } else if (state.mountEffects && isTimeOut) {
    for (let i = state.mountEffects.length - 1; i >= 0; i--) {
      const eff = state.mountEffects[i];
      eff.timer += deltaTime;
      if (eff.timer >= eff.duration) {
        state.mountEffects.splice(i, 1);
      }
    }
  }
}
