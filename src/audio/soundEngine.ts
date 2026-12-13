/**
 * MechaBombers - High-Fidelity Audio Engine & Sound Studio Facade
 * Composes AudioContextManager, SfxSynthesizer, and MusicSequencer.
 */
import { AudioContextManager, PlayableAudioParams } from './audioContext';
import { SfxSynthesizer } from './sfxSynthesizer';
import { MusicSequencer, resolveTrackNameFromBgmId } from './musicTracks';
import type {
  AudioEnvironmentId,
  CustomSoundVariant,
  SoundCategory,
  SoundEventConfig,
  SoundEventId,
} from './audioTypes';
import { AUDIO_ENVIRONMENTS, DEFAULT_SOUND_CONFIGS } from './audioTypes';

export type {
  AudioEnvironmentId,
  CustomSoundVariant,
  SoundCategory,
  SoundEventConfig,
  SoundEventId,
};
export { AUDIO_ENVIRONMENTS, DEFAULT_SOUND_CONFIGS };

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

  public getCustomVariants(): CustomSoundVariant[] {
    return this.contextManager.getCustomVariants();
  }

  public getVariantsFor(parentId: SoundEventId): CustomSoundVariant[] {
    return this.contextManager.getVariantsFor(parentId);
  }

  public getVariantsByEnvironment(
    envId: AudioEnvironmentId,
    slotKind?: 'music' | 'scenario'
  ): CustomSoundVariant[] {
    return this.contextManager.getVariantsByEnvironment(envId, slotKind);
  }

  public addCustomVariant(input: Omit<CustomSoundVariant, 'uid'>): CustomSoundVariant {
    return this.contextManager.addCustomVariant(input);
  }

  public updateCustomVariant(uid: string, partial: Partial<CustomSoundVariant>): void {
    this.contextManager.updateCustomVariant(uid, partial);
  }

  public removeCustomVariant(uid: string): void {
    this.contextManager.removeCustomVariant(uid);
  }

  public exportSoundConfigsJSON(): string {
    return this.contextManager.exportSoundConfigsJSON();
  }

  public importSoundConfigsJSON(jsonStr: string): boolean {
    return this.contextManager.importSoundConfigsJSON(jsonStr);
  }

  public playByEventId(id: SoundEventId, specificEntry?: PlayableAudioParams) {
    if (id.startsWith('bgm_')) {
      const { track, theme } = resolveTrackNameFromBgmId(id);
      this.music.startMusic(track, theme, specificEntry);
      return;
    }
    this.sfx.playByEventId(id, specificEntry);
  }

  public playCustomVariantEntry(variant: CustomSoundVariant) {
    if (variant.parentId.startsWith('bgm_')) {
      const { track, theme } = resolveTrackNameFromBgmId(variant.parentId);
      this.music.startMusic(track, theme, {
        pitchMultiplier: variant.pitchMultiplier,
        volumeGain: variant.volumeGain,
        useCustom: variant.useCustom,
        customUrl: variant.customUrl,
        waveType: variant.waveType,
      });
      return;
    }
    this.sfx.playCustomVariantEntry(variant);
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

  public playFrostFreeze() {
    this.sfx.playFrostFreeze();
  }

  public playGloveGrab() {
    this.sfx.playGloveGrab();
  }

  public playGloveThrow() {
    this.sfx.playGloveThrow();
  }

  public playClampGrab() {
    this.sfx.playClampGrab();
  }

  public playClampThrow() {
    this.sfx.playClampThrow();
  }

  public playHopperLand() {
    this.sfx.playHopperLand();
  }

  public playNovaMeteorImpact() {
    this.sfx.playNovaMeteorImpact();
  }

  public playTowerCrystalOverload() {
    this.sfx.playTowerCrystalOverload();
  }

  public playTowerCrystalExplosion() {
    this.sfx.playTowerCrystalExplosion();
  }

  public playMountAbility(mountType?: string) {
    this.sfx.playMountAbility(mountType);
  }

  public playMountProjectileMissile(delaySec = 0) {
    this.sfx.playMountProjectileMissile(delaySec);
  }

  public playMissileJetThrust(delaySec = 0) {
    this.sfx.playMissileJetThrust(delaySec);
  }

  public playMountProjectilePlasma() {
    this.sfx.playMountProjectilePlasma();
  }

  public playMountProjectileFrost() {
    this.sfx.playMountProjectileFrost();
  }

  public playScenarioZombieGroan() {
    this.sfx.playScenarioZombieGroan();
  }

  public playScenarioClawScrape() {
    this.sfx.playScenarioClawScrape();
  }

  public playScenarioVolcanoEruption() {
    this.sfx.playScenarioVolcanoEruption();
  }

  public playAmbient(theme?: string) {
    this.sfx.playAmbient(theme);
  }

  public playScenarioVariant(theme?: string) {
    this.sfx.playScenarioVariant(theme);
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

  public playSpawnWarning(kind: 'item' | 'egg') {
    this.sfx.playSpawnWarning(kind);
  }

  public startMusic(track: string, theme?: string) {
    this.music.startMusic(track, theme);
  }

  public stopMusic() {
    this.music.stopMusic();
  }

  public isMusicPlaying(): boolean {
    return this.music.isPlaying();
  }
}

export const sound = new SoundEngine();
