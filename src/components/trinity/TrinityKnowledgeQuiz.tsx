import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, RefreshCw, XCircle } from 'lucide-react';
import { pianoSynth } from '../../audio/pianoSynth';
import {
  TRINITY_KNOWLEDGE_BANK,
  TrinityKnowledgeQuestion,
} from '../../data/trinitySyllabus';
import { TrinityGradeId } from '../../types/music';

interface TrinityKnowledgeQuizProps {
  grade: TrinityGradeId;
  onScoreRecorded?: (scoreOutOf10: number) => void;
  examMode?: {
    questionCount?: number;
    onComplete: (scoreOutOf10: number) => void;
  };
}

function pickQuestions(
  bank: TrinityKnowledgeQuestion[],
  count: number
): TrinityKnowledgeQuestion[] {
  const copy = [...bank];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export const TrinityKnowledgeQuiz: React.FC<TrinityKnowledgeQuizProps> = ({
  grade,
  onScoreRecorded,
  examMode,
}) => {
  const bank = TRINITY_KNOWLEDGE_BANK[grade];
  const targetCount = examMode?.questionCount ?? Math.min(6, bank.length);

  const [questions, setQuestions] = useState<TrinityKnowledgeQuestion[]>(() =>
    pickQuestions(bank, targetCount)
  );
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const freshBank = TRINITY_KNOWLEDGE_BANK[grade];
    setQuestions(pickQuestions(freshBank, Math.min(targetCount, freshBank.length)));
    setIdx(0);
    setPicked(null);
    setCorrectCount(0);
    setFinished(false);
  }, [grade, targetCount]);

  const activeQ = questions[idx];

  const handleChoose = (optIdx: number) => {
    if (!activeQ || picked !== null) return;
    setPicked(optIdx);
    if (optIdx === activeQ.correctIndex) {
      setCorrectCount((c) => c + 1);
      pianoSynth.playNote(72, 0.3, 0.72);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      const scoreOutOf10 = Math.round((correctCount / Math.max(1, questions.length)) * 10);
      setFinished(true);
      if (scoreOutOf10 >= 7) pianoSynth.playSuccessChime();
      onScoreRecorded?.(scoreOutOf10);
      examMode?.onComplete(scoreOutOf10);
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  };

  const handleRestart = () => {
    setQuestions(pickQuestions(bank, targetCount));
    setIdx(0);
    setPicked(null);
    setCorrectCount(0);
    setFinished(false);
  };

  const finalScore10 = Math.round((correctCount / Math.max(1, questions.length)) * 10);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900 dark:text-white">
            Musical Knowledge Quiz
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Question {Math.min(idx + 1, questions.length)} / {questions.length}
          </span>
        </div>
        <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
          {correctCount} correct
        </span>
      </div>

      {finished ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              Musical Knowledge: {finalScore10} / 10
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {correctCount} of {questions.length} exam questions answered accurately
            </p>
          </div>
          {!examMode && (
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Practice Another Quiz
            </button>
          )}
        </div>
      ) : activeQ ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div>
            <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
              {activeQ.topic}
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              {activeQ.prompt}
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {activeQ.options.map((opt, optIdx) => {
              const isPicked = picked === optIdx;
              const isCorrect = optIdx === activeQ.correctIndex;
              let style =
                'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-sky-400 text-slate-800 dark:text-slate-200';
              if (picked !== null) {
                if (isCorrect) {
                  style =
                    'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                } else if (isPicked) {
                  style = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                } else {
                  style =
                    'border-slate-200 dark:border-slate-800 opacity-55 text-slate-500 dark:text-slate-400';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => handleChoose(optIdx)}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${style}`}
                >
                  <span>{opt}</span>
                  {picked !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
                  )}
                  {picked !== null && isPicked && !isCorrect && (
                    <XCircle className="h-4 w-4 text-rose-500 shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
                {activeQ.explanation}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {idx + 1 >= questions.length ? 'See Final Score' : 'Next Question'}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
