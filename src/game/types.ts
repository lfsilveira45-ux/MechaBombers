/**
 * MechaBombers - 3D HD Types
 */

export type ArenaTheme = 
  | 'meadow' 
  | 'lava' 
  | 'factory' 
  | 'desert'
  | 'cyberpunk'
  | 'ice_castle'
  | 'space_station'
  | 'toxic_sewer'
  | 'candy_park'
  | 'haunted_graveyard'
  | 'test_room';

export type CharacterId = 
  | 'vektor' 
  | 'bastion' 
  | 'sprout' 
  | 'prism' 
  | 'fuse' 
  | 'aegis' 
  | 'hopper' 
  | 'echo' 
  | 'clamp' 
  | 'nova';

export type MountType = 
  | 'blue_raptor' 
  | 'green_turtle' 
  | 'pink_digger' 
  | 'red_flyer'
  | 'golden_lion'
  | 'frost_dragon'
  | 'shadow_panther';

export type PowerUpType = 
  | 'bomb_up'      // Bomba (adicional, acumulativo)
  | 'fire_up'      // Fogo com rosto Amigável (+1 alcance, acumulativo)
  | 'speed_up'     // Patins azuis (velocidade, acumulativo)
  | 'full_fire'    // Bomba com um P no meio (Raro: 1 por partida, raio máx 15)
  | 'bomb_kick'    // Perna chutando bomba (não acumulativo)
  | 'bomb_throw'   // Luva branca (pegar na mão, congelar timer e arremessar)
  | 'punch'        // Luva de boxe (soquear bombas e personagens até 4 blocos)
  | 'heart'        // Coração (Raro: 1 por partida, vida extra com outline e coração 2D)
  | 'egg'          // Ovo de montaria
  | 'remote_bomb'  // Bomba com controle remoto
  | 'pierce_bomb'  // Bomba com espinhos (quebra caixas até o alcance total)
  | 'rubber_bomb'  // Bomba gelatina (quica aleatoriamente pela arena)
  | 'vest'         // Colete
  | 'skull';       // Caveira (maldições clássicas)

export type InputDevice = 
  | 'keyboard_1' 
  | 'keyboard_2' 
  | 'keyboard_3' 
  | 'gamepad_0' 
  | 'gamepad_1' 
  | 'gamepad_2' 
  | 'gamepad_3' 
  | 'gamepad_4' 
  | 'gamepad_5' 
  | 'touch' 
  | 'cpu';

export type CellType = 'empty' | 'hard_block' | 'soft_block' | 'conveyor_up' | 'conveyor_down' | 'conveyor_left' | 'conveyor_right';

export interface GridCell {
  x: number;
  y: number;
  type: CellType;
  item: PowerUpType | null;
  hasBomb?: boolean;
}

export type Direction = 'up' | 'down' | 'left' | 'right' | 'none' | 'up_left' | 'up_right' | 'down_left' | 'down_right';

export type TeamId = 'blue' | 'red';

export interface PlayerStats {
  id: number;
  character: CharacterId;
  name: string;
  team?: TeamId;
  isAi: boolean;
  isTrainingDummy?: boolean;
  aiDifficulty: 'easy' | 'medium' | 'hard';
  inputDevice: InputDevice;
  color: string;
  accentColor: string;
  
  // Logical grid coordinates (sub-tile floating points)
  x: number;
  y: number;
  direction: Direction;
  isMoving: boolean;
  spawnX?: number;
  spawnY?: number;
  spawnDir?: Direction;
  // Deathmatch / Respawn state
  spawnProtectionTimer?: number;
  respawnTimer?: number;
  respawnAnimTimer?: number;
  respawnAnimDuration?: number;
  vektorDashStartX?: number;
  vektorDashStartY?: number;

  // Powerups & gameplay attributes
  maxBombs: number;
  activeBombs: number;
  fireRadius: number;
  speed: number; // tiles per second
  hasKick: boolean;
  hasThrow: boolean;
  hasPunch: boolean;
  hasHeart: boolean;
  hasRemote: boolean;
  hasPierce: boolean;
  hasRubber: boolean;
  
  // White Glove (Luva Branca): Bomb or nearby character held in hands
  heldBomb: BombEntity | null;
  heldPlayerId?: number | null;
  heldPlayerTimer?: number;
  isHeldByGlove?: number | null;
  isHoldingBombButton: boolean;
  isHoldingGloveButton?: boolean;

  // Stunned reaction (e.g. bomb fell on head or punched)
  stunTimer: number;

  // Heart extra life effect (outline vermelha piscante e coração 2D por 3 segundos)
  heartSaved: boolean;
  heartEffectTimer: number;

  // Curse / Skull mechanics
  curseEffect: 'none' | 'super_buff' | 'slow_slug' | 'blinking_invisible' | 'block_abilities' | 'bomb_block' | 'diarrhea';
  curseTimer: number;
  diarrheaTimer: number;
  curseTransferCooldown?: number;
  
  // Mount / Creature
  mount: MountType | null;
  mountingTimer?: number; // leap mount animation timer
  isInvulnerable: boolean;
  invulnerableTimer: number; // in seconds
  isElevatedOnBlock?: boolean; // Aoba vertical mobility (standing/walking on soft blocks)
  mountCooldown: number; // Current active mount ability cooldown in seconds
  mountMaxCooldown: number; // Max cooldown of current mount ability (1s for Aoba/Mogumogu, 30s for others)
  mountCooldowns?: Partial<Record<MountType, number>>; // Persistent cooldowns per mount (survives dismount/remount)
  mountAbilityAnimationTimer?: number; // Duration of active ability cast/jaw opening
  mountAbilityAnimDuration?: number; // Total animation duration for normalized progress
  mountJumpTimer?: number; // Aoba jump animation timer
  mountJumpDuration?: number; // Aoba jump total duration
  mountJumpStartX?: number;
  mountJumpStartY?: number;
  mountJumpTargetX?: number;
  mountJumpTargetY?: number;
  mountJumpTargetElevated?: boolean;
  frozenTimer?: number; // Borealis frost breath debuff (4s complete immobilization)
  umbraWarp?: {
    phase: 'suck' | 'emerge' | 'fade';
    timer: number;
    duration: number;
    originX: number;
    originY: number;
    targetX: number;
    targetY: number;
  } | null;
  pendingMountAttack?: {
    mount: MountType;
    timer: number;
    duration: number;
    targetX?: number;
    targetY?: number;
  } | null;
  
  // State
  isAlive: boolean;
  deathTimer: number; // for defeat animation
  wins: number;
  
  // Special action cooldown (for punch / mount standard skills)
  abilityCooldown: number;

  // EXCLUSIVE COMBAT ABILITY
  specialCooldown: number; // starts at 0, goes to specialMaxCooldown when triggered
  specialMaxCooldown: number; // custom per character
  specialActiveTimer: number; // duration of active buff
  specialPrepared: boolean; // next bomb is empowered
  specialAbilityName: string; // name of current ability
  hasTurboSpeed: boolean; // Vektor legacy flag
  isShieldedByAegis: boolean; // Aegis 3.5s invincibility field
  echoCadenceActive: boolean; // Echo tracking
  lastBombPlacedTime: number; // Placement cadence tracking
  novaBuffActive: boolean; // Nova buff tracking

  // Hopper Springboard Leap
  isHopping?: boolean;
  hopperJumpTimer?: number; // 2.0s duration (0-0.7s spring compress/bob, 0.7-2.0s leap arc)
  hopperDuration?: number;
  hopperStartX?: number;
  hopperStartY?: number;
  hopperTargetX?: number;
  hopperTargetY?: number;

  // Clamp Manipulator Claw
  isHeldByClamp?: number | null; // ID of Clamp player holding this character
  clampHeldTarget?: { type: 'bomb' | 'player'; id: string | number } | null;
  clampHoldTimer?: number; // up to 5.0s hold
  clampGrabTimer?: number; // reach/grab animation timer
  clampThrowTimer?: number; // claw whip-throw animation timer
  clampThrownFlight?: {
    timer: number;
    duration: number;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
  } | null;

  // Boxing Glove Punch Animation & Knockback Flight
  punchAnimationTimer?: number; // duration of forward punch extension
  punchedFlight?: {
    timer: number;
    duration: number;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
  } | null;

  // Vektor Supersonic Dash & Sprinter Prep + Dynamic Special Steering
  vektorDashTimer?: number;
  vektorPrepTimer?: number;
  vektorPrepDuration?: number;
  specialAimAngle?: number;

  // BOT BOMB BURST WINDOW & COOLDOWN MECHANIC:
  // Once cooldown finishes, bots can drop as many bombs as they want until their first bomb detonates.
  botBurstFirstBombId: string | null;
  botBombCooldown: number;
}

export interface BombEntity {
  id: string;
  x: number; // logical tile coordinate
  y: number;
  ownerId: number;
  fireRadius: number;
  timer: number; // countdown in seconds (e.g. 2.6s)
  isMoving: boolean;
  moveDirection: Direction;
  moveSpeed: number;
  pierce: boolean; // Bomba com espinhos: atravessa blocos macios
  isRubber?: boolean; // Bomba gelatina: quica aleatoriamente
  bounceRemaining?: number;
  isHeld?: boolean; // Held in hands by white glove or clamp (timer frozen)
  heldByPlayerId?: number | null;
  overlappingPlayerIds?: number[]; // IDs of players who were standing at the bomb tile when placed and can step off
  
  // Arcing Flight (thrown by glove, clamp, or punched)
  isFlying?: boolean;
  flyTimer?: number;
  flyDuration?: number;
  flyStartX?: number;
  flyStartY?: number;
  flyTargetX?: number;
  flyTargetY?: number;
  flyHeight?: number;
  flyDirX?: number;
  flyDirY?: number;
  flyArcHeight?: number;
  flyBounceHops?: number;
  flyThrowerId?: number | null;
  flyLastHitPlayerId?: number | null;

  // Special Character Ability Enhancements & Ownership (for absolute self-immunity)
  colorHex?: string; // Character bomb and explosion color
  isColossal?: boolean; // Legacy colossal flag
  isPrismatic?: boolean; // Prism cardinal + 4 diagonal rays
  isLightning?: boolean; // Legacy pulse flag
  isNovaEmpowered?: boolean; // Nova empowered flag
  isSproutBomb?: boolean; // Sprout legacy flag
  isClampHurled?: boolean; // Clamp hurled bomb

  // NEW REFORMULATED CHARACTER BOMBS
  isVolcanoBomb?: boolean; // Bastion volcano bomb -> spreads 7s persistent lava
  isSproutMine?: boolean; // Sprout buried mine -> 30s lifetime, explodes only when stepped on
  sproutMineArmed?: boolean; // Mine is underground waiting for victim
  isElectricShockBomb?: boolean; // Fuse electric shock bomb -> 5s lingering shock particles
  isNovaSolarBomb?: boolean; // Nova solar bomb -> triggers 3 random falling meteors on detonation
  isEchoBomb?: boolean; // Echo bomb -> replicates explosion across arena perimeters

  sourceAbilityOwnerId?: number; // Character who placed this special bomb
  sourceAbilityType?: string; // Type of ability for immunity validation
  chainOwnerId?: number; // Player who triggered a chained detonation of this bomb
  plantedAtTime?: number;
}

export interface LavaHazard {
  id: string;
  x: number;
  y: number;
  timer: number; // 7.0 seconds duration
  ownerId: number; // Bastion id (Bastion is 100% immune)
}

export interface ShockHazard {
  id: string;
  x: number;
  y: number;
  timer: number; // 5.0 seconds duration
  ownerId: number; // Fuse id (Fuse is 100% immune)
}

export interface LaserHazard {
  id: string;
  x: number;
  y: number;
  timer: number; // 3.0 seconds duration
  ownerId: number; // Vektor id (Vektor is 100% immune)
  trailId?: string;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
}

export interface MeteorStrike {
  id: string;
  targetX: number;
  targetY: number;
  currentX: number;
  currentY: number;
  currentZ: number; // starts at ~8.0, falls to 0.0
  timer: number; // total flight time (e.g. 0.85s)
  duration: number;
  ownerId: number; // Nova id (Nova is 100% immune)
  fireRadius?: number;
}

export interface VolcanoLavaShot {
  id: string;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  currentX: number;
  currentY: number;
  currentZ: number;
  timer: number;
  duration: number;
}

export interface MountProjectile {
  id: string;
  type: 'missile' | 'plasma';
  ownerId: number;
  x: number;
  y: number;
  startX?: number;
  startY?: number;
  dx: number;
  dy: number;
  speed: number;
  maxDistance: number;
  traveledDistance: number;
  explodeRadius: number; // 5 blocks for Pakupaku missile
  flightHeight?: number;
}

export interface MountShockwaveEffect {
  id: string;
  type: 'solleon_roar' | 'borealis_frost' | 'umbra_shadow' | 'umbra_blackhole' | 'bazooka_beam' | 'aegis_burst';
  ownerId: number;
  x: number;
  y: number;
  dx?: number;
  dy?: number;
  radius: number;
  length?: number;
  timer: number;
  duration: number;
  direction?: Direction;
  phase?: 'suck' | 'emerge' | 'fade';
}

export type FlameCellType = 'center' | 'trail' | 'tip';

export interface FlameCell {
  x: number;
  y: number;
  timer: number; // flame lifetime in seconds (e.g. 0.45s)
  isCenter: boolean;
  flameType: FlameCellType; // 'center' | 'trail' | 'tip'
  direction: Direction;
  sourceOwnerId?: number; // Player ID who created this explosion
  isSpecialAbilityFlame?: boolean; // True if from character's exclusive ability
  isMountFlame?: boolean; // True if spawned by a mount special ability
  isDiagonal?: boolean; // Prism diagonal extensions
  colorTheme?: string; // 'prismatic', 'colossal_red', 'lightning_orange', 'normal'
  distance?: number; // Manhattan distance from center for propagation delay
  angle?: number; // Rotation in radians for diagonal/special flames
  originX?: number; // Explosion center X
  originY?: number; // Explosion center Y
  staggerDelay?: number; // Randomized micro-stagger (20-50ms) per consecutive block
  renderKey?: number; // Float-safe unique render key for continuous Deathmatch coordinates
  chainOwnerId?: number;
  attackId?: string;
  bombOwnerId?: number;
}

export interface DestroyedBlockEffect {
  x: number;
  y: number;
  timer: number;
}

export interface FallingPillar {
  id: string;
  x: number;
  y: number;
  timer: number;
  duration: number;
  landed: boolean;
}

export type GraphicsQualityPreset = 'performance' | 'balanced' | 'ultra' | 'custom';
export type AntiAliasingMode = 'off' | 'fxaa' | 'msaa_ultra';
export type TargetFps = 30 | 60 | 120;
export type PostProcessingQuality = 'off' | 'balanced' | 'high';

export interface PerformanceMetricsSnapshot {
  fps: number;
  avgFps: number;
  frameTimeMs: number;
  frameJitterMs: number;
  simTimeMs: number;
  renderTimeMs: number;
  cpuRenderPrepMs: number;
  gpuTimeMs: number | null;
  gpuTimingSupported: boolean;
  gpuTimingStatus: 'active' | 'unsupported' | 'disjoint';
  aiTimeMs: number;
  entitySyncTimeMs: number;
  animTimeMs: number;
  particlesTimeMs: number;
  drawCalls: number;
  renderPasses: number;
  shadowPassCalls: number;
  mainPassCalls: number;
  maskPassCalls: number;
  postFxPassCalls: number;
  auxPassCalls: number;
  shadowCastersCount: number;
  triangles: number;
  geometries: number;
  textures: number;
  shaderPrograms: number;
  activeParticles: number;
  pooledParticles: number;
  activeEntities: number;
  pooledEntities: number;
  hudUpdatesPerSec: number;
  auxRenderers: number;
  auxActiveLoops: number;
  audioActiveVoices: number;
  effectiveDpr: number;
  dynamicScale: number;
  targetMaxDpr: number;
  renderWidth: number;
  renderHeight: number;
  thermalTier: 0 | 1 | 2 | 3 | 4;
  thermalState: 'optimal' | 'scaling' | 'warm' | 'hot' | 'throttled';
  bgUpdateStride: number;
  particleDensityScale: number;
  cachedTexturesCount: number;
  cachedMemoryMb: number;
  antiAliasing: AntiAliasingMode;
  effectiveAntiAliasing: 'off' | 'fxaa' | 'msaa_native' | 'msaa_fbo' | 'msaa+fxaa';
  preset: GraphicsQualityPreset;
  configuredShadows: boolean;
  shadowsEnabled: boolean;
  shadowReason: 'active' | 'theme_disabled' | 'user_off' | 'preset_off' | 'thermal_throttled';
  postProcessingQuality: PostProcessingQuality;
  bottleneckHint:
    | 'balanced'
    | 'cpu_draw_calls'
    | 'gpu_fillrate'
    | 'gpu_shaders_tris'
    | 'thermal_throttle';
  rendererMode: 'webgl2' | 'software';
  jsHeapMb: number | null;
}

export interface GameSettings {
  roundDuration: number; // seconds, 0 = unlimited, default 180 (3:00)
  roundsToWin: number; // 1, 3, or 5
  suddenDeath: boolean;
  eggSpawnRate: 'rare' | 'normal' | 'abundant';
  theme: ArenaTheme;
  sfxVolume: number;
  musicVolume: number;
  showScanlines: boolean;
  language: 'pt' | 'en';
  arenaMode: 'standard' | 'clean'; // 'standard' (com blocos) ou 'clean' (sem blocos, apenas divisas e pilares)
  arenaSize: 15 | 17 | 19 | 21; // Tamanhos escaláveis
  customItems: Record<PowerUpType, number>; // Quantidades por item (máximo 30 total)
  // Opções Gráficas (Qualidade & Desempenho)
  graphicsPreset: GraphicsQualityPreset;
  antiAliasing: AntiAliasingMode;
  targetFps: TargetFps;
  particleQuality: 'low' | 'high';
  dynamicResolution: boolean;
  resolutionScale: number;
  shadowsEnabled: boolean;
  postProcessingQuality: PostProcessingQuality;
  showPerformanceMonitor: boolean;
  uiTheme: 'light' | 'dark';
  bombsDestroyItems?: boolean;
  storyAutoFitArenaCamera?: boolean;
}

export const DEFAULT_CUSTOM_ITEMS: Record<PowerUpType, number> = {
  bomb_up: 5,
  fire_up: 5,
  speed_up: 4,
  bomb_kick: 2,
  bomb_throw: 2,
  punch: 2,
  full_fire: 1,
  heart: 1,
  egg: 4,
  pierce_bomb: 1,
  rubber_bomb: 0,
  skull: 1,
  remote_bomb: 0,
  vest: 0,
};


export type GameScreen =
  | 'title'
  | 'mode_select'
  | 'slot_setup'
  | 'setup'
  | 'character_select'
  | 'match_config'
  | 'arena_select'
  | 'dm_arena_select'
  | 'battle'
  | 'test_room'
  | 'round_victory'
  | 'battle_champion'
  | 'round_over'
  | 'match_over'
  | 'deathmatch_setup'
  | 'deathmatch_battle'
  | 'deathmatch_victory'
  | 'online_lobby'
  | 'story_setup'
  | 'story_bridge'
  | 'story_play';
