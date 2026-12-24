import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Hand as HandIcon, Play, Star, Volume2 } from 'lucide-react';
import { LESSONS } from '../data/curriculum';
import {
  LEFT_HAND_GYM_TIERS,
  LEFT_HAND_GYM_WORKOUTS,
  LeftHandGymWorkout,
} from '../data/leftHandGym';
import { HandFilter, LearnerStore, Lesson } from '../types/music';
import { HandsSeparateTutorialSection } from './HandsSeparateTutorialGuide';

interface LeftHandGymViewProps {
  store: LearnerStore;
  onLaunchWorkout: (
    lesson: Lesson,
    options?: { initialHandFilter?: HandFilter; initialAutoPlayOtherHand?: boolean }
  ) => void;
}

export const LeftHandGymView: React.FC<LeftHandGymViewProps> = ({ store, onLaunchWorkout }) => {
  const completedCount = useMemo(
    () => LEFT_HAND_GYM_WORKOUTS.filter((w) => store.progress[w.lesson.id]?.completed).length,
    [store.progress]
  );

  const recommendedWorkout: LeftHandGymWorkout = useMemo(() => {
    const firstIncomplete = LEFT_HAND_GYM_WORKOUTS.find(
      (w) => !store.progress[w.lesson.id]?.completed
    );
    return firstIncomplete ?? LEFT_HAND_GYM_WORKOUTS[0];
  }, [store.progress]);

  const progressPct = Math.round(
    (completedCount / Math.max(1, LEFT_HAND_GYM_WORKOUTS.length)) * 100
  );

  // Pick 4 diverse real two-hand songs (one each from Stages 5, 6, 7, 8) for instant LH + Auto-RH duet practice
  const duetSongs = useMemo(() => {
    const twoHandPool = LESSONS.filter(
      (l) =>
        l.steps.some((s) => s.notes.some((n) => n.hand === 'left')) &&
        l.steps.some((s) => s.notes.some((n) => n.hand === 'right'))
    );
    const chosen: Lesson[] = [];
    for (const stageId of [5, 8, 6, 7]) {
      const candidate =
        twoHandPool.find((l) => l.stageId === stageId && !store.progress[l.id]?.completed) ??
        twoHandPool.find((l) => l.stageId === stageId);
      if (candidate && !chosen.some((c) => c.id === candidate.id)) {
        chosen.push(candidate);
      }
    }
    return chosen.slice(0, 4);
  }, [store.progress]);

  const recommendedHasBothHands =
    recommendedWorkout.lesson.steps.some((s) => s.notes.some((n) => n.hand === 'right')) &&
    recommendedWorkout.lesson.steps.some((s) => s.notes.some((n) => n.hand === 'left'));

  const tutorialStarterPiece = useMemo(
    () =>
      LESSONS.find((l) => l.id === 'ode-to-joy-two-hands') ??
      duetSongs[0] ??
      recommendedWorkout.lesson,
    [duetSongs, recommendedWorkout.lesson]
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance text-slate-900 dark:text-white">
            Left Hand Gym
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Built for right-handed learners—wake up weak fingers 4 &amp; 5, put bass patterns on
            autopilot, and practice any song’s left hand while KeyStep plays the right-hand melody.
          </p>
        </div>

        <div className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
          {completedCount}/{LEFT_HAND_GYM_WORKOUTS.length} workouts mastered
        </div>
      </div>

      {/* Focal Anchor: Recommended 5-Minute Workout */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              Recommended Next · Tier {recommendedWorkout.tier}
            </span>
            <span aria-hidden="true">·</span>
            <span>{recommendedWorkout.focusLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {recommendedWorkout.suggestedMinutes} min
            </span>
          </div>

          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {recommendedWorkout.lesson.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {recommendedWorkout.whyItHelps}
            </p>
          </div>

          <div className="max-w-sm space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Left Hand Gym Progress</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                {progressPct}%
              </span>
            </div>
            <div
              className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
              role="progressbar"
              aria-label="Left Hand Gym completion"
              aria-valuenow={completedCount}
              aria-valuemin={0}
              aria-valuemax={LEFT_HAND_GYM_WORKOUTS.length}
            >
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onLaunchWorkout(recommendedWorkout.lesson)}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Workout
          </button>
          {recommendedHasBothHands && (
            <button
              type="button"
              onClick={() =>
                onLaunchWorkout(recommendedWorkout.lesson, {
                  initialHandFilter: 'left',
                  initialAutoPlayOtherHand: true,
                })
              }
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="h-4 w-4 text-amber-500" />
              LH + Auto RH
            </button>
          )}
        </div>
      </section>

      {/* Interactive 5-Step Hands One-by-One Classical Tutorial */}
      <HandsSeparateTutorialSection
        starterPieceTitle={tutorialStarterPiece.title}
        onTryOnStarterPiece={(hand, autoOther) =>
          onLaunchWorkout(tutorialStarterPiece, {
            initialHandFilter: hand,
            initialAutoPlayOtherHand: autoOther,
          })
        }
      />

      {/* 3 Progressive Training Tiers */}
      <div className="space-y-7">
        {LEFT_HAND_GYM_TIERS.map((tierInfo) => {
          const workouts = LEFT_HAND_GYM_WORKOUTS.filter((w) => w.tier === tierInfo.tier);
          return (
            <section key={tierInfo.tier} className="space-y-3.5">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {tierInfo.title}
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {tierInfo.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {workouts.map((workout) => {
                  const prog = store.progress[workout.lesson.id];
                  const stars = prog?.stars ?? 0;
                  const hasBothHands =
                    workout.lesson.steps.some((s) => s.notes.some((n) => n.hand === 'right')) &&
                    workout.lesson.steps.some((s) => s.notes.some((n) => n.hand === 'left'));

                  return (
                    <div
                      key={workout.lesson.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-sky-400 dark:hover:border-sky-600 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            {workout.focusLabel}
                          </span>
                          <span className="font-mono tabular-nums">{workout.targetFingers}</span>
                        </div>

                        <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                          {workout.lesson.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {workout.whyItHelps}
                        </p>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div
                            className="inline-flex items-center gap-1"
                            aria-label={`${stars} out of 3 stars`}
                          >
                            {[1, 2, 3].map((st) => (
                              <Star
                                key={st}
                                className={`h-3.5 w-3.5 ${
                                  st <= stars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300 dark:text-slate-700'
                                }`}
                              />
                            ))}
                            {prog?.completed && (
                              <span className="ml-1.5 inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                {prog.bestAccuracy}%
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {workout.lesson.tempoBpm} BPM · {workout.lesson.steps.length} steps
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onLaunchWorkout(workout.lesson)}
                            className="flex-1 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            {hasBothHands ? 'Both Hands' : 'Practice LH'}
                          </button>
                          {hasBothHands && (
                            <button
                              type="button"
                              onClick={() =>
                                onLaunchWorkout(workout.lesson, {
                                  initialHandFilter: 'left',
                                  initialAutoPlayOtherHand: true,
                                })
                              }
                              title="Play Left Hand only while KeyStep plays the Right Hand melody"
                              className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              LH + Auto RH
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Real Songs in Duet Mode (Practice LH while App / Casio plays RH melody) */}
      {duetSongs.length > 0 && (
        <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Play Real Songs with Auto-Play Right Hand
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Focus 100% on your left hand while KeyStep plays the melody through your Casio
                speakers or synth—so practice sounds like real music immediately.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 shrink-0">
              <HandIcon className="h-3.5 w-3.5" />
              Duet Mode
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {duetSongs.map((song) => (
              <button
                key={song.id}
                type="button"
                onClick={() =>
                  onLaunchWorkout(song, {
                    initialHandFilter: 'left',
                    initialAutoPlayOtherHand: true,
                  })
                }
                className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 hover:border-amber-500/60 transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Stage {song.stageId} · {song.keySignature ?? 'C Major'}
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                    {song.title}
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <span className="inline-flex items-center gap-1">
                    <Volume2 className="h-3.5 w-3.5" />
                    Play LH + Auto RH
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
