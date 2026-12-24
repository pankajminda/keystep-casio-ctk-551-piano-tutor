import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cable,
  Cloud,
  Download,
  Info,
  LogOut,
  Maximize,
  Mic,
  Minimize,
  Moon,
  Piano,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { MicEngineStatusSnapshot, pitchEngine } from '../audio/pitchEngine';
import { PWAInstallButton } from './PWAInstallButton';
import { APP_INFO } from '../constants/appInfo';
import { CURRICULUM_STAGES, LESSONS } from '../data/curriculum';
import { INDIAN_CURRICULUM_STAGES, INDIAN_LESSONS } from '../data/indianCurriculum';
import { LearnerStore, LearningStyle, LessonDifficulty } from '../types/music';
import { LESSON_DIFFICULTIES } from '../utils/lessonDifficulty';
import { getIndianSaOption, INDIAN_SA_OPTIONS, NoteLabelMode } from '../utils/musicTheory';
import { getLast7DaysActivity, getTodayMinutes } from '../utils/storage';

interface StudioSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  store: LearnerStore;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  midiSupported: boolean;
  midiConnected: boolean;
  midiHasOutput?: boolean;
  midiOutEnabled?: boolean;
  autoToneEnabled?: boolean;
  midiDeviceName: string | null;
  midiStatus: string;
  onConnectMidi: () => Promise<void>;
  onToggleMidiOut?: (enabled: boolean) => void;
  onToggleAutoTone?: (enabled: boolean) => void;
  onOpenCalibration: () => void;
  onOpenAndroidMidiGuide?: () => void;
  onOpenCTKCompanion: () => void;
  onTryTouchKeys: () => void;
  onSaveDailyGoal: (minutes: number) => void;
  onExportBackup: () => void;
  onImportBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onForceUpdatePWA: () => Promise<void>;
  isUpdatingApp: boolean;
  syncNotice: string | null;
  fullscreenSupported: boolean;
  isFullscreenPWA: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => Promise<void>;
  completedCount: number;
  totalStars: number;
  difficultyStats: Record<LessonDifficulty, { total: number; completed: number }>;
  onSelectDifficultyFilter: (tier: LessonDifficulty) => void;
  focusSection?: 'default' | 'about';
  cloudUser: { uid: string; displayName: string | null; email: string | null } | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  cloudSyncError: string | null;
  onSignInCloud: () => void;
  onSignOutCloud: () => void;
  onManualCloudSync: () => void;
  noteLabelMode: NoteLabelMode;
  onChangeNoteLabelMode: (mode: NoteLabelMode) => void;
  learningStyle: LearningStyle;
  onChangeLearningStyle: (style: LearningStyle) => void;
  indianSaPitchClass: number;
  onChangeIndianSa: (saPitchClass: number) => void;
  totalLessonsCount?: number;
}

export const StudioSettingsDrawer: React.FC<StudioSettingsDrawerProps> = ({
  open,
  onClose,
  store,
  theme,
  onToggleTheme,
  midiSupported,
  midiConnected,
  midiHasOutput = false,
  midiOutEnabled = false,
  autoToneEnabled = true,
  midiDeviceName,
  midiStatus,
  onConnectMidi,
  onToggleMidiOut,
  onToggleAutoTone,
  onOpenCalibration,
  onOpenAndroidMidiGuide,
  onOpenCTKCompanion,
  onTryTouchKeys,
  onSaveDailyGoal,
  onExportBackup,
  onImportBackup,
  onForceUpdatePWA,
  isUpdatingApp,
  syncNotice,
  fullscreenSupported,
  isFullscreenPWA,
  isFullscreen,
  onToggleFullscreen,
  completedCount,
  totalStars,
  difficultyStats,
  onSelectDifficultyFilter,
  focusSection = 'default',
  cloudUser,
  cloudSyncStatus,
  cloudSyncError,
  onSignInCloud,
  onSignOutCloud,
  onManualCloudSync,
  noteLabelMode,
  onChangeNoteLabelMode,
  learningStyle,
  onChangeLearningStyle,
  indianSaPitchClass,
  onChangeIndianSa,
  totalLessonsCount,
}) => {
  const saOption = getIndianSaOption(indianSaPitchClass);
  const effectiveTotalLessons =
    totalLessonsCount ?? (learningStyle === 'indian' ? INDIAN_LESSONS.length : LESSONS.length);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(store.dailyGoalMinutes);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [micEngineStatus, setMicEngineStatus] = useState<MicEngineStatusSnapshot>(() =>
    pitchEngine.getStatusSnapshot()
  );
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const aboutSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => pitchEngine.subscribeEngineStatus(setMicEngineStatus), []);

  useEffect(() => {
    setGoalDraft(store.dailyGoalMinutes);
  }, [store.dailyGoalMinutes]);

  useEffect(() => {
    if (!open || focusSection !== 'about') return;
    const id = requestAnimationFrame(() => {
      aboutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(id);
  }, [open, focusSection]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Studio settings and progress"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Studio Settings &amp; Progress
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Casio CTK-551 hardware, daily goals &amp; offline backup
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* 0a. Learning Style (Western Piano vs Indian Classical) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Learning Style
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Progress kept for both
              </span>
            </div>

            <div
              className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              role="group"
              aria-label="Music learning tradition"
            >
              <button
                type="button"
                onClick={() => onChangeLearningStyle('western')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  learningStyle === 'western'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                Western Piano
              </button>
              <button
                type="button"
                onClick={() => onChangeLearningStyle('indian')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  learningStyle === 'indian'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                Indian Classical
              </button>
            </div>

            {learningStyle === 'indian' && (
              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Home Scale (Sa)
                </span>
                <select
                  aria-label="Select movable Sa tonic pitch"
                  value={indianSaPitchClass}
                  onChange={(e) => onChangeIndianSa(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none cursor-pointer"
                >
                  {INDIAN_SA_OPTIONS.map((opt) => (
                    <option key={opt.pitchClass} value={opt.pitchClass}>
                      {opt.fullLabel}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>

          {/* 0b. Cross-Device Cloud Sync */}
          <section className="space-y-2.5 pt-5 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Cross-Device Cloud Sync
              </h3>
              {cloudUser && (
                <span
                  className={`font-mono text-[11px] ${
                    cloudSyncStatus === 'error'
                      ? 'text-rose-500'
                      : cloudSyncStatus === 'syncing'
                        ? 'text-sky-500'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {cloudSyncStatus === 'syncing'
                    ? 'Syncing…'
                    : cloudSyncStatus === 'error'
                      ? 'Sync paused'
                      : 'Synced'}
                </span>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5">
              {cloudUser ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                      <Cloud className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {cloudUser.displayName || 'KeyStep Learner'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {cloudUser.email}
                      </div>
                    </div>
                  </div>

                  {cloudSyncError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{cloudSyncError}</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 text-xs">
                    <button
                      type="button"
                      onClick={onManualCloudSync}
                      disabled={cloudSyncStatus === 'syncing'}
                      className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
                      />
                      Sync Now
                    </button>
                    <button
                      type="button"
                      onClick={onSignOutCloud}
                      className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <Cloud className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        Save progress across tablet, phone &amp; laptop
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Automatically syncs stars, streaks, mic calibration &amp; Trinity scores.
                      </p>
                    </div>
                  </div>
                  {cloudSyncError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{cloudSyncError}</p>
                  )}
                  <button
                    type="button"
                    onClick={onSignInCloud}
                    className="w-full min-h-[40px] rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 1. Hardware & Keyboard Setup */}
          <section className="space-y-2.5 pt-5 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Keyboard &amp; Input Setup
            </h3>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/50 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCalibration();
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Mic className="h-4 w-4 text-sky-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Microphone Calibration
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {store.calibration.verifiedMiddleC
                        ? 'Middle C verified · Ready for acoustic tracking'
                        : 'Quick 30s check for Casio CTK-551'}
                    </div>
                  </div>
                </div>
                <SlidersHorizontal className="h-4 w-4 text-slate-400 shrink-0" />
              </button>

              {/* Microphone Recognition Engine (Fast CQT-Worklet vs AI Polyphonic Basic Pitch) */}
              <div className="px-4 py-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Live Mic Engine
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {micEngineStatus.mode === 'neural-hybrid'
                        ? micEngineStatus.neuralStatus === 'loading'
                          ? 'Loading 896 KB Basic Pitch neural model…'
                          : micEngineStatus.neuralStatus === 'error'
                            ? 'Neural model unavailable — using Fast CQT'
                            : 'Basic Pitch neural polyphony + 10ms CQT hybrid'
                        : '10ms AudioWorklet + Constant-Q filterbank · Zero download'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => pitchEngine.setEngineMode('cqt-worklet')}
                    aria-pressed={micEngineStatus.mode === 'cqt-worklet'}
                    className={`min-h-[38px] rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      micEngineStatus.mode === 'cqt-worklet'
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    Fast CQT
                  </button>
                  <button
                    type="button"
                    onClick={() => pitchEngine.setEngineMode('neural-hybrid')}
                    aria-pressed={micEngineStatus.mode === 'neural-hybrid'}
                    className={`min-h-[38px] rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      micEngineStatus.mode === 'neural-hybrid'
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    AI Polyphonic
                  </button>
                </div>
              </div>

              {midiSupported && (
                <div>
                  <button
                    type="button"
                    onClick={() => void onConnectMidi()}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Cable
                        className={`h-4 w-4 shrink-0 ${
                          midiConnected ? 'text-emerald-500' : 'text-sky-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          USB-MIDI Keyboard
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {midiConnected
                            ? `${midiDeviceName ?? 'MIDI Keyboard'} · ${
                                midiHasOutput ? 'MIDI IN + OUT ready' : 'MIDI IN only'
                              }`
                            : midiStatus === 'no-device'
                              ? 'No USB-MIDI cable detected — plug in & tap to retry'
                              : 'Connect Casio CTK-551 via Roland UM-ONE'}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                      {midiConnected ? 'Ready' : 'Connect'}
                    </span>
                  </button>

                  {midiConnected && midiHasOutput && onToggleMidiOut && onToggleAutoTone && (
                    <div className="grid grid-cols-2 gap-2 px-4 pb-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onToggleMidiOut(!midiOutEnabled)}
                        aria-pressed={midiOutEnabled}
                        className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          midiOutEnabled
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Casio Speakers: {midiOutEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleAutoTone(!autoToneEnabled)}
                        aria-pressed={autoToneEnabled}
                        disabled={!midiOutEnabled}
                        className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          autoToneEnabled && midiOutEnabled
                            ? 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Auto-Tone: {autoToneEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {onOpenAndroidMidiGuide && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAndroidMidiGuide();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Smartphone className="h-4 w-4 text-sky-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        Android Roland MIDI Troubleshooter
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        TAB switch, USB-OTG permissions &amp; live cable test
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                    Guide
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCTKCompanion();
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Piano className="h-4 w-4 text-amber-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      CTK-551 Companion Guide
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Panel tones, touch response &amp; transpose helper
                    </div>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  Open
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTryTouchKeys();
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Piano className="h-4 w-4 text-sky-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Practice with On-Screen Keys
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Play directly on screen without mic or MIDI
                    </div>
                  </div>
                </div>
                <span className="text-xs font-medium text-sky-600 dark:text-sky-400 shrink-0">
                  Launch
                </span>
              </button>
            </div>
          </section>

          {/* 2. Practice Progress & Daily Goal */}
          <section className="space-y-4 pt-5 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Practice Progress
              </h3>
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {store.drillsCompleted} drills completed
              </span>
            </div>

            <div className="grid grid-cols-4 gap-3 text-center rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40">
              <div>
                <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {completedCount}/{effectiveTotalLessons}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Lessons</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold tabular-nums text-amber-500">
                  {totalStars}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Stars</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold tabular-nums text-sky-600 dark:text-sky-400">
                  {store.streakDays}d
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Streak</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {store.totalMinutesPracticed.toFixed(0)}m
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Time</div>
              </div>
            </div>

            {/* Tier breakdown quick filters */}
            <div className="grid grid-cols-3 gap-2">
              {LESSON_DIFFICULTIES.map((tier) => {
                const stat = difficultyStats[tier];
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => {
                      onSelectDifficultyFilter(tier);
                      onClose();
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-center hover:border-sky-500/50 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {tier}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {stat.completed}/{stat.total}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Daily Practice Goal */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <Target
                    className={`h-3.5 w-3.5 ${goalReached ? 'text-emerald-500' : 'text-sky-500'}`}
                  />
                  <span>Daily Goal</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(store.dailyGoalMinutes);
                    setEditingGoal((v) => !v);
                  }}
                  className="font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  {editingGoal ? 'Cancel' : 'Edit'}
                </button>
              </div>

              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {todayMinutes % 1 === 0 ? todayMinutes : todayMinutes.toFixed(1)} /{' '}
                  {store.dailyGoalMinutes} min
                </span>
                <span
                  className={
                    goalReached
                      ? 'font-medium text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {goalReached ? 'Goal reached' : `${dailyGoalPct}% today`}
                </span>
              </div>

              <div
                className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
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
                <div className="pt-2 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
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
                  <input
                    type="range"
                    min={5}
                    max={90}
                    step={5}
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(Number(e.target.value))}
                    aria-label="Daily target minutes"
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onSaveDailyGoal(goalDraft);
                      setEditingGoal(false);
                    }}
                    className="w-full min-h-[40px] rounded-xl bg-sky-600 text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    Save Daily Goal ({goalDraft} min)
                  </button>
                </div>
              )}
            </div>

            {/* 7-Day Consistency Chart */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  7-Day Consistency
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {activeDaysInWeek}/7 active
                </span>
              </div>

              <div className="relative">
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
                <div className="grid grid-cols-7 gap-2 h-14 items-end">
                  {last7Days.map((day) => {
                    const heightPct =
                      day.minutes > 0
                        ? Math.max(14, Math.round((day.minutes / chartMaxMinutes) * 100))
                        : 0;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => setSelectedDayKey(day.dateKey)}
                        onMouseEnter={() => setSelectedDayKey(day.dateKey)}
                        aria-label={`${day.fullLabel}: ${day.minutes} minutes`}
                        className="h-full w-full flex items-end rounded-md bg-slate-100 dark:bg-slate-800/70 overflow-hidden cursor-pointer"
                      >
                        {heightPct > 0 && (
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-sm ${
                              day.goalMet ? 'bg-emerald-500' : 'bg-sky-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 text-center font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                {last7Days.map((day) => (
                  <span
                    key={`d-${day.dateKey}`}
                    className={day.isToday ? 'font-bold text-sky-600 dark:text-sky-400' : ''}
                  >
                    {day.dayShort}
                  </span>
                ))}
              </div>

              {inspectedDay && (
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{inspectedDay.isToday ? 'Today' : inspectedDay.fullLabel}</span>
                  <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {inspectedDay.minutes % 1 === 0
                      ? inspectedDay.minutes
                      : inspectedDay.minutes.toFixed(1)}{' '}
                    min
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* 3. App, Appearance & Offline Backup */}
          <section className="space-y-3 pt-5 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              App &amp; Offline Data
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-sky-500" />}
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </button>

              {fullscreenSupported && !isFullscreenPWA ? (
                <button
                  type="button"
                  onClick={() => void onToggleFullscreen()}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                  {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void onForceUpdatePWA()}
                  disabled={isUpdatingApp}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-sky-500 ${isUpdatingApp ? 'animate-spin' : ''}`} />
                  {isUpdatingApp ? 'Updating…' : 'Update App'}
                </button>
              )}
            </div>

            {/* Key Note Labels Preference (Western / Both / Indian Sargam) */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Key Note Labels
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {learningStyle === 'indian'
                    ? `${saOption.shortLabel} = Sa (${saOption.indianName})`
                    : 'C = Sa (Indian Sargam)'}
                </span>
              </div>
              <div
                className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                role="group"
                aria-label="Key note label format"
              >
                {(
                  [
                    { id: 'western', label: 'C D E' },
                    { id: 'both', label: 'C · Sa' },
                    { id: 'sargam', label: 'Sa Re Ga' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeNoteLabelMode(opt.id)}
                    className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      noteLabelMode === opt.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <PWAInstallButton />
              {fullscreenSupported && !isFullscreenPWA && (
                <button
                  type="button"
                  onClick={() => void onForceUpdatePWA()}
                  disabled={isUpdatingApp}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-sky-500 ${isUpdatingApp ? 'animate-spin' : ''}`} />
                  {isUpdatingApp ? 'Updating…' : 'Update App'}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Dual offline backup</span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export
                </button>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Restore
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={onImportBackup}
                  className="hidden"
                />
              </div>
            </div>

            {syncNotice && (
              <p role="status" className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {syncNotice}
              </p>
            )}
          </section>

          {/* 4. About & Version */}
          <section
            ref={aboutSectionRef}
            className="space-y-3 pt-5 border-t border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Info className="h-3.5 w-3.5 text-sky-500" />
                About {APP_INFO.name}
              </h3>
              <span className="font-mono text-xs font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                v{APP_INFO.version}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 space-y-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {APP_INFO.tagline}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {APP_INFO.description}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 text-xs">
                <div>
                  <dt className="text-[11px] text-slate-400 dark:text-slate-500">Version</dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    v{APP_INFO.version}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-400 dark:text-slate-500">Library</dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {learningStyle === 'indian'
                      ? `${INDIAN_LESSONS.length} Indian · ${INDIAN_CURRICULUM_STAGES.length} stages`
                      : `${LESSONS.length} lessons · ${CURRICULUM_STAGES.length} stages`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-400 dark:text-slate-500">Inputs</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200">
                    Mic · USB-MIDI · Touch
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-400 dark:text-slate-500">Storage</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200">
                    {cloudUser ? 'Cloud Sync + Local' : 'Offline-first (Local)'}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
