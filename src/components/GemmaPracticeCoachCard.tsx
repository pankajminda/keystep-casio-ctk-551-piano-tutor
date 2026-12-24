import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  GemmaCoachRequest,
  GemmaCoachResponse,
  requestGemmaPracticeCoach,
} from '../services/gemmaService';

interface GemmaPracticeCoachCardProps {
  requestPayload: GemmaCoachRequest;
  onRunAction: (actionType: 'loop-tricky' | 'slow-hands' | 'full-tempo' | 'next-lesson') => void;
}

export const GemmaPracticeCoachCard: React.FC<GemmaPracticeCoachCardProps> = ({
  requestPayload,
  onRunAction,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GemmaCoachResponse | null>(null);

  // Reset coaching output whenever a new lesson or new take completes
  useEffect(() => {
    setResult(null);
    setError(null);
    setLoading(false);
  }, [
    requestPayload.lessonTitle,
    requestPayload.accuracy,
    requestPayload.mistakes,
    requestPayload.handFilter,
    requestPayload.speed,
  ]);

  const handleAskCoach = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await requestGemmaPracticeCoach(requestPayload);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Gemma Practice Coach.');
    } finally {
      setLoading(false);
    }
  };

  const isIndian = requestPayload.learningStyle === 'indian';

  return (
    <div
      className={`mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5`}
    >
      {!result && !loading && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3.5 py-2.5">
          <div className="min-w-0">
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                isIndian
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-sky-600 dark:text-sky-400'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Gemma 4 Smart Practice Coach
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Get tailored fingering, hand balance, and measure-by-measure feedback for this take.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleAskCoach()}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isIndian
                ? 'bg-amber-600 hover:bg-amber-500'
                : 'bg-sky-600 hover:bg-sky-500'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Coach This Take
          </button>
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-sky-500 shrink-0" aria-hidden="true" />
          <span>Analyzing your take with Gemma 4…</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs text-rose-700 dark:text-rose-300"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleAskCoach()}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {result && (
        <div
          className={`rounded-xl border p-3.5 space-y-2.5 ${
            isIndian
              ? 'border-amber-500/35 bg-amber-500/[0.05] dark:bg-amber-950/20'
              : 'border-sky-500/35 bg-sky-500/[0.05] dark:bg-sky-950/20'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                  isIndian
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-sky-600 dark:text-sky-400'
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Gemma 4 Coach Feedback
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                {result.headline}
              </p>
            </div>
          </div>

          <ul className="space-y-1">
            {result.tips.map((tip, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
              >
                <CheckCircle2
                  className="h-3.5 w-3.5 mt-0.5 text-emerald-500 shrink-0"
                  aria-hidden="true"
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>

          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={() => onRunAction(result.recommendedAction.actionType)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer ${
                isIndian
                  ? 'bg-amber-600 hover:bg-amber-500'
                  : 'bg-sky-600 hover:bg-sky-500'
              }`}
            >
              <span>{result.recommendedAction.label}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
