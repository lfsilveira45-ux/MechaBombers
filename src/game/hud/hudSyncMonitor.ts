import type { GameState } from '../engine/types';
import { hudSnapshotStore } from './hudSnapshotStore';

interface CachedHudPlayerSlot {
  id: number;
  character: string;
  isAlive: boolean;
  wins: number;
  mount: string;
  flagsMask: number;
  heldPlayerId: number;
  isHeldByGlove: number;
  activeBombs: number;
  maxBombs: number;
  fireRadius: number;
  speedQ: number;
  curseEffect: string;
  specQ: number;
  mountQ: number;
  abilQ: number;
  respawnQ: number;
  dmKills: number;
  dmDeaths: number;
  touchFlagsMask: number;
}

/**
 * Zero-allocation HUD dirty-check reconciler synced with render ticks.
 */
export class HudSyncMonitor {
  private initialized = false;
  private lastRoundState = '';
  private lastFloorTime = -1;
  private lastWinnerId = -2;
  private lastSdBannerActive = -1;
  private lastTrackTouch = false;
  private lastActiveHumanId = -2;
  private lastPlayerCount = -1;
  private lastDmBlueScore = -1;
  private lastDmRedScore = -1;
  private lastDmTotalEvents = -1;
  private lastDmPendingCount = -1;
  private lastDmAlertId = '';
  private lastDmCoinPhase = '';
  private lastDmCoinTimerQ = -1;
  private lastDmBlueTowerHp = -1;
  private lastDmRedTowerHp = -1;
  private lastDmActiveOpenTeam = '';
  private lastDmWindowTimerSec = -1;
  private lastDmDestroyedTeam = '';
  private lastDmWinnerAnnounced = -1;
  private lastDmTimeOutActive = -1;
  private lastStoryPhase = '';
  private lastStoryIsShip = -1;
  private lastStoryCleared = -1;
  private lastStoryEnemiesAlive = -1;
  private lastStoryBossHp = -1;
  private lastStoryBossCountdownQ = -1;
  private lastStoryBossSpawned = -1;
  private lastStoryNearbyStationId = '';
  private lastStoryPlayerLives = -1;
  private lastStoryNearShip = -1;
  private lastStoryAlertId = '';
  private lastStoryInArena = -1;
  private lastStoryArenaLocked = -1;
  private lastStoryNearIdsKey = '';
  private lastStoryBoardedKey = '';
  private lastStoryLivesKey = '';
  private lastStoryFragmentKey = '';
  private lastStoryDeadKey = '';
  private lastStoryDropInKey = '';

  private readonly playerCache: CachedHudPlayerSlot[] = Array.from({ length: 12 }, () => ({
    id: -1,
    character: '',
    isAlive: false,
    wins: -1,
    mount: '',
    flagsMask: -1,
    heldPlayerId: -1,
    isHeldByGlove: -1,
    activeBombs: -1,
    maxBombs: -1,
    fireRadius: -1,
    speedQ: -1,
    curseEffect: '',
    specQ: -1,
    mountQ: -1,
    abilQ: -1,
    respawnQ: -1,
    dmKills: -1,
    dmDeaths: -1,
    touchFlagsMask: -1,
  }));

  public reset(): void {
    this.initialized = false;
  }

  public syncIfDirty(
    state: GameState,
    trackTouchButtons: boolean,
    isOnlineMatch: boolean,
    isLocalPlayer: (id: number) => boolean
  ): boolean {
    let activeHumanId = -1;
    if (trackTouchButtons) {
      for (let pi = 0; pi < state.players.length; pi++) {
        const candidate = state.players[pi];
        if (!candidate.isAi && (!isOnlineMatch || isLocalPlayer(candidate.id))) {
          activeHumanId = candidate.id;
          break;
        }
      }
      if (activeHumanId === -1 && state.players.length > 0) {
        activeHumanId = state.players[0].id;
      }
    }

    const floorTime = Math.floor(state.timeRemaining);
    const winnerId = state.winnerPlayerId ?? -1;
    const sdBannerActive =
      state.suddenDeathBannerTimer && state.suddenDeathBannerTimer > 0 ? 1 : 0;
    const dm = state.deathmatch;
    const dmBlueScore = dm ? dm.teamScores.blue : -1;
    const dmRedScore = dm ? dm.teamScores.red : -1;
    const dmTotalEvents = dm ? dm.totalEventsCount : -1;
    const dmPendingCount = dm ? dm.pendingSpawns.length : -1;
    const dmAlertId =
      dm?.activeHudAlert && dm.activeHudAlert.timer > 0 ? dm.activeHudAlert.id : '';
    const def = dm?.defense;
    const dmCoinPhase = def ? def.coinToss.phase : '';
    const dmCoinTimerQ = def ? Math.ceil(def.coinToss.phaseTimer * 30) : -1;
    const dmBlueTowerHp = def ? Math.ceil(def.towers.blue.hp) : -1;
    const dmRedTowerHp = def ? Math.ceil(def.towers.red.hp) : -1;
    const dmActiveOpenTeam = def?.activeOpenTeam || '';
    const dmWindowTimerSec = def
      ? Math.ceil(def.activeOpenTeam ? def.openWindowRemaining : def.nextCycleRemaining)
      : -1;
    const dmDestroyedTeam = def?.destroyedTowerTeam || '';
    const dmWinnerAnnounced = def?.winnerAnnounced ? 1 : 0;
    const dmTimeOutActive = dm?.timeOutActive ? 1 : 0;
    const st = state.story;
    const storyPhase = st ? st.phase : '';
    const storyIsShip = st ? (st.isShipInterior ? 1 : 0) : -1;
    const storyCleared = st ? (st.sectorCleared ? 1 : 0) : -1;
    const storyEnemiesAlive = st ? st.enemiesAlive : -1;
    const storyBossHp = st ? Math.ceil(st.boss.hp) : -1;
    const storyBossCountdownQ = st ? Math.ceil(st.boss.countdown * 5) : -1;
    const storyBossSpawned = st ? (st.boss.spawned ? 1 : 0) : -1;
    const storyNearbyStationId = st?.nearbyStationId || '';
    const storyPlayerLives = st ? st.playerLives : -1;
    const storyNearShip = st ? (st.playerNearShip ? 1 : 0) : -1;
    const storyAlertId = st?.alertBanner && st.alertBanner.timer > 0 ? st.alertBanner.id : '';
    const storyInArena = st ? (st.playerInArena ? 1 : 0) : -1;
    const storyArenaLocked = st ? (st.arenaGateLocked ? 1 : 0) : -1;
    const storyNearIdsKey = st ? st.nearShipPlayerIds.join(',') : '';
    const storyBoardedKey = st ? st.boardedPlayerIds.join(',') : '';
    const storyLivesKey = st
      ? Object.keys(st.playerLivesById)
          .sort()
          .map((k) => `${k}:${st.playerLivesById[Number(k)]}`)
          .join(',')
      : '';
    const storyFragmentKey = st
      ? `${st.fragment.dropped ? 1 : 0}:${st.fragment.collected ? 1 : 0}:${st.fragment.carriedByPlayerId ?? -1}`
      : '';
    const storyDeadKey = st ? st.deadPlayerIds.join(',') : '';
    const storyDropInKey = st?.pendingDropIn
      ? `${st.pendingDropIn.device}:${st.pendingDropIn.selectedIndex}`
      : '';

    let hudDirty =
      !this.initialized ||
      this.lastRoundState !== state.roundState ||
      this.lastFloorTime !== floorTime ||
      this.lastWinnerId !== winnerId ||
      this.lastSdBannerActive !== sdBannerActive ||
      this.lastTrackTouch !== trackTouchButtons ||
      this.lastActiveHumanId !== activeHumanId ||
      this.lastPlayerCount !== state.players.length ||
      this.lastDmBlueScore !== dmBlueScore ||
      this.lastDmRedScore !== dmRedScore ||
      this.lastDmTotalEvents !== dmTotalEvents ||
      this.lastDmPendingCount !== dmPendingCount ||
      this.lastDmAlertId !== dmAlertId ||
      this.lastDmCoinPhase !== dmCoinPhase ||
      this.lastDmCoinTimerQ !== dmCoinTimerQ ||
      this.lastDmBlueTowerHp !== dmBlueTowerHp ||
      this.lastDmRedTowerHp !== dmRedTowerHp ||
      this.lastDmActiveOpenTeam !== dmActiveOpenTeam ||
      this.lastDmWindowTimerSec !== dmWindowTimerSec ||
      this.lastDmDestroyedTeam !== dmDestroyedTeam ||
      this.lastDmWinnerAnnounced !== dmWinnerAnnounced ||
      this.lastDmTimeOutActive !== dmTimeOutActive ||
      this.lastStoryPhase !== storyPhase ||
      this.lastStoryIsShip !== storyIsShip ||
      this.lastStoryCleared !== storyCleared ||
      this.lastStoryEnemiesAlive !== storyEnemiesAlive ||
      this.lastStoryBossHp !== storyBossHp ||
      this.lastStoryBossCountdownQ !== storyBossCountdownQ ||
      this.lastStoryBossSpawned !== storyBossSpawned ||
      this.lastStoryNearbyStationId !== storyNearbyStationId ||
      this.lastStoryPlayerLives !== storyPlayerLives ||
      this.lastStoryNearShip !== storyNearShip ||
      this.lastStoryAlertId !== storyAlertId ||
      this.lastStoryInArena !== storyInArena ||
      this.lastStoryArenaLocked !== storyArenaLocked ||
      this.lastStoryNearIdsKey !== storyNearIdsKey ||
      this.lastStoryBoardedKey !== storyBoardedKey ||
      this.lastStoryLivesKey !== storyLivesKey ||
      this.lastStoryFragmentKey !== storyFragmentKey ||
      this.lastStoryDeadKey !== storyDeadKey ||
      this.lastStoryDropInKey !== storyDropInKey;

    const count = Math.min(state.players.length, this.playerCache.length);
    for (let pi = 0; pi < count; pi++) {
      const pl = state.players[pi];
      const slot = this.playerCache[pi];
      const mountStr = pl.mount || '';
      const flagsMask =
        (pl.hasHeart ? 1 : 0) |
        (pl.hasThrow ? 2 : 0) |
        (pl.hasPunch ? 4 : 0) |
        (pl.hasKick ? 8 : 0) |
        (pl.hasPierce ? 16 : 0) |
        (pl.hasRubber ? 32 : 0) |
        (pl.hasRemote ? 64 : 0) |
        (pl.heldBomb ? 128 : 0) |
        (pl.specialPrepared ? 256 : 0) |
        (pl.isShieldedByAegis ? 512 : 0) |
        (pl.isTrainingDummy ? 1024 : 0);
      const heldId = pl.heldPlayerId ?? 0;
      const heldByGlove = pl.isHeldByGlove ?? 0;
      const speedQ = Math.round(pl.speed * 100);
      const respawnQ = pl.isAlive ? 0 : Math.ceil((pl.respawnTimer || 0) * 10);
      const dmStats = dm?.playerStats[pl.id];
      const dmKills = dmStats ? dmStats.kills : 0;
      const dmDeaths = dmStats ? dmStats.deaths : 0;

      let specQ = 0;
      let mountQ = 0;
      let abilQ = 0;
      let touchFlagsMask = 0;
      if (trackTouchButtons && pl.id === activeHumanId) {
        specQ = Math.ceil((pl.specialCooldown || 0) * 4);
        mountQ = Math.ceil((pl.mountCooldown || 0) * 4);
        abilQ = Math.ceil((pl.abilityCooldown || 0) * 10);
        touchFlagsMask =
          (pl.isElevatedOnBlock ? 1 : 0) |
          (pl.clampHeldTarget ? 2 : 0) |
          (pl.stunTimer > 0 ? 4 : 0) |
          (pl.mountAbilityAnimationTimer && pl.mountAbilityAnimationTimer > 0 ? 8 : 0);
      }

      if (
        !this.initialized ||
        slot.id !== pl.id ||
        slot.character !== pl.character ||
        slot.isAlive !== pl.isAlive ||
        slot.wins !== pl.wins ||
        slot.mount !== mountStr ||
        slot.flagsMask !== flagsMask ||
        slot.heldPlayerId !== heldId ||
        slot.isHeldByGlove !== heldByGlove ||
        slot.activeBombs !== pl.activeBombs ||
        slot.maxBombs !== pl.maxBombs ||
        slot.fireRadius !== pl.fireRadius ||
        slot.speedQ !== speedQ ||
        slot.curseEffect !== pl.curseEffect ||
        slot.specQ !== specQ ||
        slot.mountQ !== mountQ ||
        slot.abilQ !== abilQ ||
        slot.respawnQ !== respawnQ ||
        slot.dmKills !== dmKills ||
        slot.dmDeaths !== dmDeaths ||
        slot.touchFlagsMask !== touchFlagsMask
      ) {
        hudDirty = true;
        slot.id = pl.id;
        slot.character = pl.character;
        slot.isAlive = pl.isAlive;
        slot.wins = pl.wins;
        slot.mount = mountStr;
        slot.flagsMask = flagsMask;
        slot.heldPlayerId = heldId;
        slot.isHeldByGlove = heldByGlove;
        slot.activeBombs = pl.activeBombs;
        slot.maxBombs = pl.maxBombs;
        slot.fireRadius = pl.fireRadius;
        slot.speedQ = speedQ;
        slot.curseEffect = pl.curseEffect;
        slot.specQ = specQ;
        slot.mountQ = mountQ;
        slot.abilQ = abilQ;
        slot.respawnQ = respawnQ;
        slot.dmKills = dmKills;
        slot.dmDeaths = dmDeaths;
        slot.touchFlagsMask = touchFlagsMask;
      }
    }

    if (!hudDirty) return false;

    this.initialized = true;
    this.lastRoundState = state.roundState;
    this.lastFloorTime = floorTime;
    this.lastWinnerId = winnerId;
    this.lastSdBannerActive = sdBannerActive;
    this.lastTrackTouch = trackTouchButtons;
    this.lastActiveHumanId = activeHumanId;
    this.lastPlayerCount = state.players.length;
    this.lastDmBlueScore = dmBlueScore;
    this.lastDmRedScore = dmRedScore;
    this.lastDmTotalEvents = dmTotalEvents;
    this.lastDmPendingCount = dmPendingCount;
    this.lastDmAlertId = dmAlertId;
    this.lastDmCoinPhase = dmCoinPhase;
    this.lastDmCoinTimerQ = dmCoinTimerQ;
    this.lastDmBlueTowerHp = dmBlueTowerHp;
    this.lastDmRedTowerHp = dmRedTowerHp;
    this.lastDmActiveOpenTeam = dmActiveOpenTeam;
    this.lastDmWindowTimerSec = dmWindowTimerSec;
    this.lastDmDestroyedTeam = dmDestroyedTeam;
    this.lastDmWinnerAnnounced = dmWinnerAnnounced;
    this.lastDmTimeOutActive = dmTimeOutActive;
    this.lastStoryPhase = storyPhase;
    this.lastStoryIsShip = storyIsShip;
    this.lastStoryCleared = storyCleared;
    this.lastStoryEnemiesAlive = storyEnemiesAlive;
    this.lastStoryBossHp = storyBossHp;
    this.lastStoryBossCountdownQ = storyBossCountdownQ;
    this.lastStoryBossSpawned = storyBossSpawned;
    this.lastStoryNearbyStationId = storyNearbyStationId;
    this.lastStoryPlayerLives = storyPlayerLives;
    this.lastStoryNearShip = storyNearShip;
    this.lastStoryAlertId = storyAlertId;
    this.lastStoryInArena = storyInArena;
    this.lastStoryArenaLocked = storyArenaLocked;
    this.lastStoryNearIdsKey = storyNearIdsKey;
    this.lastStoryBoardedKey = storyBoardedKey;
    this.lastStoryLivesKey = storyLivesKey;
    this.lastStoryFragmentKey = storyFragmentKey;
    this.lastStoryDeadKey = storyDeadKey;
    this.lastStoryDropInKey = storyDropInKey;

    hudSnapshotStore.publishHudSnapshot({ ...state });
    return true;
  }
}
