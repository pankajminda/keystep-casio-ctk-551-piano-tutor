import React, { useEffect, useState } from 'react';
import { Maximize2, Mic, MicOff, Minimize2, SlidersHorizontal, Volume2 } from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { pitchEngine } from '../audio/pitchEngine';
import { CalibrationProfile, DetectedPitchFrame } from '../types/music';
import {
  CTK551_WHITE_KEY_COUNT,
  MIDDLE_C_MIDI,
  midiToFreq,
  midiToNoteName,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';

interface FreePlayTunerProps {
  calibration: CalibrationProfile;
  onOpenCalibration: () => void;
  onUpdateTranspose?: (semitones: number) => void;
}

export const FreePlayTuner: React.FC<FreePlayTunerProps> = ({
  calibration,
  onOpenCalibration,
  onUpdateTranspose,
}) => {
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveFrame, setLiveFrame] = useState<DetectedPitchFrame | null>(null);
  const [recentHistory, setRecentHistory] = useState<string[]>([]);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [fullView, setFullView] = useState(false);

  useEffect(() => {
    return () => {
      pitchEngine.stop();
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
    pianoSynth.playNote(midi, 0.85, 0.8);
    setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
    const name = midiToNoteName(midi);
    setRecentHistory((prev) => [name, ...prev].slice(0, 12));
  };

  const handleReleaseKey = (midi: number) => {
    setPressedMidis((prev) => prev.filter((m) => m !== midi));
  };

  const activeMidi = liveFrame?.active && liveFrame.midi !== null ? liveFrame.midi : pressedMidis[0] ?? null;
  const activeFreq =
    liveFrame?.active && liveFrame.frequency
      ? liveFrame.frequency
      : activeMidi !== null
        ? midiToFreq(activeMidi)
        : null;

  const rmsPct = Math.min(100, Math.round(((liveFrame?.rms ?? 0) / 0.12) * 100));

  return (
    <div className="space-y-6 landscape-phone:space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 landscape-phone:flex-row landscape-phone:items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl landscape-phone:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Live Acoustic Sandbox & Tuner
          </h1>
          <p className="mt-1.5 landscape-phone:hidden text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Play any key on your Casio CTK-551 (C2–C7) to verify real-time microphone recognition,
            inspect exact pitch frequency, or tap the 61-key guide below to audition sounds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
            {micActive ? 'Stop Listening' : 'Start Live Microphone'}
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

      {micError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
          {micError}
        </div>
      )}

      {/* Live Pitch Readout Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 landscape-phone:grid-cols-3 gap-4 landscape-phone:gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 landscape-phone:p-3.5 flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Detected Note
          </span>
          <div className="mt-2 landscape-phone:mt-1 flex items-baseline gap-3">
            <span className="font-display text-5xl landscape-phone:text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {activeMidi !== null ? midiToNoteName(activeMidi) : '—'}
            </span>
            {activeMidi === MIDDLE_C_MIDI && (
              <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                Middle C
              </span>
            )}
          </div>
          <div className="mt-3 landscape-phone:mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {activeFreq ? `${activeFreq.toFixed(2)} Hz` : 'Press any key C2–C7'}
            {liveFrame?.active && liveFrame.midi !== null
              ? ` · ${liveFrame.cents >= 0 ? '+' : ''}${liveFrame.cents} cents`
              : ''}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 landscape-phone:p-3.5 flex flex-col justify-between">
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
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 landscape-phone:p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-500 dark:text-slate-400">
              Recent Notes Heard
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
                  className={idx === 0 ? 'font-bold text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'}
                >
                  {note}
                </span>
              ))
            ) : (
              <span className="text-xs font-sans text-slate-400">
                No notes detected yet — enable mic or tap keys below.
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Range locked to CTK-551 (65.4 Hz – 2,093 Hz)</span>
            {calibration.transposeSemitones !== 0 && (
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                Transpose {calibration.transposeSemitones > 0 ? `+${calibration.transposeSemitones}` : calibration.transposeSemitones}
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

      {/* Synchronized Interactive 61-Key Board */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Interactive 61-Key Mirror — tap any key to hear its tone
          </span>
          <button
            type="button"
            onClick={() => setFullView((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {fullView ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {fullView ? 'Center 3 Octaves' : 'All 61 Keys'}
          </button>
        </div>

        <CasioKeyboard
          viewRange={fullView ? [0, CTK551_WHITE_KEY_COUNT] : [7, 28]}
          targetNotes={[]}
          matchedMidis={activeMidi !== null ? [activeMidi] : []}
          detectedMidi={activeMidi}
          isWrongPitch={false}
          pressedMidis={pressedMidis}
          showNoteNames={true}
          onKeyPress={handleTouchKey}
          onKeyRelease={handleReleaseKey}
        />
      </div>
    </div>
  );
};
