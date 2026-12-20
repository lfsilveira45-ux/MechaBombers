import { BASE_SPEED, SPEED_STEP, MAX_SPEED } from '../constants';
import { PlayerStats, Direction, PowerUpType } from '../types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import {
  GameState,
  PLAYER_RADIUS,
  BOMB_HALF_EXTENT,
  MOUNT_TYPES,
  pickFairMountFromPool,
  getCols,
  getRows,
  isPlayerOverlappingBombAABB,
  setGridCellItem,
} from './types';
import { tryPlaceBomb } from './bombSystem';
import {
  computeClassicHopperLandingSpot,
  getAngleFromDirection,
  getDirectionFromAngle,
} from './engineHelpers';
import { isStoryTileBlocked } from '../story/storyWorldGenerator';

const SKULL_CURSES: ReadonlyArray<
  'super_buff' | 'slow_slug' | 'blinking_invisible' | 'block_abilities' | 'bomb_block' | 'diarrhea'
> = [
  'super_buff',
  'slow_slug',
  'blinking_invisible',
  'block_abilities',
  'bomb_block',
  'diarrhea',
];

function removePlayerIdInPlace(arr: number[] | undefined, playerId: number) {
  if (!arr) return;
  const idx = arr.indexOf(playerId);
  if (idx !== -1) arr.splice(idx, 1);
}

function isPositionBlocked(
  state: GameState,
  player: PlayerStats,
  targetX: number,
  targetY: number,
  curX: number,
  curY: number,
  kickDir: Direction,
  cols: number,
  rows: number
): boolean {
  const RADIUS = PLAYER_RADIUS;
  const pMinX = targetX - RADIUS;
  const pMaxX = targetX + RADIUS;
  const pMinY = targetY - RADIUS;
  const pMaxY = targetY + RADIUS;

  const isOpenStoryWorld = Boolean(state.story && !state.story.isShipInterior);
  const boundMin = isOpenStoryWorld ? -0.45 : 0.5;
  const boundMaxX = isOpenStoryWorld ? cols - 0.55 : cols - 1.5;
  const boundMaxY = isOpenStoryWorld ? rows - 0.55 : rows - 1.5;

  if (pMinX < boundMin || pMaxX > boundMaxX || pMinY < boundMin || pMaxY > boundMaxY) {
    return true;
  }

  const startCheckX = Math.max(0, Math.floor(pMinX + 0.5));
  const endCheckX = Math.min(cols - 1, Math.ceil(pMaxX - 0.5));
  const startCheckY = Math.max(0, Math.floor(pMinY + 0.5));
  const endCheckY = Math.min(rows - 1, Math.ceil(pMaxY - 0.5));

  for (let gy = startCheckY; gy <= endCheckY; gy++) {
    for (let gx = startCheckX; gx <= endCheckX; gx++) {
      const cell = state.grid[gy]?.[gx];
      if (!cell) continue;

      if (
        cell.type === 'hard_block' ||
        (cell.type === 'soft_block' && !(player.mount === 'blue_raptor' && player.isElevatedOnBlock)) ||
        (state.story && isStoryTileBlocked(state, gx, gy))
      ) {
        const bMinX = gx - 0.5;
        const bMaxX = gx + 0.5;
        const bMinY = gy - 0.5;
        const bMaxY = gy + 0.5;

        if (pMaxX > bMinX && pMinX < bMaxX && pMaxY > bMinY && pMinY < bMaxY) {
          return true;
        }
      }
    }
  }

  for (let bi = 0; bi < state.bombs.length; bi++) {
    const bomb = state.bombs[bi];
    if (bomb.isFlying || bomb.isHeld || bomb.isSproutMine) continue;

    const bMinX = bomb.x - BOMB_HALF_EXTENT;
    const bMaxX = bomb.x + BOMB_HALF_EXTENT;
    const bMinY = bomb.y - BOMB_HALF_EXTENT;
    const bMaxY = bomb.y + BOMB_HALF_EXTENT;

    if (pMaxX > bMinX && pMinX < bMaxX && pMaxY > bMinY && pMinY < bMaxY) {
      const isOverlapping = bomb.overlappingPlayerIds?.includes(player.id);
      if (isOverlapping) {
        if (isPlayerOverlappingBombAABB(curX, curY, bomb.x, bomb.y, 0.005)) {
          continue;
        } else {
          removePlayerIdInPlace(bomb.overlappingPlayerIds, player.id);
        }
      }

      if (player.hasKick && !bomb.isMoving && player.curseEffect !== 'block_abilities') {
        const alignedAndToward =
          (kickDir === 'right' && curX < bomb.x && Math.abs(curY - bomb.y) < 0.58) ||
          (kickDir === 'left' && curX > bomb.x && Math.abs(curY - bomb.y) < 0.58) ||
          (kickDir === 'down' && curY < bomb.y && Math.abs(curX - bomb.x) < 0.58) ||
          (kickDir === 'up' && curY > bomb.y && Math.abs(curX - bomb.x) < 0.58);

        if (alignedAndToward) {
          let stepX = 0;
          let stepY = 0;
          if (kickDir === 'left') stepX = -1;
          else if (kickDir === 'right') stepX = 1;
          else if (kickDir === 'up') stepY = -1;
          else if (kickDir === 'down') stepY = 1;

          const nextBX = Math.round(bomb.x) + stepX;
          const nextBY = Math.round(bomb.y) + stepY;
          const nextCell = state.grid[nextBY]?.[nextBX];
          let blockedByBomb = false;
          for (let ob = 0; ob < state.bombs.length; ob++) {
            const other = state.bombs[ob];
            if (
              other.id !== bomb.id &&
              !other.isFlying &&
              !other.isHeld &&
              Math.round(other.x) === nextBX &&
              Math.round(other.y) === nextBY
            ) {
              blockedByBomb = true;
              break;
            }
          }

          if (
            nextCell &&
            nextCell.type !== 'hard_block' &&
            nextCell.type !== 'soft_block' &&
            !(state.story && isStoryTileBlocked(state, nextBX, nextBY)) &&
            !blockedByBomb
          ) {
            bomb.isMoving = true;
            bomb.moveDirection = kickDir;
            gameAudioEvents.playBombKick();
          }
        }
      }
      return true;
    }
  }

  return false;
}

/**
 * Handle corner sliding grid movement with classic arcade precision + smooth diagonal/analog joystick support
 */
export function movePlayer(
  state: GameState,
  player: PlayerStats,
  dir: Direction,
  deltaTime: number,
  speedScale = 1.0,
  analogX = 0,
  analogY = 0
) {
  const isVektorPrep = Boolean(player.vektorPrepTimer && player.vektorPrepTimer > 0);
  const isHopperGroundPrep = Boolean(
    player.isHopping &&
      player.hopperJumpTimer !== undefined &&
      (player.hopperDuration || 2.0) - player.hopperJumpTimer <= 0.7
  );

  if (isVektorPrep || isHopperGroundPrep) {
    let aimVx = analogX;
    let aimVy = analogY;
    const aimMag = Math.hypot(aimVx, aimVy);
    if (aimMag > 0.1) {
      const nextAngle = Math.atan2(aimVx, aimVy);
      player.specialAimAngle = nextAngle;
      player.direction = getDirectionFromAngle(nextAngle);
    } else if (dir !== 'none') {
      const nextAngle = getAngleFromDirection(dir);
      player.specialAimAngle = nextAngle;
      player.direction = dir;
    }
    if (isHopperGroundPrep && player.specialAimAngle !== undefined) {
      const land = computeClassicHopperLandingSpot(
        state,
        player.hopperStartX ?? player.x,
        player.hopperStartY ?? player.y,
        player.specialAimAngle
      );
      player.hopperTargetX = land.x;
      player.hopperTargetY = land.y;
    }
    player.isMoving = false;
    return;
  }

  if (
    player.stunTimer > 0 ||
    (player.frozenTimer && player.frozenTimer > 0) ||
    player.isHopping ||
    (player.mountJumpTimer && player.mountJumpTimer > 0) ||
    Boolean(player.pendingMountAttack) ||
    player.isHeldByClamp != null ||
    player.isHeldByGlove != null ||
    player.clampThrownFlight ||
    (player.umbraWarp && player.umbraWarp.phase !== 'fade')
  ) {
    player.isMoving = false;
    return;
  }

  const effectiveDir = dir;
  let effectiveSpeed = player.speed * Math.max(0.2, Math.min(1.0, speedScale));

  // Vektor Turbo Speed: +70% movement speed
  if (player.hasTurboSpeed) {
    effectiveSpeed *= 1.70;
  }

  if (player.curseEffect === 'super_buff') {
    effectiveSpeed = MAX_SPEED * 1.25;
  } else if (player.curseEffect === 'slow_slug') {
    effectiveSpeed = 1.2;
  }

  // Diarrhea curse: auto lays bombs while walking
  if (player.curseEffect === 'diarrhea') {
    player.diarrheaTimer = (player.diarrheaTimer || 0) + deltaTime;
    if (player.diarrheaTimer >= 0.4) {
      player.diarrheaTimer = 0;
      tryPlaceBomb(state, player.id);
    }
  }

  player.direction = effectiveDir;
  player.isMoving = true;

  const moveDist = effectiveSpeed * deltaTime;
  const curX = player.x;
  const curY = player.y;
  const cols = getCols(state);
  const rows = getRows(state);

  const isDiagonal =
    dir === 'up_left' || dir === 'up_right' || dir === 'down_left' || dir === 'down_right';

  if (isDiagonal) {
    const diagMag = Math.hypot(analogX, analogY);
    const vx = diagMag > 0.05 ? analogX / diagMag : (dir.includes('left') ? -Math.SQRT1_2 : Math.SQRT1_2);
    const vy = diagMag > 0.05 ? analogY / diagMag : (dir.includes('up') ? -Math.SQRT1_2 : Math.SQRT1_2);

    const stepX = vx * moveDist;
    const stepY = vy * moveDist;

    let movedAny = false;
    const kickX: Direction = vx < 0 ? 'left' : 'right';
    const kickY: Direction = vy < 0 ? 'up' : 'down';

    if (Math.abs(stepX) > 1e-5) {
      if (!isPositionBlocked(state, player, player.x + stepX, player.y, player.x, player.y, kickX, cols, rows)) {
        player.x += stepX;
        movedAny = true;
      }
    }
    if (Math.abs(stepY) > 1e-5) {
      if (!isPositionBlocked(state, player, player.x, player.y + stepY, player.x, player.y, kickY, cols, rows)) {
        player.y += stepY;
        movedAny = true;
      }
    }
    if (!movedAny) {
      player.isMoving = false;
    }
  } else {
    let targetX = curX;
    let targetY = curY;

    const CORNER_ALIGN_SNAP = 0.44;

    if (dir === 'up' || dir === 'down') {
      targetY += dir === 'up' ? -moveDist : moveDist;
      const nearestCol = Math.round(curX);
      if (Math.abs(curX - nearestCol) <= CORNER_ALIGN_SNAP) {
        targetX += (nearestCol - curX) * Math.min(1.0, 14 * deltaTime);
      }
    } else if (dir === 'left' || dir === 'right') {
      targetX += dir === 'left' ? -moveDist : moveDist;
      const nearestRow = Math.round(curY);
      if (Math.abs(curY - nearestRow) <= CORNER_ALIGN_SNAP) {
        targetY += (nearestRow - curY) * Math.min(1.0, 14 * deltaTime);
      }
    }

    const blocked = isPositionBlocked(state, player, targetX, targetY, curX, curY, dir, cols, rows);

    if (!blocked) {
      player.x = targetX;
      player.y = targetY;
    } else {
      let slid = false;
      if (dir === 'up' || dir === 'down') {
        const nearestCol = Math.round(curX);
        const diffX = nearestCol - curX;
        if (Math.abs(diffX) > 0.01) {
          const slideStep = Math.sign(diffX) * Math.min(Math.abs(diffX), effectiveSpeed * 0.9 * deltaTime);
          player.x = curX + slideStep;
          slid = true;
        }
      } else if (dir === 'left' || dir === 'right') {
        const nearestRow = Math.round(curY);
        const diffY = nearestRow - curY;
        if (Math.abs(diffY) > 0.01) {
          const slideStep = Math.sign(diffY) * Math.min(Math.abs(diffY), effectiveSpeed * 0.9 * deltaTime);
          player.y = curY + slideStep;
          slid = true;
        }
      }
      if (!slid) {
        player.isMoving = false;
      }
    }
  }

  for (let bi = 0; bi < state.bombs.length; bi++) {
    const b = state.bombs[bi];
    if (
      b.overlappingPlayerIds &&
      b.overlappingPlayerIds.length > 0 &&
      b.overlappingPlayerIds.includes(player.id) &&
      !isPlayerOverlappingBombAABB(player.x, player.y, b.x, b.y, 0.005)
    ) {
      removePlayerIdInPlace(b.overlappingPlayerIds, player.id);
    }
  }

  const itemTileX = Math.round(player.x);
  const itemTileY = Math.round(player.y);
  const currentCell = state.grid[itemTileY]?.[itemTileX];
  if (currentCell && currentCell.item) {
    if (currentCell.item === 'egg' && player.mount !== null) {
      // Mounted players completely ignore mount eggs
    } else {
      collectItem(player, currentCell.item);
      setGridCellItem(state, itemTileX, itemTileY, null);
    }
  }

  if (player.mount === 'blue_raptor' && player.isElevatedOnBlock) {
    if (!currentCell || currentCell.type !== 'soft_block') {
      player.isElevatedOnBlock = false;
    }
  }

  if (
    currentCell &&
    currentCell.type !== 'empty' &&
    currentCell.type !== 'soft_block' &&
    currentCell.type !== 'hard_block'
  ) {
    const conveyorSpeed = 1.4 * deltaTime;
    if (currentCell.type === 'conveyor_up') player.y -= conveyorSpeed;
    else if (currentCell.type === 'conveyor_down') player.y += conveyorSpeed;
    else if (currentCell.type === 'conveyor_left') player.x -= conveyorSpeed;
    else if (currentCell.type === 'conveyor_right') player.x += conveyorSpeed;
  }
}

/**
 * Handle item pickup effects
 */
export function collectItem(player: PlayerStats, item: PowerUpType) {
  switch (item) {
    case 'bomb_up':
      player.maxBombs = Math.min(10, player.maxBombs + 1);
      gameAudioEvents.playItemPickup();
      break;
    case 'fire_up':
      player.fireRadius = Math.min(15, player.fireRadius + 1);
      gameAudioEvents.playItemPickup();
      break;
    case 'speed_up':
      player.speed = Math.min(MAX_SPEED, player.speed + SPEED_STEP);
      gameAudioEvents.playItemPickup();
      break;
    case 'full_fire':
      player.fireRadius = 15;
      gameAudioEvents.playItemPickup();
      break;
    case 'bomb_kick':
      player.hasKick = true;
      gameAudioEvents.playItemPickup();
      break;
    case 'bomb_throw':
      player.hasThrow = true;
      gameAudioEvents.playItemPickup();
      break;
    case 'punch':
      player.hasPunch = true;
      gameAudioEvents.playItemPickup();
      break;
    case 'heart':
      player.hasHeart = true;
      gameAudioEvents.playItemPickup();
      break;
    case 'pierce_bomb':
      player.hasPierce = true;
      gameAudioEvents.playItemPickup();
      break;
    case 'rubber_bomb':
      player.hasRubber = true;
      gameAudioEvents.playItemPickup();
      break;
    case 'remote_bomb':
      player.hasRemote = true;
      gameAudioEvents.playItemPickup();
      break;
    case 'vest':
      player.isInvulnerable = true;
      player.invulnerableTimer = 10.0;
      gameAudioEvents.playItemPickup();
      break;
    case 'skull': {
      player.curseEffect = SKULL_CURSES[Math.floor(Math.random() * SKULL_CURSES.length)];
      player.curseTimer = 15.0;
      gameAudioEvents.playPlayerDie();
      break;
    }
    case 'egg': {
      if (player.mount !== null) break;
      const randomMount = pickFairMountFromPool(MOUNT_TYPES);
      player.mount = randomMount;
      player.isElevatedOnBlock = false;
      player.mountingTimer = 0.55;
      player.mountMaxCooldown =
        randomMount === 'blue_raptor' || randomMount === 'pink_digger' ? 1.0 : 30.0;
      const savedCd = player.mountCooldowns?.[randomMount] ?? 0;
      player.mountCooldown = Math.min(player.mountMaxCooldown, Math.max(0, savedCd));
      gameAudioEvents.playMountPickup();
      break;
    }
  }
}

const _scatterCandidates: Array<{ item: PowerUpType; applyLoss: () => void }> = [];
const _scatterLostList: PowerUpType[] = [];
const _scatterPreferredX: number[] = [];
const _scatterPreferredY: number[] = [];
const _scatterFallbackX: number[] = [];
const _scatterFallbackY: number[] = [];

/**
 * Scatter part of collected items from player onto random empty cells across the arena when hit by a bomb
 */
export function scatterLostItems(state: GameState, player: PlayerStats) {
  const candidates = _scatterCandidates;
  candidates.length = 0;

  if (player.speed > BASE_SPEED) {
    candidates.push({
      item: 'speed_up',
      applyLoss: () => {
        player.speed = Math.max(BASE_SPEED, player.speed - SPEED_STEP);
      },
    });
  }
  if (player.maxBombs > 1) {
    candidates.push({
      item: 'bomb_up',
      applyLoss: () => {
        player.maxBombs = Math.max(1, player.maxBombs - 1);
      },
    });
  }
  if (player.fireRadius > 1) {
    candidates.push({
      item: 'fire_up',
      applyLoss: () => {
        player.fireRadius = Math.max(1, player.fireRadius - 1);
      },
    });
  }
  if (player.hasKick) {
    candidates.push({
      item: 'bomb_kick',
      applyLoss: () => {
        player.hasKick = false;
      },
    });
  }
  if (player.hasPunch) {
    candidates.push({
      item: 'punch',
      applyLoss: () => {
        player.hasPunch = false;
      },
    });
  }
  if (player.hasThrow) {
    candidates.push({
      item: 'bomb_throw',
      applyLoss: () => {
        player.hasThrow = false;
      },
    });
  }
  if (player.hasPierce) {
    candidates.push({
      item: 'pierce_bomb',
      applyLoss: () => {
        player.hasPierce = false;
      },
    });
  }
  if (player.hasRubber) {
    candidates.push({
      item: 'rubber_bomb',
      applyLoss: () => {
        player.hasRubber = false;
      },
    });
  }
  if (player.hasRemote) {
    candidates.push({
      item: 'remote_bomb',
      applyLoss: () => {
        player.hasRemote = false;
      },
    });
  }

  if (candidates.length === 0) return;

  // Shuffle collected candidates and drop ~half (at least 1, up to 4)
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }
  const dropCount = Math.min(4, Math.max(1, Math.ceil(candidates.length * 0.5)));
  const lostList = _scatterLostList;
  lostList.length = 0;
  for (let i = 0; i < dropCount; i++) {
    candidates[i].applyLoss();
    lostList.push(candidates[i].item);
  }
  candidates.length = 0;

  // Collect all valid open empty tiles across the arena (prefer tiles not right under any alive player)
  const rows = state.grid.length;
  const cols = state.grid[0]?.length || 0;
  _scatterPreferredX.length = 0;
  _scatterPreferredY.length = 0;
  _scatterFallbackX.length = 0;
  _scatterFallbackY.length = 0;

  for (let gy = 1; gy < rows - 1; gy++) {
    for (let gx = 1; gx < cols - 1; gx++) {
      const cell = state.grid[gy]?.[gx];
      if (!cell || cell.type !== 'empty' || cell.item) continue;
      let occupiedByPlayer = false;
      for (let pi = 0; pi < state.players.length; pi++) {
        const p = state.players[pi];
        if (p.isAlive) {
          const dx = p.x - gx;
          const dy = p.y - gy;
          if (dx * dx + dy * dy < 0.5625) {
            occupiedByPlayer = true;
            break;
          }
        }
      }
      if (occupiedByPlayer) {
        _scatterFallbackX.push(gx);
        _scatterFallbackY.push(gy);
      } else {
        _scatterPreferredX.push(gx);
        _scatterPreferredY.push(gy);
      }
    }
  }

  for (let i = _scatterPreferredX.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tx = _scatterPreferredX[i];
    const ty = _scatterPreferredY[i];
    _scatterPreferredX[i] = _scatterPreferredX[j];
    _scatterPreferredY[i] = _scatterPreferredY[j];
    _scatterPreferredX[j] = tx;
    _scatterPreferredY[j] = ty;
  }

  let dropped = 0;
  for (let i = 0; i < _scatterPreferredX.length && dropped < lostList.length; i++) {
    const sx = _scatterPreferredX[i];
    const sy = _scatterPreferredY[i];
    const cell = state.grid[sy]?.[sx];
    if (cell && cell.type === 'empty' && !cell.item) {
      setGridCellItem(state, sx, sy, lostList[dropped++]);
    }
  }
  for (let i = 0; i < _scatterFallbackX.length && dropped < lostList.length; i++) {
    const sx = _scatterFallbackX[i];
    const sy = _scatterFallbackY[i];
    const cell = state.grid[sy]?.[sx];
    if (cell && cell.type === 'empty' && !cell.item) {
      setGridCellItem(state, sx, sy, lostList[dropped++]);
    }
  }
}

/**
 * Check and transfer active skull curses between colliding / touching players.
 */
export function checkCurseTransfers(state: GameState) {
  if (state.roundState !== 'active') return;

  const players = state.players;
  const len = players.length;
  for (let i = 0; i < len; i++) {
    const p1 = players[i];
    if (!p1.isAlive || p1.curseEffect === 'none') continue;
    if (p1.curseTransferCooldown && p1.curseTransferCooldown > 0) continue;

    for (let j = 0; j < len; j++) {
      if (i === j) continue;
      const p2 = players[j];
      if (!p2.isAlive) continue;
      if (p2.curseTransferCooldown && p2.curseTransferCooldown > 0) continue;

      if (p2.curseEffect === 'none') {
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        if (dx * dx + dy * dy < 0.49) {
          p2.curseEffect = p1.curseEffect;
          p2.curseTimer = p1.curseTimer > 0 ? p1.curseTimer : 12.0;
          p2.diarrheaTimer = 0;
          p2.curseTransferCooldown = 1.0;

          p1.curseEffect = 'none';
          p1.curseTimer = 0;
          p1.diarrheaTimer = 0;
          p1.curseTransferCooldown = 1.0;

          gameAudioEvents.playMountHit();
          break;
        }
      }
    }
  }
}

export function dismountPlayer(player: PlayerStats): void {
  const prevMount = player.mount;
  if (prevMount) {
    if (!player.mountCooldowns) player.mountCooldowns = {};
    player.mountCooldowns[prevMount] = Math.max(0, player.mountCooldown || 0);
  }
  player.mount = null;
  player.isElevatedOnBlock = false;
  player.mountJumpTimer = 0;
  player.mountAbilityAnimationTimer = 0;
  player.mountAbilityAnimDuration = undefined;
  player.pendingMountAttack = null;
  player.umbraWarp = null;
  player.mountingTimer = 0;
}

export function killPlayer(player: PlayerStats) {
  player.isAlive = false;
  player.deathTimer = 0.75;
  dismountPlayer(player);
  player.heldBomb = null;
  player.isShieldedByAegis = false;
  player.specialActiveTimer = 0;
  player.vektorPrepTimer = 0;
  player.vektorDashTimer = 0;
  player.specialAimAngle = undefined;
  gameAudioEvents.playPlayerDie();
}
