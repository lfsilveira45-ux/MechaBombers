import { BOMB_FUSE_TIME, FLAME_DURATION, getCharacterBombColor } from '../constants';
import { BombEntity, FlameCell, Direction, PlayerStats } from '../types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import { GameState, getCols, getRows, getOverlappingPlayerIds, setGridCellItem } from './types';
import { findGroundedBombAt, findPlayerById, nextEngineId } from './engineHelpers';
import { isStoryTileBlocked } from '../story/storyWorldGenerator';

const EXPLOSION_CARDINAL_DIRS: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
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

const _rayCells: FlameCell[] = [];
const _echoRayCells: FlameCell[] = [];
const _blastedX: number[] = [];
const _blastedY: number[] = [];

/**
 * Try placing a bomb at the player's logical tile
 */
export function tryPlaceBomb(state: GameState, playerId: number): boolean {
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

  // Blocked by skull curse
  if (player.curseEffect === 'bomb_block') return false;

  const targetX = Math.round(player.x);
  const targetY = Math.round(player.y);

  // Effective max bombs (Nova receives +1 bomb during Core Overload)
  const effectiveMaxBombs = player.novaBuffActive ? player.maxBombs + 1 : player.maxBombs;
  if (player.activeBombs >= effectiveMaxBombs) return false;

  // Echo Cadence check: rapid placement
  const now = state.simTime ?? 0;
  if (player.echoCadenceActive) {
    if (now - player.lastBombPlacedTime < 0.22) return false;
  }
  player.lastBombPlacedTime = now;

  // Check if cell already contains a bomb
  for (let i = 0; i < state.bombs.length; i++) {
    const b = state.bombs[i];
    if (b.x === targetX && b.y === targetY) return false;
  }

  // Check cell is walkable
  const cell = state.grid[targetY]?.[targetX];
  if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block' || (state.story && isStoryTileBlocked(state, targetX, targetY))) {
    return false;
  }

  // Determine fire radius and special ability enhancements
  let fireRad = player.fireRadius;
  let isColossal = false;
  let isPrismatic = false;
  let isLightning = false;
  let isNovaEmpowered = false;
  let bombTimer = BOMB_FUSE_TIME;
  let sourceAbilityOwnerId: number | undefined = undefined;
  let sourceAbilityType: string | undefined = undefined;

  if (player.character === 'bastion' && player.specialPrepared) {
    fireRad = Math.min(20, player.fireRadius * 2);
    isColossal = true;
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'bastion_colossal';
    player.specialPrepared = false;
  } else if (player.character === 'fuse' && player.specialPrepared) {
    bombTimer = 0.7;
    isLightning = true;
    sourceAbilityOwnerId = player.id;
    sourceAbilityType = 'fuse_lightning';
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

  const colorHex = getCharacterBombColor(player.character);
  const overlappingPlayerIds = getOverlappingPlayerIds(state, targetX, targetY);

  const newBomb: BombEntity = {
    id: nextEngineId('bomb'),
    x: targetX,
    y: targetY,
    ownerId: player.id,
    fireRadius: fireRad,
    timer: bombTimer,
    isMoving: false,
    moveDirection: 'none',
    moveSpeed: 7.5,
    pierce: player.hasPierce,
    isRubber: player.hasRubber,
    isColossal,
    isPrismatic,
    isLightning,
    isNovaEmpowered,
    sourceAbilityOwnerId,
    sourceAbilityType,
    overlappingPlayerIds,
    colorHex,
  };

  state.bombs.push(newBomb);
  player.activeBombs++;
  if (player.isAi && !player.botBurstFirstBombId) {
    player.botBurstFirstBombId = newBomb.id;
  }
  gameAudioEvents.playBombDrop();
  return true;
}

/**
 * Throw a character held by White Glove
 */
export function throwHeldPlayer(state: GameState, player: PlayerStats) {
  const heldId = player.heldPlayerId;
  if (heldId == null) return;
  player.heldPlayerId = null;
  player.heldPlayerTimer = 0;

  const target = findPlayerById(state.players, heldId);
  if (!target) return;
  target.isHeldByGlove = null;
  if (!target.isAlive) return;

  const cols = getCols(state);
  const rows = getRows(state);
  let dx = 0;
  let dy = 0;
  if (player.direction.includes('up')) dy = -1;
  else if (player.direction.includes('down')) dy = 1;
  if (player.direction.includes('left')) dx = -1;
  else if (player.direction.includes('right')) dx = 1;
  if (dx === 0 && dy === 0) dy = 1;

  let landX = Math.max(1, Math.min(cols - 2, Math.round(player.x)));
  let landY = Math.max(1, Math.min(rows - 2, Math.round(player.y)));
  for (let step = 1; step <= 4; step++) {
    const nx = Math.round(player.x + dx * step);
    const ny = Math.round(player.y + dy * step);
    if (nx < 1 || nx > cols - 2 || ny < 1 || ny > rows - 2) break;
    const c = state.grid[ny]?.[nx];
    if ((c && (c.type === 'hard_block' || c.type === 'soft_block')) || (state.story && isStoryTileBlocked(state, nx, ny))) break;
    landX = nx;
    landY = ny;
  }

  target.punchedFlight = {
    timer: 0,
    duration: 0.48,
    startX: target.x,
    startY: target.y,
    targetX: landX,
    targetY: landY,
  };
  target.stunTimer = Math.max(target.stunTimer, 1.0);
  gameAudioEvents.playGloveThrow();
}

/**
 * White Glove (Luva Branca): Handle bomb button press and hold/release
 */
export function handleBombButtonAction(state: GameState, playerId: number, isButtonDown: boolean) {
  if (state.roundState !== 'active' || state.story?.isShipInterior) return;
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || player.stunTimer > 0 || (player.vektorPrepTimer && player.vektorPrepTimer > 0)) return;

  const wasHolding = player.isHoldingBombButton;
  player.isHoldingBombButton = isButtonDown;

  // 1. Initial Press Edge: Drop bomb, or if on top of an existing bomb / near a character with White Glove, pick them up
  if (isButtonDown && !wasHolding) {
    if (player.heldBomb || player.heldPlayerId != null) return;

    if (player.hasThrow && player.curseEffect !== 'block_abilities') {
      let bombNear: BombEntity | undefined;
      for (let i = 0; i < state.bombs.length; i++) {
        const b = state.bombs[i];
        if (!b.isFlying && !b.isHeld) {
          const dx = b.x - player.x;
          const dy = b.y - player.y;
          if (dx * dx + dy * dy <= 0.7225) {
            bombNear = b;
            break;
          }
        }
      }
      if (bombNear) {
        bombNear.isHeld = true;
        bombNear.heldByPlayerId = player.id;
        bombNear.isMoving = false;
        player.heldBomb = bombNear;
        gameAudioEvents.playGloveGrab();
        return;
      }

      let playerNear: PlayerStats | undefined;
      for (let i = 0; i < state.players.length; i++) {
        const other = state.players[i];
        if (other.id !== player.id && other.isAlive && other.isHeldByClamp == null && other.isHeldByGlove == null) {
          const dx = other.x - player.x;
          const dy = other.y - player.y;
          if (dx * dx + dy * dy <= 0.9025) {
            playerNear = other;
            break;
          }
        }
      }
      if (playerNear) {
        player.heldPlayerId = playerNear.id;
        player.heldPlayerTimer = 1.0;
        playerNear.isHeldByGlove = player.id;
        playerNear.isMoving = false;
        gameAudioEvents.playGloveGrab();
        return;
      }
    }

    tryPlaceBomb(state, playerId);
  }
  // 2. Button Release Edge: If carrying a bomb or player, fling them
  else if (!isButtonDown && wasHolding) {
    if (player.heldBomb) {
      throwHeldBomb(state, player);
    } else if (player.heldPlayerId != null) {
      throwHeldPlayer(state, player);
    }
  }
}

/**
 * Dedicated White Glove (Luva Branca) button: pick up nearby bomb or character on press, throw on release (or tap again if already holding)
 */
export function handleGloveButtonAction(state: GameState, playerId: number, isPressed: boolean, isHeld: boolean) {
  if (state.roundState !== 'active' || state.story?.isShipInterior) return;
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || player.stunTimer > 0 || (player.vektorPrepTimer && player.vektorPrepTimer > 0)) return;
  if (!player.hasThrow || player.curseEffect === 'block_abilities') return;

  const wasHoldingGlove = Boolean(player.isHoldingGloveButton);
  player.isHoldingGloveButton = isHeld || isPressed;

  if (isPressed) {
    if (player.heldBomb) {
      throwHeldBomb(state, player);
      return;
    }
    if (player.heldPlayerId != null) {
      throwHeldPlayer(state, player);
      return;
    }

    let bombNear: BombEntity | undefined;
    for (let i = 0; i < state.bombs.length; i++) {
      const b = state.bombs[i];
      if (!b.isFlying && !b.isHeld) {
        const dx = b.x - player.x;
        const dy = b.y - player.y;
        if (dx * dx + dy * dy <= 0.9025) {
          bombNear = b;
          break;
        }
      }
    }
    if (bombNear) {
      bombNear.isHeld = true;
      bombNear.heldByPlayerId = player.id;
      bombNear.isMoving = false;
      player.heldBomb = bombNear;
      gameAudioEvents.playGloveGrab();
      return;
    }

    let playerNear: PlayerStats | undefined;
    for (let i = 0; i < state.players.length; i++) {
      const other = state.players[i];
      if (other.id !== player.id && other.isAlive && other.isHeldByClamp == null && other.isHeldByGlove == null) {
        const dx = other.x - player.x;
        const dy = other.y - player.y;
        if (dx * dx + dy * dy <= 0.9025) {
          playerNear = other;
          break;
        }
      }
    }
    if (playerNear) {
      player.heldPlayerId = playerNear.id;
      player.heldPlayerTimer = 1.0;
      playerNear.isHeldByGlove = player.id;
      playerNear.isMoving = false;
      gameAudioEvents.playGloveGrab();
    }
  } else if (!isHeld && wasHoldingGlove) {
    if (player.heldBomb) {
      throwHeldBomb(state, player);
    } else if (player.heldPlayerId != null) {
      throwHeldPlayer(state, player);
    }
  }
}

/**
 * Throw a bomb held by White Glove
 */
export function throwHeldBomb(state: GameState, player: PlayerStats) {
  const bomb = player.heldBomb;
  if (!bomb) return;

  player.heldBomb = null;
  bomb.isHeld = false;
  bomb.heldByPlayerId = null;

  let targetX = Math.round(player.x);
  let targetY = Math.round(player.y);

  // 1. Find nearest alive enemy player within 5 blocks
  let nearestEnemy: PlayerStats | null = null;
  let nearestDistSq = 27.04; // 5.2 * 5.2

  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (other.id !== player.id && other.isAlive) {
      const dx = other.x - player.x;
      const dy = other.y - player.y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= 27.04 && dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestEnemy = other;
      }
    }
  }

  let dirX = 0;
  let dirY = 0;
  if (player.direction.includes('up')) dirY = -1;
  else if (player.direction.includes('down')) dirY = 1;
  if (player.direction.includes('left')) dirX = -1;
  else if (player.direction.includes('right')) dirX = 1;
  if (dirX === 0 && dirY === 0) dirY = 1;

  if (nearestEnemy) {
    targetX = Math.round(nearestEnemy.x);
    targetY = Math.round(nearestEnemy.y);
    const edx = targetX - Math.round(player.x);
    const edy = targetY - Math.round(player.y);
    if (edx !== 0 || edy !== 0) {
      dirX = Math.sign(edx);
      dirY = Math.sign(edy);
    }
  } else {
    if (player.direction === 'up') targetY -= 3;
    else if (player.direction === 'down') targetY += 3;
    else if (player.direction === 'left') targetX -= 3;
    else if (player.direction === 'right') targetX += 3;
    else if (player.direction === 'up_left') { targetX -= 2; targetY -= 2; }
    else if (player.direction === 'up_right') { targetX += 2; targetY -= 2; }
    else if (player.direction === 'down_left') { targetX -= 2; targetY += 2; }
    else if (player.direction === 'down_right') { targetX += 2; targetY += 2; }
    else targetY += 3;
  }

  // Clamp or wrap target within arena perimeter while keeping bounce direction vector
  const cols = getCols(state);
  const rows = getRows(state);
  if (targetX < 1) targetX = cols - 2 - ((1 - targetX) % (cols - 2));
  else if (targetX > cols - 2) targetX = 1 + ((targetX - (cols - 1)) % (cols - 2));

  if (targetY < 1) targetY = rows - 2 - ((1 - targetY) % (rows - 2));
  else if (targetY > rows - 2) targetY = 1 + ((targetY - (rows - 1)) % (rows - 2));

  bomb.isFlying = true;
  bomb.flyStartX = player.x;
  bomb.flyStartY = player.y;
  bomb.flyTargetX = targetX;
  bomb.flyTargetY = targetY;
  bomb.flyDirX = dirX;
  bomb.flyDirY = dirY;
  bomb.flyArcHeight = 2.5;
  bomb.flyBounceHops = 0;
  bomb.flyThrowerId = player.id;
  bomb.flyLastHitPlayerId = null;
  bomb.flyTimer = 0;
  bomb.flyDuration = 0.52;

  gameAudioEvents.playGloveThrow();
}

/**
 * Boxing Glove (Luva de boxe / Punch)
 */
export function punchForward(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active' || state.story?.isShipInterior) return false;
  const player = findPlayerById(state.players, playerId);
  if (!player || !player.isAlive || !player.hasPunch || player.curseEffect === 'block_abilities' || (player.vektorPrepTimer && player.vektorPrepTimer > 0)) return false;

  player.punchAnimationTimer = 0.35;
  gameAudioEvents.playPunchSwing();

  const cols = getCols(state);
  const rows = getRows(state);

  let dx = 0;
  let dy = 0;
  if (player.direction.includes('up')) dy = -1;
  else if (player.direction.includes('down')) dy = 1;
  if (player.direction.includes('left')) dx = -1;
  else if (player.direction.includes('right')) dx = 1;
  if (dx === 0 && dy === 0) dy = 1;

  const punchTileX = Math.round(player.x + dx);
  const punchTileY = Math.round(player.y + dy);

  // 1. Check if bomb is in front
  const targetBomb = findGroundedBombAt(state.bombs, punchTileX, punchTileY);
  if (targetBomb) {
    let landX = punchTileX;
    let landY = punchTileY;
    for (let step = 1; step <= 4; step++) {
      const nx = punchTileX + dx * step;
      const ny = punchTileY + dy * step;
      if (nx < 1 || nx > cols - 2 || ny < 1 || ny > rows - 2) break;
      landX = nx;
      landY = ny;
      const c = state.grid[ny]?.[nx];
      if ((c && (c.type === 'hard_block' || c.type === 'soft_block')) || (state.story && isStoryTileBlocked(state, nx, ny))) break;
    }
    targetBomb.isFlying = true;
    targetBomb.flyStartX = punchTileX;
    targetBomb.flyStartY = punchTileY;
    targetBomb.flyTargetX = landX;
    targetBomb.flyTargetY = landY;
    targetBomb.flyDirX = dx;
    targetBomb.flyDirY = dy;
    targetBomb.flyArcHeight = 2.1;
    targetBomb.flyBounceHops = 0;
    targetBomb.flyThrowerId = player.id;
    targetBomb.flyLastHitPlayerId = null;
    targetBomb.flyTimer = 0;
    targetBomb.flyDuration = 0.42;
    gameAudioEvents.playPunchImpact();
    return true;
  }

  // 2. Check if another character is in front
  let targetPlayer: PlayerStats | undefined;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.id !== player.id && p.isAlive) {
      const pdx = p.x - punchTileX;
      const pdy = p.y - punchTileY;
      if (pdx * pdx + pdy * pdy < 0.5625) {
        targetPlayer = p;
        break;
      }
    }
  }
  if (targetPlayer) {
    let landX = targetPlayer.x;
    let landY = targetPlayer.y;
    for (let step = 1; step <= 4; step++) {
      const nx = Math.round(targetPlayer.x + dx * step);
      const ny = Math.round(targetPlayer.y + dy * step);
      if (nx < 1 || nx > cols - 2 || ny < 1 || ny > rows - 2) break;
      const c = state.grid[ny]?.[nx];
      if ((c && (c.type === 'hard_block' || c.type === 'soft_block')) || (state.story && isStoryTileBlocked(state, nx, ny))) break;
      landX = nx;
      landY = ny;
    }
    targetPlayer.punchedFlight = {
      timer: 0,
      duration: 0.52,
      startX: targetPlayer.x,
      startY: targetPlayer.y,
      targetX: landX,
      targetY: landY,
    };
    targetPlayer.stunTimer = 1.4;
    gameAudioEvents.playPunchImpact();
    gameAudioEvents.playCharacterDamage();
    return true;
  }

  return true;
}

/**
 * Detonate a bomb and propagate flames
 */
export function detonateBomb(state: GameState, bomb: BombEntity) {
  const owner = findPlayerById(state.players, bomb.ownerId);
  if (owner) {
    owner.activeBombs = Math.max(0, owner.activeBombs - 1);
  }

  gameAudioEvents.playExplosion();

  if (bomb.sourceAbilityType === 'nova_meteor_impact') {
    gameAudioEvents.playNovaMeteorImpact();
  } else if (
    bomb.isVolcanoBomb ||
    bomb.isColossal ||
    bomb.sourceAbilityType === 'bastion_volcano' ||
    bomb.sourceAbilityType === 'bastion_colossal'
  ) {
    gameAudioEvents.playSpecialAbility('bastion');
  } else if (
    bomb.isElectricShockBomb ||
    bomb.isLightning ||
    bomb.sourceAbilityType === 'fuse_shock' ||
    bomb.sourceAbilityType === 'fuse_lightning'
  ) {
    gameAudioEvents.playSpecialAbility('fuse');
  } else if (
    bomb.isNovaSolarBomb ||
    bomb.isNovaEmpowered ||
    bomb.sourceAbilityType === 'nova_solar' ||
    bomb.sourceAbilityType === 'nova_core'
  ) {
    gameAudioEvents.playSpecialAbility('nova');
  } else if (
    bomb.isPrismatic ||
    bomb.sourceAbilityType === 'prism_overload' ||
    bomb.sourceAbilityType === 'prism_x'
  ) {
    gameAudioEvents.playSpecialAbility('prism');
  } else if (
    bomb.isEchoBomb ||
    bomb.sourceAbilityType === 'echo_perimeter_wave' ||
    bomb.sourceAbilityType === 'echo_bomb'
  ) {
    gameAudioEvents.playSpecialAbility('echo');
  } else if (bomb.isSproutMine || bomb.sourceAbilityType === 'sprout_mine') {
    gameAudioEvents.playSpecialAbility('sprout');
  }

  const isSpecial = !!bomb.sourceAbilityOwnerId;
  const isMountFlame =
    bomb.sourceAbilityType === 'pakupaku_missile' || bomb.sourceAbilityType === 'umbra_blackhole';
  const ownerId = bomb.sourceAbilityOwnerId;
  let colorTheme: string | undefined = bomb.colorHex;

  if (bomb.isColossal) colorTheme = 'colossal_red';
  else if (bomb.isPrismatic) colorTheme = 'prismatic';
  else if (bomb.isElectricShockBomb) colorTheme = 'electric_shock';
  else if (bomb.isLightning) colorTheme = bomb.colorHex || '#facc15';
  else if (bomb.isNovaEmpowered || bomb.isNovaSolarBomb) colorTheme = 'nova_core';

  const destroyItems = state.settings.bombsDestroyItems !== false;

  // 1. Center flame + item/bomb destruction on center tile
  const centerCell = state.grid[bomb.y]?.[bomb.x];
  if (destroyItems && centerCell?.item) {
    setGridCellItem(state, bomb.x, bomb.y, null);
  }
  const centerChainedBomb = findGroundedBombAt(state.bombs, bomb.x, bomb.y);
  if (centerChainedBomb) {
    const chainStagger = 0.020 + Math.random() * 0.030;
    if (centerChainedBomb.isSproutMine) centerChainedBomb.sproutMineArmed = false;
    if (centerChainedBomb.timer > chainStagger) {
      centerChainedBomb.timer = chainStagger;
    }
  }

  state.flames.push({
    x: bomb.x,
    y: bomb.y,
    timer: FLAME_DURATION,
    isCenter: true,
    flameType: 'center',
    direction: 'none',
    sourceOwnerId: ownerId,
    bombOwnerId: bomb.ownerId,
    attackId: bomb.id,
    isSpecialAbilityFlame: isSpecial,
    isMountFlame,
    colorTheme,
    distance: 0,
    originX: bomb.x,
    originY: bomb.y,
    staggerDelay: 0,
  });

  // 2. Propagate in 4 cardinal directions
  const trackBlastedCells = Boolean(bomb.isVolcanoBomb || bomb.isElectricShockBomb);
  if (trackBlastedCells) {
    _blastedX.length = 0;
    _blastedY.length = 0;
    _blastedX.push(bomb.x);
    _blastedY.push(bomb.y);
  }

  const cols = getCols(state);
  const rows = getRows(state);

  for (let dIdx = 0; dIdx < 4; dIdx++) {
    const d = EXPLOSION_CARDINAL_DIRS[dIdx];
    _rayCells.length = 0;
    let cumulativeStagger = 0;

    for (let r = 1; r <= bomb.fireRadius; r++) {
      const fx = bomb.x + d.dx * r;
      const fy = bomb.y + d.dy * r;

      if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;

      const cell = state.grid[fy]?.[fx];
      if (!cell) break;

      if (cell.type === 'hard_block') {
        break;
      }

      if (state.story && isStoryTileBlocked(state, fx, fy)) {
        break;
      }

      cumulativeStagger += 0.020 + Math.random() * 0.030;
      if (trackBlastedCells) {
        _blastedX.push(fx);
        _blastedY.push(fy);
      }

      if (cell.type === 'soft_block') {
        cell.type = 'empty';
        state.destroyedBlocks.push({ x: fx, y: fy, timer: 0.5 });
        _rayCells.push({
          x: fx,
          y: fy,
          timer: FLAME_DURATION,
          isCenter: false,
          flameType: 'trail',
          direction: d.dir,
          sourceOwnerId: ownerId,
          bombOwnerId: bomb.ownerId,
          attackId: bomb.id,
          isSpecialAbilityFlame: isSpecial,
          isMountFlame,
          colorTheme,
          distance: r,
          originX: bomb.x,
          originY: bomb.y,
          staggerDelay: cumulativeStagger,
        });

        if (!bomb.pierce) {
          break;
        }
        continue;
      }

      const chainedBomb = findGroundedBombAt(state.bombs, fx, fy);
      if (chainedBomb) {
        const chainStagger = 0.020 + Math.random() * 0.030;
        if (chainedBomb.isSproutMine) chainedBomb.sproutMineArmed = false;
        if (chainedBomb.timer > chainStagger) {
          chainedBomb.timer = chainStagger;
        }
      }

      if (destroyItems && cell.item) {
        setGridCellItem(state, fx, fy, null);
      }

      _rayCells.push({
        x: fx,
        y: fy,
        timer: FLAME_DURATION,
        isCenter: false,
        flameType: 'trail',
        direction: d.dir,
        sourceOwnerId: ownerId,
        bombOwnerId: bomb.ownerId,
        attackId: bomb.id,
        isSpecialAbilityFlame: isSpecial,
        isMountFlame,
        colorTheme,
        distance: r,
        originX: bomb.x,
        originY: bomb.y,
        staggerDelay: cumulativeStagger,
      });
    }

    if (_rayCells.length > 0) {
      _rayCells[_rayCells.length - 1].flameType = 'tip';
      for (let k = 0; k < _rayCells.length; k++) {
        state.flames.push(_rayCells[k]);
      }
    }
  }

  if (bomb.isVolcanoBomb) {
    for (let k = 0; k < _blastedX.length; k++) {
      state.lavaHazards.push({
        id: nextEngineId('lava'),
        x: _blastedX[k],
        y: _blastedY[k],
        timer: 7.0,
        ownerId: bomb.ownerId,
      });
    }
  }

  if (bomb.isElectricShockBomb) {
    for (let k = 0; k < _blastedX.length; k++) {
      state.shockHazards.push({
        id: nextEngineId('shock'),
        x: _blastedX[k],
        y: _blastedY[k],
        timer: 5.0,
        ownerId: bomb.ownerId,
      });
    }
  }

  if (bomb.isNovaSolarBomb) {
    for (let m = 0; m < 3; m++) {
      let rx = 1 + Math.floor(Math.random() * (cols - 2));
      let ry = 1 + Math.floor(Math.random() * (rows - 2));
      for (let att = 0; att < 12; att++) {
        const c = state.grid[ry]?.[rx];
        if (c && c.type !== 'hard_block') break;
        rx = 1 + Math.floor(Math.random() * (cols - 2));
        ry = 1 + Math.floor(Math.random() * (rows - 2));
      }
      state.meteorStrikes.push({
        id: nextEngineId('meteor'),
        targetX: rx,
        targetY: ry,
        currentX: rx,
        currentY: ry,
        currentZ: 9.0,
        timer: 0.85,
        duration: 0.85,
        ownerId: bomb.ownerId,
      });
    }
  }

  if (bomb.isEchoBomb) {
    const clampedX = Math.max(1, Math.min(cols - 2, bomb.x));
    const clampedY = Math.max(1, Math.min(rows - 2, bomb.y));
    const echoColor = bomb.colorHex || getCharacterBombColor('echo');
    spawnEchoBlastWave(state, clampedX, 1, bomb.fireRadius, bomb.ownerId, echoColor);
    spawnEchoBlastWave(state, clampedX, rows - 2, bomb.fireRadius, bomb.ownerId, echoColor);
    spawnEchoBlastWave(state, 1, clampedY, bomb.fireRadius, bomb.ownerId, echoColor);
    spawnEchoBlastWave(state, cols - 2, clampedY, bomb.fireRadius, bomb.ownerId, echoColor);
  }

  if (bomb.isPrismatic) {
    const diagRadius = Math.min(2, Math.max(1, Math.floor(bomb.fireRadius * 0.75)));
    for (let dIdx = 0; dIdx < 4; dIdx++) {
      const d = PRISMATIC_DIAG_DIRS[dIdx];
      _rayCells.length = 0;
      let diagStagger = 0;

      for (let r = 1; r <= diagRadius; r++) {
        const fx = bomb.x + d.dx * r;
        const fy = bomb.y + d.dy * r;
        if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
        const cell = state.grid[fy]?.[fx];
        if (!cell || cell.type === 'hard_block') break;

        if (state.story && isStoryTileBlocked(state, fx, fy)) {
          break;
        }

        diagStagger += 0.020 + Math.random() * 0.030;

        if (cell.type === 'soft_block') {
          cell.type = 'empty';
          state.destroyedBlocks.push({ x: fx, y: fy, timer: 0.5 });
          _rayCells.push({
            x: fx,
            y: fy,
            timer: FLAME_DURATION,
            isCenter: false,
            flameType: 'trail',
            direction: d.dir as any,
            isDiagonal: true,
            angle: d.angle,
            sourceOwnerId: ownerId,
            bombOwnerId: bomb.ownerId,
            attackId: bomb.id,
            isSpecialAbilityFlame: true,
            colorTheme: 'prismatic',
            distance: r,
            originX: bomb.x,
            originY: bomb.y,
            staggerDelay: diagStagger,
          });
          break;
        }

        const chainedBomb = findGroundedBombAt(state.bombs, fx, fy);
        if (chainedBomb) {
          const chainStagger = 0.020 + Math.random() * 0.030;
          if (chainedBomb.isSproutMine) chainedBomb.sproutMineArmed = false;
          if (chainedBomb.timer > chainStagger) {
            chainedBomb.timer = chainStagger;
          }
        }

        if (destroyItems && cell.item) setGridCellItem(state, fx, fy, null);

        _rayCells.push({
          x: fx,
          y: fy,
          timer: FLAME_DURATION,
          isCenter: false,
          flameType: 'trail',
          direction: d.dir as any,
          isDiagonal: true,
          angle: d.angle,
          sourceOwnerId: ownerId,
          bombOwnerId: bomb.ownerId,
          attackId: bomb.id,
          isSpecialAbilityFlame: true,
          colorTheme: 'prismatic',
          distance: r,
          originX: bomb.x,
          originY: bomb.y,
          staggerDelay: diagStagger,
        });
      }

      if (_rayCells.length > 0) {
        _rayCells[_rayCells.length - 1].flameType = 'tip';
        for (let k = 0; k < _rayCells.length; k++) {
          state.flames.push(_rayCells[k]);
        }
      }
    }
  }
}

/**
 * Replicate explosion wave for Echo along the arena perimeter
 */
function spawnEchoBlastWave(
  state: GameState,
  cx: number,
  cy: number,
  radius: number,
  ownerId: number,
  colorTheme: string
) {
  const destroyItems = state.settings.bombsDestroyItems !== false;
  const centerCell = state.grid[cy]?.[cx];
  if (destroyItems && centerCell?.item) setGridCellItem(state, cx, cy, null);
  const centerChained = findGroundedBombAt(state.bombs, cx, cy);
  if (centerChained) {
    if (centerChained.isSproutMine) centerChained.sproutMineArmed = false;
    if (centerChained.timer > 0.03) centerChained.timer = 0.03;
  }

  state.flames.push({
    x: cx,
    y: cy,
    timer: FLAME_DURATION,
    isCenter: true,
    flameType: 'center',
    direction: 'none',
    sourceOwnerId: ownerId,
    isSpecialAbilityFlame: true,
    colorTheme,
    distance: 0,
    originX: cx,
    originY: cy,
    staggerDelay: 0,
  });

  const cols = getCols(state);
  const rows = getRows(state);

  for (let dIdx = 0; dIdx < 4; dIdx++) {
    const d = EXPLOSION_CARDINAL_DIRS[dIdx];
    _echoRayCells.length = 0;
    for (let r = 1; r <= radius; r++) {
      const fx = cx + d.dx * r;
      const fy = cy + d.dy * r;
      if (fx < 1 || fx >= cols - 1 || fy < 1 || fy >= rows - 1) break;
      const cell = state.grid[fy]?.[fx];
      if (!cell || cell.type === 'hard_block') break;

      if (cell.type === 'soft_block') {
        cell.type = 'empty';
        state.destroyedBlocks.push({ x: fx, y: fy, timer: 0.5 });
        _echoRayCells.push({
          x: fx,
          y: fy,
          timer: FLAME_DURATION,
          isCenter: false,
          flameType: 'tip',
          direction: d.dir,
          sourceOwnerId: ownerId,
          isSpecialAbilityFlame: true,
          colorTheme,
          distance: r,
          originX: cx,
          originY: cy,
          staggerDelay: r * 0.025,
        });
        break;
      }

      const rayChained = findGroundedBombAt(state.bombs, fx, fy);
      if (rayChained) {
        if (rayChained.isSproutMine) rayChained.sproutMineArmed = false;
        if (rayChained.timer > 0.04) rayChained.timer = 0.04;
      }
      if (destroyItems && cell.item) setGridCellItem(state, fx, fy, null);
      _echoRayCells.push({
        x: fx,
        y: fy,
        timer: FLAME_DURATION,
        isCenter: false,
        flameType: 'trail',
        direction: d.dir,
        sourceOwnerId: ownerId,
        isSpecialAbilityFlame: true,
        colorTheme,
        distance: r,
        originX: cx,
        originY: cy,
        staggerDelay: r * 0.025,
      });
    }

    if (_echoRayCells.length > 0) {
      _echoRayCells[_echoRayCells.length - 1].flameType = 'tip';
      for (let k = 0; k < _echoRayCells.length; k++) {
        state.flames.push(_echoRayCells[k]);
      }
    }
  }
}

/**
 * Resolve thrown/hurled/punched bomb landing
 */
export function resolveBombLandingTile(
  state: GameState,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number
): { x: number; y: number } {
  const cols = getCols(state);
  const rows = getRows(state);

  let dirX = Math.sign(targetX - startX);
  let dirY = Math.sign(targetY - startY);
  if (dirX === 0 && dirY === 0) dirY = 1;

  let curX = Math.max(1, Math.min(cols - 2, Math.round(targetX)));
  let curY = Math.max(1, Math.min(rows - 2, Math.round(targetY)));

  for (let attempt = 0; attempt < cols + rows; attempt++) {
    const cell = state.grid[curY]?.[curX];
    const isSolid =
      !cell ||
      cell.type === 'hard_block' ||
      cell.type === 'soft_block' ||
      (state.story && isStoryTileBlocked(state, curX, curY));
    const isOccupiedByBomb = !!findGroundedBombAt(state.bombs, curX, curY);

    if (!isSolid && !isOccupiedByBomb) {
      return { x: curX, y: curY };
    }

    let nextX = curX + dirX;
    let nextY = curY + dirY;

    if (
      nextX < 1 ||
      nextX > cols - 2 ||
      nextY < 1 ||
      nextY > rows - 2 ||
      state.grid[nextY]?.[nextX]?.type === 'hard_block'
    ) {
      dirX = -dirX;
      dirY = -dirY;
      nextX = curX + dirX;
      nextY = curY + dirY;
    }

    curX = Math.max(1, Math.min(cols - 2, nextX));
    curY = Math.max(1, Math.min(rows - 2, nextY));
  }

  return { x: Math.max(1, Math.min(cols - 2, curX)), y: Math.max(1, Math.min(rows - 2, curY)) };
}
