import { midiToNoteName } from '../utils/musicTheory';

export type StaffClef = 'treble' | 'bass';

export interface StaffNoteInfo {
  midi: number;
  clef: StaffClef;
  preferFlat?: boolean;
  /** Short staff position description, e.g. "Line 1", "Space 2", "Ledger line below" */
  positionLabel: string;
  /** Categorization for visual filter highlights */
  slotKind: 'line' | 'space' | 'ledger';
  /** 1-indexed line or space number when inside the 5-line staff */
  slotNumber?: number;
  /** Whether this is a key beginner landmark anchor note */
  isLandmark?: boolean;
  /** Mnemonic phrase & highlighted word index */
  mnemonicPhrase?: string;
  mnemonicWordIndex?: number;
  /** Plain-English Casio CTK-551 physical keyboard locator */
  keyboardHint: string;
  /** Recommended finger for beginner C-position or standard reach */
  beginnerTip: string;
}

export const TREBLE_PRIMER_NOTES: StaffNoteInfo[] = [
  {
    midi: 60,
    clef: 'treble',
    positionLabel: '1st ledger line below',
    slotKind: 'ledger',
    isLandmark: true,
    keyboardHint: 'Middle C — 3rd C from the left on your Casio CTK-551 (just left of the 2 black keys)',
    beginnerTip: 'Landmark anchor: Middle C sits on its own tiny line right between the Treble and Bass staves.',
  },
  {
    midi: 62,
    clef: 'treble',
    positionLabel: 'Space below Line 1',
    slotKind: 'ledger',
    keyboardHint: 'D4 — nestled right between the group of 2 black keys above Middle C',
    beginnerTip: 'D dangles directly underneath the bottom line (E4) of the Treble staff.',
  },
  {
    midi: 64,
    clef: 'treble',
    positionLabel: 'Line 1 (bottom)',
    slotKind: 'line',
    slotNumber: 1,
    mnemonicPhrase: 'Every Good Boy Does Fine',
    mnemonicWordIndex: 0,
    keyboardHint: 'E4 — 2 white keys right of Middle C',
    beginnerTip: 'Bottom line of Treble Clef: "Every" in Every Good Boy Does Fine.',
  },
  {
    midi: 65,
    clef: 'treble',
    positionLabel: 'Space 1 (bottom)',
    slotKind: 'space',
    slotNumber: 1,
    mnemonicPhrase: 'F A C E',
    mnemonicWordIndex: 0,
    keyboardHint: 'F4 — just left of the group of 3 black keys above Middle C',
    beginnerTip: 'First space spells the start of "FACE".',
  },
  {
    midi: 67,
    clef: 'treble',
    positionLabel: 'Line 2',
    slotKind: 'line',
    slotNumber: 2,
    isLandmark: true,
    mnemonicPhrase: 'Every Good Boy Does Fine',
    mnemonicWordIndex: 1,
    keyboardHint: 'G4 — 4 white keys right of Middle C (RH pinky in C-position)',
    beginnerTip: 'Landmark anchor: the Treble Clef swirl literally wraps right around Line 2 (G4).',
  },
  {
    midi: 69,
    clef: 'treble',
    positionLabel: 'Space 2',
    slotKind: 'space',
    slotNumber: 2,
    mnemonicPhrase: 'F A C E',
    mnemonicWordIndex: 1,
    keyboardHint: 'A4 — 5 white keys right of Middle C (concert 440 Hz tuning pitch)',
    beginnerTip: 'Second space is "A" in F-A-C-E.',
  },
  {
    midi: 71,
    clef: 'treble',
    positionLabel: 'Line 3 (middle)',
    slotKind: 'line',
    slotNumber: 3,
    mnemonicPhrase: 'Every Good Boy Does Fine',
    mnemonicWordIndex: 2,
    keyboardHint: 'B4 — just right of the 3 black keys, 1 key below C5',
    beginnerTip: 'Exact center line of the Treble staff: "Boy" in Every Good Boy Does Fine.',
  },
  {
    midi: 72,
    clef: 'treble',
    positionLabel: 'Space 3',
    slotKind: 'space',
    slotNumber: 3,
    isLandmark: true,
    mnemonicPhrase: 'F A C E',
    mnemonicWordIndex: 2,
    keyboardHint: 'C5 (Treble C) — 1 full octave right of Middle C (4th C from the left)',
    beginnerTip: 'Landmark anchor: Treble C lives in Space 3 ("C" in FACE) — a great reference for high melodies.',
  },
  {
    midi: 74,
    clef: 'treble',
    positionLabel: 'Line 4',
    slotKind: 'line',
    slotNumber: 4,
    mnemonicPhrase: 'Every Good Boy Does Fine',
    mnemonicWordIndex: 3,
    keyboardHint: 'D5 — between the 2 black keys one octave above Middle C',
    beginnerTip: 'Fourth line up: "Does" in Every Good Boy Does Fine.',
  },
  {
    midi: 76,
    clef: 'treble',
    positionLabel: 'Space 4 (top)',
    slotKind: 'space',
    slotNumber: 4,
    mnemonicPhrase: 'F A C E',
    mnemonicWordIndex: 3,
    keyboardHint: 'E5 — 2 white keys right of C5',
    beginnerTip: 'Top space finishes the word F-A-C-E.',
  },
  {
    midi: 77,
    clef: 'treble',
    positionLabel: 'Line 5 (top)',
    slotKind: 'line',
    slotNumber: 5,
    mnemonicPhrase: 'Every Good Boy Does Fine',
    mnemonicWordIndex: 4,
    keyboardHint: 'F5 — just left of the 3 black keys above C5',
    beginnerTip: 'Top line of the Treble staff: "Fine" in Every Good Boy Does Fine.',
  },
  {
    midi: 79,
    clef: 'treble',
    positionLabel: 'Space above Line 5',
    slotKind: 'ledger',
    keyboardHint: 'G5 — 1 white key right of F5',
    beginnerTip: 'Sits right on top of the 5th line like a hat.',
  },
];

export const BASS_PRIMER_NOTES: StaffNoteInfo[] = [
  {
    midi: 43,
    clef: 'bass',
    positionLabel: 'Line 1 (bottom)',
    slotKind: 'line',
    slotNumber: 1,
    mnemonicPhrase: 'Good Boys Do Fine Always',
    mnemonicWordIndex: 0,
    keyboardHint: 'G2 — deep bass note in the CTK-551 accompaniment zone (5 white keys right of lowest C2)',
    beginnerTip: 'Bottom line of the Bass Clef: "Good" in Good Boys Do Fine Always.',
  },
  {
    midi: 45,
    clef: 'bass',
    positionLabel: 'Space 1 (bottom)',
    slotKind: 'space',
    slotNumber: 1,
    mnemonicPhrase: 'All Cows Eat Grass',
    mnemonicWordIndex: 0,
    keyboardHint: 'A2 — 2 white keys below C3',
    beginnerTip: 'First space in the Bass staff: "All" in All Cows Eat Grass.',
  },
  {
    midi: 47,
    clef: 'bass',
    positionLabel: 'Line 2',
    slotKind: 'line',
    slotNumber: 2,
    mnemonicPhrase: 'Good Boys Do Fine Always',
    mnemonicWordIndex: 1,
    keyboardHint: 'B2 — 1 white key left of C3',
    beginnerTip: 'Second line up: "Boys" in Good Boys Do Fine Always.',
  },
  {
    midi: 48,
    clef: 'bass',
    positionLabel: 'Space 2',
    slotKind: 'space',
    slotNumber: 2,
    isLandmark: true,
    mnemonicPhrase: 'All Cows Eat Grass',
    mnemonicWordIndex: 1,
    keyboardHint: 'C3 (Bass C) — 2nd C from the left on your Casio CTK-551 (1 octave below Middle C)',
    beginnerTip: 'Landmark anchor: Bass C sits in Space 2 ("Cows") — mirror image of Treble C in Space 3.',
  },
  {
    midi: 50,
    clef: 'bass',
    positionLabel: 'Line 3 (middle)',
    slotKind: 'line',
    slotNumber: 3,
    mnemonicPhrase: 'Good Boys Do Fine Always',
    mnemonicWordIndex: 2,
    keyboardHint: 'D3 — between the 2 black keys one octave below Middle C',
    beginnerTip: 'Center line of the Bass staff: "Do" in Good Boys Do Fine Always.',
  },
  {
    midi: 52,
    clef: 'bass',
    positionLabel: 'Space 3',
    slotKind: 'space',
    slotNumber: 3,
    mnemonicPhrase: 'All Cows Eat Grass',
    mnemonicWordIndex: 2,
    keyboardHint: 'E3 — 2 white keys right of Bass C (C3)',
    beginnerTip: 'Third space: "Eat" in All Cows Eat Grass.',
  },
  {
    midi: 53,
    clef: 'bass',
    positionLabel: 'Line 4',
    slotKind: 'line',
    slotNumber: 4,
    isLandmark: true,
    mnemonicPhrase: 'Good Boys Do Fine Always',
    mnemonicWordIndex: 3,
    keyboardHint: 'F3 — 4 white keys left of Middle C',
    beginnerTip: 'Landmark anchor: the two dots of the Bass Clef (F-Clef) sit right above and below Line 4 (F3).',
  },
  {
    midi: 55,
    clef: 'bass',
    positionLabel: 'Space 4 (top)',
    slotKind: 'space',
    slotNumber: 4,
    mnemonicPhrase: 'All Cows Eat Grass',
    mnemonicWordIndex: 3,
    keyboardHint: 'G3 — 3 white keys left of Middle C (LH thumb in C3–G3 position)',
    beginnerTip: 'Top space of the Bass staff: "Grass" in All Cows Eat Grass.',
  },
  {
    midi: 57,
    clef: 'bass',
    positionLabel: 'Line 5 (top)',
    slotKind: 'line',
    slotNumber: 5,
    mnemonicPhrase: 'Good Boys Do Fine Always',
    mnemonicWordIndex: 4,
    keyboardHint: 'A3 — 2 white keys left of Middle C',
    beginnerTip: 'Top line of the Bass staff: "Always" in Good Boys Do Fine Always.',
  },
  {
    midi: 59,
    clef: 'bass',
    positionLabel: 'Space above Line 5',
    slotKind: 'ledger',
    keyboardHint: 'B3 — 1 white key directly left of Middle C',
    beginnerTip: 'Rests right on top of the Bass staff, one step below Middle C.',
  },
  {
    midi: 60,
    clef: 'bass',
    positionLabel: '1st ledger line above',
    slotKind: 'ledger',
    isLandmark: true,
    keyboardHint: 'Middle C — 3rd C from the left on your Casio CTK-551 (shared with Treble Clef)',
    beginnerTip: 'Landmark anchor: the exact same Middle C key as Treble Clef, written on one ledger line above the Bass staff.',
  },
];

export interface RhythmValueCard {
  id: 'whole' | 'dottedHalf' | 'half' | 'quarter' | 'eighth';
  name: string;
  beatsLabel: string;
  countExample: string;
  description: string;
  /** Playable onset beats within a 4-beat bar (0-indexed) and durations in beats */
  demoNotes: { beat: number; durationBeats: number; midi: number }[];
}

export const RHYTHM_VALUES: RhythmValueCard[] = [
  {
    id: 'whole',
    name: 'Whole Note',
    beatsLabel: '4 beats',
    countExample: '1 – 2 – 3 – 4',
    description: 'Hollow oval with no stem. Hold the key down smoothly for an entire 4/4 measure.',
    demoNotes: [{ beat: 0, durationBeats: 3.8, midi: 60 }],
  },
  {
    id: 'dottedHalf',
    name: 'Dotted Half Note',
    beatsLabel: '3 beats',
    countExample: '1 – 2 – 3 (rest 4)',
    description: 'Hollow notehead + stem + dot. The dot adds half the note’s value (2 + 1 = 3 beats)—very common in 3/4 waltzes.',
    demoNotes: [{ beat: 0, durationBeats: 2.85, midi: 64 }],
  },
  {
    id: 'half',
    name: 'Half Note',
    beatsLabel: '2 beats',
    countExample: '1 – 2,  3 – 4',
    description: 'Hollow notehead with a stem. Two half notes fill one 4/4 measure.',
    demoNotes: [
      { beat: 0, durationBeats: 1.85, midi: 60 },
      { beat: 2, durationBeats: 1.85, midi: 67 },
    ],
  },
  {
    id: 'quarter',
    name: 'Quarter Note',
    beatsLabel: '1 beat',
    countExample: '1,  2,  3,  4',
    description: 'Solid filled notehead with a stem. One note on every steady metronome click.',
    demoNotes: [
      { beat: 0, durationBeats: 0.85, midi: 60 },
      { beat: 1, durationBeats: 0.85, midi: 62 },
      { beat: 2, durationBeats: 0.85, midi: 64 },
      { beat: 3, durationBeats: 0.85, midi: 65 },
    ],
  },
  {
    id: 'eighth',
    name: 'Eighth Note (Paired)',
    beatsLabel: '½ beat each',
    countExample: '1 & 2 & 3 & 4 &',
    description: 'Solid noteheads connected by a beam (or single flag). Two eighth notes fit evenly inside a single beat.',
    demoNotes: [
      { beat: 0, durationBeats: 0.42, midi: 60 },
      { beat: 0.5, durationBeats: 0.42, midi: 62 },
      { beat: 1, durationBeats: 0.42, midi: 64 },
      { beat: 1.5, durationBeats: 0.42, midi: 65 },
      { beat: 2, durationBeats: 0.42, midi: 67 },
      { beat: 2.5, durationBeats: 0.42, midi: 65 },
      { beat: 3, durationBeats: 0.42, midi: 64 },
      { beat: 3.5, durationBeats: 0.42, midi: 62 },
    ],
  },
];

export interface MusicSymbolGuide {
  id: string;
  glyph: string;
  name: string;
  meaning: string;
  demoMidis: number[];
  demoLabel: string;
}

export const ESSENTIAL_SYMBOLS: MusicSymbolGuide[] = [
  {
    id: 'sharp',
    glyph: '♯',
    name: 'Sharp',
    meaning: 'Raises a note by 1 half-step (the very next key to the right, usually a black key). Example: F → F♯.',
    demoMidis: [65, 66],
    demoLabel: 'Hear F → F♯',
  },
  {
    id: 'flat',
    glyph: '♭',
    name: 'Flat',
    meaning: 'Lowers a note by 1 half-step (the very next key to the left, usually a black key). Example: B → B♭.',
    demoMidis: [71, 70],
    demoLabel: 'Hear B → B♭',
  },
  {
    id: 'natural',
    glyph: '♮',
    name: 'Natural',
    meaning: 'Cancels an earlier sharp or flat and returns the note to its regular white key for the rest of the measure.',
    demoMidis: [66, 65],
    demoLabel: 'Hear F♯ → F♮',
  },
];

export interface KeySignatureCard {
  id: 'C' | 'G' | 'F';
  name: string;
  accidentalSummary: string;
  rule: string;
  /** MIDI notes of the 5-note preview or full scale snippet */
  scaleMidis: number[];
  highlightedBlackMidi?: number;
  preferFlat?: boolean;
}

export const KEY_SIGNATURES_GUIDE: KeySignatureCard[] = [
  {
    id: 'C',
    name: 'C Major',
    accidentalSummary: 'No sharps or flats',
    rule: 'All white keys on your Casio CTK-551. Every beginner song in Stages 1–3 starts here.',
    scaleMidis: [60, 62, 64, 65, 67, 69, 71, 72],
  },
  {
    id: 'G',
    name: 'G Major',
    accidentalSummary: '1 Sharp (F♯)',
    rule: 'Whenever you see any F on the staff, play the black key F♯ instead (unless marked natural ♮).',
    scaleMidis: [67, 69, 71, 72, 74, 76, 78, 79],
    highlightedBlackMidi: 66,
  },
  {
    id: 'F',
    name: 'F Major',
    accidentalSummary: '1 Flat (B♭)',
    rule: 'Whenever you see any B on the staff, play the black key B♭ instead (just left of B).',
    scaleMidis: [65, 67, 69, 70, 72, 74, 76, 77],
    highlightedBlackMidi: 70,
    preferFlat: true,
  },
];

export type FlashcardDeckId = 'treble5' | 'trebleFull' | 'bass5' | 'bassFull' | 'grand';

export interface FlashcardDeckDef {
  id: FlashcardDeckId;
  label: string;
  shortLabel: string;
  rangeText: string;
  description: string;
  notes: { midi: number; clef: StaffClef; preferFlat?: boolean }[];
  accidentals: { midi: number; clef: StaffClef; preferFlat?: boolean }[];
}

export const FLASHCARD_DECKS: FlashcardDeckDef[] = [
  {
    id: 'treble5',
    label: 'Treble Starter (5 Notes)',
    shortLabel: 'Treble C4–G4',
    rangeText: 'C4 – G4',
    description: 'Right-hand C-position starter: Middle C, D, E, F, and G.',
    notes: [60, 62, 64, 65, 67].map((midi) => ({ midi, clef: 'treble' })),
    accidentals: [
      { midi: 61, clef: 'treble', preferFlat: false }, // C#4
      { midi: 63, clef: 'treble', preferFlat: true },  // Eb4
      { midi: 66, clef: 'treble', preferFlat: false }, // F#4
    ],
  },
  {
    id: 'trebleFull',
    label: 'Treble Full Staff',
    shortLabel: 'Treble Full',
    rangeText: 'C4 – G5',
    description: 'All Treble lines (E-G-B-D-F), spaces (F-A-C-E), and Middle C.',
    notes: TREBLE_PRIMER_NOTES.map((n) => ({ midi: n.midi, clef: 'treble' })),
    accidentals: [
      { midi: 66, clef: 'treble', preferFlat: false }, // F#4
      { midi: 70, clef: 'treble', preferFlat: true },  // Bb4
      { midi: 73, clef: 'treble', preferFlat: false }, // C#5
      { midi: 75, clef: 'treble', preferFlat: true },  // Eb5
      { midi: 78, clef: 'treble', preferFlat: false }, // F#5
    ],
  },
  {
    id: 'bass5',
    label: 'Bass Starter (5 Notes)',
    shortLabel: 'Bass C3–G3',
    rangeText: 'C3 – G3',
    description: 'Left-hand Bass C position: C3, D3, E3, F3, and G3.',
    notes: [48, 50, 52, 53, 55].map((midi) => ({ midi, clef: 'bass' })),
    accidentals: [
      { midi: 49, clef: 'bass', preferFlat: false }, // C#3
      { midi: 51, clef: 'bass', preferFlat: true },  // Eb3
      { midi: 54, clef: 'bass', preferFlat: false }, // F#3
    ],
  },
  {
    id: 'bassFull',
    label: 'Bass Full Staff',
    shortLabel: 'Bass Full',
    rangeText: 'G2 – C4',
    description: 'All Bass lines (G-B-D-F-A), spaces (A-C-E-G), and Middle C.',
    notes: BASS_PRIMER_NOTES.map((n) => ({ midi: n.midi, clef: 'bass' })),
    accidentals: [
      { midi: 46, clef: 'bass', preferFlat: true },  // Bb2
      { midi: 51, clef: 'bass', preferFlat: true },  // Eb3
      { midi: 54, clef: 'bass', preferFlat: false }, // F#3
      { midi: 58, clef: 'bass', preferFlat: true },  // Bb3
    ],
  },
  {
    id: 'grand',
    label: 'Grand Staff Mix',
    shortLabel: 'Grand Staff',
    rangeText: 'G2 – G5',
    description: 'Switches cleanly between Treble and Bass clefs to train real two-hand reading.',
    notes: [
      ...BASS_PRIMER_NOTES.map((n) => ({ midi: n.midi, clef: 'bass' as const })),
      ...TREBLE_PRIMER_NOTES.map((n) => ({ midi: n.midi, clef: 'treble' as const })),
    ],
    accidentals: [
      { midi: 54, clef: 'bass', preferFlat: false },
      { midi: 58, clef: 'bass', preferFlat: true },
      { midi: 66, clef: 'treble', preferFlat: false },
      { midi: 70, clef: 'treble', preferFlat: true },
    ],
  },
];

export function findPrimerNoteInfo(midi: number, clef: StaffClef): StaffNoteInfo | undefined {
  const list = clef === 'treble' ? TREBLE_PRIMER_NOTES : BASS_PRIMER_NOTES;
  const exact = list.find((n) => n.midi === midi);
  if (exact) return exact;
  // For black keys / accidentals, describe relative to the adjacent natural note
  return {
    midi,
    clef,
    positionLabel: 'Black key accidental',
    slotKind: 'ledger',
    keyboardHint: `${midiToNoteName(midi)} — black key between its two neighboring white keys`,
    beginnerTip: 'Sharp (♯) moves 1 key right; Flat (♭) moves 1 key left.',
  };
}
