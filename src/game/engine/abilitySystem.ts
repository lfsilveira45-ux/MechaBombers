import { BOMB_FUSE_TIME, FLAME_DURATION, getCharacterBombColor } from '../constants';
import { BombEntity, FlameCell, PlayerStats } from '../types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import { GameState, getCols, getRows, getOverlappingPlayerIds, setGridCellItem } from './types';
import { punchForward } from './bombSystem';
import { dismountPlayer, killPlayer } from './movementSystem';
import {
  computeClassicHopperLandingSpot,
  findGroundedBombAt,
  findPlayerById,
  getAngleFromDirection,
  getDirectionFromAngle,
  getFacingVector,
  hasAnyBombAt,
  nextEngineId,
} from './engineHelpers';
import { isStoryTileBlocked } from '../story/storyWorldGenerator';
import { dispatchStoryDamageToEntity } from '../story/storyCombatResolver';

export { getAngleFromDirection, getDirectionFromAngle, computeClassicHopperLandingSpot };

/**
 * Trigger player punch attack directly (for dedicated SOCO button), respecting punch item and cooldown
 */
export function triggerPunchAction(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active' || state.story?.isShipInterior) return false;
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || player.abilityCooldown > 0 || player.stunTimer > 0 || (player.vektorPrepTimer && player.vektorPrepTimer > 0)) return false;
  if (!player.hasPunch) return false;

  const didPunch = punchForward(state, playerId);
  if (didPunch) {
    player.abilityCooldown = 0.38;
  }
  return didPunch;
}

/**
 * Trigger player / mount special action (Mount Jump, Dash, Brake, or Punch)
 */
export function triggerPlayerAction(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active' || state.story?.isShipInterior) return false;

  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || player.abilityCooldown > 0 || player.stunTimer > 0 || (player.vektorPrepTimer && player.vektorPrepTimer > 0)) return false;

  // 1. If has boxing glove, punch!
  if (player.hasPunch) {
    punchForward(state, playerId);
    player.abilityCooldown = 0.38;
    return true;
  }

  // 2. Mount special skills
  if (player.mount === 'blue_raptor') {
    let dx = 0;
    let dy = 0;
    if (player.direction.includes('up')) dy = -2;
    else if (player.direction.includes('down')) dy = 2;
    if (player.direction.includes('left')) dx = -2;
    else if (player.direction.includes('right')) dx = 2;

    const targetX = Math.round(player.x + dx);
    const targetY = Math.round(player.y + dy);

    const cols = getCols(state);
    const rows = getRows(state);
    if (targetX > 0 && targetX < cols - 1 && targetY > 0 && targetY < rows - 1) {
      const destCell = state.grid[targetY]?.[targetX];
      if (destCell && destCell.type === 'empty' && !hasAnyBombAt(state.bombs, targetX, targetY)) {
        player.x = targetX;
        player.y = targetY;
        player.abilityCooldown = 1.0;
        gameAudioEvents.playMountAbility(player.mount);
        return true;
      }
    }
  } else if (player.mount === 'green_turtle') {
    for (let bi = 0; bi < state.bombs.length; bi++) {
      const b = state.bombs[bi];
      const dx = b.x - player.x;
      const dy = b.y - player.y;
      if (dx * dx + dy * dy < 9.0) {
        b.isMoving = false;
        b.moveDirection = 'none';
      }
    }
    player.abilityCooldown = 0.6;
    gameAudioEvents.playMountAbility(player.mount);
    return true;
  } else if (player.mount === 'pink_digger') {
    player.abilityCooldown = 0.8;
    gameAudioEvents.playMountAbility(player.mount);
    return true;
  }

  // 3. Fallback to Character Exclusive Special Ability
  if (triggerSpecialAbility(state, playerId)) {
    return true;
  }

  return false;
}

export function executeVektorDash(state: GameState, player: PlayerStats): boolean {
  const cols = getCols(state);
  const rows = getRows(state);
  let dx = 0;
  let dy = 0;
  if (player.specialAimAngle !== undefined) {
    const ndx = Math.sin(player.specialAimAngle);
    const ndy = Math.cos(player.specialAimAngle);
    const threshold = 0.3827;
    dx = Math.abs(ndx) >= threshold ? Math.sign(ndx) : 0;
    dy = Math.abs(ndy) >= threshold ? Math.sign(ndy) : 0;
    player.direction = getDirectionFromAngle(player.specialAimAngle);
    player.specialAimAngle = undefined;
  } else {
    if (player.direction.includes('up')) dy = -1;
    else if (player.direction.includes('down')) dy = 1;
    if (player.direction.includes('left')) dx = -1;
    else if (player.direction.includes('right')) dx = 1;
  }
  if (dx === 0 && dy === 0) dy = 1;

  const originX = Math.round(player.x);
  const originY = Math.round(player.y);
  let finalX = originX;
  let finalY = originY;
  const traversedCells: Array<{ x: number; y: number }> = [];

  for (let step = 1; step <= 10; step++) {
    const tx = originX + dx * step;
    const ty = originY + dy * step;
    if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) break;
    const cell = state.grid[ty]?.[tx];
    if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block' || (state.story && isStoryTileBlocked(state, tx, ty))) break;
    finalX = tx;
    finalY = ty;
    traversedCells.push({ x: tx, y: ty });
  }

  if (traversedCells.length === 0) {
    gameAudioEvents.playSpecialAbility('vektor');
    return false;
  }

  const trailId = nextEngineId('vtrail');

  for (const c of traversedCells) {
    state.laserHazards.push({
      id: nextEngineId('laser'),
      x: c.x,
      y: c.y,
      timer: 3.0,
      ownerId: player.id,
      trailId,
      startX: originX,
      startY: originY,
      endX: finalX,
      endY: finalY,
    });

    for (let pi = 0; pi < state.players.length; pi++) {
      const other = state.players[pi];
      if (other.id !== player.id && other.isAlive && !other.isInvulnerable) {
        const odx = other.x - c.x;
        const ody = other.y - c.y;
        if (odx * odx + ody * ody < 0.4225) {
          if (other.isShieldedByAegis) continue;
          if (state.story) {
            dispatchStoryDamageToEntity(state, other, player.id, trailId);
          } else if (other.mount) {
            dismountPlayer(other);
            other.isInvulnerable = true;
            other.invulnerableTimer = 1.8;
            gameAudioEvents.playMountDeath();
          } else if (other.hasHeart) {
            other.hasHeart = false;
            other.isInvulnerable = true;
            other.invulnerableTimer = 3.0;
            other.heartSaved = true;
            other.heartEffectTimer = 3.0;
            gameAudioEvents.playMountHit();
          } else {
            killPlayer(other);
          }
        }
      }
    }
  }

  player.vektorDashStartX = originX;
  player.vektorDashStartY = originY;
  player.x = finalX;
  player.y = finalY;
  player.vektorDashTimer = 0.35;
  gameAudioEvents.playSpecialAbility('vektor');
  return true;
}

/**
 * Trigger exclusive character combat ability
 */
export function triggerSpecialAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active' || state.story?.isShipInterior) return false;
  const player = findPlayerById(state.players, playerId);
  if (
    !player ||
    !player.isAlive ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0) ||
    player.isHeldByClamp != null ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    return false;
  }
  if (player.specialCooldown > 0 && !(player.character === 'clamp' && player.clampHeldTarget)) return false;

  const charId = player.character;
  const cols = getCols(state);
  const rows = getRows(state);

  switch (charId) {
    case 'vektor': {
      player.vektorPrepTimer = 2.0;
      player.vektorPrepDuration = 2.0;
      player.specialAimAngle = getAngleFromDirection(player.direction);
      player.isMoving = false;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playSpecialAbility('vektor');
      return true;
    }

    case 'bastion': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (hasAnyBombAt(state.bombs, px, py)) return false;

      const volcanoBomb: BombEntity = {
        id: nextEngineId('volcano_bomb'),
        x: px,
        y: py,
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
        overlappingPlayerIds: getOverlappingPlayerIds(state, px, py),
        colorHex: getCharacterBombColor(player.character),
      };

      state.bombs.push(volcanoBomb);
      player.activeBombs++;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playBombDrop();
      return true;
    }

    case 'sprout': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (hasAnyBombAt(state.bombs, px, py)) return false;

      const sproutMine: BombEntity = {
        id: nextEngineId('sprout_mine'),
        x: px,
        y: py,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: 30.0,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 0,
        pierce: player.hasPierce,
        isSproutMine: true,
        sproutMineArmed: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'sprout_mine',
        overlappingPlayerIds: getOverlappingPlayerIds(state, px, py),
        colorHex: getCharacterBombColor(player.character),
      };

      state.bombs.push(sproutMine);
      player.activeBombs++;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playBombDrop();
      return true;
    }

    case 'prism': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      const cell = state.grid[py]?.[px];
      if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') return false;
      if (hasAnyBombAt(state.bombs, px, py)) return false;

      const prismaticBomb: BombEntity = {
        id: nextEngineId('prism_bomb'),
        x: px,
        y: py,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: BOMB_FUSE_TIME,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 7.5,
        pierce: player.hasPierce,
        isPrismatic: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'prism_overload',
        overlappingPlayerIds: getOverlappingPlayerIds(state, px, py),
        colorHex: getCharacterBombColor(player.character),
      };

      state.bombs.push(prismaticBomb);
      player.activeBombs++;
      player.specialPrepared = false;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playBombDrop();
      return true;
    }

    case 'fuse': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (hasAnyBombAt(state.bombs, px, py)) return false;

      const shockBomb: BombEntity = {
        id: nextEngineId('fuse_shock'),
        x: px,
        y: py,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: BOMB_FUSE_TIME,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 7.5,
        pierce: player.hasPierce,
        isElectricShockBomb: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'fuse_shock',
        overlappingPlayerIds: getOverlappingPlayerIds(state, px, py),
        colorHex: getCharacterBombColor(player.character),
      };

      state.bombs.push(shockBomb);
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
      if (player.isHopping) return false;
      const aimAngle = getAngleFromDirection(player.direction);
      const land = computeClassicHopperLandingSpot(state, player.x, player.y, aimAngle);

      player.isHopping = true;
      player.hopperJumpTimer = 2.0;
      player.hopperDuration = 2.0;
      player.hopperStartX = player.x;
      player.hopperStartY = player.y;
      player.hopperTargetX = land.x;
      player.hopperTargetY = land.y;
      player.specialAimAngle = aimAngle;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playSpecialAbility('hopper');
      return true;
    }

    case 'echo': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (hasAnyBombAt(state.bombs, px, py)) return false;

      const echoBomb: BombEntity = {
        id: nextEngineId('echo_bomb'),
        x: px,
        y: py,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: BOMB_FUSE_TIME,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 7.5,
        pierce: player.hasPierce,
        isEchoBomb: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'echo_perimeter_wave',
        overlappingPlayerIds: getOverlappingPlayerIds(state, px, py),
        colorHex: getCharacterBombColor(player.character),
      };

      state.bombs.push(echoBomb);
      player.activeBombs++;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playBombDrop();
      return true;
    }

    case 'clamp': {
      if (player.clampHeldTarget) {
        hurlClampTarget(state, player);
        return true;
      }

      const px = Math.round(player.x);
      const py = Math.round(player.y);

      let targetBomb: BombEntity | undefined;
      for (let bi = 0; bi < state.bombs.length; bi++) {
        const b = state.bombs[bi];
        if (!b.isFlying && !b.isHeld) {
          const bdx = b.x - px;
          const bdy = b.y - py;
          if (bdx * bdx + bdy * bdy <= 1.8225) {
            targetBomb = b;
            break;
          }
        }
      }
      if (targetBomb) {
        targetBomb.isHeld = true;
        targetBomb.heldByPlayerId = player.id;
        player.clampHeldTarget = { type: 'bomb', id: targetBomb.id };
        player.clampHoldTimer = 5.0;
        player.clampGrabTimer = 0.32;
        player.specialCooldown = player.specialMaxCooldown || 2.5;
        gameAudioEvents.playClampGrab();
        return true;
      }

      let targetPlayer: PlayerStats | undefined;
      for (let pi = 0; pi < state.players.length; pi++) {
        const p = state.players[pi];
        if (p.id !== player.id && p.isAlive) {
          const pdx = p.x - px;
          const pdy = p.y - py;
          if (pdx * pdx + pdy * pdy <= 1.8225) {
            targetPlayer = p;
            break;
          }
        }
      }
      if (targetPlayer) {
        targetPlayer.isHeldByClamp = player.id;
        player.clampHeldTarget = { type: 'player', id: targetPlayer.id };
        player.clampHoldTimer = 5.0;
        player.clampGrabTimer = 0.32;
        player.specialCooldown = player.specialMaxCooldown || 2.5;
        gameAudioEvents.playClampGrab();
        return true;
      }

      const newClawBomb: BombEntity = {
        id: nextEngineId('clamp_claw'),
        x: px,
        y: py,
        ownerId: player.id,
        fireRadius: player.fireRadius,
        timer: BOMB_FUSE_TIME,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 7.5,
        pierce: player.hasPierce,
        isHeld: true,
        heldByPlayerId: player.id,
        isClampHurled: true,
        sourceAbilityOwnerId: player.id,
        sourceAbilityType: 'clamp_claw',
        overlappingPlayerIds: getOverlappingPlayerIds(state, px, py),
        colorHex: getCharacterBombColor(player.character),
      };
      state.bombs.push(newClawBomb);
      player.activeBombs++;
      player.clampHeldTarget = { type: 'bomb', id: newClawBomb.id };
      player.clampHoldTimer = 5.0;
      player.clampGrabTimer = 0.32;
      player.specialCooldown = player.specialMaxCooldown || 2.5;
      gameAudioEvents.playClampGrab();
      return true;
    }

    case 'nova': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (hasAnyBombAt(state.bombs, px, py)) return false;

      const solarBomb: BombEntity = {
        id: nextEngineId('nova_solar'),
        x: px,
        y: py,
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
        overlappingPlayerIds: getOverlappingPlayerIds(state, px, py),
        colorHex: getCharacterBombColor(player.character),
      };

      state.bombs.push(solarBomb);
      player.activeBombs++;
      player.specialCooldown = player.specialMaxCooldown;
      gameAudioEvents.playBombDrop();
      return true;
    }
  }

  return false;
}

/**
 * Hurl bomb or player held by Clamp up to 10 blocks forward without direct damage
 */
export function hurlClampTarget(state: GameState, player: PlayerStats) {
  if (!player.clampHeldTarget) return;
  const target = player.clampHeldTarget;
  player.clampHeldTarget = null;
  player.clampHoldTimer = 0;
  player.clampGrabTimer = 0;
  player.clampThrowTimer = 0.42;
  player.specialCooldown = player.specialMaxCooldown || 2.5;

  const { dx, dy, ndx, ndy } = getFacingVector(player.direction);
  const clawStartX = player.x + ndx * 0.82;
  const clawStartY = player.y + ndy * 0.82;

  const cols = getCols(state);
  const rows = getRows(state);
  let targetX = Math.round(player.x);
  let targetY = Math.round(player.y);
  for (let step = 1; step <= 10; step++) {
    const tx = Math.round(player.x + dx * step);
    const ty = Math.round(player.y + dy * step);
    if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) break;
    targetX = tx;
    targetY = ty;
    if (target.type === 'player') {
      const c = state.grid[ty]?.[tx];
      if (c && (c.type === 'hard_block' || c.type === 'soft_block')) {
        // Players stop just before solid blocks when hurled
        targetX = Math.round(player.x + dx * Math.max(0, step - 1));
        targetY = Math.round(player.y + dy * Math.max(0, step - 1));
        break;
      }
    }
  }

  if (target.type === 'bomb') {
    let bomb: BombEntity | undefined;
    for (let bi = 0; bi < state.bombs.length; bi++) {
      if (state.bombs[bi].id === target.id) {
        bomb = state.bombs[bi];
        break;
      }
    }
    if (bomb) {
      bomb.isHeld = false;
      bomb.heldByPlayerId = null;
      bomb.isFlying = true;
      bomb.flyStartX = clawStartX;
      bomb.flyStartY = clawStartY;
      bomb.flyTargetX = targetX;
      bomb.flyTargetY = targetY;
      bomb.flyDirX = dx;
      bomb.flyDirY = dy;
      bomb.flyArcHeight = 2.5;
      bomb.flyBounceHops = 0;
      bomb.flyThrowerId = player.id;
      bomb.flyLastHitPlayerId = null;
      bomb.flyTimer = 0;
      bomb.flyDuration = 0.55;
      gameAudioEvents.playClampThrow();
    }
  } else if (target.type === 'player' && typeof target.id === 'number') {
    const heldPlayer = findPlayerById(state.players, target.id);
    if (heldPlayer) {
      heldPlayer.isHeldByClamp = null;
      heldPlayer.clampThrownFlight = {
        timer: 0,
        duration: 0.65,
        startX: clawStartX,
        startY: clawStartY,
        targetX,
        targetY,
      };
      gameAudioEvents.playClampThrow();
    }
  }
}

export function firePakupakuMissile(state: GameState, player: PlayerStats) {
  const { ndx, ndy } = getFacingVector(player.direction);
  const spawnX = player.x + ndx * 0.08;
  const spawnY = player.y + ndy * 0.08;
  if (!state.mountProjectiles) state.mountProjectiles = [];
  state.mountProjectiles.push({
    id: nextEngineId('missile'),
    type: 'missile',
    ownerId: player.id,
    x: spawnX,
    y: spawnY,
    startX: spawnX,
    startY: spawnY,
    dx: ndx,
    dy: ndy,
    speed: 9.2,
    maxDistance: 12.0,
    traveledDistance: 0,
    explodeRadius: 5,
    flightHeight: 0.99,
  });
  gameAudioEvents.playMountProjectileMissile(0);
  gameAudioEvents.playMissileJetThrust(0);
}

export function fireBazookaBlast(state: GameState, player: PlayerStats) {
  const { dx, dy, ndx, ndy } = getFacingVector(player.direction);
  const cols = getCols(state);
  const rows = getRows(state);
  const baseX = Math.round(player.x);
  const baseY = Math.round(player.y);
  const rayCells: FlameCell[] = [];
  let reachedSteps = 0;

  for (let r = 1; r <= 10; r++) {
    const fx = baseX + dx * r;
    const fy = baseY + dy * r;
    if (fx < 1 || fx > cols - 2 || fy < 1 || fy > rows - 2) break;
    const cell = state.grid[fy]?.[fx];
    if (!cell || cell.type === 'hard_block') break;
    if (state.story && isStoryTileBlocked(state, fx, fy)) {
      break;
    }

    reachedSteps = r;

    if (cell.type === 'soft_block') {
      cell.type = 'empty';
      state.destroyedBlocks.push({ x: fx, y: fy, timer: 0.5 });
      rayCells.push({
        x: fx,
        y: fy,
        timer: FLAME_DURATION,
        isCenter: r === 1,
        flameType: 'tip',
        direction: player.direction,
        sourceOwnerId: player.id,
        isSpecialAbilityFlame: true,
        isMountFlame: true,
        colorTheme: '#e879f9',
        distance: r - 1,
        originX: baseX + dx,
        originY: baseY + dy,
        staggerDelay: (r - 1) * 0.015,
      });
      break;
    }

    const chainedBomb = findGroundedBombAt(state.bombs, fx, fy);
    if (chainedBomb) {
      if (chainedBomb.isSproutMine) chainedBomb.sproutMineArmed = false;
      if (chainedBomb.timer > 0.04) {
        chainedBomb.timer = 0.04;
      }
    }

    if (state.settings.bombsDestroyItems !== false && cell.item) {
      setGridCellItem(state, fx, fy, null);
    }

    rayCells.push({
      x: fx,
      y: fy,
      timer: FLAME_DURATION,
      isCenter: r === 1,
      flameType: r === 1 ? 'center' : 'trail',
      direction: player.direction,
      sourceOwnerId: player.id,
      isSpecialAbilityFlame: true,
      isMountFlame: true,
      colorTheme: '#e879f9',
      distance: r - 1,
      originX: baseX + dx,
      originY: baseY + dy,
      staggerDelay: (r - 1) * 0.015,
    });
  }

  if (rayCells.length > 1) {
    rayCells[rayCells.length - 1].flameType = 'tip';
  }
  for (const f of rayCells) {
    state.flames.push(f);
  }

  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: nextEngineId('bazooka_beam'),
    type: 'bazooka_beam',
    ownerId: player.id,
    x: player.x + ndx * 0.45,
    y: player.y + ndy * 0.45,
    dx: ndx,
    dy: ndy,
    radius: 0.45,
    length: Math.max(1.2, reachedSteps),
    timer: 0,
    duration: 0.65,
    direction: player.direction,
  });

  gameAudioEvents.playMountProjectilePlasma();
  gameAudioEvents.playExplosion();
}

export function fireSolleonRoar(state: GameState, player: PlayerStats) {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: nextEngineId('solleon_roar'),
    type: 'solleon_roar',
    ownerId: player.id,
    x: player.x + ndx * 0.52,
    y: player.y + ndy * 0.52,
    dx: ndx,
    dy: ndy,
    radius: 0.35,
    timer: 0,
    duration: 0.75,
    direction: player.direction,
  });
  gameAudioEvents.playMountAbility('golden_lion');
}

export function fireBorealisFrost(state: GameState, player: PlayerStats) {
  const { ndx, ndy } = getFacingVector(player.direction);
  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: nextEngineId('borealis_breath'),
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

export function fireMogumoguDrill(
  state: GameState,
  player: PlayerStats,
  targetX?: number,
  targetY?: number
) {
  const cols = getCols(state);
  const rows = getRows(state);
  const { dx, dy } = getFacingVector(player.direction);
  const tx = targetX ?? Math.round(player.x) + dx;
  const ty = targetY ?? Math.round(player.y) + dy;
  if (tx >= 1 && tx <= cols - 2 && ty >= 1 && ty <= rows - 2) {
    const cell = state.grid[ty]?.[tx];
    if (cell && cell.type === 'soft_block') {
      cell.type = 'empty';
      state.destroyedBlocks.push({ x: tx, y: ty, timer: 0.5 });
    }
  }
}

/**
 * Trigger mount special ability for the 7 official mounts with exact cooldowns and self-immunity
 */
export function triggerMountAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active' || state.story?.isShipInterior) return false;
  const player = findPlayerById(state.players, playerId);
  if (
    !player ||
    !player.isAlive ||
    !player.mount ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0) ||
    player.isHeldByClamp != null ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    return false;
  }
  if (player.mountCooldown > 0 || player.pendingMountAttack) return false;

  const mount = player.mount;
  const cols = getCols(state);
  const rows = getRows(state);
  const { dx, dy, ndx, ndy } = getFacingVector(player.direction);

  switch (mount) {
    case 'blue_raptor': {
      const targetX = Math.round(player.x) + dx;
      const targetY = Math.round(player.y) + dy;
      const jumpDur = 0.46;

      player.mountJumpTimer = jumpDur;
      player.mountJumpDuration = jumpDur;
      player.mountAbilityAnimationTimer = jumpDur;
      player.mountAbilityAnimDuration = jumpDur;
      player.mountCooldown = 1.0;
      player.mountMaxCooldown = 1.0;
      player.mountJumpStartX = player.x;
      player.mountJumpStartY = player.y;
      player.mountJumpTargetX = player.x;
      player.mountJumpTargetY = player.y;
      player.mountJumpTargetElevated = Boolean(player.isElevatedOnBlock);
      player.isMoving = false;
      gameAudioEvents.playMountAbility(mount);

      if (targetX >= 1 && targetX <= cols - 2 && targetY >= 1 && targetY <= rows - 2) {
        const cell = state.grid[targetY]?.[targetX];
        const hasBomb = !!findGroundedBombAt(state.bombs, targetX, targetY);
        if (!player.isElevatedOnBlock && cell && cell.type === 'soft_block') {
          player.mountJumpTargetX = targetX;
          player.mountJumpTargetY = targetY;
          player.mountJumpTargetElevated = true;
        } else if (player.isElevatedOnBlock) {
          if (cell && cell.type === 'empty' && !hasBomb) {
            player.mountJumpTargetX = targetX;
            player.mountJumpTargetY = targetY;
            player.mountJumpTargetElevated = false;
          } else if (cell && cell.type === 'soft_block') {
            player.mountJumpTargetX = targetX;
            player.mountJumpTargetY = targetY;
            player.mountJumpTargetElevated = true;
          }
        } else {
          // Leap forward across a bomb or open ground to a valid empty tile (up to 2 tiles)
          const farX = Math.round(player.x) + dx * 2;
          const farY = Math.round(player.y) + dy * 2;
          const farInBounds = farX >= 1 && farX <= cols - 2 && farY >= 1 && farY <= rows - 2;
          const farCell = farInBounds ? state.grid[farY]?.[farX] : undefined;
          const farHasBomb = farInBounds ? !!findGroundedBombAt(state.bombs, farX, farY) : true;
          if (
            farInBounds &&
            cell &&
            cell.type !== 'hard_block' &&
            farCell &&
            farCell.type === 'empty' &&
            !(state.story && isStoryTileBlocked(state, farX, farY)) &&
            !farHasBomb
          ) {
            player.mountJumpTargetX = farX;
            player.mountJumpTargetY = farY;
            player.mountJumpTargetElevated = false;
          } else if (
            cell &&
            cell.type === 'empty' &&
            !(state.story && isStoryTileBlocked(state, targetX, targetY)) &&
            !hasBomb
          ) {
            player.mountJumpTargetX = targetX;
            player.mountJumpTargetY = targetY;
            player.mountJumpTargetElevated = false;
          }
        }
      }
      return true;
    }

    case 'green_turtle': {
      player.pendingMountAttack = { mount: 'green_turtle', timer: 0, duration: 0.42 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.85;
      player.mountAbilityAnimDuration = 0.85;
      player.isMoving = false;
      gameAudioEvents.playMountAbility(mount);
      return true;
    }

    case 'pink_digger': {
      const targetX = Math.round(player.x) + dx;
      const targetY = Math.round(player.y) + dy;
      if (targetX >= 1 && targetX <= cols - 2 && targetY >= 1 && targetY <= rows - 2) {
        const cell = state.grid[targetY]?.[targetX];
        if (cell && cell.type === 'soft_block') {
          player.pendingMountAttack = {
            mount: 'pink_digger',
            timer: 0,
            duration: 0.28,
            targetX,
            targetY,
          };
          player.mountCooldown = 1.0;
          player.mountMaxCooldown = 1.0;
          player.mountAbilityAnimationTimer = 0.68;
          player.mountAbilityAnimDuration = 0.68;
          player.isMoving = false;
          gameAudioEvents.playMountAbility(mount);
          return true;
        }
      }
      break;
    }

    case 'red_flyer': {
      player.pendingMountAttack = { mount: 'red_flyer', timer: 0, duration: 0.42 };
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.95;
      player.mountAbilityAnimDuration = 0.95;
      player.isMoving = false;
      gameAudioEvents.playMountAbility(mount);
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
      const targetX = Math.round(player.x) + dx * 3;
      const targetY = Math.round(player.y) + dy * 3;
      if (targetX >= 1 && targetX <= cols - 2 && targetY >= 1 && targetY <= rows - 2) {
        const cell = state.grid[targetY]?.[targetX];
        if (cell && cell.type === 'empty' && !hasAnyBombAt(state.bombs, targetX, targetY)) {
          const originX = Math.round(player.x);
          const originY = Math.round(player.y);
          player.umbraWarp = {
            phase: 'suck',
            timer: 0,
            duration: 1.0,
            originX,
            originY,
            targetX,
            targetY,
          };
          if (!state.mountEffects) state.mountEffects = [];
          state.mountEffects.push({
            id: nextEngineId('umbra_bh_origin'),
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
          gameAudioEvents.playMountAbility(mount);
          return true;
        }
      }
      break;
    }
  }

  return false;
}
