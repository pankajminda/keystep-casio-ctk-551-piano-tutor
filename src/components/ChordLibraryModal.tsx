import React, { useEffect, useMemo, useState } from 'react';
import {
  Hand as HandIcon,
  Library,
  Maximize2,
  Minimize2,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { NoteSpec } from '../types/music';
import {
  CTK551_WHITE_KEY_COUNT,
  getWhiteUnitRange,
  midiToNoteLetter,
  midiToNoteName,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';

interface ChordLibraryModalProps {
  onClose: () => void;
}

type ChordCategory = 'all' | 'major' | 'minor' | 'seventh';
type ChordHandMode = 'right' | 'left' | 'both';
type InversionMode = 0 | 1 | 2;

interface QuickChordEntry {
  id: string;
  symbol: string;
  name: string;
  category: 'major' | 'minor' | 'seventh';
  rootSemitone: number; // 0 = C .. 11 = B
  intervals: number[]; // semitones from root
  formula: string;
  preferFlat?: boolean;
  commonUse: string;
}

const QUICK_CHORDS: QuickChordEntry[] = [
  // Common Major Chords
  {
    id: 'c-maj',
    symbol: 'C',
    name: 'C Major',
    category: 'major',
    rootSemitone: 0,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    commonUse: 'Home chord of C Major · All white keys',
  },
  {
    id: 'd-maj',
    symbol: 'D',
    name: 'D Major',
    category: 'major',
    rootSemitone: 2,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    commonUse: 'V chord in G Major · Black middle key (F♯)',
  },
  {
    id: 'e-maj',
    symbol: 'E',
    name: 'E Major',
    category: 'major',
    rootSemitone: 4,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    commonUse: 'Bright pop/rock major · Black middle key (G♯)',
  },
  {
    id: 'f-maj',
    symbol: 'F',
    name: 'F Major',
    category: 'major',
    rootSemitone: 5,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    commonUse: 'IV chord in C Major · All white keys',
  },
  {
    id: 'g-maj',
    symbol: 'G',
    name: 'G Major',
    category: 'major',
    rootSemitone: 7,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    commonUse: 'V chord in C Major · All white keys',
  },
  {
    id: 'a-maj',
    symbol: 'A',
    name: 'A Major',
    category: 'major',
    rootSemitone: 9,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    commonUse: 'V chord in D Major · Black middle key (C♯)',
  },
  {
    id: 'bb-maj',
    symbol: 'B♭',
    name: 'B♭ Major',
    category: 'major',
    rootSemitone: 10,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    preferFlat: true,
    commonUse: 'IV chord in F Major · Starts on B♭ black key',
  },
  {
    id: 'eb-maj',
    symbol: 'E♭',
    name: 'E♭ Major',
    category: 'major',
    rootSemitone: 3,
    intervals: [0, 4, 7],
    formula: '1 – 3 – 5',
    preferFlat: true,
    commonUse: 'Warm ballad key · Outer black keys (E♭, B♭)',
  },

  // Common Minor Chords
  {
    id: 'a-min',
    symbol: 'Am',
    name: 'A Minor',
    category: 'minor',
    rootSemitone: 9,
    intervals: [0, 3, 7],
    formula: '1 – ♭3 – 5',
    commonUse: 'Relative minor of C Major · All white keys',
  },
  {
    id: 'd-min',
    symbol: 'Dm',
    name: 'D Minor',
    category: 'minor',
    rootSemitone: 2,
    intervals: [0, 3, 7],
    formula: '1 – ♭3 – 5',
    preferFlat: true,
    commonUse: 'ii chord in C Major · All white keys',
  },
  {
    id: 'e-min',
    symbol: 'Em',
    name: 'E Minor',
    category: 'minor',
    rootSemitone: 4,
    intervals: [0, 3, 7],
    formula: '1 – ♭3 – 5',
    commonUse: 'vi chord in G Major · All white keys',
  },
  {
    id: 'c-min',
    symbol: 'Cm',
    name: 'C Minor',
    category: 'minor',
    rootSemitone: 0,
    intervals: [0, 3, 7],
    formula: '1 – ♭3 – 5',
    preferFlat: true,
    commonUse: 'Dramatic classical minor · E♭ black middle key',
  },
  {
    id: 'g-min',
    symbol: 'Gm',
    name: 'G Minor',
    category: 'minor',
    rootSemitone: 7,
    intervals: [0, 3, 7],
    formula: '1 – ♭3 – 5',
    preferFlat: true,
    commonUse: 'ii chord in F Major · B♭ black middle key',
  },
  {
    id: 'b-min',
    symbol: 'Bm',
    name: 'B Minor',
    category: 'minor',
    rootSemitone: 11,
    intervals: [0, 3, 7],
    formula: '1 – ♭3 – 5',
    commonUse: 'iii chord in G Major · Top black key (F♯)',
  },
  {
    id: 'f-min',
    symbol: 'Fm',
    name: 'F Minor',
    category: 'minor',
    rootSemitone: 5,
    intervals: [0, 3, 7],
    formula: '1 – ♭3 – 5',
    preferFlat: true,
    commonUse: 'Expressive iv borrowed chord · A♭ middle key',
  },

  // Common Seventh Chords (Dominant 7th, Major 7th, Minor 7th)
  {
    id: 'g-7',
    symbol: 'G7',
    name: 'G Dominant 7th',
    category: 'seventh',
    rootSemitone: 7,
    intervals: [0, 4, 7, 10],
    formula: '1 – 3 – 5 – ♭7',
    commonUse: 'Strong pull back to C Major · All white keys',
  },
  {
    id: 'c-7',
    symbol: 'C7',
    name: 'C Dominant 7th',
    category: 'seventh',
    rootSemitone: 0,
    intervals: [0, 4, 7, 10],
    formula: '1 – 3 – 5 – ♭7',
    preferFlat: true,
    commonUse: 'Blues & pull to F Major · Adds B♭',
  },
  {
    id: 'd-7',
    symbol: 'D7',
    name: 'D Dominant 7th',
    category: 'seventh',
    rootSemitone: 2,
    intervals: [0, 4, 7, 10],
    formula: '1 – 3 – 5 – ♭7',
    commonUse: 'Resolves into G Major · Adds F♯ and C',
  },
  {
    id: 'e-7',
    symbol: 'E7',
    name: 'E Dominant 7th',
    category: 'seventh',
    rootSemitone: 4,
    intervals: [0, 4, 7, 10],
    formula: '1 – 3 – 5 – ♭7',
    commonUse: 'Resolves into A Minor · Adds G♯ and D',
  },
  {
    id: 'a-7',
    symbol: 'A7',
    name: 'A Dominant 7th',
    category: 'seventh',
    rootSemitone: 9,
    intervals: [0, 4, 7, 10],
    formula: '1 – 3 – 5 – ♭7',
    commonUse: 'Resolves into D Minor / D Major · Adds C♯',
  },
  {
    id: 'c-maj7',
    symbol: 'Cmaj7',
    name: 'C Major 7th',
    category: 'seventh',
    rootSemitone: 0,
    intervals: [0, 4, 7, 11],
    formula: '1 – 3 – 5 – 7',
    commonUse: 'Lush jazz & ballad tonic · All white keys',
  },
  {
    id: 'f-maj7',
    symbol: 'Fmaj7',
    name: 'F Major 7th',
    category: 'seventh',
    rootSemitone: 5,
    intervals: [0, 4, 7, 11],
    formula: '1 – 3 – 5 – 7',
    commonUse: 'Warm pop ballad IV chord · All white keys',
  },
  {
    id: 'd-m7',
    symbol: 'Dm7',
    name: 'D Minor 7th',
    category: 'seventh',
    rootSemitone: 2,
    intervals: [0, 3, 7, 10],
    formula: '1 – ♭3 – 5 – ♭7',
    commonUse: 'Classic ii–V–I jazz starter · All white keys',
  },
  {
    id: 'a-m7',
    symbol: 'Am7',
    name: 'A Minor 7th',
    category: 'seventh',
    rootSemitone: 9,
    intervals: [0, 3, 7, 10],
    formula: '1 – ♭3 – 5 – ♭7',
    commonUse: 'Smooth pop/soul vi chord · All white keys',
  },
];

function applyInversion(midis: number[], inversion: InversionMode): number[] {
  const result = [...midis];
  for (let i = 0; i < inversion; i++) {
    const first = result.shift();
    if (first !== undefined) {
      result.push(first + 12);
    }
  }
  return result;
}

function buildHandNotes(
  chord: QuickChordEntry,
  hand: 'right' | 'left',
  inversion: InversionMode
): NoteSpec[] {
  // Position comfortably near Middle C (RH: C4=60, LH: C3=48; adjust high roots down an octave so LH stays in bass)
  let baseRoot = hand === 'right' ? 60 + chord.rootSemitone : 48 + chord.rootSemitone;
  if (hand === 'right' && chord.rootSemitone >= 9 && inversion > 0) {
    baseRoot -= 12;
  }
  if (hand === 'left' && chord.rootSemitone >= 8) {
    baseRoot -= 12;
  }

  const rawMidis = chord.intervals.map((iv) => baseRoot + iv);
  const voiced = applyInversion(rawMidis, inversion);

  const isSeventh = voiced.length === 4;
  let fingers: (1 | 2 | 3 | 4 | 5)[];
  if (hand === 'right') {
    if (isSeventh) {
      fingers = [1, 2, 3, 5];
    } else if (inversion === 1) {
      fingers = [1, 2, 5];
    } else {
      fingers = [1, 3, 5];
    }
  } else {
    if (isSeventh) {
      fingers = [5, 3, 2, 1];
    } else if (inversion === 2) {
      fingers = [5, 2, 1];
    } else {
      fingers = [5, 3, 1];
    }
  }

  return voiced.map((midi, idx) => ({
    midi,
    hand,
    finger: fingers[idx] ?? 1,
    preferFlat: chord.preferFlat,
  }));
}

export const ChordLibraryModal: React.FC<ChordLibraryModalProps> = ({ onClose }) => {
  const [category, setCategory] = useState<ChordCategory>('all');
  const [search, setSearch] = useState('');
  const [handMode, setHandMode] = useState<ChordHandMode>('right');
  const [inversion, setInversion] = useState<InversionMode>(0);
  const [selectedChordId, setSelectedChordId] = useState<string>('c-maj');
  const [autoSound, setAutoSound] = useState(true);
  const [full61Keys, setFull61Keys] = useState(false);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredChords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return QUICK_CHORDS.filter((ch) => {
      if (category !== 'all' && ch.category !== category) return false;
      if (q) {
        const hay = `${ch.symbol} ${ch.name} ${ch.commonUse}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, search]);

  const selectedChord = useMemo(
    () => QUICK_CHORDS.find((c) => c.id === selectedChordId) ?? QUICK_CHORDS[0],
    [selectedChordId]
  );

  const targetNotes = useMemo<NoteSpec[]>(() => {
    if (handMode === 'both') {
      const lhNotes = buildHandNotes(selectedChord, 'left', inversion);
      const rhNotes = buildHandNotes(selectedChord, 'right', inversion);
      return [...lhNotes, ...rhNotes];
    }
    return buildHandNotes(selectedChord, handMode, inversion);
  }, [selectedChord, handMode, inversion]);

  const viewRange: [number, number] = useMemo(() => {
    if (full61Keys) return [0, CTK551_WHITE_KEY_COUNT];
    const midis = targetNotes.map((n) => n.midi);
    const minM = Math.min(...midis);
    const maxM = Math.max(...midis);
    return getWhiteUnitRange(minM - 2, maxM + 2);
  }, [full61Keys, targetNotes]);

  const playNotes = (notes: NoteSpec[], arpeggiate = false) => {
    const midis = notes.map((n) => n.midi);
    if (arpeggiate) {
      midis.forEach((m, idx) => {
        window.setTimeout(() => pianoSynth.playNote(m, 0.85, 0.72), idx * 140);
      });
    } else {
      pianoSynth.playChord(midis, 1.15, 0.78);
    }
  };

  const handleSelectChord = (chord: QuickChordEntry) => {
    setSelectedChordId(chord.id);
    if (autoSound) {
      const preview =
        handMode === 'both'
          ? [...buildHandNotes(chord, 'left', inversion), ...buildHandNotes(chord, 'right', inversion)]
          : buildHandNotes(chord, handMode, inversion);
      playNotes(preview, false);
    }
  };

  const rhNotes = targetNotes.filter((n) => n.hand === 'right');
  const lhNotes = targetNotes.filter((n) => n.hand === 'left');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5 landscape-phone:p-2 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-chord-library-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 landscape-phone:py-2 shrink-0">
          <div className="min-w-0">
            <h2
              id="quick-chord-library-title"
              className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate"
            >
              <Library className="h-4 w-4 sm:h-5 sm:w-5 text-sky-500 shrink-0" aria-hidden="true" />
              Quick-Reference Chord Library
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 landscape-phone:hidden">
              24 essential Major, Minor, and Seventh chords with exact fingerings on your 61-key CTK-551
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAutoSound((v) => !v)}
              title={autoSound ? 'Mute auto-preview on click' : 'Enable auto-preview on click'}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium cursor-pointer ${
                autoSound
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              {autoSound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{autoSound ? 'Auto-Play' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chord library"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Filter & Voicing Controls Row */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-5 py-2.5 landscape-phone:py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          {/* Category Segmented Filter */}
          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'all', label: 'All (24)' },
                { id: 'major', label: 'Major' },
                { id: 'minor', label: 'Minor' },
                { id: 'seventh', label: 'Seventh' },
              ] as { id: ChordCategory; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  category === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search + Hand + Inversion */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find Am, G7, F…"
                aria-label="Search chords"
                className="w-36 sm:w-44 min-h-[34px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-8 pr-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
            </div>

            {/* Hand Selector */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <HandIcon className="h-3.5 w-3.5 mx-1.5 text-slate-400 hidden sm:block" aria-hidden="true" />
              {(['right', 'left', 'both'] as ChordHandMode[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHandMode(h)}
                  className={`min-h-[30px] px-2 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    handMode === h
                      ? h === 'right'
                        ? 'bg-sky-600 text-white'
                        : h === 'left'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {h === 'right' ? 'RH' : h === 'left' ? 'LH' : 'Both'}
                </button>
              ))}
            </div>

            {/* Inversion Selector */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              {(
                [
                  { id: 0, label: 'Root' },
                  { id: 1, label: '1st Inv' },
                  { id: 2, label: '2nd Inv' },
                ] as { id: InversionMode; label: string }[]
              ).map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => setInversion(inv.id)}
                  className={`min-h-[30px] px-2 rounded-lg font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    inversion === inv.id
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {inv.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Chord Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 landscape-phone:p-3">
          {filteredChords.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No chords matched “{search}”. Try clearing the search filter.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 landscape-phone:grid-cols-6 gap-2">
              {filteredChords.map((chord) => {
                const isSelected = chord.id === selectedChord.id;
                const previewNotes = chord.intervals
                  .map((iv) => midiToNoteLetter(60 + chord.rootSemitone + iv, chord.preferFlat))
                  .join(' ');
                return (
                  <button
                    key={chord.id}
                    type="button"
                    onClick={() => handleSelectChord(chord)}
                    className={`rounded-xl border p-2.5 landscape-phone:p-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        {chord.symbol}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 capitalize">
                        {chord.category === 'seventh' ? '7th' : chord.category.slice(0, 3)}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400 truncate">
                      {previewNotes}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Chord Inspection Bar + Pinned 61-Key Interactive Keyboard */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="px-4 sm:px-5 py-3 landscape-phone:py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  {selectedChord.symbol}
                </span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {selectedChord.name}
                </span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {selectedChord.formula}
                </span>
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                {lhNotes.length > 0 && (
                  <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400 font-medium">
                    LH:{' '}
                    {lhNotes
                      .map((n) => `${midiToNoteName(n.midi, n.preferFlat)}(${n.finger})`)
                      .join(' · ')}
                  </span>
                )}
                {rhNotes.length > 0 && (
                  <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400 font-medium">
                    RH:{' '}
                    {rhNotes
                      .map((n) => `${midiToNoteName(n.midi, n.preferFlat)}(${n.finger})`)
                      .join(' · ')}
                  </span>
                )}
                <span className="hidden md:inline text-slate-500 dark:text-slate-400">
                  — {selectedChord.commonUse}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => playNotes(targetNotes, false)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Play Chord
              </button>
              <button
                type="button"
                onClick={() => playNotes(targetNotes, true)}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Arpeggiate
              </button>
              <button
                type="button"
                onClick={() => setFull61Keys((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Toggle full 61-key Casio CTK-551 view"
              >
                {full61Keys ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{full61Keys ? 'Zoom' : '61 Keys'}</span>
              </button>
            </div>
          </div>

          <CasioKeyboard
            viewRange={viewRange}
            targetNotes={targetNotes}
            matchedMidis={[]}
            detectedMidi={null}
            isWrongPitch={false}
            pressedMidis={pressedMidis}
            showNoteNames={true}
            accompanimentSplit={handMode === 'left'}
            onKeyPress={(midi) => {
              pianoSynth.playNote(midi, 0.85, 0.8);
              setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
            }}
            onKeyRelease={(midi) => {
              setPressedMidis((prev) => prev.filter((m) => m !== midi));
            }}
          />
        </div>
      </div>
    </div>
  );
};
