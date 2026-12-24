import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cable,
  CheckCircle2,
  Eye,
  Mic,
  Music2,
  Piano,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { pitchEngine } from '../audio/pitchEngine';
import { StaffClef } from '../data/sheetMusicPrimer';
import { useMidi } from '../hooks/useMidi';
import { CalibrationProfile, MidiNoteOnEvent } from '../types/music';
import {
  getAccidental,
  getWhiteUnitRange,
  midiToDiatonicStep,
  midiToNoteName,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';

type SightMode = 'phrase' | 'intervals' | 'chords';
type PhraseLevel = 'starter' | 'grade1' | 'grade2' | 'twoHand';
type InputMode = 'midi' | 'mic' | 'keys';

interface PhraseEvent {
  id: string;
  bar: number; // 1..4
  beat: number; // 0..3
  durationBeats: number; // 0.5, 1, 2
  rhMidi?: number;
  lhMidi?: number;
  isRest?: boolean;
  preferFlat?: boolean;
}

interface GeneratedPhrase {
  id: number;
  keyName: string;
  keySharps: number;
  keyFlats: number;
  preferFlat: boolean;
  timeSignature: '4/4' | '3/4';
  events: PhraseEvent[];
}

interface IntervalCard {
  lowMidi: number;
  highMidi: number;
  clef: StaffClef;
  intervalName: string;
  shortName: string;
  visualRule: string;
  harmonic: boolean;
}

interface ChordCard {
  name: string;
  inversionLabel: string;
  clef: StaffClef | 'grand';
  rhMidis: number[];
  lhMidis: number[];
  visualHint: string;
}

const LINE_GAP = 12;
const HALF_GAP = LINE_GAP / 2;

function staffY(midi: number, clef: StaffClef, topLineY: number, preferFlat = false): number {
  const step = midiToDiatonicStep(midi, preferFlat);
  if (clef === 'treble') return topLineY + (38 - step) * HALF_GAP;
  return topLineY + (26 - step) * HALF_GAP;
}

function ledgerYs(midi: number, clef: StaffClef, topLineY: number, preferFlat = false): number[] {
  const step = midiToDiatonicStep(midi, preferFlat);
  const ys: number[] = [];
  if (clef === 'treble') {
    for (let s = 28; s >= step; s -= 2) ys.push(topLineY + (38 - s) * HALF_GAP);
    for (let s = 40; s <= step; s += 2) ys.push(topLineY + (38 - s) * HALF_GAP);
  } else {
    for (let s = 28; s <= step; s += 2) ys.push(topLineY + (26 - s) * HALF_GAP);
    for (let s = 16; s >= step; s -= 2) ys.push(topLineY + (26 - s) * HALF_GAP);
  }
  return ys;
}

function generateFourBarPhrase(level: PhraseLevel, seed: number): GeneratedPhrase {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)] ?? arr[0];

  const keyPool =
    level === 'starter'
      ? [{ name: 'C Major', scale: [60, 62, 64, 65, 67], lhRoots: [48, 53, 55, 48], sharps: 0, flats: 0, flat: false }]
      : level === 'grade1'
        ? [
            { name: 'C Major', scale: [60, 62, 64, 65, 67, 69, 71, 72], lhRoots: [48, 53, 55, 48], sharps: 0, flats: 0, flat: false },
            { name: 'G Major (1♯)', scale: [67, 69, 71, 72, 74, 76, 78, 79], lhRoots: [43, 48, 50, 43], sharps: 1, flats: 0, flat: false },
          ]
        : [
            { name: 'C Major', scale: [60, 62, 64, 65, 67, 69, 71, 72], lhRoots: [48, 53, 55, 48], sharps: 0, flats: 0, flat: false },
            { name: 'G Major (1♯)', scale: [67, 69, 71, 72, 74, 76, 78, 79], lhRoots: [43, 48, 50, 43], sharps: 1, flats: 0, flat: false },
            { name: 'F Major (1♭)', scale: [65, 67, 69, 70, 72, 74, 76, 77], lhRoots: [41, 46, 48, 41], sharps: 0, flats: 1, flat: true },
            { name: 'D Major (2♯)', scale: [62, 64, 66, 67, 69, 71, 73, 74], lhRoots: [50, 43, 45, 50], sharps: 2, flats: 0, flat: false },
          ];

  const key = pick(keyPool);
  const timeSignature: '4/4' | '3/4' = level === 'grade2' && rand() > 0.55 ? '3/4' : '4/4';
  const beatsPerBar = timeSignature === '3/4' ? 3 : 4;
  const events: PhraseEvent[] = [];

  let scaleIdx = 0;
  for (let bar = 1; bar <= 4; bar++) {
    let beat = 0;
    const lhForBar = key.lhRoots[(bar - 1) % key.lhRoots.length];

    while (beat < beatsPerBar) {
      const remaining = beatsPerBar - beat;

      // Final cadence bar ends cleanly on tonic (scale[0])
      if (bar === 4 && beat >= beatsPerBar - 2) {
        events.push({
          id: `ev-${seed}-${bar}-${beat}`,
          bar,
          beat,
          durationBeats: remaining,
          rhMidi: key.scale[0],
          lhMidi: level === 'twoHand' || (level === 'grade1' && beat === 0) ? key.lhRoots[0] : undefined,
          preferFlat: key.flat,
        });
        break;
      }

      // Occasional 1-beat rest in Grade 1 / Grade 2 for real rest-reading practice
      if (
        (level === 'grade1' || level === 'grade2') &&
        bar === 2 &&
        beat === beatsPerBar - 1 &&
        remaining >= 1
      ) {
        events.push({
          id: `ev-${seed}-${bar}-${beat}-rest`,
          bar,
          beat,
          durationBeats: 1,
          isRest: true,
        });
        beat += 1;
        continue;
      }

      // Musical stepwise + occasional skip contour
      const delta = pick([-2, -1, -1, 1, 1, 2]);
      scaleIdx = Math.max(0, Math.min(key.scale.length - 1, scaleIdx + delta));

      let dur = 1;
      if (level === 'grade2' && remaining >= 1 && beat < beatsPerBar - 1 && rand() > 0.6) {
        // Pair of eighth notes
        const midiA = key.scale[scaleIdx];
        const nextIdx = Math.max(0, Math.min(key.scale.length - 1, scaleIdx + (rand() > 0.5 ? 1 : -1)));
        scaleIdx = nextIdx;
        const midiB = key.scale[scaleIdx];
        events.push({
          id: `ev-${seed}-${bar}-${beat}a`,
          bar,
          beat,
          durationBeats: 0.5,
          rhMidi: midiA,
          lhMidi: beat === 0 && level === 'grade2' ? undefined : undefined,
          preferFlat: key.flat,
        });
        events.push({
          id: `ev-${seed}-${bar}-${beat}b`,
          bar,
          beat: beat + 0.5,
          durationBeats: 0.5,
          rhMidi: midiB,
          preferFlat: key.flat,
        });
        beat += 1;
        continue;
      } else if (remaining >= 2 && (beat === 0 || beat === 2) && rand() > 0.65) {
        dur = 2;
      }

      const includeLh =
        level === 'twoHand'
          ? beat === 0 || (beatsPerBar === 4 && beat === 2)
          : level === 'grade1' && bar === 3 && beat === 0;

      events.push({
        id: `ev-${seed}-${bar}-${beat}`,
        bar,
        beat,
        durationBeats: dur,
        rhMidi: key.scale[scaleIdx],
        lhMidi: includeLh ? (beat === 2 ? lhForBar + 7 : lhForBar) : undefined,
        preferFlat: key.flat,
      });
      beat += dur;
    }
  }

  return {
    id: seed,
    keyName: key.name,
    keySharps: key.sharps,
    keyFlats: key.flats,
    preferFlat: key.flat,
    timeSignature,
    events,
  };
}

const INTERVAL_CARDS: IntervalCard[] = [
  { lowMidi: 60, highMidi: 62, clef: 'treble', intervalName: '2nd (Step)', shortName: '2nd', visualRule: 'Line → Adjacent Space (touching neighbors)', harmonic: false },
  { lowMidi: 64, highMidi: 65, clef: 'treble', intervalName: '2nd (Step)', shortName: '2nd', visualRule: 'Line 1 → Space 1 (tight step up)', harmonic: true },
  { lowMidi: 60, highMidi: 64, clef: 'treble', intervalName: '3rd (Skip)', shortName: '3rd', visualRule: 'Line → Next Line (skip 1 white key)', harmonic: true },
  { lowMidi: 65, highMidi: 69, clef: 'treble', intervalName: '3rd (Skip)', shortName: '3rd', visualRule: 'Space 1 → Space 2 (stacked spaces)', harmonic: false },
  { lowMidi: 60, highMidi: 65, clef: 'treble', intervalName: '4th', shortName: '4th', visualRule: 'Ledger Line → Space 1 (line to space with small gap)', harmonic: true },
  { lowMidi: 64, highMidi: 69, clef: 'treble', intervalName: '4th', shortName: '4th', visualRule: 'Line 1 → Space 2 (even interval = mixed line/space)', harmonic: false },
  { lowMidi: 60, highMidi: 67, clef: 'treble', intervalName: '5th', shortName: '5th', visualRule: 'C4 → G4 (thumb to pinky open hand-span)', harmonic: true },
  { lowMidi: 48, highMidi: 55, clef: 'bass', intervalName: '5th', shortName: '5th', visualRule: 'Bass Space 2 → Space 4 (classic LH power 5th!)', harmonic: true },
  { lowMidi: 60, highMidi: 69, clef: 'treble', intervalName: '6th', shortName: '6th', visualRule: 'C4 → A4 (wide line-to-space stretch)', harmonic: false },
  { lowMidi: 60, highMidi: 72, clef: 'treble', intervalName: 'Octave (8ve)', shortName: '8ve', visualRule: 'Middle C4 → Treble C5 (same letter, 1 octave up)', harmonic: true },
  { lowMidi: 48, highMidi: 60, clef: 'bass', intervalName: 'Octave (8ve)', shortName: '8ve', visualRule: 'Bass C3 → Middle C4 (full LH octave span)', harmonic: false },
];

const CHORD_CARDS: ChordCard[] = [
  { name: 'C Major (Root)', inversionLabel: 'Root Snowman', clef: 'treble', rhMidis: [60, 64, 67], lhMidis: [], visualHint: 'Symmetrical Line–Line–Line snowman starting on Middle C.' },
  { name: 'F Major (Root)', inversionLabel: 'Root Snowman', clef: 'treble', rhMidis: [65, 69, 72], lhMidis: [], visualHint: 'Symmetrical Space–Space–Space snowman spelling F–A–C.' },
  { name: 'G Major (Root)', inversionLabel: 'Root Snowman', clef: 'treble', rhMidis: [67, 71, 74], lhMidis: [], visualHint: 'Line 2–Line 3–Line 4 snowman starting on Landmark G4.' },
  { name: 'A Minor (Root)', inversionLabel: 'Root Snowman', clef: 'treble', rhMidis: [69, 72, 76], lhMidis: [], visualHint: 'Space 2–Space 3–Space 4 snowman spelling A–C–E.' },
  { name: 'C Major (1st Inv)', inversionLabel: 'Wide Gap on Top', clef: 'treble', rhMidis: [64, 67, 72], lhMidis: [], visualHint: 'E–G tight at bottom, C5 sitting higher with an open gap on top.' },
  { name: 'C Major (2nd Inv)', inversionLabel: 'Wide Gap on Bottom', clef: 'treble', rhMidis: [67, 72, 76], lhMidis: [], visualHint: 'G4 low, C5–E5 tight cluster sitting on top.' },
  { name: 'C Major (Two-Hand)', inversionLabel: 'Grand Staff Voicing', clef: 'grand', rhMidis: [64, 67], lhMidis: [48], visualHint: 'LH Bass C3 anchoring RH E4+G4 harmony.' },
  { name: 'F Major (Two-Hand)', inversionLabel: 'Grand Staff Voicing', clef: 'grand', rhMidis: [65, 69], lhMidis: [53], visualHint: 'LH Landmark F3 + RH F4–A4 open third.' },
  { name: 'G Major (Two-Hand)', inversionLabel: 'Grand Staff Voicing', clef: 'grand', rhMidis: [67, 71], lhMidis: [55], visualHint: 'LH G3 + RH G4–B4 bright dominant voicing.' },
  { name: 'D Minor (Two-Hand)', inversionLabel: 'Grand Staff Voicing', clef: 'grand', rhMidis: [65, 69], lhMidis: [50], visualHint: 'LH D3 center line + RH F4–A4 warm minor color.' },
];

interface SightReadingPhraseTrainerProps {
  calibration: CalibrationProfile;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
}

export const SightReadingPhraseTrainer: React.FC<SightReadingPhraseTrainerProps> = ({
  calibration,
  onLogPracticeTime,
}) => {
  const [sightMode, setSightMode] = useState<SightMode>('phrase');
  const [inputMode, setInputMode] = useState<InputMode>('keys');
  const [showKeyNames, setShowKeyNames] = useState(false);

  // --- Mode 1: 4-Bar Phrase Sight-Reader ---
  const [phraseLevel, setPhraseLevel] = useState<PhraseLevel>('starter');
  const [phraseSeed, setPhraseSeed] = useState<number>(() => Math.floor(Date.now() % 100000));
  const phrase = useMemo(() => generateFourBarPhrase(phraseLevel, phraseSeed), [phraseLevel, phraseSeed]);
  const playableIndices = useMemo(
    () =>
      phrase.events
        .map((ev, i) => (ev.isRest ? -1 : i))
        .filter((i) => i >= 0),
    [phrase.events]
  );
  const [cursorPlayablePos, setCursorPlayablePos] = useState(0);
  const [phraseComplete, setPhraseComplete] = useState(false);
  const [phraseMistakes, setPhraseMistakes] = useState(0);
  const [phrasesCleared, setPhrasesCleared] = useState(0);
  const [phraseFeedback, setPhraseFeedback] = useState<string>(
    'Read left-to-right! Play the highlighted blue note (and bass note if shown).'
  );
  const [isPreviewingPhrase, setIsPreviewingPhrase] = useState(false);
  const [previewEventIdx, setPreviewEventIdx] = useState<number | null>(null);
  const previewTimersRef = useRef<number[]>([]);
  const matchedInCurrentStepRef = useRef<Set<number>>(new Set());
  const sessionStartRef = useRef<number>(Date.now());

  // --- Mode 2: Interval Sight-Reading ---
  const [intervalIdx, setIntervalIdx] = useState(0);
  const [intervalStreak, setIntervalStreak] = useState(0);
  const [intervalFeedback, setIntervalFeedback] = useState<{ kind: 'idle' | 'ok' | 'err'; text: string }>({
    kind: 'idle',
    text: 'Recognize the visual spacing — click the interval name OR play both notes on your keyboard.',
  });
  const intervalHitsRef = useRef<Set<number>>(new Set());

  // --- Mode 3: Chord Shape Sight-Reading ---
  const [chordIdx, setChordIdx] = useState(0);
  const [chordStreak, setChordStreak] = useState(0);
  const [chordFeedback, setChordFeedback] = useState<{ kind: 'idle' | 'ok' | 'err'; text: string }>({
    kind: 'idle',
    text: 'Read the chord as ONE shape — tap its name or play all its notes on MIDI / on-screen keys.',
  });
  const chordHitsRef = useRef<Set<number>>(new Set());
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);

  const activeEventIdx = phraseComplete ? -1 : (playableIndices[cursorPlayablePos] ?? -1);
  const activeEvent = activeEventIdx >= 0 ? phrase.events[activeEventIdx] : null;
  const activeChord = CHORD_CARDS[chordIdx] ?? CHORD_CARDS[0];
  const activeInterval = INTERVAL_CARDS[intervalIdx] ?? INTERVAL_CARDS[0];

  const stopPreview = useCallback(() => {
    previewTimersRef.current.forEach((id) => window.clearTimeout(id));
    previewTimersRef.current = [];
    setIsPreviewingPhrase(false);
    setPreviewEventIdx(null);
  }, []);

  useEffect(() => {
    return () => {
      stopPreview();
      pitchEngine.stop();
      if (onLogPracticeTime) {
        const mins = (Date.now() - sessionStartRef.current) / 60000;
        if (mins >= 0.25) onLogPracticeTime(mins);
      }
    };
  }, [onLogPracticeTime, stopPreview]);

  const resetPhraseProgress = useCallback(() => {
    stopPreview();
    setCursorPlayablePos(0);
    setPhraseComplete(false);
    setPhraseMistakes(0);
    matchedInCurrentStepRef.current.clear();
    setPhraseFeedback('Scan the Key & Time signature first, then play smoothly from Bar 1.');
  }, [stopPreview]);

  const generateNewPhrase = useCallback(
    (nextLevel?: PhraseLevel) => {
      if (nextLevel) setPhraseLevel(nextLevel);
      setPhraseSeed((prev) => prev + 37 + Math.floor(Math.random() * 500));
      resetPhraseProgress();
    },
    [resetPhraseProgress]
  );

  const playPhrasePreview = () => {
    if (isPreviewingPhrase) {
      stopPreview();
      return;
    }
    stopPreview();
    setIsPreviewingPhrase(true);
    const beatMs = 540;
    let accumBeats = 0;

    phrase.events.forEach((ev, idx) => {
      const delay = accumBeats * beatMs;
      const t = window.setTimeout(() => {
        setPreviewEventIdx(idx);
        if (!ev.isRest) {
          if (ev.rhMidi !== undefined) {
            pianoSynth.playNote(ev.rhMidi, (ev.durationBeats * beatMs) / 1000 * 0.9, 0.78);
          }
          if (ev.lhMidi !== undefined) {
            pianoSynth.playNote(ev.lhMidi, (ev.durationBeats * beatMs) / 1000 * 0.9, 0.65);
          }
        }
      }, delay);
      previewTimersRef.current.push(t);
      accumBeats += ev.durationBeats;
    });

    const endT = window.setTimeout(() => {
      setIsPreviewingPhrase(false);
      setPreviewEventIdx(null);
    }, accumBeats * beatMs + 220);
    previewTimersRef.current.push(endT);
  };

  // --- Evaluate Note Input across all 3 Sight-Reading Modes ---
  const stateRef = useRef({
    sightMode,
    activeEvent,
    cursorPlayablePos,
    playableCount: playableIndices.length,
    phraseComplete,
    activeInterval,
    activeChord,
  });
  stateRef.current = {
    sightMode,
    activeEvent,
    cursorPlayablePos,
    playableCount: playableIndices.length,
    phraseComplete,
    activeInterval,
    activeChord,
  };

  const handlePlayedMidi = useCallback((midi: number, fromExternal = false) => {
    const st = stateRef.current;
    if (!fromExternal) {
      pianoSynth.playNote(midi, 0.55, 0.8);
    }

    if (st.sightMode === 'phrase') {
      if (st.phraseComplete || !st.activeEvent) return;
      const targets: number[] = [];
      if (st.activeEvent.rhMidi !== undefined) targets.push(st.activeEvent.rhMidi);
      if (st.activeEvent.lhMidi !== undefined) targets.push(st.activeEvent.lhMidi);

      if (targets.includes(midi)) {
        matchedInCurrentStepRef.current.add(midi);
        const allHit = targets.every((t) => matchedInCurrentStepRef.current.has(t));
        if (allHit) {
          matchedInCurrentStepRef.current.clear();
          const nextPos = st.cursorPlayablePos + 1;
          if (nextPos >= st.playableCount) {
            setPhraseComplete(true);
            setPhrasesCleared((n) => n + 1);
            setPhraseFeedback('Clean 4-bar sight-read complete! Tap "New Unseen Phrase" for a fresh score.');
          } else {
            setCursorPlayablePos(nextPos);
            setPhraseFeedback(`Spot on (${midiToNoteName(midi)}) — keep your eyes scanning ahead!`);
          }
        } else {
          const remaining = targets.find((t) => !matchedInCurrentStepRef.current.has(t));
          setPhraseFeedback(
            `Got ${midiToNoteName(midi)} — now add ${remaining !== undefined ? midiToNoteName(remaining) : 'the other hand'}`
          );
        }
      } else {
        setPhraseMistakes((m) => m + 1);
        const primaryTarget = targets[0] ?? 60;
        const dir = primaryTarget > midi ? 'higher (right)' : 'lower (left)';
        setPhraseFeedback(
          `Played ${midiToNoteName(midi)} — look at the contour, target is ${dir}`
        );
      }
      return;
    }

    if (st.sightMode === 'intervals') {
      const targets = [st.activeInterval.lowMidi, st.activeInterval.highMidi];
      if (targets.includes(midi)) {
        intervalHitsRef.current.add(midi);
        if (targets.every((t) => intervalHitsRef.current.has(t))) {
          intervalHitsRef.current.clear();
          setIntervalStreak((s) => s + 1);
          setIntervalFeedback({
            kind: 'ok',
            text: `Correct ${st.activeInterval.intervalName}! ${st.activeInterval.visualRule}`,
          });
          window.setTimeout(() => {
            setIntervalIdx((i) => (i + 1 + Math.floor(Math.random() * 3)) % INTERVAL_CARDS.length);
            setIntervalFeedback({ kind: 'idle', text: 'Next interval — spot the visual distance!' });
          }, 750);
        } else {
          setIntervalFeedback({
            kind: 'idle',
            text: `Got ${midiToNoteName(midi)} — now play the second note of the interval!`,
          });
        }
      } else {
        setIntervalStreak(0);
        setIntervalFeedback({
          kind: 'err',
          text: `Played ${midiToNoteName(midi)} — check the bottom note (${midiToNoteName(st.activeInterval.lowMidi)}) first.`,
        });
      }
      return;
    }

    if (st.sightMode === 'chords') {
      const targets = [...st.activeChord.lhMidis, ...st.activeChord.rhMidis];
      if (targets.includes(midi)) {
        chordHitsRef.current.add(midi);
        if (targets.every((t) => chordHitsRef.current.has(t))) {
          chordHitsRef.current.clear();
          setChordStreak((s) => s + 1);
          setChordFeedback({
            kind: 'ok',
            text: `Clean ${st.activeChord.name}! ${st.activeChord.visualHint}`,
          });
          window.setTimeout(() => {
            setChordIdx((i) => (i + 1) % CHORD_CARDS.length);
            setChordFeedback({ kind: 'idle', text: 'Next chord shape — play all stacked notes!' });
          }, 800);
        } else {
          const left = targets.length - chordHitsRef.current.size;
          setChordFeedback({
            kind: 'idle',
            text: `Locked ${midiToNoteName(midi)} — ${left} more note${left > 1 ? 's' : ''} in this chord shape.`,
          });
        }
      } else {
        setChordStreak(0);
        setChordFeedback({
          kind: 'err',
          text: `${midiToNoteName(midi)} is outside ${st.activeChord.name} — scan from the lowest note upward.`,
        });
      }
    }
  }, []);

  // USB-MIDI Hook
  const handleMidiOn = useCallback(
    (ev: MidiNoteOnEvent) => {
      if (inputMode === 'midi') {
        handlePlayedMidi(ev.midi, true);
      }
    },
    [handlePlayedMidi, inputMode]
  );

  const midiSubscriber = useMemo(() => ({ onNoteOn: handleMidiOn }), [handleMidiOn]);
  const { midiState, connectMidi } = useMidi(midiSubscriber);

  useEffect(() => {
    if (midiState.hasHardwareDevice) setInputMode('midi');
  }, [midiState.hasHardwareDevice]);

  // Microphone listener when inputMode === 'mic'
  useEffect(() => {
    if (inputMode !== 'mic') {
      pitchEngine.stop();
      return;
    }
    let cancelled = false;
    let lastAt = 0;
    void pitchEngine
      .start(
        (frame) => {
          if (cancelled || !frame.active || frame.midi === null || !frame.isOnset) return;
          const now = performance.now();
          if (now - lastAt < 260) return;
          lastAt = now;
          handlePlayedMidi(frame.midi, true);
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      )
      .catch(() => {
        // User can fall back to touch keys cleanly
      });
    return () => {
      cancelled = true;
      pitchEngine.stop();
    };
  }, [
    calibration.sensitivityThreshold,
    calibration.toleranceCents,
    calibration.transposeSemitones,
    handlePlayedMidi,
    inputMode,
  ]);

  const keyboardRange = useMemo<[number, number]>(() => {
    if (sightMode === 'phrase') {
      const midis: number[] = [];
      phrase.events.forEach((e) => {
        if (e.rhMidi !== undefined) midis.push(e.rhMidi);
        if (e.lhMidi !== undefined) midis.push(e.lhMidi);
      });
      if (midis.length === 0) return getWhiteUnitRange(57, 74);
      return getWhiteUnitRange(Math.min(...midis), Math.max(...midis));
    }
    if (sightMode === 'intervals') {
      return getWhiteUnitRange(
        Math.min(activeInterval.lowMidi, 55),
        Math.max(activeInterval.highMidi, 74)
      );
    }
    const all = [...activeChord.lhMidis, ...activeChord.rhMidis];
    return getWhiteUnitRange(Math.min(...all, 48), Math.max(...all, 76));
  }, [activeChord, activeInterval, phrase.events, sightMode]);

  // --- SVG Engraved 4-Bar Grand/Treble Staff ---
  const renderPhraseStaff = () => {
    const showBass = phraseLevel === 'twoHand' || phrase.events.some((e) => e.lhMidi !== undefined);
    const svgW = 860;
    const trebleTopY = 44;
    const bassTopY = 148;
    const svgH = showBass ? 236 : 138;
    const keyOffset = (phrase.keySharps + phrase.keyFlats) * 11;
    const contentStartX = 110 + keyOffset;
    const contentWidth = svgW - contentStartX - 24;
    const barWidth = contentWidth / 4;
    const beatsPerBar = phrase.timeSignature === '3/4' ? 3 : 4;

    const sharpSteps = [38, 35, 39];
    const flatSteps = [34, 37];

    return (
      <div className="w-full overflow-x-auto studio-scroll">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full min-w-[660px] h-auto select-none"
          role="img"
          aria-label="Four-bar sight-reading score"
        >
          {/* Brace if Grand Staff */}
          {showBass && (
            <path
              d={`M 18 ${trebleTopY} C 8 ${trebleTopY + 24}, 8 ${(trebleTopY + bassTopY + 48) / 2 - 10}, 15 ${(trebleTopY + bassTopY + 48) / 2} C 8 ${(trebleTopY + bassTopY + 48) / 2 + 10}, 8 ${bassTopY + 24}, 18 ${bassTopY + 48}`}
              fill="none"
              className="stroke-slate-500 dark:stroke-slate-400"
              strokeWidth="2.2"
            />
          )}

          {/* Treble 5 lines */}
          {[0, 1, 2, 3, 4].map((i) => (
            <line
              key={`tr-${i}`}
              x1="24"
              y1={trebleTopY + i * LINE_GAP}
              x2={svgW - 16}
              y2={trebleTopY + i * LINE_GAP}
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeWidth="1.2"
            />
          ))}
          <text
            x="30"
            y={trebleTopY + 41}
            fontSize="56"
            fontFamily="serif"
            className="fill-slate-800 dark:fill-slate-200"
          >
            𝄞
          </text>

          {/* Bass 5 lines */}
          {showBass && (
            <g>
              {[0, 1, 2, 3, 4].map((i) => (
                <line
                  key={`bs-${i}`}
                  x1="24"
                  y1={bassTopY + i * LINE_GAP}
                  x2={svgW - 16}
                  y2={bassTopY + i * LINE_GAP}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth="1.2"
                />
              ))}
              <text
                x="32"
                y={bassTopY + 39}
                fontSize="44"
                fontFamily="serif"
                className="fill-slate-800 dark:fill-slate-200"
              >
                𝄢
              </text>
            </g>
          )}

          {/* Key signature accidentals */}
          {Array.from({ length: phrase.keySharps }).map((_, idx) => {
            const stp = sharpSteps[idx] ?? 38;
            const y = trebleTopY + (38 - stp) * HALF_GAP + 5;
            return (
              <text
                key={`ks-s-${idx}`}
                x={68 + idx * 11}
                y={y}
                fontSize="18"
                className="fill-slate-800 dark:fill-slate-200"
              >
                ♯
              </text>
            );
          })}
          {Array.from({ length: phrase.keyFlats }).map((_, idx) => {
            const stp = flatSteps[idx] ?? 34;
            const y = trebleTopY + (38 - stp) * HALF_GAP + 5;
            return (
              <text
                key={`ks-f-${idx}`}
                x={68 + idx * 11}
                y={y}
                fontSize="18"
                className="fill-slate-800 dark:fill-slate-200"
              >
                ♭
              </text>
            );
          })}

          {/* Time Signature */}
          <g className="fill-slate-800 dark:fill-slate-200 font-serif font-bold">
            <text x={78 + keyOffset} y={trebleTopY + 21} fontSize="22">
              {phrase.timeSignature.split('/')[0]}
            </text>
            <text x={78 + keyOffset} y={trebleTopY + 44} fontSize="22">
              {phrase.timeSignature.split('/')[1]}
            </text>
            {showBass && (
              <>
                <text x={78 + keyOffset} y={bassTopY + 21} fontSize="22">
                  {phrase.timeSignature.split('/')[0]}
                </text>
                <text x={78 + keyOffset} y={bassTopY + 44} fontSize="22">
                  {phrase.timeSignature.split('/')[1]}
                </text>
              </>
            )}
          </g>

          {/* Barlines (4 bars + double final barline) */}
          {[0, 1, 2, 3, 4].map((b) => {
            const bx = b === 0 ? 24 : contentStartX + b * barWidth - 8;
            const y1 = trebleTopY;
            const y2 = (showBass ? bassTopY : trebleTopY) + 4 * LINE_GAP;
            return (
              <g key={`bar-${b}`}>
                <line
                  x1={bx}
                  y1={y1}
                  x2={bx}
                  y2={y2}
                  className="stroke-slate-400 dark:stroke-slate-600"
                  strokeWidth={b === 4 ? '3' : '1.4'}
                />
                {b === 4 && (
                  <line
                    x1={bx - 5}
                    y1={y1}
                    x2={bx - 5}
                    y2={y2}
                    className="stroke-slate-400 dark:stroke-slate-600"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            );
          })}

          {/* Notes & Rests */}
          {phrase.events.map((ev, idx) => {
            const x =
              contentStartX +
              (ev.bar - 1) * barWidth +
              ((ev.beat + 0.35) / beatsPerBar) * (barWidth - 16);
            const isCursor = idx === activeEventIdx || idx === previewEventIdx;
            const isDone =
              !ev.isRest &&
              (phraseComplete || (activeEventIdx >= 0 && idx < activeEventIdx));

            const noteClass = isCursor
              ? 'fill-sky-500 stroke-sky-500'
              : isDone
                ? 'fill-emerald-500 stroke-emerald-500'
                : 'fill-slate-900 dark:fill-slate-100 stroke-slate-900 dark:stroke-slate-100';

            if (ev.isRest) {
              return (
                <g key={ev.id}>
                  <text
                    x={x}
                    y={trebleTopY + 34}
                    textAnchor="middle"
                    fontSize="28"
                    fontFamily="serif"
                    className="fill-slate-500 dark:fill-slate-400"
                  >
                    𝄽
                  </text>
                  <text
                    x={x}
                    y={trebleTopY + 64}
                    textAnchor="middle"
                    className="font-mono text-[9px] fill-slate-400"
                  >
                    shh
                  </text>
                </g>
              );
            }

            const renderSingleNote = (midi: number, clef: StaffClef) => {
              const topY = clef === 'treble' ? trebleTopY : bassTopY;
              const y = staffY(midi, clef, topY, ev.preferFlat);
              const lgs = ledgerYs(midi, clef, topY, ev.preferFlat);
              const isHollow = ev.durationBeats >= 2;
              const stemUp =
                clef === 'treble'
                  ? midiToDiatonicStep(midi, ev.preferFlat) < 34
                  : midiToDiatonicStep(midi, ev.preferFlat) < 22;
              const isEighth = ev.durationBeats <= 0.5;

              return (
                <g key={`${ev.id}-${clef}`}>
                  {lgs.map((ly) => (
                    <line
                      key={ly}
                      x1={x - 11}
                      y1={ly}
                      x2={x + 11}
                      y2={ly}
                      className={noteClass}
                      strokeWidth="1.4"
                    />
                  ))}
                  {/* Stem */}
                  <line
                    x1={stemUp ? x + 5.8 : x - 5.8}
                    y1={y}
                    x2={stemUp ? x + 5.8 : x - 5.8}
                    y2={stemUp ? y - 28 : y + 28}
                    className={noteClass}
                    strokeWidth="1.6"
                  />
                  {/* Eighth flag */}
                  {isEighth && (
                    <path
                      d={
                        stemUp
                          ? `M ${x + 5.8} ${y - 28} Q ${x + 14} ${y - 21} ${x + 12} ${y - 12}`
                          : `M ${x - 5.8} ${y + 28} Q ${x + 3} ${y + 21} ${x + 2} ${y + 12}`
                      }
                      fill="none"
                      className={noteClass}
                      strokeWidth="2"
                    />
                  )}
                  {/* Notehead */}
                  <ellipse
                    cx={x}
                    cy={y}
                    rx="6.2"
                    ry="4.6"
                    transform={`rotate(-18 ${x} ${y})`}
                    className={noteClass}
                    fill={isHollow ? 'none' : undefined}
                    strokeWidth={isHollow ? '2' : '0.8'}
                  />
                </g>
              );
            };

            return (
              <g key={ev.id}>
                {isCursor && (
                  <rect
                    x={x - 14}
                    y={trebleTopY - 14}
                    width="28"
                    height={(showBass ? bassTopY + 62 : trebleTopY + 62) - (trebleTopY - 14)}
                    rx="8"
                    className="fill-sky-500/12"
                  />
                )}
                {ev.rhMidi !== undefined && renderSingleNote(ev.rhMidi, 'treble')}
                {ev.lhMidi !== undefined && renderSingleNote(ev.lhMidi, 'bass')}
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  // --- SVG Render for Interval / Chord Flashcards ---
  const renderCardStaff = (
    clef: StaffClef | 'grand',
    rhMidis: number[],
    lhMidis: number[],
    harmonic: boolean
  ) => {
    const isGrand = clef === 'grand';
    const topT = 44;
    const topB = isGrand ? 142 : 44;
    const svgW = 340;
    const svgH = isGrand ? 228 : 136;

    const drawNotes = (midis: number[], targetClef: StaffClef, topY: number) =>
      midis.map((m, idx) => {
        const x = harmonic ? 190 : 155 + idx * 62;
        const y = staffY(m, targetClef, topY);
        const lgs = ledgerYs(m, targetClef, topY);
        const acc = getAccidental(m);
        return (
          <g key={`${targetClef}-${m}-${idx}`}>
            {lgs.map((ly) => (
              <line
                key={ly}
                x1={x - 14}
                y1={ly}
                x2={x + 14}
                y2={ly}
                className="stroke-slate-500 dark:stroke-slate-400"
                strokeWidth="1.6"
              />
            ))}
            {acc && (
              <text x={x - 20} y={y + 5} fontSize="18" className="fill-slate-900 dark:fill-white">
                {acc === 'sharp' ? '♯' : '♭'}
              </text>
            )}
            <ellipse
              cx={x}
              cy={y}
              rx="8"
              ry="5.8"
              transform={`rotate(-18 ${x} ${y})`}
              className="fill-slate-900 dark:fill-white"
            />
          </g>
        );
      });

    return (
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[360px] mx-auto h-auto select-none">
        {(clef === 'treble' || isGrand) && (
          <g>
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={`ct-${i}`}
                x1="28"
                y1={topT + i * LINE_GAP}
                x2={svgW - 24}
                y2={topT + i * LINE_GAP}
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth="1.4"
              />
            ))}
            <text x="38" y={topT + 42} fontSize="58" fontFamily="serif" className="fill-slate-800 dark:fill-slate-100">
              𝄞
            </text>
            {drawNotes(rhMidis, 'treble', topT)}
          </g>
        )}
        {(clef === 'bass' || isGrand) && (
          <g>
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={`cb-${i}`}
                x1="28"
                y1={topB + i * LINE_GAP}
                x2={svgW - 24}
                y2={topB + i * LINE_GAP}
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth="1.4"
              />
            ))}
            <text x="40" y={topB + 40} fontSize="46" fontFamily="serif" className="fill-slate-800 dark:fill-slate-100">
              𝄢
            </text>
            {drawNotes(lhMidis, 'bass', topB)}
          </g>
        )}
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      {/* Mode & Input Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1"
          role="tablist"
          aria-label="Multi-bar and shape sight-reading modes"
        >
          {(
            [
              { id: 'phrase', label: '4-Bar Unseen Phrases' },
              { id: 'intervals', label: 'Interval Sight-Reading' },
              { id: 'chords', label: 'Two-Hand Chord Shapes' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={sightMode === m.id}
              onClick={() => {
                stopPreview();
                setSightMode(m.id);
              }}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sightMode === m.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1">
            {(
              [
                { id: 'midi', label: 'MIDI', icon: Cable },
                { id: 'mic', label: 'Mic', icon: Mic },
                { id: 'keys', label: 'Touch Keys', icon: Piano },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setInputMode(opt.id);
                    if (opt.id === 'midi' && !midiState.hasHardwareDevice) void connectMidi();
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    inputMode === opt.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-sky-500" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowKeyNames((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
              showKeyNames
                ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Key Labels
          </button>
        </div>
      </div>

      {/* ============================================================= */}
      {/* MODE 1: 4-BAR CONTINUOUS UNSEEN PHRASE SIGHT-READER           */}
      {/* ============================================================= */}
      {sightMode === 'phrase' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-sky-600 dark:text-sky-400">{phrase.keyName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{phrase.timeSignature}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Phrases Cleared: {phrasesCleared}</span>
                {phraseMistakes > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      Slips: {phraseMistakes}
                    </span>
                  </>
                )}
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                Unseen 4-Bar Sight-Reading Score
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'starter', label: 'Starter C-Pos' },
                  { id: 'grade1', label: 'Grade 1 + Rests' },
                  { id: 'grade2', label: 'Grade 2 Keys & 8ths' },
                  { id: 'twoHand', label: 'Two-Hand Grand Staff' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => generateNewPhrase(lvl.id)}
                  className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    phraseLevel === lvl.id
                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Engraved 4-Bar Staff */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-3 sm:p-4">
            {renderPhraseStaff()}
          </div>

          {/* Live Status + Transport Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              className={`flex items-center gap-2 text-xs font-medium ${
                phraseComplete
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {phraseComplete ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <Music2 className="h-4 w-4 shrink-0 text-sky-500" />
              )}
              <span>{phraseFeedback}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={playPhrasePreview}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isPreviewingPhrase ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop Hear
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Hear Score
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetPhraseProgress}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
              <button
                type="button"
                onClick={() => generateNewPhrase()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                New Unseen Phrase
              </button>
            </div>
          </div>

          {/* Interactive Keyboard */}
          <div className="h-32 sm:h-36">
            <CasioKeyboard
              viewRange={keyboardRange}
              targetNotes={[]}
              matchedMidis={midiState.heldMidis}
              detectedMidi={null}
              isWrongPitch={false}
              pressedMidis={pressedMidis}
              showNoteNames={showKeyNames}
              onKeyPress={(midi) => {
                setPressedMidis([midi]);
                handlePlayedMidi(midi, false);
              }}
              onKeyRelease={() => setPressedMidis([])}
            />
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODE 2: INTERVAL SIGHT-READING FLASHCARDS                     */}
      {/* ============================================================= */}
      {sightMode === 'intervals' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Interval Geometry Flashcards (2nds → Octaves)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Train your eye to spot Steps, Skips, 4ths, 5ths, and Octaves without spelling every letter.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              Streak {intervalStreak}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>{activeInterval.harmonic ? 'Harmonic (Stacked)' : 'Melodic (Step-by-Step)'}</span>
                <button
                  type="button"
                  onClick={() => {
                    pianoSynth.playNote(activeInterval.lowMidi, 0.65, 0.78);
                    window.setTimeout(
                      () => pianoSynth.playNote(activeInterval.highMidi, 0.75, 0.8),
                      activeInterval.harmonic ? 30 : 320
                    );
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Hear Interval
                </button>
              </div>
              {renderCardStaff(
                activeInterval.clef,
                activeInterval.clef === 'treble' ? [activeInterval.lowMidi, activeInterval.highMidi] : [],
                activeInterval.clef === 'bass' ? [activeInterval.lowMidi, activeInterval.highMidi] : [],
                activeInterval.harmonic
              )}
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div
                className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                  intervalFeedback.kind === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : intervalFeedback.kind === 'err'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                }`}
              >
                {intervalFeedback.text}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['2nd', '3rd', '4th', '5th', '6th', '8ve'].map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => {
                      if (choice === activeInterval.shortName) {
                        setIntervalStreak((s) => s + 1);
                        pianoSynth.playNote(activeInterval.lowMidi, 0.5, 0.72);
                        pianoSynth.playNote(activeInterval.highMidi, 0.5, 0.78);
                        setIntervalFeedback({
                          kind: 'ok',
                          text: `Exact match: ${activeInterval.intervalName} — ${activeInterval.visualRule}`,
                        });
                        window.setTimeout(() => {
                          setIntervalIdx((i) => (i + 1) % INTERVAL_CARDS.length);
                          setIntervalFeedback({ kind: 'idle', text: 'Next interval!' });
                        }, 800);
                      } else {
                        setIntervalStreak(0);
                        setIntervalFeedback({
                          kind: 'err',
                          text: `Not a ${choice} — count lines & spaces from bottom note to top note.`,
                        });
                      }
                    }}
                    className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-sm font-bold text-slate-900 dark:text-white hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-32 sm:h-36">
            <CasioKeyboard
              viewRange={keyboardRange}
              targetNotes={[]}
              matchedMidis={midiState.heldMidis}
              detectedMidi={null}
              isWrongPitch={false}
              pressedMidis={pressedMidis}
              showNoteNames={showKeyNames}
              onKeyPress={(midi) => {
                setPressedMidis([midi]);
                handlePlayedMidi(midi, false);
              }}
              onKeyRelease={() => setPressedMidis([])}
            />
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODE 3: TWO-HAND & BLOCK CHORD SHAPE FLASHCARDS               */}
      {/* ============================================================= */}
      {sightMode === 'chords' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Chord Block &amp; Two-Hand Grand Staff Flashcards
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recognize Root Snowman triads, 1st/2nd inversions, and two-hand harmonies in one glance.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              Streak {chordStreak}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>{activeChord.inversionLabel}</span>
                <button
                  type="button"
                  onClick={() => {
                    [...activeChord.lhMidis, ...activeChord.rhMidis].forEach((m) =>
                      pianoSynth.playNote(m, 0.9, 0.72)
                    );
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Hear Chord
                </button>
              </div>
              {renderCardStaff(activeChord.clef, activeChord.rhMidis, activeChord.lhMidis, true)}
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div
                className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                  chordFeedback.kind === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : chordFeedback.kind === 'err'
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                }`}
              >
                {chordFeedback.text}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {['C Major', 'F Major', 'G Major', 'A Minor', 'D Minor'].map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      if (activeChord.name.startsWith(label)) {
                        setChordStreak((s) => s + 1);
                        [...activeChord.lhMidis, ...activeChord.rhMidis].forEach((m) =>
                          pianoSynth.playNote(m, 0.7, 0.72)
                        );
                        setChordFeedback({
                          kind: 'ok',
                          text: `Yes! ${activeChord.name} — ${activeChord.visualHint}`,
                        });
                        window.setTimeout(() => {
                          chordHitsRef.current.clear();
                          setChordIdx((i) => (i + 1) % CHORD_CARDS.length);
                          setChordFeedback({ kind: 'idle', text: 'Next chord shape!' });
                        }, 850);
                      } else {
                        setChordStreak(0);
                        setChordFeedback({
                          kind: 'err',
                          text: `Not ${label} — check the lowest root note and spacing.`,
                        });
                      }
                    }}
                    className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-32 sm:h-36">
            <CasioKeyboard
              viewRange={keyboardRange}
              targetNotes={[]}
              matchedMidis={midiState.heldMidis}
              detectedMidi={null}
              isWrongPitch={false}
              pressedMidis={pressedMidis}
              showNoteNames={showKeyNames}
              onKeyPress={(midi) => {
                setPressedMidis([midi]);
                handlePlayedMidi(midi, false);
              }}
              onKeyRelease={() => setPressedMidis([])}
            />
          </div>
        </div>
      )}
    </div>
  );
};
