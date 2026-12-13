import { CharacterId, InputDevice, MountType, PowerUpType, Direction } from '../types';

export type TeamId = 'blue' | 'red';

export type DeathmatchModeVariant = 'deathmatch' | 'defense';

export type DefenseCoinFace = 'mechabombers' | 'vektor';
export type DefenseCoinTossPhase = 'assigning_faces' | 'waiting_toss' | 'spinning' | 'result' | 'done';

export const DEFENSE_TOWER_MAX_HP = 500;
export const DEFENSE_TOWER_COLLIDER_RADIUS = 1.0;
export const DEFENSE_SHIELD_INTERVAL_SEC = 60;
export const DEFENSE_SHIELD_OPEN_DURATION_SEC = 20;

export interface DefenseTowerState {
  team: TeamId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shieldOpen: boolean;
  lastHitFlashTimer: number;
  hitSourceTimers: Record<string, number>;
}

export interface DefenseCoinTossState {
  phase: DefenseCoinTossPhase;
  faceAssignment: Record<TeamId, DefenseCoinFace>;
  winningFace: DefenseCoinFace;
  winnerTeam: TeamId;
  phaseTimer: number;
  assignDuration: number;
  spinDuration: number;
  resultDuration: number;
}

export interface DefenseRuntimeState {
  towers: Record<TeamId, DefenseTowerState>;
  coinToss: DefenseCoinTossState;
  firstOpeningTeam: TeamId;
  nextOpeningTeam: TeamId;
  activeOpenTeam: TeamId | null;
  openWindowRemaining: number;
  nextCycleRemaining: number;
  cycleCount: number;
  destroyedTowerTeam: TeamId | null;
  destructionElapsed: number;
  winnerAnnounced: boolean;
}

export type DeathmatchConnectivity = 'offline' | 'online';

export type DeathmatchArenaId =
  | 'meadow'
  | 'lava'
  | 'factory'
  | 'desert'
  | 'cyberpunk'
  | 'ice_castle'
  | 'space_station'
  | 'toxic_sewer'
  | 'candy_park'
  | 'haunted_graveyard';

export type DeathmatchSizePreset = 15 | 17 | 19 | 21;

export const OFFLINE_MAX_TEAM = 3;
export const OFFLINE_MAX_TOTAL = 6;
export const ONLINE_MAX_TEAM = 5;
export const ONLINE_MAX_TOTAL = 10;

export const DEATHMATCH_RESPAWN_SECONDS = 5.0;
export const DEATHMATCH_SPAWN_SHIELD_SECONDS = 5.0;
export const DEATHMATCH_RESPAWN_LEAD_IN_SECONDS = 0.25;
export const DEATHMATCH_RESPAWN_ANIM_SECONDS = 0.65;
export const DEATHMATCH_SPAWN_WARNING_SECONDS = 1.4;
export const DEATHMATCH_MIN_DURATION_SEC = 60;
export const DEATHMATCH_MAX_DURATION_SEC = 900;
export const DEATHMATCH_AUTO_RAIN_FACTOR = 0.2;

export const DEATHMATCH_ELIGIBLE_ITEMS = [
  'bomb_up',
  'fire_up',
  'speed_up',
  'full_fire',
  'bomb_kick',
  'bomb_throw',
  'punch',
  'heart',
  'pierce_bomb',
  'rubber_bomb',
  'vest',
  'skull',
] as const;

export type DeathmatchEligibleItem = (typeof DEATHMATCH_ELIGIBLE_ITEMS)[number];

export const DEATHMATCH_ALL_MOUNTS: readonly MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

export interface ItemRainConfig {
  mode: 'auto' | 'custom';
  customIntervalSec: number;
  dropsPerRain: number; // 1..6, default 6
  enabledItems: Record<DeathmatchEligibleItem, boolean>;
}

export interface MountEggConfig {
  enabled: boolean;
  intervalSec: number;
  maxActiveEggs: number;
  enabledMounts: Record<MountType, boolean>;
}

export interface DeathmatchParticipantConfig {
  id: number;
  team: TeamId;
  character: CharacterId;
  isRandom: boolean;
  isAi: boolean;
  aiDifficulty: 'easy' | 'medium' | 'hard';
  inputDevice: InputDevice;
  name?: string;
}

export interface DeathmatchSettings {
  modeVariant?: DeathmatchModeVariant;
  connectivity: DeathmatchConnectivity;
  arenaId: DeathmatchArenaId;
  sizePreset: DeathmatchSizePreset;
  durationSec: number;
  loseItemsOnDeath: boolean;
  bombsDestroyItems?: boolean;
  itemRain: ItemRainConfig;
  mountEggs: MountEggConfig;
  participants: DeathmatchParticipantConfig[];
}

export interface DeathmatchPlayerStats {
  playerId: number;
  team: TeamId;
  kills: number;
  deaths: number;
  friendlyFireKills: number;
  selfKills: number;
  respawnTimer: number;
  spawnProtectionTimer: number;
  lastKillerId: number | null;
  lastDamageSource: DeathmatchDamageSource | null;
}

export type DeathmatchDamageSource =
  | 'bomb'
  | 'chained_bomb'
  | 'special_bomb'
  | 'lava'
  | 'shock'
  | 'laser'
  | 'meteor'
  | 'mine'
  | 'mount_missile'
  | 'mount_plasma'
  | 'mount_shadow'
  | 'thrown_bomb'
  | 'punched_flight'
  | 'aegis_burst';

export interface KillAttributionEvent {
  id: string;
  victimId: number;
  killerId: number | null;
  victimTeam: TeamId;
  killerTeam: TeamId | null;
  damageSource: DeathmatchDamageSource;
  timestamp: number;
  pointsAwarded: 0 | 1;
  isFriendlyFire: boolean;
  isSelfKill: boolean;
}

export interface SpawnWarningMarker {
  id: string;
  kind: 'item' | 'egg';
  x: number;
  y: number;
  itemType: PowerUpType;
  timer: number;
  duration: number;
}

export interface DeathmatchHudAlert {
  id: string;
  kind: 'item_rain' | 'egg_spawn';
  timer: number;
  count: number;
}

export interface DeathmatchRuntimeState {
  modeVariant: DeathmatchModeVariant;
  arenaId: DeathmatchArenaId;
  cols: number;
  rows: number;
  connectivity: DeathmatchConnectivity;
  durationSec: number;
  elapsedSec: number;
  teamScores: Record<TeamId, number>;
  winnerTeam: TeamId | 'draw' | null;
  playerStats: Record<number, DeathmatchPlayerStats>;
  killFeed: KillAttributionEvent[];
  totalEventsCount: number;
  pendingSpawns: SpawnWarningMarker[];
  itemRainTimer: number;
  itemRainInterval: number;
  eggSpawnTimer: number;
  eggSpawnInterval: number;
  nextFlameRenderKey: number;
  itemRainConfig: ItemRainConfig;
  mountEggConfig: MountEggConfig;
  loseItemsOnDeath: boolean;
  bombsDestroyItems: boolean;
  activeHudAlert: DeathmatchHudAlert | null;
  audioTriggers: Array<{ kind: 'item_warning' | 'egg_warning'; seq: number }>;
  audioSeq: number;
  timeOutActive?: boolean;
  timeOutMinTimer?: number;
  timeOutMaxTimer?: number;
  timeOutFanfarePlayed?: boolean;
  defense?: DefenseRuntimeState;
}

export interface DeathmatchInputPacket {
  playerId: number;
  seq: number;
  clientTimeMs: number;
  moveX: number;
  moveY: number;
  direction: Direction;
  bombPressed: boolean;
  bombHeld: boolean;
  glovePressed: boolean;
  gloveHeld: boolean;
  punchPressed: boolean;
  actionPressed: boolean;
  specialPressed: boolean;
  mountPressed: boolean;
}

export interface DeathmatchSyncSnapshot {
  tick: number;
  matchTimeRemaining: number;
  roundState: 'starting' | 'active' | 'match_over';
  teamScores: Record<TeamId, number>;
  winnerTeam: TeamId | 'draw' | null;
  players: Array<{
    id: number;
    team: TeamId;
    x: number;
    y: number;
    direction: Direction;
    isAlive: boolean;
    mount: MountType | null;
    respawnTimer: number;
    spawnProtectionTimer: number;
    kills: number;
    deaths: number;
  }>;
  pendingSpawns: SpawnWarningMarker[];
  recentKills: KillAttributionEvent[];
}

export interface DeathmatchSyncBridge {
  readonly maxPerTeam: number;
  readonly maxTotal: number;
  pushLocalInput(packet: DeathmatchInputPacket): void;
  applyAuthoritativeSnapshot(snapshot: DeathmatchSyncSnapshot): void;
}
