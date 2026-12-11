import { midiToFreq } from '../utils/musicTheory';

/**
 * Clean Web Audio acoustic-style piano synthesizer for Demo Listen,
 * Reference Middle C tone, Touch Keyboard practice, and Metronome clicks.
 */
class PianoSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.36;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playNote(midi: number, durationSec = 0.85, velocity = 0.85): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const noteGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 6, 5200), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.8, 420), now + durationSec);

    // Fundamental + soft 2nd harmonic for warm digital-piano timbre
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.22, now);
    harmGain.gain.exponentialRampToValueAtTime(0.02, now + durationSec * 0.7);

    // Quick piano hammer attack + natural decay
    const peak = Math.min(1, Math.max(0.15, velocity)) * 0.55;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(peak * 0.35, now + Math.min(0.22, durationSec * 0.4));
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.12);

    osc1.connect(filter);
    osc2.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.15);
    osc2.stop(now + durationSec + 0.15);
  }

  public playChord(midis: number[], durationSec = 0.9, velocity = 0.78): void {
    const scale = midis.length > 1 ? 1 / Math.sqrt(midis.length) : 1;
    midis.forEach((m) => this.playNote(m, durationSec, velocity * scale));
  }

  public playMetronomeClick(accent = false): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1240 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 620 : 440, now + 0.035);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.42 : 0.24, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playRhythmTick(kind: 'kick' | 'snare' | 'hihat' | 'fill'): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'kick') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.45, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    } else if (kind === 'snare') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.07);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    } else if (kind === 'fill') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.06);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.36, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1900, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playBentNote(baseMidi: number, bendSemitones: number, durationSec = 0.9): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const startFreq = midiToFreq(baseMidi);
    const targetFreq = midiToFreq(baseMidi + bendSemitones);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.setValueAtTime(startFreq, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(targetFreq, now + 0.48);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.38, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  public playSuccessChime(): void {
    [60, 64, 67, 72].forEach((m, i) => {
      window.setTimeout(() => this.playNote(m, 0.7, 0.6), i * 90);
    });
  }
}

export const pianoSynth = new PianoSynth();
