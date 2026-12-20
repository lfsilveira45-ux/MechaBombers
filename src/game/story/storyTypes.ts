/**
 * MechaBombers - Story Mode Types ("Operação Núcleo Prismático")
 */

import type { ArenaTheme, CharacterId, MountType } from '../types';

export type StorySectorId =
  | 'meadow'
  | 'lava'
  | 'factory'
  | 'desert'
  | 'cyberpunk'
  | 'ice_castle'
  | 'toxic_sewer'
  | 'candy_park'
  | 'haunted_graveyard'
  | 'space_station';

export type StoryPhase =
  | 'ship_interior'
  | 'landing'
  | 'exploring'
  | 'boss_warning'
  | 'boss_fight'
  | 'boarding'
  | 'takeoff'
  | 'ready_for_bridge'
  | 'ready_for_sector'
  | 'game_over';

export type StoryMinionArchetype = 'walker' | 'tank' | 'striker' | 'scout';

export type StoryBossArchetype =
  | 'flora_colossus'
  | 'scarab_pharaoh'
  | 'candy_titan'
  | 'press_juggernaut'
  | 'sludge_drudge'
  | 'cryo_emperor'
  | 'magma_rex'
  | 'necro_specter'
  | 'nexus_overlord'
  | 'baron_dronex';

export interface StoryEnemyBlueprint {
  archetype: StoryMinionArchetype;
  namePt: string;
  nameEn: string;
  hp: number;
  speedBonus: number;
  maxBombs: number;
  fireRadius: number;
  difficulty: 'easy' | 'medium' | 'hard';
  primaryColor: string;
  secondaryColor: string;
  visorColor: string;
}

export interface StoryBossBlueprint {
  archetype: StoryBossArchetype;
  namePt: string;
  nameEn: string;
  titlePt: string;
  titleEn: string;
  hp: number;
  speed: number;
  maxBombs: number;
  fireRadius: number;
  specialInterval: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
}

export interface StorySectorDef {
  id: StorySectorId;
  order: number;
  theme: ArenaTheme;
  namePt: string;
  nameEn: string;
  planetTitlePt: string;
  planetTitleEn: string;
  sectorCode: string;
  threatLevel: 1 | 2 | 3 | 4 | 5;
  recommendedOrderHintPt: string;
  recommendedOrderHintEn: string;
  briefingPt: string;
  briefingEn: string;
  clearanceLorePt: string;
  clearanceLoreEn: string;
  mapCoord: { x: number; y: number }; // 0..100 percentage on Galaxy Bridge chart
  planetColor: string;
  orbitRingColor: string;
  enemies: StoryEnemyBlueprint[];
  boss: StoryBossBlueprint;
}

export interface StoryCarriedUpgrades {
  maxBombs: number;
  fireRadius: number;
  speed: number;
  hasKick: boolean;
  hasThrow: boolean;
  hasPunch: boolean;
  hasHeart: boolean;
  hasRemote: boolean;
  hasPierce: boolean;
  hasRubber: boolean;
  mount: MountType | null;
}

export const STORY_MAX_PLAYERS = 6;

export interface StoryFragmentState {
  dropped: boolean;
  collected: boolean;
  carriedByPlayerId: number | null;
  x: number;
  y: number;
  pulse: number;
}

export interface StoryBotPortal {
  id: string;
  x: number;
  y: number;
  color: string;
  openTimer: number;
}

export interface StoryDropInState {
  device: string;
  selectedIndex: number;
}

export interface StoryCampaignSave {
  version: 1;
  pilotCharacter: CharacterId;
  playerCount?: number;
  partyCharacters?: CharacterId[];
  clearedSectors: StorySectorId[];
  currentSectorId: StorySectorId | null;
  totalEnemiesDefeated: number;
  totalBossesDefeated: number;
  upgrades: StoryCarriedUpgrades;
  upgradesByPlayer?: Record<number, StoryCarriedUpgrades>;
  deadPlayerIds?: number[];
  campaignCompleted: boolean;
  updatedAt: number;
}

export interface StoryEnemyMeta {
  playerId: number;
  archetype: StoryMinionArchetype;
  namePt: string;
  nameEn: string;
  hp: number;
  maxHp: number;
  primaryColor: string;
  secondaryColor: string;
  visorColor: string;
  hitFlashTimer: number;
}

export type StoryBossAttackState = 'idle' | 'chase' | 'windup' | 'executing' | 'recover';

export type StoryBossAttackKind =
  | 'slam'
  | 'dash_charge'
  | 'radial_shockwave'
  | 'sweep_slash'
  | 'meteor_stomp'
  | 'whirlwind_spin'
  | 'cone_breath'
  | 'piston_quake_line'
  | 'trident_lances'
  | 'solar_cross_beam'
  | 'donut_nova'
  | 'vine_snare'
  | 'magma_eruption'
  | 'acid_rain_pools'
  | 'orbital_starfall'
  | 'spectral_blink_reap';

export interface StoryBossAttackZone {
  x: number;
  y: number;
  radius: number;
}

export interface StoryBossRuntime {
  archetype: StoryBossArchetype;
  playerId: number; // Entity ID in state.players once spawned (e.g. 100)
  namePt: string;
  nameEn: string;
  titlePt: string;
  titleEn: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  spawned: boolean;
  countdown: number; // 5.0s countdown after all scenario enemies are defeated
  hitFlashTimer: number;
  specialTimer: number;
  telegraphTimer: number;
  attackState: StoryBossAttackState;
  attackKind: StoryBossAttackKind | null;
  attackTimer: number;
  attackDuration: number;
  attackDirX: number;
  attackDirY: number;
  attackTargetX: number;
  attackTargetY: number;
  attackRadius: number;
  attackInnerRadius?: number;
  attackZones?: StoryBossAttackZone[];
  attackHitDone: boolean;
  shockwaveProgress: number; // 0..1 while expanding ring VFX is active
  shockwaveOriginX: number;
  shockwaveOriginY: number;
  shockwaveMaxRadius: number;
  defeating: boolean;
  defeatTimer: number;
  defeatDuration: number;
  defeated: boolean;
}

export interface StorySpaceshipState {
  x: number;
  y: number;
  rampX: number;
  rampY: number;
  altitude: number;
  pitch: number;
  forwardOffset: number;
  thrust: number;
  rampOpen: number;
}

export type StoryShipStationId = 'star_map' | 'ship_launch' | 'arsenal' | 'crew_comms' | 'airlock';

export interface StoryInteriorStation {
  id: StoryShipStationId;
  x: number;
  y: number;
  radius: number;
  labelPt: string;
  labelEn: string;
  hintPt: string;
  hintEn: string;
  accentColor: string;
}

export interface StoryCrewMember {
  id: string;
  namePt: string;
  nameEn: string;
  rolePt: string;
  roleEn: string;
  archetype: StoryMinionArchetype;
  primaryColor: string;
  secondaryColor: string;
  visorColor: string;
  x: number;
  y: number;
  facingDir: 'up' | 'down' | 'left' | 'right';
  linePt: string;
  lineEn: string;
}

export interface StoryAlertBanner {
  id: string;
  titlePt: string;
  titleEn: string;
  subtitlePt: string;
  subtitleEn: string;
  tone: 'info' | 'warning' | 'victory';
  timer: number;
}

export interface StoryArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  gateX: number;
  gateMinY: number;
  gateMaxY: number;
  centerX: number;
  centerY: number;
}

export type StoryPuzzleKind =
  | 'sequence_switches'
  | 'match_symbols'
  | 'blast_generators'
  | 'toggle_lights';

export type StoryPuzzleNodeKind =
  | 'sequence_pad'
  | 'symbol_pad'
  | 'gate_switch'
  | 'generator_core'
  | 'light_node';

export interface StoryPuzzleNode {
  id: string;
  kind: StoryPuzzleNodeKind;
  x: number;
  y: number;
  color: string;
  active: boolean;
  cooldown: number;
  pulse: number;
  order?: number;
  symbol?: string;
  unlocksGateId?: string;
  links?: string[];
}

export interface StoryPuzzleGate {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  isOpen: boolean;
  labelPt: string;
  labelEn: string;
}

export interface StoryPuzzleState {
  kind: StoryPuzzleKind;
  titlePt: string;
  titleEn: string;
  hintPt: string;
  hintEn: string;
  solved: boolean;
  sequenceStep: number;
  matchedSymbols: string[];
  selectedSymbolNodeId: string | null;
  conduitTarget: { x: number; y: number };
  subGates: StoryPuzzleGate[];
  nodes: StoryPuzzleNode[];
}

export interface StorySecretVault {
  id: string;
  titlePt: string;
  titleEn: string;
  centerX: number;
  centerY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  openSide: 'north' | 'south' | 'west' | 'east';
  doorX: number;
  doorY: number;
  radius: number;
  hintColor: string;
  discovered: boolean;
}

export interface StoryRuntimeState {
  isShipInterior: boolean;
  sectorId: StorySectorId;
  sectorOrder: number;
  phase: StoryPhase;
  phaseTimer: number;
  landingProgress?: number; // 0..1 normalized progress across descent, ramp open & crew disembarkation
  pendingLaunchSectorId?: StorySectorId | null;
  sectorCleared: boolean;
  arenaBounds: StoryArenaBounds | null;
  playerInArena: boolean;
  arenaGateLocked: boolean;
  puzzle: StoryPuzzleState | null;
  secrets: StorySecretVault[];
  secretsFound: number;
  solidDecorTileKeys?: number[];
  shipHullTiles: Array<{ x: number; y: number }>;
  ship: StorySpaceshipState;
  boss: StoryBossRuntime;
  fragment: StoryFragmentState;
  botPortals: StoryBotPortal[];
  enemies: Record<number, StoryEnemyMeta>;
  enemiesTotal: number;
  enemiesAlive: number;
  playerLives: number;
  playerMaxLives: number;
  partySize: number;
  playerLivesById: Record<number, number>;
  deadPlayerIds: number[];
  pendingDropIn: StoryDropInState | null;
  playerNearShip: boolean;
  nearShipPlayerIds: number[];
  boardedPlayerIds: number[];
  interiorStations: StoryInteriorStation[];
  nearbyStationId: StoryShipStationId | null;
  crewMembers: StoryCrewMember[];
  alertBanner: StoryAlertBanner | null;
  hitAttackRegistry: Record<string, number>;
  upgradesSyncedOnClear: boolean;
}
