import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cable,
  Headphones,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import {
  pianoSynth,
  SYNTH_TONE_OPTIONS,
  SynthToneId,
} from '../audio/pianoSynth';
import { pitchEngine } from '../audio/pitchEngine';
import { useMidi } from '../hooks/useMidi';
import { CalibrationProfile, DetectedPitchFrame, MidiNoteOnEvent } from '../types/music';
import {
  A3_D5_WHITE_UNIT_RANGE,
  CTK551_WHITE_KEY_COUNT,
  MIDDLE_C_MIDI,
  midiToFreq,
  midiToNoteName,
  NoteLabelMode,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';

interface FreePlayTunerProps {
  calibration: CalibrationProfile;
  onOpenCalibration: () => void;
  onUpdateTranspose?: (semitones: number) => void;
  noteLabelMode?: NoteLabelMode;
  saPitchClass?: number;
}

export const FreePlayTuner: React.FC<FreePlayTunerProps> = ({
  calibration,
  onOpenCalibration,
  onUpdateTranspose,
  noteLabelMode = 'western',
  saPitchClass = 10,
}) => {
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveFrame, setLiveFrame] = useState<DetectedPitchFrame | null>(null);
  const [recentHistory, setRecentHistory] = useState<string[]>([]);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [rangeMode, setRangeMode] = useState<'a3-d5' | 'mid' | 'full'>('a3-d5');
  const [synthTone, setSynthTone] = useState<SynthToneId>(() => pianoSynth.getTone());

  const handleMidiNoteOn = useCallback((event: MidiNoteOnEvent) => {
    const name = midiToNoteName(event.midi);
    setRecentHistory((prev) => [name, ...prev].slice(0, 12));
  }, []);

  const midiSubscriber = useMemo(
    () => ({
      onNoteOn: handleMidiNoteOn,
    }),
    [handleMidiNoteOn]
  );

  const { midiState, connectMidi, setSynthMonitor } = useMidi(midiSubscriber);

  useEffect(() => {
    const unsubTone = pianoSynth.subscribeTone((nextTone) => setSynthTone(nextTone));
    return () => {
      unsubTone();
      pitchEngine.stop();
      pianoSynth.stopAllNotes();
    };
  }, []);

  useEffect(() => {
    pitchEngine.setTransposeSemitones(calibration.transposeSemitones);
  }, [calibration.transposeSemitones]);

  const toggleMic = async () => {
    if (micActive) {
      pitchEngine.stop();
      setMicActive(false);
      setLiveFrame(null);
      return;
    }

    setMicError(null);
    try {
      await pitchEngine.start(
        (frame) => {
          setLiveFrame(frame);
          if (frame.active && frame.isOnset && frame.noteName) {
            setRecentHistory((prev) => [frame.noteName as string, ...prev].slice(0, 12));
          }
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      );
      pitchEngine.setExpectedMidis([]);
      setMicActive(true);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? err.message
          : 'Unable to access microphone. Check browser permissions.'
      );
      setMicActive(false);
    }
  };

  const handleTouchKey = (midi: number) => {
    if (micActive) pitchEngine.muteFor(650);
    pianoSynth.startNote(midi, 0.85);
    setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
    const name = midiToNoteName(midi);
    setRecentHistory((prev) => [name, ...prev].slice(0, 12));
  };

  const handleReleaseKey = (midi: number) => {
    pianoSynth.stopNote(midi);
    setPressedMidis((prev) => prev.filter((m) => m !== midi));
  };

  const combinedPressedMidis = useMemo(() => {
    const micPoly =
      liveFrame?.active && liveFrame.detectedMidis && liveFrame.detectedMidis.length > 0
        ? liveFrame.detectedMidis
        : [];
    if (midiState.heldMidis.length === 0 && micPoly.length === 0) return pressedMidis;
    return Array.from(new Set([...pressedMidis, ...midiState.heldMidis, ...micPoly]));
  }, [pressedMidis, midiState.heldMidis, liveFrame]);

  const sortedHeldMidis = useMemo(
    () => [...midiState.heldMidis].sort((a, b) => a - b),
    [midiState.heldMidis]
  );

  const primaryMidi =
    sortedHeldMidis.length > 0
      ? sortedHeldMidis[sortedHeldMidis.length - 1]
      : liveFrame?.active && liveFrame.midi !== null
        ? liveFrame.midi
        : pressedMidis[0] ?? null;

  const activeFreq =
    sortedHeldMidis.length > 0 && primaryMidi !== null
      ? midiToFreq(primaryMidi) * Math.pow(2, midiState.pitchBendCents / 1200)
      : liveFrame?.active && liveFrame.frequency
        ? liveFrame.frequency
        : primaryMidi !== null
          ? midiToFreq(primaryMidi)
          : null;

  const rmsPct = Math.min(100, Math.round(((liveFrame?.rms ?? 0) / 0.12) * 100));
  const midiVelPct = midiState.lastNoteOn
    ? Math.round((midiState.lastNoteOn.velocity / 127) * 100)
    : 0;
  const showMidiTelemetry = midiState.hasHardwareDevice && !micActive;

  const detectedLabel =
    sortedHeldMidis.length > 1
      ? sortedHeldMidis.map((m) => midiToNoteName(m)).join(' · ')
      : primaryMidi !== null
        ? midiToNoteName(primaryMidi)
        : '—';

  return (
    <div className="space-y-6 landscape-phone:space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 landscape-phone:flex-row landscape-phone:items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl landscape-phone:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Live MIDI &amp; Acoustic Sandbox
          </h1>
          <p className="mt-1.5 landscape-phone:hidden text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Play any key or full chord on your Casio CTK-551 (C2–C7) via USB-MIDI or microphone,
            inspect exact pitch and velocity, or tap the 61-key guide below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void connectMidi()}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors cursor-pointer ${
              midiState.hasHardwareDevice
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Cable className="h-4 w-4" />
            {midiState.hasHardwareDevice
              ? `MIDI: ${midiState.primaryDeviceName ?? 'Connected'}`
              : 'Connect MIDI'}
          </button>

          {midiState.hasHardwareDevice && (
            <button
              type="button"
              onClick={() => setSynthMonitor(!midiState.synthMonitorEnabled)}
              title="Play app piano sound when pressing physical MIDI keys (useful for headphones)"
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                midiState.synthMonitorEnabled
                  ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Headphones className="h-4 w-4" />
              Synth {midiState.synthMonitorEnabled ? 'On' : 'Off'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void toggleMic()}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors cursor-pointer ${
              micActive
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-sky-600 text-white hover:bg-sky-500'
            }`}
          >
            {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {micActive ? 'Stop Mic' : 'Live Microphone'}
          </button>

          <button
            type="button"
            onClick={onOpenCalibration}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Calibrate Mic
          </button>
        </div>
      </div>

      {(micError || midiState.errorMessage) && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
          {micError ?? midiState.errorMessage}
        </div>
      )}

      {/* Live Pitch & MIDI Readout Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 landscape-phone:grid-cols-3 gap-4 landscape-phone:gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 landscape-phone:p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-500 dark:text-slate-400">
              {sortedHeldMidis.length > 1 ? `MIDI Chord (${sortedHeldMidis.length} keys)` : 'Detected Note'}
            </span>
            {midiState.hasHardwareDevice && (
              <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                100% Digital MIDI
              </span>
            )}
          </div>
          <div className="mt-2 landscape-phone:mt-1 flex items-baseline gap-3">
            <span
              className={`font-display ${
                sortedHeldMidis.length > 2
                  ? 'text-2xl sm:text-3xl'
                  : 'text-5xl'
              } landscape-phone:text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white`}
            >
              {detectedLabel}
            </span>
            {sortedHeldMidis.length <= 1 && primaryMidi === MIDDLE_C_MIDI && (
              <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                Middle C
              </span>
            )}
          </div>
          <div className="mt-3 landscape-phone:mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {activeFreq ? `${activeFreq.toFixed(2)} Hz` : 'Press any key C2–C7'}
            {sortedHeldMidis.length > 0 && midiState.pitchBendCents !== 0
              ? ` · Bend ${midiState.pitchBendCents > 0 ? `+${midiState.pitchBendCents}` : midiState.pitchBendCents}¢`
              : liveFrame?.active && liveFrame.midi !== null
                ? ` · ${liveFrame.cents >= 0 ? '+' : ''}${liveFrame.cents} cents`
                : ''}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 landscape-phone:p-3.5 flex flex-col justify-between">
          {showMidiTelemetry ? (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  MIDI Touch Velocity &amp; Pedal
                </span>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  {midiState.lastNoteOn
                    ? `${midiState.lastNoteOn.dynamicLabel.toUpperCase()} · vel ${midiState.lastNoteOn.velocity}/127`
                    : 'Strike a key'}
                </span>
              </div>
              <div className="my-4 h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-75"
                  style={{ width: `${midiVelPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>
                  Sustain: {midiState.sustainDown ? 'DOWN (CC64)' : 'Up'} · Bend:{' '}
                  {midiState.pitchBendCents > 0
                    ? `+${midiState.pitchBendCents}¢`
                    : `${midiState.pitchBendCents}¢`}
                </span>
                <button
                  type="button"
                  onClick={() => pianoSynth.playNote(MIDDLE_C_MIDI, 0.85, 0.8)}
                  className="inline-flex items-center gap-1 font-sans font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  C4 Ref
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  Microphone Signal Level
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {micActive ? `${rmsPct}%` : 'Inactive'}
                </span>
              </div>
              <div className="my-4 h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    liveFrame?.active ? 'bg-emerald-500' : 'bg-sky-500/60'
                  }`}
                  style={{ width: `${micActive ? rmsPct : 0}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Gate: {(calibration.sensitivityThreshold * 1000).toFixed(1)}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (micActive) pitchEngine.muteFor(900);
                    pianoSynth.playNote(MIDDLE_C_MIDI, 0.85, 0.8);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Play C4 Ref
                </button>
              </div>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 landscape-phone:p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-500 dark:text-slate-400">
              Recent Notes Played
            </span>
            {recentHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setRecentHistory([])}
                className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-2.5 gap-y-1.5 font-mono text-sm tabular-nums text-slate-800 dark:text-slate-200 min-h-[48px] items-center">
            {recentHistory.length > 0 ? (
              recentHistory.map((note, idx) => (
                <span
                  key={`${note}-${idx}`}
                  className={
                    idx === 0
                      ? 'font-bold text-sky-600 dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {note}
                </span>
              ))
            ) : (
              <span className="text-xs font-sans text-slate-400">
                No notes yet — play your MIDI keyboard, enable mic, or tap keys below.
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Range locked to CTK-551 (C2–C7 · 61 keys)</span>
            {calibration.transposeSemitones !== 0 && (
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                Transpose{' '}
                {calibration.transposeSemitones > 0
                  ? `+${calibration.transposeSemitones}`
                  : calibration.transposeSemitones}
                {onUpdateTranspose && (
                  <button
                    type="button"
                    onClick={() => onUpdateTranspose(0)}
                    className="ml-1.5 underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Synchronized Interactive Keyboard */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
          {/* Instrument Tone Picker */}
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Instrument tone">
            {SYNTH_TONE_OPTIONS.map((t) => {
              const active = synthTone === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (micActive) pitchEngine.muteFor(900);
                    pianoSynth.setTone(t.id);
                    setSynthTone(t.id);
                    pianoSynth.playNote(
                      MIDDLE_C_MIDI,
                      t.id === 'harmonium' ? 0.72 : 0.65,
                      0.86
                    );
                  }}
                  title={t.description}
                  className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              setRangeMode((prev) =>
                prev === 'a3-d5' ? 'mid' : prev === 'mid' ? 'full' : 'a3-d5'
              )
            }
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {rangeMode === 'full' ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            {rangeMode === 'a3-d5'
              ? 'Keys: A3–D5 (Wide)'
              : rangeMode === 'mid'
                ? 'Keys: C3–C6'
                : 'All 61 Keys'}
          </button>
        </div>

        <CasioKeyboard
          viewRange={
            rangeMode === 'a3-d5'
              ? A3_D5_WHITE_UNIT_RANGE
              : rangeMode === 'mid'
                ? [7, 28]
                : [0, CTK551_WHITE_KEY_COUNT]
          }
          targetNotes={[]}
          matchedMidis={
            sortedHeldMidis.length > 0
              ? sortedHeldMidis
              : primaryMidi !== null
                ? [primaryMidi]
                : []
          }
          detectedMidi={primaryMidi}
          isWrongPitch={false}
          pressedMidis={combinedPressedMidis}
          showNoteNames={true}
          noteLabelMode={noteLabelMode}
          saPitchClass={saPitchClass}
          onKeyPress={handleTouchKey}
          onKeyRelease={handleReleaseKey}
        />
      </div>
    </div>
  );
};

