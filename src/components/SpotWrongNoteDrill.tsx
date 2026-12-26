import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import {
  BASS_PRIMER_NOTES,
  findPrimerNoteInfo,
  StaffClef,
  TREBLE_PRIMER_NOTES,
} from '../data/sheetMusicPrimer';
import { midiToDiatonicStep, midiToNoteLetter, midiToNoteName } from '../utils/musicTheory';

interface SpotWrongNoteDrillProps {
  onLogPracticeTime?: (elapsedMinutes: number) => void;
}

type SpotMode = 'daily' | 'practice';
type SpotClefFilter = 'mixed' | 'treble' | 'bass';

interface SpotNoteSlot {
  midi: number;
  actualLetter: string;
  shownLabel: string;
  isWrong: boolean;
}

interface SpotPuzzle {
  id: string;
  clef: StaffClef;
  slots: [SpotNoteSlot, SpotNoteSlot, SpotNoteSlot];
  wrongIndex: 0 | 1 | 2;
}

interface DailySpotProgress {
  lastCompletedDate: string | null;
  streak: number;
  todayScore: number;
}

const DAILY_STORAGE_KEY = 'keystep_daily_spot_v1';
const DAILY_PUZZLE_COUNT = 5;
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

const CORE_TREBLE_MIDIS = TREBLE_PRIMER_NOTES.filter((n) => !n.isExtendedLedger).map((n) => n.midi);
const CORE_BASS_MIDIS = BASS_PRIMER_NOTES.filter((n) => !n.isExtendedLedger).map((n) => n.midi);

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loadDailyProgress(): DailySpotProgress {
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return { lastCompletedDate: null, streak: 0, todayScore: 0 };
    const parsed = JSON.parse(raw) as Partial<DailySpotProgress>;
    return {
      lastCompletedDate: typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      todayScore: typeof parsed.todayScore === 'number' ? parsed.todayScore : 0,
    };
  } catch {
    return { lastCompletedDate: null, streak: 0, todayScore: 0 };
  }
}

function saveDailyProgress(p: DailySpotProgress): void {
  try {
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore quota errors
  }
}

/** Deterministic PRNG (Mulberry32) so everyone gets the same crisp Daily 5 puzzles */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashDateSeed(dateKey: string, idx: number): number {
  let h = 2166136261;
  const s = `${dateKey}-spot-${idx}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildSpotPuzzle(
  clefFilter: SpotClefFilter,
  rand: () => number,
  id: string
): SpotPuzzle {
  const clef: StaffClef =
    clefFilter === 'treble'
      ? 'treble'
      : clefFilter === 'bass'
        ? 'bass'
        : rand() < 0.55
          ? 'treble'
          : 'bass';

  const pool = clef === 'treble' ? CORE_TREBLE_MIDIS : CORE_BASS_MIDIS;
  const picked: number[] = [];

  // Pick 3 distinct notes with distinct letter names for maximum clarity
  const usedLetters = new Set<string>();
  let guard = 0;
  while (picked.length < 3 && guard < 40) {
    guard++;
    const candidate = pool[Math.floor(rand() * pool.length)];
    const letter = midiToNoteLetter(candidate);
    if (!picked.includes(candidate) && !usedLetters.has(letter)) {
      picked.push(candidate);
      usedLetters.add(letter);
    }
  }
  while (picked.length < 3) {
    picked.push(pool[picked.length % pool.length]);
  }

  const wrongIndex = Math.floor(rand() * 3) as 0 | 1 | 2;

  const slots = picked.map((midi, i) => {
    const actualLetter = midiToNoteLetter(midi);
    let shownLabel = actualLetter;
    if (i === wrongIndex) {
      // Pick a plausible neighbor letter (1 or 2 steps away) so it actually trains reading
      const actualIdx = LETTERS.indexOf(actualLetter as (typeof LETTERS)[number]);
      const offsets = [-2, -1, 1, 2];
      const delta = offsets[Math.floor(rand() * offsets.length)] ?? 1;
      shownLabel = LETTERS[(actualIdx + delta + 7) % 7];
    }
    return {
      midi,
      actualLetter,
      shownLabel,
      isWrong: i === wrongIndex,
    };
  }) as [SpotNoteSlot, SpotNoteSlot, SpotNoteSlot];

  return { id, clef, slots, wrongIndex };
}

const LINE_GAP = 14;
const HALF_GAP = LINE_GAP / 2;

function getStaffY(midi: number, clef: StaffClef, topLineY: number): number {
  const step = midiToDiatonicStep(midi, false);
  return clef === 'treble'
    ? topLineY + (38 - step) * HALF_GAP
    : topLineY + (26 - step) * HALF_GAP;
}

function getLedgerYs(midi: number, clef: StaffClef, topLineY: number): number[] {
  const step = midiToDiatonicStep(midi, false);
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

export const SpotWrongNoteDrill: React.FC<SpotWrongNoteDrillProps> = ({ onLogPracticeTime }) => {
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const [mode, setMode] = useState<SpotMode>('daily');
  const [clefFilter, setClefFilter] = useState<SpotClefFilter>('mixed');

  const [dailyProgress, setDailyProgress] = useState<DailySpotProgress>(() => loadDailyProgress());
  const [dailyIndex, setDailyIndex] = useState(0);
  const [dailyScore, setDailyScore] = useState(0);
  const [dailyFinished, setDailyFinished] = useState(false);

  const [practiceCount, setPracticeCount] = useState(0);
  const [practiceStreak, setPracticeStreak] = useState(0);
  const [practiceSeed, setPracticeSeed] = useState(1);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [playingSlotIdx, setPlayingSlotIdx] = useState<number | null>(null);

  const timersRef = useRef<number[]>([]);
  const sessionStartRef = useRef<number>(Date.now());

  const stopAudioTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setPlayingSlotIdx(null);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioTimers();
      if (onLogPracticeTime) {
        const mins = (Date.now() - sessionStartRef.current) / 60000;
        if (mins >= 0.25) onLogPracticeTime(mins);
      }
    };
  }, [onLogPracticeTime, stopAudioTimers]);

  const dailyPuzzles = useMemo<SpotPuzzle[]>(() => {
    return Array.from({ length: DAILY_PUZZLE_COUNT }, (_, i) => {
      const rand = mulberry32(hashDateSeed(todayKey, i));
      const forcedClef: SpotClefFilter = i % 2 === 0 ? 'treble' : 'bass';
      return buildSpotPuzzle(forcedClef, rand, `daily-${todayKey}-${i}`);
    });
  }, [todayKey]);

  const practicePuzzle = useMemo<SpotPuzzle>(() => {
    const rand = mulberry32(Date.now() ^ (practiceSeed * 2654435761));
    return buildSpotPuzzle(clefFilter, rand, `practice-${clefFilter}-${practiceSeed}`);
  }, [clefFilter, practiceSeed]);

  const activePuzzle = mode === 'daily' ? dailyPuzzles[dailyIndex] : practicePuzzle;
  const isRevealed = selectedIndex !== null;
  const foundWrong = isRevealed && selectedIndex === activePuzzle.wrongIndex;

  const playPuzzleTrio = useCallback(
    (puzzle: SpotPuzzle) => {
      stopAudioTimers();
      puzzle.slots.forEach((slot, idx) => {
        const t = window.setTimeout(() => {
          setPlayingSlotIdx(idx);
          pianoSynth.playNote(slot.midi, 0.55, 0.76);
        }, idx * 320);
        timersRef.current.push(t);
      });
      const endT = window.setTimeout(() => setPlayingSlotIdx(null), 3 * 320 + 260);
      timersRef.current.push(endT);
    },
    [stopAudioTimers]
  );

  const handleChooseSlot = (idx: number) => {
    if (isRevealed) return;
    setSelectedIndex(idx);
    playPuzzleTrio(activePuzzle);

    const correct = idx === activePuzzle.wrongIndex;
    if (mode === 'daily') {
      const nextScore = dailyScore + (correct ? 1 : 0);
      if (correct) setDailyScore(nextScore);
      if (dailyIndex + 1 >= DAILY_PUZZLE_COUNT) {
        const alreadyDoneToday = dailyProgress.lastCompletedDate === todayKey;
        if (!alreadyDoneToday) {
          const yesterday = getYesterdayDateKey();
          const nextStreak =
            dailyProgress.lastCompletedDate === yesterday ? dailyProgress.streak + 1 : 1;
          const updated: DailySpotProgress = {
            lastCompletedDate: todayKey,
            streak: nextStreak,
            todayScore: nextScore,
          };
          setDailyProgress(updated);
          saveDailyProgress(updated);
        }
      }
    } else {
      setPracticeCount((c) => c + 1);
      setPracticeStreak((st) => (correct ? st + 1 : 0));
    }
  };

  const handleNext = () => {
    stopAudioTimers();
    setSelectedIndex(null);
    if (mode === 'daily') {
      if (dailyIndex + 1 >= DAILY_PUZZLE_COUNT) {
        setDailyFinished(true);
      } else {
        setDailyIndex((i) => i + 1);
      }
    } else {
      setPracticeSeed((s) => s + 1);
    }
  };

  const resetDaily = () => {
    stopAudioTimers();
    setSelectedIndex(null);
    setDailyIndex(0);
    setDailyScore(0);
    setDailyFinished(false);
  };

  const wrongSlot = activePuzzle.slots[activePuzzle.wrongIndex];
  const wrongSlotInfo = findPrimerNoteInfo(wrongSlot.midi, activePuzzle.clef);
  const topLineY = 44;
  const slotXs = [132, 224, 316];

  const todayAlreadyComplete = dailyProgress.lastCompletedDate === todayKey;

  return (
    <div className="space-y-5">
      {/* Mode & Controls Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 self-start">
            <button
              type="button"
              onClick={() => {
                setMode('daily');
                setSelectedIndex(null);
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'daily'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Daily 5 Challenge
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('practice');
                setSelectedIndex(null);
                setDailyFinished(false);
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'practice'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Unlimited Practice
            </button>
          </div>

          {mode === 'practice' ? (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 self-start">
              {(
                [
                  { id: 'mixed', label: 'Mixed Clefs' },
                  { id: 'treble', label: 'Treble Only' },
                  { id: 'bass', label: 'Bass Only' },
                ] as const
              ).map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => {
                    setClefFilter(cf.id);
                    setSelectedIndex(null);
                    setPracticeSeed((s) => s + 1);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    clefFilter === cf.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cf.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              <span>{todayKey}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                Daily Streak {dailyProgress.streak}
              </span>
              {todayAlreadyComplete && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-600 dark:text-sky-400">
                    Done ({dailyProgress.todayScore}/{DAILY_PUZZLE_COUNT})
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>
            60-second off-piano drill: two labels match the staff and <strong>one label is wrong</strong>. Tap the impostor!
          </span>
          <span className="font-mono tabular-nums">
            {mode === 'daily'
              ? `Puzzle ${Math.min(dailyIndex + 1, DAILY_PUZZLE_COUNT)}/${DAILY_PUZZLE_COUNT} · Score ${dailyScore}`
              : `Solved ${practiceCount} · Streak ${practiceStreak}`}
          </span>
        </div>
      </div>

      {/* Daily Complete Summary OR Active Puzzle */}
      {mode === 'daily' && dailyFinished ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Today&apos;s Note Spotter Complete
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {dailyScore} / {DAILY_PUZZLE_COUNT} spotted cleanly
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Come back tomorrow for 5 fresh staff puzzles, or keep sharpening in Unlimited Practice.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('practice');
                setDailyFinished(false);
                setSelectedIndex(null);
              }}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Keep Going (Unlimited)
            </button>
            <button
              type="button"
              onClick={resetDaily}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-5 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Replay Today&apos;s 5
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          {/* Staff Canvas */}
          <div className="flex flex-col items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4">
            <div className="w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span className="font-medium">
                {activePuzzle.clef === 'treble' ? 'Treble Clef (Right Hand)' : 'Bass Clef (Left Hand)'}
              </span>
              <button
                type="button"
                onClick={() => playPuzzleTrio(activePuzzle)}
                className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Hear Trio
              </button>
            </div>

            <svg
              viewBox="0 0 400 148"
              className="w-full max-w-[440px] h-40 text-slate-900 dark:text-slate-100 select-none"
              role="img"
              aria-label={`Three notes on the ${activePuzzle.clef} staff`}
            >
              {/* 5 Staff Lines */}
              {[0, 1, 2, 3, 4].map((i) => (
                <line
                  key={i}
                  x1="18"
                  y1={topLineY + i * LINE_GAP}
                  x2="382"
                  y2={topLineY + i * LINE_GAP}
                  stroke="currentColor"
                  strokeOpacity="0.34"
                  strokeWidth="1.5"
                />
              ))}
              <line x1="18" y1={topLineY} x2="18" y2={topLineY + 4 * LINE_GAP} stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
              <line x1="382" y1={topLineY} x2="382" y2={topLineY + 4 * LINE_GAP} stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />

              {/* Clef Symbol */}
              {activePuzzle.clef === 'treble' ? (
                <text x="26" y={topLineY + 49} fontSize="66" fontFamily="serif" fill="currentColor">
                  𝄞
                </text>
              ) : (
                <text x="28" y={topLineY + 46} fontSize="58" fontFamily="serif" fill="currentColor">
                  𝄢
                </text>
              )}

              {/* Three Notes */}
              {activePuzzle.slots.map((slot, idx) => {
                const cx = slotXs[idx];
                const cy = getStaffY(slot.midi, activePuzzle.clef, topLineY);
                const ledgers = getLedgerYs(slot.midi, activePuzzle.clef, topLineY);
                const midLineY = topLineY + 2 * LINE_GAP;
                const stemDown = cy < midLineY;
                const isPlaying = playingSlotIdx === idx;

                let fillClass = 'fill-slate-900 dark:fill-slate-100';
                let strokeClass = 'stroke-slate-900 dark:stroke-slate-100';
                if (isRevealed) {
                  if (slot.isWrong) {
                    fillClass = foundWrong ? 'fill-emerald-500' : 'fill-amber-500';
                    strokeClass = foundWrong ? 'stroke-emerald-500' : 'stroke-amber-500';
                  } else if (selectedIndex === idx) {
                    fillClass = 'fill-rose-500';
                    strokeClass = 'stroke-rose-500';
                  }
                } else if (isPlaying) {
                  fillClass = 'fill-sky-500';
                  strokeClass = 'stroke-sky-500';
                }

                return (
                  <g
                    key={idx}
                    onClick={() => handleChooseSlot(idx)}
                    className={isRevealed ? '' : 'cursor-pointer'}
                  >
                    {/* Subtle slot number above staff */}
                    <text
                      x={cx}
                      y="18"
                      textAnchor="middle"
                      fontSize="11"
                      className="fill-slate-400 dark:fill-slate-500 font-mono"
                    >
                      #{idx + 1}
                    </text>

                    {/* Ledger lines */}
                    {ledgers.map((ly) => (
                      <line
                        key={ly}
                        x1={cx - 16}
                        y1={ly}
                        x2={cx + 16}
                        y2={ly}
                        stroke="currentColor"
                        strokeOpacity="0.65"
                        strokeWidth="1.6"
                      />
                    ))}

                    {/* Notehead */}
                    <ellipse
                      cx={cx}
                      cy={cy}
                      rx="8.6"
                      ry="6.3"
                      transform={`rotate(-18 ${cx} ${cy})`}
                      className={fillClass}
                    />

                    {/* Stem */}
                    <line
                      x1={stemDown ? cx - 7.6 : cx + 7.6}
                      y1={cy}
                      x2={stemDown ? cx - 7.6 : cx + 7.6}
                      y2={stemDown ? cy + 36 : cy - 36}
                      strokeWidth="2"
                      className={strokeClass}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* 3 Large One-Handed Tap Buttons (aligned 1-2-3 beneath the staff) */}
          <div className="grid grid-cols-3 gap-3 max-w-[440px] mx-auto">
            {activePuzzle.slots.map((slot, idx) => {
              let btnStyle =
                'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/40';
              if (isRevealed) {
                if (slot.isWrong) {
                  btnStyle = foundWrong
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                    : 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200';
                } else if (selectedIndex === idx) {
                  btnStyle = 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200';
                } else {
                  btnStyle =
                    'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isRevealed}
                  onClick={() => handleChooseSlot(idx)}
                  className={`min-h-[68px] rounded-xl border-2 px-3 py-2 flex flex-col items-center justify-center transition-all ${
                    isRevealed ? 'cursor-default' : 'active:scale-[0.97] cursor-pointer'
                  } ${btnStyle}`}
                >
                  <span className="text-[11px] font-mono opacity-65">Note #{idx + 1}</span>
                  <span className="text-xl font-mono font-bold">
                    {isRevealed && slot.isWrong ? (
                      <>
                        <span className="line-through opacity-50 mr-1.5">{slot.shownLabel}</span>
                        <span>{slot.actualLetter}</span>
                      </>
                    ) : (
                      slot.shownLabel
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Feedback + Next Button */}
          {isRevealed ? (
            <div
              className={`rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                foundWrong
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {foundWrong ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                )}
                <div className="text-sm">
                  <div className="font-semibold">
                    {foundWrong
                      ? `Sharp catch! Note #${activePuzzle.wrongIndex + 1} is ${midiToNoteName(wrongSlot.midi)}, not ${wrongSlot.shownLabel}.`
                      : `Note #${activePuzzle.wrongIndex + 1} was the wrong one — it is ${midiToNoteName(wrongSlot.midi)}, not ${wrongSlot.shownLabel}.`}
                  </div>
                  {wrongSlotInfo && (
                    <div className="mt-0.5 text-xs opacity-85">
                      {wrongSlotInfo.positionLabel}
                      {wrongSlotInfo.mnemonicPhrase ? ` · ${wrongSlotInfo.mnemonicPhrase}` : ''}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-5 text-xs font-semibold text-white hover:bg-sky-500 shrink-0 cursor-pointer transition-colors"
              >
                {mode === 'daily' && dailyIndex + 1 >= DAILY_PUZZLE_COUNT
                  ? 'Finish Daily 5'
                  : 'Next Puzzle'}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              Tap the one note label that does <strong>not</strong> match its position on the staff.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
