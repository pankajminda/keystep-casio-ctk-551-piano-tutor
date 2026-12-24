import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Cable,
  Compass,
  Dices,
  Drum,
  Ear,
  Hand as HandIcon,
  Play,
  RefreshCw,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import { midiEngine } from '../audio/midiEngine';
import { pianoSynth, TAAL_DEFINITIONS } from '../audio/pianoSynth';
import {
  AlankarGeneratorConfig,
  AlankarPatternId,
  generateAlankarLesson,
  INDIAN_LESSONS,
  INDIAN_LH_DRONE_WORKOUTS,
  INDIAN_THAATS,
  IndianLayaId,
  ThaatDefinition,
} from '../data/indianCurriculum';
import { useMidi } from '../hooks/useMidi';
import {
  CalibrationProfile,
  HandFilter,
  IndianTaalId,
  LearnerStore,
  Lesson,
} from '../types/music';
import { getIndianSaOption, getSwarDetails } from '../utils/musicTheory';
import { AiExerciseBuilder } from './AiExerciseBuilder';
import { DailyGuruView } from './DailyGuruView';
import { EarTrainingStudio } from './EarTrainingStudio';
import { PostureDynamicsClinic } from './PostureDynamicsClinic';
import { TheoryAndImprovLab } from './TheoryAndImprovLab';
import { ToolSwitcherBar } from './ToolSwitcherBar';

export type RiyazSubTab =
  | 'daily'
  | 'ear'
  | 'theory'
  | 'posture'
  | 'taal'
  | 'lhDrone'
  | 'alankar';

interface IndianRiyazHubProps {
  store: LearnerStore;
  calibration: CalibrationProfile;
  saPitchClass: number;
  initialSubTab?: RiyazSubTab;
  subTabNonce?: number;
  onOpenCalibration: () => void;
  onStartLesson: (
    lesson: Lesson,
    options?: {
      initialHandFilter?: HandFilter;
      initialAutoPlayOtherHand?: boolean;
      examMode?: boolean;
    }
  ) => void;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
  onCompletePostureClinic?: () => void;
  postureNextStepLabel?: string;
  onBackToRoadmap?: () => void;
}

const TAAL_LIST: IndianTaalId[] = ['dadra', 'keherwa', 'rupak', 'jhaptal', 'teentaal'];
const SHUDDHA_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12];
const ALL_12_OFFSETS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const IndianRiyazHub: React.FC<IndianRiyazHubProps> = ({
  store,
  saPitchClass,
  initialSubTab = 'daily',
  subTabNonce = 0,
  onStartLesson,
  onLogPracticeTime,
  onCompletePostureClinic,
  postureNextStepLabel,
  onBackToRoadmap,
}) => {
  const [subTab, setSubTab] = useState<RiyazSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab, subTabNonce]);
  const midiNoteOnHandlerRef = useRef<(midi: number) => void>(() => {});
  const midiSubscriber = useMemo(
    () => ({
      onNoteOn: (ev: { midi: number }) => {
        midiNoteOnHandlerRef.current(ev.midi);
      },
    }),
    []
  );
  const { midiState } = useMidi(midiSubscriber);
  const saOption = getIndianSaOption(saPitchClass);

  // ─── 1. Alankar Riyaz Generator State ───
  const [thaatId, setThaatId] = useState<ThaatDefinition['id']>('bilawal');
  const [pattern, setPattern] = useState<AlankarPatternId>('triplets');
  const [laya, setLaya] = useState<IndianLayaId>('madhya');
  const [alankarTaal, setAlankarTaal] = useState<IndianTaalId>('teentaal');
  const [withLeftDrone, setWithLeftDrone] = useState<boolean>(false);

  const selectedThaat = useMemo(
    () => INDIAN_THAATS.find((t) => t.id === thaatId) ?? INDIAN_THAATS[0],
    [thaatId]
  );

  const handleLaunchAlankar = () => {
    const cfg: AlankarGeneratorConfig = {
      thaatId,
      pattern,
      laya,
      taal: alankarTaal,
      withLeftDrone,
    };
    const generated = generateAlankarLesson(cfg);
    onStartLesson(generated);
  };

  // ─── 2. Swar Pehchan (Ear Training) State ───
  const [earPool, setEarPool] = useState<'shuddha' | 'all12'>('shuddha');
  const [earTanpuraOn, setEarTanpuraOn] = useState(false);
  const [targetOffset, setTargetOffset] = useState<number>(4); // default Ga
  const [earFeedback, setEarFeedback] = useState<{
    kind: 'idle' | 'correct' | 'wrong';
    message: string;
  }>({ kind: 'idle', message: 'Tap "Play Swar" and match it on your keyboard or buttons below.' });
  const [earStreak, setEarStreak] = useState(0);
  const [earScore, setEarScore] = useState({ hits: 0, attempts: 0 });
  const earSessionStartRef = useRef<number | null>(null);

  const poolOffsets = earPool === 'shuddha' ? SHUDDHA_OFFSETS : ALL_12_OFFSETS;

  const playMysterySwar = useCallback(
    (offset: number) => {
      const midi = saOption.madhyaSaMidi + offset;
      if (midiState.hasOutputDevice && midiState.midiOutEnabled && midiEngine.canSendMidiOut()) {
        midiEngine.playNoteOut(midi, 1.0, 0.84, 0);
      } else {
        pianoSynth.playNote(midi, 1.05, 0.88);
      }
    },
    [midiState.hasOutputDevice, midiState.midiOutEnabled, saOption.madhyaSaMidi]
  );

  const startNextEarRound = useCallback(
    (overridePool?: number[]) => {
      const choices = overridePool ?? poolOffsets;
      const next = choices[Math.floor(Math.random() * choices.length)] ?? 0;
      setTargetOffset(next);
      setEarFeedback({ kind: 'idle', message: 'Listen carefully over Sa — which swar is this?' });
      if (!earSessionStartRef.current) {
        earSessionStartRef.current = Date.now();
      }
      playMysterySwar(next);
    },
    [playMysterySwar, poolOffsets]
  );

  const checkSwarGuess = useCallback(
    (guessedOffset: number, fromMidi = false) => {
      const normGuess = ((guessedOffset % 12) + 12) % 12;
      const normTarget = ((targetOffset % 12) + 12) % 12;
      const targetSwar = getSwarDetails(saOption.madhyaSaMidi + targetOffset, saPitchClass).compact;
      const guessSwar = getSwarDetails(saOption.madhyaSaMidi + guessedOffset, saPitchClass).compact;

      if (!fromMidi) {
        playMysterySwar(guessedOffset);
      }

      setEarScore((prev) => ({
        hits: prev.hits + (normGuess === normTarget ? 1 : 0),
        attempts: prev.attempts + 1,
      }));

      if (normGuess === normTarget) {
        setEarStreak((s) => s + 1);
        setEarFeedback({
          kind: 'correct',
          message: `Correct! That was ${targetSwar}. Playing next swar…`,
        });
        window.setTimeout(() => {
          startNextEarRound();
        }, 850);
      } else {
        setEarStreak(0);
        setEarFeedback({
          kind: 'wrong',
          message: `You played ${guessSwar}. Listen again and try finding the exact swar!`,
        });
      }
    },
    [playMysterySwar, saOption.madhyaSaMidi, saPitchClass, startNextEarRound, targetOffset]
  );

  // Stop Tanpura cleanly when leaving Swar Pehchan or unmounting
  useEffect(() => {
    if (subTab === 'ear' && earTanpuraOn) {
      pianoSynth.startTanpura(saPitchClass, 'pa');
    } else {
      pianoSynth.stopTanpura();
    }
    return () => {
      pianoSynth.stopTanpura();
    };
  }, [subTab, earTanpuraOn, saPitchClass]);

  // Log Swar Pehchan practice time on unmount
  useEffect(() => {
    return () => {
      if (earSessionStartRef.current && onLogPracticeTime) {
        const mins = (Date.now() - earSessionStartRef.current) / 60000;
        if (mins >= 0.25) onLogPracticeTime(mins);
      }
    };
  }, [onLogPracticeTime]);

  // ─── 3. Taal Tapper State ───
  const [activeTaal, setActiveTaal] = useState<IndianTaalId>('teentaal');
  const [taalBpm, setTaalBpm] = useState<number>(84);
  const [taalRunning, setTaalRunning] = useState(false);
  const [currentMatraIdx, setCurrentMatraIdx] = useState<number>(-1);
  const [taalTapFeedback, setTaalTapFeedback] = useState<string>(
    'Press Start Taal, then tap on Sam (×) and Taalis using any Casio key or Spacebar.'
  );
  const [taalAccuracy, setTaalAccuracy] = useState({ hits: 0, total: 0 });
  const lastMatraTimeRef = useRef<number>(0);
  const currentMatraIdxRef = useRef<number>(-1);
  const taalDef = TAAL_DEFINITIONS[activeTaal];

  useEffect(() => {
    if (subTab !== 'taal' || !taalRunning) {
      setCurrentMatraIdx(-1);
      currentMatraIdxRef.current = -1;
      return;
    }

    const beatMs = (60 / Math.max(40, taalBpm)) * 1000;
    let idx = 0;

    const triggerBeat = () => {
      const mIdx = idx % taalDef.matras;
      currentMatraIdxRef.current = mIdx;
      lastMatraTimeRef.current = performance.now();
      setCurrentMatraIdx(mIdx);

      if (midiState.hasOutputDevice && midiState.midiOutEnabled && midiEngine.canSendMidiOut()) {
        midiEngine.sendBackingBeatOut(activeTaal, idx, taalDef.matras, beatMs);
      } else {
        pianoSynth.playBackingBeat(activeTaal, idx, taalDef.matras, beatMs);
      }
      idx += 1;
    };

    triggerBeat();
    const timer = window.setInterval(triggerBeat, beatMs);
    return () => {
      window.clearInterval(timer);
      midiEngine.allNotesOff();
    };
  }, [
    activeTaal,
    midiState.hasOutputDevice,
    midiState.midiOutEnabled,
    subTab,
    taalBpm,
    taalDef.matras,
    taalRunning,
  ]);

  const registerTaalTap = useCallback(() => {
    if (!taalRunning || currentMatraIdxRef.current < 0) return;
    const now = performance.now();
    const beatMs = (60 / Math.max(40, taalBpm)) * 1000;
    const delta = Math.abs(now - lastMatraTimeRef.current);
    const dist = Math.min(delta, Math.abs(beatMs - delta));
    const beatInfo = taalDef.beats[currentMatraIdxRef.current];
    const isTight = dist <= Math.min(180, beatMs * 0.28);

    setTaalAccuracy((prev) => ({
      hits: prev.hits + (isTight ? 1 : 0),
      total: prev.total + 1,
    }));

    const markerText =
      beatInfo.marker === '×'
        ? 'Sam (×)!'
        : beatInfo.marker === '0'
          ? 'Khali (0)'
          : beatInfo.marker
            ? `Taali ${beatInfo.marker}`
            : `Matra ${currentMatraIdxRef.current + 1}`;
    setTaalTapFeedback(
      isTight
        ? `Spot on · ${beatInfo.bol} (${markerText})`
        : `Slightly off · Listen closely to ${beatInfo.bol} (${markerText})`
    );
  }, [taalBpm, taalDef.beats, taalRunning]);

  // Keyboard Spacebar support for Taal Tapper
  useEffect(() => {
    if (subTab !== 'taal' || !taalRunning) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        registerTaalTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [registerTaalTap, subTab, taalRunning]);

  // Roland USB-MIDI live listener for both Swar Pehchan AND Taal Tapper!
  useEffect(() => {
    midiNoteOnHandlerRef.current = (midi: number) => {
      if (subTab === 'ear') {
        checkSwarGuess(midi - saOption.madhyaSaMidi, true);
      } else if (subTab === 'taal' && taalRunning) {
        registerTaalTap();
      }
    };
  }, [checkSwarGuess, registerTaalTap, saOption.madhyaSaMidi, subTab, taalRunning]);

  // Real Indian Raag/Bhajan two-hand songs for LH + Auto-RH duet practice
  const indianDuetSongs = useMemo(
    () =>
      INDIAN_LESSONS.filter(
        (l) =>
          l.steps.some((s) => s.notes.some((n) => n.hand === 'left')) &&
          l.steps.some((s) => s.notes.some((n) => n.hand === 'right'))
      ).slice(0, 4),
    []
  );

  return (
    <div className="space-y-6">
      {/* Clean Tool Switcher (mobile bottom-sheet picker + desktop single-row bar) */}
      <ToolSwitcherBar<RiyazSubTab>
        ariaLabel="Indian Classical Riyaz tools"
        sheetTitle="Riyaz & Practice Tools"
        accent="amber"
        activeId={subTab}
        onSelect={(next) => {
          setTaalRunning(false);
          setSubTab(next);
        }}
        options={[
          {
            id: 'daily',
            label: 'Daily Guru',
            description: 'Guided 15-minute riyaz plan & stage exams',
            icon: <Award className="h-4 w-4 text-amber-500" aria-hidden="true" />,
          },
          {
            id: 'ear',
            label: 'Swar & Raag Ear',
            description: 'Identify shuddha, komal & tivra swaras by ear',
            icon: <Ear className="h-4 w-4 text-sky-500" aria-hidden="true" />,
          },
          {
            id: 'theory',
            label: '10 Thaats & Alap',
            description: 'Explore Bilawal, Yaman, Bhairav & scale patterns',
            icon: <Compass className="h-4 w-4 text-emerald-500" aria-hidden="true" />,
          },
          {
            id: 'posture',
            label: 'Posture & Touch',
            description: 'Curved fingers, wrist relaxation & 5-note warm-up',
            icon: <Activity className="h-4 w-4 text-sky-500" aria-hidden="true" />,
          },
          {
            id: 'taal',
            label: 'Taal Tapper',
            description: 'Practice Teentaal, Keherwa, Dadra & Sam timing',
            icon: <Drum className="h-4 w-4 text-emerald-500" aria-hidden="true" />,
          },
          {
            id: 'lhDrone',
            label: 'LH Drone Gym',
            description: 'Steady Sa–Pa left-hand drones & duet pieces',
            icon: <HandIcon className="h-4 w-4 text-amber-500" aria-hidden="true" />,
          },
          {
            id: 'alankar',
            label: 'Alankar & AI Lab',
            description: 'Generate custom alankars, doubles & steps of 3',
            icon: <Dices className="h-4 w-4 text-amber-500" aria-hidden="true" />,
          },
        ]}
      />

      {/* ─── TAB 0: DAILY GURU RIYAZ PLANNER & STAGE EXAMS ─── */}
      {subTab === 'daily' && (
        <DailyGuruView
          learningStyle="indian"
          store={store}
          onStartLesson={onStartLesson}
          onOpenEarStudio={() => setSubTab('ear')}
          onOpenPostureClinic={() => setSubTab('posture')}
          onOpenTheoryLab={() => setSubTab('theory')}
        />
      )}

      {/* ─── TAB: 10 THAATS, ALAP SANDBOX & TIHAI CALCULATOR ─── */}
      {subTab === 'theory' && (
        <TheoryAndImprovLab
          learningStyle="indian"
          saPitchClass={saPitchClass}
          onStartLesson={onStartLesson}
        />
      )}

      {/* ─── TAB: POSTURE, KALI-1 HAND FORM & DYNAMICS CLINIC ─── */}
      {subTab === 'posture' && (
        <PostureDynamicsClinic
          learningStyle="indian"
          saPitchClass={saPitchClass}
          onCompleteAndNext={onCompletePostureClinic}
          nextStepLabel={postureNextStepLabel}
          onBackToRoadmap={onBackToRoadmap}
        />
      )}

      {/* ─── TAB: UPGRADED SWAR, KOMAL CONTRAST & RAAG PAKAD EAR STUDIO ─── */}
      {subTab === 'ear' && (
        <EarTrainingStudio
          learningStyle="indian"
          saPitchClass={saPitchClass}
          onLogPracticeTime={onLogPracticeTime}
        />
      )}

      {/* ─── TAB 1: ALANKAR RIYAZ GENERATOR ─── */}
      {subTab === 'alankar' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Endless Alankar Riyaz Generator
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Build daily finger speed in any Hindustani Thaat at your chosen scale (Sa ={' '}
                {saOption.fullLabel}). Pair with Full-Song Loop in Practice Studio!
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
              {selectedThaat.name} · {selectedThaat.swarSummary}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 1. Thaat */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                1. Parent Thaat (Scale)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {INDIAN_THAATS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThaatId(t.id)}
                    className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                      thaatId === t.id
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedThaat.mood}
              </p>
            </div>

            {/* 2. Alankar Pattern */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                2. Alankar Pattern (Palta)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'single', label: '1-Swar Scale' },
                    { id: 'doubles', label: 'Doubles (Sa-Sa)' },
                    { id: 'pairs', label: 'Pairs (Sa-Re)' },
                    { id: 'triplets', label: 'Steps of 3 (Sa-Re-Ga)' },
                    { id: 'fours', label: 'Vibhags (4)' },
                    { id: 'skips', label: 'Skip Thirds' },
                    { id: 'paltaWave', label: 'Palta Wave' },
                    { id: 'khatkaTurn', label: 'Khatka Sparkle' },
                    { id: 'mirrorArpeggio', label: 'Arpeggio (Sa-Ga-Pa)' },
                    { id: 'tihaiCadence', label: 'Tihai to Sam ×' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPattern(p.id)}
                    className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                      pattern === p.id
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Laya (Tempo) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                3. Laya (Tempo &amp; Speed)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'vilambit', label: 'Vilambit · 64' },
                    { id: 'madhya', label: 'Madhya · 90' },
                    { id: 'drut', label: 'Drut · 120' },
                    { id: 'dugun', label: 'Dugun · ½m' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLaya(l.id)}
                    className={`min-h-[40px] px-2.5 rounded-xl font-mono text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                      laya === l.id
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Taal & LH Drone */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                4. Taal &amp; Left-Hand Drone
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {(['teentaal', 'keherwa', 'dadra'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAlankarTaal(t)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border capitalize transition-colors cursor-pointer ${
                      alankarTaal === t
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {TAAL_DEFINITIONS[t].name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setWithLeftDrone((v) => !v)}
                  aria-pressed={withLeftDrone}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    withLeftDrone
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  LH Sa–Pa Drone: {withLeftDrone ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tip: Turn on <strong>Tanpura</strong> and <strong>Loop</strong> inside Practice Studio
              for authentic continuous Riyaz.
            </p>
            <button
              type="button"
              onClick={handleLaunchAlankar}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Alankar Riyaz
            </button>
          </div>
        </section>
      )}

      {subTab === 'alankar' && (
        <AiExerciseBuilder
          learningStyle="indian"
          saPitchClass={saPitchClass}
          onLaunchLesson={(customLesson) => onStartLesson(customLesson)}
        />
      )}

      {/* ─── TAB 3: TAAL TAPPER ─── */}
      {subTab === 'taal' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Indian Taal Tapper · Sam, Taali &amp; Khali
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Internalize classic Hindustani rhythm cycles—tap along with any Casio MIDI key,
                Spacebar, or the tap pad below.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {taalAccuracy.total > 0
                ? `${Math.round((taalAccuracy.hits / taalAccuracy.total) * 100)}% on-beat (${taalAccuracy.hits}/${taalAccuracy.total})`
                : 'Ready to tap'}
            </span>
          </div>

          {/* Taal Picker & Tempo */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {TAAL_LIST.map((tId) => {
                const def = TAAL_DEFINITIONS[tId];
                return (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => {
                      setTaalRunning(false);
                      setActiveTaal(tId);
                      setTaalAccuracy({ hits: 0, total: 0 });
                    }}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeTaal === tId
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {def.name} ({def.matras})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">Laya {taalBpm} BPM</span>
              <input
                type="range"
                min={56}
                max={140}
                step={4}
                value={taalBpm}
                onChange={(e) => setTaalBpm(Number(e.target.value))}
                aria-label="Taal tempo BPM"
                className="w-28 accent-amber-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Live Matra & Bol Cycle Grid */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {taalDef.beats.map((b, i) => {
              const isActive = i === currentMatraIdx;
              const isSam = b.marker === '×';
              const isKhali = b.marker === '0';
              return (
                <div
                  key={`${activeTaal}-${i}`}
                  className={`rounded-xl border p-2.5 text-center transition-all ${
                    isActive
                      ? 'border-sky-500 bg-sky-600 text-white scale-[1.03]'
                      : isSam
                        ? 'border-amber-500/40 bg-amber-500/10 text-slate-900 dark:text-white'
                        : isKhali
                          ? 'border-sky-500/30 bg-sky-500/5 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div
                    className={`font-mono text-[10px] font-bold tabular-nums ${
                      isActive
                        ? 'text-sky-100'
                        : isSam
                          ? 'text-amber-600 dark:text-amber-400'
                          : isKhali
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {i + 1} {b.marker ? `· ${b.marker}` : ''}
                  </div>
                  <div className="mt-1 font-display text-sm font-bold">{b.bol}</div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {taalTapFeedback}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTaalRunning((r) => !r)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold transition-colors cursor-pointer ${
                  taalRunning
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'bg-sky-600 text-white hover:bg-sky-500'
                }`}
              >
                {taalRunning ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                {taalRunning ? 'Stop Taal' : `Start ${taalDef.name}`}
              </button>
              <button
                type="button"
                disabled={!taalRunning}
                onClick={registerTaalTap}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors cursor-pointer"
              >
                Tap Beat (Space / Casio)
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ─── TAB 4: INDIAN LH DRONE & HARMONY GYM ─── */}
      {subTab === 'lhDrone' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {INDIAN_LH_DRONE_WORKOUTS.map((workout) => {
              const prog = store.progress[workout.id];
              const stars = prog?.stars ?? 0;
              const hasBoth =
                workout.steps.some((s) => s.notes.some((n) => n.hand === 'left')) &&
                workout.steps.some((s) => s.notes.some((n) => n.hand === 'right'));
              return (
                <div
                  key={workout.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs font-medium text-amber-600 dark:text-amber-400">
                      {workout.indianMeta?.taalLabel ?? 'Riyaz'} · {workout.difficulty}
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      {workout.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {workout.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs">
                      <div className="inline-flex items-center gap-1">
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
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {workout.tempoBpm} BPM
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onStartLesson(workout)}
                        className="flex-1 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Practice
                      </button>
                      {hasBoth && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartLesson(workout, {
                              initialHandFilter: 'left',
                              initialAutoPlayOtherHand: true,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          LH + Auto RH
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {indianDuetSongs.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Practice Raag &amp; Bhajan Left Hand with Auto-Play RH
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {indianDuetSongs.map((song) => (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() =>
                      onStartLesson(song, {
                        initialHandFilter: 'left',
                        initialAutoPlayOtherHand: true,
                      })
                    }
                    className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 hover:border-amber-500 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {song.indianMeta?.raag ?? song.indianMeta?.thaat ?? 'Classical'}
                    </div>
                    <div className="mt-1 text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                      {song.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
