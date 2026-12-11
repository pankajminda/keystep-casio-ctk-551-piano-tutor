import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Eye,
  HelpCircle,
  Keyboard,
  Mic,
  MicOff,
  Music2,
  Piano,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { pitchEngine } from '../audio/pitchEngine';
import {
  BASS_PRIMER_NOTES,
  ESSENTIAL_SYMBOLS,
  findPrimerNoteInfo,
  FLASHCARD_DECKS,
  FlashcardDeckId,
  KEY_SIGNATURES_GUIDE,
  RHYTHM_VALUES,
  RhythmValueCard,
  StaffClef,
  StaffNoteInfo,
  TREBLE_PRIMER_NOTES,
} from '../data/sheetMusicPrimer';
import { CalibrationProfile, DetectedPitchFrame } from '../types/music';
import {
  getAccidental,
  getWhiteUnitRange,
  midiToDiatonicStep,
  midiToNoteLetter,
  midiToNoteName,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';

type TrainerTab = 'explorer' | 'rhythm' | 'flashcards';
type ExplorerClefView = 'treble' | 'bass' | 'grand';
type ExplorerFilter = 'all' | 'line' | 'space' | 'landmark';
type QuizInputMode = 'mic' | 'keys' | 'letters';

interface FlashcardItem {
  midi: number;
  clef: StaffClef;
  preferFlat?: boolean;
}

interface FlashcardStats {
  bestStreak: number;
  totalCorrect: number;
}

const FLASHCARD_STATS_KEY = 'keystep_sheet_flashcards_v1';

function loadFlashcardStats(): FlashcardStats {
  try {
    const raw = localStorage.getItem(FLASHCARD_STATS_KEY);
    if (!raw) return { bestStreak: 0, totalCorrect: 0 };
    const parsed = JSON.parse(raw) as Partial<FlashcardStats>;
    return {
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
      totalCorrect: typeof parsed.totalCorrect === 'number' ? parsed.totalCorrect : 0,
    };
  } catch {
    return { bestStreak: 0, totalCorrect: 0 };
  }
}

function saveFlashcardStats(stats: FlashcardStats): void {
  try {
    localStorage.setItem(FLASHCARD_STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore quota errors
  }
}

// Staff Y-coordinate helpers matching standard 5-line engraving geometry
const LINE_GAP = 14;
const HALF_GAP = LINE_GAP / 2;

function getStaffY(midi: number, clef: StaffClef, topLineY: number, preferFlat = false): number {
  const step = midiToDiatonicStep(midi, preferFlat);
  if (clef === 'treble') {
    // Top line F5 = step 38, bottom line E4 = step 30
    return topLineY + (38 - step) * HALF_GAP;
  }
  // Top line A3 = step 26, bottom line G2 = step 18
  return topLineY + (26 - step) * HALF_GAP;
}

function getStaffLedgerYs(
  midi: number,
  clef: StaffClef,
  topLineY: number,
  preferFlat = false
): number[] {
  const step = midiToDiatonicStep(midi, preferFlat);
  const ys: number[] = [];
  if (clef === 'treble') {
    for (let s = 28; s >= step; s -= 2) ys.push(topLineY + (38 - s) * HALF_GAP);
    for (let s = 40; s <= step; s += 2) ys.push(topLineY + (38 - s) * HALF_GAP);
  } else {
    for (let s = 28; s <= step; s += 2) ys.push(topLineY + (26 - s) * HALF_GAP);
    for (let s = 16; s >= step; s -= 2) ys.push(topLineY + (26 - s) * HALF_GAP);
  }
  return ys;
}

const RhythmGlyphSvg: React.FC<{ id: RhythmValueCard['id'] }> = ({ id }) => {
  return (
    <svg
      viewBox="0 0 92 54"
      className="h-12 w-20 shrink-0 text-slate-900 dark:text-slate-100"
      aria-hidden="true"
    >
      {/* Subtle 3-line reference context */}
      <line x1="6" y1="22" x2="86" y2="22" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
      <line x1="6" y1="32" x2="86" y2="32" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />
      <line x1="6" y1="42" x2="86" y2="42" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />

      {id === 'whole' && (
        <g>
          <ellipse cx="46" cy="32" rx="9" ry="6.2" fill="none" stroke="currentColor" strokeWidth="2.4" />
          <ellipse cx="46" cy="32" rx="4.2" ry="5" fill="none" stroke="currentColor" strokeWidth="1.2" transform="rotate(-18 46 32)" />
        </g>
      )}

      {id === 'dottedHalf' && (
        <g>
          <ellipse cx="40" cy="35" rx="7.5" ry="5.4" fill="none" stroke="currentColor" strokeWidth="2.2" transform="rotate(-16 40 35)" />
          <line x1="47" y1="34" x2="47" y2="9" stroke="currentColor" strokeWidth="2" />
          <circle cx="56" cy="34" r="2.7" fill="currentColor" />
        </g>
      )}

      {id === 'half' && (
        <g>
          <ellipse cx="44" cy="35" rx="7.5" ry="5.4" fill="none" stroke="currentColor" strokeWidth="2.2" transform="rotate(-16 44 35)" />
          <line x1="51" y1="34" x2="51" y2="9" stroke="currentColor" strokeWidth="2" />
        </g>
      )}

      {id === 'quarter' && (
        <g>
          <ellipse cx="44" cy="35" rx="7.5" ry="5.4" fill="currentColor" transform="rotate(-16 44 35)" />
          <line x1="51" y1="34" x2="51" y2="9" stroke="currentColor" strokeWidth="2" />
        </g>
      )}

      {id === 'eighth' && (
        <g>
          <ellipse cx="30" cy="36" rx="6.8" ry="4.9" fill="currentColor" transform="rotate(-16 30 36)" />
          <line x1="36.2" y1="35" x2="36.2" y2="11" stroke="currentColor" strokeWidth="2" />
          <ellipse cx="56" cy="36" rx="6.8" ry="4.9" fill="currentColor" transform="rotate(-16 56 36)" />
          <line x1="62.2" y1="35" x2="62.2" y2="11" stroke="currentColor" strokeWidth="2" />
          <line x1="35.3" y1="11" x2="63.1" y2="11" stroke="currentColor" strokeWidth="4.2" />
        </g>
      )}
    </svg>
  );
};

interface SheetMusicTrainerProps {
  calibration: CalibrationProfile;
  onOpenCalibration: () => void;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
}

export const SheetMusicTrainer: React.FC<SheetMusicTrainerProps> = ({
  calibration,
  onOpenCalibration,
  onLogPracticeTime,
}) => {
  const [activeTab, setActiveTab] = useState<TrainerTab>('explorer');

  // --- Tab 1: Interactive Staff Explorer state ---
  const [clefView, setClefView] = useState<ExplorerClefView>('treble');
  const [explorerFilter, setExplorerFilter] = useState<ExplorerFilter>('all');
  const [selectedNote, setSelectedNote] = useState<{ midi: number; clef: StaffClef }>({
    midi: 67, // G4 landmark default
    clef: 'treble',
  });
  const [explorerMicOn, setExplorerMicOn] = useState(false);
  const [explorerMicError, setExplorerMicError] = useState<string | null>(null);
  const [explorerDetectedMidi, setExplorerDetectedMidi] = useState<number | null>(null);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);

  // --- Tab 2: Rhythm & Symbols state ---
  const [playingRhythmId, setPlayingRhythmId] = useState<string | null>(null);
  const [activeBeatPulse, setActiveBeatPulse] = useState<number | null>(null);
  const [activeMeterDemo, setActiveMeterDemo] = useState<'4/4' | '3/4' | null>(null);
  const rhythmTimersRef = useRef<number[]>([]);

  // --- Tab 3: Note Flashcard Trainer state ---
  const [deckId, setDeckId] = useState<FlashcardDeckId>('treble5');
  const [includeAccidentals, setIncludeAccidentals] = useState(false);
  const [quizInputMode, setQuizInputMode] = useState<QuizInputMode>('keys');
  const [endlessMode, setEndlessMode] = useState(false);
  const [showLandmarkHint, setShowLandmarkHint] = useState(false);
  const [showQuizKeyLabels, setShowQuizKeyLabels] = useState(false);

  const [quizStats, setQuizStats] = useState<FlashcardStats>(() => loadFlashcardStats());
  const [customReviewPool, setCustomReviewPool] = useState<FlashcardItem[] | null>(null);
  const [currentCard, setCurrentCard] = useState<FlashcardItem>({ midi: 64, clef: 'treble' });
  const [cardStartedAt, setCardStartedAt] = useState<number>(() => Date.now());
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundCorrect, setRoundCorrect] = useState(0);
  const [roundAttempts, setRoundAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [responseTimesMs, setResponseTimesMs] = useState<number[]>([]);
  const [missedCards, setMissedCards] = useState<FlashcardItem[]>([]);
  const [roundComplete, setRoundComplete] = useState(false);
  const [hadMissOnCurrentCard, setHadMissOnCurrentCard] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<{
    kind: 'idle' | 'correct' | 'wrong';
    message: string;
    detail?: string;
  }>({
    kind: 'idle',
    message: 'Identify the note shown on the staff',
  });

  // Mic state for Flashcard quiz
  const [quizMicActive, setQuizMicActive] = useState(false);
  const [quizMicError, setQuizMicError] = useState<string | null>(null);
  const [quizLiveFrame, setQuizLiveFrame] = useState<DetectedPitchFrame | null>(null);

  const quizAdvanceTimerRef = useRef<number | null>(null);
  const quizReleasedRef = useRef<boolean>(true);
  const quizLastEvalRef = useRef<number>(0);
  const quizSessionStartRef = useRef<number>(Date.now());
  const ROUND_LENGTH = 10;

  // Clear rhythm demo timers helper
  const stopRhythmDemo = useCallback(() => {
    rhythmTimersRef.current.forEach((id) => window.clearTimeout(id));
    rhythmTimersRef.current = [];
    setPlayingRhythmId(null);
    setActiveMeterDemo(null);
    setActiveBeatPulse(null);
  }, []);

  useEffect(() => {
    return () => {
      stopRhythmDemo();
      if (quizAdvanceTimerRef.current) window.clearTimeout(quizAdvanceTimerRef.current);
      pitchEngine.stop();
    };
  }, [stopRhythmDemo]);

  // Stop mic when switching away from whichever tab owns it
  useEffect(() => {
    if (activeTab !== 'explorer' && explorerMicOn) {
      setExplorerMicOn(false);
      setExplorerDetectedMidi(null);
    }
    if (activeTab !== 'rhythm') {
      stopRhythmDemo();
    }
  }, [activeTab, explorerMicOn, stopRhythmDemo]);

  // --- Explorer Mic Listener ---
  useEffect(() => {
    if (activeTab !== 'explorer' || !explorerMicOn) {
      if (activeTab === 'explorer') {
        pitchEngine.stop();
      }
      return;
    }

    let cancelled = false;
    setExplorerMicError(null);

    void pitchEngine
      .start(
        (frame) => {
          if (cancelled) return;
          if (!frame.active || frame.midi === null) {
            setExplorerDetectedMidi(null);
            return;
          }
          setExplorerDetectedMidi(frame.midi);
          // Map played note onto treble or bass primer range cleanly
          const targetClef: StaffClef =
            clefView === 'treble'
              ? 'treble'
              : clefView === 'bass'
                ? 'bass'
                : frame.midi >= 60
                  ? 'treble'
                  : 'bass';
          if (frame.isOnset) {
            setSelectedNote({ midi: frame.midi, clef: targetClef });
          }
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      )
      .catch((err) => {
        if (cancelled) return;
        setExplorerMicOn(false);
        setExplorerMicError(
          err instanceof Error ? err.message : 'Could not open microphone.'
        );
      });

    return () => {
      cancelled = true;
      pitchEngine.stop();
    };
  }, [
    activeTab,
    explorerMicOn,
    clefView,
    calibration.sensitivityThreshold,
    calibration.toleranceCents,
    calibration.transposeSemitones,
  ]);

  // Explorer visible notes & active note metadata
  const selectedInfo: StaffNoteInfo = useMemo(() => {
    return (
      findPrimerNoteInfo(selectedNote.midi, selectedNote.clef) ?? {
        midi: selectedNote.midi,
        clef: selectedNote.clef,
        positionLabel: 'Extended staff position',
        slotKind: 'ledger',
        keyboardHint: `${midiToNoteName(selectedNote.midi)} on your Casio CTK-551`,
        beginnerTip: 'Count alphabetically up or down from Middle C (C4), Treble G4, or Bass F3.',
      }
    );
  }, [selectedNote]);

  const explorerKeyboardRange = useMemo<[number, number]>(() => {
    if (clefView === 'treble') return getWhiteUnitRange(60, 79);
    if (clefView === 'bass') return getWhiteUnitRange(43, 60);
    return getWhiteUnitRange(43, 79);
  }, [clefView]);

  const handleExplorerSelectNote = (midi: number, clef: StaffClef) => {
    setSelectedNote({ midi, clef });
    pianoSynth.playNote(midi, 0.72, 0.82);
  };

  const handleExplorerKeyPress = (midi: number) => {
    setPressedMidis([midi]);
    const targetClef: StaffClef =
      clefView === 'treble'
        ? 'treble'
        : clefView === 'bass'
          ? 'bass'
          : midi >= 60
            ? 'treble'
            : 'bass';
    handleExplorerSelectNote(midi, targetClef);
  };

  // --- Tab 2: Playable Rhythm & Meter Demos ---
  const playRhythmCardDemo = (card: RhythmValueCard) => {
    stopRhythmDemo();
    setPlayingRhythmId(card.id);
    const beatMs = 620; // ~97 BPM comfortable beginner count

    // 4 metronome beats
    for (let b = 0; b < 4; b++) {
      const t = window.setTimeout(() => {
        pianoSynth.playMetronomeClick(b === 0);
        setActiveBeatPulse(b + 1);
      }, b * beatMs);
      rhythmTimersRef.current.push(t);
    }

    // Scheduled notes in the bar
    card.demoNotes.forEach((n) => {
      const t = window.setTimeout(() => {
        pianoSynth.playNote(n.midi, (n.durationBeats * beatMs) / 1000, 0.8);
      }, n.beat * beatMs);
      rhythmTimersRef.current.push(t);
    });

    const endT = window.setTimeout(() => {
      setPlayingRhythmId(null);
      setActiveBeatPulse(null);
    }, 4 * beatMs + 180);
    rhythmTimersRef.current.push(endT);
  };

  const playMeterDemo = (meter: '4/4' | '3/4') => {
    stopRhythmDemo();
    setActiveMeterDemo(meter);
    const beats = meter === '4/4' ? 4 : 3;
    const beatMs = 560;
    const totalBars = 2;
    const patternMidis = meter === '4/4' ? [60, 64, 67, 64] : [60, 64, 67];

    for (let bar = 0; bar < totalBars; bar++) {
      for (let b = 0; b < beats; b++) {
        const idx = bar * beats + b;
        const t = window.setTimeout(() => {
          pianoSynth.playMetronomeClick(b === 0);
          pianoSynth.playNote(patternMidis[b], 0.42, b === 0 ? 0.85 : 0.65);
          setActiveBeatPulse(b + 1);
        }, idx * beatMs);
        rhythmTimersRef.current.push(t);
      }
    }

    const endT = window.setTimeout(() => {
      setActiveMeterDemo(null);
      setActiveBeatPulse(null);
    }, totalBars * beats * beatMs + 160);
    rhythmTimersRef.current.push(endT);
  };

  const playSymbolDemo = (midis: number[]) => {
    stopRhythmDemo();
    midis.forEach((m, i) => {
      const t = window.setTimeout(() => {
        pianoSynth.playNote(m, 0.65, 0.8);
      }, i * 520);
      rhythmTimersRef.current.push(t);
    });
  };

  const playScalePreview = (midis: number[]) => {
    stopRhythmDemo();
    midis.forEach((m, i) => {
      const t = window.setTimeout(() => {
        pianoSynth.playNote(m, 0.45, 0.78);
      }, i * 260);
      rhythmTimersRef.current.push(t);
    });
  };

  // --- Tab 3: Note Flashcards Pool & Logic ---
  const activeDeck = useMemo(
    () => FLASHCARD_DECKS.find((d) => d.id === deckId) ?? FLASHCARD_DECKS[0],
    [deckId]
  );

  const activePool = useMemo<FlashcardItem[]>(() => {
    if (customReviewPool && customReviewPool.length > 0) return customReviewPool;
    return includeAccidentals
      ? [...activeDeck.notes, ...activeDeck.accidentals]
      : activeDeck.notes;
  }, [activeDeck, includeAccidentals, customReviewPool]);

  const pickNextCard = useCallback(
    (pool: FlashcardItem[], prev?: FlashcardItem): FlashcardItem => {
      if (pool.length === 0) return { midi: 60, clef: 'treble' };
      if (pool.length === 1) return pool[0];
      const candidates = pool.filter(
        (c) => !(prev && c.midi === prev.midi && c.clef === prev.clef)
      );
      const list = candidates.length > 0 ? candidates : pool;
      return list[Math.floor(Math.random() * list.length)];
    },
    []
  );

  const startFreshRound = useCallback(
    (overridePool?: FlashcardItem[] | null) => {
      if (quizAdvanceTimerRef.current) {
        window.clearTimeout(quizAdvanceTimerRef.current);
        quizAdvanceTimerRef.current = null;
      }
      const nextReview = overridePool === undefined ? null : overridePool;
      setCustomReviewPool(nextReview);
      const effectivePool =
        nextReview && nextReview.length > 0
          ? nextReview
          : includeAccidentals
            ? [...activeDeck.notes, ...activeDeck.accidentals]
            : activeDeck.notes;
      const first = pickNextCard(effectivePool);
      setCurrentCard(first);
      setCardStartedAt(Date.now());
      setRoundIndex(0);
      setRoundCorrect(0);
      setRoundAttempts(0);
      setStreak(0);
      setResponseTimesMs([]);
      setMissedCards([]);
      setRoundComplete(false);
      setHadMissOnCurrentCard(false);
      quizReleasedRef.current = true;
      quizSessionStartRef.current = Date.now();
      setQuizFeedback({
        kind: 'idle',
        message:
          quizInputMode === 'mic'
            ? 'Play this note on your Casio CTK-551'
            : quizInputMode === 'keys'
              ? 'Tap the matching key on the keyboard below'
              : 'Tap the note letter name below',
      });
    },
    [activeDeck, includeAccidentals, pickNextCard, quizInputMode]
  );

  // Reset card cleanly when deck or accidentals toggle changes
  useEffect(() => {
    startFreshRound(null);
  }, [deckId, includeAccidentals]); // eslint-disable-line react-hooks/exhaustive-deps

  const quizKeyboardRange = useMemo<[number, number]>(() => {
    const midis = activePool.map((c) => c.midi);
    const minM = Math.min(...midis, currentCard.midi);
    const maxM = Math.max(...midis, currentCard.midi);
    return getWhiteUnitRange(minM, maxM);
  }, [activePool, currentCard.midi]);

  const currentCardInfo = useMemo(
    () => findPrimerNoteInfo(currentCard.midi, currentCard.clef),
    [currentCard]
  );

  const quizStateRef = useRef({
    currentCard,
    cardStartedAt,
    roundIndex,
    roundComplete,
    hadMissOnCurrentCard,
    endlessMode,
    activePool,
    streak,
    quizStats,
  });
  quizStateRef.current = {
    currentCard,
    cardStartedAt,
    roundIndex,
    roundComplete,
    hadMissOnCurrentCard,
    endlessMode,
    activePool,
    streak,
    quizStats,
  };

  const evaluateFlashcardAnswer = useCallback(
    (answered: { midi?: number; letter?: string }) => {
      const state = quizStateRef.current;
      if (state.roundComplete || quizAdvanceTimerRef.current) return;

      const target = state.currentCard;
      const targetName = midiToNoteName(target.midi, target.preferFlat);
      const targetLetter = midiToNoteLetter(target.midi, target.preferFlat);
      const info = findPrimerNoteInfo(target.midi, target.clef);

      let isMatch = false;
      if (typeof answered.midi === 'number') {
        isMatch = answered.midi === target.midi;
      } else if (answered.letter) {
        // Match exact letter (or enharmonic equivalent e.g. C# === Db)
        const targetAlt = midiToNoteLetter(target.midi, !target.preferFlat);
        isMatch = answered.letter === targetLetter || answered.letter === targetAlt;
      }

      setRoundAttempts((n) => n + 1);

      if (isMatch) {
        const elapsedMs = Math.max(150, Date.now() - state.cardStartedAt);
        setResponseTimesMs((prev) => [...prev, elapsedMs]);
        if (!state.hadMissOnCurrentCard) {
          setRoundCorrect((c) => c + 1);
        }

        const nextStreak = state.streak + 1;
        setStreak(nextStreak);
        const updatedStats: FlashcardStats = {
          bestStreak: Math.max(state.quizStats.bestStreak, nextStreak),
          totalCorrect: state.quizStats.totalCorrect + 1,
        };
        setQuizStats(updatedStats);
        saveFlashcardStats(updatedStats);

        // Play confirmation tone only when not using mic (avoid feedback loop into mic)
        if (quizInputMode !== 'mic') {
          pianoSynth.playNote(target.midi, 0.55, 0.78);
        }

        setQuizFeedback({
          kind: 'correct',
          message: `Correct — ${targetName} (${info?.positionLabel ?? 'on staff'})`,
          detail: info?.mnemonicPhrase
            ? `${info.mnemonicPhrase}`
            : info?.keyboardHint,
        });

        quizReleasedRef.current = false;
        quizAdvanceTimerRef.current = window.setTimeout(() => {
          quizAdvanceTimerRef.current = null;
          const nextIdx = state.roundIndex + 1;
          if (!state.endlessMode && nextIdx >= ROUND_LENGTH) {
            setRoundComplete(true);
            if (onLogPracticeTime) {
              const mins = (Date.now() - quizSessionStartRef.current) / 60000;
              if (mins >= 0.15) onLogPracticeTime(mins);
            }
          } else {
            const nxt = pickNextCard(state.activePool, target);
            setCurrentCard(nxt);
            setRoundIndex(nextIdx);
            setCardStartedAt(Date.now());
            setHadMissOnCurrentCard(false);
            setQuizFeedback({
              kind: 'idle',
              message:
                quizInputMode === 'mic'
                  ? 'Play the next note on your Casio CTK-551'
                  : 'Identify the next note',
            });
          }
        }, 560);
      } else {
        setStreak(0);
        setHadMissOnCurrentCard(true);
        setMissedCards((prev) => {
          if (prev.some((c) => c.midi === target.midi && c.clef === target.clef)) return prev;
          return [...prev, target];
        });

        let hintMsg = '';
        if (typeof answered.midi === 'number') {
          const playedName = midiToNoteName(answered.midi, target.preferFlat);
          const diff = target.midi - answered.midi;
          if (Math.abs(diff) === 12) {
            hintMsg = `Right letter (${playedName}), wrong octave — move 1 octave ${diff > 0 ? 'higher (right)' : 'lower (left)'}`;
          } else {
            hintMsg = `Played ${playedName} — target is ${diff > 0 ? 'higher (to the right)' : 'lower (to the left)'}`;
          }
        } else if (answered.letter) {
          hintMsg = `Not ${answered.letter} — look at ${info?.positionLabel ?? 'its staff position'}`;
        }

        setQuizFeedback({
          kind: 'wrong',
          message: hintMsg,
          detail: info?.mnemonicPhrase
            ? `Hint: ${info.mnemonicPhrase} · ${info.positionLabel}`
            : info?.beginnerTip,
        });
      }
    },
    [onLogPracticeTime, pickNextCard, quizInputMode]
  );

  // Flashcard Mic Listener
  useEffect(() => {
    if (activeTab !== 'flashcards' || quizInputMode !== 'mic' || roundComplete) {
      if (activeTab === 'flashcards') {
        pitchEngine.stop();
        setQuizMicActive(false);
        setQuizLiveFrame(null);
      }
      return;
    }

    let cancelled = false;
    setQuizMicError(null);

    void pitchEngine
      .start(
        (frame) => {
          if (cancelled) return;
          setQuizLiveFrame(frame);
          if (!frame.active || frame.midi === null) {
            quizReleasedRef.current = true;
            return;
          }

          const now = performance.now();
          if (!quizReleasedRef.current && !frame.isOnset) return;
          if (now - quizLastEvalRef.current < 320) return;

          quizLastEvalRef.current = now;
          quizReleasedRef.current = false;
          evaluateFlashcardAnswer({ midi: frame.midi });
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      )
      .then(() => {
        if (!cancelled) setQuizMicActive(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setQuizMicActive(false);
        setQuizMicError(
          err instanceof Error
            ? err.message
            : 'Microphone unavailable — switch to Piano Keys or Letter Buttons.'
        );
      });

    return () => {
      cancelled = true;
      pitchEngine.stop();
    };
  }, [
    activeTab,
    quizInputMode,
    roundComplete,
    calibration.sensitivityThreshold,
    calibration.toleranceCents,
    calibration.transposeSemitones,
    evaluateFlashcardAnswer,
  ]);

  // Keep pitchEngine expected MIDI updated for clean single-note accuracy
  useEffect(() => {
    if (activeTab === 'flashcards' && quizInputMode === 'mic') {
      pitchEngine.setExpectedMidis([currentCard.midi]);
    }
  }, [activeTab, quizInputMode, currentCard.midi]);

  // Desktop letter shortcut (A-G) when in Letter Buttons quiz mode
  useEffect(() => {
    if (activeTab !== 'flashcards' || quizInputMode !== 'letters' || roundComplete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toUpperCase();
      if (['A', 'B', 'C', 'D', 'E', 'F', 'G'].includes(k)) {
        evaluateFlashcardAnswer({ letter: k });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, quizInputMode, roundComplete, evaluateFlashcardAnswer]);

  const avgSpeedSec = useMemo(() => {
    if (responseTimesMs.length === 0) return null;
    const sum = responseTimesMs.reduce((a, b) => a + b, 0);
    return (sum / responseTimesMs.length / 1000).toFixed(1);
  }, [responseTimesMs]);

  const roundAccuracyPct = useMemo(() => {
    const denom = Math.max(1, endlessMode ? roundAttempts : Math.max(roundIndex, roundComplete ? ROUND_LENGTH : 1));
    if (endlessMode) {
      return Math.round((roundCorrect / Math.max(1, roundAttempts)) * 100);
    }
    return Math.round((roundCorrect / denom) * 100);
  }, [endlessMode, roundAttempts, roundCorrect, roundIndex, roundComplete]);

  // Helper to render mnemonic with active word highlighted
  const renderMnemonic = (info: StaffNoteInfo) => {
    if (!info.mnemonicPhrase) return null;
    const words = info.mnemonicPhrase.split(' ');
    return (
      <div className="flex flex-wrap items-baseline gap-1.5 text-sm">
        {words.map((word, idx) => {
          const isCurrent = idx === info.mnemonicWordIndex;
          return (
            <span
              key={`${word}-${idx}`}
              className={
                isCurrent
                  ? 'font-bold text-sky-600 dark:text-sky-400 underline decoration-2 underline-offset-4'
                  : 'text-slate-500 dark:text-slate-400'
              }
            >
              {word}
            </span>
          );
        })}
      </div>
    );
  };

  // --- SVG Render: Interactive Staff Explorer ---
  const renderExplorerStaff = () => {
    const isGrand = clefView === 'grand';
    const notesToRender: StaffNoteInfo[] =
      clefView === 'treble'
        ? TREBLE_PRIMER_NOTES
        : clefView === 'bass'
          ? BASS_PRIMER_NOTES
          : [
              // Grand staff shows Bass G2..B3, shared Middle C4, then Treble D4..G5
              ...BASS_PRIMER_NOTES.filter((n) => n.midi < 60),
              TREBLE_PRIMER_NOTES[0], // Middle C bridge
              ...TREBLE_PRIMER_NOTES.filter((n) => n.midi > 60),
            ];

    const startX = 94;
    const stepX = isGrand ? 36 : 56;
    const svgWidth = Math.max(660, startX + notesToRender.length * stepX + 44);
    const trebleTopY = 50;
    const bassTopY = isGrand ? 174 : 50;
    const svgHeight = isGrand ? 286 : 168;

    const showTrebleLines = clefView === 'treble' || isGrand;
    const showBassLines = clefView === 'bass' || isGrand;

    return (
      <div className="w-full overflow-x-auto studio-scroll">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full min-w-[600px] h-auto select-none"
          role="img"
          aria-label="Interactive musical staff explorer — click any note to hear and inspect it"
        >
          {/* Brace for Grand Staff */}
          {isGrand && (
            <path
              d={`M 22 ${trebleTopY} C 10 ${trebleTopY + 26}, 10 ${(trebleTopY + bassTopY + 56) / 2 - 12}, 18 ${(trebleTopY + bassTopY + 56) / 2} C 10 ${(trebleTopY + bassTopY + 56) / 2 + 12}, 10 ${bassTopY + 30}, 22 ${bassTopY + 56}`}
              fill="none"
              className="stroke-slate-500 dark:stroke-slate-400"
              strokeWidth="2.5"
            />
          )}

          {/* Left barline */}
          <line
            x1="28"
            y1={showTrebleLines ? trebleTopY : bassTopY}
            x2="28"
            y2={(showBassLines ? bassTopY : trebleTopY) + 4 * LINE_GAP}
            className="stroke-slate-400 dark:stroke-slate-500"
            strokeWidth="2"
          />

          {/* Treble 5 lines */}
          {showTrebleLines && (
            <g>
              {[0, 1, 2, 3, 4].map((i) => {
                const y = trebleTopY + i * LINE_GAP;
                const isGLine = i === 3;
                return (
                  <line
                    key={`t-${i}`}
                    x1="28"
                    y1={y}
                    x2={svgWidth - 18}
                    y2={y}
                    className={
                      explorerFilter === 'landmark' && isGLine
                        ? 'stroke-sky-500/70'
                        : 'stroke-slate-300 dark:stroke-slate-700'
                    }
                    strokeWidth={explorerFilter === 'landmark' && isGLine ? '2' : '1.3'}
                  />
                );
              })}
              <text
                x="38"
                y={trebleTopY + 48}
                fontSize="66"
                fontFamily="serif"
                className="fill-slate-800 dark:fill-slate-200 pointer-events-none"
              >
                𝄞
              </text>
            </g>
          )}

          {/* Bass 5 lines */}
          {showBassLines && (
            <g>
              {[0, 1, 2, 3, 4].map((i) => {
                const y = bassTopY + i * LINE_GAP;
                const isFLine = i === 1;
                return (
                  <line
                    key={`b-${i}`}
                    x1="28"
                    y1={y}
                    x2={svgWidth - 18}
                    y2={y}
                    className={
                      explorerFilter === 'landmark' && isFLine
                        ? 'stroke-amber-500/70'
                        : 'stroke-slate-300 dark:stroke-slate-700'
                    }
                    strokeWidth={explorerFilter === 'landmark' && isFLine ? '2' : '1.3'}
                  />
                );
              })}
              <text
                x="38"
                y={bassTopY + 46}
                fontSize="52"
                fontFamily="serif"
                className="fill-slate-800 dark:fill-slate-200 pointer-events-none"
              >
                𝄢
              </text>
            </g>
          )}

          {/* Clickable Notes */}
          {notesToRender.map((note, idx) => {
            const x = startX + idx * stepX;
            const topY = note.clef === 'treble' ? trebleTopY : bassTopY;
            const y = getStaffY(note.midi, note.clef, topY, note.preferFlat);
            const ledgers = getStaffLedgerYs(note.midi, note.clef, topY, note.preferFlat);
            const isSelected =
              selectedNote.midi === note.midi &&
              (isGrand || selectedNote.clef === note.clef);
            const isDimmed =
              (explorerFilter === 'line' && note.slotKind !== 'line') ||
              (explorerFilter === 'space' && note.slotKind !== 'space') ||
              (explorerFilter === 'landmark' && !note.isLandmark);

            const isTreble = note.clef === 'treble';
            const fillClass = isSelected
              ? isTreble
                ? 'fill-sky-500'
                : 'fill-amber-500'
              : note.isLandmark && explorerFilter === 'landmark'
                ? isTreble
                  ? 'fill-sky-600 dark:fill-sky-400'
                  : 'fill-amber-600 dark:fill-amber-400'
                : 'fill-slate-800 dark:fill-slate-200';

            const stemUp =
              note.clef === 'treble'
                ? midiToDiatonicStep(note.midi) < 34
                : midiToDiatonicStep(note.midi) < 22;

            return (
              <g
                key={`${note.clef}-${note.midi}`}
                onClick={() => handleExplorerSelectNote(note.midi, note.clef)}
                className="cursor-pointer group"
                opacity={isDimmed && !isSelected ? 0.22 : 1}
              >
                {/* Invisible generous touch target */}
                <circle cx={x} cy={y} r="18" fill="transparent" />

                {/* Selected soft halo */}
                {isSelected && (
                  <circle
                    cx={x}
                    cy={y}
                    r="15"
                    className={isTreble ? 'fill-sky-500/18' : 'fill-amber-500/20'}
                  />
                )}

                {/* Ledger lines */}
                {ledgers.map((ly) => (
                  <line
                    key={ly}
                    x1={x - 13}
                    y1={ly}
                    x2={x + 13}
                    y2={ly}
                    className={
                      isSelected
                        ? isTreble
                          ? 'stroke-sky-500'
                          : 'stroke-amber-500'
                        : 'stroke-slate-500 dark:stroke-slate-400'
                    }
                    strokeWidth="1.6"
                  />
                ))}

                {/* Note stem */}
                <line
                  x1={stemUp ? x + 6.5 : x - 6.5}
                  y1={y}
                  x2={stemUp ? x + 6.5 : x - 6.5}
                  y2={stemUp ? y - 34 : y + 34}
                  className={
                    isSelected
                      ? isTreble
                        ? 'stroke-sky-500'
                        : 'stroke-amber-500'
                      : 'stroke-slate-700 dark:stroke-slate-300'
                  }
                  strokeWidth="1.8"
                />

                {/* Notehead */}
                <ellipse
                  cx={x}
                  cy={y}
                  rx="7.5"
                  ry="5.6"
                  transform={`rotate(-18 ${x} ${y})`}
                  className={`${fillClass} transition-colors`}
                />

                {/* Note name caption below or above */}
                <text
                  x={x}
                  y={note.clef === 'treble' ? trebleTopY + 88 : bassTopY + 84}
                  textAnchor="middle"
                  className={`font-mono text-[11px] font-semibold ${
                    isSelected
                      ? isTreble
                        ? 'fill-sky-600 dark:fill-sky-400'
                        : 'fill-amber-600 dark:fill-amber-400'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {midiToNoteLetter(note.midi)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  // --- SVG Render: Single-Note Flashcard Staff ---
  const renderFlashcardStaff = () => {
    const topY = 58;
    const svgW = 360;
    const svgH = 180;
    const noteX = 212;
    const noteY = getStaffY(currentCard.midi, currentCard.clef, topY, currentCard.preferFlat);
    const ledgers = getStaffLedgerYs(
      currentCard.midi,
      currentCard.clef,
      topY,
      currentCard.preferFlat
    );
    const acc = getAccidental(currentCard.midi, currentCard.preferFlat);
    const stemUp =
      currentCard.clef === 'treble'
        ? midiToDiatonicStep(currentCard.midi, currentCard.preferFlat) < 34
        : midiToDiatonicStep(currentCard.midi, currentCard.preferFlat) < 22;

    const noteColorClass =
      quizFeedback.kind === 'correct'
        ? 'fill-emerald-500 stroke-emerald-500'
        : quizFeedback.kind === 'wrong'
          ? 'fill-rose-500 stroke-rose-500'
          : 'fill-slate-900 dark:fill-white stroke-slate-900 dark:stroke-white';

    // Optional faint Landmark anchor ghosts (Middle C4, Treble G4 / C5, Bass F3 / C3)
    const landmarks =
      currentCard.clef === 'treble'
        ? [
            { midi: 60, label: 'C4' },
            { midi: 67, label: 'G4' },
            { midi: 72, label: 'C5' },
          ]
        : [
            { midi: 48, label: 'C3' },
            { midi: 53, label: 'F3' },
            { midi: 60, label: 'C4' },
          ];

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full max-w-[380px] h-auto select-none mx-auto"
        role="img"
        aria-label={`Identify the note on the ${currentCard.clef} staff`}
      >
        {/* 5 Staff lines */}
        {[0, 1, 2, 3, 4].map((i) => {
          const y = topY + i * LINE_GAP;
          return (
            <line
              key={i}
              x1="30"
              y1={y}
              x2={svgW - 26}
              y2={y}
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeWidth="1.5"
            />
          );
        })}

        {/* Left & right barlines */}
        <line
          x1="30"
          y1={topY}
          x2="30"
          y2={topY + 4 * LINE_GAP}
          className="stroke-slate-400 dark:stroke-slate-500"
          strokeWidth="2"
        />
        <line
          x1={svgW - 26}
          y1={topY}
          x2={svgW - 26}
          y2={topY + 4 * LINE_GAP}
          className="stroke-slate-400 dark:stroke-slate-500"
          strokeWidth="2"
        />

        {/* Clef symbol */}
        {currentCard.clef === 'treble' ? (
          <text
            x="42"
            y={topY + 49}
            fontSize="68"
            fontFamily="serif"
            className="fill-slate-800 dark:fill-slate-100"
          >
            𝄞
          </text>
        ) : (
          <text
            x="44"
            y={topY + 47}
            fontSize="54"
            fontFamily="serif"
            className="fill-slate-800 dark:fill-slate-100"
          >
            𝄢
          </text>
        )}

        {/* Optional Landmark Reference Ghosts */}
        {showLandmarkHint &&
          landmarks.map((lm) => {
            const ly = getStaffY(lm.midi, currentCard.clef, topY);
            const lmLedgers = getStaffLedgerYs(lm.midi, currentCard.clef, topY);
            return (
              <g key={lm.label} opacity="0.55">
                {lmLedgers.map((lgy) => (
                  <line
                    key={lgy}
                    x1="126"
                    y1={lgy}
                    x2="148"
                    y2={lgy}
                    className="stroke-sky-500"
                    strokeWidth="1.2"
                  />
                ))}
                <ellipse
                  cx="137"
                  cy={ly}
                  rx="6"
                  ry="4.4"
                  className="fill-none stroke-sky-500"
                  strokeWidth="1.4"
                  strokeDasharray="2 2"
                />
                <text
                  x="114"
                  y={ly + 3.5}
                  textAnchor="end"
                  className="font-mono text-[10px] font-semibold fill-sky-600 dark:fill-sky-400"
                >
                  {lm.label}
                </text>
              </g>
            );
          })}

        {/* Ledger lines for target note */}
        {ledgers.map((ly) => (
          <line
            key={ly}
            x1={noteX - 17}
            y1={ly}
            x2={noteX + 17}
            y2={ly}
            className={
              quizFeedback.kind === 'correct'
                ? 'stroke-emerald-500'
                : quizFeedback.kind === 'wrong'
                  ? 'stroke-rose-500'
                  : 'stroke-slate-500 dark:stroke-slate-400'
            }
            strokeWidth="1.8"
          />
        ))}

        {/* Accidental symbol if sharp/flat */}
        {acc && (
          <text
            x={noteX - 22}
            y={noteY + 6}
            fontSize="24"
            className={
              quizFeedback.kind === 'correct'
                ? 'fill-emerald-500'
                : quizFeedback.kind === 'wrong'
                  ? 'fill-rose-500'
                  : 'fill-slate-900 dark:fill-white'
            }
          >
            {acc === 'sharp' ? '♯' : '♭'}
          </text>
        )}

        {/* Target Note stem */}
        <line
          x1={stemUp ? noteX + 8.5 : noteX - 8.5}
          y1={noteY}
          x2={stemUp ? noteX + 8.5 : noteX - 8.5}
          y2={stemUp ? noteY - 40 : noteY + 40}
          className={noteColorClass}
          strokeWidth="2.2"
        />

        {/* Target Notehead */}
        <ellipse
          cx={noteX}
          cy={noteY}
          rx="9.5"
          ry="7"
          transform={`rotate(-18 ${noteX} ${noteY})`}
          className={noteColorClass}
        />
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + 3-Tab Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sheet Music Primer &amp; Note Trainer
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Learn how notes, clefs, and rhythms map directly onto your 61-key Casio CTK-551—then drill
            instant note recognition with your microphone, on-screen keys, or letter flashcards.
          </p>
        </div>

        <div
          className="inline-flex items-center rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 shrink-0 self-start lg:self-auto"
          role="tablist"
          aria-label="Sheet music learning sections"
        >
          {(
            [
              { id: 'explorer', label: '01. Staff Explorer', icon: BookOpen },
              { id: 'rhythm', label: '02. Rhythm & Symbols', icon: Music2 },
              { id: 'flashcards', label: '03. Note Flashcards', icon: Sparkles },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 px-3 sm:px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: INTERACTIVE STAFF EXPLORER                                 */}
      {/* ================================================================= */}
      {activeTab === 'explorer' && (
        <div className="space-y-6">
          {/* Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Clef Selector */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1">
              {(
                [
                  { id: 'treble', label: 'Treble (RH)' },
                  { id: 'bass', label: 'Bass (LH)' },
                  { id: 'grand', label: 'Grand Staff' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setClefView(c.id);
                    if (c.id === 'treble' && selectedNote.clef !== 'treble') {
                      setSelectedNote({ midi: 67, clef: 'treble' });
                    } else if (c.id === 'bass' && selectedNote.clef !== 'bass') {
                      setSelectedNote({ midi: 53, clef: 'bass' });
                    }
                  }}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    clefView === c.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Highlight Lens Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1"
                role="group"
                aria-label="Highlight staff notes"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'line', label: 'Lines' },
                    { id: 'space', label: 'Spaces' },
                    { id: 'landmark', label: 'Landmarks' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setExplorerFilter(f.id)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      explorerFilter === f.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Optional Live Casio Mic Listener */}
              <button
                type="button"
                onClick={() => setExplorerMicOn((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  explorerMicOn
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {explorerMicOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                {explorerMicOn ? 'Listening to Casio' : 'Play on Casio Mic'}
              </button>
            </div>
          </div>

          {explorerMicError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {explorerMicError}
            </div>
          )}

          {/* Two-Zone Educational Sandbox: Interactive Staff (Left) + Note Inspector (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {clefView === 'treble'
                    ? 'Treble Clef (Right Hand)'
                    : clefView === 'bass'
                      ? 'Bass Clef (Left Hand)'
                      : 'Grand Staff — Middle C Bridge'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Tap any notehead or press a key below
                </span>
              </div>

              <div className="py-4">{renderExplorerStaff()}</div>

              {/* Clean unboxed mnemonic summary row */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {clefView !== 'bass' && (
                  <span>
                    <strong className="text-slate-900 dark:text-slate-200">Treble Lines:</strong> E·G·B·D·F
                    {' · '}
                    <strong className="text-slate-900 dark:text-slate-200">Spaces:</strong> F·A·C·E
                  </span>
                )}
                {clefView !== 'treble' && (
                  <span>
                    <strong className="text-slate-900 dark:text-slate-200">Bass Lines:</strong> G·B·D·F·A
                    {' · '}
                    <strong className="text-slate-900 dark:text-slate-200">Spaces:</strong> A·C·E·G
                  </span>
                )}
              </div>
            </div>

            {/* Right Zone: Live Note Inspector */}
            <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {selectedInfo.clef === 'treble' ? 'Treble Clef · Right Hand' : 'Bass Clef · Left Hand'}
                      {selectedInfo.isLandmark ? ' · Landmark Anchor' : ''}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2.5">
                      <span className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                        {midiToNoteName(selectedInfo.midi, selectedInfo.preferFlat)}
                      </span>
                      <span className="text-sm font-medium text-sky-600 dark:text-sky-400">
                        {selectedInfo.positionLabel}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => pianoSynth.playNote(selectedInfo.midi, 0.8, 0.84)}
                    aria-label={`Hear ${midiToNoteName(selectedInfo.midi)}`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>

                {selectedInfo.mnemonicPhrase && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Memory Aid ({selectedInfo.slotKind === 'line' ? 'Lines bottom → top' : 'Spaces bottom → top'})
                    </div>
                    {renderMnemonic(selectedInfo)}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    On your Casio CTK-551
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {selectedInfo.keyboardHint}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Reading Tip
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {selectedInfo.beginnerTip}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeckId(clefView === 'bass' ? 'bassFull' : clefView === 'grand' ? 'grand' : 'trebleFull');
                  setActiveTab('flashcards');
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                Quiz Me on These Notes
              </button>
            </div>
          </div>

          {/* Synced Live Casio CTK-551 Keyboard Strip */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                <strong className="text-slate-900 dark:text-slate-200">Interactive CTK-551 Map</strong> · Tap any key to locate it on the staff above
              </span>
              <span className="font-mono tabular-nums">
                Selected: {midiToNoteName(selectedInfo.midi)}
                {explorerDetectedMidi !== null ? ` · Mic heard: ${midiToNoteName(explorerDetectedMidi)}` : ''}
              </span>
            </div>
            <div className="h-32 sm:h-36">
              <CasioKeyboard
                viewRange={explorerKeyboardRange}
                targetNotes={[
                  {
                    midi: selectedInfo.midi,
                    hand: selectedInfo.clef === 'treble' ? 'right' : 'left',
                    finger: 1,
                  },
                ]}
                matchedMidis={[]}
                detectedMidi={explorerDetectedMidi}
                isWrongPitch={false}
                pressedMidis={pressedMidis}
                showNoteNames={true}
                onKeyPress={handleExplorerKeyPress}
                onKeyRelease={() => setPressedMidis([])}
              />
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: RHYTHM, SYMBOLS & KEY SIGNATURES                           */}
      {/* ================================================================= */}
      {activeTab === 'rhythm' && (
        <div className="space-y-8">
          {/* Section 1: Playable Note Values */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Note Durations &amp; Counting
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tap <strong>Hear 4 Beats</strong> on any note to hear how long it lasts against a steady metronome.
                </p>
              </div>
              {activeBeatPulse !== null && (
                <div className="font-mono text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                  Beat {activeBeatPulse}
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              {RHYTHM_VALUES.map((card) => {
                const isPlaying = playingRhythmId === card.id;
                return (
                  <div
                    key={card.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <RhythmGlyphSvg id={card.id} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            {card.name}
                          </h3>
                          <span className="font-mono text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                            {card.beatsLabel}
                          </span>
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            · Count: {card.countExample}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                          {card.description}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        isPlaying ? stopRhythmDemo() : playRhythmCardDemo(card)
                      }
                      className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isPlaying
                          ? 'border-sky-500 bg-sky-600 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {isPlaying ? 'Playing…' : 'Hear 4 Beats'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: Accidentals & Time Signatures */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Accidentals */}
            <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Accidentals (Black Keys &amp; Naturals)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  These three symbols sit right in front of a notehead to shift pitch by one half-step.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {ESSENTIAL_SYMBOLS.map((sym) => (
                  <div
                    key={sym.id}
                    className="py-3.5 first:pt-1 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 font-serif text-2xl font-bold text-slate-900 dark:text-white"
                        aria-hidden="true"
                      >
                        {sym.glyph}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {sym.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {sym.meaning}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => playSymbolDemo(sym.demoMidis)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                      {sym.demoLabel}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Time Signatures */}
            <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Time Signatures
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    The top number tells you how many beats fit inside each measure between barlines.
                  </p>
                </div>

                <div className="space-y-3">
                  {(
                    [
                      {
                        meter: '4/4' as const,
                        title: '4/4 Common Time',
                        desc: 'Count 1 – 2 – 3 – 4 (strong beat on 1). Used in most pop, classical, and beginner songs.',
                      },
                      {
                        meter: '3/4' as const,
                        title: '3/4 Waltz Time',
                        desc: 'Count 1 – 2 – 3 (ONE–two–three). Used in waltzes like Happy Birthday and Minuet in G.',
                      },
                    ] as const
                  ).map((m) => {
                    const isPlaying = activeMeterDemo === m.meter;
                    const beats = m.meter === '4/4' ? [1, 2, 3, 4] : [1, 2, 3];
                    return (
                      <div
                        key={m.meter}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xl font-bold leading-none text-sky-600 dark:text-sky-400 tabular-nums">
                              {m.meter}
                            </span>
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {m.title}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              isPlaying ? stopRhythmDemo() : playMeterDemo(m.meter)
                            }
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                              isPlaying
                                ? 'border-sky-500 bg-sky-600 text-white'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" />
                            {isPlaying ? 'Stop' : 'Feel Beat'}
                          </button>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {m.desc}
                        </p>

                        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                          {beats.map((b) => {
                            const lit = isPlaying && activeBeatPulse === b;
                            return (
                              <span
                                key={b}
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-md font-bold transition-colors ${
                                  lit
                                    ? 'bg-sky-600 text-white'
                                    : b === 1
                                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                                      : 'bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {b}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Section 3: Beginner Key Signatures */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Key Signatures You’ll See in KeyStep
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                A sharp or flat right beside the clef applies automatically to every note of that letter in the entire song.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {KEY_SIGNATURES_GUIDE.map((ks) => (
                <div
                  key={ks.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {ks.name}
                      </h3>
                      <span className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                        {ks.accidentalSummary}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {ks.rule}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => playScalePreview(ks.scaleMidis)}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                    Hear {ks.name} Scale
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: LIVE NOTE-READING FLASHCARD TRAINER                        */}
      {/* ================================================================= */}
      {activeTab === 'flashcards' && (
        <div className="space-y-5">
          {/* Deck + Input Mode Configuration Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Deck Presets */}
              <div
                className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                role="group"
                aria-label="Choose note flashcard range"
              >
                {FLASHCARD_DECKS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDeckId(d.id)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      deckId === d.id && !customReviewPool
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {d.shortLabel}
                  </button>
                ))}
              </div>

              {/* Answer Input Mode */}
              <div
                className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0 self-start lg:self-auto"
                role="group"
                aria-label="Choose how to answer flashcards"
              >
                {(
                  [
                    { id: 'mic', label: 'Casio Mic', icon: Mic },
                    { id: 'keys', label: 'Piano Keys', icon: Piano },
                    { id: 'letters', label: 'Letters C–B', icon: Keyboard },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setQuizInputMode(mode.id)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        quizInputMode === mode.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Secondary Toggles & Live Tabular Metrics */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIncludeAccidentals((v) => !v)}
                  className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    includeAccidentals
                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Sharps &amp; Flats: {includeAccidentals ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowLandmarkHint((v) => !v)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    showLandmarkHint
                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Landmark Hints
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEndlessMode((v) => !v);
                    setRoundComplete(false);
                  }}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {endlessMode ? 'Endless Mode' : `${ROUND_LENGTH}-Note Round`}
                </button>

                {quizInputMode === 'keys' && (
                  <button
                    type="button"
                    onClick={() => setShowQuizKeyLabels((v) => !v)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      showQuizKeyLabels
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Key Labels: {showQuizKeyLabels ? 'On' : 'Off'}
                  </button>
                )}
              </div>

              {/* Clean unboxed tabular stats */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                <span>
                  {endlessMode
                    ? `Done ${roundIndex}`
                    : `Card ${Math.min(roundIndex + 1, ROUND_LENGTH)}/${ROUND_LENGTH}`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Streak {streak}
                </span>
                <span aria-hidden="true">·</span>
                <span>Best {quizStats.bestStreak}</span>
                {avgSpeedSec && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Avg {avgSpeedSec}s</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Round Completion Summary OR Active Flashcard Stage */}
          {roundComplete ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    10-Note Sight-Reading Round Complete
                  </div>
                  <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                    {roundAccuracyPct >= 90
                      ? 'Sharp eyes! You read that staff cleanly.'
                      : roundAccuracyPct >= 70
                        ? 'Solid progress — those landmarks are sticking.'
                        : 'Great warm-up — review the missed notes below.'}
                  </h2>
                </div>

                <div className="flex items-center gap-5 font-mono tabular-nums">
                  <div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                      {roundAccuracyPct}%
                    </div>
                    <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                      First-Try Accuracy
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-sky-600 dark:text-sky-400">
                      {avgSpeedSec ?? '—'}s
                    </div>
                    <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                      Avg Speed
                    </div>
                  </div>
                </div>
              </div>

              {missedCards.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Notes to Review ({missedCards.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {missedCards.map((mc) => {
                      const info = findPrimerNoteInfo(mc.midi, mc.clef);
                      return (
                        <button
                          key={`${mc.clef}-${mc.midi}`}
                          type="button"
                          onClick={() => pianoSynth.playNote(mc.midi, 0.7, 0.8)}
                          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:border-sky-400 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                              {midiToNoteName(mc.midi, mc.preferFlat)}
                            </span>
                            <span className="text-xs text-sky-600 dark:text-sky-400 font-medium">
                              {mc.clef === 'treble' ? 'Treble' : 'Bass'} · {info?.positionLabel}
                            </span>
                          </div>
                          {info?.mnemonicPhrase && (
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {info.mnemonicPhrase}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => startFreshRound(null)}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  New 10-Note Round
                </button>
                {missedCards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startFreshRound([...missedCards])}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-5 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    Drill {missedCards.length} Missed Note{missedCards.length > 1 ? 's' : ''}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
              {/* Progress Bar (10-note round) */}
              {!endlessMode && (
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-500 transition-all duration-200"
                    style={{ width: `${Math.round((roundIndex / ROUND_LENGTH) * 100)}%` }}
                  />
                </div>
              )}

              {/* Landscape-friendly split: Flashcard Staff on left, Live Feedback + Controls on right */}
              <div className="grid grid-cols-1 lg:grid-cols-12 landscape-phone:grid-cols-12 gap-5 items-center">
                {/* Staff Card */}
                <div className="lg:col-span-6 landscape-phone:col-span-6 flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4">
                  <div className="w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <span className="font-medium">
                      {customReviewPool
                        ? 'Missed-Notes Review'
                        : `${activeDeck.label} · ${currentCard.clef === 'treble' ? 'Treble Clef' : 'Bass Clef'}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => pianoSynth.playNote(currentCard.midi, 0.7, 0.8)}
                      className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Hear Pitch
                    </button>
                  </div>

                  {renderFlashcardStaff()}
                </div>

                {/* Right Feedback + Answer Controls */}
                <div className="lg:col-span-6 landscape-phone:col-span-6 space-y-4">
                  {/* Live Status Feedback */}
                  <div
                    className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${
                      quizFeedback.kind === 'correct'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                        : quizFeedback.kind === 'wrong'
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0" aria-hidden="true">
                      {quizFeedback.kind === 'correct' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : quizFeedback.kind === 'wrong' ? (
                        quizFeedback.message.includes('higher') ? (
                          <ArrowUp className="h-5 w-5 text-rose-500" />
                        ) : quizFeedback.message.includes('lower') ? (
                          <ArrowDown className="h-5 w-5 text-rose-500" />
                        ) : (
                          <XCircle className="h-5 w-5 text-rose-500" />
                        )
                      ) : (
                        <Music2 className="h-5 w-5 text-sky-500" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">{quizFeedback.message}</div>
                      {quizFeedback.detail && (
                        <div className="mt-0.5 text-xs opacity-85">{quizFeedback.detail}</div>
                      )}
                      {showLandmarkHint && quizFeedback.kind === 'idle' && currentCardInfo && (
                        <div className="mt-1 text-xs text-sky-600 dark:text-sky-400">
                          Clue: {currentCardInfo.positionLabel}
                          {currentCardInfo.mnemonicPhrase
                            ? ` · ${currentCardInfo.mnemonicPhrase}`
                            : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* INPUT MODE A: Casio CTK-551 Microphone */}
                  {quizInputMode === 'mic' && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                          {quizMicActive ? (
                            <Mic className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <MicOff className="h-4 w-4 text-rose-500" />
                          )}
                          {quizMicActive ? 'Listening to Casio CTK-551' : 'Microphone paused'}
                        </span>
                        <button
                          type="button"
                          onClick={onOpenCalibration}
                          className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold hover:underline cursor-pointer"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          Mic Setup
                        </button>
                      </div>

                      {quizMicError ? (
                        <p className="text-xs text-rose-600 dark:text-rose-400">{quizMicError}</p>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                            Heard:{' '}
                            <strong className="text-slate-900 dark:text-white">
                              {quizLiveFrame?.active && quizLiveFrame.noteName
                                ? quizLiveFrame.noteName
                                : '—'}
                            </strong>
                          </div>
                          <div className="flex-1 max-w-[160px] h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 transition-all duration-75"
                              style={{
                                width: `${Math.min(100, Math.round(((quizLiveFrame?.rms ?? 0) / 0.1) * 100))}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {calibration.transposeSemitones !== 0 && (
                        <p className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                          Transpose Sync active ({calibration.transposeSemitones > 0 ? `+${calibration.transposeSemitones}` : calibration.transposeSemitones} st)
                        </p>
                      )}
                    </div>
                  )}

                  {/* INPUT MODE B: Letter Buttons (C D E F G A B + optional sharps/flats) */}
                  {quizInputMode === 'letters' && (
                    <div className="space-y-2.5">
                      {includeAccidentals && (
                        <div className="grid grid-cols-5 gap-2">
                          {[
                            { label: 'C♯ / D♭', value: 'C#' },
                            { label: 'D♯ / E♭', value: 'Eb' },
                            { label: 'F♯ / G♭', value: 'F#' },
                            { label: 'G♯ / A♭', value: 'Ab' },
                            { label: 'A♯ / B♭', value: 'Bb' },
                          ].map((accBtn) => (
                            <button
                              key={accBtn.value}
                              type="button"
                              onClick={() => evaluateFlashcardAnswer({ letter: accBtn.value })}
                              className="min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-white hover:bg-sky-600 transition-colors cursor-pointer"
                            >
                              {accBtn.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-7 gap-2">
                        {['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((letter) => (
                          <button
                            key={letter}
                            type="button"
                            onClick={() => evaluateFlashcardAnswer({ letter })}
                            className="min-h-[52px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-base font-bold text-slate-900 dark:text-white hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-[0.97] transition-all cursor-pointer"
                          >
                            {letter}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Restart / Skip */}
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => startFreshRound(customReviewPool)}
                      className="inline-flex items-center gap-1 font-medium hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restart Round
                    </button>
                    {customReviewPool && (
                      <button
                        type="button"
                        onClick={() => startFreshRound(null)}
                        className="font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Back to Full Deck
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* INPUT MODE C: Interactive Zoomed Casio Keyboard below Flashcard */}
              {quizInputMode === 'keys' && (
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Tap the exact key matching the note on the staff</span>
                    <span className="font-mono tabular-nums">
                      {activeDeck.rangeText}
                    </span>
                  </div>
                  <div className="h-36 sm:h-40 landscape-phone:h-28">
                    <CasioKeyboard
                      viewRange={quizKeyboardRange}
                      targetNotes={
                        quizFeedback.kind === 'correct'
                          ? [
                              {
                                midi: currentCard.midi,
                                hand: currentCard.clef === 'treble' ? 'right' : 'left',
                                finger: 1,
                              },
                            ]
                          : []
                      }
                      matchedMidis={quizFeedback.kind === 'correct' ? [currentCard.midi] : []}
                      detectedMidi={null}
                      isWrongPitch={quizFeedback.kind === 'wrong'}
                      pressedMidis={pressedMidis}
                      showNoteNames={showQuizKeyLabels}
                      onKeyPress={(midi) => {
                        setPressedMidis([midi]);
                        evaluateFlashcardAnswer({ midi });
                      }}
                      onKeyRelease={() => setPressedMidis([])}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
