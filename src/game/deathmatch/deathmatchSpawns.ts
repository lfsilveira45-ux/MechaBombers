import { BASE_SPEED } from '../constants';
import { checkCurseTransfers, collectItem, dismountPlayer } from '../engine/movementSystem';
import {
  GameState,
  PLAYER_RADIUS,
  getCols,
  getRows,
  pickFairMountFromPool,
  setGridCellItem,
} from '../engine/types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import { Direction, MountType, PlayerStats, PowerUpType } from '../types';
import { getDeathmatchArenaDefinition } from './arenaRegistry';
import {
  clampToArenaBounds,
  directionFromVector,
  getDeathmatchAngleFromDirection,
  getDeathmatchColliderRadius,
  isDeathmatchSolidCollider,
  isPlayerOverlappingContinuousBomb,
  isRespawnPreAppear,
  nextDeathmatchId,
  resolveDeathmatchSpotAgainstSolidPlayers,
} from './deathmatchSpatial';
import {
  DEATHMATCH_RESPAWN_ANIM_SECONDS,
  DEATHMATCH_SPAWN_SHIELD_SECONDS,
  DEATHMATCH_RESPAWN_LEAD_IN_SECONDS,
  DEATHMATCH_SPAWN_WARNING_SECONDS,
  DEFENSE_TOWER_COLLIDER_RADIUS,
  DeathmatchRuntimeState,
  TeamId,
} from './types';
import {
  clampDropsPerRain,
  getEnabledDeathmatchItems,
  getEnabledDeathmatchMounts,
} from './validation';

function collectDeathmatchItemAt(
  state: GameState,
  player: PlayerStats,
  gx: number,
  gy: number
): void {
  const cell = state.grid[gy]?.[gx];
  if (!cell || !cell.item) return;
  const dm = state.deathmatch;

  if (cell.item === 'egg') {
    if (player.mount !== null) return;
    const enabledMounts = dm ? getEnabledDeathmatchMounts(dm.mountEggConfig) : [];
    const pool: MountType[] = enabledMounts.length > 0 ? enabledMounts : ['blue_raptor'];
    const randomMount = pickFairMountFromPool(pool);

    player.mount = randomMount;
    player.isElevatedOnBlock = false;
    player.mountingTimer = 0.55;
    player.mountMaxCooldown =
      randomMount === 'blue_raptor' || randomMount === 'pink_digger' ? 1.0 : 30.0;
    const savedCd = player.mountCooldowns?.[randomMount] ?? 0;
    player.mountCooldown = Math.min(player.mountMaxCooldown, Math.max(0, savedCd));
    setGridCellItem(state, gx, gy, null);
    gameAudioEvents.playMountPickup();
    return;
  }

  collectItem(player, cell.item);
  setGridCellItem(state, gx, gy, null);
}

export function pickupDeathmatchItemsNearPlayer(state: GameState, player: PlayerStats): void {
  const keys = state.activeItemKeys;
  if (!keys || keys.length === 0) return;

  const pickupRadiusSq = 0.62 * 0.62;
  for (let i = keys.length - 1; i >= 0; i--) {
    const key = keys[i];
    const gx = key & 255;
    const gy = key >> 8;
    const dx = player.x - gx;
    const dy = player.y - gy;
    if (dx * dx + dy * dy <= pickupRadiusSq) {
      collectDeathmatchItemAt(state, player, gx, gy);
    }
  }
}

/**
 * Free 360 continuous planar movement (zero grid-snapping or corridor alignment)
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

  if (direction === 'none' && analogX * analogX + analogY * analogY < 0.0025) {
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
  const bounds = getDeathmatchArenaDefinition(state.deathmatch?.arenaId || 'meadow').getBounds(cols, rows);
  const defTowers = state.deathmatch?.defense?.towers;

  let curX = Math.max(bounds.minX, Math.min(bounds.maxX, player.x + vx * step));
  let curY = Math.max(bounds.minY, Math.min(bounds.maxY, player.y + vy * step));
  const actorSolid = isDeathmatchSolidCollider(player);
  const actorRadius = getDeathmatchColliderRadius(player);
  const bombMinSep = PLAYER_RADIUS + 0.42;
  const bombMinSepSq = bombMinSep * bombMinSep;
  const towerMinSep = actorRadius + DEFENSE_TOWER_COLLIDER_RADIUS;
  const towerMinSepSq = towerMinSep * towerMinSep;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < state.bombs.length; i++) {
      const b = state.bombs[i];
      if (b.isFlying || b.isHeld || b.isSproutMine) continue;
      if (b.overlappingPlayerIds && b.overlappingPlayerIds.includes(player.id)) continue;

      const dx = curX - b.x;
      const dy = curY - b.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < bombMinSepSq) {
        const intoDot = (b.x - player.x) * vx + (b.y - player.y) * vy;
        if (pass === 0 && player.hasKick && !b.isMoving && intoDot > 0.15) {
          b.isMoving = true;
          b.moveDirection = directionFromVector(b.x - player.x, b.y - player.y);
          b.moveSpeed = 8.0;
          gameAudioEvents.playBombKick();
        } else {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = bombMinSep - dist;
            curX += (dx / dist) * push;
            curY += (dy / dist) * push;
          } else {
            curX -= vx * step;
            curY -= vy * step;
          }
        }
      }
    }

    if (defTowers) {
      for (let ti = 0; ti < 2; ti++) {
        const tw = ti === 0 ? defTowers.blue : defTowers.red;
        const dx = curX - tw.x;
        const dy = curY - tw.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < towerMinSepSq) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = towerMinSep - dist;
            curX += (dx / dist) * push;
            curY += (dy / dist) * push;
          } else {
            curX -= vx * step;
            curY -= vy * step;
          }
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

function minHazardDistSqForPoint(state: GameState, playerId: number, cx: number, cy: number): number {
  let minSq = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.id !== playerId && p.isAlive) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < minSq) minSq = dSq;
    }
  }
  for (let i = 0; i < state.bombs.length; i++) {
    const b = state.bombs[i];
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < minSq) minSq = dSq;
  }
  for (let i = 0; i < state.flames.length; i++) {
    const f = state.flames[i];
    const dx = f.x - cx;
    const dy = f.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < minSq) minSq = dSq;
  }
  for (let i = 0; i < state.lavaHazards.length; i++) {
    const l = state.lavaHazards[i];
    const dx = l.x - cx;
    const dy = l.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < minSq) minSq = dSq;
  }
  for (let i = 0; i < state.shockHazards.length; i++) {
    const s = state.shockHazards[i];
    const dx = s.x - cx;
    const dy = s.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < minSq) minSq = dSq;
  }
  for (let i = 0; i < state.laserHazards.length; i++) {
    const lz = state.laserHazards[i];
    const dx = lz.x - cx;
    const dy = lz.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < minSq) minSq = dSq;
  }
  return minSq;
}

function findSafeRespawnPosition(state: GameState, player: PlayerStats): { x: number; y: number } {
  const cols = getCols(state);
  const rows = getRows(state);
  const dm = state.deathmatch;
  const arenaDef = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow');
  const bounds = arenaDef.getBounds(cols, rows);
  const team: TeamId = player.team || 'blue';
  const zone = arenaDef.getTeamSpawnZone(team, cols, rows);

  if (dm?.modeVariant === 'defense' && dm.defense) {
    const ownTower = dm.defense.towers[team];
    const dirSign = team === 'blue' ? 1 : -1;
    const dxOffsets = [1.65, 2.25, 1.35];
    const dyOffsets = [0, -1.05, 1.05, -2.0, 2.0, -2.9, 2.9];

    let bestTowerX = Math.max(bounds.minX + 0.5, Math.min(bounds.maxX - 0.5, ownTower.x + dirSign * 1.65));
    let bestTowerY = Math.max(bounds.minY + 0.5, Math.min(bounds.maxY - 0.5, ownTower.y));
    let bestTowerScore = -Infinity;

    for (let xi = 0; xi < dxOffsets.length; xi++) {
      for (let yi = 0; yi < dyOffsets.length; yi++) {
        const cx = Math.max(bounds.minX + 0.5, Math.min(bounds.maxX - 0.5, ownTower.x + dirSign * dxOffsets[xi]));
        const cy = Math.max(bounds.minY + 0.5, Math.min(bounds.maxY - 0.5, ownTower.y + dyOffsets[yi]));
        const priorityBonus = -xi * 0.12 - Math.abs(dyOffsets[yi]) * 0.05;
        const minSq = minHazardDistSqForPoint(state, player.id, cx, cy);
        const minDist = Number.isFinite(minSq) ? Math.sqrt(minSq) : 2.6;
        const score = Math.min(minDist, 2.6) + priorityBonus;
        if (score > bestTowerScore) {
          bestTowerScore = score;
          bestTowerX = cx;
          bestTowerY = cy;
        }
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

  for (let i = 0; i < 40; i++) {
    const isHome = i < 24;
    const cx = isHome
      ? zone.minX + Math.random() * Math.max(1, zone.maxX - zone.minX)
      : bounds.minX + 0.75 + Math.random() * Math.max(1, bounds.maxX - bounds.minX - 1.5);
    const cy = isHome
      ? zone.minY + Math.random() * Math.max(1, zone.maxY - zone.minY)
      : bounds.minY + 0.75 + Math.random() * Math.max(1, bounds.maxY - bounds.minY - 1.5);
    const homeBonus = isHome ? 1.5 : 0;
    const minSq = minHazardDistSqForPoint(state, player.id, cx, cy);
    const minDist = Number.isFinite(minSq) ? Math.sqrt(minSq) : 12;
    const score = Math.min(minDist, 12) + homeBonus;
    if (score > bestScore) {
      bestScore = score;
      bestX = cx;
      bestY = cy;
    }
  }

  return {
    x: Math.round(Math.max(bounds.minX + 0.4, Math.min(bounds.maxX - 0.4, bestX)) * 100) / 100,
    y: Math.round(Math.max(bounds.minY + 0.4, Math.min(bounds.maxY - 0.4, bestY)) * 100) / 100,
  };
}

export function respawnDeathmatchPlayer(state: GameState, player: PlayerStats): void {
  const rawPos = findSafeRespawnPosition(state, player);
  player.isAlive = true;
  player.deathTimer = 0;
  player.respawnTimer = 0;
  player.respawnAnimDuration = DEATHMATCH_RESPAWN_ANIM_SECONDS;
  player.respawnAnimTimer = DEATHMATCH_RESPAWN_ANIM_SECONDS;
  dismountPlayer(player);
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

  let activeBombCount = 0;
  for (let bi = 0; bi < state.bombs.length; bi++) {
    const b = state.bombs[bi];
    if (b.ownerId === player.id && !b.isSproutMine) activeBombCount++;
  }
  player.activeBombs = activeBombCount;

  const dm = state.deathmatch;
  if (dm && dm.playerStats[player.id]) {
    dm.playerStats[player.id].respawnTimer = 0;
    dm.playerStats[player.id].spawnProtectionTimer = totalRespawnProtection;
  }
}

function findSafeSpawnCoordinates(
  state: GameState,
  count: number
): Array<{ x: number; y: number }> {
  const cols = getCols(state);
  const rows = getRows(state);
  const dm = state.deathmatch;
  const pending = dm?.pendingSpawns || [];
  const defTowers = dm?.defense?.towers;
  const towerClearR = DEFENSE_TOWER_COLLIDER_RADIUS + 0.65;
  const towerClearRSq = towerClearR * towerClearR;

  const isCellSafe = (gx: number, gy: number, chosen: Array<{ x: number; y: number }>): boolean => {
    const cell = state.grid[gy]?.[gx];
    if (!cell || cell.type !== 'empty' || cell.item !== null) return false;

    for (let i = 0; i < pending.length; i++) {
      const dx = pending[i].x - gx;
      const dy = pending[i].y - gy;
      if (dx * dx + dy * dy < 1.35 * 1.35) return false;
    }
    for (let i = 0; i < chosen.length; i++) {
      const dx = chosen[i].x - gx;
      const dy = chosen[i].y - gy;
      if (dx * dx + dy * dy < 1.75 * 1.75) return false;
    }
    for (let i = 0; i < state.players.length; i++) {
      const pl = state.players[i];
      if (!pl.isAlive) continue;
      const dx = pl.x - gx;
      const dy = pl.y - gy;
      if (dx * dx + dy * dy < 1.35 * 1.35) return false;
    }
    for (let i = 0; i < state.bombs.length; i++) {
      const dx = state.bombs[i].x - gx;
      const dy = state.bombs[i].y - gy;
      if (dx * dx + dy * dy < 1.25 * 1.25) return false;
    }
    for (let i = 0; i < state.flames.length; i++) {
      const dx = state.flames[i].x - gx;
      const dy = state.flames[i].y - gy;
      if (dx * dx + dy * dy < 1.15 * 1.15) return false;
    }
    for (let i = 0; i < state.lavaHazards.length; i++) {
      const dx = state.lavaHazards[i].x - gx;
      const dy = state.lavaHazards[i].y - gy;
      if (dx * dx + dy * dy < 1.15 * 1.15) return false;
    }
    for (let i = 0; i < state.shockHazards.length; i++) {
      const dx = state.shockHazards[i].x - gx;
      const dy = state.shockHazards[i].y - gy;
      if (dx * dx + dy * dy < 1.15 * 1.15) return false;
    }
    for (let i = 0; i < state.laserHazards.length; i++) {
      const dx = state.laserHazards[i].x - gx;
      const dy = state.laserHazards[i].y - gy;
      if (dx * dx + dy * dy < 1.15 * 1.15) return false;
    }
    if (defTowers) {
      const bdx = defTowers.blue.x - gx;
      const bdy = defTowers.blue.y - gy;
      const rdx = defTowers.red.x - gx;
      const rdy = defTowers.red.y - gy;
      if (bdx * bdx + bdy * bdy < towerClearRSq || rdx * rdx + rdy * rdy < towerClearRSq) {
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
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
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
    const gx = keys[i] & 255;
    const gy = keys[i] >> 8;
    if (state.grid[gy]?.[gx]?.item === 'egg') count++;
  }
  const pending = state.deathmatch?.pendingSpawns || [];
  for (let i = 0; i < pending.length; i++) {
    if (pending[i].kind === 'egg') count++;
  }
  return count;
}

export function stepDeathmatchSpawns(
  state: GameState,
  dm: DeathmatchRuntimeState,
  deltaTime: number
): void {
  dm.itemRainTimer -= deltaTime;
  if (dm.itemRainTimer <= 0) {
    dm.itemRainTimer = dm.itemRainInterval;
    const pool = getEnabledDeathmatchItems(dm.itemRainConfig);
    if (pool.length > 0) {
      const qty = clampDropsPerRain(dm.itemRainConfig.dropsPerRain);
      const coords = findSafeSpawnCoordinates(state, qty);
      if (coords.length > 0) {
        for (let i = 0; i < coords.length; i++) {
          const coord = coords[i];
          const itemType = pool[Math.floor(Math.random() * pool.length)];
          dm.pendingSpawns.push({
            id: nextDeathmatchId('dm_rain'),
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
        gameAudioEvents.playSpawnWarning('item');
      }
    }
  }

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
              id: nextDeathmatchId('dm_egg'),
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
            gameAudioEvents.playSpawnWarning('egg');
          }
        }
      }
    }
  }

  for (let i = dm.pendingSpawns.length - 1; i >= 0; i--) {
    const sp = dm.pendingSpawns[i];
    sp.timer -= deltaTime;
    if (sp.timer <= 0) {
      const cell = state.grid[sp.y]?.[sp.x];
      if (cell && cell.type === 'empty' && !cell.item) {
        setGridCellItem(state, sp.x, sp.y, sp.itemType);
      }
      const last = dm.pendingSpawns.length - 1;
      if (i !== last) dm.pendingSpawns[i] = dm.pendingSpawns[last];
      dm.pendingSpawns.pop();
    }
  }
}
