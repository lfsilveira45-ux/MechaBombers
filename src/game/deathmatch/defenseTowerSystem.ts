import { GameState } from '../engine/types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import { findDmPlayerById } from './deathmatchSpatial';
import {
  DEFENSE_SHIELD_INTERVAL_SEC,
  DEFENSE_SHIELD_OPEN_DURATION_SEC,
  DefenseRuntimeState,
  TeamId,
} from './types';

export function triggerDefenseCoinToss(state: GameState): boolean {
  const coin = state.deathmatch?.defense?.coinToss;
  if (!coin || coin.phase !== 'waiting_toss') return false;
  coin.phase = 'spinning';
  coin.phaseTimer = coin.spinDuration;
  gameAudioEvents.playGloveThrow();
  return true;
}

export function damageDefenseTower(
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
  const attacker = findDmPlayerById(state.players, attackerId);
  // Towers NEVER take damage from defenders
  if (!attacker || !attacker.team || attacker.team === tower.team) return false;
  if ((tower.hitSourceTimers[attackKey] ?? 0) > 0) return false;

  tower.hitSourceTimers[attackKey] = cooldownSec;
  tower.hp = Math.max(0, tower.hp - damage);
  tower.lastHitFlashTimer = 0.25;
  gameAudioEvents.playMountHit();

  if (tower.hp <= 0) {
    const winner: TeamId = tower.team === 'blue' ? 'red' : 'blue';
    dm.winnerTeam = winner;
    defense.destroyedTowerTeam = tower.team;
    defense.destructionElapsed = 0;
    defense.winnerAnnounced = false;
    state.roundState = 'match_over';
    state.roundStateTimer = 4.35;
    gameAudioEvents.stopMusic();
    gameAudioEvents.playTowerCrystalOverload();
  }
  return true;
}

/**
 * Advances pre-match Defense coin-toss phase if not yet completed.
 * Returns true if the pre-match coin-toss is still blocking active play.
 */
export function stepDefenseCoinToss(
  state: GameState,
  defense: DefenseRuntimeState | undefined,
  deltaTime: number
): boolean {
  if (!defense || defense.coinToss.phase === 'done') return false;
  const coin = defense.coinToss;
  if (coin.phase === 'assigning_faces') {
    coin.phaseTimer -= deltaTime;
    if (coin.phaseTimer <= 0) {
      coin.phase = 'waiting_toss';
      coin.phaseTimer = 0;
      gameAudioEvents.playMenuSelect();
    }
    return true;
  }
  if (coin.phase === 'waiting_toss') {
    return true;
  }
  if (coin.phase === 'spinning') {
    coin.phaseTimer -= deltaTime;
    if (coin.phaseTimer <= 0) {
      coin.phase = 'result';
      coin.phaseTimer = coin.resultDuration;
      gameAudioEvents.playMountPickup();
    }
    return true;
  }
  if (coin.phase === 'result') {
    coin.phaseTimer -= deltaTime;
    if (coin.phaseTimer <= 0) {
      coin.phase = 'done';
      coin.phaseTimer = 0;
      state.roundState = 'active';
      state.roundStateTimer = 0;
      gameAudioEvents.playWhistleStart();
    }
    return true;
  }
  return false;
}

/**
 * Advances shield cycles and tower hit cooldowns during active Defense matches.
 */
export function stepDefenseTowers(defense: DefenseRuntimeState, deltaTime: number): void {
  for (let ti = 0; ti < 2; ti++) {
    const tw = ti === 0 ? defense.towers.blue : defense.towers.red;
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
    defense.openWindowRemaining -= deltaTime;
    if (defense.openWindowRemaining <= 0) {
      defense.towers[defense.activeOpenTeam].shieldOpen = false;
      defense.activeOpenTeam = null;
      defense.openWindowRemaining = 0;
      defense.nextCycleRemaining = DEFENSE_SHIELD_INTERVAL_SEC;
      gameAudioEvents.playBombBounce();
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
      gameAudioEvents.playSpawnWarning('egg');
    }
  }
}

/**
 * Advances post-match tower crystal destruction timeline and triggers audio explosion + victory fanfare cleanly from simulation.
 */
export function stepDefenseDestruction(defense: DefenseRuntimeState | undefined, deltaTime: number): void {
  if (!defense?.destroyedTowerTeam) return;
  const prevElapsed = defense.destructionElapsed;
  defense.destructionElapsed += deltaTime;
  if (prevElapsed < 1.1 && defense.destructionElapsed >= 1.1) {
    gameAudioEvents.playTowerCrystalExplosion();
  }
  if (!defense.winnerAnnounced && defense.destructionElapsed >= 2.65) {
    defense.winnerAnnounced = true;
    gameAudioEvents.playVictoryFanfare();
  }
}
