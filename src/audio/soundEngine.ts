/**
 * MechaBombers - High-Fidelity Audio Engine & Sound Studio Facade
 * Composes AudioContextManager, SfxSynthesizer, and MusicSequencer.
 */
import { AudioContextManager } from './audioContext';
import { SfxSynthesizer } from './sfxSynthesizer';
import { MusicSequencer } from './musicTracks';
import type { SoundCategory, SoundEventId, SoundEventConfig } from './audioTypes';
import { DEFAULT_SOUND_CONFIGS } from './audioTypes';

export type { SoundCategory, SoundEventId, SoundEventConfig };
export { DEFAULT_SOUND_CONFIGS };

class SoundEngine {
  private contextManager = new AudioContextManager();
  private sfx = new SfxSynthesizer(this.contextManager);
  private music = new MusicSequencer(this.contextManager);

  public setSfxVolume(vol: number) {
    this.contextManager.setSfxVolume(vol);
  }

  public setMusicVolume(vol: number) {
    this.contextManager.setMusicVolume(vol);
  }

  public getMusicVolume(): number {
    return this.contextManager.getMusicVolume();
  }

  public getSfxVolume(): number {
    return this.contextManager.getSfxVolume();
  }

  public toggleMute(): boolean {
    return this.contextManager.toggleMute();
  }

  public getMuted(): boolean {
    return this.contextManager.getMuted();
  }

  public getSoundConfigs(): SoundEventConfig[] {
    return this.contextManager.getSoundConfigs();
  }

  public getSoundConfig(id: SoundEventId): SoundEventConfig {
    return this.contextManager.getSoundConfig(id);
  }

  public updateSoundConfig(id: SoundEventId, partial: Partial<SoundEventConfig>) {
    this.contextManager.updateSoundConfig(id, partial);
  }

  public resetSoundConfig(id: SoundEventId) {
    this.contextManager.resetSoundConfig(id);
  }

  public resetAllSoundConfigs() {
    this.contextManager.resetAllSoundConfigs();
  }

  public exportSoundConfigsJSON(): string {
    return this.contextManager.exportSoundConfigsJSON();
  }

  public importSoundConfigsJSON(jsonStr: string): boolean {
    return this.contextManager.importSoundConfigsJSON(jsonStr);
  }

  public playMenuHover() {
    this.sfx.playMenuHover();
  }

  public playMenuMove() {
    this.sfx.playMenuMove();
  }

  public playMenuSelect() {
    this.sfx.playMenuSelect();
  }

  public playMenuCancel() {
    this.sfx.playMenuCancel();
  }

  public playTitleStart() {
    this.sfx.playTitleStart();
  }

  public playPunchSwing() {
    this.sfx.playPunchSwing();
  }

  public playPunchImpact() {
    this.sfx.playPunchImpact();
  }

  public playCharacterDamage() {
    this.sfx.playCharacterDamage();
  }

  public playPlayerDie() {
    this.sfx.playPlayerDie();
  }

  public playBombDrop() {
    this.sfx.playBombDrop();
  }

  public playBombKick() {
    this.sfx.playBombKick();
  }

  public playBombBounce() {
    this.sfx.playBombBounce();
  }

  public playExplosion() {
    this.sfx.playExplosion();
  }

  public playItemPickup() {
    this.sfx.playItemPickup();
  }

  public playMountPickup() {
    this.sfx.playMountPickup();
  }

  public playMountHit() {
    this.sfx.playMountHit();
  }

  public playMountDeath() {
    this.sfx.playMountDeath();
  }

  public playMountAbility() {
    this.sfx.playMountAbility();
  }

  public playSpecialAbility(characterId?: string) {
    this.sfx.playSpecialAbility(characterId);
  }

  public playHurryUp() {
    this.sfx.playHurryUp();
  }

  public playWhistleStart() {
    this.sfx.playWhistleStart();
  }

  public playFallingBlockImpact() {
    this.sfx.playFallingBlockImpact();
  }

  public playVictoryFanfare() {
    this.sfx.playVictoryFanfare();
  }

  public playDefeatFanfare() {
    this.sfx.playDefeatFanfare();
  }

  public startMusic(track: string, theme?: string) {
    this.music.startMusic(track, theme);
  }

  public stopMusic() {
    this.music.stopMusic();
  }
}

export const sound = new SoundEngine();
