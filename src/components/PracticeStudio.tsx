import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BookOpen,
  Cable,
  CheckCircle2,
  Circle,
  Download,
  Eye,
  Hand as HandIcon,
  Loader2,
  Maximize,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize,
  Minimize2,
  Music2,
  Pause,
  Piano,
  Play,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { midiEngine } from '../audio/midiEngine';
import {
  buildStandardMidiBlob,
  PerformanceRecorder,
  RecordedTake,
} from '../audio/performanceRecorder';
import {
  BACKING_STYLE_OPTIONS,
  BackingStyleId,
  INDIAN_TAAL_OPTIONS,
  pianoSynth,
  SYNTH_TONE_OPTIONS,
  SynthToneId,
} from '../audio/pianoSynth';
import { MicEngineStatusSnapshot, pitchEngine } from '../audio/pitchEngine';
import { getLessonCTKSetup } from '../data/ctk551Manual';
import { getNextLesson } from '../data/curriculum';
import { getNextIndianLesson } from '../data/indianCurriculum';
import { getPhraseWindowForStep, resolveLessonLyrics } from '../data/songLyrics';
import { ALL_TRINITY_LESSONS } from '../data/trinitySyllabus';
import { useMidi } from '../hooks/useMidi';
import { useFullscreen, usePWAInstall } from '../hooks/usePWAInstall';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  CalibrationProfile,
  DetectedPitchFrame,
  GuideMode,
  HandFilter,
  InputSource,
  LearningStyle,
  Lesson,
  LessonDifficulty,
  LessonStep,
  MidiNoteOffEvent,
  MidiNoteOnEvent,
  PlayMode,
} from '../types/music';
import {
  buildLessonForDifficulty,
  getDifficultyBadgeClasses,
  getNextDifficultyTier,
  LESSON_DIFFICULTIES,
} from '../utils/lessonDifficulty';
import {
  A3_D5_WHITE_UNIT_RANGE,
  A3_MIDI,
  CTK551_WHITE_KEY_COUNT,
  D5_MIDI,
  formatNoteLabel,
  getIndianSaOption,
  getWhiteUnitRange,
  INDIAN_SA_OPTIONS,
  midiToNoteName,
  NoteLabelMode,
  transposeLessonForSa,
} from '../utils/musicTheory';
import {
  formatRecitationPhrase,
  RecitationMode,
  speakRecitationCue,
  stopRecitation,
} from '../utils/recitationCoach';
import {
  requestAdaptiveMicroDrill,
  StudioChatActionType,
} from '../services/gemmaService';
import { CasioKeyboard, KeyboardHitBurst } from './CasioKeyboard';
import { saveStageExamCert } from './DailyGuruView';
import { GemmaPracticeCoachCard } from './GemmaPracticeCoachCard';
import { HANDS_SEPARATE_STEPS, HandsSeparateGuideModal } from './HandsSeparateTutorialGuide';
import { FallingNotesView } from './FallingNotesView';
import { HandFingerGuide } from './HandFingerGuide';
import { KaraokeLyricBar } from './KaraokeLyricBar';
import { SargamNotationView } from './SargamNotationView';
import { SheetMusicView } from './SheetMusicView';
import { StudioLiveCoachDrawer } from './StudioLiveCoachDrawer';

interface PracticeStudioProps {
  lesson: Lesson;
  initialDifficulty?: LessonDifficulty;
  initialGuideMode?: GuideMode;
  initialPlayMode?: PlayMode;
  initialHandFilter?: HandFilter;
  initialAutoPlayOtherHand?: boolean;
  difficultyFilter?: 'all' | LessonDifficulty;
  calibration: CalibrationProfile;
  initialInputSource: InputSource;
  onExit: () => void;
  onOpenCalibration: () => void;
  onOpenAndroidMidiGuide?: () => void;
  onSaveCalibration?: (profile: CalibrationProfile) => void;
  onUpdateTranspose: (semitones: number) => void;
  onSelectLesson: (lesson: Lesson) => void;
  onLessonComplete: (
    lessonId: string,
    accuracy: number,
    trickyMeasures: number[],
    elapsedMinutes: number,
    difficultyTier?: LessonDifficulty,
    playMode?: PlayMode
  ) => void;
  onChangeGuideMode?: (mode: GuideMode) => void;
  onChangePlayMode?: (mode: PlayMode) => void;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
  onGenerateNextDrill?: () => void;
  isFirstAttempt?: boolean;
  guidedNextStep?: { label: string; onLaunch: () => void } | null;
  noteLabelMode?: NoteLabelMode;
  onChangeNoteLabelMode?: (mode: NoteLabelMode) => void;
  learningStyle?: LearningStyle;
  saPitchClass?: number;
  onChangeSaPitchClass?: (saPitchClass: number) => void;
  examMode?: boolean;
  checkpointMode?: boolean;
  rescueSourceLesson?: {
    lesson: Lesson;
    measures: number[];
    focusReason?: string;
  } | null;
  onLaunchRescueDrill?: (
    drillLesson: Lesson,
    sourceLesson: Lesson,
    measures: number[],
    focusReason: string
  ) => void;
  onReturnFromRescue?: () => void;
}

// Desktop computer keyboard mapping for quick testing in Touch Mode
const KEYBOARD_MAP: Record<string, number> = {
  // Lower octave C3..B3
  z: 48,
  x: 50,
  c: 52,
  v: 53,
  b: 55,
  n: 57,
  m: 59,
  // Middle octave C4..C5
  a: 60,
  w: 61,
  s: 62,
  e: 63,
  d: 64,
  f: 65,
  t: 66,
  g: 67,
  y: 68,
  h: 69,
  u: 70,
  j: 71,
  k: 72,
};

const GUIDE_MODE_OPTIONS: { id: GuideMode; label: string; shortLabel: string }[] = [
  { id: 'sheet', label: 'Sheet Music', shortLabel: 'Sheet' },
  { id: 'waterfall', label: 'Waterfall', shortLabel: 'Waterfall' },
  { id: 'fallen', label: 'Fallen Note', shortLabel: 'Fallen' },
];

const PLAY_MODE_OPTIONS: { id: PlayMode; label: string }[] = [
  { id: 'wait', label: 'Note Wait' },
  { id: 'listen', label: 'Listen' },
  { id: 'practice', label: 'Practice' },
];

const HIT_NOTE_LABELS = ['♪', '♫', '★', '♪', 'Nice!', '♪', '♫', 'Great!'] as const;

const COMPLETION_CONFETTI = [
  { left: '6%', color: '#38bdf8', drift: '22px', spin: '480deg', dur: '2.7s', delay: '0s', shape: 'ribbon' },
  { left: '12%', color: '#34d399', drift: '-18px', spin: '-520deg', dur: '3.1s', delay: '0.2s', shape: 'dot' },
  { left: '18%', color: '#fbbf24', drift: '26px', spin: '600deg', dur: '2.5s', delay: '0.1s', shape: 'ribbon' },
  { left: '25%', color: '#f472b6', drift: '-24px', spin: '-440deg', dur: '2.9s', delay: '0.35s', shape: 'dot' },
  { left: '32%', color: '#a78bfa', drift: '18px', spin: '540deg', dur: '2.6s', delay: '0.15s', shape: 'ribbon' },
  { left: '39%', color: '#34d399', drift: '-20px', spin: '-500deg', dur: '3.2s', delay: '0.45s', shape: 'ribbon' },
  { left: '46%', color: '#fbbf24', drift: '24px', spin: '490deg', dur: '2.4s', delay: '0.05s', shape: 'dot' },
  { left: '53%', color: '#38bdf8', drift: '-26px', spin: '-580deg', dur: '2.8s', delay: '0.25s', shape: 'ribbon' },
  { left: '60%', color: '#f472b6', drift: '20px', spin: '520deg', dur: '3.0s', delay: '0.4s', shape: 'ribbon' },
  { left: '67%', color: '#34d399', drift: '-16px', spin: '-460deg', dur: '2.6s', delay: '0.12s', shape: 'dot' },
  { left: '74%', color: '#a78bfa', drift: '28px', spin: '590deg', dur: '2.9s', delay: '0.3s', shape: 'ribbon' },
  { left: '81%', color: '#fbbf24', drift: '-22px', spin: '-510deg', dur: '2.5s', delay: '0.18s', shape: 'ribbon' },
  { left: '88%', color: '#38bdf8', drift: '16px', spin: '470deg', dur: '3.1s', delay: '0.08s', shape: 'dot' },
  { left: '94%', color: '#f472b6', drift: '-24px', spin: '-550deg', dur: '2.7s', delay: '0.28s', shape: 'ribbon' },
] as const;

function formatStepDurationLabel(duration: number, isIndian: boolean): string {
  if (isIndian) {
    if (duration >= 3.75) return 'Avagrah · 4 Matras';
    if (duration >= 2.75) return 'Hold · 3 Matras';
    if (duration >= 1.75) return 'Hold · 2 Matras';
    if (duration >= 1.25) return 'Hold · 1.5 Matras';
    if (duration >= 0.75) return 'Ekgun · 1 Matra';
    return 'Dugun · ½ Matra';
  }
  if (duration >= 3.75) return 'Whole · 4 beats';
  if (duration >= 2.75) return 'Dotted Half · 3 beats';
  if (duration >= 1.75) return 'Half · 2 beats';
  if (duration >= 1.25) return 'Dotted Qtr · 1.5 beats';
  if (duration >= 0.75) return 'Quarter · 1 beat';
  return 'Eighth · ½ beat';
}

export const PracticeStudio: React.FC<PracticeStudioProps> = ({
  lesson: baseLesson,
  initialDifficulty,
  initialGuideMode = 'sheet',
  initialPlayMode = 'wait',
  initialHandFilter,
  initialAutoPlayOtherHand,
  difficultyFilter = 'all',
  calibration,
  initialInputSource,
  onExit,
  onOpenCalibration,
  onOpenAndroidMidiGuide,
  onSaveCalibration,
  onUpdateTranspose,
  onSelectLesson,
  onLessonComplete,
  onChangeGuideMode,
  onChangePlayMode,
  onLogPracticeTime,
  onGenerateNextDrill,
  isFirstAttempt = false,
  guidedNextStep = null,
  noteLabelMode = 'western',
  onChangeNoteLabelMode,
  learningStyle = 'western',
  saPitchClass = 1,
  onChangeSaPitchClass,
  examMode = false,
  checkpointMode = false,
  rescueSourceLesson = null,
  onLaunchRescueDrill,
  onReturnFromRescue,
}) => {
  // Keep phone screen awake while resting on the CTK-551 music stand
  useWakeLock(true);
  const { isSupported: fullscreenSupported, isFullscreen, toggleFullscreen } = useFullscreen();
  const { isFullscreenPWA } = usePWAInstall();
  const showFullscreenControl = fullscreenSupported && !isFullscreenPWA;

  const isIndianMode = learningStyle === 'indian' || Boolean(baseLesson.indianMeta);
  const [forceWesternStaff, setForceWesternStaff] = useState(false);
  const [tanpuraOn, setTanpuraOn] = useState(false);

  const [selectedDifficulty, setSelectedDifficulty] = useState<LessonDifficulty>(
    () => initialDifficulty ?? baseLesson.difficulty
  );

  useEffect(() => {
    setSelectedDifficulty(initialDifficulty ?? baseLesson.difficulty);
  }, [baseLesson.id, baseLesson.difficulty, initialDifficulty]);

  const variant = useMemo(
    () => buildLessonForDifficulty(baseLesson, selectedDifficulty),
    [baseLesson, selectedDifficulty]
  );
  const lesson = useMemo(
    () => (isIndianMode ? transposeLessonForSa(variant.lesson, saPitchClass) : variant.lesson),
    [isIndianMode, variant.lesson, saPitchClass]
  );
  const canonicalLessonId = baseLesson.baseLessonId ?? baseLesson.id;
  const tanpuraMode = lesson.indianMeta?.tanpuraMode ?? 'pa';
  const saOption = useMemo(() => getIndianSaOption(saPitchClass), [saPitchClass]);
  const activeBackingOptions = isIndianMode ? INDIAN_TAAL_OPTIONS : BACKING_STYLE_OPTIONS;

  const toggleTanpura = useCallback(() => {
    setTanpuraOn((prev) => {
      const next = !prev;
      if (next) {
        pianoSynth.startTanpura(saPitchClass, tanpuraMode);
      } else {
        pianoSynth.stopTanpura();
      }
      return next;
    });
  }, [saPitchClass, tanpuraMode]);

  useEffect(() => {
    if (tanpuraOn) {
      pianoSynth.startTanpura(saPitchClass, tanpuraMode);
    }
  }, [tanpuraOn, saPitchClass, tanpuraMode]);

  const [visualMode, setVisualMode] = useState<GuideMode>(initialGuideMode);
  const [practiceMode, setPracticeMode] = useState<PlayMode>(
    checkpointMode ? 'practice' : initialPlayMode
  );
  useEffect(() => {
    if (checkpointMode) {
      setPracticeMode('practice');
    }
  }, [baseLesson.id, checkpointMode]);
  const [inputSource, setInputSource] = useState<InputSource>(initialInputSource);
  const [handFilter, setHandFilter] = useState<HandFilter>(() => {
    if (
      initialHandFilter &&
      (initialHandFilter === 'both' ||
        lesson.steps.some((s) => s.notes.some((n) => n.hand === initialHandFilter)))
    ) {
      return initialHandFilter;
    }
    return lesson.defaultHands;
  });
  const [autoPlayOtherHand, setAutoPlayOtherHand] = useState<boolean>(() => {
    if (typeof initialAutoPlayOtherHand === 'boolean') return initialAutoPlayOtherHand;
    try {
      return localStorage.getItem('keystep_auto_play_other_hand_v1') !== 'false';
    } catch {
      return true;
    }
  });
  const autoPlayOtherHandRef = useRef(autoPlayOtherHand);
  autoPlayOtherHandRef.current = autoPlayOtherHand;
  const autoOtherHandTimersRef = useRef<number[]>([]);

  const clearAutoOtherHandTimers = useCallback(() => {
    autoOtherHandTimersRef.current.forEach((id) => window.clearTimeout(id));
    autoOtherHandTimersRef.current = [];
  }, []);

  const toggleAutoPlayOtherHand = useCallback(
    (next: boolean) => {
      setAutoPlayOtherHand(next);
      if (!next) {
        clearAutoOtherHandTimers();
      }
      try {
        localStorage.setItem('keystep_auto_play_other_hand_v1', String(next));
      } catch {
        // ignore storage errors
      }
    },
    [clearAutoOtherHandTimers]
  );

  const playOtherHandStepNotes = useCallback((step: LessonStep, bpm: number) => {
    if (!autoPlayOtherHandRef.current || handFilterRef.current === 'both') return;
    const otherHand = handFilterRef.current === 'left' ? 'right' : 'left';
    const otherNotes = step.notes.filter((n) => n.hand === otherHand);
    if (otherNotes.length === 0) return;

    const beatsPerSec = Math.max(20, bpm) / 60;
    const durSec = Math.max(0.22, (step.duration / beatsPerSec) * 0.92);
    const midis = otherNotes.map((n) => n.midi);

    if (midiOutActiveRef.current && midiEngine.canSendMidiOut()) {
      midiEngine.playChordOut(midis, durSec, 0.72);
    } else {
      pitchEngine.muteFor(120);
      pianoSynth.playChord(midis, durSec, 0.58);
    }
  }, []);

  useEffect(() => clearAutoOtherHandTimers, [clearAutoOtherHandTimers]);
  const [speed, setSpeed] = useState<0.5 | 0.75 | 1>(1);
  const [showNoteNames, setShowNoteNames] = useState<boolean>(variant.recommendedShowNotes);
  const [showFingerGuide, setShowFingerGuide] = useState<boolean>(variant.recommendedShowFingers);
  const [keyboardView, setKeyboardView] = useState<'a3-d5' | 'fit' | 'full'>('a3-d5');
  const [backingStyle, setBackingStyle] = useState<BackingStyleId>('off');
  const [showLandscapeControls, setShowLandscapeControls] = useState(false);
  const [showCTKSetup, setShowCTKSetup] = useState(false);
  const [suspectedTransposeDelta, setSuspectedTransposeDelta] = useState<number | null>(null);
  const recentMismatchDeltasRef = useRef<number[]>([]);

  // Guided Mastery state: single-hand = 1..3 (Listen -> Slow -> Full), two-hand = 1..5 (Listen -> RH -> LH -> Both Slow -> Full)
  const [masteryStage, setMasteryStage] = useState<null | 1 | 2 | 3 | 4 | 5>(null);
  const [masteryCompleted, setMasteryCompleted] = useState(false);
  const [showHandsGuide, setShowHandsGuide] = useState(false);

  // Performance Recorder & Playback state
  const recorderRef = useRef<PerformanceRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedTake, setRecordedTake] = useState<RecordedTake | null>(null);
  const [isPlayingTake, setIsPlayingTake] = useState(false);
  const [replayHighlightMidi, setReplayHighlightMidi] = useState<number | null>(null);

  // One-Tap Ambient Mic Auto-Check state
  const [isCheckingMic, setIsCheckingMic] = useState(false);
  const [micCheckProgress, setMicCheckProgress] = useState(0);
  const [micCheckBanner, setMicCheckBanner] = useState<string | null>(null);

  // Roland UM-ONE / MIDI Power-User state (popover, hands-free edge keys, live technique coaching)
  const [showMidiPopover, setShowMidiPopover] = useState(false);
  const midiPopoverRef = useRef<HTMLDivElement | null>(null);
  const [midiShortcutsEnabled, setMidiShortcutsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('keystep_midi_shortcuts_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [midiCoachTip, setMidiCoachTip] = useState<string | null>(null);
  const midiCoachTimerRef = useRef<number | null>(null);
  const midiHeldStepInfoRef = useRef<
    Map<number, { startedAtMs: number; targetMs: number; beats: number }>
  >(new Map());
  const touchHeldStepInfoRef = useRef<
    Map<number, { startedAtMs: number; targetMs: number; beats: number }>
  >(new Map());
  const [activeHold, setActiveHold] = useState<{
    midi: number;
    startedAtMs: number;
    targetMs: number;
    beats: number;
  } | null>(null);
  const [holdFillPct, setHoldFillPct] = useState(0);
  const [holdFeedback, setHoldFeedback] = useState<{
    kind: 'good' | 'short';
    text: string;
  } | null>(null);
  const holdFeedbackTimerRef = useRef<number | null>(null);
  const holdStatsRef = useRef<{ good: number; early: number }>({ good: 0, early: 0 });
  const pendingFinalHoldRef = useRef<{
    stepId: string;
    targetMidis: number[];
    startedAtMs: number;
    targetMs: number;
    beats: number;
    timerId: number;
  } | null>(null);
  const clearPendingFinalHold = useCallback(() => {
    if (pendingFinalHoldRef.current) {
      window.clearTimeout(pendingFinalHoldRef.current.timerId);
      pendingFinalHoldRef.current = null;
    }
  }, []);
  const [recitationMode, setRecitationMode] = useState<RecitationMode>('off');
  const midiHandVelocitiesRef = useRef<{ rh: number[]; lh: number[] }>({ rh: [], lh: [] });

  useEffect(() => {
    if (examMode) {
      setShowNoteNames(false);
      setPracticeMode('practice');
    }
  }, [examMode, baseLesson.id]);

  const showTimedHoldFeedback = useCallback((kind: 'good' | 'short', text: string) => {
    setHoldFeedback({ kind, text });
    if (holdFeedbackTimerRef.current !== null) {
      window.clearTimeout(holdFeedbackTimerRef.current);
    }
    holdFeedbackTimerRef.current = window.setTimeout(() => {
      setHoldFeedback(null);
    }, 2400);
  }, []);

  useEffect(() => {
    if (!activeHold) {
      setHoldFillPct(0);
      return;
    }
    let rafId = 0;
    const tick = () => {
      const elapsed = performance.now() - activeHold.startedAtMs;
      const pct = Math.min(100, Math.round((elapsed / Math.max(120, activeHold.targetMs)) * 100));
      setHoldFillPct(pct);
      if (pct < 100) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeHold]);

  const toggleMidiShortcuts = useCallback((next: boolean) => {
    setMidiShortcutsEnabled(next);
    try {
      localStorage.setItem('keystep_midi_shortcuts_v1', next ? 'true' : 'false');
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const showTimedMidiCoachTip = useCallback((text: string) => {
    setMidiCoachTip(text);
    if (midiCoachTimerRef.current !== null) {
      window.clearTimeout(midiCoachTimerRef.current);
    }
    midiCoachTimerRef.current = window.setTimeout(() => {
      setMidiCoachTip(null);
    }, 2800);
  }, []);

  useEffect(() => {
    if (!showMidiPopover) return;
    const onPointerDown = (e: MouseEvent) => {
      if (midiPopoverRef.current && !midiPopoverRef.current.contains(e.target as Node)) {
        setShowMidiPopover(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [showMidiPopover]);

  useEffect(() => {
    setMasteryStage(null);
    setMasteryCompleted(false);
    setRecordedTake(null);
    setIsRecording(false);
    setIsPlayingTake(false);
    setReplayHighlightMidi(null);
    setMidiCoachTip(null);
    setActiveHold(null);
    setHoldFillPct(0);
    setHoldFeedback(null);
    holdStatsRef.current = { good: 0, early: 0 };
    clearPendingFinalHold();
    stopRecitation();
    midiHeldStepInfoRef.current.clear();
    touchHeldStepInfoRef.current.clear();
    midiHandVelocitiesRef.current = { rh: [], lh: [] };
    recorderRef.current?.stopPlayback();
    midiEngine.allNotesOff();
  }, [baseLesson.id, clearPendingFinalHold]);

  useEffect(() => {
    return () => {
      recorderRef.current?.dispose();
      midiEngine.allNotesOff();
      pianoSynth.stopTanpura();
      stopRecitation();
      clearPendingFinalHold();
      if (midiCoachTimerRef.current !== null) {
        window.clearTimeout(midiCoachTimerRef.current);
      }
      if (holdFeedbackTimerRef.current !== null) {
        window.clearTimeout(holdFeedbackTimerRef.current);
      }
    };
  }, [clearPendingFinalHold]);

  const ctkSetup = useMemo(() => getLessonCTKSetup(lesson), [lesson]);
  const recommendedGmTone = useMemo(() => {
    if (lesson.indianMeta?.gmProgram !== undefined) {
      const prog = Math.max(0, Math.min(127, lesson.indianMeta.gmProgram));
      const code = String(prog).padStart(2, '0');
      const instName = lesson.indianMeta.recommendedInstrument
        ? lesson.indianMeta.recommendedInstrument.charAt(0).toUpperCase() +
          lesson.indianMeta.recommendedInstrument.slice(1)
        : 'Harmonium';
      return {
        program: prog,
        label: `${instName} (${code})`,
      };
    }
    const trinityCode = lesson.trinitySetup?.ctkToneCode;
    if (trinityCode && /^\d{2}$/.test(trinityCode)) {
      const prog = Math.max(0, Math.min(99, Number(trinityCode)));
      return { program: prog, label: `${lesson.trinitySetup?.voice ?? 'Piano'} (${trinityCode})` };
    }
    if (lesson.id.includes('alankar') || lesson.id.includes('raag')) {
      return { program: 20, label: 'Harmonium / Reed (20)' };
    }
    if (lesson.stageId === 8) {
      return { program: 4, label: 'Electric Piano (04)' };
    }
    return { program: 0, label: 'Grand Piano (00)' };
  }, [lesson.id, lesson.indianMeta, lesson.stageId, lesson.trinitySetup]);

  const lessonUsesEdgeShortcutKeys = useMemo(() => {
    let usesC2 = false;
    let usesD2 = false;
    let usesC7 = false;
    for (const s of lesson.steps) {
      for (const n of s.notes) {
        if (n.midi === 36) usesC2 = true;
        if (n.midi === 38) usesD2 = true;
        if (n.midi === 96) usesC7 = true;
      }
    }
    return { usesC2, usesD2, usesC7 };
  }, [lesson.steps]);

  // Loop mode state: 'off' | 'full' (whole lesson continuous loop) | 'range' (A-B measures)
  const maxMeasure = useMemo(
    () => Math.max(...lesson.steps.map((s) => s.measure), 1),
    [lesson.steps]
  );
  const [loopMode, setLoopMode] = useState<'off' | 'full' | 'range'>('off');
  const [loopStart, setLoopStart] = useState(1);
  const [loopEnd, setLoopEnd] = useState(Math.min(2, maxMeasure));
  const [loopPassCount, setLoopPassCount] = useState(1);
  const loopPassCountRef = useRef(1);
  const loopEnabled = loopMode !== 'off';
  const isFullLoop = loopMode === 'full';
  const isRangeLoop = loopMode === 'range';

  // Playback & scoring state
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [currentBeat, setCurrentBeat] = useState<number>(initialPlayMode === 'practice' ? -2 : 0);
  const [visualBeat, setVisualBeat] = useState<number>(initialPlayMode === 'practice' ? -2 : 0);
  const visualBeatRef = useRef<number>(initialPlayMode === 'practice' ? -2 : 0);
  const [isPlayingDemo, setIsPlayingDemo] = useState<boolean>(initialPlayMode === 'listen');
  const [isPlayAlongRunning, setIsPlayAlongRunning] = useState<boolean>(
    initialPlayMode === 'practice'
  );
  const practiceModeRef = useRef<PlayMode>(practiceMode);
  practiceModeRef.current = practiceMode;

  // Synchronized Karaoke Lyrics & "Hear Phrase First" Call-and-Response Wait Mode
  const lyricTrack = useMemo(() => resolveLessonLyrics(lesson), [lesson]);
  const currentPhrase = useMemo(
    () => getPhraseWindowForStep(lesson, activeStepIdx, lyricTrack),
    [lesson, activeStepIdx, lyricTrack]
  );
  const [showLyrics, setShowLyrics] = useState<boolean>(() => {
    try {
      return localStorage.getItem('keystep_show_lyrics_v1') !== '0';
    } catch {
      return true;
    }
  });
  const [autoHearPhrase, setAutoHearPhrase] = useState<boolean>(() => {
    try {
      return localStorage.getItem('keystep_auto_hear_phrase_v1') === '1';
    } catch {
      return false;
    }
  });
  const [phrasePreviewWindow, setPhrasePreviewWindow] = useState<{
    startStepIdx: number;
    endStepIdx: number;
    returnStepIdx: number;
    label: string;
  } | null>(null);
  const isPhrasePreviewing = phrasePreviewWindow !== null;
  const [yourTurnPrompt, setYourTurnPrompt] = useState(false);
  const yourTurnTimerRef = useRef<number | null>(null);
  const autoHearTimerRef = useRef<number | null>(null);
  const lastAutoHeardPhraseStartRef = useRef<number>(-1);

  const [completedStepIds, setCompletedStepIds] = useState<Set<string>>(() => new Set());
  const [matchedChordMidis, setMatchedChordMidis] = useState<number[]>([]);
  const [errorStepId, setErrorStepId] = useState<string | null>(null);
  const [feedbackHint, setFeedbackHint] = useState<{
    kind: 'idle' | 'matched' | 'low' | 'high' | 'chord';
    message: string;
  }>({ kind: 'idle', message: 'Play the highlighted key(s) on your Casio CTK-551' });

  // Live microphone & touch state
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveFrame, setLiveFrame] = useState<DetectedPitchFrame | null>(null);
  const [micEngineStatus, setMicEngineStatus] = useState<MicEngineStatusSnapshot>(() =>
    pitchEngine.getStatusSnapshot()
  );
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);

  useEffect(() => pitchEngine.subscribeEngineStatus(setMicEngineStatus), []);

  // Accuracy tracking
  const sessionStartRef = useRef<number>(Date.now());
  const loggedCompletionRef = useRef<boolean>(false);
  const hadErrorOnStepRef = useRef<Set<string>>(new Set());
  const trickyMeasuresRef = useRef<Set<number>>(new Set());
  const [mistakeCount, setMistakeCount] = useState(0);
  const [pianoVolume, setPianoVolume] = useState<number>(() => pianoSynth.getVolume());
  const [synthTone, setSynthTone] = useState<SynthToneId>(() => pianoSynth.getTone());
  // Joyful hit feedback animations, combo streak & milestone praise
  const [hitBursts, setHitBursts] = useState<KeyboardHitBurst[]>([]);
  const [lastHitPulse, setLastHitPulse] = useState<{ id: number; midis: number[] } | null>(null);
  const [hitStreak, setHitStreak] = useState(0);
  const [justMatchedPulse, setJustMatchedPulse] = useState(false);
  const [milestoneToast, setMilestoneToast] = useState<{ id: number; text: string } | null>(null);
  const hitBurstIdRef = useRef(0);
  const hitStreakRef = useRef(0);
  const matchedPulseTimerRef = useRef<number | null>(null);
  const milestoneTimerRef = useRef<number | null>(null);
  const [completionSummary, setCompletionSummary] = useState<{
    accuracy: number;
    stars: 1 | 2 | 3;
    trickyMeasures: number[];
    firstTryCount: number;
    totalCount: number;
    rhAccuracy?: number;
    lhAccuracy?: number;
    goodHolds?: number;
    earlyHolds?: number;
    examBand?: 'Distinction' | 'Merit' | 'Pass' | 'Retry';
  } | null>(null);
  const [showLiveCoach, setShowLiveCoach] = useState(false);
  const [isGeneratingRescue, setIsGeneratingRescue] = useState(false);
  const [rescueError, setRescueError] = useState<string | null>(null);

  useEffect(() => {
    return pianoSynth.subscribeTone((nextTone) => setSynthTone(nextTone));
  }, []);

  const handleChangePianoVolume = useCallback((nextVol: number, playPreview = false) => {
    pianoSynth.setVolume(nextVol);
    setPianoVolume(pianoSynth.getVolume());
    if (playPreview) {
      pianoSynth.playNote(60, 0.55, 0.9);
    }
  }, []);

  const handleChangeSynthTone = useCallback((nextTone: SynthToneId, playPreview = true) => {
    pianoSynth.setTone(nextTone);
    setSynthTone(nextTone);
    if (playPreview) {
      pitchEngine.muteFor(950);
      pianoSynth.playNote(60, nextTone === 'harmonium' ? 0.72 : 0.65, 0.88);
    }
  }, []);

  // Lock outer document scrolling whenever a modal or drawer is open so double scrollbars never appear
  useEffect(() => {
    if (!completionSummary && !showLandscapeControls) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [completionSummary, showLandscapeControls]);

const PLAY_ALONG_EARLY_WINDOW_BEATS = 0.35;

  // Synchronous mirrors for high-frequency mic & animation-frame callbacks
  const activeStepIdxRef = useRef(0);
  const currentBeatRef = useRef(0);
  const completedStepIdsRef = useRef<Set<string>>(new Set());
  activeStepIdxRef.current = activeStepIdx;
  currentBeatRef.current = currentBeat;
  completedStepIdsRef.current = completedStepIds;

  // Held & consumed note refs so a single long press never triggers multiple stacked notes of the same key
  const heldTouchMidisRef = useRef<Set<number>>(new Set());
  const consumedMicMidisRef = useRef<Set<number>>(new Set());
  const lastConsumedOnsetIdRef = useRef<number>(-1);
  const chordConfirmFramesRef = useRef<number>(0);
  // Short rolling window (180ms) for mic chord notes so natural slightly-rolled two-hand chords lock smoothly
  const micChordSeenAtRef = useRef<Map<number, number>>(new Map());
  const lastAdvanceAtRef = useRef<number>(0);
  const touchChordBufferRef = useRef<Set<number>>(new Set());
  // Exact digital MIDI chord/step tracking refs (fresh Note-On keys in current step + previous matched step keys)
  const midiStepFreshOnsRef = useRef<Set<number>>(new Set());
  const prevMatchedMidiSetRef = useRef<Set<number>>(new Set());
  const autoPromotedMidiRef = useRef<boolean>(false);

  // Smoothly glide Falling Notes playhead in Note Wait Mode so stacked tiles visibly step one-by-one instead of teleporting
  useEffect(() => {
    if (isPlayingDemo || isPhrasePreviewing || (practiceMode === 'practice' && isPlayAlongRunning)) {
      visualBeatRef.current = currentBeat;
      setVisualBeat(currentBeat);
      return;
    }

    const from = visualBeatRef.current;
    const to = currentBeat;
    const diff = to - from;

    if (Math.abs(diff) < 0.005 || diff < 0 || diff > 4.5) {
      visualBeatRef.current = to;
      setVisualBeat(to);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const durationMs = 125;

    const animate = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - (1 - t) * (1 - t) * (1 - t);
      const next = from + diff * eased;
      visualBeatRef.current = next;
      setVisualBeat(next);
      if (t < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [currentBeat, isPlayingDemo, isPhrasePreviewing, practiceMode, isPlayAlongRunning]);

  const handleSelectGuideMode = useCallback(
    (nextGuide: GuideMode) => {
      setVisualMode(nextGuide);
      onChangeGuideMode?.(nextGuide);
    },
    [onChangeGuideMode]
  );

  const handleSelectPlayMode = useCallback(
    (nextPlayMode: PlayMode) => {
      setPhrasePreviewWindow(null);
      setYourTurnPrompt(false);
      if (autoHearTimerRef.current !== null) {
        window.clearTimeout(autoHearTimerRef.current);
        autoHearTimerRef.current = null;
      }
      setPracticeMode(nextPlayMode);
      onChangePlayMode?.(nextPlayMode);

      if (nextPlayMode === 'wait') {
        setIsPlayingDemo(false);
        setIsPlayAlongRunning(false);
        if (currentBeatRef.current < 0) {
          currentBeatRef.current = 0;
          visualBeatRef.current = 0;
          setCurrentBeat(0);
          setVisualBeat(0);
        }
        setFeedbackHint({
          kind: 'idle',
          message: 'Note Wait active — play the highlighted key(s) at your own pace',
        });
      } else if (nextPlayMode === 'listen') {
        setIsPlayAlongRunning(false);
        setCompletionSummary(null);
        if (activeStepIdxRef.current >= lesson.steps.length - 1) {
          activeStepIdxRef.current = 0;
          currentBeatRef.current = 0;
          setActiveStepIdx(0);
          setCurrentBeat(0);
        }
        setIsPlayingDemo(true);
      } else {
        // 'practice' real-time tempo mode
        setIsPlayingDemo(false);
        setCompletionSummary(null);
        if (activeStepIdxRef.current === 0 && currentBeatRef.current <= 0.05) {
          currentBeatRef.current = -2;
          visualBeatRef.current = -2;
          setCurrentBeat(-2);
          setVisualBeat(-2);
        }
        setIsPlayAlongRunning(true);
        setFeedbackHint({
          kind: 'idle',
          message: 'Practice tempo active — play notes in time as they cross the hit line',
        });
      }
    },
    [lesson.steps.length, onChangePlayMode]
  );

  // Clear partial touch-chord & mic-chord confirmation buffers whenever active step changes
  useEffect(() => {
    touchChordBufferRef.current.clear();
    midiStepFreshOnsRef.current.clear();
    chordConfirmFramesRef.current = 0;
    micChordSeenAtRef.current.clear();
  }, [activeStepIdx]);

  // Reset state cleanly when lesson or selected difficulty arrangement changes
  useEffect(() => {
    const modeNow = practiceModeRef.current;
    const initialBeat = modeNow === 'practice' ? -2 : 0;
    clearAutoOtherHandTimers();
    const resolvedInitialHand =
      initialHandFilter &&
      (initialHandFilter === 'both' ||
        lesson.steps.some((s) => s.notes.some((n) => n.hand === initialHandFilter)))
        ? initialHandFilter
        : lesson.defaultHands;
    setHandFilter(resolvedInitialHand);
    if (typeof initialAutoPlayOtherHand === 'boolean') {
      setAutoPlayOtherHand(initialAutoPlayOtherHand);
    }
    setShowNoteNames(variant.recommendedShowNotes);
    setShowFingerGuide(variant.recommendedShowFingers);
    activeStepIdxRef.current = 0;
    currentBeatRef.current = initialBeat;
    visualBeatRef.current = initialBeat;
    completedStepIdsRef.current = new Set();
    setActiveStepIdx(0);
    setCurrentBeat(initialBeat);
    setVisualBeat(initialBeat);
    setIsPlayingDemo(modeNow === 'listen');
    setIsPlayAlongRunning(modeNow === 'practice');
    setPhrasePreviewWindow(null);
    setYourTurnPrompt(false);
    lastAutoHeardPhraseStartRef.current = -1;
    if (autoHearTimerRef.current !== null) {
      window.clearTimeout(autoHearTimerRef.current);
      autoHearTimerRef.current = null;
    }
    setCompletedStepIds(new Set());
    setMatchedChordMidis([]);
    setErrorStepId(null);
    setLoopMode('off');
    setLoopStart(1);
    const maxM = Math.max(...lesson.steps.map((s) => s.measure), 1);
    setLoopEnd(Math.min(2, maxM));
    loopPassCountRef.current = 1;
    setLoopPassCount(1);
    setCompletionSummary(null);
    setMasteryStage(null);
    setMasteryCompleted(false);
    setShowHandsGuide(false);
    hadErrorOnStepRef.current = new Set();
    trickyMeasuresRef.current = new Set();
    setMistakeCount(0);
    setHitBursts([]);
    setLastHitPulse(null);
    hitStreakRef.current = 0;
    setHitStreak(0);
    setJustMatchedPulse(false);
    setMilestoneToast(null);
    consumedMicMidisRef.current.clear();
    lastConsumedOnsetIdRef.current = -1;
    chordConfirmFramesRef.current = 0;
    micChordSeenAtRef.current.clear();
    touchChordBufferRef.current.clear();
    midiStepFreshOnsRef.current.clear();
    prevMatchedMidiSetRef.current.clear();
    sessionStartRef.current = Date.now();
    loggedCompletionRef.current = false;
  }, [
    clearAutoOtherHandTimers,
    initialAutoPlayOtherHand,
    initialHandFilter,
    lesson,
    variant.recommendedShowFingers,
    variant.recommendedShowNotes,
  ]);

  // Filter steps that actually contain notes for the currently selected hand
  const getTargetNotesForStep = useCallback(
    (step: LessonStep | undefined) => {
      if (!step) return [];
      if (handFilter === 'both') return step.notes;
      return step.notes.filter((n) => n.hand === handFilter);
    },
    [handFilter]
  );

  // Find next valid step index honoring hand filter and Loop mode (Full Song or A-B)
  const findNextStepIndex = useCallback(
    (fromIdx: number): number | 'complete' | 'loop' => {
      for (let i = fromIdx; i < lesson.steps.length; i++) {
        const s = lesson.steps[i];
        if (isRangeLoop && s.measure > loopEnd) {
          return 'loop';
        }
        if (isRangeLoop && s.measure < loopStart) {
          continue;
        }
        if (getTargetNotesForStep(s).length > 0) {
          return i;
        }
      }
      return loopEnabled ? 'loop' : 'complete';
    },
    [lesson.steps, loopEnabled, isRangeLoop, loopStart, loopEnd, getTargetNotesForStep]
  );

  const activeStep = lesson.steps[activeStepIdx];
  const targetNotes = useMemo(
    () => getTargetNotesForStep(activeStep),
    [activeStep, getTargetNotesForStep]
  );
  const targetMidis = useMemo(() => targetNotes.map((n) => n.midi), [targetNotes]);

  // Compute upcoming step's notes for next-finger look-ahead & thumb-tuck arrow cues
  const nextTargetNotes = useMemo(() => {
    const nxt = findNextStepIndex(activeStepIdx + 1);
    if (typeof nxt === 'number') {
      return getTargetNotesForStep(lesson.steps[nxt]);
    }
    if (nxt === 'loop') {
      const firstLoop = findNextStepIndex(0);
      if (typeof firstLoop === 'number') {
        return getTargetNotesForStep(lesson.steps[firstLoop]);
      }
    }
    return [];
  }, [activeStepIdx, findNextStepIndex, getTargetNotesForStep, lesson.steps]);

  const lessonHasLeft = useMemo(
    () => lesson.steps.some((s) => s.notes.some((n) => n.hand === 'left')),
    [lesson.steps]
  );
  const lessonHasRight = useMemo(
    () => lesson.steps.some((s) => s.notes.some((n) => n.hand === 'right')),
    [lesson.steps]
  );
  const isTwoHandLesson = lessonHasLeft && lessonHasRight;

  // Compute actual playable MIDI span for the active lesson & handFilter (without curriculum padding)
  const playableMidiRange: [number, number] = useMemo(() => {
    let minM = 96;
    let maxM = 36;
    lesson.steps.forEach((step) => {
      step.notes.forEach((n) => {
        if (handFilter === 'both' || n.hand === handFilter) {
          minM = Math.min(minM, n.midi);
          maxM = Math.max(maxM, n.midi);
        }
      });
    });
    if (minM > maxM) {
      return [60, 72];
    }
    return [minM, maxM];
  }, [lesson.steps, handFilter]);

  const songFitsA3ToD5 =
    playableMidiRange[0] >= A3_MIDI && playableMidiRange[1] <= D5_MIDI;

  // Default to exact wide A3–D5 view whenever playable notes fit in A3..D5; expand to Fit Song only when bass/high notes exist
  useEffect(() => {
    setKeyboardView((prev) => {
      if (prev === 'full') return 'full';
      return songFitsA3ToD5 ? 'a3-d5' : 'fit';
    });
  }, [lesson.id, songFitsA3ToD5]);

  // Compute keyboard view range (Wide A3–D5 vs Fit Song vs Full 61 Keys)
  const viewRange: [number, number] = useMemo(() => {
    if (keyboardView === 'full') return [0, CTK551_WHITE_KEY_COUNT];
    if (keyboardView === 'a3-d5') return A3_D5_WHITE_UNIT_RANGE;
    return getWhiteUnitRange(playableMidiRange[0], playableMidiRange[1]);
  }, [keyboardView, playableMidiRange]);

  const cycleKeyboardView = useCallback(() => {
    setKeyboardView((prev) => {
      if (prev === 'a3-d5') {
        return songFitsA3ToD5 ? 'full' : 'fit';
      }
      if (prev === 'fit') return 'full';
      return 'a3-d5';
    });
  }, [songFitsA3ToD5]);

  const finalizeLessonCompletion = useCallback(() => {
    clearPendingFinalHold();
    if (loggedCompletionRef.current) return;
    const playableSteps = lesson.steps.filter((s) => getTargetNotesForStep(s).length > 0);
    const totalCount = Math.max(1, playableSteps.length);
    const errCount = hadErrorOnStepRef.current.size;
    const firstTryCount = Math.max(0, totalCount - errCount);
    const accuracy = Math.round((firstTryCount / totalCount) * 100);
    const stars: 1 | 2 | 3 = accuracy >= 92 ? 3 : accuracy >= 78 ? 2 : 1;
    const tricky = Array.from(trickyMeasuresRef.current).sort((a, b) => a - b);
    const elapsedMinutes = (Date.now() - sessionStartRef.current) / 60000;

    const rhSteps = playableSteps.filter((s) =>
      getTargetNotesForStep(s).some((n) => n.hand === 'right')
    );
    const lhSteps = playableSteps.filter((s) =>
      getTargetNotesForStep(s).some((n) => n.hand === 'left')
    );
    const rhAccuracy =
      rhSteps.length > 0 && lhSteps.length > 0
        ? Math.round(
            (rhSteps.filter((s) => !hadErrorOnStepRef.current.has(s.id)).length / rhSteps.length) *
              100
          )
        : undefined;
    const lhAccuracy =
      rhSteps.length > 0 && lhSteps.length > 0
        ? Math.round(
            (lhSteps.filter((s) => !hadErrorOnStepRef.current.has(s.id)).length / lhSteps.length) *
              100
          )
        : undefined;

    setIsPlayAlongRunning(false);
    midiEngine.allNotesOff();
    stopRecitation();
    const finalMasteryStage = isTwoHandLesson ? 5 : 3;
    if (masteryStage === finalMasteryStage) {
      setMasteryCompleted(true);
    }
    let examBand: 'Distinction' | 'Merit' | 'Pass' | 'Retry' | undefined;
    if (examMode) {
      examBand =
        accuracy >= 95
          ? 'Distinction'
          : accuracy >= 88
            ? 'Merit'
            : accuracy >= 80
              ? 'Pass'
              : 'Retry';
      if (examBand !== 'Retry') {
        saveStageExamCert({
          stageId: baseLesson.stageId,
          style: isIndianMode ? 'indian' : 'western',
          band: examBand,
          accuracy,
          passedAt: new Date().toISOString(),
        });
      }
    }
    setCompletionSummary({
      accuracy,
      stars,
      trickyMeasures: tricky,
      firstTryCount,
      totalCount,
      rhAccuracy,
      lhAccuracy,
      goodHolds: holdStatsRef.current.good,
      earlyHolds: holdStatsRef.current.early,
      examBand,
    });
    pitchEngine.muteFor(1200);
    pianoSynth.playSuccessChime();
    loggedCompletionRef.current = true;
    onLessonComplete(
      canonicalLessonId,
      accuracy,
      tricky,
      elapsedMinutes,
      lesson.isDrill ? undefined : selectedDifficulty,
      practiceMode
    );
  }, [
    baseLesson.stageId,
    canonicalLessonId,
    clearPendingFinalHold,
    examMode,
    getTargetNotesForStep,
    isIndianMode,
    isTwoHandLesson,
    lesson.isDrill,
    lesson.steps,
    masteryStage,
    onLessonComplete,
    practiceMode,
    selectedDifficulty,
  ]);

  // Quietly credit stars, accuracy & minutes when a Full-Lesson Loop pass finishes without opening a blocking modal
  const recordLoopedFullPass = useCallback(() => {
    const playableSteps = lesson.steps.filter((s) => getTargetNotesForStep(s).length > 0);
    const totalCount = Math.max(1, playableSteps.length);
    const errCount = hadErrorOnStepRef.current.size;
    const firstTryCount = Math.max(0, totalCount - errCount);
    const accuracy = Math.round((firstTryCount / totalCount) * 100);
    const tricky = Array.from(trickyMeasuresRef.current).sort((a, b) => a - b);
    const elapsedMinutes = (Date.now() - sessionStartRef.current) / 60000;

    const completedPass = loopPassCountRef.current;
    const nextPass = completedPass + 1;
    loopPassCountRef.current = nextPass;
    setLoopPassCount(nextPass);

    // Clear per-pass accuracy trackers & input buffers; mute mic briefly so final-key decay cannot trigger Note 1
    hadErrorOnStepRef.current = new Set();
    trickyMeasuresRef.current = new Set();
    setMistakeCount(0);
    sessionStartRef.current = Date.now();
    consumedMicMidisRef.current.clear();
    lastConsumedOnsetIdRef.current = -1;
    chordConfirmFramesRef.current = 0;
    micChordSeenAtRef.current.clear();
    touchChordBufferRef.current.clear();
    midiStepFreshOnsRef.current.clear();
    prevMatchedMidiSetRef.current.clear();

    pitchEngine.muteFor(420);
    pianoSynth.playSuccessChime();

    const toastId = ++hitBurstIdRef.current;
    setMilestoneToast({
      id: toastId,
      text: `Pass ${completedPass} complete · ${accuracy}% — Starting Pass ${nextPass}`,
    });
    if (milestoneTimerRef.current !== null) {
      window.clearTimeout(milestoneTimerRef.current);
    }
    milestoneTimerRef.current = window.setTimeout(() => {
      setMilestoneToast(null);
    }, 1800);

    setFeedbackHint({
      kind: 'matched',
      message: `Pass ${completedPass} (${accuracy}%) saved · Loop Pass ${nextPass} ready`,
    });

    onLessonComplete(
      canonicalLessonId,
      accuracy,
      tricky,
      elapsedMinutes,
      lesson.isDrill ? undefined : selectedDifficulty,
      practiceMode
    );
  }, [
    canonicalLessonId,
    getTargetNotesForStep,
    lesson.isDrill,
    lesson.steps,
    onLessonComplete,
    practiceMode,
    selectedDifficulty,
  ]);

  const enterMasteryStage = useCallback(
    (stage: 1 | 2 | 3 | 4 | 5) => {
      clearAutoOtherHandTimers();
      setMasteryStage(stage);
      setMasteryCompleted(false);
      setLoopMode('off');
      loopPassCountRef.current = 1;
      setLoopPassCount(1);
      setCompletionSummary(null);
      loggedCompletionRef.current = false;
      activeStepIdxRef.current = 0;
      currentBeatRef.current = 0;
      visualBeatRef.current = 0;
      completedStepIdsRef.current = new Set();
      hadErrorOnStepRef.current = new Set();
      trickyMeasuresRef.current = new Set();
      setActiveStepIdx(0);
      setCurrentBeat(0);
      setVisualBeat(0);
      setCompletedStepIds(new Set());
      setMistakeCount(0);
      setMatchedChordMidis([]);

      if (stage === 1) {
        setSpeed(0.75);
        setHandFilter(lesson.defaultHands);
        handleSelectPlayMode('listen');
      } else if (isTwoHandLesson) {
        if (stage === 2) {
          // Step 2: Right Hand solo at 75%
          setSpeed(0.75);
          setHandFilter('right');
          handleSelectPlayMode('wait');
        } else if (stage === 3) {
          // Step 3: Left Hand solo at 75%
          setSpeed(0.75);
          setHandFilter('left');
          handleSelectPlayMode('wait');
        } else if (stage === 4) {
          // Step 4: Combine Both Hands slowly at 75%
          setSpeed(0.75);
          setHandFilter('both');
          handleSelectPlayMode('wait');
        } else {
          // Step 5: Full Tempo Both Hands performance
          setSpeed(1);
          setHandFilter('both');
          if (backingStyle === 'off') {
            setBackingStyle(lesson.stageId >= 8 ? 'bollywood' : 'pop');
          }
          handleSelectPlayMode('wait');
        }
      } else if (stage === 2) {
        setSpeed(0.75);
        setHandFilter(lesson.defaultHands);
        handleSelectPlayMode('wait');
      } else {
        setSpeed(1);
        setHandFilter(lesson.defaultHands);
        if (backingStyle === 'off') {
          setBackingStyle(lesson.stageId >= 8 ? 'bollywood' : 'pop');
        }
        handleSelectPlayMode('wait');
      }
    },
    [
      backingStyle,
      clearAutoOtherHandTimers,
      handleSelectPlayMode,
      isTwoHandLesson,
      lesson.defaultHands,
      lesson.stageId,
    ]
  );

  const launchHandFocusRun = useCallback(
    (nextHand: HandFilter, nextSpeed: 0.5 | 0.75 | 1 = 0.75) => {
      clearAutoOtherHandTimers();
      setHandFilter(nextHand);
      setSpeed(nextSpeed);
      setCompletionSummary(null);
      loggedCompletionRef.current = false;
      activeStepIdxRef.current = 0;
      currentBeatRef.current = 0;
      visualBeatRef.current = 0;
      completedStepIdsRef.current = new Set();
      hadErrorOnStepRef.current = new Set();
      trickyMeasuresRef.current = new Set();
      setActiveStepIdx(0);
      setCurrentBeat(0);
      setVisualBeat(0);
      setCompletedStepIds(new Set());
      setMistakeCount(0);
      setMatchedChordMidis([]);
      handleSelectPlayMode('wait');
    },
    [clearAutoOtherHandTimers, handleSelectPlayMode]
  );

  const handleToggleRecording = useCallback(async () => {
    if (!recorderRef.current) {
      recorderRef.current = new PerformanceRecorder();
    }
    if (isRecording) {
      setIsRecording(false);
      const take = await recorderRef.current.stop();
      if (take) {
        setRecordedTake(take);
      }
    } else {
      recorderRef.current.stopPlayback();
      setIsPlayingTake(false);
      setReplayHighlightMidi(null);
      setRecordedTake(null);
      const stream = inputSource === 'mic' ? pitchEngine.getMediaStream() : null;
      recorderRef.current.start(stream);
      setIsRecording(true);
    }
  }, [inputSource, isRecording]);

  const handleTogglePlayTake = useCallback(() => {
    if (!recordedTake || !recorderRef.current) return;
    if (isPlayingTake) {
      recorderRef.current.stopPlayback();
      setIsPlayingTake(false);
      setReplayHighlightMidi(null);
      return;
    }
    setIsPlayingDemo(false);
    setIsPlayAlongRunning(false);
    setIsPlayingTake(true);
    if (inputSource === 'mic') {
      pitchEngine.muteFor(recordedTake.durationMs + 500);
    }
    recorderRef.current.playTake(recordedTake, {
      useMidiOut: midiOutActiveRef.current,
      onNoteHighlight: (midi) => setReplayHighlightMidi(midi),
      onEnded: () => {
        setIsPlayingTake(false);
        setReplayHighlightMidi(null);
      },
    });
  }, [inputSource, isPlayingTake, recordedTake]);

  const handleDownloadTake = useCallback(() => {
    if (!recordedTake) return;
    if (recordedTake.mode === 'audio' && recordedTake.audioUrl) {
      const a = document.createElement('a');
      a.href = recordedTake.audioUrl;
      a.download = `keystep-${lesson.id}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    const midiBlob = buildStandardMidiBlob(recordedTake, Math.round(lesson.tempoBpm * speed));
    if (!midiBlob) return;
    const url = URL.createObjectURL(midiBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keystep-${lesson.id}.mid`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [lesson.id, lesson.tempoBpm, recordedTake, speed]);

  const handleRunMicAutoCheck = useCallback(async () => {
    if (isCheckingMic) return;
    setIsCheckingMic(true);
    setMicCheckProgress(0);
    setMicCheckBanner(null);
    try {
      const result = await pitchEngine.measureAmbientNoiseFloor(2200, (p) =>
        setMicCheckProgress(Math.round(p * 100))
      );
      const nextProfile: CalibrationProfile = {
        ...calibration,
        noiseFloorRms: result.noiseFloorRms,
        sensitivityThreshold: result.sensitivityThreshold,
        calibratedAt: new Date().toISOString(),
      };
      onSaveCalibration?.(nextProfile);
      setMicCheckBanner(`Tuned · ${result.roomLabel}`);
      window.setTimeout(() => setMicCheckBanner(null), 4000);
    } catch {
      setMicCheckBanner('Mic unavailable');
      window.setTimeout(() => setMicCheckBanner(null), 3000);
    } finally {
      setIsCheckingMic(false);
    }
  }, [calibration, isCheckingMic, onSaveCalibration]);

  const cycleNoteLabelDisplay = useCallback(() => {
    if (!showNoteNames) {
      setShowNoteNames(true);
      onChangeNoteLabelMode?.('western');
      return;
    }
    if (noteLabelMode === 'western') {
      onChangeNoteLabelMode?.('both');
      return;
    }
    if (noteLabelMode === 'both') {
      onChangeNoteLabelMode?.('sargam');
      return;
    }
    setShowNoteNames(false);
    onChangeNoteLabelMode?.('western');
  }, [noteLabelMode, onChangeNoteLabelMode, showNoteNames]);

  // Complete matched step (advances playhead in Wait Mode; marks tile hit in-place during active Play Along)
  const completeMatchedStep = useCallback(
    (matchedStep: LessonStep, isRunningPlayAlong: boolean) => {
      if (completedStepIdsRef.current.has(matchedStep.id)) return;

      const nextCompleted = new Set(completedStepIdsRef.current);
      nextCompleted.add(matchedStep.id);
      completedStepIdsRef.current = nextCompleted;
      setCompletedStepIds(nextCompleted);
      setMatchedChordMidis([]);
      setErrorStepId(null);
      touchChordBufferRef.current.clear();
      midiStepFreshOnsRef.current.clear();
      chordConfirmFramesRef.current = 0;
      micChordSeenAtRef.current.clear();

      // Trigger celebratory key sparkles, hit-line flash, streak counter & milestone praise
      const hitMidis = getTargetNotesForStep(matchedStep).map((n) => n.midi);
      const nextStreak = hadErrorOnStepRef.current.has(matchedStep.id) ? 1 : hitStreakRef.current + 1;
      hitStreakRef.current = nextStreak;
      setHitStreak(nextStreak);

      const burstId = ++hitBurstIdRef.current;
      const burstLabel =
        nextStreak > 0 && nextStreak % 5 === 0
          ? `${nextStreak}x ★`
          : HIT_NOTE_LABELS[burstId % HIT_NOTE_LABELS.length];

      setLastHitPulse({ id: burstId, midis: hitMidis });
      setHitBursts((prev) => [...prev.slice(-3), { id: burstId, midis: hitMidis, label: burstLabel }]);
      window.setTimeout(() => {
        setHitBursts((prev) => prev.filter((b) => b.id !== burstId));
      }, 720);

      setJustMatchedPulse(true);
      if (matchedPulseTimerRef.current !== null) {
        window.clearTimeout(matchedPulseTimerRef.current);
      }
      matchedPulseTimerRef.current = window.setTimeout(() => {
        setJustMatchedPulse(false);
      }, 280);

      if (nextStreak >= 5 && nextStreak % 5 === 0) {
        const praise =
          nextStreak >= 20
            ? `${nextStreak} in a row · Piano Hero!`
            : nextStreak >= 15
              ? `${nextStreak} in a row · Unstoppable!`
              : nextStreak >= 10
                ? `${nextStreak} in a row · Super Star!`
                : `${nextStreak} in a row · Awesome!`;
        setMilestoneToast({ id: burstId, text: praise });
        if (milestoneTimerRef.current !== null) {
          window.clearTimeout(milestoneTimerRef.current);
        }
        milestoneTimerRef.current = window.setTimeout(() => {
          setMilestoneToast(null);
        }, 1450);
      }

      // Auto-Play Other Hand (Duet Accompaniment) in Wait Mode
      if (!isRunningPlayAlong && autoPlayOtherHandRef.current && handFilterRef.current !== 'both') {
        clearAutoOtherHandTimers();
        const effectiveBpm = lesson.tempoBpm * speed;
        const beatsPerSec = Math.max(20, effectiveBpm) / 60;
        playOtherHandStepNotes(matchedStep, effectiveBpm);

        const nextIdxPreview = findNextStepIndex(activeStepIdxRef.current + 1);
        const endExclusive =
          typeof nextIdxPreview === 'number' ? nextIdxPreview : lesson.steps.length;
        for (let j = activeStepIdxRef.current + 1; j < endExclusive; j++) {
          const skipped = lesson.steps[j];
          if (!skipped) continue;
          if (isRangeLoop && (skipped.measure < loopStart || skipped.measure > loopEnd)) continue;
          const beatGap = skipped.beat - matchedStep.beat;
          if (beatGap > 0) {
            const delayMs = Math.max(40, (beatGap / beatsPerSec) * 1000);
            const timerId = window.setTimeout(() => {
              playOtherHandStepNotes(skipped, effectiveBpm);
            }, delayMs);
            autoOtherHandTimersRef.current.push(timerId);
          }
        }
      }

      // In active Play Along mode, let the real-time clock drive falling tiles smoothly without teleporting beats
      if (isRunningPlayAlong) {
        return;
      }

      const nextIdx = findNextStepIndex(activeStepIdxRef.current + 1);
      if (nextIdx === 'loop') {
        const loopFirst = findNextStepIndex(0);
        const target = typeof loopFirst === 'number' ? loopFirst : 0;
        const targetBeat = lesson.steps[target]?.beat ?? 0;
        const loopNextMidis = lesson.steps[target]
          ? getTargetNotesForStep(lesson.steps[target]).map((n) => n.midi)
          : [];
        completedStepIdsRef.current = new Set();
        setCompletedStepIds(new Set());
        setMatchedChordMidis([]);
        setErrorStepId(null);
        activeStepIdxRef.current = target;
        currentBeatRef.current = targetBeat;
        visualBeatRef.current = targetBeat;
        pitchEngine.setExpectedMidis(loopNextMidis);
        setActiveStepIdx(target);
        setCurrentBeat(targetBeat);
        setVisualBeat(targetBeat);

        if (isFullLoop) {
          recordLoopedFullPass();
        } else {
          consumedMicMidisRef.current.clear();
          lastConsumedOnsetIdRef.current = -1;
          touchChordBufferRef.current.clear();
          midiStepFreshOnsRef.current.clear();
          prevMatchedMidiSetRef.current.clear();
          pitchEngine.muteFor(320);
          setFeedbackHint({
            kind: 'matched',
            message: `Looping measures M${loopStart}–M${loopEnd}`,
          });
        }
        return;
      }

      if (nextIdx === 'complete') {
        // When the final note of a lesson is a sustained/long press (>= 1.5 beats/matras),
        // let the learner hold it for its full value (or release naturally) instead of cutting it off on key-down.
        if (matchedStep.duration >= 1.5) {
          clearPendingFinalHold();
          const effectiveBpm = Math.max(30, lesson.tempoBpm * speedRef.current);
          const targetMs = (matchedStep.duration / (effectiveBpm / 60)) * 1000;
          const existingHold =
            hitMidis
              .map((m) => midiHeldStepInfoRef.current.get(m) ?? touchHeldStepInfoRef.current.get(m))
              .find((h) => h !== undefined) ?? null;
          const startedAtMs = existingHold ? existingHold.startedAtMs : performance.now();
          const remainingMs = Math.max(120, targetMs - (performance.now() - startedAtMs));
          const unit = isIndianMode ? 'matra' : 'beat';
          const units = isIndianMode ? 'matras' : 'beats';

          if (hitMidis.length > 0) {
            setActiveHold({
              midi: hitMidis[0],
              startedAtMs,
              targetMs,
              beats: matchedStep.duration,
            });
          }
          setFeedbackHint({
            kind: 'matched',
            message: `Hold final note for ${matchedStep.duration} ${units}…`,
          });

          const timerId = window.setTimeout(() => {
            pendingFinalHoldRef.current = null;
            hitMidis.forEach((m) => {
              midiHeldStepInfoRef.current.delete(m);
              touchHeldStepInfoRef.current.delete(m);
            });
            holdStatsRef.current.good += 1;
            setActiveHold(null);
            showTimedHoldFeedback('good', `Full ${matchedStep.duration}-${unit} hold!`);
            finalizeLessonCompletion();
          }, remainingMs + 60);

          pendingFinalHoldRef.current = {
            stepId: matchedStep.id,
            targetMidis: hitMidis,
            startedAtMs,
            targetMs,
            beats: matchedStep.duration,
            timerId,
          };
          return;
        }

        finalizeLessonCompletion();
        return;
      }

      const nextBeat = lesson.steps[nextIdx]?.beat ?? 0;
      const nextStepMidis = lesson.steps[nextIdx]
        ? getTargetNotesForStep(lesson.steps[nextIdx]).map((n) => n.midi)
        : [];
      activeStepIdxRef.current = nextIdx;
      currentBeatRef.current = nextBeat;
      pitchEngine.setExpectedMidis(nextStepMidis);
      setActiveStepIdx(nextIdx);
      setCurrentBeat(nextBeat);
    },
    [
      clearAutoOtherHandTimers,
      clearPendingFinalHold,
      finalizeLessonCompletion,
      findNextStepIndex,
      getTargetNotesForStep,
      isFullLoop,
      isIndianMode,
      isRangeLoop,
      lesson.steps,
      lesson.tempoBpm,
      loopEnd,
      loopStart,
      playOtherHandStepNotes,
      recordLoopedFullPass,
      showTimedHoldFeedback,
      speed,
    ]
  );

  // Keep refs fresh for high-frequency microphone callback
  const stateRef = useRef({
    activeStep,
    targetMidis,
    practiceMode,
    isPlayAlongRunning,
    isPlayingDemo: isPlayingDemo || isPhrasePreviewing,
    completionSummary,
    completeMatchedStep,
  });

  useEffect(() => {
    stateRef.current = {
      activeStep,
      targetMidis,
      practiceMode,
      isPlayAlongRunning,
      isPlayingDemo: isPlayingDemo || isPhrasePreviewing,
      completionSummary,
      completeMatchedStep,
    };
    pitchEngine.setExpectedMidis(targetMidis);
  }, [
    activeStep,
    targetMidis,
    practiceMode,
    isPlayAlongRunning,
    isPlayingDemo,
    isPhrasePreviewing,
    completionSummary,
    completeMatchedStep,
  ]);

  const evaluatePlayedPitch = useCallback(
    (midi: number, isOnset: boolean, fromTouch = false, onsetId = -1) => {
      const {
        activeStep: curStep,
        targetMidis: expected,
        practiceMode: mode,
        isPlayAlongRunning: runningPlayAlong,
        isPlayingDemo: demo,
        completionSummary: done,
        completeMatchedStep: completeStep,
      } = stateRef.current;

      if (!curStep || demo || mode === 'listen' || done || expected.length === 0) return;
      if (completedStepIdsRef.current.has(curStep.id)) return;

      const isActivePlayAlong = mode === 'practice' && runningPlayAlong;
      if (
        isActivePlayAlong &&
        currentBeatRef.current < curStep.beat - PLAY_ALONG_EARLY_WINDOW_BEATS
      ) {
        return;
      }

      const now = performance.now();

      // Single-note step
      if (expected.length === 1) {
        const wanted = expected[0];
        if (midi === wanted) {
          if (!fromTouch) {
            // Hard invariant: one physical acoustic attack (onsetId) can NEVER trigger more than one step.
            // Any unconsumed onsetId (different from lastConsumedOnsetIdRef) is a verified new attack,
            // so we do NOT drop it if the 1-frame isOnset pulse fired slightly before minStepGapMs elapsed.
            if (onsetId === lastConsumedOnsetIdRef.current) {
              return;
            }
            const isHeldFromPrevStep = consumedMicMidisRef.current.has(wanted);
            const minStepGapMs = isHeldFromPrevStep ? 130 : 90;
            if (now - lastAdvanceAtRef.current < minStepGapMs) {
              return;
            }
            lastConsumedOnsetIdRef.current = onsetId;
            consumedMicMidisRef.current = new Set([wanted]);
          }
          lastAdvanceAtRef.current = now;
          recentMismatchDeltasRef.current = [];
          setSuspectedTransposeDelta(null);
          setFeedbackHint({
            kind: 'matched',
            message: `Nice! Matched ${midiToNoteName(wanted)}`,
          });
          completeStep(curStep, isActivePlayAlong);
        } else if (
          fromTouch ||
          (isOnset &&
            onsetId !== lastConsumedOnsetIdRef.current &&
            !consumedMicMidisRef.current.has(midi) &&
            now - lastAdvanceAtRef.current >= 220)
        ) {
          hadErrorOnStepRef.current.add(curStep.id);
          setMistakeCount(hadErrorOnStepRef.current.size);
          hitStreakRef.current = 0;
          setHitStreak(0);
          trickyMeasuresRef.current.add(curStep.measure);
          setErrorStepId(curStep.id);

          // Detect constant ±1..±6 semitone shift over 3 consecutive mic strikes (likely CTK-551 Transpose left on)
          if (!fromTouch) {
            const delta = midi - wanted;
            if (Math.abs(delta) >= 1 && Math.abs(delta) <= 6) {
              const nextDeltas = [...recentMismatchDeltasRef.current, delta].slice(-3);
              recentMismatchDeltasRef.current = nextDeltas;
              if (nextDeltas.length === 3 && nextDeltas.every((d) => d === delta)) {
                setSuspectedTransposeDelta(delta);
              }
            } else {
              recentMismatchDeltasRef.current = [];
            }
          }

          const dir = midi < wanted ? 'low' : 'high';
          setFeedbackHint({
            kind: dir,
            message:
              dir === 'low'
                ? `Heard ${midiToNoteName(midi)} — too low, move right to ${midiToNoteName(wanted)}`
                : `Heard ${midiToNoteName(midi)} — too high, move left to ${midiToNoteName(wanted)}`,
          });
        }
        return;
      }

      // Multi-note chord or two-hand step (via Touch Mode tapping notes rapidly or together)
      if (fromTouch) {
        if (expected.includes(midi)) {
          touchChordBufferRef.current.add(midi);
          const matched = Array.from(touchChordBufferRef.current);
          setMatchedChordMidis(matched);
          if (expected.every((m) => touchChordBufferRef.current.has(m))) {
            touchChordBufferRef.current.clear();
            lastAdvanceAtRef.current = now;
            setFeedbackHint({
              kind: 'matched',
              message: `Chord locked! (${expected.map((m) => midiToNoteName(m)).join(' + ')})`,
            });
            completeStep(curStep, isActivePlayAlong);
          } else {
            setFeedbackHint({
              kind: 'chord',
              message: `${matched.length} of ${expected.length} notes held — add remaining target key(s)`,
            });
          }
        } else {
          hadErrorOnStepRef.current.add(curStep.id);
          setMistakeCount(hadErrorOnStepRef.current.size);
          hitStreakRef.current = 0;
          setHitStreak(0);
          trickyMeasuresRef.current.add(curStep.measure);
          setErrorStepId(curStep.id);
          setFeedbackHint({
            kind: midi < Math.min(...expected) ? 'low' : 'high',
            message: `Heard ${midiToNoteName(midi)} — target chord is ${expected
              .map((m) => midiToNoteName(m))
              .join(' + ')}`,
          });
        }
      }
    },
    []
  );

  // Start / Stop real-time microphone listener based on inputSource
  const startMicListener = useCallback(async () => {
    setMicError(null);
    try {
      await pitchEngine.start(
        (frame) => {
          setLiveFrame(frame);

          // Ignore temporary speaker-echo gates (e.g. metronome click) without treating them as a key release
          if (frame.isMuted) {
            return;
          }

          if (!frame.active) {
            chordConfirmFramesRef.current = 0;
            if (frame.sustainedSilence) {
              consumedMicMidisRef.current.clear();
              micChordSeenAtRef.current.clear();
            }
            return;
          }

          const {
            activeStep: curStep,
            targetMidis: expected,
            practiceMode: mode,
            isPlayAlongRunning: runningPlayAlong,
            isPlayingDemo: demo,
            completionSummary: done,
            completeMatchedStep: completeStep,
          } = stateRef.current;

          if (!curStep || demo || mode === 'listen' || done || expected.length === 0) return;
          if (completedStepIdsRef.current.has(curStep.id)) return;

          const isActivePlayAlong = mode === 'practice' && runningPlayAlong;
          if (
            isActivePlayAlong &&
            currentBeatRef.current < curStep.beat - PLAY_ALONG_EARLY_WINDOW_BEATS
          ) {
            return;
          }

          if (expected.length >= 2) {
            const now = performance.now();
            const isSameConsumedAttack = frame.onsetId === lastConsumedOnsetIdRef.current;
            const allHeldFromPrevStep = expected.every((m) => consumedMicMidisRef.current.has(m));

            // Accumulate freshly heard chord notes over a 220ms rolling window so naturally rolled two-hand chords lock cleanly
            const CHORD_ROLL_WINDOW_MS = 220;
            if (!isSameConsumedAttack || !allHeldFromPrevStep) {
              frame.chordMatchedMidis.forEach((m) => {
                micChordSeenAtRef.current.set(m, now);
              });
            }
            // Prune stale notes outside the rolling window
            for (const [m, seenAt] of micChordSeenAtRef.current.entries()) {
              if (now - seenAt > CHORD_ROLL_WINDOW_MS) {
                micChordSeenAtRef.current.delete(m);
              }
            }

            const rollingMatchedMidis = expected.filter((m) => micChordSeenAtRef.current.has(m));
            const allRollingMatched = rollingMatchedMidis.length === expected.length;

            if (frame.chordMatched || allRollingMatched) {
              chordConfirmFramesRef.current += 1;
            } else {
              chordConfirmFramesRef.current = 0;
            }

            const requiredFrames = isSameConsumedAttack ? 2 : 1;

            setMatchedChordMidis(
              isSameConsumedAttack && allHeldFromPrevStep ? [] : rollingMatchedMidis
            );

            const canMatchChord =
              (frame.chordMatched || allRollingMatched) &&
              chordConfirmFramesRef.current >= requiredFrames &&
              (allHeldFromPrevStep
                ? !isSameConsumedAttack && now - lastAdvanceAtRef.current >= 150
                : (!isSameConsumedAttack || now - lastAdvanceAtRef.current >= 180) &&
                  now - lastAdvanceAtRef.current >= 120);

            if (canMatchChord) {
              lastAdvanceAtRef.current = now;
              lastConsumedOnsetIdRef.current = frame.onsetId;
              consumedMicMidisRef.current = new Set(expected);
              chordConfirmFramesRef.current = 0;
              micChordSeenAtRef.current.clear();
              setFeedbackHint({
                kind: 'matched',
                message: `Harmony matched! (${expected.map((m) => midiToNoteName(m)).join(' + ')})`,
              });
              completeStep(curStep, isActivePlayAlong);
            } else if (
              rollingMatchedMidis.length > 0 &&
              !allHeldFromPrevStep &&
              !isSameConsumedAttack
            ) {
              setFeedbackHint({
                kind: 'chord',
                message: `Heard ${rollingMatchedMidis
                  .map((m) => midiToNoteName(m))
                  .join(' + ')} — hold all ${expected.length} keys together`,
              });
            }
          } else if (frame.midi !== null) {
            chordConfirmFramesRef.current = 0;
            micChordSeenAtRef.current.clear();
            evaluatePlayedPitch(frame.midi, frame.isOnset, false, frame.onsetId);
          }
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      );
      lastConsumedOnsetIdRef.current = -1;
      chordConfirmFramesRef.current = 0;
      micChordSeenAtRef.current.clear();
      pitchEngine.setExpectedMidis(stateRef.current.targetMidis);
      setMicActive(pitchEngine.isActive());
    } catch (err) {
      setMicActive(false);
      setMicError(
        err instanceof Error
          ? err.message
          : 'Could not access microphone. Tap Mic to retry or check browser permissions.'
      );
    }
  }, [
    calibration.sensitivityThreshold,
    calibration.toleranceCents,
    calibration.transposeSemitones,
    evaluatePlayedPitch,
  ]);

  // Exact digital Web MIDI Note-On / Note-Off handlers (100% immune to room noise, sustain tails & overtones)
  const handleMidiNoteOn = useCallback(
    (event: MidiNoteOnEvent) => {
      if (inputSourceRef.current !== 'midi') return;

      const { midi, velocity, dynamicLabel, heldMidis } = event;

      // Optional Hands-Free Edge Keys (C2 Restart, D2 Toggle Loop, C7 Toggle Listen Demo)
      if (midiShortcutsEnabledRef.current) {
        const edge = lessonEdgeKeysRef.current;
        if (midi === 36 && !edge.usesC2) {
          handleRestartRef.current(false);
          showTimedMidiCoachTip('Hands-Free C2 · Restarted from Note 1');
          return;
        }
        if (midi === 38 && !edge.usesD2) {
          setLoopMode((prev) => {
            const next = prev === 'off' ? 'full' : 'off';
            if (next === 'full') {
              loopPassCountRef.current = 1;
              setLoopPassCount(1);
            }
            showTimedMidiCoachTip(
              next === 'full' ? 'Hands-Free D2 · Full-Lesson Loop On' : 'Hands-Free D2 · Loop Off'
            );
            return next;
          });
          return;
        }
        if (midi === 96 && !edge.usesC7) {
          if (practiceModeRef.current === 'listen') {
            setIsPlayingDemo((v) => !v);
            showTimedMidiCoachTip('Hands-Free C7 · Toggled Listen Demo');
          } else {
            handleSelectPlayModeRef.current('listen');
            showTimedMidiCoachTip('Hands-Free C7 · Playing Listen Demo');
          }
          return;
        }
      }

      const {
        activeStep: curStep,
        targetMidis: expected,
        practiceMode: mode,
        isPlayAlongRunning: runningPlayAlong,
        isPlayingDemo: demo,
        completionSummary: done,
        completeMatchedStep: completeStep,
      } = stateRef.current;

      if (!curStep || demo || mode === 'listen' || done || expected.length === 0) return;
      if (completedStepIdsRef.current.has(curStep.id)) return;

      const isActivePlayAlong = mode === 'practice' && runningPlayAlong;
      if (
        isActivePlayAlong &&
        currentBeatRef.current < curStep.beat - PLAY_ALONG_EARLY_WINDOW_BEATS
      ) {
        return;
      }

      recorderRef.current?.logNote(midi, Math.max(0.3, velocity / 127));

      // Track MIDI Note-On time for sustained hold-length meter & LH/RH touch balance
      const stepNotes = getTargetNotesForStep(curStep);
      const matchedSpec = stepNotes.find((n) => n.midi === midi);
      if (matchedSpec) {
        if (curStep.duration >= 1.5) {
          const effectiveBpm = Math.max(30, lesson.tempoBpm * speedRef.current);
          const targetMs = (curStep.duration / (effectiveBpm / 60)) * 1000;
          const startedAtMs = performance.now();
          const holdMeta = {
            startedAtMs,
            targetMs,
            beats: curStep.duration,
          };
          midiHeldStepInfoRef.current.set(midi, holdMeta);
          setActiveHold({ midi, ...holdMeta });
        }
        if (handFilterRef.current === 'both') {
          const bucket =
            matchedSpec.hand === 'right'
              ? midiHandVelocitiesRef.current.rh
              : midiHandVelocitiesRef.current.lh;
          bucket.push(velocity);
          if (bucket.length > 6) bucket.shift();
          const rhArr = midiHandVelocitiesRef.current.rh;
          const lhArr = midiHandVelocitiesRef.current.lh;
          if (rhArr.length >= 3 && lhArr.length >= 3) {
            const rhAvg = rhArr.reduce((a, b) => a + b, 0) / rhArr.length;
            const lhAvg = lhArr.reduce((a, b) => a + b, 0) / lhArr.length;
            if (lhAvg - rhAvg >= 22) {
              showTimedMidiCoachTip('Softer Left Hand — let the Right Hand melody sing');
              midiHandVelocitiesRef.current.lh = [];
            }
          }
        }
      }

      // 1. Single-note step: each physical key press sends exactly ONE Note-On, so holding a key NEVER skips stacked tiles
      if (expected.length === 1) {
        const wanted = expected[0];
        if (midi === wanted) {
          prevMatchedMidiSetRef.current = new Set([wanted]);
          midiStepFreshOnsRef.current.clear();
          setFeedbackHint({
            kind: 'matched',
            message: `Exact MIDI match: ${midiToNoteName(wanted)} · ${dynamicLabel} (vel ${velocity})`,
          });
          completeStep(curStep, isActivePlayAlong);
        } else {
          hadErrorOnStepRef.current.add(curStep.id);
          setMistakeCount(hadErrorOnStepRef.current.size);
          hitStreakRef.current = 0;
          setHitStreak(0);
          trickyMeasuresRef.current.add(curStep.measure);
          setErrorStepId(curStep.id);
          const dir = midi < wanted ? 'low' : 'high';
          setFeedbackHint({
            kind: dir,
            message:
              dir === 'low'
                ? `Pressed ${midiToNoteName(midi)} — move right to ${midiToNoteName(wanted)}`
                : `Pressed ${midiToNoteName(midi)} — move left to ${midiToNoteName(wanted)}`,
          });
        }
        return;
      }

      // 2. Multi-note chord or two-hand step
      if (expected.includes(midi)) {
        midiStepFreshOnsRef.current.add(midi);

        // If this step repeats the exact same chord/subset as the previous step, require fresh re-strikes;
        // otherwise allow holding an existing bass/accompaniment key while striking the new melody key(s).
        const allWereInPrevStep =
          prevMatchedMidiSetRef.current.size > 0 &&
          expected.every((m) => prevMatchedMidiSetRef.current.has(m));

        const activePool = allWereInPrevStep
          ? midiStepFreshOnsRef.current
          : new Set([...heldMidis.filter((m) => expected.includes(m)), ...midiStepFreshOnsRef.current]);

        const matchedNow = expected.filter((m) => activePool.has(m));
        setMatchedChordMidis(matchedNow);

        if (matchedNow.length === expected.length) {
          prevMatchedMidiSetRef.current = new Set(expected);
          midiStepFreshOnsRef.current.clear();
          setFeedbackHint({
            kind: 'matched',
            message: `MIDI chord locked! (${expected.map((m) => midiToNoteName(m)).join(' + ')}) · ${dynamicLabel}`,
          });
          completeStep(curStep, isActivePlayAlong);
        } else {
          setFeedbackHint({
            kind: 'chord',
            message: `${matchedNow.length} of ${expected.length} chord keys down — press remaining target key(s)`,
          });
        }
      } else {
        hadErrorOnStepRef.current.add(curStep.id);
        setMistakeCount(hadErrorOnStepRef.current.size);
        hitStreakRef.current = 0;
        setHitStreak(0);
        trickyMeasuresRef.current.add(curStep.measure);
        setErrorStepId(curStep.id);
        setFeedbackHint({
          kind: midi < Math.min(...expected) ? 'low' : 'high',
          message: `Pressed ${midiToNoteName(midi)} — target chord is ${expected
            .map((m) => midiToNoteName(m))
            .join(' + ')}`,
        });
      }
    },
    [getTargetNotesForStep, lesson.tempoBpm, showTimedMidiCoachTip]
  );

  const handleMidiNoteOff = useCallback(
    (event: MidiNoteOffEvent) => {
      if (inputSourceRef.current !== 'midi') return;
      recorderRef.current?.logNoteOff(event.midi);

      // Gentle hold-duration coaching & live fill confirmation on sustained notes
      const heldInfo = midiHeldStepInfoRef.current.get(event.midi);
      if (heldInfo) {
        midiHeldStepInfoRef.current.delete(event.midi);
        setActiveHold((prev) => (prev && prev.midi === event.midi ? null : prev));
        if (!sustainDownRef.current) {
          const heldMs = performance.now() - heldInfo.startedAtMs;
          const ratio = heldMs / Math.max(120, heldInfo.targetMs);
          const unit = isIndianMode ? 'matra' : 'beat';
          const units = isIndianMode ? 'matras' : 'beats';
          if (ratio < 0.55) {
            holdStatsRef.current.early += 1;
            const heldUnits = (heldMs / (heldInfo.targetMs / heldInfo.beats)).toFixed(1);
            showTimedHoldFeedback(
              'short',
              `Released early (${heldUnits} / ${heldInfo.beats} ${units})`
            );
            showTimedMidiCoachTip(
              `Hold longer — give ${heldInfo.beats}-${unit} notes their full value`
            );
          } else if (ratio >= 0.8) {
            holdStatsRef.current.good += 1;
            showTimedHoldFeedback('good', `Full ${heldInfo.beats}-${unit} hold!`);
          }
        }
      }

      // If waiting for the final sustained note to finish, finalize once all final keys are released (unless sustain pedal is down)
      const pendingFinal = pendingFinalHoldRef.current;
      if (
        pendingFinal &&
        !sustainDownRef.current &&
        pendingFinal.targetMidis.includes(event.midi)
      ) {
        const stillHoldingTarget = pendingFinal.targetMidis.some((m) =>
          event.heldMidis.includes(m)
        );
        if (!stillHoldingTarget) {
          clearPendingFinalHold();
          setActiveHold(null);
          finalizeLessonCompletion();
          return;
        }
      }

      const { targetMidis: expected } = stateRef.current;
      if (!sustainDownRef.current) {
        midiStepFreshOnsRef.current.delete(event.midi);
      }
      if (expected.length >= 2) {
        const heldSet = new Set(event.heldMidis);
        setMatchedChordMidis((prev) =>
          prev.filter(
            (m) => heldSet.has(m) || (sustainDownRef.current && midiStepFreshOnsRef.current.has(m))
          )
        );
      }
    },
    [
      clearPendingFinalHold,
      finalizeLessonCompletion,
      isIndianMode,
      showTimedHoldFeedback,
      showTimedMidiCoachTip,
    ]
  );

  const midiSubscriber = useMemo(
    () => ({
      onNoteOn: handleMidiNoteOn,
      onNoteOff: handleMidiNoteOff,
    }),
    [handleMidiNoteOn, handleMidiNoteOff]
  );

  const {
    midiState,
    connectMidi,
    setSelectedDevice,
    setSynthMonitor,
    setMidiOut,
    setAutoTone,
  } = useMidi(midiSubscriber);
  const inputSourceRef = useRef<InputSource>(inputSource);
  const sustainDownRef = useRef<boolean>(midiState.sustainDown);
  const midiOutActiveRef = useRef<boolean>(midiState.hasOutputDevice && midiState.midiOutEnabled);
  const midiShortcutsEnabledRef = useRef<boolean>(midiShortcutsEnabled);
  const lessonEdgeKeysRef = useRef(lessonUsesEdgeShortcutKeys);
  const speedRef = useRef(speed);
  const handFilterRef = useRef(handFilter);
  const handleRestartRef = useRef<(forceFromStart?: boolean) => void>(() => {});
  const handleSelectPlayModeRef = useRef<(mode: PlayMode) => void>(handleSelectPlayMode);
  inputSourceRef.current = inputSource;
  sustainDownRef.current = midiState.sustainDown;
  midiOutActiveRef.current = midiState.hasOutputDevice && midiState.midiOutEnabled;
  midiShortcutsEnabledRef.current = midiShortcutsEnabled;
  lessonEdgeKeysRef.current = lessonUsesEdgeShortcutKeys;
  speedRef.current = speed;
  handFilterRef.current = handFilter;
  handleSelectPlayModeRef.current = handleSelectPlayMode;

  // Auto-switch Casio CTK-551 tone via General MIDI Program Change when a lesson opens
  useEffect(() => {
    if (!midiState.hasOutputDevice || !midiState.midiOutEnabled || !midiState.autoToneEnabled) {
      return;
    }
    midiEngine.sendProgramChange(recommendedGmTone.program, 0);
  }, [
    lesson.id,
    midiState.autoToneEnabled,
    midiState.hasOutputDevice,
    midiState.midiOutEnabled,
    recommendedGmTone.program,
  ]);

  // Auto-promote to MIDI once when a hardware USB-MIDI cable (e.g. Roland UM-ONE) is plugged in
  useEffect(() => {
    if (midiState.hasHardwareDevice && !autoPromotedMidiRef.current) {
      autoPromotedMidiRef.current = true;
      setInputSource('midi');
      setFeedbackHint({
        kind: 'idle',
        message: `Connected to ${midiState.primaryDeviceName ?? 'MIDI Keyboard'} — play the highlighted key(s)`,
      });
    }
  }, [midiState.hasHardwareDevice, midiState.primaryDeviceName]);

  useEffect(() => {
    pitchEngine.setTransposeSemitones(calibration.transposeSemitones);
  }, [calibration.transposeSemitones]);

  // Release hardware microphone stream during Listen mode so iOS & Android switch out of
  // ducked call/earpiece audio and play through the main Media Loudspeaker at 100% volume.
  const isMicPausedForListen =
    inputSource === 'mic' && (practiceMode === 'listen' || isPlayingDemo);
  const shouldRunMic = inputSource === 'mic' && !isMicPausedForListen;

  useEffect(() => {
    pianoSynth.setAudioSessionMode(shouldRunMic);
    if (shouldRunMic) {
      pitchEngine.setMutedIndefinitely(false);
      void startMicListener();
    } else {
      pitchEngine.stop();
      setMicActive(false);
      setLiveFrame(null);
      if (inputSource === 'midi') {
        void connectMidi();
      }
    }
    return () => {
      pitchEngine.stop();
      pianoSynth.setAudioSessionMode(false);
    };
  }, [shouldRunMic, inputSource, startMicListener, connectMidi]);

  useEffect(() => {
    return () => {
      if (matchedPulseTimerRef.current !== null) {
        window.clearTimeout(matchedPulseTimerRef.current);
      }
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
    };
  }, []);

  const handleSelectMicInput = useCallback(() => {
    void pitchEngine.resumeContext();
    if (inputSource !== 'mic') {
      setInputSource('mic');
      if (practiceMode === 'listen' || isPlayingDemo) {
        handleSelectPlayMode('wait');
      }
      return;
    }
    // Already on 'mic': if paused by Listen Mode, resume Note Wait; if errored/inactive, retry inside direct user tap!
    if (practiceMode === 'listen' || isPlayingDemo) {
      handleSelectPlayMode('wait');
      return;
    }
    if (!micActive) {
      void startMicListener();
    }
  }, [
    handleSelectPlayMode,
    inputSource,
    isPlayingDemo,
    micActive,
    practiceMode,
    startMicListener,
  ]);

  // Listen mode playback loop (supports A-B measure looping as well as full-song audition)
  useEffect(() => {
    if (!isPlayingDemo) return;

    let cancelled = false;
    let rafId = 0;
    const effectiveBpm = lesson.tempoBpm * speed;
    const beatsPerSec = effectiveBpm / 60;

    const firstLoopStepIdx = isRangeLoop
      ? Math.max(
          0,
          lesson.steps.findIndex((s) => s.measure >= loopStart)
        )
      : 0;
    const loopStartBeat = lesson.steps[firstLoopStepIdx]?.beat ?? 0;

    let lastLoopStepIdx = lesson.steps.length - 1;
    if (isRangeLoop) {
      for (let i = lesson.steps.length - 1; i >= 0; i--) {
        if (lesson.steps[i].measure <= loopEnd) {
          lastLoopStepIdx = i;
          break;
        }
      }
    }
    const lastStep = lesson.steps[lastLoopStepIdx] ?? lesson.steps[lesson.steps.length - 1];
    const endBeat = lastStep ? lastStep.beat + lastStep.duration : 0;

    const curStep = lesson.steps[activeStepIdxRef.current] ?? lesson.steps[firstLoopStepIdx];
    let originBeat = curStep ? Math.max(loopStartBeat, curStep.beat) : loopStartBeat;
    if (originBeat >= endBeat - 0.05) {
      originBeat = loopStartBeat;
    }
    let originTime = performance.now();
    const playedStepIndices = new Set<number>();

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - originTime) / 1000;
      let beatNow = originBeat + elapsedSec * beatsPerSec;

      if (loopEnabled && endBeat > loopStartBeat && beatNow >= endBeat) {
        originBeat = loopStartBeat;
        originTime = now;
        beatNow = loopStartBeat;
        playedStepIndices.clear();
      }

      currentBeatRef.current = beatNow;
      setCurrentBeat(beatNow);

      for (let i = firstLoopStepIdx; i <= lastLoopStepIdx; i++) {
        const s = lesson.steps[i];
        if (s.beat >= originBeat - 0.01 && s.beat <= beatNow && !playedStepIndices.has(i)) {
          playedStepIndices.add(i);
          activeStepIdxRef.current = i;
          setActiveStepIdx(i);
          const notesToPlay =
            autoPlayOtherHand && handFilter !== 'both' ? s.notes : getTargetNotesForStep(s);
          if (notesToPlay.length > 0) {
            const durSec = Math.max(0.2, (s.duration / beatsPerSec) * 0.92);
            const midis = notesToPlay.map((n) => n.midi);
            if (midiOutActiveRef.current && midiEngine.canSendMidiOut()) {
              midiEngine.playChordOut(midis, durSec, 0.78);
            } else {
              pianoSynth.playChord(midis, durSec, 0.78);
            }
          }
        }
      }

      if (!loopEnabled && beatNow >= endBeat + 0.3) {
        setIsPlayingDemo(false);
        midiEngine.allNotesOff();
        activeStepIdxRef.current = 0;
        currentBeatRef.current = 0;
        setActiveStepIdx(0);
        setCurrentBeat(0);
        if (masteryStage === 1) {
          enterMasteryStage(2);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      midiEngine.allNotesOff();
    };
  }, [
    isPlayingDemo,
    lesson.steps,
    lesson.tempoBpm,
    speed,
    loopEnabled,
    isRangeLoop,
    loopStart,
    loopEnd,
    autoPlayOtherHand,
    handFilter,
    getTargetNotesForStep,
    masteryStage,
    enterMasteryStage,
  ]);

  // Cleanup phrase preview timers on unmount
  useEffect(() => {
    return () => {
      if (yourTurnTimerRef.current !== null) {
        window.clearTimeout(yourTurnTimerRef.current);
      }
      if (autoHearTimerRef.current !== null) {
        window.clearTimeout(autoHearTimerRef.current);
      }
    };
  }, []);

  // "Hear Phrase First" Call-and-Response preview loop (plays only the current phrase aloud, then rewinds to Wait Mode)
  useEffect(() => {
    if (!phrasePreviewWindow) return;

    let cancelled = false;
    let rafId = 0;
    const effectiveBpm = lesson.tempoBpm * speed;
    const beatsPerSec = effectiveBpm / 60;

    const startIdx = Math.max(0, Math.min(lesson.steps.length - 1, phrasePreviewWindow.startStepIdx));
    const endIdx = Math.max(startIdx, Math.min(lesson.steps.length - 1, phrasePreviewWindow.endStepIdx));
    const originBeat = lesson.steps[startIdx]?.beat ?? 0;
    const lastStep = lesson.steps[endIdx];
    const endBeat = lastStep ? lastStep.beat + lastStep.duration : originBeat;

    if (inputSource === 'mic') {
      pitchEngine.setMutedIndefinitely(true);
    }

    const originTime = performance.now();
    const playedStepIndices = new Set<number>();

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - originTime) / 1000;
      const beatNow = originBeat + elapsedSec * beatsPerSec;

      currentBeatRef.current = beatNow;
      setCurrentBeat(beatNow);

      for (let i = startIdx; i <= endIdx; i++) {
        const s = lesson.steps[i];
        if (s.beat >= originBeat - 0.01 && s.beat <= beatNow && !playedStepIndices.has(i)) {
          playedStepIndices.add(i);
          activeStepIdxRef.current = i;
          setActiveStepIdx(i);
          const notesToPlay =
            autoPlayOtherHand && handFilter !== 'both' ? s.notes : getTargetNotesForStep(s);
          if (notesToPlay.length > 0) {
            const durSec = Math.max(0.2, (s.duration / beatsPerSec) * 0.92);
            const midis = notesToPlay.map((n) => n.midi);
            if (midiOutActiveRef.current && midiEngine.canSendMidiOut()) {
              midiEngine.playChordOut(midis, durSec, 0.8);
            } else {
              pianoSynth.playChord(midis, durSec, 0.8);
            }
          }
        }
      }

      if (beatNow >= endBeat + 0.22) {
        midiEngine.allNotesOff();
        const returnIdx = Math.max(0, Math.min(lesson.steps.length - 1, phrasePreviewWindow.returnStepIdx));
        const returnBeat = lesson.steps[returnIdx]?.beat ?? 0;
        activeStepIdxRef.current = returnIdx;
        currentBeatRef.current = returnBeat;
        visualBeatRef.current = returnBeat;
        setActiveStepIdx(returnIdx);
        setCurrentBeat(returnBeat);
        setVisualBeat(returnBeat);
        const expectedReturnMidis = lesson.steps[returnIdx]
          ? getTargetNotesForStep(lesson.steps[returnIdx]).map((n) => n.midi)
          : [];
        pitchEngine.setExpectedMidis(expectedReturnMidis);
        setPhrasePreviewWindow(null);
        setYourTurnPrompt(true);
        if (yourTurnTimerRef.current !== null) {
          window.clearTimeout(yourTurnTimerRef.current);
        }
        yourTurnTimerRef.current = window.setTimeout(() => {
          setYourTurnPrompt(false);
        }, 4200);
        setFeedbackHint({
          kind: 'idle',
          message: `Your turn — play ${phrasePreviewWindow.label} on the keys`,
        });
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      midiEngine.allNotesOff();
      if (inputSource === 'mic') {
        pitchEngine.setMutedIndefinitely(false);
        pitchEngine.muteFor(320);
      }
    };
  }, [
    phrasePreviewWindow,
    lesson.steps,
    lesson.tempoBpm,
    speed,
    autoPlayOtherHand,
    handFilter,
    getTargetNotesForStep,
    inputSource,
  ]);

  // Auto-Hear Phrase (Call-and-Response): whenever Wait Mode enters a new phrase, preview it aloud once
  useEffect(() => {
    if (
      !autoHearPhrase ||
      practiceMode !== 'wait' ||
      isPlayingDemo ||
      isPhrasePreviewing ||
      Boolean(completionSummary) ||
      examMode
    ) {
      return;
    }

    if (
      activeStepIdx === currentPhrase.startStepIdx &&
      lastAutoHeardPhraseStartRef.current !== currentPhrase.startStepIdx
    ) {
      lastAutoHeardPhraseStartRef.current = currentPhrase.startStepIdx;
      const delayMs = activeStepIdx === 0 ? 180 : 320;
      autoHearTimerRef.current = window.setTimeout(() => {
        autoHearTimerRef.current = null;
        setYourTurnPrompt(false);
        setPhrasePreviewWindow({
          startStepIdx: currentPhrase.startStepIdx,
          endStepIdx: currentPhrase.endStepIdx,
          returnStepIdx: currentPhrase.startStepIdx,
          label: currentPhrase.label,
        });
      }, delayMs);
    }

    return () => {
      if (autoHearTimerRef.current !== null) {
        window.clearTimeout(autoHearTimerRef.current);
        autoHearTimerRef.current = null;
      }
    };
  }, [
    autoHearPhrase,
    practiceMode,
    isPlayingDemo,
    isPhrasePreviewing,
    completionSummary,
    examMode,
    activeStepIdx,
    currentPhrase,
  ]);

  const handleToggleShowLyrics = useCallback(() => {
    setShowLyrics((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('keystep_show_lyrics_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleHearPhrase = useCallback(() => {
    if (phrasePreviewWindow) {
      const returnIdx = phrasePreviewWindow.returnStepIdx;
      const returnBeat = lesson.steps[returnIdx]?.beat ?? 0;
      setPhrasePreviewWindow(null);
      midiEngine.allNotesOff();
      activeStepIdxRef.current = returnIdx;
      currentBeatRef.current = returnBeat;
      visualBeatRef.current = returnBeat;
      setActiveStepIdx(returnIdx);
      setCurrentBeat(returnBeat);
      setVisualBeat(returnBeat);
      setFeedbackHint({
        kind: 'idle',
        message: 'Note Wait active — play the highlighted key(s) at your own pace',
      });
      return;
    }

    setIsPlayingDemo(false);
    setYourTurnPrompt(false);
    lastAutoHeardPhraseStartRef.current = currentPhrase.startStepIdx;
    setFeedbackHint({
      kind: 'idle',
      message: `Listening to ${currentPhrase.label}… Wait Mode resumes automatically`,
    });
    setPhrasePreviewWindow({
      startStepIdx: currentPhrase.startStepIdx,
      endStepIdx: currentPhrase.endStepIdx,
      returnStepIdx: currentPhrase.startStepIdx,
      label: currentPhrase.label,
    });
  }, [phrasePreviewWindow, lesson.steps, currentPhrase]);

  const handleToggleAutoHearPhrase = useCallback(() => {
    setAutoHearPhrase((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('keystep_auto_hear_phrase_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (next) {
        lastAutoHeardPhraseStartRef.current = -1;
      } else {
        setPhrasePreviewWindow(null);
      }
      return next;
    });
  }, []);

  const handleJumpToLyricStep = useCallback(
    (idx: number) => {
      const safeIdx = Math.max(0, Math.min(lesson.steps.length - 1, idx));
      const beat = lesson.steps[safeIdx]?.beat ?? 0;
      setPhrasePreviewWindow(null);
      setYourTurnPrompt(false);
      lastAutoHeardPhraseStartRef.current = -1;
      activeStepIdxRef.current = safeIdx;
      currentBeatRef.current = beat;
      visualBeatRef.current = beat;
      setActiveStepIdx(safeIdx);
      setCurrentBeat(beat);
      setVisualBeat(beat);
    },
    [lesson.steps]
  );

  // Practice mode real-time metronome / beat advancement loop
  useEffect(() => {
    if (practiceMode !== 'practice' || !isPlayAlongRunning || isPlayingDemo || completionSummary) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    const effectiveBpm = lesson.tempoBpm * speed;
    const beatsPerSec = effectiveBpm / 60;
    const beatsPerMeasure = lesson.timeSignature[0];

    const playableIndices: number[] = [];
    for (let i = 0; i < lesson.steps.length; i++) {
      const s = lesson.steps[i];
      if (isRangeLoop && (s.measure < loopStart || s.measure > loopEnd)) continue;
      if (getTargetNotesForStep(s).length > 0) {
        playableIndices.push(i);
      }
    }

    const firstLoopIdx = playableIndices[0] ?? 0;
    const lastLoopIdx = playableIndices[playableIndices.length - 1] ?? lesson.steps.length - 1;
    const loopStartBeat = lesson.steps[firstLoopIdx]?.beat ?? 0;
    const lastLoopStep = lesson.steps[lastLoopIdx];
    const loopEndBeat = lastLoopStep ? lastLoopStep.beat + lastLoopStep.duration : 0;

    const lastStep = lesson.steps[lesson.steps.length - 1];
    const endBeat = lastStep ? lastStep.beat + lastStep.duration : 0;

    let originBeat =
      currentBeatRef.current < 0
        ? currentBeatRef.current
        : Math.max(
            isRangeLoop ? loopStartBeat : 0,
            currentBeatRef.current || (lesson.steps[activeStepIdxRef.current]?.beat ?? 0)
          );
    if (loopEnabled && originBeat >= loopEndBeat) {
      originBeat = loopStartBeat;
    }
    let originTime = performance.now();
    let lastMetroBeat = Math.floor(originBeat) - 1;
    const autoPlayedOtherSteps = new Set<number>();

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - originTime) / 1000;
      let beatNow = originBeat + elapsedSec * beatsPerSec;

      if (loopEnabled && loopEndBeat > loopStartBeat && beatNow >= loopEndBeat) {
        if (isFullLoop) {
          for (const idx of playableIndices) {
            const s = lesson.steps[idx];
            if (!completedStepIdsRef.current.has(s.id)) {
              hadErrorOnStepRef.current.add(s.id);
              trickyMeasuresRef.current.add(s.measure);
            }
          }
          recordLoopedFullPass();
        }
        originBeat = loopStartBeat;
        originTime = now;
        beatNow = loopStartBeat;
        lastMetroBeat = Math.floor(loopStartBeat) - 1;
        autoPlayedOtherSteps.clear();
        completedStepIdsRef.current = new Set();
        setCompletedStepIds(new Set());
        activeStepIdxRef.current = firstLoopIdx;
        setActiveStepIdx(firstLoopIdx);
      }

      currentBeatRef.current = beatNow;
      setCurrentBeat(beatNow);

      // Auto-Play Other Hand in Play-Along mode (plays opposite hand right on the beat via MIDI OUT or synth)
      if (autoPlayOtherHandRef.current && handFilterRef.current !== 'both' && beatNow >= 0) {
        for (let i = 0; i < lesson.steps.length; i++) {
          const s = lesson.steps[i];
          if (isRangeLoop && (s.measure < loopStart || s.measure > loopEnd)) continue;
          if (s.beat >= originBeat - 0.01 && s.beat <= beatNow && !autoPlayedOtherSteps.has(i)) {
            autoPlayedOtherSteps.add(i);
            playOtherHandStepNotes(s, effectiveBpm);
          }
        }
      }

      // Backing Band Groove / Metronome pulse with non-deafening percussive guard (piano keys still lock right on the beat!)
      const wholeBeat = Math.floor(beatNow);
      if (backingStyle !== 'off' && wholeBeat > lastMetroBeat) {
        lastMetroBeat = wholeBeat;
        pitchEngine.notifyBackingPulse(75);
        const beatDurMs = (60 / Math.max(30, effectiveBpm)) * 1000;
        const activeStepNow = lesson.steps[activeStepIdxRef.current];
        const leftMidis = activeStepNow
          ? activeStepNow.notes.filter((n) => n.hand === 'left').map((n) => n.midi)
          : undefined;
        const chordArr = leftMidis && leftMidis.length > 0 ? leftMidis : undefined;
        if (midiOutActiveRef.current && midiEngine.canSendMidiOut()) {
          midiEngine.sendBackingBeatOut(
            backingStyle,
            wholeBeat,
            beatsPerMeasure,
            beatDurMs,
            chordArr
          );
        } else {
          pianoSynth.playBackingBeat(
            backingStyle,
            wholeBeat,
            beatsPerMeasure,
            beatDurMs,
            chordArr
          );
        }
      }

      // Flag any playable steps that scrolled completely past the hit window without being played
      let prevErrSize = hadErrorOnStepRef.current.size;
      for (const idx of playableIndices) {
        const s = lesson.steps[idx];
        if (
          beatNow > s.beat + s.duration + 0.25 &&
          !completedStepIdsRef.current.has(s.id) &&
          !hadErrorOnStepRef.current.has(s.id)
        ) {
          hadErrorOnStepRef.current.add(s.id);
          trickyMeasuresRef.current.add(s.measure);
        }
      }
      if (hadErrorOnStepRef.current.size !== prevErrSize) {
        prevErrSize = hadErrorOnStepRef.current.size;
        setMistakeCount(prevErrSize);
      }

      // Sync active step index smoothly with beatNow (advancing early only within anticipation window once current step is hit)
      if (playableIndices.length > 0) {
        let currentK = 0;
        for (let k = playableIndices.length - 1; k >= 0; k--) {
          if (beatNow >= lesson.steps[playableIndices[k]].beat) {
            currentK = k;
            break;
          }
        }

        let targetIdx = playableIndices[currentK];
        const curPlayableStep = lesson.steps[targetIdx];
        if (
          curPlayableStep &&
          completedStepIdsRef.current.has(curPlayableStep.id) &&
          currentK + 1 < playableIndices.length
        ) {
          const nxtIdx = playableIndices[currentK + 1];
          const nxtStep = lesson.steps[nxtIdx];
          if (nxtStep && beatNow >= nxtStep.beat - PLAY_ALONG_EARLY_WINDOW_BEATS) {
            targetIdx = nxtIdx;
          }
        }

        if (targetIdx !== activeStepIdxRef.current) {
          activeStepIdxRef.current = targetIdx;
          setActiveStepIdx(targetIdx);
        }
      }

      if (!loopEnabled && beatNow >= endBeat + 0.25) {
        for (const idx of playableIndices) {
          const s = lesson.steps[idx];
          if (!completedStepIdsRef.current.has(s.id)) {
            hadErrorOnStepRef.current.add(s.id);
            trickyMeasuresRef.current.add(s.measure);
          }
        }
        setMistakeCount(hadErrorOnStepRef.current.size);
        finalizeLessonCompletion();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [
    practiceMode,
    isPlayAlongRunning,
    isPlayingDemo,
    completionSummary,
    lesson.steps,
    lesson.tempoBpm,
    lesson.timeSignature,
    speed,
    backingStyle,
    loopEnabled,
    isFullLoop,
    isRangeLoop,
    loopStart,
    loopEnd,
    getTargetNotesForStep,
    playOtherHandStepNotes,
    finalizeLessonCompletion,
    recordLoopedFullPass,
  ]);

  // Touch / Mouse virtual Casio key press handler (sustains realistically while held on Harmonium & Grand Piano)
  const handleVirtualKeyPress = useCallback(
    (midi: number) => {
      if (heldTouchMidisRef.current.has(midi)) return;
      heldTouchMidisRef.current.add(midi);

      // Mute mic briefly if mic happens to be active so virtual preview decay never self-triggers
      if (inputSource === 'mic') {
        pitchEngine.muteFor(950);
      }
      pianoSynth.startNote(midi, 0.85);
      recorderRef.current?.logNote(midi, 0.85);
      setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
      if (inputSource === 'touch') {
        const { activeStep: curStep, targetMidis: expected } = stateRef.current;
        if (curStep && curStep.duration >= 1.5 && expected.includes(midi)) {
          const effectiveBpm = Math.max(30, lesson.tempoBpm * speedRef.current);
          const targetMs = (curStep.duration / (effectiveBpm / 60)) * 1000;
          const holdMeta = {
            startedAtMs: performance.now(),
            targetMs,
            beats: curStep.duration,
          };
          touchHeldStepInfoRef.current.set(midi, holdMeta);
          setActiveHold({ midi, ...holdMeta });
        }
        evaluatePlayedPitch(midi, true, true);
      }
    },
    [inputSource, evaluatePlayedPitch, lesson.tempoBpm]
  );

  const handleVirtualKeyRelease = useCallback(
    (midi: number) => {
      heldTouchMidisRef.current.delete(midi);
      pianoSynth.stopNote(midi);
      setPressedMidis((prev) => prev.filter((m) => m !== midi));

      const heldInfo = touchHeldStepInfoRef.current.get(midi);
      if (heldInfo) {
        touchHeldStepInfoRef.current.delete(midi);
        setActiveHold((prev) => (prev && prev.midi === midi ? null : prev));
        const heldMs = performance.now() - heldInfo.startedAtMs;
        const ratio = heldMs / Math.max(120, heldInfo.targetMs);
        const unit = isIndianMode ? 'matra' : 'beat';
        const units = isIndianMode ? 'matras' : 'beats';
        if (ratio < 0.55) {
          holdStatsRef.current.early += 1;
          const heldUnits = (heldMs / (heldInfo.targetMs / heldInfo.beats)).toFixed(1);
          showTimedHoldFeedback(
            'short',
            `Released early (${heldUnits} / ${heldInfo.beats} ${units})`
          );
        } else if (ratio >= 0.8) {
          holdStatsRef.current.good += 1;
          showTimedHoldFeedback('good', `Full ${heldInfo.beats}-${unit} hold!`);
        }
      }

      // If waiting for the final sustained note to finish, finalize once all final touch/keyboard keys are lifted
      const pendingFinal = pendingFinalHoldRef.current;
      if (pendingFinal && pendingFinal.targetMidis.includes(midi)) {
        const stillHoldingTarget = pendingFinal.targetMidis.some((m) =>
          heldTouchMidisRef.current.has(m)
        );
        if (!stillHoldingTarget) {
          clearPendingFinalHold();
          setActiveHold(null);
          finalizeLessonCompletion();
        }
      }
    },
    [clearPendingFinalHold, finalizeLessonCompletion, isIndianMode, showTimedHoldFeedback]
  );

  useEffect(() => {
    return () => {
      pianoSynth.stopAllNotes();
    };
  }, []);

  // Computer keyboard shortcuts for desktop practice
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const midi = KEYBOARD_MAP[e.key.toLowerCase()];
      if (midi !== undefined) {
        handleVirtualKeyPress(midi);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const midi = KEYBOARD_MAP[e.key.toLowerCase()];
      if (midi !== undefined) {
        handleVirtualKeyRelease(midi);
      }
    };
    const onWindowBlur = () => {
      if (heldTouchMidisRef.current.size > 0) {
        heldTouchMidisRef.current.clear();
        pianoSynth.stopAllNotes();
        setPressedMidis([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [handleVirtualKeyPress, handleVirtualKeyRelease]);

  const handleRestart = useCallback(
    (forceFromStart = false) => {
      // Preserve elapsed practice time before resetting the attempt clock
      if (!loggedCompletionRef.current && onLogPracticeTime) {
        const elapsedMinutes = (Date.now() - sessionStartRef.current) / 60000;
        if (elapsedMinutes >= 0.15) {
          onLogPracticeTime(elapsedMinutes);
        }
      }
      // Preserve Full-Lesson Loop across Restart so users stay in continuous loop mode; only clear A-B range on explicit forceFromStart
      if (forceFromStart && isRangeLoop) {
        setLoopMode('off');
      }
      if (isFullLoop) {
        loopPassCountRef.current = 1;
        setLoopPassCount(1);
      }
      const startIdx = !forceFromStart && isRangeLoop ? findNextStepIndex(0) : 0;
      const safeIdx = typeof startIdx === 'number' ? startIdx : 0;
      const modeNow = practiceModeRef.current;
      const rawBeat = lesson.steps[safeIdx]?.beat ?? 0;
      const startBeat = modeNow === 'practice' && safeIdx === 0 ? -2 : rawBeat;
      activeStepIdxRef.current = safeIdx;
      currentBeatRef.current = startBeat;
      visualBeatRef.current = startBeat;
      completedStepIdsRef.current = new Set();
      setActiveStepIdx(safeIdx);
      setCurrentBeat(startBeat);
      setVisualBeat(startBeat);
      setCompletedStepIds(new Set());
      setMatchedChordMidis([]);
      setErrorStepId(null);
      setCompletionSummary(null);
      hadErrorOnStepRef.current = new Set();
      trickyMeasuresRef.current = new Set();
      setMistakeCount(0);
      recentMismatchDeltasRef.current = [];
      setSuspectedTransposeDelta(null);
      consumedMicMidisRef.current.clear();
      lastConsumedOnsetIdRef.current = -1;
      chordConfirmFramesRef.current = 0;
      touchChordBufferRef.current.clear();
      midiStepFreshOnsRef.current.clear();
      prevMatchedMidiSetRef.current.clear();
      midiHeldStepInfoRef.current.clear();
      touchHeldStepInfoRef.current.clear();
      setActiveHold(null);
      setHoldFillPct(0);
      setHoldFeedback(null);
      holdStatsRef.current = { good: 0, early: 0 };
      clearPendingFinalHold();
      stopRecitation();
      midiHandVelocitiesRef.current = { rh: [], lh: [] };
      clearAutoOtherHandTimers();
      midiEngine.allNotesOff();
      setCompletionSummary(null);
      setHitBursts([]);
      setLastHitPulse(null);
      hitStreakRef.current = 0;
      setHitStreak(0);
      setJustMatchedPulse(false);
      setMilestoneToast(null);
      sessionStartRef.current = Date.now();
      loggedCompletionRef.current = false;
      setIsPlayingDemo(modeNow === 'listen');
      setIsPlayAlongRunning(modeNow === 'practice');
      setFeedbackHint({
        kind: 'idle',
        message:
          modeNow === 'listen'
            ? 'Listening from the beginning…'
            : modeNow === 'practice'
              ? 'Practice tempo restarted — 2-beat lead-in!'
              : isFullLoop
                ? 'Loop active (Pass 1) — play the highlighted key(s) from the beginning'
                : 'Fresh start — play the highlighted key(s) from the beginning',
      });
    },
    [
      clearAutoOtherHandTimers,
      clearPendingFinalHold,
      findNextStepIndex,
      isFullLoop,
      isRangeLoop,
      lesson.steps,
      onLogPracticeTime,
    ]
  );

  handleRestartRef.current = handleRestart;

  // Voice Recitation & Count-Aloud Coach synced to active step
  useEffect(() => {
    if (recitationMode === 'off' || completionSummary || !activeStep) return;
    const primary = getTargetNotesForStep(activeStep)[0]?.midi;
    const phrase = formatRecitationPhrase(
      recitationMode,
      isIndianMode,
      activeStep.beat,
      lesson.timeSignature[0],
      primary,
      saPitchClass
    );
    if (phrase) {
      speakRecitationCue(
        phrase,
        Math.min(1.45, Math.max(0.95, (lesson.tempoBpm * speed) / 72))
      );
    }
  }, [
    activeStep,
    activeStepIdx,
    completionSummary,
    getTargetNotesForStep,
    isIndianMode,
    lesson.tempoBpm,
    lesson.timeSignature,
    recitationMode,
    saPitchClass,
    speed,
  ]);

  // Desktop quick restart shortcut (press R)
  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key.toLowerCase() === 'r') {
        handleRestart(true);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [handleRestart]);

  const handleExitStudio = () => {
    if (!loggedCompletionRef.current && onLogPracticeTime) {
      const elapsedMinutes = (Date.now() - sessionStartRef.current) / 60000;
      if (elapsedMinutes >= 0.15) {
        onLogPracticeTime(elapsedMinutes);
      }
    }
    onExit();
  };

  const handleLoopTrickyMeasures = (measures: number[]) => {
    if (measures.length === 0) return;
    const minM = Math.min(...measures);
    const maxM = Math.max(...measures);
    setLoopStart(minM);
    setLoopEnd(maxM);
    setLoopMode('range');
    setCompletionSummary(null);
    const firstIdx = lesson.steps.findIndex((s) => s.measure >= minM);
    const safeIdx = firstIdx >= 0 ? firstIdx : 0;
    const startBeat = lesson.steps[safeIdx]?.beat ?? 0;
    activeStepIdxRef.current = safeIdx;
    currentBeatRef.current = startBeat;
    completedStepIdsRef.current = new Set();
    setActiveStepIdx(safeIdx);
    setCurrentBeat(startBeat);
    setCompletedStepIds(new Set());
    hadErrorOnStepRef.current = new Set();
    trickyMeasuresRef.current = new Set();
    setMistakeCount(0);
    consumedMicMidisRef.current.clear();
    lastConsumedOnsetIdRef.current = -1;
    chordConfirmFramesRef.current = 0;
    midiStepFreshOnsRef.current.clear();
    prevMatchedMidiSetRef.current.clear();
    loggedCompletionRef.current = false;
  };

  const buildPassageSummary = useCallback(
    (targetMeasures: number[]): string => {
      const mSet = new Set(targetMeasures);
      const relevant = lesson.steps
        .filter((s) => mSet.has(s.measure))
        .slice(0, 12);
      const slice =
        relevant.length > 0
          ? relevant
          : lesson.steps.slice(Math.max(0, activeStepIdx), Math.max(0, activeStepIdx) + 8);
      if (slice.length === 0) return 'Current passage';
      return slice
        .map((step) => {
          const notesStr = step.notes
            .map((n) => {
              const label = formatNoteLabel(
                n.midi,
                isIndianMode ? 'sargam' : 'western',
                isIndianMode && (saPitchClass === 10 || saPitchClass === 3 || saPitchClass === 8),
                !isIndianMode,
                saPitchClass
              );
              const handTag = n.hand === 'left' ? 'LH' : 'RH';
              return `${handTag}:${label}(F${n.finger})`;
            })
            .join('+');
          return `Bar${step.measure}[${notesStr}]`;
        })
        .join(' → ');
    },
    [lesson.steps, activeStepIdx, isIndianMode, saPitchClass]
  );

  const handleLaunchAdaptiveRescue = useCallback(
    async (explicitMeasures?: number[]) => {
      if (isGeneratingRescue) return;
      const currentMeasureNum = activeStep?.measure ?? 1;
      const recordedTricky = Array.from(trickyMeasuresRef.current).sort((a, b) => a - b);
      const targetMeasures =
        explicitMeasures && explicitMeasures.length > 0
          ? explicitMeasures.slice(0, 4)
          : recordedTricky.length > 0
            ? recordedTricky.slice(0, 4)
            : [currentMeasureNum];

      setIsGeneratingRescue(true);
      setRescueError(null);
      try {
        const res = await requestAdaptiveMicroDrill({
          lessonTitle: lesson.title,
          learningStyle: isIndianMode ? 'indian' : 'western',
          handFilter,
          difficulty: selectedDifficulty,
          saPitchClass,
          tempoBpm: lesson.tempoBpm,
          trickyMeasures: targetMeasures,
          snippetSummary: buildPassageSummary(targetMeasures),
          thaat: lesson.indianMeta?.thaat,
        });
        setShowLiveCoach(false);
        setCompletionSummary(null);
        if (onLaunchRescueDrill) {
          onLaunchRescueDrill(res.lesson, baseLesson, targetMeasures, res.focusReason);
        } else {
          onSelectLesson(res.lesson);
        }
      } catch (err) {
        setRescueError(
          err instanceof Error ? err.message : 'Unable to create rescue micro-drill right now.'
        );
      } finally {
        setIsGeneratingRescue(false);
      }
    },
    [
      isGeneratingRescue,
      activeStep,
      lesson.title,
      lesson.tempoBpm,
      lesson.indianMeta?.thaat,
      isIndianMode,
      handFilter,
      selectedDifficulty,
      saPitchClass,
      buildPassageSummary,
      onLaunchRescueDrill,
      baseLesson,
      onSelectLesson,
    ]
  );

  const handleStudioCoachAction = useCallback(
    (action: StudioChatActionType) => {
      const bar = activeStep?.measure ?? 1;
      if (action === 'slow-down') {
        setSpeed(0.75);
        setShowLiveCoach(false);
        return;
      }
      if (action === 'loop-current-bar') {
        handleLoopTrickyMeasures([bar]);
        setShowLiveCoach(false);
        return;
      }
      if (action === 'hands-separate' && isTwoHandLesson) {
        enterMasteryStage(2);
        setShowLiveCoach(false);
        return;
      }
      if (action === 'micro-drill') {
        void handleLaunchAdaptiveRescue([bar]);
      }
    },
    [activeStep, isTwoHandLesson, handleLaunchAdaptiveRescue]
  );

  const combinedPressedMidis = useMemo(() => {
    const merged = new Set<number>(pressedMidis);
    if (inputSource === 'midi') {
      midiState.heldMidis.forEach((m) => merged.add(m));
    }
    if (isPlayingDemo) {
      targetMidis.forEach((m) => merged.add(m));
    }
    return Array.from(merged);
  }, [inputSource, isPlayingDemo, midiState.heldMidis, pressedMidis, targetMidis]);

  const nextLesson = useMemo(() => {
    if (baseLesson.trinitySetup) {
      const sameGrade = ALL_TRINITY_LESSONS.filter(
        (l) =>
          l.trinitySetup?.grade === baseLesson.trinitySetup?.grade &&
          l.trinitySetup?.category === baseLesson.trinitySetup?.category
      );
      const curIdx = sameGrade.findIndex((l) => l.id === canonicalLessonId);
      return curIdx >= 0 && curIdx + 1 < sameGrade.length ? sameGrade[curIdx + 1] : null;
    }
    if (isIndianMode) {
      return getNextIndianLesson(canonicalLessonId);
    }
    return getNextLesson(canonicalLessonId, difficultyFilter);
  }, [baseLesson.trinitySetup, canonicalLessonId, difficultyFilter, isIndianMode]);
  const nextDifficultyTier =
    !lesson.isDrill && !baseLesson.trinitySetup ? getNextDifficultyTier(selectedDifficulty) : null;
  const progressPct = Math.round((completedStepIds.size / Math.max(1, lesson.steps.length)) * 100);
  const micLevelPct = Math.min(100, Math.round(((liveFrame?.rms ?? 0) / 0.1) * 100));

  return (
    <div
      onPointerDownCapture={() => {
        if (shouldRunMic) {
          void pitchEngine.resumeContext();
        }
      }}
      className="min-h-screen landscape-phone:h-[100dvh] landscape-phone:min-h-0 landscape-phone:overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      {/* Compact Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-safe shrink-0">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 py-2 landscape-phone:py-1 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleExitStudio}
              aria-label="Back to curriculum"
              className="flex h-11 w-11 landscape-phone:h-8 landscape-phone:w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5 landscape-phone:h-4 landscape-phone:w-4" />
            </button>
            <div className="min-w-0 landscape-phone:hidden">
              <h1 className="text-sm sm:text-base font-bold truncate text-slate-900 dark:text-white">
                {lesson.title}
              </h1>
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                <span
                  className={
                    selectedDifficulty === 'Easy'
                      ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                      : selectedDifficulty === 'Medium'
                        ? 'font-semibold text-amber-600 dark:text-amber-400'
                        : 'font-semibold text-rose-600 dark:text-rose-400'
                  }
                >
                  {selectedDifficulty}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {Math.min(activeStepIdx + 1, lesson.steps.length)}/{lesson.steps.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>M{activeStep?.measure ?? 1}</span>
                <span aria-hidden="true">·</span>
                <span>{Math.round(lesson.tempoBpm * speed)} BPM</span>
                {!lesson.isDrill && !variant.isNativeTier && (
                  <>
                    <span className="hidden lg:inline" aria-hidden="true">
                      ·
                    </span>
                    <span className="hidden lg:inline font-sans text-slate-500 dark:text-slate-400">
                      {variant.summaryLabel}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Mobile Landscape Inline Target & Live Pitch Strip (non-clipping shrink-0 next to Back arrow) */}
            <div className="hidden landscape-phone:flex items-center gap-2 shrink-0 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px]">
              <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                {targetNotes.length > 0
                  ? targetNotes
                      .slice(0, 2)
                      .map(
                        (n) =>
                          `${formatNoteLabel(n.midi, noteLabelMode, n.preferFlat, true, saPitchClass)}·F${n.finger}`
                      )
                      .join('+') + (targetNotes.length > 2 ? `+${targetNotes.length - 2}` : '')
                  : 'Rest'}
              </span>
              <span className="text-slate-400" aria-hidden="true">|</span>
              <span
                className={`font-mono tabular-nums whitespace-nowrap flex items-center gap-1 ${
                  feedbackHint.kind === 'matched'
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : feedbackHint.kind === 'low' || feedbackHint.kind === 'high'
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {feedbackHint.kind === 'low' && <ArrowUp className="h-3 w-3" />}
                {feedbackHint.kind === 'high' && <ArrowDown className="h-3 w-3" />}
                {feedbackHint.kind === 'matched' && <CheckCircle2 className="h-3 w-3" />}
                {isPlayingDemo || practiceMode === 'listen'
                  ? 'Playing'
                  : inputSource === 'midi'
                    ? midiState.lastNoteOn
                      ? midiToNoteName(midiState.lastNoteOn.midi)
                      : midiState.hasHardwareDevice
                        ? 'MIDI'
                        : 'No MIDI'
                    : inputSource === 'mic'
                      ? liveFrame?.active && liveFrame.noteName
                        ? liveFrame.noteName
                        : 'Mic'
                      : 'Touch'}
              </span>
            </div>
          </div>

          {/* Primary Guide Mode & Input Toggles */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Perfect Piano Guide Mode: Sheet Music | Waterfall | Fallen Note */}
            <div
              className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 landscape-phone:p-0.5"
              role="group"
              aria-label="Guide mode"
            >
              {GUIDE_MODE_OPTIONS.map((opt) => {
                const label = isIndianMode && opt.id === 'sheet' ? 'Sargam' : opt.label;
                const shortLabel = isIndianMode && opt.id === 'sheet' ? 'Sargam' : opt.shortLabel;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectGuideMode(opt.id)}
                    className={`min-h-[36px] landscape-phone:min-h-[32px] px-2 sm:px-2.5 landscape-phone:px-2 rounded-lg text-xs landscape-phone:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      visualMode === opt.id
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="hidden md:inline landscape-phone:hidden">{label}</span>
                    <span className="md:hidden landscape-phone:inline">{shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Listen & 1-Tap Restart buttons visible directly in landscape-phone */}
            <button
              type="button"
              onClick={() => {
                if (practiceMode === 'listen') {
                  setIsPlayingDemo((p) => !p);
                } else {
                  handleSelectPlayMode('listen');
                }
              }}
              aria-label={isPlayingDemo ? 'Pause Listen mode' : 'Start Listen mode'}
              className={`hidden landscape-phone:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border px-2 text-xs font-semibold cursor-pointer ${
                isPlayingDemo
                  ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {isPlayingDemo ? <Pause className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleRestart(true)}
              aria-label="Restart lesson from start"
              title="Restart from start (clears mistakes)"
              className={`hidden landscape-phone:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border px-2 text-xs font-semibold cursor-pointer ${
                mistakeCount > 0
                  ? 'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            {/* 3-Way Input Source Switcher: MIDI | Mic | Touch */}
            <div
              className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 landscape-phone:p-0.5"
              role="group"
              aria-label="Keyboard input source"
            >
              <button
                type="button"
                onClick={() => setInputSource('midi')}
                title={
                  midiState.hasHardwareDevice
                    ? `MIDI Connected: ${midiState.primaryDeviceName}`
                    : 'Use USB-MIDI cable (e.g. Roland UM-ONE mk2)'
                }
                className={`inline-flex min-h-[36px] landscape-phone:min-h-[32px] items-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs landscape-phone:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  inputSource === 'midi'
                    ? midiState.hasHardwareDevice
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Cable className="h-3.5 w-3.5" />
                <span>MIDI</span>
              </button>

              <button
                type="button"
                onClick={handleSelectMicInput}
                title={
                  isMicPausedForListen
                    ? 'Mic paused during Listen Mode so mobile speaker plays full volume — tap to return to Note Wait'
                    : micError
                      ? `${micError} (Tap to retry)`
                      : 'Listen to Casio CTK-551 speakers via microphone'
                }
                className={`inline-flex min-h-[36px] landscape-phone:min-h-[32px] items-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs landscape-phone:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  inputSource === 'mic'
                    ? isMicPausedForListen
                      ? 'bg-sky-600 text-white shadow-sm'
                      : micActive
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : micError
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {inputSource === 'mic' && !isMicPausedForListen && !micActive && micError ? (
                  <MicOff className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline landscape-phone:hidden">
                  {isMicPausedForListen ? 'Mic (Paused)' : 'Mic'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setInputSource('touch')}
                title="Tap on-screen keys or computer keyboard A-K"
                className={`inline-flex min-h-[36px] landscape-phone:min-h-[32px] items-center gap-1 px-2 sm:px-2.5 rounded-lg text-xs landscape-phone:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  inputSource === 'touch'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Piano className="h-3.5 w-3.5 text-sky-500" />
                <span className="hidden sm:inline landscape-phone:hidden">Touch</span>
              </button>
            </div>

            {/* 1-Tap Immersive Fullscreen button in mobile landscape */}
            {showFullscreenControl && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Hide address bar & bottom buttons'}
                className={`hidden landscape-phone:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border px-2 text-xs font-semibold cursor-pointer ${
                  isFullscreen
                    ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              </button>
            )}

            {/* Mobile Landscape Ask Coach Trigger */}
            <button
              type="button"
              onClick={() => setShowLiveCoach((v) => !v)}
              aria-label="Open live practice coach"
              title="Ask live practice coach"
              className={`hidden landscape-phone:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border px-2 text-xs font-semibold cursor-pointer ${
                showLiveCoach
                  ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <MessageCircle className="h-4 w-4 text-sky-500" />
            </button>

            {/* Mobile Landscape Controls Drawer Trigger */}
            <button
              type="button"
              onClick={() => setShowLandscapeControls(true)}
              aria-label="Open practice controls"
              className="hidden landscape-phone:inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-sky-500" />
              <span>Controls</span>
            </button>
          </div>
        </div>

        {/* Thin Lesson Progress Line */}
        <div className="h-1 landscape-phone:h-0.5 w-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-sky-500 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Mobile Portrait Compact 1-Row Quick Bar (keeps 100% of secondary controls in the slide-over Controls drawer) */}
      <div className="md:hidden landscape-phone:hidden border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/70">
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              className="flex items-center rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5"
              role="group"
              aria-label="Play mode"
            >
              {PLAY_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPlayMode(opt.id)}
                  className={`min-h-[36px] px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    practiceMode === opt.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.id === 'wait' ? 'Wait' : opt.label}
                </button>
              ))}
            </div>

            {practiceMode === 'listen' && (
              <button
                type="button"
                onClick={() => setIsPlayingDemo((p) => !p)}
                aria-label={isPlayingDemo ? 'Pause Listen mode' : 'Play Listen mode'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 shrink-0 cursor-pointer"
              >
                {isPlayingDemo ? <Pause className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            )}

            {practiceMode === 'practice' && (
              <button
                type="button"
                onClick={() => {
                  if (!isPlayAlongRunning && activeStepIdxRef.current === 0 && currentBeatRef.current <= 0.05) {
                    currentBeatRef.current = -2;
                    visualBeatRef.current = -2;
                    setCurrentBeat(-2);
                    setVisualBeat(-2);
                  }
                  setIsPlayAlongRunning((r) => !r);
                }}
                aria-label={isPlayAlongRunning ? 'Pause practice' : 'Start practice'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shrink-0 cursor-pointer"
              >
                {isPlayAlongRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleRestart(true)}
              aria-label="Restart lesson"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer ${
                mistakeCount > 0
                  ? 'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowLiveCoach((v) => !v)}
              aria-label="Ask live coach"
              className={`inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold cursor-pointer ${
                showLiveCoach
                  ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5 text-sky-500" />
              <span>Coach</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLandscapeControls(true)}
              aria-label="Open all practice controls"
              className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-sky-500" />
              <span>Controls</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Secondary Practice Controls Toolbar (collapsed into slide-over drawer on mobile portrait & landscape) */}
      <div className="hidden md:block landscape-phone:hidden border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          {/* Left: Perfect Piano Difficulty + Play Mode (Note Wait | Listen | Practice) */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Perfect Piano Difficulty Switcher: Easy | Medium | Hard */}
            {!lesson.isDrill && (
              <div
                className="flex items-center rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5"
                role="group"
                aria-label="Difficulty arrangement"
              >
                {LESSON_DIFFICULTIES.map((tier) => {
                  const active = selectedDifficulty === tier;
                  const activeClass =
                    tier === 'Easy'
                      ? 'bg-emerald-600 text-white'
                      : tier === 'Medium'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-rose-600 text-white';
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setSelectedDifficulty(tier)}
                      title={`Switch song arrangement to ${tier}`}
                      className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? activeClass
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tier}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Perfect Piano Play Mode: Note Wait | Listen | Practice */}
            <div
              className="flex items-center rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5"
              role="group"
              aria-label="Play mode"
            >
              {PLAY_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPlayMode(opt.id)}
                  className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    practiceMode === opt.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {practiceMode === 'listen' && (
              <button
                type="button"
                onClick={() => setIsPlayingDemo((p) => !p)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isPlayingDemo
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {isPlayingDemo ? <Pause className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {isPlayingDemo ? 'Pause' : 'Play'}
              </button>
            )}

            {practiceMode === 'practice' && (
              <button
                type="button"
                onClick={() => {
                  if (!isPlayAlongRunning && activeStepIdxRef.current === 0 && currentBeatRef.current <= 0.05) {
                    currentBeatRef.current = -2;
                    visualBeatRef.current = -2;
                    setCurrentBeat(-2);
                    setVisualBeat(-2);
                  }
                  setIsPlayAlongRunning((r) => !r);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
              >
                {isPlayAlongRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlayAlongRunning ? 'Pause' : 'Start'}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleRestart(true)}
              aria-label="Restart lesson from start"
              title="Restart from start with clean accuracy (Shortcut: R)"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mistakeCount > 0
                  ? 'border-amber-500/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restart</span>
            </button>

            {/* Compact Record & Play Back My Performance Control */}
            <button
              type="button"
              onClick={() => void handleToggleRecording()}
              title={isRecording ? 'Stop recording performance' : 'Record your performance to play back'}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isRecording
                  ? 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isRecording ? (
                <Square className="h-3 w-3 fill-current animate-pulse" />
              ) : (
                <Circle className="h-3 w-3 fill-rose-500 text-rose-500" />
              )}
              <span>{isRecording ? 'Stop Rec' : 'Rec'}</span>
            </button>

            {recordedTake && !isRecording && (
              <div className="inline-flex items-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 overflow-hidden">
                <button
                  type="button"
                  onClick={handleTogglePlayTake}
                  className="inline-flex min-h-[36px] items-center gap-1.5 px-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 whitespace-nowrap cursor-pointer"
                >
                  {isPlayingTake ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Play className="h-3 w-3 fill-current" />
                  )}
                  <span>{isPlayingTake ? 'Stop Take' : 'Play Take'}</span>
                </button>
                {(recordedTake.audioUrl || recordedTake.noteEvents.length > 0) && (
                  <button
                    type="button"
                    onClick={handleDownloadTake}
                    aria-label={
                      recordedTake.mode === 'audio'
                        ? 'Download audio recording'
                        : 'Download Standard MIDI (.mid) file'
                    }
                    title={
                      recordedTake.mode === 'audio'
                        ? 'Download audio recording (.webm)'
                        : 'Download Standard MIDI file (.mid)'
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 px-2 border-l border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {recordedTake.mode === 'notes' && (
                      <span className="font-mono text-[10px] font-semibold">.mid</span>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Live Interactive Mid-Practice Coach Drawer Trigger */}
            <button
              type="button"
              onClick={() => setShowLiveCoach((v) => !v)}
              title="Ask your AI practice coach about the current bar, fingering, or rhythm"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showLiveCoach
                  ? isIndianMode
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-sky-500'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5 text-sky-500" />
              <span>Ask Coach</span>
            </button>
          </div>

          {/* Right: Hand Filter, Tempo, Loop, View Options */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Hand Selector */}
            <div className="flex items-center rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5 text-xs">
              <HandIcon className="h-3.5 w-3.5 mx-1.5 text-slate-400 hidden sm:block" />
              {(['right', 'left', 'both'] as HandFilter[]).map((h) => {
                const hasNotes =
                  h === 'both' || lesson.steps.some((s) => s.notes.some((n) => n.hand === h));
                return (
                  <button
                    key={h}
                    type="button"
                    disabled={!hasNotes}
                    onClick={() => {
                      clearAutoOtherHandTimers();
                      setHandFilter(h);
                      setActiveStepIdx(0);
                      setCurrentBeat(0);
                    }}
                    className={`min-h-[32px] px-2 rounded-md font-medium capitalize transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                      handFilter === h
                        ? h === 'right'
                          ? 'bg-sky-600 text-white'
                          : h === 'left'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {h === 'both' ? 'Both' : h === 'right' ? 'RH' : 'LH'}
                  </button>
                );
              })}
            </div>

            {/* Auto-Play Other Hand (Duet Accompaniment) — shown only when isolating one hand on a two-hand piece */}
            {lessonHasLeft && lessonHasRight && handFilter !== 'both' && (
              <button
                type="button"
                onClick={() => toggleAutoPlayOtherHand(!autoPlayOtherHand)}
                aria-pressed={autoPlayOtherHand}
                title={
                  handFilter === 'left'
                    ? 'Automatically play the Right Hand melody through your Casio or synth while you practice Left Hand'
                    : 'Automatically play the Left Hand accompaniment through your Casio or synth while you practice Right Hand'
                }
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoPlayOtherHand
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                {handFilter === 'left' ? 'Auto RH' : 'Auto LH'}
              </button>
            )}

            {/* Tempo Speed */}
            <div className="flex items-center rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5 font-mono text-xs tabular-nums">
              {([0.5, 0.75, 1] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`min-h-[32px] px-2 rounded-md font-medium transition-colors cursor-pointer ${
                    speed === s
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {Math.round(s * 100)}%
                </button>
              ))}
            </div>

            {/* Unified Loop Control: 1-tap Full Lesson Loop + optional A-B Measures */}
            <div className="flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2 py-0.5">
              <button
                type="button"
                onClick={() => {
                  if (loopMode === 'off') {
                    loopPassCountRef.current = 1;
                    setLoopPassCount(1);
                    setLoopMode('full');
                  } else {
                    setLoopMode('off');
                  }
                }}
                title={
                  loopMode === 'off'
                    ? 'Turn on Full-Lesson Loop (automatically restarts from Note 1 after the last key)'
                    : 'Turn off Loop'
                }
                className={`inline-flex min-h-[32px] items-center gap-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  loopEnabled
                    ? 'text-sky-600 dark:text-sky-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>{isFullLoop ? `Loop · Pass ${loopPassCount}` : 'Loop'}</span>
              </button>
              {loopEnabled && (
                <div className="flex items-center gap-1 pl-1.5 border-l border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      if (isFullLoop) {
                        setLoopMode('range');
                      } else {
                        loopPassCountRef.current = 1;
                        setLoopPassCount(1);
                        setLoopMode('full');
                      }
                    }}
                    title={isFullLoop ? 'Switch to A–B Measure Loop' : 'Switch to Full Lesson Loop'}
                    className="rounded px-1.5 py-0.5 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                  >
                    {isFullLoop ? 'A–B' : 'Full'}
                  </button>
                  {isRangeLoop && (
                    <div className="flex items-center gap-1 font-mono text-[11px]">
                      <select
                        aria-label="Loop start measure"
                        value={loopStart}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setLoopStart(val);
                          if (val > loopEnd) setLoopEnd(val);
                        }}
                        className="bg-transparent text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
                      >
                        {Array.from({ length: maxMeasure }, (_, i) => i + 1).map((m) => (
                          <option key={m} value={m} className="bg-white dark:bg-slate-900">
                            M{m}
                          </option>
                        ))}
                      </select>
                      <span className="text-slate-400">–</span>
                      <select
                        aria-label="Loop end measure"
                        value={loopEnd}
                        onChange={(e) => setLoopEnd(Number(e.target.value))}
                        className="bg-transparent text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
                      >
                        {Array.from({ length: maxMeasure }, (_, i) => i + 1)
                          .filter((m) => m >= loopStart)
                          .map((m) => (
                            <option key={m} value={m} className="bg-white dark:bg-slate-900">
                              M{m}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Backing Band Groove / Hindustani Taal Selector */}
            <label
              title={
                isIndianMode
                  ? 'Hindustani Taal rhythm accompaniment (active in Practice mode)'
                  : 'Play-along backing groove or metronome (active in Practice mode)'
              }
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                backingStyle !== 'off'
                  ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Music2 className="h-3.5 w-3.5 shrink-0" />
              <select
                aria-label={isIndianMode ? 'Hindustani Taal rhythm' : 'Backing band groove style'}
                value={
                  activeBackingOptions.some((o) => o.id === backingStyle) ? backingStyle : 'off'
                }
                onChange={(e) => setBackingStyle(e.target.value as BackingStyleId)}
                className="bg-transparent font-medium outline-none cursor-pointer"
              >
                {activeBackingOptions.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {opt.id === 'off' ? (isIndianMode ? 'Taal: Off' : 'Beat: Off') : opt.shortLabel}
                  </option>
                ))}
              </select>
            </label>

            {/* Built-in 4-String Tanpura Drone Toggle & Live Movable Sa Selector (Indian Classical Mode) */}
            {isIndianMode && (
              <>
                {onChangeSaPitchClass && (
                  <label
                    title="Change starting Sa (e.g. C♯ Kali 1 black key or C Safed 1 white key)"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300 shrink-0"
                  >
                    <span>Sa:</span>
                    <select
                      aria-label="Home Sa scale pitch"
                      value={saPitchClass}
                      onChange={(e) => onChangeSaPitchClass(Number(e.target.value))}
                      className="bg-transparent font-mono font-bold outline-none cursor-pointer"
                    >
                      {INDIAN_SA_OPTIONS.map((opt) => (
                        <option
                          key={opt.pitchClass}
                          value={opt.pitchClass}
                          className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          {opt.fullLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <button
                  type="button"
                  onClick={toggleTanpura}
                  aria-pressed={tanpuraOn}
                  title={`4-string Tanpura drone in ${saOption.fullLabel} (${tanpuraMode === 'ma' ? 'Sa–Ma' : tanpuraMode === 'ni' ? 'Sa–Ni' : 'Sa–Pa'})`}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    tanpuraOn
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Tanpura {tanpuraOn ? `· ${saOption.shortLabel}` : 'Off'}
                  </span>
                </button>
              </>
            )}

            {/* Instrument Tone Selector (Grand Piano, Felt Piano, Harmonium, Stage Piano, Vintage EP) */}
            <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200">
              <Piano className="h-3.5 w-3.5 text-sky-500 shrink-0" />
              <select
                aria-label="Instrument sound tone"
                value={synthTone}
                onChange={(e) => handleChangeSynthTone(e.target.value as SynthToneId, true)}
                className="bg-transparent font-medium text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
              >
                {SYNTH_TONE_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id} className="bg-white dark:bg-slate-900">
                    {t.shortLabel}
                  </option>
                ))}
              </select>
            </label>

            {/* App Piano Speaker Loudness Boost */}
            <button
              type="button"
              onClick={() => {
                const next =
                  pianoVolume < 1.05 ? 1.35 : pianoVolume < 1.55 ? 1.75 : 0.85;
                handleChangePianoVolume(next, true);
              }}
              title="Cycle app piano volume boost (85% / 135% Loud / 175% Max Boost)"
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 font-mono text-xs font-medium tabular-nums cursor-pointer ${
                pianoVolume >= 1.3
                  ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>{Math.round(pianoVolume * 100)}%</span>
            </button>

            {/* Voice Recitation Coach Toggle (Off → Count/Bol → Sargam/Notes) */}
            <button
              type="button"
              onClick={() =>
                setRecitationMode((prev) =>
                  prev === 'off' ? 'notes' : prev === 'notes' ? 'count' : 'off'
                )
              }
              title="Toggle voice recitation coach (Off → Speak Notes/Sargam → Speak Beat Count/Bols)"
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                recitationMode !== 'off'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">
                {recitationMode === 'off'
                  ? 'Recite: Off'
                  : recitationMode === 'notes'
                    ? isIndianMode
                      ? 'Recite: Sargam'
                      : 'Recite: Notes'
                    : isIndianMode
                      ? 'Recite: Bols'
                      : 'Recite: 1-2-3-4'}
              </span>
            </button>

            {/* Note Labels Cycle (ABC / ABC+Sa / SaReGa / Off) */}
            <button
              type="button"
              onClick={cycleNoteLabelDisplay}
              title="Cycle key note labels: Western (C D E) → Western + Sargam → Sargam (Sa Re Ga) → Off"
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                showNoteNames
                  ? 'border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">
                {!showNoteNames
                  ? 'Labels Off'
                  : noteLabelMode === 'sargam'
                    ? 'Sa Re Ga'
                    : noteLabelMode === 'both'
                      ? 'C · Sa'
                      : 'Notes'}
              </span>
            </button>

            {/* CTK-551 Hand Finger Guide Toggle */}
            <button
              type="button"
              onClick={() => setShowFingerGuide((v) => !v)}
              title="Toggle visual CTK-551 dual-hand finger guide"
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer ${
                showFingerGuide
                  ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500'
              }`}
            >
              <HandIcon className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Fingers</span>
            </button>

            {/* Keyboard Range: Wide A3–D5 vs Fit Song vs Full 61 Keys */}
            <button
              type="button"
              onClick={cycleKeyboardView}
              title="Switch visible keyboard keys (Wide A3–D5 / Fit Song / All 61 Keys)"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {keyboardView === 'full' ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {keyboardView === 'a3-d5'
                  ? 'Keys: A3–D5'
                  : keyboardView === 'fit'
                    ? 'Keys: Fit Song'
                    : 'All 61 Keys'}
              </span>
            </button>

            {/* Context-Aware Hardware Setup: Clean MIDI Options Popover when UM-ONE is active, Mic Setup when on Mic */}
            {inputSource === 'midi' && midiState.hasHardwareDevice ? (
              <div className="relative" ref={midiPopoverRef}>
                <button
                  type="button"
                  onClick={() => setShowMidiPopover((v) => !v)}
                  aria-expanded={showMidiPopover}
                  title="Two-Way Casio MIDI OUT, Auto-Tone, Hands-Free Keys & Synth Monitor"
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    showMidiPopover || (midiState.hasOutputDevice && midiState.midiOutEnabled)
                      ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Cable className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">MIDI Options</span>
                </button>

                {showMidiPopover && (
                  <div className="absolute right-0 top-11 z-40 w-72 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {midiState.primaryDeviceName ?? 'USB-MIDI Interface'}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                        {midiState.hasOutputDevice ? '2-Way Ready' : 'MIDI IN'}
                      </span>
                    </div>

                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          Play Audio on Casio Speakers
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {midiState.hasOutputDevice
                            ? 'Routes Listen demos, grooves & replay via MIDI OUT'
                            : 'Connect UM-ONE MIDI OUT → Casio MIDI IN'}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={midiState.midiOutEnabled}
                        disabled={!midiState.hasOutputDevice}
                        onChange={(e) => setMidiOut(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-sky-600 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          Auto-Switch Casio Tone
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Lesson tone: {recommendedGmTone.label}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={midiState.autoToneEnabled}
                        disabled={!midiState.hasOutputDevice || !midiState.midiOutEnabled}
                        onChange={(e) => setAutoTone(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-sky-600 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          Hands-Free Edge Keys
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Lowest C2 Restart · D2 Loop · Top C7 Listen
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={midiShortcutsEnabled}
                        onChange={(e) => toggleMidiShortcuts(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-sky-600 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          Headphone Synth Monitor
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Keep Off when using CTK-551 built-in speakers
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={midiState.synthMonitorEnabled}
                        onChange={(e) => setSynthMonitor(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-sky-600 cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenCalibration}
                title="Calibrate Casio CTK-551 microphone settings"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Mic Setup</span>
              </button>
            )}

            {/* 1-Tap Immersive Fullscreen Toggle */}
            {showFullscreenControl && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen (hide browser bars)'}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
                <span className="hidden xl:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Practice Stage */}
      <main className="flex-1 min-h-0 flex flex-col justify-between mx-auto w-full max-w-7xl px-0 sm:px-6 py-3 sm:py-4 gap-3 landscape-phone:max-w-none landscape-phone:px-0 landscape-phone:py-0 landscape-phone:gap-0">
        {/* Trinity Electronic Keyboard CTK-551 Panel Registration Strip */}
        {lesson.trinitySetup && (
          <section className="px-3 sm:px-0 landscape-phone:hidden">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 px-4 py-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-sky-700 dark:text-sky-400">
                  CTK-551 Panel Setup
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Voice: <strong className="text-slate-900 dark:text-white">{lesson.trinitySetup.voice}</strong>{' '}
                  <span className="font-mono text-slate-500">({lesson.trinitySetup.ctkToneCode})</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Style: <strong className="text-slate-900 dark:text-white">{lesson.trinitySetup.rhythmStyle}</strong>{' '}
                  <span className="font-mono text-slate-500">({lesson.trinitySetup.ctkRhythmCode})</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Accomp: <strong className="text-slate-900 dark:text-white">{lesson.trinitySetup.accompMode}</strong>
                </span>
              </div>
              {lesson.trinitySetup.panelCues && lesson.trinitySetup.panelCues.length > 0 && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lesson.trinitySetup.panelCues.join(' · ')}
                </span>
              )}
            </div>
          </section>
        )}

        {/* Live Acoustic Guidance & Feedback Banner (inlined into top bar on landscape phones) */}
        <section className="px-3 sm:px-0 landscape-phone:hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
            {/* Target Prompt + Feedback */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold ${
                  feedbackHint.kind === 'matched'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : feedbackHint.kind === 'low' || feedbackHint.kind === 'high'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                }`}
              >
                {feedbackHint.kind === 'matched' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : feedbackHint.kind === 'low' ? (
                  <ArrowUp className="h-5 w-5" />
                ) : feedbackHint.kind === 'high' ? (
                  <ArrowDown className="h-5 w-5" />
                ) : (
                  targetNotes[0]?.finger ?? '♪'
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <span>
                    Target:{' '}
                    <span className="font-mono text-sky-600 dark:text-sky-400">
                      {targetNotes.length > 0
                        ? targetNotes
                            .map(
                              (n) =>
                                `${formatNoteLabel(n.midi, noteLabelMode, n.preferFlat, true, saPitchClass)} (F${n.finger})`
                            )
                            .join(' + ')
                        : 'Rest'}
                    </span>
                  </span>
                  {examMode && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                        Stage Exam (No Hints)
                      </span>
                    </>
                  )}
                  {activeStep && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-mono font-medium text-amber-700 dark:text-amber-300">
                        {formatStepDurationLabel(activeStep.duration, isIndianMode)}
                      </span>
                    </>
                  )}
                  {activeStep?.cue && (() => {
                    const hasPedalReset = /Pedal\s*↑↓/i.test(activeStep.cue);
                    const hasPedalDown = !hasPedalReset && /Pedal\s*↓/i.test(activeStep.cue);
                    const cleanCue = activeStep.cue
                      .replace(/\s*·\s*Pedal\s*(?:↑↓|↓)/gi, '')
                      .trim();
                    return (
                      <>
                        {cleanCue && (
                          <>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-600 dark:text-slate-300 font-normal">
                              {cleanCue}
                            </span>
                          </>
                        )}
                        {(hasPedalReset || hasPedalDown) && (
                          <>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`text-xs font-mono font-semibold ${
                                midiState.sustainDown
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : hasPedalReset
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-sky-600 dark:text-sky-400'
                              }`}
                            >
                              {hasPedalReset
                                ? midiState.sustainDown
                                  ? 'Pedal ↑↓ Clean Reset ✓'
                                  : 'Pedal ↑↓ Lift & Re-press'
                                : midiState.sustainDown
                                  ? 'Pedal ↓ Held ✓'
                                  : 'Pedal ↓ Press & Hold'}
                            </span>
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
                {(activeHold || (activeStep && activeStep.duration >= 1.5 && practiceMode !== 'listen') || holdFeedback) && (
                  <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px]">
                    {(activeHold || (activeStep && activeStep.duration >= 1.5)) && (
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {activeHold
                            ? holdFillPct >= 85
                              ? 'Full hold!'
                              : `Hold ${activeHold.beats}${isIndianMode ? 'm' : 'b'}`
                            : `Hold ${activeStep?.duration}${isIndianMode ? 'm' : 'b'}`}
                        </span>
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-colors ${
                              holdFillPct >= 85
                                ? 'bg-emerald-500'
                                : activeHold
                                  ? 'bg-sky-500'
                                  : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                            style={{ width: `${activeHold ? holdFillPct : 0}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {holdFeedback && (
                      <span
                        className={`font-medium ${
                          holdFeedback.kind === 'good'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {holdFeedback.text}
                      </span>
                    )}
                  </div>
                )}
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <p
                    className={`text-xs truncate ${
                      feedbackHint.kind === 'low' || feedbackHint.kind === 'high'
                        ? 'text-rose-600 dark:text-rose-400 font-medium'
                        : feedbackHint.kind === 'matched'
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {practiceMode === 'listen'
                      ? isPlayingDemo
                        ? 'Listen Mode playing — watch the keys & guide (mic scoring paused)'
                        : 'Listen Mode paused — press Play to resume or switch to Note Wait to play'
                      : feedbackHint.message}
                  </p>
                  {midiCoachTip && inputSource === 'midi' && (
                    <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                      · {midiCoachTip}
                    </span>
                  )}
                  {masteryStage === null && !completionSummary && (!lesson.isDrill || isTwoHandLesson) && (
                    <button
                      type="button"
                      onClick={() => enterMasteryStage(isTwoHandLesson ? 2 : 1)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer shrink-0"
                    >
                      <Sparkles className="h-3 w-3" />
                      {isTwoHandLesson
                        ? 'Learn Hands One-by-One (RH → LH → Both)'
                        : isFirstAttempt && completedStepIds.size === 0
                          ? 'New song? Start 3-Step Mastery'
                          : '3-Step Mastery'}
                    </button>
                  )}
                  {isTwoHandLesson && masteryStage === null && !completionSummary && (
                    <button
                      type="button"
                      onClick={() => setShowHandsGuide(true)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:underline whitespace-nowrap cursor-pointer shrink-0"
                    >
                      <BookOpen className="h-3 w-3" />
                      Tutorial Guide
                    </button>
                  )}
                  {mistakeCount > 0 && !isPlayingDemo && (
                    <button
                      type="button"
                      onClick={() => handleRestart(true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline whitespace-nowrap cursor-pointer shrink-0"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restart clean ({mistakeCount} {mistakeCount === 1 ? 'miss' : 'misses'})
                    </button>
                  )}
                  {mistakeCount >= 3 && !isPlayingDemo && !rescueSourceLesson && (
                    <button
                      type="button"
                      disabled={isGeneratingRescue}
                      onClick={() => void handleLaunchAdaptiveRescue()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {isGeneratingRescue ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Wrench className="h-3 w-3" />
                      )}
                      {isGeneratingRescue ? 'Building Rescue Drill…' : 'Rescue Micro-Drill'}
                    </button>
                  )}
                  {rescueSourceLesson && onReturnFromRescue && (
                    <button
                      type="button"
                      onClick={onReturnFromRescue}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      Back to {rescueSourceLesson.lesson.title}
                    </button>
                  )}
                  {rescueError && (
                    <span className="text-xs text-rose-600 dark:text-rose-400">
                      · {rescueError}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Live MIDI / Mic Pitch Readout OR Touch Mode Hint */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0 border-t md:border-t-0 pt-2 md:pt-0 border-slate-100 dark:border-slate-800">
              {inputSource === 'midi' ? (
                !midiState.supported || midiState.status === 'denied' ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
                    <Cable className="h-4 w-4 shrink-0" />
                    <span className="max-w-[240px] truncate">
                      {midiState.errorMessage ?? 'Web MIDI unavailable in this browser'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInputSource('mic')}
                      className="font-semibold underline cursor-pointer"
                    >
                      Use Mic
                    </button>
                    {onOpenAndroidMidiGuide && (
                      <button
                        type="button"
                        onClick={onOpenAndroidMidiGuide}
                        className="font-semibold text-sky-600 dark:text-sky-400 underline cursor-pointer"
                      >
                        Android Setup
                      </button>
                    )}
                  </div>
                ) : !midiState.hasHardwareDevice ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                    <Cable className="h-4 w-4 shrink-0" />
                    <span>
                      Plug in UM-ONE (<span className="font-mono">TAB mode · TO MIDI OUT</span>)
                    </span>
                    <button
                      type="button"
                      onClick={() => void connectMidi()}
                      className="font-semibold underline cursor-pointer"
                    >
                      Rescan
                    </button>
                    {onOpenAndroidMidiGuide && (
                      <button
                        type="button"
                        onClick={onOpenAndroidMidiGuide}
                        className="font-semibold text-sky-600 dark:text-sky-400 underline cursor-pointer"
                      >
                        Android Setup
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInputSource('mic')}
                      className="text-slate-600 dark:text-slate-400 underline cursor-pointer"
                    >
                      Use Mic
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    {midiState.devices.length > 1 ? (
                      <select
                        aria-label="Select MIDI input device"
                        value={midiState.selectedDeviceId ?? ''}
                        onChange={(e) => setSelectedDevice(e.target.value || null)}
                        className="min-h-[32px] rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 outline-none cursor-pointer"
                      >
                        <option value="">All MIDI ({midiState.devices.length})</option>
                        {midiState.devices.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <Cable className="h-3.5 w-3.5" />
                        <span className="max-w-[140px] truncate">
                          {midiState.primaryDeviceName ?? 'MIDI Connected'}
                        </span>
                      </span>
                    )}

                    {/* Live Touch Dynamics Meter + Sustain Pedal Cue */}
                    <div className="flex items-center gap-2.5">
                      <div className="w-16 hidden sm:block" title="Live CTK-551 Touch Response velocity">
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mb-0.5">
                          <span>{midiState.lastNoteOn?.dynamicLabel ?? 'mf'}</span>
                          <span className="tabular-nums">
                            {midiState.lastNoteOn ? midiState.lastNoteOn.velocity : '—'}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-100 ${
                              (midiState.lastNoteOn?.velocity ?? 0) >= 108
                                ? 'bg-rose-500'
                                : (midiState.lastNoteOn?.velocity ?? 0) >= 64
                                  ? 'bg-emerald-500'
                                  : 'bg-sky-500'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.round(((midiState.lastNoteOn?.velocity ?? 0) / 127) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>

                      {midiState.sustainDown && (
                        <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          PED
                        </span>
                      )}

                      {midiState.hasOutputDevice && midiState.midiOutEnabled && (
                        <span className="hidden lg:inline font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                          2-Way OUT
                        </span>
                      )}

                      <div className="text-right font-mono tabular-nums min-w-[54px]">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {midiState.heldMidis.length > 0
                            ? midiState.heldMidis.map((m) => midiToNoteName(m)).join('+')
                            : midiState.lastNoteOn
                              ? midiToNoteName(midiState.lastNoteOn.midi)
                              : '—'}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {midiState.lastNoteOn
                            ? `${midiState.lastNoteOn.dynamicLabel} · v${midiState.lastNoteOn.velocity}`
                            : '100% Digital'}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              ) : inputSource === 'mic' ? (
                micError ? (
                  <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
                    <MicOff className="h-4 w-4 shrink-0" />
                    <span className="max-w-[220px] truncate">{micError}</span>
                    <button
                      type="button"
                      onClick={() => void startMicListener()}
                      className="font-semibold underline cursor-pointer whitespace-nowrap"
                    >
                      Retry Mic
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputSource('touch')}
                      className="font-semibold underline cursor-pointer whitespace-nowrap"
                    >
                      Use Touch
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    {isCheckingMic ? (
                      <div className="w-36 space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                          <span>Checking room…</span>
                          <span className="font-mono tabular-nums">{micCheckProgress}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-sky-500 transition-all duration-75"
                            style={{ width: `${micCheckProgress}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="w-20 sm:w-24">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mb-1">
                            <span>MIC</span>
                            <span className="tabular-nums">
                              {liveFrame?.active && liveFrame.noteName ? liveFrame.noteName : 'Quiet'}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-75 ${
                                liveFrame?.active ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'
                              }`}
                              style={{ width: `${micLevelPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {liveFrame?.active && liveFrame.noteName ? liveFrame.noteName : '—'}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {micCheckBanner ? (
                              <span className="font-sans font-semibold text-emerald-600 dark:text-emerald-400">
                                {micCheckBanner}
                              </span>
                            ) : liveFrame?.active && liveFrame.frequency ? (
                              `${liveFrame.frequency.toFixed(1)} Hz`
                            ) : (
                              'Listening'
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRunMicAutoCheck()}
                          title="2-second ambient room check to tune mic noise floor automatically"
                          className="min-h-[30px] rounded-lg border border-slate-200 dark:border-slate-700 px-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap cursor-pointer"
                        >
                          Auto-Check
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            pitchEngine.setEngineMode(
                              micEngineStatus.mode === 'neural-hybrid'
                                ? 'cqt-worklet'
                                : 'neural-hybrid'
                            )
                          }
                          title={
                            micEngineStatus.mode === 'neural-hybrid'
                              ? 'AI Polyphonic (Basic Pitch + CQT) active — tap to switch to Fast CQT'
                              : 'Fast CQT active — tap to enable on-device AI Polyphonic neural recognition'
                          }
                          className={`min-h-[30px] rounded-lg border px-2 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                            micEngineStatus.mode === 'neural-hybrid'
                              ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
                          }`}
                        >
                          {micEngineStatus.mode === 'neural-hybrid'
                            ? micEngineStatus.neuralStatus === 'loading'
                              ? 'AI Loading…'
                              : 'AI Poly'
                            : 'Fast CQT'}
                        </button>
                      </>
                    )}
                  </div>
                )
              ) : (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Touch Practice Mode · Tap keys below or use keyboard <span className="font-mono">A–K</span>
                </div>
              )}
            </div>
          </div>

          {/* Adaptive Micro-Drill Rescue Banner (only visible during a targeted rescue drill) */}
          {rescueSourceLesson && onReturnFromRescue && (
            <div className="mt-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/[0.08] px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Wrench className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-semibold text-emerald-800 dark:text-emerald-300 shrink-0">
                  Adaptive Rescue · Bar{rescueSourceLesson.measures.length > 1 ? 's' : ''}{' '}
                  {rescueSourceLesson.measures.join(', ')}
                </span>
                {rescueSourceLesson.focusReason && (
                  <span className="text-slate-600 dark:text-slate-300 truncate hidden sm:inline">
                    — {rescueSourceLesson.focusReason}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onReturnFromRescue}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-3 w-3" />
                Return to {rescueSourceLesson.lesson.title}
              </button>
            </div>
          )}

          {/* Compact Guided Mastery / Hands One-by-One Progress Strip (only visible when activated) */}
          {masteryStage !== null && (
            <div className="mt-2.5 rounded-xl border border-sky-500/30 bg-sky-500/[0.06] px-4 py-2 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                    {isTwoHandLesson ? 'Hands One-by-One:' : '3-Step Mastery:'}
                  </span>
                  {(isTwoHandLesson
                    ? ([
                        { n: 1 as const, label: '1. Listen' },
                        { n: 2 as const, label: '2. Right Hand' },
                        { n: 3 as const, label: '3. Left Hand' },
                        { n: 4 as const, label: '4. Both (75%)' },
                        { n: 5 as const, label: '5. Full Tempo' },
                      ] as const)
                    : ([
                        { n: 1 as const, label: '1. Listen Once' },
                        { n: 2 as const, label: '2. Slow Wait (75%)' },
                        { n: 3 as const, label: '3. Full Tempo' },
                      ] as const)
                  ).map((st) => {
                    const done = masteryStage > st.n || masteryCompleted;
                    const active = masteryStage === st.n && !masteryCompleted;
                    return (
                      <button
                        key={st.n}
                        type="button"
                        onClick={() => enterMasteryStage(st.n)}
                        className={`inline-flex items-center gap-1 font-medium cursor-pointer transition-colors ${
                          done
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : active
                              ? 'font-bold text-slate-900 dark:text-white underline underline-offset-4 decoration-sky-500'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {done && <CheckCircle2 className="h-3.5 w-3.5" />}
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {isTwoHandLesson && (masteryStage === 2 || masteryStage === 3) && (
                    <button
                      type="button"
                      onClick={() => toggleAutoPlayOtherHand(!autoPlayOtherHand)}
                      className={`font-semibold cursor-pointer hover:underline ${
                        autoPlayOtherHand
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {masteryStage === 2
                        ? `Hear LH: ${autoPlayOtherHand ? 'On' : 'Off'}`
                        : `Hear RH: ${autoPlayOtherHand ? 'On' : 'Off'}`}
                    </button>
                  )}
                  {isTwoHandLesson && (
                    <button
                      type="button"
                      onClick={() => setShowHandsGuide(true)}
                      className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      <BookOpen className="h-3 w-3" />
                      Guide
                    </button>
                  )}
                  {masteryStage === 1 && (
                    <button
                      type="button"
                      onClick={() => enterMasteryStage(2)}
                      className="font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      {isTwoHandLesson ? 'Start Right Hand →' : 'Skip to Step 2 →'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMasteryStage(null)}
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Exit
                  </button>
                </div>
              </div>
              {isTwoHandLesson && HANDS_SEPARATE_STEPS[masteryStage - 1] && (
                <p className="border-t border-sky-500/15 pt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {HANDS_SEPARATE_STEPS[masteryStage - 1].liveCoachTip}
                </p>
              )}
            </div>
          )}

          {/* Smart CTK-551 Transpose Auto-Alert Banner */}
          {suspectedTransposeDelta !== null && inputSource === 'mic' && (
            <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              <span>
                Your CTK-551 sounds shifted by{' '}
                <strong className="font-mono">
                  {suspectedTransposeDelta > 0
                    ? `+${suspectedTransposeDelta}`
                    : suspectedTransposeDelta}{' '}
                  semitones
                </strong>
                . Press <span className="font-mono font-semibold">TRANSPOSE/TUNE/MIDI</span> on your
                Casio to reset to <span className="font-mono">00</span>, or sync KeyStep below.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = Math.max(
                      -6,
                      Math.min(6, calibration.transposeSemitones + suspectedTransposeDelta)
                    );
                    onUpdateTranspose(nextVal);
                    recentMismatchDeltasRef.current = [];
                    setSuspectedTransposeDelta(null);
                  }}
                  className="min-h-[34px] rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-500 cursor-pointer"
                >
                  Sync KeyStep (
                  {calibration.transposeSemitones + suspectedTransposeDelta > 0
                    ? `+${Math.min(6, calibration.transposeSemitones + suspectedTransposeDelta)}`
                    : Math.max(-6, calibration.transposeSemitones + suspectedTransposeDelta)}
                  )
                </button>
                <button
                  type="button"
                  onClick={() => {
                    recentMismatchDeltasRef.current = [];
                    setSuspectedTransposeDelta(null);
                  }}
                  className="text-xs font-medium underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Per-Lesson Compact CTK-551 Hardware Setup Strip */}
          <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 px-4 py-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  CTK-551 Panel:
                </span>
                <span className="font-mono">Tone {ctkSetup.toneCode} ({ctkSetup.toneName})</span>
                <span aria-hidden="true">·</span>
                <span>Mode: {ctkSetup.modeSwitch}</span>
                <span aria-hidden="true">·</span>
                <span>Touch: {ctkSetup.touchResponse.split(' ')[0]}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-mono ${
                    calibration.transposeSemitones !== 0
                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                      : ''
                  }`}
                >
                  Transpose:{' '}
                  {calibration.transposeSemitones > 0
                    ? `+${calibration.transposeSemitones}`
                    : calibration.transposeSemitones === 0
                      ? '00'
                      : calibration.transposeSemitones}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCTKSetup((v) => !v)}
                className="font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                {showCTKSetup ? 'Hide Panel Check' : 'Adjust Transpose / Details'}
              </button>
            </div>

            {showCTKSetup && (
              <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-0.5 text-slate-600 dark:text-slate-400">
                  <p>{ctkSetup.quickTip}</p>
                  {ctkSetup.suggestedRhythm && (
                    <p className="text-sky-600 dark:text-sky-400 font-medium">
                      {ctkSetup.suggestedRhythm}
                    </p>
                  )}
                </div>

                {/* Live CTK-551 Transpose Sync Stepper */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    Transpose Sync:
                  </span>
                  <button
                    type="button"
                    disabled={calibration.transposeSemitones <= -6}
                    onClick={() => onUpdateTranspose(calibration.transposeSemitones - 1)}
                    aria-label="Decrease transpose"
                    className="h-8 w-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold text-slate-800 dark:text-slate-200 disabled:opacity-35 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-8 text-center font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {calibration.transposeSemitones > 0
                      ? `+${calibration.transposeSemitones}`
                      : calibration.transposeSemitones === 0
                        ? '00'
                        : calibration.transposeSemitones}
                  </span>
                  <button
                    type="button"
                    disabled={calibration.transposeSemitones >= 6}
                    onClick={() => onUpdateTranspose(calibration.transposeSemitones + 1)}
                    aria-label="Increase transpose"
                    className="h-8 w-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold text-slate-800 dark:text-slate-200 disabled:opacity-35 cursor-pointer"
                  >
                    +
                  </button>
                  {calibration.transposeSemitones !== 0 && (
                    <button
                      type="button"
                      onClick={() => onUpdateTranspose(0)}
                      className="text-sky-600 dark:text-sky-400 font-semibold hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Dual Notation Stage + Live Dual-Hand Finger Guide + Synchronized 61-Key Casio Guide */}
        <section className="relative flex-1 min-h-0 flex flex-col justify-end rounded-none sm:rounded-2xl landscape-phone:rounded-none overflow-hidden border-y sm:border landscape-phone:border-0 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm landscape-phone:shadow-none">
          {/* Compact Mobile-Landscape Mic Permission / Hardware Retry Strip */}
          {shouldRunMic && micError && (
            <div className="hidden landscape-phone:flex items-center justify-between gap-2 px-3 py-1 bg-rose-950/90 border-b border-rose-500/40 text-[11px] text-rose-200 shrink-0 z-30">
              <span className="truncate">{micError}</span>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSelectMicInput}
                  className="font-semibold text-white underline cursor-pointer"
                >
                  Retry Mic
                </button>
                <button
                  type="button"
                  onClick={() => setInputSource('touch')}
                  className="font-semibold text-sky-300 underline cursor-pointer"
                >
                  Use Touch
                </button>
              </div>
            </div>
          )}

          {/* Playful Floating Combo Streak & Milestone Praise Overlay */}
          {hitStreak >= 3 && !isPlayingDemo && !completionSummary && (
            <div
              key={`streak-${hitStreak}`}
              className="animate-streak-pop pointer-events-none absolute top-2 left-2.5 z-20 inline-flex items-center gap-1.5 rounded-full bg-amber-500/95 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-[0_4px_14px_rgba(245,158,11,0.4)]"
            >
              <Star className="h-3.5 w-3.5 fill-slate-950 text-slate-950" />
              <span className="font-mono tabular-nums">{hitStreak} streak</span>
            </div>
          )}

          {milestoneToast && !isPlayingDemo && !completionSummary && (
            <div
              key={`milestone-${milestoneToast.id}`}
              className="animate-milestone-pop pointer-events-none absolute top-11 left-1/2 z-30 whitespace-nowrap rounded-full bg-gradient-to-r from-emerald-500 via-sky-500 to-amber-500 px-4 py-1.5 font-display text-xs sm:text-sm font-extrabold text-white shadow-[0_8px_24px_rgba(14,165,233,0.45)]"
            >
              ★ {milestoneToast.text}
            </div>
          )}

          {/* Compact Floating Dual-Hand Finger Guide Overlay for Mobile Landscape */}
          {showFingerGuide && (
            <div className="hidden landscape-phone:block absolute top-1.5 right-2 z-20 pointer-events-none">
              <HandFingerGuide
                targetNotes={targetNotes}
                nextNotes={nextTargetNotes}
                matchedMidis={isPlayingDemo ? targetMidis : matchedChordMidis}
                justMatched={justMatchedPulse}
                handFilter={handFilter}
                lessonHasLeft={lessonHasLeft}
                lessonHasRight={lessonHasRight}
                compact={true}
              />
            </div>
          )}

          {visualMode === 'sheet' ? (
            <div className="flex-1 min-h-0 flex flex-col justify-center">
              {isIndianMode && !forceWesternStaff ? (
                <SargamNotationView
                  lesson={lesson}
                  saPitchClass={saPitchClass}
                  activeStepIdx={activeStepIdx}
                  handFilter={handFilter}
                  completedStepIds={completedStepIds}
                  errorStepId={errorStepId}
                  activeTaal={lesson.indianMeta?.taal}
                  showNoteNames={showNoteNames}
                  showFingerNumbers={showFingerGuide}
                  onJumpToStep={(idx: number) => {
                    setActiveStepIdx(idx);
                    setCurrentBeat(lesson.steps[idx]?.beat ?? 0);
                  }}
                />
              ) : (
                <SheetMusicView
                  lesson={lesson}
                  activeStepIndex={activeStepIdx}
                  handFilter={handFilter}
                  completedStepIds={completedStepIds}
                  errorStepId={errorStepId}
                  showNoteNames={showNoteNames}
                  loopRange={isRangeLoop ? [loopStart, loopEnd] : null}
                  onSelectStep={(idx) => {
                    setActiveStepIdx(idx);
                    setCurrentBeat(lesson.steps[idx]?.beat ?? 0);
                  }}
                />
              )}
              {/* Synchronized Karaoke Lyric Strip & Hear Phrase First (Sheet Music Mode) */}
              <KaraokeLyricBar
                lyricTrack={lyricTrack}
                activeStepIdx={activeStepIdx}
                visible={showLyrics}
                onToggleVisible={handleToggleShowLyrics}
                onSelectStep={handleJumpToLyricStep}
                isPhrasePreviewing={isPhrasePreviewing}
                phraseLabel={currentPhrase.label}
                onToggleHearPhrase={handleToggleHearPhrase}
                autoHearPhrase={autoHearPhrase}
                onToggleAutoHearPhrase={handleToggleAutoHearPhrase}
                showPhraseControls={practiceMode === 'wait' && !examMode}
                yourTurnPrompt={yourTurnPrompt}
              />
              {/* Compact coaching tip below notation (accessible inside Controls drawer in mobile landscape) */}
              <div className="landscape-phone:hidden px-4 py-2 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-4">
                <span>
                  <strong className="text-slate-800 dark:text-slate-200 font-semibold">
                    Coach Tip:
                  </strong>{' '}
                  {lesson.tip}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  {isIndianMode && (
                    <button
                      type="button"
                      onClick={() => setForceWesternStaff((v) => !v)}
                      className="font-mono text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {forceWesternStaff ? 'Switch to Sargam' : 'View Western Staff'}
                    </button>
                  )}
                  <span className="hidden md:inline font-mono text-[11px] text-slate-400">
                    Click any {isIndianMode && !forceWesternStaff ? 'swar' : 'note'} to jump
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Place Dual-Hand Finger Guide above falling notes on desktop/portrait so falling notes drop seamlessly onto the piano keys */}
              {showFingerGuide && (
                <div className="landscape-phone:hidden">
                  <HandFingerGuide
                    targetNotes={targetNotes}
                    nextNotes={nextTargetNotes}
                    matchedMidis={isPlayingDemo || isPhrasePreviewing ? targetMidis : matchedChordMidis}
                    justMatched={justMatchedPulse}
                    handFilter={handFilter}
                    lessonHasLeft={lessonHasLeft}
                    lessonHasRight={lessonHasRight}
                  />
                </div>
              )}
              {/* Synchronized Karaoke Lyric Strip & Hear Phrase First (Falling Notes Mode — stays visible above runway) */}
              <KaraokeLyricBar
                lyricTrack={lyricTrack}
                activeStepIdx={activeStepIdx}
                visible={showLyrics}
                onToggleVisible={handleToggleShowLyrics}
                onSelectStep={handleJumpToLyricStep}
                isPhrasePreviewing={isPhrasePreviewing}
                phraseLabel={currentPhrase.label}
                onToggleHearPhrase={handleToggleHearPhrase}
                autoHearPhrase={autoHearPhrase}
                onToggleAutoHearPhrase={handleToggleAutoHearPhrase}
                showPhraseControls={practiceMode === 'wait' && !examMode}
                yourTurnPrompt={yourTurnPrompt}
              />
              <FallingNotesView
                lesson={lesson}
                mode={visualMode}
                viewRange={viewRange}
                currentBeat={visualBeat}
                activeStepIndex={activeStepIdx}
                handFilter={handFilter}
                completedStepIds={completedStepIds}
                showNoteNames={showNoteNames}
                noteLabelMode={noteLabelMode}
                saPitchClass={saPitchClass}
                hitPulse={lastHitPulse}
              />
            </>
          )}

          {/* CTK-551 Style Dual-Hand Finger Guide Strip (Portrait & Desktop — Sheet Music Mode) */}
          {visualMode === 'sheet' && showFingerGuide && (
            <div className="landscape-phone:hidden">
              <HandFingerGuide
                targetNotes={targetNotes}
                nextNotes={nextTargetNotes}
                matchedMidis={isPlayingDemo || isPhrasePreviewing ? targetMidis : matchedChordMidis}
                justMatched={justMatchedPulse}
                handFilter={handFilter}
                lessonHasLeft={lessonHasLeft}
                lessonHasRight={lessonHasRight}
              />
            </div>
          )}

          {/* Synchronized Casio CTK-551 Keyboard */}
          <CasioKeyboard
            viewRange={viewRange}
            targetNotes={targetNotes}
            nextTargetNotes={nextTargetNotes}
            showHandFrames={showFingerGuide}
            matchedMidis={isPlayingDemo || isPhrasePreviewing ? targetMidis : matchedChordMidis}
            detectedMidi={
              inputSource === 'midi'
                ? midiState.heldMidis.length === 1
                  ? midiState.heldMidis[0]
                  : null
                : liveFrame?.active && liveFrame.onsetId !== lastConsumedOnsetIdRef.current
                  ? liveFrame.midi
                  : null
            }
            isWrongPitch={feedbackHint.kind === 'low' || feedbackHint.kind === 'high'}
            pressedMidis={
              replayHighlightMidi !== null
                ? [...combinedPressedMidis, replayHighlightMidi]
                : combinedPressedMidis
            }
            showNoteNames={showNoteNames}
            noteLabelMode={noteLabelMode}
            saPitchClass={saPitchClass}
            hideTopBar={visualMode !== 'sheet'}
            hitBursts={hitBursts}
            onKeyPress={handleVirtualKeyPress}
            onKeyRelease={handleVirtualKeyRelease}
          />
        </section>
      </main>

      {/* Mobile Landscape Slide-Over Practice Controls Drawer */}
      {showLandscapeControls && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Practice controls"
          onClick={() => setShowLandscapeControls(false)}
        >
          <div
            className="h-full w-full max-w-sm bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-4 overflow-y-auto flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="min-w-0">
                <h2 className="text-sm font-bold truncate text-slate-900 dark:text-white">
                  {lesson.title}
                </h2>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {selectedDifficulty} · M{activeStep?.measure ?? 1} · {Math.round(lesson.tempoBpm * speed)} BPM
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLandscapeControls(false)}
                aria-label="Close practice controls"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Instrument Sound Tone (Grand Piano, Felt Piano, Indian Harmonium, Stage, EP) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Instrument Tone
                </span>
                <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                  {SYNTH_TONE_OPTIONS.find((t) => t.id === synthTone)?.label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SYNTH_TONE_OPTIONS.map((t) => {
                  const active = synthTone === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleChangeSynthTone(t.id, true)}
                      className={`min-h-[38px] rounded-xl px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {t.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile Speaker Piano Volume Boost */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Speaker Volume Boost
                </span>
                <span className="font-mono font-bold tabular-nums text-sky-600 dark:text-sky-400">
                  {Math.round(pianoVolume * 100)}%
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums">
                {(
                  [
                    { val: 0.75, label: '75%' },
                    { val: 1.0, label: '100%' },
                    { val: 1.35, label: '135%' },
                    { val: 1.75, label: '175% Max' },
                  ] as const
                ).map((preset) => {
                  const active = Math.abs(pianoVolume - preset.val) < 0.08;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleChangePianoVolume(preset.val, true)}
                      className={`min-h-[36px] rounded-xl text-xs font-semibold cursor-pointer ${
                        active
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Coach Tip & CTK-551 Panel Check */}
            <div className="space-y-2">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-xl p-3 border border-slate-200 dark:border-slate-800">
                <strong className="text-slate-800 dark:text-slate-200">Coach Tip:</strong> {lesson.tip}
              </p>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2 text-xs">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  CTK-551 Panel · Tone {ctkSetup.toneCode} · Touch {ctkSetup.touchResponse.split(' ')[0]}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Transpose Sync</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={calibration.transposeSemitones <= -6}
                      onClick={() => onUpdateTranspose(calibration.transposeSemitones - 1)}
                      className="h-8 w-8 rounded-lg border border-slate-300 dark:border-slate-700 font-mono font-bold disabled:opacity-35 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-8 text-center font-mono font-bold tabular-nums">
                      {calibration.transposeSemitones > 0
                        ? `+${calibration.transposeSemitones}`
                        : calibration.transposeSemitones === 0
                          ? '00'
                          : calibration.transposeSemitones}
                    </span>
                    <button
                      type="button"
                      disabled={calibration.transposeSemitones >= 6}
                      onClick={() => onUpdateTranspose(calibration.transposeSemitones + 1)}
                      className="h-8 w-8 rounded-lg border border-slate-300 dark:border-slate-700 font-mono font-bold disabled:opacity-35 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Input Source & Headphone Synth in Landscape Drawer */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Input Source
                </span>
                {inputSource === 'midi' && (
                  <button
                    type="button"
                    onClick={() => setSynthMonitor(!midiState.synthMonitorEnabled)}
                    className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 cursor-pointer"
                  >
                    Headphone Synth: {midiState.synthMonitorEnabled ? 'On' : 'Off'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['midi', 'mic', 'touch'] as InputSource[]).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setInputSource(src)}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold uppercase cursor-pointer ${
                      inputSource === src
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {src}
                  </button>
                ))}
              </div>
              {inputSource === 'mic' && (
                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      Mic Recognition Engine
                    </span>
                    {micEngineStatus.mode === 'neural-hybrid' &&
                      micEngineStatus.neuralStatus === 'loading' && (
                        <span className="text-sky-600 dark:text-sky-400 font-medium">
                          Loading AI…
                        </span>
                      )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => pitchEngine.setEngineMode('cqt-worklet')}
                      className={`min-h-[36px] rounded-xl px-2 text-xs font-semibold cursor-pointer ${
                        micEngineStatus.mode === 'cqt-worklet'
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Fast CQT
                    </button>
                    <button
                      type="button"
                      onClick={() => pitchEngine.setEngineMode('neural-hybrid')}
                      className={`min-h-[36px] rounded-xl px-2 text-xs font-semibold cursor-pointer ${
                        micEngineStatus.mode === 'neural-hybrid'
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      AI Polyphonic
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Perfect Piano Difficulty, Guide Mode & Play Mode in Landscape Drawer */}
            {!lesson.isDrill && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Difficulty
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {LESSON_DIFFICULTIES.map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setSelectedDifficulty(tier)}
                      className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer ${
                        selectedDifficulty === tier
                          ? tier === 'Easy'
                            ? 'bg-emerald-600 text-white'
                            : tier === 'Medium'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-rose-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Guide Mode
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {GUIDE_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectGuideMode(opt.id)}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer ${
                      visualMode === opt.id
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {isIndianMode && opt.id === 'sheet' ? 'Sargam' : opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Play Mode
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {PLAY_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectPlayMode(opt.id)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
                      practiceMode === opt.id
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {practiceMode === 'listen' && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlayingDemo((p) => !p);
                    setShowLandscapeControls(false);
                  }}
                  className="w-full min-h-[40px] rounded-xl bg-sky-600 text-xs font-semibold text-white cursor-pointer"
                >
                  {isPlayingDemo ? 'Pause Listen' : 'Resume Listen'}
                </button>
              )}
              {practiceMode === 'practice' && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlayAlongRunning((r) => !r);
                    setShowLandscapeControls(false);
                  }}
                  className="w-full min-h-[40px] rounded-xl bg-emerald-600 text-xs font-semibold text-white cursor-pointer"
                >
                  {isPlayAlongRunning ? 'Pause Practice Tempo' : 'Start Practice Tempo'}
                </button>
              )}
            </div>

            {/* Hands & Tempo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Hands</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['right', 'left', 'both'] as HandFilter[]).map((h) => {
                    const hasNotes =
                      h === 'both' || lesson.steps.some((s) => s.notes.some((n) => n.hand === h));
                    return (
                      <button
                        key={h}
                        type="button"
                        disabled={!hasNotes}
                        onClick={() => {
                          clearAutoOtherHandTimers();
                          setHandFilter(h);
                          setActiveStepIdx(0);
                          setCurrentBeat(0);
                        }}
                        className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-30 ${
                          handFilter === h
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {h === 'both' ? 'Both' : h === 'right' ? 'RH' : 'LH'}
                      </button>
                    );
                  })}
                </div>
                {lessonHasLeft && lessonHasRight && handFilter !== 'both' && (
                  <button
                    type="button"
                    onClick={() => toggleAutoPlayOtherHand(!autoPlayOtherHand)}
                    aria-pressed={autoPlayOtherHand}
                    className={`w-full inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                      autoPlayOtherHand
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {handFilter === 'left'
                      ? `Auto-Play RH: ${autoPlayOtherHand ? 'ON' : 'OFF'}`
                      : `Auto-Play LH: ${autoPlayOtherHand ? 'ON' : 'OFF'}`}
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Speed</span>
                <div className="grid grid-cols-3 gap-1 font-mono tabular-nums">
                  {([0.5, 0.75, 1] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                        speed === s
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {Math.round(s * 100)}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Loop Mode (Off | Full Lesson | A-B Measures) */}
            <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Repeat className={`h-4 w-4 ${loopEnabled ? 'text-sky-500' : 'text-slate-400'}`} />
                  {isFullLoop ? `Loop · Pass ${loopPassCount}` : 'Loop Mode'}
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'off', label: 'Off' },
                      { id: 'full', label: 'Full Song' },
                      { id: 'range', label: 'A–B' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (opt.id === 'full') {
                          loopPassCountRef.current = 1;
                          setLoopPassCount(1);
                        }
                        setLoopMode(opt.id);
                      }}
                      className={`min-h-[30px] px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                        loopMode === opt.id
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {isRangeLoop && (
                <div className="flex items-center justify-end gap-1.5 font-mono text-xs pt-1 border-t border-slate-100 dark:border-slate-800/80">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-auto">
                    Measures
                  </span>
                  <select
                    aria-label="Loop start measure"
                    value={loopStart}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setLoopStart(val);
                      if (val > loopEnd) setLoopEnd(val);
                    }}
                    className="bg-slate-100 dark:bg-slate-800 rounded px-1.5 py-1 text-slate-800 dark:text-slate-200"
                  >
                    {Array.from({ length: maxMeasure }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>M{m}</option>
                    ))}
                  </select>
                  <span>–</span>
                  <select
                    aria-label="Loop end measure"
                    value={loopEnd}
                    onChange={(e) => setLoopEnd(Number(e.target.value))}
                    className="bg-slate-100 dark:bg-slate-800 rounded px-1.5 py-1 text-slate-800 dark:text-slate-200"
                  >
                    {Array.from({ length: maxMeasure }, (_, i) => i + 1)
                      .filter((m) => m >= loopStart)
                      .map((m) => (
                        <option key={m} value={m}>M{m}</option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            {/* Quick Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setBackingStyle((prev) => {
                    const cycle: BackingStyleId[] = isIndianMode
                      ? ['off', 'teentaal', 'keherwa', 'dadra', 'rupak', 'jhaptal']
                      : ['off', 'metronome', 'pop', 'bollywood'];
                    const idx = cycle.indexOf(prev);
                    return cycle[(idx + 1) % cycle.length];
                  })
                }
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  backingStyle !== 'off'
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isIndianMode ? 'Taal' : 'Groove'}:{' '}
                {activeBackingOptions.find((o) => o.id === backingStyle)?.shortLabel ?? 'Off'}
              </button>
              {isIndianMode && (
                <>
                  <button
                    type="button"
                    onClick={toggleTanpura}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                      tanpuraOn
                        ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Tanpura: {tanpuraOn ? saOption.shortLabel : 'Off'}
                  </button>
                  {onChangeSaPitchClass && (
                    <label className="col-span-2 flex min-h-[40px] items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
                      <span>Home Scale (Sa)</span>
                      <select
                        aria-label="Home Sa scale pitch"
                        value={saPitchClass}
                        onChange={(e) => onChangeSaPitchClass(Number(e.target.value))}
                        className="bg-transparent font-mono font-bold outline-none cursor-pointer"
                      >
                        {INDIAN_SA_OPTIONS.map((opt) => (
                          <option
                            key={opt.pitchClass}
                            value={opt.pitchClass}
                            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            {opt.fullLabel}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={cycleNoteLabelDisplay}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  showNoteNames
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Labels:{' '}
                {!showNoteNames
                  ? 'Off'
                  : noteLabelMode === 'sargam'
                    ? 'SaReGa'
                    : noteLabelMode === 'both'
                      ? 'C+Sa'
                      : 'ABC'}
              </button>
              <button
                type="button"
                onClick={() => setShowFingerGuide((v) => !v)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  showFingerGuide
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Finger Guide: {showFingerGuide ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setRecitationMode((prev) =>
                    prev === 'off' ? 'notes' : prev === 'notes' ? 'count' : 'off'
                  )
                }
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  recitationMode !== 'off'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Recite:{' '}
                {recitationMode === 'off'
                  ? 'Off'
                  : recitationMode === 'notes'
                    ? isIndianMode
                      ? 'Sargam'
                      : 'Notes'
                    : isIndianMode
                      ? 'Bols'
                      : '1-2-3-4'}
              </button>
              <button
                type="button"
                onClick={cycleKeyboardView}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {keyboardView === 'a3-d5'
                  ? 'Keys: A3–D5 (Wide)'
                  : keyboardView === 'fit'
                    ? 'Keys: Fit Song'
                    : 'Keys: All 61'}
              </button>
              {inputSource === 'midi' && midiState.hasHardwareDevice ? (
                <>
                  <button
                    type="button"
                    disabled={!midiState.hasOutputDevice}
                    onClick={() => setMidiOut(!midiState.midiOutEnabled)}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-45 ${
                      midiState.hasOutputDevice && midiState.midiOutEnabled
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Casio OUT: {midiState.hasOutputDevice && midiState.midiOutEnabled ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMidiShortcuts(!midiShortcutsEnabled)}
                    className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                      midiShortcutsEnabled
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Edge Keys: {midiShortcutsEnabled ? 'On' : 'Off'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowLandscapeControls(false);
                    onOpenCalibration();
                  }}
                  className={`${showFullscreenControl ? '' : 'col-span-2 '}min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer`}
                >
                  Mic Calibration
                </button>
              )}
              {showFullscreenControl && (
                <button
                  type="button"
                  onClick={() => {
                    void toggleFullscreen();
                    setShowLandscapeControls(false);
                  }}
                  className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                    isFullscreen
                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                handleRestart(true);
                setShowLandscapeControls(false);
              }}
              className="mt-auto w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart from Start
            </button>
          </div>
        </div>
      )}

      {/* Lesson Completion Modal — Balanced Zero-Scrollbar 2-Column Layout with Celebration Confetti */}
      {completionSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-5 overflow-hidden px-safe-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-complete-title"
        >
          {/* Joyful Confetti Celebration Shower */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {COMPLETION_CONFETTI.map((c, idx) => (
              <span
                key={idx}
                style={
                  {
                    left: c.left,
                    backgroundColor: c.color,
                    '--drift': c.drift,
                    '--spin': c.spin,
                    '--dur': c.dur,
                    '--delay': c.delay,
                  } as React.CSSProperties
                }
                className={`animate-confetti-fall absolute -top-4 ${
                  c.shape === 'dot' ? 'h-2.5 w-2.5 rounded-full' : 'h-3.5 w-1.5 rounded-xs'
                }`}
              />
            ))}
          </div>

          <div className="animate-modal-pop-in relative z-10 w-full max-w-md sm:max-w-xl landscape-phone:max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 landscape-phone:px-5 landscape-phone:py-3.5 shadow-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-12 landscape-phone:grid-cols-12 gap-4 sm:gap-6 landscape-phone:gap-5 items-center">
              {/* Left Column: Staggered Pop-In Stars, Title & Hairline-Divided Metrics */}
              <div className="sm:col-span-5 landscape-phone:col-span-5 flex flex-col items-center sm:items-start landscape-phone:items-start text-center sm:text-left landscape-phone:text-left min-w-0">
                <div className="flex items-center gap-2 text-amber-400">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      style={{ animationDelay: `${(s - 1) * 140}ms` }}
                      className={`h-7 w-7 landscape-phone:h-6 landscape-phone:w-6 ${
                        s <= completionSummary.stars
                          ? 'animate-star-pop fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                  ))}
                </div>

                <h2
                  id="lesson-complete-title"
                  className="mt-2 landscape-phone:mt-1.5 text-xl sm:text-2xl landscape-phone:text-lg font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  {completionSummary.stars === 3
                    ? 'Super Star!'
                    : completionSummary.stars === 2
                      ? 'Awesome Job!'
                      : lesson.isDrill
                        ? 'Drill Complete!'
                        : `${selectedDifficulty} Complete!`}
                </h2>
                <p className="mt-0.5 w-full truncate text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {lesson.title}
                </p>

                {completionSummary.examBand && (
                  <div
                    className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold ${
                      completionSummary.examBand === 'Retry'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5" />
                    <span>
                      {completionSummary.examBand === 'Retry'
                        ? 'Stage Exam: Score ≥ 80% to certify'
                        : `Stage ${baseLesson.stageId} Certified · ${completionSummary.examBand}!`}
                    </span>
                  </div>
                )}

                {checkpointMode && (
                  <div
                    className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold ${
                      practiceMode === 'practice' && completionSummary.accuracy >= 90
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {practiceMode === 'practice' && completionSummary.accuracy >= 90
                        ? 'Unit Checkpoint Cleared!'
                        : practiceMode !== 'practice'
                          ? 'Checkpoint needs ≥90% in Practice (timed) mode'
                          : 'Unit Checkpoint: Score ≥90% in time to master'}
                    </span>
                  </div>
                )}

                {masteryCompleted && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Award className="h-3.5 w-3.5" />
                    <span>
                      {isTwoHandLesson
                        ? 'Hands-Together Mastery Earned!'
                        : '3-Step Song Mastery Earned!'}
                    </span>
                  </div>
                )}

                {/* Clean Unboxed Hairline Guru Report Card Metrics */}
                <div className="mt-3.5 landscape-phone:mt-2.5 w-full grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 py-2.5 landscape-phone:py-2">
                  <div className="pr-3">
                    <div className="font-mono text-2xl landscape-phone:text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {completionSummary.accuracy}%
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Pitch Accuracy
                    </div>
                  </div>
                  <div className="pl-3">
                    <div className="font-mono text-2xl landscape-phone:text-xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
                      {completionSummary.firstTryCount}/{completionSummary.totalCount}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Clean Steps
                    </div>
                  </div>
                </div>

                {((completionSummary.goodHolds ?? 0) > 0 || (completionSummary.earlyHolds ?? 0) > 0) && (
                  <div className="mt-2 w-full flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    <span>
                      Full Holds:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {completionSummary.goodHolds ?? 0}
                      </strong>
                    </span>
                    <span>
                      Early Releases:{' '}
                      <strong className="text-amber-600 dark:text-amber-400">
                        {completionSummary.earlyHolds ?? 0}
                      </strong>
                    </span>
                  </div>
                )}

                {completionSummary.rhAccuracy !== undefined &&
                  completionSummary.lhAccuracy !== undefined && (
                    <div className="mt-2 w-full flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      <span>
                        Right Hand:{' '}
                        <strong className="text-sky-600 dark:text-sky-400">
                          {completionSummary.rhAccuracy}%
                        </strong>
                      </span>
                      <span>
                        Left Hand:{' '}
                        <strong className="text-amber-600 dark:text-amber-400">
                          {completionSummary.lhAccuracy}%
                        </strong>
                      </span>
                    </div>
                  )}

                {completionSummary.trickyMeasures.length > 0 && (
                  <div className="mt-2.5 w-full flex flex-wrap items-center justify-between gap-2 text-xs text-amber-700 dark:text-amber-300">
                    <span className="truncate">
                      Weakest Bars:{' '}
                      <strong className="font-mono">
                        {completionSummary.trickyMeasures.map((m) => `M${m}`).join(', ')}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleLoopTrickyMeasures(completionSummary.trickyMeasures)}
                      className="inline-flex items-center gap-1 font-semibold underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Repeat className="h-3 w-3" />
                      Fix Weakest Bars
                    </button>
                  </div>
                )}
              </div>

              {/* Right Column: Action Hierarchy */}
              <div className="sm:col-span-7 landscape-phone:col-span-7 flex flex-col gap-2.5 landscape-phone:gap-2 min-w-0">
                {isTwoHandLesson && masteryStage === 2 ? (
                  <button
                    type="button"
                    onClick={() => enterMasteryStage(3)}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <span>Right Hand Done → Practice Left Hand</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : isTwoHandLesson && masteryStage === 3 ? (
                  <button
                    type="button"
                    onClick={() => enterMasteryStage(4)}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <span>Left Hand Done → Combine Both Hands (75%)</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : isTwoHandLesson && masteryStage === 4 ? (
                  <button
                    type="button"
                    onClick={() => enterMasteryStage(5)}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <span>Slow Both Done → Perform at Full Tempo</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : !isTwoHandLesson && masteryStage === 2 ? (
                  <button
                    type="button"
                    onClick={() => enterMasteryStage(3)}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <span>Step 2 Done → Start Step 3 (Full Tempo)</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : isTwoHandLesson && handFilter === 'right' ? (
                  <button
                    type="button"
                    onClick={() => launchHandFocusRun('left', 0.75)}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <span>Right Hand Done → Practice Left Hand</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : isTwoHandLesson && handFilter === 'left' ? (
                  <button
                    type="button"
                    onClick={() => launchHandFocusRun('both', 0.75)}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <span>Left Hand Done → Combine Both Hands (75%)</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : rescueSourceLesson && onReturnFromRescue ? (
                  <button
                    type="button"
                    onClick={onReturnFromRescue}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <span className="truncate">
                      Rescue Mastered → Return to {rescueSourceLesson.lesson.title}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : lesson.isDrill && onGenerateNextDrill ? (
                  <button
                    type="button"
                    onClick={onGenerateNextDrill}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    <span>Generate Next Fresh Drill</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : guidedNextStep ? (
                  <button
                    type="button"
                    onClick={guidedNextStep.onLaunch}
                    className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    <span className="truncate">Continue Path: {guidedNextStep.label}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : (
                  nextLesson && (
                    <button
                      type="button"
                      onClick={() => onSelectLesson(nextLesson)}
                      className="w-full min-h-[46px] landscape-phone:min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm landscape-phone:text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                    >
                      <span className="truncate">Next: {nextLesson.title}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>
                  )
                )}

                {nextDifficultyTier && (
                  <button
                    type="button"
                    onClick={() => setSelectedDifficulty(nextDifficultyTier)}
                    className={`w-full min-h-[44px] landscape-phone:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 text-sm landscape-phone:text-xs font-semibold transition-colors cursor-pointer ${getDifficultyBadgeClasses(
                      nextDifficultyTier
                    )}`}
                  >
                    <ArrowUp className="h-3.5 w-3.5 shrink-0" />
                    <span>Level Up: Try {nextDifficultyTier} Arrangement</span>
                  </button>
                )}

                {!rescueSourceLesson && completionSummary.trickyMeasures.length > 0 && (
                  <button
                    type="button"
                    disabled={isGeneratingRescue}
                    onClick={() => void handleLaunchAdaptiveRescue(completionSummary.trickyMeasures)}
                    className="w-full min-h-[42px] landscape-phone:min-h-[38px] inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/45 bg-sky-500/10 px-4 text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingRescue ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                        <span>Building Targeted Rescue Drill…</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Adaptive Micro-Drill Rescue · Bar
                          {completionSummary.trickyMeasures.length > 1 ? 's' : ''}{' '}
                          {completionSummary.trickyMeasures.slice(0, 3).join(', ')}
                        </span>
                      </>
                    )}
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleRestart(true)}
                    className="min-h-[42px] landscape-phone:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 text-xs sm:text-sm landscape-phone:text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span>Practice Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExitStudio}
                    className="min-h-[42px] landscape-phone:min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 px-3 text-xs sm:text-sm landscape-phone:text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {lesson.isDrill ? 'Back to Drills' : 'All Lessons'}
                  </button>
                </div>
              </div>
            </div>

            <GemmaPracticeCoachCard
              requestPayload={{
                lessonTitle: lesson.title,
                learningStyle,
                difficulty: selectedDifficulty,
                accuracy: completionSummary.accuracy,
                mistakes: mistakeCount,
                stars: completionSummary.stars,
                trickyMeasures: completionSummary.trickyMeasures,
                handFilter,
                speed,
                tempoBpm: lesson.tempoBpm,
                keyOrScale: isIndianMode
                  ? `${getIndianSaOption(saPitchClass).shortLabel} ${lesson.indianMeta?.thaat ?? 'Bilawal'}`
                  : lesson.keySignature ?? 'C Major',
                isTwoHandLesson,
                rhAccuracy: completionSummary.rhAccuracy,
                lhAccuracy: completionSummary.lhAccuracy,
              }}
              onRunAction={(actionType) => {
                if (actionType === 'loop-tricky' && completionSummary.trickyMeasures.length > 0) {
                  handleLoopTrickyMeasures(completionSummary.trickyMeasures);
                  return;
                }
                if (actionType === 'slow-hands' && isTwoHandLesson) {
                  enterMasteryStage(2);
                  return;
                }
                if (actionType === 'full-tempo') {
                  setSpeed(1);
                  handleRestart(true);
                  return;
                }
                if (actionType === 'next-lesson') {
                  if (guidedNextStep) {
                    guidedNextStep.onLaunch();
                  } else if (nextLesson) {
                    onSelectLesson(nextLesson);
                  } else {
                    handleExitStudio();
                  }
                  return;
                }
                handleRestart(true);
              }}
            />
          </div>
        </div>
      )}

      {isTwoHandLesson && (
        <HandsSeparateGuideModal
          open={showHandsGuide}
          onClose={() => setShowHandsGuide(false)}
          activeStep={masteryStage}
          songTitle={lesson.title}
          maxMeasure={maxMeasure}
          onJumpToStep={(st) => enterMasteryStage(st)}
          onLoopFirstTwoMeasures={() => {
            enterMasteryStage(4);
            setSpeed(0.5);
            setLoopStart(1);
            setLoopEnd(Math.min(2, maxMeasure));
            setLoopMode('range');
          }}
          onStartDuetLeftHand={() => {
            enterMasteryStage(3);
            toggleAutoPlayOtherHand(true);
          }}
        />
      )}

      <StudioLiveCoachDrawer
        open={showLiveCoach}
        onClose={() => setShowLiveCoach(false)}
        lessonTitle={lesson.title}
        learningStyle={isIndianMode ? 'indian' : 'western'}
        keyOrScale={
          isIndianMode
            ? `${getIndianSaOption(saPitchClass).shortLabel} ${lesson.indianMeta?.thaat ?? 'Bilawal'}`
            : lesson.keySignature ?? 'C Major'
        }
        currentMeasure={activeStep?.measure ?? 1}
        totalMeasures={maxMeasure}
        upcomingSummary={buildPassageSummary([activeStep?.measure ?? 1])}
        handFilter={handFilter}
        speed={speed}
        tempoBpm={lesson.tempoBpm}
        isTwoHandLesson={isTwoHandLesson}
        trickyMeasures={Array.from(trickyMeasuresRef.current).sort((a, b) => a - b)}
        onExecuteStudioAction={handleStudioCoachAction}
        isLaunchingMicroDrill={isGeneratingRescue}
      />
    </div>
  );
};
