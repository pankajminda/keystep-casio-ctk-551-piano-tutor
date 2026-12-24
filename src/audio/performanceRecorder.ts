import { midiEngine } from './midiEngine';
import { pianoSynth } from './pianoSynth';

export interface RecordedNoteEvent {
  midi: number;
  timeMs: number;
  durationMs?: number;
  velocity: number;
}

export interface RecordedTake {
  id: string;
  recordedAt: string;
  durationMs: number;
  mode: 'audio' | 'notes';
  audioUrl?: string;
  audioBlob?: Blob;
  noteEvents: RecordedNoteEvent[];
}

function encodeVarLen(value: number): number[] {
  let v = Math.max(0, Math.round(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

/**
 * Encodes a RecordedTake's timestamped notes into a valid Standard MIDI File (SMF Type 0, .mid)
 * at 480 TPQ / 120 BPM (1 tick ≈ 1.0417ms) so learners can export and replay takes anywhere.
 */
export function buildStandardMidiBlob(take: RecordedTake, tempoBpm = 120): Blob | null {
  if (!take.noteEvents || take.noteEvents.length === 0) return null;

  const tpq = 480;
  const clampedBpm = Math.max(40, Math.min(220, Math.round(tempoBpm || 120)));
  const usPerQuarter = Math.round(60_000_000 / clampedBpm);
  const msToTicks = (ms: number) => Math.max(0, Math.round((ms / 1000) * (clampedBpm / 60) * tpq));

  const firstMs = take.noteEvents[0].timeMs;
  interface RawMidiMsg {
    tick: number;
    bytes: number[];
  }
  const rawEvents: RawMidiMsg[] = [
    // Tempo meta event
    {
      tick: 0,
      bytes: [
        0xff,
        0x51,
        0x03,
        (usPerQuarter >> 16) & 0xff,
        (usPerQuarter >> 8) & 0xff,
        usPerQuarter & 0xff,
      ],
    },
    // Acoustic Grand Piano program change on Channel 1
    { tick: 0, bytes: [0xc0, 0x00] },
  ];

  for (const ev of take.noteEvents) {
    const startTick = msToTicks(Math.max(0, ev.timeMs - firstMs));
    const durMs = Math.max(120, Math.min(4000, ev.durationMs ?? 480));
    const endTick = startTick + Math.max(24, msToTicks(durMs));
    const midi = Math.max(0, Math.min(127, Math.round(ev.midi)));
    const vel = Math.max(20, Math.min(127, Math.round(ev.velocity * 127)));
    rawEvents.push({ tick: startTick, bytes: [0x90, midi, vel] });
    rawEvents.push({ tick: endTick, bytes: [0x80, midi, 0] });
  }

  rawEvents.sort((a, b) => a.tick - b.tick);

  const trackBytes: number[] = [];
  let prevTick = 0;
  for (const item of rawEvents) {
    const delta = Math.max(0, item.tick - prevTick);
    prevTick = item.tick;
    trackBytes.push(...encodeVarLen(delta), ...item.bytes);
  }
  // End of Track meta event
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const trackLen = trackBytes.length;
  const header = [
    0x4d, 0x54, 0x68, 0x64, // "MThd"
    0x00, 0x00, 0x00, 0x06, // header length = 6
    0x00, 0x00, // Format 0 (single track)
    0x00, 0x01, // 1 track
    (tpq >> 8) & 0xff, tpq & 0xff,
    0x4d, 0x54, 0x72, 0x6b, // "MTrk"
    (trackLen >> 24) & 0xff,
    (trackLen >> 16) & 0xff,
    (trackLen >> 8) & 0xff,
    trackLen & 0xff,
  ];

  return new Blob([new Uint8Array([...header, ...trackBytes])], { type: 'audio/midi' });
}

/**
 * Dual-mode performance recorder for Practice Studio:
 * - Captures real acoustic audio via MediaRecorder when Microphone input is active.
 * - Captures exact timestamped MIDI/Touch note events (with duration & velocity) so takes can
 *   replay through either the Casio CTK-551 speakers (via MIDI OUT) or studio synth, and export as .mid files!
 */
export class PerformanceRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private noteEvents: RecordedNoteEvent[] = [];
  private openNoteIndices = new Map<number, number>();
  private startedAtMs = 0;
  private recording = false;
  private playbackTimers: number[] = [];
  private playbackAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;

  public isRecording(): boolean {
    return this.recording;
  }

  public start(micStream?: MediaStream | null): void {
    this.stopPlayback();
    this.noteEvents = [];
    this.openNoteIndices.clear();
    this.audioChunks = [];
    this.startedAtMs = performance.now();
    this.recording = true;

    if (micStream && typeof MediaRecorder !== 'undefined') {
      try {
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';
        const recorder = mimeType
          ? new MediaRecorder(micStream, { mimeType })
          : new MediaRecorder(micStream);
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            this.audioChunks.push(ev.data);
          }
        };
        recorder.start(250);
        this.mediaRecorder = recorder;
      } catch {
        this.mediaRecorder = null;
      }
    }
  }

  public logNote(midi: number, velocity = 0.86): void {
    if (!this.recording) return;
    const timeMs = Math.max(0, Math.round(performance.now() - this.startedAtMs));
    const idx = this.noteEvents.length;
    this.noteEvents.push({ midi, timeMs, velocity });
    this.openNoteIndices.set(midi, idx);
  }

  public logNoteOff(midi: number): void {
    if (!this.recording) return;
    const idx = this.openNoteIndices.get(midi);
    if (idx === undefined) return;
    this.openNoteIndices.delete(midi);
    const ev = this.noteEvents[idx];
    if (ev) {
      const nowMs = Math.max(0, Math.round(performance.now() - this.startedAtMs));
      ev.durationMs = Math.max(90, Math.min(4500, nowMs - ev.timeMs));
    }
  }

  public async stop(): Promise<RecordedTake | null> {
    if (!this.recording) return null;
    this.recording = false;
    const durationMs = Math.max(400, Math.round(performance.now() - this.startedAtMs));
    this.openNoteIndices.clear();
    const eventsCopy = this.noteEvents.map((e) => ({ ...e }));

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      const rec = this.mediaRecorder;
      this.mediaRecorder = null;
      const blob = await new Promise<Blob | null>((resolve) => {
        rec.onstop = () => {
          if (this.audioChunks.length > 0) {
            resolve(new Blob(this.audioChunks, { type: rec.mimeType || 'audio/webm' }));
          } else {
            resolve(null);
          }
        };
        try {
          rec.stop();
        } catch {
          resolve(null);
        }
      });

      if (blob && blob.size > 0) {
        if (this.currentAudioUrl) {
          URL.revokeObjectURL(this.currentAudioUrl);
        }
        const audioUrl = URL.createObjectURL(blob);
        this.currentAudioUrl = audioUrl;
        return {
          id: `take-${Date.now()}`,
          recordedAt: new Date().toISOString(),
          durationMs,
          mode: 'audio',
          audioUrl,
          audioBlob: blob,
          noteEvents: eventsCopy,
        };
      }
    }

    if (eventsCopy.length === 0) return null;
    return {
      id: `take-${Date.now()}`,
      recordedAt: new Date().toISOString(),
      durationMs,
      mode: 'notes',
      noteEvents: eventsCopy,
    };
  }

  public playTake(
    take: RecordedTake,
    callbacks?: {
      useMidiOut?: boolean;
      onNoteHighlight?: (midi: number | null) => void;
      onEnded?: () => void;
    }
  ): void {
    this.stopPlayback();

    if (take.mode === 'audio' && take.audioUrl) {
      const audio = new Audio(take.audioUrl);
      this.playbackAudio = audio;
      audio.onended = () => {
        this.playbackAudio = null;
        callbacks?.onEnded?.();
      };
      audio.onerror = () => {
        this.playbackAudio = null;
        callbacks?.onEnded?.();
      };
      void audio.play().catch(() => {
        callbacks?.onEnded?.();
      });
      return;
    }

    if (take.noteEvents.length === 0) {
      callbacks?.onEnded?.();
      return;
    }

    const routeToCasio = Boolean(callbacks?.useMidiOut && midiEngine.canSendMidiOut());
    const firstOffset = take.noteEvents[0].timeMs;
    let lastEndMs = 0;

    take.noteEvents.forEach((ev) => {
      const delay = Math.max(0, ev.timeMs - firstOffset);
      const durSec = Math.max(0.18, Math.min(3.5, (ev.durationMs ?? 500) / 1000));
      lastEndMs = Math.max(lastEndMs, delay + Math.round(durSec * 1000));
      const t = window.setTimeout(() => {
        if (routeToCasio) {
          midiEngine.playNoteOut(ev.midi, durSec, ev.velocity);
        } else {
          pianoSynth.playNote(ev.midi, durSec, ev.velocity);
        }
        callbacks?.onNoteHighlight?.(ev.midi);
      }, delay);
      this.playbackTimers.push(t);
    });

    const endTimer = window.setTimeout(() => {
      callbacks?.onNoteHighlight?.(null);
      callbacks?.onEnded?.();
    }, lastEndMs + 250);
    this.playbackTimers.push(endTimer);
  }

  public stopPlayback(): void {
    this.playbackTimers.forEach((t) => window.clearTimeout(t));
    this.playbackTimers = [];
    midiEngine.allNotesOff();
    if (this.playbackAudio) {
      this.playbackAudio.pause();
      this.playbackAudio.currentTime = 0;
      this.playbackAudio = null;
    }
  }

  public dispose(): void {
    this.stopPlayback();
    if (this.currentAudioUrl) {
      URL.revokeObjectURL(this.currentAudioUrl);
      this.currentAudioUrl = null;
    }
  }
}
