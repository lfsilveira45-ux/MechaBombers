import { BASE_SPEED, CHARACTERS } from '../constants';
import { rebuildItemRegistry, GameState } from '../engine/types';
import { VALID_CHARACTER_IDS } from '../matchFactory';
import { CharacterId, GameSettings, GridCell, PlayerStats } from '../types';
import {
  getDeathmatchArenaDefinition,
  getDeathmatchDimensions,
} from './arenaRegistry';
import {
  DEFENSE_SHIELD_INTERVAL_SEC,
  DEFENSE_TOWER_COLLIDER_RADIUS,
  DEFENSE_TOWER_MAX_HP,
  DeathmatchParticipantConfig,
  DeathmatchPlayerStats,
  DeathmatchRuntimeState,
  DeathmatchSettings,
  DefenseCoinFace,
  DefenseRuntimeState,
  TeamId,
} from './types';
import {
  clampDeathmatchDuration,
  clampDropsPerRain,
  computeItemRainInterval,
  getConnectivityLimits,
} from './validation';

export function resolveDeathmatchParticipants(
  participants: readonly DeathmatchParticipantConfig[],
  maxTotal: number
): DeathmatchParticipantConfig[] {
  const capped = participants.slice(0, maxTotal);
  const explicitlyChosen = new Set<CharacterId>(
    capped
      .filter((p) => !p.isRandom && VALID_CHARACTER_IDS.includes(p.character))
      .map((p) => p.character)
  );
  let pool = VALID_CHARACTER_IDS.filter((c) => !explicitlyChosen.has(c));
  if (pool.length === 0) pool = [...VALID_CHARACTER_IDS];

  return capped.map((p) => {
    let char = p.character;
    if (p.isRandom) {
      const idx = Math.floor(Math.random() * pool.length);
      char = pool.splice(idx, 1)[0] || 'vektor';
      if (pool.length === 0) pool = [...VALID_CHARACTER_IDS];
    } else if (!VALID_CHARACTER_IDS.includes(char)) {
      char = 'vektor';
    }
    return {
      ...p,
      character: char,
    };
  });
}

function createOpenDeathmatchGrid(cols: number, rows: number): GridCell[][] {
  const grid: GridCell[][] = [];
  for (let y = 0; y < rows; y++) {
    const row: GridCell[] = [];
    for (let x = 0; x < cols; x++) {
      row.push({
        x,
        y,
        type: 'empty',
        item: null,
      });
    }
    grid.push(row);
  }
  return grid;
}

function computeDefenseTowerCoords(cols: number, rows: number): Record<TeamId, { x: number; y: number }> {
  const centerY = Math.floor(rows / 2);
  return {
    blue: { x: 2.5, y: centerY },
    red: { x: cols - 3.5, y: centerY },
  };
}

function createInitialDefenseState(cols: number, rows: number): DefenseRuntimeState {
  const coords = computeDefenseTowerCoords(cols, rows);
  const blueFace: DefenseCoinFace = Math.random() < 0.5 ? 'mechabombers' : 'vektor';
  const redFace: DefenseCoinFace = blueFace === 'mechabombers' ? 'vektor' : 'mechabombers';
  const winningFace: DefenseCoinFace = Math.random() < 0.5 ? 'mechabombers' : 'vektor';
  const winnerTeam: TeamId = blueFace === winningFace ? 'blue' : 'red';

  return {
    towers: {
      blue: {
        team: 'blue',
        x: coords.blue.x,
        y: coords.blue.y,
        hp: DEFENSE_TOWER_MAX_HP,
        maxHp: DEFENSE_TOWER_MAX_HP,
        shieldOpen: false,
        lastHitFlashTimer: 0,
        hitSourceTimers: {},
      },
      red: {
        team: 'red',
        x: coords.red.x,
        y: coords.red.y,
        hp: DEFENSE_TOWER_MAX_HP,
        maxHp: DEFENSE_TOWER_MAX_HP,
        shieldOpen: false,
        lastHitFlashTimer: 0,
        hitSourceTimers: {},
      },
    },
    coinToss: {
      phase: 'assigning_faces',
      faceAssignment: {
        blue: blueFace,
        red: redFace,
      },
      winningFace,
      winnerTeam,
      phaseTimer: 2.2,
      assignDuration: 2.2,
      spinDuration: 2.4,
      resultDuration: 2.0,
    },
    firstOpeningTeam: winnerTeam,
    nextOpeningTeam: winnerTeam,
    activeOpenTeam: null,
    openWindowRemaining: 0,
    nextCycleRemaining: DEFENSE_SHIELD_INTERVAL_SEC,
    cycleCount: 0,
    destroyedTowerTeam: null,
    destructionElapsed: 0,
    winnerAnnounced: false,
  };
}

function computeInitialTeamSpawns(
  team: TeamId,
  teamIndex: number,
  teamCount: number,
  cols: number,
  rows: number,
  zone: { minX: number; maxX: number; minY: number; maxY: number },
  towerCoord?: { x: number; y: number }
): { x: number; y: number; dir: 'left' | 'right' } {
  if (towerCoord) {
    const centeredOffset = teamIndex - (teamCount - 1) * 0.5;
    const laneStep = teamCount > 3 ? 1.05 : 1.3;
    const y = Math.max(1.25, Math.min(rows - 2.25, towerCoord.y + centeredOffset * laneStep));
    const depthStep = Math.floor(teamIndex / 3) * 0.75;
    const xBase =
      team === 'blue'
        ? Math.min(cols * 0.42, towerCoord.x + 1.65 + depthStep)
        : Math.max(cols * 0.58, towerCoord.x - 1.65 - depthStep);
    return {
      x: Math.round(xBase * 100) / 100,
      y: Math.round(y * 100) / 100,
      dir: team === 'blue' ? 'right' : 'left',
    };
  }

  const spanY = Math.max(2, zone.maxY - zone.minY);
  const fracY = (teamIndex + 1) / (teamCount + 1);
  const y = Math.max(1.25, Math.min(rows - 2.25, zone.minY + spanY * fracY));

  const depthCol = teamIndex % 2;
  const xBase =
    team === 'blue'
      ? Math.max(1.25, Math.min(cols * 0.3, 1.75 + depthCol * 2.25))
      : Math.min(cols - 2.25, Math.max(cols * 0.7, cols - 2.75 - depthCol * 2.25));

  return {
    x: Math.round(xBase * 100) / 100,
    y: Math.round(y * 100) / 100,
    dir: team === 'blue' ? 'right' : 'left',
  };
}

export function createDeathmatchMatchState(
  dmSettings: DeathmatchSettings,
  baseSettings: GameSettings,
  initialRoundTimer = 0.8
): GameState {
  const modeVariant = dmSettings.modeVariant === 'defense' ? 'defense' : 'deathmatch';
  const arenaDef = getDeathmatchArenaDefinition(dmSettings.arenaId);
  const { cols, rows } = getDeathmatchDimensions(dmSettings.sizePreset);
  const durationSec = clampDeathmatchDuration(dmSettings.durationSec);
  const { maxTotal } = getConnectivityLimits(dmSettings.connectivity);

  const defenseState = modeVariant === 'defense' ? createInitialDefenseState(cols, rows) : undefined;

  const resolved = resolveDeathmatchParticipants(dmSettings.participants, maxTotal);
  const blueMembers = resolved.filter((p) => p.team === 'blue');
  const redMembers = resolved.filter((p) => p.team === 'red');

  const grid = createOpenDeathmatchGrid(cols, rows);
  const players: PlayerStats[] = [];
  const playerStats: Record<number, DeathmatchPlayerStats> = {};

  let blueCursor = 0;
  let redCursor = 0;

  for (let i = 0; i < resolved.length; i++) {
    const cfg = resolved[i];
    const isBlue = cfg.team === 'blue';
    const teamIdx = isBlue ? blueCursor++ : redCursor++;
    const teamTotal = isBlue ? Math.max(1, blueMembers.length) : Math.max(1, redMembers.length);
    const zone = arenaDef.getTeamSpawnZone(cfg.team, cols, rows);
    const spawn = computeInitialTeamSpawns(
      cfg.team,
      teamIdx,
      teamTotal,
      cols,
      rows,
      zone,
      defenseState?.towers[cfg.team]
    );
    const charDef = CHARACTERS[cfg.character];

    const player: PlayerStats = {
      id: cfg.id,
      character: cfg.character,
      name:
        cfg.name ||
        (cfg.isAi
          ? `CPU ${cfg.id} (${charDef.name.split(' ')[0]})`
          : `P${cfg.id} (${charDef.name.split(' ')[0]})`),
      team: cfg.team,
      isAi: cfg.isAi,
      aiDifficulty: cfg.aiDifficulty,
      inputDevice: cfg.isAi ? 'cpu' : cfg.inputDevice,
      color: isBlue ? '#2563eb' : '#dc2626',
      accentColor: isBlue ? '#38bdf8' : '#f87171',
      x: spawn.x,
      y: spawn.y,
      direction: spawn.dir,
      isMoving: false,
      spawnX: spawn.x,
      spawnY: spawn.y,
      spawnDir: spawn.dir,
      spawnProtectionTimer: 0,
      respawnTimer: 0,
      maxBombs: 1,
      activeBombs: 0,
      fireRadius: 1,
      speed: BASE_SPEED,
      hasKick: false,
      hasThrow: false,
      hasPunch: false,
      hasHeart: false,
      hasRemote: false,
      hasPierce: false,
      hasRubber: false,
      heldBomb: null,
      heldPlayerId: null,
      isHeldByGlove: null,
      isHoldingBombButton: false,
      stunTimer: 0,
      heartSaved: false,
      heartEffectTimer: 0,
      curseEffect: 'none',
      curseTimer: 0,
      diarrheaTimer: 0,
      curseTransferCooldown: 0,
      mount: null,
      mountCooldown: 0,
      mountMaxCooldown: 30,
      isElevatedOnBlock: false,
      isInvulnerable: false,
      invulnerableTimer: 0,
      isAlive: true,
      deathTimer: 0,
      wins: 0,
      abilityCooldown: 0,
      punchAnimationTimer: 0,
      punchedFlight: null,
      specialCooldown:
        cfg.character === 'hopper'
          ? 20.0
          : cfg.character === 'clamp'
          ? cfg.isAi
            ? 12.0
            : 0.0
          : cfg.character === 'vektor' || cfg.character === 'nova' || cfg.character === 'echo'
          ? 45.0
          : 30.0,
      specialMaxCooldown:
        cfg.character === 'hopper'
          ? 20.0
          : cfg.character === 'clamp'
          ? cfg.isAi
            ? 12.0
            : 0.0
          : cfg.character === 'vektor' || cfg.character === 'nova' || cfg.character === 'echo'
          ? 45.0
          : 30.0,
      specialActiveTimer: 0,
      specialPrepared: false,
      specialAbilityName: charDef.abilityNamePt,
      hasTurboSpeed: false,
      isShieldedByAegis: false,
      echoCadenceActive: false,
      lastBombPlacedTime: -10,
      novaBuffActive: false,
      botBurstFirstBombId: null,
      botBombCooldown: 2.0 + Math.random() * 1.2,
    };

    players.push(player);
    playerStats[player.id] = {
      playerId: player.id,
      team: cfg.team,
      kills: 0,
      deaths: 0,
      friendlyFireKills: 0,
      selfKills: 0,
      respawnTimer: 0,
      spawnProtectionTimer: 0,
      lastKillerId: null,
      lastDamageSource: null,
    };
  }

  const itemRainInterval = computeItemRainInterval(durationSec, dmSettings.itemRain);
  const eggInterval = Math.max(8, Math.min(240, dmSettings.mountEggs.intervalSec || 40));

  const runtimeState: DeathmatchRuntimeState = {
    modeVariant,
    arenaId: arenaDef.id,
    cols,
    rows,
    connectivity: dmSettings.connectivity,
    durationSec,
    elapsedSec: 0,
    teamScores: { blue: 0, red: 0 },
    winnerTeam: null,
    playerStats,
    killFeed: [],
    totalEventsCount: 0,
    pendingSpawns: [],
    itemRainTimer: itemRainInterval,
    itemRainInterval,
    eggSpawnTimer: eggInterval,
    eggSpawnInterval: eggInterval,
    nextFlameRenderKey: 1,
    itemRainConfig: {
      ...dmSettings.itemRain,
      dropsPerRain: clampDropsPerRain(dmSettings.itemRain.dropsPerRain),
      enabledItems: { ...dmSettings.itemRain.enabledItems },
    },
    mountEggConfig: {
      ...dmSettings.mountEggs,
      maxActiveEggs: Math.max(1, Math.min(6, dmSettings.mountEggs.maxActiveEggs || 2)),
      enabledMounts: { ...dmSettings.mountEggs.enabledMounts },
    },
    loseItemsOnDeath: dmSettings.loseItemsOnDeath ?? true,
    bombsDestroyItems: dmSettings.bombsDestroyItems ?? baseSettings.bombsDestroyItems ?? true,
    activeHudAlert: null,
    audioTriggers: [],
    audioSeq: 0,
    defense: defenseState,
  };

  const effectiveSettings: GameSettings = {
    ...baseSettings,
    theme: arenaDef.theme,
    arenaMode: 'clean',
    roundDuration: durationSec,
    suddenDeath: false,
    bombsDestroyItems: dmSettings.bombsDestroyItems ?? baseSettings.bombsDestroyItems ?? true,
  };

  const matchState: GameState = {
    grid,
    players,
    bombs: [],
    flames: [],
    destroyedBlocks: [],
    lavaHazards: [],
    shockHazards: [],
    laserHazards: [],
    meteorStrikes: [],
    volcanoLavaShots: [],
    volcanoEruptionTimer: 999999,
    mountProjectiles: [],
    mountEffects: [],
    timeRemaining: durationSec,
    suddenDeathActive: false,
    suddenDeathIndex: 0,
    suddenDeathTimer: 999,
    suddenDeathBannerTimer: 0,
    suddenDeathBannerShown: false,
    fallingPillars: [],
    roundState: initialRoundTimer <= 0 ? 'active' : 'starting',
    roundStateTimer: Math.max(0, initialRoundTimer),
    winnerPlayerId: null,
    settings: effectiveSettings,
    deathmatch: runtimeState,
  };

  rebuildItemRegistry(matchState);
  return matchState;
}
