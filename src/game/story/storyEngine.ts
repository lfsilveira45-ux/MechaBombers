/**
 * MechaBombers - Story Mode Engine, Explorable Ship Interior & Boss Campaign Lifecycle
 */

import { gameAudioEvents } from '../events/gameAudioEvents';
import { initializePlayers } from '../logic';
import { rebuildItemRegistry, type GameState } from '../engine/types';
import { updateGame } from '../engine/simulationLoop';
import { VALID_CHARACTER_IDS } from '../matchFactory';
import {
  DEATHMATCH_RESPAWN_ANIM_SECONDS,
  DEATHMATCH_RESPAWN_LEAD_IN_SECONDS,
  DEATHMATCH_SPAWN_SHIELD_SECONDS,
} from '../deathmatch/types';
import type { CharacterId, GameSettings, InputDevice, PlayerStats } from '../types';
import { BOMBER_ONE_CREW, STORY_SECTORS, getStorySectorDef } from './storyData';
import {
  applyCarriedUpgrades,
  createDefaultStoryUpgrades,
  extractCarriedUpgrades,
  saveStoryCampaign,
} from './storyStorage';
import {
  STORY_MAX_PLAYERS,
  type StoryCampaignSave,
  type StoryEnemyMeta,
  type StoryRuntimeState,
  type StorySectorId,
  type StoryShipStationId,
} from './storyTypes';
import {
  STORY_ARENA_BOUNDS,
  STORY_BOSS_POS,
  STORY_BOT_PORTALS,
  STORY_ENEMY_SPAWNS,
  STORY_GRID_COLS,
  STORY_GRID_ROWS,
  STORY_INTERIOR_CENTER,
  STORY_INTERIOR_COLS,
  STORY_INTERIOR_ROWS,
  STORY_INTERIOR_SPAWN,
  STORY_INTERIOR_STATIONS,
  STORY_SHIP_HULL_TILES,
  STORY_SHIP_POS,
  STORY_STATION_SHIP_HULL_TILES,
  STORY_STATION_SHIP_POS,
  generateStorySectorGrid,
  generateStoryShipInteriorGrid,
} from './storyWorldGenerator';
import {
  STORY_BOARDING_DURATION,
  STORY_LANDING_DURATION,
  STORY_TAKEOFF_DURATION,
  LANDING_RAMP_OPEN_T,
  LANDING_TOUCHDOWN_T,
} from '../../graphics/story/storyShipChoreography';
import {
  dropStoryFragmentOnBossDefeat,
  finalizeSectorCleared,
  handleStoryBossHit,
  handleStoryEnemyHit,
  handleStoryPlayerHit,
  pushStoryAlert,
} from './storyCombatResolver';
import {
  createSectorPuzzleBlueprint,
  getSecretRoomLayout,
  stampPuzzleSecretRewards,
  updateStoryPuzzlesAndSecrets,
} from './storyPuzzles';
import { computeStoryDecorPlan } from './storyDecorLayout';

export { handleStoryBossHit, handleStoryEnemyHit, handleStoryPlayerHit };

const STORY_PLAYER_MAX_LIVES = 3;
const STORY_BOSS_ENTITY_ID = 100;
const STORY_ENEMY_BASE_ID = 10;

const DEFAULT_LOCAL_DEVICES: ReadonlyArray<InputDevice> = [
  'keyboard_1',
  'keyboard_2',
  'gamepad_0',
  'gamepad_1',
  'gamepad_2',
  'gamepad_3',
];

const INTERIOR_SPAWN_OFFSETS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
];

const PLANET_SPAWN_OFFSETS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
];

function resolvePartyCharacters(save: StoryCampaignSave): CharacterId[] {
  if (Array.isArray(save.partyCharacters) && save.partyCharacters.length > 0) {
    return save.partyCharacters.slice(0, STORY_MAX_PLAYERS);
  }
  return [save.pilotCharacter || 'vektor'];
}

function buildHumanParty(
  save: StoryCampaignSave,
  cols: number,
  rows: number,
  baseX: number,
  baseY: number,
  offsets: ReadonlyArray<[number, number]>,
  playerDevices?: Record<number, InputDevice>
): PlayerStats[] {
  const partyChars = resolvePartyCharacters(save);
  const deadSet = new Set(save.deadPlayerIds || []);
  const configs = partyChars.map((character, idx) => {
    const pid = idx + 1;
    const device = playerDevices?.[pid] || DEFAULT_LOCAL_DEVICES[idx] || 'gamepad_0';
    return {
      id: pid,
      character,
      isAi: false,
      aiDifficulty: 'medium' as const,
      inputDevice: device === 'cpu' ? DEFAULT_LOCAL_DEVICES[idx] : device,
    };
  });

  const humans = initializePlayers(configs, cols, rows);
  for (let i = 0; i < humans.length; i++) {
    const p = humans[i];
    const [ox, oy] = offsets[i % offsets.length];
    p.x = baseX + ox;
    p.y = baseY + oy;
    p.spawnX = baseX + ox;
    p.spawnY = baseY + oy;
    p.direction = 'right';
    p.spawnDir = 'right';
    p.team = 'blue';
    p.wins = 0;
    p.specialCooldown = 0;
    const personalUpgrades = save.upgradesByPlayer?.[p.id] || save.upgrades;
    applyCarriedUpgrades(p, personalUpgrades);
    if (deadSet.has(p.id)) {
      p.isAlive = false;
    }
  }
  return humans;
}

function applyDefenseSpawnEffect(player: PlayerStats, x: number, y: number): void {
  player.isAlive = true;
  player.deathTimer = 0;
  player.x = x;
  player.y = y;
  player.spawnX = x;
  player.spawnY = y;
  player.direction = 'down';
  player.isMoving = false;
  player.respawnAnimDuration = DEATHMATCH_RESPAWN_ANIM_SECONDS;
  player.respawnAnimTimer = DEATHMATCH_RESPAWN_ANIM_SECONDS;
  player.spawnProtectionTimer = DEATHMATCH_SPAWN_SHIELD_SECONDS + DEATHMATCH_RESPAWN_LEAD_IN_SECONDS;
  player.isInvulnerable = false;
  player.invulnerableTimer = 0;
}

/**
 * Builds the explorable 3D Bomber-One Starship Interior GameState with all party players.
 */
export function createStoryShipInteriorState(
  save: StoryCampaignSave,
  settings: GameSettings,
  playerDevices?: Record<number, InputDevice>
): GameState {
  const sectorId = save.currentSectorId || STORY_SECTORS[0].id;
  const grid = generateStoryShipInteriorGrid();

  const interiorSettings: GameSettings = {
    ...settings,
    theme: 'space_station',
    roundDuration: 0,
    roundsToWin: 1,
    suddenDeath: false,
    arenaMode: 'standard',
    bombsDestroyItems: false,
  };

  const humans = buildHumanParty(
    save,
    STORY_INTERIOR_COLS,
    STORY_INTERIOR_ROWS,
    STORY_INTERIOR_SPAWN.x,
    STORY_INTERIOR_SPAWN.y,
    INTERIOR_SPAWN_OFFSETS,
    playerDevices
  );

  const deadSet = new Set(save.deadPlayerIds || []);
  const playerLivesById: Record<number, number> = {};
  for (const h of humans) playerLivesById[h.id] = deadSet.has(h.id) ? 0 : STORY_PLAYER_MAX_LIVES;

  const sector = getStorySectorDef(sectorId);

  const storyState: StoryRuntimeState = {
    isShipInterior: true,
    sectorId: sector.id,
    sectorOrder: sector.order,
    phase: 'landing',
    phaseTimer: STORY_LANDING_DURATION,
    landingProgress: 0,
    pendingLaunchSectorId: null,
    sectorCleared: save.clearedSectors.includes(sector.id),
    arenaBounds: null,
    playerInArena: false,
    arenaGateLocked: false,
    shipHullTiles: STORY_STATION_SHIP_HULL_TILES.map((t) => ({ ...t })),
    ship: {
      x: STORY_STATION_SHIP_POS.x,
      y: STORY_STATION_SHIP_POS.y,
      rampX: STORY_STATION_SHIP_POS.rampX,
      rampY: STORY_STATION_SHIP_POS.rampY,
      altitude: 4.5,
      pitch: 0.14,
      forwardOffset: -7.5,
      thrust: 1.0,
      rampOpen: 0,
    },
    boss: {
      archetype: sector.boss.archetype,
      playerId: STORY_BOSS_ENTITY_ID,
      namePt: sector.boss.namePt,
      nameEn: sector.boss.nameEn,
      titlePt: sector.boss.titlePt,
      titleEn: sector.boss.titleEn,
      x: STORY_BOSS_POS.x,
      y: STORY_BOSS_POS.y,
      hp: sector.boss.hp,
      maxHp: sector.boss.hp,
      primaryColor: sector.boss.primaryColor,
      secondaryColor: sector.boss.secondaryColor,
      glowColor: sector.boss.glowColor,
      spawned: false,
      countdown: 0,
      hitFlashTimer: 0,
      specialTimer: sector.boss.specialInterval,
      telegraphTimer: 0,
      attackState: 'idle',
      attackKind: null,
      attackTimer: 0,
      attackDuration: 0,
      attackDirX: -1,
      attackDirY: 0,
      attackTargetX: STORY_BOSS_POS.x,
      attackTargetY: STORY_BOSS_POS.y,
      attackRadius: 3.6,
      attackInnerRadius: 0,
      attackZones: [],
      attackHitDone: false,
      shockwaveProgress: 0,
      shockwaveOriginX: STORY_BOSS_POS.x,
      shockwaveOriginY: STORY_BOSS_POS.y,
      shockwaveMaxRadius: 6.4,
      defeating: false,
      defeatTimer: 0,
      defeatDuration: 1.85,
      defeated: false,
    },
    fragment: {
      dropped: false,
      collected: false,
      carriedByPlayerId: null,
      x: 0,
      y: 0,
      pulse: 0,
    },
    botPortals: [],
    puzzle: null,
    secrets: [],
    secretsFound: 0,
    enemies: {},
    enemiesTotal: 0,
    enemiesAlive: 0,
    playerLives: playerLivesById[1] ?? STORY_PLAYER_MAX_LIVES,
    playerMaxLives: STORY_PLAYER_MAX_LIVES,
    partySize: humans.length,
    playerLivesById,
    deadPlayerIds: Array.from(deadSet),
    pendingDropIn: null,
    playerNearShip: false,
    nearShipPlayerIds: [],
    boardedPlayerIds: [],
    interiorStations: STORY_INTERIOR_STATIONS.map((s) => ({ ...s })),
    nearbyStationId: null,
    crewMembers: BOMBER_ONE_CREW.map((c) => ({ ...c })),
    alertBanner: null,
    hitAttackRegistry: {},
    upgradesSyncedOnClear: false,
  };

  const state: GameState = {
    grid,
    players: humans,
    bombs: [],
    flames: [],
    destroyedBlocks: [],
    lavaHazards: [],
    shockHazards: [],
    laserHazards: [],
    meteorStrikes: [],
    volcanoLavaShots: [],
    volcanoEruptionTimer: 9999,
    mountProjectiles: [],
    mountEffects: [],
    timeRemaining: 0,
    suddenDeathActive: false,
    suddenDeathIndex: 0,
    suddenDeathTimer: 9999,
    suddenDeathBannerTimer: 0,
    suddenDeathBannerShown: false,
    fallingPillars: [],
    roundState: 'starting',
    roundStateTimer: 0,
    winnerPlayerId: null,
    settings: interiorSettings,
    story: storyState,
  };

  rebuildItemRegistry(state);
  return state;
}

/**
 * Builds an open-world planetary GameState for landing in a Story Sector.
 */
export function createStoryMatchState(
  sectorId: StorySectorId,
  save: StoryCampaignSave,
  settings: GameSettings,
  playerDevices?: Record<number, InputDevice>
): GameState {
  const sector = getStorySectorDef(sectorId);
  const grid = generateStorySectorGrid(sector);

  const storySettings: GameSettings = {
    ...settings,
    theme: sector.theme,
    roundDuration: 0,
    roundsToWin: 1,
    suddenDeath: false,
    arenaMode: 'standard',
    bombsDestroyItems: false,
  };

  // All local human players (P1..P6) descending from the giant Bomber-One Cruiser
  const humans = buildHumanParty(
    save,
    STORY_GRID_COLS,
    STORY_GRID_ROWS,
    STORY_SHIP_POS.rampX,
    STORY_SHIP_POS.rampY,
    PLANET_SPAWN_OFFSETS,
    playerDevices
  );

  const deadSet = new Set(save.deadPlayerIds || []);
  const playerLivesById: Record<number, number> = {};
  for (const h of humans) playerLivesById[h.id] = deadSet.has(h.id) ? 0 : STORY_PLAYER_MAX_LIVES;

  // Custom non-roster Mecha Minions strictly inside the Battle Arena (IDs 10..16 so zero collision with P1..P6)
  const players: PlayerStats[] = [...humans];
  const enemiesMeta: Record<number, StoryEnemyMeta> = {};

  for (let i = 0; i < sector.enemies.length; i++) {
    const bp = sector.enemies[i];
    const spawn = STORY_ENEMY_SPAWNS[i % STORY_ENEMY_SPAWNS.length];
    const enemyId = STORY_ENEMY_BASE_ID + i;
    const bot = initializePlayers(
      [
        {
          id: enemyId,
          character: 'vektor', // Engine stats placeholder only; custom 3D mesh renders via story.enemies[enemyId]
          isAi: true,
          aiDifficulty: bp.difficulty,
          inputDevice: 'cpu',
        },
      ],
      STORY_GRID_COLS,
      STORY_GRID_ROWS
    )[0];

    bot.name = bp.namePt;
    bot.team = 'red';
    bot.x = spawn.x;
    bot.y = spawn.y;
    bot.spawnX = spawn.x;
    bot.spawnY = spawn.y;
    bot.direction = spawn.dir;
    bot.spawnDir = spawn.dir;
    bot.color = bp.primaryColor;
    bot.accentColor = bp.secondaryColor;
    bot.speed = Math.min(6.4, bot.speed + bp.speedBonus);
    bot.maxBombs = Math.max(1, bp.maxBombs);
    bot.fireRadius = Math.max(1, bp.fireRadius);
    bot.wins = 0;
    players.push(bot);

    enemiesMeta[enemyId] = {
      playerId: enemyId,
      archetype: bp.archetype,
      namePt: bp.namePt,
      nameEn: bp.nameEn,
      hp: bp.hp,
      maxHp: bp.hp,
      primaryColor: bp.primaryColor,
      secondaryColor: bp.secondaryColor,
      visorColor: bp.visorColor,
      hitFlashTimer: 0,
    };
  }

  const alreadyCleared = save.clearedSectors.includes(sector.id);
  const puzzleBp = createSectorPuzzleBlueprint(sector.id);
  const secretLayout = getSecretRoomLayout(
    puzzleBp.secret.centerX,
    puzzleBp.secret.centerY,
    STORY_GRID_COLS,
    STORY_GRID_ROWS
  );

  const storyState: StoryRuntimeState = {
    isShipInterior: false,
    sectorId: sector.id,
    sectorOrder: sector.order,
    phase: 'landing',
    phaseTimer: STORY_LANDING_DURATION,
    landingProgress: 0,
    pendingLaunchSectorId: null,
    sectorCleared: false,
    arenaBounds: { ...STORY_ARENA_BOUNDS },
    playerInArena: false,
    arenaGateLocked: false,
    puzzle: puzzleBp.puzzle,
    secrets: [
      {
        id: puzzleBp.secret.id,
        titlePt: puzzleBp.secret.titlePt,
        titleEn: puzzleBp.secret.titleEn,
        centerX: puzzleBp.secret.centerX,
        centerY: puzzleBp.secret.centerY,
        ...secretLayout,
        radius: 3.1,
        hintColor: puzzleBp.secret.hintColor,
        discovered: false,
      },
    ],
    secretsFound: 0,
    solidDecorTileKeys: [],
    shipHullTiles: STORY_SHIP_HULL_TILES.map((t) => ({ ...t })),
    ship: {
      x: STORY_SHIP_POS.x,
      y: STORY_SHIP_POS.y,
      rampX: STORY_SHIP_POS.rampX,
      rampY: STORY_SHIP_POS.rampY,
      altitude: 10.5,
      pitch: 0.15,
      forwardOffset: -8.5,
      thrust: 1.0,
      rampOpen: 0,
    },
    boss: {
      archetype: sector.boss.archetype,
      playerId: STORY_BOSS_ENTITY_ID,
      namePt: sector.boss.namePt,
      nameEn: sector.boss.nameEn,
      titlePt: sector.boss.titlePt,
      titleEn: sector.boss.titleEn,
      x: STORY_BOSS_POS.x,
      y: STORY_BOSS_POS.y,
      hp: sector.boss.hp,
      maxHp: sector.boss.hp,
      primaryColor: sector.boss.primaryColor,
      secondaryColor: sector.boss.secondaryColor,
      glowColor: sector.boss.glowColor,
      spawned: false,
      countdown: 5.0,
      hitFlashTimer: 0,
      specialTimer: sector.boss.specialInterval,
      telegraphTimer: 0,
      attackState: 'idle',
      attackKind: null,
      attackTimer: 0,
      attackDuration: 0,
      attackDirX: -1,
      attackDirY: 0,
      attackTargetX: STORY_BOSS_POS.x,
      attackTargetY: STORY_BOSS_POS.y,
      attackRadius: 3.6,
      attackInnerRadius: 0,
      attackZones: [],
      attackHitDone: false,
      shockwaveProgress: 0,
      shockwaveOriginX: STORY_BOSS_POS.x,
      shockwaveOriginY: STORY_BOSS_POS.y,
      shockwaveMaxRadius: 6.4,
      defeating: false,
      defeatTimer: 0,
      defeatDuration: 1.85,
      defeated: false,
    },
    fragment: {
      dropped: false,
      collected: false,
      carriedByPlayerId: null,
      x: STORY_BOSS_POS.x,
      y: STORY_BOSS_POS.y,
      pulse: 0,
    },
    botPortals: STORY_BOT_PORTALS.map((bp) => ({
      id: bp.id,
      x: bp.x,
      y: bp.y,
      color: sector.boss.glowColor || sector.planetColor,
      openTimer: 3.0,
    })),
    enemies: enemiesMeta,
    enemiesTotal: sector.enemies.length,
    enemiesAlive: sector.enemies.length,
    playerLives: playerLivesById[1] ?? STORY_PLAYER_MAX_LIVES,
    playerMaxLives: STORY_PLAYER_MAX_LIVES,
    partySize: humans.length,
    playerLivesById,
    deadPlayerIds: Array.from(deadSet),
    pendingDropIn: null,
    playerNearShip: true,
    nearShipPlayerIds: humans.filter((h) => h.isAlive).map((h) => h.id),
    boardedPlayerIds: [],
    interiorStations: [],
    nearbyStationId: null,
    crewMembers: [],
    alertBanner: {
      id: `land_${sector.id}`,
      titlePt: sector.planetTitlePt,
      titleEn: sector.planetTitleEn,
      subtitlePt: alreadyCleared
        ? 'Planeta já libertado — explore livremente ou enfrente os sentinelas novamente!'
        : sector.briefingPt,
      subtitleEn: alreadyCleared
        ? 'Planet already liberated — explore freely or rematch the sentinels!'
        : sector.briefingEn,
      tone: 'info',
      timer: 5.0,
    },
    hitAttackRegistry: {},
    upgradesSyncedOnClear: false,
  };

  const state: GameState = {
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
    volcanoEruptionTimer: 22.0,
    mountProjectiles: [],
    mountEffects: [],
    timeRemaining: 0,
    suddenDeathActive: false,
    suddenDeathIndex: 0,
    suddenDeathTimer: 9999,
    suddenDeathBannerTimer: 0,
    suddenDeathBannerShown: false,
    fallingPillars: [],
    roundState: 'starting',
    roundStateTimer: 1.75,
    winnerPlayerId: null,
    settings: storySettings,
    story: storyState,
  };

  rebuildItemRegistry(state);
  stampPuzzleSecretRewards(state.grid, state, puzzleBp);
  storyState.solidDecorTileKeys = computeStoryDecorPlan(
    sector.theme,
    state,
    STORY_GRID_COLS,
    STORY_GRID_ROWS
  ).solidTileKeys;
  return state;
}

/**
 * Spawns the Sector Boss 5 seconds after all planetary minions fall.
 */
function spawnStoryBoss(state: GameState): void {
  const story = state.story;
  if (!story || story.isShipInterior || story.boss.spawned || story.boss.defeated) return;

  const sector = getStorySectorDef(story.sectorId);
  const pilot = state.players[0];

  const arena = story.arenaBounds;
  const boundMinX = arena ? arena.minX + 2 : 12;
  const boundMaxX = arena ? arena.maxX - 2 : STORY_GRID_COLS - 4;
  const boundMinY = arena ? arena.minY + 2 : 3;
  const boundMaxY = arena ? arena.maxY - 2 : STORY_GRID_ROWS - 4;

  let bx: number = Math.max(boundMinX, Math.min(boundMaxX, Math.round(story.boss.x)));
  let by: number = Math.max(boundMinY, Math.min(boundMaxY, Math.round(story.boss.y)));
  const cell = state.grid[by]?.[bx];
  if (!cell || cell.type === 'hard_block') {
    bx = Math.max(boundMinX, Math.min(boundMaxX, bx - 1));
  }

  // Clear any crate or bomb right on the Boss summon spot so it spawns cleanly
  const spawnCell = state.grid[by]?.[bx];
  if (spawnCell && spawnCell.type === 'soft_block') {
    spawnCell.type = 'empty';
  }
  state.bombs = state.bombs.filter((b) => Math.round(b.x) !== bx || Math.round(b.y) !== by);

  const aliveHuman = state.players.find((p) => !p.isAi && p.isAlive);
  if (aliveHuman) {
    const pdx = aliveHuman.x - bx;
    const pdy = aliveHuman.y - by;
    if (pdx * pdx + pdy * pdy < 2.2) {
      bx = aliveHuman.x > (boundMinX + boundMaxX) * 0.5 ? Math.round(aliveHuman.x) - 6 : Math.round(aliveHuman.x) + 6;
      bx = Math.max(boundMinX, Math.min(boundMaxX, bx));
      aliveHuman.isInvulnerable = true;
      aliveHuman.invulnerableTimer = Math.max(aliveHuman.invulnerableTimer, 1.0);
    }
  }

  const bossPlayer = initializePlayers(
    [
      {
        id: STORY_BOSS_ENTITY_ID,
        character: 'bastion', // Engine stats placeholder only; custom Boss 3D mesh renders via storyBossMesh
        isAi: true,
        aiDifficulty: 'hard',
        inputDevice: 'cpu',
      },
    ],
    STORY_GRID_COLS,
    STORY_GRID_ROWS
  )[0];

  bossPlayer.name = sector.boss.namePt;
  bossPlayer.team = 'red';
  bossPlayer.x = bx;
  bossPlayer.y = by;
  bossPlayer.spawnX = bx;
  bossPlayer.spawnY = by;
  bossPlayer.direction = 'left';
  bossPlayer.spawnDir = 'left';
  bossPlayer.color = sector.boss.primaryColor;
  bossPlayer.accentColor = sector.boss.secondaryColor;
  bossPlayer.speed = sector.boss.speed;
  bossPlayer.maxBombs = sector.boss.maxBombs;
  bossPlayer.fireRadius = sector.boss.fireRadius;
  bossPlayer.hasKick = true;
  bossPlayer.isInvulnerable = true;
  bossPlayer.invulnerableTimer = 0.85;
  bossPlayer.wins = 0;

  state.players.push(bossPlayer);

  story.boss.spawned = true;
  story.boss.countdown = 0;
  story.boss.x = bx;
  story.boss.y = by;
  story.boss.specialTimer = Math.max(1.6, sector.boss.specialInterval * 0.45);
  story.boss.telegraphTimer = 0;
  story.boss.attackState = 'chase';
  story.boss.attackKind = null;
  story.boss.attackTimer = 0;
  story.boss.attackDuration = 0;
  story.boss.attackDirX = -1;
  story.boss.attackDirY = 0;
  story.boss.attackTargetX = bx;
  story.boss.attackTargetY = by;
  story.boss.attackInnerRadius = 0;
  story.boss.attackZones = [];
  story.boss.attackHitDone = false;
  story.boss.shockwaveProgress = 0;
  story.phase = 'boss_fight';

  gameAudioEvents.playHurryUp();
  gameAudioEvents.playExplosion();
  pushStoryAlert(
    story,
    `boss_arrived_${story.sectorId}`,
    `${sector.boss.namePt.toUpperCase()} APARECEU!`,
    `${sector.boss.nameEn.toUpperCase()} ARRIVED!`,
    `${sector.boss.titlePt} — ataque com bombas e desvie dos golpes colossais!`,
    `${sector.boss.titleEn} — plant bombs and dodge its colossal physical attacks!`,
    'warning',
    4.6
  );
}

function persistPartyUpgrades(state: GameState): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem('mechabombers_story_campaign_v1');
    if (!raw) return;
    const parsed = JSON.parse(raw) as StoryCampaignSave;
    const humans = state.players.filter((p) => !p.isAi);
    const upgradesByPlayer = { ...(parsed.upgradesByPlayer || {}) };
    for (const h of humans) {
      if (h.isAlive) {
        upgradesByPlayer[h.id] = extractCarriedUpgrades(h);
      }
    }
    const p1 = humans.find((h) => h.id === 1 && h.isAlive) || humans.find((h) => h.isAlive);
    if (p1) {
      parsed.upgrades = extractCarriedUpgrades(p1);
    }
    parsed.upgradesByPlayer = upgradesByPlayer;
    if (state.story) {
      parsed.currentSectorId = state.story.sectorId;
      parsed.deadPlayerIds = [...state.story.deadPlayerIds];
    }
    saveStoryCampaign(parsed);
  } catch {
    // Ignore storage edge cases
  }
}

/**
 * Respawns a fallen human player in the center of Bomber-One with the Defense Arena spawn effect.
 */
export function respawnStoryPlayerInShip(state: GameState, playerId: number): boolean {
  const story = state.story;
  if (!story || !story.isShipInterior) return false;
  const player = state.players.find((p) => p.id === playerId && !p.isAi);
  if (!player || player.isAlive) return false;

  applyDefenseSpawnEffect(player, STORY_INTERIOR_CENTER.x, STORY_INTERIOR_CENTER.y);
  story.playerLivesById[playerId] = STORY_PLAYER_MAX_LIVES;
  if (playerId === 1) story.playerLives = STORY_PLAYER_MAX_LIVES;
  story.deadPlayerIds = story.deadPlayerIds.filter((id) => id !== playerId);

  persistPartyUpgrades(state);
  gameAudioEvents.playItemPickup();
  pushStoryAlert(
    story,
    `respawn_${playerId}_${Math.floor((state.simTime ?? 0) * 10)}`,
    `P${playerId} REATIVADO!`,
    `P${playerId} REACTIVATED!`,
    'Mecha restaurado no centro da Bomber-One.',
    'Mecha restored at the center of Bomber-One.',
    'info',
    2.5
  );
  return true;
}

export function startStoryDropIn(state: GameState, device: InputDevice): boolean {
  const story = state.story;
  if (!story || !story.isShipInterior) return false;
  if (story.pendingDropIn) return false;
  const humans = state.players.filter((p) => !p.isAi);
  if (humans.length >= STORY_MAX_PLAYERS) return false;
  story.pendingDropIn = { device, selectedIndex: 0 };
  gameAudioEvents.playMenuSelect();
  return true;
}

export function cycleStoryDropIn(state: GameState, dir: -1 | 1): void {
  const pending = state.story?.pendingDropIn;
  if (!pending) return;
  const len = VALID_CHARACTER_IDS.length;
  pending.selectedIndex = (pending.selectedIndex + dir + len) % len;
  gameAudioEvents.playMenuSelect();
}

export function cancelStoryDropIn(state: GameState): void {
  if (!state.story?.pendingDropIn) return;
  state.story.pendingDropIn = null;
  gameAudioEvents.playMenuSelect();
}

export function confirmStoryDropIn(state: GameState): PlayerStats | null {
  const story = state.story;
  if (!story || !story.isShipInterior || !story.pendingDropIn) return null;
  const humans = state.players.filter((p) => !p.isAi);
  if (humans.length >= STORY_MAX_PLAYERS) {
    story.pendingDropIn = null;
    return null;
  }

  const usedIds = new Set(humans.map((h) => h.id));
  let newId = 1;
  while (usedIds.has(newId) && newId <= STORY_MAX_PLAYERS) newId++;

  const charId = VALID_CHARACTER_IDS[story.pendingDropIn.selectedIndex % VALID_CHARACTER_IDS.length];
  const device = story.pendingDropIn.device as InputDevice;

  const [newPlayer] = initializePlayers(
    [
      {
        id: newId,
        character: charId,
        isAi: false,
        aiDifficulty: 'medium',
        inputDevice: device,
      },
    ],
    STORY_INTERIOR_COLS,
    STORY_INTERIOR_ROWS
  );

  newPlayer.team = 'blue';
  newPlayer.wins = 0;
  newPlayer.specialCooldown = 0;
  applyCarriedUpgrades(newPlayer, createDefaultStoryUpgrades());
  applyDefenseSpawnEffect(newPlayer, STORY_INTERIOR_CENTER.x, STORY_INTERIOR_CENTER.y);

  state.players.push(newPlayer);
  story.partySize = humans.length + 1;
  story.playerLivesById[newId] = STORY_PLAYER_MAX_LIVES;
  story.pendingDropIn = null;

  // Persist expanded party to Story save
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem('mechabombers_story_campaign_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as StoryCampaignSave;
        const nextHumans = state.players
          .filter((p) => !p.isAi)
          .sort((a, b) => a.id - b.id);
        parsed.partyCharacters = nextHumans.map((h) => h.character);
        parsed.playerCount = nextHumans.length;
        parsed.upgradesByPlayer = {
          ...(parsed.upgradesByPlayer || {}),
          [newId]: createDefaultStoryUpgrades(),
        };
        saveStoryCampaign(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }

  gameAudioEvents.playItemPickup();
  pushStoryAlert(
    story,
    `dropin_${newId}_${Math.floor((state.simTime ?? 0) * 10)}`,
    `P${newId} ENTROU NO ESQUADRÃO!`,
    `P${newId} JOINED THE SQUAD!`,
    `${charId.toUpperCase()} materializou no centro da Bomber-One!`,
    `${charId.toUpperCase()} spawned at the center of Bomber-One!`,
    'victory',
    3.0
  );
  return newPlayer;
}

/**
 * Boards a single human player (when near Bomber-One ramp).
 * Bomber-One only closes the ramp & lifts off once ALL alive human players have entered!
 */
export function boardStoryPlayer(state: GameState, playerId: number): boolean {
  const story = state.story;
  if (!story || story.isShipInterior) return false;
  if (
    story.phase === 'landing' ||
    story.phase === 'boarding' ||
    story.phase === 'takeoff' ||
    story.phase === 'ready_for_bridge' ||
    story.phase === 'game_over'
  ) {
    return false;
  }

  const player = state.players.find((p) => p.id === playerId && !p.isAi && p.isAlive);
  if (!player) return false;
  if (story.boardedPlayerIds.includes(playerId)) return false;

  const dx = player.x - story.ship.rampX;
  const dy = player.y - story.ship.rampY;
  if (dx * dx + dy * dy > 9.5) return false;

  story.boardedPlayerIds.push(playerId);
  player.isMoving = false;
  player.x = story.ship.rampX;
  player.y = story.ship.rampY;
  player.isInvulnerable = true;
  player.invulnerableTimer = 999;

  const aliveHumans = state.players.filter((p) => !p.isAi && p.isAlive);
  const allBoarded =
    aliveHumans.length > 0 &&
    aliveHumans.every((p) => story.boardedPlayerIds.includes(p.id));

  if (allBoarded) {
    if (story.fragment.collected) {
      finalizeSectorCleared(state);
    } else {
      persistPartyUpgrades(state);
    }
    story.phase = 'boarding';
    story.phaseTimer = STORY_BOARDING_DURATION;
    story.playerNearShip = false;
    story.nearShipPlayerIds = [];
    state.roundState = 'starting';
    state.bombs.length = 0;
    state.flames.length = 0;
    gameAudioEvents.playMenuSelect();
    gameAudioEvents.playMissileJetThrust(0.15);
  } else {
    persistPartyUpgrades(state);
    gameAudioEvents.playMenuSelect();
    const remaining = aliveHumans.length - story.boardedPlayerIds.filter((id) =>
      aliveHumans.some((h) => h.id === id)
    ).length;
    pushStoryAlert(
      story,
      `boarded_${playerId}_${Math.floor((state.simTime ?? 0) * 10)}`,
      `P${playerId} EMBARCOU NA NAVE!`,
      `P${playerId} BOARDED BOMBER-ONE!`,
      `Aguardando ${remaining} ${remaining === 1 ? 'jogador' : 'jogadores'} para decolar!`,
      `Waiting for ${remaining} more ${remaining === 1 ? 'player' : 'players'} to lift off!`,
      'info',
      3.0
    );
  }
  return true;
}

/**
 * Convenience wrapper: boards all nearby players (or P1 when triggered via primary CTA).
 */
export function enterStorySpaceship(state: GameState, specificPlayerId?: number): boolean {
  const story = state.story;
  if (!story || story.isShipInterior) return false;
  if (specificPlayerId !== undefined) {
    return boardStoryPlayer(state, specificPlayerId);
  }
  let boardedAny = false;
  const targets = [...story.nearShipPlayerIds];
  for (const pid of targets) {
    if (boardStoryPlayer(state, pid)) {
      boardedAny = true;
    }
  }
  return boardedAny;
}

/**
 * Initiates a live Bomber-One boarding & takeoff cutscene from inside the
 * Space Station Hangar toward the selected planetary sector.
 */
export function launchStoryShipFromStation(
  state: GameState,
  sectorId: StorySectorId
): boolean {
  const story = state.story;
  if (!story || !story.isShipInterior) return false;
  if (story.phase !== 'ship_interior') return false;

  story.pendingLaunchSectorId = sectorId;
  story.phase = 'boarding';
  story.phaseTimer = STORY_BOARDING_DURATION;
  story.nearbyStationId = null;
  story.pendingDropIn = null;
  state.roundState = 'starting';
  state.bombs.length = 0;
  state.flames.length = 0;
  gameAudioEvents.playMenuSelect();
  gameAudioEvents.playMissileJetThrust(0.18);
  return true;
}

/**
 * Advances Story Mode timelines, Ship Interior proximity detection,
 * Bomber-One flight sequences, 5s Boss summon timer, and Boss defeat explosion.
 */
export function updateStoryGame(state: GameState, deltaTime: number): void {
  const story = state.story;
  if (!story) return;

  // Step Defense-Arena-style spawn effect timers across all Story scenes
  for (let pi = 0; pi < state.players.length; pi++) {
    const pl = state.players[pi];
    if ((pl.respawnAnimTimer || 0) > 0) {
      pl.respawnAnimTimer = Math.max(0, (pl.respawnAnimTimer || 0) - deltaTime);
    }
    if ((pl.spawnProtectionTimer || 0) > 0) {
      pl.spawnProtectionTimer = Math.max(0, (pl.spawnProtectionTimer || 0) - deltaTime);
    }
  }

  // Unified Bomber-One Landing Cutscene (both Space Station hangar & planetary surface)
  if (story.phase === 'landing') {
    story.phaseTimer -= deltaTime;
    const prog = Math.min(1, Math.max(0, 1 - story.phaseTimer / STORY_LANDING_DURATION));
    story.landingProgress = prog;
    const descentT = Math.min(1, prog / LANDING_TOUCHDOWN_T);
    const ease = 1 - Math.pow(1 - descentT, 3);
    const startAlt = story.isShipInterior ? 4.5 : 10.5;
    const startFwd = story.isShipInterior ? -7.5 : -8.5;
    story.ship.altitude = startAlt * (1 - ease);
    story.ship.forwardOffset = startFwd * (1 - ease);
    story.ship.pitch = 0.15 * (1 - ease);
    story.ship.thrust = Math.max(0.18, 1.0 - ease * 0.8);
    if (prog < LANDING_TOUCHDOWN_T) {
      story.ship.rampOpen = 0;
    } else if (prog < LANDING_RAMP_OPEN_T) {
      story.ship.rampOpen = Math.min(
        1,
        (prog - LANDING_TOUCHDOWN_T) / (LANDING_RAMP_OPEN_T - LANDING_TOUCHDOWN_T)
      );
    } else {
      story.ship.rampOpen = 1;
    }

    if (story.alertBanner) {
      story.alertBanner.timer -= deltaTime;
      if (story.alertBanner.timer <= 0) story.alertBanner = null;
    }
    story.nearbyStationId = null;

    updateGame(state, deltaTime);
    if (story.isShipInterior && state.bombs.length > 0) {
      state.bombs.length = 0;
    }

    if (story.phaseTimer <= 0) {
      story.phase = story.isShipInterior ? 'ship_interior' : 'exploring';
      story.landingProgress = 1;
      story.ship.altitude = 0;
      story.ship.forwardOffset = 0;
      story.ship.pitch = 0;
      story.ship.thrust = 0.14;
      story.ship.rampOpen = 1;
      state.roundState = 'active';
      if (!story.isShipInterior) {
        gameAudioEvents.playWhistleStart();
      }
    }
    return;
  }

  // Unified Boarding Cutscene (ramps close, thrusters spool up)
  if (story.phase === 'boarding') {
    story.phaseTimer -= deltaTime;
    const prog = Math.min(1, Math.max(0, 1 - story.phaseTimer / STORY_BOARDING_DURATION));
    story.ship.rampOpen = Math.max(0, 1 - prog * 1.4);
    story.ship.thrust = 0.2 + prog * 0.85;
    story.nearbyStationId = null;
    state.simTime = (state.simTime ?? 0) + deltaTime;
    if (story.phaseTimer <= 0) {
      story.phase = 'takeoff';
      story.phaseTimer = STORY_TAKEOFF_DURATION;
      gameAudioEvents.stopMusic();
      gameAudioEvents.playSpecialAbility('vektor');
    }
    return;
  }

  // Unified Bomber-One Takeoff Departure
  if (story.phase === 'takeoff') {
    story.phaseTimer -= deltaTime;
    const prog = Math.min(1, Math.max(0, 1 - story.phaseTimer / STORY_TAKEOFF_DURATION));
    const accel = prog * prog;
    story.ship.rampOpen = 0;
    story.ship.thrust = 1.4 + prog * 1.2;
    story.ship.altitude = accel * (story.isShipInterior ? 16.0 : 28.0);
    story.ship.pitch = -0.28 * Math.min(1, prog * 1.5);
    story.ship.forwardOffset = accel * (story.isShipInterior ? 26.0 : 36.0);
    story.nearbyStationId = null;
    state.simTime = (state.simTime ?? 0) + deltaTime;
    if (story.phaseTimer <= 0) {
      if (story.isShipInterior && story.pendingLaunchSectorId) {
        story.phase = 'ready_for_sector';
      } else {
        story.phase = 'ready_for_bridge';
      }
    }
    return;
  }

  if (
    story.phase === 'ready_for_bridge' ||
    story.phase === 'ready_for_sector' ||
    story.phase === 'game_over'
  ) {
    state.simTime = (state.simTime ?? 0) + deltaTime;
    return;
  }

  // Space Station exploration update (all players walk freely; ONLY P1 triggers terminals!)
  if (story.isShipInterior) {
    story.ship.rampOpen = 1;
    updateGame(state, deltaTime);
    if (state.bombs.length > 0) {
      state.bombs.length = 0;
    }

    if (story.alertBanner) {
      story.alertBanner.timer -= deltaTime;
      if (story.alertBanner.timer <= 0) story.alertBanner = null;
    }

    const p1 = state.players.find((p) => p.id === 1 && !p.isAi && p.isAlive);
    let bestStation: StoryShipStationId | null = null;
    let bestDistSq = Infinity;
    if (p1 && story.phase === 'ship_interior') {
      for (let i = 0; i < story.interiorStations.length; i++) {
        const st = story.interiorStations[i];
        const dx = p1.x - st.x;
        const dy = p1.y - st.y;
        const dSq = dx * dx + dy * dy;
        if (dSq <= st.radius * st.radius && dSq < bestDistSq) {
          bestDistSq = dSq;
          bestStation = st.id;
        }
      }
    }
    story.nearbyStationId = bestStation;
    return;
  }

  // Prune old attack dedup keys periodically
  const now = state.simTime ?? 0;
  if (Math.floor(now * 2) !== Math.floor((now + deltaTime) * 2)) {
    for (const k in story.hitAttackRegistry) {
      if (now - story.hitAttackRegistry[k] > 2.5) {
        delete story.hitAttackRegistry[k];
      }
    }
  }

  if (story.alertBanner) {
    story.alertBanner.timer -= deltaTime;
    if (story.alertBanner.timer <= 0) {
      story.alertBanner = null;
    }
  }

  for (let pi = 0; pi < story.botPortals.length; pi++) {
    const bp = story.botPortals[pi];
    if (bp.openTimer > 0) {
      bp.openTimer = Math.max(0, bp.openTimer - deltaTime);
    }
  }

  story.fragment.pulse += deltaTime * 3.5;

  for (const key in story.enemies) {
    const em = story.enemies[key];
    if (em.hitFlashTimer > 0) {
      em.hitFlashTimer = Math.max(0, em.hitFlashTimer - deltaTime);
    }
  }

  if (story.boss.hitFlashTimer > 0) {
    story.boss.hitFlashTimer = Math.max(0, story.boss.hitFlashTimer - deltaTime);
  }

  if (story.boss.defeating && !story.boss.defeated) {
    story.boss.defeatTimer += deltaTime;
    if (story.boss.defeatTimer >= story.boss.defeatDuration) {
      dropStoryFragmentOnBossDefeat(state);
    }
  }

  // Phase 4: Active Open-World Exploration + Puzzles & Secrets + Minions + 5s Boss Warning + Boss Fight
  updateGame(state, deltaTime);
  updateStoryPuzzlesAndSecrets(state, deltaTime);

  if (story.phase === 'boss_warning' && !story.boss.spawned && !story.boss.defeated) {
    story.boss.countdown = Math.max(0, story.boss.countdown - deltaTime);
    if (story.boss.countdown <= 0) {
      spawnStoryBoss(state);
    }
  }

  if (story.boss.spawned && !story.boss.defeated) {
    const bossEntity = state.players.find((p) => p.id === story.boss.playerId);
    if (bossEntity && bossEntity.isAlive) {
      story.boss.x = bossEntity.x;
      story.boss.y = bossEntity.y;
    }
  }

  // Keep boarded human players safely parked inside Bomber-One hull
  const humans = state.players.filter((p) => !p.isAi);
  const aliveUnboarded: PlayerStats[] = [];
  const nearIds: number[] = [];
  for (let hi = 0; hi < humans.length; hi++) {
    const h = humans[hi];
    if (story.boardedPlayerIds.includes(h.id)) {
      h.x = story.ship.rampX;
      h.y = story.ship.rampY;
      h.isMoving = false;
      continue;
    }
    if (!h.isAlive) continue;
    aliveUnboarded.push(h);

    // Ship boarding proximity check per human player
    const dxShip = h.x - story.ship.rampX;
    const dyShip = h.y - story.ship.rampY;
    if (dxShip * dxShip + dyShip * dyShip <= 8.5) {
      nearIds.push(h.id);
    }

    // Collect dropped Prism Fragment on touch!
    if (story.fragment.dropped && !story.fragment.collected) {
      const fdx = h.x - story.fragment.x;
      const fdy = h.y - story.fragment.y;
      if (fdx * fdx + fdy * fdy <= 1.25) {
        story.fragment.collected = true;
        story.fragment.carriedByPlayerId = h.id;
        story.sectorCleared = true;
        story.arenaGateLocked = false;
        gameAudioEvents.playItemPickup();
        gameAudioEvents.playVictoryFanfare();
        pushStoryAlert(
          story,
          `fragment_picked_${h.id}_${Math.floor(now * 10)}`,
          `P${h.id} COLETOU O FRAGMENTO!`,
          `P${h.id} COLLECTED THE FRAGMENT!`,
          'Portão liberado! Todos devem voltar à Bomber-One com o fragmento!',
          'Gate unlocked! Everyone return to Bomber-One with the fragment!',
          'victory',
          5.5
        );
      }
    }

    // Regular Story bots never deal passive touch/contact damage; bosses deal damage strictly through their active physical attacks.
  }

  // Sync carried fragment position to its carrier
  if (story.fragment.collected && story.fragment.carriedByPlayerId !== null) {
    const carrier = humans.find((h) => h.id === story.fragment.carriedByPlayerId && h.isAlive);
    if (carrier) {
      story.fragment.x = carrier.x;
      story.fragment.y = carrier.y;
    }
  }

  // Battle Arena entry/exit detection -> lock gate on entry, release camera immediately upon exiting!
  const arena = story.arenaBounds;
  if (arena) {
    if (aliveUnboarded.length === 0) {
      story.playerInArena = false;
    } else if (story.playerInArena) {
      if (!story.arenaGateLocked) {
        const anyOutsideArena = aliveUnboarded.some(
          (h) =>
            h.x < arena.minX + 0.35 ||
            h.x > arena.maxX - 0.35 ||
            h.y < arena.minY + 0.35 ||
            h.y > arena.maxY - 0.35
        );
        if (anyOutsideArena) {
          story.playerInArena = false;
        }
      }
    } else if (!story.sectorCleared) {
      const allInArena = aliveUnboarded.every(
        (h) =>
          h.x >= arena.minX + 1.0 &&
          h.x <= arena.maxX - 0.6 &&
          h.y >= arena.minY + 0.6 &&
          h.y <= arena.maxY - 0.6
      );
      if (allInArena) {
        story.playerInArena = true;
        story.arenaGateLocked = true;
        for (let pi = 0; pi < story.botPortals.length; pi++) {
          story.botPortals[pi].openTimer = 2.6;
        }
        gameAudioEvents.playClampGrab();
        gameAudioEvents.playHurryUp();
        pushStoryAlert(
          story,
          `arena_locked_${story.sectorId}`,
          'ARENA DE BATALHA BLOQUEADA!',
          'BATTLE ARENA LOCKED!',
          'Todos entraram! Derrote os bots e o Chefe para coletar o Fragmento!',
          'Everyone is inside! Defeat the bots and Boss to claim the Fragment!',
          'warning',
          4.0
        );
      }
    }
  }

  story.nearShipPlayerIds = nearIds;
  story.playerNearShip = nearIds.length > 0;
}
