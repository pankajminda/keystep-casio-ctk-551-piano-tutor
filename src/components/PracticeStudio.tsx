import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  Hand as HandIcon,
  Maximize,
  Maximize2,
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
  Star,
  Volume2,
  X,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { pitchEngine } from '../audio/pitchEngine';
import { getLessonCTKSetup } from '../data/ctk551Manual';
import { getNextLesson } from '../data/curriculum';
import { useFullscreen, usePWAInstall } from '../hooks/usePWAInstall';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  CalibrationProfile,
  DetectedPitchFrame,
  HandFilter,
  InputSource,
  Lesson,
  LessonStep,
  PracticeMode,
  VisualMode,
} from '../types/music';
import {
  CTK551_WHITE_KEY_COUNT,
  getWhiteUnitRange,
  midiToNoteName,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';
import { FallingNotesView } from './FallingNotesView';
import { HandFingerGuide } from './HandFingerGuide';
import { SheetMusicView } from './SheetMusicView';

interface PracticeStudioProps {
  lesson: Lesson;
  calibration: CalibrationProfile;
  initialInputSource: InputSource;
  onExit: () => void;
  onOpenCalibration: () => void;
  onUpdateTranspose: (semitones: number) => void;
  onSelectLesson: (lesson: Lesson) => void;
  onLessonComplete: (
    lessonId: string,
    accuracy: number,
    trickyMeasures: number[],
    elapsedMinutes: number
  ) => void;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
  onGenerateNextDrill?: () => void;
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

export const PracticeStudio: React.FC<PracticeStudioProps> = ({
  lesson,
  calibration,
  initialInputSource,
  onExit,
  onOpenCalibration,
  onUpdateTranspose,
  onSelectLesson,
  onLessonComplete,
  onLogPracticeTime,
  onGenerateNextDrill,
}) => {
  // Keep phone screen awake while resting on the CTK-551 music stand
  useWakeLock(true);
  const { isSupported: fullscreenSupported, isFullscreen, toggleFullscreen } = useFullscreen();
  const { isFullscreenPWA } = usePWAInstall();
  const showFullscreenControl = fullscreenSupported && !isFullscreenPWA;

  const [visualMode, setVisualMode] = useState<VisualMode>('sheet');
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('wait');
  const [inputSource, setInputSource] = useState<InputSource>(initialInputSource);
  const [handFilter, setHandFilter] = useState<HandFilter>(lesson.defaultHands);
  const [speed, setSpeed] = useState<0.5 | 0.75 | 1>(1);
  const [showNoteNames, setShowNoteNames] = useState(true);
  const [showFingerGuide, setShowFingerGuide] = useState(true);
  const [full61Keys, setFull61Keys] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [showLandscapeControls, setShowLandscapeControls] = useState(false);
  const [showCTKSetup, setShowCTKSetup] = useState(false);
  const [suspectedTransposeDelta, setSuspectedTransposeDelta] = useState<number | null>(null);
  const recentMismatchDeltasRef = useRef<number[]>([]);

  const ctkSetup = useMemo(() => getLessonCTKSetup(lesson), [lesson]);

  // Loop A-B state
  const maxMeasure = useMemo(
    () => Math.max(...lesson.steps.map((s) => s.measure), 1),
    [lesson.steps]
  );
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStart, setLoopStart] = useState(1);
  const [loopEnd, setLoopEnd] = useState(Math.min(2, maxMeasure));

  // Playback & scoring state
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);
  const [isPlayAlongRunning, setIsPlayAlongRunning] = useState(false);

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
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);

  // Accuracy tracking
  const sessionStartRef = useRef<number>(Date.now());
  const loggedCompletionRef = useRef<boolean>(false);
  const hadErrorOnStepRef = useRef<Set<string>>(new Set());
  const trickyMeasuresRef = useRef<Set<number>>(new Set());
  const [mistakeCount, setMistakeCount] = useState(0);
  const [completionSummary, setCompletionSummary] = useState<{
    accuracy: number;
    stars: 1 | 2 | 3;
    trickyMeasures: number[];
    firstTryCount: number;
    totalCount: number;
  } | null>(null);

  // Reset state cleanly when lesson changes
  useEffect(() => {
    setHandFilter(lesson.defaultHands);
    setActiveStepIdx(0);
    setCurrentBeat(0);
    setIsPlayingDemo(false);
    setIsPlayAlongRunning(false);
    setCompletedStepIds(new Set());
    setMatchedChordMidis([]);
    setErrorStepId(null);
    setLoopEnabled(false);
    setLoopStart(1);
    const maxM = Math.max(...lesson.steps.map((s) => s.measure), 1);
    setLoopEnd(Math.min(2, maxM));
    setCompletionSummary(null);
    hadErrorOnStepRef.current = new Set();
    trickyMeasuresRef.current = new Set();
    setMistakeCount(0);
    sessionStartRef.current = Date.now();
    loggedCompletionRef.current = false;
  }, [lesson]);

  // Filter steps that actually contain notes for the currently selected hand
  const getTargetNotesForStep = useCallback(
    (step: LessonStep | undefined) => {
      if (!step) return [];
      if (handFilter === 'both') return step.notes;
      return step.notes.filter((n) => n.hand === handFilter);
    },
    [handFilter]
  );

  // Find next valid step index honoring hand filter and Loop A-B
  const findNextStepIndex = useCallback(
    (fromIdx: number): number | 'complete' | 'loop' => {
      for (let i = fromIdx; i < lesson.steps.length; i++) {
        const s = lesson.steps[i];
        if (loopEnabled && s.measure > loopEnd) {
          return 'loop';
        }
        if (loopEnabled && s.measure < loopStart) {
          continue;
        }
        if (getTargetNotesForStep(s).length > 0) {
          return i;
        }
      }
      return loopEnabled ? 'loop' : 'complete';
    },
    [lesson.steps, loopEnabled, loopStart, loopEnd, getTargetNotesForStep]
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

  // Compute keyboard view range (Smart Focus Zoom vs Full 61 Keys)
  const viewRange: [number, number] = useMemo(() => {
    if (full61Keys) return [0, CTK551_WHITE_KEY_COUNT];
    return getWhiteUnitRange(lesson.range[0], lesson.range[1]);
  }, [full61Keys, lesson.range]);

  // Advance step in Wait Mode or Play Along
  const advanceFromCurrentStep = useCallback(() => {
    if (!activeStep) return;

    setCompletedStepIds((prev) => {
      const next = new Set(prev);
      next.add(activeStep.id);
      return next;
    });
    setMatchedChordMidis([]);
    setErrorStepId(null);

    const nextIdx = findNextStepIndex(activeStepIdx + 1);
    if (nextIdx === 'loop') {
      const loopFirst = findNextStepIndex(0);
      const target = typeof loopFirst === 'number' ? loopFirst : 0;
      setActiveStepIdx(target);
      setCurrentBeat(lesson.steps[target]?.beat ?? 0);
      setFeedbackHint({ kind: 'matched', message: `Looping measures M${loopStart}–M${loopEnd}` });
      return;
    }

    if (nextIdx === 'complete') {
      const playableSteps = lesson.steps.filter((s) => getTargetNotesForStep(s).length > 0);
      const totalCount = Math.max(1, playableSteps.length);
      const errCount = hadErrorOnStepRef.current.size;
      const firstTryCount = Math.max(0, totalCount - errCount);
      const accuracy = Math.round((firstTryCount / totalCount) * 100);
      const stars: 1 | 2 | 3 = accuracy >= 92 ? 3 : accuracy >= 78 ? 2 : 1;
      const tricky = Array.from(trickyMeasuresRef.current).sort((a, b) => a - b);
      const elapsedMinutes = (Date.now() - sessionStartRef.current) / 60000;

      setIsPlayAlongRunning(false);
      setCompletionSummary({
        accuracy,
        stars,
        trickyMeasures: tricky,
        firstTryCount,
        totalCount,
      });
      pitchEngine.muteFor(1200);
      pianoSynth.playSuccessChime();
      loggedCompletionRef.current = true;
      onLessonComplete(lesson.id, accuracy, tricky, elapsedMinutes);
      return;
    }

    setActiveStepIdx(nextIdx);
    setCurrentBeat(lesson.steps[nextIdx]?.beat ?? 0);
  }, [
    activeStep,
    activeStepIdx,
    findNextStepIndex,
    getTargetNotesForStep,
    lesson.id,
    lesson.steps,
    loopEnd,
    loopStart,
    onLessonComplete,
  ]);

  // Keep refs fresh for high-frequency microphone callback
  const stateRef = useRef({
    activeStep,
    targetMidis,
    practiceMode,
    isPlayingDemo,
    completionSummary,
    advanceFromCurrentStep,
  });

  useEffect(() => {
    stateRef.current = {
      activeStep,
      targetMidis,
      practiceMode,
      isPlayingDemo,
      completionSummary,
      advanceFromCurrentStep,
    };
    pitchEngine.setExpectedMidis(targetMidis);
  }, [
    activeStep,
    targetMidis,
    practiceMode,
    isPlayingDemo,
    completionSummary,
    advanceFromCurrentStep,
  ]);

  // Cooldown ref so holding a single note doesn't double-trigger consecutive identical notes
  const lastAdvanceAtRef = useRef<number>(0);
  const lastMatchedMidiRef = useRef<number | null>(null);
  const releasedSinceMatchRef = useRef<boolean>(true);
  const touchChordBufferRef = useRef<Set<number>>(new Set());

  const evaluatePlayedPitch = useCallback(
    (midi: number, isOnset: boolean, fromTouch = false) => {
      const {
        activeStep: curStep,
        targetMidis: expected,
        isPlayingDemo: demo,
        completionSummary: done,
        advanceFromCurrentStep: advance,
      } = stateRef.current;

      if (!curStep || demo || done || expected.length === 0) return;

      const now = performance.now();
      if (!fromTouch && now - lastAdvanceAtRef.current < 150) return;

      // Single-note step
      if (expected.length === 1) {
        const wanted = expected[0];
        if (midi === wanted) {
          // For consecutive identical notes on mic, require either a fresh onset or brief release
          const isRepeated = lastMatchedMidiRef.current === wanted;
          if (!fromTouch && isRepeated && !isOnset && !releasedSinceMatchRef.current) {
            return;
          }
          lastAdvanceAtRef.current = now;
          lastMatchedMidiRef.current = wanted;
          releasedSinceMatchRef.current = false;
          recentMismatchDeltasRef.current = [];
          setSuspectedTransposeDelta(null);
          setFeedbackHint({
            kind: 'matched',
            message: `Nice! Matched ${midiToNoteName(wanted)}`,
          });
          advance();
        } else if (isOnset || fromTouch) {
          hadErrorOnStepRef.current.add(curStep.id);
          setMistakeCount(hadErrorOnStepRef.current.size);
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
            advance();
          } else {
            setFeedbackHint({
              kind: 'chord',
              message: `${matched.length} of ${expected.length} notes held — add remaining target key(s)`,
            });
          }
        } else {
          hadErrorOnStepRef.current.add(curStep.id);
          setMistakeCount(hadErrorOnStepRef.current.size);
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
          if (!frame.active) {
            releasedSinceMatchRef.current = true;
            return;
          }

          const {
            activeStep: curStep,
            targetMidis: expected,
            isPlayingDemo: demo,
            completionSummary: done,
            advanceFromCurrentStep: advance,
          } = stateRef.current;

          if (!curStep || demo || done || expected.length === 0) return;

          if (expected.length >= 2) {
            setMatchedChordMidis(frame.chordMatchedMidis);
            const now = performance.now();
            if (frame.chordMatched && now - lastAdvanceAtRef.current > 240) {
              lastAdvanceAtRef.current = now;
              releasedSinceMatchRef.current = false;
              setFeedbackHint({
                kind: 'matched',
                message: `Harmony matched! (${expected.map((m) => midiToNoteName(m)).join(' + ')})`,
              });
              advance();
            } else if (frame.chordMatchedMidis.length > 0) {
              setFeedbackHint({
                kind: 'chord',
                message: `Heard ${frame.chordMatchedMidis
                  .map((m) => midiToNoteName(m))
                  .join(' + ')} — hold all ${expected.length} keys together`,
              });
            }
          } else if (frame.midi !== null) {
            evaluatePlayedPitch(frame.midi, frame.isOnset, false);
          }
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      );
      pitchEngine.setExpectedMidis(targetMidis);
      setMicActive(true);
    } catch (err) {
      setMicActive(false);
      setMicError(
        err instanceof Error
          ? err.message
          : 'Could not access microphone. Switch to Touch Mode or check browser permissions.'
      );
    }
  }, [
    calibration.sensitivityThreshold,
    calibration.toleranceCents,
    calibration.transposeSemitones,
    evaluatePlayedPitch,
    targetMidis,
  ]);

  useEffect(() => {
    pitchEngine.setTransposeSemitones(calibration.transposeSemitones);
  }, [calibration.transposeSemitones]);

  useEffect(() => {
    if (inputSource === 'mic') {
      void startMicListener();
    } else {
      pitchEngine.stop();
      setMicActive(false);
      setLiveFrame(null);
    }
    return () => {
      pitchEngine.stop();
    };
  }, [inputSource, startMicListener]);

  // Mute mic during Demo Listen so phone speaker never triggers false notes
  useEffect(() => {
    pitchEngine.setMutedIndefinitely(isPlayingDemo);
  }, [isPlayingDemo]);

  // Demo Listen playback loop
  useEffect(() => {
    if (!isPlayingDemo) return;

    let cancelled = false;
    let rafId = 0;
    const effectiveBpm = lesson.tempoBpm * speed;
    const beatsPerSec = effectiveBpm / 60;
    const startStep = lesson.steps[activeStepIdx] ?? lesson.steps[0];
    const startBeat = startStep ? startStep.beat : 0;
    const startTime = performance.now();
    const playedStepIndices = new Set<number>();

    const lastStep = lesson.steps[lesson.steps.length - 1];
    const endBeat = lastStep ? lastStep.beat + lastStep.duration : 0;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - startTime) / 1000;
      const beatNow = startBeat + elapsedSec * beatsPerSec;
      setCurrentBeat(beatNow);

      for (let i = 0; i < lesson.steps.length; i++) {
        const s = lesson.steps[i];
        if (s.beat >= startBeat - 0.01 && s.beat <= beatNow && !playedStepIndices.has(i)) {
          playedStepIndices.add(i);
          setActiveStepIdx(i);
          const notesToPlay = getTargetNotesForStep(s);
          if (notesToPlay.length > 0) {
            const durSec = Math.max(0.2, (s.duration / beatsPerSec) * 0.92);
            pianoSynth.playChord(
              notesToPlay.map((n) => n.midi),
              durSec,
              0.78
            );
          }
        }
      }

      if (beatNow >= endBeat + 0.3) {
        setIsPlayingDemo(false);
        setActiveStepIdx(0);
        setCurrentBeat(0);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [isPlayingDemo, lesson.steps, lesson.tempoBpm, speed, activeStepIdx, getTargetNotesForStep]);

  // Play Along real-time metronome / beat advancement loop
  useEffect(() => {
    if (practiceMode !== 'playAlong' || !isPlayAlongRunning || isPlayingDemo) return;

    let cancelled = false;
    let rafId = 0;
    const effectiveBpm = lesson.tempoBpm * speed;
    const beatsPerSec = effectiveBpm / 60;
    const startBeat = lesson.steps[activeStepIdx]?.beat ?? 0;
    const startTime = performance.now();
    let lastMetroBeat = Math.floor(startBeat) - 1;
    const beatsPerMeasure = lesson.timeSignature[0];

    const lastStep = lesson.steps[lesson.steps.length - 1];
    const endBeat = lastStep ? lastStep.beat + lastStep.duration : 0;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - startTime) / 1000;
      const beatNow = startBeat + elapsedSec * beatsPerSec;
      setCurrentBeat(beatNow);

      // Metronome click with brief 85ms mic gate to prevent self-hearing
      const wholeBeat = Math.floor(beatNow);
      if (metronomeOn && wholeBeat > lastMetroBeat) {
        lastMetroBeat = wholeBeat;
        pitchEngine.muteFor(85);
        pianoSynth.playMetronomeClick(wholeBeat % beatsPerMeasure === 0);
      }

      // Sync active step index with beat
      for (let i = lesson.steps.length - 1; i >= 0; i--) {
        if (beatNow >= lesson.steps[i].beat) {
          if (i !== activeStepIdx) {
            setActiveStepIdx(i);
          }
          break;
        }
      }

      if (beatNow >= endBeat + 0.25) {
        setIsPlayAlongRunning(false);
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
    lesson.steps,
    lesson.tempoBpm,
    lesson.timeSignature,
    speed,
    metronomeOn,
    activeStepIdx,
  ]);

  // Touch / Mouse virtual Casio key press handler
  const handleVirtualKeyPress = useCallback(
    (midi: number) => {
      // Mute mic briefly if mic happens to be active so virtual preview never self-triggers
      if (inputSource === 'mic') {
        pitchEngine.muteFor(650);
      }
      pianoSynth.playNote(midi, 0.75, 0.8);
      setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
      if (inputSource === 'touch') {
        evaluatePlayedPitch(midi, true, true);
      }
    },
    [inputSource, evaluatePlayedPitch]
  );

  const handleVirtualKeyRelease = useCallback((midi: number) => {
    setPressedMidis((prev) => prev.filter((m) => m !== midi));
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
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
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
      setIsPlayingDemo(false);
      setIsPlayAlongRunning(false);
      if (forceFromStart && loopEnabled) {
        setLoopEnabled(false);
      }
      const startIdx = !forceFromStart && loopEnabled ? findNextStepIndex(0) : 0;
      const safeIdx = typeof startIdx === 'number' ? startIdx : 0;
      setActiveStepIdx(safeIdx);
      setCurrentBeat(lesson.steps[safeIdx]?.beat ?? 0);
      setCompletedStepIds(new Set());
      setMatchedChordMidis([]);
      setErrorStepId(null);
      setCompletionSummary(null);
      hadErrorOnStepRef.current = new Set();
      trickyMeasuresRef.current = new Set();
      setMistakeCount(0);
      recentMismatchDeltasRef.current = [];
      setSuspectedTransposeDelta(null);
      lastMatchedMidiRef.current = null;
      releasedSinceMatchRef.current = true;
      touchChordBufferRef.current.clear();
      sessionStartRef.current = Date.now();
      loggedCompletionRef.current = false;
      setFeedbackHint({
        kind: 'idle',
        message: 'Fresh start — play the highlighted key(s) from the beginning',
      });
    },
    [findNextStepIndex, lesson.steps, loopEnabled, onLogPracticeTime]
  );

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
    setLoopEnabled(true);
    setCompletionSummary(null);
    const firstIdx = lesson.steps.findIndex((s) => s.measure >= minM);
    const safeIdx = firstIdx >= 0 ? firstIdx : 0;
    setActiveStepIdx(safeIdx);
    setCurrentBeat(lesson.steps[safeIdx]?.beat ?? 0);
    setCompletedStepIds(new Set());
    hadErrorOnStepRef.current = new Set();
    trickyMeasuresRef.current = new Set();
    setMistakeCount(0);
  };

  const nextLesson = getNextLesson(lesson.id);
  const progressPct = Math.round((completedStepIds.size / Math.max(1, lesson.steps.length)) * 100);
  const micLevelPct = Math.min(100, Math.round(((liveFrame?.rms ?? 0) / 0.1) * 100));

  return (
    <div className="min-h-screen landscape-phone:h-[100dvh] landscape-phone:min-h-0 landscape-phone:overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Compact Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-safe shrink-0">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 py-2 landscape-phone:py-1 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleExitStudio}
              aria-label="Back to curriculum"
              className="flex h-11 w-11 landscape-phone:h-9 landscape-phone:w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5 landscape-phone:h-4 landscape-phone:w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base landscape-phone:text-xs font-bold truncate text-slate-900 dark:text-white">
                {lesson.title}
              </h1>
              <div className="flex items-center gap-2 text-[11px] landscape-phone:text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>
                  {Math.min(activeStepIdx + 1, lesson.steps.length)}/{lesson.steps.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>M{activeStep?.measure ?? 1}</span>
                <span aria-hidden="true">·</span>
                <span>{Math.round(lesson.tempoBpm * speed)} BPM</span>
              </div>
            </div>
          </div>

          {/* Mobile Landscape Inline Target & Live Pitch Strip (replaces tall banner to save vertical space) */}
          <div className="hidden landscape-phone:flex items-center gap-2.5 min-w-0 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
              {targetNotes.length > 0
                ? targetNotes.map((n) => `${midiToNoteName(n.midi, n.preferFlat)}·F${n.finger}`).join(' + ')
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
              {inputSource === 'mic'
                ? liveFrame?.active && liveFrame.noteName
                  ? liveFrame.noteName
                  : 'Listening'
                : 'Touch'}
            </span>
          </div>

          {/* Primary Visual & Input Toggles */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Sheet Music vs Falling Notes Toggle */}
            <div
              className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 landscape-phone:p-0.5"
              role="group"
              aria-label="Notation view mode"
            >
              <button
                type="button"
                onClick={() => setVisualMode('sheet')}
                className={`min-h-[36px] landscape-phone:min-h-[32px] px-2.5 sm:px-3 landscape-phone:px-2 rounded-lg text-xs landscape-phone:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  visualMode === 'sheet'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Sheet<span className="landscape-phone:hidden"> Music</span>
              </button>
              <button
                type="button"
                onClick={() => setVisualMode('falling')}
                className={`min-h-[36px] landscape-phone:min-h-[32px] px-2.5 sm:px-3 landscape-phone:px-2 rounded-lg text-xs landscape-phone:text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  visualMode === 'falling'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Falling<span className="landscape-phone:hidden"> Notes</span>
              </button>
            </div>

            {/* Quick Demo Listen & 1-Tap Restart buttons visible directly in landscape-phone */}
            <button
              type="button"
              onClick={() => {
                setIsPlayAlongRunning(false);
                setIsPlayingDemo((p) => !p);
              }}
              aria-label={isPlayingDemo ? 'Stop demo' : 'Play demo'}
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

            {/* Mic vs Touch Mode Switcher */}
            <button
              type="button"
              onClick={() => setInputSource((prev) => (prev === 'mic' ? 'touch' : 'mic'))}
              className={`inline-flex min-h-[40px] landscape-phone:min-h-[36px] items-center gap-1.5 rounded-xl border px-3 landscape-phone:px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                inputSource === 'mic'
                  ? micActive
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {inputSource === 'mic' ? (
                <>
                  {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  <span className="hidden sm:inline landscape-phone:hidden">{micActive ? 'Mic Live' : 'Mic Off'}</span>
                </>
              ) : (
                <>
                  <Piano className="h-4 w-4 text-sky-500" />
                  <span className="hidden sm:inline landscape-phone:hidden">Touch Keys</span>
                </>
              )}
            </button>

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

      {/* Secondary Practice Controls Toolbar (collapsed into slide-over drawer in mobile landscape) */}
      <div className="landscape-phone:hidden border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          {/* Left: Transport + Practice Mode */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Wait Mode / Play Along */}
            <div className="flex items-center rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setPracticeMode('wait');
                  setIsPlayAlongRunning(false);
                }}
                className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  practiceMode === 'wait'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Wait Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  setPracticeMode('playAlong');
                  setIsPlayingDemo(false);
                }}
                className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  practiceMode === 'playAlong'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Play Along
              </button>
            </div>

            {practiceMode === 'playAlong' && (
              <button
                type="button"
                onClick={() => setIsPlayAlongRunning((r) => !r)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                {isPlayAlongRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlayAlongRunning ? 'Pause' : 'Start Tempo'}
              </button>
            )}

            {/* Demo Listen */}
            <button
              type="button"
              onClick={() => {
                setIsPlayAlongRunning(false);
                setIsPlayingDemo((p) => !p);
              }}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isPlayingDemo
                  ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isPlayingDemo ? <Pause className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {isPlayingDemo ? 'Stop Demo' : 'Demo Listen'}
            </button>

            <button
              type="button"
              onClick={() => handleRestart(true)}
              aria-label="Restart lesson from start"
              title="Restart from start with clean accuracy (Shortcut: R)"
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                mistakeCount > 0
                  ? 'border-amber-500/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restart</span>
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

            {/* Loop A-B Toggle */}
            <div className="flex items-center gap-1 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2 py-0.5">
              <button
                type="button"
                onClick={() => setLoopEnabled((v) => !v)}
                className={`inline-flex min-h-[32px] items-center gap-1 text-xs font-medium cursor-pointer ${
                  loopEnabled ? 'text-sky-600 dark:text-sky-400 font-semibold' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                Loop
              </button>
              {loopEnabled && (
                <div className="flex items-center gap-1 font-mono text-[11px] pl-1 border-l border-slate-200 dark:border-slate-800">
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

            {/* Metronome */}
            <button
              type="button"
              onClick={() => setMetronomeOn((m) => !m)}
              title="Toggle metronome click"
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer ${
                metronomeOn
                  ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Music2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Metronome</span>
            </button>

            {/* Note Labels Toggle */}
            <button
              type="button"
              onClick={() => setShowNoteNames((v) => !v)}
              title="Toggle note name labels"
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer ${
                showNoteNames
                  ? 'border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Notes</span>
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

            {/* Smart Zoom vs Full 61 Keys */}
            <button
              type="button"
              onClick={() => setFull61Keys((v) => !v)}
              title="Toggle between Smart Focus Zoom and full 61-key Casio CTK-551 view"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {full61Keys ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{full61Keys ? 'Zoom Focus' : 'All 61 Keys'}</span>
            </button>

            {/* Mic Calibration Shortcut */}
            <button
              type="button"
              onClick={onOpenCalibration}
              title="Calibrate Casio CTK-551 microphone settings"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Mic Setup</span>
            </button>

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
                            .map((n) => `${midiToNoteName(n.midi, n.preferFlat)} (F${n.finger})`)
                            .join(' + ')
                        : 'Rest'}
                    </span>
                  </span>
                  {activeStep?.cue && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 font-normal">
                        {activeStep.cue}
                      </span>
                    </>
                  )}
                </div>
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
                    {isPlayingDemo
                      ? 'Demo Listen active — microphone scoring paused to avoid speaker echo'
                      : feedbackHint.message}
                  </p>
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
                </div>
              </div>
            </div>

            {/* Right: Live Mic Pitch & Level Readout OR Touch Mode Hint */}
            <div className="flex items-center gap-4 shrink-0 border-t md:border-t-0 pt-2 md:pt-0 border-slate-100 dark:border-slate-800">
              {inputSource === 'mic' ? (
                micError ? (
                  <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
                    <MicOff className="h-4 w-4 shrink-0" />
                    <span className="max-w-[200px] truncate">{micError}</span>
                    <button
                      type="button"
                      onClick={() => setInputSource('touch')}
                      className="font-semibold underline cursor-pointer"
                    >
                      Use Touch
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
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
                        {liveFrame?.active && liveFrame.frequency
                          ? `${liveFrame.frequency.toFixed(1)} Hz`
                          : 'Listening'}
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Touch Practice Mode · Tap keys below or use keyboard <span className="font-mono">A–K</span>
                </div>
              )}
            </div>
          </div>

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
          {/* Compact Floating Dual-Hand Finger Guide Overlay for Mobile Landscape */}
          {showFingerGuide && (
            <div className="hidden landscape-phone:block absolute top-1.5 right-2 z-20 pointer-events-none">
              <HandFingerGuide
                targetNotes={targetNotes}
                nextNotes={nextTargetNotes}
                matchedMidis={matchedChordMidis}
                justMatched={false}
                handFilter={handFilter}
                lessonHasLeft={lessonHasLeft}
                lessonHasRight={lessonHasRight}
                compact={true}
              />
            </div>
          )}

          {visualMode === 'sheet' ? (
            <div className="flex-1 min-h-0 flex flex-col justify-center">
              <SheetMusicView
                lesson={lesson}
                activeStepIndex={activeStepIdx}
                handFilter={handFilter}
                completedStepIds={completedStepIds}
                errorStepId={errorStepId}
                showNoteNames={showNoteNames}
                loopRange={loopEnabled ? [loopStart, loopEnd] : null}
                onSelectStep={(idx) => {
                  setActiveStepIdx(idx);
                  setCurrentBeat(lesson.steps[idx]?.beat ?? 0);
                }}
              />
              {/* Compact coaching tip below staff (accessible inside Controls drawer in mobile landscape) */}
              <div className="landscape-phone:hidden px-4 py-2 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-4">
                <span>
                  <strong className="text-slate-800 dark:text-slate-200 font-semibold">
                    Coach Tip:
                  </strong>{' '}
                  {lesson.tip}
                </span>
                <span className="hidden md:inline font-mono text-[11px] text-slate-400 shrink-0">
                  Click any note on the staff to jump
                </span>
              </div>
            </div>
          ) : (
            <FallingNotesView
              lesson={lesson}
              viewRange={viewRange}
              currentBeat={currentBeat}
              activeStepIndex={activeStepIdx}
              handFilter={handFilter}
              completedStepIds={completedStepIds}
              showNoteNames={showNoteNames}
            />
          )}

          {/* CTK-551 Style Dual-Hand Finger Guide Strip (Portrait & Desktop) */}
          {showFingerGuide && (
            <div className="landscape-phone:hidden">
              <HandFingerGuide
                targetNotes={targetNotes}
                nextNotes={nextTargetNotes}
                matchedMidis={matchedChordMidis}
                justMatched={false}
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
            matchedMidis={matchedChordMidis}
            detectedMidi={liveFrame?.active ? liveFrame.midi : null}
            isWrongPitch={feedbackHint.kind === 'low' || feedbackHint.kind === 'high'}
            pressedMidis={pressedMidis}
            showNoteNames={showNoteNames}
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
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Practice Controls
              </h2>
              <button
                type="button"
                onClick={() => setShowLandscapeControls(false)}
                aria-label="Close practice controls"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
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

            {/* Practice Mode */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Mode</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPracticeMode('wait');
                    setIsPlayAlongRunning(false);
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
                    practiceMode === 'wait'
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Wait Mode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeMode('playAlong');
                    setIsPlayingDemo(false);
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
                    practiceMode === 'playAlong'
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Play Along
                </button>
              </div>
              {practiceMode === 'playAlong' && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlayAlongRunning((r) => !r);
                    setShowLandscapeControls(false);
                  }}
                  className="w-full min-h-[40px] rounded-xl bg-emerald-600 text-xs font-semibold text-white cursor-pointer"
                >
                  {isPlayAlongRunning ? 'Pause Tempo' : 'Start Play Along'}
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

            {/* Loop A-B */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5">
              <button
                type="button"
                onClick={() => setLoopEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                  loopEnabled ? 'text-sky-600 dark:text-sky-400' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Repeat className="h-4 w-4" />
                Loop Measures
              </button>
              {loopEnabled && (
                <div className="flex items-center gap-1 font-mono text-xs">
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
                onClick={() => setMetronomeOn((m) => !m)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  metronomeOn
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Metronome: {metronomeOn ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => setShowNoteNames((v) => !v)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  showNoteNames
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Note Names: {showNoteNames ? 'On' : 'Off'}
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
                onClick={() => setFull61Keys((v) => !v)}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {full61Keys ? 'Zoom Focus Keys' : 'Show All 61 Keys'}
              </button>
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

      {/* Lesson Completion Modal */}
      {completionSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-complete-title"
        >
          <div className="w-full max-w-md landscape-phone:max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 landscape-phone:p-4 shadow-2xl my-auto">
            <div className="flex items-center justify-center gap-1.5 text-amber-400 mb-3">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-8 w-8 ${
                    s <= completionSummary.stars
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              ))}
            </div>

            <h2
              id="lesson-complete-title"
              className="text-center text-2xl font-bold text-slate-900 dark:text-white"
            >
              Lesson Complete!
            </h2>
            <p className="mt-1 text-center text-sm text-slate-600 dark:text-slate-400">
              {lesson.title}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-center">
                <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {completionSummary.accuracy}%
                </div>
                <div className="mt-0.5 text-xs text-slate-500">First-Try Accuracy</div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-center">
                <div className="font-mono text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
                  {completionSummary.firstTryCount}/{completionSummary.totalCount}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">Clean Steps</div>
              </div>
            </div>

            {completionSummary.trickyMeasures.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Tricky measures:{' '}
                    <strong className="font-mono">
                      {completionSummary.trickyMeasures.map((m) => `M${m}`).join(', ')}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLoopTrickyMeasures(completionSummary.trickyMeasures)}
                    className="inline-flex items-center gap-1 font-semibold underline cursor-pointer whitespace-nowrap"
                  >
                    <Repeat className="h-3.5 w-3.5" />
                    Loop These
                  </button>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              {lesson.isDrill && onGenerateNextDrill ? (
                <button
                  type="button"
                  onClick={onGenerateNextDrill}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Generate Next Fresh Drill
                </button>
              ) : (
                nextLesson && (
                  <button
                    type="button"
                    onClick={() => onSelectLesson(nextLesson)}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    Next: {nextLesson.title}
                  </button>
                )
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleRestart(true)}
                  className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Practice Again
                </button>
                <button
                  type="button"
                  onClick={handleExitStudio}
                  className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {lesson.isDrill ? 'Back to Drills' : 'All Lessons'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
