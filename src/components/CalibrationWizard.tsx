import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Mic,
  MicOff,
  Piano,
  RefreshCw,
  Sliders,
  Volume2,
  X,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { MicEngineStatusSnapshot, pitchEngine } from '../audio/pitchEngine';
import { CalibrationProfile, DetectedPitchFrame } from '../types/music';
import { MIDDLE_C_MIDI } from '../utils/musicTheory';

interface CalibrationWizardProps {
  profile: CalibrationProfile;
  onSave: (profile: CalibrationProfile) => void;
  onUseTouchMode: () => void;
  onClose: () => void;
}

export const CalibrationWizard: React.FC<CalibrationWizardProps> = ({
  profile,
  onSave,
  onUseTouchMode,
  onClose,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [isScanningNoise, setIsScanningNoise] = useState(false);
  const [noiseScanned, setNoiseScanned] = useState(false);

  const [noiseFloorRms, setNoiseFloorRms] = useState(profile.noiseFloorRms);
  const [thresholdRms, setThresholdRms] = useState(profile.sensitivityThreshold);
  const [transposeSemitones, setTransposeSemitones] = useState(profile.transposeSemitones);
  const [liveFrame, setLiveFrame] = useState<DetectedPitchFrame | null>(null);
  const [verifiedC4, setVerifiedC4] = useState(profile.verifiedMiddleC);
  const [micEngineStatus, setMicEngineStatus] = useState<MicEngineStatusSnapshot>(() =>
    pitchEngine.getStatusSnapshot()
  );
  const c4HoldFramesRef = useRef(0);

  useEffect(() => pitchEngine.subscribeEngineStatus(setMicEngineStatus), []);

  useEffect(() => {
    pitchEngine.setTransposeSemitones(transposeSemitones);
  }, [transposeSemitones]);

  useEffect(() => {
    return () => {
      pitchEngine.stop();
    };
  }, []);

  const startMicrophone = async () => {
    setMicError(null);
    try {
      await pitchEngine.start(
        (frame) => {
          setLiveFrame(frame);
          if (frame.active && frame.midi === MIDDLE_C_MIDI) {
            c4HoldFramesRef.current += 1;
            if (c4HoldFramesRef.current >= 4) {
              setVerifiedC4(true);
            }
          } else {
            c4HoldFramesRef.current = Math.max(0, c4HoldFramesRef.current - 1);
          }
        },
        { thresholdRms, transposeSemitones }
      );
      pitchEngine.setExpectedMidis([MIDDLE_C_MIDI]);
      setMicActive(true);
      setStep(2);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone permission was denied or no microphone was found.';
      setMicError(msg);
      setMicActive(false);
    }
  };

  const handleNoiseScan = async () => {
    if (!micActive) return;
    setIsScanningNoise(true);
    setNoiseScanned(false);
    const result = await pitchEngine.measureNoiseFloor(1800);
    setNoiseFloorRms(result.noiseFloorRms);
    setThresholdRms(result.sensitivityThreshold);
    setIsScanningNoise(false);
    setNoiseScanned(true);
  };

  const handleThresholdChange = (val: number) => {
    setThresholdRms(val);
    pitchEngine.setThreshold(val);
  };

  const handlePlayRefC4 = () => {
    pitchEngine.muteFor(950);
    pianoSynth.playNote(MIDDLE_C_MIDI, 0.8, 0.75);
  };

  const handleComplete = () => {
    pitchEngine.stop();
    onSave({
      noiseFloorRms,
      sensitivityThreshold: thresholdRms,
      verifiedMiddleC: verifiedC4,
      calibratedAt: new Date().toISOString(),
      toleranceCents: profile.toleranceCents,
      transposeSemitones,
    });
  };

  const rmsPercent = Math.min(100, Math.round(((liveFrame?.rms ?? 0) / 0.12) * 100));
  const thresholdPercent = Math.min(100, Math.round((thresholdRms / 0.12) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 landscape-phone:p-2 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calibration-title"
    >
      <div className="w-full max-w-xl max-h-[92dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4 landscape-phone:py-2.5 shrink-0">
          <div>
            <h2
              id="calibration-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Casio CTK-551 Acoustic Setup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Step {step} of 3 · Optimized for built-in 2W stereo speakers
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              pitchEngine.stop();
              onClose();
            }}
            aria-label="Close setup wizard"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Progress Rail */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-950 px-6 py-2 text-xs font-medium">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`py-1.5 text-left transition-colors cursor-pointer ${
              step === 1
                ? 'text-sky-600 dark:text-sky-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            1. Keyboard Prep
          </button>
          <button
            type="button"
            onClick={() => micActive && setStep(2)}
            disabled={!micActive}
            className={`py-1.5 text-center transition-colors ${
              step === 2
                ? 'text-sky-600 dark:text-sky-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            2. Room Noise Scan
          </button>
          <button
            type="button"
            onClick={() => micActive && setStep(3)}
            disabled={!micActive}
            className={`py-1.5 text-right transition-colors ${
              step === 3
                ? 'text-sky-600 dark:text-sky-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            3. Middle C Check
          </button>
        </div>

        {/* Body */}
        <div className="p-6 landscape-phone:p-4 overflow-y-auto flex-1">
          {step === 1 && (
            <div className="space-y-5">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Follow these three quick settings on your Casio CTK-551 so the microphone locks onto
                every single note and chord accurately:
              </p>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <div className="flex items-start gap-3.5 p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                    00
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Select Tone 00 (Piano 1)
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Clean piano harmonics give the fastest detection. Make sure Transpose is set
                      to 0 and Rhythm/Auto-Accompaniment is off.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                    65%
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Set Volume to Medium-High
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Loud enough to stand cleanly above room noise, without rattling the CTK-551’s
                      2W stereo speakers.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                    <Mic className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Rest Phone on the Music Stand
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Keep the phone microphone unobstructed and facing the keyboard speakers.
                    </p>
                  </div>
                </div>
              </div>

              {/* Recognition Engine Choice */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Live Recognition Engine
                  </span>
                  {micEngineStatus.mode === 'neural-hybrid' &&
                    micEngineStatus.neuralStatus === 'loading' && (
                      <span className="text-sky-600 dark:text-sky-400 font-medium">
                        Loading 896 KB model…
                      </span>
                    )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => pitchEngine.setEngineMode('cqt-worklet')}
                    aria-pressed={micEngineStatus.mode === 'cqt-worklet'}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      micEngineStatus.mode === 'cqt-worklet'
                        ? 'border-sky-500 bg-sky-500/10 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold">Fast CQT</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      10ms AudioWorklet · Instant offline
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => pitchEngine.setEngineMode('neural-hybrid')}
                    aria-pressed={micEngineStatus.mode === 'neural-hybrid'}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      micEngineStatus.mode === 'neural-hybrid'
                        ? 'border-sky-500 bg-sky-500/10 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold">AI Polyphonic</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      Basic Pitch neural · Dense chords
                    </div>
                  </button>
                </div>
              </div>

              {micError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
                  <MicOff className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Microphone unavailable</p>
                    <p className="mt-0.5 opacity-90">{micError}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void startMicrophone()}
                  className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                >
                  <Mic className="h-4 w-4" />
                  Enable Microphone & Calibrate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pitchEngine.stop();
                    onUseTouchMode();
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Piano className="h-4 w-4" />
                  Use Touch Mode Instead
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Measure Your Room’s Background Noise
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Stay quiet for 2 seconds without pressing any keys so KeyStep sets a clean noise
                  gate above fans or air conditioning.
                </p>
              </div>

              {/* Live RMS Acoustic Meter */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Live Microphone Signal
                  </span>
                  <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    RMS {((liveFrame?.rms ?? 0) * 1000).toFixed(1)} · Gate{' '}
                    {(thresholdRms * 1000).toFixed(1)}
                  </span>
                </div>

                <div className="relative h-4 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      (liveFrame?.rms ?? 0) >= thresholdRms ? 'bg-emerald-500' : 'bg-sky-500/60'
                    }`}
                    style={{ width: `${rmsPercent}%` }}
                  />
                  {/* Gate marker line */}
                  <div
                    style={{ left: `${thresholdPercent}%` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-amber-500"
                    title="Trigger gate threshold"
                  />
                </div>

                {/* Manual Sensitivity Slider */}
                <div className="pt-2">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label
                      htmlFor="mic-sensitivity-slider"
                      className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300"
                    >
                      <Sliders className="h-3.5 w-3.5 text-sky-500" />
                      Noise Gate Threshold
                    </label>
                    <span className="font-mono tabular-nums text-slate-500">
                      {thresholdRms <= 0.014
                        ? 'High Sensitivity'
                        : thresholdRms <= 0.03
                          ? 'Balanced'
                          : 'Noisy Room'}
                    </span>
                  </div>
                  <input
                    id="mic-sensitivity-slider"
                    type="range"
                    min={0.006}
                    max={0.065}
                    step={0.002}
                    value={thresholdRms}
                    onChange={(e) => handleThresholdChange(parseFloat(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={isScanningNoise}
                  onClick={() => void handleNoiseScan()}
                  className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${isScanningNoise ? 'animate-spin' : ''}`} />
                  {isScanningNoise
                    ? 'Scanning Room Silence…'
                    : noiseScanned
                      ? 'Re-scan Room Noise'
                      : 'Scan 2s Room Silence'}
                </button>

                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                >
                  Next: Verify Middle C
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Play Middle C (C4) on Your Casio CTK-551
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Press the <strong>3rd C from the left</strong> (just left of the center 2 black
                  keys) to confirm pitch alignment and make sure Transpose is off.
                </p>
              </div>

              {/* Live Pitch Lock Readout */}
              <div
                className={`rounded-2xl border p-5 text-center transition-colors ${
                  verifiedC4
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                }`}
              >
                <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  TARGET: C4 · 261.6 Hz
                </div>

                <div className="mt-2 flex items-center justify-center gap-3">
                  <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {liveFrame?.active && liveFrame.noteName ? liveFrame.noteName : '—'}
                  </span>
                  {verifiedC4 && (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-5 w-5" />
                      Locked
                    </span>
                  )}
                </div>

                <div className="mt-1 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                  {liveFrame?.active && liveFrame.frequency
                    ? `${liveFrame.frequency.toFixed(1)} Hz (${liveFrame.cents >= 0 ? '+' : ''}${liveFrame.cents} cents)`
                    : 'Listening for your keyboard…'}
                </div>

                {liveFrame?.active && liveFrame.midi !== null && liveFrame.midi !== MIDDLE_C_MIDI && (
                  <div className="mt-2 space-y-1.5">
                    <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                      {Math.abs(liveFrame.midi - MIDDLE_C_MIDI) <= 6
                        ? `Heard ${liveFrame.noteName} (${liveFrame.midi - MIDDLE_C_MIDI > 0 ? '+' : ''}${liveFrame.midi - MIDDLE_C_MIDI} semitones) — check TRANSPOSE/TUNE/MIDI on your CTK-551 or sync below.`
                        : liveFrame.midi < MIDDLE_C_MIDI
                          ? 'That note is lower than Middle C — try one octave higher to the right.'
                          : 'That note is higher than Middle C — try lower to the left.'}
                    </p>
                    {Math.abs(liveFrame.midi - MIDDLE_C_MIDI) <= 6 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextOffset = Math.max(
                            -6,
                            Math.min(6, transposeSemitones + (liveFrame.midi! - MIDDLE_C_MIDI))
                          );
                          setTransposeSemitones(nextOffset);
                        }}
                        className="inline-flex min-h-[34px] items-center rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-500 cursor-pointer"
                      >
                        Sync Transpose Offset
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handlePlayRefC4}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4 text-sky-500" />
                    Hear Reference Middle C
                  </button>

                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Transpose:</span>
                    <button
                      type="button"
                      disabled={transposeSemitones <= -6}
                      onClick={() => setTransposeSemitones((v) => Math.max(-6, v - 1))}
                      className="h-7 w-7 rounded bg-slate-100 dark:bg-slate-800 font-mono font-bold disabled:opacity-35 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-7 text-center font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {transposeSemitones > 0
                        ? `+${transposeSemitones}`
                        : transposeSemitones === 0
                          ? '00'
                          : transposeSemitones}
                    </span>
                    <button
                      type="button"
                      disabled={transposeSemitones >= 6}
                      onClick={() => setTransposeSemitones((v) => Math.min(6, v + 1))}
                      className="h-7 w-7 rounded bg-slate-100 dark:bg-slate-800 font-mono font-bold disabled:opacity-35 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleComplete}
                  className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {verifiedC4 ? 'Save Calibration & Start' : 'Save Settings & Continue'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
