import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ChevronRight, Play, RefreshCw } from 'lucide-react';
import { pianoSynth } from '../../audio/pianoSynth';
import {
  getTrinityPiecesByGrade,
  getTrinityTechnicalByGrade,
  TRINITY_GRADES,
} from '../../data/trinitySyllabus';
import {
  CalibrationProfile,
  LearnerStore,
  Lesson,
  TrinityGradeId,
  TrinityMockResult,
} from '../../types/music';
import { TrinityAuralTrainer } from './TrinityAuralTrainer';
import { TrinityChordFlashDrill } from './TrinityChordFlashDrill';
import { TrinityKnowledgeQuiz } from './TrinityKnowledgeQuiz';
import { TrinitySightReadingSim } from './TrinitySightReadingSim';

interface TrinityMockExamProps {
  grade: TrinityGradeId;
  store: LearnerStore;
  calibration: CalibrationProfile;
  onLaunchExamLesson: (lesson: Lesson) => void;
  onSaveMockResult: (result: TrinityMockResult) => void;
}

type SupportingChoice = 'sight-reading' | 'aural' | 'knowledge';
type ExamStage = 'overview' | 'chords' | 'supporting-1' | 'supporting-2' | 'report';

function getTrinityBand(total: number): TrinityMockResult['band'] {
  if (total >= 87) return 'Distinction';
  if (total >= 75) return 'Merit';
  if (total >= 60) return 'Pass';
  return 'Needs Practice';
}

export const TrinityMockExam: React.FC<TrinityMockExamProps> = ({
  grade,
  store,
  calibration,
  onLaunchExamLesson,
  onSaveMockResult,
}) => {
  const gradeMeta = TRINITY_GRADES.find((g) => g.id === grade) ?? TRINITY_GRADES[0];
  const pieces = useMemo(() => getTrinityPiecesByGrade(grade), [grade]);
  const technicals = useMemo(() => getTrinityTechnicalByGrade(grade), [grade]);

  const [stage, setStage] = useState<ExamStage>('overview');
  const [selectedSupporting, setSelectedSupporting] = useState<SupportingChoice[]>([
    'aural',
    'knowledge',
  ]);
  const [chordScoreOutOf7, setChordScoreOutOf7] = useState<number | null>(null);
  const [supportingScores, setSupportingScores] = useState<Partial<Record<SupportingChoice, number>>>({});
  const [finalResult, setFinalResult] = useState<TrinityMockResult | null>(null);

  // Compute Section 1: 3 Pieces × 22 marks = 66 marks from recorded practice runs
  const pieceMarkRows = useMemo(
    () =>
      pieces.map((p) => {
        const prog = store.progress[p.id];
        const acc = prog?.bestAccuracy ?? 0;
        const marks = prog?.completed ? Math.round((acc / 100) * 22) : 0;
        return { lesson: p, accuracy: acc, completed: Boolean(prog?.completed), marks };
      }),
    [pieces, store.progress]
  );

  const piecesTotal = pieceMarkRows.reduce((sum, r) => sum + r.marks, 0);

  // Technical Exercise / Scale portion (7 marks out of 14; other 7 come from live Chord Flash check)
  const techLessonMarks = useMemo(() => {
    const accs = technicals.map((t) => store.progress[t.id]?.bestAccuracy ?? 0);
    const best = Math.max(0, ...accs);
    return Math.round((best / 100) * 7);
  }, [store.progress, technicals]);

  const toggleSupportingChoice = (choice: SupportingChoice) => {
    setSelectedSupporting((prev) => {
      if (prev.includes(choice)) {
        if (prev.length <= 1) return prev;
        return prev.filter((c) => c !== choice);
      }
      if (prev.length >= 2) {
        return [prev[1], choice];
      }
      return [...prev, choice];
    });
  };

  const finalizeMockExam = (
    chord7: number,
    supMap: Partial<Record<SupportingChoice, number>>
  ) => {
    const technicalScore = Math.min(14, techLessonMarks + chord7);
    const s1 = supMap[selectedSupporting[0]] ?? 0;
    const s2 = supMap[selectedSupporting[1]] ?? 0;
    const supportingScore = Math.min(20, s1 + s2);
    const totalScore = Math.min(100, piecesTotal + technicalScore + supportingScore);

    const result: TrinityMockResult = {
      grade,
      piecesScore: piecesTotal,
      technicalScore,
      supportingScore,
      totalScore,
      band: getTrinityBand(totalScore),
      completedAt: new Date().toISOString(),
    };

    setFinalResult(result);
    setStage('report');
    onSaveMockResult(result);
    if (totalScore >= 60) {
      pianoSynth.playSuccessChime();
    }
  };

  const startLiveExamFlow = () => {
    setChordScoreOutOf7(null);
    setSupportingScores({});
    setFinalResult(null);
    setStage('chords');
  };

  const supportingLabels: Record<SupportingChoice, string> = {
    'sight-reading': 'Sight Reading (30s Prep)',
    aural: 'Aural Ear Training',
    knowledge: 'Musical Knowledge',
  };

  const prevBest = store.trinity?.mockExamBest[grade];

  if (stage === 'chords') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
              Mock Exam · Step 1 of 3 · Technical Chord Check (7 marks)
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Play 5 {gradeMeta.title} Chords Without Hints
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setStage('overview')}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Exit Mock Exam
          </button>
        </div>

        <TrinityChordFlashDrill
          grade={grade}
          calibration={calibration}
          examMode={{
            totalCards: 5,
            onComplete: (correct, total) => {
              const score7 = Math.round((correct / Math.max(1, total)) * 7);
              setChordScoreOutOf7(score7);
              window.setTimeout(() => setStage('supporting-1'), 650);
            },
          }}
        />
      </div>
    );
  }

  if (stage === 'supporting-1' || stage === 'supporting-2') {
    const testIndex = stage === 'supporting-1' ? 0 : 1;
    const activeChoice = selectedSupporting[testIndex] ?? 'knowledge';
    const handleSupportingDone = (score10: number) => {
      const nextMap = { ...supportingScores, [activeChoice]: score10 };
      setSupportingScores(nextMap);
      if (stage === 'supporting-1') {
        window.setTimeout(() => setStage('supporting-2'), 700);
      } else {
        window.setTimeout(() => {
          finalizeMockExam(chordScoreOutOf7 ?? 0, nextMap);
        }, 700);
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
              Mock Exam · Step {testIndex + 2} of 3 · Supporting Test {testIndex + 1} (10 marks)
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {supportingLabels[activeChoice]}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setStage('overview')}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Exit Mock Exam
          </button>
        </div>

        {activeChoice === 'sight-reading' && (
          <TrinitySightReadingSim
            grade={grade}
            calibration={calibration}
            examMode={{ onComplete: handleSupportingDone }}
          />
        )}
        {activeChoice === 'aural' && (
          <TrinityAuralTrainer
            grade={grade}
            examMode={{ onComplete: handleSupportingDone }}
          />
        )}
        {activeChoice === 'knowledge' && (
          <TrinityKnowledgeQuiz
            grade={grade}
            examMode={{ questionCount: 5, onComplete: handleSupportingDone }}
          />
        )}
      </div>
    );
  }

  if (stage === 'report' && finalResult) {
    const bandColor =
      finalResult.band === 'Distinction'
        ? 'text-emerald-600 dark:text-emerald-400'
        : finalResult.band === 'Merit'
          ? 'text-sky-600 dark:text-sky-400'
          : finalResult.band === 'Pass'
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-rose-600 dark:text-rose-400';

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 animate-modal-pop-in">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-sky-500/10 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
              <Award className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Trinity Electronic Keyboard · {gradeMeta.title} Mock Report
              </div>
              <h3 className={`font-display text-2xl sm:text-3xl font-bold ${bandColor}`}>
                {finalResult.band}
              </h3>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="font-mono tabular-nums text-4xl font-bold text-slate-900 dark:text-white">
              {finalResult.totalScore}
              <span className="text-lg font-medium text-slate-400"> / 100</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Pass 60 · Merit 75 · Distinction 87+
            </div>
          </div>
        </div>

        {/* 3-Section Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Section 1 · 3 Pieces
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {finalResult.piecesScore} / 66
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {pieceMarkRows.filter((r) => r.completed).length} of 3 pieces recorded
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Section 2 · Technical Work
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {finalResult.technicalScore} / 14
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Exercise/Scale ({techLessonMarks}/7) + Chords ({chordScoreOutOf7 ?? 0}/7)
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Section 3 · 2 Supporting Tests
            </div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {finalResult.supportingScore} / 20
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {selectedSupporting
                .map((s) => `${supportingLabels[s].split(' ')[0]} ${supportingScores[s] ?? 0}/10`)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {finalResult.piecesScore < 45
              ? 'Tip: Complete all 3 pieces in Practice mode first to unlock up to 66 performance marks.'
              : 'Great readiness! Keep refining panel voice changes and steady tempo for Distinction.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStage('overview')}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              Back to Exam Checklist
            </button>
            <button
              type="button"
              onClick={startLiveExamFlow}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retake Mock Exam
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Overview / Exam Checklist
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              100-Mark Trinity Exam Simulator · Pass 60 · Merit 75 · Distinction 87+
            </div>
            <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
              {gradeMeta.title} Mock Exam Readiness
            </h3>
          </div>

          {prevBest && (
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">Best Mock Result</div>
              <div className="font-mono tabular-nums text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {prevBest.totalScore}/100 · {prevBest.band}
              </div>
            </div>
          )}
        </div>

        {/* Section 1: Pieces Checklist */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white">
              1. Performance Programme (3 Pieces · 66 marks)
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Current: {piecesTotal} / 66
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {pieceMarkRows.map((row) => (
              <button
                key={row.lesson.id}
                type="button"
                onClick={() => onLaunchExamLesson(row.lesson)}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-sky-500 px-3.5 py-3 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {row.lesson.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {row.completed ? `${row.marks}/22 (${row.accuracy}%)` : 'Not recorded yet · Tap to play'}
                  </div>
                </div>
                {row.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Section 2: Technical Work */}
        <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white">
              2. Technical Work (Exercise/Scale + Live Chord Check · 14 marks)
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Exercise/Scale: {techLessonMarks} / 7 · Chords: 7 live marks
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {technicals.map((t) => {
              const acc = store.progress[t.id]?.bestAccuracy ?? 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onLaunchExamLesson(t)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-sky-500 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <span>{t.title}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {acc > 0 ? `${acc}%` : 'Play'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: Choose 2 Supporting Tests */}
        <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white">
              3. Choose Your 2 Supporting Tests (20 marks total)
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Select 2 of 3
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(['sight-reading', 'aural', 'knowledge'] as SupportingChoice[]).map((choice) => {
              const active = selectedSupporting.includes(choice);
              return (
                <button
                  key={choice}
                  type="button"
                  onClick={() => toggleSupportingChoice(choice)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {supportingLabels[choice]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Launch Live Exam Button */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Runs the 5-card Chord Check plus your 2 Supporting Tests and tallies your full 100-mark Trinity scorecard.
          </p>
          <button
            type="button"
            disabled={selectedSupporting.length < 2}
            onClick={startLiveExamFlow}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Start Live Mock Exam
          </button>
        </div>
      </div>
    </div>
  );
};
