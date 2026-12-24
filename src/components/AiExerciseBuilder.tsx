import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Play,
  Sparkles,
  Square,
  Volume2,
  Wand2,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { requestGemmaCustomExercise } from '../services/gemmaService';
import { HandFilter, LearningStyle, Lesson, LessonDifficulty } from '../types/music';
import {
  formatNoteLabel,
  getIndianSaOption,
  transposeLessonForSa,
} from '../utils/musicTheory';

interface AiExerciseBuilderProps {
  learningStyle: LearningStyle;
  saPitchClass?: number;
  onLaunchLesson: (lesson: Lesson) => void;
}

export const AiExerciseBuilder: React.FC<AiExerciseBuilderProps> = ({
  learningStyle,
  saPitchClass = 10,
  onLaunchLesson,
}) => {
  const isIndian = learningStyle === 'indian';
  const saOption = useMemo(() => getIndianSaOption(saPitchClass), [saPitchClass]);

  const quickPrompts = useMemo(
    () =>
      isIndian
        ? [
            `4-bar ${saOption.shortLabel} Bilawal alankar in steps of 3 (Sa Re Ga, Re Ga Ma)`,
            'Gentle evening Raag Yaman phrase highlighting Tivra Ma and Pa landing',
            'Doubles finger drill (Sa Sa Re Re Ga Ga) resolving cleanly to Sa',
            'Pentatonic Raag Bhupali melody (Sa Re Ga Pa Dha Sa′) ascending & descending',
          ]
        : [
            '4-bar C major pop chord groove (I–V–vi–IV) for both hands',
            'Slow left-hand waltz accompaniment pattern in G major',
            'Right-hand thumb-under C major scale crossing drill (C4 to C5)',
            'Beginner blues riff in A minor at 80 BPM with steady quarter notes',
          ],
    [isIndian, saOption.shortLabel]
  );

  const [prompt, setPrompt] = useState<string>('');
  const [hand, setHand] = useState<HandFilter>(isIndian ? 'right' : 'both');
  const [difficulty, setDifficulty] = useState<LessonDifficulty>('Easy');
  const [bars, setBars] = useState<4 | 6>(4);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedLesson, setGeneratedLesson] = useState<Lesson | null>(null);
  const [isPreviewing, setIsPreviewing] = useState<boolean>(false);
  const previewTimersRef = useRef<number[]>([]);

  const stopPreview = () => {
    previewTimersRef.current.forEach((id) => window.clearTimeout(id));
    previewTimersRef.current = [];
    setIsPreviewing(false);
  };

  useEffect(() => {
    return () => stopPreview();
  }, []);

  // Reset hand default when switching between Western & Indian
  useEffect(() => {
    setHand(isIndian ? 'right' : 'both');
    setGeneratedLesson(null);
    setError(null);
    stopPreview();
  }, [isIndian]);

  const handleGenerate = async (overridePrompt?: string) => {
    const query = (overridePrompt ?? prompt).trim();
    if (query.length < 3 || isGenerating) return;
    if (overridePrompt) setPrompt(overridePrompt);

    stopPreview();
    setIsGenerating(true);
    setError(null);

    try {
      const res = await requestGemmaCustomExercise({
        prompt: query,
        learningStyle,
        hand,
        difficulty,
        saPitchClass,
        bars,
      });
      setGeneratedLesson(res.lesson);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate exercise right now.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Transpose Indian custom exercise for audio preview & swar preview ribbon
  const displayLesson = useMemo(() => {
    if (!generatedLesson) return null;
    return isIndian ? transposeLessonForSa(generatedLesson, saPitchClass) : generatedLesson;
  }, [generatedLesson, isIndian, saPitchClass]);

  const handleTogglePreview = () => {
    if (isPreviewing) {
      stopPreview();
      return;
    }
    if (!displayLesson) return;

    setIsPreviewing(true);
    const msPerBeat = (60 / Math.max(45, displayLesson.tempoBpm)) * 1000;
    const stepsToPlay = displayLesson.steps.slice(0, 28);

    stepsToPlay.forEach((step, idx) => {
      const delayMs = Math.round(step.beat * msPerBeat);
      const timerId = window.setTimeout(() => {
        const durSec = Math.max(0.22, (step.duration * msPerBeat) / 1000 * 0.9);
        for (const n of step.notes) {
          void pianoSynth.playNote(n.midi, durSec, n.hand === 'left' ? 0.55 : 0.72);
        }
        if (idx === stepsToPlay.length - 1) {
          const endTimer = window.setTimeout(() => setIsPreviewing(false), Math.round(durSec * 1000) + 120);
          previewTimersRef.current.push(endTimer);
        }
      }, delayMs);
      previewTimersRef.current.push(timerId);
    });
  };

  const accentBtn = isIndian
    ? 'bg-amber-600 hover:bg-amber-500 text-white'
    : 'bg-sky-600 hover:bg-sky-500 text-white';
  const accentText = isIndian
    ? 'text-amber-600 dark:text-amber-400'
    : 'text-sky-600 dark:text-sky-400';

  return (
    <section
      aria-label="Custom exercise and alankar builder"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${accentText}`}>
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            Gemma 4 Custom Composer
          </div>
          <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
            {isIndian
              ? 'Custom Alankar & Raag Phrase Builder'
              : 'Custom Exercise & Groove Builder'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {isIndian
              ? `Describe any alankar, taan, or Raag phrase in plain words—Gemma composes a playable lesson at Sa = ${saOption.fullLabel} ready for Practice Studio.`
              : 'Describe any scale drill, left-hand groove, or chord progression—Gemma composes a playable lesson with fingerings ready for Practice Studio.'}
          </p>
        </div>
      </div>

      {/* Prompt Input + Generate Button */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleGenerate();
        }}
        className="space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={320}
            placeholder={
              isIndian
                ? `e.g., 4-bar ${saOption.shortLabel} Bilawal steps-of-3 alankar ending on Sa`
                : 'e.g., 4-bar C major pop chord groove for both hands at 84 BPM'
            }
            aria-label="Describe the custom exercise you want to generate"
            className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isGenerating || prompt.trim().length < 3}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${accentBtn}`}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Composing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Generate Exercise
              </>
            )}
          </button>
        </div>

        {/* Compact Options Row */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <div className="inline-flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Hand:</span>
            {(['right', 'left', 'both'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHand(h)}
                className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                  hand === h
                    ? isIndian
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                }`}
              >
                {h === 'right' ? 'Right' : h === 'left' ? 'Left' : 'Both'}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Level:</span>
            {(['Easy', 'Medium', 'Hard'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficulty(lvl)}
                className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                  difficulty === lvl
                    ? isIndian
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Length:</span>
            {([4, 6] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBars(b)}
                className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                  bars === b
                    ? isIndian
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                }`}
              >
                {b} bars
              </button>
            ))}
          </div>
        </div>

        {/* Curated Quick-Prompt Ideas */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
            Try:
          </span>
          {quickPrompts.map((idea) => (
            <button
              key={idea}
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerate(idea)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-300 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer text-left"
            >
              {idea}
            </button>
          ))}
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Generated Playable Exercise Preview Card */}
      {generatedLesson && displayLesson && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/[0.05] dark:bg-emerald-950/20 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <span className="font-sans font-semibold text-emerald-600 dark:text-emerald-400">
                  Ready to Play
                </span>
                <span aria-hidden="true">·</span>
                <span>{generatedLesson.tempoBpm} BPM</span>
                <span aria-hidden="true">·</span>
                <span>{generatedLesson.steps.length} steps</span>
                <span aria-hidden="true">·</span>
                <span>
                  {generatedLesson.defaultHands === 'both'
                    ? 'Both Hands'
                    : generatedLesson.defaultHands === 'left'
                      ? 'Left Hand'
                      : 'Right Hand'}
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {generatedLesson.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {generatedLesson.description}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                Coach Tip: {generatedLesson.tip}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleTogglePreview}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-sky-500 whitespace-nowrap cursor-pointer"
              >
                {isPreviewing ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current text-rose-500" />
                    Stop Preview
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                    Preview Audio
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopPreview();
                  onLaunchLesson(generatedLesson);
                }}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play in Studio
              </button>
            </div>
          </div>

          {/* Note / Swar Sequence Preview Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-emerald-500/20">
            {displayLesson.steps.slice(0, 14).map((step) => {
              const label = step.notes
                .map((n) =>
                  formatNoteLabel(
                    n.midi,
                    isIndian ? 'sargam' : 'western',
                    isIndian && (saPitchClass === 10 || saPitchClass === 3 || saPitchClass === 8),
                    !isIndian,
                    saPitchClass
                  )
                )
                .join('+');
              return (
                <span
                  key={step.id}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-mono text-slate-700 dark:text-slate-200"
                >
                  <span>{label}</span>
                  <span className="text-[9px] text-slate-400">
                    F{step.notes[0]?.finger ?? 1}
                  </span>
                </span>
              );
            })}
            {displayLesson.steps.length > 14 && (
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                +{displayLesson.steps.length - 14} more
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
