import { AUDIO_ENVIRONMENTS, CustomSoundVariant, SoundEventId } from './audioTypes';
import { AudioContextManager, PlayableAudioParams } from './audioContext';

export class SfxSynthesizer {
  constructor(private audio: AudioContextManager) {}

  private playSynthById(
    id: SoundEventId,
    pitch: number,
    gainMult: number,
    waveOverride?: OscillatorType
  ): void {
    const ctx = this.audio.ctx;
    const sfxGain = this.audio.sfxGain;
    if (!ctx || !sfxGain) return;
    const t = ctx.currentTime;
    const wave = waveOverride || this.audio.soundConfigs[id]?.waveType;

    switch (id) {
      case 'menu_hover': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'square';
        osc.frequency.setValueAtTime(880 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(1050 * pitch, t + 0.03);
        gain.gain.setValueAtTime(0.12 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.03);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.035);
        return;
      }
      case 'menu_select': {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = wave || 'square';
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
        return;
      }
      case 'menu_cancel': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(320 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(160 * pitch, t + 0.12);
        gain.gain.setValueAtTime(0.25 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.13);
        return;
      }
      case 'title_start': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'square';
          osc.frequency.setValueAtTime(freq * pitch, t + idx * 0.05);
          gain.gain.setValueAtTime(0.32 * gainMult, t + idx * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.05 + 0.18);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t + idx * 0.05);
          osc.stop(t + idx * 0.05 + 0.19);
        });
        return;
      }
      case 'punch_swing': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(220 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(540 * pitch, t + 0.08);
        osc.frequency.exponentialRampToValueAtTime(120 * pitch, t + 0.16);
        gain.gain.setValueAtTime(0.4 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.16);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.17);
        return;
      }
      case 'punch_impact': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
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
        return;
      }
      case 'character_damage': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(440 * pitch, t);
        osc.frequency.linearRampToValueAtTime(110 * pitch, t + 0.2);
        gain.gain.setValueAtTime(0.5 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.21);
        return;
      }
      case 'character_death': {
        const totalDur = 1.85;
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = wave || 'sawtooth';
        osc1.frequency.setValueAtTime(1100 * pitch, t);
        osc1.frequency.exponentialRampToValueAtTime(30 * pitch, t + totalDur);
        gain1.gain.setValueAtTime(0.55 * gainMult, t);
        gain1.gain.exponentialRampToValueAtTime(0.001, t + totalDur + 0.05);
        osc1.connect(gain1);
        gain1.connect(sfxGain);
        osc1.start(t);
        osc1.stop(t + totalDur + 0.08);

        const highFreqs = [2793.83, 2093.0, 1567.98, 1174.66, 880.0, 659.25, 440.0, 220.0, 110.0];
        highFreqs.forEach((f, idx) => {
          const oscH = ctx.createOscillator();
          const gainH = ctx.createGain();
          oscH.type = idx % 3 === 0 ? 'square' : idx % 3 === 1 ? 'sawtooth' : 'triangle';
          const startTime = t + idx * 0.12;
          oscH.frequency.setValueAtTime(f * pitch * (1 + Math.random() * 0.35), startTime);
          oscH.frequency.exponentialRampToValueAtTime(f * 0.15 * pitch, startTime + 0.2);
          gainH.gain.setValueAtTime(0.4 * gainMult, startTime);
          gainH.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);
          oscH.connect(gainH);
          gainH.connect(sfxGain);
          oscH.start(startTime);
          oscH.stop(startTime + 0.25);
        });

        const ping1 = ctx.createOscillator();
        const ping1Gain = ctx.createGain();
        ping1.type = 'triangle';
        ping1.frequency.setValueAtTime(3520 * pitch, t);
        ping1.frequency.exponentialRampToValueAtTime(440 * pitch, t + 0.6);
        ping1Gain.gain.setValueAtTime(0.45 * gainMult, t);
        ping1Gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
        ping1.connect(ping1Gain);
        ping1Gain.connect(sfxGain);
        ping1.start(t);
        ping1.stop(t + 0.65);

        const sharedNoise = this.audio.sharedNoiseBuffer;
        if (sharedNoise) {
          for (let c = 0; c < 4; c++) {
            const noise = ctx.createBufferSource();
            noise.buffer = sharedNoise;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = 8.0;
            bp.frequency.setValueAtTime((4000 + c * 1500) * pitch, t + c * 0.25);
            bp.frequency.exponentialRampToValueAtTime(600 * pitch, t + totalDur);
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.35 * gainMult, t + c * 0.25);
            nGain.gain.exponentialRampToValueAtTime(0.001, t + totalDur);
            noise.connect(bp);
            bp.connect(nGain);
            nGain.connect(sfxGain);
            noise.start(t + c * 0.25, Math.random(), 0.8);
          }
        }
        return;
      }
      case 'glove_grab': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(280 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(560 * pitch, t + 0.09);
        gain.gain.setValueAtTime(0.32 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.11);
        return;
      }
      case 'glove_throw': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(480 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(190 * pitch, t + 0.14);
        gain.gain.setValueAtTime(0.35 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.15);
        return;
      }
      case 'bomb_drop': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(190 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(55 * pitch, t + 0.12);
        gain.gain.setValueAtTime(0.6 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.13);
        return;
      }
      case 'bomb_kick': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(320 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(780 * pitch, t + 0.18);
        gain.gain.setValueAtTime(0.35 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.19);
        return;
      }
      case 'bomb_bounce': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sine';
        osc.frequency.setValueAtTime(180 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(480 * pitch, t + 0.1);
        osc.frequency.exponentialRampToValueAtTime(220 * pitch, t + 0.18);
        gain.gain.setValueAtTime(0.4 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.19);
        return;
      }
      case 'explosion': {
        const dur = 1.25;
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = wave || 'sawtooth';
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
        return;
      }
      case 'item_pickup': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'square';
          osc.frequency.setValueAtTime(freq * pitch, t + i * 0.045);
          gain.gain.setValueAtTime(0.25 * gainMult, t + i * 0.045);
          gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.045 + 0.1);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t + i * 0.045);
          osc.stop(t + i * 0.045 + 0.11);
        });
        return;
      }
      case 'mount_pickup': {
        const notes = [440, 554.37, 659.25, 880, 1108.7];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'sawtooth';
          osc.frequency.setValueAtTime(freq * pitch, t + i * 0.05);
          gain.gain.setValueAtTime(0.3 * gainMult, t + i * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.05 + 0.14);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t + i * 0.05);
          osc.stop(t + i * 0.05 + 0.15);
        });
        return;
      }
      case 'mount_hit': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(650 * pitch, t);
        osc.frequency.linearRampToValueAtTime(180 * pitch, t + 0.28);
        gain.gain.setValueAtTime(0.4 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.28);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.29);
        return;
      }
      case 'mount_death': {
        const oscM = ctx.createOscillator();
        const gainM = ctx.createGain();
        oscM.type = wave || 'sawtooth';
        oscM.frequency.setValueAtTime(220 * pitch, t);
        oscM.frequency.exponentialRampToValueAtTime(35 * pitch, t + 0.65);
        gainM.gain.setValueAtTime(0.8 * gainMult, t);
        gainM.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        oscM.connect(gainM);
        gainM.connect(sfxGain);
        oscM.start(t);
        oscM.stop(t + 0.72);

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
        return;
      }
      case 'frost_freeze': {
        const notes = [1046.5, 1318.5, 1567.98];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'sine';
          osc.frequency.setValueAtTime(freq * pitch, t + i * 0.04);
          gain.gain.setValueAtTime(0.24 * gainMult, t + i * 0.04);
          gain.gain.exponentialRampToValueAtTime(0.005, t + i * 0.04 + 0.22);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t + i * 0.04);
          osc.stop(t + i * 0.04 + 0.23);
        });
        return;
      }
      case 'hopper_land': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(240 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(65 * pitch, t + 0.16);
        gain.gain.setValueAtTime(0.45 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.008, t + 0.17);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.18);
        return;
      }
      case 'special_ability_clamp_throw': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(520 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(150 * pitch, t + 0.22);
        gain.gain.setValueAtTime(0.45 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.23);
        return;
      }
      case 'nova_meteor_impact': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(360 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(55 * pitch, t + 0.26);
        gain.gain.setValueAtTime(0.55 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.27);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.28);
        return;
      }
      case 'whistle_start': {
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = wave || 'triangle';
        osc1.frequency.setValueAtTime(2400 * pitch, t);
        gain1.gain.setValueAtTime(0.35 * gainMult, t);
        gain1.gain.exponentialRampToValueAtTime(0.01, t + 0.09);
        osc1.connect(gain1);
        gain1.connect(sfxGain);
        osc1.start(t);
        osc1.stop(t + 0.1);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = wave || 'triangle';
        osc2.frequency.setValueAtTime(2600 * pitch, t + 0.12);
        gain2.gain.setValueAtTime(0.4 * gainMult, t + 0.12);
        gain2.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
        osc2.connect(gain2);
        gain2.connect(sfxGain);
        osc2.start(t + 0.12);
        osc2.stop(t + 0.41);
        return;
      }
      case 'spawn_warning_item':
      case 'spawn_warning_egg': {
        const isEgg = id === 'spawn_warning_egg';
        const notes = isEgg ? [523.25, 659.25, 783.99, 1046.5] : [783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || (isEgg ? 'triangle' : 'sine');
          const start = t + idx * 0.065;
          osc.frequency.setValueAtTime(freq * pitch, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime((isEgg ? 0.22 : 0.16) * gainMult, start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.005, start + 0.18);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(start);
          osc.stop(start + 0.2);
        });
        return;
      }
      case 'sudden_death_warning': {
        const freqs = [660, 880, 660, 880];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'square';
          osc.frequency.setValueAtTime(f * pitch, t + idx * 0.08);
          gain.gain.setValueAtTime(0.3 * gainMult, t + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.08 + 0.07);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t + idx * 0.08);
          osc.stop(t + idx * 0.08 + 0.08);
        });
        return;
      }
      case 'falling_block_impact': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(120 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(30 * pitch, t + 0.25);
        gain.gain.setValueAtTime(0.7 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.26);
        return;
      }
      case 'victory_fanfare': {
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
          osc.type = wave || 'square';
          osc.frequency.setValueAtTime(note.f * pitch, t + note.w);
          gain.gain.setValueAtTime(0.35 * gainMult, t + note.w);
          gain.gain.exponentialRampToValueAtTime(0.01, t + note.w + note.d);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t + note.w);
          osc.stop(t + note.w + note.d + 0.02);
        });
        return;
      }
      case 'defeat_fanfare': {
        const melody = [
          { f: 392.0, d: 0.18, w: 0 },
          { f: 349.23, d: 0.18, w: 0.2 },
          { f: 329.63, d: 0.18, w: 0.4 },
          { f: 293.66, d: 0.45, w: 0.6 },
        ];
        melody.forEach((note) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'sawtooth';
          osc.frequency.setValueAtTime(note.f * pitch, t + note.w);
          gain.gain.setValueAtTime(0.35 * gainMult, t + note.w);
          gain.gain.exponentialRampToValueAtTime(0.01, t + note.w + note.d);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t + note.w);
          osc.stop(t + note.w + note.d + 0.02);
        });
        return;
      }
      case 'mount_ability': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sine';
        osc.frequency.setValueAtTime(400 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(800 * pitch, t + 0.25);
        gain.gain.setValueAtTime(0.3 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.26);
        return;
      }
      case 'mount_ability_blue_raptor': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sine';
        osc.frequency.setValueAtTime(300 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(950 * pitch, t + 0.3);
        gain.gain.setValueAtTime(0.35 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.31);
        return;
      }
      case 'mount_ability_green_turtle': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(180 * pitch, t);
        osc.frequency.linearRampToValueAtTime(90 * pitch, t + 0.35);
        gain.gain.setValueAtTime(0.4 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.36);
        return;
      }
      case 'mount_ability_pink_digger': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(220 * pitch, t);
        osc.frequency.setValueAtTime(440 * pitch, t + 0.1);
        osc.frequency.setValueAtTime(330 * pitch, t + 0.2);
        gain.gain.setValueAtTime(0.4 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.31);
        return;
      }
      case 'mount_ability_red_flyer': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(600 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(200 * pitch, t + 0.28);
        gain.gain.setValueAtTime(0.45 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.28);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.29);
        return;
      }
      case 'mount_ability_golden_lion': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(140 * pitch, t);
        osc.frequency.linearRampToValueAtTime(280 * pitch, t + 0.4);
        gain.gain.setValueAtTime(0.5 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.41);
        return;
      }
      case 'mount_ability_frost_dragon': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sine';
        osc.frequency.setValueAtTime(800 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(300 * pitch, t + 0.35);
        gain.gain.setValueAtTime(0.4 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.36);
        return;
      }
      case 'mount_ability_shadow_panther': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'triangle';
        osc.frequency.setValueAtTime(500 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(250 * pitch, t + 0.25);
        gain.gain.setValueAtTime(0.35 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.26);
        return;
      }
      case 'mount_projectile_missile': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(350 * pitch, t);
        osc.frequency.linearRampToValueAtTime(700 * pitch, t + 0.2);
        gain.gain.setValueAtTime(0.35 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.21);
        return;
      }
      case 'mount_projectile_plasma': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'square';
        osc.frequency.setValueAtTime(880 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(440 * pitch, t + 0.22);
        gain.gain.setValueAtTime(0.35 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.23);
        return;
      }
      case 'mount_projectile_frost': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sine';
        osc.frequency.setValueAtTime(900 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(600 * pitch, t + 0.25);
        gain.gain.setValueAtTime(0.3 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.26);
        return;
      }
      case 'scenario_zombie_groan': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(110 * pitch, t);
        osc.frequency.linearRampToValueAtTime(95 * pitch, t + 0.6);
        gain.gain.setValueAtTime(0.3 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.6);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.62);
        return;
      }
      case 'scenario_claw_scrape': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(500 * pitch, t);
        osc.frequency.linearRampToValueAtTime(250 * pitch, t + 0.2);
        gain.gain.setValueAtTime(0.35 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.21);
        return;
      }
      case 'scenario_volcano_eruption': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave || 'sawtooth';
        osc.frequency.setValueAtTime(90 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(45 * pitch, t + 0.5);
        gain.gain.setValueAtTime(0.5 * gainMult, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.52);
        return;
      }
      default: {
        if (id.startsWith('special_ability_')) {
          const osc = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'sawtooth';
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
          return;
        }
        if (id.startsWith('ambient_')) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || 'sine';
          osc.frequency.setValueAtTime(220 * pitch, t);
          gain.gain.setValueAtTime(0.15 * gainMult, t);
          gain.gain.exponentialRampToValueAtTime(0.01, t + 0.8);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t);
          osc.stop(t + 0.82);
          return;
        }
        if (id.startsWith('scenario_')) {
          const isV2 = id.endsWith('_v2');
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave || (isV2 ? 'triangle' : 'sine');
          osc.frequency.setValueAtTime((isV2 ? 310 : 245) * pitch, t);
          osc.frequency.exponentialRampToValueAtTime((isV2 ? 145 : 110) * pitch, t + 0.38);
          gain.gain.setValueAtTime(0.22 * gainMult, t);
          gain.gain.exponentialRampToValueAtTime(0.01, t + 0.38);
          osc.connect(gain);
          gain.connect(sfxGain);
          osc.start(t);
          osc.stop(t + 0.4);
          return;
        }
      }
    }
  }

  public playByEventId(id: SoundEventId, specificEntry?: PlayableAudioParams, delaySec = 0): void {
    if (specificEntry) {
      this.audio.playSingleEntry(
        specificEntry,
        (pitch, gain, wave) => {
          this.playSynthById(id, pitch, gain, wave);
        },
        delaySec
      );
      return;
    }
    this.audio.playCustomOrFallback(
      id,
      (pitch, gain, wave) => {
        this.playSynthById(id, pitch, gain, wave);
      },
      delaySec
    );
  }

  public playCustomVariantEntry(variant: CustomSoundVariant): void {
    this.playByEventId(variant.parentId, {
      pitchMultiplier: variant.pitchMultiplier,
      volumeGain: variant.volumeGain,
      useCustom: variant.useCustom,
      customUrl: variant.customUrl,
      waveType: variant.waveType,
    });
  }

  public playMenuHover() {
    this.playByEventId('menu_hover');
  }

  public playMenuMove() {
    this.playMenuHover();
  }

  public playMenuSelect() {
    this.playByEventId('menu_select');
  }

  public playMenuCancel() {
    this.playByEventId('menu_cancel');
  }

  public playTitleStart() {
    this.playByEventId('title_start');
  }

  public playPunchSwing() {
    this.playByEventId('punch_swing');
  }

  public playPunchImpact() {
    this.playByEventId('punch_impact');
  }

  public playCharacterDamage() {
    this.playByEventId('character_damage');
  }

  public playPlayerDie() {
    this.playByEventId('character_death');
  }

  public playBombDrop() {
    this.playByEventId('bomb_drop');
  }

  public playBombKick() {
    this.playByEventId('bomb_kick');
  }

  public playBombBounce() {
    this.playByEventId('bomb_bounce');
  }

  public playExplosion() {
    this.playByEventId('explosion');
  }

  public playItemPickup() {
    this.playByEventId('item_pickup');
  }

  public playMountPickup() {
    this.playByEventId('mount_pickup');
  }

  public playMountHit() {
    this.playByEventId('mount_hit');
  }

  public playMountDeath() {
    this.playByEventId('mount_death');
  }

  public playFrostFreeze() {
    this.playByEventId('frost_freeze');
  }

  public playGloveGrab() {
    this.playByEventId('glove_grab');
  }

  public playGloveThrow() {
    this.playByEventId('glove_throw');
  }

  public playClampGrab() {
    this.playByEventId('special_ability_clamp');
  }

  public playClampThrow() {
    this.playByEventId('special_ability_clamp_throw');
  }

  public playHopperLand() {
    this.playByEventId('hopper_land');
  }

  public playNovaMeteorImpact() {
    this.playByEventId('nova_meteor_impact');
  }

  public playSpecialAbility(characterId?: string) {
    const eventId: SoundEventId = characterId
      ? (`special_ability_${characterId}` as SoundEventId)
      : 'special_ability_vektor';
    this.playByEventId(eventId);
  }

  public playHurryUp() {
    this.playByEventId('sudden_death_warning');
  }

  public playWhistleStart() {
    this.playByEventId('whistle_start');
  }

  public playFallingBlockImpact() {
    this.playByEventId('falling_block_impact');
  }

  public playVictoryFanfare() {
    this.playByEventId('victory_fanfare');
  }

  public playDefeatFanfare() {
    this.playByEventId('defeat_fanfare');
  }

  public playSpawnWarning(kind: 'item' | 'egg') {
    this.playByEventId(kind === 'egg' ? 'spawn_warning_egg' : 'spawn_warning_item');
  }

  public playMountAbility(mountType?: string) {
    if (!mountType) {
      this.playByEventId('mount_ability');
      return;
    }
    switch (mountType) {
      case 'blue_raptor':
        this.playByEventId('mount_ability_blue_raptor');
        break;
      case 'green_turtle':
        this.playByEventId('mount_ability_green_turtle');
        break;
      case 'pink_digger':
        this.playByEventId('mount_ability_pink_digger');
        break;
      case 'red_flyer':
        this.playByEventId('mount_ability_red_flyer');
        break;
      case 'golden_lion':
        this.playByEventId('mount_ability_golden_lion');
        break;
      case 'frost_dragon':
        this.playByEventId('mount_ability_frost_dragon');
        break;
      case 'shadow_panther':
        this.playByEventId('mount_ability_shadow_panther');
        break;
      default:
        this.playByEventId('mount_ability');
        break;
    }
  }

  public playMountAbilityBlueRaptor() {
    this.playByEventId('mount_ability_blue_raptor');
  }

  public playMountAbilityGreenTurtle() {
    this.playByEventId('mount_ability_green_turtle');
  }

  public playMountAbilityPinkDigger() {
    this.playByEventId('mount_ability_pink_digger');
  }

  public playMountAbilityRedFlyer() {
    this.playByEventId('mount_ability_red_flyer');
  }

  public playMountAbilityGoldenLion() {
    this.playByEventId('mount_ability_golden_lion');
  }

  public playMountAbilityFrostDragon() {
    this.playByEventId('mount_ability_frost_dragon');
  }

  public playMountAbilityShadowPanther() {
    this.playByEventId('mount_ability_shadow_panther');
  }

  public playMountProjectileMissile(delaySec = 0) {
    this.playByEventId('mount_projectile_missile', undefined, delaySec);
  }

  public playMissileJetThrust(delaySec = 0) {
    this.audio.initContext();
    if (this.audio.isMuted) return;
    const ctx = this.audio.ctx;
    const sfxGain = this.audio.sfxGain;
    if (!ctx || !sfxGain) return;

    const entry = this.audio.pickEntryForEvent('mount_projectile_missile');
    const gainMult = Math.max(0.2, Math.min(1.5, entry?.volumeGain ?? 1.0));
    const pitch = Math.max(0.5, Math.min(2.0, entry?.pitchMultiplier ?? 1.0));
    const t = ctx.currentTime + Math.max(0, delaySec);
    const dur = 0.92;

    // 1. Jet turbine ignition & thrust whistle
    const jetOsc = ctx.createOscillator();
    const jetGain = ctx.createGain();
    jetOsc.type = 'sawtooth';
    jetOsc.frequency.setValueAtTime(150 * pitch, t);
    jetOsc.frequency.exponentialRampToValueAtTime(360 * pitch, t + 0.14);
    jetOsc.frequency.exponentialRampToValueAtTime(95 * pitch, t + dur);
    jetGain.gain.setValueAtTime(0.001, t);
    jetGain.gain.linearRampToValueAtTime(0.24 * gainMult, t + 0.05);
    jetGain.gain.exponentialRampToValueAtTime(0.004, t + dur);
    jetOsc.connect(jetGain);
    jetGain.connect(sfxGain);
    jetOsc.start(t);
    jetOsc.stop(t + dur + 0.03);

    // 2. High-velocity jet exhaust & roaring fire combustion (filtered noise layers)
    const noiseBuf = this.audio.sharedNoiseBuffer;
    if (noiseBuf) {
      // Jet whoosh (bandpass)
      const jetNoise = ctx.createBufferSource();
      jetNoise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.9;
      bp.frequency.setValueAtTime(950 * pitch, t);
      bp.frequency.exponentialRampToValueAtTime(2400 * pitch, t + 0.16);
      bp.frequency.exponentialRampToValueAtTime(520 * pitch, t + dur);
      const bpGain = ctx.createGain();
      bpGain.gain.setValueAtTime(0.001, t);
      bpGain.gain.linearRampToValueAtTime(0.46 * gainMult, t + 0.04);
      bpGain.gain.exponentialRampToValueAtTime(0.006, t + dur);
      jetNoise.connect(bp);
      bp.connect(bpGain);
      bpGain.connect(sfxGain);
      jetNoise.start(t, Math.random() * Math.max(0.05, noiseBuf.duration - dur - 0.05), dur);

      // Fire roar rumble (lowpass)
      const fireNoise = ctx.createBufferSource();
      fireNoise.buffer = noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(580 * pitch, t);
      lp.frequency.exponentialRampToValueAtTime(160 * pitch, t + dur);
      const lpGain = ctx.createGain();
      lpGain.gain.setValueAtTime(0.001, t);
      lpGain.gain.linearRampToValueAtTime(0.52 * gainMult, t + 0.035);
      lpGain.gain.exponentialRampToValueAtTime(0.006, t + dur);
      fireNoise.connect(lp);
      lp.connect(lpGain);
      lpGain.connect(sfxGain);
      fireNoise.start(t, Math.random() * Math.max(0.05, noiseBuf.duration - dur - 0.05), dur);
    }
  }

  public playMountProjectilePlasma() {
    this.playByEventId('mount_projectile_plasma');
  }

  public playMountProjectileFrost() {
    this.playByEventId('mount_projectile_frost');
  }

  public playScenarioZombieGroan() {
    this.playByEventId('scenario_zombie_groan');
  }

  public playScenarioClawScrape() {
    this.playByEventId('scenario_claw_scrape');
  }

  public playScenarioVolcanoEruption() {
    this.playByEventId('scenario_volcano_eruption');
  }

  public playAmbient(theme?: string) {
    const id = theme ? (`ambient_${theme}` as SoundEventId) : 'ambient_meadow';
    this.playByEventId(id);
  }

  public playScenarioVariant(theme?: string) {
    const tName = theme || 'meadow';
    const envMeta = AUDIO_ENVIRONMENTS.find((e) => e.id === tName);

    const pool: Array<{ kind: 'base'; id: SoundEventId } | { kind: 'variant'; v: CustomSoundVariant }> = [];
    if (envMeta) {
      for (const sid of envMeta.scenarioIds) {
        const cfg = this.audio.soundConfigs[sid];
        if (cfg && cfg.enabled !== false) {
          pool.push({ kind: 'base', id: sid });
        }
      }
      const envVariants = this.audio.getVariantsByEnvironment(envMeta.id, 'scenario');
      for (const v of envVariants) {
        if (v.enabled) {
          pool.push({ kind: 'variant', v });
        }
      }
    }

    if (pool.length > 0) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick.kind === 'variant') {
        this.playCustomVariantEntry(pick.v);
      } else {
        this.playByEventId(pick.id);
      }
      return;
    }

    const fallbackId = (envMeta?.defaultScenarioParentId || 'ambient_meadow') as SoundEventId;
    this.playByEventId(fallbackId);
  }

  public playTowerCrystalOverload() {
    const ctx = this.audio.ctx;
    const sfxGain = this.audio.sfxGain;
    if (!ctx || !sfxGain) return;
    const t = ctx.currentTime;
    const dur = 1.08;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(340, t);
    osc1.frequency.exponentialRampToValueAtTime(1420, t + dur);
    g1.gain.setValueAtTime(0.01, t);
    g1.gain.linearRampToValueAtTime(0.38, t + 0.2);
    g1.gain.linearRampToValueAtTime(0.55, t + dur - 0.04);
    g1.gain.exponentialRampToValueAtTime(0.01, t + dur + 0.04);
    osc1.connect(g1);
    g1.connect(sfxGain);
    osc1.start(t);
    osc1.stop(t + dur + 0.06);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(510, t);
    osc2.frequency.exponentialRampToValueAtTime(2130, t + dur);
    g2.gain.setValueAtTime(0.01, t);
    g2.gain.linearRampToValueAtTime(0.24, t + 0.25);
    g2.gain.exponentialRampToValueAtTime(0.01, t + dur + 0.04);
    osc2.connect(g2);
    g2.connect(sfxGain);
    osc2.start(t);
    osc2.stop(t + dur + 0.06);

    const noiseBuf = this.audio.sharedNoiseBuffer;
    if (noiseBuf) {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(420, t);
      bp.frequency.exponentialRampToValueAtTime(3800, t + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.01, t);
      ng.gain.linearRampToValueAtTime(0.28, t + dur - 0.08);
      ng.gain.exponentialRampToValueAtTime(0.005, t + dur + 0.02);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(sfxGain);
      noise.start(t, Math.random() * Math.max(0.05, noiseBuf.duration - dur - 0.05), dur);
    }
  }

  public playTowerCrystalExplosion() {
    const ctx = this.audio.ctx;
    const sfxGain = this.audio.sfxGain;
    if (!ctx || !sfxGain) return;
    const t = ctx.currentTime;
    const dur = 1.85;

    // 1. Massive deep shockwave sub-boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(210, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 1.05);
    subGain.gain.setValueAtTime(1.15, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    sub.connect(subGain);
    subGain.connect(sfxGain);
    sub.start(t);
    sub.stop(t + 1.18);

    // 2. Crisp transient crack
    const crack = ctx.createOscillator();
    const crackGain = ctx.createGain();
    crack.type = 'sawtooth';
    crack.frequency.setValueAtTime(1120, t);
    crack.frequency.exponentialRampToValueAtTime(75, t + 0.14);
    crackGain.gain.setValueAtTime(0.75, t);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    crack.connect(crackGain);
    crackGain.connect(sfxGain);
    crack.start(t);
    crack.stop(t + 0.17);

    // 3. Layered magical blast noise tail
    const noiseBuf = this.audio.sharedNoiseBuffer;
    if (noiseBuf) {
      const n1 = ctx.createBufferSource();
      n1.buffer = noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 3.5;
      lp.frequency.setValueAtTime(4200, t);
      lp.frequency.exponentialRampToValueAtTime(55, t + dur);
      const ng1 = ctx.createGain();
      ng1.gain.setValueAtTime(0.95, t);
      ng1.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n1.connect(lp);
      lp.connect(ng1);
      ng1.connect(sfxGain);
      n1.start(t, Math.random() * Math.max(0.05, noiseBuf.duration - dur - 0.05), dur);
    }

    // 4. Shimmering crystal shatter chimes
    const crystalFreqs = [1046.5, 1318.5, 1567.98, 2093.0, 2637.02];
    for (let i = 0; i < crystalFreqs.length; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const st = t + i * 0.032;
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(crystalFreqs[i], st);
      osc.frequency.exponentialRampToValueAtTime(crystalFreqs[i] * 0.78, st + 0.95);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.26, st + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 1.05);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(st);
      osc.stop(st + 1.08);
    }
  }
}
