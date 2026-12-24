import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Mic, RefreshCw, Usb, Volume2, Hand } from 'lucide-react';
import { pianoSynth } from '../../audio/pianoSynth';
import { pitchEngine } from '../../audio/pitchEngine';
import { TRINITY_CHORD_DECKS, TrinityChordCard } from '../../data/trinitySyllabus';
import { useMidi } from '../../hooks/useMidi';
import { CalibrationProfile, InputSource, NoteSpec, TrinityGradeId } from '../../types/music';
import { midiToNoteName } from '../../utils/musicTheory';
import { CasioKeyboard, KeyboardHitBurst } from '../CasioKeyboard';

interface TrinityChordFlashDrillProps {
  grade: TrinityGradeId;
  calibration: CalibrationProfile;
  onScoreRecorded?: (percent: number) => void;
  /** Compact mode used inside 100-mark Mock Exam (5 prompts, returns score out of 7) */
  examMode?: {
    totalCards: number;
    onComplete: (correctCount: number, totalCards: number) => void;
  };
}

function buildDeckQueue(cards: TrinityChordCard[], count: number): TrinityChordCard[] {
  const queue: TrinityChordCard[] = [];
  let prevId = '';
  for (let i = 0; i < count; i++) {
    const pool = cards.filter((c) => c.id !== prevId);
    const chosen = (pool.length > 0 ? pool : cards)[Math.floor(Math.random() * (pool.length || cards.length))];
    queue.push(chosen);
    prevId = chosen.id;
  }
  return queue;
}

export const TrinityChordFlashDrill: React.FC<TrinityChordFlashDrillProps> = ({
  grade,
  calibration,
  onScoreRecorded,
  examMode,
}) => {
  const deck = TRINITY_CHORD_DECKS[grade];
  const totalCards = examMode?.totalCards ?? 8;

  const [queue, setQueue] = useState<TrinityChordCard[]>(() => buildDeckQueue(deck, totalCards));
  const [cardIndex, setCardIndex] = useState(0);
  const [inputSource, setInputSource] = useState<InputSource>('touch');
  const [showKeyHints, setShowKeyHints] = useState(!examMode);
  const [matchedMidis, setMatchedMidis] = useState<number[]>([]);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [detectedMidi, setDetectedMidi] = useState<number | null>(null);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [hitBursts, setHitBursts] = useState<KeyboardHitBurst[]>([]);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [hadMissOnCard, setHadMissOnCard] = useState(false);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const burstIdRef = useRef(0);
  const advancingRef = useRef(false);
  const matchedSetRef = useRef<Set<number>>(new Set());
  const micSeenAtRef = useRef<Map<number, number>>(new Map());
  const cardRef = useRef<TrinityChordCard | null>(null);
  const hadMissRef = useRef(false);

  const activeCard = queue[cardIndex] ?? null;
  cardRef.current = activeCard;
  hadMissRef.current = hadMissOnCard;

  // Reset when grade changes
  useEffect(() => {
    const fresh = buildDeckQueue(TRINITY_CHORD_DECKS[grade], totalCards);
    setQueue(fresh);
    setCardIndex(0);
    setMatchedMidis([]);
    matchedSetRef.current.clear();
    micSeenAtRef.current.clear();
    setFirstTryCorrect(0);
    setHadMissOnCard(false);
    setStreak(0);
    setFinished(false);
    advancingRef.current = false;
  }, [grade, totalCards]);

  const completeCurrentCard = useCallback(() => {
    if (advancingRef.current || !cardRef.current) return;
    advancingRef.current = true;
    const card = cardRef.current;

    const wasClean = !hadMissRef.current;
    const nextCorrect = firstTryCorrect + (wasClean ? 1 : 0);
    setFirstTryCorrect(nextCorrect);
    setStreak((s) => (wasClean ? s + 1 : 1));

    const id = ++burstIdRef.current;
    setHitBursts((prev) => [...prev.slice(-2), { id, midis: card.midis, label: `${card.symbol} ★` }]);
    window.setTimeout(() => {
      setHitBursts((prev) => prev.filter((b) => b.id !== id));
    }, 700);

    pianoSynth.playChord(card.midis, 0.75, 0.85);
    pitchEngine.muteFor(500);

    window.setTimeout(() => {
      matchedSetRef.current.clear();
      micSeenAtRef.current.clear();
      setMatchedMidis([]);
      setWrongFlash(false);
      setHadMissOnCard(false);
      advancingRef.current = false;

      if (cardIndex + 1 >= totalCards) {
        setFinished(true);
        pianoSynth.playSuccessChime();
        const pct = Math.round((nextCorrect / totalCards) * 100);
        onScoreRecorded?.(pct);
        examMode?.onComplete(nextCorrect, totalCards);
      } else {
        setCardIndex((i) => i + 1);
      }
    }, 520);
  }, [cardIndex, examMode, firstTryCorrect, onScoreRecorded, totalCards]);

  const registerNoteInput = useCallback(
    (midi: number, playAudio: boolean) => {
      if (finished || advancingRef.current || !cardRef.current) return;
      if (playAudio) {
        pianoSynth.startNote(midi, 0.9);
      }
      const expected = cardRef.current.midis;
      const expectedPitchClasses = expected.map((m) => m % 12);
      const hitPitchClass = midi % 12;

      if (expected.includes(midi)) {
        matchedSetRef.current.add(midi);
        const list = Array.from(matchedSetRef.current);
        setMatchedMidis(list);
        setWrongFlash(false);
        if (expected.every((m) => matchedSetRef.current.has(m))) {
          completeCurrentCard();
        }
      } else if (expectedPitchClasses.includes(hitPitchClass)) {
        // Allow octave-equivalent note in LH accompaniment zone
        const matchingExpected = expected.find((m) => m % 12 === hitPitchClass);
        if (matchingExpected !== undefined) {
          matchedSetRef.current.add(matchingExpected);
          const list = Array.from(matchedSetRef.current);
          setMatchedMidis(list);
          setWrongFlash(false);
          if (expected.every((m) => matchedSetRef.current.has(m))) {
            completeCurrentCard();
          }
        }
      } else {
        setHadMissOnCard(true);
        setStreak(0);
        setWrongFlash(true);
        setDetectedMidi(midi);
        window.setTimeout(() => setWrongFlash(false), 360);
      }
    },
    [completeCurrentCard, finished]
  );

  // USB-MIDI subscription
  const midiSub = useMemo(
    () => ({
      onNoteOn: (ev: { midi: number }) => {
        if (inputSource !== 'midi') return;
        registerNoteInput(ev.midi, false);
      },
      onNoteOff: () => {},
    }),
    [inputSource, registerNoteInput]
  );
  const { midiState, connectMidi } = useMidi(midiSub);

  // Auto-select MIDI if hardware connected
  useEffect(() => {
    if (midiState.hasHardwareDevice && inputSource === 'touch') {
      setInputSource('midi');
    }
  }, [midiState.hasHardwareDevice, inputSource]);

  // Live microphone listener for chord detection
  useEffect(() => {
    if (inputSource !== 'mic' || finished || !activeCard) {
      pitchEngine.stop();
      return;
    }

    let active = true;
    setMicError(null);
    pitchEngine.setExpectedMidis(activeCard.midis);

    void pitchEngine
      .start(
        (frame) => {
          if (!active || advancingRef.current || !cardRef.current) return;
          if (frame.isMuted) return;
          setDetectedMidi(frame.midi);

          if (!frame.active) {
            if (frame.sustainedSilence) {
              micSeenAtRef.current.clear();
            }
            return;
          }

          const now = performance.now();
          frame.chordMatchedMidis.forEach((m) => micSeenAtRef.current.set(m, now));
          for (const [m, t] of micSeenAtRef.current.entries()) {
            if (now - t > 260) micSeenAtRef.current.delete(m);
          }

          const expected = cardRef.current.midis;
          const matchedNow = expected.filter((m) => micSeenAtRef.current.has(m));
          setMatchedMidis(matchedNow);

          if (frame.chordMatched || matchedNow.length === expected.length) {
            completeCurrentCard();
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
    activeCard,
    calibration.sensitivityThreshold,
    calibration.toleranceCents,
    calibration.transposeSemitones,
    completeCurrentCard,
    finished,
    inputSource,
  ]);

  const handleRestart = () => {
    setQueue(buildDeckQueue(deck, totalCards));
    setCardIndex(0);
    setMatchedMidis([]);
    matchedSetRef.current.clear();
    micSeenAtRef.current.clear();
    setFirstTryCorrect(0);
    setHadMissOnCard(false);
    setStreak(0);
    setFinished(false);
    advancingRef.current = false;
  };

  const targetNotes: NoteSpec[] = useMemo(() => {
    if (!activeCard || !showKeyHints) return [];
    return activeCard.midis.map((midi, i) => ({
      midi,
      hand: 'left',
      finger: activeCard.fingers[i] ?? 1,
    }));
  }, [activeCard, showKeyHints]);

  const accuracyPct = Math.round((firstTryCorrect / Math.max(1, totalCards)) * 100);

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-900 dark:text-white">
            Chord Knowledge Flash Drill
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Card {Math.min(cardIndex + 1, totalCards)} / {totalCards}
          </span>
          {streak >= 2 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                {streak} streak
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Input selector */}
          <div className="inline-flex items-center rounded-lg bg-slate-200/80 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setInputSource('touch')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                inputSource === 'touch'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Hand className="h-3.5 w-3.5" aria-hidden="true" />
              Touch
            </button>
            <button
              type="button"
              onClick={() => setInputSource('mic')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                inputSource === 'mic'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              Mic
            </button>
            <button
              type="button"
              onClick={() => {
                setInputSource('midi');
                void connectMidi();
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                inputSource === 'midi'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Usb className="h-3.5 w-3.5" aria-hidden="true" />
              MIDI
            </button>
          </div>

          {!examMode && (
            <button
              type="button"
              onClick={() => setShowKeyHints((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              {showKeyHints ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Hide Hints (Exam)
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Show Key Hints
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {micError && (
        <p className="text-xs text-rose-600 dark:text-rose-400">{micError}</p>
      )}

      {finished ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Chord Drill Complete
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {firstTryCorrect} / {totalCards} clean first-try chords ({accuracyPct}%)
            </p>
          </div>
          {!examMode && (
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Practice Another Round
            </button>
          )}
        </div>
      ) : activeCard ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {/* Prompt Card */}
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Play in Left-Hand Accompaniment Zone · {activeCard.voicingLabel}
              </div>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {activeCard.symbol}
                </span>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {activeCard.name}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {showKeyHints
                  ? `Target keys: ${activeCard.hint}`
                  : `Hold all ${activeCard.midis.length} chord keys together (${matchedMidis.length}/${activeCard.midis.length} locked)`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {!examMode && (
                <button
                  type="button"
                  onClick={() => pianoSynth.playChord(activeCard.midis, 0.9, 0.85)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                  Hear Chord
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setHadMissOnCard(true);
                  setStreak(0);
                  setShowKeyHints(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap cursor-pointer"
              >
                Need Hint
              </button>
            </div>
          </div>

          {/* Note-level lock status strip */}
          <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              {activeCard.midis.map((m, idx) => {
                const locked = matchedMidis.includes(m);
                return (
                  <span
                    key={m}
                    className={`font-mono tabular-nums font-semibold ${
                      locked
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {locked ? '✓ ' : ''}
                    {showKeyHints || locked ? midiToNoteName(m) : `Note ${idx + 1}`}
                  </span>
                );
              })}
            </div>
            <span
              className={`font-medium ${
                wrongFlash
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {wrongFlash && detectedMidi
                ? `Heard ${midiToNoteName(detectedMidi)} — check chord tones`
                : `Input: ${inputSource.toUpperCase()}`}
            </span>
          </div>

          {/* Focused Left-Hand Accompaniment Keyboard (G2 to F4 = white units 4..18) */}
          <CasioKeyboard
            viewRange={[4, 18]}
            targetNotes={targetNotes}
            matchedMidis={matchedMidis}
            detectedMidi={detectedMidi}
            isWrongPitch={wrongFlash}
            pressedMidis={pressedMidis}
            showNoteNames={showKeyHints}
            accompanimentSplit
            hitBursts={hitBursts}
            onKeyPress={(midi) => {
              setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
              registerNoteInput(midi, true);
            }}
            onKeyRelease={(midi) => {
              pianoSynth.stopNote(midi);
              setPressedMidis((prev) => prev.filter((m) => m !== midi));
            }}
          />
        </div>
      ) : null}
    </div>
  );
};
