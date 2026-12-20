/**
 * MechaBombers - Story Mode Combat, Minion & Boss Damage Resolver (Cycle-Free Leaf Module)
 */

import { gameAudioEvents } from '../events/gameAudioEvents';
import type { GameState } from '../engine/types';
import { dismountPlayer, killPlayer } from '../engine/movementSystem';
import type { PlayerStats } from '../types';
import { getStorySectorDef } from './storyData';
import { extractCarriedUpgrades, saveStoryCampaign } from './storyStorage';
import type { StoryAlertBanner, StoryCampaignSave, StoryRuntimeState } from './storyTypes';

export function pushStoryAlert(
  story: StoryRuntimeState,
  id: string,
  titlePt: string,
  titleEn: string,
  subtitlePt: string,
  subtitleEn: string,
  tone: StoryAlertBanner['tone'],
  duration = 3.8
): void {
  story.alertBanner = {
    id,
    titlePt,
    titleEn,
    subtitlePt,
    subtitleEn,
    tone,
    timer: duration,
  };
}

function registerAttackHit(
  story: StoryRuntimeState,
  targetKey: string,
  attackId?: string,
  simTime = 0
): boolean {
  if (!attackId) return true;
  const key = `${targetKey}_${attackId}`;
  if (story.hitAttackRegistry[key] !== undefined) return false;
  story.hitAttackRegistry[key] = simTime;
  return true;
}

/**
 * Handles Hero Pilot hit in Story Mode (consumes mount/heart first, then deducts 1 personal life + grants i-frames).
 * Game Over only occurs when ALL human players in the party run out of lives!
 */
export function handleStoryPlayerHit(
  state: GameState,
  player: PlayerStats,
  attackId?: string
): void {
  const story = state.story;
  if (!story || story.isShipInterior || !player.isAlive || player.isInvulnerable || player.isShieldedByAegis) {
    return;
  }
  if (story.boardedPlayerIds.includes(player.id)) return;
  if (player.vektorDashTimer && player.vektorDashTimer > 0) return;
  if (!registerAttackHit(story, `p_${player.id}`, attackId, state.simTime ?? 0)) return;

  if (player.mount) {
    dismountPlayer(player);
    player.isInvulnerable = true;
    player.invulnerableTimer = 2.0;
    gameAudioEvents.playMountDeath();
    return;
  }

  if (player.hasHeart) {
    player.hasHeart = false;
    player.isInvulnerable = true;
    player.invulnerableTimer = 2.6;
    player.heartSaved = true;
    player.heartEffectTimer = 2.6;
    gameAudioEvents.playMountHit();
    return;
  }

  const currentLives = story.playerLivesById[player.id] ?? story.playerLives;
  const nextLives = Math.max(0, currentLives - 1);
  story.playerLivesById[player.id] = nextLives;
  if (player.id === 1) {
    story.playerLives = nextLives;
  }

  if (nextLives > 0) {
    player.isInvulnerable = true;
    player.invulnerableTimer = 2.5;
    player.stunTimer = Math.max(player.stunTimer, 0.25);
    gameAudioEvents.playCharacterDamage();
    pushStoryAlert(
      story,
      `life_lost_${player.id}_${nextLives}_${Math.floor((state.simTime ?? 0) * 10)}`,
      `DANO NO MECHA P${player.id}!`,
      `P${player.id} MECHA DAMAGED!`,
      `Blindagem restante de P${player.id}: ${nextLives} ${nextLives === 1 ? 'vida' : 'vidas'}.`,
      `P${player.id} remaining armor: ${nextLives} ${nextLives === 1 ? 'life' : 'lives'}.`,
      'warning',
      2.2
    );
  } else {
    killPlayer(player);
    if (!story.deadPlayerIds.includes(player.id)) {
      story.deadPlayerIds.push(player.id);
    }
    // If fallen player carried the Prism Fragment, drop it so allies can pick it up!
    if (story.fragment.carriedByPlayerId === player.id) {
      story.fragment.carriedByPlayerId = null;
      story.fragment.collected = false;
      story.fragment.dropped = true;
      story.fragment.x = player.x;
      story.fragment.y = player.y;
    }
    const anyHumanAlive = state.players.some((p) => !p.isAi && p.isAlive);
    if (!anyHumanAlive) {
      story.phase = 'game_over';
      story.phaseTimer = 0;
      gameAudioEvents.stopMusic();
    } else {
      pushStoryAlert(
        story,
        `player_down_${player.id}_${Math.floor((state.simTime ?? 0) * 10)}`,
        `P${player.id} FORA DE COMBATE!`,
        `P${player.id} KNOCKED OUT!`,
        'Pressione START na nave para respawnar após todos retornarem.',
        'Press START on the ship to respawn once everyone returns.',
        'warning',
        3.4
      );
      // Re-check if all remaining alive unboarded humans already boarded Bomber-One
      const aliveHumans = state.players.filter((p) => !p.isAi && p.isAlive);
      if (
        aliveHumans.length > 0 &&
        aliveHumans.every((p) => story.boardedPlayerIds.includes(p.id)) &&
        story.phase !== 'boarding' &&
        story.phase !== 'takeoff'
      ) {
        story.phase = 'boarding';
        story.phaseTimer = 0.65;
      }
    }
  }
}

/**
 * Handles custom Sector Minion hit in Story Mode.
 * Any human player (P1..P4) can damage minions.
 * When the final minion falls, triggers the 5-second Boss Spawn Countdown!
 */
export function handleStoryEnemyHit(
  state: GameState,
  enemy: PlayerStats,
  attackerOwnerId?: number,
  attackId?: string
): void {
  const story = state.story;
  if (!story || story.isShipInterior || !enemy.isAlive || enemy.isInvulnerable || enemy.isShieldedByAegis) {
    return;
  }
  if (attackerOwnerId !== undefined) {
    const attacker = state.players.find((p) => p.id === attackerOwnerId);
    if (attacker && attacker.isAi) return;
  }
  if (!registerAttackHit(story, `e_${enemy.id}`, attackId, state.simTime ?? 0)) return;

  const meta = story.enemies[enemy.id];
  if (!meta) {
    killPlayer(enemy);
    return;
  }

  meta.hp = Math.max(0, meta.hp - 1);
  meta.hitFlashTimer = 0.25;

  if (meta.hp > 0) {
    enemy.isInvulnerable = true;
    enemy.invulnerableTimer = 0.85;
    gameAudioEvents.playMountHit();
    return;
  }

  killPlayer(enemy);

  let aliveMinions = 0;
  for (const key in story.enemies) {
    const eMeta = story.enemies[key];
    const entity = state.players.find((p) => p.id === eMeta.playerId);
    if (entity && entity.isAlive) {
      aliveMinions++;
    }
  }
  story.enemiesAlive = aliveMinions;

  if (aliveMinions === 0 && !story.boss.spawned && !story.boss.defeated && !story.boss.defeating) {
    const arena = story.arenaBounds;
    const referenceHuman =
      state.players.find((p) => !p.isAi && p.isAlive) || state.players[0];
    const cols = state.grid[0]?.length || 185;
    const rows = state.grid.length || 105;
    if (referenceHuman) {
      const bMinX = arena ? arena.minX + 2 : 13;
      const bMaxX = arena ? arena.maxX - 2 : cols - 5;
      const bMinY = arena ? arena.minY + 2 : 4;
      const bMaxY = arena ? arena.maxY - 2 : rows - 5;
      const candidates: Array<[number, number]> = [
        [Math.round(referenceHuman.x) + 8, Math.round(referenceHuman.y)],
        [Math.round(referenceHuman.x) - 8, Math.round(referenceHuman.y)],
        [Math.round(referenceHuman.x) + 6, Math.round(referenceHuman.y) - 5],
        [Math.round(referenceHuman.x) + 6, Math.round(referenceHuman.y) + 5],
        [Math.round(referenceHuman.x), Math.round(referenceHuman.y) - 7],
        [Math.round(referenceHuman.x), Math.round(referenceHuman.y) + 7],
        [arena ? arena.centerX : Math.round(referenceHuman.x), arena ? arena.centerY : Math.round(referenceHuman.y)],
      ];
      for (let ci = 0; ci < candidates.length; ci++) {
        const cx = Math.max(bMinX, Math.min(bMaxX, candidates[ci][0]));
        const cy = Math.max(bMinY, Math.min(bMaxY, candidates[ci][1]));
        const cell = state.grid[cy]?.[cx];
        if (cell && cell.type !== 'hard_block') {
          story.boss.x = cx;
          story.boss.y = cy;
          break;
        }
      }
    }

    story.phase = 'boss_warning';
    story.boss.countdown = 5.0;
    gameAudioEvents.playTowerCrystalOverload();
    pushStoryAlert(
      story,
      `boss_warning_${story.sectorId}`,
      'ALERTA DE RADAR: CHEFE A CAMINHO!',
      'RADAR ALERT: SECTOR BOSS INCOMING!',
      `${story.boss.namePt} cairá em 5 segundos — prepare-se!`,
      `${story.boss.nameEn} drops in 5 seconds — brace yourself!`,
      'warning',
      5.0
    );
  }
}

/**
 * Handles damage against the Sector Boss entity. Any human player can damage the Boss.
 */
export function handleStoryBossHit(
  state: GameState,
  bossPlayer: PlayerStats,
  attackerOwnerId?: number,
  attackId?: string
): void {
  const story = state.story;
  if (!story || story.isShipInterior) return;
  const boss = story.boss;
  if (
    !boss.spawned ||
    boss.defeated ||
    boss.defeating ||
    !bossPlayer.isAlive ||
    bossPlayer.isInvulnerable ||
    bossPlayer.isShieldedByAegis
  ) {
    return;
  }
  if (attackerOwnerId !== undefined) {
    const attacker = state.players.find((p) => p.id === attackerOwnerId);
    if (attacker && attacker.isAi) return;
  }
  if (!registerAttackHit(story, 'boss', attackId, state.simTime ?? 0)) return;

  boss.hp = Math.max(0, boss.hp - 1);
  boss.hitFlashTimer = 0.25;
  gameAudioEvents.playExplosion();

  if (boss.hp > 0) {
    bossPlayer.isInvulnerable = true;
    bossPlayer.invulnerableTimer = 0.65;
    gameAudioEvents.playMountHit();
    return;
  }

  // Boss HP reached 0 -> trigger dramatic collapse & fragment release!
  killPlayer(bossPlayer);
  boss.defeating = true;
  boss.defeatTimer = 0;
  boss.telegraphTimer = 0;
  boss.attackState = 'idle';
  boss.attackKind = null;
  boss.attackTimer = 0;
  boss.attackDuration = 0;
  boss.attackHitDone = true;
  boss.shockwaveProgress = 0;
  state.bombs.length = 0;
  state.flames.length = 0;
  gameAudioEvents.playTowerCrystalOverload();
  gameAudioEvents.playTowerCrystalExplosion();

  pushStoryAlert(
    story,
    `boss_shatter_${story.sectorId}`,
    `${boss.namePt.toUpperCase()} DERROTADO!`,
    `${boss.nameEn.toUpperCase()} DEFEATED!`,
    'O Chefe está soltando um Fragmento do Núcleo Prismático!',
    'The Boss is dropping a Prismatic Core Fragment!',
    'victory',
    3.5
  );
}

/**
 * Called when the Boss defeat explosion finishes: drops the collectible Prism Fragment in the arena.
 */
export function dropStoryFragmentOnBossDefeat(state: GameState): void {
  const story = state.story;
  if (!story || story.boss.defeated) return;
  story.boss.defeated = true;
  story.boss.defeating = false;
  story.phase = 'exploring';

  if (!story.fragment.dropped && !story.fragment.collected) {
    story.fragment.dropped = true;
    story.fragment.collected = false;
    story.fragment.carriedByPlayerId = null;
    story.fragment.x = story.boss.x;
    story.fragment.y = story.boss.y;
    story.fragment.pulse = 0;
  }

  gameAudioEvents.playVictoryFanfare();
  pushStoryAlert(
    story,
    `fragment_dropped_${story.sectorId}`,
    'FRAGMENTO DO NÚCLEO DERRUBADO!',
    'CORE FRAGMENT DROPPED!',
    'Um jogador deve coletar o fragmento para abrir a saída e levar à Bomber-One!',
    'A player must collect the fragment to unlock the gate and carry it to Bomber-One!',
    'victory',
    6.0
  );
}

/**
 * Called when all alive players return to Bomber-One carrying the collected Prism Fragment.
 */
export function finalizeSectorCleared(state: GameState): void {
  const story = state.story;
  if (!story || story.upgradesSyncedOnClear) return;
  if (!story.fragment.collected && !story.sectorCleared) return;
  story.upgradesSyncedOnClear = true;
  story.sectorCleared = true;
  story.arenaGateLocked = false;
  story.boss.defeated = true;
  story.boss.defeating = false;

  const sec = getStorySectorDef(story.sectorId);
  pushStoryAlert(
    story,
    `cleared_${story.sectorId}`,
    'FRAGMENTO ENTREGUE À BOMBER-ONE!',
    'FRAGMENT DELIVERED TO BOMBER-ONE!',
    `${sec.namePt} libertado e salvo!`,
    `${sec.nameEn} liberated and saved!`,
    'victory',
    5.0
  );

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem('mechabombers_story_campaign_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoryCampaignSave> & { totalTowersDestroyed?: number };
        const cleared = Array.isArray(parsed.clearedSectors) ? parsed.clearedSectors : [];
        if (!cleared.includes(story.sectorId)) {
          cleared.push(story.sectorId);
        }
        const humans = state.players.filter((p) => !p.isAi);
        const upgradesByPlayer: Record<number, ReturnType<typeof extractCarriedUpgrades>> = {
          ...(parsed.upgradesByPlayer || {}),
        };
        for (const h of humans) {
          upgradesByPlayer[h.id] = extractCarriedUpgrades(h);
        }
        const p1 = humans.find((h) => h.id === 1) || humans[0];
        const partyCharacters =
          Array.isArray(parsed.partyCharacters) && parsed.partyCharacters.length > 0
            ? parsed.partyCharacters
            : humans.map((h) => h.character);
        const nextSave: StoryCampaignSave = {
          version: 1,
          pilotCharacter: partyCharacters[0] || parsed.pilotCharacter || 'vektor',
          playerCount: partyCharacters.length,
          partyCharacters,
          clearedSectors: cleared,
          currentSectorId: story.sectorId,
          totalEnemiesDefeated: (parsed.totalEnemiesDefeated || 0) + story.enemiesTotal,
          totalBossesDefeated:
            ((parsed.totalBossesDefeated ?? parsed.totalTowersDestroyed) || 0) + 1,
          upgrades: p1 ? extractCarriedUpgrades(p1) : parsed.upgrades || extractCarriedUpgrades(state.players[0]),
          upgradesByPlayer,
          deadPlayerIds: [...story.deadPlayerIds],
          campaignCompleted: cleared.length >= 10,
          updatedAt: Date.now(),
        };
        saveStoryCampaign(nextSave);
      }
    } catch {
      // Ignore storage edge cases
    }
  }
}

export function dispatchStoryDamageToEntity(
  state: GameState,
  target: PlayerStats,
  attackerOwnerId?: number,
  attackId?: string
): void {
  const story = state.story;
  if (!story || story.isShipInterior) return;

  if (!target.isAi) {
    // ZERO FRIENDLY FIRE: allied human players can NEVER damage each other in Story Mode!
    if (attackerOwnerId !== undefined) {
      const attacker = state.players.find((p) => p.id === attackerOwnerId);
      if (attacker && !attacker.isAi && attacker.id !== target.id) {
        return;
      }
    }
    handleStoryPlayerHit(state, target, attackId);
  } else if (target.id === story.boss.playerId) {
    handleStoryBossHit(state, target, attackerOwnerId, attackId);
  } else {
    handleStoryEnemyHit(state, target, attackerOwnerId, attackId);
  }
}
