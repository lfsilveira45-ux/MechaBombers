import {
  SoundEventId,
  SoundEventConfig,
  CustomSoundVariant,
  AudioEnvironmentId,
  DEFAULT_SOUND_CONFIGS,
} from './audioTypes';

const EVENT_DEBOUNCE_MS: Partial<Record<SoundEventId, number>> = {};

const VARIANTS_STORAGE_KEY = 'mb_audio_custom_variants';
const CONFIGS_STORAGE_KEY = 'mb_audio_studio_configs';
const AUDIO_PACK_VERSION_KEY = 'mb_audio_pack_version';
const CURRENT_AUDIO_PACK_VERSION = '2';

let activeGlobalVoices = 0;
let activeVoiceProvider: (() => number) | null = null;

export function getActiveAudioVoiceCount(): number {
  return activeVoiceProvider ? activeVoiceProvider() : activeGlobalVoices;
}

export interface PlayableAudioParams {
  pitchMultiplier: number;
  volumeGain: number;
  useCustom: boolean;
  customUrl?: string;
  waveType?: OscillatorType;
}

export class AudioContextManager {
  public ctx: AudioContext | null = null;
  public sfxGain: GainNode | null = null;
  public musicGain: GainNode | null = null;
  public sfxVolume = 0.8;
  public musicVolume = 0.5;
  public isMuted = false;

  public soundConfigs: Record<SoundEventId, SoundEventConfig>;
  public customVariants: CustomSoundVariant[] = [];
  public customAudioCache: Map<string, HTMLAudioElement> = new Map();
  private decodedBufferCache: Map<string, AudioBuffer> = new Map();
  private pendingBufferDecodes: Map<string, Promise<AudioBuffer | null>> = new Map();
  private defaultPackPreloaded = false;
  public sharedNoiseBuffer: AudioBuffer | null = null;
  private lastEventMs: Partial<Record<SoundEventId, number>> = {};
  private readonly activeVoiceEndTimes: number[] = [];
  private wasRunningBeforeHide = false;
  private visibilityListenerBound = false;
  private onMusicVolumeChangeListeners: Array<() => void> = [];

  constructor() {
    const initialConfigs: Record<string, SoundEventConfig> = {};
    DEFAULT_SOUND_CONFIGS.forEach((cfg) => {
      initialConfigs[cfg.id] = { enabled: true, ...cfg };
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
      const savedPackVer = localStorage.getItem(AUDIO_PACK_VERSION_KEY);
      const shouldAdoptNewDefaults = savedPackVer !== CURRENT_AUDIO_PACK_VERSION;

      const savedConfigs = localStorage.getItem(CONFIGS_STORAGE_KEY);
      if (savedConfigs) {
        const parsed = JSON.parse(savedConfigs) as Record<string, Partial<SoundEventConfig>>;
        Object.keys(parsed).forEach((key) => {
          const evtId = key as SoundEventId;
          if (initialConfigs[evtId]) {
            const defCfg = initialConfigs[evtId];
            const savedEntry = parsed[evtId];
            const adoptDefaultUrl =
              shouldAdoptNewDefaults &&
              Boolean(defCfg.useCustom && defCfg.customUrl) &&
              !savedEntry.useCustom;

            initialConfigs[evtId] = {
              ...defCfg,
              ...savedEntry,
              useCustom: adoptDefaultUrl ? defCfg.useCustom : (savedEntry.useCustom ?? defCfg.useCustom),
              customUrl: adoptDefaultUrl ? defCfg.customUrl : (savedEntry.customUrl ?? defCfg.customUrl),
              // Keep structural organization & updated names fresh from code definitions
              namePt: defCfg.namePt,
              nameEn: defCfg.nameEn,
              category: defCfg.category,
              environmentId: defCfg.environmentId,
              slotKind: defCfg.slotKind,
            };
          }
        });
      }

      if (shouldAdoptNewDefaults) {
        localStorage.setItem(AUDIO_PACK_VERSION_KEY, CURRENT_AUDIO_PACK_VERSION);
        localStorage.setItem(CONFIGS_STORAGE_KEY, JSON.stringify(initialConfigs));
      }

      const savedVariants = localStorage.getItem(VARIANTS_STORAGE_KEY);
      if (savedVariants) {
        const parsedVars = JSON.parse(savedVariants) as CustomSoundVariant[];
        if (Array.isArray(parsedVars)) {
          this.customVariants = parsedVars.filter((v) => v && typeof v.uid === 'string');
        }
      }
    } catch {
      // Ignore storage access errors in restricted iframe or headless mode
    }

    this.soundConfigs = initialConfigs as Record<SoundEventId, SoundEventConfig>;
    activeVoiceProvider = () => this.getActiveVoiceCount();
  }

  public onMusicVolumeChange(listener: () => void): () => void {
    this.onMusicVolumeChangeListeners.push(listener);
    return () => {
      this.onMusicVolumeChangeListeners = this.onMusicVolumeChangeListeners.filter(
        (fn) => fn !== listener
      );
    };
  }

  private notifyMusicVolumeChanged(): void {
    for (let i = 0; i < this.onMusicVolumeChangeListeners.length; i++) {
      this.onMusicVolumeChangeListeners[i]();
    }
  }

  private pruneVoices(): void {
    const now = this.ctx ? this.ctx.currentTime : 0;
    for (let i = this.activeVoiceEndTimes.length - 1; i >= 0; i--) {
      if (this.activeVoiceEndTimes[i] <= now) {
        const last = this.activeVoiceEndTimes.pop()!;
        if (i < this.activeVoiceEndTimes.length) {
          this.activeVoiceEndTimes[i] = last;
        }
      }
    }
    activeGlobalVoices = this.activeVoiceEndTimes.length;
  }

  public recordVoiceEnd(endTimeSec: number): void {
    if (!this.ctx) return;
    if (this.activeVoiceEndTimes.length > 16) {
      this.pruneVoices();
    }
    this.activeVoiceEndTimes.push(Math.max(this.ctx.currentTime + 0.02, endTimeSec));
    activeGlobalVoices = this.activeVoiceEndTimes.length;
  }

  public getActiveVoiceCount(): number {
    this.pruneVoices();
    return this.activeVoiceEndTimes.length;
  }

  private instrumentContextNodes(ctx: AudioContext): void {
    const self = this;
    const origCreateOsc = ctx.createOscillator.bind(ctx);
    ctx.createOscillator = (() => {
      const osc = origCreateOsc();
      const origStop = osc.stop.bind(osc);
      osc.stop = (when?: number) => {
        self.recordVoiceEnd(when !== undefined ? when : ctx.currentTime + 0.05);
        return origStop(when);
      };
      return osc;
    }) as typeof ctx.createOscillator;

    const origCreateBuf = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = (() => {
      const src = origCreateBuf();
      const origStart = src.start.bind(src);
      src.start = (when?: number, offset?: number, duration?: number) => {
        const startT = when !== undefined ? when : ctx.currentTime;
        const dur = duration !== undefined ? duration : 0.85;
        self.recordVoiceEnd(startT + dur);
        return origStart(when, offset, duration);
      };
      return src;
    }) as typeof ctx.createBufferSource;
  }

  public initContext() {
    if (typeof window === 'undefined') return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.instrumentContextNodes(this.ctx);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.isMuted ? 0 : this.sfxVolume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.isMuted ? 0 : this.musicVolume;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-8, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(2.5, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.sfxGain.connect(compressor);
      this.musicGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (!this.visibilityListenerBound && typeof document !== 'undefined') {
      this.visibilityListenerBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.wasRunningBeforeHide = this.ctx.state === 'running';
          if (this.wasRunningBeforeHide) {
            this.ctx.suspend().catch(() => {});
          }
        } else if (this.wasRunningBeforeHide && this.ctx.state === 'suspended') {
          this.wasRunningBeforeHide = false;
          this.ctx.resume().catch(() => {});
        }
      });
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

    if (this.ctx.state === 'suspended' && (typeof document === 'undefined' || !document.hidden)) {
      this.ctx.resume().catch(() => {});
    }

    if (!this.defaultPackPreloaded && this.ctx && typeof fetch !== 'undefined') {
      this.defaultPackPreloaded = true;
      for (const cfg of Object.values(this.soundConfigs)) {
        if (cfg.useCustom && cfg.customUrl && !cfg.id.startsWith('bgm_')) {
          void this.ensureAudioBuffer(cfg.customUrl);
        }
      }
    }
  }

  private ensureAudioBuffer(url: string): Promise<AudioBuffer | null> {
    if (!this.ctx || typeof fetch === 'undefined') return Promise.resolve(null);
    const cached = this.decodedBufferCache.get(url);
    if (cached) return Promise.resolve(cached);
    const pending = this.pendingBufferDecodes.get(url);
    if (pending) return pending;

    const ctx = this.ctx;
    const req = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.decodedBufferCache.set(url, decoded);
        this.pendingBufferDecodes.delete(url);
        return decoded;
      })
      .catch(() => {
        this.pendingBufferDecodes.delete(url);
        return null;
      });

    this.pendingBufferDecodes.set(url, req);
    return req;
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
    this.notifyMusicVolumeChanged();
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
    this.notifyMusicVolumeChanged();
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
      this.soundConfigs[id] = { enabled: true, ...def };
      this.saveSoundConfigsToStorage();
    }
  }

  public resetAllSoundConfigs() {
    DEFAULT_SOUND_CONFIGS.forEach((cfg) => {
      this.soundConfigs[cfg.id] = { enabled: true, ...cfg };
    });
    this.customVariants = [];
    this.saveSoundConfigsToStorage();
    this.saveCustomVariantsToStorage();
  }

  // ── User-Added Dynamic Sound Variants ─────────────────────────────────────
  public getCustomVariants(): CustomSoundVariant[] {
    return [...this.customVariants];
  }

  public getVariantsFor(parentId: SoundEventId): CustomSoundVariant[] {
    return this.customVariants.filter((v) => v.parentId === parentId);
  }

  public getVariantsByEnvironment(
    envId: AudioEnvironmentId,
    slotKind?: 'music' | 'scenario'
  ): CustomSoundVariant[] {
    return this.customVariants.filter(
      (v) => v.environmentId === envId && (!slotKind || v.slotKind === slotKind)
    );
  }

  public addCustomVariant(input: Omit<CustomSoundVariant, 'uid'>): CustomSoundVariant {
    const uid = `snd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const entry: CustomSoundVariant = {
      ...input,
      uid,
      pitchMultiplier: Math.max(0.3, Math.min(2.5, input.pitchMultiplier || 1.0)),
      volumeGain: Math.max(0, Math.min(2.0, input.volumeGain ?? 1.0)),
      enabled: input.enabled ?? true,
    };
    this.customVariants.push(entry);
    this.saveCustomVariantsToStorage();
    return entry;
  }

  public updateCustomVariant(uid: string, partial: Partial<CustomSoundVariant>): void {
    const idx = this.customVariants.findIndex((v) => v.uid === uid);
    if (idx === -1) return;
    this.customVariants[idx] = {
      ...this.customVariants[idx],
      ...partial,
    };
    this.saveCustomVariantsToStorage();
  }

  public removeCustomVariant(uid: string): void {
    this.customVariants = this.customVariants.filter((v) => v.uid !== uid);
    this.saveCustomVariantsToStorage();
  }

  public pickEntryForEvent(id: SoundEventId): PlayableAudioParams | null {
    const baseCfg = this.soundConfigs[id];
    const pool: PlayableAudioParams[] = [];

    if (baseCfg && baseCfg.enabled !== false) {
      pool.push({
        pitchMultiplier: baseCfg.pitchMultiplier,
        volumeGain: baseCfg.volumeGain,
        useCustom: baseCfg.useCustom,
        customUrl: baseCfg.customUrl,
        waveType: baseCfg.waveType,
      });
    }

    for (let i = 0; i < this.customVariants.length; i++) {
      const v = this.customVariants[i];
      if (v.parentId === id && v.enabled) {
        pool.push({
          pitchMultiplier: v.pitchMultiplier,
          volumeGain: v.volumeGain,
          useCustom: v.useCustom,
          customUrl: v.customUrl,
          waveType: v.waveType,
        });
      }
    }

    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  public exportSoundConfigsJSON(): string {
    return JSON.stringify(
      {
        version: 2,
        configs: this.soundConfigs,
        variants: this.customVariants,
      },
      null,
      2
    );
  }

  public importSoundConfigsJSON(jsonStr: string): boolean {
    try {
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
      const configMap = (
        parsed.configs && typeof parsed.configs === 'object' ? parsed.configs : parsed
      ) as Record<string, SoundEventConfig>;

      Object.keys(configMap).forEach((k) => {
        const id = k as SoundEventId;
        if (this.soundConfigs[id]) {
          this.soundConfigs[id] = {
            ...this.soundConfigs[id],
            ...configMap[id],
            category: this.soundConfigs[id].category,
            environmentId: this.soundConfigs[id].environmentId,
            slotKind: this.soundConfigs[id].slotKind,
          };
        }
      });
      if (Array.isArray(parsed.variants)) {
        this.customVariants = (parsed.variants as CustomSoundVariant[]).filter(
          (v) => v && typeof v.uid === 'string'
        );
      }
      this.saveSoundConfigsToStorage();
      this.saveCustomVariantsToStorage();
      return true;
    } catch (err) {
      console.warn('Failed to import sound configurations:', err);
      return false;
    }
  }

  private saveSoundConfigsToStorage() {
    try {
      localStorage.setItem(CONFIGS_STORAGE_KEY, JSON.stringify(this.soundConfigs));
    } catch {
      // Ignore storage errors
    }
  }

  private saveCustomVariantsToStorage() {
    try {
      localStorage.setItem(VARIANTS_STORAGE_KEY, JSON.stringify(this.customVariants));
    } catch {
      // Ignore storage errors
    }
  }

  public playSingleEntry(
    entry: PlayableAudioParams,
    synthFn: (pitch: number, gain: number, wave?: OscillatorType) => void,
    delaySec = 0
  ): void {
    this.initContext();
    if (this.isMuted) return;

    const pitch = Math.max(0.25, Math.min(3.0, entry.pitchMultiplier ?? 1.0));
    const gainVal = Math.max(0, Math.min(2.5, entry.volumeGain ?? 1.0));
    const safeDelay = Math.max(0, delaySec);

    if (entry.useCustom && entry.customUrl) {
      const ctx = this.ctx;
      const sfxGain = this.sfxGain;
      const cached = this.decodedBufferCache.get(entry.customUrl);

      if (ctx && sfxGain && cached) {
        const src = ctx.createBufferSource();
        src.buffer = cached;
        src.playbackRate.value = pitch;
        const gNode = ctx.createGain();
        const startTime = ctx.currentTime + safeDelay;
        gNode.gain.setValueAtTime(gainVal, startTime);
        src.connect(gNode);
        gNode.connect(sfxGain);
        src.start(startTime);
        this.recordVoiceEnd(startTime + cached.duration / pitch);
        return;
      }

      if (ctx && typeof fetch !== 'undefined') {
        void this.ensureAudioBuffer(entry.customUrl);
      }

      if (typeof Audio !== 'undefined') {
        const triggerHtmlAudio = () => {
          try {
            const audio = new Audio(entry.customUrl);
            audio.volume = Math.max(0, Math.min(1, this.sfxVolume * gainVal));
            audio.playbackRate = pitch;
            audio.play().catch(() => {
              synthFn(pitch, gainVal, entry.waveType);
            });
          } catch {
            synthFn(pitch, gainVal, entry.waveType);
          }
        };
        if (safeDelay > 0 && typeof window !== 'undefined') {
          window.setTimeout(triggerHtmlAudio, Math.round(safeDelay * 1000));
        } else {
          triggerHtmlAudio();
        }
        return;
      }
    }

    if (safeDelay > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => {
        if (!this.isMuted) synthFn(pitch, gainVal, entry.waveType);
      }, Math.round(safeDelay * 1000));
      return;
    }

    synthFn(pitch, gainVal, entry.waveType);
  }

  public playCustomOrFallback(
    id: SoundEventId,
    synthFn: (pitch: number, gain: number, wave?: OscillatorType) => void,
    delaySec = 0
  ) {
    this.initContext();
    if (this.isMuted) return;

    const minGap = EVENT_DEBOUNCE_MS[id];
    if (minGap !== undefined) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const prev = this.lastEventMs[id];
      if (prev !== undefined && now - prev < minGap) return;
      this.lastEventMs[id] = now;
    }

    const picked = this.pickEntryForEvent(id);
    if (!picked) return;

    this.playSingleEntry(picked, synthFn, delaySec);
  }
}
