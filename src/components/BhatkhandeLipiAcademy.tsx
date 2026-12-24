import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  Music2,
  Piano,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { pianoSynth, TAAL_DEFINITIONS } from '../audio/pianoSynth';
import {
  BANDISH_CHARTS,
  BandishCell,
  BHATKHANDE_COURSE_LESSONS,
  BHATKHANDE_SYMBOLS,
  BhatkhandeSymbolItem,
} from '../data/bhatkhandeAcademy';
import { useMidi } from '../hooks/useMidi';
import { MidiNoteOnEvent } from '../types/music';
import {
  getIndianSaOption,
  getSwarDetails,
  getWhiteUnitRange,
  midiToNoteName,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';

type BhatkhandeTab = 'course' | 'symbols' | 'bandish' | 'sightread';
type SymbolCategoryFilter = 'all' | BhatkhandeSymbolItem['category'];

const COMPLETED_BHATKHANDE_KEY = 'keystep_bhatkhande_lessons_v1';

function loadCompletedBhatkhande(): string[] {
  try {
    const raw = localStorage.getItem(COMPLETED_BHATKHANDE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveCompletedBhatkhande(ids: string[]): void {
  try {
    localStorage.setItem(COMPLETED_BHATKHANDE_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

/** Authentic Bhatkhande swar glyph renderer: underline for Komal, vertical bar for Tivra Ma, dot below/above for Mandra/Taar */
const BhatkhandeGlyph: React.FC<{
  midi: number;
  saPitchClass: number;
  kanMidi?: number;
  isAvagrah?: boolean;
  isDugun?: boolean;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}> = ({
  midi,
  saPitchClass,
  kanMidi,
  isAvagrah = false,
  isDugun = false,
  size = 'md',
  inverted = false,
}) => {
  if (isAvagrah) {
    return (
      <span
        className={`font-mono font-bold ${
          size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-lg'
        } ${inverted ? 'text-amber-100' : 'text-amber-600 dark:text-amber-400'}`}
      >
        –
      </span>
    );
  }

  const swar = getSwarDetails(midi, saPitchClass);
  const kanSwar = kanMidi !== undefined ? getSwarDetails(kanMidi, saPitchClass) : null;
  const label = swar.isKomal ? swar.base.toLowerCase() : swar.base;

  return (
    <span className="inline-flex flex-col items-center leading-none select-none">
      {/* Top marker: Taar dot or Tivra vertical bar */}
      <span
        className={`h-2.5 flex items-center justify-center font-bold leading-none ${
          size === 'lg' ? 'text-xs' : 'text-[10px]'
        }`}
      >
        {swar.saptak === 'taar' ? (
          <span aria-label="Taar Saptak">•</span>
        ) : swar.isTivra ? (
          <span
            aria-label="Tivra Ma"
            className={inverted ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'}
          >
            │
          </span>
        ) : (
          <span className="opacity-0">·</span>
        )}
      </span>

      {/* Main swar + optional Kan superscript */}
      <span className="inline-flex items-start">
        {kanSwar && (
          <sup
            className={`mr-0.5 font-mono text-[10px] font-semibold ${
              inverted ? 'text-amber-200' : 'text-sky-600 dark:text-sky-400'
            }`}
          >
            {kanSwar.isKomal ? kanSwar.base.toLowerCase() : kanSwar.base}
          </sup>
        )}
        <span
          className={`font-display font-bold tracking-tight ${
            size === 'lg' ? 'text-2xl sm:text-3xl' : size === 'sm' ? 'text-sm' : 'text-base sm:text-lg'
          } ${
            swar.isKomal
              ? 'underline decoration-2 underline-offset-4 decoration-amber-500 dark:decoration-amber-400'
              : ''
          } ${inverted ? 'text-white' : 'text-slate-900 dark:text-white'}`}
        >
          {label}
        </span>
      </span>

      {/* Bottom marker: Mandra dot or Dugun crescent */}
      <span className="h-2.5 flex items-center justify-center text-[10px] font-bold leading-none">
        {swar.saptak === 'mandra' ? (
          <span aria-label="Mandra Saptak">•</span>
        ) : isDugun ? (
          <span
            aria-label="Dugun crescent"
            className={`block h-1.5 w-6 rounded-b-full border-b-2 ${
              inverted ? 'border-amber-200' : 'border-amber-500 dark:border-amber-400'
            }`}
          />
        ) : (
          <span className="opacity-0">·</span>
        )}
      </span>
    </span>
  );
};

interface BhatkhandeLipiAcademyProps {
  saPitchClass: number;
  onLogPracticeTime?: (elapsedMinutes: number) => void;
}

export const BhatkhandeLipiAcademy: React.FC<BhatkhandeLipiAcademyProps> = ({
  saPitchClass,
  onLogPracticeTime,
}) => {
  const saOption = getIndianSaOption(saPitchClass);
  const madhyaSa = saOption.madhyaSaMidi;

  const [activeTab, setActiveTab] = useState<BhatkhandeTab>('course');
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => loadCompletedBhatkhande());
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);
  const [checkpointPos, setCheckpointPos] = useState(0);
  const [courseFeedback, setCourseFeedback] = useState<string>(
    'Play each swar in order on your keyboard (USB-MIDI or on-screen keys) to master this lesson.'
  );
  const [showKeyLabels, setShowKeyLabels] = useState(true);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [mobileSyllabusOpen, setMobileSyllabusOpen] = useState(false);
  const [courseStageHighlight, setCourseStageHighlight] = useState(false);
  const courseStageRef = useRef<HTMLDivElement | null>(null);

  // --- Tab 2: Symbol Vault ---
  const [symbolFilter, setSymbolFilter] = useState<SymbolCategoryFilter>('all');
  const [playingSymbolId, setPlayingSymbolId] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  // --- Tab 3: Bandish Chart Reader ---
  const [selectedBandishIdx, setSelectedBandishIdx] = useState(0);
  const [bandishSection, setBandishSection] = useState<'sthayi' | 'antara'>('sthayi');
  const [bandishPlaying, setBandishPlaying] = useState(false);
  const [bandishPlayIdx, setBandishPlayIdx] = useState<number | null>(null);
  const [bandishTanpura, setBandishTanpura] = useState(false);
  const [bandishPracticePos, setBandishPracticePos] = useState(0);
  const [bandishPracticeFeedback, setBandishPracticeFeedback] = useState<string>(
    'Click any cell to hear it, press "Play Bandish" to follow the cursor, or play along key-by-key!'
  );

  // --- Tab 4: Sargam Sight-Reading Drill ---
  const [drillKind, setDrillKind] = useState<'single' | 'phrase'>('single');
  const [drillPoolMode, setDrillPoolMode] = useState<'shuddha' | 'vikrit' | 'threeSaptaks'>('shuddha');
  const [drillTargetOffset, setDrillTargetOffset] = useState<number>(4);
  const [drillPhraseOffsets, setDrillPhraseOffsets] = useState<number[]>([0, 2, 4, 7, 4, 2, 0, -1]);
  const [drillPhrasePos, setDrillPhrasePos] = useState(0);
  const [drillStreak, setDrillStreak] = useState(0);
  const [drillFeedback, setDrillFeedback] = useState<{ kind: 'idle' | 'ok' | 'err'; text: string }>({
    kind: 'idle',
    text: 'Read the Bhatkhande swar (check underline, vertical bar, and octave dot!) and play it.',
  });

  const sessionStartRef = useRef<number>(Date.now());
  const currentLesson = BHATKHANDE_COURSE_LESSONS[selectedLessonIdx] ?? BHATKHANDE_COURSE_LESSONS[0];
  const currentBandish = BANDISH_CHARTS[selectedBandishIdx] ?? BANDISH_CHARTS[0];
  const activeBandishCells =
    bandishSection === 'sthayi' ? currentBandish.sthayi : currentBandish.antara;
  const bandishTaalDef = TAAL_DEFINITIONS[currentBandish.taal];

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setPlayingSymbolId(null);
    setBandishPlaying(false);
    setBandishPlayIdx(null);
  }, []);

  useEffect(() => {
    if (activeTab === 'bandish' && bandishTanpura) {
      pianoSynth.startTanpura(saPitchClass, 'pa');
    } else {
      pianoSynth.stopTanpura();
    }
    return () => {
      pianoSynth.stopTanpura();
    };
  }, [activeTab, bandishTanpura, saPitchClass]);

  useEffect(() => {
    return () => {
      clearScheduled();
      pianoSynth.stopTanpura();
      if (onLogPracticeTime) {
        const mins = (Date.now() - sessionStartRef.current) / 60000;
        if (mins >= 0.25) onLogPracticeTime(mins);
      }
    };
  }, [clearScheduled, onLogPracticeTime]);

  const generateSightPhrase = useCallback(
    (mode: 'shuddha' | 'vikrit' | 'threeSaptaks') => {
      const pool =
        mode === 'shuddha'
          ? [0, 2, 4, 5, 7, 9, 11, 12]
          : mode === 'vikrit'
            ? [0, 1, 3, 4, 6, 7, 8, 10, 12]
            : [-5, -3, -1, 0, 2, 4, 6, 7, 9, 11, 12, 14];
      const next: number[] = [];
      let idx = Math.floor(pool.length / 2);
      for (let i = 0; i < 8; i++) {
        const step = Math.floor(Math.random() * 5) - 2;
        idx = Math.max(0, Math.min(pool.length - 1, idx + step));
        next.push(pool[idx]);
      }
      setDrillPhraseOffsets(next);
      setDrillPhrasePos(0);
      setDrillFeedback({
        kind: 'idle',
        text: 'Read the 8-matra Sargam line smoothly left-to-right!',
      });
    },
    []
  );

  const pickNextSingleDrill = useCallback(
    (mode: 'shuddha' | 'vikrit' | 'threeSaptaks', prev?: number) => {
      const pool =
        mode === 'shuddha'
          ? [0, 2, 4, 5, 7, 9, 11, 12]
          : mode === 'vikrit'
            ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
            : [-5, -3, -1, 0, 1, 2, 4, 6, 7, 8, 11, 12, 14, 16];
      const choices = pool.filter((o) => o !== prev);
      const picked = choices[Math.floor(Math.random() * choices.length)] ?? 0;
      setDrillTargetOffset(picked);
    },
    []
  );

  // --- Unified Played Note Evaluator (USB-MIDI or On-Screen Keyboard) ---
  const evalRef = useRef({
    activeTab,
    currentLesson,
    checkpointPos,
    completedLessons,
    activeBandishCells,
    bandishPracticePos,
    drillKind,
    drillTargetOffset,
    drillPhraseOffsets,
    drillPhrasePos,
    drillPoolMode,
    madhyaSa,
  });
  evalRef.current = {
    activeTab,
    currentLesson,
    checkpointPos,
    completedLessons,
    activeBandishCells,
    bandishPracticePos,
    drillKind,
    drillTargetOffset,
    drillPhraseOffsets,
    drillPhrasePos,
    drillPoolMode,
    madhyaSa,
  };

  const handlePlayedNote = useCallback(
    (midi: number, fromMidi = false) => {
      const st = evalRef.current;
      if (!fromMidi) {
        pianoSynth.playNote(midi, 0.58, 0.8);
      }

      if (st.activeTab === 'course') {
        const expected = st.currentLesson.checkpointOffsets[st.checkpointPos];
        if (!expected) return;
        const targetMidi = st.madhyaSa + expected.offset;
        if (midi === targetMidi) {
          const next = st.checkpointPos + 1;
          if (next >= st.currentLesson.checkpointOffsets.length) {
            setCheckpointPos(next);
            setCourseFeedback(
              `Lesson ${st.currentLesson.number} Mastered! You read every Bhatkhande swar cleanly.`
            );
            if (!st.completedLessons.includes(st.currentLesson.id)) {
              const updated = [...st.completedLessons, st.currentLesson.id];
              setCompletedLessons(updated);
              saveCompletedBhatkhande(updated);
            }
          } else {
            setCheckpointPos(next);
            const nxt = st.currentLesson.checkpointOffsets[next];
            setCourseFeedback(`Correct ${expected.label}! Next → ${nxt.label}`);
          }
        } else {
          const played = getSwarDetails(midi, saPitchClass).compact;
          setCourseFeedback(
            `Played ${played} — look closely for ${expected.label} (${midiToNoteName(targetMidi)}).`
          );
        }
        return;
      }

      if (st.activeTab === 'bandish') {
        // Advance through non-Avagrah cells in Bandish Reader
        let pos = st.bandishPracticePos;
        while (pos < st.activeBandishCells.length && st.activeBandishCells[pos]?.isAvagrah) {
          pos += 1;
        }
        const cell = st.activeBandishCells[pos];
        if (!cell) return;
        const targetMidi = st.madhyaSa + cell.offset;
        if (midi === targetMidi) {
          let nextPos = pos + 1;
          while (
            nextPos < st.activeBandishCells.length &&
            st.activeBandishCells[nextPos]?.isAvagrah
          ) {
            nextPos += 1;
          }
          if (nextPos >= st.activeBandishCells.length) {
            setBandishPracticePos(0);
            setBandishPracticeFeedback(
              `Complete! You sight-read the full ${bandishSection.toUpperCase()} cycle back to Sam (×).`
            );
          } else {
            setBandishPracticePos(nextPos);
            setBandishPracticeFeedback(
              `Spot on Matra ${cell.matra}! Keep reading forward to Matra ${st.activeBandishCells[nextPos].matra}.`
            );
          }
        } else {
          const played = getSwarDetails(midi, saPitchClass).compact;
          const expectedSwar = getSwarDetails(targetMidi, saPitchClass).compact;
          setBandishPracticeFeedback(
            `Matra ${cell.matra} calls for ${expectedSwar} (played ${played}).`
          );
        }
        return;
      }

      if (st.activeTab === 'sightread') {
        if (st.drillKind === 'single') {
          const targetMidi = st.madhyaSa + st.drillTargetOffset;
          if (midi === targetMidi) {
            setDrillStreak((s) => s + 1);
            const sw = getSwarDetails(targetMidi, saPitchClass);
            setDrillFeedback({
              kind: 'ok',
              text: `Exact match — ${sw.compact} (${sw.isKomal ? 'Komal underline' : sw.isTivra ? 'Tivra Ma│' : 'Shuddha'} · ${sw.saptak})`,
            });
            window.setTimeout(() => {
              pickNextSingleDrill(st.drillPoolMode, st.drillTargetOffset);
              setDrillFeedback({ kind: 'idle', text: 'Next swar!' });
            }, 620);
          } else {
            setDrillStreak(0);
            const played = getSwarDetails(midi, saPitchClass).compact;
            const dir = targetMidi > midi ? 'higher (right)' : 'lower (left)';
            setDrillFeedback({
              kind: 'err',
              text: `Played ${played} — target swar is ${dir}. Check octave dot & Komal underline!`,
            });
          }
        } else {
          const targetOffset = st.drillPhraseOffsets[st.drillPhrasePos];
          if (targetOffset === undefined) return;
          const targetMidi = st.madhyaSa + targetOffset;
          if (midi === targetMidi) {
            const nextPos = st.drillPhrasePos + 1;
            if (nextPos >= st.drillPhraseOffsets.length) {
              setDrillStreak((s) => s + 1);
              setDrillFeedback({
                kind: 'ok',
                text: 'Clean 8-matra Bhatkhande phrase! Generating a fresh unseen line…',
              });
              window.setTimeout(() => generateSightPhrase(st.drillPoolMode), 850);
            } else {
              setDrillPhrasePos(nextPos);
              setDrillFeedback({
                kind: 'idle',
                text: `Matra ${nextPos} locked — keep reading smoothly!`,
              });
            }
          } else {
            setDrillStreak(0);
            const played = getSwarDetails(midi, saPitchClass).compact;
            setDrillFeedback({
              kind: 'err',
              text: `Played ${played} on Matra ${st.drillPhrasePos + 1} — check the swar & saptak dot.`,
            });
          }
        }
      }
    },
    [bandishSection, generateSightPhrase, pickNextSingleDrill, saPitchClass]
  );

  // Live USB-MIDI Hook
  const handleMidiOn = useCallback(
    (ev: MidiNoteOnEvent) => {
      handlePlayedNote(ev.midi, true);
    },
    [handlePlayedNote]
  );
  const midiSub = useMemo(() => ({ onNoteOn: handleMidiOn }), [handleMidiOn]);
  const { midiState, connectMidi } = useMidi(midiSub);

  const playLessonExample = () => {
    clearScheduled();
    let delay = 0;
    currentLesson.exampleCells.forEach((cell) => {
      const durBeats = cell.durationMatras ?? 1;
      const stepMs = durBeats * 520;
      const t = window.setTimeout(() => {
        if (cell.kanOffset !== undefined) {
          pianoSynth.playNote(madhyaSa + cell.kanOffset, 0.08, 0.65);
          window.setTimeout(() => {
            pianoSynth.playNote(madhyaSa + cell.offset, (stepMs / 1000) * 0.9, 0.82);
          }, 70);
        } else {
          pianoSynth.playNote(madhyaSa + cell.offset, (stepMs / 1000) * 0.9, 0.82);
        }
      }, delay);
      timersRef.current.push(t);
      delay += stepMs;
    });
  };

  const playSymbolItem = (sym: BhatkhandeSymbolItem) => {
    clearScheduled();
    setPlayingSymbolId(sym.id);
    let maxEnd = 0;
    sym.demoOffsets.forEach((d) => {
      const t = window.setTimeout(() => {
        pianoSynth.playNote(madhyaSa + d.offset, d.durationSec, 0.82);
      }, d.delayMs);
      timersRef.current.push(t);
      maxEnd = Math.max(maxEnd, d.delayMs + d.durationSec * 1000);
    });
    const endT = window.setTimeout(() => setPlayingSymbolId(null), maxEnd + 160);
    timersRef.current.push(endT);
  };

  const playBandishChart = () => {
    if (bandishPlaying) {
      clearScheduled();
      return;
    }
    clearScheduled();
    setBandishPlaying(true);
    const beatMs = (60 / currentBandish.tempoBpm) * 1000;

    activeBandishCells.forEach((cell: BandishCell, idx: number) => {
      const t = window.setTimeout(() => {
        setBandishPlayIdx(idx);
        pianoSynth.playBackingBeat(currentBandish.taal, idx, bandishTaalDef.matras, beatMs);
        if (!cell.isAvagrah) {
          if (cell.dugunSecondOffset !== undefined) {
            pianoSynth.playNote(madhyaSa + cell.offset, (beatMs / 1000) * 0.45, 0.82);
            const t2 = window.setTimeout(() => {
              pianoSynth.playNote(
                madhyaSa + cell.dugunSecondOffset!,
                (beatMs / 1000) * 0.45,
                0.8
              );
            }, beatMs * 0.5);
            timersRef.current.push(t2);
          } else if (cell.kanOffset !== undefined) {
            pianoSynth.playNote(madhyaSa + cell.kanOffset, 0.08, 0.6);
            const t2 = window.setTimeout(() => {
              pianoSynth.playNote(madhyaSa + cell.offset, (beatMs / 1000) * 0.9, 0.84);
            }, 65);
            timersRef.current.push(t2);
          } else {
            // Check if followed by an Avagrah cell so we sustain across both matras!
            const nextIsAvagrah = activeBandishCells[idx + 1]?.isAvagrah;
            pianoSynth.playNote(
              madhyaSa + cell.offset,
              ((nextIsAvagrah ? beatMs * 1.9 : beatMs * 0.92) / 1000),
              0.84
            );
          }
        }
      }, idx * beatMs);
      timersRef.current.push(t);
    });

    const endT = window.setTimeout(() => {
      setBandishPlaying(false);
      setBandishPlayIdx(null);
    }, activeBandishCells.length * beatMs + 220);
    timersRef.current.push(endT);
  };

  const keyboardRange = useMemo<[number, number]>(
    () => getWhiteUnitRange(madhyaSa - 7, madhyaSa + 16),
    [madhyaSa]
  );

  const filteredSymbols = useMemo(
    () =>
      symbolFilter === 'all'
        ? BHATKHANDE_SYMBOLS
        : BHATKHANDE_SYMBOLS.filter((s) => s.category === symbolFilter),
    [symbolFilter]
  );

  return (
    <div className="space-y-6">
      {/* Header + 4-Tab Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              Pt. Bhatkhande Swar &amp; Taal Lipi
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Sa = {saOption.fullLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {completedLessons.length}/{BHATKHANDE_COURSE_LESSONS.length} Lessons Mastered
            </span>
          </div>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Hindustani Bhatkhande Lipi Academy
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Read real Indian classical notation books fluently—from Komal underlines, Tivra Ma│ bars,
            Mandra/Taar dots, and Dugun crescents to full Teentaal Bandish charts.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 shrink-0"
          role="tablist"
          aria-label="Bhatkhande Lipi Academy sections"
        >
          {(
            [
              { id: 'course', label: '01. Lipi Course (8)', icon: BookOpen },
              { id: 'symbols', label: '02. Symbol & Taal Vault', icon: Music2 },
              { id: 'bandish', label: '03. Bandish Charts', icon: Play },
              { id: 'sightread', label: '04. Sargam Sight-Reader', icon: Sparkles },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => {
                  clearScheduled();
                  setActiveTab(tab.id);
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: 8-LESSON PROGRESSIVE BHATKHANDE LIPI COURSE                */}
      {/* ================================================================= */}
      {activeTab === 'course' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Syllabus List (Collapsible on mobile so active lesson stage is immediately visible) */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileSyllabusOpen((v) => !v)}
              className="w-full px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-left lg:cursor-default cursor-pointer"
              aria-expanded={mobileSyllabusOpen}
            >
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Bhatkhande Lipi Syllabus
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 lg:hidden">
                  Active: 0{currentLesson.number}. {currentLesson.title}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs tabular-nums text-amber-600 dark:text-amber-400">
                  {completedLessons.length}/{BHATKHANDE_COURSE_LESSONS.length} Mastered
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-500 transition-transform lg:hidden ${
                    mobileSyllabusOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </div>
            </button>
            <div
              className={`${
                mobileSyllabusOpen ? 'block' : 'hidden'
              } lg:block divide-y divide-slate-200 dark:divide-slate-800`}
            >
              {BHATKHANDE_COURSE_LESSONS.map((lesson, idx) => {
                const isSelected = idx === selectedLessonIdx;
                const isDone = completedLessons.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => {
                      clearScheduled();
                      setSelectedLessonIdx(idx);
                      setCheckpointPos(0);
                      setMobileSyllabusOpen(false);
                      setCourseStageHighlight(true);
                      window.setTimeout(() => setCourseStageHighlight(false), 650);
                      setCourseFeedback(
                        `Play each swar in order on your keyboard to complete Lesson ${lesson.number}.`
                      );
                      window.requestAnimationFrame(() => {
                        courseStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      });
                    }}
                    className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/10 border-l-2 border-l-amber-500 text-slate-900 dark:text-white'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        Lesson 0{lesson.number}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold leading-snug mt-0.5">
                        {lesson.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isDone && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-label="Completed" />
                      )}
                      <ChevronRight
                        className={`h-4 w-4 ${
                          isSelected ? 'text-amber-500' : 'text-slate-400 dark:text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Interactive Lesson Stage */}
          <div
            ref={courseStageRef}
            className={`lg:col-span-8 rounded-2xl border bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 transition-all scroll-mt-4 ${
              courseStageHighlight
                ? 'border-amber-500 ring-2 ring-amber-500/30'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-mono text-amber-600 dark:text-amber-400">
                  Lesson 0{currentLesson.number} of 0{BHATKHANDE_COURSE_LESSONS.length}
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {currentLesson.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {currentLesson.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={playLessonExample}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer shrink-0"
              >
                <Volume2 className="h-4 w-4" />
                Hear Notation Example
              </button>
            </div>

            <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <p>{currentLesson.coreConcept}</p>
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-xl px-3.5 py-2.5">
                <strong>Guru Tip:</strong> {currentLesson.guruTip}
              </p>
            </div>

            {/* Interactive Bhatkhande Notation Strip */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Tap any swar cell to hear it at Sa = {saOption.shortLabel}
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {currentLesson.exampleCells.map((cell, cIdx) => {
                  const midi = madhyaSa + cell.offset;
                  return (
                    <button
                      key={`${currentLesson.id}-ex-${cIdx}`}
                      type="button"
                      onClick={() => pianoSynth.playNote(midi, 0.7, 0.82)}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 py-2.5 px-1.5 flex flex-col items-center justify-between gap-1 hover:border-amber-500 transition-colors cursor-pointer"
                    >
                      <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400 h-3.5">
                        {cell.taalMarker ?? ''}
                      </span>
                      <BhatkhandeGlyph
                        midi={midi}
                        saPitchClass={saPitchClass}
                        kanMidi={cell.kanOffset !== undefined ? madhyaSa + cell.kanOffset : undefined}
                        isDugun={cell.durationMatras === 0.5}
                      />
                      <span className="font-mono text-[10px] text-slate-400">
                        {cell.durationMatras === 2
                          ? '– (2m)'
                          : cell.durationMatras === 0.5
                            ? '½m'
                            : midiToNoteName(midi)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Playable Checkpoint */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Live Playable Checkpoint · {currentLesson.checkpointPrompt}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckpointPos(0)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowKeyLabels((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {showKeyLabels ? 'Hide Labels' : 'Show Labels'}
                  </button>
                </div>
              </div>

              {/* Checkpoint Swar Progress Pills (interactive buttons) */}
              <div className="flex flex-wrap items-center gap-2">
                {currentLesson.checkpointOffsets.map((step, sIdx) => {
                  const isDone = sIdx < checkpointPos;
                  const isCurrent = sIdx === checkpointPos;
                  return (
                    <button
                      key={`${currentLesson.id}-cp-${sIdx}`}
                      type="button"
                      onClick={() => pianoSynth.playNote(madhyaSa + step.offset, 0.55, 0.8)}
                      className={`px-3 py-2 rounded-lg border transition-all cursor-pointer ${
                        isDone
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : isCurrent
                            ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <BhatkhandeGlyph
                        midi={madhyaSa + step.offset}
                        saPitchClass={saPitchClass}
                        size="sm"
                        inverted={false}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {courseFeedback}
              </div>

              <div className="h-32 sm:h-36">
                <CasioKeyboard
                  viewRange={keyboardRange}
                  targetNotes={[]}
                  matchedMidis={midiState.heldMidis}
                  detectedMidi={null}
                  isWrongPitch={false}
                  pressedMidis={pressedMidis}
                  showNoteNames={showKeyLabels}
                  noteLabelMode="sargam"
                  saPitchClass={saPitchClass}
                  onKeyPress={(midi) => {
                    setPressedMidis([midi]);
                    handlePlayedNote(midi, false);
                  }}
                  onKeyRelease={() => setPressedMidis([])}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: COMPLETE BHATKHANDE SYMBOL & TAAL VAULT                    */}
      {/* ================================================================= */}
      {activeTab === 'symbols' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All 13 Symbols' },
                { id: 'swar', label: 'Shuddha / Komal / Tivra' },
                { id: 'saptak', label: 'Mandra & Taar Saptaks' },
                { id: 'rhythm', label: 'Avagrah & Crescents' },
                { id: 'taal', label: 'Sam × · Khali 0 · Taali' },
                { id: 'ornament', label: 'Kan-Swar & Meend' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSymbolFilter(f.id)}
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  symbolFilter === f.id
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSymbols.map((sym) => {
              const isPlaying = playingSymbolId === sym.id;
              return (
                <div
                  key={sym.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          {sym.hindiTerm}
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                          {sym.name}
                        </h3>
                      </div>
                      <div className="rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-display text-sm font-bold text-slate-900 dark:text-white shrink-0">
                        {sym.visualKind === 'komal' ? (
                          <span className="underline decoration-2 underline-offset-4 decoration-amber-500">
                            re ga dha ni
                          </span>
                        ) : sym.visualKind === 'dugun' ? (
                          <span className="inline-flex flex-col items-center">
                            <span>Sa Re</span>
                            <span className="h-1.5 w-10 rounded-b-full border-b-2 border-amber-500" />
                          </span>
                        ) : (
                          sym.sampleText
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {sym.rule}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <strong>Practice Tip:</strong> {sym.practicalTip}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => (isPlaying ? clearScheduled() : playSymbolItem(sym))}
                    className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      isPlaying
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {isPlaying ? 'Playing…' : `Hear Example (Sa = ${saOption.shortLabel})`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: FULL ANNOTATED BANDISH CHART READER (STHAYI & ANTARA)      */}
      {/* ================================================================= */}
      {activeTab === 'bandish' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {BANDISH_CHARTS.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    clearScheduled();
                    setSelectedBandishIdx(idx);
                    setBandishSection('sthayi');
                    setBandishPracticePos(0);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    selectedBandishIdx === idx
                      ? 'border-amber-500 bg-amber-500 text-slate-950'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {b.raag} · {TAAL_DEFINITIONS[b.taal].name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearScheduled();
                  setBandishSection('sthayi');
                  setBandishPracticePos(0);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  bandishSection === 'sthayi'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Sthayi (Refrain)
              </button>
              <button
                type="button"
                onClick={() => {
                  clearScheduled();
                  setBandishSection('antara');
                  setBandishPracticePos(0);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  bandishSection === 'antara'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Antara (Upper Octave)
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {currentBandish.title}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{currentBandish.thaat}</span>
                <span aria-hidden="true">·</span>
                <span>{currentBandish.vadiSamvadi}</span>
                <span aria-hidden="true">·</span>
                <span>{currentBandish.timeOfDay}</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                {currentBandish.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBandishTanpura((v) => !v)}
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  bandishTanpura
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Tanpura: {bandishTanpura ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={playBandishChart}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold cursor-pointer ${
                  bandishPlaying
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                {bandishPlaying ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop Bandish
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Play with Tabla
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Authentic Bhatkhande Vibhag Table */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {activeBandishCells.map((cell, idx) => {
              const beatDef = bandishTaalDef.beats[idx % bandishTaalDef.matras];
              const isPlayingHere = bandishPlayIdx === idx;
              const isPracticeHere = !bandishPlaying && idx === bandishPracticePos;
              const isSam = beatDef?.marker === '×';
              const isKhali = beatDef?.marker === '0';

              return (
                <button
                  key={`${currentBandish.id}-${bandishSection}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (!cell.isAvagrah) {
                      pianoSynth.playNote(madhyaSa + cell.offset, 0.65, 0.82);
                    }
                  }}
                  className={`rounded-xl border p-2.5 flex flex-col items-center justify-between gap-1.5 transition-all cursor-pointer min-h-[104px] ${
                    isPlayingHere || isPracticeHere
                      ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm scale-[1.02]'
                      : isSam
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : isKhali
                          ? 'border-sky-500/35 bg-sky-500/5'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-amber-400'
                  }`}
                >
                  <div
                    className={`w-full flex items-center justify-between font-mono text-[10px] font-bold tabular-nums ${
                      isPlayingHere || isPracticeHere
                        ? 'text-slate-900'
                        : isSam
                          ? 'text-amber-600 dark:text-amber-400'
                          : isKhali
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-400'
                    }`}
                  >
                    <span>{cell.matra}</span>
                    <span>{beatDef?.marker ?? ''}</span>
                  </div>

                  {/* Swar (or Dugun pair!) */}
                  <div className="flex items-center justify-center gap-1">
                    <BhatkhandeGlyph
                      midi={madhyaSa + cell.offset}
                      saPitchClass={saPitchClass}
                      kanMidi={cell.kanOffset !== undefined ? madhyaSa + cell.kanOffset : undefined}
                      isAvagrah={cell.isAvagrah}
                      isDugun={cell.dugunSecondOffset !== undefined}
                      size="sm"
                    />
                    {cell.dugunSecondOffset !== undefined && (
                      <BhatkhandeGlyph
                        midi={madhyaSa + cell.dugunSecondOffset}
                        saPitchClass={saPitchClass}
                        isDugun={true}
                        size="sm"
                      />
                    )}
                  </div>

                  {/* Bandish Syllable + Tabla Bol */}
                  <div className="text-center leading-tight">
                    {cell.lyric && (
                      <div
                        className={`text-[11px] font-semibold ${
                          isPlayingHere || isPracticeHere
                            ? 'text-slate-950'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {cell.lyric}
                      </div>
                    )}
                    <div
                      className={`font-mono text-[9px] ${
                        isPlayingHere || isPracticeHere
                          ? 'text-slate-900/80'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {beatDef?.bol ?? ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>{bandishPracticeFeedback}</span>
            <button
              type="button"
              onClick={() => setBandishPracticePos(0)}
              className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart Play-Along
            </button>
          </div>

          <div className="h-32 sm:h-36">
            <CasioKeyboard
              viewRange={keyboardRange}
              targetNotes={[]}
              matchedMidis={midiState.heldMidis}
              detectedMidi={null}
              isWrongPitch={false}
              pressedMidis={pressedMidis}
              showNoteNames={showKeyLabels}
              noteLabelMode="sargam"
              saPitchClass={saPitchClass}
              onKeyPress={(midi) => {
                setPressedMidis([midi]);
                handlePlayedNote(midi, false);
              }}
              onKeyRelease={() => setPressedMidis([])}
            />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: LIVE SARGAM SIGHT-READING DRILLS                           */}
      {/* ================================================================= */}
      {activeTab === 'sightread' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDrillKind('single')}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  drillKind === 'single'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Single Swar Flashcards
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrillKind('phrase');
                  generateSightPhrase(drillPoolMode);
                }}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  drillKind === 'phrase'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                8-Matra Unseen Phrase
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'shuddha', label: '7 Shuddha' },
                  { id: 'vikrit', label: '12 Swaras (Komal/Tivra)' },
                  { id: 'threeSaptaks', label: 'All 3 Saptaks' },
                ] as const
              ).map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => {
                    setDrillPoolMode(pm.id);
                    if (drillKind === 'single') pickNextSingleDrill(pm.id);
                    else generateSightPhrase(pm.id);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    drillPoolMode === pm.id
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
              <span className="font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 ml-1">
                Streak {drillStreak}
              </span>
            </div>
          </div>

          {drillKind === 'single' ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 py-8 px-4 space-y-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Play this exact Bhatkhande swar (Sa = {saOption.shortLabel})
              </div>
              <div className="rounded-2xl border border-amber-500/40 bg-white dark:bg-slate-900 px-10 py-6 shadow-sm">
                <BhatkhandeGlyph
                  midi={madhyaSa + drillTargetOffset}
                  saPitchClass={saPitchClass}
                  size="lg"
                />
              </div>
              <button
                type="button"
                onClick={() => pianoSynth.playNote(madhyaSa + drillTargetOffset, 0.75, 0.82)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Hear Target Pitch
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>8-Matra Keherwa Sight-Reading Phrase (× Sam → 0 Khali)</span>
                <button
                  type="button"
                  onClick={() => generateSightPhrase(drillPoolMode)}
                  className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Fresh Phrase
                </button>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {drillPhraseOffsets.map((off, idx) => {
                  const isDone = idx < drillPhrasePos;
                  const isCurrent = idx === drillPhrasePos;
                  return (
                    <div
                      key={`sp-${idx}`}
                      className={`rounded-xl border p-3 flex flex-col items-center justify-between gap-1 ${
                        isCurrent
                          ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                          : isDone
                            ? 'border-emerald-500/40 bg-emerald-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                      }`}
                    >
                      <span className="font-mono text-[10px] font-bold">
                        {idx === 0 ? '1 · ×' : idx === 4 ? '5 · 0' : `${idx + 1}`}
                      </span>
                      <BhatkhandeGlyph
                        midi={madhyaSa + off}
                        saPitchClass={saPitchClass}
                        size="md"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
              drillFeedback.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                : drillFeedback.kind === 'err'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
            }`}
          >
            <span>{drillFeedback.text}</span>
            <div className="flex items-center gap-2 shrink-0">
              {!midiState.hasHardwareDevice && midiState.supported && (
                <button
                  type="button"
                  onClick={() => void connectMidi()}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                >
                  <Cable className="h-3 w-3" />
                  Connect MIDI
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowKeyLabels((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                <Piano className="h-3 w-3" />
                Labels {showKeyLabels ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <div className="h-32 sm:h-36">
            <CasioKeyboard
              viewRange={keyboardRange}
              targetNotes={[]}
              matchedMidis={midiState.heldMidis}
              detectedMidi={null}
              isWrongPitch={drillFeedback.kind === 'err'}
              pressedMidis={pressedMidis}
              showNoteNames={showKeyLabels}
              noteLabelMode="sargam"
              saPitchClass={saPitchClass}
              onKeyPress={(midi) => {
                setPressedMidis([midi]);
                handlePlayedNote(midi, false);
              }}
              onKeyRelease={() => setPressedMidis([])}
            />
          </div>
        </div>
      )}
    </div>
  );
};
