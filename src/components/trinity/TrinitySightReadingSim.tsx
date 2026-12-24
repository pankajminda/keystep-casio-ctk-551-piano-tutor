import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Hand, Mic, Play, RefreshCw, Usb } from 'lucide-react';
import { pianoSynth } from '../../audio/pianoSynth';
import { pitchEngine } from '../../audio/pitchEngine';
import { generateTrinitySightReading } from '../../data/trinitySyllabus';
import { useMidi } from '../../hooks/useMidi';
import { CalibrationProfile, InputSource, Lesson, TrinityGradeId } from '../../types/music';
import { midiToNoteName } from '../../utils/musicTheory';
import { CasioKeyboard, KeyboardHitBurst } from '../CasioKeyboard';
import { SheetMusicView } from '../SheetMusicView';

interface TrinitySightReadingSimProps {
  grade: TrinityGradeId;
  calibration: CalibrationProfile;
  onScoreRecorded?: (scoreOutOf10: number) => void;
  /** Compact exam callback when launched inside the 100-mark Mock Exam */
  examMode?: {
    onComplete: (scoreOutOf10: number) => void;
  };
}

type SimPhase = 'prep' | 'count-in' | 'performing' | 'graded';

export const TrinitySightReadingSim: React.FC<TrinitySightReadingSimProps> = ({
  grade,
  calibration,
  onScoreRecorded,
  examMode,
}) => {
  const [seedCounter, setSeedCounter] = useState(1);
  const [lesson, setLesson] = useState<Lesson>(() => generateTrinitySightReading(grade, 1));
  const [phase, setPhase] = useState<SimPhase>('prep');
  const [prepSecondsLeft, setPrepSecondsLeft] = useState(30);
  const [countInBeat, setCountInBeat] = useState(4);
  const [inputSource, setInputSource] = useState<InputSource>('touch');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [completedStepIds, setCompletedStepIds] = useState<Set<string>>(new Set());
  const [errorStepId, setErrorStepId] = useState<string | null>(null);
  const [matchedMidis, setMatchedMidis] = useState<number[]>([]);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [detectedMidi, setDetectedMidi] = useState<number | null>(null);
  const [hitBursts, setHitBursts] = useState<KeyboardHitBurst[]>([]);
  const [micError, setMicError] = useState<string | null>(null);
  const [finalScore, setFinalScore] = useState<{
    scoreOutOf10: number;
    noteAccuracy: number;
    steadyTiming: number;
  } | null>(null);

  const missedStepsRef = useRef<Set<string>>(new Set());
  const matchedOnStepRef = useRef<Set<number>>(new Set());
  const lastConsumedOnsetRef = useRef<number>(-1);
  const stepTimestampsRef = useRef<number[]>([]);
  const burstIdRef = useRef(0);
  const activeStepIdxRef = useRef(0);
  const phaseRef = useRef<SimPhase>('prep');
  const lessonRef = useRef<Lesson>(lesson);

  activeStepIdxRef.current = activeStepIdx;
  phaseRef.current = phase;
  lessonRef.current = lesson;

  const resetWithNewPiece = useCallback(
    (targetGrade: TrinityGradeId, nextSeed: number) => {
      pitchEngine.stop();
      const nextLesson = generateTrinitySightReading(targetGrade, nextSeed);
      setLesson(nextLesson);
      setPhase('prep');
      setPrepSecondsLeft(30);
      setCountInBeat(nextLesson.timeSignature[0]);
      setActiveStepIdx(0);
      setCompletedStepIds(new Set());
      setErrorStepId(null);
      setMatchedMidis([]);
      setDetectedMidi(null);
      setFinalScore(null);
      missedStepsRef.current.clear();
      matchedOnStepRef.current.clear();
      stepTimestampsRef.current = [];
      lastConsumedOnsetRef.current = -1;
    },
    []
  );

  useEffect(() => {
    resetWithNewPiece(grade, seedCounter + 1);
    setSeedCounter((s) => s + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grade]);

  // 30-second silent preparation countdown
  useEffect(() => {
    if (phase !== 'prep') return;
    if (prepSecondsLeft <= 0) {
      setPhase('count-in');
      return;
    }
    const id = window.setTimeout(() => {
      setPrepSecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, prepSecondsLeft]);

  // 1-bar count-in metronome before live take starts
  useEffect(() => {
    if (phase !== 'count-in') return;
    const beats = lesson.timeSignature[0];
    const beatMs = (60 / lesson.tempoBpm) * 1000;
    let current = 0;

    const tick = () => {
      current += 1;
      setCountInBeat(beats - current + 1);
      pianoSynth.playMetronomeClick(current === 1);
      if (current >= beats) {
        window.setTimeout(() => {
          setPhase('performing');
          stepTimestampsRef.current = [performance.now()];
        }, beatMs * 0.9);
      } else {
        timer = window.setTimeout(tick, beatMs);
      }
    };

    let timer = window.setTimeout(tick, 180);
    return () => window.clearTimeout(timer);
  }, [lesson.tempoBpm, lesson.timeSignature, phase]);

  const finishSightReading = useCallback(() => {
    const curLesson = lessonRef.current;
    const total = Math.max(1, curLesson.steps.length);
    const cleanCount = Math.max(0, total - missedStepsRef.current.size);
    const noteAccuracy = Math.round((cleanCount / total) * 100);

    // Estimate timing steadiness from average inter-step duration vs target tempo
    const times = stepTimestampsRef.current;
    let steadyTiming = 88;
    if (times.length >= 3) {
      const expectedBeatMs = (60 / curLesson.tempoBpm) * 1000;
      let withinPulse = 0;
      for (let i = 1; i < times.length; i++) {
        const dt = times[i] - times[i - 1];
        const expectedDur = (curLesson.steps[i - 1]?.duration ?? 1) * expectedBeatMs;
        if (dt >= expectedDur * 0.45 && dt <= expectedDur * 2.15) {
          withinPulse += 1;
        }
      }
      steadyTiming = Math.round((withinPulse / (times.length - 1)) * 100);
    }

    const combined = noteAccuracy * 0.72 + steadyTiming * 0.28;
    const scoreOutOf10 = Math.max(1, Math.min(10, Math.round(combined / 10)));

    setPhase('graded');
    setFinalScore({ scoreOutOf10, noteAccuracy, steadyTiming });
    pianoSynth.playSuccessChime();
    onScoreRecorded?.(scoreOutOf10);
    examMode?.onComplete(scoreOutOf10);
  }, [examMode, onScoreRecorded]);

  const evaluatePlayedNote = useCallback(
    (midi: number, playAudio: boolean, onsetId = -1) => {
      if (phaseRef.current !== 'performing') return;
      if (playAudio) pianoSynth.startNote(midi, 0.9);

      const curLesson = lessonRef.current;
      const step = curLesson.steps[activeStepIdxRef.current];
      if (!step) return;

      const targetMidis = step.notes.map((n) => n.midi);
      // For sight reading with 2 simultaneous notes (RH + LH bass), allow completing both notes
      if (targetMidis.includes(midi)) {
        if (onsetId !== -1) {
          if (onsetId === lastConsumedOnsetRef.current) return;
          lastConsumedOnsetRef.current = onsetId;
        }
        matchedOnStepRef.current.add(midi);
        const list = Array.from(matchedOnStepRef.current);
        setMatchedMidis(list);
        setErrorStepId(null);

        if (targetMidis.every((m) => matchedOnStepRef.current.has(m))) {
          const id = ++burstIdRef.current;
          setHitBursts((prev) => [...prev.slice(-2), { id, midis: targetMidis, label: '♪' }]);
          window.setTimeout(() => {
            setHitBursts((prev) => prev.filter((b) => b.id !== id));
          }, 600);

          stepTimestampsRef.current.push(performance.now());
          matchedOnStepRef.current.clear();
          setMatchedMidis([]);
          setCompletedStepIds((prev) => {
            const next = new Set(prev);
            next.add(step.id);
            return next;
          });

          if (activeStepIdxRef.current + 1 >= curLesson.steps.length) {
            finishSightReading();
          } else {
            const nextIdx = activeStepIdxRef.current + 1;
            setActiveStepIdx(nextIdx);
            const nextMidis = curLesson.steps[nextIdx]?.notes.map((n) => n.midi) ?? [];
            pitchEngine.setExpectedMidis(nextMidis);
          }
        }
      } else {
        missedStepsRef.current.add(step.id);
        setErrorStepId(step.id);
        setDetectedMidi(midi);
      }
    },
    [finishSightReading]
  );

  // USB-MIDI support
  const midiSub = useMemo(
    () => ({
      onNoteOn: (ev: { midi: number }) => {
        if (inputSource !== 'midi') return;
        evaluatePlayedNote(ev.midi, false);
      },
      onNoteOff: () => {},
    }),
    [evaluatePlayedNote, inputSource]
  );
  const { midiState, connectMidi } = useMidi(midiSub);

  useEffect(() => {
    if (midiState.hasHardwareDevice && inputSource === 'touch') {
      setInputSource('midi');
    }
  }, [inputSource, midiState.hasHardwareDevice]);

  // Live Mic support during performing phase
  useEffect(() => {
    if (inputSource !== 'mic' || phase !== 'performing') {
      pitchEngine.stop();
      return;
    }

    let active = true;
    setMicError(null);
    const curStep = lessonRef.current.steps[activeStepIdxRef.current];
    pitchEngine.setExpectedMidis(curStep ? curStep.notes.map((n) => n.midi) : []);

    void pitchEngine
      .start(
        (frame) => {
          if (!active || phaseRef.current !== 'performing' || frame.isMuted) return;
          setDetectedMidi(frame.midi);
          if (!frame.active) return;

          const step = lessonRef.current.steps[activeStepIdxRef.current];
          if (!step) return;
          const expected = step.notes.map((n) => n.midi);

          if (expected.length >= 2 && frame.chordMatched) {
            expected.forEach((m) => matchedOnStepRef.current.add(m));
            evaluatePlayedNote(expected[0], false, frame.onsetId);
          } else if (frame.midi !== null) {
            evaluatePlayedNote(frame.midi, false, frame.onsetId);
          }
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      )
      .catch((err) => {
        if (active) {
          setMicError(err instanceof Error ? err.message : 'Microphone unavailable.');
          setInputSource('touch');
        }
      });

    return () => {
      active = false;
      pitchEngine.stop();
    };
  }, [
    calibration.sensitivityThreshold,
    calibration.toleranceCents,
    calibration.transposeSemitones,
    evaluatePlayedNote,
    inputSource,
    phase,
  ]);

  const activeStep = lesson.steps[activeStepIdx];
  const viewRange: [number, number] = lesson.defaultHands === 'both' ? [6, 26] : [13, 25];

  return (
    <div className="space-y-4">
      {/* Top Status & Input Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-900 dark:text-white">
            {lesson.title}
          </span>
          <span aria-hidden="true">·</span>
          <span>{lesson.keySignature}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{lesson.timeSignature[0]}/{lesson.timeSignature[1]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{lesson.tempoBpm} BPM</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg bg-slate-200/80 dark:bg-slate-800 p-0.5">
            {(['touch', 'mic', 'midi'] as InputSource[]).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => {
                  setInputSource(src);
                  if (src === 'midi') void connectMidi();
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  inputSource === src
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {src === 'touch' && <Hand className="h-3.5 w-3.5" aria-hidden="true" />}
                {src === 'mic' && <Mic className="h-3.5 w-3.5" aria-hidden="true" />}
                {src === 'midi' && <Usb className="h-3.5 w-3.5" aria-hidden="true" />}
                {src === 'touch' ? 'Touch' : src === 'mic' ? 'Mic' : 'MIDI'}
              </button>
            ))}
          </div>

          {!examMode && (
            <button
              type="button"
              onClick={() => {
                const next = seedCounter + 1;
                setSeedCounter(next);
                resetWithNewPiece(grade, next);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              New Unseen Piece
            </button>
          )}
        </div>
      </div>

      {micError && <p className="text-xs text-rose-600 dark:text-rose-400">{micError}</p>}

      {/* Phase Action Strip */}
      {phase === 'prep' && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                30-Second Silent Study ·{' '}
                <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                  {prepSecondsLeft}s
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Scan the key signature, starting note, and rhythm. You can tap the keys silently to test fingerings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPhase('count-in')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            I&apos;m Ready — Start Run
          </button>
        </div>
      )}

      {phase === 'count-in' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center">
          <span className="font-display text-lg font-bold text-amber-700 dark:text-amber-300 font-mono tabular-nums">
            Count-In: {countInBeat} … Get hands ready!
          </span>
        </div>
      )}

      {phase === 'graded' && finalScore && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-display text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                Sight Reading Score: {finalScore.scoreOutOf10} / 10
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                Note Accuracy {finalScore.noteAccuracy}% · Pulse Steadiness {finalScore.steadyTiming}%
              </p>
            </div>
          </div>
          {!examMode && (
            <button
              type="button"
              onClick={() => {
                const next = seedCounter + 1;
                setSeedCounter(next);
                resetWithNewPiece(grade, next);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Try Another Sight-Reading Test
            </button>
          )}
        </div>
      )}

      {/* Unseen Sheet Music + Live Keyboard Stage */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="h-52 sm:h-60 border-b border-slate-200 dark:border-slate-800">
          <SheetMusicView
            lesson={lesson}
            activeStepIndex={phase === 'performing' ? activeStepIdx : 0}
            handFilter={lesson.defaultHands}
            completedStepIds={completedStepIds}
            errorStepId={errorStepId}
            showNoteNames={false}
            loopRange={null}
          />
        </div>

        {/* Live prompt strip (no spoilers during sight reading!) */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            {phase === 'prep'
              ? 'Silent Prep Mode — keyboard audio muted while you read'
              : phase === 'performing'
                ? `Bar ${activeStep?.measure ?? 1} · Step ${activeStepIdx + 1} of ${lesson.steps.length}`
                : 'Completed run'}
          </span>
          {errorStepId && detectedMidi && phase === 'performing' && (
            <span className="text-rose-600 dark:text-rose-400 font-medium">
              Heard {midiToNoteName(detectedMidi)} — check staff note
            </span>
          )}
        </div>

        <CasioKeyboard
          viewRange={viewRange}
          targetNotes={[]} // Genuine sight reading: no lit-up target spoilers!
          matchedMidis={matchedMidis}
          detectedMidi={detectedMidi}
          isWrongPitch={Boolean(errorStepId)}
          pressedMidis={pressedMidis}
          showNoteNames={false}
          accompanimentSplit={lesson.defaultHands === 'both'}
          hitBursts={hitBursts}
          onKeyPress={(midi) => {
            setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
            if (phase === 'performing') {
              evaluatePlayedNote(midi, true);
            }
          }}
          onKeyRelease={(midi) => {
            pianoSynth.stopNote(midi);
            setPressedMidis((prev) => prev.filter((m) => m !== midi));
          }}
        />
      </div>
    </div>
  );
};
