/**
 * Dedicated Web Worker running Spotify Basic Pitch (896 KB local TF.js GraphModel)
 * for streaming real-time polyphonic piano note & onset recognition.
 *
 * Runs completely off the main UI thread using WebGL (with automatic CPU fallback)
 * so mid-range mobile devices (e.g. OnePlus Nord 2) stay smooth at 60 FPS.
 */
import * as tf from '@tensorflow/tfjs';

const TARGET_SAMPLE_RATE = 22050;
const WINDOW_SAMPLES = 43844; // Exact Basic Pitch input window (2s @ 22050Hz - 256)
const NUM_KEYS = 88; // MIDI 21 (A0) .. MIDI 108 (C8)
const MIN_INFERENCE_INTERVAL_MS = 140;

type WorkerInboundMessage =
  | { type: 'init'; modelUrl: string }
  | { type: 'audio'; samples: Float32Array; sampleRate: number }
  | { type: 'reset' }
  | { type: 'dispose' };

type WorkerOutboundMessage =
  | { type: 'ready'; backend: string }
  | { type: 'error'; message: string }
  | {
      type: 'prediction';
      noteProbs: Float32Array;
      onsetProbs: Float32Array;
      inferenceMs: number;
      timestamp: number;
    };

let model: tf.GraphModel | null = null;
let isInitializing = false;
let isInferring = false;
let lastInferenceAt = 0;

// Rolling 22,050 Hz mono audio ring buffer
const ring22k = new Float32Array(WINDOW_SAMPLES);
let ringWrite = 0;
let samplesSinceLastInference = 0;
let resamplePhase = 0;
let prevInSample = 0;

const scratchWindow = new Float32Array(WINDOW_SAMPLES);

function postMsg(msg: WorkerOutboundMessage, transfer?: Transferable[]): void {
  if (transfer && transfer.length > 0) {
    self.postMessage(msg, { transfer });
  } else {
    self.postMessage(msg);
  }
}

/** Fast linear-interpolation streaming downsampler from native mic Fs (44.1/48kHz) to 22,050 Hz. */
function appendAndResample(samples: Float32Array, inputSampleRate: number): number {
  const step = inputSampleRate / TARGET_SAMPLE_RATE;
  let written = 0;
  let idx = resamplePhase;
  const len = samples.length;

  while (idx < len) {
    const i0 = Math.floor(idx);
    const frac = idx - i0;
    const s0 = i0 < 0 ? prevInSample : samples[i0];
    const s1 = i0 + 1 < len ? samples[i0 + 1] : s0;
    const val = s0 + (s1 - s0) * frac;

    ring22k[ringWrite] = val;
    ringWrite = (ringWrite + 1) % WINDOW_SAMPLES;
    written++;
    idx += step;
  }

  prevInSample = len > 0 ? samples[len - 1] : 0;
  resamplePhase = idx - len;
  return written;
}

function linearizeRing(): void {
  const firstPart = WINDOW_SAMPLES - ringWrite;
  scratchWindow.set(ring22k.subarray(ringWrite), 0);
  if (ringWrite > 0) {
    scratchWindow.set(ring22k.subarray(0, ringWrite), firstPart);
  }
}

function runInference(): void {
  if (!model || isInferring) return;

  // Check if the newest ~250ms of audio actually has signal (skip idle silence to save mobile battery)
  const checkSamples = Math.min(5500, WINDOW_SAMPLES);
  let sumSq = 0;
  for (let i = 0; i < checkSamples; i++) {
    const idx = (ringWrite - 1 - i + WINDOW_SAMPLES) % WINDOW_SAMPLES;
    const v = ring22k[idx];
    sumSq += v * v;
  }
  const recentRms = Math.sqrt(sumSq / checkSamples);
  if (recentRms < 0.0025) {
    const zeroNotes = new Float32Array(NUM_KEYS);
    const zeroOnsets = new Float32Array(NUM_KEYS);
    postMsg(
      {
        type: 'prediction',
        noteProbs: zeroNotes,
        onsetProbs: zeroOnsets,
        inferenceMs: 0,
        timestamp: performance.now(),
      },
      [zeroNotes.buffer, zeroOnsets.buffer]
    );
    return;
  }

  isInferring = true;
  const t0 = performance.now();

  try {
    linearizeRing();

    const { noteData, onsetData, numFrames } = tf.tidy(() => {
      const input = tf.tensor3d(scratchWindow, [1, WINDOW_SAMPLES, 1], 'float32');
      const outputs = model!.execute(input, ['Identity_1', 'Identity_2']) as tf.Tensor3D[];
      const framesTensor = outputs[0]; // [1, 172, 88]
      const onsetsTensor = outputs[1]; // [1, 172, 88]
      const nFrames = framesTensor.shape[1];

      // Read the newest clean tail frames (skipping the very last 2 frames of conv edge padding)
      const tailLen = Math.min(10, Math.max(4, nFrames - 4));
      const tailStart = Math.max(0, nFrames - tailLen - 2);

      const recentNotes = framesTensor.slice([0, tailStart, 0], [1, tailLen, NUM_KEYS]);
      const recentOnsets = onsetsTensor.slice([0, tailStart, 0], [1, tailLen, NUM_KEYS]);

      return {
        noteData: recentNotes.dataSync() as Float32Array,
        onsetData: recentOnsets.dataSync() as Float32Array,
        numFrames: tailLen,
      };
    });

    const noteProbs = new Float32Array(NUM_KEYS);
    const onsetProbs = new Float32Array(NUM_KEYS);

    // Aggregate across the newest ~116ms tail window:
    // - notes: weighted emphasis on the most recent 4 frames (~46ms)
    // - onsets: max across the last 8 frames (~92ms) so fresh attacks are never missed between hops
    for (let k = 0; k < NUM_KEYS; k++) {
      let maxNote = 0;
      let maxOnset = 0;
      const noteStartFrame = Math.max(0, numFrames - 4);
      for (let f = noteStartFrame; f < numFrames; f++) {
        const v = noteData[f * NUM_KEYS + k];
        if (v > maxNote) maxNote = v;
      }
      for (let f = 0; f < numFrames; f++) {
        const o = onsetData[f * NUM_KEYS + k];
        if (o > maxOnset) maxOnset = o;
      }
      noteProbs[k] = maxNote;
      onsetProbs[k] = maxOnset;
    }

    const inferenceMs = performance.now() - t0;
    lastInferenceAt = performance.now();
    samplesSinceLastInference = 0;

    postMsg(
      {
        type: 'prediction',
        noteProbs,
        onsetProbs,
        inferenceMs,
        timestamp: lastInferenceAt,
      },
      [noteProbs.buffer, onsetProbs.buffer]
    );
  } catch (err) {
    postMsg({
      type: 'error',
      message: err instanceof Error ? err.message : 'Neural pitch inference error',
    });
  } finally {
    isInferring = false;
  }
}

async function initModel(modelUrl: string): Promise<void> {
  if (model) {
    postMsg({ type: 'ready', backend: tf.getBackend() || 'cpu' });
    return;
  }
  if (isInitializing) return;
  isInitializing = true;

  try {
    // Prefer WebGL in worker (OffscreenCanvas WebGL2 on modern Chrome/Android/Desktop), fallback to CPU
    try {
      await tf.setBackend('webgl');
      await tf.ready();
    } catch {
      await tf.setBackend('cpu');
      await tf.ready();
    }

    model = await tf.loadGraphModel(modelUrl);

    // Warm up shaders with a single silent tensor so first real note has zero compile hitch
    tf.tidy(() => {
      const dummy = tf.zeros([1, WINDOW_SAMPLES, 1], 'float32');
      model!.execute(dummy, ['Identity_1', 'Identity_2']);
    });

    postMsg({ type: 'ready', backend: tf.getBackend() || 'cpu' });
  } catch (err) {
    model = null;
    postMsg({
      type: 'error',
      message: err instanceof Error ? err.message : 'Could not load Basic Pitch model',
    });
  } finally {
    isInitializing = false;
  }
}

self.onmessage = (event: MessageEvent<WorkerInboundMessage>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'init') {
    void initModel(msg.modelUrl);
    return;
  }

  if (msg.type === 'reset') {
    ring22k.fill(0);
    ringWrite = 0;
    samplesSinceLastInference = 0;
    resamplePhase = 0;
    prevInSample = 0;
    return;
  }

  if (msg.type === 'dispose') {
    if (model) {
      model.dispose();
      model = null;
    }
    return;
  }

  if (msg.type === 'audio') {
    const written = appendAndResample(msg.samples, msg.sampleRate);
    samplesSinceLastInference += written;

    // Trigger streaming neural inference every ~140-180ms (~3200 resampled samples)
    const now = performance.now();
    if (
      model &&
      !isInferring &&
      samplesSinceLastInference >= 3000 &&
      now - lastInferenceAt >= MIN_INFERENCE_INTERVAL_MS
    ) {
      runInference();
    }
  }
};
