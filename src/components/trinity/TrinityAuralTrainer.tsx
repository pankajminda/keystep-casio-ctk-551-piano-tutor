import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, RefreshCw, Volume2, XCircle } from 'lucide-react';
import { pianoSynth } from '../../audio/pianoSynth';
import { TrinityGradeId } from '../../types/music';
import { midiToNoteName } from '../../utils/musicTheory';
import { CasioKeyboard, KeyboardHitBurst } from '../CasioKeyboard';

interface TrinityAuralTrainerProps {
  grade: TrinityGradeId;
  onScoreRecorded?: (scoreOutOf10: number) => void;
  examMode?: {
    onComplete: (scoreOutOf10: number) => void;
  };
}

interface AuralNote {
  midi: number;
  durSec: number;
  velocity?: number;
  staccato?: boolean;
}

type AuralQuestion =
  | {
      id: string;
      kind: 'choice';
      category: 'Pulse & Meter' | 'Spot the Change' | 'Dynamics & Articulation';
      prompt: string;
      playClip: () => void;
      options: string[];
      correctIndex: number;
      explanation: string;
    }
  | {
      id: string;
      kind: 'echo';
      category: 'Echo Play-Back';
      prompt: string;
      motif: number[];
      explanation: string;
    };

function playSequence(notes: AuralNote[], timers: number[]): void {
  let offsetMs = 40;
  notes.forEach((n) => {
    const id = window.setTimeout(() => {
      const soundDur = n.staccato ? Math.min(0.14, n.durSec * 0.35) : n.durSec * 0.92;
      pianoSynth.playNote(n.midi, soundDur, n.velocity ?? 0.85);
    }, offsetMs);
    timers.push(id);
    offsetMs += Math.round(n.durSec * 1000);
  });
}

function buildAuralSet(grade: TrinityGradeId, timersRef: React.MutableRefObject<number[]>): AuralQuestion[] {
  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    pianoSynth.stopAllNotes();
  };

  const isHigher = grade === 'grade-3' || grade === 'grade-4' || grade === 'grade-5';
  const meterIsThree = Math.random() < 0.5;
  const changeType: 'pitch' | 'rhythm' | 'same' = ['pitch', 'rhythm', 'same'][
    Math.floor(Math.random() * 3)
  ] as 'pitch' | 'rhythm' | 'same';
  const articulationIsStaccato = Math.random() < 0.5;
  const dynamicIsCresc = Math.random() < 0.5;

  const echoPool = isHigher
    ? [
        [60, 64, 67, 65, 64],
        [62, 65, 69, 67, 65],
        [67, 69, 71, 67, 64],
      ]
    : [
        [60, 62, 64, 62],
        [64, 65, 67, 64],
        [60, 64, 62, 60],
      ];
  const echoMotif = echoPool[Math.floor(Math.random() * echoPool.length)];

  return [
    {
      id: 'aural-meter',
      kind: 'choice',
      category: 'Pulse & Meter',
      prompt: 'Listen to the strong beat on "1". Is this phrase in 3/4 (Waltz) or 4/4 (March)?',
      playClip: () => {
        clearTimers();
        const pattern: AuralNote[] = meterIsThree
          ? [
              { midi: 60, durSec: 0.45, velocity: 1.0 },
              { midi: 64, durSec: 0.45, velocity: 0.62 },
              { midi: 67, durSec: 0.45, velocity: 0.62 },
              { midi: 65, durSec: 0.45, velocity: 1.0 },
              { midi: 64, durSec: 0.45, velocity: 0.62 },
              { midi: 62, durSec: 0.45, velocity: 0.62 },
              { midi: 60, durSec: 0.9, velocity: 0.95 },
            ]
          : [
              { midi: 60, durSec: 0.42, velocity: 1.0 },
              { midi: 62, durSec: 0.42, velocity: 0.62 },
              { midi: 64, durSec: 0.42, velocity: 0.72 },
              { midi: 65, durSec: 0.42, velocity: 0.62 },
              { midi: 67, durSec: 0.42, velocity: 1.0 },
              { midi: 65, durSec: 0.42, velocity: 0.62 },
              { midi: 64, durSec: 0.42, velocity: 0.72 },
              { midi: 62, durSec: 0.42, velocity: 0.62 },
              { midi: 60, durSec: 0.84, velocity: 0.95 },
            ];
        playSequence(pattern, timersRef.current);
      },
      options: ['3/4 Time (1-2-3 Waltz)', '4/4 Time (1-2-3-4 March)'],
      correctIndex: meterIsThree ? 0 : 1,
      explanation: meterIsThree
        ? 'The accented strong beat returned every 3 beats (ONE-two-three, ONE-two-three).'
        : 'The accented strong beat returned every 4 beats (ONE-two-three-four).',
    },
    {
      id: 'aural-change',
      kind: 'choice',
      category: 'Spot the Change',
      prompt: 'You will hear Phrase A, a brief pause, then Phrase B. What changed in Phrase B?',
      playClip: () => {
        clearTimers();
        const phraseA: AuralNote[] = [
          { midi: 60, durSec: 0.42 },
          { midi: 64, durSec: 0.42 },
          { midi: 67, durSec: 0.42 },
          { midi: 65, durSec: 0.42 },
          { midi: 64, durSec: 0.65 },
        ];
        const phraseB: AuralNote[] =
          changeType === 'pitch'
            ? [
                { midi: 60, durSec: 0.42 },
                { midi: 64, durSec: 0.42 },
                { midi: 69, durSec: 0.42 }, // changed pitch G -> A!
                { midi: 65, durSec: 0.42 },
                { midi: 64, durSec: 0.65 },
              ]
            : changeType === 'rhythm'
              ? [
                  { midi: 60, durSec: 0.42 },
                  { midi: 64, durSec: 0.21 }, // quickened rhythm!
                  { midi: 64, durSec: 0.21 },
                  { midi: 67, durSec: 0.42 },
                  { midi: 65, durSec: 0.42 },
                  { midi: 64, durSec: 0.65 },
                ]
              : phraseA;

        playSequence(phraseA, timersRef.current);
        const gapId = window.setTimeout(() => {
          playSequence(phraseB, timersRef.current);
        }, 2950);
        timersRef.current.push(gapId);
      },
      options: ['Pitch changed (a different note)', 'Rhythm changed (note speed)', 'Exact same (no change)'],
      correctIndex: changeType === 'pitch' ? 0 : changeType === 'rhythm' ? 1 : 2,
      explanation:
        changeType === 'pitch'
          ? 'The 3rd note jumped higher to A4 instead of G4.'
          : changeType === 'rhythm'
            ? 'The 2nd beat split into two quick eighth notes.'
            : 'Both phrases had identical notes and rhythm!',
    },
    {
      id: 'aural-articulation',
      kind: 'choice',
      category: 'Dynamics & Articulation',
      prompt: 'Listen closely to how the notes are detached or connected. Is this Staccato or Legato?',
      playClip: () => {
        clearTimers();
        const notes: AuralNote[] = [60, 62, 64, 65, 67, 65, 64, 62, 60].map((midi) => ({
          midi,
          durSec: 0.38,
          staccato: articulationIsStaccato,
        }));
        playSequence(notes, timersRef.current);
      },
      options: ['Staccato (short & bouncy)', 'Legato (smooth & connected)'],
      correctIndex: articulationIsStaccato ? 0 : 1,
      explanation: articulationIsStaccato
        ? 'Each key was released immediately with crisp space between notes (staccato).'
        : 'Each note flowed smoothly right into the next note (legato).',
    },
    {
      id: 'aural-dynamics',
      kind: 'choice',
      category: 'Dynamics & Articulation',
      prompt: 'Listen to the volume across the phrase. Did it get louder (Crescendo) or softer (Diminuendo)?',
      playClip: () => {
        clearTimers();
        const vels = dynamicIsCresc
          ? [0.28, 0.4, 0.54, 0.7, 0.86, 1.0]
          : [1.0, 0.84, 0.66, 0.5, 0.36, 0.24];
        const midis = [60, 62, 64, 65, 67, 72];
        playSequence(
          midis.map((midi, i) => ({ midi, durSec: 0.44, velocity: vels[i] })),
          timersRef.current
        );
      },
      options: ['Crescendo (gradually louder)', 'Diminuendo (gradually softer)'],
      correctIndex: dynamicIsCresc ? 0 : 1,
      explanation: dynamicIsCresc
        ? 'The volume steadily rose from soft piano (p) to bright forte (f).'
        : 'The volume faded gently down from loud forte (f) to soft piano (p).',
    },
    {
      id: 'aural-echo',
      kind: 'echo',
      category: 'Echo Play-Back',
      prompt: `Listen to the ${echoMotif.length}-note melody starting on ${midiToNoteName(echoMotif[0])}, then play it back on the keys!`,
      motif: echoMotif,
      explanation: `The melody was ${echoMotif.map((m) => midiToNoteName(m)).join(' – ')}.`,
    },
  ];
}

export const TrinityAuralTrainer: React.FC<TrinityAuralTrainerProps> = ({
  grade,
  onScoreRecorded,
  examMode,
}) => {
  const timersRef = useRef<number[]>([]);
  const [questions, setQuestions] = useState<AuralQuestion[]>(() => buildAuralSet(grade, timersRef));
  const [qIdx, setQIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [echoEntered, setEchoEntered] = useState<number[]>([]);
  const [echoResult, setEchoResult] = useState<'pending' | 'correct' | 'wrong'>('pending');
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [hitBursts, setHitBursts] = useState<KeyboardHitBurst[]>([]);
  const [points, setPoints] = useState(0); // 2 pts per question = 10 total
  const [finished, setFinished] = useState(false);
  const burstIdRef = useRef(0);

  const stopAudio = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    pianoSynth.stopAllNotes();
  }, []);

  useEffect(() => {
    stopAudio();
    setQuestions(buildAuralSet(grade, timersRef));
    setQIdx(0);
    setSelectedChoice(null);
    setEchoEntered([]);
    setEchoResult('pending');
    setPoints(0);
    setFinished(false);
    return stopAudio;
  }, [grade, stopAudio]);

  const activeQ = questions[qIdx];

  const playCurrentPrompt = useCallback(() => {
    if (!activeQ) return;
    stopAudio();
    if (activeQ.kind === 'choice') {
      activeQ.playClip();
    } else {
      playSequence(
        activeQ.motif.map((midi) => ({ midi, durSec: 0.48, velocity: 0.88 })),
        timersRef.current
      );
    }
  }, [activeQ, stopAudio]);

  const handleSelectChoice = (idx: number) => {
    if (!activeQ || activeQ.kind !== 'choice' || selectedChoice !== null) return;
    setSelectedChoice(idx);
    if (idx === activeQ.correctIndex) {
      setPoints((p) => p + 2);
      pianoSynth.playNote(72, 0.35, 0.7);
    }
  };

  const handleEchoKey = (midi: number) => {
    pianoSynth.startNote(midi, 0.88);
    if (!activeQ || activeQ.kind !== 'echo' || echoResult !== 'pending') return;

    const next = [...echoEntered, midi];
    setEchoEntered(next);

    if (next.length >= activeQ.motif.length) {
      const exact = activeQ.motif.every((m, i) => next[i] === m);
      setEchoResult(exact ? 'correct' : 'wrong');
      if (exact) {
        setPoints((p) => p + 2);
        const id = ++burstIdRef.current;
        setHitBursts([{ id, midis: activeQ.motif, label: 'Great Ears!' }]);
        window.setTimeout(() => setHitBursts([]), 700);
        pianoSynth.playSuccessChime();
      }
    }
  };

  const handleNext = () => {
    stopAudio();
    if (qIdx + 1 >= questions.length) {
      setFinished(true);
      onScoreRecorded?.(points);
      examMode?.onComplete(points);
    } else {
      setQIdx((i) => i + 1);
      setSelectedChoice(null);
      setEchoEntered([]);
      setEchoResult('pending');
    }
  };

  const handleRestart = () => {
    stopAudio();
    setQuestions(buildAuralSet(grade, timersRef));
    setQIdx(0);
    setSelectedChoice(null);
    setEchoEntered([]);
    setEchoResult('pending');
    setPoints(0);
    setFinished(false);
  };

  const isAnswered =
    activeQ?.kind === 'choice' ? selectedChoice !== null : echoResult !== 'pending';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900 dark:text-white">
            Aural Ear-Training Test
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Part {Math.min(qIdx + 1, questions.length)} / {questions.length}
          </span>
        </div>
        <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
          Score: {points} / 10
        </span>
      </div>

      {finished ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              Aural Test Score: {points} / 10
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {points >= 8
                ? 'Sharp ears! Distinction-level listening skills.'
                : points >= 6
                  ? 'Solid listening! Keep practicing pulse & melody echo.'
                  : 'Good warm-up—replay another set to sharpen your ear.'}
            </p>
          </div>
          {!examMode && (
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              New Aural Test
            </button>
          )}
        </div>
      ) : activeQ ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
                  {activeQ.category} · 2 marks
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {activeQ.prompt}
                </h3>
              </div>

              <button
                type="button"
                onClick={playCurrentPrompt}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                Play Audio Clip
              </button>
            </div>

            {activeQ.kind === 'choice' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeQ.options.map((opt, idx) => {
                  const isPicked = selectedChoice === idx;
                  const isRight = idx === activeQ.correctIndex;
                  let style =
                    'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-sky-400 text-slate-800 dark:text-slate-200';
                  if (selectedChoice !== null) {
                    if (isRight) {
                      style =
                        'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                    } else if (isPicked) {
                      style = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                    } else {
                      style =
                        'border-slate-200 dark:border-slate-800 opacity-60 text-slate-500 dark:text-slate-400';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedChoice !== null}
                      onClick={() => handleSelectChoice(idx)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
                    >
                      <span>{opt}</span>
                      {selectedChoice !== null && isRight && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
                      )}
                      {selectedChoice !== null && isPicked && !isRight && (
                        <XCircle className="h-4 w-4 text-rose-500 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    Played ({echoEntered.length}/{activeQ.motif.length}):{' '}
                    {echoEntered.length > 0
                      ? echoEntered.map((m) => midiToNoteName(m)).join(' – ')
                      : 'Tap the keys below after listening'}
                  </span>
                  {echoEntered.length > 0 && echoResult === 'pending' && (
                    <button
                      type="button"
                      onClick={() => setEchoEntered([])}
                      className="text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Clear notes
                    </button>
                  )}
                </div>

                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                  <CasioKeyboard
                    viewRange={[14, 24]}
                    targetNotes={
                      echoEntered.length === 0
                        ? [{ midi: activeQ.motif[0], hand: 'right', finger: 1 }]
                        : []
                    }
                    matchedMidis={echoResult === 'correct' ? activeQ.motif : []}
                    detectedMidi={null}
                    isWrongPitch={echoResult === 'wrong'}
                    pressedMidis={pressedMidis}
                    showNoteNames
                    hitBursts={hitBursts}
                    onKeyPress={(midi) => {
                      setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
                      handleEchoKey(midi);
                    }}
                    onKeyRelease={(midi) => {
                      pianoSynth.stopNote(midi);
                      setPressedMidis((prev) => prev.filter((m) => m !== midi));
                    }}
                  />
                </div>
              </div>
            )}

            {isAnswered && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {activeQ.explanation}
                </p>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {qIdx + 1 >= questions.length ? 'Finish Aural Test' : 'Next Question'}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
