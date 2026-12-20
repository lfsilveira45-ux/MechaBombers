import { sessionCoordinator } from '../core/sessionCoordinator';
import { getActiveAudioVoiceCount } from './audioContext';
import { sound } from './soundEngine';
import { subscribeGameAudio, type GameAudioEvent } from '../game/events/gameAudioEvents';

let bridgeInitialized = false;
let unsubAudio: (() => void) | null = null;
let unsubVoiceStats: (() => void) | null = null;

function handleGameAudioEvent(event: GameAudioEvent): void {
  switch (event.type) {
    case 'whistle_start':
      sound.playWhistleStart();
      break;
    case 'hurry_up':
      sound.playHurryUp();
      break;
    case 'victory_fanfare':
      sound.playVictoryFanfare();
      break;
    case 'player_die':
      sound.playPlayerDie();
      break;
    case 'character_damage':
      sound.playCharacterDamage();
      break;
    case 'punch_swing':
      sound.playPunchSwing();
      break;
    case 'punch_impact':
      sound.playPunchImpact();
      break;
    case 'glove_grab':
      sound.playGloveGrab();
      break;
    case 'glove_throw':
      sound.playGloveThrow();
      break;
    case 'bomb_drop':
      sound.playBombDrop();
      break;
    case 'bomb_kick':
      sound.playBombKick();
      break;
    case 'bomb_bounce':
      sound.playBombBounce();
      break;
    case 'explosion':
      sound.playExplosion();
      break;
    case 'item_pickup':
      sound.playItemPickup();
      break;
    case 'mount_pickup':
      sound.playMountPickup();
      break;
    case 'mount_hit':
      sound.playMountHit();
      break;
    case 'mount_death':
      sound.playMountDeath();
      break;
    case 'mount_ability':
      sound.playMountAbility(event.mountType);
      break;
    case 'mount_projectile_missile':
      sound.playMountProjectileMissile(event.delaySec);
      break;
    case 'missile_jet_thrust':
      sound.playMissileJetThrust(event.delaySec);
      break;
    case 'mount_projectile_plasma':
      sound.playMountProjectilePlasma();
      break;
    case 'mount_projectile_frost':
      sound.playMountProjectileFrost();
      break;
    case 'frost_freeze':
      sound.playFrostFreeze();
      break;
    case 'special_ability':
      sound.playSpecialAbility(event.characterId);
      break;
    case 'clamp_grab':
      sound.playClampGrab();
      break;
    case 'clamp_throw':
      sound.playClampThrow();
      break;
    case 'hopper_land':
      sound.playHopperLand();
      break;
    case 'nova_meteor_impact':
      sound.playNovaMeteorImpact();
      break;
    case 'falling_block_impact':
      sound.playFallingBlockImpact();
      break;
    case 'spawn_warning':
      sound.playSpawnWarning(event.kind);
      break;
    case 'tower_crystal_overload':
      sound.playTowerCrystalOverload();
      break;
    case 'tower_crystal_explosion':
      sound.playTowerCrystalExplosion();
      break;
    case 'scenario_variant':
      sound.playScenarioVariant(event.theme);
      break;
    case 'menu_select':
      sound.playMenuSelect();
      break;
    case 'music_start':
      sound.startMusic(event.track, event.theme);
      break;
    case 'music_stop':
      sound.stopMusic();
      break;
  }
}

export function initGameAudioBridge(): void {
  if (bridgeInitialized) return;
  bridgeInitialized = true;
  unsubAudio = subscribeGameAudio(handleGameAudioEvent);
  unsubVoiceStats = sessionCoordinator.registerAudioVoiceStatsProvider(getActiveAudioVoiceCount);
}

export function disposeGameAudioBridge(): void {
  if (!bridgeInitialized) return;
  bridgeInitialized = false;
  unsubAudio?.();
  unsubVoiceStats?.();
  unsubAudio = null;
  unsubVoiceStats = null;
}

/**
 * Clean audio control facade for UI & settings hooks.
 */
export const uiAudio = {
  playHover: () => sound.playMenuHover(),
  playMove: () => sound.playMenuMove(),
  playSelect: () => sound.playMenuSelect(),
  playCancel: () => sound.playMenuCancel(),
  playTitleStart: () => sound.playTitleStart(),
  startMusic: (track: string, theme?: string) => sound.startMusic(track, theme),
  stopMusic: () => sound.stopMusic(),
  setMusicVolume: (vol: number) => sound.setMusicVolume(vol),
  setSfxVolume: (vol: number) => sound.setSfxVolume(vol),
};
