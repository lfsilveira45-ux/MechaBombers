import { AudioContextManager, PlayableAudioParams } from './audioContext';
import { SoundEventId } from './audioTypes';

const THEME_TO_BGM_ID: Record<string, SoundEventId> = {
  title: 'bgm_title',
  character_select: 'bgm_character_select',
  victory: 'bgm_victory',
  meadow: 'bgm_meadow',
  lava: 'bgm_lava',
  factory: 'bgm_factory',
  desert: 'bgm_desert',
  cyberpunk: 'bgm_cyberpunk',
  ice_castle: 'bgm_ice_castle',
  space_station: 'bgm_space_station',
  toxic_sewer: 'bgm_toxic_sewer',
  candy_park: 'bgm_candy_park',
  haunted_graveyard: 'bgm_haunted_graveyard',
};

const TRACK_TEMPOS: Record<string, number> = {
  title: 136,
  character_select: 148,
  victory: 152,
  meadow: 158,
  lava: 164,
  factory: 152,
  desert: 160,
  cyberpunk: 166,
  ice_castle: 156,
  space_station: 162,
  toxic_sewer: 154,
  candy_park: 170,
  haunted_graveyard: 150,
};

export function resolveTrackNameFromBgmId(id: SoundEventId): { track: string; theme?: string } {
  if (id === 'bgm_title') return { track: 'title' };
  if (id === 'bgm_character_select') return { track: 'character_select' };
  if (id === 'bgm_victory') return { track: 'victory' };
  if (id === 'bgm_battle') return { track: 'battle', theme: 'meadow' };
  if (id.startsWith('bgm_')) {
    return { track: 'battle', theme: id.slice(4) };
  }
  return { track: 'battle', theme: 'meadow' };
}

export class MusicSequencer {
  private isMusicPlaying = false;
  private currentTrack = 'meadow';
  private currentMusicEventId: SoundEventId = 'bgm_meadow';
  private activeOverrideEntry: PlayableAudioParams | null = null;
  private activeAudioEl: HTMLAudioElement | null = null;
  private activeAudioGainMult = 1.0;
  private tempo = 138;
  private timerID: number | null = null;
  private nextNoteTime = 0;
  private current16thNote = 0;
  private lookahead = 25.0;
  private scheduleAheadTime = 0.12;

  constructor(private audio: AudioContextManager) {
    this.audio.onMusicVolumeChange(() => {
      this.syncActiveAudioVolume();
    });
  }

  private resolveMusicEventId(activeTrack: string): SoundEventId {
    return THEME_TO_BGM_ID[activeTrack] || 'bgm_battle';
  }

  private syncActiveAudioVolume(): void {
    if (!this.activeAudioEl) return;
    const vol = this.audio.isMuted
      ? 0
      : Math.max(0, Math.min(1, this.audio.musicVolume * this.activeAudioGainMult));
    this.activeAudioEl.volume = vol;
  }

  public isPlaying(): boolean {
    return this.isMusicPlaying;
  }

  public getCurrentMusicEventId(): SoundEventId {
    return this.currentMusicEventId;
  }

  public startMusic(track: string, theme?: string, explicitEntry?: PlayableAudioParams) {
    this.stopMusic();
    if (typeof window === 'undefined') return;

    let activeTrack = track;
    if (track === 'battle') {
      activeTrack = theme || 'meadow';
    }

    this.currentTrack = activeTrack;
    this.currentMusicEventId = this.resolveMusicEventId(activeTrack);
    this.isMusicPlaying = true;

    const picked = explicitEntry ?? this.audio.pickEntryForEvent(this.currentMusicEventId);
    if (!picked && !explicitEntry) {
      this.isMusicPlaying = false;
      return;
    }

    const entry = picked || {
      pitchMultiplier: 1.0,
      volumeGain: 1.0,
      useCustom: false,
    };

    if (entry.useCustom && entry.customUrl && typeof Audio !== 'undefined') {
      try {
        const audioEl = new Audio(entry.customUrl);
        audioEl.loop = true;
        this.activeAudioGainMult = entry.volumeGain ?? 1.0;
        audioEl.volume = this.audio.isMuted
          ? 0
          : Math.max(0, Math.min(1, this.audio.musicVolume * this.activeAudioGainMult));
        audioEl.playbackRate = Math.max(0.25, Math.min(3.0, entry.pitchMultiplier ?? 1.0));
        this.activeAudioEl = audioEl;
        audioEl.play().catch(() => {
          if (this.activeAudioEl === audioEl) {
            this.activeAudioEl = null;
            this.startSynthSequencer(activeTrack, entry);
          }
        });
        return;
      } catch {
        this.activeAudioEl = null;
      }
    }

    this.startSynthSequencer(activeTrack, explicitEntry ?? null);
  }

  private startSynthSequencer(activeTrack: string, overrideEntry: PlayableAudioParams | null) {
    this.audio.initContext();
    if (!this.audio.ctx || typeof window === 'undefined') {
      this.isMusicPlaying = false;
      return;
    }

    this.activeOverrideEntry = overrideEntry;
    this.tempo = TRACK_TEMPOS[activeTrack] || 154;
    this.current16thNote = 0;
    this.nextNoteTime = this.audio.ctx.currentTime + 0.05;

    this.timerID = window.setInterval(() => {
      this.scheduler();
    }, this.lookahead);
  }

  public stopMusic() {
    if (this.timerID !== null) {
      clearInterval(this.timerID);
      this.timerID = null;
    }
    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.pause();
        this.activeAudioEl.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
      this.activeAudioEl = null;
    }
    this.activeOverrideEntry = null;
    this.isMusicPlaying = false;
  }

  private getActiveParams(): { pitch: number; gainMult: number } {
    if (this.activeOverrideEntry) {
      return {
        pitch: this.activeOverrideEntry.pitchMultiplier || 1.0,
        gainMult: this.activeOverrideEntry.volumeGain ?? 1.0,
      };
    }
    const cfg = this.audio.soundConfigs[this.currentMusicEventId] || this.audio.soundConfigs.bgm_battle;
    return {
      pitch: cfg ? cfg.pitchMultiplier : 1.0,
      gainMult: cfg ? cfg.volumeGain : 1.0,
    };
  }

  private scheduler() {
    if (!this.audio.ctx || !this.isMusicPlaying) return;

    if (this.nextNoteTime < this.audio.ctx.currentTime - 0.35) {
      this.nextNoteTime = this.audio.ctx.currentTime + 0.02;
    }

    let steps = 0;
    while (this.nextNoteTime < this.audio.ctx.currentTime + this.scheduleAheadTime && steps < 8) {
      this.scheduleNote(this.current16thNote, this.nextNoteTime);
      this.advanceNote();
      steps++;
    }
  }

  private advanceNote() {
    const secondsPerBeat = 60.0 / this.tempo;
    this.nextNoteTime += 0.25 * secondsPerBeat;
    this.current16thNote++;
    const maxSteps = this.currentTrack === 'title' ? 1024 : 64;
    if (this.current16thNote >= maxSteps) {
      this.current16thNote = 0;
    }
  }

  private scheduleNote(beatNumber: number, time: number) {
    if (
      !this.audio.ctx ||
      !this.audio.musicGain ||
      this.audio.isMuted ||
      this.audio.musicVolume <= 0.01
    ) {
      return;
    }

    const { pitch, gainMult } = this.getActiveParams();
    if (gainMult <= 0.001) return;

    const track = this.currentTrack || 'meadow';

    if (track === 'title') {
      this.playTitleTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'character_select') {
      this.playCharacterSelectTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'victory') {
      this.playVictoryTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'lava') {
      this.playLavaTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'factory') {
      this.playFactoryTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'desert') {
      this.playDesertTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'cyberpunk') {
      this.playCyberpunkTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'ice_castle') {
      this.playIceCastleTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'space_station') {
      this.playSpaceStationTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'toxic_sewer') {
      this.playToxicSewerTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'candy_park') {
      this.playCandyParkTrackStep(beatNumber, time, pitch, gainMult);
    } else if (track === 'haunted_graveyard') {
      this.playHauntedGraveyardTrackStep(beatNumber, time, pitch, gainMult);
    } else {
      this.playMeadowTrackStep(beatNumber, time, pitch, gainMult);
    }
  }

  private playMeadowTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
      this.synthKick(t, 0.45 * gainMult, pitch);
    }
    if (barStep === 4 || barStep === 12) {
      this.synthSnare(t, 0.38 * gainMult, pitch);
    }
    if (step % 2 === 0) {
      this.synthHiHat(t, 0.04, 0.12 * gainMult, pitch);
    }

    const bass = [
      87.31, 0, 87.31, 174.61, 0, 155.56, 174.61, 0, 87.31, 0, 130.81, 0, 155.56, 164.81, 174.61, 0,
      87.31, 0, 87.31, 174.61, 0, 207.65, 174.61, 0, 130.81, 0, 116.54, 0, 130.81, 0, 155.56, 0,
    ];
    const bFreq = bass[step % 32];
    if (bFreq > 0) this.synthBass(t, bFreq * pitch, 0.14, 0.35 * gainMult);

    const lead = [
      523.25, 0, 523.25, 0, 622.25, 0, 698.46, 0, 783.99, 0, 932.33, 0, 783.99, 0, 698.46, 0,
      622.25, 0, 698.46, 0, 523.25, 0, 0, 0, 466.16, 0, 523.25, 0, 622.25, 0, 523.25, 0,
    ];
    const lFreq = lead[step % 32];
    if (lFreq > 0) this.synthLead(t, lFreq * pitch, 0.14, 0.28 * gainMult);
  }

  private playCharacterSelectTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 10) this.synthKick(t, 0.45 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.4 * gainMult, pitch);
    if (step % 2 === 0) this.synthHiHat(t, 0.05, 0.14 * gainMult, pitch);

    const bass = [
      110.0, 0, 110.0, 220.0, 0, 196.0, 220.0, 0, 130.81, 0, 146.83, 0, 164.81, 0, 196.0, 0,
    ];
    const bFreq = bass[step % 16];
    if (bFreq > 0) this.synthBass(t, bFreq * pitch, 0.15, 0.38 * gainMult);

    const lead = [
      440.0, 0, 523.25, 0, 659.25, 0, 587.33, 0, 659.25, 0, 783.99, 0, 880.0, 0, 783.99, 0,
    ];
    const lFreq = lead[step % 16];
    if (lFreq > 0) this.synthLead(t, lFreq * pitch, 0.15, 0.26 * gainMult);
  }

  private playVictoryTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 8) this.synthKick(t, 0.48 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.42 * gainMult, pitch);
    if (step % 2 === 0) this.synthHiHat(t, 0.06, 0.16 * gainMult, pitch);

    const fanBass = [130.81, 0, 164.81, 0, 196.0, 0, 261.63, 0];
    const b = fanBass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.18, 0.35 * gainMult);

    const fanLead = [523.25, 0, 659.25, 0, 783.99, 0, 1046.5, 0];
    const l = fanLead[step % 8];
    if (l > 0) this.synthLead(t, l * pitch, 0.18, 0.3 * gainMult);
  }

  private playLavaTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 3 || barStep === 8 || barStep === 11) {
      this.synthKick(t, 0.5 * gainMult, pitch);
    }
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.45 * gainMult, pitch);
    this.synthHiHat(t, 0.03, 0.12 * gainMult, pitch);

    const bass = [73.42, 73.42, 146.83, 73.42, 87.31, 73.42, 130.81, 73.42];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.12, 0.4 * gainMult);

    const lead = [293.66, 0, 349.23, 0, 440.0, 0, 523.25, 0, 587.33, 0, 523.25, 0, 440.0, 0, 349.23, 0];
    const l = lead[step % 16];
    if (l > 0) this.synthLead(t, l * pitch, 0.12, 0.28 * gainMult);
  }

  private playFactoryTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 8) this.synthKick(t, 0.48 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.4 * gainMult, pitch);
    if (step % 2 === 0) this.synthHiHat(t, 0.04, 0.15 * gainMult, pitch);

    const bass = [98.0, 0, 196.0, 0, 98.0, 0, 146.83, 0];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.14, 0.35 * gainMult);

    const lead = [392.0, 587.33, 783.99, 587.33, 392.0, 659.25, 783.99, 659.25];
    const l = lead[step % 8];
    if (l > 0) this.synthLead(t, l * pitch, 0.13, 0.25 * gainMult);
  }

  private playDesertTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 6 || barStep === 10) this.synthKick(t, 0.46 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.38 * gainMult, pitch);
    if (step % 2 === 0) this.synthHiHat(t, 0.04, 0.13 * gainMult, pitch);

    const bass = [110.0, 0, 164.81, 0, 110.0, 0, 130.81, 0];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.15, 0.35 * gainMult);

    const lead = [440.0, 466.16, 554.37, 587.33, 659.25, 698.46, 880.0, 659.25];
    const l = lead[step % 8];
    if (l > 0) this.synthLead(t, l * pitch, 0.14, 0.27 * gainMult);
  }

  private playCyberpunkTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 4 || barStep === 8 || barStep === 12) {
      this.synthKick(t, 0.5 * gainMult, pitch);
    }
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.42 * gainMult, pitch);
    this.synthHiHat(t, 0.03, 0.14 * gainMult, pitch);

    const bass = [65.41, 65.41, 130.81, 65.41, 77.78, 65.41, 116.54, 65.41];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.12, 0.42 * gainMult);

    const lead = [523.25, 0, 659.25, 0, 783.99, 0, 1046.5, 0, 932.33, 0, 783.99, 0, 659.25, 0, 523.25, 0];
    const l = lead[step % 16];
    if (l > 0) this.synthLead(t, l * pitch, 0.12, 0.28 * gainMult);
  }

  private playIceCastleTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 8) this.synthKick(t, 0.42 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.36 * gainMult, pitch);
    if (step % 2 === 0) this.synthHiHat(t, 0.05, 0.15 * gainMult, pitch);

    const bass = [130.81, 0, 196.0, 0, 155.56, 0, 233.08, 0];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.16, 0.32 * gainMult);

    const lead = [1046.5, 0, 1318.5, 0, 1567.98, 0, 2093.0, 0];
    const l = lead[step % 8];
    if (l > 0) this.synthLead(t, l * pitch, 0.12, 0.22 * gainMult);
  }

  private playSpaceStationTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 6 || barStep === 10) this.synthKick(t, 0.46 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.4 * gainMult, pitch);
    if (step % 2 === 0) this.synthHiHat(t, 0.04, 0.14 * gainMult, pitch);

    const bass = [87.31, 0, 174.61, 0, 116.54, 0, 233.08, 0];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.14, 0.36 * gainMult);

    const lead = [698.46, 880.0, 1046.5, 880.0, 698.46, 932.33, 1174.66, 932.33];
    const l = lead[step % 8];
    if (l > 0) this.synthLead(t, l * pitch, 0.13, 0.26 * gainMult);
  }

  private playToxicSewerTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 8) this.synthKick(t, 0.48 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.4 * gainMult, pitch);
    this.synthHiHat(t, 0.03, 0.11 * gainMult, pitch);

    const bass = [82.41, 164.81, 82.41, 196.0, 82.41, 220.0, 82.41, 164.81];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.12, 0.4 * gainMult);

    const lead = [329.63, 0, 392.0, 0, 440.0, 0, 493.88, 0];
    const l = lead[step % 8];
    if (l > 0) this.synthLead(t, l * pitch, 0.14, 0.25 * gainMult);
  }

  private playCandyParkTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 4 || barStep === 8 || barStep === 12) {
      this.synthKick(t, 0.48 * gainMult, pitch);
    }
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.42 * gainMult, pitch);
    this.synthHiHat(t, 0.03, 0.16 * gainMult, pitch);

    const bass = [130.81, 0, 196.0, 0, 164.81, 0, 220.0, 0];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.13, 0.35 * gainMult);

    const lead = [523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 523.25];
    const l = lead[step % 8];
    if (l > 0) this.synthLead(t, l * pitch, 0.13, 0.3 * gainMult);
  }

  private playHauntedGraveyardTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const barStep = step % 16;
    if (barStep === 0 || barStep === 8) this.synthKick(t, 0.45 * gainMult, pitch);
    if (barStep === 4 || barStep === 12) this.synthSnare(t, 0.38 * gainMult, pitch);
    if (step % 2 === 0) this.synthHiHat(t, 0.05, 0.12 * gainMult, pitch);

    const bass = [73.42, 0, 110.0, 0, 87.31, 0, 130.81, 0];
    const b = bass[step % 8];
    if (b > 0) this.synthBass(t, b * pitch, 0.16, 0.38 * gainMult);

    const lead = [293.66, 0, 349.23, 0, 440.0, 0, 349.23, 0, 587.33, 0, 523.25, 0, 440.0, 0, 349.23, 0];
    const l = lead[step % 16];
    if (l > 0) this.synthLead(t, l * pitch, 0.16, 0.28 * gainMult);
  }

  private playTitleTrackStep(step: number, t: number, pitch: number, gainMult: number) {
    const bar = Math.floor((step % 1024) / 16);
    const barStep = step % 16;

    if (bar === 0 && barStep === 0) {
      this.synthCrash(t, 0.65 * gainMult);
    } else if ((bar === 8 || bar === 24 || bar === 40 || bar === 52) && barStep === 0) {
      this.synthCrash(t, 0.5 * gainMult);
    }

    const isDrumRoll = bar === 63 && barStep >= 8;
    if (isDrumRoll) {
      this.synthSnare(t, 0.45 * gainMult, pitch * (1 + (barStep - 8) * 0.05));
    } else {
      if (barStep === 0 || barStep === 8 || (barStep === 6 && bar % 2 === 1) || (barStep === 10 && bar % 4 === 3)) {
        this.synthKick(t, 0.45 * gainMult, pitch);
      }
      if (barStep === 4 || barStep === 12) {
        this.synthSnare(t, 0.38 * gainMult, pitch);
      }
    }

    if (step % 2 === 0 && !isDrumRoll) {
      const isOpen = barStep === 2 || barStep === 10;
      this.synthHiHat(t, isOpen ? 0.07 : 0.03, (isOpen ? 0.16 : 0.09) * gainMult, pitch);
    }

    const C2 = 65.41, D2 = 73.42, E2 = 82.41, F2 = 87.31, G2 = 98.00, A2 = 110.00, Bb2 = 116.54, B2 = 123.47;
    const C3 = 130.81, D3 = 146.83, E3 = 164.81, F3 = 174.61, G3 = 196.00, A3 = 220.00;
    const Ab2 = 103.83;

    let bFreq = 0;
    if (bar < 8) {
      const introBass = [C3, 0, C3, 0, G2, 0, C3, 0, F2, 0, G2, 0, C3, 0, G2, 0];
      bFreq = introBass[barStep];
    } else if (bar < 24) {
      const patternA =
        bar % 4 === 0
          ? [C2, 0, C3, 0, E2, 0, G2, 0, A2, 0, Bb2, 0, B2, 0, G2, 0]
          : bar % 4 === 1
            ? [F2, 0, F3, 0, A2, 0, C3, 0, G2, 0, G3, 0, B2, 0, D3, 0]
            : bar % 4 === 2
              ? [C2, 0, E2, 0, G2, 0, C3, 0, A2, 0, F2, 0, D2, 0, G2, 0]
              : [C2, 0, G2, 0, C3, 0, Bb2, 0, A2, 0, Ab2, 0, G2, 0, G3, 0];
      bFreq = patternA[barStep];
    } else if (bar < 40) {
      const patternB = [C2, 0, C2, C3, 0, G2, C3, 0, F2, 0, F2, F3, 0, G2, G3, 0];
      bFreq = patternB[barStep];
    } else if (bar < 52) {
      const patternC =
        bar % 2 === 0
          ? [A2, 0, A3, 0, C3, 0, E3, 0, D2, 0, D3, 0, F2, 0, A2, 0]
          : [E2, 0, E3, 0, G2, 0, B2, 0, A2, 0, C3, 0, E3, 0, G3, 0];
      bFreq = patternC[barStep];
    } else {
      if (bar < 60) {
        const patternD = [C2, C3, 0, G2, E2, G2, C3, 0, F2, F3, 0, A2, G2, G3, 0, B2];
        bFreq = patternD[barStep];
      } else {
        const outroWalk = [C3, 0, Bb2, 0, A2, 0, Ab2, 0, G2, 0, F2, 0, G2, 0, G3, 0];
        bFreq = outroWalk[barStep];
      }
    }

    if (bFreq > 0) {
      this.synthBass(t, bFreq * pitch, 0.16, 0.32 * gainMult);
    }

    const G4 = 392.00, A4 = 440.00, B4 = 493.88;
    const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880.00, B5 = 987.77, C6 = 1046.50;
    const D6 = 1174.66, E6 = 1318.51, F6 = 1396.91, G6 = 1567.98;

    let lFreq = 0;
    let hFreq = 0;

    if (bar < 8) {
      const introLead = [
        [C5, 0, E5, 0, G5, 0, C6, 0, B5, 0, A5, 0, G5, 0, 0, 0],
        [F5, 0, A5, 0, C6, 0, B5, 0, G5, 0, E5, 0, D5, 0, 0, 0],
        [C5, 0, E5, 0, G5, 0, C6, 0, D6, 0, C6, 0, B5, 0, A5, 0],
        [G5, 0, A5, 0, B5, 0, C6, 0, G5, 0, E5, 0, C5, 0, 0, 0],
      ];
      lFreq = introLead[bar % 4][barStep];
    } else if (bar < 24) {
      const mainTheme = [
        [C5, 0, C5, 0, E5, 0, G5, 0, C6, 0, B5, 0, A5, 0, G5, 0],
        [E5, 0, F5, 0, G5, 0, E5, 0, D5, 0, 0, 0, 0, 0, 0, 0],
        [A4, 0, C5, 0, E5, 0, A5, 0, G5, 0, F5, 0, E5, 0, D5, 0],
        [C5, 0, D5, 0, E5, 0, C5, 0, G4, 0, 0, 0, 0, 0, 0, 0],
        [C5, 0, E5, 0, G5, 0, C6, 0, D6, 0, C6, 0, B5, 0, A5, 0],
        [G5, 0, E5, 0, C5, 0, A4, 0, D5, 0, 0, 0, 0, 0, 0, 0],
        [E5, 0, G5, 0, C6, 0, B5, 0, A5, 0, G5, 0, F5, 0, E5, 0],
        [D5, 0, E5, 0, C5, 0, 0, 0, G4, 0, A4, 0, B4, 0, 0, 0],
      ];
      lFreq = mainTheme[(bar - 8) % 8][barStep];
    } else if (bar < 40) {
      const sectB = [
        [E5, 0, G5, 0, C6, 0, B5, 0, A5, 0, G5, 0, E5, 0, C5, 0],
        [F5, 0, A5, 0, C6, 0, B5, 0, G5, 0, E5, 0, D5, 0, G4, 0],
        [G5, 0, C6, 0, E6, 0, D6, 0, C6, 0, B5, 0, A5, 0, G5, 0],
        [A5, 0, B5, 0, C6, 0, G5, 0, E5, 0, D5, 0, C5, 0, 0, 0],
      ];
      lFreq = sectB[(bar - 24) % 4][barStep];
      if (lFreq > 0) hFreq = lFreq * 0.75;
    } else if (bar < 52) {
      const arps = [
        [A4, C5, E5, A5, C6, A5, E5, C5, A4, C5, E5, A5, C6, A5, E5, C5],
        [D5, F5, A5, D6, F6, D6, A5, F5, D5, F5, A5, D6, A5, F5, D5, 0],
        [E5, G5, B5, E6, G6, E6, B5, G5, E5, G5, B5, E6, B5, G5, E5, 0],
        [A5, 0, G5, 0, F5, 0, E5, 0, D5, 0, C5, 0, B4, 0, G4, 0],
      ];
      lFreq = arps[(bar - 40) % 4][barStep];
    } else {
      const climax = [
        [C6, 0, G5, 0, E5, 0, C5, 0, D5, 0, E5, 0, F5, 0, G5, 0],
        [A5, 0, C6, 0, B5, 0, G5, 0, E5, 0, C5, 0, D5, 0, 0, 0],
        [E5, 0, G5, 0, C6, 0, D6, 0, E6, 0, D6, 0, C6, 0, B5, 0],
        [C6, 0, G5, 0, E5, 0, C5, 0, G4, 0, A4, 0, B4, 0, C5, 0],
      ];
      lFreq = climax[(bar - 52) % 4][barStep];
    }

    if (lFreq > 0) {
      this.synthLead(t, lFreq * pitch, 0.16, 0.28 * gainMult);
    }
    if (hFreq > 0) {
      this.synthLead(t, hFreq * pitch, 0.14, 0.18 * gainMult);
    }
  }

  private synthKick(t: number, vol: number, pitch = 1.0) {
    const ctx = this.audio.ctx;
    const musicGain = this.audio.musicGain;
    if (!ctx || !musicGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(36 * pitch, t + 0.12);

    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(gain);
    gain.connect(musicGain);

    osc.start(t);
    osc.stop(t + 0.16);
  }

  private synthSnare(t: number, vol: number, pitch = 1.0) {
    const ctx = this.audio.ctx;
    const musicGain = this.audio.musicGain;
    if (!ctx || !musicGain) return;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(65 * pitch, t + 0.08);
    oscGain.gain.setValueAtTime(vol * 0.7, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(oscGain);
    oscGain.connect(musicGain);
    osc.start(t);
    osc.stop(t + 0.1);

    const dur = 0.13;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200 * pitch;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.85, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    filter.connect(nGain);
    nGain.connect(musicGain);
    this.audio.startSharedNoiseSlice(filter, t, dur);
  }

  private synthHiHat(t: number, dur: number, vol: number, pitch = 1.0) {
    const ctx = this.audio.ctx;
    const musicGain = this.audio.musicGain;
    if (!ctx || !musicGain) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 8000 * Math.max(0.5, Math.min(2.0, pitch));
    filter.Q.value = 5.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    filter.connect(gain);
    gain.connect(musicGain);
    this.audio.startSharedNoiseSlice(filter, t, dur);
  }

  private synthCrash(t: number, vol: number) {
    const ctx = this.audio.ctx;
    const musicGain = this.audio.musicGain;
    if (!ctx || !musicGain) return;
    const dur = 0.55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    filter.connect(gain);
    gain.connect(musicGain);
    this.audio.startSharedNoiseSlice(filter, t, dur);
  }

  private synthBass(t: number, freq: number, dur: number, vol: number) {
    const ctx = this.audio.ctx;
    const musicGain = this.audio.musicGain;
    if (!ctx || !musicGain) return;

    const oscSaw = ctx.createOscillator();
    oscSaw.type = 'sawtooth';
    oscSaw.frequency.setValueAtTime(freq, t);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(freq * 0.5, t);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 5.5;
    filter.frequency.setValueAtTime(1800, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    oscSaw.connect(filter);
    oscSub.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);

    oscSaw.start(t);
    oscSub.start(t);
    oscSaw.stop(t + dur + 0.02);
    oscSub.stop(t + dur + 0.02);
  }

  private synthLead(t: number, freq: number, dur: number, vol: number) {
    const ctx = this.audio.ctx;
    const musicGain = this.audio.musicGain;
    if (!ctx || !musicGain) return;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(5.5, t);
    lfoGain.gain.setValueAtTime(4.5, t);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(800, t + dur);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);

    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}
