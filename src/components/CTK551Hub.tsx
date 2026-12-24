import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Cable,
  CheckCircle2,
  Gauge,
  Headphones,
  Library,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Volume2,
  Waves,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { pitchEngine } from '../audio/pitchEngine';
import {
  buildCTKChordVoicing,
  CHORD_QUALITIES,
  CHORD_ROOTS,
  ChordQuality,
  CTK551_MANUAL_GUIDES,
  CTK551_TONE_GUIDE,
  CTK_ACCOMP_STYLES,
} from '../data/ctk551Manual';
import { useMidi } from '../hooks/useMidi';
import {
  CalibrationProfile,
  DetectedPitchFrame,
  MidiNoteOnEvent,
  MidiSustainEvent,
} from '../types/music';
import { CTK551_WHITE_KEY_COUNT, midiToNoteName } from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';
import { ChordLibraryModal } from './ChordLibraryModal';

interface CTK551HubProps {
  calibration: CalibrationProfile;
  onUpdateTranspose: (semitones: number) => void;
  onOpenCalibration: () => void;
  onOpenAndroidMidiGuide?: () => void;
}

type HubSection = 'accompaniment' | 'expression' | 'manual';
type ChordPlayStyle = 'casio' | 'fingered';
type DynamicLevel = 'p' | 'mf' | 'f';

const DYNAMICS_SEQUENCE: { target: DynamicLevel; label: string; cue: string }[] = [
  { target: 'p', label: 'Piano (p)', cue: 'Strike Middle C softly — gentle fingertip weight' },
  { target: 'mf', label: 'Mezzo (mf)', cue: 'Strike with balanced, singing tone' },
  { target: 'f', label: 'Forte (f)', cue: 'Strike firmly using natural arm weight' },
  { target: 'p', label: 'Piano (p)', cue: 'Return immediately to a quiet, controlled touch' },
];

const SUSTAIN_PROGRESSION: { name: string; midis: number[] }[] = [
  { name: 'C', midis: [48, 52, 55, 60] },
  { name: 'Am', midis: [45, 52, 57, 60] },
  { name: 'F', midis: [41, 48, 53, 57] },
  { name: 'G', midis: [43, 47, 50, 55] },
];

const BEND_CHALLENGES = [
  {
    id: 'half-up',
    title: 'Half-Step Blues Scoop (+100¢)',
    baseMidi: 64, // E4
    targetCents: 100,
    desc: 'Play E4 and roll the CTK-551 Pitch Bend wheel halfway up to F4, then hold steady.',
  },
  {
    id: 'whole-up',
    title: 'Whole-Step Lead Bend (+200¢)',
    baseMidi: 67, // G4
    targetCents: 200,
    desc: 'Play G4 and push the Pitch Bend wheel smoothly all the way up to A4.',
  },
  {
    id: 'whole-down',
    title: 'Expressive Dive (-200¢)',
    baseMidi: 69, // A4
    targetCents: -200,
    desc: 'Play A4 and pull the Pitch Bend wheel smoothly down a whole step to G4.',
  },
];

export const CTK551Hub: React.FC<CTK551HubProps> = ({
  calibration,
  onUpdateTranspose,
  onOpenCalibration,
  onOpenAndroidMidiGuide,
}) => {
  const [section, setSection] = useState<HubSection>('accompaniment');
  const [showChordLibrary, setShowChordLibrary] = useState(false);

  // ==================== 1. ACCOMPANIMENT & CHORD BOOK STATE ====================
  const [chordStyle, setChordStyle] = useState<ChordPlayStyle>('casio');
  const [selectedRootSemitone, setSelectedRootSemitone] = useState<number>(0); // C
  const [selectedQuality, setSelectedQuality] = useState<ChordQuality>('major');
  const [fullBoard, setFullBoard] = useState(false);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [chordMicActive, setChordMicActive] = useState(false);
  const [chordMicError, setChordMicError] = useState<string | null>(null);
  const [chordFrame, setChordFrame] = useState<DetectedPitchFrame | null>(null);
  const [chordVerified, setChordVerified] = useState(false);

  // Accompaniment Rhythm & Synchro/Fill-In Coach state
  const [styleId, setStyleId] = useState<string>(CTK_ACCOMP_STYLES[0].id);
  const [grooveRunning, setGrooveRunning] = useState(false);
  const [grooveBar, setGrooveBar] = useState(0); // 0..3
  const [grooveBeat, setGrooveBeat] = useState(0); // 0..beatsPerBar-1
  const [fillQueued, setFillQueued] = useState(false);
  const [endingQueued, setEndingQueued] = useState(false);
  const fillQueuedRef = useRef(false);
  const endingQueuedRef = useRef(false);

  useEffect(() => {
    fillQueuedRef.current = fillQueued;
  }, [fillQueued]);

  useEffect(() => {
    endingQueuedRef.current = endingQueued;
  }, [endingQueued]);

  const selectedStyle = useMemo(
    () => CTK_ACCOMP_STYLES.find((s) => s.id === styleId) ?? CTK_ACCOMP_STYLES[0],
    [styleId]
  );

  const selectedRoot = useMemo(
    () => CHORD_ROOTS.find((r) => r.semitone === selectedRootSemitone) ?? CHORD_ROOTS[0],
    [selectedRootSemitone]
  );

  const activeVoicing = useMemo(
    () => buildCTKChordVoicing(selectedRoot, selectedQuality),
    [selectedRoot, selectedQuality]
  );

  const activeTargetNotes =
    chordStyle === 'casio' ? activeVoicing.casioChordNotes : activeVoicing.fingeredNotes;

  const activeTargetMidis = useMemo(
    () => activeTargetNotes.map((n) => n.midi),
    [activeTargetNotes]
  );

  // Sync expected chord notes with pitchEngine whenever chord selection changes
  useEffect(() => {
    setChordVerified(false);
    if (chordMicActive) {
      pitchEngine.setExpectedMidis(activeTargetMidis);
    }
  }, [activeTargetMidis, chordMicActive]);

  // ==================== 4. EXPRESSION MASTERY STATE ====================
  const [exprMicActive, setExprMicActive] = useState(false);
  const [exprMicError, setExprMicError] = useState<string | null>(null);
  const [exprFrame, setExprFrame] = useState<DetectedPitchFrame | null>(null);

  // 4A. Touch Response Dynamics Trainer
  const [dynStepIdx, setDynStepIdx] = useState(0);
  const [dynCompleted, setDynCompleted] = useState(false);
  const [lastDynLevel, setLastDynLevel] = useState<DynamicLevel | null>(null);
  const [lastMidiVelocity, setLastMidiVelocity] = useState<number | null>(null);
  const [simRms, setSimRms] = useState<number>(0);
  const lastDynStrikeRef = useRef<number>(0);

  // 4B. Sustain Pedal Timing Trainer
  const [pedalRunning, setPedalRunning] = useState(false);
  const [pedalBar, setPedalBar] = useState(0);
  const [pedalBeat, setPedalBeat] = useState(0);
  const [pedalDown, setPedalDown] = useState(false);
  const [pedalStats, setPedalStats] = useState({ clean: 0, muddy: 0 });
  const [pedalStatusMsg, setPedalStatusMsg] = useState(
    'Start the chord guide, then hold Sustain during beats 2–4 and lift right on Beat 1.'
  );
  const pedalDownRef = useRef(false);
  const liftedDuringTransitionRef = useRef(false);

  // 4C. Pitch Bend Wheel Trainer
  const [bendChallengeIdx, setBendChallengeIdx] = useState(0);
  const [bendAnchorMidi, setBendAnchorMidi] = useState<number | null>(null);
  const [virtualWheelCents, setVirtualWheelCents] = useState<number>(0);
  const [bendLockedIds, setBendLockedIds] = useState<Set<string>>(() => new Set());
  const bendHoldFramesRef = useRef<number>(0);

  const activeBendChallenge = BEND_CHALLENGES[bendChallengeIdx];

  // ==================== 5. MANUAL & TONES GUIDE STATE ====================
  const [manualSearch, setManualSearch] = useState('');
  const [manualCategory, setManualCategory] = useState<
    'All' | 'Core Setup' | 'Accompaniment' | 'Song Bank' | 'Expression'
  >('All');
  const [toneFilter, setToneFilter] = useState<'All' | 'Best for Mic' | 'Good for Mic' | 'Live Jam Only'>('All');

  // Stop any running audio/mic cleanly on unmount or tab switch
  const stopAllMic = useCallback(() => {
    pitchEngine.stop();
    setChordMicActive(false);
    setExprMicActive(false);
    setChordFrame(null);
    setExprFrame(null);
  }, []);

  useEffect(() => {
    stopAllMic();
    setGrooveRunning(false);
    setPedalRunning(false);
  }, [section, stopAllMic]);

  useEffect(() => {
    return () => {
      pitchEngine.stop();
    };
  }, []);

  // Keep transpose synced live if changed while mic is running
  useEffect(() => {
    pitchEngine.setTransposeSemitones(calibration.transposeSemitones);
  }, [calibration.transposeSemitones]);

  // ==================== MIC HANDLERS ====================
  const toggleChordMic = async () => {
    if (chordMicActive) {
      stopAllMic();
      return;
    }
    setChordMicError(null);
    setChordVerified(false);
    try {
      await pitchEngine.start(
        (frame) => {
          setChordFrame(frame);
          if (frame.active && frame.chordMatched) {
            setChordVerified(true);
          }
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: calibration.toleranceCents,
          transposeSemitones: calibration.transposeSemitones,
        }
      );
      pitchEngine.setExpectedMidis(activeTargetMidis);
      setChordMicActive(true);
    } catch (err) {
      setChordMicError(
        err instanceof Error ? err.message : 'Unable to access microphone for chord verification.'
      );
      setChordMicActive(false);
    }
  };

  const classifyDynamicLevel = useCallback(
    (rms: number): DynamicLevel | null => {
      const gate = Math.max(0.01, calibration.sensitivityThreshold);
      if (rms < gate) return null;
      if (rms < gate * 2.4) return 'p';
      if (rms < gate * 4.8) return 'mf';
      return 'f';
    },
    [calibration.sensitivityThreshold]
  );

  const registerDynamicStrike = useCallback(
    (level: DynamicLevel) => {
      setLastDynLevel(level);
      setDynStepIdx((prev) => {
        const expected = DYNAMICS_SEQUENCE[prev];
        if (!expected || expected.target !== level) return prev;
        if (prev + 1 >= DYNAMICS_SEQUENCE.length) {
          setDynCompleted(true);
          pitchEngine.muteFor(900);
          pianoSynth.playSuccessChime();
          return prev;
        }
        return prev + 1;
      });
    },
    []
  );

  // ==================== WEB MIDI INTEGRATION (Roland UM-ONE mk2) ====================
  const sectionRef = useRef(section);
  sectionRef.current = section;

  const handleMidiNoteOn = useCallback(
    (event: MidiNoteOnEvent) => {
      if (sectionRef.current !== 'expression') return;
      // 4A. Exact MIDI Touch Velocity (1..127) -> p (1..45), mf (46..91), f (92..127)
      const lvl: DynamicLevel =
        event.velocity <= 45 ? 'p' : event.velocity <= 91 ? 'mf' : 'f';
      setLastMidiVelocity(event.velocity);
      registerDynamicStrike(lvl);

      // 4C. Anchor Pitch Bend on the struck MIDI key
      setBendAnchorMidi(event.midi);
      bendHoldFramesRef.current = 0;
    },
    [registerDynamicStrike]
  );

  const handleMidiSustain = useCallback((event: MidiSustainEvent) => {
    if (sectionRef.current !== 'expression') return;
    pedalDownRef.current = event.down;
    if (!event.down) {
      liftedDuringTransitionRef.current = true;
    }
    setPedalDown(event.down);
  }, []);

  const midiSubscriber = useMemo(
    () => ({
      onNoteOn: handleMidiNoteOn,
      onSustain: handleMidiSustain,
    }),
    [handleMidiNoteOn, handleMidiSustain]
  );

  const { midiState, connectMidi, setSynthMonitor } = useMidi(midiSubscriber);

  // Live MIDI Chord Book Verification (C2-F#3 Zone)
  useEffect(() => {
    if (section !== 'accompaniment' || activeTargetMidis.length === 0) return;
    if (
      midiState.heldMidis.length > 0 &&
      activeTargetMidis.every((m) => midiState.heldMidis.includes(m))
    ) {
      setChordVerified(true);
    }
  }, [section, midiState.heldMidis, activeTargetMidis]);

  const combinedPressedMidis = useMemo(() => {
    if (midiState.heldMidis.length === 0) return pressedMidis;
    if (pressedMidis.length === 0) return midiState.heldMidis;
    return Array.from(new Set([...pressedMidis, ...midiState.heldMidis]));
  }, [pressedMidis, midiState.heldMidis]);

  const midiChordMatchedMidis = useMemo(
    () => activeTargetMidis.filter((m) => midiState.heldMidis.includes(m)),
    [activeTargetMidis, midiState.heldMidis]
  );

  const toggleExpressionMic = async () => {
    if (exprMicActive) {
      stopAllMic();
      return;
    }
    setExprMicError(null);
    setBendAnchorMidi(null);
    bendHoldFramesRef.current = 0;

    try {
      await pitchEngine.start(
        (frame) => {
          setExprFrame(frame);
          if (!frame.active) {
            bendHoldFramesRef.current = 0;
            return;
          }

          // Dynamics onset detection
          const now = performance.now();
          if (frame.isOnset && now - lastDynStrikeRef.current > 380) {
            const lvl = classifyDynamicLevel(frame.rms);
            if (lvl) {
              lastDynStrikeRef.current = now;
              registerDynamicStrike(lvl);
            }
          }

          // Pitch bend anchor capture on fresh onset
          if (frame.midiFloat !== null) {
            if (frame.isOnset) {
              setBendAnchorMidi(Math.round(frame.midiFloat));
              bendHoldFramesRef.current = 0;
            }
          }
        },
        {
          thresholdRms: calibration.sensitivityThreshold,
          toleranceCents: 48, // slightly wider for expressive playing
          transposeSemitones: calibration.transposeSemitones,
        }
      );
      pitchEngine.setExpectedMidis([]);
      setExprMicActive(true);
    } catch (err) {
      setExprMicError(
        err instanceof Error ? err.message : 'Unable to access microphone for expression drills.'
      );
      setExprMicActive(false);
    }
  };

  // Compute live pitch bend offset in cents (from 14-bit MIDI wheel, mic, or virtual wheel)
  const liveBendCents = useMemo(() => {
    if (
      midiState.hasHardwareDevice &&
      (midiState.pitchBendCents !== 0 || midiState.heldMidis.length > 0)
    ) {
      return midiState.pitchBendCents;
    }
    if (exprMicActive && exprFrame?.active && exprFrame.midiFloat !== null && bendAnchorMidi !== null) {
      const raw = Math.round((exprFrame.midiFloat - bendAnchorMidi) * 100);
      return Math.max(-250, Math.min(250, raw));
    }
    return virtualWheelCents;
  }, [
    midiState.hasHardwareDevice,
    midiState.pitchBendCents,
    midiState.heldMidis.length,
    exprMicActive,
    exprFrame,
    bendAnchorMidi,
    virtualWheelCents,
  ]);

  // Check if current pitch bend target is smoothly locked
  useEffect(() => {
    const diff = Math.abs(liveBendCents - activeBendChallenge.targetCents);
    if (diff <= 24 && Math.abs(liveBendCents) >= 50) {
      bendHoldFramesRef.current += 1;
      if (bendHoldFramesRef.current >= 3) {
        setBendLockedIds((prev) => {
          if (prev.has(activeBendChallenge.id)) return prev;
          const next = new Set(prev);
          next.add(activeBendChallenge.id);
          return next;
        });
      }
    } else {
      bendHoldFramesRef.current = 0;
    }
  }, [liveBendCents, activeBendChallenge]);

  // ==================== ACCOMPANIMENT GROOVE TIMER ====================
  useEffect(() => {
    if (!grooveRunning) return;

    const beatsPerBar = selectedStyle.timeSig[0];
    const msPerBeat = Math.round((60 / selectedStyle.defaultBpm) * 1000);
    let stepCounter = 0;

    const runBeat = () => {
      const bar = Math.floor(stepCounter / beatsPerBar) % selectedStyle.progression.length;
      const beat = stepCounter % beatsPerBar;

      setGrooveBar(bar);
      setGrooveBeat(beat);

      const chordEntry = selectedStyle.progression[bar];
      if (beat === 0 && chordEntry) {
        setSelectedRootSemitone(chordEntry.rootSemitone);
        setSelectedQuality(chordEntry.quality);
        const rootOpt = CHORD_ROOTS.find((r) => r.semitone === chordEntry.rootSemitone) ?? CHORD_ROOTS[0];
        const voicing = buildCTKChordVoicing(rootOpt, chordEntry.quality);
        if (chordMicActive) pitchEngine.muteFor(180);
        pianoSynth.playChord(voicing.soundingMidis, Math.min(1.6, (msPerBeat * beatsPerBar) / 1000), 0.52);
      }

      // Drum & Fill-In synthesis cues
      const isAutoFill = bar === 3 && beat >= beatsPerBar - 2;
      if (fillQueuedRef.current || isAutoFill) {
        pianoSynth.playRhythmTick('fill');
      } else if (beat === 0) {
        pianoSynth.playRhythmTick('kick');
      } else if (beatsPerBar === 4 && beat === 2) {
        pianoSynth.playRhythmTick('snare');
      } else {
        pianoSynth.playRhythmTick('hihat');
      }

      if (beat === beatsPerBar - 1 && fillQueuedRef.current) {
        fillQueuedRef.current = false;
        setFillQueued(false);
      }

      if (beat === beatsPerBar - 1 && endingQueuedRef.current) {
        endingQueuedRef.current = false;
        setEndingQueued(false);
        setGrooveRunning(false);
        pianoSynth.playChord([48, 52, 55, 60], 1.4, 0.65);
        return;
      }

      stepCounter += 1;
    };

    runBeat();
    const id = window.setInterval(runBeat, msPerBeat);
    return () => window.clearInterval(id);
  }, [grooveRunning, selectedStyle, chordMicActive]);

  // ==================== SUSTAIN PEDAL TIMING LOOP ====================
  useEffect(() => {
    pedalDownRef.current = pedalDown;
    if (!pedalDown) {
      liftedDuringTransitionRef.current = true;
    }
  }, [pedalDown]);

  // Keyboard spacebar support for Sustain Pedal drill
  useEffect(() => {
    if (section !== 'expression') return;
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setPedalDown(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setPedalDown(false);
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [section]);

  useEffect(() => {
    if (!pedalRunning) return;

    const msPerBeat = 820; // ~73 BPM ballad tempo
    let tickCount = 0;

    const tick = () => {
      const bar = Math.floor(tickCount / 4) % SUSTAIN_PROGRESSION.length;
      const beat = tickCount % 4;
      setPedalBar(bar);
      setPedalBeat(beat);

      const chord = SUSTAIN_PROGRESSION[bar];
      if (beat === 0) {
        const isCleanLift = tickCount === 0 || liftedDuringTransitionRef.current || !pedalDownRef.current;
        if (tickCount > 0) {
          if (isCleanLift) {
            setPedalStats((s) => ({ ...s, clean: s.clean + 1 }));
            setPedalStatusMsg(`Clean change into ${chord.name}! Now press pedal down on Beat 2.`);
          } else {
            setPedalStats((s) => ({ ...s, muddy: s.muddy + 1 }));
            setPedalStatusMsg(
              `Pedal stayed down across ${chord.name} change — lift right on Beat 1 to clear old harmony.`
            );
          }
        } else {
          setPedalStatusMsg(`Chord ${chord.name} struck — press & hold Sustain through beats 2–4.`);
        }
        liftedDuringTransitionRef.current = !pedalDownRef.current;
        pianoSynth.playChord(chord.midis, pedalDownRef.current ? 3.1 : 1.3, 0.65);
      } else {
        pianoSynth.playMetronomeClick(false);
      }

      tickCount += 1;
    };

    tick();
    const id = window.setInterval(tick, msPerBeat);
    return () => window.clearInterval(id);
  }, [pedalRunning]);

  // ==================== VIRTUAL KEYBOARD HANDLERS ====================
  const handleAuditionChord = () => {
    if (chordMicActive) pitchEngine.muteFor(900);
    pianoSynth.playChord(activeVoicing.soundingMidis, 1.1, 0.78);
  };

  const handleTouchKey = (midi: number) => {
    if (chordMicActive) pitchEngine.muteFor(600);
    pianoSynth.playNote(midi, 0.8, 0.78);
    setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
  };

  const handleReleaseKey = (midi: number) => {
    setPressedMidis((prev) => prev.filter((m) => m !== midi));
  };

  // Filtered Manual Guides & Tones
  const filteredGuides = useMemo(() => {
    const q = manualSearch.trim().toLowerCase();
    return CTK551_MANUAL_GUIDES.filter((g) => {
      if (manualCategory !== 'All' && g.category !== manualCategory) return false;
      if (q) {
        const hay = `${g.title} ${g.panelButtons} ${g.summary} ${g.steps.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [manualSearch, manualCategory]);

  const filteredTones = useMemo(() => {
    if (toneFilter === 'All') return CTK551_TONE_GUIDE;
    return CTK551_TONE_GUIDE.filter((t) => t.micRating === toneFilter);
  }, [toneFilter]);

  // Live RMS or MIDI Velocity normalized percentage for Dynamics Meter
  const activeDynRms = exprMicActive ? exprFrame?.rms ?? 0 : simRms;
  const gateBase = Math.max(0.01, calibration.sensitivityThreshold);
  const dynMeterPct =
    midiState.hasHardwareDevice && !exprMicActive && lastMidiVelocity !== null
      ? Math.min(100, Math.round((lastMidiVelocity / 127) * 100))
      : Math.min(100, Math.round((activeDynRms / (gateBase * 6.5)) * 100));

  return (
    <div className="space-y-6 landscape-phone:space-y-4">
      {/* Section Header + Workspace Sub-Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 landscape-phone:pb-3">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Casio CTK-551 Hardware Companion · 100 Tones · 100 Rhythms · 100 Song Bank
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl landscape-phone:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Master Your CTK-551 Features
          </h1>
          <p className="mt-1.5 landscape-phone:hidden text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Unlock Auto-Accompaniment, the C2–F♯3 Chord Book split zone, Touch Response dynamics,
            Sustain pedal timing, Pitch Bend control, and quick manual button workflows.
          </p>
        </div>

        {/* Workspace Segmented Sub-Tabs + Quick Chord Library Trigger */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto"
            role="tablist"
            aria-label="CTK-551 Studio sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={section === 'accompaniment'}
              onClick={() => setSection('accompaniment')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'accompaniment'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Chords & Accompaniment
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'expression'}
              onClick={() => setSection('expression')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'expression'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Touch, Pedal & Bend
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'manual'}
              onClick={() => setSection('manual')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'manual'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Manual, Tones & Sync
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowChordLibrary(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Library className="h-4 w-4 text-sky-500" />
            Quick Chord Library
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: AUTO-ACCOMPANIMENT & CHORD BOOK ==================== */}
      {section === 'accompaniment' && (
        <div className="space-y-6">
          {/* Interactive Chord Book + Live 61-Key Accompaniment Split Guide */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    CTK-551 Chord Book Explorer (C2–F♯3 Zone)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Compare simplified 1–4 finger Casio Chord shortcuts with full Fingered piano
                    chords directly inside the accompaniment split zone.
                  </p>
                </div>

                {/* Casio Chord vs Fingered Toggle */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => setChordStyle('casio')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      chordStyle === 'casio'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Casio Chord (Easy)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChordStyle('fingered')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      chordStyle === 'fingered'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Fingered (Full Chord)
                  </button>
                </div>
              </div>

              {/* Root & Chord Quality Selectors */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    1. Choose Chord Root
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {CHORD_ROOTS.map((r) => (
                      <button
                        key={r.semitone}
                        type="button"
                        onClick={() => setSelectedRootSemitone(r.semitone)}
                        className={`min-h-[38px] rounded-lg border font-mono text-xs font-semibold transition-colors cursor-pointer ${
                          selectedRootSemitone === r.semitone
                            ? 'border-sky-500 bg-sky-600 text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {r.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    2. Choose Chord Type
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CHORD_QUALITIES.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setSelectedQuality(q.id)}
                        className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                          selectedQuality === q.id
                            ? 'border-sky-500 bg-sky-600 text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Chord Readout + Side-by-Side Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 items-center">
                <div className="md:col-span-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {activeVoicing.symbol}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {activeVoicing.qualityLabel}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {activeVoicing.intervalsLabel}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAuditionChord}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Hear {activeVoicing.symbol}
                    </button>
                    <button
                      type="button"
                      onClick={() => void connectMidi()}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        midiState.hasHardwareDevice
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Cable className="h-3.5 w-3.5" />
                      {midiState.hasHardwareDevice ? 'MIDI Active' : 'Verify via MIDI'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleChordMic()}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        chordMicActive
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {chordMicActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                      {chordMicActive ? 'Mic Checking' : 'Verify via Mic'}
                    </button>
                  </div>
                  {(chordMicError || midiState.errorMessage) && (
                    <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                      {chordMicError ?? midiState.errorMessage}
                    </p>
                  )}
                  {(chordMicActive || midiState.hasHardwareDevice || chordVerified) && (
                    <div className="mt-2 text-xs font-medium">
                      {chordVerified ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified {activeVoicing.symbol} cleanly on your CTK-551!
                        </span>
                      ) : midiState.hasHardwareDevice ? (
                        <span className="text-slate-500 dark:text-slate-400">
                          Press the highlighted keys in C2–F♯3 on your CTK-551 (MODE = NORMAL transmits raw chord notes over MIDI).
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Play the amber keys in C2–F♯3 (set MODE to NORMAL for clean acoustic chord check).
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Comparison Guide */}
                <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    className={`rounded-xl border p-3.5 transition-colors ${
                      chordStyle === 'casio'
                        ? 'border-amber-500/60 bg-amber-500/5'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                      <span>Casio Chord ({activeVoicing.casioChordNotes.length} key{activeVoicing.casioChordNotes.length > 1 ? 's' : ''})</span>
                      <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                        {activeVoicing.casioChordNotes.map((n) => midiToNoteName(n.midi, n.preferFlat)).join(' + ')}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {activeVoicing.casioTip}
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border p-3.5 transition-colors ${
                      chordStyle === 'fingered'
                        ? 'border-sky-500/60 bg-sky-500/5'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                      <span>Fingered ({activeVoicing.fingeredNotes.length} keys)</span>
                      <span className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                        {activeVoicing.fingeredNotes.map((n) => midiToNoteName(n.midi, n.preferFlat)).join(' + ')}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {activeVoicing.fingeredTip}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Split Keyboard Toolbar + Synchronized 61-Key Board */}
            <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                Amber line marks the exact CTK-551 split point between <strong className="font-mono text-slate-800 dark:text-slate-200">F♯3</strong> and <strong className="font-mono text-slate-800 dark:text-slate-200">G3</strong>
              </span>
              <button
                type="button"
                onClick={() => setFullBoard((v) => !v)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
              >
                {fullBoard ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {fullBoard ? 'Zoom Accomp Zone' : 'All 61 Keys'}
              </button>
            </div>

            <CasioKeyboard
              viewRange={fullBoard ? [0, CTK551_WHITE_KEY_COUNT] : [0, 21]}
              targetNotes={activeTargetNotes}
              matchedMidis={
                chordVerified
                  ? activeTargetMidis
                  : midiChordMatchedMidis.length > 0
                    ? midiChordMatchedMidis
                    : chordFrame?.chordMatchedMidis ?? []
              }
              detectedMidi={
                midiState.lastNoteOn?.midi ?? (chordFrame?.active ? chordFrame.midi : null)
              }
              isWrongPitch={false}
              pressedMidis={combinedPressedMidis}
              showNoteNames={true}
              accompanimentSplit={true}
              onKeyPress={handleTouchKey}
              onKeyRelease={handleReleaseKey}
            />
          </section>

          {/* Auto-Accompaniment Rhythm & Synchro / Fill-In Coach */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Auto-Accompaniment & Synchro / Fill-In Coach
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Practice triggering chords on Beat 1 and hitting your CTK-551’s physical{' '}
                  <span className="font-mono">SYNCHRO/ENDING</span> and <span className="font-mono">FILL-IN</span> buttons right on time.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFillQueued(false);
                    setEndingQueued(false);
                    setGrooveRunning((r) => !r);
                  }}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white transition-colors cursor-pointer ${
                    grooveRunning
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-sky-600 hover:bg-sky-500'
                  }`}
                >
                  {grooveRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {grooveRunning ? 'Stop Groove' : 'Start Synchro Groove'}
                </button>
                <button
                  type="button"
                  disabled={!grooveRunning}
                  onClick={() => setFillQueued(true)}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    fillQueued
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {fillQueued ? 'Fill Queued' : 'Trigger Fill-In'}
                </button>
                <button
                  type="button"
                  disabled={!grooveRunning}
                  onClick={() => setEndingQueued(true)}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    endingQueued
                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Ending
                </button>
              </div>
            </div>

            {/* Style Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CTK_ACCOMP_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStyleId(st.id);
                    setGrooveBar(0);
                    setGrooveBeat(0);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    styleId === st.id
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {st.name}
                </button>
              ))}
            </div>

            {/* 4-Bar Live Chord & Beat Progression Timeline */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {selectedStyle.progression.map((item, idx) => {
                const isCurrent = grooveRunning && grooveBar === idx;
                const isFillBar = idx === 3;
                return (
                  <button
                    key={`${item.symbol}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedRootSemitone(item.rootSemitone);
                      setSelectedQuality(item.quality);
                    }}
                    className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-sky-500 bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>Bar {idx + 1}</span>
                      <span>
                        {idx === 0 ? 'Synchro Start' : isFillBar ? 'Fill-In Cue' : 'Hold Chord'}
                      </span>
                    </div>
                    <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
                      {item.symbol}
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      {Array.from({ length: selectedStyle.timeSig[0] }, (_, b) => {
                        const lit = isCurrent && grooveBeat === b;
                        const fillBeat = isFillBar && b >= selectedStyle.timeSig[0] - 2;
                        return (
                          <div
                            key={b}
                            className={`h-2 flex-1 rounded-full transition-colors ${
                              lit
                                ? fillBeat || fillQueued
                                  ? 'bg-amber-500'
                                  : 'bg-sky-500'
                                : 'bg-slate-200 dark:bg-slate-800'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <span>
                <strong className="text-slate-800 dark:text-slate-200">CTK-551 Panel:</strong>{' '}
                {selectedStyle.ctkCategory} · {selectedStyle.timeSig[0]}/{selectedStyle.timeSig[1]} ·{' '}
                <span className="font-mono tabular-nums">{selectedStyle.defaultBpm} BPM</span>
              </span>
              <span className="text-slate-500 dark:text-slate-400">{selectedStyle.usageTip}</span>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 2: TOUCH RESPONSE, SUSTAIN PEDAL & PITCH BEND ==================== */}
      {section === 'expression' && (
        <div className="space-y-6">
          {/* Shared Expression MIDI & Microphone Activation Strip */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Expression MIDI Cable &amp; Microphone Listener
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {midiState.hasHardwareDevice
                  ? `MIDI Connected (${midiState.primaryDeviceName ?? 'USB-MIDI'}) — reading exact 1–127 Touch Velocity, Sustain Pedal (CC 64), and 14-bit Pitch Bend.`
                  : 'Connect your Roland UM-ONE mk2 USB-MIDI cable for digital velocity, sustain pedal, and pitch bend—or enable the microphone / touch controls.'}
              </p>
              {(exprMicError || midiState.errorMessage) && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {exprMicError ?? midiState.errorMessage}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void connectMidi()}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  midiState.hasHardwareDevice
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Cable className="h-4 w-4" />
                {midiState.hasHardwareDevice
                  ? `MIDI: ${midiState.primaryDeviceName ?? 'Active'}`
                  : 'Connect MIDI'}
              </button>

              {onOpenAndroidMidiGuide && (
                <button
                  type="button"
                  onClick={onOpenAndroidMidiGuide}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Smartphone className="h-3.5 w-3.5 text-sky-500" />
                  Android MIDI Guide
                </button>
              )}

              {midiState.hasHardwareDevice && (
                <button
                  type="button"
                  onClick={() => setSynthMonitor(!midiState.synthMonitorEnabled)}
                  title="Play app piano sound when pressing physical MIDI keys"
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
                    midiState.synthMonitorEnabled
                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Headphones className="h-3.5 w-3.5" />
                  Synth {midiState.synthMonitorEnabled ? 'On' : 'Off'}
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleExpressionMic()}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white transition-colors cursor-pointer ${
                  exprMicActive ? 'bg-rose-600 hover:bg-rose-500' : 'bg-sky-600 hover:bg-sky-500'
                }`}
              >
                {exprMicActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {exprMicActive ? 'Stop Mic' : 'Enable Mic'}
              </button>
              <button
                type="button"
                onClick={onOpenCalibration}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Gate
              </button>
            </div>
          </div>

          {/* 4A. Touch Response Dynamics Trainer */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  CTK-551 Hardware Feature 1 · Press TOUCH RESPONSE = ON
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Gauge className="h-5 w-5 text-sky-500" aria-hidden="true" />
                  Touch Response Dynamics Trainer
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDynStepIdx(0);
                  setDynCompleted(false);
                  setLastDynLevel(null);
                  setLastMidiVelocity(null);
                  setSimRms(0);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Sequence
              </button>
            </div>

            {/* 4-Step Crescendo Challenge */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DYNAMICS_SEQUENCE.map((item, idx) => {
                const done = dynCompleted || idx < dynStepIdx;
                const active = !dynCompleted && idx === dynStepIdx;
                return (
                  <div
                    key={`${item.target}-${idx}`}
                    className={`rounded-xl border p-3 transition-colors ${
                      done
                        ? 'border-emerald-500/50 bg-emerald-500/10'
                        : active
                          ? 'border-sky-500 bg-sky-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>Step {idx + 1}</span>
                      {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                    </div>
                    <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                      {item.label}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                      {item.cue}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Live Dynamics Gauge */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Live Strike Velocity Gauge
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {dynCompleted
                    ? 'Crescendo mastered!'
                    : lastDynLevel
                      ? `Last strike: ${lastDynLevel.toUpperCase()}${
                          lastMidiVelocity !== null ? ` (MIDI vel ${lastMidiVelocity}/127)` : ''
                        }`
                      : 'Strike any key on your CTK-551'}
                </span>
              </div>

              <div className="relative h-5 w-full rounded-lg bg-slate-200 dark:bg-slate-800 overflow-hidden">
                {/* Zone dividers at 36% (p->mf) and 72% (mf->f) */}
                <div
                  className="pointer-events-none absolute top-0 bottom-0 left-[36%] w-px bg-slate-400/60 z-10"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute top-0 bottom-0 left-[72%] w-px bg-slate-400/60 z-10"
                  aria-hidden="true"
                />
                <div
                  style={{ width: `${dynMeterPct}%` }}
                  className={`h-full transition-all duration-100 ${
                    dynMeterPct >= 72
                      ? 'bg-amber-500'
                      : dynMeterPct >= 36
                        ? 'bg-sky-500'
                        : 'bg-emerald-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-3 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <span>p · Soft (1–35%)</span>
                <span className="text-center">mf · Balanced (36–71%)</span>
                <span className="text-right">f · Forte (72–100%)</span>
              </div>

              {/* Interactive Touch Simulation Buttons (when mic is off) */}
              {!exprMicActive && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Test touch levels without mic:
                  </span>
                  <div className="flex items-center gap-2">
                    {(
                      [
                        { lvl: 'p', label: 'Soft Tap (p)', rms: gateBase * 1.6, vel: 0.3 },
                        { lvl: 'mf', label: 'Balanced (mf)', rms: gateBase * 3.5, vel: 0.65 },
                        { lvl: 'f', label: 'Firm Strike (f)', rms: gateBase * 5.8, vel: 0.98 },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.lvl}
                        type="button"
                        onClick={() => {
                          setSimRms(btn.rms);
                          pianoSynth.playNote(60, 0.7, btn.vel);
                          registerDynamicStrike(btn.lvl);
                          window.setTimeout(() => setSimRms(0), 500);
                        }}
                        className="min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4B & 4C Grid: Sustain Pedal Timing + Pitch Bend Wheel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 landscape-phone:grid-cols-2 gap-6 landscape-phone:gap-4">
            {/* 4B. Sustain Pedal Timing Trainer */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      CTK-551 Hardware Feature 2 · Rear Sustain Jack
                    </div>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                      Sustain Pedal Catch Drill
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!pedalRunning) {
                        setPedalStats({ clean: 0, muddy: 0 });
                      }
                      setPedalRunning((r) => !r);
                    }}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white cursor-pointer shrink-0 ${
                      pedalRunning ? 'bg-rose-600 hover:bg-rose-500' : 'bg-sky-600 hover:bg-sky-500'
                    }`}
                  >
                    {pedalRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {pedalRunning ? 'Stop' : 'Start Guide'}
                  </button>
                </div>

                {/* 4-Chord Visual Pedal Lane */}
                <div className="grid grid-cols-4 gap-2">
                  {SUSTAIN_PROGRESSION.map((ch, idx) => {
                    const active = pedalRunning && pedalBar === idx;
                    return (
                      <div
                        key={ch.name}
                        className={`rounded-xl border p-2.5 text-center transition-colors ${
                          active
                            ? 'border-sky-500 bg-sky-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60'
                        }`}
                      >
                        <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          {ch.name}
                        </div>
                        <div className="mt-1.5 flex gap-1 justify-center">
                          {[0, 1, 2, 3].map((b) => (
                            <span
                              key={b}
                              className={`h-1.5 w-3 rounded-full ${
                                active && pedalBeat === b
                                  ? b === 0
                                    ? 'bg-amber-500'
                                    : 'bg-sky-500'
                                  : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {active && pedalBeat === 0 ? 'LIFT' : 'HOLD'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {pedalStatusMsg}
                </p>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    Clean Changes: {pedalStats.clean}
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    Blurred: {pedalStats.muddy}
                  </span>
                </div>

                {/* Tactile Hold Pedal Pad (also works with Spacebar) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setPedalDown(true);
                  }}
                  onPointerUp={() => setPedalDown(false)}
                  onPointerLeave={() => setPedalDown(false)}
                  className={`w-full min-h-[52px] rounded-xl border-2 text-sm font-semibold transition-colors select-none touch-none cursor-pointer ${
                    pedalDown
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {pedalDown ? 'Pedal HELD DOWN (Sustaining)' : 'Press & Hold Sustain Pedal (or Spacebar)'}
                </button>
              </div>
            </section>

            {/* 4C. Pitch Bend Wheel Trainer */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      CTK-551 Hardware Feature 3 · Left-Side Wheel (±2 Semitones)
                    </div>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Waves className="h-5 w-5 text-sky-500" aria-hidden="true" />
                      Pitch Bend Wheel Trainer
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (exprMicActive) pitchEngine.muteFor(1050);
                      pianoSynth.playBentNote(
                        activeBendChallenge.baseMidi,
                        activeBendChallenge.targetCents / 100,
                        0.95
                      );
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                    Hear Target
                  </button>
                </div>

                {/* Challenge Picker */}
                <div className="flex flex-wrap gap-1.5">
                  {BEND_CHALLENGES.map((ch, idx) => {
                    const locked = bendLockedIds.has(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setBendChallengeIdx(idx);
                          setVirtualWheelCents(0);
                          bendHoldFramesRef.current = 0;
                        }}
                        className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          bendChallengeIdx === idx
                            ? 'border-sky-500 bg-sky-600 text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {locked && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                        {ch.targetCents > 0 ? `+${ch.targetCents}¢` : `${ch.targetCents}¢`}
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">
                    {activeBendChallenge.title}:
                  </strong>{' '}
                  {activeBendChallenge.desc}
                </p>

                {/* Live Pitch Bend Meter (-200¢ to +200¢) */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      Anchor: {bendAnchorMidi ? midiToNoteName(bendAnchorMidi) : midiToNoteName(activeBendChallenge.baseMidi)}
                    </span>
                    <span
                      className={`font-bold ${
                        bendLockedIds.has(activeBendChallenge.id)
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {liveBendCents >= 0 ? `+${liveBendCents}¢` : `${liveBendCents}¢`}
                      {bendLockedIds.has(activeBendChallenge.id) ? ' · Target Locked ✓' : ''}
                    </span>
                  </div>

                  {/* Center-zero horizontal gauge */}
                  <div className="relative h-5 w-full rounded-lg bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    {/* Center line (0¢) */}
                    <div
                      className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-0.5 bg-slate-400 dark:bg-slate-600 z-10"
                      aria-hidden="true"
                    />
                    {/* Target zone marker */}
                    <div
                      style={{
                        left: `${Math.max(0, Math.min(92, ((activeBendChallenge.targetCents + 220) / 440) * 100 - 4))}%`,
                        width: '8%',
                      }}
                      className="pointer-events-none absolute top-0 bottom-0 bg-emerald-500/35 border-x border-emerald-500 z-10"
                      aria-hidden="true"
                    />
                    {/* Live cursor */}
                    <div
                      style={{
                        left: `${Math.max(2, Math.min(98, ((liveBendCents + 220) / 440) * 100))}%`,
                      }}
                      className="absolute top-0.5 bottom-0.5 w-2.5 -ml-1.5 rounded-sm bg-sky-500 transition-all duration-75 z-20"
                    />
                  </div>

                  <div className="flex justify-between font-mono text-[10px] tabular-nums text-slate-500">
                    <span>-200¢ (-2 ST)</span>
                    <span>0¢ Center</span>
                    <span>+200¢ (+2 ST)</span>
                  </div>
                </div>
              </div>

              {/* Virtual Spring-Return Wheel Slider (works without mic) */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="virtual-pitch-wheel" className="text-slate-600 dark:text-slate-400">
                    Virtual Pitch Bend Wheel (drag & release)
                  </label>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {bendLockedIds.size}/{BEND_CHALLENGES.length} mastered
                  </span>
                </div>
                <input
                  id="virtual-pitch-wheel"
                  type="range"
                  min={-200}
                  max={200}
                  step={5}
                  value={virtualWheelCents}
                  onChange={(e) => setVirtualWheelCents(Number(e.target.value))}
                  onPointerUp={() => setVirtualWheelCents(0)}
                  onKeyUp={() => setVirtualWheelCents(0)}
                  className="w-full accent-sky-600 cursor-pointer"
                />
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: POCKET MANUAL, TONES & TRANSPOSE SYNC ==================== */}
      {section === 'manual' && (
        <div className="space-y-6">
          {/* CTK-551 Transpose Sync Bar (-6 to +6) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  CTK-551 Transpose Sync (-6 to +6 Semitones)
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                  Keep this at <span className="font-mono font-semibold">00</span> for standard
                  piano learning. If you shift Transpose on your CTK-551 (to sing in another key),
                  match the same semitone offset here so microphone note detection stays locked to
                  your physical keys.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdateTranspose(calibration.transposeSemitones - 1)}
                  disabled={calibration.transposeSemitones <= -6}
                  aria-label="Decrease transpose semitone"
                  className="h-10 w-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                >
                  −
                </button>
                <div className="min-w-[76px] text-center font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {calibration.transposeSemitones > 0
                    ? `+${calibration.transposeSemitones}`
                    : calibration.transposeSemitones === 0
                      ? '00'
                      : `${calibration.transposeSemitones}`}
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateTranspose(calibration.transposeSemitones + 1)}
                  disabled={calibration.transposeSemitones >= 6}
                  aria-label="Increase transpose semitone"
                  className="h-10 w-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                >
                  +
                </button>
                {calibration.transposeSemitones !== 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateTranspose(0)}
                    className="min-h-[40px] rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    Reset 00
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Pocket Manual Button Sequences */}
          <section className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-sky-500" aria-hidden="true" />
                  Pocket CTK-551 Button Guide
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Step-by-step physical button sequences from the Casio CTK-551 manual.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={manualSearch}
                    onChange={(e) => setManualSearch(e.target.value)}
                    placeholder="Search Song Bank, Transpose…"
                    aria-label="Search CTK-551 manual guides"
                    className="w-full sm:w-56 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  {(['All', 'Core Setup', 'Accompaniment', 'Song Bank', 'Expression'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setManualCategory(cat)}
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                          manualCategory === cat
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredGuides.map((guide) => (
                <article
                  key={guide.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                >
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {guide.category} · {guide.panelButtons}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                      {guide.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {guide.summary}
                    </p>
                  </div>
                  <ol className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 list-decimal list-inside">
                    {guide.steps.map((st, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {st}
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
          </section>

          {/* Mic-Friendly Tones Cheat Sheet */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Music className="h-5 w-5 text-sky-500" aria-hidden="true" />
                  Best CTK-551 Tones for Mic Tracking vs. Live Jamming
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Press TONE + 2-digit code on your Casio CTK-551. Acoustic piano tones track fastest
                  through your phone microphone.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto shrink-0">
                {(['All', 'Best for Mic', 'Good for Mic', 'Live Jam Only'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setToneFilter(f)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                      toneFilter === f
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTones.map((tone) => (
                <div
                  key={tone.code}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-sm font-bold tabular-nums text-sky-600 dark:text-sky-400 w-7 shrink-0">
                      {tone.code}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {tone.name}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          · {tone.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {tone.notes}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 sm:pl-4 ${
                      tone.micRating === 'Best for Mic'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tone.micRating === 'Good for Mic'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {tone.micRating}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Quick-Reference Interactive Chord Library Popup */}
      {showChordLibrary && (
        <ChordLibraryModal onClose={() => setShowChordLibrary(false)} />
      )}
    </div>
  );
};
