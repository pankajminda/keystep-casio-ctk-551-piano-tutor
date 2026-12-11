import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Dices,
  Maximize,
  Mic,
  Minimize,
  Moon,
  Piano,
  Play,
  Search,
  SlidersHorizontal,
  Star,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { CalibrationWizard } from './components/CalibrationWizard';
import { CTK551Hub } from './components/CTK551Hub';
import { FreePlayTuner } from './components/FreePlayTuner';
import { PracticeDrillsView } from './components/PracticeDrillsView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PracticeStudio } from './components/PracticeStudio';
import { SheetMusicTrainer } from './components/SheetMusicTrainer';
import { useFullscreen, usePWAInstall } from './hooks/usePWAInstall';
import { CURRICULUM_STAGES, LESSONS } from './data/curriculum';
import { CalibrationProfile, InputSource, LearnerStore, Lesson } from './types/music';
import { DrillConfig, generateDrillLesson } from './utils/drillGenerator';
import {
  getLast7DaysActivity,
  getTodayMinutes,
  loadLearnerStore,
  loadThemePreference,
  recordLessonResult,
  recordPracticeMinutes,
  saveLearnerStore,
  saveThemePreference,
  updateDailyGoalMinutes,
  updateTransposeSemitones,
} from './utils/storage';

type AppTab = 'curriculum' | 'drills' | 'ctk551' | 'tuner';
type KeyFilter = 'all' | 'C Major' | 'G Major (1♯)' | 'F Major (1♭)' | 'A Minor';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadThemePreference());
  const [store, setStore] = useState<LearnerStore>(() => loadLearnerStore());
  const [activeTab, setActiveTab] = useState<AppTab>('curriculum');
  const [drillsView, setDrillsView] = useState<'drills' | 'reading'>('drills');
  const [selectedStageId, setSelectedStageId] = useState<number | 'all'>('all');
  const [keyFilter, setKeyFilter] = useState<KeyFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeDrillConfig, setActiveDrillConfig] = useState<DrillConfig | null>(null);
  const [preferredInput, setPreferredInput] = useState<InputSource>('mic');
  const [showCalibration, setShowCalibration] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState<number>(() => store.dailyGoalMinutes);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const { isSupported: fullscreenSupported, isFullscreen, toggleFullscreen } = useFullscreen();
  const { isFullscreenPWA } = usePWAInstall();

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  const completedCount = useMemo(
    () => LESSONS.filter((l) => store.progress[l.id]?.completed).length,
    [store.progress]
  );

  const totalStars = useMemo(
    () => LESSONS.reduce((acc, l) => acc + (store.progress[l.id]?.stars ?? 0), 0),
    [store.progress]
  );

  const recommendedLesson = useMemo(() => {
    const firstIncomplete = LESSONS.find((l) => !store.progress[l.id]?.completed);
    return firstIncomplete ?? LESSONS[0];
  }, [store.progress]);

  const handleSaveCalibration = (profile: CalibrationProfile) => {
    const next: LearnerStore = { ...store, calibration: profile };
    setStore(next);
    saveLearnerStore(next);
    setPreferredInput('mic');
    setShowCalibration(false);
  };

  const handleLessonComplete = (
    lessonId: string,
    accuracy: number,
    trickyMeasures: number[],
    elapsedMinutes: number
  ) => {
    setStore((prev) =>
      recordLessonResult(prev, lessonId, accuracy, trickyMeasures, elapsedMinutes)
    );
  };

  const handleLogPracticeTime = (elapsedMinutes: number) => {
    setStore((prev) => recordPracticeMinutes(prev, elapsedMinutes));
  };

  const handleSaveDailyGoal = (minutes: number) => {
    setStore((prev) => updateDailyGoalMinutes(prev, minutes));
    setGoalDraft(Math.max(5, Math.min(120, Math.round(minutes))));
    setEditingGoal(false);
  };

  const handleUpdateTranspose = (semitones: number) => {
    setStore((prev) => updateTransposeSemitones(prev, semitones));
  };

  const todayMinutes = getTodayMinutes(store);
  const dailyGoalPct = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, store.dailyGoalMinutes)) * 100)
  );
  const goalReached = todayMinutes >= store.dailyGoalMinutes;

  const last7Days = useMemo(() => getLast7DaysActivity(store), [store]);
  const activeDaysInWeek = useMemo(
    () => last7Days.filter((d) => d.minutes > 0).length,
    [last7Days]
  );
  const chartMaxMinutes = useMemo(
    () => Math.max(store.dailyGoalMinutes, ...last7Days.map((d) => d.minutes), 5),
    [last7Days, store.dailyGoalMinutes]
  );
  const inspectedDay =
    last7Days.find((d) => d.dateKey === selectedDayKey) ?? last7Days[last7Days.length - 1];

  const handleLaunchLesson = (lesson: Lesson, inputOverride?: InputSource) => {
    if (inputOverride) setPreferredInput(inputOverride);
    setActiveDrillConfig(null);
    setActiveLesson(lesson);
  };

  const handleStartDrill = (lesson: Lesson, config: DrillConfig) => {
    setActiveDrillConfig(config);
    setActiveLesson(lesson);
  };

  const handleGenerateNextDrill = () => {
    if (!activeDrillConfig) return;
    const nextConfig: DrillConfig = {
      ...activeDrillConfig,
      seed: Math.floor(Date.now() % 1000000) + Math.floor(Math.random() * 997),
    };
    setActiveDrillConfig(nextConfig);
    setActiveLesson(generateDrillLesson(nextConfig, store));
  };

  // Filtered lessons across 7 stages
  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return LESSONS.filter((lesson) => {
      if (selectedStageId !== 'all' && lesson.stageId !== selectedStageId) return false;
      if (keyFilter !== 'all' && lesson.keySignature !== keyFilter) return false;
      if (q) {
        const hay = `${lesson.title} ${lesson.subtitle} ${lesson.description} ${lesson.keySignature ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedStageId, keyFilter, searchQuery]);

  // Full-screen Practice Studio Mode
  if (activeLesson) {
    return (
      <>
        <PracticeStudio
          lesson={activeLesson}
          calibration={store.calibration}
          initialInputSource={preferredInput}
          onExit={() => {
            setActiveLesson(null);
            setActiveDrillConfig(null);
          }}
          onOpenCalibration={() => setShowCalibration(true)}
          onUpdateTranspose={handleUpdateTranspose}
          onSelectLesson={(next) => {
            setActiveDrillConfig(null);
            setActiveLesson(next);
          }}
          onLessonComplete={handleLessonComplete}
          onLogPracticeTime={handleLogPracticeTime}
          onGenerateNextDrill={activeLesson.isDrill ? handleGenerateNextDrill : undefined}
        />

        {showCalibration && (
          <CalibrationWizard
            profile={store.calibration}
            onSave={handleSaveCalibration}
            onUseTouchMode={() => {
              setPreferredInput('touch');
              setShowCalibration(false);
            }}
            onClose={() => setShowCalibration(false)}
          />
        )}

        <OfflineIndicator />
      </>
    );
  }

  const visibleStages = CURRICULUM_STAGES.filter((stage) =>
    filteredLessons.some((l) => l.stageId === stage.id)
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 md:pb-8 landscape-phone:pb-6">
      {/* Strict 3-Zone Top Bar Contract (compact 48px single-bar in mobile landscape to stay <=15% sticky cap) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md px-safe">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 landscape-phone:h-12 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('curriculum')}
            className="font-display text-lg landscape-phone:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            KeyStep
          </button>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex landscape-phone:flex items-center gap-4 md:gap-6 text-sm landscape-phone:text-xs font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'curriculum'
                  ? 'text-sky-600 dark:text-sky-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Curriculum
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('drills')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'drills'
                  ? 'text-sky-600 dark:text-sky-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Daily Drills
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ctk551')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'ctk551'
                  ? 'text-sky-600 dark:text-sky-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              CTK-551
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tuner')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'tuner'
                  ? 'text-sky-600 dark:text-sky-400 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Tuner
            </button>
            <button
              type="button"
              onClick={() => setShowCalibration(true)}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mic Setup
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleLaunchLesson(recommendedLesson)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {completedCount > 0 ? 'Continue Lesson' : 'Start Lesson 1'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-10 landscape-phone:py-4 px-safe">
        {activeTab === 'tuner' ? (
          <FreePlayTuner
            calibration={store.calibration}
            onOpenCalibration={() => setShowCalibration(true)}
            onUpdateTranspose={handleUpdateTranspose}
          />
        ) : activeTab === 'drills' ? (
          <div className="space-y-6">
            <div
              className="inline-flex items-center rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1"
              role="tablist"
              aria-label="Training studio mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={drillsView === 'reading'}
                onClick={() => setDrillsView('reading')}
                className={`inline-flex min-h-[40px] items-center gap-2 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  drillsView === 'reading'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                Sheet Music Trainer
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drillsView === 'drills'}
                onClick={() => setDrillsView('drills')}
                className={`inline-flex min-h-[40px] items-center gap-2 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  drillsView === 'drills'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Dices className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                Practice Drills
              </button>
            </div>

            {drillsView === 'reading' ? (
              <SheetMusicTrainer
                calibration={store.calibration}
                onOpenCalibration={() => setShowCalibration(true)}
                onLogPracticeTime={handleLogPracticeTime}
              />
            ) : (
              <PracticeDrillsView store={store} onStartDrill={handleStartDrill} />
            )}
          </div>
        ) : activeTab === 'ctk551' ? (
          <CTK551Hub
            calibration={store.calibration}
            onUpdateTranspose={handleUpdateTranspose}
            onOpenCalibration={() => setShowCalibration(true)}
          />
        ) : (
          <div className="space-y-10">
            {/* Hero / Studio Readiness Banner */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Primary Focal Anchor */}
              <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Casio CTK-551 · 61 Keys (C2–C7) · 28 Guided Lessons & Unlimited Drills
                  </div>
                  <h1 className="mt-2.5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Learn piano step by step by playing your Casio CTK-551.
                  </h1>
                  <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
                    Place your Android phone on the music rest—no MIDI cable needed. KeyStep
                    listens through your microphone, pauses patiently in Wait Mode for every note
                    and chord, and takes you from Middle C to classical and pop two-handed songs.
                  </p>
                </div>

                {/* Primary & Studio Utility Actions */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleLaunchLesson(recommendedLesson, 'mic')}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    <Mic className="h-4 w-4" />
                    Practice: {recommendedLesson.title}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrillsView('reading');
                      setActiveTab('drills');
                    }}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4 text-sky-500" />
                    Read Sheet Music
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrillsView('drills');
                      setActiveTab('drills');
                    }}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Dices className="h-4 w-4 text-sky-500" />
                    Daily Drills
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('ctk551')}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Piano className="h-4 w-4 text-amber-500" />
                    CTK-551 Companion
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCalibration(true)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-sky-500" />
                    {store.calibration.verifiedMiddleC
                      ? 'Mic Calibrated'
                      : 'Setup CTK-551 Mic'}
                  </button>

                  <PWAInstallButton />

                  {fullscreenSupported && !isFullscreenPWA && (
                    <button
                      type="button"
                      onClick={() => void toggleFullscreen()}
                      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                      title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
                      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                        isFullscreen
                          ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Compact Studio Progress Summary */}
              <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Your Practice Progress
                    </h2>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {store.drillsCompleted} drills
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Saved offline on this device
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <div>
                      <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                        {completedCount}/{LESSONS.length}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Lessons Completed
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-2xl font-bold tabular-nums text-amber-500">
                        {totalStars}/{LESSONS.length * 3}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Stars Earned
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
                        {store.streakDays}d
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Practice Streak
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {store.totalMinutesPracticed.toFixed(0)}m
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Time at Keyboard
                      </div>
                    </div>
                  </div>

                  {/* Daily Practice Goal Tracker & Setting */}
                  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <Target
                          className={`h-3.5 w-3.5 ${
                            goalReached ? 'text-emerald-500' : 'text-sky-500'
                          }`}
                          aria-hidden="true"
                        />
                        <span>Daily Practice Goal</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setGoalDraft(store.dailyGoalMinutes);
                          setEditingGoal((v) => !v);
                        }}
                        className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        {editingGoal ? 'Cancel' : 'Edit Goal'}
                      </button>
                    </div>

                    <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {todayMinutes % 1 === 0 ? todayMinutes : todayMinutes.toFixed(1)} /{' '}
                        {store.dailyGoalMinutes} min
                      </span>
                      <span
                        className={`font-medium ${
                          goalReached
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {goalReached ? 'Goal reached' : `${dailyGoalPct}% today`}
                      </span>
                    </div>

                    <div
                      className="mt-1.5 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                      role="progressbar"
                      aria-label="Daily practice goal progress"
                      aria-valuenow={Math.round(todayMinutes)}
                      aria-valuemin={0}
                      aria-valuemax={store.dailyGoalMinutes}
                    >
                      <div
                        className={`h-full transition-all duration-300 ${
                          goalReached ? 'bg-emerald-500' : 'bg-sky-500'
                        }`}
                        style={{ width: `${dailyGoalPct}%` }}
                      />
                    </div>

                    {editingGoal && (
                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset daily targets">
                          {[10, 15, 20, 30, 45, 60].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => setGoalDraft(mins)}
                              className={`min-h-[34px] px-2.5 rounded-lg font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                                goalDraft === mins
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {mins}m
                            </button>
                          ))}
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <label
                              htmlFor="daily-goal-slider"
                              className="text-slate-600 dark:text-slate-400"
                            >
                              Daily Target
                            </label>
                            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                              {goalDraft} min / day
                            </span>
                          </div>
                          <input
                            id="daily-goal-slider"
                            type="range"
                            min={5}
                            max={90}
                            step={5}
                            value={goalDraft}
                            onChange={(e) => setGoalDraft(Number(e.target.value))}
                            className="w-full accent-sky-600 cursor-pointer"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSaveDailyGoal(goalDraft)}
                          className="w-full min-h-[40px] rounded-xl bg-slate-900 dark:bg-sky-600 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer"
                        >
                          Save Daily Goal ({goalDraft} min)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 7-Day Practice Consistency Chart */}
                  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        7-Day Consistency
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {activeDaysInWeek}/7 active
                      </span>
                    </div>

                    <div
                      className="relative mt-3"
                      role="img"
                      aria-label={`7-day practice consistency chart: ${activeDaysInWeek} of 7 days active`}
                    >
                      <div
                        style={{
                          bottom: `${Math.min(
                            100,
                            Math.round((store.dailyGoalMinutes / chartMaxMinutes) * 100)
                          )}%`,
                        }}
                        className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-slate-300 dark:border-slate-700"
                        aria-hidden="true"
                      />

                      <div className="grid grid-cols-7 gap-2 h-16 items-end">
                        {last7Days.map((day) => {
                          const heightPct =
                            day.minutes > 0
                              ? Math.max(14, Math.round((day.minutes / chartMaxMinutes) * 100))
                              : 0;
                          const isSelected = inspectedDay?.dateKey === day.dateKey;

                          return (
                            <button
                              key={day.dateKey}
                              type="button"
                              onClick={() => setSelectedDayKey(day.dateKey)}
                              onMouseEnter={() => setSelectedDayKey(day.dateKey)}
                              aria-label={`${day.fullLabel}: ${day.minutes} minutes${day.goalMet ? ', daily goal reached' : ''}`}
                              className="group relative h-full w-full flex items-end rounded-md bg-slate-100 dark:bg-slate-800/70 overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-500"
                            >
                              {heightPct > 0 && (
                                <div
                                  style={{ height: `${heightPct}%` }}
                                  className={`w-full rounded-t-sm transition-all duration-200 ${
                                    day.goalMet
                                      ? 'bg-emerald-500 group-hover:bg-emerald-400'
                                      : 'bg-sky-500 group-hover:bg-sky-400'
                                  } ${isSelected ? 'opacity-100' : 'opacity-85'}`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-1.5 grid grid-cols-7 gap-2 text-center font-mono text-[10px] tabular-nums">
                      {last7Days.map((day) => {
                        const isSelected = inspectedDay?.dateKey === day.dateKey;
                        return (
                          <button
                            key={`lbl-${day.dateKey}`}
                            type="button"
                            onClick={() => setSelectedDayKey(day.dateKey)}
                            className={`cursor-pointer transition-colors ${
                              day.isToday
                                ? 'font-bold text-sky-600 dark:text-sky-400'
                                : isSelected
                                  ? 'font-semibold text-slate-900 dark:text-white'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {day.dayShort}
                          </button>
                        );
                      })}
                    </div>

                    {inspectedDay && (
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {inspectedDay.isToday ? 'Today' : inspectedDay.fullLabel}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {inspectedDay.minutes % 1 === 0
                            ? inspectedDay.minutes
                            : inspectedDay.minutes.toFixed(1)}{' '}
                          min
                          {inspectedDay.goalMet ? ' · Goal met ✓' : ''}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* CTK-551 Calibration Status Line */}
                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    {store.calibration.verifiedMiddleC
                      ? 'Middle C verified · Tone 00 ready'
                      : 'Quick 30s mic check recommended'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLaunchLesson(recommendedLesson, 'touch')}
                    className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <Piano className="h-3.5 w-3.5" />
                    Try Touch Keys
                  </button>
                </div>
              </div>
            </section>

            {/* Stage Filter, Key Signature Filter & Search Control Bar */}
            <section aria-label="Curriculum stages">
              <div className="space-y-4 pb-5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      Complete Piano Library & Learning Path
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                      7 progressive stages · {LESSONS.length} guided lessons & songs · C Major, G Major (F♯), F Major (B♭), and A Minor
                    </p>
                  </div>

                  {/* Song Search Input */}
                  <div className="relative w-full md:w-72">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search songs, chords, Beethoven…"
                      aria-label="Search lessons and songs"
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-8 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Stage Tabs + Key Signature Filter */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div
                    className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    role="tablist"
                    aria-label="Filter by learning stage"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedStageId === 'all'}
                      onClick={() => setSelectedStageId('all')}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedStageId === 'all'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      All 7 Stages
                    </button>
                    {CURRICULUM_STAGES.map((stage) => (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={selectedStageId === stage.id}
                        onClick={() => setSelectedStageId(stage.id)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedStageId === stage.id
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Stage {stage.id}
                      </button>
                    ))}
                  </div>

                  {/* Key Signature Filter */}
                  <div
                    className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    role="group"
                    aria-label="Filter by key signature"
                  >
                    {(
                      ['all', 'C Major', 'G Major (1♯)', 'F Major (1♭)', 'A Minor'] as KeyFilter[]
                    ).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setKeyFilter(k)}
                        className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          keyFilter === k
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-semibold'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {k === 'all' ? 'All Keys' : k}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Stages & Lesson Cards */}
              {visibleStages.length === 0 ? (
                <div className="mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No matching songs found
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Try clearing your search or switching back to All Keys and All 7 Stages.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStageId('all');
                      setKeyFilter('all');
                      setSearchQuery('');
                    }}
                    className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="mt-8 space-y-10">
                  {visibleStages.map((stage) => {
                    const stageLessons = filteredLessons.filter((l) => l.stageId === stage.id);
                    const totalStageLessons = LESSONS.filter((l) => l.stageId === stage.id);
                    const stageDone = totalStageLessons.filter(
                      (l) => store.progress[l.id]?.completed
                    ).length;

                    return (
                      <div key={stage.id} className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                          <div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                              0{stage.id}. {stage.title}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                              {stage.subtitle}
                            </p>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {stageDone}/{totalStageLessons.length} completed
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 landscape-phone:grid-cols-2 gap-4">
                          {stageLessons.map((lesson) => {
                            const prog = store.progress[lesson.id];
                            const isNext = lesson.id === recommendedLesson.id;

                            return (
                              <button
                                key={lesson.id}
                                type="button"
                                onClick={() => handleLaunchLesson(lesson)}
                                className={`group text-left rounded-2xl border p-5 transition-all duration-150 flex flex-col justify-between cursor-pointer ${
                                  isNext
                                    ? 'border-sky-500/60 bg-white dark:bg-slate-900 shadow-sm hover:border-sky-400'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                                    <span className="font-mono tabular-nums truncate">
                                      {lesson.stageId}.{lesson.orderInStage} · {lesson.keySignature ?? 'C Major'} · {lesson.tempoBpm} BPM
                                    </span>
                                    {prog?.completed ? (
                                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        {prog.bestAccuracy}%
                                      </span>
                                    ) : isNext ? (
                                      <span className="font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                                        Up Next
                                      </span>
                                    ) : null}
                                  </div>

                                  <h4 className="mt-2 text-base font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                                    {lesson.title}
                                  </h4>
                                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    {lesson.description}
                                  </p>
                                </div>

                                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                                  <span className="text-slate-500 dark:text-slate-400">
                                    {lesson.defaultHands === 'both'
                                      ? 'Both Hands'
                                      : lesson.defaultHands === 'left'
                                        ? 'Left Hand'
                                        : 'Right Hand'}{' '}
                                    · {lesson.steps.length} steps
                                  </span>

                                  <div className="flex items-center gap-2">
                                    {prog && prog.stars > 0 && (
                                      <span
                                        className="inline-flex items-center gap-0.5 text-amber-400"
                                        aria-label={`${prog.stars} out of 3 stars`}
                                      >
                                        {[1, 2, 3].map((st) => (
                                          <Star
                                            key={st}
                                            className={`h-3.5 w-3.5 ${
                                              st <= prog.stars
                                                ? 'fill-amber-400 text-amber-400'
                                                : 'text-slate-300 dark:text-slate-700'
                                            }`}
                                          />
                                        ))}
                                      </span>
                                    )}
                                    <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-sky-500 group-hover:translate-x-0.5 transition-transform" />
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
              )}
            </section>
          </div>
        )}
      </main>

      {/* Mobile Portrait Bottom Tab Bar (hidden in landscape-phone where horizontal top nav is active) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden landscape-phone:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('curriculum')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium cursor-pointer ${
              activeTab === 'curriculum'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <BookOpen className="h-5 w-5" />
            <span>Lessons</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('drills')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium cursor-pointer ${
              activeTab === 'drills'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Dices className="h-5 w-5" />
            <span>Drills</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ctk551')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium cursor-pointer ${
              activeTab === 'ctk551'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Piano className="h-5 w-5" />
            <span>CTK-551</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tuner')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium cursor-pointer ${
              activeTab === 'tuner'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Activity className="h-5 w-5" />
            <span>Tuner</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCalibration(true)}
            className="flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span>Setup</span>
          </button>
        </div>
      </nav>

      {/* Calibration Modal */}
      {showCalibration && (
        <CalibrationWizard
          profile={store.calibration}
          onSave={handleSaveCalibration}
          onUseTouchMode={() => {
            setPreferredInput('touch');
            setShowCalibration(false);
          }}
          onClose={() => setShowCalibration(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
