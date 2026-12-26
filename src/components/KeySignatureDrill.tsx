import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { KEY_SIGNATURES_GUIDE, KeySignatureCard } from '../data/sheetMusicPrimer';
import {
  buildRecallForecast,
  countDueItems,
  HESITATION_MS,
  loadRecallMemory,
  makeKeySigRecallKey,
  pickWeightedItem,
  RecallMemoryMap,
  recordRecallAttempt,
} from '../utils/noteRecallMemory';

interface KeySignatureDrillProps {
  onLogPracticeTime?: (elapsedMinutes: number) => void;
}

type KeySigFilter = 'all' | 'sharp' | 'flat';
type KeySigPromptMode = 'major' | 'minor';
type KeySigSessionMode = 'round10' | 'sprint3m' | 'endless';

const ROUND_LENGTH = 10;
const SPRINT_SECONDS = 180;

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/**
 * Generates a non-spoiling rule hint for the displayed key signature.
 */
function getNonSpoilingKeySigHint(card: KeySignatureCard, promptMode: KeySigPromptMode): string {
  if (card.count === 0) {
    return promptMode === 'major'
      ? 'No sharps or flats — all white keys on the keyboard.'
      : 'Count 3 half-steps down from the all-white-keys Major tonic.';
  }
  if (card.kind === 'sharp') {
    const lastSharp = card.accidentalsList[card.accidentalsList.length - 1] ?? 'F♯';
    if (promptMode === 'major') {
      return `Last sharp is ${lastSharp} — move up 1 half-step to find the Major key.`;
    }
    return `Last sharp is ${lastSharp} — the Relative Minor sits 1 whole-step below that last sharp (or 3 half-steps below its Major key).`;
  }
  if (card.count === 1) {
    return promptMode === 'major'
      ? 'Only 1 flat (B♭) — memorize this one as the single-flat Major key!'
      : 'Find the 1-flat Major key first, then step 3 half-steps down for its Relative Minor.';
  }
  const secondToLast = card.accidentalsList[card.accidentalsList.length - 2] ?? 'B♭';
  if (promptMode === 'major') {
    return `For 2+ flats, the second-to-last flat (${secondToLast}) names the Major key.`;
  }
  return `The second-to-last flat gives the Major key — count 3 half-steps down to reach its Relative Minor.`;
}

const KeySignatureStageSvg: React.FC<{ card: KeySignatureCard }> = ({ card }) => {
  const topY = 34;
  const lineGap = 14;
  const halfGap = lineGap / 2;

  return (
    <svg
      viewBox="0 0 280 124"
      className="w-full max-w-[290px] h-32 text-slate-900 dark:text-slate-100 select-none"
      role="img"
      aria-label={`Treble staff showing ${card.accidentalSummary}`}
    >
      {/* 5 Staff Lines */}
      {[0, 1, 2, 3, 4].map((i) => (
        <line
          key={i}
          x1="14"
          y1={topY + i * lineGap}
          x2="266"
          y2={topY + i * lineGap}
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
      ))}

      {/* Left & Right Barlines */}
      <line x1="14" y1={topY} x2="14" y2={topY + 4 * lineGap} stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
      <line x1="266" y1={topY} x2="266" y2={topY + 4 * lineGap} stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />

      {/* Treble Clef */}
      <text x="24" y={topY + 49} fontSize="66" fontFamily="serif" fill="currentColor">
        𝄞
      </text>

      {/* Clean staff subtle marker when 0 accidentals */}
      {card.trebleSteps.length === 0 && (
        <text
          x="162"
          y={topY + 32}
          textAnchor="middle"
          fontSize="12"
          className="fill-slate-400 dark:fill-slate-500 font-medium"
        >
          No sharps or flats
        </text>
      )}

      {/* Key Signature Accidentals */}
      {card.trebleSteps.map((step, idx) => {
        const y = topY + (38 - step) * halfGap + 7;
        const x = 92 + idx * 24;
        return (
          <text
            key={`${card.id}-${idx}`}
            x={x}
            y={y}
            fontSize="26"
            fontWeight="bold"
            className="fill-sky-600 dark:fill-sky-400"
          >
            {card.kind === 'sharp' ? '♯' : '♭'}
          </text>
        );
      })}
    </svg>
  );
};

export const KeySignatureDrill: React.FC<KeySignatureDrillProps> = ({ onLogPracticeTime }) => {
  const [filter, setFilter] = useState<KeySigFilter>('all');
  const [promptMode, setPromptMode] = useState<KeySigPromptMode>('major');
  const [sessionMode, setSessionMode] = useState<KeySigSessionMode>('round10');
  const [recallMap, setRecallMap] = useState<RecallMemoryMap>(() => loadRecallMemory());

  const [reviewPool, setReviewPool] = useState<KeySignatureCard[] | null>(null);
  const [currentCard, setCurrentCard] = useState<KeySignatureCard>(() => KEY_SIGNATURES_GUIDE[1]);
  const [cardStartedAt, setCardStartedAt] = useState<number>(() => Date.now());
  const [cardHintVisible, setCardHintVisible] = useState(false);

  const [solvedCount, setSolvedCount] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestSessionStreak, setBestSessionStreak] = useState(0);
  const [responseTimesMs, setResponseTimesMs] = useState<number[]>([]);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [slowMsByKey, setSlowMsByKey] = useState<Record<string, number>>({});
  const [hadMissOnCard, setHadMissOnCard] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [sprintSecondsLeft, setSprintSecondsLeft] = useState(SPRINT_SECONDS);

  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'correct' | 'wrong';
    message: string;
    detail?: string;
  }>({
    kind: 'idle',
    message: 'Identify the Major key shown on the staff.',
  });

  const advanceTimerRef = useRef<number | null>(null);
  const scaleTimersRef = useRef<number[]>([]);
  const sessionStartRef = useRef<number>(Date.now());

  const basePool = useMemo(() => {
    if (filter === 'sharp') return KEY_SIGNATURES_GUIDE.filter((k) => k.kind === 'sharp' || k.count === 0);
    if (filter === 'flat') return KEY_SIGNATURES_GUIDE.filter((k) => k.kind === 'flat' || k.count === 0);
    return KEY_SIGNATURES_GUIDE;
  }, [filter]);

  const activePool = useMemo(
    () => (reviewPool && reviewPool.length > 0 ? reviewPool : basePool),
    [basePool, reviewPool]
  );

  const dueCount = useMemo(
    () => countDueItems(basePool, (c) => makeKeySigRecallKey(c.id, promptMode), recallMap),
    [basePool, promptMode, recallMap]
  );

  const stopScaleTimers = useCallback(() => {
    scaleTimersRef.current.forEach((id) => window.clearTimeout(id));
    scaleTimersRef.current = [];
  }, []);

  const playTonicArpeggio = useCallback(
    (card: KeySignatureCard) => {
      stopScaleTimers();
      const triad = [card.scaleMidis[0], card.scaleMidis[2], card.scaleMidis[4]].filter(
        (m): m is number => typeof m === 'number'
      );
      triad.forEach((m, idx) => {
        const t = window.setTimeout(() => {
          pianoSynth.playNote(m, 0.55, 0.72);
        }, idx * 140);
        scaleTimersRef.current.push(t);
      });
    },
    [stopScaleTimers]
  );

  const startSession = useCallback(
    (overrideReview?: KeySignatureCard[] | null, nextMode?: KeySigSessionMode) => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      stopScaleTimers();

      const effectiveMode = nextMode ?? sessionMode;
      const nextReview = overrideReview === undefined ? null : overrideReview;
      setReviewPool(nextReview);

      const pool = nextReview && nextReview.length > 0 ? nextReview : basePool;
      const latestMap = loadRecallMemory();
      setRecallMap(latestMap);

      const first = pickWeightedItem(
        pool,
        (c) => makeKeySigRecallKey(c.id, promptMode),
        latestMap
      );

      setCurrentCard(first);
      setCardStartedAt(Date.now());
      setCardHintVisible(false);
      setSolvedCount(0);
      setFirstTryCorrect(0);
      setStreak(0);
      setBestSessionStreak(0);
      setResponseTimesMs([]);
      setMissedIds([]);
      setSlowMsByKey({});
      setHadMissOnCard(false);
      setSessionComplete(false);
      setSprintSecondsLeft(SPRINT_SECONDS);
      sessionStartRef.current = Date.now();
      setFeedback({
        kind: 'idle',
        message:
          effectiveMode === 'sprint3m'
            ? `3-Minute Sprint live — name the ${promptMode === 'major' ? 'Major' : 'Relative Minor'} key!`
            : `Identify the ${promptMode === 'major' ? 'Major' : 'Relative Minor'} key shown on the staff.`,
      });
    },
    [basePool, promptMode, sessionMode, stopScaleTimers]
  );

  useEffect(() => {
    startSession(null);
  }, [filter, promptMode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      stopScaleTimers();
    };
  }, [stopScaleTimers]);

  // Live countdown timer for 3-Minute Sprint
  useEffect(() => {
    if (sessionMode !== 'sprint3m' || sessionComplete) return;
    const id = window.setInterval(() => {
      setSprintSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setSessionComplete(true);
          if (onLogPracticeTime) {
            const mins = (Date.now() - sessionStartRef.current) / 60000;
            if (mins >= 0.15) onLogPracticeTime(mins);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sessionMode, sessionComplete, onLogPracticeTime]);

  const handleAnswer = (chosen: KeySignatureCard) => {
    if (sessionComplete || advanceTimerRef.current) return;

    const targetKey = makeKeySigRecallKey(currentCard.id, promptMode);
    const isCorrect = chosen.id === currentCard.id;

    if (isCorrect) {
      const elapsedMs = Math.max(180, Date.now() - cardStartedAt);
      setResponseTimesMs((prev) => [...prev, elapsedMs]);

      const nextMap = recordRecallAttempt(recallMap, targetKey, !hadMissOnCard, elapsedMs);
      setRecallMap(nextMap);

      if (!hadMissOnCard) {
        setFirstTryCorrect((c) => c + 1);
      }
      if (elapsedMs >= HESITATION_MS) {
        setSlowMsByKey((prev) => ({
          ...prev,
          [targetKey]: Math.max(prev[targetKey] ?? 0, elapsedMs),
        }));
      }

      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestSessionStreak((best) => Math.max(best, nextStreak));
      playTonicArpeggio(currentCard);

      setFeedback({
        kind: 'correct',
        message: `${currentCard.name} / ${currentCard.relativeMinor} — ${currentCard.accidentalSummary}`,
        detail: currentCard.instantTrick,
      });

      const nextSolved = solvedCount + 1;
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        if (sessionMode === 'round10' && nextSolved >= ROUND_LENGTH) {
          setSolvedCount(nextSolved);
          setSessionComplete(true);
          if (onLogPracticeTime) {
            const mins = (Date.now() - sessionStartRef.current) / 60000;
            if (mins >= 0.15) onLogPracticeTime(mins);
          }
        } else {
          const nextCard = pickWeightedItem(
            activePool,
            (c) => makeKeySigRecallKey(c.id, promptMode),
            nextMap,
            targetKey
          );
          setSolvedCount(nextSolved);
          setCurrentCard(nextCard);
          setCardStartedAt(Date.now());
          setCardHintVisible(false);
          setHadMissOnCard(false);
          setFeedback({
            kind: 'idle',
            message: `Identify the ${promptMode === 'major' ? 'Major' : 'Relative Minor'} key shown on the staff.`,
          });
        }
      }, 650);
    } else {
      const nextMap = recordRecallAttempt(recallMap, targetKey, false, Date.now() - cardStartedAt);
      setRecallMap(nextMap);
      setStreak(0);
      setHadMissOnCard(true);
      setMissedIds((prev) => (prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]));
      setFeedback({
        kind: 'wrong',
        message: `Not ${promptMode === 'major' ? chosen.name : chosen.relativeMinor} — check the ${
          currentCard.count === 0
            ? 'clean staff'
            : currentCard.kind === 'sharp'
              ? 'last sharp'
              : 'flats count'
        }.`,
        detail: getNonSpoilingKeySigHint(currentCard, promptMode),
      });
    }
  };

  const avgSpeedSec = useMemo(() => {
    if (responseTimesMs.length === 0) return null;
    const sum = responseTimesMs.reduce((a, b) => a + b, 0);
    return (sum / responseTimesMs.length / 1000).toFixed(1);
  }, [responseTimesMs]);

  const accuracyPct = useMemo(() => {
    const denom = Math.max(1, solvedCount);
    return Math.round((firstTryCorrect / denom) * 100);
  }, [firstTryCorrect, solvedCount]);

  const reviewTargets = useMemo(() => {
    const missedSet = new Set(missedIds);
    return basePool.filter((c) => {
      const k = makeKeySigRecallKey(c.id, promptMode);
      return missedSet.has(c.id) || Boolean(slowMsByKey[k]);
    });
  }, [basePool, missedIds, promptMode, slowMsByKey]);

  const recallForecast = useMemo(() => {
    const missedKeys = new Set(missedIds.map((id) => makeKeySigRecallKey(id, promptMode)));
    return buildRecallForecast(
      basePool,
      (c) => makeKeySigRecallKey(c.id, promptMode),
      (c) => ({
        label: promptMode === 'major' ? c.name : c.relativeMinor,
        sublabel: c.accidentalSummary,
        midi: c.scaleMidis[0],
      }),
      missedKeys,
      slowMsByKey,
      recallMap,
      4
    );
  }, [basePool, missedIds, promptMode, recallMap, slowMsByKey]);

  return (
    <div className="space-y-5">
      {/* Configuration Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Key Group Filter */}
          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 self-start"
            role="group"
            aria-label="Filter key signatures"
          >
            {(
              [
                { id: 'all', label: 'All 11 Keys' },
                { id: 'sharp', label: 'Sharps (C–B)' },
                { id: 'flat', label: 'Flats (C–D♭)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  filter === opt.id && !reviewPool
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Major vs Relative Minor + Session Format */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'major', label: 'Major Keys' },
                  { id: 'minor', label: 'Relative Minor' },
                ] as const
              ).map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPromptMode(pm.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    promptMode === pm.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'round10', label: '10 Cards' },
                  { id: 'sprint3m', label: '3-Min Sprint' },
                  { id: 'endless', label: 'Endless' },
                ] as const
              ).map((sm) => (
                <button
                  key={sm.id}
                  type="button"
                  onClick={() => {
                    setSessionMode(sm.id);
                    startSession(reviewPool, sm.id);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    sessionMode === sm.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {sm.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean Unboxed Tabular Metrics */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2.5">
            {sessionMode === 'sprint3m' ? (
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  sprintSecondsLeft <= 20
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-sky-600 dark:text-sky-400'
                  }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatTimer(sprintSecondsLeft)}
              </span>
            ) : sessionMode === 'round10' ? (
              <span>Card {Math.min(solvedCount + 1, ROUND_LENGTH)}/{ROUND_LENGTH}</span>
            ) : (
              <span>Solved {solvedCount}</span>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              Streak {streak}
            </span>
            {avgSpeedSec && (
              <>
                <span aria-hidden="true">·</span>
                <span>Avg {avgSpeedSec}s</span>
              </>
            )}
            {dueCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-600 dark:text-amber-400">
                  {dueCount} due for recall
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => startSession(null)}
            className="inline-flex items-center gap-1 font-sans font-medium hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
        </div>
      </div>

      {/* Completion Summary OR Active Drill Stage */}
      {sessionComplete ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {sessionMode === 'sprint3m'
                  ? '3-Minute Key Signature Sprint Complete'
                  : '10-Card Key Signature Round Complete'}
              </div>
              <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {accuracyPct >= 90
                  ? 'Instant key recognition — sharp work.'
                  : accuracyPct >= 70
                    ? 'Strong session — the sharp and flat rules are locking in.'
                    : 'Good warm-up — replay your tricky keys below.'}
              </h2>
            </div>

            <div className="flex items-center gap-5 font-mono tabular-nums">
              <div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white">{solvedCount}</div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">Solved</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {accuracyPct}%
                </div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  First-Try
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
              <div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white">
                  {bestSessionStreak}
                </div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  Best Streak
                </div>
              </div>
            </div>
          </div>

          {/* Recall Forecast */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Recall Forecast · Coming back first next session
              </h3>
            </div>
            {recallForecast.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {recallForecast.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (typeof item.midi === 'number') {
                        pianoSynth.playNote(item.midi, 0.7, 0.78);
                      }
                    }}
                    className="text-left rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:border-sky-400 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                        {item.label}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          item.priority === 'high'
                            ? 'text-rose-600 dark:text-rose-400'
                            : item.priority === 'medium'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-sky-600 dark:text-sky-400'
                        }`}
                      >
                        {item.reason}
                      </span>
                    </div>
                    {item.sublabel && (
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.sublabel}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Every key signature in this set was fast and clean — all keys are spaced out until tomorrow.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => startSession(null)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {sessionMode === 'sprint3m' ? 'New 3-Min Sprint' : 'New 10-Card Round'}
            </button>
            {reviewTargets.length > 0 && (
              <button
                type="button"
                onClick={() => startSession(reviewTargets, 'round10')}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-5 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                Replay Mistakes &amp; Slow Keys ({reviewTargets.length})
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          {/* Progress Bar */}
          {sessionMode === 'round10' && (
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all duration-200"
                style={{ width: `${Math.round((solvedCount / ROUND_LENGTH) * 100)}%` }}
              />
            </div>
          )}
          {sessionMode === 'sprint3m' && (
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all duration-500"
                style={{ width: `${Math.round((sprintSecondsLeft / SPRINT_SECONDS) * 100)}%` }}
              />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Staff Display */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4">
              <div className="w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="font-medium">
                  {reviewPool ? 'Mistakes & Slow Keys Review' : 'Treble Key Signature'}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCardHintVisible((v) => !v)}
                    className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    {cardHintVisible ? 'Hide Hint' : 'Hint'}
                  </button>
                  <button
                    type="button"
                    onClick={() => playTonicArpeggio(currentCard)}
                    className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Hear Tonic
                  </button>
                </div>
              </div>

              <KeySignatureStageSvg card={currentCard} />

              {cardHintVisible && (
                <p className="mt-2 text-center text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 w-full">
                  {getNonSpoilingKeySigHint(currentCard, promptMode)}
                </p>
              )}
            </div>

            {/* Feedback + Answer Grid */}
            <div className="lg:col-span-7 space-y-4">
              <div
                className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${
                  feedback.kind === 'correct'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : feedback.kind === 'wrong'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="mt-0.5 shrink-0" aria-hidden="true">
                  {feedback.kind === 'correct' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : feedback.kind === 'wrong' ? (
                    <XCircle className="h-5 w-5 text-rose-500" />
                  ) : (
                    <Sparkles className="h-5 w-5 text-sky-500" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{feedback.message}</div>
                  {feedback.detail && (
                    <div className="mt-0.5 text-xs opacity-85">{feedback.detail}</div>
                  )}
                </div>
              </div>

              {/* Touch-Friendly Key Answer Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {basePool.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleAnswer(card)}
                    className="min-h-[52px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-center hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {promptMode === 'major' ? card.name : card.relativeMinor}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
