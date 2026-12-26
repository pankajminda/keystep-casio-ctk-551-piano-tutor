import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Flag,
  Play,
  RotateCcw,
  Star,
} from 'lucide-react';
import {
  CHECKPOINT_ACCURACY_THRESHOLD,
  CourseLevel,
  CourseStep,
  getCourseProgress,
  getCourseStepMastery,
  getDueReviewItems,
  getRecommendedCourseAndStep,
  getUnitProgress,
  PASS_ACCURACY_THRESHOLD,
  PianoCourse,
  WESTERN_COURSES,
} from '../data/westernCourses';
import { GuidedStepAction, markGuidedMilestoneVisited } from '../data/guidedPath';
import { LearnerStore } from '../types/music';

interface WesternCoursesSectionProps {
  store: LearnerStore;
  savedLessonIds: string[];
  onToggleSaveLesson: (lessonId: string) => void;
  onExecuteAction: (
    action: GuidedStepAction,
    dailySlot?: 'warmup' | 'main' | 'finale',
    stepId?: string,
    options?: { isCheckpoint?: boolean }
  ) => void;
  onOpenTrackPicker?: () => void;
}

const COURSE_LEVEL_ORDER: CourseLevel[] = ['Beginner', 'Intermediate', 'Repertoire & Exams'];

export const WesternCoursesSection: React.FC<WesternCoursesSectionProps> = ({
  store,
  savedLessonIds,
  onToggleSaveLesson,
  onExecuteAction,
  onOpenTrackPicker,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [milestoneTick, setMilestoneTick] = useState(0);

  const recommended = useMemo(
    () => getRecommendedCourseAndStep(store),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, milestoneTick]
  );

  const dueReviews = useMemo(() => getDueReviewItems(store, 4), [store]);

  const savedSet = useMemo(() => new Set(savedLessonIds), [savedLessonIds]);

  const activeCourse: PianoCourse | null = useMemo(
    () => WESTERN_COURSES.find((c) => c.id === selectedCourseId) ?? null,
    [selectedCourseId]
  );

  const launchStep = (step: CourseStep, isMain = false) => {
    if (step.action.type === 'sheet-trainer' || step.action.type === 'studio') {
      markGuidedMilestoneVisited(step.id);
      setMilestoneTick((t) => t + 1);
    }
    onExecuteAction(step.action, isMain ? 'main' : undefined, step.id, {
      isCheckpoint: Boolean(step.isCheckpoint),
    });
  };

  // =========================================================================
  // COURSE DETAIL VIEW (Units -> 4-6 single-sitting steps + Checkpoint)
  // =========================================================================
  if (activeCourse) {
    const courseProg = getCourseProgress(activeCourse, store);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedCourseId(null)}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All {WESTERN_COURSES.length} Courses
          </button>

          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {courseProg.passedSteps}/{courseProg.totalSteps} steps · {courseProg.masteredUnits}/
            {courseProg.totalUnits} units mastered
          </span>
        </div>

        {/* Course Summary Header */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-sky-600 dark:text-sky-400">
              {activeCourse.level}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{activeCourse.units.length} units</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{courseProg.totalSteps} steps</span>
          </div>

          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {activeCourse.title}
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{activeCourse.goal}</p>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            Pass steps at{' '}
            <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
              ≥{PASS_ACCURACY_THRESHOLD}%
            </span>{' '}
            (Wait Mode counts). Clear a unit’s Checkpoint at{' '}
            <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
              ≥{CHECKPOINT_ACCURACY_THRESHOLD}%
            </span>{' '}
            in timed Practice Mode to master the unit — or jump straight to a Checkpoint to test
            out.
          </p>
        </section>

        {/* Units */}
        <div className="space-y-5">
          {activeCourse.units.map((unit) => {
            const unitProg = getUnitProgress(unit, store);
            const isActiveUnit = courseProg.nextUnit.id === unit.id && !courseProg.completed;

            return (
              <section
                key={unit.id}
                aria-label={`Unit ${unit.number}: ${unit.title}`}
                className={`rounded-2xl border bg-white dark:bg-slate-900 overflow-hidden ${
                  isActiveUnit
                    ? 'border-sky-500/45'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Unit Header */}
                <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        Unit {unit.number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {unitProg.passedSteps}/{unitProg.totalSteps} steps
                      </span>
                      {unitProg.unitMastered ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            Unit Mastered
                          </span>
                        </>
                      ) : isActiveUnit ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-sky-600 dark:text-sky-400">
                            Working on
                          </span>
                        </>
                      ) : null}
                    </div>
                    <h4 className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      {unit.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {unit.goal}
                    </p>
                  </div>

                  {/* Test-out shortcut for experienced players */}
                  {!unitProg.unitMastered && unitProg.checkpointStep && (
                    <button
                      type="button"
                      onClick={() => launchStep(unitProg.checkpointStep!, false)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                    >
                      <Flag className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      Test Out
                    </button>
                  )}
                </div>

                {/* Steps List */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {unit.steps.map((step, idx) => {
                    const mastery = getCourseStepMastery(step, store);
                    const isNextInCourse =
                      !courseProg.completed && courseProg.nextStep.id === step.id;
                    const lessonId =
                      step.action.type === 'lesson' ? step.action.lessonId : undefined;
                    const isSaved = Boolean(lessonId && savedSet.has(lessonId));

                    return (
                      <div
                        key={step.id}
                        className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isNextInCourse ? 'bg-sky-500/[0.04] dark:bg-sky-500/[0.07]' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`mt-0.5 h-6 w-6 rounded-full flex items-center justify-center text-xs font-mono tabular-nums font-semibold shrink-0 ${
                              mastery.passed
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : step.isCheckpoint
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  : isNextInCourse
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {mastery.passed ? (
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            ) : step.isCheckpoint ? (
                              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              idx + 1
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {step.isCheckpoint ? (
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                  Unit Checkpoint · ≥{CHECKPOINT_ACCURACY_THRESHOLD}% Timed
                                </span>
                              ) : (
                                <span>
                                  {step.kind === 'reward-song'
                                    ? 'Reward Piece'
                                    : step.kind === 'sheet-trainer'
                                      ? 'Notation Academy'
                                      : step.kind === 'studio-clinic'
                                        ? 'Studio Clinic'
                                        : step.kind.startsWith('trinity')
                                          ? 'Trinity Prep'
                                          : 'Practice Step'}
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{step.estMinutes} min</span>
                              {isNextInCourse && !mastery.passed && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                                    Up Next
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                              {step.title}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {step.why}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-9 sm:pl-0 shrink-0">
                          <div className="flex items-center gap-2">
                            {mastery.bestAccuracy > 0 && (
                              <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {[1, 2, 3].map((s) => (
                                  <Star
                                    key={s}
                                    className={`h-3 w-3 ${
                                      s <= mastery.stars
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-300 dark:text-slate-700'
                                    }`}
                                    aria-hidden="true"
                                  />
                                ))}
                                <span>
                                  {step.isCheckpoint && mastery.timedBestAccuracy > 0
                                    ? `${mastery.timedBestAccuracy}% timed`
                                    : `${mastery.bestAccuracy}%`}
                                </span>
                              </span>
                            )}

                            {lessonId && (
                              <button
                                type="button"
                                onClick={() => onToggleSaveLesson(lessonId)}
                                aria-label={isSaved ? `Remove ${step.title} from Saved` : `Save ${step.title}`}
                                aria-pressed={isSaved}
                                title={isSaved ? 'Saved in your queue' : 'Save for later'}
                                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                                  isSaved
                                    ? 'text-sky-600 dark:text-sky-400 bg-sky-500/10'
                                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <Bookmark
                                  className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`}
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => launchStep(step, isNextInCourse)}
                            className={`inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              isNextInCourse && !mastery.passed
                                ? step.isCheckpoint
                                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                                  : 'bg-sky-600 hover:bg-sky-500 text-white'
                                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400'
                            }`}
                          >
                            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                            {mastery.passed
                              ? 'Replay'
                              : step.isCheckpoint
                                ? 'Checkpoint'
                                : isNextInCourse
                                  ? 'Start'
                                  : 'Open'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // COURSE OVERVIEW (Up Next + Spaced Reviews + 6 Bite-Sized Courses)
  // =========================================================================
  return (
    <div className="space-y-7">
      {/* Single Clear "Up Next" Card */}
      <section
        aria-label="Recommended next step"
        className="rounded-2xl border border-sky-500/35 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-sky-600 dark:text-sky-400">Up Next</span>
            <span aria-hidden="true">·</span>
            <span>{recommended.course.title}</span>
            <span aria-hidden="true">·</span>
            <span>Unit {recommended.unit.number}</span>
            {recommended.step.isCheckpoint && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  Unit Checkpoint
                </span>
              </>
            )}
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {recommended.step.title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
            {recommended.step.why}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedCourseId(recommended.course.id)}
            className="inline-flex min-h-[42px] items-center px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap cursor-pointer"
          >
            View Units
          </button>
          <button
            type="button"
            onClick={() => launchStep(recommended.step, true)}
            className="inline-flex min-h-[42px] items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs sm:text-sm font-semibold text-white whitespace-nowrap cursor-pointer transition-colors"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {recommended.step.isCheckpoint ? 'Start Checkpoint' : 'Start Step'}
          </button>
        </div>
      </section>

      {/* Spaced-Repetition Due Reviews (4-day passed / 14-day mastered) — only shown when due */}
      {dueReviews.length > 0 && (
        <section
          aria-label="Due for spaced repetition review"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
        >
          <div className="px-5 py-3.5 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <RotateCcw className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Due for a Quick Refresh
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Passed pieces return after 4 days; mastered pieces after 14 days so they stay
                  under your fingers.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {dueReviews.length} due
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {dueReviews.map((item) => (
              <div
                key={item.lesson.id}
                className="px-5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.lesson.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {item.reason} · Best{' '}
                    <span className="font-mono tabular-nums">{item.bestAccuracy}%</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onExecuteAction(
                      { type: 'lesson', lessonId: item.lesson.id },
                      'warmup',
                      undefined
                    )
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  Refresh
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Courses Header + Track Switch */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              All {WESTERN_COURSES.length} Piano Courses
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                {recommended.totalPassed}/{recommended.totalSteps}
              </span>{' '}
              steps passed · Open any course anytime — progress syncs across the library
            </p>
          </div>

          {onOpenTrackPicker && (
            <button
              type="button"
              onClick={onOpenTrackPicker}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Switch to 21-Day Pop Track</span>
            </button>
          )}
        </div>

        {COURSE_LEVEL_ORDER.map((level) => {
          const levelCourses = WESTERN_COURSES.filter((c) => c.level === level);
          if (levelCourses.length === 0) return null;

          return (
            <div key={level} className="space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {level}
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {levelCourses.map((course) => {
                  const cp = getCourseProgress(course, store);
                  const pct =
                    cp.totalSteps > 0 ? Math.round((cp.passedSteps / cp.totalSteps) * 100) : 0;
                  const isSuggested = recommended.course.id === course.id && !cp.completed;

                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => setSelectedCourseId(course.id)}
                      className={`group rounded-2xl border p-5 text-left transition-colors flex flex-col justify-between gap-4 cursor-pointer bg-white dark:bg-slate-900 ${
                        isSuggested
                          ? 'border-sky-500/50 hover:border-sky-400'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <div className="flex items-center gap-1.5 font-mono tabular-nums">
                            <span>{course.units.length} units</span>
                            <span aria-hidden="true">·</span>
                            <span>{cp.totalSteps} steps</span>
                          </div>
                          {cp.completed ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              Mastered
                            </span>
                          ) : isSuggested ? (
                            <span className="font-semibold text-sky-600 dark:text-sky-400">
                              Suggested
                            </span>
                          ) : cp.passedSteps > 0 ? (
                            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              {cp.passedSteps}/{cp.totalSteps}
                            </span>
                          ) : (
                            <span>Not started</span>
                          )}
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <h5 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                            {course.title}
                          </h5>
                          <ChevronRight
                            className="h-4 w-4 text-slate-400 shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform"
                            aria-hidden="true"
                          />
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {course.tagline}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              cp.completed ? 'bg-emerald-500' : 'bg-sky-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">
                            {cp.completed
                              ? 'All units mastered'
                              : `Next: ${cp.nextStep.title}`}
                          </span>
                          <span className="font-mono tabular-nums shrink-0 ml-2">{pct}%</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
