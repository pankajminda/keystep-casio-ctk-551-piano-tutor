import { DetectedPitchFrame, MicEngineMode, NeuralEngineStatus } from '../types/music';
import {
  CTK551_MAX_MIDI,
  CTK551_MIN_MIDI,
  midiToFreq,
  midiToNoteName,
} from '../utils/musicTheory';
import {
  ConstantQPianoFilterbank,
  CQT_MIN_MIDI,
  NUM_PIANO_KEYS,
} from './cqtFilterbank';

const ENGINE_MODE_STORAGE_KEY = 'keystep_mic_engine_mode_v1';
const WORKLET_HOP_SIZE = 512; // ~10.7ms @ 48kHz, ~11.6ms @ 44.1kHz

export interface MicEngineStatusSnapshot {
  mode: MicEngineMode;
  neuralStatus: NeuralEngineStatus;
  neuralBackend: string | null;
  neuralError: string | null;
  usingWorklet: boolean;
}

function loadSavedEngineMode(): MicEngineMode {
  try {
    const saved = localStorage.getItem(ENGINE_MODE_STORAGE_KEY);
    if (saved === 'neural-hybrid' || saved === 'cqt-worklet') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'cqt-worklet';
}

/**
 * High-precision real-time acoustic piano pitch & polyphonic chord engine:
 * 1. Captures raw PCM hops in an off-main-thread AudioWorklet (~10.7ms hops, zero UI render jitter),
 *    with seamless automatic fallback to AnalyserNode if AudioWorklet is unavailable.
 * 2. Runs a Multi-Resolution Octave-Decimated Constant-Q Piano Filterbank (24 bins/octave) with
 *    adaptive per-band noise-floor tracking (auto-subtracts AC/fan hum) and iterative harmonic
 *    cancellation (spectral peeling) for up to 6 simultaneous piano voices down to C2 (65.4 Hz).
 * 3. Uses per-key spectral-flux onset detection + Flowkey-style score-aware expected-vs-neighbor
 *    contrast matching so soft notes, legato transitions, rapid repeated notes, and 2-hand chords
 *    lock crisply without rigid volume lockouts.
 * 4. Supports non-deafening metronome suppression (notifyBackingPulse) so notes struck right on
 *    the beat still register immediately.
 * 5. Optional "AI Polyphonic" mode ('neural-hybrid') fuses Spotify's 896 KB Basic Pitch neural
 *    network running in a dedicated Web Worker with the 10ms CQT front-end.
 */
export class AcousticPitchEngine {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private silentSink: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private fallbackTimeBuffer: Float32Array<ArrayBuffer> | null = null;
  private cqt: ConstantQPianoFilterbank | null = null;

  private rafId: number | null = null;
  private isRunning = false;
  private usingWorklet = false;
  private isMutedUntilMs = 0;
  private pulseGuardUntilMs = 0;

  private noiseThresholdRms = 0.012;
  private toleranceCents = 42;
  private transposeSemitones = 0;
  private expectedMidis: number[] = [];
  private onFrameCallback: ((frame: DetectedPitchFrame) => void) | null = null;

  // Engine mode & Basic Pitch Web Worker state
  private engineMode: MicEngineMode = loadSavedEngineMode();
  private neuralWorker: Worker | null = null;
  private neuralStatus: NeuralEngineStatus = 'idle';
  private neuralBackend: string | null = null;
  private neuralError: string | null = null;
  private neuralNoteProbs: Float32Array | null = null;
  private neuralOnsetProbs: Float32Array | null = null;
  private neuralUpdatedAt = 0;
  private statusListeners = new Set<(snapshot: MicEngineStatusSnapshot) => void>();

  // Onset & voice state (tuned for fast ~15-25ms response and crisp repeated notes)
  private onsetId = 0;
  private isNoteLatched = false;
  private lastStableMidi: number | null = null;
  private candidateMidi: number | null = null;
  private candidateHops = 0;
  private expectedConfirmHops = 0;
  private releaseHops = 0;
  private lastOnsetTimestamp = 0;
  private lastNoteReattackAt = 0;
  private lastIdleEmitAt = 0;
  private latestRms = 0;
  private latestExpectedMatched: number[] = [];

  private startGeneration = 0;

  // ---------- Engine Mode & Neural Worker Lifecycle ----------

  public getEngineMode(): MicEngineMode {
    return this.engineMode;
  }

  public getStatusSnapshot(): MicEngineStatusSnapshot {
    return {
      mode: this.engineMode,
      neuralStatus: this.neuralStatus,
      neuralBackend: this.neuralBackend,
      neuralError: this.neuralError,
      usingWorklet: this.usingWorklet,
    };
  }

  public subscribeEngineStatus(listener: (snapshot: MicEngineStatusSnapshot) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.getStatusSnapshot());
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private emitStatus(): void {
    const snap = this.getStatusSnapshot();
    this.statusListeners.forEach((fn) => fn(snap));
  }

  public setEngineMode(mode: MicEngineMode): void {
    this.engineMode = mode;
    try {
      localStorage.setItem(ENGINE_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    if (mode === 'neural-hybrid') {
      this.ensureNeuralWorker();
    } else {
      this.neuralNoteProbs = null;
      this.neuralOnsetProbs = null;
      this.neuralUpdatedAt = 0;
    }
    this.emitStatus();
  }

  public preloadNeuralModel(): void {
    this.ensureNeuralWorker();
  }

  private ensureNeuralWorker(): void {
    if (this.neuralWorker) {
      if (this.neuralStatus === 'error') {
        this.neuralStatus = 'loading';
        this.neuralError = null;
        this.emitStatus();
        const modelUrl = `${window.location.origin}/models/basic-pitch/model.json`;
        this.neuralWorker.postMessage({ type: 'init', modelUrl });
      }
      return;
    }

    if (typeof Worker === 'undefined') {
      this.neuralStatus = 'error';
      this.neuralError = 'Web Workers unavailable in this browser.';
      this.emitStatus();
      return;
    }

    try {
      this.neuralStatus = 'loading';
      this.neuralError = null;
      this.emitStatus();

      const worker = new Worker(new URL('./neuralPitchWorker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (event: MessageEvent) => {
        const msg = event.data as
          | { type: 'ready'; backend: string }
          | { type: 'error'; message: string }
          | {
              type: 'prediction';
              noteProbs: Float32Array;
              onsetProbs: Float32Array;
              inferenceMs: number;
              timestamp: number;
            };
        if (!msg) return;

        if (msg.type === 'ready') {
          this.neuralStatus = 'ready';
          this.neuralBackend = msg.backend;
          this.neuralError = null;
          this.emitStatus();
        } else if (msg.type === 'error') {
          this.neuralStatus = 'error';
          this.neuralError = msg.message;
          this.emitStatus();
        } else if (msg.type === 'prediction') {
          this.neuralNoteProbs = msg.noteProbs;
          this.neuralOnsetProbs = msg.onsetProbs;
          this.neuralUpdatedAt = performance.now();
        }
      };

      worker.onerror = (err) => {
        this.neuralStatus = 'error';
        this.neuralError = err.message || 'Neural worker crashed — using CQT engine.';
        this.emitStatus();
      };

      this.neuralWorker = worker;
      const modelUrl = `${window.location.origin}/models/basic-pitch/model.json`;
      worker.postMessage({ type: 'init', modelUrl });
    } catch (err) {
      this.neuralStatus = 'error';
      this.neuralError = err instanceof Error ? err.message : 'Could not start neural worker.';
      this.emitStatus();
    }
  }

  // ---------- Audio Capture Lifecycle ----------

  public async resumeContext(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // ignore until next user gesture
      }
    }
  }

  public async start(
    onFrame: (frame: DetectedPitchFrame) => void,
    options?: { thresholdRms?: number; toleranceCents?: number; transposeSemitones?: number }
  ): Promise<void> {
    this.stop();
    const myGen = ++this.startGeneration;

    if (options?.thresholdRms !== undefined) {
      this.noiseThresholdRms = options.thresholdRms;
    }
    if (options?.toleranceCents !== undefined) {
      this.toleranceCents = options.toleranceCents;
    }
    this.transposeSemitones = options?.transposeSemitones ?? 0;
    this.onFrameCallback = onFrame;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone requires HTTPS or is unavailable in this mobile browser.');
    }

    // Request raw unprocessed mic audio so browser voice-call DSP doesn't squash piano sustain or chords
    let mediaStream: MediaStream;
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
    } catch (err) {
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        throw new Error(
          'Microphone permission blocked. Tap the browser URL bar Lock/Settings icon → Permissions → Allow Microphone.'
        );
      }
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    if (myGen !== this.startGeneration) {
      mediaStream.getTracks().forEach((t) => t.stop());
      return;
    }

    this.stream = mediaStream;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx({ latencyHint: 'interactive' });

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.cqt = new ConstantQPianoFilterbank(this.ctx.sampleRate);

    this.resetDetectionState();
    this.isRunning = true;

    // Start neural Basic Pitch worker in background if user selected AI Polyphonic mode
    if (this.engineMode === 'neural-hybrid') {
      this.ensureNeuralWorker();
      this.neuralWorker?.postMessage({ type: 'reset' });
    }

    // Primary path: Off-main-thread AudioWorklet for exact 512-sample (~10.7ms) hops
    let workletReady = false;
    if (typeof AudioWorkletNode !== 'undefined' && this.ctx.audioWorklet) {
      try {
        await this.ctx.audioWorklet.addModule('/audio/pitch-worklet.js');
        if (myGen !== this.startGeneration || !this.ctx || !this.source) {
          return;
        }
        const worklet = new AudioWorkletNode(this.ctx, 'keystep-pitch-processor', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          channelCount: 1,
          processorOptions: { hopSize: WORKLET_HOP_SIZE },
        });
        const sink = this.ctx.createGain();
        sink.gain.value = 0;

        this.source.connect(worklet);
        worklet.connect(sink);
        sink.connect(this.ctx.destination);

        worklet.port.onmessage = (ev: MessageEvent<Float32Array>) => {
          if (!this.isRunning) return;
          const chunk = ev.data;
          if (chunk && chunk.length > 0) {
            this.processAudioHop(chunk);
          }
        };

        this.workletNode = worklet;
        this.silentSink = sink;
        this.usingWorklet = true;
        workletReady = true;
      } catch {
        // Gracefully fall back to AnalyserNode below
        workletReady = false;
      }
    }

    // Fallback path: AnalyserNode feeding the exact same Constant-Q engine
    if (!workletReady && this.ctx && this.source) {
      this.usingWorklet = false;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0;
      this.source.connect(this.analyser);
      this.fallbackTimeBuffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
      this.fallbackLoop();
    }

    this.emitStatus();
  }

  private resetDetectionState(): void {
    this.onsetId = 0;
    this.isNoteLatched = false;
    this.lastStableMidi = null;
    this.candidateMidi = null;
    this.candidateHops = 0;
    this.expectedConfirmHops = 0;
    this.releaseHops = 0;
    this.lastOnsetTimestamp = 0;
    this.lastNoteReattackAt = 0;
    this.lastIdleEmitAt = 0;
    this.latestRms = 0;
    this.latestExpectedMatched = [];
    this.pulseGuardUntilMs = 0;
    this.cqt?.reset();
  }

  public stop(): void {
    this.startGeneration++;
    this.isRunning = false;
    this.usingWorklet = false;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.workletNode) {
      try {
        this.workletNode.port.onmessage = null;
        this.workletNode.disconnect();
      } catch {
        // ignore
      }
      this.workletNode = null;
    }
    if (this.silentSink) {
      try {
        this.silentSink.disconnect();
      } catch {
        // ignore
      }
      this.silentSink = null;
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
    this.fallbackTimeBuffer = null;
    this.cqt = null;
  }

  public isActive(): boolean {
    return this.isRunning;
  }

  public setThreshold(thresholdRms: number): void {
    this.noiseThresholdRms = Math.max(0.003, Math.min(0.15, thresholdRms));
  }

  public setToleranceCents(cents: number): void {
    this.toleranceCents = cents;
  }

  public setTransposeSemitones(semitones: number): void {
    this.transposeSemitones = Math.max(-6, Math.min(6, Math.round(semitones)));
  }

  public setExpectedMidis(midis: number[]): void {
    this.expectedMidis = midis;
    this.expectedConfirmHops = 0;
    this.latestExpectedMatched = [];
  }

  /**
   * Temporarily mutes mic scoring (for demo/reference piano playbacks where the app plays real pitches).
   */
  public muteFor(durationMs: number): void {
    this.isMutedUntilMs = Math.max(this.isMutedUntilMs, performance.now() + durationMs);
  }

  /**
   * Non-deafening metronome/percussion guard: keeps harmonic piano detection ACTIVE right on the beat
   * while raising broadband click rejection slightly during a short percussive pulse.
   */
  public notifyBackingPulse(durationMs = 80): void {
    this.pulseGuardUntilMs = Math.max(this.pulseGuardUntilMs, performance.now() + durationMs);
  }

  public setMutedIndefinitely(muted: boolean): void {
    this.isMutedUntilMs = muted ? Number.POSITIVE_INFINITY : 0;
  }

  public getMediaStream(): MediaStream | null {
    return this.stream;
  }

  // ---------- Fallback Polling Loop (only if AudioWorklet unsupported) ----------

  private fallbackLoop = (): void => {
    if (!this.isRunning || !this.analyser || !this.fallbackTimeBuffer) return;
    this.analyser.getFloatTimeDomainData(this.fallbackTimeBuffer);
    // Feed newest 512 samples (~10.7ms @ 48kHz) into the exact same CQT pipeline
    const slice = this.fallbackTimeBuffer.subarray(this.fallbackTimeBuffer.length - WORKLET_HOP_SIZE);
    this.processAudioHop(slice);
    this.rafId = requestAnimationFrame(this.fallbackLoop);
  };

  // ---------- Core Real-Time Hop Processing (CQT + Score-Aware + Neural Hybrid) ----------

  private processAudioHop(samples: Float32Array): void {
    if (!this.isRunning || !this.cqt || !this.ctx) return;

    const now = performance.now();
    const { recentRms, fullRms } = this.cqt.pushSamples(samples);
    this.latestRms = fullRms;

    // Stream raw audio copy to Basic Pitch neural worker when AI Polyphonic mode is active
    const useNeural =
      this.engineMode === 'neural-hybrid' &&
      this.neuralStatus === 'ready' &&
      this.neuralWorker !== null;
    if (useNeural && now >= this.isMutedUntilMs) {
      const copy = new Float32Array(samples);
      this.neuralWorker!.postMessage(
        { type: 'audio', samples: copy, sampleRate: this.ctx.sampleRate },
        [copy.buffer]
      );
    }

    // Hard mute during reference audio / Listen demo playback
    if (now < this.isMutedUntilMs) {
      if (now - this.lastIdleEmitAt >= 24) {
        this.lastIdleEmitAt = now;
        this.onFrameCallback?.({
          active: false,
          rms: fullRms,
          frequency: null,
          midi: null,
          midiFloat: null,
          noteName: null,
          cents: 0,
          confidence: 0,
          isOnset: false,
          onsetId: this.onsetId,
          chordMatchedMidis: [],
          chordMatched: false,
          detectedMidis: [],
          engineMode: this.engineMode,
          neuralReady: useNeural,
          isMuted: true,
          sustainedSilence: false,
        });
      }
      return;
    }

    const pulseGuardActive = now < this.pulseGuardUntilMs;

    // Run Constant-Q Filterbank + adaptive per-band noise floor + spectral peeling (~0.3ms)
    const analysis = this.cqt.analyze(
      recentRms,
      fullRms,
      this.noiseThresholdRms,
      pulseGuardActive,
      this.transposeSemitones
    );

    // Retrieve fresh neural probabilities (valid for 380ms with gentle decay between hops)
    let activeNeuralNotes: Float32Array | null = null;
    let activeNeuralOnsets: Float32Array | null = null;
    if (useNeural && this.neuralNoteProbs && now - this.neuralUpdatedAt <= 380) {
      activeNeuralNotes = this.neuralNoteProbs;
      activeNeuralOnsets = this.neuralOnsetProbs;
    }

    // Soft-friendly acoustic activity check: allow either RMS above soft floor OR a crisp harmonic piano voice
    const softGateRms = Math.max(0.0028, this.noiseThresholdRms * 0.55);
    const hasHarmonicVoice = analysis.primaryVoice !== null;
    const hasAcousticActivity = recentRms >= softGateRms || hasHarmonicVoice;

    if (!hasAcousticActivity) {
      this.releaseHops++;
      const becameSilent = this.releaseHops >= 5; // ~55ms of quiet
      if (becameSilent) {
        this.isNoteLatched = false;
        this.lastStableMidi = null;
        this.candidateMidi = null;
        this.candidateHops = 0;
        this.expectedConfirmHops = 0;
        this.latestExpectedMatched = [];
      }

      // Throttle quiet UI updates to ~35 Hz so React stays feather-light when idle
      if (now - this.lastIdleEmitAt >= 28 || becameSilent) {
        this.lastIdleEmitAt = now;
        this.onFrameCallback?.({
          active: false,
          rms: fullRms,
          frequency: null,
          midi: null,
          midiFloat: null,
          noteName: null,
          cents: 0,
          confidence: 0,
          isOnset: false,
          onsetId: this.onsetId,
          chordMatchedMidis: [],
          chordMatched: false,
          detectedMidis: [],
          engineMode: this.engineMode,
          neuralReady: useNeural,
          isMuted: false,
          sustainedSilence: !this.isNoteLatched && this.releaseHops >= 5,
        });
      }
      return;
    }

    this.releaseHops = 0;

    // 1. Merge peeled CQT voices + high-confidence neural keys into polyphonic detectedMidis
    const detectedSet = new Set<number>();
    for (const v of analysis.voices) {
      detectedSet.add(v.midi);
    }
    if (activeNeuralNotes) {
      for (let m = CTK551_MIN_MIDI; m <= CTK551_MAX_MIDI; m++) {
        const bpIdx = m + this.transposeSemitones - 21;
        if (bpIdx >= 0 && bpIdx < 88 && activeNeuralNotes[bpIdx] >= 0.52) {
          const k = m - CQT_MIN_MIDI;
          if (k >= 0 && k < NUM_PIANO_KEYS && analysis.keySnrDb[k] >= 4.0) {
            detectedSet.add(m);
          }
        }
      }
    }
    const detectedMidis = Array.from(detectedSet).sort((a, b) => a - b);

    // 2. Score-aware expected target matching (works for both single notes AND multi-note chords)
    let chordMatchedMidis: number[] = [];
    let chordMatched = false;
    let freshExpectedHit = false;
    let strongestExpectedFlux = 0;

    if (this.expectedMidis.length > 0) {
      const targetScore = this.cqt.scoreExpectedTargets(
        this.expectedMidis,
        this.transposeSemitones,
        pulseGuardActive,
        activeNeuralNotes,
        activeNeuralOnsets
      );
      chordMatchedMidis = targetScore.matchedMidis;
      chordMatched = targetScore.allMatched;
      strongestExpectedFlux = targetScore.strongestExpectedFlux;
      freshExpectedHit = targetScore.freshExpectedMidis.length > 0;
    }

    // 3. Determine primary monophonic MIDI + fast onset / repeated-note / legato transitions
    let isOnset = false;
    let midi: number | null = null;
    let cents = 0;
    let confidence = 0;

    // Fresh note attack from silence -> issue a new onset immediately
    if (!this.isNoteLatched && (hasHarmonicVoice || chordMatched || recentRms >= this.noiseThresholdRms)) {
      this.isNoteLatched = true;
      this.onsetId += 1;
      isOnset = true;
      this.lastOnsetTimestamp = now;
      this.lastNoteReattackAt = now;
      this.lastStableMidi = null;
      this.candidateMidi = null;
      this.candidateHops = 0;
      this.expectedConfirmHops = 0;
    }

    // Pick best candidate single note:
    // - If we have a single expected note and score-aware contrast confirms it (without a stronger wrong voice),
    //   use it directly for instantaneous Flowkey-like legato & sustain-overlap locking!
    const primary = analysis.primaryVoice;
    let rawMidi: number | null = primary ? primary.midi : null;
    let rawCents = primary ? primary.cents : 0;
    let rawConfidence = primary ? Math.min(0.99, Math.max(0.55, primary.salience / 22)) : 0;

    if (this.expectedMidis.length === 1) {
      const exp = this.expectedMidis[0];
      const expIdx = exp - CQT_MIN_MIDI;
      const expSalience = expIdx >= 0 && expIdx < NUM_PIANO_KEYS ? analysis.keySalience[expIdx] : 0;
      const expFlux = expIdx >= 0 && expIdx < NUM_PIANO_KEYS ? analysis.keyFluxDb[expIdx] : 0;

      // Check if primary voice is a genuinely stronger DIFFERENT wrong key
      const strongWrongKey =
        primary !== null &&
        primary.midi !== exp &&
        primary.midi !== this.lastStableMidi &&
        primary.salience > expSalience * 1.25 &&
        primary.salience >= 13.5;

      if (chordMatched && !strongWrongKey) {
        this.expectedConfirmHops++;
        // Lock in 1-2 hops (~12-22ms!) whenever expected key is clearly present
        if (this.expectedConfirmHops >= 2 || freshExpectedHit || expFlux >= 4.0) {
          rawMidi = exp;
          rawCents = expIdx >= 0 && expIdx < NUM_PIANO_KEYS ? analysis.keyCents[expIdx] : 0;
          rawConfidence = Math.max(rawConfidence, 0.92);
        }
      } else {
        this.expectedConfirmHops = 0;
      }
    }

    // Fast pitch confirmation (1-2 hops = ~11-22ms!) & per-key spectral-flux repeated-note detection
    if (rawMidi !== null && Math.abs(rawCents) <= Math.max(40, this.toleranceCents)) {
      if (this.lastStableMidi === null) {
        if (rawMidi === this.candidateMidi) {
          this.candidateHops++;
        } else {
          this.candidateMidi = rawMidi;
          this.candidateHops = 1;
        }

        // 2 consecutive ~10.7ms hops (~21ms) OR immediate lock on high-salience/expected fresh strike
        const instantLock =
          (primary && primary.salience >= 17.5 && primary.fluxDb >= 4.0) ||
          (this.expectedMidis.length === 1 && rawMidi === this.expectedMidis[0] && freshExpectedHit);

        if (this.candidateHops >= 2 || instantLock) {
          this.lastStableMidi = rawMidi;
          midi = rawMidi;
          cents = rawCents;
          confidence = rawConfidence;
          if (!isOnset) {
            this.onsetId += 1;
            isOnset = true;
            this.lastOnsetTimestamp = now;
            this.lastNoteReattackAt = now;
          }
        }
      } else if (rawMidi === this.lastStableMidi) {
        this.candidateMidi = null;
        this.candidateHops = 0;
        midi = this.lastStableMidi;
        cents = rawCents;
        confidence = rawConfidence;

        // Crisp repeated-note detection (e.g. E4-E4-E4): checks per-key spectral flux + neural onset!
        const k = midi - CQT_MIN_MIDI;
        const keyFlux = k >= 0 && k < NUM_PIANO_KEYS ? analysis.keyFluxDb[k] : 0;
        const bpIdx = midi + this.transposeSemitones - 21;
        const neuralOnset =
          activeNeuralOnsets && bpIdx >= 0 && bpIdx < 88 ? activeNeuralOnsets[bpIdx] : 0;

        const isFastReattack =
          now - this.lastNoteReattackAt >= 95 &&
          (keyFlux >= 4.2 ||
            (analysis.globalFluxDb >= 4.8 && keyFlux >= 2.2) ||
            neuralOnset >= 0.4);

        if (isFastReattack && !isOnset) {
          this.onsetId += 1;
          isOnset = true;
          this.lastOnsetTimestamp = now;
          this.lastNoteReattackAt = now;
        }
      } else {
        // Legato / new key transition while previous key is still ringing
        if (rawMidi === this.candidateMidi) {
          this.candidateHops++;
        } else {
          this.candidateMidi = rawMidi;
          this.candidateHops = 1;
        }

        const kNew = rawMidi - CQT_MIN_MIDI;
        const newKeyFlux = kNew >= 0 && kNew < NUM_PIANO_KEYS ? analysis.keyFluxDb[kNew] : 0;
        const isFastExpectedJump =
          this.expectedMidis.includes(rawMidi) && (newKeyFlux >= 3.2 || this.candidateHops >= 2);

        if (this.candidateHops >= 2 || isFastExpectedJump) {
          this.lastStableMidi = rawMidi;
          this.candidateMidi = null;
          this.candidateHops = 0;
          midi = rawMidi;
          cents = rawCents;
          confidence = rawConfidence;
          if (!isOnset) {
            this.onsetId += 1;
            isOnset = true;
            this.lastOnsetTimestamp = now;
            this.lastNoteReattackAt = now;
          }
        } else {
          midi = this.lastStableMidi;
          confidence = rawConfidence;
        }
      }
    }

    // Chord re-attack detection (repeated same chord, e.g. C+E+G -> C+E+G)
    if (
      this.expectedMidis.length >= 2 &&
      chordMatched &&
      !isOnset &&
      now - this.lastOnsetTimestamp >= 115 &&
      (strongestExpectedFlux >= 4.2 || freshExpectedHit)
    ) {
      this.onsetId += 1;
      isOnset = true;
      this.lastOnsetTimestamp = now;
      this.lastNoteReattackAt = now;
    }

    const expectedChanged =
      chordMatchedMidis.length !== this.latestExpectedMatched.length ||
      chordMatchedMidis.some((m, idx) => m !== this.latestExpectedMatched[idx]);
    this.latestExpectedMatched = chordMatchedMidis;

    // Emit IMMEDIATELY on any onset, chord match, or pitch change; throttle steady held-note UI redraws to ~50 Hz
    const shouldEmitNow =
      isOnset || chordMatched || expectedChanged || now - this.lastIdleEmitAt >= 18;
    if (!shouldEmitNow) return;
    this.lastIdleEmitAt = now;

    const midiFloat = midi !== null ? midi + cents / 100 : null;
    const frequency = midiFloat !== null ? midiToFreq(midiFloat + this.transposeSemitones) : null;
    const noteName = midi !== null ? midiToNoteName(midi) : null;

    this.onFrameCallback?.({
      active: midi !== null || chordMatched || detectedMidis.length > 0,
      rms: fullRms,
      frequency,
      midi,
      midiFloat,
      noteName,
      cents,
      confidence,
      isOnset,
      onsetId: this.onsetId,
      chordMatchedMidis,
      chordMatched,
      detectedMidis,
      engineMode: this.engineMode,
      neuralReady: useNeural,
      isMuted: false,
      sustainedSilence: false,
    });
  }

  // ---------- Room Noise Calibration Helpers (100% API-compatible) ----------

  public measureNoiseFloor(
    durationMs = 1800
  ): Promise<{ noiseFloorRms: number; sensitivityThreshold: number }> {
    return new Promise((resolve) => {
      const samples: number[] = [];
      const startedAt = performance.now();

      const tick = () => {
        if (!this.isRunning) {
          resolve({ noiseFloorRms: 0.005, sensitivityThreshold: 0.011 });
          return;
        }
        samples.push(this.latestRms);
        if (performance.now() - startedAt >= durationMs) {
          const sorted = [...samples].sort((a, b) => a - b);
          const p80 = sorted[Math.floor(sorted.length * 0.8)] ?? 0.005;
          const threshold = Math.max(0.006, Math.min(0.065, p80 * 1.9 + 0.003));
          this.noiseThresholdRms = threshold;
          resolve({ noiseFloorRms: p80, sensitivityThreshold: threshold });
        } else {
          window.setTimeout(tick, 45);
        }
      };

      tick();
    });
  }

  public async measureAmbientNoiseFloor(
    durationMs = 2200,
    onProgress?: (progress01: number) => void
  ): Promise<{
    noiseFloorRms: number;
    sensitivityThreshold: number;
    roomLabel: 'Quiet Room' | 'Normal Room' | 'Noisy Room';
  }> {
    let tempStream: MediaStream | null = null;
    let tempCtx: AudioContext | null = null;
    let tempAnalyser: AnalyserNode | null = null;
    let tempBuffer: Float32Array<ArrayBuffer> | null = null;

    const useActiveEngine = this.isRunning;

    if (!useActiveEngine) {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone unavailable in this browser.');
      }
      tempStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      tempCtx = new AudioCtx();
      const src = tempCtx.createMediaStreamSource(tempStream);
      tempAnalyser = tempCtx.createAnalyser();
      tempAnalyser.fftSize = 2048;
      src.connect(tempAnalyser);
      tempBuffer = new Float32Array(new ArrayBuffer(tempAnalyser.fftSize * 4));
    }

    const samples: number[] = [];
    const startedAt = performance.now();

    return new Promise((resolve) => {
      const tick = () => {
        const elapsed = performance.now() - startedAt;
        onProgress?.(Math.min(1, elapsed / durationMs));

        if (useActiveEngine) {
          samples.push(this.latestRms);
        } else if (tempAnalyser && tempBuffer) {
          tempAnalyser.getFloatTimeDomainData(tempBuffer);
          let sumSq = 0;
          for (let i = 0; i < tempBuffer.length; i++) {
            sumSq += tempBuffer[i] * tempBuffer[i];
          }
          samples.push(Math.sqrt(sumSq / tempBuffer.length));
        }

        if (elapsed < durationMs) {
          window.setTimeout(tick, 50);
          return;
        }

        if (tempStream) tempStream.getTracks().forEach((t) => t.stop());
        if (tempCtx) void tempCtx.close();

        samples.sort((a, b) => a - b);
        const p80 = samples[Math.floor(samples.length * 0.8)] ?? 0.005;
        const noiseFloorRms = Math.max(0.0025, Math.min(0.035, Math.round(p80 * 10000) / 10000));
        const sensitivityThreshold = Math.max(
          0.007,
          Math.min(0.05, Math.round(Math.max(noiseFloorRms * 1.95, noiseFloorRms + 0.0045) * 10000) / 10000)
        );
        this.noiseThresholdRms = sensitivityThreshold;

        const roomLabel: 'Quiet Room' | 'Normal Room' | 'Noisy Room' =
          noiseFloorRms < 0.007
            ? 'Quiet Room'
            : noiseFloorRms < 0.016
              ? 'Normal Room'
              : 'Noisy Room';

        resolve({ noiseFloorRms, sensitivityThreshold, roomLabel });
      };

      tick();
    });
  }
}

export const pitchEngine = new AcousticPitchEngine();
