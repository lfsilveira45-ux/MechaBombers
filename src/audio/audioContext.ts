import { SoundEventId, SoundEventConfig, DEFAULT_SOUND_CONFIGS } from './audioTypes';

export class AudioContextManager {
  public ctx: AudioContext | null = null;
  public sfxGain: GainNode | null = null;
  public musicGain: GainNode | null = null;
  public sfxVolume = 0.8;
  public musicVolume = 0.5;
  public isMuted = false;

  public soundConfigs: Record<SoundEventId, SoundEventConfig>;
  public customAudioCache: Map<string, HTMLAudioElement> = new Map();
  public sharedNoiseBuffer: AudioBuffer | null = null;

  constructor() {
    const initialConfigs: Record<string, SoundEventConfig> = {};
    DEFAULT_SOUND_CONFIGS.forEach((cfg) => {
      initialConfigs[cfg.id] = { ...cfg };
    });

    try {
      const savedMusic = localStorage.getItem('mb_music_volume');
      if (savedMusic !== null) {
        const val = parseFloat(savedMusic);
        if (!isNaN(val)) this.musicVolume = Math.max(0, Math.min(1, val));
      }
      const savedSfx = localStorage.getItem('mb_sfx_volume');
      if (savedSfx !== null) {
        const val = parseFloat(savedSfx);
        if (!isNaN(val)) this.sfxVolume = Math.max(0, Math.min(1, val));
      }
      const savedConfigs = localStorage.getItem('mb_audio_studio_configs');
      if (savedConfigs) {
        const parsed = JSON.parse(savedConfigs) as Record<string, Partial<SoundEventConfig>>;
        Object.keys(parsed).forEach((key) => {
          const evtId = key as SoundEventId;
          if (initialConfigs[evtId]) {
            initialConfigs[evtId] = {
              ...initialConfigs[evtId],
              ...parsed[evtId],
            };
          }
        });
      }
    } catch {
      // Ignore storage access errors in restricted iframe or headless mode
    }

    this.soundConfigs = initialConfigs as Record<SoundEventId, SoundEventConfig>;
  }

  public initContext() {
    if (typeof window === 'undefined') return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4.0, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.25, this.ctx.currentTime);

      this.sfxGain.connect(compressor);
      this.musicGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (!this.sharedNoiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 2.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.sharedNoiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public startSharedNoiseSlice(
    dest: AudioNode,
    t: number,
    dur: number
  ): AudioBufferSourceNode | null {
    if (!this.ctx || !this.sharedNoiseBuffer) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuffer;
    const bufDur = this.sharedNoiseBuffer.duration;
    let offset = 0;
    if (dur >= bufDur) {
      src.loop = true;
    } else {
      offset = Math.random() * Math.max(0.01, bufDur - dur - 0.02);
    }
    src.connect(dest);
    src.start(t, offset, dur);
    return src;
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('mb_sfx_volume', String(this.sfxVolume));
    } catch {
      // Ignore storage errors
    }
    if (this.sfxGain) {
      this.sfxGain.gain.value = this.isMuted ? 0 : this.sfxVolume;
    }
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('mb_music_volume', String(this.musicVolume));
    } catch {
      // Ignore storage errors
    }
    if (this.musicGain) {
      this.musicGain.gain.value = this.isMuted ? 0 : this.musicVolume;
    }
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.sfxGain) this.sfxGain.gain.value = this.isMuted ? 0 : this.sfxVolume;
    if (this.musicGain) this.musicGain.gain.value = this.isMuted ? 0 : this.musicVolume;
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public getSoundConfigs(): SoundEventConfig[] {
    return Object.values(this.soundConfigs);
  }

  public getSoundConfig(id: SoundEventId): SoundEventConfig {
    return this.soundConfigs[id] || DEFAULT_SOUND_CONFIGS.find((c) => c.id === id)!;
  }

  public updateSoundConfig(id: SoundEventId, partial: Partial<SoundEventConfig>) {
    if (!this.soundConfigs[id]) return;
    this.soundConfigs[id] = {
      ...this.soundConfigs[id],
      ...partial,
    };
    this.saveSoundConfigsToStorage();
  }

  public resetSoundConfig(id: SoundEventId) {
    const def = DEFAULT_SOUND_CONFIGS.find((c) => c.id === id);
    if (def) {
      this.soundConfigs[id] = { ...def };
      this.saveSoundConfigsToStorage();
    }
  }

  public resetAllSoundConfigs() {
    DEFAULT_SOUND_CONFIGS.forEach((cfg) => {
      this.soundConfigs[cfg.id] = { ...cfg };
    });
    this.saveSoundConfigsToStorage();
  }

  public exportSoundConfigsJSON(): string {
    return JSON.stringify(this.soundConfigs, null, 2);
  }

  public importSoundConfigsJSON(jsonStr: string): boolean {
    try {
      const parsed = JSON.parse(jsonStr) as Record<string, SoundEventConfig>;
      Object.keys(parsed).forEach((k) => {
        const id = k as SoundEventId;
        if (this.soundConfigs[id]) {
          this.soundConfigs[id] = {
            ...this.soundConfigs[id],
            ...parsed[id],
          };
        }
      });
      this.saveSoundConfigsToStorage();
      return true;
    } catch (err) {
      console.warn('Failed to import sound configurations:', err);
      return false;
    }
  }

  private saveSoundConfigsToStorage() {
    try {
      localStorage.setItem('mb_audio_studio_configs', JSON.stringify(this.soundConfigs));
    } catch {
      // Ignore storage errors
    }
  }

  public playCustomOrFallback(id: SoundEventId, synthFn: (pitch: number, gain: number) => void) {
    this.initContext();
    if (this.isMuted) return;

    const cfg = this.soundConfigs[id];
    const pitch = cfg ? cfg.pitchMultiplier : 1.0;
    const gain = cfg ? cfg.volumeGain : 1.0;

    if (cfg && cfg.useCustom && cfg.customUrl && typeof Audio !== 'undefined') {
      try {
        let audio = this.customAudioCache.get(cfg.customUrl);
        if (!audio) {
          audio = new Audio(cfg.customUrl);
          this.customAudioCache.set(cfg.customUrl, audio);
        }
        audio.volume = Math.max(0, Math.min(1, this.sfxVolume * gain));
        audio.playbackRate = Math.max(0.2, Math.min(3.0, pitch));
        audio.currentTime = 0;
        audio.play().catch(() => {
          synthFn(pitch, gain);
        });
        return;
      } catch {
        // Fallback to synth
      }
    }

    synthFn(pitch, gain);
  }
}
