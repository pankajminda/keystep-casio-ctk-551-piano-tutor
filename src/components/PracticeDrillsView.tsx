import React, { useMemo, useState } from 'react';
import {
  Dices,
  Eye,
  Hand as HandIcon,
  Layers,
  Play,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react';
import { HandFilter, LearnerStore, Lesson } from '../types/music';
import {
  buildAdaptiveConfigFromProgress,
  ChordStyle,
  DrillCategory,
  DrillComplexity,
  DrillConfig,
  DrillKeySig,
  generateDrillLesson,
  getDailySeed,
} from '../utils/drillGenerator';
import { AiExerciseBuilder } from './AiExerciseBuilder';

interface PracticeDrillsViewProps {
  store: LearnerStore;
  onStartDrill: (lesson: Lesson, config: DrillConfig) => void;
  onLaunchCustomLesson?: (lesson: Lesson) => void;
}

const KEY_SIGNATURES: DrillKeySig[] = ['C Major', 'G Major (1♯)', 'F Major (1♭)', 'A Minor'];

export const PracticeDrillsView: React.FC<PracticeDrillsViewProps> = ({
  store,
  onStartDrill,
  onLaunchCustomLesson,
}) => {
  const [category, setCategory] = useState<DrillCategory>('sightReading');
  const [keySignature, setKeySignature] = useState<DrillKeySig>('C Major');
  const [hand, setHand] = useState<HandFilter>('right');
  const [complexity, setComplexity] = useState<DrillComplexity>('beginner');
  const [chordStyle, setChordStyle] = useState<ChordStyle>('broken');
  const [stepCount, setStepCount] = useState<12 | 20 | 28>(20);
  const [dailyShuffleOffset, setDailyShuffleOffset] = useState(0);

  const adaptive = useMemo(() => buildAdaptiveConfigFromProgress(store), [store]);

  const dailyCards = useMemo(() => {
    const configs: {
      id: string;
      label: string;
      icon: React.ReactNode;
      description: string;
      config: DrillConfig;
    }[] = [
      {
        id: 'daily-sight',
        label: 'Daily Sight-Reading Sprint',
        icon: <Eye className="h-4 w-4 text-sky-500" />,
        description: 'Fresh melody generated for today—train your eyes to read directly onto the CTK-551 keys.',
        config: {
          category: 'sightReading',
          keySignature: KEY_SIGNATURES[(new Date().getDate() + dailyShuffleOffset) % KEY_SIGNATURES.length],
          hand: 'right',
          complexity: 'developing',
          chordStyle: 'block',
          stepCount: 20,
          seed: getDailySeed(1 + dailyShuffleOffset),
        },
      },
      {
        id: 'daily-agility',
        label: 'Daily Finger-Agility Warm-Up',
        icon: <Zap className="h-4 w-4 text-amber-500" />,
        description: 'Even five-finger Hanon & broken-third patterns to loosen up before songs.',
        config: {
          category: 'fingerAgility',
          keySignature: 'C Major',
          hand: 'both',
          complexity: 'developing',
          chordStyle: 'block',
          stepCount: 20,
          seed: getDailySeed(2 + dailyShuffleOffset),
        },
      },
      {
        id: 'daily-chords',
        label: 'Daily Chord-Transition Trainer',
        icon: <Layers className="h-4 w-4 text-emerald-500" />,
        description: 'Practice landing smooth harmonic changes cleanly in the Casio CTK-551 midrange.',
        config: {
          category: 'chordTransitions',
          keySignature: KEY_SIGNATURES[(new Date().getDate() + 1 + dailyShuffleOffset) % KEY_SIGNATURES.length],
          hand: 'left',
          complexity: 'developing',
          chordStyle: dailyShuffleOffset % 2 === 0 ? 'broken' : 'inversions',
          stepCount: 20,
          seed: getDailySeed(3 + dailyShuffleOffset),
        },
      },
    ];

    return configs.map((c) => ({
      ...c,
      previewLesson: generateDrillLesson(c.config),
    }));
  }, [dailyShuffleOffset]);

  const handleLaunchCustom = () => {
    const customConfig: DrillConfig = {
      category,
      keySignature,
      hand: category === 'chordTransitions' && chordStyle === 'broken' ? 'left' : hand,
      complexity,
      chordStyle,
      stepCount,
      seed: Math.floor(Date.now() % 1000000),
    };
    const lesson = generateDrillLesson(customConfig);
    onStartDrill(lesson, customConfig);
  };

  const handleLaunchAdaptive = () => {
    const cfg: DrillConfig = {
      ...adaptive.config,
      seed: getDailySeed(99 + dailyShuffleOffset),
    };
    const lesson = generateDrillLesson(cfg);
    onStartDrill(lesson, cfg);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Unlimited Practice Drills
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Fresh sight-reading, finger-agility, and chord-transition patterns generated every day
            and on demand—all scored in real time through your Casio CTK-551 microphone.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
          <span>{store.drillsCompleted} drills completed</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setDailyShuffleOffset((n) => n + 1)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 font-sans text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5 text-sky-500" />
            Refresh Today’s Set
          </button>
        </div>
      </div>

      {/* Gemma 4 Custom Exercise & Groove Builder */}
      {onLaunchCustomLesson && (
        <AiExerciseBuilder
          learningStyle="western"
          onLaunchLesson={onLaunchCustomLesson}
        />
      )}

      {/* Adaptive Personalized Daily Drill */}
      <section className="rounded-2xl border border-sky-500/40 bg-white dark:bg-slate-900 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400">
            <Sparkles className="h-3.5 w-3.5" />
            Adaptive Daily Focus · Based on your progress
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {adaptive.config.category === 'sightReading'
              ? 'Adaptive Sight-Reading Workout'
              : adaptive.config.category === 'fingerAgility'
                ? 'Adaptive Finger Precision Drill'
                : 'Adaptive Chord Transition Builder'}{' '}
            · {adaptive.config.keySignature}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {adaptive.rationale}
          </p>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-1">
            {adaptive.config.stepCount} steps ·{' '}
            {adaptive.config.hand === 'both'
              ? 'Both Hands'
              : adaptive.config.hand === 'left'
                ? 'Left Hand'
                : 'Right Hand'}{' '}
            · Fresh pattern daily
          </div>
        </div>

        <button
          type="button"
          onClick={handleLaunchAdaptive}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 text-sm font-semibold text-white hover:bg-sky-500 transition-colors shrink-0 cursor-pointer"
        >
          <Play className="h-4 w-4 fill-current" />
          Start Adaptive Drill
        </button>
      </section>

      {/* Today's 3 Fresh Daily Drills */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Today’s Generated Set
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Automatically refreshes every day
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 landscape-phone:grid-cols-3 gap-4">
          {dailyCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onStartDrill(card.previewLesson, card.config)}
              className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between hover:border-sky-400 dark:hover:border-sky-600 transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    {card.icon}
                    {card.config.keySignature}
                  </span>
                  <span className="font-mono tabular-nums">
                    {card.previewLesson.steps.length} steps
                  </span>
                </div>

                <h3 className="mt-2.5 text-base font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  {card.label}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {card.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-sky-600 dark:text-sky-400">
                <span>{card.previewLesson.title}</span>
                <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Custom Unlimited Drill Generator */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Custom Endless Drill Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pick any skill, key signature, and hand combination to spin up an instant new pattern.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-slate-400">
            <Dices className="h-4 w-4 text-sky-500" />
            Infinite variations
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 landscape-phone:grid-cols-2 gap-6 landscape-phone:gap-4">
          {/* Exercise Type */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              1. Drill Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'sightReading', label: 'Sight-Reading' },
                  { id: 'fingerAgility', label: 'Finger Agility' },
                  { id: 'chordTransitions', label: 'Chords' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    category === opt.id
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Key Signature */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              2. Key Signature
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {KEY_SIGNATURES.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKeySignature(k)}
                  className={`min-h-[42px] px-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    keySignature === k
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          {/* Hand Focus OR Chord Style */}
          {category === 'chordTransitions' ? (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                3. Chord Voicing Style
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'block', label: 'Block Triads' },
                    { id: 'inversions', label: 'Inversions' },
                    { id: 'broken', label: 'Broken Arpeggios' },
                  ] as const
                ).map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setChordStyle(style.id)}
                    className={`min-h-[42px] px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      chordStyle === style.id
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <HandIcon className="h-3.5 w-3.5 text-slate-400" />
                3. Hand Focus
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'right', label: 'Right Hand' },
                    { id: 'left', label: 'Left Hand' },
                    { id: 'both', label: 'Both Hands' },
                  ] as const
                ).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setHand(h.id)}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      hand === h.id
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Complexity & Length */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                4. Complexity
              </label>
              <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1">
                {(
                  [
                    { id: 'beginner', label: 'Easy' },
                    { id: 'developing', label: 'Medium' },
                    { id: 'twoHand', label: 'Hard' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setComplexity(c.id)}
                    className={`flex-1 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      complexity === c.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                5. Length
              </label>
              <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1 font-mono tabular-nums">
                {([12, 20, 28] as const).map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() => setStepCount(len)}
                    className={`flex-1 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      stepCount === len
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tip: Inside Practice Studio, toggle <strong>Notes</strong> off for pure staff sight-reading practice.
          </p>
          <button
            type="button"
            onClick={handleLaunchCustom}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-sky-600 px-6 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors shrink-0 cursor-pointer"
          >
            <Dices className="h-4 w-4" />
            Generate & Start Drill
          </button>
        </div>
      </section>
    </div>
  );
};
