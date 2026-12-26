import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cable,
  CheckCircle2,
  Ear,
  Play,
  RefreshCw,
  Repeat,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { midiEngine } from '../audio/midiEngine';
import { pianoSynth } from '../audio/pianoSynth';
import { INDIAN_RAAG_SANDBOX_PROFILES, RaagSandboxProfile } from '../data/indianCurriculum';
import { useMidi } from '../hooks/useMidi';
import { LearningStyle } from '../types/music';
import {
  getIndianSaOption,
  getSwarDetails,
  midiToNoteName,
} from '../utils/musicTheory';

interface EarTrainingStudioProps {
  learningStyle: LearningStyle;
  saPitchClass: number;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
}

type WesternEarMode = 'melodicEcho' | 'whichNoteChanged' | 'intervals' | 'chords';
type IndianEarMode = 'swarPehchan' | 'komalContrast' | 'raagPakad';

interface IntervalSpec {
  id: string;
  label: string;
  short: string;
  semitones: number;
  songHint: string;
}

const WESTERN_INTERVALS: IntervalSpec[] = [
  { id: 'm2', label: 'Minor 2nd', short: 'm2 (1 st)', semitones: 1, songHint: 'Jaws theme' },
  { id: 'M2', label: 'Major 2nd', short: 'M2 (2 st)', semitones: 2, songHint: 'Happy Birthday' },
  { id: 'm3', label: 'Minor 3rd', short: 'm3 (3 st)', semitones: 3, songHint: 'Greensleeves' },
  { id: 'M3', label: 'Major 3rd', short: 'M3 (4 st)', semitones: 4, songHint: 'Oh When the Saints' },
  { id: 'P4', label: 'Perfect 4th', short: 'P4 (5 st)', semitones: 5, songHint: 'Here Comes the Bride' },
  { id: 'P5', label: 'Perfect 5th', short: 'P5 (7 st)', semitones: 7, songHint: 'Twinkle Twinkle' },
  { id: 'M6', label: 'Major 6th', short: 'M6 (9 st)', semitones: 9, songHint: 'My Bonnie Lies Over' },
  { id: 'P8', label: 'Octave', short: '8ve (12 st)', semitones: 12, songHint: 'Somewhere Over the Rainbow' },
];

interface ChordQuizSpec {
  id: string;
  label: string;
  intervals: number[];
  mood: string;
}

const WESTERN_CHORD_TYPES: ChordQuizSpec[] = [
  { id: 'major', label: 'Major Triad', intervals: [0, 4, 7], mood: 'Bright, stable & open' },
  { id: 'minor', label: 'Minor Triad', intervals: [0, 3, 7], mood: 'Warm, reflective & tender' },
  { id: 'dim', label: 'Diminished', intervals: [0, 3, 6], mood: 'Tense, dramatic & suspended' },
  { id: 'dom7', label: 'Dominant 7th', intervals: [0, 4, 7, 10], mood: 'Bluesy pull wanting resolution' },
];

const KOMAL_CONTRAST_PAIRS: {
  id: string;
  label: string;
  komalOffset: number;
  shuddhaOffset: number;
  komalName: string;
  shuddhaName: string;
}[] = [
  { id: 're', label: 're vs Re', komalOffset: 1, shuddhaOffset: 2, komalName: 'Komal re', shuddhaName: 'Shuddha Re' },
  { id: 'ga', label: 'ga vs Ga', komalOffset: 3, shuddhaOffset: 4, komalName: 'Komal ga', shuddhaName: 'Shuddha Ga' },
  { id: 'ma', label: 'Ma vs Ma♯', komalOffset: 5, shuddhaOffset: 6, komalName: 'Shuddha Ma', shuddhaName: 'Tivra Ma♯' },
  { id: 'dha', label: 'dha vs Dha', komalOffset: 8, shuddhaOffset: 9, komalName: 'Komal dha', shuddhaName: 'Shuddha Dha' },
  { id: 'ni', label: 'ni vs Ni', komalOffset: 10, shuddhaOffset: 11, komalName: 'Komal ni', shuddhaName: 'Shuddha Ni' },
];

const SHUDDHA_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12];
const ALL_12_OFFSETS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const ECHO_WESTERN_SCALE = [60, 62, 64, 65, 67, 69, 71, 72];

export const EarTrainingStudio: React.FC<EarTrainingStudioProps> = ({
  learningStyle,
  saPitchClass,
  onLogPracticeTime,
}) => {
  const isIndian = learningStyle === 'indian';
  const saOption = getIndianSaOption(saPitchClass);

  const [westernMode, setWesternMode] = useState<WesternEarMode>('melodicEcho');
  const [indianMode, setIndianMode] = useState<IndianEarMode>('swarPehchan');
  const [indianPool, setIndianPool] = useState<'shuddha' | 'all12'>('shuddha');
  const [tanpuraOn, setTanpuraOn] = useState(false);

  const [score, setScore] = useState({ hits: 0, attempts: 0 });
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'correct' | 'wrong';
    message: string;
  }>({
    kind: 'idle',
    message: 'Press Listen to hear the Guru prompt, then answer on your keyboard or buttons below.',
  });

  // Western states
  const [echoLength, setEchoLength] = useState<3 | 4>(3);
  const [echoTarget, setEchoTarget] = useState<number[]>([60, 64, 67]);
  const [echoProgress, setEchoProgress] = useState<number[]>([]);
  const [changedMelodyA, setChangedMelodyA] = useState<number[]>([60, 62, 64, 67]);
  const [changedMelodyB, setChangedMelodyB] = useState<number[]>([60, 62, 65, 67]);
  const [changedBeatIndex, setChangedBeatIndex] = useState<number>(2);
  const [changedDiffMode, setChangedDiffMode] = useState<'diatonic' | 'chromatic'>('diatonic');
  const [activeComparePhase, setActiveComparePhase] = useState<null | 'A' | 'B'>(null);
  const [activeCompareBeat, setActiveCompareBeat] = useState<number | null>(null);
  const [changedRevealed, setChangedRevealed] = useState<boolean>(false);
  const [intervalRoot, setIntervalRoot] = useState<number>(60);
  const [targetInterval, setTargetInterval] = useState<IntervalSpec>(WESTERN_INTERVALS[5]);
  const [chordRoot, setChordRoot] = useState<number>(60);
  const [targetChord, setTargetChord] = useState<ChordQuizSpec>(WESTERN_CHORD_TYPES[0]);

  // Indian states
  const [targetSwarOffset, setTargetSwarOffset] = useState<number>(4);
  const [targetContrastPairIdx, setTargetContrastPairIdx] = useState<number>(0);
  const [targetContrastIsLower, setTargetContrastIsLower] = useState<boolean>(true);
  const [targetRaag, setTargetRaag] = useState<RaagSandboxProfile>(
    INDIAN_RAAG_SANDBOX_PROFILES[0]
  );

  const timersRef = useRef<number[]>([]);
  const sessionStartRef = useRef<number | null>(null);
  const midiHandlerRef = useRef<(midi: number) => void>(() => {});

  const midiSubscriber = useMemo(
    () => ({
      onNoteOn: (ev: { midi: number }) => midiHandlerRef.current(ev.midi),
    }),
    []
  );
  const { midiState } = useMidi(midiSubscriber);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setActiveComparePhase(null);
    setActiveCompareBeat(null);
  }, []);

  const playTone = useCallback(
    (midi: number, durationSec = 0.72, vel = 0.85) => {
      if (midiState.hasOutputDevice && midiState.midiOutEnabled && midiEngine.canSendMidiOut()) {
        midiEngine.playNoteOut(midi, durationSec, vel, 0);
      } else {
        pianoSynth.playNote(midi, durationSec, vel);
      }
    },
    [midiState.hasOutputDevice, midiState.midiOutEnabled]
  );

  const playSequence = useCallback(
    (midis: number[], spacingMs = 460, noteDur = 0.65) => {
      clearScheduled();
      midis.forEach((m, i) => {
        const id = window.setTimeout(() => {
          playTone(m, noteDur, 0.86);
        }, i * spacingMs);
        timersRef.current.push(id);
      });
    },
    [clearScheduled, playTone]
  );

  useEffect(() => {
    return () => {
      clearScheduled();
      pianoSynth.stopTanpura();
      if (sessionStartRef.current && onLogPracticeTime) {
        const mins = Math.max(0.5, (Date.now() - sessionStartRef.current) / 60000);
        if (mins >= 0.5) onLogPracticeTime(mins);
      }
    };
  }, [clearScheduled, onLogPracticeTime]);

  useEffect(() => {
    if (tanpuraOn && isIndian) {
      pianoSynth.startTanpura(saPitchClass, 'pa');
    } else {
      pianoSynth.stopTanpura();
    }
  }, [tanpuraOn, isIndian, saPitchClass]);

  const markSessionActive = () => {
    if (!sessionStartRef.current) sessionStartRef.current = Date.now();
  };

  // ─── Round Generators ───
  const nextWesternEcho = useCallback(
    (len = echoLength) => {
      markSessionActive();
      const seq: number[] = [60]; // Anchor on C4 so learner hears tonal center
      let prevIdx = 0;
      for (let i = 1; i < len; i++) {
        const stepDelta = [-2, -1, 1, 2][Math.floor(Math.random() * 4)] ?? 1;
        const nextIdx = Math.max(0, Math.min(ECHO_WESTERN_SCALE.length - 1, prevIdx + stepDelta));
        seq.push(ECHO_WESTERN_SCALE[nextIdx]);
        prevIdx = nextIdx;
      }
      setEchoTarget(seq);
      setEchoProgress([]);
      setFeedback({
        kind: 'idle',
        message: `Listen to this ${len}-note melody starting on C4, then echo it back!`,
      });
      playSequence(seq, 480, 0.68);
    },
    [echoLength, playSequence]
  );

  const playComparePair = useCallback(
    (melA: number[], melB: number[]) => {
      clearScheduled();
      const noteSpacing = 390;
      const gapBetween = 560;

      melA.forEach((m, idx) => {
        const id = window.setTimeout(() => {
          setActiveComparePhase('A');
          setActiveCompareBeat(idx);
          playTone(m, 0.48, 0.84);
        }, idx * noteSpacing);
        timersRef.current.push(id);
      });

      const bStart = melA.length * noteSpacing + gapBetween;
      const pauseId = window.setTimeout(() => {
        setActiveComparePhase(null);
        setActiveCompareBeat(null);
      }, melA.length * noteSpacing + 120);
      timersRef.current.push(pauseId);

      melB.forEach((m, idx) => {
        const id = window.setTimeout(() => {
          setActiveComparePhase('B');
          setActiveCompareBeat(idx);
          playTone(m, 0.48, 0.84);
        }, bStart + idx * noteSpacing);
        timersRef.current.push(id);
      });

      const endId = window.setTimeout(() => {
        setActiveComparePhase(null);
        setActiveCompareBeat(null);
      }, bStart + melB.length * noteSpacing + 180);
      timersRef.current.push(endId);
    },
    [clearScheduled, playTone]
  );

  const nextWesternWhichChanged = useCallback(
    (overrideDiff?: 'diatonic' | 'chromatic') => {
      markSessionActive();
      const diffMode = overrideDiff ?? changedDiffMode;
      const scale = ECHO_WESTERN_SCALE;
      const startIdx = Math.floor(Math.random() * 3); // C4, D4, or E4
      const indices: number[] = [startIdx];
      let prev = startIdx;
      for (let i = 1; i < 4; i++) {
        const delta = [-2, -1, 1, 2][Math.floor(Math.random() * 4)] ?? 1;
        const nxt = Math.max(0, Math.min(scale.length - 1, prev + delta));
        indices.push(nxt);
        prev = nxt;
      }
      const melA = indices.map((idx) => scale[idx]);
      const changeIdx = Math.floor(Math.random() * 4);
      const melB = [...melA];

      if (diffMode === 'chromatic') {
        const semitoneDelta = Math.random() < 0.5 ? 1 : -1;
        melB[changeIdx] = melA[changeIdx] + semitoneDelta;
      } else {
        const curScaleIdx = indices[changeIdx];
        const options = [-2, -1, 1, 2].filter(
          (d) => curScaleIdx + d >= 0 && curScaleIdx + d < scale.length
        );
        const shift = options[Math.floor(Math.random() * options.length)] ?? 1;
        melB[changeIdx] = scale[curScaleIdx + shift];
      }

      setChangedMelodyA(melA);
      setChangedMelodyB(melB);
      setChangedBeatIndex(changeIdx);
      setChangedRevealed(false);
      setFeedback({
        kind: 'idle',
        message: 'Listen to Melody A, then Melody B — which beat (1, 2, 3, or 4) changed pitch?',
      });
      playComparePair(melA, melB);
    },
    [changedDiffMode, playComparePair]
  );

  const nextWesternInterval = useCallback(() => {
    markSessionActive();
    const roots = [60, 62, 64, 65, 67];
    const root = roots[Math.floor(Math.random() * roots.length)] ?? 60;
    const spec = WESTERN_INTERVALS[Math.floor(Math.random() * WESTERN_INTERVALS.length)] ?? WESTERN_INTERVALS[0];
    setIntervalRoot(root);
    setTargetInterval(spec);
    setFeedback({
      kind: 'idle',
      message: `Root is ${midiToNoteName(root)} — listen to the jump and name the interval (or play the 2nd key).`,
    });
    playSequence([root, root + spec.semitones], 560, 0.8);
  }, [playSequence]);

  const nextWesternChord = useCallback(() => {
    markSessionActive();
    const roots = [60, 62, 64, 65, 67, 69];
    const root = roots[Math.floor(Math.random() * roots.length)] ?? 60;
    const spec = WESTERN_CHORD_TYPES[Math.floor(Math.random() * WESTERN_CHORD_TYPES.length)] ?? WESTERN_CHORD_TYPES[0];
    setChordRoot(root);
    setTargetChord(spec);
    setFeedback({
      kind: 'idle',
      message: 'Listen to the chord color — is it Major, Minor, Diminished, or Dominant 7th?',
    });
    const chordMidis = spec.intervals.map((iv) => root + iv);
    clearScheduled();
    pianoSynth.playChord(chordMidis, 1.15, 0.82);
    const id = window.setTimeout(() => {
      playSequence(chordMidis, 230, 0.55);
    }, 950);
    timersRef.current.push(id);
  }, [clearScheduled, playSequence]);

  const nextIndianSwar = useCallback(
    (overridePool?: 'shuddha' | 'all12') => {
      markSessionActive();
      const activePool = (overridePool ?? indianPool) === 'shuddha' ? SHUDDHA_OFFSETS : ALL_12_OFFSETS;
      const offset = activePool[Math.floor(Math.random() * activePool.length)] ?? 4;
      setTargetSwarOffset(offset);
      setFeedback({
        kind: 'idle',
        message: `Hear Sa (${saOption.shortLabel}), then the mystery swar — find it on your keyboard!`,
      });
      playSequence([saOption.madhyaSaMidi, saOption.madhyaSaMidi + offset], 620, 0.9);
    },
    [indianPool, playSequence, saOption.madhyaSaMidi, saOption.shortLabel]
  );

  const nextIndianContrast = useCallback(() => {
    markSessionActive();
    const pairIdx = Math.floor(Math.random() * KOMAL_CONTRAST_PAIRS.length);
    const isLower = Math.random() < 0.5;
    const pair = KOMAL_CONTRAST_PAIRS[pairIdx];
    const targetOff = isLower ? pair.komalOffset : pair.shuddhaOffset;
    setTargetContrastPairIdx(pairIdx);
    setTargetContrastIsLower(isLower);
    setFeedback({
      kind: 'idle',
      message: `Is this ${pair.komalName} or ${pair.shuddhaName}? Listen against Sa.`,
    });
    playSequence([saOption.madhyaSaMidi, saOption.madhyaSaMidi + targetOff], 620, 0.95);
  }, [playSequence, saOption.madhyaSaMidi]);

  const nextIndianRaag = useCallback(() => {
    markSessionActive();
    const raag =
      INDIAN_RAAG_SANDBOX_PROFILES[
        Math.floor(Math.random() * INDIAN_RAAG_SANDBOX_PROFILES.length)
      ] ?? INDIAN_RAAG_SANDBOX_PROFILES[0];
    setTargetRaag(raag);
    setFeedback({
      kind: 'idle',
      message: 'Listen closely to this signature Pakad — which Raag is speaking?',
    });
    const midis = raag.pakadOffsets.map((off) => saOption.madhyaSaMidi + off);
    playSequence(midis, 440, 0.65);
  }, [playSequence, saOption.madhyaSaMidi]);

  const replayCurrentPrompt = useCallback(() => {
    if (isIndian) {
      if (indianMode === 'swarPehchan') {
        playSequence([saOption.madhyaSaMidi, saOption.madhyaSaMidi + targetSwarOffset], 620, 0.9);
      } else if (indianMode === 'komalContrast') {
        const pair = KOMAL_CONTRAST_PAIRS[targetContrastPairIdx];
        const off = targetContrastIsLower ? pair.komalOffset : pair.shuddhaOffset;
        playSequence([saOption.madhyaSaMidi, saOption.madhyaSaMidi + off], 620, 0.95);
      } else {
        playSequence(
          targetRaag.pakadOffsets.map((off) => saOption.madhyaSaMidi + off),
          440,
          0.65
        );
      }
      return;
    }
    if (westernMode === 'melodicEcho') {
      playSequence(echoTarget, 480, 0.68);
    } else if (westernMode === 'whichNoteChanged') {
      playComparePair(changedMelodyA, changedMelodyB);
    } else if (westernMode === 'intervals') {
      playSequence([intervalRoot, intervalRoot + targetInterval.semitones], 560, 0.8);
    } else {
      const chordMidis = targetChord.intervals.map((iv) => chordRoot + iv);
      pianoSynth.playChord(chordMidis, 1.15, 0.82);
    }
  }, [
    changedMelodyA,
    changedMelodyB,
    chordRoot,
    echoTarget,
    indianMode,
    intervalRoot,
    isIndian,
    playComparePair,
    playSequence,
    saOption.madhyaSaMidi,
    targetChord.intervals,
    targetContrastIsLower,
    targetContrastPairIdx,
    targetInterval.semitones,
    targetRaag.pakadOffsets,
    targetSwarOffset,
    westernMode,
  ]);

  // ─── Answer Evaluators ───
  const recordHit = (msg: string, autoNextFn?: () => void) => {
    setScore((s) => ({ hits: s.hits + 1, attempts: s.attempts + 1 }));
    setStreak((st) => st + 1);
    setFeedback({ kind: 'correct', message: msg });
    if (autoNextFn) {
      const id = window.setTimeout(autoNextFn, 1250);
      timersRef.current.push(id);
    }
  };

  const recordMiss = (msg: string) => {
    setScore((s) => ({ ...s, attempts: s.attempts + 1 }));
    setStreak(0);
    setFeedback({ kind: 'wrong', message: msg });
  };

  const handleWesternEchoNote = useCallback(
    (midi: number) => {
      playTone(midi, 0.5, 0.8);
      const nextIdx = echoProgress.length;
      const expectedMidi = echoTarget[nextIdx];
      if (expectedMidi === undefined) return;

      if (midi === expectedMidi || ((midi - expectedMidi) % 12 === 0 && Math.abs(midi - expectedMidi) <= 12)) {
        const updated = [...echoProgress, expectedMidi];
        setEchoProgress(updated);
        if (updated.length >= echoTarget.length) {
          recordHit(
            `Spot-on echo! (${echoTarget.map((m) => midiToNoteName(m)).join(' → ')})`,
            () => nextWesternEcho()
          );
        } else {
          setFeedback({
            kind: 'idle',
            message: `Note ${updated.length}/${echoTarget.length} matched (${midiToNoteName(expectedMidi)}) — keep echoing!`,
          });
        }
      } else {
        recordMiss(
          `Played ${midiToNoteName(midi)} — listen again for note ${nextIdx + 1} (${midi < expectedMidi ? 'higher' : 'lower'}).`
        );
      }
    },
    [echoProgress, echoTarget, nextWesternEcho, playTone]
  );

  const handleChangedBeatAnswer = useCallback(
    (beatIdx: number) => {
      if (changedRevealed) return;
      const oldMidi = changedMelodyA[changedBeatIndex];
      const newMidi = changedMelodyB[changedBeatIndex];
      const dir = newMidi > oldMidi ? 'up' : 'down';
      const semi = Math.abs(newMidi - oldMidi);
      const stepDesc =
        semi === 1 ? 'a half-step' : semi <= 2 ? 'a step' : 'a skip';

      if (beatIdx === changedBeatIndex) {
        setChangedRevealed(true);
        recordHit(
          `Spot on! Beat ${changedBeatIndex + 1} shifted ${dir} ${stepDesc} (${midiToNoteName(oldMidi)} → ${midiToNoteName(newMidi)}).`,
          () => nextWesternWhichChanged()
        );
      } else {
        recordMiss(
          `Beat ${beatIdx + 1} stayed ${midiToNoteName(changedMelodyA[beatIdx])} — listen again to Melody A vs. B.`
        );
      }
    },
    [changedBeatIndex, changedMelodyA, changedMelodyB, changedRevealed, nextWesternWhichChanged]
  );

  // Desktop 1-4 shortcut for Which Note Changed?
  useEffect(() => {
    if (isIndian || westernMode !== 'whichNoteChanged') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (['1', '2', '3', '4'].includes(e.key)) {
        handleChangedBeatAnswer(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChangedBeatAnswer, isIndian, westernMode]);

  const handleIntervalAnswer = useCallback(
    (spec: IntervalSpec) => {
      if (spec.id === targetInterval.id) {
        recordHit(
          `Correct! ${spec.label} (${midiToNoteName(intervalRoot)} → ${midiToNoteName(intervalRoot + spec.semitones)}) · Think "${spec.songHint}"`,
          () => nextWesternInterval()
        );
      } else {
        recordMiss(`Not ${spec.label} — replay and listen to the distance from ${midiToNoteName(intervalRoot)}.`);
      }
    },
    [intervalRoot, nextWesternInterval, targetInterval.id]
  );

  const handleChordAnswer = useCallback(
    (spec: ChordQuizSpec) => {
      if (spec.id === targetChord.id) {
        recordHit(`Correct! ${spec.label} — ${spec.mood}.`, () => nextWesternChord());
      } else {
        recordMiss(`Not ${spec.label} — listen again to the middle and top chord tones.`);
      }
    },
    [nextWesternChord, targetChord.id]
  );

  const handleIndianSwarAnswer = useCallback(
    (offset: number) => {
      playTone(saOption.madhyaSaMidi + offset, 0.7, 0.85);
      const playedPc = ((offset % 12) + 12) % 12;
      const targetPc = ((targetSwarOffset % 12) + 12) % 12;
      const expectedSwar = getSwarDetails(saOption.madhyaSaMidi + targetSwarOffset, saPitchClass);
      const playedSwar = getSwarDetails(saOption.madhyaSaMidi + offset, saPitchClass);
      if (playedPc === targetPc) {
        const swarFlavor = expectedSwar.isKomal
          ? `Komal ${expectedSwar.base}`
          : expectedSwar.isTivra
            ? `Tivra ${expectedSwar.base}♯`
            : `Shuddha ${expectedSwar.base}`;
        recordHit(`Perfect Shruti! That was ${swarFlavor} (${expectedSwar.compact}).`, () =>
          nextIndianSwar()
        );
      } else {
        recordMiss(
          `That was ${playedSwar.compact} — target is ${playedPc < targetPc ? 'higher' : 'lower'}. Replay to hear it over Sa.`
        );
      }
    },
    [nextIndianSwar, playTone, saOption.madhyaSaMidi, saPitchClass, targetSwarOffset]
  );

  const handleContrastAnswer = useCallback(
    (pickedLower: boolean) => {
      const pair = KOMAL_CONTRAST_PAIRS[targetContrastPairIdx];
      const correctName = targetContrastIsLower ? pair.komalName : pair.shuddhaName;
      if (pickedLower === targetContrastIsLower) {
        recordHit(`Spot on! That was ${correctName}.`, () => nextIndianContrast());
      } else {
        recordMiss(`Listen closely — replay to hear whether it leans lower (${pair.komalName}) or brighter (${pair.shuddhaName}).`);
      }
    },
    [nextIndianContrast, targetContrastIsLower, targetContrastPairIdx]
  );

  const handleRaagAnswer = useCallback(
    (raag: RaagSandboxProfile) => {
      if (raag.id === targetRaag.id) {
        recordHit(
          `Yes! ${raag.name} (${raag.thaat} Thaat · Pakad: ${raag.pakadText}).`,
          () => nextIndianRaag()
        );
      } else {
        recordMiss(`Not ${raag.name} — replay the Pakad and listen to its Komal/Tivra swaras.`);
      }
    },
    [nextIndianRaag, targetRaag.id]
  );

  // Wire physical Roland MIDI keyboard directly to active ear mode!
  useEffect(() => {
    midiHandlerRef.current = (midi: number) => {
      if (isIndian) {
        const offset = midi - saOption.madhyaSaMidi;
        if (indianMode === 'swarPehchan') {
          handleIndianSwarAnswer(offset);
        } else if (indianMode === 'komalContrast') {
          const pc = ((offset % 12) + 12) % 12;
          const pair = KOMAL_CONTRAST_PAIRS[targetContrastPairIdx];
          if (pc === pair.komalOffset) handleContrastAnswer(true);
          else if (pc === pair.shuddhaOffset) handleContrastAnswer(false);
        }
      } else {
        if (westernMode === 'melodicEcho') {
          handleWesternEchoNote(midi);
        } else if (westernMode === 'intervals') {
          const diff = ((midi - intervalRoot) % 12 + 12) % 12;
          const exactDiff = midi - intervalRoot === 12 ? 12 : diff;
          const match = WESTERN_INTERVALS.find((iv) => iv.semitones === exactDiff);
          if (match) handleIntervalAnswer(match);
        }
      }
    };
  }, [
    handleContrastAnswer,
    handleIndianSwarAnswer,
    handleIntervalAnswer,
    handleWesternEchoNote,
    indianMode,
    intervalRoot,
    isIndian,
    saOption.madhyaSaMidi,
    targetContrastPairIdx,
    westernMode,
  ]);

  const accuracyPct =
    score.attempts > 0 ? Math.round((score.hits / score.attempts) * 100) : 0;

  const activeContrastPair = KOMAL_CONTRAST_PAIRS[targetContrastPairIdx];

  return (
    <section className="space-y-6">
      {/* Header & Score Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isIndian ? 'Shruti Gyan · Swar & Raag Ear Studio' : 'Ear Training & Call-and-Response Studio'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {isIndian
              ? `Train your ear directly over ${saOption.shortLabel} (${saOption.indianName}) — answer on your Roland keyboard or tap below.`
              : 'Train relative pitch, intervals, and chord colors by ear — echo phrases directly on your MIDI keyboard or keys below.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          <span>
            Score <strong className="text-slate-900 dark:text-white">{score.hits}/{score.attempts}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Accuracy <strong className="text-sky-600 dark:text-sky-400">{accuracyPct}%</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Streak <strong className="text-emerald-600 dark:text-emerald-400">{streak}</strong>
          </span>
          {midiState.hasHardwareDevice && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <Cable className="h-3.5 w-3.5" aria-hidden="true" />
                MIDI Ready
              </span>
            </>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1">
          {isIndian ? (
            <>
              {(
                [
                  { id: 'swarPehchan', label: 'Swar Pehchan' },
                  { id: 'komalContrast', label: 'Komal vs. Shuddha' },
                  { id: 'raagPakad', label: 'Raag Pakad Quiz' },
                ] as { id: IndianEarMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setIndianMode(m.id);
                    if (m.id === 'swarPehchan') nextIndianSwar();
                    else if (m.id === 'komalContrast') nextIndianContrast();
                    else nextIndianRaag();
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    indianMode === m.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </>
          ) : (
            <>
              {(
                [
                  { id: 'melodicEcho', label: 'Melodic Echo' },
                  { id: 'whichNoteChanged', label: 'Which Note Changed?' },
                  { id: 'intervals', label: 'Interval Trainer' },
                  { id: 'chords', label: 'Chord Quality Quiz' },
                ] as { id: WesternEarMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setWesternMode(m.id);
                    if (m.id === 'melodicEcho') nextWesternEcho();
                    else if (m.id === 'whichNoteChanged') nextWesternWhichChanged();
                    else if (m.id === 'intervals') nextWesternInterval();
                    else nextWesternChord();
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    westernMode === m.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isIndian && (
            <button
              type="button"
              onClick={() => setTanpuraOn((v) => !v)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tanpuraOn
                  ? 'bg-amber-600 border-amber-500 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-amber-400'
              }`}
            >
              {tanpuraOn ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              Tanpura {tanpuraOn ? 'On' : 'Off'}
            </button>
          )}
          {isIndian && indianMode === 'swarPehchan' && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setIndianPool('shuddha');
                  nextIndianSwar('shuddha');
                }}
                className={`px-2.5 py-1.5 rounded-md font-semibold cursor-pointer ${
                  indianPool === 'shuddha'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                7 Shuddha
              </button>
              <button
                type="button"
                onClick={() => {
                  setIndianPool('all12');
                  nextIndianSwar('all12');
                }}
                className={`px-2.5 py-1.5 rounded-md font-semibold cursor-pointer ${
                  indianPool === 'all12'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All 12 Swaras
              </button>
            </div>
          )}
          {!isIndian && westernMode === 'melodicEcho' && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
              {([3, 4] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => {
                    setEchoLength(len);
                    nextWesternEcho(len);
                  }}
                  className={`px-2.5 py-1.5 rounded-md font-semibold cursor-pointer ${
                    echoLength === len
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {len} Notes
                </button>
              ))}
            </div>
          )}
          {!isIndian && westernMode === 'whichNoteChanged' && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
              {(
                [
                  { id: 'diatonic', label: 'Step / Skip' },
                  { id: 'chromatic', label: 'Half-Step' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setChangedDiffMode(opt.id);
                    nextWesternWhichChanged(opt.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-md font-semibold cursor-pointer ${
                    changedDiffMode === opt.id
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Two-Zone Interactive Ear Stage */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        {/* Prompt & Transport Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                feedback.kind === 'correct'
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : feedback.kind === 'wrong'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
              }`}
            >
              {feedback.kind === 'correct' ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : feedback.kind === 'wrong' ? (
                <XCircle className="h-5 w-5" />
              ) : (
                <Ear className="h-5 w-5" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {feedback.message}
              </p>
              {!isIndian && westernMode === 'melodicEcho' && (
                <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                  Progress:{' '}
                  {echoTarget.map((m, i) => (
                    <span key={i} className="mr-2">
                      {i < echoProgress.length ? midiToNoteName(m) : '•'}
                    </span>
                  ))}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={replayCurrentPrompt}
              className="inline-flex min-h-[40px] items-center gap-2 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Repeat className="h-3.5 w-3.5" />
              Listen Again
            </button>
            <button
              type="button"
              onClick={() => {
                if (isIndian) {
                  if (indianMode === 'swarPehchan') nextIndianSwar();
                  else if (indianMode === 'komalContrast') nextIndianContrast();
                  else nextIndianRaag();
                } else {
                  if (westernMode === 'melodicEcho') nextWesternEcho();
                  else if (westernMode === 'whichNoteChanged') nextWesternWhichChanged();
                  else if (westernMode === 'intervals') nextWesternInterval();
                  else nextWesternChord();
                }
              }}
              className="inline-flex min-h-[40px] items-center gap-2 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Prompt
            </button>
          </div>
        </div>

        {/* Interactive Answer Deck */}
        {isIndian ? (
          indianMode === 'swarPehchan' ? (
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {(indianPool === 'shuddha' ? SHUDDHA_OFFSETS : ALL_12_OFFSETS).map((offset) => {
                const info = getSwarDetails(saOption.madhyaSaMidi + offset, saPitchClass);
                return (
                  <button
                    key={offset}
                    type="button"
                    onClick={() => handleIndianSwarAnswer(offset)}
                    className={`min-h-[60px] rounded-xl border p-2.5 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                      info.isKomal || info.isTivra
                        ? 'bg-slate-900 dark:bg-slate-950 border-slate-700 text-amber-300 hover:border-sky-400'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-sky-500'
                    }`}
                  >
                    <span className="text-base font-bold font-mono">{info.compact}</span>
                    <span className="text-[10px] opacity-75">
                      {midiToNoteName(saOption.madhyaSaMidi + offset)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : indianMode === 'komalContrast' ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active Pair: <strong className="text-slate-900 dark:text-white">{activeContrastPair.label}</strong>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleContrastAnswer(true)}
                  className="min-h-[72px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-sky-500 px-5 py-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {activeContrastPair.komalName}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Lower swar ({midiToNoteName(saOption.madhyaSaMidi + activeContrastPair.komalOffset)})
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleContrastAnswer(false)}
                  className="min-h-[72px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-sky-500 px-5 py-4 text-left transition-colors cursor-pointer"
                >
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {activeContrastPair.shuddhaName}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Higher / brighter swar ({midiToNoteName(saOption.madhyaSaMidi + activeContrastPair.shuddhaOffset)})
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {INDIAN_RAAG_SANDBOX_PROFILES.map((raag) => (
                <button
                  key={raag.id}
                  type="button"
                  onClick={() => handleRaagAnswer(raag)}
                  className="min-h-[64px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:border-sky-500 px-4 py-3 text-left transition-colors cursor-pointer"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {raag.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {raag.thaat} Thaat · {raag.prahar}
                  </div>
                </button>
              ))}
            </div>
          )
        ) : westernMode === 'melodicEcho' ? (
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {ECHO_WESTERN_SCALE.map((midi) => (
              <button
                key={midi}
                type="button"
                onClick={() => handleWesternEchoNote(midi)}
                className="min-h-[68px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <span className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  {midiToNoteName(midi)}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Tap / Play</span>
              </button>
            ))}
          </div>
        ) : westernMode === 'whichNoteChanged' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Now playing:{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {activeComparePhase === 'A'
                    ? 'Melody A (Original)'
                    : activeComparePhase === 'B'
                      ? 'Melody B (Spot the change)'
                      : 'Ready — tap Beat 1–4 or Listen Again'}
                </strong>
              </span>
              <span className="font-mono hidden sm:inline">Keys 1–4</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((beatIdx) => {
                const isPlayingNow = activeCompareBeat === beatIdx;
                const isAnswer = changedRevealed && beatIdx === changedBeatIndex;
                return (
                  <button
                    key={beatIdx}
                    type="button"
                    onClick={() => handleChangedBeatAnswer(beatIdx)}
                    className={`min-h-[82px] rounded-xl border-2 px-4 py-3 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      isAnswer
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200'
                        : isPlayingNow
                          ? activeComparePhase === 'A'
                            ? 'border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100 scale-[1.02]'
                            : 'border-amber-500 bg-amber-500/15 text-amber-900 dark:text-amber-100 scale-[1.02]'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-sky-500 text-slate-900 dark:text-white'
                    }`}
                  >
                    <span className="text-lg font-bold font-mono tabular-nums">
                      Beat {beatIdx + 1}
                    </span>
                    <span className="text-[11px] font-mono opacity-80">
                      {changedRevealed
                        ? beatIdx === changedBeatIndex
                          ? `${midiToNoteName(changedMelodyA[beatIdx])} → ${midiToNoteName(changedMelodyB[beatIdx])}`
                          : `${midiToNoteName(changedMelodyA[beatIdx])} (same)`
                        : isPlayingNow
                          ? `Melody ${activeComparePhase}`
                          : 'Tap if changed'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : westernMode === 'intervals' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {WESTERN_INTERVALS.map((spec) => (
              <button
                key={spec.id}
                type="button"
                onClick={() => handleIntervalAnswer(spec)}
                className="min-h-[64px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-sky-500 px-3.5 py-3 text-left transition-colors cursor-pointer"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {spec.label}
                </div>
                <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {spec.short}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {WESTERN_CHORD_TYPES.map((spec) => (
              <button
                key={spec.id}
                type="button"
                onClick={() => handleChordAnswer(spec)}
                className="min-h-[68px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-sky-500 px-4 py-3 text-left transition-colors cursor-pointer"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {spec.label}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {spec.mood}
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Quick Reference Play Hint */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {isIndian
              ? 'Tip: Hum the note aloud before pressing the key — singing locks Shruti into memory twice as fast.'
              : 'Tip: Sing the notes back silently before touching the keys to build true relative pitch.'}
          </span>
          <button
            type="button"
            onClick={() =>
              playTone(isIndian ? saOption.madhyaSaMidi : 60, 0.9, 0.85)
            }
            className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
          >
            <Play className="h-3 w-3" />
            Hear Reference {isIndian ? `Sa (${saOption.shortLabel})` : 'Middle C (C4)'}
          </button>
        </div>
      </div>
    </section>
  );
};
