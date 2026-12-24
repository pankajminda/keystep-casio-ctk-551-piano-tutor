import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Drum,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { midiEngine } from '../audio/midiEngine';
import { pianoSynth } from '../audio/pianoSynth';
import { pitchEngine } from '../audio/pitchEngine';
import { useMidi } from '../hooks/useMidi';
import { CalibrationProfile } from '../types/music';

interface RhythmEvent {
  id: string;
  beat: number; // 0-indexed beat across 2 measures
  duration: number; // 0.5 = eighth, 1 = quarter, 1.5 = dotted quarter, 2 = half
  isRest?: boolean;
  symbol: string;
  label: string;
}

type RhythmLevelId = 'steady' | 'eighths' | 'rests' | 'trinity';

const LEVEL_OPTIONS: { id: RhythmLevelId; label: string; subtitle: string }[] = [
  { id: 'steady', label: 'Steady Beat', subtitle: 'Quarter & half notes' },
  { id: 'eighths', label: 'Eighth Grooves', subtitle: 'Paired eighth notes' },
  { id: 'rests', label: 'Rests & Dotted', subtitle: 'Silent beats & holds' },
  { id: 'trinity', label: 'Trinity Rhythm', subtitle: 'Exam sight-clapping mix' },
];

const TEMPO_OPTIONS = [65, 80, 96, 112] as const;

function buildRhythmPattern(
  level: RhythmLevelId,
  beatsPerMeasure: 3 | 4,
  seed: number
): RhythmEvent[] {
  const totalBeats = beatsPerMeasure * 2;
  const events: RhythmEvent[] = [];
  let cursor = 0;
  let rng = (seed * 9301 + 49297) % 233280;
  const nextRand = () => {
    rng = (rng * 9301 + 49297) % 233280;
    return rng / 233280;
  };

  while (cursor < totalBeats - 0.01) {
    const remaining = totalBeats - cursor;
    const beatInBar = cursor % beatsPerMeasure;
    const remInBar = beatsPerMeasure - beatInBar;
    const r = nextRand();

    if (level === 'steady') {
      if (remInBar >= 2 && r > 0.62) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 2, symbol: '𝅗𝅥', label: 'Half' });
        cursor += 2;
      } else {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1, symbol: '♩', label: 'Quarter' });
        cursor += 1;
      }
    } else if (level === 'eighths') {
      if (remInBar >= 1 && r > 0.45 && beatInBar !== beatsPerMeasure - 1) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 0.5, symbol: '♪', label: 'Eighth' });
        events.push({ id: `ev-${cursor + 0.5}`, beat: cursor + 0.5, duration: 0.5, symbol: '♪', label: 'Eighth' });
        cursor += 1;
      } else if (remInBar >= 2 && r < 0.22) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 2, symbol: '𝅗𝅥', label: 'Half' });
        cursor += 2;
      } else {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1, symbol: '♩', label: 'Quarter' });
        cursor += 1;
      }
    } else if (level === 'rests') {
      if (beatInBar > 0 && remInBar >= 1 && r > 0.72) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1, isRest: true, symbol: '𝄽', label: 'Rest' });
        cursor += 1;
      } else if (remInBar >= 2 && r < 0.34) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1.5, symbol: '♩.', label: 'Dotted' });
        events.push({ id: `ev-${cursor + 1.5}`, beat: cursor + 1.5, duration: 0.5, symbol: '♪', label: 'Eighth' });
        cursor += 2;
      } else {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1, symbol: '♩', label: 'Quarter' });
        cursor += 1;
      }
    } else {
      // Trinity Sight-Reading rhythm mix
      if (beatInBar > 0 && remInBar >= 1 && r > 0.78) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1, isRest: true, symbol: '𝄽', label: 'Rest' });
        cursor += 1;
      } else if (remInBar >= 2 && r > 0.46) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1.5, symbol: '♩.', label: 'Dotted' });
        events.push({ id: `ev-${cursor + 1.5}`, beat: cursor + 1.5, duration: 0.5, symbol: '♪', label: 'Eighth' });
        cursor += 2;
      } else if (remInBar >= 1 && r > 0.2) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 0.5, symbol: '♪', label: 'Eighth' });
        events.push({ id: `ev-${cursor + 0.5}`, beat: cursor + 0.5, duration: 0.5, symbol: '♪', label: 'Eighth' });
        cursor += 1;
      } else if (remaining >= 1) {
        events.push({ id: `ev-${cursor}`, beat: cursor, duration: 1, symbol: '♩', label: 'Quarter' });
        cursor += 1;
      } else {
        cursor = totalBeats;
      }
    }
  }

  return events;
}

interface RhythmTapperDrillProps {
  calibration: CalibrationProfile;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
}

export const RhythmTapperDrill: React.FC<RhythmTapperDrillProps> = ({
  calibration,
  onLogPracticeTime,
}) => {
  const [level, setLevel] = useState<RhythmLevelId>('steady');
  const [beatsPerMeasure, setBeatsPerMeasure] = useState<3 | 4>(4);
  const [bpm, setBpm] = useState<number>(80);
  const [seed, setSeed] = useState<number>(1);
  const [clapMicOn, setClapMicOn] = useState(false);

  const [phase, setPhase] = useState<'idle' | 'countin' | 'playing' | 'done'>('idle');
  const [countInBeat, setCountInBeat] = useState<number>(0);
  const [playheadBeat, setPlayheadBeat] = useState<number>(-1);
  const [hitResults, setHitResults] = useState<Record<string, 'perfect' | 'good' | 'miss'>>({});
  const [lastFeedback, setLastFeedback] = useState<{
    text: string;
    tone: 'perfect' | 'good' | 'warn';
  } | null>(null);
  const [padFlash, setPadFlash] = useState(false);
  const [roundsDone, setRoundsDone] = useState(0);

  const pattern = useMemo(
    () => buildRhythmPattern(level, beatsPerMeasure, seed),
    [level, beatsPerMeasure, seed]
  );
  const totalBeats = beatsPerMeasure * 2;
  const playableEvents = useMemo(() => pattern.filter((e) => !e.isRest), [pattern]);

  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const hitResultsRef = useRef<Record<string, 'perfect' | 'good' | 'miss'>>({});
  const phaseRef = useRef<'idle' | 'countin' | 'playing' | 'done'>('idle');
  const lastClapMsRef = useRef<number>(0);

  phaseRef.current = phase;

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopLoop();
      pitchEngine.stop();
    };
  }, [stopLoop]);

  const handleTap = useCallback((silentClick = false) => {
    setPadFlash(true);
    window.setTimeout(() => setPadFlash(false), 110);
    if (!silentClick) {
      pianoSynth.playRhythmTick('snare');
    }

    if (phaseRef.current !== 'playing') return;

    const beatDurationMs = (60 / bpm) * 1000;
    const elapsedBeats = (performance.now() - startTimeRef.current) / beatDurationMs;

    // Find closest un-scored playable event within ±0.38 beats
    let bestEv: RhythmEvent | null = null;
    let bestDiffBeats = Infinity;
    for (const ev of playableEvents) {
      if (hitResultsRef.current[ev.id]) continue;
      const diff = elapsedBeats - ev.beat;
      if (Math.abs(diff) < Math.abs(bestDiffBeats)) {
        bestDiffBeats = diff;
        bestEv = ev;
      }
    }

    if (!bestEv || Math.abs(bestDiffBeats) > 0.42) {
      setLastFeedback({ text: 'Off-beat tap — watch the pulse', tone: 'warn' });
      return;
    }

    const diffMs = Math.round(bestDiffBeats * beatDurationMs);
    const absMs = Math.abs(diffMs);

    if (absMs <= 75) {
      hitResultsRef.current[bestEv.id] = 'perfect';
      setHitResults({ ...hitResultsRef.current });
      setLastFeedback({ text: `Perfect! (${diffMs >= 0 ? '+' : ''}${diffMs} ms)`, tone: 'perfect' });
    } else if (absMs <= 165) {
      hitResultsRef.current[bestEv.id] = 'good';
      setHitResults({ ...hitResultsRef.current });
      setLastFeedback({
        text: diffMs < 0 ? `Slightly Early (${diffMs} ms)` : `Slightly Late (+${diffMs} ms)`,
        tone: 'good',
      });
    } else {
      hitResultsRef.current[bestEv.id] = 'miss';
      setHitResults({ ...hitResultsRef.current });
      setLastFeedback({
        text: diffMs < 0 ? 'Too Early' : 'Too Late',
        tone: 'warn',
      });
    }
  }, [bpm, playableEvents]);

  // Optional Mic Clap Impulse Detection
  useEffect(() => {
    if (!clapMicOn) {
      pitchEngine.stop();
      return;
    }

    let cancelled = false;
    const threshold = Math.max(0.032, calibration.sensitivityThreshold * 2.2);

    void pitchEngine
      .start(
        (frame) => {
          if (cancelled) return;
          const now = performance.now();
          if (frame.rms >= threshold && now - lastClapMsRef.current > 175) {
            lastClapMsRef.current = now;
            handleTap();
          }
        },
        { thresholdRms: calibration.sensitivityThreshold }
      )
      .catch(() => {
        if (!cancelled) setClapMicOn(false);
      });

    return () => {
      cancelled = true;
      pitchEngine.stop();
    };
  }, [calibration.sensitivityThreshold, clapMicOn, handleTap]);

  // Spacebar shortcut for fast tactile tapping
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      e.preventDefault();
      handleTap();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTap]);

  // USB-MIDI keyboard tapping: any key press on Casio CTK-551 registers an instant zero-latency rhythm tap
  const midiSub = useMemo(
    () => ({
      onNoteOn: () => {
        // Silent synth click because the physical Casio keyboard already sounds the key cleanly
        handleTap(true);
      },
    }),
    [handleTap]
  );
  const { midiState } = useMidi(midiSub);

  const startRound = useCallback(() => {
    stopLoop();
    hitResultsRef.current = {};
    setHitResults({});
    setLastFeedback(null);
    setPhase('countin');
    setCountInBeat(1);
    setPlayheadBeat(-beatsPerMeasure);

    const beatMs = (60 / bpm) * 1000;
    const countOrigin = performance.now();
    let lastCountBeat = -1;
    let lastPlayBeat = -1;

    const tick = (now: number) => {
      const totalElapsedBeats = (now - countOrigin) / beatMs;

      if (totalElapsedBeats < beatsPerMeasure) {
        const cBeat = Math.floor(totalElapsedBeats);
        if (cBeat > lastCountBeat) {
          lastCountBeat = cBeat;
          setCountInBeat(cBeat + 1);
          pianoSynth.playMetronomeClick(cBeat === 0);
        }
        setPlayheadBeat(totalElapsedBeats - beatsPerMeasure);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (phaseRef.current !== 'playing') {
        phaseRef.current = 'playing';
        setPhase('playing');
        startTimeRef.current = countOrigin + beatsPerMeasure * beatMs;
      }

      const activeBeat = totalElapsedBeats - beatsPerMeasure;
      setPlayheadBeat(activeBeat);

      const whole = Math.floor(activeBeat);
      if (whole > lastPlayBeat && whole < totalBeats) {
        lastPlayBeat = whole;
        pianoSynth.playMetronomeClick(whole % beatsPerMeasure === 0);
      }

      // Mark missed beats once cursor passes +0.42 beats
      let changed = false;
      for (const ev of playableEvents) {
        if (!hitResultsRef.current[ev.id] && activeBeat > ev.beat + 0.42) {
          hitResultsRef.current[ev.id] = 'miss';
          changed = true;
        }
      }
      if (changed) {
        setHitResults({ ...hitResultsRef.current });
      }

      if (activeBeat >= totalBeats + 0.35) {
        setPhase('done');
        setRoundsDone((r) => r + 1);
        onLogPracticeTime?.((beatMs * (totalBeats + beatsPerMeasure)) / 60000);
        pianoSynth.playSuccessChime();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [beatsPerMeasure, bpm, onLogPracticeTime, playableEvents, stopLoop, totalBeats]);

  const handleListenPattern = () => {
    stopLoop();
    setPhase('idle');
    const beatMs = (60 / bpm) * 1000;
    const useMidiOut = midiState.hasOutputDevice && midiState.midiOutEnabled;
    pattern.forEach((ev) => {
      if (ev.isRest) return;
      window.setTimeout(() => {
        if (useMidiOut) {
          midiEngine.playNoteOut(ev.beat % beatsPerMeasure === 0 ? 60 : 67, 0.22, 0.78);
        } else {
          pianoSynth.playRhythmTick(ev.beat % beatsPerMeasure === 0 ? 'kick' : 'snare');
        }
      }, Math.round(ev.beat * beatMs));
    });
  };

  const perfectCount = Object.values(hitResults).filter((r) => r === 'perfect').length;
  const goodCount = Object.values(hitResults).filter((r) => r === 'good').length;
  const scorePct =
    playableEvents.length > 0
      ? Math.round(((perfectCount + goodCount * 0.7) / playableEvents.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Focused Header & Compact Controls */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-sky-600 dark:text-sky-400">
              <Drum className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hands-Off Timing &amp; Sight-Rhythm Trainer</span>
              {midiState.hasHardwareDevice && (
                <>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                    MIDI Ready · Tap any Casio key
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Interactive Rhythm Tapper
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {midiState.hasHardwareDevice
                ? 'Tap any key on your Casio CTK-551, press Spacebar, or tap the pad in time with the rhythmic bar.'
                : 'Clap, tap the pad, or press Spacebar in time with the rhythmic bar—ideal before playing new pieces or Trinity sight-reading.'}
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 shrink-0">
            <div>
              <div>Rounds</div>
              <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {roundsDone}
              </div>
            </div>
            <div className="border-l border-slate-200 dark:border-slate-800 pl-4">
              <div>Accuracy</div>
              <div className="font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {phase === 'done' ? `${scorePct}%` : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Clean Single-Row Level & Setting Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1"
            role="tablist"
            aria-label="Rhythm difficulty"
          >
            {LEVEL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={level === opt.id}
                onClick={() => {
                  stopLoop();
                  setPhase('idle');
                  setHitResults({});
                  setLevel(opt.id);
                }}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  level === opt.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-0.5 font-mono">
              {([4, 3] as const).map((ts) => (
                <button
                  key={ts}
                  type="button"
                  onClick={() => {
                    stopLoop();
                    setPhase('idle');
                    setHitResults({});
                    setBeatsPerMeasure(ts);
                  }}
                  className={`min-h-[30px] px-2.5 rounded-md font-semibold cursor-pointer ${
                    beatsPerMeasure === ts
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ts}/4
                </button>
              ))}
            </div>

            <select
              aria-label="Rhythm tempo"
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 font-mono text-xs font-semibold text-slate-900 dark:text-white outline-none cursor-pointer"
            >
              {TEMPO_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t} BPM
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setClapMicOn((v) => !v)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                clapMicOn
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
              }`}
            >
              {clapMicOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              <span>{clapMicOn ? 'Clap Mic On' : 'Clap Mic'}</span>
            </button>
          </div>
        </div>

        {/* 2-Measure Interactive Rhythm Strip */}
        <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 overflow-hidden">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-3">
            <span>Measure 1 ({beatsPerMeasure}/4)</span>
            <span>
              {phase === 'countin'
                ? `Count-In: ${countInBeat} / ${beatsPerMeasure}`
                : phase === 'playing'
                  ? 'Tap each note as the blue line hits!'
                  : phase === 'done'
                    ? `Complete · ${perfectCount} Perfect, ${goodCount} Good`
                    : 'Press Start Round to begin'}
            </span>
            <span>Measure 2</span>
          </div>

          <div className="relative h-24 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {/* Beat grid & Barline */}
            {Array.from({ length: totalBeats }, (_, b) => (
              <div
                key={b}
                style={{ left: `${(b / totalBeats) * 100}%` }}
                className={`absolute top-0 bottom-0 border-l ${
                  b === beatsPerMeasure
                    ? 'border-slate-400 dark:border-slate-600'
                    : 'border-slate-100 dark:border-slate-800/80'
                }`}
              >
                <span className="absolute bottom-1 left-1 font-mono text-[10px] text-slate-400">
                  {(b % beatsPerMeasure) + 1}
                </span>
              </div>
            ))}

            {/* Rhythmic Note Blocks */}
            {pattern.map((ev) => {
              const leftPct = (ev.beat / totalBeats) * 100;
              const widthPct = (ev.duration / totalBeats) * 100;
              const status = hitResults[ev.id];
              return (
                <div
                  key={ev.id}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className="absolute top-2 bottom-6 px-0.5 flex items-center"
                >
                  <div
                    className={`w-full h-full rounded-lg border flex flex-col items-center justify-center transition-colors ${
                      ev.isRest
                        ? 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/40 text-slate-400'
                        : status === 'perfect'
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : status === 'good'
                            ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : status === 'miss'
                              ? 'border-rose-500/70 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white'
                    }`}
                  >
                    <span className="text-lg sm:text-xl leading-none">{ev.symbol}</span>
                    <span className="text-[10px] font-medium opacity-75">{ev.label}</span>
                  </div>
                </div>
              );
            })}

            {/* Live Playhead */}
            {phase === 'playing' && playheadBeat >= 0 && playheadBeat <= totalBeats && (
              <div
                style={{ left: `${Math.min(100, (playheadBeat / totalBeats) * 100)}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.9)]"
              />
            )}
          </div>

          {/* Live Timing Feedback */}
          <div className="mt-3 min-h-[22px] flex items-center justify-between text-xs">
            <span
              className={`font-semibold ${
                lastFeedback?.tone === 'perfect'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : lastFeedback?.tone === 'good'
                    ? 'text-sky-600 dark:text-sky-400'
                    : lastFeedback?.tone === 'warn'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {lastFeedback
                ? lastFeedback.text
                : phase === 'countin'
                  ? `Get ready… ${countInBeat}`
                  : 'Listen to the pattern first, or press Start Round'}
            </span>

            {phase === 'done' && (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Round Score: {scorePct}%
              </span>
            )}
          </div>
        </div>

        {/* Clean Action Bar + Big Tactile Tap Pad */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-5 flex flex-wrap items-center gap-2">
            {phase === 'playing' || phase === 'countin' ? (
              <button
                type="button"
                onClick={() => {
                  stopLoop();
                  setPhase('idle');
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={startRound}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {phase === 'done' ? 'Retry Pattern' : 'Start Round'}
              </button>
            )}

            <button
              type="button"
              onClick={handleListenPattern}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Hear Pattern
            </button>

            <button
              type="button"
              onClick={() => {
                stopLoop();
                setPhase('idle');
                setHitResults({});
                setLastFeedback(null);
                setSeed((s) => s + 1);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          <div className="sm:col-span-7">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleTap();
              }}
              className={`w-full min-h-[64px] rounded-2xl border-2 font-display text-base font-bold transition-all select-none cursor-pointer ${
                padFlash
                  ? 'border-emerald-400 bg-emerald-500 text-white scale-[0.99]'
                  : 'border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15'
              }`}
            >
              {midiState.hasHardwareDevice
                ? 'TAP ANY CASIO KEY · SPACEBAR · PAD'
                : 'TAP HERE or PRESS SPACEBAR'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
