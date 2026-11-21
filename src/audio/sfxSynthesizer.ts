import { SoundEventId } from './audioTypes';
import { AudioContextManager } from './audioContext';

export class SfxSynthesizer {
  constructor(private audio: AudioContextManager) {}

  public playMenuHover() {
    this.audio.playCustomOrFallback('menu_hover', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const wave = this.audio.soundConfigs.menu_hover?.waveType || 'square';
      osc.type = wave;
      osc.frequency.setValueAtTime(880 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(1050 * pitch, t + 0.03);

      gain.gain.setValueAtTime(0.12 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.03);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.035);
    });
  }

  public playMenuMove() {
    this.playMenuHover();
  }

  public playMenuSelect() {
    this.audio.playCustomOrFallback('menu_select', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      const wave = this.audio.soundConfigs.menu_select?.waveType || 'square';
      osc1.type = wave;
      osc2.type = 'triangle';

      osc1.frequency.setValueAtTime(587.33 * pitch, t);
      osc1.frequency.setValueAtTime(880 * pitch, t + 0.06);

      osc2.frequency.setValueAtTime(587.33 * pitch, t);
      osc2.frequency.setValueAtTime(880 * pitch, t + 0.06);

      gain.gain.setValueAtTime(0.3 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(sfxGain);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.23);
      osc2.stop(t + 0.23);
    });
  }

  public playMenuCancel() {
    this.audio.playCustomOrFallback('menu_cancel', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const wave = this.audio.soundConfigs.menu_cancel?.waveType || 'triangle';
      osc.type = wave;
      osc.frequency.setValueAtTime(320 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(160 * pitch, t + 0.12);

      gain.gain.setValueAtTime(0.25 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playTitleStart() {
    this.audio.playCustomOrFallback('title_start', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq * pitch, t + idx * 0.05);

        gain.gain.setValueAtTime(0.32 * gainMult, t + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.05 + 0.18);

        osc.connect(gain);
        gain.connect(sfxGain);

        osc.start(t + idx * 0.05);
        osc.stop(t + idx * 0.05 + 0.19);
      });
    });
  }

  public playPunchSwing() {
    this.audio.playCustomOrFallback('punch_swing', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const wave = this.audio.soundConfigs.punch_swing?.waveType || 'triangle';
      osc.type = wave;
      osc.frequency.setValueAtTime(220 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(540 * pitch, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(120 * pitch, t + 0.16);

      gain.gain.setValueAtTime(0.4 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.16);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playPunchImpact() {
    this.audio.playCustomOrFallback('punch_impact', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const wave = this.audio.soundConfigs.punch_impact?.waveType || 'sawtooth';
      osc.type = wave;
      osc.frequency.setValueAtTime(320 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(45 * pitch, t + 0.22);

      gain.gain.setValueAtTime(0.7 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.23);

      const dur = 0.14;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100 * pitch;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.5 * gainMult, t);
      nGain.gain.exponentialRampToValueAtTime(0.01, t + dur);

      filter.connect(nGain);
      nGain.connect(sfxGain);
      this.audio.startSharedNoiseSlice(filter, t, dur);
    });
  }

  public playCharacterDamage() {
    this.audio.playCustomOrFallback('character_damage', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const wave = this.audio.soundConfigs.character_damage?.waveType || 'sawtooth';
      osc.type = wave;
      osc.frequency.setValueAtTime(440 * pitch, t);
      osc.frequency.linearRampToValueAtTime(110 * pitch, t + 0.2);

      gain.gain.setValueAtTime(0.5 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.21);
    });
  }

  public playPlayerDie() {
    this.audio.playCustomOrFallback('character_death', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;

      // Layer 1: Small Robot Servo Power-Down Glitch (Descending Cascading Sawtooth)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(650 * pitch, t);
      osc1.frequency.exponentialRampToValueAtTime(80 * pitch, t + 0.35);

      gain1.gain.setValueAtTime(0.45 * gainMult, t);
      gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

      osc1.connect(gain1);
      gain1.connect(sfxGain);
      osc1.start(t);
      osc1.stop(t + 0.39);

      // Layer 2: Electric Short-Circuit Spark / Data Glitch (Square Wave Arpeggio Glitch)
      const glitchNotes = [880, 587, 440, 220, 110];
      glitchNotes.forEach((f, idx) => {
        const oscG = ctx.createOscillator();
        const gainG = ctx.createGain();
        oscG.type = 'square';
        oscG.frequency.setValueAtTime(f * pitch * (1 + Math.random() * 0.2), t + idx * 0.04);
        gainG.gain.setValueAtTime(0.25 * gainMult, t + idx * 0.04);
        gainG.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.04 + 0.05);

        oscG.connect(gainG);
        gainG.connect(sfxGain);
        oscG.start(t + idx * 0.04);
        oscG.stop(t + idx * 0.04 + 0.06);
      });

      // Layer 3: Metallic Spring Ping
      const ping = ctx.createOscillator();
      const pingGain = ctx.createGain();
      ping.type = 'triangle';
      ping.frequency.setValueAtTime(1250 * pitch, t);
      ping.frequency.exponentialRampToValueAtTime(320 * pitch, t + 0.18);
      pingGain.gain.setValueAtTime(0.3 * gainMult, t);
      pingGain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

      ping.connect(pingGain);
      pingGain.connect(sfxGain);
      ping.start(t);
      ping.stop(t + 0.19);

      // Layer 4: Final Dying Low-Frequency Power Fizzle (Noise & Sub-bass)
      const sharedNoise = this.audio.sharedNoiseBuffer;
      if (sharedNoise) {
        const noise = ctx.createBufferSource();
        noise.buffer = sharedNoise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 4.0;
        filter.frequency.setValueAtTime(1200 * pitch, t);
        filter.frequency.exponentialRampToValueAtTime(150 * pitch, t + 0.45);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.4 * gainMult, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(sfxGain);
        noise.start(t, Math.random() * 0.5, 0.45);
      }
    });
  }

  public playBombDrop() {
    this.audio.playCustomOrFallback('bomb_drop', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = this.audio.soundConfigs.bomb_drop?.waveType || 'triangle';
      osc.frequency.setValueAtTime(190 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(55 * pitch, t + 0.12);

      gain.gain.setValueAtTime(0.6 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playBombKick() {
    this.audio.playCustomOrFallback('bomb_kick', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = this.audio.soundConfigs.bomb_kick?.waveType || 'triangle';
      osc.frequency.setValueAtTime(320 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(780 * pitch, t + 0.18);

      gain.gain.setValueAtTime(0.35 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playBombBounce() {
    this.audio.playCustomOrFallback('bomb_bounce', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = this.audio.soundConfigs.bomb_bounce?.waveType || 'sine';
      osc.frequency.setValueAtTime(180 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(480 * pitch, t + 0.1);
      osc.frequency.exponentialRampToValueAtTime(220 * pitch, t + 0.18);

      gain.gain.setValueAtTime(0.4 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playExplosion() {
    this.audio.playCustomOrFallback('explosion', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;

      const t = ctx.currentTime;
      const dur = 1.25;

      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'sawtooth';
      clickOsc.frequency.setValueAtTime(800 * pitch, t);
      clickOsc.frequency.exponentialRampToValueAtTime(120 * pitch, t + 0.025);

      clickGain.gain.setValueAtTime(1.4 * gainMult, t);
      clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);

      clickOsc.connect(clickGain);
      clickGain.connect(sfxGain);
      clickOsc.start(t);
      clickOsc.stop(t + 0.03);

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(180 * pitch, t);
      sub.frequency.exponentialRampToValueAtTime(24 * pitch, t + 0.65);

      subGain.gain.setValueAtTime(1.2 * gainMult, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);

      sub.connect(subGain);
      subGain.connect(sfxGain);
      sub.start(t);
      sub.stop(t + 0.72);

      const sharedNoiseBuffer = this.audio.sharedNoiseBuffer;
      if (!sharedNoiseBuffer) return;
      const noise = ctx.createBufferSource();
      noise.buffer = sharedNoiseBuffer;
      const noiseOffset = Math.random() * Math.max(0.01, sharedNoiseBuffer.duration - dur - 0.02);

      const lpFilter = ctx.createBiquadFilter();
      lpFilter.type = 'lowpass';
      lpFilter.Q.value = 6.5;
      lpFilter.frequency.setValueAtTime(3200 * pitch, t);
      lpFilter.frequency.exponentialRampToValueAtTime(45 * pitch, t + dur);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(1.1 * gainMult, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      noise.connect(lpFilter);
      lpFilter.connect(noiseGain);
      noiseGain.connect(sfxGain);

      const bpFilter = ctx.createBiquadFilter();
      bpFilter.type = 'bandpass';
      bpFilter.Q.value = 3.0;
      bpFilter.frequency.setValueAtTime(650 * pitch, t);
      bpFilter.frequency.exponentialRampToValueAtTime(120 * pitch, t + 0.9);

      const bpGain = ctx.createGain();
      bpGain.gain.setValueAtTime(0.85 * gainMult, t);
      bpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);

      noise.connect(bpFilter);
      bpFilter.connect(bpGain);
      bpGain.connect(sfxGain);

      noise.start(t, noiseOffset, dur);
    });
  }

  public playItemPickup() {
    this.audio.playCustomOrFallback('item_pickup', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.audio.soundConfigs.item_pickup?.waveType || 'square';
        osc.frequency.setValueAtTime(freq * pitch, t + i * 0.045);

        gain.gain.setValueAtTime(0.25 * gainMult, t + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.045 + 0.1);

        osc.connect(gain);
        gain.connect(sfxGain);

        osc.start(t + i * 0.045);
        osc.stop(t + i * 0.045 + 0.11);
      });
    });
  }

  public playMountPickup() {
    this.audio.playCustomOrFallback('mount_pickup', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880, 1108.7];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.audio.soundConfigs.mount_pickup?.waveType || 'sawtooth';
        osc.frequency.setValueAtTime(freq * pitch, t + i * 0.05);

        gain.gain.setValueAtTime(0.3 * gainMult, t + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.05 + 0.14);

        osc.connect(gain);
        gain.connect(sfxGain);

        osc.start(t + i * 0.05);
        osc.stop(t + i * 0.05 + 0.15);
      });
    });
  }

  public playMountHit() {
    this.audio.playCustomOrFallback('mount_hit', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = this.audio.soundConfigs.mount_hit?.waveType || 'sawtooth';
      osc.frequency.setValueAtTime(650 * pitch, t);
      osc.frequency.linearRampToValueAtTime(180 * pitch, t + 0.28);

      gain.gain.setValueAtTime(0.4 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.28);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.29);
    });
  }

  public playMountDeath() {
    this.audio.playCustomOrFallback('mount_hit', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;

      // Layer 1: Heavy Mechanical Hydraulic Servo Collapse
      const oscM = ctx.createOscillator();
      const gainM = ctx.createGain();
      oscM.type = 'sawtooth';
      oscM.frequency.setValueAtTime(220 * pitch, t);
      oscM.frequency.exponentialRampToValueAtTime(35 * pitch, t + 0.65);

      gainM.gain.setValueAtTime(0.8 * gainMult, t);
      gainM.gain.exponentialRampToValueAtTime(0.001, t + 0.7);

      oscM.connect(gainM);
      gainM.connect(sfxGain);
      oscM.start(t);
      oscM.stop(t + 0.72);

      // Layer 2: Heavy Structural Metallic Groan & Impact Thud
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(110 * pitch, t);
      thud.frequency.exponentialRampToValueAtTime(25 * pitch, t + 0.5);

      thudGain.gain.setValueAtTime(0.9 * gainMult, t);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);

      thud.connect(thudGain);
      thudGain.connect(sfxGain);
      thud.start(t);
      thud.stop(t + 0.53);

      // Layer 3: Heavy Electrical Explosion Fizzle (Filtered Noise Burst)
      const sharedNoise = this.audio.sharedNoiseBuffer;
      if (sharedNoise) {
        const noise = ctx.createBufferSource();
        noise.buffer = sharedNoise;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1800 * pitch, t);
        lp.frequency.exponentialRampToValueAtTime(80 * pitch, t + 0.6);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.7 * gainMult, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

        noise.connect(lp);
        lp.connect(nGain);
        nGain.connect(sfxGain);
        noise.start(t, Math.random() * 0.5, 0.6);
      }
    });
  }

  public playMountAbility() {
    this.audio.playCustomOrFallback('mount_ability', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = this.audio.soundConfigs.mount_ability?.waveType || 'sine';
      osc.frequency.setValueAtTime(280 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(950 * pitch, t + 0.2);

      gain.gain.setValueAtTime(0.4 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playSpecialAbility(characterId?: string) {
    const eventId: SoundEventId = characterId
      ? (`special_ability_${characterId}` as SoundEventId)
      : 'special_ability_vektor';

    this.audio.playCustomOrFallback(eventId, (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;

      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      const cfg = this.audio.soundConfigs[eventId];
      osc.type = cfg?.waveType || 'sawtooth';
      osc.frequency.setValueAtTime(340 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(1380 * pitch, t + 0.26);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(680 * pitch, t);
      osc2.frequency.exponentialRampToValueAtTime(1760 * pitch, t + 0.3);

      gain.gain.setValueAtTime(0.42 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.32);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.33);
      osc2.stop(t + 0.33);
    });
  }

  public playHurryUp() {
    this.audio.playCustomOrFallback('sudden_death_warning', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const freqs = [660, 880, 660, 880];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.audio.soundConfigs.sudden_death_warning?.waveType || 'square';
        osc.frequency.setValueAtTime(f * pitch, t + idx * 0.08);

        gain.gain.setValueAtTime(0.3 * gainMult, t + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.08 + 0.07);

        osc.connect(gain);
        gain.connect(sfxGain);

        osc.start(t + idx * 0.08);
        osc.stop(t + idx * 0.08 + 0.08);
      });
    });
  }

  public playWhistleStart() {
    this.audio.playCustomOrFallback('title_start', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(2400 * pitch, t);
      gain1.gain.setValueAtTime(0.35 * gainMult, t);
      gain1.gain.exponentialRampToValueAtTime(0.01, t + 0.09);
      osc1.connect(gain1);
      gain1.connect(sfxGain);
      osc1.start(t);
      osc1.stop(t + 0.1);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(2600 * pitch, t + 0.12);
      gain2.gain.setValueAtTime(0.4 * gainMult, t + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
      osc2.connect(gain2);
      gain2.connect(sfxGain);
      osc2.start(t + 0.12);
      osc2.stop(t + 0.41);
    });
  }

  public playFallingBlockImpact() {
    this.audio.playCustomOrFallback('falling_block_impact', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = this.audio.soundConfigs.falling_block_impact?.waveType || 'sawtooth';
      osc.frequency.setValueAtTime(120 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(30 * pitch, t + 0.25);

      gain.gain.setValueAtTime(0.7 * gainMult, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);

      osc.connect(gain);
      gain.connect(sfxGain);

      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playVictoryFanfare() {
    this.audio.playCustomOrFallback('victory_fanfare', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const melody = [
        { f: 523.25, d: 0.12, w: 0 },
        { f: 523.25, d: 0.12, w: 0.13 },
        { f: 523.25, d: 0.12, w: 0.26 },
        { f: 659.25, d: 0.25, w: 0.39 },
        { f: 587.33, d: 0.15, w: 0.65 },
        { f: 659.25, d: 0.15, w: 0.81 },
        { f: 783.99, d: 0.45, w: 0.98 },
      ];

      melody.forEach((note) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.audio.soundConfigs.victory_fanfare?.waveType || 'square';
        osc.frequency.setValueAtTime(note.f * pitch, t + note.w);

        gain.gain.setValueAtTime(0.35 * gainMult, t + note.w);
        gain.gain.exponentialRampToValueAtTime(0.01, t + note.w + note.d);

        osc.connect(gain);
        gain.connect(sfxGain);

        osc.start(t + note.w);
        osc.stop(t + note.w + note.d + 0.02);
      });
    });
  }

  public playDefeatFanfare() {
    this.audio.playCustomOrFallback('defeat_fanfare', (pitch, gainMult) => {
      const ctx = this.audio.ctx;
      const sfxGain = this.audio.sfxGain;
      if (!ctx || !sfxGain) return;
      const t = ctx.currentTime;
      const melody = [
        { f: 392.0, d: 0.18, w: 0 },
        { f: 349.23, d: 0.18, w: 0.2 },
        { f: 329.63, d: 0.18, w: 0.4 },
        { f: 293.66, d: 0.45, w: 0.6 },
      ];

      melody.forEach((note) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.audio.soundConfigs.defeat_fanfare?.waveType || 'sawtooth';
        osc.frequency.setValueAtTime(note.f * pitch, t + note.w);

        gain.gain.setValueAtTime(0.35 * gainMult, t + note.w);
        gain.gain.exponentialRampToValueAtTime(0.01, t + note.w + note.d);

        osc.connect(gain);
        gain.connect(sfxGain);

        osc.start(t + note.w);
        osc.stop(t + note.w + note.d + 0.02);
      });
    });
  }
}
