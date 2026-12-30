import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  ChevronRight,
  Compass,
  Dices,
  Drum,
  Ear,
  FileMusic,
  Hand as HandIcon,
  Play,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AndroidRolandMidiModal } from './components/AndroidRolandMidiModal';
import { pianoSynth } from './audio/pianoSynth';
import { CalibrationWizard } from './components/CalibrationWizard';
import { CTK551Hub } from './components/CTK551Hub';
import { DailyGuruView } from './components/DailyGuruView';
import { EarTrainingStudio } from './components/EarTrainingStudio';
import { FreePlayTuner } from './components/FreePlayTuner';
import { GuidedPathView } from './components/GuidedPathView';
import { IndianRiyazHub, RiyazSubTab } from './components/IndianRiyazHub';
import { LaunchSignInModal } from './components/LaunchSignInModal';
import { LeftHandGymView } from './components/LeftHandGymView';
import {
  MobileBottomNav,
  MobileExploreSheet,
  WesternDrillsSubTab,
} from './components/MobileNavAndExplore';
import { PostureDynamicsClinic } from './components/PostureDynamicsClinic';
import { PracticeDrillsView } from './components/PracticeDrillsView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PracticeStudio } from './components/PracticeStudio';
import { RhythmTapperDrill } from './components/RhythmTapperDrill';
import { SheetMusicTrainer } from './components/SheetMusicTrainer';
import { SongImportModal } from './components/SongImportModal';
import { StudioSettingsDrawer } from './components/StudioSettingsDrawer';
import { StyleSelectorModal } from './components/StyleSelectorModal';
import { TheoryAndImprovLab } from './components/TheoryAndImprovLab';
import { ToolSwitcherBar } from './components/ToolSwitcherBar';
import { TrinityExamHub, TrinityHubFocus } from './components/trinity/TrinityExamHub';
import {
  deleteImportedSong,
  isSupportedSongFile,
  loadImportedSongs,
  parseSongFile,
  saveImportedSong,
} from './utils/songImporter';
import { APP_INFO } from './constants/appInfo';
import {
  fetchCloudLearnerStore,
  pushCloudLearnerStore,
  signInWithGoogle,
  signOutCloudSync,
  subscribeAuthState,
  subscribeCloudLearnerStore,
} from './firebase';
import { useMidi } from './hooks/useMidi';
import { forceUpdatePWA, useFullscreen, usePWAInstall } from './hooks/usePWAInstall';
import { CURRICULUM_STAGES, LESSONS } from './data/curriculum';
import { INDIAN_CURRICULUM_STAGES, INDIAN_LESSONS } from './data/indianCurriculum';
import {
  getActiveGuidedStep,
  getGuidedStepById,
  getNextGuidedStepAfterId,
  getNextGuidedStepAfterLesson,
  GuidedStepAction,
  markGuidedMilestoneVisited,
  resolveGuidedLesson,
  WesternTrackId,
} from './data/guidedPath';
import {
  getLessonReviewStatus,
  loadSavedLessonIds,
  toggleSavedLessonId,
} from './data/westernCourses';
import {
  CalibrationProfile,
  GuideMode,
  HandFilter,
  InputSource,
  LearnerStore,
  LearningStyle,
  Lesson,
  LessonDifficulty,
  PlayMode,
  TrinityGradeId,
  TrinityMockResult,
} from './types/music';
import { DrillConfig, generateDrillLesson } from './utils/drillGenerator';
import { LESSON_DIFFICULTIES } from './utils/lessonDifficulty';
import { getIndianSaOption, INDIAN_SA_OPTIONS, NoteLabelMode } from './utils/musicTheory';
import {
  exportLearnerBackupJson,
  getLocalDateKey,
  importLearnerBackupJson,
  loadLearnerStore,
  loadThemePreference,
  markGuidedDailySlotDone,
  mergeLearnerStores,
  recordLessonResult,
  recordPracticeMinutes,
  recordTrinityMockResult,
  recordTrinityTestScore,
  saveLearnerStore,
  saveThemePreference,
  setGuidedPathStartPhase,
  syncStoreWithIndexedDB,
  updateDailyGoalMinutes,
  updateTransposeSemitones,
} from './utils/storage';

type AppTab = 'curriculum' | 'notation' | 'trinity' | 'drills' | 'ctk551' | 'tuner';
type KeyFilter = 'all' | 'C Major' | 'G Major (1♯)' | 'F Major (1♭)' | 'A Minor';
type LibraryHandFilter = 'all' | HandFilter;
type LibraryStatusFilter = 'all' | 'not-tried' | 'due-review' | 'mastered' | 'saved';

const GUIDE_MODE_STORAGE_KEY = 'keystep_ctk551_guide_mode_v1';
const PLAY_MODE_STORAGE_KEY = 'keystep_ctk551_play_mode_v1';
const NOTE_LABEL_MODE_STORAGE_KEY = 'keystep_note_label_mode_v1';
const LEARNING_STYLE_STORAGE_KEY = 'keystep_learning_style_v1';
const INDIAN_SA_STORAGE_KEY = 'keystep_indian_sa_v3';

const GUIDE_MODE_OPTIONS: { value: GuideMode; label: string }[] = [
  { value: 'sheet', label: 'Sheet Music' },
  { value: 'waterfall', label: 'Waterfall' },
  { value: 'fallen', label: 'Fallen Note' },
];

const PLAY_MODE_OPTIONS: { value: PlayMode; label: string }[] = [
  { value: 'wait', label: 'Note Wait' },
  { value: 'listen', label: 'Listen' },
  { value: 'practice', label: 'Practice' },
];

const KEY_FILTER_OPTIONS: KeyFilter[] = [
  'all',
  'C Major',
  'G Major (1♯)',
  'F Major (1♭)',
  'A Minor',
];

function loadSavedLearningStyle(): LearningStyle | null {
  try {
    const raw = localStorage.getItem(LEARNING_STYLE_STORAGE_KEY);
    if (raw === 'western' || raw === 'indian') return raw;
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadSavedIndianSa(): number {
  try {
    const raw = localStorage.getItem(INDIAN_SA_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 11) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 10; // Default B♭ (Kali 5 — Bilawal scale: B♭ – C – D – E♭ – F – G – A – B♭)
}

function loadPreferredGuideMode(): GuideMode {
  try {
    const raw = localStorage.getItem(GUIDE_MODE_STORAGE_KEY);
    if (raw === 'sheet' || raw === 'waterfall' || raw === 'fallen') return raw;
  } catch {
    // ignore storage errors
  }
  return 'sheet';
}

function loadPreferredPlayMode(): PlayMode {
  try {
    const raw = localStorage.getItem(PLAY_MODE_STORAGE_KEY);
    if (raw === 'wait' || raw === 'listen' || raw === 'practice') return raw;
  } catch {
    // ignore storage errors
  }
  return 'wait';
}

function loadPreferredNoteLabelMode(): NoteLabelMode {
  try {
    const raw = localStorage.getItem(NOTE_LABEL_MODE_STORAGE_KEY);
    if (raw === 'western' || raw === 'sargam' || raw === 'both') return raw;
  } catch {
    // ignore storage errors
  }
  return 'western';
}

function getDifficultyTextClasses(tier: LessonDifficulty): string {
  switch (tier) {
    case 'Easy':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Medium':
      return 'text-amber-600 dark:text-amber-400';
    case 'Hard':
      return 'text-rose-600 dark:text-rose-400';
  }
}

/** Minimalist 10-white-key piano graphic highlighting the active lesson's opening key */
const HeroPianoGraphic: React.FC<{ activeMidi: number }> = ({ activeMidi }) => {
  // Display C4 (60) through E5 (76) — 10 crisp white keys
  const whiteMidis = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
  const blackKeys: { midi: number; x: number }[] = [
    { midi: 61, x: 22 },
    { midi: 63, x: 54 },
    { midi: 66, x: 118 },
    { midi: 68, x: 150 },
    { midi: 70, x: 182 },
    { midi: 73, x: 246 },
    { midi: 75, x: 278 },
  ];
  const activePitchClass = ((activeMidi % 12) + 12) % 12;

  return (
    <div
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-950/70 p-3.5"
      aria-hidden="true"
    >
      <svg viewBox="0 0 320 96" className="w-full h-auto block">
        {whiteMidis.map((midi, idx) => {
          const isHighlighted = midi === activeMidi || ((midi % 12) === activePitchClass && idx < 7);
          return (
            <rect
              key={midi}
              x={idx * 32 + 1}
              y={2}
              width={30}
              height={92}
              rx={5}
              className={
                isHighlighted
                  ? 'fill-sky-100 dark:fill-sky-900/60 stroke-sky-500/80'
                  : 'fill-white dark:fill-slate-200 stroke-slate-300 dark:stroke-slate-700'
              }
              strokeWidth={1.2}
            />
          );
        })}
        {blackKeys.map((bk) => {
          const isHighlighted = bk.midi === activeMidi;
          return (
            <rect
              key={bk.midi}
              x={bk.x}
              y={2}
              width={20}
              height={56}
              rx={4}
              className={
                isHighlighted
                  ? 'fill-sky-500 stroke-sky-300'
                  : 'fill-slate-900 dark:fill-slate-950 stroke-slate-800'
              }
              strokeWidth={1}
            />
          );
        })}
      </svg>
    </div>
  );
};

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadThemePreference());
  const [store, setStore] = useState<LearnerStore>(() => loadLearnerStore());
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(
    () => loadSavedLearningStyle() ?? 'western'
  );
  const [hasChosenStyle, setHasChosenStyle] = useState<boolean>(
    () => loadSavedLearningStyle() !== null
  );
  const [indianSaPitchClass, setIndianSaPitchClass] = useState<number>(() => loadSavedIndianSa());
  const [indianSelectedStageId, setIndianSelectedStageId] = useState<number | 'all'>(() => {
    const initialStore = loadLearnerStore();
    const nextIncomplete = INDIAN_LESSONS.find((l) => !initialStore.progress[l.id]?.completed);
    return nextIncomplete?.stageId ?? 1;
  });
  const [indianRaagsOnly, setIndianRaagsOnly] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('curriculum');
  const [learnView, setLearnView] = useState<'guided' | 'library'>('guided');
  const [westernTrack, setWesternTrack] = useState<WesternTrackId>(() => {
    try {
      const saved = localStorage.getItem('keystep_western_track_v1');
      if (saved === 'chord-21-day' || saved === 'complete') return saved;
    } catch {
      // ignore storage errors
    }
    return 'complete';
  });
  const handleChangeWesternTrack = (track: WesternTrackId) => {
    setWesternTrack(track);
    try {
      localStorage.setItem('keystep_western_track_v1', track);
    } catch {
      // ignore storage errors
    }
  };
  const [indianLearnView, setIndianLearnView] = useState<'guided' | 'library'>('guided');
  const [notationTraditionOverride, setNotationTraditionOverride] = useState<
    'western' | 'indian' | null
  >(null);
  const [riyazFocusTab, setRiyazFocusTab] = useState<{ tab: RiyazSubTab; nonce: number }>({
    tab: 'daily',
    nonce: 0,
  });
  const [trinityFocus, setTrinityFocus] = useState<TrinityHubFocus | null>(null);
  const [drillsView, setDrillsView] = useState<WesternDrillsSubTab>('guru');
  const [selectedStageId, setSelectedStageId] = useState<number | 'all' | 'saved'>(() => {
    const initialStore = loadLearnerStore();
    const nextIncomplete = LESSONS.find((l) => !initialStore.progress[l.id]?.completed);
    return nextIncomplete?.stageId ?? 1;
  });
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | LessonDifficulty>('all');
  const [keyFilter, setKeyFilter] = useState<KeyFilter>('all');
  const [handFilterLibrary, setHandFilterLibrary] = useState<LibraryHandFilter>('all');
  const [statusFilterLibrary, setStatusFilterLibrary] = useState<LibraryStatusFilter>('all');
  const [savedLessonIds, setSavedLessonIds] = useState<string[]>(() => loadSavedLessonIds());
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [showFiltersPopover, setShowFiltersPopover] = useState(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
  const [showMobileExplore, setShowMobileExplore] = useState(false);
  const [settingsFocusSection, setSettingsFocusSection] = useState<'default' | 'about'>('default');
  const activeDailySlotRef = useRef<'warmup' | 'main' | 'finale' | null>(null);

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeLessonTier, setActiveLessonTier] = useState<LessonDifficulty | undefined>(undefined);
  const [activeLessonHandOverride, setActiveLessonHandOverride] = useState<HandFilter | undefined>(
    undefined
  );
  const [activeLessonAutoPlayOtherHand, setActiveLessonAutoPlayOtherHand] = useState<
    boolean | undefined
  >(undefined);
  const [activeLessonExamMode, setActiveLessonExamMode] = useState<boolean>(false);
  const [activeLessonCheckpointMode, setActiveLessonCheckpointMode] = useState<boolean>(false);
  const [activeDrillConfig, setActiveDrillConfig] = useState<DrillConfig | null>(null);
  const [preferredInput, setPreferredInput] = useState<InputSource>('mic');
  const [preferredGuideMode, setPreferredGuideMode] = useState<GuideMode>(() =>
    loadPreferredGuideMode()
  );
  const [preferredPlayMode, setPreferredPlayMode] = useState<PlayMode>(() =>
    loadPreferredPlayMode()
  );
  const [noteLabelMode, setNoteLabelMode] = useState<NoteLabelMode>(() =>
    loadPreferredNoteLabelMode()
  );
  const [showCalibration, setShowCalibration] = useState(false);
  const [showAndroidMidiGuide, setShowAndroidMidiGuide] = useState(false);
  const [showSongImportModal, setShowSongImportModal] = useState(false);
  const [importedSongs, setImportedSongs] = useState<Lesson[]>(() => loadImportedSongs());
  const [globalDragActive, setGlobalDragActive] = useState(false);
  const [isImportingDroppedFile, setIsImportingDroppedFile] = useState(false);
  const globalDragDepthRef = useRef(0);
  const handleGlobalSongDropRef = useRef<(file: File) => Promise<void>>(async () => {});
  const [rescueSourceLesson, setRescueSourceLesson] = useState<{
    lesson: Lesson;
    measures: number[];
    focusReason?: string;
  } | null>(null);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const filtersPopoverRef = useRef<HTMLDivElement | null>(null);

  // Firebase Cross-Device Cloud Sync state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningInCloud, setIsSigningInCloud] = useState(false);
  const [launchAuthDismissed, setLaunchAuthDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('keystep_launch_auth_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>(
    'idle'
  );
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const cloudDocExistsRef = useRef(false);
  const skipNextCloudPushRef = useRef(false);
  const lastPushedStoreJsonRef = useRef<string>('');
  const storeRef = useRef<LearnerStore>(store);
  storeRef.current = store;

  const { isSupported: fullscreenSupported, isFullscreen, toggleFullscreen } = useFullscreen();
  const { isFullscreenPWA } = usePWAInstall();
  const { midiState, connectMidi, setMidiOut, setAutoTone } = useMidi();

  // Sync localStorage with IndexedDB backup mirror on startup & detect completed force-update reload
  useEffect(() => {
    let active = true;
    void syncStoreWithIndexedDB(loadLearnerStore()).then((synced) => {
      if (active) setStore(synced);
    });

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('v')) {
        url.searchParams.delete('v');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        setSyncNotice('Updated to latest version · lesson memory preserved');
      }
    } catch {
      // ignore URL cleanup errors
    }

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!syncNotice) return;
    const id = window.setTimeout(() => setSyncNotice(null), 4500);
    return () => window.clearTimeout(id);
  }, [syncNotice]);

  // Listen for Firebase Auth state changes
  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      setCloudUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
        cloudDocExistsRef.current = false;
        lastPushedStoreJsonRef.current = '';
      }
    });
    return unsub;
  }, []);

  // Initial pull/merge + real-time listener when authenticated (never writes inside onSnapshot)
  useEffect(() => {
    if (!authReady || !cloudUser || !cloudUser.emailVerified) return;
    let active = true;
    let unsubSnapshot: (() => void) | null = null;

    const bootstrapCloudSync = async () => {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        const remote = await fetchCloudLearnerStore(cloudUser.uid);
        if (!active) return;

        if (remote) {
          cloudDocExistsRef.current = true;
          const merged = mergeLearnerStores(storeRef.current, remote);
          const mergedJson = JSON.stringify(merged);
          const remoteBaseline = JSON.stringify(mergeLearnerStores(merged, remote));

          skipNextCloudPushRef.current = true;
          saveLearnerStore(merged);
          setStore(merged);

          if (mergedJson !== JSON.stringify(storeRef.current) || remoteBaseline === mergedJson) {
            // Push merged state once if local had extra stars/minutes not yet in cloud
            const localAhead =
              merged.totalMinutesPracticed > (remote.totalMinutesPracticed ?? 0) ||
              Object.keys(merged.progress).length > Object.keys(remote.progress ?? {}).length ||
              merged.drillsCompleted > (remote.drillsCompleted ?? 0);
            if (localAhead) {
              await pushCloudLearnerStore(cloudUser, merged, true);
            }
          }
          lastPushedStoreJsonRef.current = mergedJson;
        } else {
          cloudDocExistsRef.current = false;
          await pushCloudLearnerStore(cloudUser, storeRef.current, false);
          cloudDocExistsRef.current = true;
          lastPushedStoreJsonRef.current = JSON.stringify(storeRef.current);
        }

        if (!active) return;
        setCloudSyncStatus('synced');

        // Subscribe to remote changes from other devices (read-only; never writes back here)
        unsubSnapshot = subscribeCloudLearnerStore(
          cloudUser.uid,
          (incoming) => {
            if (!active) return;
            cloudDocExistsRef.current = true;
            const merged = mergeLearnerStores(storeRef.current, incoming);
            const mergedJson = JSON.stringify(merged);
            if (mergedJson === JSON.stringify(storeRef.current)) return;
            skipNextCloudPushRef.current = true;
            lastPushedStoreJsonRef.current = mergedJson;
            saveLearnerStore(merged);
            setStore(merged);
            setCloudSyncStatus('synced');
          },
          () => {
            if (!active) return;
            setCloudSyncStatus('error');
            setCloudSyncError('Could not listen to cloud updates right now.');
          }
        );
      } catch {
        if (!active) return;
        setCloudSyncStatus('error');
        setCloudSyncError('Cloud sync paused — local progress is safe.');
      }
    };

    void bootstrapCloudSync();

    return () => {
      active = false;
      unsubSnapshot?.();
    };
  }, [authReady, cloudUser]);

  // Debounced cloud push on local store changes (skips no-op & remote-echo updates)
  useEffect(() => {
    if (!authReady || !cloudUser || !cloudUser.emailVerified) return;
    if (skipNextCloudPushRef.current) {
      skipNextCloudPushRef.current = false;
      return;
    }
    const serialized = JSON.stringify(store);
    if (serialized === lastPushedStoreJsonRef.current) return;

    const timer = window.setTimeout(async () => {
      setCloudSyncStatus('syncing');
      try {
        await pushCloudLearnerStore(cloudUser, store, cloudDocExistsRef.current);
        cloudDocExistsRef.current = true;
        lastPushedStoreJsonRef.current = serialized;
        setCloudSyncStatus('synced');
        setCloudSyncError(null);
      } catch {
        setCloudSyncStatus('error');
        setCloudSyncError('Sync retry pending — saved locally.');
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [authReady, cloudUser, store]);

  const handleSignInCloud = async () => {
    setCloudSyncError(null);
    setIsSigningInCloud(true);
    try {
      await signInWithGoogle();
      setLaunchAuthDismissed(true);
      setSyncNotice('Signed in · Cloud sync enabled across devices');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setCloudSyncError('Sign-in did not complete. Please allow popups and try again.');
      }
    } finally {
      setIsSigningInCloud(false);
    }
  };

  const handleDismissLaunchSignIn = () => {
    setLaunchAuthDismissed(true);
    setCloudSyncError(null);
    try {
      sessionStorage.setItem('keystep_launch_auth_dismissed_v1', '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleSignOutCloud = async () => {
    try {
      await signOutCloudSync();
      setSyncNotice('Signed out · Progress remains saved on this device');
    } catch {
      setCloudSyncError('Could not sign out right now.');
    }
  };

  const handleManualCloudSync = async () => {
    if (!cloudUser) return;
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const remote = await fetchCloudLearnerStore(cloudUser.uid);
      const merged = remote ? mergeLearnerStores(storeRef.current, remote) : storeRef.current;
      skipNextCloudPushRef.current = true;
      saveLearnerStore(merged);
      setStore(merged);
      await pushCloudLearnerStore(cloudUser, merged, Boolean(remote) || cloudDocExistsRef.current);
      cloudDocExistsRef.current = true;
      lastPushedStoreJsonRef.current = JSON.stringify(merged);
      setCloudSyncStatus('synced');
      setSyncNotice('Cloud progress synced across devices');
    } catch {
      setCloudSyncStatus('error');
      setCloudSyncError('Sync failed — check connection and try again.');
    }
  };

  const handleChangeNoteLabelMode = (mode: NoteLabelMode) => {
    setNoteLabelMode(mode);
    try {
      localStorage.setItem(NOTE_LABEL_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  const handleChangeIndianSa = (saPitchClass: number) => {
    const safeSa = ((Math.round(saPitchClass) % 12) + 12) % 12;
    setIndianSaPitchClass(safeSa);
    try {
      localStorage.setItem(INDIAN_SA_STORAGE_KEY, String(safeSa));
    } catch {
      // ignore storage errors
    }
  };

  const handleChangeLearningStyle = (style: LearningStyle, saPitchClass?: number) => {
    setLearningStyle(style);
    setHasChosenStyle(true);
    try {
      localStorage.setItem(LEARNING_STYLE_STORAGE_KEY, style);
    } catch {
      // ignore storage errors
    }
    if (saPitchClass !== undefined) {
      handleChangeIndianSa(saPitchClass);
    }
    if (style === 'indian') {
      pianoSynth.setTone('harmonium');
      if (noteLabelMode === 'western') {
        handleChangeNoteLabelMode('sargam');
      }
    } else {
      if (pianoSynth.getTone() === 'harmonium') {
        pianoSynth.setTone('grand-piano');
      }
      if (noteLabelMode === 'sargam') {
        handleChangeNoteLabelMode('western');
      }
    }
    setActiveTab('curriculum');
    setSearchQuery('');
    setDifficultyFilter('all');
    setIndianRaagsOnly(false);
  };

  // Close Filters popover when clicking outside
  useEffect(() => {
    if (!showFiltersPopover) return;
    const onPointerDown = (e: MouseEvent) => {
      if (filtersPopoverRef.current && !filtersPopoverRef.current.contains(e.target as Node)) {
        setShowFiltersPopover(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [showFiltersPopover]);

  const handleForceUpdatePWA = async () => {
    setIsUpdatingApp(true);
    saveLearnerStore(store);
    await syncStoreWithIndexedDB(store);
    await forceUpdatePWA();
  };

  const handleExportBackup = () => {
    const json = exportLearnerBackupJson(store);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keystep-progress-${getLocalDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setSyncNotice('Progress backup saved to Downloads');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const merged = importLearnerBackupJson(store, text);
      if (merged) {
        setStore(merged);
        setSyncNotice('Progress backup restored & merged');
      } else {
        setSyncNotice('Invalid backup file');
      }
    };
    reader.readAsText(file);
  };

  const handleChangeGuideMode = (mode: GuideMode) => {
    setPreferredGuideMode(mode);
    try {
      localStorage.setItem(GUIDE_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  const handleChangePlayMode = (mode: PlayMode) => {
    setPreferredPlayMode(mode);
    try {
      localStorage.setItem(PLAY_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  // Auto-prefer MIDI whenever a physical USB/BLE MIDI interface is connected
  useEffect(() => {
    if (midiState.hasHardwareDevice) {
      setPreferredInput('midi');
    } else if (preferredInput === 'midi' && midiState.status === 'no-device') {
      setPreferredInput('mic');
    }
  }, [midiState.hasHardwareDevice, midiState.status, preferredInput]);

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

  const isIndianStyle = learningStyle === 'indian';
  const activeSaOption = useMemo(
    () => getIndianSaOption(indianSaPitchClass),
    [indianSaPitchClass]
  );

  const completedCount = useMemo(() => {
    const list = isIndianStyle ? INDIAN_LESSONS : LESSONS;
    return list.filter((l) => store.progress[l.id]?.completed).length;
  }, [isIndianStyle, store.progress]);

  const totalStars = useMemo(() => {
    const list = isIndianStyle ? INDIAN_LESSONS : LESSONS;
    return list.reduce((acc, l) => acc + (store.progress[l.id]?.stars ?? 0), 0);
  }, [isIndianStyle, store.progress]);

  const difficultyStats = useMemo(() => {
    const list = isIndianStyle ? INDIAN_LESSONS : LESSONS;
    const map: Record<LessonDifficulty, { total: number; completed: number }> = {
      Easy: { total: 0, completed: 0 },
      Medium: { total: 0, completed: 0 },
      Hard: { total: 0, completed: 0 },
    };
    list.forEach((l) => {
      map[l.difficulty].total += 1;
      if (store.progress[l.id]?.completed) {
        map[l.difficulty].completed += 1;
      }
    });
    return map;
  }, [isIndianStyle, store.progress]);

  const indianRecommendedLesson = useMemo(() => {
    const pool = indianRaagsOnly
      ? INDIAN_LESSONS.filter((l) => l.stageId === 4 || l.stageId === 6)
      : difficultyFilter !== 'all'
        ? INDIAN_LESSONS.filter((l) => l.difficulty === difficultyFilter)
        : INDIAN_LESSONS;
    const firstIncomplete = pool.find((l) => !store.progress[l.id]?.completed);
    return firstIncomplete ?? pool[0] ?? INDIAN_LESSONS[0];
  }, [indianRaagsOnly, difficultyFilter, store.progress]);

  const recommendedLesson = useMemo(() => {
    if (isIndianStyle) return indianRecommendedLesson;
    const pool =
      selectedStageId === 8
        ? LESSONS.filter((l) => l.stageId === 8)
        : difficultyFilter !== 'all'
          ? LESSONS.filter((l) => l.difficulty === difficultyFilter)
          : LESSONS;
    const firstIncomplete = pool.find((l) => !store.progress[l.id]?.completed);
    return firstIncomplete ?? pool[0] ?? LESSONS[0];
  }, [isIndianStyle, indianRecommendedLesson, store.progress, difficultyFilter, selectedStageId]);

  const filteredIndianLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INDIAN_LESSONS.filter((lesson) => {
      if (difficultyFilter !== 'all' && lesson.difficulty !== difficultyFilter) return false;
      if (indianRaagsOnly && lesson.stageId !== 4 && lesson.stageId !== 6) return false;
      if (!q && !indianRaagsOnly && indianSelectedStageId !== 'all' && lesson.stageId !== indianSelectedStageId) {
        return false;
      }
      if (q) {
        const meta = lesson.indianMeta;
        const hay =
          `${lesson.title} ${lesson.subtitle} ${lesson.description} ${lesson.difficulty} ${meta?.raag ?? ''} ${meta?.thaat ?? ''} ${meta?.taal ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [difficultyFilter, indianRaagsOnly, indianSelectedStageId, searchQuery]);

  const [activeGuidedStepId, setActiveGuidedStepId] = useState<string | null>(null);
  const [guidedMilestoneTick, setGuidedMilestoneTick] = useState<number>(0);

  const activeGuided = useMemo(
    () => getActiveGuidedStep(store, learningStyle, westernTrack),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, learningStyle, westernTrack, guidedMilestoneTick]
  );

  const activeGuidedContext = useMemo(() => {
    if (!activeGuidedStepId) return null;
    const found = getGuidedStepById(activeGuidedStepId, learningStyle, westernTrack);
    if (!found) return null;
    const nextStep = getNextGuidedStepAfterId(
      activeGuidedStepId,
      store,
      learningStyle,
      westernTrack
    );
    return { ...found, nextStep };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGuidedStepId, learningStyle, westernTrack, store, guidedMilestoneTick]);

  const postureFallbackNextStep = useMemo(
    () =>
      getNextGuidedStepAfterId(
        isIndianStyle ? 'igp-1-posture' : 'gp-1-posture',
        store,
        learningStyle,
        westernTrack
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isIndianStyle, store, learningStyle, westernTrack, guidedMilestoneTick]
  );

  const returnToGuidedRoadmap = () => {
    setActiveGuidedStepId(null);
    setActiveTab('curriculum');
    if (isIndianStyle) {
      setIndianRaagsOnly(false);
      setIndianLearnView('guided');
    } else {
      setLearnView('guided');
    }
  };

  const handleSelectStartingPhase = (phase: 1 | 2 | 3 | 4 | 5) => {
    setStore((prev) => setGuidedPathStartPhase(prev, phase));
  };

  const handleSaveCalibration = (profile: CalibrationProfile) => {
    const next: LearnerStore = { ...store, calibration: profile };
    setStore(next);
    saveLearnerStore(next);
    setPreferredInput('mic');
    setShowCalibration(false);
  };

  const handleToggleSaveLesson = (lessonId: string) => {
    setSavedLessonIds((prev) => toggleSavedLessonId(prev, lessonId));
  };

  const handleLessonComplete = (
    lessonId: string,
    accuracy: number,
    trickyMeasures: number[],
    elapsedMinutes: number,
    difficultyTier?: LessonDifficulty,
    playMode?: PlayMode
  ) => {
    setStore((prev) => {
      let next = recordLessonResult(
        prev,
        lessonId,
        accuracy,
        trickyMeasures,
        elapsedMinutes,
        difficultyTier,
        playMode
      );
      if (activeDailySlotRef.current) {
        next = markGuidedDailySlotDone(next, activeDailySlotRef.current);
      }
      if (
        activeGuided.step.action.type === 'lesson' &&
        activeGuided.step.action.lessonId === lessonId
      ) {
        next = markGuidedDailySlotDone(next, 'main');
      }
      return next;
    });
  };

  const handleLogPracticeTime = (elapsedMinutes: number) => {
    setStore((prev) => recordPracticeMinutes(prev, elapsedMinutes));
  };

  const handleSaveDailyGoal = (minutes: number) => {
    setStore((prev) => updateDailyGoalMinutes(prev, minutes));
  };

  const handleUpdateTranspose = (semitones: number) => {
    setStore((prev) => updateTransposeSemitones(prev, semitones));
  };

  const handleLaunchLesson = (
    lesson: Lesson,
    inputOverride?: InputSource,
    tierOverride?: LessonDifficulty,
    handOptions?: {
      initialHandFilter?: HandFilter;
      initialAutoPlayOtherHand?: boolean;
      examMode?: boolean;
      checkpointMode?: boolean;
    }
  ) => {
    if (inputOverride) setPreferredInput(inputOverride);
    setActiveDrillConfig(null);
    setActiveLessonTier(tierOverride ?? lesson.difficulty);
    setActiveLessonHandOverride(handOptions?.initialHandFilter);
    setActiveLessonAutoPlayOtherHand(handOptions?.initialAutoPlayOtherHand);
    setActiveLessonExamMode(Boolean(handOptions?.examMode));
    setActiveLessonCheckpointMode(Boolean(handOptions?.checkpointMode));
    setActiveLesson(lesson);
  };

  const handleStartDrill = (lesson: Lesson, config: DrillConfig) => {
    setActiveDrillConfig(config);
    setActiveLessonTier(lesson.difficulty);
    setActiveLessonHandOverride(undefined);
    setActiveLessonAutoPlayOtherHand(undefined);
    setActiveLessonExamMode(false);
    setActiveLessonCheckpointMode(false);
    setActiveLesson(lesson);
  };

  const handleGenerateNextDrill = () => {
    if (!activeDrillConfig) return;
    const nextConfig: DrillConfig = {
      ...activeDrillConfig,
      seed: Math.floor(Date.now() % 1000000) + Math.floor(Math.random() * 997),
    };
    setActiveDrillConfig(nextConfig);
    const nextDrill = generateDrillLesson(nextConfig, store);
    setActiveLessonTier(nextDrill.difficulty);
    setActiveLesson(nextDrill);
  };

  const executeGuidedAction = (
    action: GuidedStepAction,
    dailySlot?: 'warmup' | 'main' | 'finale',
    stepId?: string,
    options?: { isCheckpoint?: boolean }
  ) => {
    activeDailySlotRef.current = dailySlot ?? null;

    if (action.type === 'lesson' && action.lessonId) {
      setActiveGuidedStepId(null);
      const resolved = resolveGuidedLesson(action.lessonId);
      if (resolved) {
        handleLaunchLesson(
          resolved,
          midiState.hasHardwareDevice ? 'midi' : undefined,
          undefined,
          options?.isCheckpoint ? { checkpointMode: true } : undefined
        );
      }
      return;
    }

    // Non-lesson guided checkpoints (Studio Clinics / Sheet Trainer / Trinity drills & exams)
    setActiveLesson(null);
    setActiveDrillConfig(null);
    setActiveGuidedStepId(stepId ?? null);
    if (stepId && (action.type === 'sheet-trainer' || action.type === 'studio')) {
      markGuidedMilestoneVisited(stepId);
      setGuidedMilestoneTick((t) => t + 1);
    }
    if (dailySlot) {
      setStore((prev) => markGuidedDailySlotDone(prev, dailySlot));
    }

    if (action.type === 'sheet-trainer') {
      setNotationTraditionOverride(
        action.notationTradition ?? (isIndianStyle ? 'indian' : 'western')
      );
      setActiveTab('notation');
      return;
    }

    if (action.type === 'studio') {
      const target = action.studioTab ?? 'guru';
      if (isIndianStyle) {
        const mapped: RiyazSubTab =
          target === 'ear' ||
          target === 'theory' ||
          target === 'posture' ||
          target === 'taal' ||
          target === 'lhDrone' ||
          target === 'alankar'
            ? target
            : 'daily';
        setRiyazFocusTab({ tab: mapped, nonce: Date.now() });
      } else {
        const mapped =
          target === 'ear' ||
          target === 'theory' ||
          target === 'posture' ||
          target === 'rhythm' ||
          target === 'leftHand' ||
          target === 'drills'
            ? target
            : 'guru';
        setDrillsView(mapped);
      }
      setActiveTab('drills');
      return;
    }

    if (action.type === 'trinity') {
      setTrinityFocus({
        grade: action.trinityGrade ?? 'initial',
        section: action.trinitySection ?? 'repertoire',
        supportingTab: action.trinitySupportingTab,
        openChordDrill: action.openChordDrill,
        nonce: Date.now(),
      });
      setActiveTab('trinity');
    }
  };

  const jumpToBollywood = (scrollToLibrary = false) => {
    setActiveTab('curriculum');
    setLearnView('library');
    setSelectedStageId(8);
    setDifficultyFilter('all');
    setKeyFilter('all');
    setSearchQuery('');
    if (scrollToLibrary) {
      window.setTimeout(() => {
        document.getElementById('curriculum-library')?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    }
  };

  const jumpToLearn = () => {
    setActiveTab('curriculum');
    if (isIndianStyle) {
      setIndianRaagsOnly(false);
      setIndianLearnView('guided');
      return;
    }
    setLearnView('guided');
    if (selectedStageId === 8) {
      const nextCore = LESSONS.find((l) => l.stageId < 8 && !store.progress[l.id]?.completed);
      setSelectedStageId(nextCore?.stageId ?? 1);
    }
  };

  const jumpToNotation = () => {
    setNotationTraditionOverride(isIndianStyle ? 'indian' : 'western');
    setActiveTab('notation');
  };

  const jumpToIndianRaags = () => {
    setActiveTab('curriculum');
    setIndianRaagsOnly(true);
    setIndianLearnView('library');
    setDifficultyFilter('all');
    setSearchQuery('');
  };

  const handleRecordTrinityScore = (
    grade: TrinityGradeId,
    category: 'chordDrillBest' | 'sightReadingBest' | 'auralBest' | 'knowledgeBest',
    score: number
  ) => {
    setStore((prev) => recordTrinityTestScore(prev, grade, category, score));
  };

  const handleRecordTrinityMock = (result: TrinityMockResult) => {
    setStore((prev) => recordTrinityMockResult(prev, result));
  };

  const isSearching = searchQuery.trim().length > 0;

  const savedLessonSet = useMemo(() => new Set(savedLessonIds), [savedLessonIds]);

  // When searching or viewing Saved/filtered status, search across all stages automatically
  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const isCrossStageFilter =
      Boolean(q) || selectedStageId === 'saved' || statusFilterLibrary !== 'all';

    return LESSONS.filter((lesson) => {
      if (difficultyFilter !== 'all' && lesson.difficulty !== difficultyFilter) return false;
      if (handFilterLibrary !== 'all' && lesson.defaultHands !== handFilterLibrary) return false;
      if (keyFilter !== 'all' && lesson.keySignature !== keyFilter) return false;
      if (selectedStageId === 'saved' && !savedLessonSet.has(lesson.id)) return false;
      if (!isCrossStageFilter && selectedStageId !== 'all' && lesson.stageId !== selectedStageId) {
        return false;
      }

      if (statusFilterLibrary !== 'all') {
        const rev = getLessonReviewStatus(store.progress[lesson.id]);
        if (statusFilterLibrary === 'saved' && !savedLessonSet.has(lesson.id)) return false;
        if (statusFilterLibrary === 'not-tried' && rev.status !== 'not-tried') return false;
        if (statusFilterLibrary === 'due-review' && !rev.dueForReview) return false;
        if (statusFilterLibrary === 'mastered' && rev.status !== 'mastered') return false;
      }

      if (q) {
        const hay =
          `${lesson.title} ${lesson.subtitle} ${lesson.description} ${lesson.difficulty} ${lesson.keySignature ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    difficultyFilter,
    handFilterLibrary,
    keyFilter,
    savedLessonSet,
    searchQuery,
    selectedStageId,
    statusFilterLibrary,
    store.progress,
  ]);

  // Global drag-and-drop MIDI / KAR / MusicXML anywhere in KeyStep (when import modal is closed)
  handleGlobalSongDropRef.current = async (file: File) => {
    if (!isSupportedSongFile(file.name)) {
      setSyncNotice('Unsupported file — drop a .mid, .midi, .kar, .musicxml, or .xml song');
      return;
    }
    setIsImportingDroppedFile(true);
    try {
      const summary = await parseSongFile(file, 'auto');
      const updated = saveImportedSong(summary.lesson);
      setImportedSongs(updated);
      setSyncNotice(`Imported "${summary.lesson.title}" (${summary.lesson.steps.length} steps)`);
      handleLaunchLesson(
        summary.lesson,
        midiState.hasHardwareDevice ? 'midi' : undefined,
        summary.lesson.difficulty
      );
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : 'Could not import dropped song file');
    } finally {
      setIsImportingDroppedFile(false);
    }
  };

  useEffect(() => {
    if (showSongImportModal) {
      globalDragDepthRef.current = 0;
      setGlobalDragActive(false);
      return;
    }

    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      globalDragDepthRef.current += 1;
      setGlobalDragActive(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      globalDragDepthRef.current = Math.max(0, globalDragDepthRef.current - 1);
      if (globalDragDepthRef.current === 0) {
        setGlobalDragActive(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      globalDragDepthRef.current = 0;
      setGlobalDragActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        void handleGlobalSongDropRef.current(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [showSongImportModal]);

  const globalDropOverlay =
    globalDragActive || isImportingDroppedFile ? (
      <div
        className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-6"
        aria-live="polite"
      >
        <div className="w-full max-w-md rounded-2xl border-2 border-dashed border-sky-400/90 bg-white/95 dark:bg-slate-900/95 px-8 py-9 text-center shadow-2xl">
          <div className="mx-auto mb-3.5 h-12 w-12 rounded-xl bg-sky-500/12 border border-sky-500/30 flex items-center justify-center text-sky-500 dark:text-sky-400">
            <FileMusic className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {isImportingDroppedFile ? 'Preparing song & smart fingerings…' : 'Drop song to play instantly'}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            Supports MIDI (.mid, .midi, .kar) and MusicXML (.musicxml, .xml) · Parsed locally
          </p>
        </div>
      </div>
    ) : null;

  // Full-screen Practice Studio Mode
  if (activeLesson) {
    const canonicalActiveId = activeLesson.baseLessonId ?? activeLesson.id;
    const nextGuidedStep = activeLesson.isDrill
      ? null
      : getNextGuidedStepAfterLesson(canonicalActiveId, store, learningStyle, westernTrack);
    const isFirstAttempt =
      !activeLesson.isDrill && !(store.progress[canonicalActiveId]?.attempts);

    return (
      <>
        <PracticeStudio
          lesson={activeLesson}
          initialDifficulty={activeLessonTier}
          initialGuideMode={preferredGuideMode}
          initialPlayMode={preferredPlayMode}
          initialHandFilter={activeLessonHandOverride}
          initialAutoPlayOtherHand={activeLessonAutoPlayOtherHand}
          difficultyFilter={difficultyFilter}
          calibration={store.calibration}
          initialInputSource={preferredInput}
          isFirstAttempt={isFirstAttempt}
          guidedNextStep={
            nextGuidedStep
              ? {
                  label: nextGuidedStep.title,
                  onLaunch: () =>
                    executeGuidedAction(nextGuidedStep.action, 'main', nextGuidedStep.id),
                }
              : null
          }
          onExit={() => {
            activeDailySlotRef.current = null;
            setActiveLesson(null);
            setRescueSourceLesson(null);
            setActiveLessonHandOverride(undefined);
            setActiveLessonAutoPlayOtherHand(undefined);
            setActiveLessonExamMode(false);
            setActiveLessonCheckpointMode(false);
            setActiveDrillConfig(null);
          }}
          onOpenCalibration={() => setShowCalibration(true)}
          onOpenAndroidMidiGuide={() => setShowAndroidMidiGuide(true)}
          onSaveCalibration={handleSaveCalibration}
          onUpdateTranspose={handleUpdateTranspose}
          noteLabelMode={noteLabelMode}
          onChangeNoteLabelMode={handleChangeNoteLabelMode}
          learningStyle={learningStyle}
          saPitchClass={indianSaPitchClass}
          onChangeSaPitchClass={handleChangeIndianSa}
          examMode={activeLessonExamMode}
          checkpointMode={activeLessonCheckpointMode}
          rescueSourceLesson={rescueSourceLesson}
          onLaunchRescueDrill={(drillLesson, sourceLesson, measures, focusReason) => {
            setRescueSourceLesson({ lesson: sourceLesson, measures, focusReason });
            setActiveDrillConfig(null);
            setActiveLessonHandOverride(undefined);
            setActiveLessonAutoPlayOtherHand(undefined);
            setActiveLessonExamMode(false);
            setActiveLessonCheckpointMode(false);
            setActiveLessonTier(drillLesson.difficulty);
            setActiveLesson(drillLesson);
          }}
          onReturnFromRescue={() => {
            if (!rescueSourceLesson) return;
            const orig = rescueSourceLesson.lesson;
            setRescueSourceLesson(null);
            setActiveLessonTier(orig.difficulty);
            setActiveLesson(orig);
          }}
          onSelectLesson={(next) => {
            activeDailySlotRef.current = null;
            setRescueSourceLesson(null);
            setActiveDrillConfig(null);
            setActiveLessonHandOverride(undefined);
            setActiveLessonAutoPlayOtherHand(undefined);
            setActiveLessonExamMode(false);
            setActiveLessonCheckpointMode(false);
            setActiveLessonTier(next.difficulty);
            setActiveLesson(next);
          }}
          onLessonComplete={handleLessonComplete}
          onChangeGuideMode={handleChangeGuideMode}
          onChangePlayMode={handleChangePlayMode}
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

        <AndroidRolandMidiModal
          open={showAndroidMidiGuide}
          onClose={() => setShowAndroidMidiGuide(false)}
          onConnected={() => {
            setPreferredInput('midi');
            setSyncNotice('Roland USB-MIDI keyboard connected');
          }}
        />

        <OfflineIndicator />
        {globalDropOverlay}
      </>
    );
  }

  const visibleStages = CURRICULUM_STAGES.filter((stage) =>
    filteredLessons.some((l) => l.stageId === stage.id)
  );
  const progressPct = Math.round((completedCount / Math.max(1, LESSONS.length)) * 100);
  const guidedProgressPct = Math.round(
    (activeGuided.completedSteps / Math.max(1, activeGuided.totalSteps)) * 100
  );
  const activeFilterCount =
    (keyFilter !== 'all' ? 1 : 0) +
    (handFilterLibrary !== 'all' ? 1 : 0) +
    (statusFilterLibrary !== 'all' ? 1 : 0);
  const isBollywoodView = activeTab === 'curriculum' && selectedStageId === 8 && learnView === 'library';
  const showGuidedHero = !isBollywoodView && learnView === 'guided';
  const guidedActiveLesson =
    activeGuided.step.action.type === 'lesson' && activeGuided.step.action.lessonId
      ? resolveGuidedLesson(activeGuided.step.action.lessonId)
      : undefined;
  const recommendedStartMidi = showGuidedHero
    ? (guidedActiveLesson?.steps[0]?.notes[0]?.midi ?? 60)
    : (recommendedLesson.steps[0]?.notes[0]?.midi ?? 60);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24 md:pb-10 landscape-phone:pb-6">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md px-safe">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-13 md:h-15 landscape-phone:h-12 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={jumpToLearn}
            className="font-display text-lg landscape-phone:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            KeyStep
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex landscape-phone:flex items-center gap-7 text-sm landscape-phone:text-xs font-medium"
          >
            {isIndianStyle ? (
              <>
                <button
                  type="button"
                  onClick={jumpToLearn}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'curriculum' && !indianRaagsOnly
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-amber-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Learn
                </button>
                <button
                  type="button"
                  onClick={jumpToNotation}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'notation'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-amber-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Lipi
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('drills')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'drills'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-amber-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Riyaz
                </button>
                <button
                  type="button"
                  onClick={jumpToIndianRaags}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'curriculum' && indianRaagsOnly
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-amber-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Raags
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('tuner')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'tuner'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-amber-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Free Play
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={jumpToLearn}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'curriculum'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-sky-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Learn
                </button>
                <button
                  type="button"
                  onClick={jumpToNotation}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'notation'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-sky-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Notation
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('drills')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'drills'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-sky-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Studio
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('trinity')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'trinity'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-sky-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Trinity
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('tuner')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'tuner'
                      ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-sky-500'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Free Play
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Single Settings button (with subtle emerald dot when Cloud Sync is active) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setSettingsFocusSection('default');
                setShowSettingsDrawer(true);
              }}
              aria-label="Open studio settings, cloud sync and progress"
              title={
                cloudUser
                  ? `Cloud Sync active (${cloudUser.email ?? 'Signed in'}) · Studio settings`
                  : 'Studio settings, Cloud Sync, MIDI, mic setup & progress'
              }
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Settings className="h-4 w-4" />
              {cloudUser && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container (outer px-safe + inner max-w-6xl px-4 sm:px-6 matches header alignment) */}
      <main className="flex-1 w-full px-safe">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-8 landscape-phone:py-4">
          {syncNotice && !showSettingsDrawer && (
          <div
            role="status"
            className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              aria-label="Dismiss notice"
              className="cursor-pointer opacity-75 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Guided Path Context & Next-Step Bar when visiting a Clinic, Notation, or Trinity step from the Roadmap */}
        {activeGuidedContext &&
          (activeTab === 'drills' || activeTab === 'notation' || activeTab === 'trinity') && (
            <div
              className={`mb-5 rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isIndianStyle
                  ? 'border-amber-500/35 bg-amber-500/[0.06] dark:bg-amber-500/[0.08]'
                  : 'border-sky-500/35 bg-sky-500/[0.06] dark:bg-sky-500/[0.08]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                <button
                  type="button"
                  onClick={returnToGuidedRoadmap}
                  className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer shrink-0 ${
                    isIndianStyle
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-sky-700 dark:text-sky-300'
                  }`}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Guided Path
                </button>
                <span className="text-xs text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                  Step {activeGuidedContext.stepNumber}/{activeGuidedContext.totalSteps}:{' '}
                  <strong>{activeGuidedContext.step.title}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeGuidedContext.nextStep ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = activeGuidedContext.nextStep;
                      if (!next) return;
                      executeGuidedAction(next.action, 'main', next.id);
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer ${
                      isIndianStyle
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-sky-600 hover:bg-sky-500'
                    }`}
                  >
                    <span>Next: {activeGuidedContext.nextStep.title}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={returnToGuidedRoadmap}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    Back to Roadmap
                  </button>
                )}
              </div>
            </div>
          )}

        {activeTab === 'tuner' ? (
          <FreePlayTuner
            calibration={store.calibration}
            onOpenCalibration={() => setShowCalibration(true)}
            onUpdateTranspose={handleUpdateTranspose}
            noteLabelMode={noteLabelMode}
            saPitchClass={indianSaPitchClass}
          />
        ) : activeTab === 'notation' ? (
          <SheetMusicTrainer
            calibration={store.calibration}
            onOpenCalibration={() => setShowCalibration(true)}
            onLogPracticeTime={handleLogPracticeTime}
            initialTradition={
              notationTraditionOverride ?? (isIndianStyle ? 'indian' : 'western')
            }
            saPitchClass={indianSaPitchClass}
          />
        ) : activeTab === 'trinity' ? (
          <TrinityExamHub
            store={store}
            calibration={store.calibration}
            initialFocus={trinityFocus}
            onStartLesson={(trinityLesson) => {
              activeDailySlotRef.current = null;
              setActiveDrillConfig(null);
              setActiveLessonTier(trinityLesson.difficulty);
              setActiveLesson(trinityLesson);
            }}
            onRecordTrinityScore={handleRecordTrinityScore}
            onRecordMockExam={handleRecordTrinityMock}
          />
        ) : activeTab === 'drills' ? (
          isIndianStyle ? (
            <IndianRiyazHub
              store={store}
              calibration={store.calibration}
              saPitchClass={indianSaPitchClass}
              initialSubTab={riyazFocusTab.tab}
              subTabNonce={riyazFocusTab.nonce}
              onOpenCalibration={() => setShowCalibration(true)}
              onStartLesson={(lesson, handOpts) =>
                handleLaunchLesson(
                  lesson,
                  midiState.hasHardwareDevice ? 'midi' : undefined,
                  lesson.difficulty,
                  handOpts
                )
              }
              onLogPracticeTime={handleLogPracticeTime}
              onCompletePostureClinic={() => {
                markGuidedMilestoneVisited('igp-1-posture');
                setGuidedMilestoneTick((t) => t + 1);
                const next = activeGuidedContext?.nextStep ?? postureFallbackNextStep;
                if (next) {
                  executeGuidedAction(next.action, 'main', next.id);
                } else {
                  returnToGuidedRoadmap();
                }
              }}
              postureNextStepLabel={
                (activeGuidedContext?.nextStep ?? postureFallbackNextStep)?.title
              }
              onBackToRoadmap={returnToGuidedRoadmap}
            />
          ) : (
          <div className="space-y-6">
            <ToolSwitcherBar<WesternDrillsSubTab>
              activeId={drillsView}
              onSelect={setDrillsView}
              ariaLabel="Training studio mode"
              sheetTitle="Training Studio Tools"
              accent="sky"
              options={[
                {
                  id: 'guru',
                  label: 'Daily Guru',
                  description: 'Personalized 15-minute daily warm-up & song plan',
                  icon: <Award className="h-4 w-4 text-amber-500" aria-hidden="true" />,
                },
                {
                  id: 'ear',
                  label: 'Ear Training',
                  description: 'Intervals, chords & melody playback by ear',
                  icon: <Ear className="h-4 w-4 text-sky-500" aria-hidden="true" />,
                },
                {
                  id: 'theory',
                  label: 'Theory & Chords',
                  description: 'Scales, chord progressions & improvisation lab',
                  icon: <Compass className="h-4 w-4 text-emerald-500" aria-hidden="true" />,
                },
                {
                  id: 'posture',
                  label: 'Posture & Touch',
                  description: 'Bench height, curved fingers & expressive dynamics',
                  icon: <Activity className="h-4 w-4 text-sky-500" aria-hidden="true" />,
                },
                {
                  id: 'rhythm',
                  label: 'Rhythm',
                  description: 'Tap steady grooves, syncopation & subdivisions',
                  icon: <Drum className="h-4 w-4 text-sky-500" aria-hidden="true" />,
                },
                {
                  id: 'leftHand',
                  label: 'Left Hand Gym',
                  description: 'Bass patterns, alberti & hand independence drills',
                  icon: <HandIcon className="h-4 w-4 text-amber-500" aria-hidden="true" />,
                },
                {
                  id: 'drills',
                  label: 'Speed & AI Drills',
                  description: 'Adaptive finger-speed exercises & Gemma drills',
                  icon: <Dices className="h-4 w-4 text-sky-500" aria-hidden="true" />,
                },
              ]}
            />

            {drillsView === 'guru' ? (
              <DailyGuruView
                learningStyle="western"
                store={store}
                onStartLesson={(lesson, opts) =>
                  handleLaunchLesson(
                    lesson,
                    midiState.hasHardwareDevice ? 'midi' : undefined,
                    lesson.difficulty,
                    opts
                  )
                }
                onOpenEarStudio={() => setDrillsView('ear')}
                onOpenPostureClinic={() => setDrillsView('posture')}
                onOpenTheoryLab={() => setDrillsView('theory')}
              />
            ) : drillsView === 'ear' ? (
              <EarTrainingStudio
                learningStyle="western"
                saPitchClass={indianSaPitchClass}
                onLogPracticeTime={handleLogPracticeTime}
              />
            ) : drillsView === 'theory' ? (
              <TheoryAndImprovLab
                learningStyle="western"
                saPitchClass={indianSaPitchClass}
                onStartLesson={(lesson, opts) =>
                  handleLaunchLesson(
                    lesson,
                    midiState.hasHardwareDevice ? 'midi' : undefined,
                    lesson.difficulty,
                    opts
                  )
                }
              />
            ) : drillsView === 'posture' ? (
              <PostureDynamicsClinic
                learningStyle="western"
                saPitchClass={indianSaPitchClass}
                onCompleteAndNext={() => {
                  markGuidedMilestoneVisited('gp-1-posture');
                  setGuidedMilestoneTick((t) => t + 1);
                  const next = activeGuidedContext?.nextStep ?? postureFallbackNextStep;
                  if (next) {
                    executeGuidedAction(next.action, 'main', next.id);
                  } else {
                    returnToGuidedRoadmap();
                  }
                }}
                nextStepLabel={(activeGuidedContext?.nextStep ?? postureFallbackNextStep)?.title}
                onBackToRoadmap={returnToGuidedRoadmap}
              />
            ) : drillsView === 'rhythm' ? (
              <RhythmTapperDrill
                calibration={store.calibration}
                onLogPracticeTime={handleLogPracticeTime}
              />
            ) : drillsView === 'leftHand' ? (
              <LeftHandGymView
                store={store}
                onLaunchWorkout={(workoutLesson, handOptions) =>
                  handleLaunchLesson(
                    workoutLesson,
                    midiState.hasHardwareDevice ? 'midi' : undefined,
                    workoutLesson.difficulty,
                    handOptions
                  )
                }
              />
            ) : (
              <PracticeDrillsView
                store={store}
                onStartDrill={handleStartDrill}
                onLaunchCustomLesson={(customLesson) =>
                  handleLaunchLesson(
                    customLesson,
                    midiState.hasHardwareDevice ? 'midi' : undefined,
                    customLesson.difficulty
                  )
                }
              />
            )}
          </div>
          )
        ) : activeTab === 'ctk551' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
            >
              ← Back to Practice Library
            </button>
            <CTK551Hub
              calibration={store.calibration}
              onUpdateTranspose={handleUpdateTranspose}
              onOpenCalibration={() => setShowCalibration(true)}
              onOpenAndroidMidiGuide={() => setShowAndroidMidiGuide(true)}
            />
          </div>
        ) : isIndianStyle ? (
          <div className="space-y-8">
            {/* Calm, Focused Indian Classical Riyaz Hero */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {!indianRaagsOnly && indianLearnView === 'guided'
                          ? `Phase ${activeGuided.phase.id} of 5`
                          : 'Indian Classical (Hindustani)'}
                      </span>
                      <span aria-hidden="true">·</span>
                      {!indianRaagsOnly && indianLearnView === 'guided' ? (
                        <>
                          <span>{activeGuided.phase.title}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            Step {activeGuided.stepNumber}/{activeGuided.totalSteps}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>
                            {indianRecommendedLesson.indianMeta?.raag ??
                              indianRecommendedLesson.indianMeta?.thaat ??
                              `Stage ${indianRecommendedLesson.stageId}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={getDifficultyTextClasses(indianRecommendedLesson.difficulty)}>
                            {indianRecommendedLesson.difficulty}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">Sa = {activeSaOption.shortLabel}</span>
                      {midiState.hasHardwareDevice && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-emerald-600 dark:text-emerald-400">
                            MIDI Ready
                          </span>
                        </>
                      )}
                    </div>

                    <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance text-slate-900 dark:text-white">
                      {!indianRaagsOnly && indianLearnView === 'guided'
                        ? `Up Next: ${activeGuided.step.title}`
                        : `${completedCount > 0 ? 'Continue Riyaz: ' : 'Start Riyaz: '}${indianRecommendedLesson.title}`}
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                      {!indianRaagsOnly && indianLearnView === 'guided'
                        ? activeGuided.step.subtitle
                        : indianRecommendedLesson.subtitle}
                    </p>
                  </div>

                  {/* Slim Inline Progress Track */}
                  <div className="space-y-2 max-w-md">
                    <div
                      className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                      role="progressbar"
                      aria-label={
                        !indianRaagsOnly && indianLearnView === 'guided'
                          ? 'Hindustani guided Riyaz path completion'
                          : 'Indian Classical curriculum completion'
                      }
                      aria-valuenow={
                        !indianRaagsOnly && indianLearnView === 'guided'
                          ? activeGuided.completedSteps
                          : completedCount
                      }
                      aria-valuemin={0}
                      aria-valuemax={
                        !indianRaagsOnly && indianLearnView === 'guided'
                          ? activeGuided.totalSteps
                          : INDIAN_LESSONS.length
                      }
                    >
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all duration-300"
                        style={{
                          width: `${
                            !indianRaagsOnly && indianLearnView === 'guided'
                              ? Math.max(
                                  Math.round(
                                    (activeGuided.completedSteps /
                                      Math.max(1, activeGuided.totalSteps)) *
                                      100
                                  ),
                                  activeGuided.completedSteps > 0 ? 4 : 0
                                )
                              : Math.max(
                                  Math.round(
                                    (completedCount / Math.max(1, INDIAN_LESSONS.length)) * 100
                                  ),
                                  completedCount > 0 ? 4 : 0
                                )
                          }%`,
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        {!indianRaagsOnly && indianLearnView === 'guided'
                          ? `${activeGuided.completedSteps} of ${activeGuided.totalSteps} path steps`
                          : `${completedCount} of ${INDIAN_LESSONS.length} completed`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-amber-500">
                        {totalStars} Stars
                      </span>
                      {store.streakDays > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{store.streakDays}d streak</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsFocusSection('default');
                          setShowSettingsDrawer(true);
                        }}
                        className="font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        Switch Style
                      </button>
                    </div>
                  </div>

                  {/* Only 2 Clean Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        !indianRaagsOnly && indianLearnView === 'guided'
                          ? executeGuidedAction(
                              activeGuided.step.action,
                              'main',
                              activeGuided.step.id
                            )
                          : handleLaunchLesson(
                              indianRecommendedLesson,
                              midiState.hasHardwareDevice ? 'midi' : undefined
                            )
                      }
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 text-sm font-semibold text-white hover:bg-amber-500 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      {!indianRaagsOnly && indianLearnView === 'guided'
                        ? activeGuided.completedSteps > 0
                          ? 'Continue Guided Riyaz'
                          : 'Start Step 1'
                        : completedCount > 0
                          ? 'Continue Riyaz'
                          : 'Start First Lesson'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        !indianRaagsOnly && indianLearnView === 'guided'
                          ? setIndianLearnView('library')
                          : setActiveTab('drills')
                      }
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {!indianRaagsOnly && indianLearnView === 'guided'
                        ? 'Browse All 6 Stages'
                        : 'Open Riyaz Studio'}
                    </button>
                  </div>
                </div>

                {/* Right Column (Desktop): Clean Piano Visual highlighting active Sa + Movable Sa & Guide Selectors */}
                <div className="hidden lg:flex lg:col-span-5 flex-col gap-4">
                  <HeroPianoGraphic activeMidi={60 + indianSaPitchClass} />

                  <div className="flex items-center justify-between gap-4 px-1 text-xs">
                    <label className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span>Scale (Sa):</span>
                      <select
                        value={indianSaPitchClass}
                        onChange={(e) => handleChangeIndianSa(Number(e.target.value))}
                        aria-label="Home Sa scale pitch"
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none cursor-pointer"
                      >
                        {INDIAN_SA_OPTIONS.map((opt) => (
                          <option key={opt.pitchClass} value={opt.pitchClass}>
                            {opt.shortLabel}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span>Notation:</span>
                      <select
                        value={preferredGuideMode}
                        onChange={(e) => handleChangeGuideMode(e.target.value as GuideMode)}
                        aria-label="Default guide mode"
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none cursor-pointer"
                      >
                        {GUIDE_MODE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.value === 'sheet' ? 'Sargam (Bhatkhande)' : opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </section>

            {!indianRaagsOnly && indianLearnView === 'guided' ? (
              <GuidedPathView
                store={store}
                learningStyle="indian"
                onExecuteAction={executeGuidedAction}
                onSelectStartingPhase={handleSelectStartingPhase}
                onOpenCalibration={() => setShowCalibration(true)}
              />
            ) : (
            <section id="indian-curriculum-library" aria-label="Indian Classical curriculum" className="space-y-5">
              {!indianRaagsOnly && (
                <button
                  type="button"
                  onClick={() => setIndianLearnView('guided')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to Guided Riyaz Path
                </button>
              )}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center justify-between md:justify-start gap-3 sm:gap-5">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {indianRaagsOnly ? 'Foundational Raags & Film Classics' : 'Hindustani Curriculum'}
                  </h2>

                  <div
                    className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    role="group"
                    aria-label="Filter Indian lessons by difficulty"
                  >
                    <button
                      type="button"
                      onClick={() => setDifficultyFilter('all')}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        difficultyFilter === 'all'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      All
                    </button>
                    {LESSON_DIFFICULTIES.map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setDifficultyFilter(tier)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          difficultyFilter === tier
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inline Movable Sa selector (handy on mobile & desktop) + Search */}
                <div className="flex items-center gap-2">
                  <label className="lg:hidden inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                    <span>Sa:</span>
                    <select
                      aria-label="Select Sa pitch"
                      value={indianSaPitchClass}
                      onChange={(e) => handleChangeIndianSa(Number(e.target.value))}
                      className="bg-transparent font-mono font-semibold text-slate-900 dark:text-white outline-none cursor-pointer"
                    >
                      {INDIAN_SA_OPTIONS.map((opt) => (
                        <option key={opt.pitchClass} value={opt.pitchClass} className="bg-white dark:bg-slate-900">
                          {opt.shortLabel}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="relative flex-1 md:flex-none md:w-64">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Raag, Thaat, Bhajan…"
                      aria-label="Search Indian Classical lessons"
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-8 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSongImportModal(true)}
                    title="Import a MIDI (.mid) or MusicXML (.musicxml) song"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Import MIDI / XML</span>
                    <span className="sm:hidden">Import</span>
                  </button>
                </div>
              </div>

              {/* Clean Underlined Stage Tab Strip (6 Hindustani Stages) */}
              {!indianRaagsOnly && (
                <div
                  className="flex items-center gap-5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 no-scrollbar"
                  role="tablist"
                  aria-label="Indian Classical stages"
                >
                  {INDIAN_CURRICULUM_STAGES.map((stage) => {
                    const active = !isSearching && indianSelectedStageId === stage.id;
                    const shortLabel =
                      stage.id === 1
                        ? '1. Swar'
                        : stage.id === 2
                          ? '2. Alankars'
                          : stage.id === 3
                            ? '3. Thaats'
                            : stage.id === 4
                              ? '4. Raags'
                              : stage.id === 5
                                ? '5. Bhajans'
                                : '6. Film Raags';
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setSearchQuery('');
                          setIndianSelectedStageId(stage.id);
                        }}
                        className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'border-amber-500 text-slate-900 dark:text-white'
                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isSearching && indianSelectedStageId === 'all'}
                    onClick={() => {
                      setSearchQuery('');
                      setIndianSelectedStageId('all');
                    }}
                    className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !isSearching && indianSelectedStageId === 'all'
                        ? 'border-amber-500 text-slate-900 dark:text-white'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    All 6 Stages
                  </button>
                </div>
              )}

              {/* My Imported Songs Shelf (MIDI & MusicXML files saved locally) */}
              {importedSongs.length > 0 && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.04] dark:bg-amber-950/20 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileMusic className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        My Imported Songs ({importedSongs.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSongImportModal(true)}
                      className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      + Import Another
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {importedSongs.map((song) => (
                      <div
                        key={song.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {song.title}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {song.steps.length} steps · {song.tempoBpm} BPM ·{' '}
                            {song.defaultHands === 'both'
                              ? 'Both Hands'
                              : song.defaultHands === 'left'
                                ? 'LH'
                                : 'RH'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleLaunchLesson(
                                song,
                                midiState.hasHardwareDevice ? 'midi' : undefined,
                                song.difficulty
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 text-xs font-semibold text-white cursor-pointer"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            Play
                          </button>
                          <button
                            type="button"
                            onClick={() => setImportedSongs(deleteImportedSong(song.id))}
                            aria-label={`Remove ${song.title}`}
                            title="Remove imported song"
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Indian Stages & Lesson Cards */}
              {INDIAN_CURRICULUM_STAGES.filter((st) =>
                filteredIndianLessons.some((l) => l.stageId === st.id)
              ).length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No matching Indian lessons found
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDifficultyFilter('all');
                      setSearchQuery('');
                      setIndianRaagsOnly(false);
                      setIndianSelectedStageId('all');
                    }}
                    className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-500 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="space-y-8">
                  {INDIAN_CURRICULUM_STAGES.filter((st) =>
                    filteredIndianLessons.some((l) => l.stageId === st.id)
                  ).map((stage) => {
                    const stageLessons = filteredIndianLessons.filter(
                      (l) => l.stageId === stage.id
                    );
                    const totalStageLessons = INDIAN_LESSONS.filter((l) => l.stageId === stage.id);
                    const stageDone = totalStageLessons.filter(
                      (l) => store.progress[l.id]?.completed
                    ).length;

                    return (
                      <div key={stage.id} className="space-y-4">
                        <div className="flex items-baseline justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                              0{stage.id}. {stage.title}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {stage.subtitle}
                            </p>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {stageDone}/{totalStageLessons.length}
                          </span>
                        </div>

                        {/* Mobile Portrait Clean Hairline List */}
                        <div className="sm:hidden divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                          {stageLessons.map((lesson) => {
                            const prog = store.progress[lesson.id];
                            const stars = prog?.stars ?? 0;
                            const meta = lesson.indianMeta;

                            return (
                              <button
                                key={lesson.id}
                                type="button"
                                onClick={() => handleLaunchLesson(lesson)}
                                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                    {lesson.title}
                                  </div>
                                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                                    <span className={`font-medium ${getDifficultyTextClasses(lesson.difficulty)}`}>
                                      {lesson.difficulty}
                                    </span>
                                    {meta?.thaat && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{meta.thaat}</span>
                                      </>
                                    )}
                                    {meta?.taal && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="capitalize">{meta.taal}</span>
                                      </>
                                    )}
                                  </div>
                                  <div className="mt-1.5 flex items-center gap-0.5">
                                    {[1, 2, 3].map((st) => (
                                      <Star
                                        key={st}
                                        className={`h-3 w-3 ${
                                          st <= stars
                                            ? 'fill-amber-400 text-amber-400'
                                            : 'text-slate-300 dark:text-slate-700'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                              </button>
                            );
                          })}
                        </div>

                        {/* Desktop & Tablet Crisp 3-Column Card Grid */}
                        <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {stageLessons.map((lesson) => {
                            const prog = store.progress[lesson.id];
                            const stars = prog?.stars ?? 0;
                            const isNext = lesson.id === indianRecommendedLesson.id;
                            const meta = lesson.indianMeta;

                            return (
                              <button
                                key={lesson.id}
                                type="button"
                                onClick={() => handleLaunchLesson(lesson)}
                                className={`group text-left rounded-2xl border p-5 transition-colors flex flex-col justify-between min-h-[132px] cursor-pointer ${
                                  isNext
                                    ? 'border-amber-500/60 bg-white dark:bg-slate-900 hover:border-amber-400'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                              >
                                <div>
                                  <h4 className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                                    {lesson.title}
                                  </h4>
                                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <span className={`font-medium ${getDifficultyTextClasses(lesson.difficulty)}`}>
                                      {lesson.difficulty}
                                    </span>
                                    {meta?.thaat && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{meta.thaat}</span>
                                      </>
                                    )}
                                    {meta?.taal && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="capitalize">{meta.taal}</span>
                                      </>
                                    )}
                                  </div>
                                  {(meta?.vadi || meta?.prahar) && (
                                    <p className="mt-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {[
                                        meta.vadi ? `Vadi ${meta.vadi}` : null,
                                        meta.samvadi ? `Samvadi ${meta.samvadi}` : null,
                                        meta.prahar ?? null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                  )}
                                </div>

                                <div className="mt-4 flex items-center justify-between gap-2">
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
                                      <span className="ml-1.5 font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                                        {prog.bestAccuracy}%
                                      </span>
                                    )}
                                  </div>

                                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 group-hover:bg-amber-500/10 group-hover:text-amber-500 transition-colors">
                                    <Play className="h-3.5 w-3.5 fill-current" />
                                  </span>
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
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Calm, Focused Continue Practice Hero */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
                {/* Left Focal Column */}
                <div className="lg:col-span-7 space-y-5">
                  {showGuidedHero ? (
                    <>
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-sky-600 dark:text-sky-400">
                            {westernTrack === 'chord-21-day'
                              ? `Week ${activeGuided.phase.id} of 3 · 21-Day Chords`
                              : `Phase ${activeGuided.phase.id} of 5`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{activeGuided.phase.title}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Step {activeGuided.stepNumber}/{activeGuided.totalSteps}
                          </span>
                          {midiState.hasHardwareDevice && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                MIDI Ready
                              </span>
                            </>
                          )}
                        </div>

                        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance text-slate-900 dark:text-white">
                          {activeGuided.completedSteps >= activeGuided.totalSteps
                            ? 'All Guided Milestones Complete!'
                            : activeGuided.completedSteps > 0
                              ? `Up Next: ${activeGuided.step.title}`
                              : `Step 1: ${activeGuided.step.title}`}
                        </h1>
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                          {activeGuided.step.subtitle}
                        </p>
                      </div>

                      {/* Slim Inline Progress Track */}
                      <div className="space-y-2 max-w-md">
                        <div
                          className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                          role="progressbar"
                          aria-label="Guided learning path completion"
                          aria-valuenow={activeGuided.completedSteps}
                          aria-valuemin={0}
                          aria-valuemax={activeGuided.totalSteps}
                        >
                          <div
                            className="h-full rounded-full bg-sky-500 transition-all duration-300"
                            style={{
                              width: `${Math.max(
                                guidedProgressPct,
                                activeGuided.completedSteps > 0 ? 4 : 0
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {activeGuided.completedSteps} of {activeGuided.totalSteps} path steps
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-amber-500">
                            {totalStars} Stars
                          </span>
                          {store.streakDays > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {store.streakDays}d streak
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSettingsFocusSection('default');
                              setShowSettingsDrawer(true);
                            }}
                            className="font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            Stats
                          </button>
                        </div>
                      </div>

                      {/* Only 2 Clean Actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            executeGuidedAction(
                              activeGuided.step.action,
                              'main',
                              activeGuided.step.id
                            )
                          }
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 text-sm font-semibold text-white hover:bg-sky-500 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          {activeGuided.completedSteps > 0 ? 'Continue My Path' : 'Start Step 1'}
                        </button>

                        <button
                          type="button"
                          onClick={() => setLearnView('library')}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Browse All Songs
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <span>
                            {recommendedLesson.stageId === 8
                              ? 'Bollywood Classics'
                              : recommendedLesson.stageId === 9
                                ? 'Kids & Sargam'
                                : `Stage ${recommendedLesson.stageId}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={getDifficultyTextClasses(recommendedLesson.difficulty)}>
                            {recommendedLesson.difficulty}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{LESSONS.length} Lessons</span>
                          {midiState.hasHardwareDevice && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                MIDI Ready
                              </span>
                            </>
                          )}
                        </div>

                        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance text-slate-900 dark:text-white">
                          {completedCount > 0 ? 'Continue: ' : 'Start: '}
                          {recommendedLesson.title}
                        </h1>
                      </div>

                      {/* Slim Inline Progress Track */}
                      <div className="space-y-2 max-w-md">
                        <div
                          className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                          role="progressbar"
                          aria-label="Overall curriculum completion"
                          aria-valuenow={completedCount}
                          aria-valuemin={0}
                          aria-valuemax={LESSONS.length}
                        >
                          <div
                            className="h-full rounded-full bg-sky-500 transition-all duration-300"
                            style={{ width: `${Math.max(progressPct, completedCount > 0 ? 4 : 0)}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {completedCount} of {LESSONS.length} completed
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-amber-500">
                            {totalStars} Stars
                          </span>
                          {store.streakDays > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{store.streakDays}d streak</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSettingsFocusSection('default');
                              setShowSettingsDrawer(true);
                            }}
                            className="font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            Stats
                          </button>
                        </div>
                      </div>

                      {/* Only 2 Clean Actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleLaunchLesson(
                              recommendedLesson,
                              midiState.hasHardwareDevice ? 'midi' : undefined
                            )
                          }
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 text-sm font-semibold text-white hover:bg-sky-500 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          {completedCount > 0 ? 'Continue Practice' : 'Start Practice'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            isBollywoodView ? jumpToLearn() : jumpToBollywood(true)
                          }
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {isBollywoodView ? 'Back to Guided Path' : 'Explore Bollywood'}
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Right Column (Desktop): Clean Piano Visual + Quiet Inline Guide/Mode Selectors */}
                <div className="hidden lg:flex lg:col-span-5 flex-col gap-4">
                  <HeroPianoGraphic activeMidi={recommendedStartMidi} />

                  <div className="flex items-center justify-between gap-4 px-1 text-xs">
                    <label className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span>Guide:</span>
                      <select
                        value={preferredGuideMode}
                        onChange={(e) => handleChangeGuideMode(e.target.value as GuideMode)}
                        aria-label="Default guide mode"
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none cursor-pointer"
                      >
                        {GUIDE_MODE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span>Mode:</span>
                      <select
                        value={preferredPlayMode}
                        onChange={(e) => handleChangePlayMode(e.target.value as PlayMode)}
                        aria-label="Default play mode"
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none cursor-pointer"
                      >
                        {PLAY_MODE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </section>

            {showGuidedHero ? (
              <GuidedPathView
                store={store}
                learningStyle="western"
                westernTrack={westernTrack}
                onChangeWesternTrack={handleChangeWesternTrack}
                savedLessonIds={savedLessonIds}
                onToggleSaveLesson={handleToggleSaveLesson}
                onExecuteAction={executeGuidedAction}
                onSelectStartingPhase={handleSelectStartingPhase}
                onOpenCalibration={() => setShowCalibration(true)}
              />
            ) : (
            <section id="curriculum-library" aria-label="Practice library" className="space-y-5">
              {!isBollywoodView && (
                <button
                  type="button"
                  onClick={() => setLearnView('guided')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to Guided Path
                </button>
              )}
              {/* Single Compact Toolbar Row */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center justify-between md:justify-start gap-3 sm:gap-5">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    Practice Library
                  </h2>

                  {/* Single Easy / Medium / Hard Segmented Control */}
                  <div
                    className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    role="group"
                    aria-label="Filter by difficulty"
                  >
                    <button
                      type="button"
                      onClick={() => setDifficultyFilter('all')}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        difficultyFilter === 'all'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      All
                    </button>
                    {LESSON_DIFFICULTIES.map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setDifficultyFilter(tier)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          difficultyFilter === tier
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Compact Search + Single Filters Popover */}
                <div className="flex items-center gap-2 relative" ref={filtersPopoverRef}>
                  <div
                    className={`relative flex-1 md:flex-none md:w-60 ${
                      mobileSearchOpen || searchQuery ? 'block' : 'hidden sm:block'
                    }`}
                  >
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search songs or lessons…"
                      aria-label="Search lessons and songs"
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-8 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Mobile search toggle icon */}
                  {!mobileSearchOpen && !searchQuery && (
                    <button
                      type="button"
                      onClick={() => setMobileSearchOpen(true)}
                      aria-label="Search songs"
                      className="sm:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <Search className="h-4 w-4" />
                    </button>
                  )}

                  {/* Single Filters Button */}
                  <button
                    type="button"
                    onClick={() => setShowFiltersPopover((v) => !v)}
                    aria-expanded={showFiltersPopover}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      showFiltersPopover || activeFilterCount > 0
                        ? 'border-sky-500/60 bg-sky-500/10 text-sky-600 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Filters</span>
                    {activeFilterCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums">({activeFilterCount})</span>
                    )}
                  </button>

                  {/* Import MIDI / MusicXML Song Button */}
                  <button
                    type="button"
                    onClick={() => setShowSongImportModal(true)}
                    title="Import your own MIDI (.mid) or MusicXML (.musicxml) song"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Import Song</span>
                    <span className="sm:hidden">Import</span>
                  </button>

                  {/* Filters Popover (Hand + Status + Key Signature + Studio Defaults) */}
                  {showFiltersPopover && (
                    <div className="absolute right-0 top-12 z-30 w-72 sm:w-80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Library &amp; Studio Defaults
                        </span>
                        {activeFilterCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setKeyFilter('all');
                              setHandFilterLibrary('all');
                              setStatusFilterLibrary('all');
                            }}
                            className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            Reset all
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Hand
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'right', label: 'Right' },
                              { id: 'left', label: 'Left' },
                              { id: 'both', label: 'Both' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setHandFilterLibrary(opt.id)}
                              className={`min-h-[32px] px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                handFilterLibrary === opt.id
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Progress Status
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'not-tried', label: 'Not tried' },
                              { id: 'due-review', label: 'Needs review' },
                              { id: 'mastered', label: 'Mastered' },
                              { id: 'saved', label: 'Saved' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setStatusFilterLibrary(opt.id)}
                              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                statusFilterLibrary === opt.id
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Key Signature
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {KEY_FILTER_OPTIONS.map((k) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setKeyFilter(k)}
                              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                keyFilter === k
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {k === 'all' ? 'All Keys' : k}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Guide Mode
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {GUIDE_MODE_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleChangeGuideMode(opt.value)}
                              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                preferredGuideMode === opt.value
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Play Mode
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {PLAY_MODE_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleChangePlayMode(opt.value)}
                              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                preferredPlayMode === opt.value
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Clean Underlined Stage Tab Strip (with Saved Queue Tab) */}
              <div
                className="flex items-center gap-5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 no-scrollbar"
                role="tablist"
                aria-label="Learning stages"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isSearching && selectedStageId === 'saved'}
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedStageId('saved');
                  }}
                  className={`pb-3 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !isSearching && selectedStageId === 'saved'
                      ? 'border-sky-500 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Saved</span>
                  {savedLessonIds.length > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-sky-600 dark:text-sky-400">
                      ({savedLessonIds.length})
                    </span>
                  )}
                </button>
                {CURRICULUM_STAGES.map((stage) => {
                  const active = !isSearching && selectedStageId === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedStageId(stage.id);
                      }}
                      className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-sky-500 text-slate-900 dark:text-white'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {stage.id === 8
                        ? 'Bollywood'
                        : stage.id === 9
                          ? 'Kids & Sargam'
                          : `Stage ${stage.id}`}
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isSearching && selectedStageId === 'all'}
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedStageId('all');
                  }}
                  className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !isSearching && selectedStageId === 'all'
                      ? 'border-sky-500 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All Stages
                </button>
              </div>

              {/* My Imported Songs Shelf (MIDI & MusicXML files saved locally) */}
              {importedSongs.length > 0 && (
                <div className="rounded-2xl border border-sky-500/30 bg-sky-500/[0.04] dark:bg-sky-950/20 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileMusic className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        My Imported Songs ({importedSongs.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowSongImportModal(true)}
                      className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      + Import Another
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {importedSongs.map((song) => (
                      <div
                        key={song.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {song.title}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {song.steps.length} steps · {song.tempoBpm} BPM ·{' '}
                            {song.defaultHands === 'both'
                              ? 'Both Hands'
                              : song.defaultHands === 'left'
                                ? 'LH'
                                : 'RH'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleLaunchLesson(
                                song,
                                midiState.hasHardwareDevice ? 'midi' : undefined,
                                song.difficulty
                              )
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 text-xs font-semibold text-white cursor-pointer"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            Play
                          </button>
                          <button
                            type="button"
                            onClick={() => setImportedSongs(deleteImportedSong(song.id))}
                            aria-label={`Remove ${song.title}`}
                            title="Remove imported song"
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Lesson Grid (Desktop/Tablet) & Clean Hairline List (Mobile Portrait) */}
              {visibleStages.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedStageId === 'saved'
                      ? 'No saved songs or lessons yet'
                      : 'No matching lessons found'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {selectedStageId === 'saved'
                      ? 'Tap the bookmark icon on any lesson or course step to pin your weekly practice queue here.'
                      : 'Try clearing your search or resetting hand, status, difficulty, or key filters.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDifficultyFilter('all');
                      setKeyFilter('all');
                      setHandFilterLibrary('all');
                      setStatusFilterLibrary('all');
                      setSearchQuery('');
                      if (selectedStageId === 'saved') setSelectedStageId('all');
                    }}
                    className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    {selectedStageId === 'saved' ? 'Browse All Stages' : 'Reset Filters'}
                  </button>
                </div>
              ) : (
                <div className="space-y-8">
                  {visibleStages.map((stage) => {
                    const stageLessons = filteredLessons.filter((l) => l.stageId === stage.id);
                    const totalStageLessons = LESSONS.filter((l) => l.stageId === stage.id);
                    const stageDone = totalStageLessons.filter(
                      (l) => store.progress[l.id]?.completed
                    ).length;

                    return (
                      <div key={stage.id} className="space-y-4">
                        <div className="flex items-baseline justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                              {stage.id >= 8 ? stage.title : `0${stage.id}. ${stage.title}`}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {stage.subtitle}
                            </p>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {stageDone}/{totalStageLessons.length}
                          </span>
                        </div>

                        {/* Mobile Portrait Clean Hairline List */}
                        <div className="sm:hidden divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                          {stageLessons.map((lesson) => {
                            const prog = store.progress[lesson.id];
                            const stars = prog?.stars ?? 0;
                            const isSaved = savedLessonSet.has(lesson.id);
                            const reviewInfo = getLessonReviewStatus(prog);

                            return (
                              <div
                                key={lesson.id}
                                className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleLaunchLesson(lesson)}
                                  className="min-w-0 flex-1 text-left cursor-pointer py-0.5"
                                >
                                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                    {lesson.title}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <span className={`font-medium ${getDifficultyTextClasses(lesson.difficulty)}`}>
                                      {lesson.difficulty}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      {lesson.defaultHands === 'both'
                                        ? 'Both'
                                        : lesson.defaultHands === 'left'
                                          ? 'LH'
                                          : 'RH'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono tabular-nums">{lesson.tempoBpm} BPM</span>
                                    {reviewInfo.dueForReview && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-medium text-amber-600 dark:text-amber-400">
                                          Needs refresh
                                        </span>
                                      </>
                                    )}
                                  </div>
                                  <div className="mt-1.5 flex items-center gap-0.5">
                                    {[1, 2, 3].map((st) => (
                                      <Star
                                        key={st}
                                        className={`h-3 w-3 ${
                                          st <= stars
                                            ? 'fill-amber-400 text-amber-400'
                                            : 'text-slate-300 dark:text-slate-700'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSaveLesson(lesson.id)}
                                    aria-label={isSaved ? `Remove ${lesson.title} from Saved` : `Save ${lesson.title}`}
                                    aria-pressed={isSaved}
                                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                                      isSaved
                                        ? 'text-sky-600 dark:text-sky-400 bg-sky-500/10'
                                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                    }`}
                                  >
                                    <Bookmark
                                      className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
                                      aria-hidden="true"
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleLaunchLesson(lesson)}
                                    aria-label={`Open ${lesson.title}`}
                                    className="inline-flex h-10 w-8 items-center justify-center text-slate-400 cursor-pointer"
                                  >
                                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop & Tablet Crisp 3-Column Card Grid */}
                        <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {stageLessons.map((lesson) => {
                            const prog = store.progress[lesson.id];
                            const stars = prog?.stars ?? 0;
                            const isNext = lesson.id === recommendedLesson.id;
                            const isSaved = savedLessonSet.has(lesson.id);
                            const reviewInfo = getLessonReviewStatus(prog);

                            return (
                              <div
                                key={lesson.id}
                                className={`group relative rounded-2xl border p-5 transition-colors flex flex-col justify-between min-h-[126px] ${
                                  isNext
                                    ? 'border-sky-500/60 bg-white dark:bg-slate-900 hover:border-sky-400'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleLaunchLesson(lesson)}
                                    className="text-left flex-1 min-w-0 cursor-pointer"
                                  >
                                    <h4 className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                                      {lesson.title}
                                    </h4>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                      <span className={`font-medium ${getDifficultyTextClasses(lesson.difficulty)}`}>
                                        {lesson.difficulty}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{lesson.keySignature ?? 'C Major'}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {lesson.defaultHands === 'both'
                                          ? 'Both Hands'
                                          : lesson.defaultHands === 'left'
                                            ? 'Left Hand'
                                            : 'Right Hand'}
                                      </span>
                                    </div>
                                    {reviewInfo.dueForReview && (
                                      <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                        {reviewInfo.reviewReason}
                                      </p>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleSaveLesson(lesson.id)}
                                    aria-label={isSaved ? `Remove ${lesson.title} from Saved` : `Save ${lesson.title}`}
                                    aria-pressed={isSaved}
                                    title={isSaved ? 'Saved in your queue' : 'Save for later'}
                                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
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
                                </div>

                                <div className="mt-4 flex items-center justify-between gap-2">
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
                                      <span className="ml-1.5 font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                                        {prog.bestAccuracy}%
                                      </span>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleLaunchLesson(lesson)}
                                    aria-label={`Play ${lesson.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-sky-500/10 hover:text-sky-500 transition-colors cursor-pointer"
                                  >
                                    <Play className="h-3.5 w-3.5 fill-current" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
            )}
          </div>
        )}
        </div>
      </main>

      {/* Quiet Minimal Footer with Version & About Trigger */}
      <footer className="px-safe border-t border-slate-200/70 dark:border-slate-800/70">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">{APP_INFO.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">v{APP_INFO.version}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSettingsFocusSection('about');
              setShowSettingsDrawer(true);
            }}
            className="font-medium text-slate-600 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
          >
            About &amp; Version Info
          </button>
        </div>
      </footer>

      {/* Slide-Over Studio Settings & Progress Drawer */}
      <StudioSettingsDrawer
        open={showSettingsDrawer}
        onClose={() => setShowSettingsDrawer(false)}
        focusSection={settingsFocusSection}
        store={store}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        midiSupported={midiState.supported}
        midiConnected={midiState.hasHardwareDevice}
        midiHasOutput={midiState.hasOutputDevice}
        midiOutEnabled={midiState.midiOutEnabled}
        autoToneEnabled={midiState.autoToneEnabled}
        midiDeviceName={midiState.primaryDeviceName}
        midiStatus={midiState.status}
        onConnectMidi={async () => {
          const ok = await connectMidi();
          if (ok) {
            setPreferredInput('midi');
            setSyncNotice('USB-MIDI keyboard connected');
          }
        }}
        onToggleMidiOut={setMidiOut}
        onToggleAutoTone={setAutoTone}
        onOpenCalibration={() => setShowCalibration(true)}
        onOpenAndroidMidiGuide={() => setShowAndroidMidiGuide(true)}
        onOpenCTKCompanion={() => setActiveTab('ctk551')}
        onTryTouchKeys={() => handleLaunchLesson(recommendedLesson, 'touch')}
        onSaveDailyGoal={handleSaveDailyGoal}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onForceUpdatePWA={handleForceUpdatePWA}
        isUpdatingApp={isUpdatingApp}
        syncNotice={syncNotice}
        fullscreenSupported={fullscreenSupported}
        isFullscreenPWA={isFullscreenPWA}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        completedCount={completedCount}
        totalStars={totalStars}
        difficultyStats={difficultyStats}
        onSelectDifficultyFilter={(tier) => {
          setActiveTab('curriculum');
          setLearnView('library');
          setDifficultyFilter(tier);
        }}
        cloudUser={
          cloudUser
            ? {
                uid: cloudUser.uid,
                displayName: cloudUser.displayName,
                email: cloudUser.email,
              }
            : null
        }
        cloudSyncStatus={cloudSyncStatus}
        cloudSyncError={cloudSyncError}
        onSignInCloud={() => void handleSignInCloud()}
        onSignOutCloud={() => void handleSignOutCloud()}
        onManualCloudSync={() => void handleManualCloudSync()}
        noteLabelMode={noteLabelMode}
        onChangeNoteLabelMode={handleChangeNoteLabelMode}
        learningStyle={learningStyle}
        onChangeLearningStyle={(style) => handleChangeLearningStyle(style)}
        indianSaPitchClass={indianSaPitchClass}
        onChangeIndianSa={handleChangeIndianSa}
        totalLessonsCount={isIndianStyle ? INDIAN_LESSONS.length : LESSONS.length}
      />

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

      {/* Android Roland MIDI-to-USB Interactive Setup & Troubleshooter Modal */}
      <AndroidRolandMidiModal
        open={showAndroidMidiGuide}
        onClose={() => setShowAndroidMidiGuide(false)}
        onConnected={() => {
          setPreferredInput('midi');
          setSyncNotice('Roland USB-MIDI keyboard connected');
        }}
      />

      {/* Import Your Own MIDI / MusicXML Song Modal */}
      <SongImportModal
        open={showSongImportModal}
        onClose={() => setShowSongImportModal(false)}
        onImportComplete={(importedLesson, launchImmediately) => {
          const updated = saveImportedSong(importedLesson);
          setImportedSongs(updated);
          setSyncNotice(`Imported "${importedLesson.title}" (${importedLesson.steps.length} steps)`);
          if (launchImmediately) {
            handleLaunchLesson(
              importedLesson,
              midiState.hasHardwareDevice ? 'midi' : undefined,
              importedLesson.difficulty
            );
          }
        }}
      />

      {/* Launch Google Sign-In Prompt (shown once per session when signed out) */}
      <LaunchSignInModal
        open={authReady && !cloudUser && !launchAuthDismissed && !showCalibration}
        signingIn={isSigningInCloud}
        error={cloudSyncError}
        onSignInGoogle={() => void handleSignInCloud()}
        onContinueOffline={handleDismissLaunchSignIn}
      />

      {/* First-Launch Learning Style Selector (Western Piano vs Indian Classical) */}
      <StyleSelectorModal
        open={
          !hasChosenStyle &&
          authReady &&
          (Boolean(cloudUser) || launchAuthDismissed) &&
          !showCalibration
        }
        defaultSaPitchClass={indianSaPitchClass}
        onSelectStyle={handleChangeLearningStyle}
      />

      {/* Mobile Portrait Fixed 4-Tab Thumb Bar & Slide-Up Explore Sheet */}
      <MobileBottomNav
        activeTab={activeTab}
        isIndianStyle={isIndianStyle}
        indianRaagsOnly={indianRaagsOnly}
        exploreOpen={showMobileExplore}
        onSelectLearn={() => {
          setShowMobileExplore(false);
          jumpToLearn();
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onSelectPractice={() => {
          setShowMobileExplore(false);
          setActiveTab('drills');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onSelectFreePlay={() => {
          setShowMobileExplore(false);
          setActiveTab('tuner');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onToggleExplore={() => setShowMobileExplore((v) => !v)}
      />

      <MobileExploreSheet
        open={showMobileExplore}
        onClose={() => setShowMobileExplore(false)}
        learningStyle={learningStyle}
        onSelectNotation={() => {
          jumpToNotation();
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onSelectTrinity={() => {
          setActiveTab('trinity');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onSelectIndianRaags={() => {
          jumpToIndianRaags();
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onSelectCtk551={() => {
          setActiveTab('ctk551');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onOpenSongImport={() => setShowSongImportModal(true)}
        onSwitchStyle={(next) => {
          handleChangeLearningStyle(next);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onSelectWesternTool={(tool) => {
          setDrillsView(tool);
          setActiveTab('drills');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onSelectIndianTool={(tool) => {
          setRiyazFocusTab({ tab: tool, nonce: Date.now() });
          setActiveTab('drills');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
      />

      <OfflineIndicator />
      {globalDropOverlay}
    </div>
  );
}
