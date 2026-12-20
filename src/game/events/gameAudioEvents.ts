import { createEventBus } from '../../core/eventBus';

export type GameAudioEvent =
  | { type: 'whistle_start' }
  | { type: 'hurry_up' }
  | { type: 'victory_fanfare' }
  | { type: 'player_die' }
  | { type: 'character_damage' }
  | { type: 'punch_swing' }
  | { type: 'punch_impact' }
  | { type: 'glove_grab' }
  | { type: 'glove_throw' }
  | { type: 'bomb_drop' }
  | { type: 'bomb_kick' }
  | { type: 'bomb_bounce' }
  | { type: 'explosion' }
  | { type: 'item_pickup' }
  | { type: 'mount_pickup' }
  | { type: 'mount_hit' }
  | { type: 'mount_death' }
  | { type: 'mount_ability'; mountType?: string }
  | { type: 'mount_projectile_missile'; delaySec?: number }
  | { type: 'missile_jet_thrust'; delaySec?: number }
  | { type: 'mount_projectile_plasma' }
  | { type: 'mount_projectile_frost' }
  | { type: 'frost_freeze' }
  | { type: 'special_ability'; characterId: string }
  | { type: 'clamp_grab' }
  | { type: 'clamp_throw' }
  | { type: 'hopper_land' }
  | { type: 'nova_meteor_impact' }
  | { type: 'falling_block_impact' }
  | { type: 'spawn_warning'; kind: 'item' | 'egg' }
  | { type: 'tower_crystal_overload' }
  | { type: 'tower_crystal_explosion' }
  | { type: 'scenario_variant'; theme?: string }
  | { type: 'menu_select' }
  | { type: 'music_start'; track: string; theme?: string }
  | { type: 'music_stop' };

const gameAudioBus = createEventBus<GameAudioEvent>();

export function emitGameAudio(event: GameAudioEvent): void {
  gameAudioBus.emit(event);
}

export function subscribeGameAudio(listener: (event: GameAudioEvent) => void): () => void {
  return gameAudioBus.subscribe(listener);
}

const EV_WHISTLE_START: GameAudioEvent = { type: 'whistle_start' };
const EV_HURRY_UP: GameAudioEvent = { type: 'hurry_up' };
const EV_VICTORY_FANFARE: GameAudioEvent = { type: 'victory_fanfare' };
const EV_PLAYER_DIE: GameAudioEvent = { type: 'player_die' };
const EV_CHARACTER_DAMAGE: GameAudioEvent = { type: 'character_damage' };
const EV_PUNCH_SWING: GameAudioEvent = { type: 'punch_swing' };
const EV_PUNCH_IMPACT: GameAudioEvent = { type: 'punch_impact' };
const EV_GLOVE_GRAB: GameAudioEvent = { type: 'glove_grab' };
const EV_GLOVE_THROW: GameAudioEvent = { type: 'glove_throw' };
const EV_BOMB_DROP: GameAudioEvent = { type: 'bomb_drop' };
const EV_BOMB_KICK: GameAudioEvent = { type: 'bomb_kick' };
const EV_BOMB_BOUNCE: GameAudioEvent = { type: 'bomb_bounce' };
const EV_EXPLOSION: GameAudioEvent = { type: 'explosion' };
const EV_ITEM_PICKUP: GameAudioEvent = { type: 'item_pickup' };
const EV_MOUNT_PICKUP: GameAudioEvent = { type: 'mount_pickup' };
const EV_MOUNT_HIT: GameAudioEvent = { type: 'mount_hit' };
const EV_MOUNT_DEATH: GameAudioEvent = { type: 'mount_death' };
const EV_MOUNT_PLASMA: GameAudioEvent = { type: 'mount_projectile_plasma' };
const EV_MOUNT_FROST: GameAudioEvent = { type: 'mount_projectile_frost' };
const EV_FROST_FREEZE: GameAudioEvent = { type: 'frost_freeze' };
const EV_CLAMP_GRAB: GameAudioEvent = { type: 'clamp_grab' };
const EV_CLAMP_THROW: GameAudioEvent = { type: 'clamp_throw' };
const EV_HOPPER_LAND: GameAudioEvent = { type: 'hopper_land' };
const EV_NOVA_IMPACT: GameAudioEvent = { type: 'nova_meteor_impact' };
const EV_FALLING_BLOCK_IMPACT: GameAudioEvent = { type: 'falling_block_impact' };
const EV_SPAWN_WARN_ITEM: GameAudioEvent = { type: 'spawn_warning', kind: 'item' };
const EV_SPAWN_WARN_EGG: GameAudioEvent = { type: 'spawn_warning', kind: 'egg' };
const EV_TOWER_OVERLOAD: GameAudioEvent = { type: 'tower_crystal_overload' };
const EV_TOWER_EXPLOSION: GameAudioEvent = { type: 'tower_crystal_explosion' };
const EV_MENU_SELECT: GameAudioEvent = { type: 'menu_select' };
const EV_MUSIC_STOP: GameAudioEvent = { type: 'music_stop' };

/**
 * Drop-in decoupled audio event emitter for pure simulation & networking layers.
 * Emits zero-allocation semantic gameplay events consumed by the audio bridge.
 */
export const gameAudioEvents = {
  playWhistleStart: () => gameAudioBus.emit(EV_WHISTLE_START),
  playHurryUp: () => gameAudioBus.emit(EV_HURRY_UP),
  playVictoryFanfare: () => gameAudioBus.emit(EV_VICTORY_FANFARE),
  playPlayerDie: () => gameAudioBus.emit(EV_PLAYER_DIE),
  playCharacterDamage: () => gameAudioBus.emit(EV_CHARACTER_DAMAGE),
  playPunchSwing: () => gameAudioBus.emit(EV_PUNCH_SWING),
  playPunchImpact: () => gameAudioBus.emit(EV_PUNCH_IMPACT),
  playGloveGrab: () => gameAudioBus.emit(EV_GLOVE_GRAB),
  playGloveThrow: () => gameAudioBus.emit(EV_GLOVE_THROW),
  playBombDrop: () => gameAudioBus.emit(EV_BOMB_DROP),
  playBombKick: () => gameAudioBus.emit(EV_BOMB_KICK),
  playBombBounce: () => gameAudioBus.emit(EV_BOMB_BOUNCE),
  playExplosion: () => gameAudioBus.emit(EV_EXPLOSION),
  playItemPickup: () => gameAudioBus.emit(EV_ITEM_PICKUP),
  playMountPickup: () => gameAudioBus.emit(EV_MOUNT_PICKUP),
  playMountHit: () => gameAudioBus.emit(EV_MOUNT_HIT),
  playMountDeath: () => gameAudioBus.emit(EV_MOUNT_DEATH),
  playMountAbility: (mountType?: string) =>
    gameAudioBus.emit({ type: 'mount_ability', mountType }),
  playMountProjectileMissile: (delaySec = 0) =>
    gameAudioBus.emit({ type: 'mount_projectile_missile', delaySec }),
  playMissileJetThrust: (delaySec = 0) =>
    gameAudioBus.emit({ type: 'missile_jet_thrust', delaySec }),
  playMountProjectilePlasma: () => gameAudioBus.emit(EV_MOUNT_PLASMA),
  playMountProjectileFrost: () => gameAudioBus.emit(EV_MOUNT_FROST),
  playFrostFreeze: () => gameAudioBus.emit(EV_FROST_FREEZE),
  playSpecialAbility: (characterId: string) =>
    gameAudioBus.emit({ type: 'special_ability', characterId }),
  playClampGrab: () => gameAudioBus.emit(EV_CLAMP_GRAB),
  playClampThrow: () => gameAudioBus.emit(EV_CLAMP_THROW),
  playHopperLand: () => gameAudioBus.emit(EV_HOPPER_LAND),
  playNovaMeteorImpact: () => gameAudioBus.emit(EV_NOVA_IMPACT),
  playFallingBlockImpact: () => gameAudioBus.emit(EV_FALLING_BLOCK_IMPACT),
  playSpawnWarning: (kind: 'item' | 'egg') =>
    gameAudioBus.emit(kind === 'egg' ? EV_SPAWN_WARN_EGG : EV_SPAWN_WARN_ITEM),
  playTowerCrystalOverload: () => gameAudioBus.emit(EV_TOWER_OVERLOAD),
  playTowerCrystalExplosion: () => gameAudioBus.emit(EV_TOWER_EXPLOSION),
  playScenarioVariant: (theme?: string) =>
    gameAudioBus.emit({ type: 'scenario_variant', theme }),
  playMenuSelect: () => gameAudioBus.emit(EV_MENU_SELECT),
  startMusic: (track: string, theme?: string) =>
    gameAudioBus.emit({ type: 'music_start', track, theme }),
  stopMusic: () => gameAudioBus.emit(EV_MUSIC_STOP),
};
