import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cable,
  Calculator,
  CheckCircle2,
  Compass,
  Layers,
  ListMusic,
  Play,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import {
  ACCOMPANIMENT_PATTERNS,
  AccompanimentPatternId,
  buildChordVoicing,
  buildLeadSheetArrangementLesson,
  CHORD_FORMULAS,
  ChordQualityId,
  getChordFormula,
  LEAD_SHEET_PRESETS,
  parseChordChartText,
  voiceChordProgression,
} from '../data/chordFastTrack';
import {
  generateAlankarLesson,
  INDIAN_RAAG_SANDBOX_PROFILES,
  INDIAN_THAATS,
  ThaatDefinition,
} from '../data/indianCurriculum';
import { useMidi } from '../hooks/useMidi';
import { HandFilter, LearningStyle, Lesson } from '../types/music';
import { getIndianSaOption, getSwarDetails, midiToNoteName } from '../utils/musicTheory';

interface TheoryAndImprovLabProps {
  learningStyle: LearningStyle;
  saPitchClass: number;
  onStartLesson: (
    lesson: Lesson,
    options?: { initialHandFilter?: HandFilter; initialAutoPlayOtherHand?: boolean }
  ) => void;
}

interface CircleKeyDef {
  id: string;
  major: string;
  relativeMinor: string;
  sharpsFlats: string;
  rootMidi: number; // 60..71
}

const CIRCLE_OF_FIFTHS: CircleKeyDef[] = [
  { id: 'C', major: 'C Major', relativeMinor: 'A minor', sharpsFlats: '0 ♯/♭', rootMidi: 60 },
  { id: 'G', major: 'G Major', relativeMinor: 'E minor', sharpsFlats: '1♯ (F♯)', rootMidi: 67 },
  { id: 'D', major: 'D Major', relativeMinor: 'B minor', sharpsFlats: '2♯ (F♯, C♯)', rootMidi: 62 },
  { id: 'A', major: 'A Major', relativeMinor: 'F♯ minor', sharpsFlats: '3♯', rootMidi: 69 },
  { id: 'E', major: 'E Major', relativeMinor: 'C♯ minor', sharpsFlats: '4♯', rootMidi: 64 },
  { id: 'B', major: 'B Major', relativeMinor: 'G♯ minor', sharpsFlats: '5♯', rootMidi: 71 },
  { id: 'F#', major: 'F♯ Major', relativeMinor: 'D♯ minor', sharpsFlats: '6♯', rootMidi: 66 },
  { id: 'Db', major: 'D♭ Major', relativeMinor: 'B♭ minor', sharpsFlats: '5♭', rootMidi: 61 },
  { id: 'Ab', major: 'A♭ Major', relativeMinor: 'F minor', sharpsFlats: '4♭', rootMidi: 68 },
  { id: 'Eb', major: 'E♭ Major', relativeMinor: 'C minor', sharpsFlats: '3♭', rootMidi: 63 },
  { id: 'Bb', major: 'B♭ Major', relativeMinor: 'G minor', sharpsFlats: '2♭ (B♭, E♭)', rootMidi: 70 },
  { id: 'F', major: 'F Major', relativeMinor: 'D minor', sharpsFlats: '1♭ (B♭)', rootMidi: 65 },
];

const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11, 12];
const DIATONIC_ROMAN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] as const;
const DIATONIC_QUALITY: ('maj' | 'min' | 'dim')[] = [
  'maj',
  'min',
  'min',
  'maj',
  'maj',
  'min',
  'dim',
];

const FORMULA_ROOTS: { label: string; midi: number; pc: number }[] = [
  { label: 'C', midi: 60, pc: 0 },
  { label: 'C♯/D♭', midi: 61, pc: 1 },
  { label: 'D', midi: 62, pc: 2 },
  { label: 'E♭', midi: 63, pc: 3 },
  { label: 'E', midi: 64, pc: 4 },
  { label: 'F', midi: 65, pc: 5 },
  { label: 'F♯', midi: 66, pc: 6 },
  { label: 'G', midi: 67, pc: 7 },
  { label: 'A♭', midi: 68, pc: 8 },
  { label: 'A', midi: 69, pc: 9 },
  { label: 'B♭', midi: 70, pc: 10 },
  { label: 'B', midi: 71, pc: 11 },
];

/** Compact 2-octave SVG keyboard (C4=60 to B5=83) highlighting chord tones & live MIDI */
const FormulaMiniKeyboard: React.FC<{
  targetMidis: number[];
  rootPc: number;
  heldMidis: number[];
  onPressKey: (midi: number) => void;
}> = ({ targetMidis, rootPc, heldMidis, onPressKey }) => {
  const whiteOffsets = [0, 2, 4, 5, 7, 9, 11];
  const blackSpecs = [
    { offset: 1, pos: 0.65 },
    { offset: 3, pos: 1.72 },
    { offset: 6, pos: 3.63 },
    { offset: 8, pos: 4.68 },
    { offset: 10, pos: 5.74 },
  ];

  const whiteKeys: { midi: number; x: number }[] = [];
  const blackKeys: { midi: number; x: number }[] = [];
  const keyW = 28;

  for (let oct = 0; oct < 2; oct++) {
    const baseMidi = 60 + oct * 12;
    whiteOffsets.forEach((off, idx) => {
      whiteKeys.push({ midi: baseMidi + off, x: (oct * 7 + idx) * keyW });
    });
    blackSpecs.forEach((bk) => {
      blackKeys.push({ midi: baseMidi + bk.offset, x: (oct * 7 + bk.pos) * keyW });
    });
  }

  const targetSet = new Set(targetMidis);
  const heldSet = new Set(heldMidis);
  const totalW = 14 * keyW;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/80 p-3 overflow-x-auto">
      <svg
        viewBox={`0 0 ${totalW} 106`}
        className="w-full min-w-[340px] max-w-[540px] h-auto block mx-auto select-none"
        role="img"
        aria-label="Interactive two-octave chord keyboard"
      >
        {whiteKeys.map((wk) => {
          const isTarget = targetSet.has(wk.midi);
          const isRoot = isTarget && wk.midi % 12 === rootPc;
          const isHeld = heldSet.has(wk.midi);
          return (
            <g
              key={wk.midi}
              onClick={() => onPressKey(wk.midi)}
              className="cursor-pointer"
            >
              <rect
                x={wk.x + 0.75}
                y={1}
                width={keyW - 1.5}
                height={102}
                rx={4}
                className={
                  isHeld
                    ? 'fill-emerald-300 dark:fill-emerald-500 stroke-emerald-600'
                    : isRoot
                      ? 'fill-sky-500 dark:fill-sky-500 stroke-sky-600'
                      : isTarget
                        ? 'fill-sky-200 dark:fill-sky-700 stroke-sky-500'
                        : 'fill-white dark:fill-slate-200 stroke-slate-300 dark:stroke-slate-700 hover:fill-slate-100'
                }
                strokeWidth={1.1}
              />
              {isTarget && (
                <text
                  x={wk.x + keyW / 2}
                  y={92}
                  textAnchor="middle"
                  className={`text-[9px] font-bold font-mono pointer-events-none ${
                    isRoot ? 'fill-white' : 'fill-sky-950 dark:fill-white'
                  }`}
                >
                  {midiToNoteName(wk.midi).replace(/\d/g, '')}
                </text>
              )}
            </g>
          );
        })}

        {blackKeys.map((bk) => {
          const isTarget = targetSet.has(bk.midi);
          const isRoot = isTarget && bk.midi % 12 === rootPc;
          const isHeld = heldSet.has(bk.midi);
          return (
            <g
              key={bk.midi}
              onClick={() => onPressKey(bk.midi)}
              className="cursor-pointer"
            >
              <rect
                x={bk.x}
                y={1}
                width={17}
                height={64}
                rx={3}
                className={
                  isHeld
                    ? 'fill-emerald-500 stroke-emerald-300'
                    : isRoot
                      ? 'fill-sky-500 stroke-sky-200'
                      : isTarget
                        ? 'fill-sky-600 stroke-sky-300'
                        : 'fill-slate-900 stroke-slate-950 hover:fill-slate-800'
                }
                strokeWidth={1}
              />
              {isTarget && (
                <text
                  x={bk.x + 8.5}
                  y={55}
                  textAnchor="middle"
                  className="text-[7.5px] font-bold font-mono fill-white pointer-events-none"
                >
                  {midiToNoteName(bk.midi).replace(/\d/g, '')}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const TheoryAndImprovLab: React.FC<TheoryAndImprovLabProps> = ({
  learningStyle,
  saPitchClass,
  onStartLesson,
}) => {
  const isIndian = learningStyle === 'indian';
  const saOption = getIndianSaOption(saPitchClass);

  // Western section mode
  const [westernSubTab, setWesternSubTab] = useState<'leadsheet' | 'formulas' | 'circle'>(
    'leadsheet'
  );

  // Western Circle of Fifths state
  const [selectedKey, setSelectedKey] = useState<CircleKeyDef>(CIRCLE_OF_FIFTHS[0]);

  // Western Chord Formula & Inversion Lab state
  const [formulaRootMidi, setFormulaRootMidi] = useState<number>(60);
  const [formulaQuality, setFormulaQuality] = useState<ChordQualityId>('maj');
  const [formulaInversion, setFormulaInversion] = useState<0 | 1 | 2>(0);

  // Western Lead-Sheet Song Arranger state
  const [chartInput, setChartInput] = useState<string>(LEAD_SHEET_PRESETS[0].chart);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(LEAD_SHEET_PRESETS[0].id);
  const [patternId, setPatternId] = useState<AccompanimentPatternId>('ballad-broken');
  const [useSmoothInversions, setUseSmoothInversions] = useState<boolean>(true);
  const [pedalCoaching, setPedalCoaching] = useState<boolean>(true);
  const [auditionBarIdx, setAuditionBarIdx] = useState<number | null>(null);

  // Indian state
  const [selectedThaat, setSelectedThaat] = useState<ThaatDefinition>(INDIAN_THAATS[0]);
  const [selectedRaagId, setSelectedRaagId] = useState<string>(INDIAN_RAAG_SANDBOX_PROFILES[1].id);
  const [alapTanpuraOn, setAlapTanpuraOn] = useState(false);
  const [lastPlayedAlap, setLastPlayedAlap] = useState<{
    swar: string;
    status: 'vadi' | 'samvadi' | 'allowed' | 'varjit';
    note: string;
  } | null>(null);
  const [tihaiTaalBeats, setTihaiTaalBeats] = useState<number>(16);
  const [tihaiDam, setTihaiDam] = useState<number>(1);

  const selectedRaag = useMemo(
    () =>
      INDIAN_RAAG_SANDBOX_PROFILES.find((r) => r.id === selectedRaagId) ??
      INDIAN_RAAG_SANDBOX_PROFILES[0],
    [selectedRaagId]
  );

  const timersRef = useRef<number[]>([]);
  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const midiHandlerRef = useRef<(midi: number) => void>(() => {});
  const midiSubscriber = useMemo(
    () => ({
      onNoteOn: (ev: { midi: number }) => midiHandlerRef.current(ev.midi),
    }),
    []
  );
  const { midiState } = useMidi(midiSubscriber);

  useEffect(() => {
    return () => {
      clearScheduled();
      pianoSynth.stopTanpura();
    };
  }, [clearScheduled]);

  useEffect(() => {
    if (alapTanpuraOn && isIndian) {
      pianoSynth.startTanpura(saPitchClass, selectedRaag.tanpuraMode);
    } else {
      pianoSynth.stopTanpura();
    }
  }, [alapTanpuraOn, isIndian, saPitchClass, selectedRaag.tanpuraMode]);

  const handleAlapSwarTouch = useCallback(
    (midi: number) => {
      pianoSynth.playNote(midi, 0.85, 0.84);
      const swar = getSwarDetails(midi, saPitchClass);
      const pcOffset = ((midi - saOption.madhyaSaMidi) % 12 + 12) % 12;
      let status: 'vadi' | 'samvadi' | 'allowed' | 'varjit' = 'varjit';
      if (pcOffset === selectedRaag.vadiOffset) status = 'vadi';
      else if (pcOffset === selectedRaag.samvadiOffset) status = 'samvadi';
      else if (selectedRaag.allowedOffsets.includes(pcOffset)) status = 'allowed';

      setLastPlayedAlap({
        swar: swar.compact,
        status,
        note: midiToNoteName(midi),
      });
    },
    [saOption.madhyaSaMidi, saPitchClass, selectedRaag]
  );

  useEffect(() => {
    midiHandlerRef.current = (midi: number) => {
      if (isIndian) {
        handleAlapSwarTouch(midi);
      } else {
        pianoSynth.playNote(midi, 0.7, 0.84);
      }
    };
  }, [handleAlapSwarTouch, isIndian]);

  const playWesternScale = () => {
    clearScheduled();
    MAJOR_SCALE_INTERVALS.forEach((iv, i) => {
      const id = window.setTimeout(() => {
        pianoSynth.playNote(selectedKey.rootMidi + iv, 0.52, 0.82);
      }, i * 280);
      timersRef.current.push(id);
    });
  };

  const playDiatonicChord = (degreeIdx: number) => {
    const offset = MAJOR_SCALE_INTERVALS[degreeIdx] ?? 0;
    const quality = DIATONIC_QUALITY[degreeIdx] ?? 'maj';
    const root = selectedKey.rootMidi + offset;
    const third = quality === 'maj' ? 4 : 3;
    const fifth = quality === 'dim' ? 6 : 7;
    pianoSynth.playChord([root, root + third, root + fifth], 1.1, 0.84);
  };

  const playThaatScale = (thaat: ThaatDefinition) => {
    clearScheduled();
    const seq = [...thaat.semitones, ...[...thaat.semitones].reverse().slice(1)];
    seq.forEach((off, i) => {
      const id = window.setTimeout(() => {
        pianoSynth.playNote(saOption.madhyaSaMidi + off, 0.45, 0.82);
      }, i * 240);
      timersRef.current.push(id);
    });
  };

  const playRaagPakad = () => {
    clearScheduled();
    selectedRaag.pakadOffsets.forEach((off, i) => {
      const id = window.setTimeout(() => {
        pianoSynth.playNote(saOption.madhyaSaMidi + off, 0.65, 0.85);
      }, i * 380);
      timersRef.current.push(id);
    });
  };

  // Tihai formula: 3 * P + 2 * Dam = N + 1 (lands on Beat 1 of next cycle, i.e., Sam ×!)
  const tihaiTotalMatras = tihaiTaalBeats + 1;
  const tihaiPhraseLen = (tihaiTotalMatras - 2 * tihaiDam) / 3;
  const tihaiIsClean = Math.abs(tihaiPhraseLen * 2 - Math.round(tihaiPhraseLen * 2)) < 0.01 && tihaiPhraseLen >= 2;

  if (isIndian) {
    const saptakMidis = Array.from({ length: 13 }, (_, i) => saOption.madhyaSaMidi + i);
    return (
      <div className="space-y-6">
        {/* Section 1: All 10 Hindustani Thaats Explorer */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                All 10 Hindustani Thaats Explorer
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Tap any Bhatkhande Thaat to inspect its Komal/Tivra keys in {saOption.shortLabel} ({saOption.indianName}), hear its scale, or launch an Alankar session.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => playThaatScale(selectedThaat)}
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-500 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                Hear {selectedThaat.name}
              </button>
              <button
                type="button"
                onClick={() =>
                  onStartLesson(
                    generateAlankarLesson({
                      thaatId: selectedThaat.id,
                      pattern: 'triplets',
                      laya: 'madhya',
                      taal: 'teentaal',
                      withLeftDrone: false,
                    })
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                Practice {selectedThaat.name} Alankar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {INDIAN_THAATS.map((thaat) => {
              const active = thaat.id === selectedThaat.id;
              return (
                <button
                  key={thaat.id}
                  type="button"
                  onClick={() => {
                    setSelectedThaat(thaat);
                    playThaatScale(thaat);
                  }}
                  className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600 border-sky-500 text-white'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 hover:border-sky-400'
                  }`}
                >
                  <div className="text-xs font-bold">{thaat.name}</div>
                  <div className={`text-[11px] truncate ${active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {thaat.swarSummary.split('(')[0].trim()}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">{selectedThaat.name} Thaat</strong>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{selectedThaat.swarSummary}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedThaat.mood}</span>
          </div>
        </section>

        {/* Section 2: Guided Raag Alap & Vistar Improvisation Sandbox */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Guided Raag Alap &amp; Vistar Sandbox
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Improvise freely on your Roland keyboard or tap swaras below — Vadi/Samvadi glow gold while forbidden (Varjit) swaras are gently flagged.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAlapTanpuraOn((v) => !v)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  alapTanpuraOn
                    ? 'bg-amber-600 border-amber-500 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                {alapTanpuraOn ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                Tanpura ({selectedRaag.tanpuraMode.toUpperCase()})
              </button>
              <button
                type="button"
                onClick={playRaagPakad}
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                Hear Pakad
              </button>
            </div>
          </div>

          {/* Raag Selector */}
          <div className="flex flex-wrap gap-1.5">
            {INDIAN_RAAG_SANDBOX_PROFILES.map((raag) => (
              <button
                key={raag.id}
                type="button"
                onClick={() => {
                  setSelectedRaagId(raag.id);
                  setLastPlayedAlap(null);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedRaag.id === raag.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-sky-400'
                }`}
              >
                {raag.name.replace('Raag ', '')}
              </button>
            ))}
          </div>

          {/* Raag Rules Strip */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Vadi: <strong className="text-amber-600 dark:text-amber-400">{selectedRaag.vadiLabel}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Samvadi: <strong className="text-amber-600 dark:text-amber-400">{selectedRaag.samvadiLabel}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Pakad: <strong className="font-mono text-slate-900 dark:text-white">{selectedRaag.pakadText}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedRaag.prahar}</span>
            {midiState.hasHardwareDevice && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <Cable className="h-3.5 w-3.5" />
                  MIDI Live
                </span>
              </>
            )}
          </div>

          {/* Interactive 13-Swar Alap Board */}
          <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-13 gap-1.5">
            {saptakMidis.map((midi, offset) => {
              const pc = offset % 12;
              const swar = getSwarDetails(midi, saPitchClass);
              const isVadi = pc === selectedRaag.vadiOffset;
              const isSamvadi = pc === selectedRaag.samvadiOffset;
              const isAllowed = selectedRaag.allowedOffsets.includes(pc);
              return (
                <button
                  key={midi}
                  type="button"
                  onClick={() => handleAlapSwarTouch(midi)}
                  className={`min-h-[64px] rounded-lg border px-1.5 py-2 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isVadi || isSamvadi
                      ? 'bg-amber-500/15 border-amber-500 text-amber-800 dark:text-amber-200'
                      : isAllowed
                        ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/20'
                        : 'bg-slate-100/60 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 opacity-60'
                  }`}
                >
                  <span className="text-sm font-bold font-mono">{swar.compact}</span>
                  <span className="text-[9px] font-medium">
                    {isVadi ? 'Vadi' : isSamvadi ? 'Samvadi' : isAllowed ? midiToNoteName(midi) : 'Varjit'}
                  </span>
                </button>
              );
            })}
          </div>

          {lastPlayedAlap && (
            <p
              className={`text-xs font-semibold ${
                lastPlayedAlap.status === 'varjit'
                  ? 'text-rose-600 dark:text-rose-400'
                  : lastPlayedAlap.status === 'vadi' || lastPlayedAlap.status === 'samvadi'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              Played {lastPlayedAlap.swar} ({lastPlayedAlap.note}) —{' '}
              {lastPlayedAlap.status === 'vadi'
                ? 'Vadi (King Swar)! Linger here to reveal the soul of the Raag.'
                : lastPlayedAlap.status === 'samvadi'
                  ? 'Samvadi (Queen Swar)! Beautiful secondary resting pillar.'
                  : lastPlayedAlap.status === 'allowed'
                    ? `In-Raag swar for ${selectedRaag.name}.`
                    : `Varjit (avoided) in ${selectedRaag.name} — glide back to a highlighted swar.`}
            </p>
          )}
        </section>

        {/* Section 3: Tihai Calculator (Sam × Math) */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-sky-500" aria-hidden="true" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Tihai Calculator (Land Squarely on × Sam)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span>Taal Cycle:</span>
              <select
                value={tihaiTaalBeats}
                onChange={(e) => setTihaiTaalBeats(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white font-semibold"
              >
                <option value={16}>Teentaal (16 matras)</option>
                <option value={10}>Jhaptal (10 matras)</option>
                <option value={8}>Keherwa (8 matras)</option>
                <option value={7}>Rupak (7 matras)</option>
                <option value={6}>Dadra (6 matras)</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span>Pause (Dam):</span>
              <select
                value={tihaiDam}
                onChange={(e) => setTihaiDam(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-900 dark:text-white font-semibold"
              >
                <option value={0}>0 (Bedam — no pause)</option>
                <option value={0.5}>½ matra</option>
                <option value={1}>1 matra</option>
                <option value={1.5}>1½ matras</option>
                <option value={2}>2 matras</option>
              </select>
            </label>
          </div>
          <p className="text-xs font-mono text-slate-700 dark:text-slate-200">
            {tihaiIsClean ? (
              <>
                Formula: 3 × <strong>{tihaiPhraseLen} matras</strong> + 2 × {tihaiDam} pause ={' '}
                <strong>{tihaiTotalMatras}</strong> → Final swar strikes{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">× Sam (Beat 1)</strong>!
              </>
            ) : (
              <>
                Try another Dam pause (e.g. 0, ½, or 1 matra) so 3 phrases divide cleanly into {tihaiTotalMatras} matras.
              </>
            )}
          </p>
        </section>
      </div>
    );
  }

  // ─── WESTERN THEORY, LEAD-SHEET ARRANGER, CHORD FORMULAS & CIRCLE OF FIFTHS ───
  const scaleMidis = MAJOR_SCALE_INTERVALS.map((iv) => selectedKey.rootMidi + iv);

  const parsedChart = useMemo(() => parseChordChartText(chartInput), [chartInput]);
  const effectiveChart = useMemo(
    () => (parsedChart.length > 0 ? parsedChart : parseChordChartText('C G Am F')),
    [parsedChart]
  );
  const voicingAnalysis = useMemo(
    () => voiceChordProgression(effectiveChart, useSmoothInversions),
    [effectiveChart, useSmoothInversions]
  );
  const travelSaved = Math.max(
    0,
    voicingAnalysis.rootPositionTravel - voicingAnalysis.smoothTravel
  );

  const activeFormula = getChordFormula(formulaQuality);
  const formulaVoicing = useMemo(
    () => buildChordVoicing(formulaRootMidi, formulaQuality, formulaInversion),
    [formulaRootMidi, formulaQuality, formulaInversion]
  );
  const formulaRootPc = ((formulaRootMidi % 12) + 12) % 12;
  const formulaChordSymbol = `${midiToNoteName(formulaRootMidi).replace(/\d/g, '')}${activeFormula.suffix}`;
  const formulaMidiMatched = useMemo(() => {
    if (midiState.heldMidis.length < formulaVoicing.length) return false;
    const heldPcs = new Set(midiState.heldMidis.map((m) => ((m % 12) + 12) % 12));
    return formulaVoicing.every((m) => heldPcs.has(((m % 12) + 12) % 12));
  }, [midiState.heldMidis, formulaVoicing]);

  const playFormulaChord = (roll: boolean) => {
    clearScheduled();
    const bassMidi = formulaRootMidi - 12;
    if (!roll) {
      pianoSynth.playChord([bassMidi, ...formulaVoicing], 1.25, 0.85);
      return;
    }
    [bassMidi, ...formulaVoicing].forEach((m, idx) => {
      const id = window.setTimeout(() => {
        pianoSynth.playNote(m, 0.9, 0.82);
      }, idx * 140);
      timersRef.current.push(id);
    });
  };

  const auditionProgression = () => {
    clearScheduled();
    setAuditionBarIdx(null);
    voicingAnalysis.voiced.forEach((v, idx) => {
      const id = window.setTimeout(() => {
        setAuditionBarIdx(idx);
        pianoSynth.playChord([v.bassMidi, ...v.rhNotes], 1.15, 0.84);
      }, idx * 1250);
      timersRef.current.push(id);
    });
    const endId = window.setTimeout(() => {
      setAuditionBarIdx(null);
    }, voicingAnalysis.voiced.length * 1250 + 200);
    timersRef.current.push(endId);
  };

  const stopAudition = () => {
    clearScheduled();
    setAuditionBarIdx(null);
  };

  const launchLeadSheetPractice = () => {
    stopAudition();
    const chartLabel = effectiveChart.map((c) => c.symbol).join(' · ');
    const patternDef =
      ACCOMPANIMENT_PATTERNS.find((p) => p.id === patternId) ?? ACCOMPANIMENT_PATTERNS[0];
    const lesson = buildLeadSheetArrangementLesson({
      id: `lead-sheet-custom-${effectiveChart.map((c) => c.symbol).join('-')}-${patternId}-${useSmoothInversions ? 'inv' : 'root'}`,
      title: `Lead Sheet: ${chartLabel}`,
      subtitle: `${patternDef.label} · ${useSmoothInversions ? 'Smooth Inversions' : 'Root Position'}${pedalCoaching ? ' + Pedal Coaching' : ''}`,
      chords: effectiveChart,
      pattern: patternId,
      useSmoothInversions,
      pedalCoaching,
      isDrill: true,
    });
    onStartLesson(lesson);
  };

  const loadCircleKeyProgression = () => {
    const degs = [0, 4, 5, 3]; // I - V - vi - IV
    const symbols = degs.map((deg) => {
      const name = midiToNoteName(scaleMidis[deg]).replace(/\d/g, '');
      const qual = DIATONIC_QUALITY[deg];
      return `${name}${qual === 'min' ? 'm' : ''}`;
    });
    setChartInput(symbols.join(' '));
    setSelectedPresetId(null);
    setWesternSubTab('leadsheet');
  };

  return (
    <div className="space-y-6">
      {/* Focused 3-Mode Toolkit Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1"
          role="tablist"
          aria-label="Western Theory & Chords toolkit"
        >
          {(
            [
              { id: 'leadsheet', label: 'Lead-Sheet Arranger', icon: ListMusic },
              { id: 'formulas', label: 'Chord Formulas & Inversions', icon: Layers },
              { id: 'circle', label: 'Circle of Fifths', icon: Compass },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = westernSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  stopAudition();
                  setWesternSubTab(tab.id);
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {midiState.hasHardwareDevice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Cable className="h-3.5 w-3.5" aria-hidden="true" />
            MIDI Keyboard Live
          </span>
        )}
      </div>

      {/* TAB 1: Interactive Lead-Sheet & Accompaniment Pattern Arranger */}
      {westernSubTab === 'leadsheet' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Interactive Lead-Sheet &amp; Accompaniment Arranger
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Type any song&apos;s chord chart (e.g. <span className="font-mono">C G Am F</span> or{' '}
                <span className="font-mono">Am G F E</span>), pick a groove, and let KeyStep auto-voice smooth zero-jump inversions.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={auditionBarIdx !== null ? stopAudition : auditionProgression}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-500 cursor-pointer whitespace-nowrap"
              >
                {auditionBarIdx !== null ? (
                  <>
                    <Square className="h-3.5 w-3.5 text-rose-500" />
                    Stop
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                    Hear Chart
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={launchLeadSheetPractice}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Practice Lead Sheet
              </button>
            </div>
          </div>

          {/* Preset Quick-Load Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {LEAD_SHEET_PRESETS.map((preset) => {
              const active = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    stopAudition();
                    setSelectedPresetId(preset.id);
                    setChartInput(preset.chart);
                    setPatternId(preset.recommendedPattern);
                  }}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/[0.06] dark:bg-sky-500/[0.1] border-sky-500/60'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 hover:border-sky-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {preset.name}
                    </span>
                    <span className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                      {preset.chart}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {preset.feel}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Custom Chord Chart Input + Smooth Inversions & Pedal Toggles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
            <div className="lg:col-span-6 space-y-1.5">
              <label
                htmlFor="custom-chord-chart-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Chord Chart (space or | separated · supports m, 7, maj7, m7, sus2, sus4, slash bass)
              </label>
              <input
                id="custom-chord-chart-input"
                type="text"
                value={chartInput}
                onChange={(e) => {
                  setChartInput(e.target.value);
                  setSelectedPresetId(null);
                }}
                placeholder="e.g. C G Am F  or  G D Em C  or  Am G F E"
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-mono font-semibold text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-6 flex flex-wrap items-end gap-2.5">
              <button
                type="button"
                onClick={() => setUseSmoothInversions((v) => !v)}
                aria-pressed={useSmoothInversions}
                className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  useSmoothInversions
                    ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {useSmoothInversions ? 'Smooth Inversions: ON' : 'Root Position Only'}
              </button>

              <button
                type="button"
                onClick={() => setPedalCoaching((v) => !v)}
                aria-pressed={pedalCoaching}
                className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  pedalCoaching
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Pedal Cues (↑↓): {pedalCoaching ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Bar-by-Bar Voice-Leading Preview */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Voiced Chart ({voicingAnalysis.voiced.length} bars · tap any bar to hear)
              </span>
              {useSmoothInversions && travelSaved > 0 ? (
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  Smooth inversions save {travelSaved} semitones of hand jump
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  {useSmoothInversions
                    ? 'Closest voice-leading active'
                    : 'Switch on Smooth Inversions to eliminate hand jumps'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {voicingAnalysis.voiced.map((v, idx) => {
                const isAuditioning = auditionBarIdx === idx;
                return (
                  <button
                    key={`${v.symbol}-${idx}`}
                    type="button"
                    onClick={() => pianoSynth.playChord([v.bassMidi, ...v.rhNotes], 1.15, 0.85)}
                    className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      isAuditioning
                        ? 'border-sky-500 bg-sky-500/10 dark:bg-sky-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="font-mono text-slate-400">Bar {idx + 1}</span>
                      <span
                        className={`font-semibold ${
                          v.inversionName === 'Root'
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-sky-600 dark:text-sky-400'
                        }`}
                      >
                        {v.inversionName}
                      </span>
                    </div>
                    <div className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      {v.symbol}
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                      RH: {v.rhNotes.map((m) => midiToNoteName(m)).join(' · ')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      LH: {midiToNoteName(v.bassMidi)}
                      {v.sharedNoteNames.length > 0 && (
                        <span className="ml-1.5 text-emerald-600 dark:text-emerald-400">
                          · Keeps {v.sharedNoteNames.join(',')}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8 Reusable Accompaniment Patterns */}
          <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Accompaniment Pattern (8 Transferable Grooves)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ACCOMPANIMENT_PATTERNS.map((pat) => {
                const active = patternId === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => setPatternId(pat.id)}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    <div className="text-xs font-bold">{pat.shortLabel}</div>
                    <div
                      className={`mt-0.5 text-[11px] leading-snug ${
                        active
                          ? 'text-slate-200 dark:text-slate-700'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {pat.feel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: Chord Formula & Inversion Lab */}
      {westernSubTab === 'formulas' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Chord Formula &amp; Inversion Lab
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Never memorize dozens of shapes blindly—use half-step counting formulas (4+3 Major, 3+4 Minor) and flip any chord into its 3 inversions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => playFormulaChord(false)}
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Play {formulaChordSymbol}
              </button>
              <button
                type="button"
                onClick={() => playFormulaChord(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-500 cursor-pointer whitespace-nowrap"
              >
                Roll Arpeggio
              </button>
              <button
                type="button"
                onClick={() => {
                  setChartInput((prev) => `${prev.trim()} ${formulaChordSymbol}`.trim());
                  setSelectedPresetId(null);
                  setWesternSubTab('leadsheet');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-500/15 cursor-pointer whitespace-nowrap"
              >
                + Add to Lead Sheet
              </button>
            </div>
          </div>

          {/* Step 1: Root Key */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              1. Pick Root Note
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
              {FORMULA_ROOTS.map((r) => {
                const active = formulaRootMidi === r.midi;
                return (
                  <button
                    key={r.midi}
                    type="button"
                    onClick={() => {
                      setFormulaRootMidi(r.midi);
                      const notes = buildChordVoicing(r.midi, formulaQuality, formulaInversion);
                      pianoSynth.playChord([r.midi - 12, ...notes], 1.1, 0.84);
                    }}
                    className={`min-h-[38px] rounded-lg border text-xs font-bold font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-600 border-sky-500 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 hover:border-sky-400'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Formula Quality */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              2. Pick Half-Step Formula
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CHORD_FORMULAS.map((f) => {
                const active = formulaQuality === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFormulaQuality(f.id);
                      const notes = buildChordVoicing(formulaRootMidi, f.id, formulaInversion);
                      pianoSynth.playChord([formulaRootMidi - 12, ...notes], 1.1, 0.84);
                    }}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/[0.08] border-sky-500 text-slate-900 dark:text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    <div className="text-xs font-bold">{f.name}</div>
                    <div className="mt-0.5 text-[11px] font-mono text-sky-600 dark:text-sky-400">
                      {f.formulaText}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Inversion + Interactive Visual Keyboard */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  3. Inversion:
                </span>
                {(
                  [
                    { id: 0, label: 'Root Position' },
                    { id: 1, label: '1st Inversion' },
                    { id: 2, label: '2nd Inversion' },
                  ] as const
                ).map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => {
                      setFormulaInversion(inv.id);
                      const notes = buildChordVoicing(formulaRootMidi, formulaQuality, inv.id);
                      pianoSynth.playChord([formulaRootMidi - 12, ...notes], 1.1, 0.84);
                    }}
                    className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      formulaInversion === inv.id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {inv.label}
                  </button>
                ))}
              </div>

              {formulaMidiMatched && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Matched {formulaChordSymbol} on MIDI!
                </span>
              )}
            </div>

            <FormulaMiniKeyboard
              targetMidis={formulaVoicing}
              rootPc={formulaRootPc}
              heldMidis={midiState.heldMidis}
              onPressKey={(midi) => pianoSynth.playNote(midi, 0.9, 0.85)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <strong className="text-slate-900 dark:text-white font-display text-sm">
                  {formulaChordSymbol}
                </strong>{' '}
                <span className="font-mono text-sky-600 dark:text-sky-400">
                  ({formulaVoicing.map((m) => midiToNoteName(m)).join(' · ')})
                </span>
                <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
                <span>{activeFormula.soundMood}</span>
              </div>
              <div className="text-slate-500 dark:text-slate-400">{activeFormula.useTip}</div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: Interactive Circle of Fifths & Diatonic Chords */}
      {westernSubTab === 'circle' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Interactive Circle of Fifths &amp; Diatonic Chords
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Select any of the 12 keys to hear its scale, see its sharps/flats, and audition every chord that belongs to that key.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={playWesternScale}
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-sky-500 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                Hear {selectedKey.major}
              </button>
              <button
                type="button"
                onClick={loadCircleKeyProgression}
                className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Arrange I–V–vi–IV in {selectedKey.id}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {CIRCLE_OF_FIFTHS.map((k) => {
              const active = k.id === selectedKey.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setSelectedKey(k)}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600 border-sky-500 text-white'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 hover:border-sky-400'
                  }`}
                >
                  <div className="text-xs font-bold">{k.major}</div>
                  <div
                    className={`text-[11px] font-mono ${
                      active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {k.relativeMinor} · {k.sharpsFlats}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Scale & Diatonic Chords Strip */}
          <div className="pt-2 space-y-2.5 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
              Scale Notes:{' '}
              <strong className="text-slate-900 dark:text-white">
                {scaleMidis.map((m) => midiToNoteName(m).replace(/\d/g, '')).join(' · ')}
              </strong>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {DIATONIC_ROMAN.map((roman, deg) => {
                const rootName = midiToNoteName(scaleMidis[deg]).replace(/\d/g, '');
                const qual = DIATONIC_QUALITY[deg];
                const chordName = `${rootName}${qual === 'min' ? 'm' : qual === 'dim' ? '°' : ''}`;
                return (
                  <button
                    key={roman}
                    type="button"
                    onClick={() => playDiatonicChord(deg)}
                    className="min-h-[56px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-sky-500 flex flex-col items-center justify-center transition-colors cursor-pointer"
                  >
                    <span className="text-[11px] font-mono text-sky-600 dark:text-sky-400 font-semibold">
                      {roman}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {chordName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
