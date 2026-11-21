import { BOMB_FUSE_TIME, FLAME_DURATION, getCharacterBombColor } from '../constants';
import { BombEntity, Direction, FlameCell, PlayerStats } from '../types';
import { sound } from '../../audio/soundEngine';
import { GameState, getCols, getRows, getOverlappingPlayerIds } from './types';
import { punchForward } from './bombSystem';
import { killPlayer } from './movementSystem';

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

/**
 * Trigger player punch attack directly (for dedicated SOCO button), respecting punch item and cooldown
 */
export function triggerPunchAction(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.isAlive || player.abilityCooldown > 0 || player.stunTimer > 0) return false;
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
  if (state.roundState !== 'active') return false;

  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.isAlive || player.abilityCooldown > 0 || player.stunTimer > 0) return false;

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
      const hasBomb = state.bombs.some((b) => b.x === targetX && b.y === targetY);
      if (destCell && destCell.type === 'empty' && !hasBomb) {
        player.x = targetX;
        player.y = targetY;
        player.abilityCooldown = 1.0;
        sound.playMountAbility();
        return true;
      }
    }
  } else if (player.mount === 'green_turtle') {
    state.bombs.forEach((b) => {
      if (Math.hypot(b.x - player.x, b.y - player.y) < 3.0) {
        b.isMoving = false;
        b.moveDirection = 'none';
      }
    });
    player.abilityCooldown = 0.6;
    sound.playBombKick();
    return true;
  } else if (player.mount === 'pink_digger') {
    player.abilityCooldown = 0.8;
    sound.playMountAbility();
    return true;
  }

  // 3. Fallback to Character Exclusive Special Ability
  if (triggerSpecialAbility(state, playerId)) {
    return true;
  }

  return false;
}

/**
 * Trigger exclusive character combat ability
 */
export function triggerSpecialAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const player = state.players.find((p) => p.id === playerId);
  if (
    !player ||
    !player.isAlive ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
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
      let dx = 0;
      let dy = 0;
      if (player.direction.includes('up')) dy = -1;
      else if (player.direction.includes('down')) dy = 1;
      if (player.direction.includes('left')) dx = -1;
      else if (player.direction.includes('right')) dx = 1;
      if (dx === 0 && dy === 0) dy = 1;

      let finalX = Math.round(player.x);
      let finalY = Math.round(player.y);
      const traversedCells: Array<{ x: number; y: number }> = [];

      for (let step = 1; step <= 10; step++) {
        const tx = Math.round(player.x + dx * step);
        const ty = Math.round(player.y + dy * step);
        if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) break;
        const cell = state.grid[ty]?.[tx];
        if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') break;
        finalX = tx;
        finalY = ty;
        traversedCells.push({ x: tx, y: ty });
      }

      if (traversedCells.length === 0) return false;

      for (const c of traversedCells) {
        state.laserHazards.push({
          id: `laser_${Date.now()}_${c.x}_${c.y}_${Math.random()}`,
          x: c.x,
          y: c.y,
          timer: 3.0,
          ownerId: player.id,
        });

        state.players.forEach((other) => {
          if (other.id !== player.id && other.isAlive && !other.isInvulnerable) {
            if (Math.hypot(other.x - c.x, other.y - c.y) < 0.65) {
              if (other.isShieldedByAegis) return;
              if (other.mount) {
                other.mount = null;
                other.isInvulnerable = true;
                other.invulnerableTimer = 1.8;
                sound.playMountHit();
              } else if (other.hasHeart) {
                other.hasHeart = false;
                other.isInvulnerable = true;
                other.invulnerableTimer = 3.0;
                other.heartSaved = true;
                other.heartEffectTimer = 3.0;
                sound.playMountHit();
              } else {
                killPlayer(other);
              }
            }
          }
        });
      }

      player.x = finalX;
      player.y = finalY;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playSpecialAbility('vektor');
      return true;
    }

    case 'bastion': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (state.bombs.some((b) => b.x === px && b.y === py)) return false;

      const volcanoBomb: BombEntity = {
        id: `volcano_bomb_${Date.now()}`,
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
      sound.playSpecialAbility('bastion');
      return true;
    }

    case 'sprout': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (state.bombs.some((b) => b.x === px && b.y === py)) return false;

      const sproutMine: BombEntity = {
        id: `sprout_mine_${Date.now()}`,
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
      sound.playSpecialAbility('sprout');
      return true;
    }

    case 'prism': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      const cell = state.grid[py]?.[px];
      if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') return false;
      if (state.bombs.some((b) => b.x === px && b.y === py)) return false;

      const prismaticBomb: BombEntity = {
        id: `prism_bomb_${Date.now()}_${Math.random()}`,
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
      sound.playSpecialAbility('prism');
      sound.playBombDrop();
      return true;
    }

    case 'fuse': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (state.bombs.some((b) => b.x === px && b.y === py)) return false;

      const shockBomb: BombEntity = {
        id: `fuse_shock_bomb_${Date.now()}`,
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
      sound.playSpecialAbility('fuse');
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
      if (player.isHopping) return false;
      let dx = 0;
      let dy = 0;
      if (player.direction.includes('up')) dy = -1;
      else if (player.direction.includes('down')) dy = 1;
      if (player.direction.includes('left')) dx = -1;
      else if (player.direction.includes('right')) dx = 1;
      if (dx === 0 && dy === 0) dy = 1;

      let landX = Math.round(player.x);
      let landY = Math.round(player.y);
      for (let dist = 10; dist >= 1; dist--) {
        const tx = Math.round(player.x + dx * dist);
        const ty = Math.round(player.y + dy * dist);
        if (tx >= 1 && tx <= cols - 2 && ty >= 1 && ty <= rows - 2) {
          const c = state.grid[ty]?.[tx];
          const hasBomb = state.bombs.some((b) => b.x === tx && b.y === ty);
          if (c && c.type === 'empty' && !hasBomb) {
            landX = tx;
            landY = ty;
            break;
          }
        }
      }

      player.isHopping = true;
      player.hopperJumpTimer = 2.0;
      player.hopperDuration = 2.0;
      player.hopperStartX = player.x;
      player.hopperStartY = player.y;
      player.hopperTargetX = landX;
      player.hopperTargetY = landY;
      player.specialCooldown = player.specialMaxCooldown;
      sound.playSpecialAbility('hopper');
      return true;
    }

    case 'echo': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (state.bombs.some((b) => b.x === px && b.y === py)) return false;

      const echoBomb: BombEntity = {
        id: `echo_bomb_${Date.now()}`,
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
      sound.playSpecialAbility('echo');
      return true;
    }

    case 'clamp': {
      if (player.clampHeldTarget) {
        hurlClampTarget(state, player);
        sound.playSpecialAbility('clamp');
        return true;
      }

      const px = Math.round(player.x);
      const py = Math.round(player.y);

      const targetBomb = state.bombs.find(
        (b) => !b.isFlying && !b.isHeld && Math.hypot(b.x - px, b.y - py) <= 1.35
      );
      if (targetBomb) {
        targetBomb.isHeld = true;
        targetBomb.heldByPlayerId = player.id;
        player.clampHeldTarget = { type: 'bomb', id: targetBomb.id };
        player.clampHoldTimer = 5.0;
        player.clampGrabTimer = 0.32;
        sound.playItemPickup();
        return true;
      }

      const targetPlayer = state.players.find(
        (p) => p.id !== player.id && p.isAlive && Math.hypot(p.x - px, p.y - py) <= 1.35
      );
      if (targetPlayer) {
        targetPlayer.isHeldByClamp = player.id;
        player.clampHeldTarget = { type: 'player', id: targetPlayer.id };
        player.clampHoldTimer = 5.0;
        player.clampGrabTimer = 0.32;
        sound.playMountHit();
        return true;
      }

      const newClawBomb: BombEntity = {
        id: `clamp_claw_bomb_${Date.now()}`,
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
      sound.playSpecialAbility('clamp');
      return true;
    }

    case 'nova': {
      const px = Math.round(player.x);
      const py = Math.round(player.y);
      if (state.bombs.some((b) => b.x === px && b.y === py)) return false;

      const solarBomb: BombEntity = {
        id: `nova_solar_bomb_${Date.now()}`,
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
      sound.playSpecialAbility('nova');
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
  if (player.isAi) {
    player.specialCooldown = player.specialMaxCooldown || 20.0;
  }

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
    const bomb = state.bombs.find((b) => b.id === target.id);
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
      sound.playBombKick();
    }
  } else if (target.type === 'player') {
    const heldPlayer = state.players.find((p) => p.id === target.id);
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
      sound.playBombKick();
    }
  }
}

/**
 * Trigger mount special ability for the 7 official mounts with exact cooldowns and self-immunity
 */
export function triggerMountAbility(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const player = state.players.find((p) => p.id === playerId);
  if (
    !player ||
    !player.isAlive ||
    !player.mount ||
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    player.isHeldByClamp != null ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    return false;
  }
  if (player.mountCooldown > 0) return false;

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
      player.mountCooldown = 1.0;
      player.mountMaxCooldown = 1.0;
      sound.playMountAbility();

      if (targetX >= 1 && targetX <= cols - 2 && targetY >= 1 && targetY <= rows - 2) {
        const cell = state.grid[targetY]?.[targetX];
        const hasBomb = state.bombs.some(
          (b) => !b.isFlying && !b.isHeld && b.x === targetX && b.y === targetY
        );
        if (!player.isElevatedOnBlock && cell && cell.type === 'soft_block') {
          player.isElevatedOnBlock = true;
          player.x = targetX;
          player.y = targetY;
        } else if (player.isElevatedOnBlock) {
          if (cell && cell.type === 'empty' && !hasBomb) {
            player.isElevatedOnBlock = false;
            player.x = targetX;
            player.y = targetY;
          } else if (cell && cell.type === 'soft_block') {
            player.x = targetX;
            player.y = targetY;
          }
        }
      }
      return true;
    }

    case 'green_turtle': {
      // Spawn missile strictly from Pakupaku's cannon muzzle tip (forward +0.48, height 0.99)
      const spawnX = player.x + ndx * 0.48;
      const spawnY = player.y + ndy * 0.48;
      if (!state.mountProjectiles) state.mountProjectiles = [];
      state.mountProjectiles.push({
        id: `missile_${Date.now()}_${Math.random()}`,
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
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.55;
      sound.playMountAbility();
      return true;
    }

    case 'pink_digger': {
      const targetX = Math.round(player.x) + dx;
      const targetY = Math.round(player.y) + dy;
      if (targetX >= 1 && targetX <= cols - 2 && targetY >= 1 && targetY <= rows - 2) {
        const cell = state.grid[targetY]?.[targetX];
        if (cell && cell.type === 'soft_block') {
          cell.type = 'empty';
          state.destroyedBlocks.push({ x: targetX, y: targetY, timer: 0.5 });
          player.mountCooldown = 1.0;
          player.mountMaxCooldown = 1.0;
          player.mountAbilityAnimationTimer = 0.50;
          sound.playMountAbility();
          return true;
        }
      }
      break;
    }

    case 'red_flyer': {
      // Bazooka opens mouth, projects a force-10 explosion directly ahead, then closes mouth cleanly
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

        const chainedBomb = state.bombs.find(
          (b) => !b.isFlying && !b.isHeld && b.x === fx && b.y === fy
        );
        if (chainedBomb && chainedBomb.timer > 0.04) {
          chainedBomb.timer = 0.04;
        }

        if (cell.item) cell.item = null;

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
        id: `bazooka_beam_${Date.now()}_${Math.random()}`,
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

      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.72;
      sound.playMountAbility();
      sound.playExplosion();
      return true;
    }

    case 'golden_lion': {
      if (!state.mountEffects) state.mountEffects = [];
      state.mountEffects.push({
        id: `solleon_roar_${Date.now()}_${Math.random()}`,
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
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.75;
      sound.playMountAbility();
      return true;
    }

    case 'frost_dragon': {
      if (!state.mountEffects) state.mountEffects = [];
      state.mountEffects.push({
        id: `borealis_breath_${Date.now()}_${Math.random()}`,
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
      player.mountCooldown = 30.0;
      player.mountMaxCooldown = 30.0;
      player.mountAbilityAnimationTimer = 0.75;
      sound.playMountAbility();
      return true;
    }

    case 'shadow_panther': {
      const targetX = Math.round(player.x) + dx * 3;
      const targetY = Math.round(player.y) + dy * 3;
      if (targetX >= 1 && targetX <= cols - 2 && targetY >= 1 && targetY <= rows - 2) {
        const cell = state.grid[targetY]?.[targetX];
        const hasBomb = state.bombs.some((b) => b.x === targetX && b.y === targetY);
        if (cell && cell.type === 'empty' && !hasBomb) {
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
            id: `umbra_bh_origin_${Date.now()}_${Math.random()}`,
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
          sound.playMountAbility();
          return true;
        }
      }
      break;
    }
  }

  return false;
}
