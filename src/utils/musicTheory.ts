// Casio CTK-551 exact 61-key range: C2 (MIDI 36) to C7 (MIDI 96)
export const CTK551_MIN_MIDI = 36; // C2 (~65.41 Hz)
export const CTK551_MAX_MIDI = 96; // C7 (~2093.00 Hz)
export const MIDDLE_C_MIDI = 60; // C4 (~261.63 Hz)

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const BLACK_OFFSETS = new Set([1, 3, 6, 8, 10]);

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

/**
 * Returns the white-key viewport range [startWhiteUnit, endWhiteUnit] covering [minMidi, maxMidi]
 * with comfortable padding on both sides for Smart Focus Zoom.
 */
export function getWhiteUnitRange(minMidi: number, maxMidi: number): [number, number] {
  const clampedMin = Math.max(CTK551_MIN_MIDI, minMidi);
  const clampedMax = Math.min(CTK551_MAX_MIDI, maxMidi);
  const startKey = KEY_BY_MIDI[clampedMin];
  const endKey = KEY_BY_MIDI[clampedMax];
  const startUnit = Math.max(0, Math.floor(startKey ? startKey.whiteUnitX : 0) - 1);
  const endUnit = Math.min(
    CTK551_WHITE_KEY_COUNT,
    Math.ceil(endKey ? endKey.whiteUnitX + 1 : CTK551_WHITE_KEY_COUNT) + 1
  );
  // Guarantee at least 14 white keys (~2 octaves) so black key groups remain recognizable
  if (endUnit - startUnit < 14) {
    const deficit = 14 - (endUnit - startUnit);
    const leftPad = Math.floor(deficit / 2);
    const rightPad = deficit - leftPad;
    const adjStart = Math.max(0, startUnit - leftPad);
    const adjEnd = Math.min(CTK551_WHITE_KEY_COUNT, adjStart + 14 + Math.max(0, rightPad - (startUnit - adjStart)));
    return [Math.max(0, adjEnd - 14), adjEnd];
  }
  return [startUnit, endUnit];
}
