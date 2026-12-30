import { IndianTaalId, TanpuraMode } from '../types/music';
import { midiToFreq } from '../utils/musicTheory';

export type SynthToneId =
  | 'grand-piano'
  | 'felt-piano'
  | 'harmonium'
  | 'stage-piano'
  | 'electric-piano';

export interface SynthToneOption {
  id: SynthToneId;
  label: string;
  shortLabel: string;
  description: string;
}

export type BackingStyleId =
  | 'off'
  | 'metronome'
  | 'pop'
  | 'waltz'
  | 'march'
  | 'bossa'
  | 'bollywood'
  | IndianTaalId;

export interface BackingStyleOption {
  id: BackingStyleId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface TaalBeatDef {
  bol: string;
  hit: 'dha' | 'ge' | 'tin' | 'na';
  /** Bhatkhande marker: '×' Sam, '0' Khali, '2'/'3' Taali, '' normal matra */
  marker: '' | '×' | '0' | '2' | '3';
}

export interface TaalDefinition {
  id: IndianTaalId;
  name: string;
  matras: number;
  vibhags: number[];
  description: string;
  beats: TaalBeatDef[];
}

export const TAAL_DEFINITIONS: Record<IndianTaalId, TaalDefinition> = {
  teentaal: {
    id: 'teentaal',
    name: 'Teentaal',
    matras: 16,
    vibhags: [4, 4, 4, 4],
    description: '16 beats (4+4+4+4) · King of classical Hindustani taals',
    beats: [
      { bol: 'Dha', hit: 'dha', marker: '×' },
      { bol: 'Dhin', hit: 'dha', marker: '' },
      { bol: 'Dhin', hit: 'dha', marker: '' },
      { bol: 'Dha', hit: 'dha', marker: '' },
      { bol: 'Dha', hit: 'dha', marker: '2' },
      { bol: 'Dhin', hit: 'dha', marker: '' },
      { bol: 'Dhin', hit: 'dha', marker: '' },
      { bol: 'Dha', hit: 'dha', marker: '' },
      { bol: 'Dha', hit: 'na', marker: '0' },
      { bol: 'Tin', hit: 'tin', marker: '' },
      { bol: 'Tin', hit: 'tin', marker: '' },
      { bol: 'Ta', hit: 'na', marker: '' },
      { bol: 'Ta', hit: 'dha', marker: '3' },
      { bol: 'Dhin', hit: 'dha', marker: '' },
      { bol: 'Dhin', hit: 'dha', marker: '' },
      { bol: 'Dha', hit: 'dha', marker: '' },
    ],
  },
  keherwa: {
    id: 'keherwa',
    name: 'Keherwa',
    matras: 8,
    vibhags: [4, 4],
    description: '8 beats (4+4) · Bhajans, light classical & Bollywood',
    beats: [
      { bol: 'Dha', hit: 'dha', marker: '×' },
      { bol: 'Ge', hit: 'ge', marker: '' },
      { bol: 'Na', hit: 'na', marker: '' },
      { bol: 'Ti', hit: 'tin', marker: '' },
      { bol: 'Na', hit: 'na', marker: '0' },
      { bol: 'Ka', hit: 'tin', marker: '' },
      { bol: 'Dhin', hit: 'dha', marker: '' },
      { bol: 'Na', hit: 'na', marker: '' },
    ],
  },
  dadra: {
    id: 'dadra',
    name: 'Dadra',
    matras: 6,
    vibhags: [3, 3],
    description: '6 beats (3+3) · Flowing romantic & devotional sway',
    beats: [
      { bol: 'Dha', hit: 'dha', marker: '×' },
      { bol: 'Dhin', hit: 'ge', marker: '' },
      { bol: 'Na', hit: 'na', marker: '' },
      { bol: 'Dha', hit: 'tin', marker: '0' },
      { bol: 'Tin', hit: 'tin', marker: '' },
      { bol: 'Na', hit: 'na', marker: '' },
    ],
  },
  rupak: {
    id: 'rupak',
    name: 'Rupak',
    matras: 7,
    vibhags: [3, 2, 2],
    description: '7 beats (3+2+2) · Graceful asymmetrical taal starting on Khali',
    beats: [
      { bol: 'Tin', hit: 'tin', marker: '×' },
      { bol: 'Tin', hit: 'tin', marker: '' },
      { bol: 'Na', hit: 'na', marker: '' },
      { bol: 'Dhin', hit: 'dha', marker: '2' },
      { bol: 'Na', hit: 'na', marker: '' },
      { bol: 'Dhin', hit: 'dha', marker: '3' },
      { bol: 'Na', hit: 'na', marker: '' },
    ],
  },
  jhaptal: {
    id: 'jhaptal',
    name: 'Jhaptal',
    matras: 10,
    vibhags: [2, 3, 2, 3],
    description: '10 beats (2+3+2+3) · Classic Madhya-laya concert taal',
    beats: [
      { bol: 'Dhi', hit: 'dha', marker: '×' },
      { bol: 'Na', hit: 'na', marker: '' },
      { bol: 'Dhi', hit: 'dha', marker: '2' },
      { bol: 'Dhi', hit: 'ge', marker: '' },
      { bol: 'Na', hit: 'na', marker: '' },
      { bol: 'Ti', hit: 'tin', marker: '0' },
      { bol: 'Na', hit: 'na', marker: '' },
      { bol: 'Dhi', hit: 'dha', marker: '3' },
      { bol: 'Dhi', hit: 'ge', marker: '' },
      { bol: 'Na', hit: 'na', marker: '' },
    ],
  },
};

export const BACKING_STYLE_OPTIONS: BackingStyleOption[] = [
  { id: 'off', label: 'No Beat', shortLabel: 'Off', description: 'Silent timing' },
  { id: 'metronome', label: 'Metronome', shortLabel: 'Click', description: 'Crisp woodblock pulse' },
  { id: 'pop', label: 'Pop Band', shortLabel: 'Pop', description: 'Kick, snare & hi-hat groove' },
  { id: 'waltz', label: 'Waltz (3/4)', shortLabel: 'Waltz', description: 'Oom-pah-pah graceful swing' },
  { id: 'march', label: 'March', shortLabel: 'March', description: 'Steady parade bass & snare' },
  { id: 'bossa', label: 'Bossa Nova', shortLabel: 'Bossa', description: 'Soft Latin rimshot & shaker' },
  { id: 'bollywood', label: 'Tabla / Dholak', shortLabel: 'Tabla', description: 'Keherwa & Dadra Indian percussion' },
];

export const INDIAN_TAAL_OPTIONS: BackingStyleOption[] = [
  { id: 'off', label: 'No Taal', shortLabel: 'Off', description: 'Free Alap / Silent' },
  { id: 'teentaal', label: 'Teentaal (16)', shortLabel: 'Teentaal', description: '16-beat classical cycle (4+4+4+4)' },
  { id: 'keherwa', label: 'Keherwa (8)', shortLabel: 'Keherwa', description: '8-beat bhajan & film taal (4+4)' },
  { id: 'dadra', label: 'Dadra (6)', shortLabel: 'Dadra', description: '6-beat flowing sway (3+3)' },
  { id: 'rupak', label: 'Rupak (7)', shortLabel: 'Rupak', description: '7-beat lyrical cycle (3+2+2)' },
  { id: 'jhaptal', label: 'Jhaptal (10)', shortLabel: 'Jhaptal', description: '10-beat concert taal (2+3+2+3)' },
];

export const SYNTH_TONE_OPTIONS: SynthToneOption[] = [
  {
    id: 'grand-piano',
    label: 'Concert Grand Piano',
    shortLabel: 'Grand Piano',
    description: 'Real Yamaha C5 Concert Grand (Salamander CC-BY) with stereo room resonance',
  },
  {
    id: 'felt-piano',
    label: 'Warm Felt Piano',
    shortLabel: 'Felt Piano',
    description: 'Real Yamaha C5 Grand softened with wool-felt muffler warmth & intimate room tone',
  },
  {
    id: 'harmonium',
    label: 'Indian Harmonium',
    shortLabel: 'Harmonium',
    description: 'Real Yale Euterpea Studio Indian harmonium (CC0) with layered reed chorus & room reverb',
  },
  {
    id: 'stage-piano',
    label: 'Casio Stage 00',
    shortLabel: 'Stage Piano',
    description: 'Crisp, bright Yamaha C5 Grand tuned to cut cleanly through backing rhythms',
  },
  {
    id: 'electric-piano',
    label: 'Vintage Electric EP',
    shortLabel: 'Vintage EP',
    description: 'Classic bell-tine attack with warm Rhodes-style sustain',
  },
];

const VOLUME_STORAGE_KEY = 'keystep_piano_volume_v2';
const TONE_STORAGE_KEY = 'keystep_synth_tone_v1';
const DEFAULT_VOLUME = 1.0; // Natural uncolored studio headroom (100%)
const DEFAULT_TONE: SynthToneId = 'grand-piano';

function loadSavedVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0.25 && parsed <= 2.0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_VOLUME;
}

function loadSavedTone(): SynthToneId {
  try {
    const raw = localStorage.getItem(TONE_STORAGE_KEY);
    if (raw && SYNTH_TONE_OPTIONS.some((t) => t.id === raw)) {
      return raw as SynthToneId;
    }
    if (localStorage.getItem('keystep_learning_style_v1') === 'indian') {
      return 'harmonium';
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_TONE;
}

interface ActiveVoice {
  midi: number;
  tone: SynthToneId;
  startedAt: number;
  released: boolean;
  sustainedByPedal: boolean;
  release: (immediate?: boolean) => void;
}

interface DecodedHarmoniumSample {
  midi: number;
  buffer: AudioBuffer;
  onsetSec: number;
  loopStart: number;
  loopEnd: number;
  gainTrim: number;
}

interface DecodedPianoSample {
  midi: number;
  buffer: AudioBuffer;
  onsetSec: number;
}

/**
 * 10 real Indian harmonium recordings from Yale's Euterpea Studio (Public Domain / CC0),
 * spaced every 2–4 semitones across G2–C5 so pitch interpolation stays natural across the full keyboard.
 */
const HARMONIUM_SAMPLE_POINTS: ReadonlyArray<{ midi: number; url: string }> = [
  { midi: 60, url: '/samples/harmonium/C4.mp3' },
  { midi: 48, url: '/samples/harmonium/C3.mp3' },
  { midi: 57, url: '/samples/harmonium/A3.mp3' },
  { midi: 65, url: '/samples/harmonium/F4.mp3' },
  { midi: 72, url: '/samples/harmonium/C5.mp3' },
  { midi: 51, url: '/samples/harmonium/Ds3.mp3' },
  { midi: 54, url: '/samples/harmonium/Fs3.mp3' },
  { midi: 63, url: '/samples/harmonium/Ds4.mp3' },
  { midi: 69, url: '/samples/harmonium/A4.mp3' },
  { midi: 43, url: '/samples/harmonium/G2.mp3' },
];

/**
 * 21 stereo recordings of a real Yamaha C5 Concert Grand Piano (Salamander Grand Piano by
 * Alexander Holm, CC-BY 3.0), spaced every 3 semitones across the full 61-key range (C2–C7).
 * Ordered middle-out so the core playing octaves decode first within milliseconds.
 */
const PIANO_SAMPLE_POINTS: ReadonlyArray<{ midi: number; url: string }> = [
  { midi: 60, url: '/samples/piano/C4.mp3' },
  { midi: 63, url: '/samples/piano/Ds4.mp3' },
  { midi: 57, url: '/samples/piano/A3.mp3' },
  { midi: 66, url: '/samples/piano/Fs4.mp3' },
  { midi: 54, url: '/samples/piano/Fs3.mp3' },
  { midi: 69, url: '/samples/piano/A4.mp3' },
  { midi: 48, url: '/samples/piano/C3.mp3' },
  { midi: 72, url: '/samples/piano/C5.mp3' },
  { midi: 51, url: '/samples/piano/Ds3.mp3' },
  { midi: 75, url: '/samples/piano/Ds5.mp3' },
  { midi: 45, url: '/samples/piano/A2.mp3' },
  { midi: 78, url: '/samples/piano/Fs5.mp3' },
  { midi: 42, url: '/samples/piano/Fs2.mp3' },
  { midi: 81, url: '/samples/piano/A5.mp3' },
  { midi: 39, url: '/samples/piano/Ds2.mp3' },
  { midi: 84, url: '/samples/piano/C6.mp3' },
  { midi: 36, url: '/samples/piano/C2.mp3' },
  { midi: 87, url: '/samples/piano/Ds6.mp3' },
  { midi: 90, url: '/samples/piano/Fs6.mp3' },
  { midi: 93, url: '/samples/piano/A6.mp3' },
  { midi: 96, url: '/samples/piano/C7.mp3' },
];

function analyzePianoBuffer(midi: number, buffer: AudioBuffer): DecodedPianoSample {
  const sr = buffer.sampleRate;
  const data = buffer.getChannelData(0);
  // Strip tiny MP3 encoder leading frame (~10ms) while preserving the full hammer transient
  let onsetIdx = 0;
  for (let i = 0; i < Math.min(data.length, Math.floor(sr * 0.08)); i++) {
    if (Math.abs(data[i]) >= 0.004) {
      onsetIdx = i;
      break;
    }
  }
  const onsetSec = Math.max(0, onsetIdx / sr - 0.002);
  return { midi, buffer, onsetSec };
}

/**
 * Natural acoustic piano damper release duration by register (matches real grand piano physics):
 * - Top treble (E6 / MIDI 88+) has no dampers and rings freely (2.5s)
 * - Heavy copper-wound bass strings (<= E2 / MIDI 40) take longer to damp (0.55s)
 * - Tenor/middle register (<= C4 / MIDI 60) damps smoothly in 0.32s
 * - Upper-mid treble damps cleanly in 0.18s
 */
function getPianoDamperReleaseSec(midi: number): number {
  if (midi >= 88) return 2.5;
  if (midi <= 40) return 0.55;
  if (midi <= 60) return 0.32;
  return 0.18;
}

/** Smooth nonlinear acoustic velocity-to-amplitude curve (soft touch stays tender, forte blooms). */
function velocityToAcousticGain(velocity: number): number {
  const v = Math.min(1, Math.max(0.05, velocity));
  return 0.04 + 0.96 * Math.pow(v, 2.2);
}

/** Smooth nonlinear hammer-felt velocity-to-lowpass cutoff (900 Hz soft wood -> 20 kHz bright forte). */
function velocityToHammerCutoff(velocity: number): number {
  const v = Math.min(1, Math.max(0.05, velocity));
  return 900 + 19100 * Math.pow(v, 1.7);
}

/**
 * Subtle Railsback concert grand stretch tuning curve (in cents):
 * Compensates for real piano string inharmonicity by gently widening bass (-11c) and treble (+8c)
 * while keeping the central singing register near A4 pure.
 */
function getConcertStretchCents(midi: number): number {
  const offset = (midi - 69) / 36;
  const curved = offset * offset * Math.sign(offset);
  return Math.max(-12, Math.min(14, curved * 11 + offset * 2.2));
}

function findUpwardZeroCrossing(data: Float32Array, targetIndex: number, windowSamples: number): number {
  const start = Math.max(1, targetIndex - windowSamples);
  const end = Math.min(data.length - 1, targetIndex + windowSamples);
  let bestIdx = targetIndex;
  let bestDist = Infinity;
  for (let i = start; i < end; i++) {
    if (data[i - 1] <= 0 && data[i] > 0) {
      const dist = Math.abs(i - targetIndex);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

function analyzeHarmoniumBuffer(midi: number, buffer: AudioBuffer): DecodedHarmoniumSample {
  const sr = buffer.sampleRate;
  const data = buffer.getChannelData(0);

  // 1. Strip leading MP3 encoder silence so keys speak with zero lag
  let onsetIdx = 0;
  for (let i = 0; i < Math.min(data.length, Math.floor(sr * 0.4)); i++) {
    if (Math.abs(data[i]) >= 0.014) {
      onsetIdx = i;
      break;
    }
  }
  const onsetSec = Math.max(0, onsetIdx / sr - 0.006);

  // 2. Measure steady-state RMS between 0.6s and 2.4s to balance volume evenly across all 10 keys
  const rmsStart = Math.min(data.length - 1, Math.floor((onsetSec + 0.6) * sr));
  const rmsEnd = Math.min(data.length, Math.floor((onsetSec + 2.4) * sr));
  let sumSq = 0;
  const count = Math.max(1, rmsEnd - rmsStart);
  for (let i = rmsStart; i < rmsEnd; i++) {
    sumSq += data[i] * data[i];
  }
  const rms = Math.sqrt(sumSq / count);
  const gainTrim = rms > 0.01 ? Math.max(0.65, Math.min(1.55, 0.2 / rms)) : 1.0;

  // 3. Snap long-hold sustain loop boundaries to upward zero-crossings inside the steady body
  const idealLoopStart = Math.min(data.length - 2, Math.floor((onsetSec + 1.35) * sr));
  const idealLoopEnd = Math.min(
    data.length - 2,
    Math.floor(Math.max(onsetSec + 3.2, buffer.duration - 1.1) * sr)
  );
  const loopStartIdx = findUpwardZeroCrossing(data, idealLoopStart, Math.floor(sr * 0.04));
  const loopEndIdx = findUpwardZeroCrossing(data, idealLoopEnd, Math.floor(sr * 0.04));

  return {
    midi,
    buffer,
    onsetSec,
    loopStart: loopStartIdx / sr,
    loopEnd: Math.max(loopStartIdx / sr + 1.0, loopEndIdx / sr),
    gainTrim,
  };
}

/**
 * Multi-Tone High-Output Web Audio Instrument Synthesizer optimized for mobile & desktop speakers.
 * - Realistic Concert Grand Piano (3-string detuned unison, filtered wood/felt hammer strike noise,
 *   soundboard body resonance, pitch-scaled decay, and damper release).
 * - Warm Felt Upright Piano, Authentic Indian Double-Reed Harmonium (coupled brass reeds, teakwood
 *   formant cavity filters, continuous bellows air sustain while key is held), Casio Stage 00, and Vintage EP.
 * - Routes through a 62 Hz sub-cut, soundboard/presence shaping, and brickwall DynamicsCompressorNode
 *   maximizer so notes project clearly and loudly on mobile speakers without clipping.
 */
class PianoSynth {
  private ctx: AudioContext | null = null;
  private preGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;

  // Custom harmonic wavetables & shared acoustic chambers
  private grandMidWave: PeriodicWave | null = null;
  private grandBassWave: PeriodicWave | null = null;
  private feltWave: PeriodicWave | null = null;
  private harmoniumWave: PeriodicWave | null = null;
  private harmoniumBassWave: PeriodicWave | null = null;
  private stageBrightWave: PeriodicWave | null = null;
  private epTineWave: PeriodicWave | null = null;
  private hammerNoiseBuffer: AudioBuffer | null = null;
  private bellowsNoiseBuffer: AudioBuffer | null = null;
  private harmoniumBus: GainNode | null = null;
  private harmoniumSamplerBus: GainNode | null = null;
  private pianoGrandBus: GainNode | null = null;
  private pianoFeltBus: GainNode | null = null;
  private pianoStageBus: GainNode | null = null;
  private pianoHallSend: GainNode | null = null;

  // Yale Euterpea Studio CC0 real harmonium multi-samples
  private harmoniumRawBuffers: Map<number, ArrayBuffer> = new Map();
  private harmoniumDecodedSamples: Map<number, DecodedHarmoniumSample> = new Map();
  private harmoniumFetchStarted = false;
  private harmoniumDecodingStarted = false;

  // Salamander Yamaha C5 Concert Grand Piano stereo multi-samples (CC-BY 3.0)
  private pianoRawBuffers: Map<number, ArrayBuffer> = new Map();
  private pianoDecodedSamples: Map<number, DecodedPianoSample> = new Map();
  private pianoFetchStarted = false;
  private pianoDecodingStarted = false;

  private volume: number = loadSavedVolume();
  private tone: SynthToneId = loadSavedTone();
  private sustainPedalDown = false;
  private activeVoices: Map<number, ActiveVoice> = new Map();
  private toneListeners: Set<(tone: SynthToneId) => void> = new Set();

  // Continuous 4-string Hindustani Tanpura drone state
  private tanpuraTimer: number | null = null;
  private tanpuraStep = 0;
  private tanpuraSaPitchClass = 0;
  private tanpuraMode: TanpuraMode = 'pa';
  private tanpuraRunning = false;
  private tanpuraGainNode: GainNode | null = null;

  constructor() {
    if (this.tone === 'harmonium') {
      this.prefetchHarmoniumSamples();
    } else if (this.tone !== 'electric-piano') {
      this.prefetchPianoSamples();
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(nextVolume: number): void {
    const clamped = Math.max(0.25, Math.min(1.85, Math.round(nextVolume * 100) / 100));
    this.volume = clamped;
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    if (this.preGain && this.ctx) {
      this.preGain.gain.setTargetAtTime(clamped * 0.92, this.ctx.currentTime, 0.015);
    }
  }

  public getTone(): SynthToneId {
    return this.tone;
  }

  public setTone(nextTone: SynthToneId): void {
    if (!SYNTH_TONE_OPTIONS.some((opt) => opt.id === nextTone)) return;
    if (this.tone === nextTone) return;
    this.stopAllNotes();
    this.tone = nextTone;
    try {
      localStorage.setItem(TONE_STORAGE_KEY, nextTone);
    } catch {
      // ignore storage errors
    }
    this.toneListeners.forEach((cb) => cb(nextTone));
    if (nextTone === 'harmonium') {
      this.prefetchHarmoniumSamples();
      if (this.ctx) {
        this.ensureHarmoniumSamplesDecoded(this.ctx);
      }
    } else if (
      nextTone === 'grand-piano' ||
      nextTone === 'felt-piano' ||
      nextTone === 'stage-piano'
    ) {
      this.prefetchPianoSamples();
      if (this.ctx) {
        this.ensurePianoSamplesDecoded(this.ctx);
      }
    }
  }

  public subscribeTone(listener: (tone: SynthToneId) => void): () => void {
    this.toneListeners.add(listener);
    return () => {
      this.toneListeners.delete(listener);
    };
  }

  public setSustainPedal(down: boolean): void {
    const changed = down !== this.sustainPedalDown;
    this.sustainPedalDown = down;
    if (changed) {
      this.playPedalMechanismSound(down);
    }
    if (!down) {
      for (const [midi, voice] of this.activeVoices.entries()) {
        if (voice.sustainedByPedal) {
          this.activeVoices.delete(midi);
          voice.release(false);
        }
      }
    }
  }

  /**
   * Subtle acoustic felt-rail lift/drop breath when the sustain pedal engages or releases.
   */
  private playPedalMechanismSound(down: boolean): void {
    if (!this.ctx || !this.preGain || !this.hammerNoiseBuffer) return;
    if (this.tone !== 'grand-piano' && this.tone !== 'felt-piano') return;
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.hammerNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(down ? 185 : 125, now);
    filter.Q.setValueAtTime(0.65, now);

    const gain = ctx.createGain();
    const peak = this.tone === 'felt-piano' ? 0.028 : 0.021;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + (down ? 0.014 : 0.009));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.054);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.preGain);
    if (down && this.pianoHallSend) {
      gain.connect(this.pianoHallSend);
    }

    noise.start(now);
    noise.stop(now + 0.058);
  }

  /**
   * Quiet sympathetic string resonance bloom routed into the concert-hall chamber whenever
   * the sustain pedal is held or multiple voices overlap across the open soundboard.
   */
  private triggerSympatheticResonance(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    stretchCents: number,
    isFelt: boolean
  ): void {
    if (!this.pianoHallSend) return;
    if (!this.sustainPedalDown && this.activeVoices.size < 1) return;
    if (midi > 84) return;

    const now = ctx.currentTime;
    const fundamental = midiToFreq(midi) * Math.pow(2, stretchCents / 1200);
    const pedalFactor = this.sustainPedalDown ? 1.55 : 0.72;
    const densityFactor = Math.min(1.25, 0.78 + this.activeVoices.size * 0.12);
    const baseGain =
      Math.min(0.026, velocityToAcousticGain(velocity) * (isFelt ? 0.014 : 0.019) * pedalFactor * densityFactor);
    if (baseGain < 0.001) return;

    const partials: Array<{ ratio: number; weight: number; decaySec: number }> = [
      { ratio: 2, weight: 0.68, decaySec: this.sustainPedalDown ? 2.15 : 1.35 },
      { ratio: 3, weight: 0.32, decaySec: this.sustainPedalDown ? 1.65 : 1.05 },
    ];

    for (const partial of partials) {
      const freq = fundamental * partial.ratio;
      if (freq > 3800) continue;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const pGain = ctx.createGain();
      const target = baseGain * partial.weight;
      pGain.gain.setValueAtTime(0.0001, now);
      pGain.gain.linearRampToValueAtTime(target, now + 0.045);
      pGain.gain.setTargetAtTime(0.0001, now + 0.05, partial.decaySec / 3.2);

      osc.connect(pGain);
      pGain.connect(this.pianoHallSend);

      osc.start(now);
      osc.stop(now + partial.decaySec + 0.12);
    }
  }

  /**
   * Whisper-quiet felt damper cushion sound when a held key below E6 (MIDI 88) releases.
   */
  private playDamperReleaseSound(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    isFelt: boolean
  ): void {
    if (!this.hammerNoiseBuffer || midi >= 88) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.hammerNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoff = Math.max(175, Math.min(410, (isFelt ? 210 : 255) + (midi - 48) * 2.4));
    filter.frequency.setValueAtTime(cutoff, now);
    filter.Q.setValueAtTime(0.5, now);

    const gain = ctx.createGain();
    const peak = isFelt ? 0.026 : 0.018;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    noise.start(now);
    noise.stop(now + 0.042);
  }

  /**
   * Switches mobile browser AudioSession between full-power media speaker ('playback')
   * and simultaneous mic+speaker ('play-and-record') so Listen & Touch modes use the main loudspeaker.
   */
  public setAudioSessionMode(micRecordingActive: boolean): void {
    try {
      const nav = navigator as Navigator & {
        audioSession?: { type: string };
      };
      if (nav.audioSession) {
        nav.audioSession.type = micRecordingActive ? 'play-and-record' : 'playback';
      }
    } catch {
      // ignore unsupported browsers
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      // 1. Clean uncolored master gain with natural dynamic headroom
      this.preGain = this.ctx.createGain();
      this.preGain.gain.value = this.volume * 0.92;

      // 2. Transparent safety peak limiter only (-6 dB threshold) so acoustic piano
      //    transients and natural decay breathe freely without harsh EQ or compression pumping
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -6;
      this.compressor.knee.value = 6;
      this.compressor.ratio.value = 12;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.18;

      // 3. Full-scale output ceiling (0.96)
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.96;

      this.preGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.buildWavetables(this.ctx);
      this.buildHarmoniumChamber(this.ctx);
    }

    if (this.tone === 'harmonium') {
      this.ensureHarmoniumSamplesDecoded(this.ctx);
    } else if (this.tone !== 'electric-piano') {
      this.ensurePianoSamplesDecoded(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Prefetches the 21 stereo Salamander Yamaha C5 Concert Grand MP3 samples into memory
   * (middle octaves first) so real acoustic piano playback starts almost instantaneously.
   */
  public prefetchPianoSamples(): void {
    if (this.pianoFetchStarted) return;
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    this.pianoFetchStarted = true;

    PIANO_SAMPLE_POINTS.forEach(({ midi, url }) => {
      void fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buf) => {
          this.pianoRawBuffers.set(midi, buf);
          if (this.ctx && !this.pianoDecodedSamples.has(midi)) {
            void this.decodeSinglePianoSample(this.ctx, midi, buf);
          }
        })
        .catch(() => {
          // Offline or unavailable: 3-string synth fallback handles playback cleanly
        });
    });
  }

  private ensurePianoSamplesDecoded(ctx: AudioContext): void {
    if (!this.pianoFetchStarted) {
      this.prefetchPianoSamples();
    }
    if (this.pianoDecodingStarted) return;
    this.pianoDecodingStarted = true;

    for (const [midi, raw] of this.pianoRawBuffers.entries()) {
      if (!this.pianoDecodedSamples.has(midi)) {
        void this.decodeSinglePianoSample(ctx, midi, raw);
      }
    }
  }

  private async decodeSinglePianoSample(
    ctx: AudioContext,
    midi: number,
    raw: ArrayBuffer
  ): Promise<void> {
    try {
      const audioBuf = await ctx.decodeAudioData(raw.slice(0));
      this.pianoDecodedSamples.set(midi, analyzePianoBuffer(midi, audioBuf));
    } catch {
      // Ignore individual decode failure; nearest decoded sample or synth fallback will play
    }
  }

  private findNearestPianoSample(midi: number): DecodedPianoSample | null {
    if (this.pianoDecodedSamples.size === 0) return null;
    let best: DecodedPianoSample | null = null;
    let bestDist = Infinity;
    for (const sample of this.pianoDecodedSamples.values()) {
      const dist = Math.abs(midi - sample.midi);
      if (dist < bestDist) {
        bestDist = dist;
        best = sample;
      }
    }
    return best;
  }

  /**
   * Prefetches the 10 CC0 Yale Euterpea Studio harmonium MP3 files into memory so decoding
   * completes almost instantaneously when Harmonium mode is used.
   */
  public prefetchHarmoniumSamples(): void {
    if (this.harmoniumFetchStarted) return;
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    this.harmoniumFetchStarted = true;

    HARMONIUM_SAMPLE_POINTS.forEach(({ midi, url }) => {
      void fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buf) => {
          this.harmoniumRawBuffers.set(midi, buf);
          if (this.ctx && !this.harmoniumDecodedSamples.has(midi)) {
            void this.decodeSingleHarmoniumSample(this.ctx, midi, buf);
          }
        })
        .catch(() => {
          // Offline or unavailable: synth fallback handles playback cleanly
        });
    });
  }

  private ensureHarmoniumSamplesDecoded(ctx: AudioContext): void {
    if (!this.harmoniumFetchStarted) {
      this.prefetchHarmoniumSamples();
    }
    if (this.harmoniumDecodingStarted) return;
    this.harmoniumDecodingStarted = true;

    for (const [midi, raw] of this.harmoniumRawBuffers.entries()) {
      if (!this.harmoniumDecodedSamples.has(midi)) {
        void this.decodeSingleHarmoniumSample(ctx, midi, raw);
      }
    }
  }

  private async decodeSingleHarmoniumSample(
    ctx: AudioContext,
    midi: number,
    raw: ArrayBuffer
  ): Promise<void> {
    try {
      const audioBuf = await ctx.decodeAudioData(raw.slice(0));
      this.harmoniumDecodedSamples.set(midi, analyzeHarmoniumBuffer(midi, audioBuf));
    } catch {
      // Ignore individual decode error; nearest decoded sample or synth fallback will play
    }
  }

  private findNearestHarmoniumSample(midi: number): DecodedHarmoniumSample | null {
    if (this.harmoniumDecodedSamples.size === 0) return null;
    let best: DecodedHarmoniumSample | null = null;
    let bestDist = Infinity;
    for (const sample of this.harmoniumDecodedSamples.values()) {
      const dist = Math.abs(midi - sample.midi);
      if (dist < bestDist) {
        bestDist = dist;
        best = sample;
      }
    }
    return best;
  }

  private buildWavetables(ctx: AudioContext): void {
    // 1. Concert Grand Piano (Mid/Treble): natural string harmonic taper with subtle odd/even balance
    const imagGrandMid = new Float32Array([
      0, 1.0, 0.58, 0.34, 0.19, 0.11, 0.065, 0.025, 0.018, 0.009,
    ]);
    this.grandMidWave = ctx.createPeriodicWave(
      new Float32Array(imagGrandMid.length),
      imagGrandMid
    );

    // 2. Concert Grand Piano (Bass < 340 Hz): strong 2nd–6th harmonics so low notes sing on mobile speakers
    const imagGrandBass = new Float32Array([
      0, 0.78, 1.0, 0.76, 0.52, 0.34, 0.21, 0.11, 0.07, 0.04, 0.02,
    ]);
    this.grandBassWave = ctx.createPeriodicWave(
      new Float32Array(imagGrandBass.length),
      imagGrandBass
    );

    // 3. Warm Felt Upright Piano: round fundamental & warm 2nd/3rd partials, soft upper rolloff
    const imagFelt = new Float32Array([0, 1.0, 0.52, 0.24, 0.09, 0.035, 0.012]);
    this.feltWave = ctx.createPeriodicWave(new Float32Array(imagFelt.length), imagFelt);

    // 4a. Indian Harmonium Male (Madhya 8') Palitana Brass Free-Reed Spectrum:
    // Asymmetric free-reed airflow pulse (rich 2nd/3rd, natural 4th dip, nasal 5th-7th singing formants)
    const imagHarmonium = new Float32Array([
      0, 1.0, 0.82, 0.68, 0.36, 0.48, 0.31, 0.24, 0.14, 0.12, 0.085, 0.06, 0.042, 0.028, 0.018,
      0.011, 0.006,
    ]);
    const realHarmonium = new Float32Array(imagHarmonium.length);
    realHarmonium[2] = 0.14;
    realHarmonium[3] = -0.09;
    realHarmonium[4] = 0.06;
    realHarmonium[5] = -0.04;
    this.harmoniumWave = ctx.createPeriodicWave(realHarmonium, imagHarmonium);

    // 4b. Indian Harmonium Bass (Kharaj 16') Deep Brass Reed Spectrum:
    // Strong 2nd/3rd warmth so sub-octave bass reed sings clearly on mobile & laptop speakers
    const imagHarmoniumBass = new Float32Array([
      0, 0.72, 1.0, 0.78, 0.44, 0.38, 0.22, 0.15, 0.09, 0.06, 0.038, 0.022, 0.012, 0.006,
    ]);
    const realHarmoniumBass = new Float32Array(imagHarmoniumBass.length);
    realHarmoniumBass[2] = 0.12;
    realHarmoniumBass[3] = -0.07;
    realHarmoniumBass[4] = 0.05;
    this.harmoniumBassWave = ctx.createPeriodicWave(realHarmoniumBass, imagHarmoniumBass);

    // 5. Casio CTK-551 Stage Piano 00: bright, articulate digital stage piano
    const imagStage = new Float32Array([
      0, 1.0, 0.68, 0.44, 0.28, 0.17, 0.1, 0.06, 0.035,
    ]);
    this.stageBrightWave = ctx.createPeriodicWave(
      new Float32Array(imagStage.length),
      imagStage
    );

    // 6. Vintage Electric Piano Tine body: fundamental + warm 2nd & subtle bell partial
    const imagEp = new Float32Array([0, 1.0, 0.32, 0.08, 0.03, 0.01, 0.025]);
    this.epTineWave = ctx.createPeriodicWave(new Float32Array(imagEp.length), imagEp);

    // 7. Short 55ms warm wood/felt hammer strike noise buffer for realistic acoustic piano thump
    const sampleCount = Math.floor(ctx.sampleRate * 0.055);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.18 * white) / 1.18;
      const env = Math.exp(-i / (ctx.sampleRate * 0.012));
      data[i] = lastOut * 2.8 * env;
    }
    this.hammerNoiseBuffer = buffer;

    // 8. Seamless 1.6s warm pink air-breath buffer for authentic harmonium bellows airflow & valve chiff
    const airLen = Math.floor(ctx.sampleRate * 1.6);
    const airBuf = ctx.createBuffer(1, airLen, ctx.sampleRate);
    const airData = airBuf.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0;
    for (let i = 0; i < airLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      airData[i] = (b0 + b1 + b2 + white * 0.02) * 1.6;
    }
    // Equal-power crossfade at buffer boundaries for click-free looping
    const fadeSamples = Math.floor(ctx.sampleRate * 0.08);
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      const idxEnd = airLen - fadeSamples + i;
      airData[idxEnd] = airData[idxEnd] * (1 - t) + airData[i] * t;
    }
    this.bellowsNoiseBuffer = airBuf;
  }

  /**
   * Builds a shared Burma-teak reed chamber formant network + intimate studio room ConvolverNode
   * so chords and held swaras resonate together inside one cohesive wooden harmonium body.
   */
  private buildHarmoniumChamber(ctx: AudioContext): void {
    if (!this.preGain) return;

    const bus = ctx.createGain();
    bus.gain.value = 1.0;

    // 1. Teakwood box chest body warmth (295 Hz)
    const teakBody = ctx.createBiquadFilter();
    teakBody.type = 'peaking';
    teakBody.frequency.value = 295;
    teakBody.Q.value = 1.15;
    teakBody.gain.value = 3.8;

    // 2. Signature vocal/nasal Indian free-reed singing formant (780 Hz)
    const singingFormant = ctx.createBiquadFilter();
    singingFormant.type = 'peaking';
    singingFormant.frequency.value = 780;
    singingFormant.Q.value = 1.65;
    singingFormant.gain.value = 4.2;

    // 3. Gentle anti-honk cut at 1280 Hz to remove cheap-synth boxiness
    const antiHonk = ctx.createBiquadFilter();
    antiHonk.type = 'peaking';
    antiHonk.frequency.value = 1280;
    antiHonk.Q.value = 1.5;
    antiHonk.gain.value = -2.6;

    // 4. Crisp brass reed-slot articulation presence (1920 Hz)
    const brassPresence = ctx.createBiquadFilter();
    brassPresence.type = 'peaking';
    brassPresence.frequency.value = 1920;
    brassPresence.Q.value = 1.85;
    brassPresence.gain.value = 2.5;

    // 5. Wooden slotted jali high-frequency air rolloff (3.3 kHz)
    const jaliRolloff = ctx.createBiquadFilter();
    jaliRolloff.type = 'lowpass';
    jaliRolloff.frequency.value = 3300;
    jaliRolloff.Q.value = 0.65;

    // Dry teak-chamber path
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.88;

    bus.connect(teakBody);
    teakBody.connect(singingFormant);
    singingFormant.connect(antiHonk);
    antiHonk.connect(brassPresence);
    brassPresence.connect(jaliRolloff);
    jaliRolloff.connect(dryGain);
    dryGain.connect(this.preGain);

    // Warm Baithak / Studio Acoustic Room Impulse-Response Reverb (0.85s)
    try {
      const irSec = 0.85;
      const irLen = Math.floor(ctx.sampleRate * irSec);
      const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
      const earlyReflectionMs = [11, 18, 27, 39, 54];
      for (let ch = 0; ch < 2; ch++) {
        const out = irBuf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const t = i / ctx.sampleRate;
          const decay = Math.exp(-t / 0.21);
          const white = Math.random() * 2 - 1;
          // 1-pole dark wooden room damping so reverb stays warm and never metallic
          lp = lp * 0.72 + white * 0.28;
          out[i] = lp * decay * 0.42;
        }
        // Subtle warm early reflections for realistic room placement
        earlyReflectionMs.forEach((ms, rIdx) => {
          const offset = Math.floor(((ms + ch * 2.5) / 1000) * ctx.sampleRate);
          if (offset < irLen) {
            out[offset] += (rIdx % 2 === 0 ? 1 : -1) * (0.28 / (rIdx + 1));
          }
        });
      }

      const convolver = ctx.createConvolver();
      convolver.buffer = irBuf;

      const reverbHp = ctx.createBiquadFilter();
      reverbHp.type = 'highpass';
      reverbHp.frequency.value = 180;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.24;

      jaliRolloff.connect(reverbHp);
      reverbHp.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(this.preGain);

      // Dedicated clean acoustic bus for the real Yale Euterpea Studio CC0 harmonium samples:
      // preserves the real recorded teakwood timbre, adds subtle stereo multi-reed chorus + room reverb.
      const samplerBus = ctx.createGain();
      samplerBus.gain.value = 1.0;

      const samplerDry = ctx.createGain();
      samplerDry.gain.value = 0.88;
      samplerBus.connect(samplerDry);
      samplerDry.connect(this.preGain);

      // Gentle stereo reed-bank chorus (mimics stacked slightly-detuned harmonium reeds)
      const chorusLp = ctx.createBiquadFilter();
      chorusLp.type = 'lowpass';
      chorusLp.frequency.value = 2900;
      samplerBus.connect(chorusLp);

      const delayL = ctx.createDelay(0.06);
      const delayR = ctx.createDelay(0.06);
      delayL.delayTime.value = 0.013;
      delayR.delayTime.value = 0.019;

      const chorusLfo = ctx.createOscillator();
      chorusLfo.type = 'sine';
      chorusLfo.frequency.value = 0.45;
      const depthL = ctx.createGain();
      depthL.gain.value = 0.0022;
      const depthR = ctx.createGain();
      depthR.gain.value = -0.0024;
      chorusLfo.connect(depthL);
      chorusLfo.connect(depthR);
      depthL.connect(delayL.delayTime);
      depthR.connect(delayR.delayTime);
      chorusLfo.start();

      const chorusWet = ctx.createGain();
      chorusWet.gain.value = 0.24;
      chorusLp.connect(delayL);
      chorusLp.connect(delayR);
      delayL.connect(chorusWet);
      delayR.connect(chorusWet);
      chorusWet.connect(this.preGain);

      // Tasteful studio room reverb send for real harmonium samples
      const samplerReverbSend = ctx.createGain();
      samplerReverbSend.gain.value = 0.16;
      samplerBus.connect(samplerReverbSend);
      samplerReverbSend.connect(reverbHp);

      this.harmoniumSamplerBus = samplerBus;

      // Dedicated 1.8s Concert-Hall Stereo Room Reverb for natural acoustic piano bloom
      // Smooth 8ms onset ramp + warm 1-pole wood damping + organic polynomial decay (1 - a)^2.6
      const hallSec = 1.8;
      const hallLen = Math.floor(ctx.sampleRate * hallSec);
      const hallBuf = ctx.createBuffer(2, hallLen, ctx.sampleRate);
      const onsetSamples = ctx.sampleRate * 0.008;
      for (let ch = 0; ch < 2; ch++) {
        const out = hallBuf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < hallLen; i++) {
          const progress = i / hallLen;
          const white = Math.random() * 2 - 1;
          lp = lp * 0.72 + white * 0.28;
          const ramp = Math.min(1, i / onsetSamples);
          out[i] = lp * ramp * Math.pow(1 - progress, 2.6);
        }
      }

      const hallConvolver = ctx.createConvolver();
      hallConvolver.buffer = hallBuf;
      const hallSend = ctx.createGain();
      hallSend.gain.value = 0.16;
      hallSend.connect(hallConvolver);
      hallConvolver.connect(this.preGain);
      this.pianoHallSend = hallSend;

      // Dedicated Stereo Buses for Real Salamander Yamaha C5 Piano Samples:
      // 1) Concert Grand: pure uncolored stereo grand + 1.8s acoustic concert-hall room send
      const grandBus = ctx.createGain();
      grandBus.gain.value = 1.0;
      grandBus.connect(this.preGain);
      grandBus.connect(hallSend);
      this.pianoGrandBus = grandBus;

      // 2) Warm Felt Piano: wool-felt muffler warmth (gentle 240 Hz wood + smooth 1.85 kHz rolloff)
      const feltBus = ctx.createGain();
      feltBus.gain.value = 1.08;
      const feltWood = ctx.createBiquadFilter();
      feltWood.type = 'peaking';
      feltWood.frequency.value = 240;
      feltWood.Q.value = 0.85;
      feltWood.gain.value = 2.2;
      const feltMuffler = ctx.createBiquadFilter();
      feltMuffler.type = 'lowpass';
      feltMuffler.frequency.value = 1850;
      feltMuffler.Q.value = 0.45;
      feltBus.connect(feltWood);
      feltWood.connect(feltMuffler);
      feltMuffler.connect(this.preGain);
      const feltRevSend = ctx.createGain();
      feltRevSend.gain.value = 1.25;
      feltMuffler.connect(feltRevSend);
      feltRevSend.connect(hallSend);
      this.pianoFeltBus = feltBus;

      // 3) Casio Stage 00: articulate balanced stage grand that cuts cleanly over backing rhythms
      const stageBus = ctx.createGain();
      stageBus.gain.value = 1.02;
      const stageTightBass = ctx.createBiquadFilter();
      stageTightBass.type = 'highpass';
      stageTightBass.frequency.value = 95;
      stageTightBass.Q.value = 0.65;
      const stageSparkle = ctx.createBiquadFilter();
      stageSparkle.type = 'highshelf';
      stageSparkle.frequency.value = 2800;
      stageSparkle.gain.value = 2.4;
      stageBus.connect(stageTightBass);
      stageTightBass.connect(stageSparkle);
      stageSparkle.connect(this.preGain);
      const stageRevSend = ctx.createGain();
      stageRevSend.gain.value = 0.7;
      stageSparkle.connect(stageRevSend);
      stageRevSend.connect(hallSend);
      this.pianoStageBus = stageBus;
    } catch {
      // Fallback safely to dry chamber if ConvolverNode is unavailable
      const fallbackSamplerBus = ctx.createGain();
      fallbackSamplerBus.gain.value = 0.95;
      fallbackSamplerBus.connect(this.preGain);
      this.harmoniumSamplerBus = fallbackSamplerBus;
      this.pianoGrandBus = this.preGain;
      this.pianoFeltBus = this.preGain;
      this.pianoStageBus = this.preGain;
      this.pianoHallSend = null;
    }

    this.harmoniumBus = bus;
  }

  /**
   * Starts an interactive note (Touch keyboard, Computer keyboard, or Roland UM-ONE MIDI)
   * that sustains naturally while held—allowing continuous bellows sustain on Harmonium
   * and realistic string ring + damper release on Concert Grand & Felt Piano.
   */
  public startNote(midi: number, velocity = 0.86): void {
    const existing = this.activeVoices.get(midi);
    if (existing) {
      this.activeVoices.delete(midi);
      existing.release(true);
    }

    if (this.activeVoices.size >= 28) {
      const oldestKey = this.activeVoices.keys().next().value;
      if (oldestKey !== undefined) {
        const oldest = this.activeVoices.get(oldestKey);
        this.activeVoices.delete(oldestKey);
        oldest?.release(true);
      }
    }

    const voice = this.triggerVoice(midi, velocity, null);
    if (voice) {
      this.activeVoices.set(midi, voice);
    }
  }

  /**
   * Releases an interactive held note (applying damper release on pianos or closing the reed valve on Harmonium).
   */
  public stopNote(midi: number): void {
    const voice = this.activeVoices.get(midi);
    if (!voice) return;

    if (this.sustainPedalDown && voice.tone !== 'harmonium') {
      voice.sustainedByPedal = true;
      return;
    }

    this.activeVoices.delete(midi);
    voice.release(false);
  }

  public stopAllNotes(): void {
    for (const [, voice] of this.activeVoices.entries()) {
      voice.release(true);
    }
    this.activeVoices.clear();
  }

  /**
   * Plays a note for an explicit duration (used by Listen Mode, Drills, Chords, Reference C4, etc.).
   */
  public playNote(midi: number, durationSec = 0.85, velocity = 0.88): void {
    this.triggerVoice(midi, velocity, Math.max(0.12, durationSec));
  }

  private triggerVoice(
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    const ctx = this.ensureContext();
    if (!this.preGain) return null;

    const tone = this.tone;
    if (tone === 'harmonium') {
      return this.triggerHarmoniumVoice(ctx, midi, velocity, fixedDurationSec);
    }
    if (tone === 'electric-piano') {
      return this.triggerElectricPianoVoice(ctx, midi, velocity, fixedDurationSec);
    }
    return this.triggerAcousticOrStagePianoVoice(ctx, tone, midi, velocity, fixedDurationSec);
  }

  private triggerAcousticOrStagePianoVoice(
    ctx: AudioContext,
    tone: 'grand-piano' | 'felt-piano' | 'stage-piano',
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    this.ensurePianoSamplesDecoded(ctx);
    const nearestSample = this.findNearestPianoSample(midi);
    if (nearestSample) {
      return this.triggerSampledPianoVoice(
        ctx,
        tone,
        nearestSample,
        midi,
        velocity,
        fixedDurationSec
      );
    }

    return this.triggerSynthPianoFallback(ctx, tone, midi, velocity, fixedDurationSec);
  }

  /**
   * Plays a real stereo Salamander Yamaha C5 Concert Grand Piano recording pitch-interpolated
   * to the exact MIDI note, with velocity-sensitive hammer brightness, acoustic tone shaping
   * (Concert Grand / Warm Felt / Stage 00), natural 16s string ring, and smooth damper release.
   */
  private triggerSampledPianoVoice(
    ctx: AudioContext,
    tone: 'grand-piano' | 'felt-piano' | 'stage-piano',
    sample: DecodedPianoSample,
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    const dest =
      tone === 'felt-piano'
        ? this.pianoFeltBus ?? this.preGain
        : tone === 'stage-piano'
          ? this.pianoStageBus ?? this.preGain
          : this.pianoGrandBus ?? this.preGain;
    if (!dest) return null;

    const now = ctx.currentTime;
    const vel = Math.min(1.0, Math.max(0.12, velocity));
    const isFelt = tone === 'felt-piano';
    const isStage = tone === 'stage-piano';

    const semitoneDiff = midi - sample.midi;
    const playbackRate = Math.pow(2, semitoneDiff / 12);
    const stretchCents = isStage ? 0 : getConcertStretchCents(midi);

    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.playbackRate.setValueAtTime(playbackRate, now);
    if (stretchCents !== 0 && src.detune) {
      src.detune.setValueAtTime(stretchCents, now);
    }

    // Expressive nonlinear hammer-felt brightness filter (Q=0.4 for zero harsh resonance)
    const velFilter = ctx.createBiquadFilter();
    velFilter.type = 'lowpass';
    const baseCutoff = velocityToHammerCutoff(vel);
    const brightnessCutoff = isFelt
      ? Math.min(3200, baseCutoff * 0.42)
      : isStage
        ? Math.min(20000, baseCutoff * 1.15)
        : Math.min(20000, baseCutoff);
    velFilter.frequency.setValueAtTime(brightnessCutoff, now);
    velFilter.Q.setValueAtTime(0.4, now);

    const noteGain = ctx.createGain();
    const peak = velocityToAcousticGain(vel) * (isFelt ? 1.12 : 1.05);

    if (isFelt) {
      // Soft wool-felt hammer onset
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(peak, now + 0.011);
    } else {
      // Preserve natural Yamaha C5 hammer transient at full clarity
      noteGain.gain.setValueAtTime(peak, now);
    }

    // Subtle player-bench stereo image (bass gently left, treble gently right)
    const panAmount = Math.max(-0.26, Math.min(0.26, ((midi - 60) / 36) * 0.24));
    let outputNode: AudioNode = noteGain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panAmount, now);
      noteGain.connect(panner);
      outputNode = panner;
    }

    src.connect(velFilter);
    velFilter.connect(noteGain);
    outputNode.connect(dest);

    // Sympathetic open-soundboard harmonic shimmer on acoustic grand & felt pianos
    if (!isStage) {
      this.triggerSympatheticResonance(ctx, midi, vel, stretchCents, isFelt);
    }

    const availableDur = Math.max(0.4, (sample.buffer.duration - sample.onsetSec) / playbackRate);
    const registerDampSec = getPianoDamperReleaseSec(midi);
    const effectiveDampSec = isFelt
      ? Math.max(registerDampSec, 0.28)
      : isStage
        ? Math.min(registerDampSec, 0.28)
        : registerDampSec;

    src.start(now, sample.onsetSec);

    if (fixedDurationSec !== null) {
      const holdUntil = now + Math.min(availableDur - 0.15, Math.max(0.14, fixedDurationSec));
      const endAt = Math.min(now + availableDur, holdUntil + effectiveDampSec);
      noteGain.gain.setValueAtTime(peak, Math.max(now + 0.015, holdUntil));
      noteGain.gain.setTargetAtTime(0.0001, Math.max(now + 0.015, holdUntil), effectiveDampSec / 3);
      src.stop(endAt + 0.05);
      return null;
    }

    // Held interactively: ring naturally for the full real Yamaha C5 acoustic decay (up to 16s!)
    const naturalStopAt = now + availableDur;
    src.stop(naturalStopAt + 0.02);

    const voice: ActiveVoice = {
      midi,
      tone,
      startedAt: now,
      released: false,
      sustainedByPedal: false,
      release: (immediate = false) => {
        if (voice.released) return;
        voice.released = true;
        const t = ctx.currentTime;
        const minRingUntil = Math.max(t, now + 0.04);
        const dampSec = immediate ? 0.03 : effectiveDampSec;
        try {
          noteGain.gain.cancelScheduledValues(minRingUntil);
          noteGain.gain.setValueAtTime(noteGain.gain.value, minRingUntil);
          noteGain.gain.setTargetAtTime(0.0001, minRingUntil, dampSec / 3);
          src.stop(minRingUntil + dampSec + 0.06);
          if (!immediate && !isStage && t - now >= 0.09) {
            this.playDamperReleaseSound(ctx, dest, midi, isFelt);
          }
        } catch {
          // ignore if sample already finished natural decay
        }
      },
    };
    return voice;
  }

  private triggerSynthPianoFallback(
    ctx: AudioContext,
    tone: 'grand-piano' | 'felt-piano' | 'stage-piano',
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    if (!this.preGain) return null;

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const vel = Math.min(1.1, Math.max(0.22, velocity));

    const isFelt = tone === 'felt-piano';
    const isStage = tone === 'stage-piano';

    const wave = isFelt
      ? freq < 300
        ? this.grandBassWave
        : this.feltWave
      : isStage
        ? freq < 330
          ? this.grandBassWave
          : this.stageBrightWave
        : freq < 340
          ? this.grandBassWave
          : this.grandMidWave;

    const registerDecay = Math.max(0.95, Math.min(3.8, 2.7 * Math.pow(261.63 / freq, 0.35)));
    const holdSpan =
      fixedDurationSec !== null ? Math.max(0.18, fixedDurationSec) : registerDecay;

    const noteGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const startCutoff = isFelt
      ? Math.min(freq * (3.6 + vel * 2.2), 3400)
      : isStage
        ? Math.min(freq * (8.5 + vel * 4.0), 8600)
        : Math.min(freq * (6.2 + vel * 3.8), 6800);
    const endCutoff = isFelt
      ? Math.max(freq * 1.65, 520)
      : Math.max(freq * 2.35, 720);

    filter.frequency.setValueAtTime(startCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(
      endCutoff,
      now + Math.max(0.32, Math.min(2.2, holdSpan * 0.9))
    );

    const oscillators: OscillatorNode[] = [];

    // String 1: Center pitch
    const osc1 = ctx.createOscillator();
    if (wave) osc1.setPeriodicWave(wave);
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(filter);
    oscillators.push(osc1);

    // String 2: Warm unison detuned string
    const osc2 = ctx.createOscillator();
    if (wave) osc2.setPeriodicWave(wave);
    osc2.frequency.setValueAtTime(freq, now);
    osc2.detune.setValueAtTime(isStage ? 3.8 : 2.3, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.56, now);
    osc2.connect(g2);
    g2.connect(filter);
    oscillators.push(osc2);

    // String 3: 3-string acoustic unison chorus on mid & high keys (Concert Grand & Felt Upright)
    if (!isStage && midi >= 48) {
      const osc3 = ctx.createOscillator();
      if (wave) osc3.setPeriodicWave(wave);
      osc3.frequency.setValueAtTime(freq, now);
      osc3.detune.setValueAtTime(-2.1, now);
      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.46, now);
      osc3.connect(g3);
      g3.connect(filter);
      oscillators.push(osc3);
    }

    // Wooden Felt-Hammer Thump (bandpass-filtered wood impact noise)
    let noiseSrc: AudioBufferSourceNode | null = null;
    if (this.hammerNoiseBuffer && !isStage) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.hammerNoiseBuffer;
      const thumpBp = ctx.createBiquadFilter();
      thumpBp.type = 'bandpass';
      thumpBp.frequency.setValueAtTime(
        isFelt
          ? Math.min(950, Math.max(260, freq * 1.5))
          : Math.min(2100, Math.max(360, freq * 2.4)),
        now
      );
      thumpBp.Q.setValueAtTime(1.4, now);
      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(vel * (isFelt ? 0.24 : 0.3), now);
      noiseSrc.connect(thumpBp);
      thumpBp.connect(thumpGain);
      thumpGain.connect(noteGain);
    }

    // Crisp Hammer-String Attack Partial (first 26–34ms)
    const hammerOsc = ctx.createOscillator();
    hammerOsc.type = 'triangle';
    hammerOsc.frequency.setValueAtTime(
      Math.min(freq * (isFelt ? 2 : 3), isFelt ? 2400 : 4400),
      now
    );
    const hammerGain = ctx.createGain();
    hammerGain.gain.setValueAtTime(0.0001, now);
    hammerGain.gain.linearRampToValueAtTime(
      vel * (isFelt ? 0.14 : isStage ? 0.36 : 0.26),
      now + (isFelt ? 0.007 : 0.0035)
    );
    hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + (isFelt ? 0.042 : 0.032));
    hammerOsc.connect(hammerGain);
    hammerGain.connect(filter);

    // Two-stage acoustic piano amplitude envelope (initial hammer rebound -> long soundboard sustain)
    const attackSec = isFelt ? 0.013 : 0.006;
    const peak = vel * (isFelt ? 0.96 : 0.9);
    const reboundLevel = peak * (isFelt ? 0.68 : 0.6);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + attackSec);
    noteGain.gain.exponentialRampToValueAtTime(reboundLevel, now + attackSec + 0.095);

    filter.connect(noteGain);
    noteGain.connect(this.preGain);

    oscillators.forEach((o) => o.start(now));
    hammerOsc.start(now);
    hammerOsc.stop(now + 0.05);
    if (noiseSrc) {
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.055);
    }

    if (fixedDurationSec !== null) {
      const endAt = now + holdSpan + 0.16;
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endAt);
      oscillators.forEach((o) => o.stop(endAt + 0.02));
      return null;
    }

    const naturalEndAt = now + registerDecay + 0.4;
    noteGain.gain.exponentialRampToValueAtTime(0.0001, naturalEndAt);
    oscillators.forEach((o) => o.stop(naturalEndAt + 0.03));

    const voice: ActiveVoice = {
      midi,
      tone,
      startedAt: now,
      released: false,
      sustainedByPedal: false,
      release: (immediate = false) => {
        if (voice.released) return;
        voice.released = true;
        const t = ctx.currentTime;
        const minRingUntil = Math.max(t, now + 0.075);
        const dampSec = immediate ? 0.035 : isFelt ? 0.19 : 0.15;
        try {
          noteGain.gain.cancelScheduledValues(minRingUntil);
          noteGain.gain.setTargetAtTime(0.0001, minRingUntil, dampSec / 3.5);
          const stopTime = minRingUntil + dampSec + 0.05;
          oscillators.forEach((o) => o.stop(stopTime));
        } catch {
          // ignore if oscillator already finished natural decay
        }
      },
    };
    return voice;
  }

  /**
   * Authentic Indian Calcutta / Palitana Bass-Male Double-Reed Harmonium (Samvadini / Peti):
   * - Tightly tuned dual Madhya (Male 8') brass reeds (0¢ & +2.2¢) + warm Kharaj (Bass 16') sub-octave reed
   *   for deep, woody, singing Indian classical accompaniment (no thin organ buzz or accordion vibrato).
   * - Realistic physical free-reed attack: slight ~6¢ flat startup sag that blooms into pitch over 34ms
   *   as bellows air opens the pallet valve, paired with soft bandpass bellows air breath.
   * - Gentle 0.65 Hz slow hand-pumped bellows pressure swell on amplitude & shutter filter + shared
   *   teakwood cavity formants and warm studio room impulse-response reverb.
   */
  private triggerHarmoniumVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    this.ensureHarmoniumSamplesDecoded(ctx);

    const nearestSample = this.findNearestHarmoniumSample(midi);
    if (nearestSample) {
      return this.triggerSampledHarmoniumVoice(
        ctx,
        nearestSample,
        midi,
        velocity,
        fixedDurationSec
      );
    }

    return this.triggerSynthHarmoniumFallback(ctx, midi, velocity, fixedDurationSec);
  }

  /**
   * Plays a real Yale Euterpea Studio Indian harmonium sample (CC0) pitch-interpolated
   * to the exact MIDI pitch, layered with a subtle detuned 2nd reed bank (+2.8¢ with 80ms
   * buffer offset for organic multi-reed beating without comb filtering) and routed through
   * the stereo reed-chorus & warm room reverb bus.
   */
  private triggerSampledHarmoniumVoice(
    ctx: AudioContext,
    sample: DecodedHarmoniumSample,
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    const dest = this.harmoniumSamplerBus ?? this.preGain;
    if (!dest) return null;

    const now = ctx.currentTime;
    const vel = Math.min(1.08, Math.max(0.32, velocity));
    const semitoneDiff = midi - sample.midi;
    const baseRate = Math.pow(2, semitoneDiff / 12);

    const noteGain = ctx.createGain();
    const sources: AudioBufferSourceNode[] = [];

    // Primary recorded reed
    const src1 = ctx.createBufferSource();
    src1.buffer = sample.buffer;
    src1.playbackRate.setValueAtTime(baseRate, now);
    src1.loop = true;
    src1.loopStart = sample.loopStart;
    src1.loopEnd = sample.loopEnd;
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.76, now);
    src1.connect(g1);
    g1.connect(noteGain);
    sources.push(src1);

    // Layered second reed bank (+2.8¢ slightly detuned, phase-offset 85ms into steady reed body)
    const src2 = ctx.createBufferSource();
    src2.buffer = sample.buffer;
    src2.playbackRate.setValueAtTime(baseRate * Math.pow(2, 2.8 / 1200), now);
    src2.loop = true;
    src2.loopStart = sample.loopStart;
    src2.loopEnd = sample.loopEnd;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.38, now);
    src2.connect(g2);
    g2.connect(noteGain);
    sources.push(src2);

    noteGain.connect(dest);

    const peak = vel * sample.gainTrim * 0.92;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.018);

    const secondStartOffset = Math.min(
      Math.max(sample.onsetSec, sample.loopStart - 0.1),
      sample.onsetSec + 0.085
    );
    src1.start(now, sample.onsetSec);
    src2.start(now, secondStartOffset);

    if (fixedDurationSec !== null) {
      const holdUntil = now + Math.max(0.14, fixedDurationSec);
      const releaseEnd = holdUntil + 0.1;
      noteGain.gain.setValueAtTime(peak, Math.max(now + 0.025, holdUntil));
      noteGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);
      sources.forEach((s) => s.stop(releaseEnd + 0.02));
      return null;
    }

    const safetyStopAt = now + 16;
    noteGain.gain.setValueAtTime(peak, safetyStopAt - 0.18);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, safetyStopAt);
    sources.forEach((s) => s.stop(safetyStopAt + 0.02));

    const voice: ActiveVoice = {
      midi,
      tone: 'harmonium',
      startedAt: now,
      released: false,
      sustainedByPedal: false,
      release: (immediate = false) => {
        if (voice.released) return;
        voice.released = true;
        const t = ctx.currentTime;
        const minRingUntil = Math.max(t, now + 0.045);
        const valveCloseSec = immediate ? 0.028 : 0.095;
        try {
          noteGain.gain.cancelScheduledValues(minRingUntil);
          noteGain.gain.setTargetAtTime(0.0001, minRingUntil, valveCloseSec / 3.4);
          const stopTime = minRingUntil + valveCloseSec + 0.05;
          sources.forEach((s) => s.stop(stopTime));
        } catch {
          // ignore if already stopped
        }
      },
    };
    return voice;
  }

  private triggerSynthHarmoniumFallback(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    const dest = this.harmoniumBus ?? this.preGain;
    if (!dest) return null;

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const vel = Math.min(1.08, Math.max(0.32, velocity));
    const maleWave = this.harmoniumWave;
    const bassWave = this.harmoniumBassWave ?? this.harmoniumWave;

    const noteGain = ctx.createGain();
    const swellGain = ctx.createGain();
    swellGain.gain.setValueAtTime(1.0, now);

    // Pitch-tracked wooden pallet shutter filter — opens gently during bellows attack
    const shutterLowpass = ctx.createBiquadFilter();
    shutterLowpass.type = 'lowpass';
    const openCutoff = Math.min(3150, Math.max(1380, freq * 5.2));
    shutterLowpass.frequency.setValueAtTime(openCutoff * 0.62, now);
    shutterLowpass.frequency.linearRampToValueAtTime(openCutoff, now + 0.048);
    shutterLowpass.Q.setValueAtTime(0.7, now);

    const oscillators: OscillatorNode[] = [];
    const bufferSources: AudioBufferSourceNode[] = [];

    // 1. Primary Male (Madhya 8') Brass Reed — slight physical free-reed startup sag (-6¢ -> 0¢)
    const maleReed1 = ctx.createOscillator();
    if (maleWave) maleReed1.setPeriodicWave(maleWave);
    else maleReed1.type = 'sawtooth';
    maleReed1.frequency.setValueAtTime(freq, now);
    maleReed1.detune.setValueAtTime(-6.5, now);
    maleReed1.detune.linearRampToValueAtTime(0, now + 0.036);
    const gMale1 = ctx.createGain();
    gMale1.gain.setValueAtTime(0.56, now);
    maleReed1.connect(gMale1);
    gMale1.connect(shutterLowpass);
    oscillators.push(maleReed1);

    // 2. Coupled Male Unison Brass Reed (+2.2¢ tight Calcutta tuning — warm slow organic shimmer)
    const maleReed2 = ctx.createOscillator();
    if (maleWave) maleReed2.setPeriodicWave(maleWave);
    else maleReed2.type = 'sawtooth';
    maleReed2.frequency.setValueAtTime(freq, now);
    maleReed2.detune.setValueAtTime(-4.0, now);
    maleReed2.detune.linearRampToValueAtTime(2.2, now + 0.04);
    const gMale2 = ctx.createGain();
    gMale2.gain.setValueAtTime(0.36, now);
    maleReed2.connect(gMale2);
    gMale2.connect(shutterLowpass);
    oscillators.push(maleReed2);

    // 3. Kharaj (Bass 16') Sub-Octave Coupler Reed — signature deep woody body on C3 and above
    if (midi >= 48) {
      const bassReed = ctx.createOscillator();
      if (bassWave) bassReed.setPeriodicWave(bassWave);
      else bassReed.type = 'sawtooth';
      bassReed.frequency.setValueAtTime(freq * 0.5, now);
      bassReed.detune.setValueAtTime(-7.5, now);
      bassReed.detune.linearRampToValueAtTime(-1.6, now + 0.048);

      const bassWarmLp = ctx.createBiquadFilter();
      bassWarmLp.type = 'lowpass';
      bassWarmLp.frequency.setValueAtTime(Math.min(1450, Math.max(620, freq * 2.4)), now);

      const bassBlend = midi >= 60 ? 0.42 : 0.3;
      const gBass = ctx.createGain();
      gBass.gain.setValueAtTime(bassBlend, now);
      bassReed.connect(bassWarmLp);
      bassWarmLp.connect(gBass);
      gBass.connect(shutterLowpass);
      oscillators.push(bassReed);
    } else {
      // Below C3, add gentle upper-octave Male clarity so low bass keys speak cleanly on phones
      const clarityReed = ctx.createOscillator();
      if (maleWave) clarityReed.setPeriodicWave(maleWave);
      clarityReed.frequency.setValueAtTime(freq * 2, now);
      clarityReed.detune.setValueAtTime(-1.5, now);
      const gClarity = ctx.createGain();
      gClarity.gain.setValueAtTime(0.24, now);
      clarityReed.connect(gClarity);
      gClarity.connect(shutterLowpass);
      oscillators.push(clarityReed);
    }

    // 4. Slow organic hand-pumped bellows air-pressure swell (0.65 Hz gentle ±4% amplitude & brightness)
    const bellowsPump = ctx.createOscillator();
    bellowsPump.type = 'sine';
    bellowsPump.frequency.setValueAtTime(0.65 + (midi % 5) * 0.04, now);
    const ampSwellDepth = ctx.createGain();
    ampSwellDepth.gain.setValueAtTime(0.042, now);
    bellowsPump.connect(ampSwellDepth);
    ampSwellDepth.connect(swellGain.gain);

    const filterSwellDepth = ctx.createGain();
    filterSwellDepth.gain.setValueAtTime(openCutoff * 0.055, now);
    bellowsPump.connect(filterSwellDepth);
    filterSwellDepth.connect(shutterLowpass.frequency);
    oscillators.push(bellowsPump);

    // 5. Soft bellows pallet-valve air chiff & whisper-quiet continuous airflow breath
    if (this.bellowsNoiseBuffer) {
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = this.bellowsNoiseBuffer;
      airSrc.loop = true;

      const airBp = ctx.createBiquadFilter();
      airBp.type = 'bandpass';
      airBp.frequency.setValueAtTime(Math.min(1500, Math.max(780, freq * 2.2)), now);
      airBp.Q.setValueAtTime(1.15, now);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, now);
      // Soft breathy chiff as pallet valve opens, settling into whisper-quiet bellows air
      airGain.gain.linearRampToValueAtTime(vel * 0.055, now + 0.014);
      airGain.gain.exponentialRampToValueAtTime(vel * 0.013, now + 0.09);

      airSrc.connect(airBp);
      airBp.connect(airGain);
      airGain.connect(noteGain);
      bufferSources.push(airSrc);
    }

    shutterLowpass.connect(swellGain);
    swellGain.connect(noteGain);
    noteGain.connect(dest);

    const peak = vel * 0.72;
    const sustainLevel = peak * 0.95;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.032);
    noteGain.gain.linearRampToValueAtTime(sustainLevel, now + 0.088);

    oscillators.forEach((o) => o.start(now));
    bufferSources.forEach((s) => s.start(now));

    if (fixedDurationSec !== null) {
      const holdUntil = now + Math.max(0.14, fixedDurationSec);
      const releaseEnd = holdUntil + 0.105;
      noteGain.gain.setValueAtTime(sustainLevel, Math.max(now + 0.092, holdUntil));
      noteGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);
      shutterLowpass.frequency.setValueAtTime(openCutoff, Math.max(now + 0.092, holdUntil));
      shutterLowpass.frequency.exponentialRampToValueAtTime(Math.max(420, openCutoff * 0.45), releaseEnd);
      oscillators.forEach((o) => o.stop(releaseEnd + 0.02));
      bufferSources.forEach((s) => s.stop(releaseEnd + 0.02));
      return null;
    }

    const safetyStopAt = now + 14;
    noteGain.gain.setValueAtTime(sustainLevel, safetyStopAt - 0.16);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, safetyStopAt);
    oscillators.forEach((o) => o.stop(safetyStopAt + 0.02));
    bufferSources.forEach((s) => s.stop(safetyStopAt + 0.02));

    const voice: ActiveVoice = {
      midi,
      tone: 'harmonium',
      startedAt: now,
      released: false,
      sustainedByPedal: false,
      release: (immediate = false) => {
        if (voice.released) return;
        voice.released = true;
        const t = ctx.currentTime;
        const minRingUntil = Math.max(t, now + 0.055);
        const valveCloseSec = immediate ? 0.03 : 0.1;
        try {
          noteGain.gain.cancelScheduledValues(minRingUntil);
          noteGain.gain.setTargetAtTime(0.0001, minRingUntil, valveCloseSec / 3.4);
          // Pallet closing naturally darkens the last ~90ms of air
          shutterLowpass.frequency.cancelScheduledValues(minRingUntil);
          shutterLowpass.frequency.setTargetAtTime(
            Math.max(420, openCutoff * 0.42),
            minRingUntil,
            valveCloseSec / 2.8
          );
          const stopTime = minRingUntil + valveCloseSec + 0.05;
          oscillators.forEach((o) => o.stop(stopTime));
          bufferSources.forEach((s) => s.stop(stopTime));
        } catch {
          // ignore if already stopped
        }
      },
    };
    return voice;
  }

  private triggerElectricPianoVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    fixedDurationSec: number | null
  ): ActiveVoice | null {
    if (!this.preGain) return null;

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const vel = Math.min(1.08, Math.max(0.25, velocity));

    const noteGain = ctx.createGain();
    const oscillators: OscillatorNode[] = [];

    const tineOsc = ctx.createOscillator();
    if (this.epTineWave) tineOsc.setPeriodicWave(this.epTineWave);
    else tineOsc.type = 'sine';
    tineOsc.frequency.setValueAtTime(freq, now);
    tineOsc.connect(noteGain);
    oscillators.push(tineOsc);

    const chorusOsc = ctx.createOscillator();
    chorusOsc.type = 'sine';
    chorusOsc.frequency.setValueAtTime(freq, now);
    chorusOsc.detune.setValueAtTime(4.2, now);
    const chorusGain = ctx.createGain();
    chorusGain.gain.setValueAtTime(0.38, now);
    chorusOsc.connect(chorusGain);
    chorusGain.connect(noteGain);
    oscillators.push(chorusOsc);

    const bellMult = freq > 520 ? 3 : 6;
    const bellOsc = ctx.createOscillator();
    bellOsc.type = 'sine';
    bellOsc.frequency.setValueAtTime(Math.min(6200, freq * bellMult), now);
    const bellGain = ctx.createGain();
    bellGain.gain.setValueAtTime(0.0001, now);
    bellGain.gain.linearRampToValueAtTime(vel * 0.24, now + 0.004);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    bellOsc.connect(bellGain);
    bellGain.connect(noteGain);

    const peak = velocityToAcousticGain(vel) * 0.72;
    const sustain = peak * 0.64;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.005);
    noteGain.gain.exponentialRampToValueAtTime(sustain, now + 0.14);
    noteGain.connect(this.preGain);
    if (this.pianoHallSend) {
      noteGain.connect(this.pianoHallSend);
    }

    oscillators.forEach((o) => o.start(now));
    bellOsc.start(now);
    bellOsc.stop(now + 0.19);

    if (fixedDurationSec !== null) {
      const endAt = now + Math.max(0.2, fixedDurationSec) + 0.18;
      noteGain.gain.exponentialRampToValueAtTime(0.0001, endAt);
      oscillators.forEach((o) => o.stop(endAt + 0.02));
      return null;
    }

    const naturalEndAt = now + 3.4;
    noteGain.gain.exponentialRampToValueAtTime(0.0001, naturalEndAt);
    oscillators.forEach((o) => o.stop(naturalEndAt + 0.02));

    const voice: ActiveVoice = {
      midi,
      tone: 'electric-piano',
      startedAt: now,
      released: false,
      sustainedByPedal: false,
      release: (immediate = false) => {
        if (voice.released) return;
        voice.released = true;
        const t = ctx.currentTime;
        const minRingUntil = Math.max(t, now + 0.07);
        const dampSec = immediate ? 0.035 : 0.15;
        try {
          noteGain.gain.cancelScheduledValues(minRingUntil);
          noteGain.gain.setTargetAtTime(0.0001, minRingUntil, dampSec / 3.4);
          const stopTime = minRingUntil + dampSec + 0.05;
          oscillators.forEach((o) => o.stop(stopTime));
        } catch {
          // ignore
        }
      },
    };
    return voice;
  }

  public playChord(midis: number[], durationSec = 0.9, velocity = 0.88): void {
    const scale = midis.length > 1 ? 1 / Math.pow(midis.length, 0.42) : 1;
    midis.forEach((m) => this.playNote(m, durationSec, velocity * scale));
  }

  public playMetronomeClick(accent = false): void {
    const ctx = this.ensureContext();
    if (!this.preGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 940, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 470, now + 0.038);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.68 : 0.42, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.preGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playRhythmTick(kind: 'kick' | 'snare' | 'hihat' | 'fill'): void {
    const ctx = this.ensureContext();
    if (!this.preGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'kick') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.68, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    } else if (kind === 'snare') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.52, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    } else if (kind === 'fill') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.56, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2100, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    }

    osc.connect(gain);
    gain.connect(this.preGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBentNote(baseMidi: number, bendSemitones: number, durationSec = 0.9): void {
    const ctx = this.ensureContext();
    if (!this.preGain) return;

    const now = ctx.currentTime;
    if (this.tone === 'harmonium') {
      const sample = this.findNearestHarmoniumSample(baseMidi);
      if (sample && this.harmoniumSamplerBus) {
        const startRate = Math.pow(2, (baseMidi - sample.midi) / 12);
        const targetRate = Math.pow(2, (baseMidi + bendSemitones - sample.midi) / 12);
        const src = ctx.createBufferSource();
        src.buffer = sample.buffer;
        src.loop = true;
        src.loopStart = sample.loopStart;
        src.loopEnd = sample.loopEnd;
        src.playbackRate.setValueAtTime(startRate, now);
        src.playbackRate.setValueAtTime(startRate, now + 0.14);
        src.playbackRate.exponentialRampToValueAtTime(targetRate, now + 0.48);

        const gain = ctx.createGain();
        const peak = sample.gainTrim * 0.82;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.02);
        gain.gain.setValueAtTime(peak, Math.max(now + 0.05, now + durationSec - 0.1));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

        src.connect(gain);
        gain.connect(this.harmoniumSamplerBus);
        src.start(now, sample.onsetSec);
        src.stop(now + durationSec + 0.05);
        return;
      }
    }

    const startFreq = midiToFreq(baseMidi);
    const targetFreq = midiToFreq(baseMidi + bendSemitones);
    const wave =
      this.tone === 'harmonium'
        ? this.harmoniumWave
        : startFreq < 340
          ? this.grandBassWave
          : this.grandMidWave;

    const osc = ctx.createOscillator();
    if (wave) {
      osc.setPeriodicWave(wave);
    } else {
      osc.type = 'triangle';
    }
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.setValueAtTime(startFreq, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(targetFreq, now + 0.48);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.75, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const dest =
      this.tone === 'harmonium' && this.harmoniumBus ? this.harmoniumBus : this.preGain;
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + durationSec + 0.05);
  }

  public playTablaHit(kind: 'dha' | 'ge' | 'tin' | 'na'): void {
    const ctx = this.ensureContext();
    if (!this.preGain) return;
    const now = ctx.currentTime;

    // Bayan (bass drum) resonant pitch-bend thump for 'dha' and 'ge'
    if (kind === 'dha' || kind === 'ge') {
      const bayan = ctx.createOscillator();
      const bGain = ctx.createGain();
      bayan.type = 'sine';
      bayan.frequency.setValueAtTime(kind === 'dha' ? 132 : 122, now);
      bayan.frequency.exponentialRampToValueAtTime(86, now + 0.14);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(kind === 'dha' ? 0.56 : 0.44, now + 0.006);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      bayan.connect(bGain);
      bGain.connect(this.preGain);
      bayan.start(now);
      bayan.stop(now + 0.24);
    }

    // Dayan (treble tabla) metallic resonant ring for 'dha', 'tin', and 'na'
    if (kind === 'dha' || kind === 'tin' || kind === 'na') {
      const dayan = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const dGain = ctx.createGain();
      dayan.type = 'triangle';
      overtone.type = 'sine';
      const baseHz = kind === 'tin' ? 310 : 293.66; // Tuned near D4/C4
      dayan.frequency.setValueAtTime(baseHz, now);
      overtone.frequency.setValueAtTime(baseHz * 2.02, now);
      dGain.gain.setValueAtTime(0.0001, now);
      dGain.gain.linearRampToValueAtTime(kind === 'na' ? 0.34 : 0.28, now + 0.003);
      dGain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'tin' ? 0.19 : 0.13));
      dayan.connect(dGain);
      overtone.connect(dGain);
      dGain.connect(this.preGain);
      dayan.start(now);
      overtone.start(now);
      dayan.stop(now + 0.21);
      overtone.stop(now + 0.21);
    }
  }

  public playBackingPad(midis: number[], durationSec = 0.7): void {
    const ctx = this.ensureContext();
    if (!this.preGain || midis.length === 0) return;
    const now = ctx.currentTime;
    const scale = 0.12 / Math.max(1, midis.length);

    midis.slice(0, 3).forEach((m) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(m), now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(780, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scale, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.25, durationSec));
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.preGain!);
      osc.start(now);
      osc.stop(now + Math.max(0.28, durationSec + 0.04));
    });
  }

  /**
   * Plays one beat of a musical backing band groove (Pop, Waltz, March, Bossa, Bollywood Tabla)
   * with optional subtle off-beat subdivision for an authentic play-along feel.
   */
  public playBackingBeat(
    style: BackingStyleId,
    beatInMeasure: number,
    beatsPerMeasure: number,
    beatDurationMs: number,
    chordMidis?: number[]
  ): void {
    if (style === 'off') return;
    const beat = ((beatInMeasure % Math.max(1, beatsPerMeasure)) + Math.max(1, beatsPerMeasure)) % Math.max(1, beatsPerMeasure);

    if (style === 'metronome') {
      this.playMetronomeClick(beat === 0);
      return;
    }

    const halfMs = Math.max(120, Math.round(beatDurationMs * 0.5));

    if (beat === 0 && chordMidis && chordMidis.length > 0) {
      this.playBackingPad(chordMidis, Math.min(1.4, (beatDurationMs * beatsPerMeasure) / 1000));
    }

    if (style === 'pop') {
      if (beat === 0 || (beatsPerMeasure >= 4 && beat === 2)) {
        this.playRhythmTick('kick');
      } else {
        this.playRhythmTick('snare');
      }
      this.playRhythmTick('hihat');
      window.setTimeout(() => this.playRhythmTick('hihat'), halfMs);
      return;
    }

    if (style === 'waltz') {
      if (beat === 0) {
        this.playRhythmTick('kick');
      } else {
        this.playRhythmTick('hihat');
        this.playRhythmTick('fill');
      }
      return;
    }

    if (style === 'march') {
      if (beat % 2 === 0) {
        this.playRhythmTick('kick');
      } else {
        this.playRhythmTick('snare');
        window.setTimeout(() => this.playRhythmTick('hihat'), halfMs);
      }
      return;
    }

    if (style === 'bossa') {
      if (beat === 0) {
        this.playRhythmTick('kick');
        this.playRhythmTick('hihat');
        window.setTimeout(() => this.playRhythmTick('fill'), halfMs);
      } else if (beat === 1) {
        this.playRhythmTick('hihat');
        window.setTimeout(() => this.playRhythmTick('kick'), halfMs);
      } else if (beat === 2) {
        this.playRhythmTick('kick');
        this.playRhythmTick('fill');
      } else {
        this.playRhythmTick('hihat');
        window.setTimeout(() => this.playRhythmTick('fill'), halfMs);
      }
      return;
    }

    if (
      style === 'teentaal' ||
      style === 'keherwa' ||
      style === 'dadra' ||
      style === 'rupak' ||
      style === 'jhaptal'
    ) {
      const def = TAAL_DEFINITIONS[style];
      const matraIdx = ((beatInMeasure % def.matras) + def.matras) % def.matras;
      const beatDef = def.beats[matraIdx];
      this.playTablaHit(beatDef.hit);
      if (beatDef.marker === '×') {
        // Subtle bright accent overtone on Sam (beat 1)
        window.setTimeout(() => this.playTablaHit('na'), 12);
      }
      return;
    }

    if (style === 'bollywood') {
      // Keherwa (4/4: Dha Ge Na Ti / Na Ka Dhin Na) or Dadra (3/4: Dha Dhin Na)
      if (beatsPerMeasure === 3) {
        if (beat === 0) this.playTablaHit('dha');
        else if (beat === 1) {
          this.playTablaHit('ge');
          window.setTimeout(() => this.playTablaHit('tin'), halfMs);
        } else {
          this.playTablaHit('na');
        }
      } else {
        if (beat === 0) {
          this.playTablaHit('dha');
          window.setTimeout(() => this.playTablaHit('ge'), halfMs);
        } else if (beat === 1) {
          this.playTablaHit('na');
          window.setTimeout(() => this.playTablaHit('tin'), halfMs);
        } else if (beat === 2) {
          this.playTablaHit('na');
          window.setTimeout(() => this.playTablaHit('ge'), halfMs);
        } else {
          this.playTablaHit('dha');
          window.setTimeout(() => this.playTablaHit('na'), halfMs);
        }
      }
    }
  }

  /**
   * Starts a warm, meditative 4-string Hindustani Tanpura drone tuned to the user's movable Sa.
   * String cycle: Pa (or Ma/Ni) -> Madhya Sa -> Madhya Sa -> Mandra Sa, with jawari shimmer.
   */
  public startTanpura(saPitchClass = 0, mode: TanpuraMode = 'pa'): void {
    const normSa = ((saPitchClass % 12) + 12) % 12;
    if (
      this.tanpuraRunning &&
      this.tanpuraSaPitchClass === normSa &&
      this.tanpuraMode === mode
    ) {
      return;
    }
    this.stopTanpura();
    const ctx = this.ensureContext();
    if (!this.preGain) return;

    this.tanpuraSaPitchClass = normSa;
    this.tanpuraMode = mode;
    this.tanpuraRunning = true;
    this.tanpuraStep = 0;

    const droneBus = ctx.createGain();
    droneBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    droneBus.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.6);
    droneBus.connect(this.preGain);
    this.tanpuraGainNode = droneBus;

    const lowSaMidi = 36 + normSa; // Mandra low Sa (C2..B2)
    const midSaMidi = 48 + normSa; // Madhya-low drone Sa (C3..B3)
    const firstStringOffset = mode === 'ma' ? 5 : mode === 'ni' ? 11 : 7;
    const firstStringMidi = lowSaMidi + firstStringOffset;
    const cycleMidis = [firstStringMidi, midSaMidi, midSaMidi, lowSaMidi];

    const pluckString = () => {
      if (!this.tanpuraRunning || !this.ctx || !this.tanpuraGainNode) return;
      const now = this.ctx.currentTime;
      const midi = cycleMidis[this.tanpuraStep % cycleMidis.length];
      this.tanpuraStep += 1;
      const freq = midiToFreq(midi);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc2.detune.setValueAtTime(3.2, now);

      // Gentle jawari bridge shimmer sweep
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(1400, freq * 3.8), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 2.1), now + 2.8);
      filter.Q.setValueAtTime(1.25, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.38, now + 0.14);
      env.gain.exponentialRampToValueAtTime(0.14, now + 1.6);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.tanpuraGainNode);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 3.6);
      osc2.stop(now + 3.6);
    };

    pluckString();
    this.tanpuraTimer = window.setInterval(pluckString, 920);
  }

  public stopTanpura(): void {
    this.tanpuraRunning = false;
    if (this.tanpuraTimer !== null) {
      window.clearInterval(this.tanpuraTimer);
      this.tanpuraTimer = null;
    }
    if (this.tanpuraGainNode && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.tanpuraGainNode.gain.cancelScheduledValues(now);
        this.tanpuraGainNode.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // ignore
      }
      this.tanpuraGainNode = null;
    }
  }

  public isTanpuraRunning(): boolean {
    return this.tanpuraRunning;
  }

  public playSuccessChime(): void {
    [60, 64, 67, 72].forEach((m, i) => {
      window.setTimeout(() => this.playNote(m, 0.7, 0.78), i * 90);
    });
  }
}

export const pianoSynth = new PianoSynth();
