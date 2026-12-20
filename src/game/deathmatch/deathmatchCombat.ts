import { BOMB_FUSE_TIME, FLAME_DURATION, getCharacterBombColor } from '../constants';
import { dismountPlayer } from '../engine/movementSystem';
import { GameState, getCols, getRows } from '../engine/types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import { BombEntity, Direction, PlayerStats } from '../types';
import { getDeathmatchArenaDefinition } from './arenaRegistry';
import {
  cancelSpawnProtection,
  chainBombsNearPoint,
  clampToArenaBounds,
  computeDmBombOverlappingPlayers,
  destroyDeathmatchItemsNearPoint,
  directionFromVector,
  findDmPlayerById,
  getFacingVector,
  hasBombTooClose,
  isDefenseFriendlyFireDisabled,
  isRespawnPreAppear,
  nextDeathmatchId,
  nextFlameKey,
} from './deathmatchSpatial';
import { damageDefenseTower } from './defenseTowerSystem';
import {
  DEATHMATCH_RESPAWN_SECONDS,
  DEFENSE_TOWER_COLLIDER_RADIUS,
  DeathmatchDamageSource,
  DeathmatchRuntimeState,
  KillAttributionEvent,
  TeamId,
} from './types';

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

const _toDetonate: BombEntity[] = [];

function swapRemoveAt<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

/**
 * Place bomb at continuous position (zero cell-grid snapping)
 */
export function tryPlaceDeathmatchBomb(state: GameState, playerId: number): boolean {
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

  if (player.curseEffect === 'bomb_block') return false;

  const effectiveMaxBombs = player.novaBuffActive ? player.maxBombs + 1 : player.maxBombs;
  if (player.activeBombs >= effectiveMaxBombs) return false;

  const now = dm?.elapsedSec ?? 0;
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
    id: nextDeathmatchId('dm_bomb'),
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
    plantedAtTime: now,
  };

  state.bombs.push(bomb);
  player.activeBombs++;
  gameAudioEvents.playBombDrop();
  return true;
}

export function handleDeathmatchBombButtonAction(
  state: GameState,
  playerId: number,
  isHeld: boolean
): boolean {
  const player = findDmPlayerById(state.players, playerId);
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

export function throwDeathmatchHeldTarget(state: GameState, player: PlayerStats): void {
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
    gameAudioEvents.playGloveThrow();
    return;
  }

  if (player.heldPlayerId != null) {
    const target = findDmPlayerById(state.players, player.heldPlayerId);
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
      gameAudioEvents.playGloveThrow();
    }
  }
}

export function handleDeathmatchGloveButtonAction(
  state: GameState,
  playerId: number,
  isPressed: boolean,
  isHeld: boolean
): boolean {
  const player = findDmPlayerById(state.players, playerId);
  if (
    !player ||
    !player.isAlive ||
    state.roundState !== 'active' ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0)
  ) {
    return false;
  }
  const dm = state.deathmatch;

  if (!isHeld && (player.heldBomb || player.heldPlayerId != null)) {
    cancelSpawnProtection(player, dm);
    throwDeathmatchHeldTarget(state, player);
    player.isHoldingGloveButton = false;
    return true;
  }

  if (isPressed && player.hasThrow && !player.heldBomb && player.heldPlayerId == null) {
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
          gameAudioEvents.playGloveGrab();
          return true;
        }
      }
    }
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
        gameAudioEvents.playGloveGrab();
        return true;
      }
    }
  }

  player.isHoldingGloveButton = isHeld;
  return false;
}

export function triggerDeathmatchPunchAction(state: GameState, playerId: number): boolean {
  if (state.roundState !== 'active') return false;
  const player = findDmPlayerById(state.players, playerId);
  if (
    !player ||
    !player.isAlive ||
    player.abilityCooldown > 0 ||
    player.stunTimer > 0 ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0)
  ) {
    return false;
  }
  if (!player.hasPunch) return false;

  cancelSpawnProtection(player, state.deathmatch);
  player.abilityCooldown = 0.38;
  player.punchAnimationTimer = 0.22;
  gameAudioEvents.playPunchSwing();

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
      gameAudioEvents.playPunchImpact();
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
      gameAudioEvents.playPunchImpact();
      return true;
    }
  }

  return true;
}

export function detonateDeathmatchBomb(state: GameState, bomb: BombEntity): void {
  const dm = state.deathmatch;
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(dm?.arenaId || 'meadow').getBounds(cols, rows);
  const owner = findDmPlayerById(state.players, bomb.ownerId);
  if (owner && !bomb.isSproutMine) {
    owner.activeBombs = Math.max(0, owner.activeBombs - 1);
  }

  const effectiveAttributionId =
    bomb.chainOwnerId ?? bomb.flyThrowerId ?? bomb.sourceAbilityOwnerId ?? bomb.ownerId;
  const isSpecial = Boolean(
    bomb.sourceAbilityOwnerId != null ||
      bomb.isVolcanoBomb ||
      bomb.isSproutMine ||
      bomb.isElectricShockBomb ||
      bomb.isNovaSolarBomb ||
      bomb.isPrismatic ||
      bomb.isEchoBomb
  );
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
        id: nextDeathmatchId('dm_lava'),
        x: fx,
        y: fy,
        timer: 7.0,
        ownerId: bomb.ownerId,
      });
    } else if (bomb.isElectricShockBomb) {
      state.shockHazards.push({
        id: nextDeathmatchId('dm_shock'),
        x: fx,
        y: fy,
        timer: 5.0,
        ownerId: bomb.ownerId,
      });
    }
  };

  spawnFlame(bomb.x, bomb.y, 'down', 'center', 0);

  for (let di = 0; di < CARDINAL_DIRS.length; di++) {
    const d = CARDINAL_DIRS[di];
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
    for (let di = 0; di < PRISMATIC_DIAG_DIRS.length; di++) {
      const d = PRISMATIC_DIAG_DIRS[di];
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
        id: nextDeathmatchId('dm_meteor'),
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
    const minY = Math.max(0.2, bounds.minY + 0.15);
    const maxY = Math.min(rows - 1.2, bounds.maxY - 0.15);
    const minX = Math.max(0.2, bounds.minX + 0.15);
    const maxX = Math.min(cols - 1.2, bounds.maxX - 0.15);
    const origins: ReadonlyArray<{ x: number; y: number; dx: number; dy: number; dir: Direction }> = [
      { x: bomb.x, y: minY, dx: 0, dy: 1, dir: 'down' },
      { x: bomb.x, y: maxY, dx: 0, dy: -1, dir: 'up' },
      { x: minX, y: bomb.y, dx: 1, dy: 0, dir: 'right' },
      { x: maxX, y: bomb.y, dx: -1, dy: 0, dir: 'left' },
    ];
    for (let oi = 0; oi < origins.length; oi++) {
      const po = origins[oi];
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

  gameAudioEvents.playExplosion();
  if (bomb.isVolcanoBomb || bomb.isColossal) {
    gameAudioEvents.playSpecialAbility('bastion');
  } else if (bomb.isElectricShockBomb || bomb.isLightning) {
    gameAudioEvents.playSpecialAbility('fuse');
  } else if (bomb.isNovaSolarBomb || bomb.isNovaEmpowered) {
    gameAudioEvents.playSpecialAbility('nova');
  } else if (bomb.isPrismatic) {
    gameAudioEvents.playSpecialAbility('prism');
  } else if (bomb.isEchoBomb) {
    gameAudioEvents.playSpecialAbility('echo');
  } else if (bomb.isSproutMine) {
    gameAudioEvents.playSpecialAbility('sprout');
  }
}

export function applyDeathmatchDamage(
  state: GameState,
  victim: PlayerStats,
  rawKillerId: number | null,
  source: DeathmatchDamageSource,
  allowSelfImmune = false
): 'ignored' | 'shielded' | 'killed' {
  const allowTimeoutBombKill = state.roundState === 'match_over' && Boolean(state.deathmatch?.timeOutActive);
  if (!victim.isAlive || (state.roundState !== 'active' && !allowTimeoutBombKill)) return 'ignored';

  if ((victim.spawnProtectionTimer || 0) > 0) return 'ignored';
  if (victim.isInvulnerable && victim.invulnerableTimer > 0) return 'ignored';
  if (victim.isShieldedByAegis) return 'ignored';
  if (victim.vektorDashTimer && victim.vektorDashTimer > 0) return 'ignored';

  if (allowSelfImmune && rawKillerId != null && rawKillerId === victim.id) {
    return 'ignored';
  }

  if (isDefenseFriendlyFireDisabled(state) && rawKillerId != null && rawKillerId !== victim.id) {
    const killer = findDmPlayerById(state.players, rawKillerId);
    if (killer && killer.team && victim.team && killer.team === victim.team) {
      return 'ignored';
    }
  }

  if (victim.mount) {
    dismountPlayer(victim);
    victim.isInvulnerable = true;
    victim.invulnerableTimer = 1.8;
    gameAudioEvents.playMountDeath();
    return 'shielded';
  }

  if (victim.hasHeart) {
    victim.hasHeart = false;
    victim.isInvulnerable = true;
    victim.invulnerableTimer = 2.5;
    victim.heartSaved = true;
    victim.heartEffectTimer = 3.0;
    gameAudioEvents.playMountHit();
    return 'shielded';
  }

  victim.isAlive = false;
  victim.deathTimer = 1.2;
  victim.respawnTimer = DEATHMATCH_RESPAWN_SECONDS;
  victim.respawnAnimTimer = 0;
  victim.isMoving = false;
  dismountPlayer(victim);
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
      for (let bi = 0; bi < state.bombs.length; bi++) {
        if (state.bombs[bi].id === victim.clampHeldTarget.id) {
          state.bombs[bi].isHeld = false;
          state.bombs[bi].heldByPlayerId = null;
          break;
        }
      }
    } else if (typeof victim.clampHeldTarget.id === 'number') {
      const heldP = findDmPlayerById(state.players, victim.clampHeldTarget.id);
      if (heldP) heldP.isHeldByClamp = null;
    }
    victim.clampHeldTarget = null;
  }

  const dm = state.deathmatch;
  if (dm) {
    const killer = findDmPlayerById(state.players, rawKillerId);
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

  gameAudioEvents.playPlayerDie();
  return 'killed';
}

export function resolveDeathmatchWinner(dm: DeathmatchRuntimeState): TeamId | 'draw' {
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

export function stepDeathmatchBombsAndHazards(
  state: GameState,
  deltaTime: number,
  dm: DeathmatchRuntimeState,
  isTimeOut: boolean
): void {
  const defense = dm.defense;
  const defTowers = defense?.towers;
  const cols = getCols(state);
  const rows = getRows(state);
  const bounds = getDeathmatchArenaDefinition(dm.arenaId).getBounds(cols, rows);
  const players = state.players;
  const pCount = players.length;

  _toDetonate.length = 0;

  const towerBombSep = DEFENSE_TOWER_COLLIDER_RADIUS + 0.36;
  const towerBombSepSq = towerBombSep * towerBombSep;
  const towerFlameSep = DEFENSE_TOWER_COLLIDER_RADIUS + 0.62;
  const towerFlameSepSq = towerFlameSep * towerFlameSep;
  const towerHazardSep = DEFENSE_TOWER_COLLIDER_RADIUS + 0.6;
  const towerHazardSepSq = towerHazardSep * towerHazardSep;
  const towerLaserSep = DEFENSE_TOWER_COLLIDER_RADIUS + 0.58;
  const towerLaserSepSq = towerLaserSep * towerLaserSep;
  const towerProjSep = DEFENSE_TOWER_COLLIDER_RADIUS + 0.35;
  const towerProjSepSq = towerProjSep * towerProjSep;

  for (let i = state.bombs.length - 1; i >= 0; i--) {
    const b = state.bombs[i];
    if (b.isHeld) {
      const holder = findDmPlayerById(players, b.heldByPlayerId);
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
          const thrower = b.flyThrowerId != null ? findDmPlayerById(players, b.flyThrowerId) : undefined;
          const ffDisabled = isDefenseFriendlyFireDisabled(state);
          for (let pi = 0; pi < pCount; pi++) {
            const p = players[pi];
            if (!p.isAlive) continue;
            const pdx = p.x - b.x;
            const pdy = p.y - b.y;
            if (pdx * pdx + pdy * pdy < 0.72 * 0.72) {
              if (ffDisabled && thrower?.team && p.team && thrower.team === p.team && thrower.id !== p.id) {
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

      if (!blocked && defTowers) {
        const bdx = defTowers.blue.x - nx;
        const bdy = defTowers.blue.y - ny;
        const rdx = defTowers.red.x - nx;
        const rdy = defTowers.red.y - ny;
        if (bdx * bdx + bdy * bdy < towerBombSepSq || rdx * rdx + rdy * rdy < towerBombSepSq) {
          blocked = true;
        }
      }
      if (!blocked) {
        for (let bi = 0; bi < state.bombs.length; bi++) {
          const ob = state.bombs[bi];
          if (ob.id !== b.id && !ob.isFlying && !ob.isHeld) {
            const dx = ob.x - nx;
            const dy = ob.y - ny;
            if (dx * dx + dy * dy < 0.82 * 0.82) {
              blocked = true;
              break;
            }
          }
        }
      }
      if (!blocked) {
        for (let pi = 0; pi < pCount; pi++) {
          const p = players[pi];
          if (!p.isAlive) continue;
          const dx = p.x - nx;
          const dy = p.y - ny;
          if (dx * dx + dy * dy < 0.58 * 0.58) {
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
          gameAudioEvents.playBombBounce();
        } else {
          b.isMoving = false;
          b.moveDirection = 'none';
        }
      } else {
        b.x = nx;
        b.y = ny;
      }
    }

    if (!isTimeOut && b.isSproutMine && b.sproutMineArmed) {
      let triggered = false;
      for (let pi = 0; pi < pCount; pi++) {
        const p = players[pi];
        if (p.id !== b.ownerId && p.isAlive && (p.spawnProtectionTimer || 0) <= 0) {
          const dx = p.x - b.x;
          const dy = p.y - b.y;
          if (dx * dx + dy * dy < 0.68 * 0.68) {
            triggered = true;
            break;
          }
        }
      }
      if (triggered) {
        _toDetonate.push(b);
        swapRemoveAt(state.bombs, i);
        continue;
      }
    }

    if (!b.isSproutMine || b.timer <= 0.15) {
      b.timer -= deltaTime;
      if (b.timer <= 0) {
        _toDetonate.push(b);
        swapRemoveAt(state.bombs, i);
      }
    }
  }

  for (let i = 0; i < _toDetonate.length; i++) {
    detonateDeathmatchBomb(state, _toDetonate[i]);
  }
  _toDetonate.length = 0;

  // 5. Flames & Continuous Hit Detection
  const elapsedBucket = Math.floor(dm.elapsedSec);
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

    for (let pi = 0; pi < pCount; pi++) {
      const p = players[pi];
      if (!p.isAlive) continue;
      const dx = p.x - f.x;
      if (dx * dx >= 0.4225) continue;
      const dy = p.y - f.y;
      if (dx * dx + dy * dy < 0.4225) {
        applyDeathmatchDamage(state, p, attributionId, dmgSource, isSelfImmune);
      }
    }

    if (defTowers && !isTimeOut) {
      const bdx = defTowers.blue.x - f.x;
      const bdy = defTowers.blue.y - f.y;
      if (bdx * bdx + bdy * bdy <= towerFlameSepSq) {
        damageDefenseTower(
          state,
          'blue',
          attributionId,
          f.attackId || `flame_${elapsedBucket}`,
          f.isSpecialAbilityFlame ? 55 : 40,
          1.0
        );
      }
      const rdx = defTowers.red.x - f.x;
      const rdy = defTowers.red.y - f.y;
      if (rdx * rdx + rdy * rdy <= towerFlameSepSq) {
        damageDefenseTower(
          state,
          'red',
          attributionId,
          f.attackId || `flame_${elapsedBucket}`,
          f.isSpecialAbilityFlame ? 55 : 40,
          1.0
        );
      }
    }

    if (f.timer <= 0) {
      swapRemoveAt(state.flames, i);
    }
  }

  // 6. Special Hazards (Lava, Shock, Laser, Meteors)
  for (let i = state.lavaHazards.length - 1; i >= 0; i--) {
    const h = state.lavaHazards[i];
    h.timer -= deltaTime;
    if (!isTimeOut) {
      for (let pi = 0; pi < pCount; pi++) {
        const p = players[pi];
        if (!p.isAlive) continue;
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        if (dx * dx + dy * dy < 0.62 * 0.62) {
          applyDeathmatchDamage(state, p, h.ownerId, 'lava', true);
        }
      }
      if (defTowers) {
        const bdx = defTowers.blue.x - h.x;
        const bdy = defTowers.blue.y - h.y;
        if (bdx * bdx + bdy * bdy <= towerHazardSepSq) {
          damageDefenseTower(state, 'blue', h.ownerId, `lava_${h.ownerId}`, 15, 0.65);
        }
        const rdx = defTowers.red.x - h.x;
        const rdy = defTowers.red.y - h.y;
        if (rdx * rdx + rdy * rdy <= towerHazardSepSq) {
          damageDefenseTower(state, 'red', h.ownerId, `lava_${h.ownerId}`, 15, 0.65);
        }
      }
    }
    if (h.timer <= 0) swapRemoveAt(state.lavaHazards, i);
  }

  for (let i = state.shockHazards.length - 1; i >= 0; i--) {
    const h = state.shockHazards[i];
    h.timer -= deltaTime;
    if (!isTimeOut) {
      for (let pi = 0; pi < pCount; pi++) {
        const p = players[pi];
        if (!p.isAlive) continue;
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        if (dx * dx + dy * dy < 0.62 * 0.62) {
          applyDeathmatchDamage(state, p, h.ownerId, 'shock', true);
        }
      }
      if (defTowers) {
        const bdx = defTowers.blue.x - h.x;
        const bdy = defTowers.blue.y - h.y;
        if (bdx * bdx + bdy * bdy <= towerHazardSepSq) {
          damageDefenseTower(state, 'blue', h.ownerId, `shock_${h.ownerId}`, 15, 0.65);
        }
        const rdx = defTowers.red.x - h.x;
        const rdy = defTowers.red.y - h.y;
        if (rdx * rdx + rdy * rdy <= towerHazardSepSq) {
          damageDefenseTower(state, 'red', h.ownerId, `shock_${h.ownerId}`, 15, 0.65);
        }
      }
    }
    if (h.timer <= 0) swapRemoveAt(state.shockHazards, i);
  }

  for (let i = state.laserHazards.length - 1; i >= 0; i--) {
    const h = state.laserHazards[i];
    h.timer -= deltaTime;
    if (!isTimeOut) {
      for (let pi = 0; pi < pCount; pi++) {
        const p = players[pi];
        if (!p.isAlive) continue;
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        if (dx * dx + dy * dy < 0.58 * 0.58) {
          applyDeathmatchDamage(state, p, h.ownerId, 'laser', true);
        }
      }
      if (defTowers) {
        const bdx = defTowers.blue.x - h.x;
        const bdy = defTowers.blue.y - h.y;
        if (bdx * bdx + bdy * bdy <= towerLaserSepSq) {
          damageDefenseTower(state, 'blue', h.ownerId, h.trailId || h.id, 45, 3.5);
        }
        const rdx = defTowers.red.x - h.x;
        const rdy = defTowers.red.y - h.y;
        if (rdx * rdx + rdy * rdy <= towerLaserSepSq) {
          damageDefenseTower(state, 'red', h.ownerId, h.trailId || h.id, 45, 3.5);
        }
      }
    }
    if (h.timer <= 0) swapRemoveAt(state.laserHazards, i);
  }

  for (let i = state.meteorStrikes.length - 1; i >= 0; i--) {
    const m = state.meteorStrikes[i];
    m.timer += deltaTime;
    const t = Math.min(1, m.timer / m.duration);
    m.currentZ = 9.0 * (1 - t);
    if (t >= 1) {
      const owner = findDmPlayerById(players, m.ownerId);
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
      gameAudioEvents.playNovaMeteorImpact();
      swapRemoveAt(state.meteorStrikes, i);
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

      if (!hit && defTowers) {
        const bdx = defTowers.blue.x - proj.x;
        const bdy = defTowers.blue.y - proj.y;
        const rdx = defTowers.red.x - proj.x;
        const rdy = defTowers.red.y - proj.y;
        if (bdx * bdx + bdy * bdy < towerProjSepSq || rdx * rdx + rdy * rdy < towerProjSepSq) {
          hit = true;
        }
      }

      if (!hit) {
        for (let pi = 0; pi < pCount; pi++) {
          const p = players[pi];
          if (p.id !== proj.ownerId && p.isAlive) {
            const dx = p.x - proj.x;
            const dy = p.y - proj.y;
            if (dx * dx + dy * dy < 0.49) {
              hit = true;
              break;
            }
          }
        }
      }

      if (hit) {
        const expX = Math.max(bounds.minX, Math.min(bounds.maxX, proj.x));
        const expY = Math.max(bounds.minY, Math.min(bounds.maxY, proj.y));
        const rad = proj.explodeRadius || 3;
        for (let di = 0; di < CARDINAL_DIRS.length; di++) {
          const d = CARDINAL_DIRS[di];
          for (let r = 0; r <= rad; r++) {
            const fx = expX + d.dx * r;
            const fy = expY + d.dy * r;
            if (
              fx < bounds.minX - 0.3 ||
              fx > bounds.maxX + 0.3 ||
              fy < bounds.minY - 0.3 ||
              fy > bounds.maxY + 0.3
            ) {
              break;
            }
            chainBombsNearPoint(state, fx, fy, proj.ownerId);
            destroyDeathmatchItemsNearPoint(state, fx, fy);
            for (let pi = 0; pi < pCount; pi++) {
              const p = players[pi];
              if (!p.isAlive) continue;
              const pdx = p.x - fx;
              const pdy = p.y - fy;
              if (pdx * pdx + pdy * pdy < 0.72 * 0.72) {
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
        gameAudioEvents.playExplosion();
        swapRemoveAt(state.mountProjectiles, i);
      }
    }
  }

  if (state.mountEffects && !isTimeOut) {
    const ffDisabled = isDefenseFriendlyFireDisabled(state);
    for (let i = state.mountEffects.length - 1; i >= 0; i--) {
      const eff = state.mountEffects[i];
      eff.timer += deltaTime;
      const t = Math.min(1, eff.timer / eff.duration);
      const effOwner = findDmPlayerById(players, eff.ownerId);

      if (eff.type === 'solleon_roar') {
        eff.radius = 0.4 + t * 3.8;
        const effRadSq = eff.radius * eff.radius;
        for (let pi = 0; pi < pCount; pi++) {
          const p = players[pi];
          if (p.id === eff.ownerId || !p.isAlive) continue;
          if (ffDisabled && effOwner?.team && p.team && effOwner.team === p.team) continue;
          const dx = p.x - eff.x;
          const dy = p.y - eff.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < effRadSq && dSq > 0.0001) {
            const dist = Math.sqrt(dSq);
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
        if (defTowers) {
          const roarTowerR = eff.radius + DEFENSE_TOWER_COLLIDER_RADIUS;
          const roarTowerRSq = roarTowerR * roarTowerR;
          const bdx = defTowers.blue.x - eff.x;
          const bdy = defTowers.blue.y - eff.y;
          if (bdx * bdx + bdy * bdy <= roarTowerRSq) {
            damageDefenseTower(state, 'blue', eff.ownerId, eff.id, 35, 1.0);
          }
          const rdx = defTowers.red.x - eff.x;
          const rdy = defTowers.red.y - eff.y;
          if (rdx * rdx + rdy * rdy <= roarTowerRSq) {
            damageDefenseTower(state, 'red', eff.ownerId, eff.id, 35, 1.0);
          }
        }
        for (let bi = 0; bi < state.bombs.length; bi++) {
          const b = state.bombs[bi];
          if (!b.isFlying && !b.isHeld && !b.isSproutMine) {
            const dx = b.x - eff.x;
            const dy = b.y - eff.y;
            if (dx * dx + dy * dy < effRadSq) {
              b.isMoving = true;
              b.moveDirection = directionFromVector(dx, dy);
              b.moveSpeed = 8.5;
            }
          }
        }
      } else if (eff.type === 'borealis_frost') {
        const ndx = eff.dx ?? 0;
        const ndy = eff.dy ?? 1;
        for (let pi = 0; pi < pCount; pi++) {
          const p = players[pi];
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
              gameAudioEvents.playFrostFreeze();
            }
          }
        }
        if (defTowers) {
          const maxPerp = 0.95 + DEFENSE_TOWER_COLLIDER_RADIUS;
          for (let ti = 0; ti < 2; ti++) {
            const tw = ti === 0 ? defTowers.blue : defTowers.red;
            const dx = tw.x - eff.x;
            const dy = tw.y - eff.y;
            const proj = dx * ndx + dy * ndy;
            const perp = Math.abs(dx * -ndy + dy * ndx);
            if (proj >= -DEFENSE_TOWER_COLLIDER_RADIUS && proj <= eff.radius + DEFENSE_TOWER_COLLIDER_RADIUS && perp <= maxPerp) {
              damageDefenseTower(state, tw.team, eff.ownerId, eff.id, 25, 1.0);
            }
          }
        }
      }

      if (eff.timer >= eff.duration) {
        swapRemoveAt(state.mountEffects, i);
      }
    }
  } else if (state.mountEffects && isTimeOut) {
    for (let i = state.mountEffects.length - 1; i >= 0; i--) {
      const eff = state.mountEffects[i];
      eff.timer += deltaTime;
      if (eff.timer >= eff.duration) {
        swapRemoveAt(state.mountEffects, i);
      }
    }
  }
}
