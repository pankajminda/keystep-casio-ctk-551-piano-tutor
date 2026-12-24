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
  /** True for notes beyond standard 1st-ledger primer range (A5–C6, F2–C2) */
  isExtendedLedger?: boolean;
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
  {
    midi: 81,
    clef: 'treble',
    positionLabel: '1st ledger line above',
    slotKind: 'ledger',
    isExtendedLedger: true,
    isLandmark: true,
    keyboardHint: 'A5 — 2 white keys above F5 (high treble register)',
    beginnerTip: 'High Ledger Landmark: 1st ledger line above Treble is A5 (mirror of Middle C below!).',
  },
  {
    midi: 83,
    clef: 'treble',
    positionLabel: 'Space above 1st ledger line',
    slotKind: 'ledger',
    isExtendedLedger: true,
    keyboardHint: 'B5 — 1 white key directly left of High C (C6)',
    beginnerTip: 'Rests cleanly on top of the 1st high ledger line (A5).',
  },
  {
    midi: 84,
    clef: 'treble',
    positionLabel: '2nd ledger line above',
    slotKind: 'ledger',
    isExtendedLedger: true,
    isLandmark: true,
    keyboardHint: 'C6 (High C) — 2 full octaves above Middle C (5th C from the left)',
    beginnerTip: 'Landmark anchor: 2 ledger lines ABOVE Treble is High C (C6) — exact mirror of Low C (C2) below Bass!',
  },
];

export const BASS_PRIMER_NOTES: StaffNoteInfo[] = [
  {
    midi: 36,
    clef: 'bass',
    positionLabel: '2nd ledger line below',
    slotKind: 'ledger',
    isExtendedLedger: true,
    isLandmark: true,
    keyboardHint: 'C2 (Low C) — the very lowest leftmost white key on your 61-key Casio CTK-551',
    beginnerTip: 'Landmark anchor: 2 ledger lines BELOW Bass is Low C (C2) — exact mirror of High C (C6) above Treble!',
  },
  {
    midi: 38,
    clef: 'bass',
    positionLabel: 'Space below 1st ledger line',
    slotKind: 'ledger',
    isExtendedLedger: true,
    keyboardHint: 'D2 — 1 white key right of the lowest key C2',
    beginnerTip: 'Hangs directly below the 1st bass ledger line (E2).',
  },
  {
    midi: 40,
    clef: 'bass',
    positionLabel: '1st ledger line below',
    slotKind: 'ledger',
    isExtendedLedger: true,
    isLandmark: true,
    keyboardHint: 'E2 — 2 white keys right of lowest C2 (rich deep left-hand bass)',
    beginnerTip: 'Low Ledger Landmark: 1st ledger line below Bass is E2 (same letter as Line 1 of Treble!).',
  },
  {
    midi: 41,
    clef: 'bass',
    positionLabel: 'Space below Line 1',
    slotKind: 'ledger',
    isExtendedLedger: true,
    keyboardHint: 'F2 — 1 white key directly below G2',
    beginnerTip: 'Hangs right underneath the bottom line (G2) of the Bass staff.',
  },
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
  id: 'whole' | 'dottedHalf' | 'half' | 'quarter' | 'eighth' | 'sixteenth' | 'triplet';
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
    name: 'Whole Note (Semibreve)',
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
    description: 'Hollow notehead + stem + dot. A dot ALWAYS adds half of the note’s value (2 + 1 = 3 beats)—very common in 3/4 waltzes.',
    demoNotes: [{ beat: 0, durationBeats: 2.85, midi: 64 }],
  },
  {
    id: 'half',
    name: 'Half Note (Minim)',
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
    name: 'Quarter Note (Crotchet)',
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
    name: 'Eighth Notes (Quavers)',
    beatsLabel: '½ beat each',
    countExample: '1 & 2 & 3 & 4 &',
    description: 'Solid noteheads connected by a single beam (or single flag). Two eighth notes fit evenly inside one beat.',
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
  {
    id: 'triplet',
    name: 'Eighth-Note Triplet',
    beatsLabel: '⅓ beat each (3 per beat)',
    countExample: '1-trip-let, 2-trip-let',
    description: 'Three eighth notes grouped with a "3" bracket. Fit 3 perfectly even notes into the space of 1 beat—gives jazz, blues, and classical ballads their flowing swing.',
    demoNotes: [
      { beat: 0, durationBeats: 0.28, midi: 60 },
      { beat: 1 / 3, durationBeats: 0.28, midi: 64 },
      { beat: 2 / 3, durationBeats: 0.28, midi: 67 },
      { beat: 1, durationBeats: 0.28, midi: 72 },
      { beat: 1 + 1 / 3, durationBeats: 0.28, midi: 67 },
      { beat: 1 + 2 / 3, durationBeats: 0.28, midi: 64 },
      { beat: 2, durationBeats: 0.85, midi: 60 },
      { beat: 3, durationBeats: 0.85, midi: 67 },
    ],
  },
  {
    id: 'sixteenth',
    name: 'Sixteenth Notes (Semiquavers)',
    beatsLabel: '¼ beat each (4 per beat)',
    countExample: '1 e & a,  2 e & a',
    description: 'Connected by a DOUBLE beam (or two flags). Four crisp notes fit inside a single beat—used in fast runs, classical flourishes, and pop grooves.',
    demoNotes: [
      { beat: 0, durationBeats: 0.2, midi: 60 },
      { beat: 0.25, durationBeats: 0.2, midi: 62 },
      { beat: 0.5, durationBeats: 0.2, midi: 64 },
      { beat: 0.75, durationBeats: 0.2, midi: 65 },
      { beat: 1, durationBeats: 0.2, midi: 67 },
      { beat: 1.25, durationBeats: 0.2, midi: 65 },
      { beat: 1.5, durationBeats: 0.2, midi: 64 },
      { beat: 1.75, durationBeats: 0.2, midi: 62 },
      { beat: 2, durationBeats: 1.8, midi: 60 },
    ],
  },
];

export interface RestValueCard {
  id: 'wholeRest' | 'halfRest' | 'quarterRest' | 'eighthRest' | 'sixteenthRest';
  name: string;
  beatsLabel: string;
  memoryTrick: string;
  description: string;
  /** Demo notes showing how the rest creates crisp silence inside a 4-beat bar */
  demoNotes: { beat: number; durationBeats: number; midi: number }[];
  silentBeatHint: string;
}

export const REST_VALUES: RestValueCard[] = [
  {
    id: 'wholeRest',
    name: 'Whole Rest',
    beatsLabel: '4 beats (or full measure)',
    memoryTrick: 'Hangs DOWN from Line 4 — like a heavy "hole" in the ground (Whole = Hole!).',
    description: 'Lift your fingers cleanly for an entire measure of silence.',
    demoNotes: [],
    silentBeatHint: 'Silent on Beats 1–2–3–4 (listen to 4 bare clicks)',
  },
  {
    id: 'halfRest',
    name: 'Half Rest',
    beatsLabel: '2 beats',
    memoryTrick: 'Sits UP on Line 3 — looks like a tiny top "Hat" (Hat = Half!).',
    description: 'Two full beats of measured silence. Very common in left-hand accompaniment.',
    demoNotes: [
      { beat: 0, durationBeats: 0.85, midi: 60 },
      { beat: 1, durationBeats: 0.85, midi: 64 },
    ],
    silentBeatHint: 'Play Beats 1–2, then lift silently for Beats 3–4',
  },
  {
    id: 'quarterRest',
    name: 'Quarter Rest',
    beatsLabel: '1 beat',
    memoryTrick: 'Squiggly lightning bolt — say "shh!" for one full metronome click.',
    description: 'Lifts the sound cleanly for 1 beat—essential for rhythmic phrasing and breathing.',
    demoNotes: [
      { beat: 0, durationBeats: 0.8, midi: 60 },
      { beat: 2, durationBeats: 0.8, midi: 67 },
    ],
    silentBeatHint: 'Play 1, SHH on 2, play 3, SHH on 4',
  },
  {
    id: 'eighthRest',
    name: 'Eighth Rest',
    beatsLabel: '½ beat',
    memoryTrick: 'Slanted stem with 1 flag (matches an eighth note’s 1 flag).',
    description: 'Creates upbeat syncopation—skip the downbeat and enter crisp on the "&"!',
    demoNotes: [
      { beat: 0.5, durationBeats: 0.42, midi: 64 },
      { beat: 1.5, durationBeats: 0.42, midi: 67 },
      { beat: 2.5, durationBeats: 0.42, midi: 64 },
      { beat: 3.5, durationBeats: 0.42, midi: 60 },
    ],
    silentBeatHint: 'Rest on each click, strike on every "&" upbeat!',
  },
  {
    id: 'sixteenthRest',
    name: 'Sixteenth Rest',
    beatsLabel: '¼ beat',
    memoryTrick: 'Slanted stem with 2 flags (matches a sixteenth note’s 2 flags).',
    description: 'Tiny crisp breath of ¼ beat—used in funk, classical staccato, and Bach inventions.',
    demoNotes: [
      { beat: 0.25, durationBeats: 0.22, midi: 67 },
      { beat: 0.5, durationBeats: 0.4, midi: 64 },
      { beat: 1.25, durationBeats: 0.22, midi: 67 },
      { beat: 1.5, durationBeats: 0.4, midi: 60 },
    ],
    silentBeatHint: 'Micro-pause on Beat 1 & 2, snap in on "e &"',
  },
];

export interface TieSlurGuideItem {
  id: 'tie' | 'slur' | 'dot' | 'fermata';
  name: string;
  symbolText: string;
  rule: string;
  commonMistake: string;
  demoNotes: { beat: number; durationBeats: number; midi: number }[];
  demoLabel: string;
}

export const TIES_SLURS_GUIDE: TieSlurGuideItem[] = [
  {
    id: 'tie',
    name: 'Tie (Add Duration)',
    symbolText: '♩ ‿ ♩ (same pitch)',
    rule: 'Connects TWO identical notes on the same line/space. Strike the first note ONCE and hold through both durations—even across a barline!',
    commonMistake: 'Beginners accidentally re-strike the second tied note. Keep your finger glued down!',
    demoNotes: [
      { beat: 0, durationBeats: 1.9, midi: 64 }, // E4 half tied to quarter = 3 beats!
      { beat: 2, durationBeats: 0.9, midi: 62 },
      { beat: 3, durationBeats: 0.9, midi: 60 },
    ],
    demoLabel: 'Hear Tied Hold (E held 2+ beats)',
  },
  {
    id: 'slur',
    name: 'Slur (Smooth Legato)',
    symbolText: '♩ ⌒ ♩ (different pitches)',
    rule: 'Curved arc over DIFFERENT pitches. Play every note inside the arc seamlessly connected (legato)—only lift your wrist slightly at the very end of the slur.',
    commonMistake: 'Looks just like a tie, so always check: Same pitch = Tie (hold); Different pitches = Slur (smooth connection).',
    demoNotes: [
      { beat: 0, durationBeats: 0.98, midi: 60 },
      { beat: 1, durationBeats: 0.98, midi: 62 },
      { beat: 2, durationBeats: 0.98, midi: 64 },
      { beat: 3, durationBeats: 0.85, midi: 67 },
    ],
    demoLabel: 'Hear Smooth Slurred Phrase',
  },
  {
    id: 'dot',
    name: 'Augmentation Dot',
    symbolText: '♩· (side dot)',
    rule: 'A dot to the RIGHT of a notehead adds +50% of its value (dotted quarter = 1½ beats). Note: a dot ABOVE/BELOW a notehead is Staccato, not length!',
    commonMistake: 'Confusing side dot (longer!) with top/bottom dot (short & bouncy staccato!).',
    demoNotes: [
      { beat: 0, durationBeats: 1.42, midi: 60 },
      { beat: 1.5, durationBeats: 0.45, midi: 64 },
      { beat: 2, durationBeats: 1.42, midi: 67 },
      { beat: 3.5, durationBeats: 0.45, midi: 64 },
    ],
    demoLabel: 'Hear Dotted Quarter + Eighth',
  },
  {
    id: 'fermata',
    name: 'Fermata (Bird’s Eye)',
    symbolText: '𝄐',
    rule: 'Pause time! Hold the note or rest longer than written (usually ~1.5×–2×) for dramatic musical expression before resuming.',
    commonMistake: 'Cutting off too quickly—let the resonance bloom before moving on.',
    demoNotes: [
      { beat: 0, durationBeats: 0.75, midi: 60 },
      { beat: 0.8, durationBeats: 0.75, midi: 64 },
      { beat: 1.6, durationBeats: 2.3, midi: 67 },
    ],
    demoLabel: 'Hear Expressive Fermata Hold',
  },
];

export interface DynamicArticulationItem {
  id: string;
  symbol: string;
  italianName: string;
  meaning: string;
  category: 'dynamic' | 'articulation' | 'pedal';
  /** Demo playback notes with velocity (0..1) and duration ratio */
  demo: { midi: number; durationSec: number; velocity: number; delayMs: number }[];
}

export const DYNAMICS_ARTICULATION_GUIDE: DynamicArticulationItem[] = [
  {
    id: 'pp-p',
    symbol: 'pp / p',
    italianName: 'Pianissimo / Piano',
    meaning: 'Very soft / Soft. Drop finger weight gently with controlled key speed.',
    category: 'dynamic',
    demo: [
      { midi: 60, durationSec: 0.55, velocity: 0.25, delayMs: 0 },
      { midi: 64, durationSec: 0.55, velocity: 0.32, delayMs: 360 },
      { midi: 67, durationSec: 0.7, velocity: 0.35, delayMs: 720 },
    ],
  },
  {
    id: 'mf-f',
    symbol: 'mf / f',
    italianName: 'Mezzo Forte / Forte',
    meaning: 'Medium loud / Loud. Firm arm weight into the keybed without harsh banging.',
    category: 'dynamic',
    demo: [
      { midi: 60, durationSec: 0.5, velocity: 0.68, delayMs: 0 },
      { midi: 64, durationSec: 0.5, velocity: 0.82, delayMs: 340 },
      { midi: 67, durationSec: 0.65, velocity: 0.94, delayMs: 680 },
    ],
  },
  {
    id: 'cresc',
    symbol: 'cresc.  <',
    italianName: 'Crescendo (Hairpin)',
    meaning: 'Gradually grow louder from soft to strong across the phrase.',
    category: 'dynamic',
    demo: [
      { midi: 60, durationSec: 0.38, velocity: 0.25, delayMs: 0 },
      { midi: 62, durationSec: 0.38, velocity: 0.42, delayMs: 280 },
      { midi: 64, durationSec: 0.38, velocity: 0.62, delayMs: 560 },
      { midi: 65, durationSec: 0.38, velocity: 0.78, delayMs: 840 },
      { midi: 67, durationSec: 0.7, velocity: 0.95, delayMs: 1120 },
    ],
  },
  {
    id: 'dim',
    symbol: 'dim.  >',
    italianName: 'Diminuendo / Decrescendo',
    meaning: 'Gradually fade softer like a gentle musical sunset.',
    category: 'dynamic',
    demo: [
      { midi: 67, durationSec: 0.38, velocity: 0.92, delayMs: 0 },
      { midi: 65, durationSec: 0.38, velocity: 0.72, delayMs: 280 },
      { midi: 64, durationSec: 0.38, velocity: 0.52, delayMs: 560 },
      { midi: 62, durationSec: 0.38, velocity: 0.36, delayMs: 840 },
      { midi: 60, durationSec: 0.7, velocity: 0.22, delayMs: 1120 },
    ],
  },
  {
    id: 'staccato',
    symbol: '♩̇  (dot)',
    italianName: 'Staccato',
    meaning: 'Dot ABOVE or BELOW notehead: play short, crisp, and detached—bounce off the key immediately.',
    category: 'articulation',
    demo: [
      { midi: 60, durationSec: 0.11, velocity: 0.75, delayMs: 0 },
      { midi: 64, durationSec: 0.11, velocity: 0.75, delayMs: 320 },
      { midi: 67, durationSec: 0.11, velocity: 0.75, delayMs: 640 },
      { midi: 72, durationSec: 0.14, velocity: 0.82, delayMs: 960 },
    ],
  },
  {
    id: 'accent',
    symbol: '>',
    italianName: 'Accent (Marcato)',
    meaning: 'Give this single note an immediate punchier emphasis compared to its neighbors.',
    category: 'articulation',
    demo: [
      { midi: 64, durationSec: 0.35, velocity: 0.45, delayMs: 0 },
      { midi: 64, durationSec: 0.35, velocity: 0.45, delayMs: 300 },
      { midi: 67, durationSec: 0.5, velocity: 0.98, delayMs: 600 },
      { midi: 64, durationSec: 0.35, velocity: 0.45, delayMs: 960 },
    ],
  },
  {
    id: 'tenuto',
    symbol: '—',
    italianName: 'Tenuto',
    meaning: 'Flat bar above/below notehead: hold the note for its FULL 100% value with warm, slightly leaning weight.',
    category: 'articulation',
    demo: [
      { midi: 64, durationSec: 0.62, velocity: 0.76, delayMs: 0 },
      { midi: 62, durationSec: 0.62, velocity: 0.72, delayMs: 640 },
      { midi: 60, durationSec: 0.85, velocity: 0.7, delayMs: 1280 },
    ],
  },
  {
    id: 'pedal',
    symbol: 'Ped. ─── ✳',
    italianName: 'Sustain Pedal & Release',
    meaning: 'Depress right sustain pedal at "Ped." and lift cleanly at "✳" (or on every chord change) so harmonies stay lush, never muddy.',
    category: 'pedal',
    demo: [
      { midi: 48, durationSec: 1.8, velocity: 0.65, delayMs: 0 },
      { midi: 55, durationSec: 1.6, velocity: 0.55, delayMs: 220 },
      { midi: 64, durationSec: 1.4, velocity: 0.68, delayMs: 440 },
      { midi: 67, durationSec: 1.2, velocity: 0.72, delayMs: 660 },
    ],
  },
];

export interface ScoreRoadmapItem {
  id: 'repeat' | 'voltas' | 'dcFine' | 'dsCoda' | 'ottava';
  symbol: string;
  name: string;
  plainRule: string;
  /** Bar sequence executed in order for animated visual walkthrough */
  bars: { label: string; marker?: string; midi: number }[];
  playOrder: number[];
}

export const SCORE_ROADMAPS_GUIDE: ScoreRoadmapItem[] = [
  {
    id: 'repeat',
    symbol: '𝄆  …  𝄇',
    name: 'Repeat Signs',
    plainRule: 'When you hit the double bar with two dots (𝄇), jump straight back to 𝄆 (or the very beginning) and play the section once more.',
    bars: [
      { label: 'Bar 1', marker: '𝄆', midi: 60 },
      { label: 'Bar 2', midi: 64 },
      { label: 'Bar 3', marker: '𝄇', midi: 67 },
      { label: 'Bar 4', midi: 72 },
    ],
    playOrder: [0, 1, 2, 0, 1, 2, 3],
  },
  {
    id: 'voltas',
    symbol: '┌1. ── 𝄇  ┌2. ──',
    name: '1st & 2nd Endings (Voltas)',
    plainRule: 'First time through: play Bar 1 → Bar 2 → Ending 1, then repeat back. Second time: SKIP Ending 1 completely and jump straight into Ending 2!',
    bars: [
      { label: 'Bar 1', marker: '𝄆', midi: 60 },
      { label: 'Bar 2', midi: 62 },
      { label: '1st End', marker: '1. 𝄇', midi: 67 },
      { label: '2nd End', marker: '2.', midi: 72 },
    ],
    playOrder: [0, 1, 2, 0, 1, 3],
  },
  {
    id: 'dcFine',
    symbol: 'D.C. al Fine',
    name: 'Da Capo al Fine (From the Top to End)',
    plainRule: 'Da Capo means "from the head" (Bar 1). Jump all the way back to the start and stop when you reach the word "Fine"!',
    bars: [
      { label: 'Bar 1', marker: 'Start', midi: 60 },
      { label: 'Bar 2', marker: 'Fine', midi: 64 },
      { label: 'Bar 3', midi: 67 },
      { label: 'Bar 4', marker: 'D.C.', midi: 65 },
    ],
    playOrder: [0, 1, 2, 3, 0, 1],
  },
  {
    id: 'dsCoda',
    symbol: 'D.S. al Coda  𝄋 → ⊕',
    name: 'Dal Segno al Coda (From the Sign to Tail)',
    plainRule: 'Jump back to the Sign (𝄋), play until "To Coda ⊕", then leap directly to the final Coda (⊕) ending section.',
    bars: [
      { label: 'Intro', midi: 60 },
      { label: 'Verse', marker: '𝄋', midi: 64 },
      { label: 'Bridge', marker: 'To ⊕', midi: 67 },
      { label: 'Turn', marker: 'D.S.', midi: 65 },
      { label: 'Coda', marker: '⊕', midi: 72 },
    ],
    playOrder: [0, 1, 2, 3, 1, 2, 4],
  },
  {
    id: 'ottava',
    symbol: '8va ────┐',
    name: '8va / 8vb (Octave Shift)',
    plainRule: '8va ABOVE the staff means play 1 full octave HIGHER than written (saves counting 5 ledger lines!). 8vb BELOW the bass means 1 octave LOWER.',
    bars: [
      { label: 'Written C5', midi: 72 },
      { label: '8va → C6', marker: '8va', midi: 84 },
      { label: '8va → E6', marker: '8va', midi: 88 },
      { label: 'loco → C5', marker: 'loco', midi: 72 },
    ],
    playOrder: [0, 1, 2, 3],
  },
];

export interface TimeSignatureGuideItem {
  meter: '4/4' | '3/4' | '2/4' | '6/8';
  title: string;
  feelBadge: string;
  desc: string;
  beatsPerBar: number;
  accentBeats: number[]; // 1-indexed strong/secondary accents
  patternMidis: number[];
  beatMs: number;
}

export const TIME_SIGNATURES_GUIDE: TimeSignatureGuideItem[] = [
  {
    meter: '4/4',
    title: 'Common Time',
    feelBadge: 'Simple Quadruple · 4 quarters',
    desc: 'Count 1 – 2 – 3 – 4 (strong beat on 1, medium on 3). Used in ~80% of pop, rock, classical, and Bollywood songs.',
    beatsPerBar: 4,
    accentBeats: [1, 3],
    patternMidis: [60, 64, 67, 64],
    beatMs: 540,
  },
  {
    meter: '3/4',
    title: 'Waltz Time',
    feelBadge: 'Simple Triple · 3 quarters',
    desc: 'Count ONE – two – three. Swinging dance pulse used in Happy Birthday, Bach Minuet in G, and classic waltzes.',
    beatsPerBar: 3,
    accentBeats: [1],
    patternMidis: [60, 64, 67],
    beatMs: 520,
  },
  {
    meter: '2/4',
    title: 'March & Polka Time',
    feelBadge: 'Simple Duple · 2 quarters',
    desc: 'Count ONE – two, ONE – two (Left–Right!). Crisp, energetic feel used in marches, folk dances, and upbeat melodies.',
    beatsPerBar: 2,
    accentBeats: [1],
    patternMidis: [60, 67],
    beatMs: 500,
  },
  {
    meter: '6/8',
    title: 'Compound Rolling Meter',
    feelBadge: 'Compound Duple · 2 big dotted-quarter pulses',
    desc: 'Count ONE-2-3, FOUR-5-6! Feel it as TWO gentle triplets per bar (like "Row, Row, Row Your Boat" or Chopin barcarolles).',
    beatsPerBar: 6,
    accentBeats: [1, 4],
    patternMidis: [60, 64, 67, 72, 67, 64],
    beatMs: 285,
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
    meaning: 'Raises a note by 1 half-step (the very next key to the right, usually a black key). Lasts for the rest of the measure.',
    demoMidis: [65, 66],
    demoLabel: 'Hear F → F♯',
  },
  {
    id: 'flat',
    glyph: '♭',
    name: 'Flat',
    meaning: 'Lowers a note by 1 half-step (the very next key to the left, usually a black key). Lasts until the next barline.',
    demoMidis: [71, 70],
    demoLabel: 'Hear B → B♭',
  },
  {
    id: 'natural',
    glyph: '♮',
    name: 'Natural',
    meaning: 'Cancels a sharp or flat (even from the key signature!) and returns the note to its white key for the rest of the bar.',
    demoMidis: [66, 65],
    demoLabel: 'Hear F♯ → F♮',
  },
];

export interface KeySignatureCard {
  id: string;
  name: string;
  relativeMinor: string;
  kind: 'natural' | 'sharp' | 'flat';
  count: number;
  accidentalSummary: string;
  accidentalsList: string[];
  instantTrick: string;
  rule: string;
  /** Treble diatonic steps (C0=0; F5=38, C5=35, G5=39, D5=36, A4=33, E5=37, B4=34) for SVG engraving */
  trebleSteps: number[];
  scaleMidis: number[];
  preferFlat?: boolean;
}

export const SHARP_ORDER_MNEMONIC = {
  letters: ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯', 'B♯'],
  phrase: 'Father Charles Goes Down And Ends Battle',
  shortcut: 'Find the LAST sharp on the right and go UP 1 half-step → instant Major key name!',
};

export const FLAT_ORDER_MNEMONIC = {
  letters: ['B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭', 'F♭'],
  phrase: 'Battle Ends And Down Goes Charles’ Father',
  shortcut: 'Look at the SECOND-TO-LAST flat → that exact flat IS the Major key name! (Just memorize 1 flat = F Major.)',
};

export const KEY_SIGNATURES_GUIDE: KeySignatureCard[] = [
  {
    id: 'C',
    name: 'C Major',
    relativeMinor: 'A Minor',
    kind: 'natural',
    count: 0,
    accidentalSummary: '0 sharps / flats',
    accidentalsList: [],
    instantTrick: 'Clean staff = C Major (or A Minor).',
    rule: 'All white keys on your keyboard. Every beginner song starts here.',
    trebleSteps: [],
    scaleMidis: [60, 62, 64, 65, 67, 69, 71, 72],
  },
  {
    id: 'G',
    name: 'G Major',
    relativeMinor: 'E Minor',
    kind: 'sharp',
    count: 1,
    accidentalSummary: '1♯ (F♯)',
    accidentalsList: ['F♯'],
    instantTrick: 'Last sharp is F♯ → up 1 half-step = G Major.',
    rule: 'Play every F as F♯ automatically unless marked ♮.',
    trebleSteps: [38],
    scaleMidis: [67, 69, 71, 72, 74, 76, 78, 79],
  },
  {
    id: 'D',
    name: 'D Major',
    relativeMinor: 'B Minor',
    kind: 'sharp',
    count: 2,
    accidentalSummary: '2♯ (F♯, C♯)',
    accidentalsList: ['F♯', 'C♯'],
    instantTrick: 'Last sharp is C♯ → up 1 half-step = D Major.',
    rule: 'Bright, joyful key—play every F as F♯ and every C as C♯.',
    trebleSteps: [38, 35],
    scaleMidis: [62, 64, 66, 67, 69, 71, 73, 74],
  },
  {
    id: 'A',
    name: 'A Major',
    relativeMinor: 'F♯ Minor',
    kind: 'sharp',
    count: 3,
    accidentalSummary: '3♯ (F♯, C♯, G♯)',
    accidentalsList: ['F♯', 'C♯', 'G♯'],
    instantTrick: 'Last sharp is G♯ → up 1 half-step = A Major.',
    rule: 'Play F♯, C♯, and G♯ throughout the entire piece.',
    trebleSteps: [38, 35, 39],
    scaleMidis: [57, 59, 61, 62, 64, 66, 68, 69],
  },
  {
    id: 'E',
    name: 'E Major',
    relativeMinor: 'C♯ Minor',
    kind: 'sharp',
    count: 4,
    accidentalSummary: '4♯ (F♯, C♯, G♯, D♯)',
    accidentalsList: ['F♯', 'C♯', 'G♯', 'D♯'],
    instantTrick: 'Last sharp is D♯ → up 1 half-step = E Major.',
    rule: 'Brilliant orchestral key—4 black keys (F♯, C♯, G♯, D♯).',
    trebleSteps: [38, 35, 39, 36],
    scaleMidis: [64, 66, 68, 69, 71, 73, 75, 76],
  },
  {
    id: 'B',
    name: 'B Major',
    relativeMinor: 'G♯ Minor',
    kind: 'sharp',
    count: 5,
    accidentalSummary: '5♯ (F♯, C♯, G♯, D♯, A♯)',
    accidentalsList: ['F♯', 'C♯', 'G♯', 'D♯', 'A♯'],
    instantTrick: 'Last sharp is A♯ → up 1 half-step = B Major.',
    rule: 'Uses ALL 5 black keys! Surprisingly natural under the fingers (Chopin’s favorite hand shape).',
    trebleSteps: [38, 35, 39, 36, 33],
    scaleMidis: [59, 61, 63, 64, 66, 68, 70, 71],
  },
  {
    id: 'F',
    name: 'F Major',
    relativeMinor: 'D Minor',
    kind: 'flat',
    count: 1,
    accidentalSummary: '1♭ (B♭)',
    accidentalsList: ['B♭'],
    instantTrick: 'Only 1 flat → memorize F Major (Flat = F!).',
    rule: 'Play every B as B♭ automatically throughout the piece.',
    trebleSteps: [34],
    scaleMidis: [65, 67, 69, 70, 72, 74, 76, 77],
    preferFlat: true,
  },
  {
    id: 'Bb',
    name: 'B♭ Major',
    relativeMinor: 'G Minor',
    kind: 'flat',
    count: 2,
    accidentalSummary: '2♭ (B♭, E♭)',
    accidentalsList: ['B♭', 'E♭'],
    instantTrick: 'Second-to-last flat is B♭ → B♭ Major!',
    rule: 'Warm jazz & band standard key—play every B as B♭ and E as E♭.',
    trebleSteps: [34, 37],
    scaleMidis: [58, 60, 62, 63, 65, 67, 69, 70],
    preferFlat: true,
  },
  {
    id: 'Eb',
    name: 'E♭ Major',
    relativeMinor: 'C Minor',
    kind: 'flat',
    count: 3,
    accidentalSummary: '3♭ (B♭, E♭, A♭)',
    accidentalsList: ['B♭', 'E♭', 'A♭'],
    instantTrick: 'Second-to-last flat is E♭ → E♭ Major!',
    rule: 'Rich ballad & classical key—play B♭, E♭, and A♭.',
    trebleSteps: [34, 37, 33],
    scaleMidis: [63, 65, 67, 68, 70, 72, 74, 75],
    preferFlat: true,
  },
  {
    id: 'Ab',
    name: 'A♭ Major',
    relativeMinor: 'F Minor',
    kind: 'flat',
    count: 4,
    accidentalSummary: '4♭ (B♭, E♭, A♭, D♭)',
    accidentalsList: ['B♭', 'E♭', 'A♭', 'D♭'],
    instantTrick: 'Second-to-last flat is A♭ → A♭ Major!',
    rule: 'Lush romantic key (Chopin Nocturnes)—play B♭, E♭, A♭, and D♭.',
    trebleSteps: [34, 37, 33, 36],
    scaleMidis: [56, 58, 60, 61, 63, 65, 67, 68],
    preferFlat: true,
  },
  {
    id: 'Db',
    name: 'D♭ Major',
    relativeMinor: 'B♭ Minor',
    kind: 'flat',
    count: 5,
    accidentalSummary: '5♭ (B♭, E♭, A♭, D♭, G♭)',
    accidentalsList: ['B♭', 'E♭', 'A♭', 'D♭', 'G♭'],
    instantTrick: 'Second-to-last flat is D♭ → D♭ Major!',
    rule: 'Uses all 5 black keys (Debussy Clair de Lune!)—white keys are only C and F.',
    trebleSteps: [34, 37, 33, 36, 32],
    scaleMidis: [61, 63, 65, 66, 68, 70, 72, 73],
    preferFlat: true,
  },
];

// =========================================================================
// PROGRESSIVE 12-LESSON WESTERN SIGHT-READING COURSE (Zero-to-Fluent)
// =========================================================================

export interface WesternCourseStaffNote {
  midi: number;
  clef: StaffClef;
  preferFlat?: boolean;
  /** Optional simultaneous chord stack */
  chordMidis?: number[];
  durationBeats?: number;
  label?: string;
}

export interface WesternReadingLesson {
  id: string;
  number: number;
  tier: 'Foundation' | 'Pattern Reading' | 'Fluency & Scores';
  title: string;
  subtitle: string;
  coreInsight: string;
  proRule: string;
  /** Visual + audible example displayed on the interactive lesson staff */
  exampleNotes: WesternCourseStaffNote[];
  /** Live playable checkpoint the student plays on MIDI / Mic / On-screen keyboard */
  checkpointPrompt: string;
  /** Sequence of target MIDI note sets (1 note for melodic step, multiple for chord) */
  checkpointSequence: { midis: number[]; clef: StaffClef; preferFlat?: boolean; hint: string }[];
}

export const WESTERN_READING_COURSE: WesternReadingLesson[] = [
  {
    id: 'wr-01-landmarks',
    number: 1,
    tier: 'Foundation',
    title: 'The 5 Landmark Anchors',
    subtitle: 'Instant GPS on the Grand Staff without counting lines',
    coreInsight:
      'Fluent sight-readers NEVER recite "Every Good Boy Does Fine" for every note. They memorize 5 instant visual anchors—Bass C (C3), Bass F (F3), Middle C (C4), Treble G (G4), and Treble C (C5)—because every other note is just 1 or 2 steps away from a landmark!',
    proRule: 'Symmetry Secret: Bass C (Space 2) mirrors Treble C (Space 3). Bass F (Line 4) mirrors Treble G (Line 2). Middle C bridges them in the middle.',
    exampleNotes: [
      { midi: 48, clef: 'bass', label: 'Bass C3' },
      { midi: 53, clef: 'bass', label: 'Bass F3' },
      { midi: 60, clef: 'treble', label: 'Mid C4' },
      { midi: 67, clef: 'treble', label: 'Treb G4' },
      { midi: 72, clef: 'treble', label: 'Treb C5' },
    ],
    checkpointPrompt: 'Play the 5 Landmark Anchors from lowest to highest: C3 → F3 → C4 → G4 → C5.',
    checkpointSequence: [
      { midis: [48], clef: 'bass', hint: 'Bass C3 (Space 2)' },
      { midis: [53], clef: 'bass', hint: 'Bass F3 (Line 4, between Bass Clef dots)' },
      { midis: [60], clef: 'treble', hint: 'Middle C4 (Ledger line between staves)' },
      { midis: [67], clef: 'treble', hint: 'Treble G4 (Line 2, Treble swirl)' },
      { midis: [72], clef: 'treble', hint: 'Treble C5 (Space 3)' },
    ],
  },
  {
    id: 'wr-02-steps',
    number: 2,
    tier: 'Foundation',
    title: 'Reading by Contour & Steps (2nds)',
    subtitle: 'Stop naming letters—read the visual shape!',
    coreInsight:
      'When notes move Line → Space → Line → Space right next to each other, that is a STEP (2nd). Just press the very next adjacent white key up or down—you only need to identify the FIRST note!',
    proRule: 'Line → Space = Step Up 1 key. Space → Line = Step Down 1 key. Read the contour, not individual letters.',
    exampleNotes: [
      { midi: 60, clef: 'treble', label: 'Start C4' },
      { midi: 62, clef: 'treble', label: 'Step ↑' },
      { midi: 64, clef: 'treble', label: 'Step ↑' },
      { midi: 65, clef: 'treble', label: 'Step ↑' },
      { midi: 64, clef: 'treble', label: 'Step ↓' },
      { midi: 62, clef: 'treble', label: 'Step ↓' },
    ],
    checkpointPrompt: 'Sight-read this stepwise contour starting from G4 (Line 2): G → A → B → C5 → B → A.',
    checkpointSequence: [
      { midis: [67], clef: 'treble', hint: 'Start on Landmark G4' },
      { midis: [69], clef: 'treble', hint: 'Step up to Space 2 (A4)' },
      { midis: [71], clef: 'treble', hint: 'Step up to Line 3 (B4)' },
      { midis: [72], clef: 'treble', hint: 'Step up to Landmark C5' },
      { midis: [71], clef: 'treble', hint: 'Step down to Line 3 (B4)' },
      { midis: [69], clef: 'treble', hint: 'Step down to Space 2 (A4)' },
    ],
  },
  {
    id: 'wr-03-skips',
    number: 3,
    tier: 'Foundation',
    title: 'Reading Skips (3rds) at a Glance',
    subtitle: 'Line-to-Line and Space-to-Space geometry',
    coreInsight:
      'A SKIP (3rd) always jumps from one LINE to the very next LINE, or one SPACE to the very next SPACE. On your piano, skip exactly ONE white key (and skip one finger, e.g., 1 → 3 → 5).',
    proRule: 'Line → Next Line = Skip 1 key (3rd). Space → Next Space = Skip 1 key (3rd).',
    exampleNotes: [
      { midi: 60, clef: 'treble', label: 'C4 (Line)' },
      { midi: 64, clef: 'treble', label: 'E4 (Line)' },
      { midi: 67, clef: 'treble', label: 'G4 (Line)' },
      { midi: 65, clef: 'treble', label: 'F4 (Space)' },
      { midi: 69, clef: 'treble', label: 'A4 (Space)' },
      { midi: 72, clef: 'treble', label: 'C5 (Space)' },
    ],
    checkpointPrompt: 'Play this all-skips arpeggio starting on C4: C4 → E4 → G4 → E4 → C4.',
    checkpointSequence: [
      { midis: [60], clef: 'treble', hint: 'Middle C4 (Ledger line)' },
      { midis: [64], clef: 'treble', hint: 'Skip up to Line 1 (E4)' },
      { midis: [67], clef: 'treble', hint: 'Skip up to Line 2 (G4)' },
      { midis: [64], clef: 'treble', hint: 'Skip down to Line 1 (E4)' },
      { midis: [60], clef: 'treble', hint: 'Skip down to C4' },
    ],
  },
  {
    id: 'wr-04-fourths-fifths',
    number: 4,
    tier: 'Pattern Reading',
    title: 'Spotting 4ths & 5ths Instantly',
    subtitle: 'Hand-span shapes that unlock melodies and left-hand bass',
    coreInsight:
      'A 5th is the classic open hand-span (thumb to pinky): Line → skip a line → Line (or Space → skip a space → Space). A 4th is one notch tighter: Line → Space (or Space → Line) with a gap between.',
    proRule: 'Odd intervals (3rd, 5th, 7th) match: Line-to-Line or Space-to-Space. Even intervals (2nd, 4th, 6th, 8ve) ALWAYS mix: Line-to-Space!',
    exampleNotes: [
      { midi: 60, clef: 'treble', label: 'C4' },
      { midi: 65, clef: 'treble', label: '4th (F4)' },
      { midi: 60, clef: 'treble', label: 'C4' },
      { midi: 67, clef: 'treble', label: '5th (G4)' },
      { midi: 48, clef: 'bass', label: 'C3' },
      { midi: 55, clef: 'bass', label: '5th (G3)' },
    ],
    checkpointPrompt: 'Play the 4th and 5th jumps: C4 → F4 (4th) → C4 → G4 (5th) → C5 (4th up from G4).',
    checkpointSequence: [
      { midis: [60], clef: 'treble', hint: 'C4' },
      { midis: [65], clef: 'treble', hint: 'Up a 4th to F4 (Space 1)' },
      { midis: [60], clef: 'treble', hint: 'Back to C4' },
      { midis: [67], clef: 'treble', hint: 'Up a 5th to G4 (Line 2)' },
      { midis: [72], clef: 'treble', hint: 'Up a 4th from G4 to C5 (Space 3)' },
    ],
  },
  {
    id: 'wr-05-triad-shapes',
    number: 5,
    tier: 'Pattern Reading',
    title: 'Triad Shapes & Chord Inversions',
    subtitle: 'Read 3 stacked notes as ONE single picture',
    coreInsight:
      'Never spell a chord bottom-to-top one note at a time! Look at its silhouette: Root Position is a symmetrical "snowman" (Line-Line-Line or Space-Space-Space). 1st Inversion has the wide gap on TOP; 2nd Inversion has the wide gap on BOTTOM.',
    proRule: 'Snowman = Root (fingers 1-3-5). Gap on top = 1st Inv (1-2-5). Gap on bottom = 2nd Inv (1-3-5).',
    exampleNotes: [
      { midi: 60, clef: 'treble', chordMidis: [60, 64, 67], label: 'C Root' },
      { midi: 64, clef: 'treble', chordMidis: [64, 67, 72], label: '1st Inv' },
      { midi: 67, clef: 'treble', chordMidis: [67, 72, 76], label: '2nd Inv' },
      { midi: 65, clef: 'treble', chordMidis: [65, 69, 72], label: 'F Root' },
    ],
    checkpointPrompt: 'Play the 3 primary white-key "snowman" chords: C Major (C-E-G), F Major (F-A-C), and G Major (G-B-D).',
    checkpointSequence: [
      { midis: [60, 64, 67], clef: 'treble', hint: 'C Major snowman (C4 + E4 + G4)' },
      { midis: [65, 69, 72], clef: 'treble', hint: 'F Major snowman (F4 + A4 + C5)' },
      { midis: [67, 71, 74], clef: 'treble', hint: 'G Major snowman (G4 + B4 + D5)' },
    ],
  },
  {
    id: 'wr-06-rests-lengths',
    number: 6,
    tier: 'Foundation',
    title: 'Reading Rhythms & Measured Rests',
    subtitle: 'Silence shapes the groove as much as sound',
    coreInsight:
      'Every measure in 4/4 MUST add up to 4 beats using notes and rests combined. Treat rests as active actions—lift your fingers cleanly and whisper "shh" on the beat so you never rush through silence.',
    proRule: 'Half Rest sits UP like a Hat (2 beats). Whole Rest hangs DOWN like a Hole (4 beats). Quarter Rest = 1-beat lightning bolt.',
    exampleNotes: [
      { midi: 60, clef: 'treble', durationBeats: 2, label: 'Half (2)' },
      { midi: 64, clef: 'treble', durationBeats: 1, label: 'Qtr (1)' },
      { midi: 67, clef: 'treble', durationBeats: 1, label: 'Qtr (1)' },
      { midi: 72, clef: 'treble', durationBeats: 4, label: 'Whole (4)' },
    ],
    checkpointPrompt: 'Play this 4-note rhythm phrase smoothly (hold the 1st and 4th notes longer): C4 (2) → E4 (1) → G4 (1) → C5 (4).',
    checkpointSequence: [
      { midis: [60], clef: 'treble', hint: 'C4 — hold 2 beats' },
      { midis: [64], clef: 'treble', hint: 'E4 — 1 beat' },
      { midis: [67], clef: 'treble', hint: 'G4 — 1 beat' },
      { midis: [72], clef: 'treble', hint: 'C5 — hold 4 beats' },
    ],
  },
  {
    id: 'wr-07-eighths-ties',
    number: 7,
    tier: 'Pattern Reading',
    title: 'Eighth Beams, Dotted Beats & Ties vs. Slurs',
    subtitle: 'Subdividing the pulse and reading curved arcs accurately',
    coreInsight:
      'Beamed eighth notes pair up visually into neat 1-beat groups ("1 & 2 &"). When you see a curved arc: if both notes share the EXACT same pitch, it is a TIE (hold without re-striking); if the pitches differ, it is a SLUR (connect smoothly legato).',
    proRule: 'Count "1 & 2 & 3 & 4 &" out loud whenever you see a dotted quarter (1½ beats = 3 eighths) followed by a single eighth!',
    exampleNotes: [
      { midi: 64, clef: 'treble', durationBeats: 1.5, label: 'Dot Qtr' },
      { midi: 65, clef: 'treble', durationBeats: 0.5, label: '8th (&)' },
      { midi: 67, clef: 'treble', durationBeats: 1, label: 'Qtr' },
      { midi: 67, clef: 'treble', durationBeats: 1, label: 'Tied' },
      { midi: 64, clef: 'treble', durationBeats: 2, label: 'Slur' },
    ],
    checkpointPrompt: 'Play this classic dotted-rhythm motif: E4 → F4 → G4 → E4 → C4.',
    checkpointSequence: [
      { midis: [64], clef: 'treble', hint: 'E4 (dotted quarter — 1½ beats)' },
      { midis: [65], clef: 'treble', hint: 'F4 (quick eighth upbeat)' },
      { midis: [67], clef: 'treble', hint: 'G4 (land strong!)' },
      { midis: [64], clef: 'treble', hint: 'E4 (smooth slur down)' },
      { midis: [60], clef: 'treble', hint: 'C4 (resolve home)' },
    ],
  },
  {
    id: 'wr-08-sixteenths-68',
    number: 8,
    tier: 'Pattern Reading',
    title: '16th Runs, Triplets & 6/8 Compound Feel',
    subtitle: 'Mastering faster subdivisions without panicking',
    coreInsight:
      'Double beams mean 16th notes (4 per beat: "1-e-&-a"). In 6/8 time, don’t count 6 heavy beats—group them into TWO graceful 3-note waves ("ONE-2-3, FOUR-5-6")!',
    proRule: 'Read a 4-note 16th beam as ONE single directional swipe (up or down), aiming your eye straight at the next downbeat note.',
    exampleNotes: [
      { midi: 60, clef: 'treble', durationBeats: 0.25, label: '1' },
      { midi: 62, clef: 'treble', durationBeats: 0.25, label: 'e' },
      { midi: 64, clef: 'treble', durationBeats: 0.25, label: '&' },
      { midi: 65, clef: 'treble', durationBeats: 0.25, label: 'a' },
      { midi: 67, clef: 'treble', durationBeats: 1, label: 'Land G4!' },
    ],
    checkpointPrompt: 'Play a clean 16th-note burst landing on G4: C4 → D4 → E4 → F4 → G4.',
    checkpointSequence: [
      { midis: [60], clef: 'treble', hint: 'C4 (1)' },
      { midis: [62], clef: 'treble', hint: 'D4 (e)' },
      { midis: [64], clef: 'treble', hint: 'E4 (&)' },
      { midis: [65], clef: 'treble', hint: 'F4 (a)' },
      { midis: [67], clef: 'treble', hint: 'G4 (Beat 2 landing!)' },
    ],
  },
  {
    id: 'wr-09-key-signatures',
    number: 9,
    tier: 'Pattern Reading',
    title: 'Decoding Any Key Signature in 2 Seconds',
    subtitle: 'Sharp & Flat order shortcuts for real sheet music',
    coreInsight:
      'Before playing a single note, scan the key signature beside the clef! Sharps ALWAYS appear in order F-C-G-D-A-E-B (go up 1 half-step from the last sharp = Major key). Flats ALWAYS appear in order B-E-A-D-G-C-F (second-to-last flat = Major key).',
    proRule: 'Pre-rest your fingers lightly over the key’s black keys (e.g., F♯ in G Major, B♭ in F Major) BEFORE bar 1 starts.',
    exampleNotes: [
      { midi: 67, clef: 'treble', label: 'G4' },
      { midi: 69, clef: 'treble', label: 'A4' },
      { midi: 71, clef: 'treble', label: 'B4' },
      { midi: 74, clef: 'treble', label: 'D5' },
      { midi: 78, clef: 'treble', label: 'F♯5!' },
      { midi: 79, clef: 'treble', label: 'G5' },
    ],
    checkpointPrompt: 'Play in G Major (remember F♯!) and F Major (remember B♭!): G4 → F♯4 → G4 → F4 → B♭4 → A4.',
    checkpointSequence: [
      { midis: [67], clef: 'treble', hint: 'G4 (G Major home)' },
      { midis: [66], clef: 'treble', hint: 'F♯4 (black key — G Major 1♯!)' },
      { midis: [67], clef: 'treble', hint: 'G4' },
      { midis: [65], clef: 'treble', hint: 'F4 (F Major home)' },
      { midis: [70], clef: 'treble', preferFlat: true, hint: 'B♭4 (black key — F Major 1♭!)' },
      { midis: [69], clef: 'treble', hint: 'A4 (smooth resolution)' },
    ],
  },
  {
    id: 'wr-10-ledger-lines',
    number: 10,
    tier: 'Fluency & Scores',
    title: 'High & Low Ledger Lines Without Counting',
    subtitle: 'Mirror landmarks for C6, A5, E2, and C2',
    coreInsight:
      'Instead of squinting and counting 1-2-3 lines above or below the staff, memorize the Mirror C Rule: 2 ledger lines ABOVE Treble is High C (C6); 2 ledger lines BELOW Bass is Low C (C2). 1 line above Treble is A5; 1 line below Bass is E2.',
    proRule: 'Count ledger lines in pairs: 2 lines above Treble = C6 · 1 line between staves = C4 · 2 lines below Bass = C2!',
    exampleNotes: [
      { midi: 36, clef: 'bass', label: 'C2 (2↓)' },
      { midi: 40, clef: 'bass', label: 'E2 (1↓)' },
      { midi: 60, clef: 'treble', label: 'C4 (Mid)' },
      { midi: 81, clef: 'treble', label: 'A5 (1↑)' },
      { midi: 84, clef: 'treble', label: 'C6 (2↑)' },
    ],
    checkpointPrompt: 'Hit the high & low ledger landmarks on your 61-key Casio: E2 → C3 → A5 → C6.',
    checkpointSequence: [
      { midis: [40], clef: 'bass', hint: 'E2 (1st ledger line below Bass)' },
      { midis: [48], clef: 'bass', hint: 'C3 (Bass C landmark)' },
      { midis: [81], clef: 'treble', hint: 'A5 (1st ledger line above Treble)' },
      { midis: [84], clef: 'treble', hint: 'C6 (2nd ledger line above Treble)' },
    ],
  },
  {
    id: 'wr-11-two-hand-vertical',
    number: 11,
    tier: 'Fluency & Scores',
    title: 'Reading Two Hands Vertically (Grand Staff)',
    subtitle: 'Always scan bottom-to-top: Bass first, Melody second',
    coreInsight:
      'In real piano scores, notes aligned vertically happen at the EXACT same instant. Train your eyes to drop to the Bass Clef FIRST (it anchors the harmony), then sweep straight upward to the Treble melody.',
    proRule: 'Look ahead by 1 beat! While your fingers press Beat 1, your eyes should already be scanning Beat 2.',
    exampleNotes: [
      { midi: 48, clef: 'bass', label: 'LH C3' },
      { midi: 64, clef: 'treble', label: 'RH E4' },
      { midi: 53, clef: 'bass', label: 'LH F3' },
      { midi: 69, clef: 'treble', label: 'RH A4' },
      { midi: 55, clef: 'bass', label: 'LH G3' },
      { midi: 71, clef: 'treble', label: 'RH B4' },
    ],
    checkpointPrompt: 'Play 3 vertical Grand Staff pairs TOGETHER (LH bass + RH melody simultaneously): C3+E4 → F3+A4 → G3+B4 → C3+C5.',
    checkpointSequence: [
      { midis: [48, 64], clef: 'treble', hint: 'Press LH C3 + RH E4 together' },
      { midis: [53, 69], clef: 'treble', hint: 'Press LH F3 + RH A4 together' },
      { midis: [55, 71], clef: 'treble', hint: 'Press LH G3 + RH B4 together' },
      { midis: [48, 72], clef: 'treble', hint: 'Resolve to LH C3 + RH C5 together!' },
    ],
  },
  {
    id: 'wr-12-expression-roadmaps',
    number: 12,
    tier: 'Fluency & Scores',
    title: 'Reading Expression, Dynamics & Score Roadmaps',
    subtitle: 'Turning black ink into real music on the very first read',
    coreInsight:
      'Before sight-reading any new sheet music, run the 5-Second STARS Check: Sharps/flats (Key), Time signature, Accidentals, Repeats/Roadmaps (D.C., Coda, 8va), and Style/Dynamics (p, f, staccato, Ped.).',
    proRule: 'STARS Checklist before bar 1 = zero surprises mid-song. Expressive dynamics matter even at slow practice tempo!',
    exampleNotes: [
      { midi: 60, clef: 'treble', label: 'p (soft)' },
      { midi: 64, clef: 'treble', label: 'cresc. <' },
      { midi: 67, clef: 'treble', label: 'mf' },
      { midi: 72, clef: 'treble', label: 'f > accent' },
      { midi: 67, clef: 'treble', label: 'dim. >' },
      { midi: 60, clef: 'treble', label: 'p Fine' },
    ],
    checkpointPrompt: 'Play this expressive crescendo-to-diminuendo arc: C4 (soft) → E4 → G4 → C5 (strong!) → G4 → C4 (soft).',
    checkpointSequence: [
      { midis: [60], clef: 'treble', hint: 'C4 — gentle piano (p)' },
      { midis: [64], clef: 'treble', hint: 'E4 — crescendo growing' },
      { midis: [67], clef: 'treble', hint: 'G4 — mezzo forte (mf)' },
      { midis: [72], clef: 'treble', hint: 'C5 — forte peak (f!)' },
      { midis: [67], clef: 'treble', hint: 'G4 — diminuendo fading' },
      { midis: [60], clef: 'treble', hint: 'C4 — soft Fine ending' },
    ],
  },
];

// =========================================================================
// FLASHCARD DECKS (Now including Extended Ledger Lines!)
// =========================================================================

export type FlashcardDeckId =
  | 'treble5'
  | 'trebleFull'
  | 'bass5'
  | 'bassFull'
  | 'grand'
  | 'ledgers';

export interface FlashcardDeckDef {
  id: FlashcardDeckId;
  label: string;
  shortLabel: string;
  rangeText: string;
  description: string;
  notes: { midi: number; clef: StaffClef; preferFlat?: boolean }[];
  accidentals: { midi: number; clef: StaffClef; preferFlat?: boolean }[];
}

const CORE_TREBLE = TREBLE_PRIMER_NOTES.filter((n) => !n.isExtendedLedger);
const CORE_BASS = BASS_PRIMER_NOTES.filter((n) => !n.isExtendedLedger);

export const FLASHCARD_DECKS: FlashcardDeckDef[] = [
  {
    id: 'treble5',
    label: 'Treble Starter (5 Notes)',
    shortLabel: 'Treble C4–G4',
    rangeText: 'C4 – G4',
    description: 'Right-hand C-position starter: Middle C, D, E, F, and G.',
    notes: [60, 62, 64, 65, 67].map((midi) => ({ midi, clef: 'treble' })),
    accidentals: [
      { midi: 61, clef: 'treble', preferFlat: false },
      { midi: 63, clef: 'treble', preferFlat: true },
      { midi: 66, clef: 'treble', preferFlat: false },
    ],
  },
  {
    id: 'trebleFull',
    label: 'Treble Full Staff',
    shortLabel: 'Treble Full',
    rangeText: 'C4 – G5',
    description: 'All Treble lines (E-G-B-D-F), spaces (F-A-C-E), and Middle C.',
    notes: CORE_TREBLE.map((n) => ({ midi: n.midi, clef: 'treble' })),
    accidentals: [
      { midi: 66, clef: 'treble', preferFlat: false },
      { midi: 70, clef: 'treble', preferFlat: true },
      { midi: 73, clef: 'treble', preferFlat: false },
      { midi: 75, clef: 'treble', preferFlat: true },
      { midi: 78, clef: 'treble', preferFlat: false },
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
      { midi: 49, clef: 'bass', preferFlat: false },
      { midi: 51, clef: 'bass', preferFlat: true },
      { midi: 54, clef: 'bass', preferFlat: false },
    ],
  },
  {
    id: 'bassFull',
    label: 'Bass Full Staff',
    shortLabel: 'Bass Full',
    rangeText: 'G2 – C4',
    description: 'All Bass lines (G-B-D-F-A), spaces (A-C-E-G), and Middle C.',
    notes: CORE_BASS.map((n) => ({ midi: n.midi, clef: 'bass' })),
    accidentals: [
      { midi: 46, clef: 'bass', preferFlat: true },
      { midi: 51, clef: 'bass', preferFlat: true },
      { midi: 54, clef: 'bass', preferFlat: false },
      { midi: 58, clef: 'bass', preferFlat: true },
    ],
  },
  {
    id: 'grand',
    label: 'Grand Staff Mix',
    shortLabel: 'Grand Staff',
    rangeText: 'G2 – G5',
    description: 'Switches cleanly between Treble and Bass clefs to train real two-hand reading.',
    notes: [
      ...CORE_BASS.map((n) => ({ midi: n.midi, clef: 'bass' as const })),
      ...CORE_TREBLE.map((n) => ({ midi: n.midi, clef: 'treble' as const })),
    ],
    accidentals: [
      { midi: 54, clef: 'bass', preferFlat: false },
      { midi: 58, clef: 'bass', preferFlat: true },
      { midi: 66, clef: 'treble', preferFlat: false },
      { midi: 70, clef: 'treble', preferFlat: true },
    ],
  },
  {
    id: 'ledgers',
    label: 'Extended Ledger Lines',
    shortLabel: 'Ledger Lines',
    rangeText: 'C2 – C6',
    description: 'Master high treble ledgers (A5–C6), low bass ledgers (C2–F2), and Middle C bridge notes.',
    notes: [
      { midi: 36, clef: 'bass' },
      { midi: 38, clef: 'bass' },
      { midi: 40, clef: 'bass' },
      { midi: 41, clef: 'bass' },
      { midi: 59, clef: 'bass' },
      { midi: 60, clef: 'bass' },
      { midi: 60, clef: 'treble' },
      { midi: 62, clef: 'treble' },
      { midi: 79, clef: 'treble' },
      { midi: 81, clef: 'treble' },
      { midi: 83, clef: 'treble' },
      { midi: 84, clef: 'treble' },
    ],
    accidentals: [
      { midi: 42, clef: 'bass', preferFlat: false },
      { midi: 80, clef: 'treble', preferFlat: true },
      { midi: 82, clef: 'treble', preferFlat: true },
    ],
  },
];

export function findPrimerNoteInfo(midi: number, clef: StaffClef): StaffNoteInfo | undefined {
  const list = clef === 'treble' ? TREBLE_PRIMER_NOTES : BASS_PRIMER_NOTES;
  const exact = list.find((n) => n.midi === midi);
  if (exact) return exact;
  return {
    midi,
    clef,
    positionLabel: 'Black key accidental',
    slotKind: 'ledger',
    keyboardHint: `${midiToNoteName(midi)} — black key between its two neighboring white keys`,
    beginnerTip: 'Sharp (♯) moves 1 key right; Flat (♭) moves 1 key left.',
  };
}
