import { CharacterId, GameSettings, InputDevice, PlayerStats } from './types';
import { GameState, initializeGrid, initializeTestRoomGrid, initializePlayers, rebuildItemRegistry } from './logic';

export interface PlayerSlotConfig {
  id: number;
  enabled: boolean;
  isAi: boolean;
  character: CharacterId;
  isRandom?: boolean;
  aiDifficulty: 'easy' | 'medium' | 'hard';
  inputDevice: InputDevice;
}

export const VALID_CHARACTER_IDS: readonly CharacterId[] = [
  'vektor',
  'bastion',
  'sprout',
  'prism',
  'fuse',
  'aegis',
  'hopper',
  'echo',
  'clamp',
  'nova',
];

export const DEFAULT_PLAYER_SLOTS: PlayerSlotConfig[] = [
  { id: 1, enabled: true, isAi: false, character: 'vektor', aiDifficulty: 'medium', inputDevice: 'keyboard_1' },
  { id: 2, enabled: true, isAi: true, character: 'bastion', isRandom: true, aiDifficulty: 'medium', inputDevice: 'cpu' },
  { id: 3, enabled: true, isAi: true, character: 'sprout', isRandom: true, aiDifficulty: 'medium', inputDevice: 'cpu' },
  { id: 4, enabled: true, isAi: true, character: 'prism', isRandom: true, aiDifficulty: 'medium', inputDevice: 'cpu' },
  { id: 5, enabled: true, isAi: true, character: 'fuse', isRandom: true, aiDifficulty: 'hard', inputDevice: 'cpu' },
  { id: 6, enabled: true, isAi: true, character: 'nova', isRandom: true, aiDifficulty: 'hard', inputDevice: 'cpu' },
];

/**
 * Resolves random character assignments for configured match slots (up to 6 players) without duplicates where possible.
 */
export function resolveMatchSlots(
  configuredSlots: PlayerSlotConfig[],
  fallbackSlots: PlayerSlotConfig[] = DEFAULT_PLAYER_SLOTS
): PlayerSlotConfig[] {
  const rawSlots =
    configuredSlots.length >= 6
      ? configuredSlots.slice(0, 6)
      : [...configuredSlots, ...fallbackSlots.slice(configuredSlots.length, 6)];

  const explicitlyChosen = new Set(
    rawSlots
      .filter((s) => !s.isRandom && VALID_CHARACTER_IDS.includes(s.character))
      .map((s) => s.character)
  );

  let randomPool = VALID_CHARACTER_IDS.filter((c) => !explicitlyChosen.has(c));
  if (randomPool.length === 0) randomPool = [...VALID_CHARACTER_IDS];

  return rawSlots.map((s) => {
    let char = s.character;
    if (s.isRandom) {
      const randIdx = Math.floor(Math.random() * randomPool.length);
      char = randomPool.splice(randIdx, 1)[0] || 'vektor';
      if (randomPool.length === 0) randomPool = [...VALID_CHARACTER_IDS];
    } else if (!VALID_CHARACTER_IDS.includes(char)) {
      char = 'vektor';
    }
    return {
      ...s,
      character: char,
    };
  });
}

/**
 * Builds a complete initial GameState for a fresh match or next round,
 * optionally retaining cumulative wins from previous round players.
 */
export function createMatchState(
  resolvedSlots: PlayerSlotConfig[],
  settings: GameSettings,
  previousPlayers?: PlayerStats[],
  initialRoundTimer = 1.0
): GameState {
  const currentTheme = settings.theme || 'meadow';
  const arenaSize = settings.arenaSize || 17;
  const arenaMode = settings.arenaMode || 'standard';
  const grid = initializeGrid(
    currentTheme,
    settings.eggSpawnRate || 'normal',
    arenaSize,
    arenaMode,
    settings.customItems
  );
  const cols = grid[0].length;
  const rows = grid.length;

  const players = initializePlayers(
    resolvedSlots.map((s) => ({
      id: s.id,
      character: VALID_CHARACTER_IDS.includes(s.character) ? s.character : 'vektor',
      isAi: s.isAi,
      aiDifficulty: s.aiDifficulty,
      inputDevice: s.inputDevice,
    })),
    cols,
    rows
  );

  if (previousPlayers) {
    players.forEach((p) => {
      const old = previousPlayers.find((op) => op.id === p.id);
      if (old) p.wins = old.wins;
    });
  } else {
    players.forEach((p) => {
      p.wins = 0;
    });
  }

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
    volcanoEruptionTimer: 20.0,
    timeRemaining: settings.roundDuration,
    suddenDeathActive: false,
    suddenDeathIndex: 0,
    suddenDeathTimer: 0.35,
    suddenDeathBannerTimer: 0,
    suddenDeathBannerShown: false,
    fallingPillars: [],
    roundState: 'starting',
    roundStateTimer: initialRoundTimer,
    winnerPlayerId: null,
    settings,
  };
  rebuildItemRegistry(matchState);
  return matchState;
}

export const MAX_TEST_BOTS = 9;

export const TEST_BOT_SPAWN_POSITIONS: ReadonlyArray<{ x: number; y: number; dir: 'left' | 'down' | 'up' }> = [
  { x: 7, y: 7, dir: 'left' },
  { x: 7, y: 4, dir: 'down' },
  { x: 7, y: 10, dir: 'up' },
  { x: 5, y: 5, dir: 'left' },
  { x: 5, y: 9, dir: 'left' },
  { x: 9, y: 5, dir: 'left' },
  { x: 9, y: 9, dir: 'left' },
  { x: 6, y: 2, dir: 'down' },
  { x: 6, y: 12, dir: 'up' },
];

export function createTestRoomBotPlayer(
  botId: number,
  spawnSlotIndex: number,
  character?: CharacterId,
  battleBehavior = false
): PlayerStats {
  const chosenChar =
    character || VALID_CHARACTER_IDS[(spawnSlotIndex + 1) % VALID_CHARACTER_IDS.length];
  const spawn = TEST_BOT_SPAWN_POSITIONS[spawnSlotIndex % TEST_BOT_SPAWN_POSITIONS.length];
  const bot = initializePlayers(
    [{ id: botId, character: chosenChar, isAi: true, aiDifficulty: 'medium', inputDevice: 'cpu' }],
    15,
    15
  )[0];
  bot.isTrainingDummy = !battleBehavior;
  bot.name = `BOT ${spawnSlotIndex + 1}`;
  bot.x = spawn.x;
  bot.y = spawn.y;
  bot.direction = spawn.dir;
  bot.spawnX = spawn.x;
  bot.spawnY = spawn.y;
  bot.spawnDir = spawn.dir;
  bot.wins = 0;
  return bot;
}

export function addTestRoomBot(state: GameState, battleBehavior = false): PlayerStats | null {
  const existingBots = state.players.filter((p) => p.isAi);
  if (existingBots.length >= MAX_TEST_BOTS) return null;

  const usedIds = new Set(state.players.map((p) => p.id));
  let nextId = 2;
  while (usedIds.has(nextId)) nextId++;

  const bot = createTestRoomBotPlayer(nextId, existingBots.length, undefined, battleBehavior);
  state.players.push(bot);
  return bot;
}

export function removeTestRoomBot(state: GameState, botId: number): boolean {
  const idx = state.players.findIndex((p) => p.id === botId && p.isAi);
  if (idx < 0) return false;
  state.players.splice(idx, 1);
  return true;
}

/**
 * Builds an active, endless White Illuminated Test Room state with
 * P1 human tester (special cooldown ready at 0) and 1 stationary training dummy (expandable up to 9 bots).
 */
export function createTestRoomState(
  settings: GameSettings,
  initialCharacter: CharacterId = 'vektor'
): GameState {
  const grid = initializeTestRoomGrid();
  const cols = grid[0].length;
  const rows = grid.length;

  const testSettings: GameSettings = {
    ...settings,
    theme: 'test_room',
    arenaSize: 15,
    arenaMode: 'standard',
    roundDuration: 0,
    suddenDeath: false,
  };

  const p1 = initializePlayers(
    [{ id: 1, character: initialCharacter, isAi: false, aiDifficulty: 'easy', inputDevice: 'keyboard_1' }],
    cols,
    rows
  )[0];
  p1.x = 2;
  p1.y = 7;
  p1.direction = 'right';
  p1.spawnX = 2;
  p1.spawnY = 7;
  p1.spawnDir = 'right';
  p1.specialCooldown = 0;
  p1.mountCooldown = 0;
  p1.wins = 0;

  const firstBot = createTestRoomBotPlayer(2, 0, 'bastion', false);
  const players = [p1, firstBot];

  const testState: GameState = {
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
    volcanoEruptionTimer: 9999,
    timeRemaining: 0,
    suddenDeathActive: false,
    suddenDeathIndex: 0,
    suddenDeathTimer: 9999,
    suddenDeathBannerTimer: 0,
    suddenDeathBannerShown: false,
    fallingPillars: [],
    roundState: 'active',
    roundStateTimer: 0,
    winnerPlayerId: null,
    settings: testSettings,
    isTestRoom: true,
  };
  rebuildItemRegistry(testState);
  return testState;
}


