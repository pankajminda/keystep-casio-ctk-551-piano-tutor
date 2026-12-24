import type { Lesson } from '../types/music';

// Casio CTK-551 exact 61-key range: C2 (MIDI 36) to C7 (MIDI 96)
export const CTK551_MIN_MIDI = 36; // C2 (~65.41 Hz)
export const CTK551_MAX_MIDI = 96; // C7 (~2093.00 Hz)
export const MIDDLE_C_MIDI = 60; // C4 (~261.63 Hz)

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const SARGAM_NAMES = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'Ma♯', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
const BLACK_OFFSETS = new Set([1, 3, 6, 8, 10]);

export type NoteLabelMode = 'western' | 'sargam' | 'both';

export interface IndianSaOption {
  pitchClass: number; // 0 = C, 1 = C#, ..., 11 = B
  shortLabel: string; // e.g., 'C' or 'C♯'
  indianName: string; // e.g., 'Safed 1' or 'Kali 1'
  fullLabel: string; // e.g., 'C · Safed 1'
  madhyaSaMidi: number; // 60 + pitchClass
}

export const INDIAN_SA_OPTIONS: IndianSaOption[] = [
  { pitchClass: 0, shortLabel: 'C', indianName: 'Safed 1', fullLabel: 'C · Safed 1', madhyaSaMidi: 60 },
  { pitchClass: 1, shortLabel: 'C♯', indianName: 'Kali 1', fullLabel: 'C♯ · Kali 1', madhyaSaMidi: 61 },
  { pitchClass: 2, shortLabel: 'D', indianName: 'Safed 2', fullLabel: 'D · Safed 2', madhyaSaMidi: 62 },
  { pitchClass: 3, shortLabel: 'E♭', indianName: 'Kali 2', fullLabel: 'E♭ · Kali 2', madhyaSaMidi: 63 },
  { pitchClass: 4, shortLabel: 'E', indianName: 'Safed 3', fullLabel: 'E · Safed 3', madhyaSaMidi: 64 },
  { pitchClass: 5, shortLabel: 'F', indianName: 'Safed 4', fullLabel: 'F · Safed 4', madhyaSaMidi: 65 },
  { pitchClass: 6, shortLabel: 'F♯', indianName: 'Kali 3', fullLabel: 'F♯ · Kali 3', madhyaSaMidi: 66 },
  { pitchClass: 7, shortLabel: 'G', indianName: 'Safed 5', fullLabel: 'G · Safed 5', madhyaSaMidi: 67 },
  { pitchClass: 8, shortLabel: 'A♭', indianName: 'Kali 4', fullLabel: 'A♭ · Kali 4', madhyaSaMidi: 56 },
  { pitchClass: 9, shortLabel: 'A', indianName: 'Safed 6', fullLabel: 'A · Safed 6', madhyaSaMidi: 57 },
  { pitchClass: 10, shortLabel: 'B♭', indianName: 'Kali 5', fullLabel: 'B♭ · Kali 5', madhyaSaMidi: 58 },
  { pitchClass: 11, shortLabel: 'B', indianName: 'Safed 7', fullLabel: 'B · Safed 7', madhyaSaMidi: 59 },
];

export function getIndianSaOption(pitchClass: number): IndianSaOption {
  const norm = ((pitchClass % 12) + 12) % 12;
  return INDIAN_SA_OPTIONS[norm] ?? INDIAN_SA_OPTIONS[0];
}

// Diatonic index within an octave (C=0, D=1, E=2, F=3, G=4, A=5, B=6)
const SHARP_DIATONIC = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const FLAT_DIATONIC = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidiFloat(freq: number): number {
  return 69 + 12 * Math.log2(freq / 440);
}

export function isBlackKey(midi: number): boolean {
  return BLACK_OFFSETS.has(((midi % 12) + 12) % 12);
}

export function midiToNoteName(midi: number, preferFlat = false): string {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  const names = preferFlat ? FLAT_NAMES : SHARP_NAMES;
  return `${names[pc]}${octave}`;
}

export function midiToNoteLetter(midi: number, preferFlat = false): string {
  const pc = ((midi % 12) + 12) % 12;
  return (preferFlat ? FLAT_NAMES : SHARP_NAMES)[pc];
}

export interface SwarDetails {
  /** Base Bhatkhande swar label: Sa, Re, Ga, Ma, Pa, Dha, Ni */
  base: string;
  /** Compact inline string with komal/tivra & optional saptak mark: e.g., '.Pa', 're', 'Ma♯', "Sa'" */
  compact: string;
  /** Semitone offset 0..11 relative to Sa */
  semitone: number;
  isKomal: boolean;
  isTivra: boolean;
  saptak: 'mandra' | 'madhya' | 'taar';
}

const SWAR_BASE_NAMES = ['Sa', 'Re', 'Re', 'Ga', 'Ga', 'Ma', 'Ma', 'Pa', 'Dha', 'Dha', 'Ni', 'Ni'];
const KOMAL_SEMITONES = new Set([1, 3, 8, 10]);

/** Returns full Bhatkhande swar metadata relative to movable Madhya Sa. */
export function getSwarDetails(midi: number, saPitchClass = 0): SwarDetails {
  const madhyaSa = getIndianSaOption(saPitchClass).madhyaSaMidi;
  const rel = midi - madhyaSa;
  const semitone = ((rel % 12) + 12) % 12;
  const saptak: 'mandra' | 'madhya' | 'taar' =
    rel < 0 ? 'mandra' : rel >= 12 ? 'taar' : 'madhya';
  const isKomal = KOMAL_SEMITONES.has(semitone);
  const isTivra = semitone === 6;
  const base = SWAR_BASE_NAMES[semitone];
  const core = SARGAM_NAMES[semitone];
  const compact = saptak === 'mandra' ? `.${core}` : saptak === 'taar' ? `${core}'` : core;
  return { base, compact, semitone, isKomal, isTivra, saptak };
}

/** Returns Hindustani Sargam swar name relative to movable Sa (default C = 0). */
export function midiToSargam(midi: number, saPitchClass = 0, includeSaptak = false): string {
  const details = getSwarDetails(midi, saPitchClass);
  return includeSaptak ? details.compact : SARGAM_NAMES[details.semitone];
}

export function formatNoteLabel(
  midi: number,
  mode: NoteLabelMode = 'western',
  preferFlat = false,
  includeOctave = true,
  saPitchClass = 0
): string {
  const western = includeOctave ? midiToNoteName(midi, preferFlat) : midiToNoteLetter(midi, preferFlat);
  if (mode === 'western') return western;
  const sargam = midiToSargam(midi, saPitchClass, includeOctave);
  if (mode === 'sargam') return sargam;
  return `${western} (${sargam})`;
}

const FLAT_SA_PITCH_CLASSES = new Set([3, 5, 8, 10]); // E♭, F, A♭, B♭

/**
 * Transposes an Indian Classical lesson (authored with Sa = C4 / MIDI 60) to any chosen movable Sa
 * while keeping all notes centered in the natural middle harmonium/keyboard register [36, 96].
 */
export function transposeLessonForSa(lesson: Lesson, saPitchClass: number): Lesson {
  const normSa = ((saPitchClass % 12) + 12) % 12;
  const shift = getIndianSaOption(normSa).madhyaSaMidi - 60;
  const useFlats = FLAT_SA_PITCH_CLASSES.has(normSa);
  if (shift === 0 && !useFlats) return lesson;

  let minNote = 127;
  let maxNote = 0;
  lesson.steps.forEach((s) =>
    s.notes.forEach((n) => {
      if (n.midi < minNote) minNote = n.midi;
      if (n.midi > maxNote) maxNote = n.midi;
    })
  );
  let effectiveShift = shift;
  if (maxNote + effectiveShift > CTK551_MAX_MIDI) effectiveShift -= 12;
  if (minNote + effectiveShift < CTK551_MIN_MIDI) effectiveShift += 12;
  const clampMidi = (m: number) => Math.max(CTK551_MIN_MIDI, Math.min(CTK551_MAX_MIDI, m));

  return {
    ...lesson,
    range: [clampMidi(lesson.range[0] + effectiveShift), clampMidi(lesson.range[1] + effectiveShift)],
    steps: lesson.steps.map((step) => ({
      ...step,
      notes: step.notes.map((n) => ({
        ...n,
        midi: clampMidi(n.midi + effectiveShift),
        preferFlat: useFlats ? true : n.preferFlat,
      })),
    })),
  };
}

export function getAccidental(midi: number, preferFlat = false): 'sharp' | 'flat' | null {
  if (!isBlackKey(midi)) return null;
  return preferFlat ? 'flat' : 'sharp';
}

/**
 * Returns the diatonic step index relative to C0 (where C4 = 28, E4 = 30, G4 = 32, etc.).
 * Treble bottom line E4 = 30, top line F5 = 38.
 * Bass bottom line G2 = 18, top line A3 = 26.
 * Middle C (C4) = 28 (1 ledger line below treble, 1 ledger line above bass).
 */
export function midiToDiatonicStep(midi: number, preferFlat = false): number {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  const stepInOctave = (preferFlat ? FLAT_DIATONIC : SHARP_DIATONIC)[pc];
  return octave * 7 + stepInOctave;
}

export interface PianoKeyDescriptor {
  midi: number;
  noteName: string;
  letter: string;
  octave: number;
  isBlack: boolean;
  /** Left offset in white-key width units (0..36) */
  whiteUnitX: number;
  /** Center X in white-key width units */
  centerWhiteUnitX: number;
  whiteIndex: number;
}

export const CTK551_WHITE_KEY_COUNT = 36;

export const CTK551_KEYS: PianoKeyDescriptor[] = (() => {
  const keys: PianoKeyDescriptor[] = [];
  let whiteIdx = 0;

  for (let midi = CTK551_MIN_MIDI; midi <= CTK551_MAX_MIDI; midi++) {
    const black = isBlackKey(midi);
    const octave = Math.floor(midi / 12) - 1;
    const noteName = midiToNoteName(midi);
    const letter = midiToNoteLetter(midi);

    if (!black) {
      keys.push({
        midi,
        noteName,
        letter,
        octave,
        isBlack: false,
        whiteUnitX: whiteIdx,
        centerWhiteUnitX: whiteIdx + 0.5,
        whiteIndex: whiteIdx,
      });
      whiteIdx += 1;
    } else {
      // Positioned cleanly between the previous white key and next white key
      const pc = midi % 12;
      let shift = -0.32;
      if (pc === 1 || pc === 6) shift = -0.35; // C#, F# slightly left
      if (pc === 3 || pc === 10) shift = -0.27; // D#, A# slightly right
      const width = 0.62;
      const x = whiteIdx + shift;
      keys.push({
        midi,
        noteName,
        letter,
        octave,
        isBlack: true,
        whiteUnitX: x,
        centerWhiteUnitX: x + width / 2,
        whiteIndex: whiteIdx - 1,
      });
    }
  }

  return keys;
})();

export const KEY_BY_MIDI: Record<number, PianoKeyDescriptor> = Object.fromEntries(
  CTK551_KEYS.map((k) => [k.midi, k])
);

/** Exact A3 (MIDI 57, whiteUnit 12) through D5 (MIDI 74, whiteUnit 22 -> end 23): 11 wide white keys */
export const A3_MIDI = 57;
export const D5_MIDI = 74;
export const A3_D5_WHITE_UNIT_RANGE: [number, number] = [12, 23];

/**
 * Returns the white-key viewport range [startWhiteUnit, endWhiteUnit] covering [minMidi, maxMidi].
 * Defaults to A3–D5 (11 wide white keys) whenever notes fit within A3..D5, expanding tightly only
 * when a piece plays lower bass or higher treble notes.
 */
export function getWhiteUnitRange(minMidi: number, maxMidi: number): [number, number] {
  const clampedMin = Math.max(CTK551_MIN_MIDI, minMidi);
  const clampedMax = Math.min(CTK551_MAX_MIDI, maxMidi);

  if (clampedMin >= A3_MIDI && clampedMax <= D5_MIDI) {
    return A3_D5_WHITE_UNIT_RANGE;
  }

  const startKey = KEY_BY_MIDI[clampedMin];
  const endKey = KEY_BY_MIDI[clampedMax];
  const startUnit = Math.max(0, Math.floor(startKey ? startKey.whiteUnitX : 12));
  const endUnit = Math.min(
    CTK551_WHITE_KEY_COUNT,
    Math.ceil(endKey ? endKey.whiteUnitX + (endKey.isBlack ? 0.62 : 1) : 23)
  );

  // Guarantee at least 11 white keys (matching the wide A3–D5 key width)
  const minSpan = 11;
  if (endUnit - startUnit < minSpan) {
    const deficit = minSpan - (endUnit - startUnit);
    const leftPad = Math.floor(deficit / 2);
    const rightPad = deficit - leftPad;
    const adjStart = Math.max(0, startUnit - leftPad);
    const adjEnd = Math.min(
      CTK551_WHITE_KEY_COUNT,
      adjStart + minSpan + Math.max(0, rightPad - (startUnit - adjStart))
    );
    return [Math.max(0, adjEnd - minSpan), adjEnd];
  }
  return [startUnit, endUnit];
}
