import { BOMB_FUSE_TIME, FLAME_DURATION, getCharacterBombColor } from '../constants';
import { GameState, getCols, getRows } from '../engine/types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import { PlayerStats } from '../types';
import { getDeathmatchArenaDefinition } from './arenaRegistry';
import { applyDeathmatchDamage, triggerDeathmatchPunchAction } from './deathmatchCombat';
import {
  advancePathAvoidingSolidPlayers,
  cancelSpawnProtection,
  chainBombsNearPoint,
  clampToArenaBounds,
  computeDmBombOverlappingPlayers,
  destroyDeathmatchItemsNearPoint,
  directionFromVector,
  findDmPlayerById,
  getDeathmatchAngleFromDirection,
  getFacingVector,
  hasBombTooClose,
  isDefenseFriendlyFireDisabled,
  isRespawnPreAppear,
  nextDeathmatchId,
  nextFlameKey,
} from './deathmatchSpatial';
import { damageDefenseTower } from './defenseTowerSystem';
import { DEFENSE_TOWER_COLLIDER_RADIUS } from './types';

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
    gameAudioEvents.playSpecialAbility('vektor');
    return false;
  }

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

  const finalEndX = safeBodyEnd.x;
  const finalEndY = safeBodyEnd.y;
  const finalTrailDist = Math.hypot(finalEndX - originX, finalEndY - originY);
  if (finalTrailDist < 0.15) {
    gameAudioEvents.playSpecialAbility('vektor');
    return false;
  }

  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < rawPoints.length; i++) {
    const pt = rawPoints[i];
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

  const trailId = nextDeathmatchId('dm_vtrail');

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    state.laserHazards.push({
      id: nextDeathmatchId('dm_laser'),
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
  gameAudioEvents.playSpecialAbility('vektor');
  return true;
}

export function triggerDeathmatchAegisShieldBurst(state: GameState, player: PlayerStats): void {
  const burstRadius = 2.25;
  const burstRadiusSq = burstRadius * burstRadius;
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (other.id === player.id || !other.isAlive) continue;
    if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) continue;
    const dx = other.x - player.x;
    const dy = other.y - player.y;
    if (dx * dx + dy * dy <= burstRadiusSq) {
      applyDeathmatchDamage(state, other, player.id, 'aegis_burst', true);
    }
  }
  const defTowers = state.deathmatch?.defense?.towers;
  if (defTowers) {
    const burstKey = nextDeathmatchId('dm_aegis_key');
    const towerRad = burstRadius + DEFENSE_TOWER_COLLIDER_RADIUS;
    const towerRadSq = towerRad * towerRad;
    for (let ti = 0; ti < 2; ti++) {
      const tw = ti === 0 ? defTowers.blue : defTowers.red;
      const dx = tw.x - player.x;
      const dy = tw.y - player.y;
      if (dx * dx + dy * dy <= towerRadSq) {
        damageDefenseTower(state, tw.team, player.id, burstKey, 40, 1.0);
      }
    }
  }
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: nextDeathmatchId('dm_aegis_burst'),
    type: 'aegis_burst',
    ownerId: player.id,
    x: player.x,
    y: player.y,
    radius: burstRadius,
    timer: 0,
    duration: 0.58,
  });
  gameAudioEvents.playSpecialAbility('aegis');
  gameAudioEvents.playExplosion();
}

export function triggerDeathmatchSpecialAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const dm = state.deathmatch;
  const player = findDmPlayerById(state.players, playerId);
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
      gameAudioEvents.playSpecialAbility('vektor');
      return true;
    }

    case 'bastion': {
      const pos = clampToArenaBounds(state, player.x, player.y, 0.15);
      if (hasBombTooClose(state.bombs, pos.x, pos.y, 0.75)) return false;
      state.bombs.push({
        id: nextDeathmatchId('dm_volcano'),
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
      gameAudioEvents.playBombDrop();
      return true;
    }

    case 'sprout': {
      const pos = clampToArenaBounds(state, player.x, player.y, 0.15);
      state.bombs.push({
        id: nextDeathmatchId('dm_mine'),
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
      gameAudioEvents.playBombDrop();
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
        id: nextDeathmatchId('dm_shock'),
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
      gameAudioEvents.playBombDrop();
      return true;
    }

    case 'aegis': {
      player.isShieldedByAegis = true;
      player.specialActiveTimer = 3.5;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playSpecialAbility('aegis');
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
      gameAudioEvents.playSpecialAbility('hopper');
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
          for (let bi = 0; bi < state.bombs.length; bi++) {
            const bomb = state.bombs[bi];
            if (bomb.id === held.id) {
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
              gameAudioEvents.playClampThrow();
              break;
            }
          }
        } else if (typeof held.id === 'number') {
          const victim = findDmPlayerById(state.players, held.id);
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
            gameAudioEvents.playClampThrow();
          }
        }
        return true;
      }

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
          gameAudioEvents.playClampGrab();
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
          gameAudioEvents.playClampGrab();
          return true;
        }
      }
      return false;
    }

    case 'nova': {
      const pos = clampToArenaBounds(state, player.x, player.y, 0.15);
      if (hasBombTooClose(state.bombs, pos.x, pos.y, 0.75)) return false;
      state.bombs.push({
        id: nextDeathmatchId('dm_nova'),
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
      gameAudioEvents.playBombDrop();
      return true;
    }
  }

  return false;
}

export function executeDeathmatchPakupakuMissile(state: GameState, player: PlayerStats): void {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountProjectiles) state.mountProjectiles = [];
  const spawnX = player.x + ndx * 0.48;
  const spawnY = player.y + ndy * 0.48;
  state.mountProjectiles.push({
    id: nextDeathmatchId('dm_missile'),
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
  gameAudioEvents.playMountProjectileMissile(0);
  gameAudioEvents.playMissileJetThrust(0);
}

export function executeDeathmatchMogumoguDrill(state: GameState, player: PlayerStats): void {
  const dm = state.deathmatch;
  const { ndx, ndy } = getFacingVector(player.direction);
  const dest = advancePathAvoidingSolidPlayers(state, player, player.x, player.y, ndx, ndy, 1.4, 0.1);
  player.x = dest.x;
  player.y = dest.y;

  const hitRadSq = 1.35 * 1.35;
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (!other.isAlive || other.id === player.id) continue;
    if (other.team && player.team && other.team === player.team) continue;
    const dx = other.x - player.x;
    const dy = other.y - player.y;
    if (dx * dx + dy * dy <= hitRadSq) {
      applyDeathmatchDamage(state, other, player.id, 'mount_shadow', true);
    }
  }
  const defTowers = state.deathmatch?.defense?.towers;
  if (defTowers) {
    const drillKey = `drill_${player.id}_${Math.floor((dm?.elapsedSec ?? 0) * 10)}`;
    const drillRad = DEFENSE_TOWER_COLLIDER_RADIUS + 1.35;
    const drillRadSq = drillRad * drillRad;
    for (let ti = 0; ti < 2; ti++) {
      const tw = ti === 0 ? defTowers.blue : defTowers.red;
      const dx = tw.x - player.x;
      const dy = tw.y - player.y;
      if (dx * dx + dy * dy <= drillRadSq) {
        damageDefenseTower(state, tw.team, player.id, drillKey, 45, 0.8);
      }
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

export function executeDeathmatchBazookaBlast(state: GameState, player: PlayerStats): void {
  const dm = state.deathmatch;
  const { ndx, ndy } = getFacingVector(player.direction);
  const startX = player.x + ndx;
  const startY = player.y + ndy;
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow').getBounds(cols, rows);
  const beamAttackId = nextDeathmatchId('dm_bazooka');
  let steps = 0;
  for (let r = 1; r <= 10; r++) {
    const fx = player.x + ndx * r;
    const fy = player.y + ndy * r;
    if (
      fx < bounds.minX - 0.3 ||
      fx > bounds.maxX + 0.3 ||
      fy < bounds.minY - 0.3 ||
      fy > bounds.maxY + 0.3
    ) {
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
  gameAudioEvents.playMountProjectilePlasma();
  gameAudioEvents.playExplosion();
}

export function executeDeathmatchSolleonRoar(state: GameState, player: PlayerStats): void {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: nextDeathmatchId('dm_solleon'),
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
  gameAudioEvents.playMountAbility('golden_lion');
}

export function executeDeathmatchBorealisFrost(state: GameState, player: PlayerStats): void {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: nextDeathmatchId('dm_borealis'),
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
  gameAudioEvents.playMountAbility('frost_dragon');
  gameAudioEvents.playMountProjectileFrost();
}

export function triggerDeathmatchMountAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const dm = state.deathmatch;
  const player = findDmPlayerById(state.players, playerId);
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
      gameAudioEvents.playMountAbility(player.mount);
      return true;
    }

    case 'green_turtle': {
      player.pendingMountAttack = { mount: 'green_turtle', timer: 0, duration: 0.42 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.85;
      player.mountAbilityAnimDuration = 0.85;
      player.isMoving = false;
      gameAudioEvents.playMountAbility(player.mount);
      return true;
    }

    case 'pink_digger': {
      player.pendingMountAttack = { mount: 'pink_digger', timer: 0, duration: 0.28 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.68;
      player.mountAbilityAnimDuration = 0.68;
      player.isMoving = false;
      gameAudioEvents.playMountAbility(player.mount);
      return true;
    }

    case 'red_flyer': {
      player.pendingMountAttack = { mount: 'red_flyer', timer: 0, duration: 0.42 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.95;
      player.mountAbilityAnimDuration = 0.95;
      player.isMoving = false;
      gameAudioEvents.playMountAbility(player.mount);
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
        id: nextDeathmatchId('dm_umbra'),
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
      gameAudioEvents.playMountAbility(player.mount);
      return true;
    }
  }

  return false;
}

export function triggerDeathmatchPlayerAction(state: GameState, playerId: number): boolean {
  const player = findDmPlayerById(state.players, playerId);
  if (!player || !player.isAlive || state.roundState !== 'active') return false;
  if (player.hasPunch) return triggerDeathmatchPunchAction(state, playerId);
  if (player.mount) return triggerDeathmatchMountAbility(state, playerId);
  return triggerDeathmatchSpecialAbility(state, playerId);
}
