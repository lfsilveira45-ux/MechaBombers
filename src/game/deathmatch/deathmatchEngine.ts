import { GameState } from '../engine/types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import {
  executeDeathmatchBazookaBlast,
  executeDeathmatchBorealisFrost,
  executeDeathmatchMogumoguDrill,
  executeDeathmatchPakupakuMissile,
  executeDeathmatchSolleonRoar,
  executeDeathmatchVektorDash,
  triggerDeathmatchAegisShieldBurst,
  triggerDeathmatchMountAbility,
  triggerDeathmatchPlayerAction,
  triggerDeathmatchSpecialAbility,
} from './deathmatchAbilities';
import {
  applyDeathmatchDamage,
  detonateDeathmatchBomb,
  handleDeathmatchBombButtonAction,
  handleDeathmatchGloveButtonAction,
  resolveDeathmatchWinner,
  stepDeathmatchBombsAndHazards,
  throwDeathmatchHeldTarget,
  triggerDeathmatchPunchAction,
  tryPlaceDeathmatchBomb,
} from './deathmatchCombat';
import {
  DEATHMATCH_KILL_FEED_DURATION_SEC,
  DEATHMATCH_MOUNTED_RADIUS,
  DEATHMATCH_UNMOUNTED_RADIUS,
  cancelSpawnProtection,
  chainBombsNearPoint,
  clampToArenaBounds,
  destroyDeathmatchItemsNearPoint,
  findDmPlayerById,
  getDeathmatchAngleFromDirection,
  getDeathmatchColliderRadius,
  getDeathmatchDirectionFromAngle,
  isDeathmatchSolidCollider,
  isRespawnPreAppear,
  resolveDeathmatchPlayerCollisions,
  resolveDeathmatchSpotAgainstSolidPlayers,
} from './deathmatchSpatial';
import { moveDeathmatchPlayer, respawnDeathmatchPlayer, stepDeathmatchSpawns } from './deathmatchSpawns';
import {
  damageDefenseTower,
  stepDefenseCoinToss,
  stepDefenseDestruction,
  stepDefenseTowers,
  triggerDefenseCoinToss,
} from './defenseTowerSystem';
import { DEATHMATCH_RESPAWN_SECONDS, DEFENSE_TOWER_COLLIDER_RADIUS, DeathmatchRuntimeState } from './types';

export {
  DEATHMATCH_UNMOUNTED_RADIUS,
  DEATHMATCH_MOUNTED_RADIUS,
  DEATHMATCH_KILL_FEED_DURATION_SEC,
  getDeathmatchColliderRadius,
  isDeathmatchSolidCollider,
  getDeathmatchAngleFromDirection,
  getDeathmatchDirectionFromAngle,
  resolveDeathmatchPlayerCollisions,
  isRespawnPreAppear,
  cancelSpawnProtection,
  triggerDefenseCoinToss,
  moveDeathmatchPlayer,
  tryPlaceDeathmatchBomb,
  handleDeathmatchBombButtonAction,
  handleDeathmatchGloveButtonAction,
  triggerDeathmatchPunchAction,
  executeDeathmatchVektorDash,
  triggerDeathmatchSpecialAbility,
  triggerDeathmatchMountAbility,
  triggerDeathmatchPlayerAction,
  detonateDeathmatchBomb,
  applyDeathmatchDamage,
};

function pruneExpiredKillFeed(dm: DeathmatchRuntimeState): void {
  const feed = dm.killFeed;
  if (feed.length === 0) return;
  let writeIdx = 0;
  for (let i = 0; i < feed.length; i++) {
    if (dm.elapsedSec - feed[i].timestamp < DEATHMATCH_KILL_FEED_DURATION_SEC) {
      if (writeIdx !== i) {
        feed[writeIdx] = feed[i];
      }
      writeIdx++;
    }
  }
  feed.length = writeIdx;
}

export function updateDeathmatchGame(state: GameState, deltaTime: number): void {
  const dm = state.deathmatch;
  if (!dm) return;

  if (state.roundState === 'starting') {
    if (stepDefenseCoinToss(state, dm.defense, deltaTime)) {
      return;
    }

    state.roundStateTimer -= deltaTime;
    if (state.roundStateTimer <= 0) {
      state.roundState = 'active';
      gameAudioEvents.playWhistleStart();
    }
    return;
  }

  if (state.roundState === 'round_over' || state.roundState === 'match_over') {
    if (dm.timeOutActive && dm.modeVariant !== 'defense') {
      dm.timeOutMinTimer = Math.max(0, (dm.timeOutMinTimer ?? 0) - deltaTime);
      dm.timeOutMaxTimer = Math.max(0, (dm.timeOutMaxTimer ?? 0) - deltaTime);

      if (dm.killFeed.length > 0) {
        dm.elapsedSec += deltaTime;
        pruneExpiredKillFeed(dm);
      }

      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        p.isMoving = false;
        if (!p.isAlive && p.deathTimer > 0) {
          p.deathTimer = Math.max(0, p.deathTimer - deltaTime);
        }
      }

      stepDeathmatchBombsAndHazards(state, deltaTime, dm, true);
      dm.winnerTeam = resolveDeathmatchWinner(dm);

      let hasPendingBombs = false;
      for (let bi = 0; bi < state.bombs.length; bi++) {
        const b = state.bombs[bi];
        if (!b.isSproutMine || b.timer <= 0.15) {
          hasPendingBombs = true;
          break;
        }
      }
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
          gameAudioEvents.playVictoryFanfare();
        }
        state.roundStateTimer = 0;
      }
      return;
    }

    state.roundStateTimer = Math.max(0, state.roundStateTimer - deltaTime);
    stepDefenseDestruction(dm.defense, deltaTime);
    return;
  }

  // 1. Match Clock (Classic Deathmatch only; Defensive Mode ends on tower destruction)
  dm.elapsedSec += deltaTime;
  pruneExpiredKillFeed(dm);

  const defense = dm.defense;
  if (defense) {
    stepDefenseTowers(defense, deltaTime);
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

      dm.winnerTeam = resolveDeathmatchWinner(dm);
      gameAudioEvents.stopMusic();
      gameAudioEvents.playWhistleStart();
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

    if (p.heldPlayerId != null) {
      p.heldPlayerTimer = (p.heldPlayerTimer || 0) - deltaTime;
      const held = findDmPlayerById(state.players, p.heldPlayerId);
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
        gameAudioEvents.playHopperLand();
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
        const shadowRadSq = 1.35 * 1.35;
        for (let pi = 0; pi < state.players.length; pi++) {
          const other = state.players[pi];
          if (other.id !== p.id && other.isAlive) {
            const odx = other.x - originX;
            const ody = other.y - originY;
            if (odx * odx + ody * ody <= shadowRadSq) {
              applyDeathmatchDamage(state, other, p.id, 'mount_shadow', true);
            }
          }
        }
        if (defense) {
          const shadowKey = `umbra_${p.id}_${Math.floor(dm.elapsedSec * 10)}`;
          const towerR = DEFENSE_TOWER_COLLIDER_RADIUS + 1.35;
          const towerRSq = towerR * towerR;
          const bdx = defense.towers.blue.x - originX;
          const bdy = defense.towers.blue.y - originY;
          if (bdx * bdx + bdy * bdy <= towerRSq) {
            damageDefenseTower(state, 'blue', p.id, shadowKey, 45, 0.9);
          }
          const rdx = defense.towers.red.x - originX;
          const rdy = defense.towers.red.y - originY;
          if (rdx * rdx + rdy * rdy <= towerRSq) {
            damageDefenseTower(state, 'red', p.id, shadowKey, 45, 0.9);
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

  // 8-10. Item Rain, Mount Eggs & Pre-Warning Spawns
  stepDeathmatchSpawns(state, dm, deltaTime);
}
