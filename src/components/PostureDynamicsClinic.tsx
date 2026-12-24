import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Cable,
  CheckCircle2,
  Circle,
  Footprints,
  Hand as HandIcon,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { useMidi } from '../hooks/useMidi';
import { LearningStyle } from '../types/music';
import {
  getIndianSaOption,
  isBlackKey,
  midiToNoteName,
} from '../utils/musicTheory';

interface PostureDynamicsClinicProps {
  learningStyle: LearningStyle;
  saPitchClass?: number;
  /** Optional Guided Path continuation callback so learners never get stranded after the clinic */
  onCompleteAndNext?: () => void;
  nextStepLabel?: string;
  onBackToRoadmap?: () => void;
}

type DynamicGoalId = 'soft' | 'singing' | 'bold' | 'crescendo';
type PostureCheckId = 'wrist' | 'thumb' | 'bench';

interface DynamicGoal {
  id: DynamicGoalId;
  title: string;
  target: string;
  hint: string;
}

interface WarmupStep {
  midi: number;
  label: string;
  finger: 1 | 2 | 3 | 4 | 5;
  shortcut: string;
  cue: string;
}

const DYNAMIC_GOALS: DynamicGoal[] = [
  {
    id: 'soft',
    title: '1. Whisper Soft (p / pp)',
    target: 'Play 3 gentle notes below velocity 55',
    hint: 'Drop finger weight slowly into the keybed — essential for Left-Hand accompaniment & Alap.',
  },
  {
    id: 'singing',
    title: '2. Singing Tone (mf)',
    target: 'Play 3 balanced notes between velocity 62 and 94',
    hint: 'Warm, even melody weight — your everyday singing voice on piano & harmonium.',
  },
  {
    id: 'bold',
    title: '3. Concert Bold (f / ff)',
    target: 'Play 3 strong notes above velocity 98',
    hint: 'Use relaxed forearm weight (never stiff fingers!) for dramatic accents and Sam (×) landings.',
  },
  {
    id: 'crescendo',
    title: '4. Smooth Crescendo (p → f)',
    target: 'Play 4 consecutive notes getting progressively louder',
    hint: 'Build smoothly from soft to strong across 4 strikes without jumping suddenly.',
  },
];

export const PostureDynamicsClinic: React.FC<PostureDynamicsClinicProps> = ({
  learningStyle,
  saPitchClass = 10,
  onCompleteAndNext,
  nextStepLabel,
  onBackToRoadmap,
}) => {
  const isIndian = learningStyle === 'indian';
  const saOption = useMemo(() => getIndianSaOption(saPitchClass), [saPitchClass]);

  // Step 1: Interactive 3-Point Posture Self-Check
  const [checkedPosture, setCheckedPosture] = useState<Set<PostureCheckId>>(new Set());
  const togglePostureCheck = (id: PostureCheckId) => {
    setCheckedPosture((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Step 2: Playable 5-Finger Curved-Arch Warm-Up (Up & Down: 9 notes)
  const warmupSteps: WarmupStep[] = useMemo(() => {
    if (isIndian) {
      const sa = saOption.madhyaSaMidi;
      const base: WarmupStep[] = [
        { midi: sa, label: 'Sa', finger: 1, shortcut: 'A', cue: 'Rest side-tip of thumb (or finger 2 on black Sa) gently.' },
        { midi: sa + 2, label: 'Re', finger: 2, shortcut: 'S', cue: 'Drop finger 2 on its rounded pad—keep wrist level.' },
        { midi: sa + 4, label: 'Ga', finger: 3, shortcut: 'D', cue: 'Curved finger 3—imagine holding a delicate bubble.' },
        { midi: sa + 5, label: 'Ma', finger: 4, shortcut: 'F', cue: 'Relax ring finger 4—don’t lift pinky 5 stiffly.' },
        { midi: sa + 7, label: 'Pa', finger: 5, shortcut: 'G', cue: 'Stand tall on finger 5’s tip—never collapse sideways.' },
      ];
      return [
        base[0],
        base[1],
        base[2],
        base[3],
        base[4],
        base[3],
        base[2],
        base[1],
        base[0],
      ];
    }
    const base: WarmupStep[] = [
      { midi: 60, label: 'C4', finger: 1, shortcut: 'A', cue: 'Touch C4 with the outer side-tip of thumb 1.' },
      { midi: 62, label: 'D4', finger: 2, shortcut: 'S', cue: 'Drop curved finger 2—keep your wrist level & loose.' },
      { midi: 64, label: 'E4', finger: 3, shortcut: 'D', cue: 'Rounded finger 3—imagine a soap bubble under your palm.' },
      { midi: 65, label: 'F4', finger: 4, shortcut: 'F', cue: 'Gentle finger 4—keep shoulders dropped and relaxed.' },
      { midi: 67, label: 'G4', finger: 5, shortcut: 'G', cue: 'Stand tall on pinky 5’s tip—avoid rolling your hand flat.' },
    ];
    return [
      base[0],
      base[1],
      base[2],
      base[3],
      base[4],
      base[3],
      base[2],
      base[1],
      base[0],
    ];
  }, [isIndian, saOption.madhyaSaMidi]);

  const [warmupIndex, setWarmupIndex] = useState<number>(0);
  const [warmupDone, setWarmupDone] = useState<boolean>(false);
  const [wrongNoteMsg, setWrongNoteMsg] = useState<string | null>(null);
  const [activeKeyMidi, setActiveKeyMidi] = useState<number | null>(null);
  const [isDemoPlaying, setIsDemoPlaying] = useState<boolean>(false);
  const demoTimersRef = useRef<number[]>([]);
  const activeKeyTimerRef = useRef<number | null>(null);

  // Reset warm-up when style or Indian Sa scale changes
  useEffect(() => {
    setWarmupIndex(0);
    setWarmupDone(false);
    setWrongNoteMsg(null);
  }, [isIndian, saPitchClass]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
      if (activeKeyTimerRef.current !== null) window.clearTimeout(activeKeyTimerRef.current);
    };
  }, []);

  const currentWarmupStep = warmupDone ? null : warmupSteps[warmupIndex] ?? null;

  // Build 1-octave interactive keyboard range covering the 5-finger span cleanly
  const keyboardRange = useMemo(() => {
    if (isIndian) {
      const minMidi = Math.min(...warmupSteps.map((s) => s.midi));
      // Start on C or F below minMidi so keyboard layout always starts on a white key cleanly
      let start = minMidi - 1;
      while (isBlackKey(start)) start -= 1;
      const end = start + 14; // ~1+ octave
      const keys: number[] = [];
      for (let m = start; m <= end; m++) keys.push(m);
      return keys;
    }
    // Western: C4 (60) to C5 (72)
    const keys: number[] = [];
    for (let m = 60; m <= 72; m++) keys.push(m);
    return keys;
  }, [isIndian, warmupSteps]);

  const whiteKeys = useMemo(() => keyboardRange.filter((m) => !isBlackKey(m)), [keyboardRange]);
  const blackKeys = useMemo(() => keyboardRange.filter((m) => isBlackKey(m)), [keyboardRange]);

  const fingerByMidi = useMemo(() => {
    const map = new Map<number, { finger: number; label: string; shortcut: string }>();
    for (const st of warmupSteps.slice(0, 5)) {
      map.set(st.midi, { finger: st.finger, label: st.label, shortcut: st.shortcut });
    }
    return map;
  }, [warmupSteps]);

  // Step 3: Live Velocity, Articulation & Sustain Pedal Clinic state
  const [lastVelocity, setLastVelocity] = useState<number>(0);
  const [lastDynamicLabel, setLastDynamicLabel] = useState<string>('—');
  const [recentVels, setRecentVels] = useState<number[]>([]);
  const [completedGoals, setCompletedGoals] = useState<Set<DynamicGoalId>>(new Set());

  const [articulationReadout, setArticulationReadout] = useState<{
    kind: 'legato' | 'staccato' | 'detached' | 'idle';
    detail: string;
  }>({
    kind: 'idle',
    detail: 'Play a few notes in a row to measure smooth Legato overlap vs. crisp Staccato taps.',
  });
  const lastNoteOnMsRef = useRef<number>(0);
  const lastNoteOffMsRef = useRef<number>(0);
  const activeHeldCountRef = useRef<number>(0);

  const [pedalHits, setPedalHits] = useState<number>(0);
  const [pedalCoach, setPedalCoach] = useState<string>(
    'Play a chord, press Sustain (CC64), then play the next chord and lift+re-press immediately after.'
  );
  const lastChordTimeRef = useRef<number>(0);
  const prevSustainRef = useRef<boolean>(false);

  const handleVelocitySample = useCallback((velocity: number, dynLabel: string) => {
    setLastVelocity(velocity);
    setLastDynamicLabel(dynLabel);
    setRecentVels((prev) => {
      const next = [...prev.slice(-5), velocity];
      setCompletedGoals((done) => {
        const updated = new Set(done);
        const last3 = next.slice(-3);
        const last4 = next.slice(-4);
        if (last3.length === 3 && last3.every((v) => v <= 55)) updated.add('soft');
        if (last3.length === 3 && last3.every((v) => v >= 62 && v <= 94)) updated.add('singing');
        if (last3.length === 3 && last3.every((v) => v >= 98)) updated.add('bold');
        if (
          last4.length === 4 &&
          last4[1] > last4[0] + 6 &&
          last4[2] > last4[1] + 6 &&
          last4[3] > last4[2] + 6
        ) {
          updated.add('crescendo');
        }
        return updated;
      });
      return next;
    });
  }, []);

  const flashKey = useCallback((midi: number) => {
    setActiveKeyMidi(midi);
    if (activeKeyTimerRef.current !== null) window.clearTimeout(activeKeyTimerRef.current);
    activeKeyTimerRef.current = window.setTimeout(() => {
      setActiveKeyMidi(null);
    }, 260);
  }, []);

  const evaluateWarmupNote = useCallback(
    (midi: number) => {
      setWarmupIndex((idx) => {
        if (idx >= warmupSteps.length) return idx;
        const expected = warmupSteps[idx];
        if (!expected) return idx;
        // Accept exact MIDI or same pitch class (for players practicing an octave lower/higher on MIDI)
        if (midi === expected.midi || midi % 12 === expected.midi % 12) {
          setWrongNoteMsg(null);
          const nextIdx = idx + 1;
          if (nextIdx >= warmupSteps.length) {
            setWarmupDone(true);
          }
          return nextIdx;
        }
        setWrongNoteMsg(
          `Aim for ${expected.label} (Finger ${expected.finger}) — you played ${midiToNoteName(midi)}.`
        );
        return idx;
      });
    },
    [warmupSteps]
  );

  const handleVirtualKeyPress = useCallback(
    (midi: number, velocity = 78, dynLabel = 'mf') => {
      void pianoSynth.playNote(midi, 0.55, velocity / 127);
      flashKey(midi);
      handleVelocitySample(velocity, dynLabel);
      evaluateWarmupNote(midi);
    },
    [evaluateWarmupNote, flashKey, handleVelocitySample]
  );

  // Computer keyboard shortcuts A S D F G for the 5 warm-up keys
  useEffect(() => {
    const keyMap: Record<string, number> = {
      a: warmupSteps[0].midi,
      s: warmupSteps[1].midi,
      d: warmupSteps[2].midi,
      f: warmupSteps[3].midi,
      g: warmupSteps[4].midi,
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const midi = keyMap[e.key.toLowerCase()];
      if (midi !== undefined) {
        e.preventDefault();
        handleVirtualKeyPress(midi, 76, 'mf');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleVirtualKeyPress, warmupSteps]);

  const handlePlayWarmupDemo = () => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    setIsDemoPlaying(true);
    warmupSteps.forEach((step, idx) => {
      const id = window.setTimeout(() => {
        void pianoSynth.playNote(step.midi, 0.45, 0.65);
        flashKey(step.midi);
        if (idx === warmupSteps.length - 1) {
          const endId = window.setTimeout(() => setIsDemoPlaying(false), 450);
          demoTimersRef.current.push(endId);
        }
      }, idx * 420);
      demoTimersRef.current.push(id);
    });
  };

  const midiSubscriber = useMemo(
    () => ({
      onNoteOn: (ev: { midi: number; velocity: number; dynamicLabel: string; heldMidis: number[] }) => {
        const now = performance.now();
        flashKey(ev.midi);
        handleVelocitySample(ev.velocity, ev.dynamicLabel);
        evaluateWarmupNote(ev.midi);
        lastChordTimeRef.current = now;

        // Articulation detection: if previous note is still held (overlap) => Legato!
        if (activeHeldCountRef.current > 0 && now - lastNoteOnMsRef.current > 110) {
          setArticulationReadout({
            kind: 'legato',
            detail: 'Smooth Legato! You connected into the next key before releasing the previous one.',
          });
        } else if (lastNoteOffMsRef.current > 0) {
          const gapMs = now - lastNoteOffMsRef.current;
          if (gapMs > 180) {
            setArticulationReadout({
              kind: 'detached',
              detail: `Detached phrasing (${Math.round(gapMs)}ms air gap between notes).`,
            });
          }
        }
        lastNoteOnMsRef.current = now;
        activeHeldCountRef.current = ev.heldMidis.length;
      },
      onNoteOff: (ev: { heldMidis: number[] }) => {
        const now = performance.now();
        const heldMs = now - lastNoteOnMsRef.current;
        if (heldMs > 15 && heldMs < 165) {
          setArticulationReadout({
            kind: 'staccato',
            detail: `Crisp Staccato tap! (${Math.round(heldMs)}ms key contact — clean bounce).`,
          });
        }
        lastNoteOffMsRef.current = now;
        activeHeldCountRef.current = ev.heldMidis.length;
      },
    }),
    [evaluateWarmupNote, flashKey, handleVelocitySample]
  );

  const { midiState } = useMidi(midiSubscriber);

  // Track Sustain Pedal CC64 transitions for syncopated pedaling feedback
  useEffect(() => {
    const isDown = midiState.sustainDown;
    const wasDown = prevSustainRef.current;
    prevSustainRef.current = isDown;

    if (!wasDown && isDown && lastChordTimeRef.current > 0) {
      const delayMs = performance.now() - lastChordTimeRef.current;
      if (delayMs >= 40 && delayMs <= 420) {
        setPedalHits((h) => h + 1);
        setPedalCoach(
          `Clean syncopated pedal catch! (${Math.round(delayMs)}ms after strike — zero harmonic blur).`
        );
      } else if (delayMs < 40) {
        setPedalCoach(
          'Pressed pedal at the exact same instant as the key — try striking first, then catching 100ms later!'
        );
      }
    }
  }, [midiState.sustainDown]);

  const simulateTouchDynamic = (vel: number, label: string, midi: number) => {
    void pianoSynth.playNote(midi, 0.55, vel / 127);
    flashKey(midi);
    handleVelocitySample(vel, label);
  };

  const clinicReadyToAdvance = warmupDone || checkedPosture.size === 3;
  const accentText = isIndian ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400';

  return (
    <div className="space-y-6">
      {/* Guided 3-Minute Clinic Progress Summary */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <span className={`font-semibold ${accentText}`}>3-Min Interactive Clinic:</span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            {checkedPosture.size === 3 ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>
              1. Posture Check <strong className="font-mono">{checkedPosture.size}/3</strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            {warmupDone ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Circle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>
              2. Curved-Finger Warm-Up{' '}
              <strong className="font-mono">
                {Math.min(warmupIndex, warmupSteps.length)}/{warmupSteps.length}
              </strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span>
              3. Touch Lab <strong className="font-mono">{completedGoals.size}/4</strong> (optional)
            </span>
          </span>
        </div>

        {onCompleteAndNext && (
          <button
            type="button"
            onClick={onCompleteAndNext}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              clinicReadyToAdvance
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-500'
            }`}
          >
            <span>
              {clinicReadyToAdvance
                ? nextStepLabel
                  ? `Next: ${nextStepLabel}`
                  : 'Continue Guided Path'
                : nextStepLabel
                  ? `Skip to ${nextStepLabel}`
                  : 'Next Step'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Section 1: Interactive 3-Point Posture Self-Check */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <HandIcon className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isIndian
                  ? 'Step 1 · Guru Posture & Hand-Form Check'
                  : 'Step 1 · Conservatory Posture & Hand-Shape Check'}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Tap each card once you’ve adjusted your posture at the keyboard, then play the 5-finger warm-up below.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
            {checkedPosture.size}/3 checked
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Diagram 1: Level Wrist & Curved Arch */}
          <button
            type="button"
            onClick={() => togglePostureCheck('wrist')}
            aria-pressed={checkedPosture.has('wrist')}
            className={`text-left rounded-xl border p-4 space-y-2.5 transition-colors cursor-pointer ${
              checkedPosture.has('wrist')
                ? 'border-emerald-500/60 bg-emerald-500/[0.06] dark:bg-emerald-950/25'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-sky-400'
            }`}
          >
            <svg viewBox="0 0 220 90" className="w-full h-20 block" aria-hidden="true">
              <rect x="118" y="64" width="90" height="14" rx="3" className="fill-white dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.5" />
              <path d="M 14 54 L 106 54" className="stroke-sky-500" strokeWidth="6" strokeLinecap="round" />
              <path d="M 106 54 Q 134 20 156 64" fill="none" className="stroke-emerald-500" strokeWidth="5" strokeLinecap="round" />
              <circle cx="134" cy="54" r="14" fill="none" className="stroke-amber-400/70" strokeWidth="1.5" strokeDasharray="3 3" />
            </svg>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                1. Level Wrist &amp; &ldquo;Bubble&rdquo; Arch
              </h3>
              {checkedPosture.has('wrist') ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-slate-400 shrink-0" />
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Imagine holding a delicate soap bubble under your palm. Keep your forearm parallel to the floor and play on rounded fingertips — never flat collapsed knuckles.
            </p>
          </button>

          {/* Diagram 2: Thumb on its Side */}
          <button
            type="button"
            onClick={() => togglePostureCheck('thumb')}
            aria-pressed={checkedPosture.has('thumb')}
            className={`text-left rounded-xl border p-4 space-y-2.5 transition-colors cursor-pointer ${
              checkedPosture.has('thumb')
                ? 'border-emerald-500/60 bg-emerald-500/[0.06] dark:bg-emerald-950/25'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-sky-400'
            }`}
          >
            <svg viewBox="0 0 220 90" className="w-full h-20 block" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <rect
                  key={i}
                  x={28 + i * 33}
                  y="24"
                  width="30"
                  height="56"
                  rx="4"
                  className="fill-white dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth="1.2"
                />
              ))}
              <rect x="49" y="24" width="18" height="34" rx="3" className="fill-slate-900" />
              <rect x="82" y="24" width="18" height="34" rx="3" className="fill-slate-900" />
              <circle cx="43" cy="68" r="6" className="fill-sky-500" />
              <path d="M 48 66 Q 90 84 126 66" fill="none" className="stroke-emerald-500" strokeWidth="2.5" strokeDasharray="4 2" />
              <circle cx="128" cy="66" r="5" className="fill-emerald-500" />
            </svg>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                2. Thumb Side-Tip &amp; Early Tuck
              </h3>
              {checkedPosture.has('thumb') ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-slate-400 shrink-0" />
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Touch white keys with the outer side corner of your thumb (never hanging off the key edge). Begin tucking thumb 1 quietly the instant finger 2 plays!
            </p>
          </button>

          {/* Diagram 3: Seated Distance / Black-Key Depth */}
          <button
            type="button"
            onClick={() => togglePostureCheck('bench')}
            aria-pressed={checkedPosture.has('bench')}
            className={`text-left rounded-xl border p-4 space-y-2.5 transition-colors cursor-pointer ${
              checkedPosture.has('bench')
                ? 'border-emerald-500/60 bg-emerald-500/[0.06] dark:bg-emerald-950/25'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-sky-400'
            }`}
          >
            <svg viewBox="0 0 220 90" className="w-full h-20 block" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <rect
                  key={i}
                  x={28 + i * 33}
                  y="20"
                  width="30"
                  height="60"
                  rx="4"
                  className="fill-white dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth="1.2"
                />
              ))}
              <rect x="49" y="20" width="18" height="36" rx="3" className="fill-amber-500" />
              <rect x="82" y="20" width="18" height="36" rx="3" className="fill-amber-500" />
              <rect x="148" y="20" width="18" height="36" rx="3" className="fill-slate-900" />
              <line x1="26" y1="44" x2="195" y2="44" className="stroke-sky-500" strokeWidth="1.5" strokeDasharray="4 3" />
            </svg>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isIndian
                  ? `3. ${saOption.fullLabel} Forward Hand Depth`
                  : '3. Bench Distance & Deep Key Position'}
              </h3>
              {checkedPosture.has('bench') ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-slate-400 shrink-0" />
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isIndian
                ? 'Sit centered with fingers resting near the black-key zone so fingers 2–3–4 land effortlessly on Kali keys while thumb 1 pivots cleanly onto white keys.'
                : 'Sit on the front half of the bench at arm’s length from Middle C, elbows slightly in front of your torso so both white and black keys feel equally reachable.'}
            </p>
          </button>
        </div>
      </section>

      {/* Section 2: PLAYABLE Guided 5-Finger Curved-Arch Warm-Up */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className={`h-4 w-4 ${accentText}`} aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isIndian
                  ? `Step 2 · Play the Curved-Finger Sa–Pa Warm-Up (${saOption.shortLabel} Bilawal)`
                  : 'Step 2 · Play the Curved-Finger 5-Note Warm-Up (C4 → G4 → C4)'}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Play each glowing key on your MIDI keyboard, tap the piano below, or press keys{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                A S D F G
              </span>{' '}
              with rounded fingertips and a relaxed wrist.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePlayWarmupDemo}
              disabled={isDemoPlaying}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {isDemoPlaying ? 'Playing…' : 'Hear Demo'}
            </button>
            <button
              type="button"
              onClick={() => {
                setWarmupIndex(0);
                setWarmupDone(false);
                setWrongNoteMsg(null);
              }}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart
            </button>
          </div>
        </div>

        {/* 9-Note Step Ribbon */}
        <div className="grid grid-cols-9 gap-1.5">
          {warmupSteps.map((step, idx) => {
            const done = idx < warmupIndex || warmupDone;
            const current = !warmupDone && idx === warmupIndex;
            return (
              <div
                key={`${step.midi}-${idx}`}
                className={`rounded-lg border py-2 px-1 text-center transition-colors ${
                  done
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : current
                      ? isIndian
                        ? 'border-amber-500 bg-amber-500/15 text-slate-900 dark:text-white ring-1 ring-amber-500/40'
                        : 'border-sky-500 bg-sky-500/15 text-slate-900 dark:text-white ring-1 ring-sky-500/40'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400'
                }`}
              >
                <div className="text-xs font-bold leading-tight">{step.label}</div>
                <div className="text-[10px] font-mono opacity-80">F{step.finger}</div>
              </div>
            );
          })}
        </div>

        {/* Live Coaching Cue or Completion Banner */}
        {warmupDone ? (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Warm-Up Complete! Your curved hand shape is locked in.
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {nextStepLabel
                    ? `You’re ready to take this relaxed wrist directly into "${nextStepLabel}".`
                    : 'Try the optional Touch & Dynamics Lab below, or return to your lessons.'}
                </p>
              </div>
            </div>
            {onCompleteAndNext && (
              <button
                type="button"
                onClick={onCompleteAndNext}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {nextStepLabel ? `Continue: ${nextStepLabel}` : 'Continue to Next Lesson'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : currentWarmupStep ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold text-white shrink-0 ${
                  isIndian ? 'bg-amber-600' : 'bg-sky-600'
                }`}
              >
                {currentWarmupStep.finger}
              </span>
              <span className="font-semibold text-slate-900 dark:text-white">
                Play {currentWarmupStep.label} (Finger {currentWarmupStep.finger}):
              </span>
              <span className="text-slate-600 dark:text-slate-300">{currentWarmupStep.cue}</span>
            </div>
            {wrongNoteMsg && (
              <span className="font-medium text-amber-600 dark:text-amber-400">{wrongNoteMsg}</span>
            )}
          </div>
        ) : null}

        {/* Interactive Playable 1-Octave Piano Keyboard */}
        <div className="relative select-none pt-1">
          <div
            className="relative mx-auto w-full max-w-2xl h-36 sm:h-40 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800"
            role="group"
            aria-label="Interactive curved-finger practice keyboard"
          >
            {/* White Keys */}
            <div className="flex h-full w-full">
              {whiteKeys.map((midi) => {
                const isTarget = currentWarmupStep?.midi === midi;
                const isPressed = activeKeyMidi === midi;
                const meta = fingerByMidi.get(midi);
                return (
                  <button
                    key={midi}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleVirtualKeyPress(midi, 78, 'mf');
                    }}
                    className={`relative flex-1 h-full border-r last:border-r-0 border-slate-300 dark:border-slate-700 flex flex-col items-center justify-end pb-2 transition-colors cursor-pointer ${
                      isPressed
                        ? 'bg-emerald-200 dark:bg-emerald-800'
                        : isTarget
                          ? isIndian
                            ? 'bg-amber-100 dark:bg-amber-900/60 ring-2 ring-inset ring-amber-500'
                            : 'bg-sky-100 dark:bg-sky-900/60 ring-2 ring-inset ring-sky-500'
                          : 'bg-white dark:bg-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    {meta && (
                      <span
                        className={`mb-1 inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                          isTarget
                            ? isIndian
                              ? 'bg-amber-600 text-white'
                              : 'bg-sky-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {meta.finger}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-slate-700 leading-none">
                      {meta?.label ?? midiToNoteName(midi)}
                    </span>
                    {meta && (
                      <span className="mt-0.5 text-[9px] font-mono text-slate-400">
                        [{meta.shortcut}]
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Black Keys overlay positioned accurately between adjacent white keys */}
            {blackKeys.map((midi) => {
              const prevWhiteIdx = whiteKeys.findIndex((w) => w === midi - 1);
              if (prevWhiteIdx === -1) return null;
              const leftPct = ((prevWhiteIdx + 0.68) / whiteKeys.length) * 100;
              const widthPct = (0.64 / whiteKeys.length) * 100;
              const isTarget = currentWarmupStep?.midi === midi;
              const isPressed = activeKeyMidi === midi;
              const meta = fingerByMidi.get(midi);
              return (
                <button
                  key={midi}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleVirtualKeyPress(midi, 78, 'mf');
                  }}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0 h-[60%] z-10 rounded-b-md border border-slate-950 flex flex-col items-center justify-end pb-1.5 transition-colors cursor-pointer shadow-md ${
                    isPressed
                      ? 'bg-emerald-600 text-white'
                      : isTarget
                        ? isIndian
                          ? 'bg-amber-500 text-white ring-2 ring-amber-300'
                          : 'bg-sky-500 text-white ring-2 ring-sky-300'
                        : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {meta && (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/20 font-mono text-[9px] font-bold">
                      {meta.finger}
                    </span>
                  )}
                  <span className="text-[9px] font-bold leading-tight">
                    {meta?.label ?? midiToNoteName(midi)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Live Dynamics, Articulation & Sustain Pedal Trainer */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-500" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Step 3 (Optional) · Live Touch, Dynamics &amp; Pedal Lab
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Play on your velocity-sensitive MIDI keyboard (or test with the touch pads below) to explore soft vs. bold tone.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            {midiState.hasHardwareDevice && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <Cable className="h-3.5 w-3.5" />
                MIDI Live
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setCompletedGoals(new Set());
                setRecentVels([]);
                setPedalHits(0);
              }}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Live Velocity Meter */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-600 dark:text-slate-400">
              Live Touch Velocity:{' '}
              <strong className="text-slate-900 dark:text-white">
                {lastVelocity > 0 ? `${lastVelocity} / 127 (${lastDynamicLabel})` : 'Play any key…'}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400">pp · p · mf · f · ff</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                lastVelocity >= 98
                  ? 'bg-rose-500'
                  : lastVelocity >= 62
                    ? 'bg-emerald-500'
                    : 'bg-sky-500'
              }`}
              style={{ width: `${Math.min(100, Math.round((lastVelocity / 127) * 100))}%` }}
            />
          </div>
          {!midiState.hasHardwareDevice && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                No MIDI connected — audition touch levels:
              </span>
              <button
                type="button"
                onClick={() => simulateTouchDynamic(40, 'p', warmupSteps[0].midi)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono cursor-pointer hover:border-sky-500"
              >
                Soft (p · 40)
              </button>
              <button
                type="button"
                onClick={() => simulateTouchDynamic(78, 'mf', warmupSteps[2].midi)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono cursor-pointer hover:border-sky-500"
              >
                Singing (mf · 78)
              </button>
              <button
                type="button"
                onClick={() => simulateTouchDynamic(112, 'f', warmupSteps[4].midi)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono cursor-pointer hover:border-sky-500"
              >
                Bold (f · 112)
              </button>
            </div>
          )}
        </div>

        {/* 4 Dynamic Control Challenges */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {DYNAMIC_GOALS.map((goal) => {
            const done = completedGoals.has(goal.id);
            return (
              <div
                key={goal.id}
                className={`rounded-xl border p-3.5 ${
                  done
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-400/60'
                    : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {goal.title}
                  </span>
                  {done && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mastered
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs font-medium text-sky-700 dark:text-sky-300">
                  {goal.target}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{goal.hint}</p>
              </div>
            );
          })}
        </div>

        {/* Articulation + Sustain Pedal Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Legato vs. Staccato Articulation Sensor
            </h3>
            <p
              className={`text-xs font-medium ${
                articulationReadout.kind === 'legato'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : articulationReadout.kind === 'staccato'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {articulationReadout.detail}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Footprints className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                Sustain Pedal (CC64) Syncopation
              </h3>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Pedal: <strong>{midiState.sustainDown ? 'DOWN' : 'UP'}</strong> · Clean catches:{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">{pedalHits}</strong>
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">{pedalCoach}</p>
          </div>
        </div>

        {recentVels.length > 0 && (
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Recent strikes: {recentVels.join(' → ')}
          </div>
        )}
      </section>

      {/* Bottom Guided Path Action Footer (so learners always know what comes next) */}
      {(onCompleteAndNext || onBackToRoadmap) && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Ready for your next step?
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {nextStepLabel
                ? `Up next on your Guided Path: ${nextStepLabel}`
                : 'Head back to your Guided Path to continue your progress.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onBackToRoadmap && (
              <button
                type="button"
                onClick={onBackToRoadmap}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                ← Back to Roadmap
              </button>
            )}
            {onCompleteAndNext && (
              <button
                type="button"
                onClick={onCompleteAndNext}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white cursor-pointer whitespace-nowrap ${
                  isIndian
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-sky-600 hover:bg-sky-500'
                }`}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {nextStepLabel ? `Continue: ${nextStepLabel}` : 'Continue Guided Path'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
