import { DetectedPitchFrame } from '../types/music';
import {
  CTK551_MAX_MIDI,
  CTK551_MIN_MIDI,
  freqToMidiFloat,
  midiToFreq,
  midiToNoteName,
} from '../utils/musicTheory';

/**
 * Real-time acoustic pitch and chord detector tailored to the Casio CTK-551 (C2–C7, 65–2093 Hz).
 * - Disables browser speech DSP (echoCancellation / noiseSuppression / autoGainControl) so musical harmonics stay intact.
 * - Uses YIN time-domain autocorrelation for monophonic single-note precision.
 * - Uses 4096-point FFT harmonic scoring for polyphonic chords & two-hand passages,
 *   boosting 2nd/3rd harmonic weight below F#3 to compensate for the CTK-551's compact 2W+2W speakers.
 */
export class AcousticPitchEngine {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;
  private freqBuffer: Float32Array<ArrayBuffer> | null = null;

  private rafId: number | null = null;
  private isRunning = false;
  private isMutedUntilMs = 0;

  private noiseThresholdRms = 0.014;
  private toleranceCents = 38;
  private transposeSemitones = 0;
  private expectedMidis: number[] = [];
  private onFrameCallback: ((frame: DetectedPitchFrame) => void) | null = null;

  // Onset & temporal smoothing state
  private prevRms = 0;
  private recentMidis: number[] = [];
  private lastStableMidi: number | null = null;
  private silenceFrames = 0;
  private lastOnsetTimestamp = 0;

  public async start(
    onFrame: (frame: DetectedPitchFrame) => void,
    options?: { thresholdRms?: number; toleranceCents?: number; transposeSemitones?: number }
  ): Promise<void> {
    this.stop();

    if (options?.thresholdRms !== undefined) {
      this.noiseThresholdRms = options.thresholdRms;
    }
    if (options?.toleranceCents !== undefined) {
      this.toleranceCents = options.toleranceCents;
    }
    this.transposeSemitones = options?.transposeSemitones ?? 0;
    this.onFrameCallback = onFrame;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone API is unavailable in this browser.');
    }

    // Request raw audio without speech-processing filters that distort piano sustain
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 4096;
    this.analyser.smoothingTimeConstant = 0.35;
    this.source.connect(this.analyser);

    this.timeBuffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
    this.freqBuffer = new Float32Array(new ArrayBuffer(this.analyser.frequencyBinCount * 4));

    this.isRunning = true;
    this.prevRms = 0;
    this.recentMidis = [];
    this.lastStableMidi = null;
    this.silenceFrames = 0;
    this.loop();
  }

  public stop(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
    this.timeBuffer = null;
    this.freqBuffer = null;
  }

  public isActive(): boolean {
    return this.isRunning;
  }

  public setThreshold(thresholdRms: number): void {
    this.noiseThresholdRms = Math.max(0.004, Math.min(0.15, thresholdRms));
  }

  public setToleranceCents(cents: number): void {
    this.toleranceCents = cents;
  }

  public setTransposeSemitones(semitones: number): void {
    this.transposeSemitones = Math.max(-6, Math.min(6, Math.round(semitones)));
  }

  public setExpectedMidis(midis: number[]): void {
    this.expectedMidis = midis;
  }

  /** Temporarily gate mic scoring (e.g. during metronome click or demo playback) to avoid self-hearing. */
  public muteFor(durationMs: number): void {
    this.isMutedUntilMs = Math.max(this.isMutedUntilMs, performance.now() + durationMs);
  }

  public setMutedIndefinitely(muted: boolean): void {
    this.isMutedUntilMs = muted ? Number.POSITIVE_INFINITY : 0;
  }

  /**
   * Samples ambient room noise for durationMs and returns { avgRms, recommendedThreshold }.
   */
  public measureNoiseFloor(durationMs = 1800): Promise<{ noiseFloorRms: number; sensitivityThreshold: number }> {
    return new Promise((resolve) => {
      const samples: number[] = [];
      const start = performance.now();

      const sampleTick = () => {
        if (!this.isRunning || !this.analyser || !this.timeBuffer) {
          resolve({ noiseFloorRms: 0.006, sensitivityThreshold: 0.015 });
          return;
        }
        this.analyser.getFloatTimeDomainData(this.timeBuffer);
        samples.push(this.computeRms(this.timeBuffer));
        if (performance.now() - start >= durationMs) {
          const sorted = [...samples].sort((a, b) => a - b);
          const p80 = sorted[Math.floor(sorted.length * 0.8)] ?? 0.006;
          const threshold = Math.max(0.011, Math.min(0.08, p80 * 2.4 + 0.005));
          this.noiseThresholdRms = threshold;
          resolve({ noiseFloorRms: p80, sensitivityThreshold: threshold });
        } else {
          requestAnimationFrame(sampleTick);
        }
      };

      requestAnimationFrame(sampleTick);
    });
  }

  private loop = (): void => {
    if (!this.isRunning || !this.analyser || !this.timeBuffer || !this.freqBuffer || !this.ctx) {
      return;
    }

    const now = performance.now();
    this.analyser.getFloatTimeDomainData(this.timeBuffer);
    const rms = this.computeRms(this.timeBuffer);

    if (now < this.isMutedUntilMs || rms < this.noiseThresholdRms) {
      this.silenceFrames += 1;
      if (this.silenceFrames >= 4) {
        this.recentMidis = [];
        this.lastStableMidi = null;
      }
      this.prevRms = rms * 0.7 + this.prevRms * 0.3;
      this.onFrameCallback?.({
        active: false,
        rms,
        frequency: null,
        midi: null,
        midiFloat: null,
        noteName: null,
        cents: 0,
        confidence: 0,
        isOnset: false,
        chordMatchedMidis: [],
        chordMatched: false,
      });
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    this.silenceFrames = 0;

    // 1. Monophonic YIN tracking (65 Hz to 2093 Hz — C2 to C7, adjusted for CTK-551 Transpose offset)
    const yin = this.detectPitchYIN(this.timeBuffer, this.ctx.sampleRate);
    let midi: number | null = null;
    let compensatedMidiFloat: number | null = null;
    let cents = 0;
    let noteName: string | null = null;
    let isOnset = false;

    if (yin && yin.confidence >= 0.72) {
      const rawMidiFloat = freqToMidiFloat(yin.frequency);
      compensatedMidiFloat = rawMidiFloat - this.transposeSemitones;
      const rounded = Math.round(compensatedMidiFloat);
      cents = Math.round((compensatedMidiFloat - rounded) * 100);

      if (rounded >= CTK551_MIN_MIDI && rounded <= CTK551_MAX_MIDI && Math.abs(cents) <= this.toleranceCents) {
        // 3-frame median smoothing to kill 1-frame octave glitches
        this.recentMidis.push(rounded);
        if (this.recentMidis.length > 3) this.recentMidis.shift();
        const sorted = [...this.recentMidis].sort((a, b) => a - b);
        midi = sorted[Math.floor(sorted.length / 2)];
        noteName = midiToNoteName(midi);

        // Energy spike OR clean pitch change after debounce = fresh key attack
        const energyJump = rms > this.prevRms * 1.28 && rms > this.noiseThresholdRms * 1.35;
        const pitchChanged = midi !== this.lastStableMidi;
        if ((pitchChanged || energyJump) && now - this.lastOnsetTimestamp > 130) {
          isOnset = true;
          this.lastOnsetTimestamp = now;
        }
        this.lastStableMidi = midi;
      }
    }

    // 2. Polyphonic Expected-Target Harmonic Scoring (when current step has >= 2 notes)
    let chordMatchedMidis: number[] = [];
    let chordMatched = false;

    if (this.expectedMidis.length >= 2) {
      this.analyser.getFloatFrequencyData(this.freqBuffer);
      const chordResult = this.scoreExpectedChord(
        this.freqBuffer,
        this.ctx.sampleRate,
        this.analyser.fftSize,
        this.expectedMidis
      );
      chordMatchedMidis = chordResult.matchedMidis;
      chordMatched = chordResult.allMatched;
      if (chordMatched && now - this.lastOnsetTimestamp > 160) {
        // Confirm fresh attack on chord match
        if (rms > this.prevRms * 1.12 || this.lastStableMidi === null) {
          isOnset = true;
          this.lastOnsetTimestamp = now;
        }
      }
    } else if (this.expectedMidis.length === 1 && midi === this.expectedMidis[0]) {
      chordMatchedMidis = [midi];
      chordMatched = true;
    }

    this.prevRms = rms * 0.55 + this.prevRms * 0.45;

    this.onFrameCallback?.({
      active: true,
      rms,
      frequency: yin ? yin.frequency : null,
      midi,
      midiFloat: compensatedMidiFloat,
      noteName,
      cents,
      confidence: yin ? yin.confidence : 0,
      isOnset,
      chordMatchedMidis,
      chordMatched,
    });

    this.rafId = requestAnimationFrame(this.loop);
  };

  private computeRms(buf: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i];
      sum += v * v;
    }
    return Math.sqrt(sum / buf.length);
  }

  /**
   * Classic YIN fundamental frequency estimator constrained to the Casio CTK-551 pitch band.
   */
  private detectPitchYIN(
    buffer: Float32Array,
    sampleRate: number
  ): { frequency: number; confidence: number } | null {
    // Use first 2048 samples for low-latency correlation while still capturing C2 (~65 Hz => ~735 samples)
    const halfLen = 1024;
    const minLag = Math.max(12, Math.floor(sampleRate / 2200)); // ~C7 + margin
    const maxLag = Math.min(halfLen - 2, Math.ceil(sampleRate / 61)); // ~B1 margin below C2

    const yinBuf = new Float32Array(maxLag + 1);
    let runningSum = 0;
    yinBuf[0] = 1;

    for (let tau = 1; tau <= maxLag; tau++) {
      let diff = 0;
      for (let i = 0; i < halfLen; i++) {
        const delta = buffer[i] - buffer[i + tau];
        diff += delta * delta;
      }
      runningSum += diff;
      yinBuf[tau] = runningSum === 0 ? 1 : (diff * tau) / runningSum;
    }

    const threshold = 0.16;
    let tauEstimate = -1;
    for (let tau = minLag; tau < maxLag; tau++) {
      if (yinBuf[tau] < threshold) {
        while (tau + 1 < maxLag && yinBuf[tau + 1] < yinBuf[tau]) {
          tau++;
        }
        tauEstimate = tau;
        break;
      }
    }

    if (tauEstimate === -1) {
      // Fallback: find global minimum inside valid piano band
      let minVal = 1;
      for (let tau = minLag; tau < maxLag; tau++) {
        if (yinBuf[tau] < minVal) {
          minVal = yinBuf[tau];
          tauEstimate = tau;
        }
      }
      if (minVal > 0.28 || tauEstimate === -1) {
        return null;
      }
    }

    // Parabolic interpolation around minimum for sub-sample precision
    const x0 = tauEstimate > 1 ? tauEstimate - 1 : tauEstimate;
    const x2 = tauEstimate + 1 < maxLag ? tauEstimate + 1 : tauEstimate;
    let betterTau = tauEstimate;
    if (x0 !== tauEstimate && x2 !== tauEstimate) {
      const s0 = yinBuf[x0];
      const s1 = yinBuf[tauEstimate];
      const s2 = yinBuf[x2];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-6) {
        betterTau = tauEstimate + (s2 - s0) / denom;
      }
    }

    const frequency = sampleRate / betterTau;
    const confidence = Math.max(0, Math.min(1, 1 - yinBuf[tauEstimate]));
    return { frequency, confidence };
  }

  /**
   * Evaluates whether each expected MIDI note of a chord/dyad is acoustically present
   * by checking its fundamental + 2nd/3rd harmonic prominence above local spectral floor.
   */
  private scoreExpectedChord(
    freqDb: Float32Array,
    sampleRate: number,
    fftSize: number,
    expected: number[]
  ): { matchedMidis: number[]; allMatched: boolean } {
    const binHz = sampleRate / fftSize;
    const matchedMidis: number[] = [];

    const peakProminence = (targetHz: number): number => {
      const centerBin = Math.round(targetHz / binHz);
      if (centerBin < 2 || centerBin >= freqDb.length - 6) return -99;

      // Peak within ±2 bins (~±22 Hz / generous semitone neighborhood)
      let peak = -160;
      for (let b = Math.max(1, centerBin - 2); b <= Math.min(freqDb.length - 1, centerBin + 2); b++) {
        if (freqDb[b] > peak) peak = freqDb[b];
      }

      // Local noise floor from surrounding bins 4..9 away
      let sum = 0;
      let count = 0;
      for (let offset = 4; offset <= 9; offset++) {
        if (centerBin - offset > 0) {
          sum += freqDb[centerBin - offset];
          count++;
        }
        if (centerBin + offset < freqDb.length) {
          sum += freqDb[centerBin + offset];
          count++;
        }
      }
      const floor = count > 0 ? sum / count : -90;
      return peak - floor;
    };

    for (const midi of expected) {
      // Account for Casio CTK-551 Transpose setting when matching acoustic frequencies
      const acousticMidi = midi + this.transposeSemitones;
      const f0 = midiToFreq(acousticMidi);
      const p1 = peakProminence(f0);
      const p2 = peakProminence(f0 * 2);
      const p3 = peakProminence(f0 * 3);

      // CTK-551 2W speaker bass compensation: below F#3 (MIDI 54), 2nd & 3rd harmonics carry stronger energy than f0
      const weightedScore =
        acousticMidi < 55
          ? Math.max(p1, p2 * 0.95) * 0.6 + Math.max(p2, p3) * 0.4
          : p1 * 0.72 + Math.max(p2, p3) * 0.28;

      if (weightedScore >= 9.5 && Math.max(p1, p2) >= 8.5) {
        matchedMidis.push(midi);
      }
    }

    return {
      matchedMidis,
      allMatched: matchedMidis.length === expected.length,
    };
  }
}

export const pitchEngine = new AcousticPitchEngine();
