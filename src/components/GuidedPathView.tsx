import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Mic,
  Play,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import {
  getActiveGuidedStep,
  getPhasesForStyle,
  GuidedPathStep,
  GuidedStepAction,
  isGuidedStepCompleted,
  markGuidedMilestoneVisited,
  WesternTrackId,
} from '../data/guidedPath';
import { LearnerStore, LearningStyle } from '../types/music';
import { WesternCoursesSection } from './WesternCoursesSection';

interface GuidedPathViewProps {
  store: LearnerStore;
  learningStyle?: LearningStyle;
  westernTrack?: WesternTrackId;
  onChangeWesternTrack?: (track: WesternTrackId) => void;
  savedLessonIds?: string[];
  onToggleSaveLesson?: (lessonId: string) => void;
  onExecuteAction: (
    action: GuidedStepAction,
    dailySlot?: 'warmup' | 'main' | 'finale',
    stepId?: string,
    options?: { isCheckpoint?: boolean }
  ) => void;
  onSelectStartingPhase: (phase: 1 | 2 | 3 | 4 | 5) => void;
  onOpenCalibration: () => void;
}

const KIND_LABELS: Record<GuidedPathStep['kind'], string> = {
  lesson: 'Core Lesson',
  'reward-song': 'Reward Repertoire',
  'trinity-piece': 'Trinity Piece',
  'trinity-tech': 'Trinity Technical',
  'trinity-drill': 'Trinity Chord Drill',
  'trinity-supporting': 'Trinity Supporting Test',
  'trinity-mock': 'Trinity Mock Exam',
  'sheet-trainer': 'Notation Academy',
  'studio-clinic': 'Studio Clinic',
};

const WESTERN_STARTING_CHOICES: { phase: 1 | 2 | 3 | 4; label: string; detail: string }[] = [
  { phase: 1, label: 'Complete Beginner', detail: 'Start from Middle C, posture & 5-finger tunes' },
  { phase: 2, label: 'Know Right Hand', detail: 'Start at Scales, Fingering & Black Keys (Phase 2)' },
  { phase: 3, label: 'Ready for Chords', detail: 'Start at Left Hand & Trinity Initial (Phase 3)' },
  { phase: 4, label: 'Play Basic Chords', detail: 'Start at Two Hands & Grade 1 (Phase 4)' },
];

const INDIAN_STARTING_CHOICES: { phase: 1 | 2 | 3 | 4; label: string; detail: string }[] = [
  { phase: 1, label: 'Complete Beginner', detail: 'Start from Sa–Pa, Shuddha Saptak & Lipi' },
  { phase: 2, label: 'Know Shuddha Swaras', detail: 'Start at Core Alankars, Taal & Speed (Phase 2)' },
  { phase: 3, label: 'Fluent Alankars', detail: 'Start at 10 Thaats, Komal Swaras & Ornaments (Phase 3)' },
  { phase: 4, label: 'Ready for Raags', detail: 'Start at Bhupali, Yaman & Devotional Bhajans (Phase 4)' },
];

export const GuidedPathView: React.FC<GuidedPathViewProps> = ({
  store,
  learningStyle = 'western',
  westernTrack = 'complete',
  onChangeWesternTrack,
  savedLessonIds = [],
  onToggleSaveLesson,
  onExecuteAction,
  onSelectStartingPhase,
  onOpenCalibration,
}) => {
  const isIndian = learningStyle === 'indian';
  const isChordFastTrack = !isIndian && westernTrack === 'chord-21-day';
  const phases = useMemo(
    () => getPhasesForStyle(learningStyle, westernTrack),
    [learningStyle, westernTrack]
  );
  const [milestoneTick, setMilestoneTick] = useState(0);

  const activeInfo = useMemo(
    () => getActiveGuidedStep(store, learningStyle, westernTrack),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, learningStyle, westernTrack, milestoneTick]
  );

  const [expandedPhases, setExpandedPhases] = useState<Set<number>>(
    () => new Set([activeInfo.phase.id])
  );
  const [showLevelPicker, setShowLevelPicker] = useState(false);
  const [hasChosenTrack, setHasChosenTrack] = useState<boolean>(() => {
    try {
      if (localStorage.getItem('keystep_western_track_v1') !== null) return true;
    } catch {
      // ignore storage errors
    }
    return Boolean(store.guidedPath?.onboarded) || Object.keys(store.progress).length > 0;
  });
  const [showTrackPicker, setShowTrackPicker] = useState(false);

  // Keep active phase expanded when switching traditions or tracks
  useEffect(() => {
    setExpandedPhases(new Set([activeInfo.phase.id]));
  }, [learningStyle, westernTrack, activeInfo.phase.id]);

  const isBrandNew =
    !isChordFastTrack &&
    !store.guidedPath?.onboarded &&
    activeInfo.completedSteps === 0 &&
    Object.keys(store.progress).length === 0;

  const togglePhase = (phaseId: number) => {
    setExpandedPhases((prev) => {
      const next = new Set(prev);
      if (next.has(phaseId)) {
        next.delete(phaseId);
      } else {
        next.add(phaseId);
      }
      return next;
    });
  };

  const handleLaunchStep = (
    action: GuidedStepAction,
    dailySlot?: 'warmup' | 'main' | 'finale',
    stepId?: string
  ) => {
    if (stepId && (action.type === 'sheet-trainer' || action.type === 'studio')) {
      markGuidedMilestoneVisited(stepId);
      setMilestoneTick((t) => t + 1);
    }
    onExecuteAction(action, dailySlot, stepId);
  };

  const startingChoices = isIndian ? INDIAN_STARTING_CHOICES : WESTERN_STARTING_CHOICES;

  const handleSelectWesternTrack = (track: WesternTrackId) => {
    onChangeWesternTrack?.(track);
    setHasChosenTrack(true);
    setShowTrackPicker(false);
  };

  const shouldShowTrackCards = !isIndian && Boolean(onChangeWesternTrack) && (!hasChosenTrack || showTrackPicker);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Western Track Selector: shown only before a path is chosen, or when user taps "Switch Track" */}
      {shouldShowTrackCards && (
        <section
          aria-label="Choose Western learning track"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {hasChosenTrack ? 'Switch Learning Track' : 'Choose Your Learning Track'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your progress is saved separately for both tracks — switch anytime.
              </p>
            </div>
            {hasChosenTrack && (
              <button
                type="button"
                onClick={() => setShowTrackPicker(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Close
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSelectWesternTrack('complete')}
              aria-pressed={!isChordFastTrack}
              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                !isChordFastTrack
                  ? 'border-sky-500/60 bg-sky-500/[0.04] dark:bg-sky-500/[0.08]'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-semibold ${
                    !isChordFastTrack
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  6 Short Courses · 1-Sitting Units
                </span>
                {!isChordFastTrack && (
                  <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                    Active Track
                  </span>
                )}
              </div>
              <div className="mt-1 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Complete Piano Courses
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                First steps, scales, chords, two hands, pieces &amp; Trinity prep — with unit checkpoints.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectWesternTrack('chord-21-day')}
              aria-pressed={isChordFastTrack}
              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                isChordFastTrack
                  ? 'border-sky-500/60 bg-sky-500/[0.04] dark:bg-sky-500/[0.08]'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-semibold ${
                    isChordFastTrack
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  3 Weeks · Chord-First Method
                </span>
                {isChordFastTrack && (
                  <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                    Active Track
                  </span>
                )}
              </div>
              <div className="mt-1 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                21-Day Pop &amp; Chords Fast Track
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Chord formulas (4+3 / 3+4), smooth zero-jump inversions, sustain pedal timing &amp; live lead sheets.
              </p>
            </button>
          </div>
        </section>
      )}

      {/* Western Modular Courses (6 short courses -> 1-sitting units -> Checkpoints) */}
      {!isIndian && !isChordFastTrack ? (
        <WesternCoursesSection
          store={store}
          savedLessonIds={savedLessonIds}
          onToggleSaveLesson={(id) => onToggleSaveLesson?.(id)}
          onExecuteAction={onExecuteAction}
          onOpenTrackPicker={
            onChangeWesternTrack && hasChosenTrack
              ? () => setShowTrackPicker((v) => !v)
              : undefined
          }
        />
      ) : (
      <>
      {/* First-Visit Quick Level Setup (auto-shown once for brand-new learners, or when toggled) */}
      {(isBrandNew || (showLevelPicker && !isChordFastTrack)) && (
        <section
          className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
            isIndian
              ? 'border-amber-500/30 bg-amber-500/[0.04] dark:bg-amber-500/[0.06]'
              : 'border-sky-500/30 bg-sky-500/[0.04] dark:bg-sky-500/[0.06]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {isBrandNew ? 'Welcome! Where should we begin?' : 'Adjust Your Starting Phase'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {isIndian
                  ? 'Pick your current Hindustani Riyaz comfort level—KeyStep will sequence every Swar, Alankar, Thaat, and Raag from there.'
                  : 'Pick your current comfort level—KeyStep will automatically guide every lesson, clinic, and reward song from there.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!store.calibration.verifiedMiddleC && (
                <button
                  type="button"
                  onClick={onOpenCalibration}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 whitespace-nowrap cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                  Setup Mic First
                </button>
              )}
              {showLevelPicker && (
                <button
                  type="button"
                  onClick={() => setShowLevelPicker(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Close
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {startingChoices.map((choice) => {
              const selected =
                (store.guidedPath?.startingPhase ?? 1) === choice.phase &&
                store.guidedPath?.onboarded;
              return (
                <button
                  key={choice.phase}
                  type="button"
                  onClick={() => {
                    onSelectStartingPhase(choice.phase);
                    setExpandedPhases(new Set([choice.phase]));
                    setShowLevelPicker(false);
                  }}
                  className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? isIndian
                        ? 'border-amber-500 bg-white dark:bg-slate-900'
                        : 'border-sky-500 bg-white dark:bg-slate-900'
                      : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 hover:border-slate-400'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {choice.label}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {choice.detail}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Guided Roadmap */}
      <section aria-label="Learning roadmap" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {isIndian
                ? 'Hindustani Riyaz Roadmap'
                : isChordFastTrack
                  ? '21-Day Pop & Chords Fast Track'
                  : 'Your Piano Roadmap'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                {activeInfo.completedSteps} / {activeInfo.totalSteps}
              </span>{' '}
              steps completed
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {!isIndian && onChangeWesternTrack && hasChosenTrack && (
              <button
                type="button"
                onClick={() => setShowTrackPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isChordFastTrack ? '21-Day Pop Track' : 'Complete Path'} · Switch
                </span>
              </button>
            )}
            {!isBrandNew && !isChordFastTrack && (
              <button
                type="button"
                onClick={() => setShowLevelPicker((v) => !v)}
                className={`inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap cursor-pointer ${
                  isIndian
                    ? 'hover:text-amber-600 dark:hover:text-amber-400'
                    : 'hover:text-sky-600 dark:hover:text-sky-400'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Level (Phase {store.guidedPath?.startingPhase ?? 1})
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {phases.map((phase) => {
            const doneInPhase = phase.steps.filter((s) => isGuidedStepCompleted(s, store)).length;
            const isExpanded = expandedPhases.has(phase.id);
            const isCurrentPhase = activeInfo.phase.id === phase.id;
            const phaseComplete = doneInPhase === phase.steps.length;

            return (
              <div
                key={phase.id}
                className={`rounded-2xl border bg-white dark:bg-slate-900 overflow-hidden transition-colors ${
                  isCurrentPhase
                    ? isIndian
                      ? 'border-amber-500/45'
                      : 'border-sky-500/45'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => togglePhase(phase.id)}
                  aria-expanded={isExpanded}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{phase.timeframe}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {doneInPhase}/{phase.steps.length} complete
                      </span>
                      {isCurrentPhase && !phaseComplete && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              isIndian
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-sky-600 dark:text-sky-400'
                            }`}
                          >
                            {isChordFastTrack ? 'Current Week' : 'Current Phase'}
                          </span>
                        </>
                      )}
                      {phaseComplete && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            Completed
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      {phase.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {phase.subtitle}
                    </p>
                  </div>

                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  )}
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
                    {phase.steps.map((step, idx) => {
                      const done = isGuidedStepCompleted(step, store);
                      const isNextUp = activeInfo.step.id === step.id;
                      const lessonProg =
                        step.action.type === 'lesson' && step.action.lessonId
                          ? store.progress[step.action.lessonId]
                          : undefined;

                      return (
                        <div
                          key={step.id}
                          className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isNextUp
                              ? isIndian
                                ? 'bg-amber-500/[0.05] dark:bg-amber-500/[0.08]'
                                : 'bg-sky-500/[0.05] dark:bg-sky-500/[0.08]'
                              : ''
                          }`}
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div
                              className={`mt-0.5 h-6 w-6 rounded-full flex items-center justify-center text-xs font-mono tabular-nums font-semibold shrink-0 ${
                                done
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : isNextUp
                                    ? isIndian
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-sky-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {done ? (
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                idx + 1
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <span
                                  className={
                                    step.kind === 'reward-song'
                                      ? 'font-medium text-amber-600 dark:text-amber-400'
                                      : step.kind === 'sheet-trainer' ||
                                          step.kind === 'studio-clinic' ||
                                          step.kind.startsWith('trinity')
                                        ? isIndian
                                          ? 'font-medium text-amber-600 dark:text-amber-400'
                                          : 'font-medium text-sky-600 dark:text-sky-400'
                                        : ''
                                  }
                                >
                                  {KIND_LABELS[step.kind]}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{step.estMinutes} min</span>
                                {isNextUp && !done && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={`font-semibold ${
                                        isIndian
                                          ? 'text-amber-600 dark:text-amber-400'
                                          : 'text-sky-600 dark:text-sky-400'
                                      }`}
                                    >
                                      Up Next
                                    </span>
                                  </>
                                )}
                              </div>
                              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                {step.title}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {step.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 pl-9 sm:pl-0 shrink-0">
                            {lessonProg?.completed && (
                              <span className="inline-flex items-center gap-0.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {[1, 2, 3].map((s) => (
                                  <Star
                                    key={s}
                                    className={`h-3 w-3 ${
                                      s <= lessonProg.stars
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-300 dark:text-slate-700'
                                    }`}
                                    aria-hidden="true"
                                  />
                                ))}
                                <span className="ml-1">{lessonProg.bestAccuracy}%</span>
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                handleLaunchStep(
                                  step.action,
                                  isNextUp ? 'main' : undefined,
                                  step.id
                                )
                              }
                              className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                                isNextUp && !done
                                  ? isIndian
                                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                                  : isIndian
                                    ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400'
                                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400'
                              }`}
                            >
                              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                              {done ? 'Replay' : isNextUp ? 'Start Step' : 'Open'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      </>
      )}
    </div>
  );
};
