import { Lesson, NoteSpec } from '../types/music';
import { midiToNoteName } from '../utils/musicTheory';

/**
 * Casio CTK-551 hardware constants & manual-grounded reference data.
 * Accompaniment chord zone covers the bottom 19 keys: C2 (MIDI 36) through F#3 (MIDI 54).
 */
export const CTK551_ACCOMP_MIN_MIDI = 36; // C2
export const CTK551_ACCOMP_MAX_MIDI = 54; // F#3
export const CTK551_SPLIT_WHITE_UNIT = 11; // Right edge of F3 / left edge of G3 (white keys C2..F3 = 11 units)

export type ChordQuality = 'major' | 'minor' | '7th' | 'm7';

export interface ChordRootOption {
  label: string;
  semitone: number; // 0 = C .. 11 = B
  /** Root MIDI positioned inside the CTK-551 C2–F#3 accompaniment zone */
  accompRootMidi: number;
  preferFlat?: boolean;
}

export const CHORD_ROOTS: ChordRootOption[] = [
  { label: 'C', semitone: 0, accompRootMidi: 36 }, // C2
  { label: 'C♯ / D♭', semitone: 1, accompRootMidi: 37, preferFlat: true },
  { label: 'D', semitone: 2, accompRootMidi: 38 },
  { label: 'E♭', semitone: 3, accompRootMidi: 39, preferFlat: true },
  { label: 'E', semitone: 4, accompRootMidi: 40 },
  { label: 'F', semitone: 5, accompRootMidi: 41 },
  { label: 'F♯ / G♭', semitone: 6, accompRootMidi: 42 },
  { label: 'G', semitone: 7, accompRootMidi: 43 },
  { label: 'A♭', semitone: 8, accompRootMidi: 44, preferFlat: true },
  { label: 'A', semitone: 9, accompRootMidi: 45 },
  { label: 'B♭', semitone: 10, accompRootMidi: 46, preferFlat: true },
  { label: 'B', semitone: 11, accompRootMidi: 47 },
];

export const CHORD_QUALITIES: { id: ChordQuality; label: string; symbol: string; casioRule: string }[] = [
  {
    id: 'major',
    label: 'Major',
    symbol: '',
    casioRule: 'Press the root key alone (1 finger) in C2–F#3.',
  },
  {
    id: 'minor',
    label: 'Minor',
    symbol: 'm',
    casioRule: 'Press root + 1 key to its right (any black or white key) in C2–F#3.',
  },
  {
    id: '7th',
    label: 'Dominant 7th',
    symbol: '7',
    casioRule: 'Press root + 2 keys to its right (3 fingers total) in C2–F#3.',
  },
  {
    id: 'm7',
    label: 'Minor 7th',
    symbol: 'm7',
    casioRule: 'Press root + 3 keys to its right (4 fingers total) in C2–F#3.',
  },
];

export interface ChordBookVoicing {
  symbol: string;
  qualityLabel: string;
  intervalsLabel: string;
  /** Standard full piano/Fingered voicing inside C2–F#3 (or closest ergonomic register) */
  fingeredNotes: NoteSpec[];
  /** Official Casio Chord 1-to-4 finger shortcut keys inside C2–F#3 */
  casioChordNotes: NoteSpec[];
  /** Pitch classes sounded by the chord (for auditioning full chord sound) */
  soundingMidis: number[];
  casioTip: string;
  fingeredTip: string;
}

/**
 * Generates both Casio Chord shortcut keys and standard Fingered voicings
 * matching the Casio CTK-551 Chord Book and Auto-Accompaniment manual rules.
 */
export function buildCTKChordVoicing(
  root: ChordRootOption,
  quality: ChordQuality
): ChordBookVoicing {
  const qMeta = CHORD_QUALITIES.find((q) => q.id === quality) ?? CHORD_QUALITIES[0];
  const baseSymbol = root.label.split(' ')[0];
  const symbol = `${baseSymbol}${qMeta.symbol}`;

  // Intervals from root
  const intervals =
    quality === 'major'
      ? [0, 4, 7]
      : quality === 'minor'
        ? [0, 3, 7]
        : quality === '7th'
          ? [0, 4, 7, 10]
          : [0, 3, 7, 10];

  const intervalsLabel =
    quality === 'major'
      ? 'Root · Major 3rd · Perfect 5th'
      : quality === 'minor'
        ? 'Root · Minor 3rd · Perfect 5th'
        : quality === '7th'
          ? 'Root · Major 3rd · Perfect 5th · Minor 7th'
          : 'Root · Minor 3rd · Perfect 5th · Minor 7th';

  // Position Fingered chord comfortably inside C2..F#3 (36..54) using inversions when top note exceeds F#3
  const baseMidi = root.accompRootMidi;
  const rawFingered = intervals.map((iv) => {
    let m = baseMidi + iv;
    while (m > CTK551_ACCOMP_MAX_MIDI) m -= 12;
    return m;
  });
  const sortedFingered = [...rawFingered].sort((a, b) => a - b);

  const fingerMap3: (1 | 2 | 3 | 4 | 5)[] = [5, 3, 1];
  const fingerMap4: (1 | 2 | 3 | 4 | 5)[] = [5, 3, 2, 1];
  const chosenFingers = sortedFingered.length === 4 ? fingerMap4 : fingerMap3;

  const fingeredNotes: NoteSpec[] = sortedFingered.map((midi, i) => ({
    midi,
    hand: 'left',
    finger: chosenFingers[i] ?? 1,
    preferFlat: root.preferFlat,
  }));

  // Casio Chord system (manual rule):
  // Root key (C2..B2 = 36..47) + 0, 1, 2, or 3 adjacent keys to the right inside C2..F#3
  const casioOffsets =
    quality === 'major'
      ? [0]
      : quality === 'minor'
        ? [0, 1]
        : quality === '7th'
          ? [0, 1, 2]
          : [0, 1, 2, 3];

  const casioFingers: (1 | 2 | 3 | 4 | 5)[] =
    casioOffsets.length === 1
      ? [3]
      : casioOffsets.length === 2
        ? [3, 2]
        : casioOffsets.length === 3
          ? [4, 3, 2]
          : [5, 4, 3, 2];

  const casioChordNotes: NoteSpec[] = casioOffsets.map((off, i) => ({
    midi: Math.min(CTK551_ACCOMP_MAX_MIDI, baseMidi + off),
    hand: 'left',
    finger: casioFingers[i] ?? 2,
    preferFlat: root.preferFlat,
  }));

  // Auditioning pitches in clear middle-bass range (C3..B3 root) so mobile speakers sound crisp
  const auditionRoot = 48 + root.semitone;
  const soundingMidis = intervals.map((iv) => auditionRoot + iv);

  const casioNames = casioChordNotes.map((n) => midiToNoteName(n.midi, n.preferFlat)).join(' + ');
  const fingeredNames = fingeredNotes.map((n) => midiToNoteName(n.midi, n.preferFlat)).join(' + ');

  return {
    symbol,
    qualityLabel: qMeta.label,
    intervalsLabel,
    fingeredNotes,
    casioChordNotes,
    soundingMidis,
    casioTip: `Set MODE switch to CASIO CHORD. Press ${casioNames} inside the left accompaniment zone (C2–F#3).`,
    fingeredTip: `Set MODE switch to FINGERED. Play all ${fingeredNotes.length} notes together (${fingeredNames}) inside C2–F#3.`,
  };
}

export interface AccompStylePreset {
  id: string;
  name: string;
  ctkCategory: string;
  timeSig: [number, number];
  defaultBpm: number;
  progression: { symbol: string; rootSemitone: number; quality: ChordQuality }[];
  usageTip: string;
}

export const CTK_ACCOMP_STYLES: AccompStylePreset[] = [
  {
    id: '8-beat-pop',
    name: '8-Beat Pop Groove',
    ctkCategory: 'Pops / 8-Beat (Rhythms 00–09)',
    timeSig: [4, 4],
    defaultBpm: 96,
    progression: [
      { symbol: 'C', rootSemitone: 0, quality: 'major' },
      { symbol: 'G', rootSemitone: 7, quality: 'major' },
      { symbol: 'Am', rootSemitone: 9, quality: 'minor' },
      { symbol: 'F', rootSemitone: 5, quality: 'major' },
    ],
    usageTip:
      'Engage SYNCHRO/ENDING so the beat starts the instant your left hand strikes C on Beat 1. Tap FILL-IN on Bar 4 Beat 3.',
  },
  {
    id: '16-beat-ballad',
    name: 'Piano Ballad',
    ctkCategory: 'Ballad / 16-Beat (Rhythms 10–19)',
    timeSig: [4, 4],
    defaultBpm: 74,
    progression: [
      { symbol: 'C', rootSemitone: 0, quality: 'major' },
      { symbol: 'Am', rootSemitone: 9, quality: 'minor' },
      { symbol: 'F', rootSemitone: 5, quality: 'major' },
      { symbol: 'G7', rootSemitone: 7, quality: '7th' },
    ],
    usageTip:
      'Keep Touch Response ON for expressive right-hand melody while holding smooth left-hand chords in Fingered mode.',
  },
  {
    id: 'waltz-3-4',
    name: 'Classic Waltz (3/4)',
    ctkCategory: 'Waltz / Traditional (Rhythms 60–69)',
    timeSig: [3, 4],
    defaultBpm: 104,
    progression: [
      { symbol: 'C', rootSemitone: 0, quality: 'major' },
      { symbol: 'F', rootSemitone: 5, quality: 'major' },
      { symbol: 'G7', rootSemitone: 7, quality: '7th' },
      { symbol: 'C', rootSemitone: 0, quality: 'major' },
    ],
    usageTip:
      'Count "ONE-two-three". Trigger your chord right on Beat 1 of each bar and tap SYNCHRO/ENDING on the final bar for a clean cadence.',
  },
  {
    id: 'jazz-swing',
    name: 'Swing & Blues',
    ctkCategory: 'Jazz / Swing (Rhythms 40–49)',
    timeSig: [4, 4],
    defaultBpm: 108,
    progression: [
      { symbol: 'C7', rootSemitone: 0, quality: '7th' },
      { symbol: 'F7', rootSemitone: 5, quality: '7th' },
      { symbol: 'G7', rootSemitone: 7, quality: '7th' },
      { symbol: 'C7', rootSemitone: 0, quality: '7th' },
    ],
    usageTip:
      'Great match for the CTK-551 Pitch Bend wheel—try subtle +1 semitone scoops in your right hand over the 7th chords.',
  },
  {
    id: 'bossa-latin',
    name: 'Bossa Nova',
    ctkCategory: 'Latin / World (Rhythms 50–59)',
    timeSig: [4, 4],
    defaultBpm: 112,
    progression: [
      { symbol: 'Dm7', rootSemitone: 2, quality: 'm7' },
      { symbol: 'G7', rootSemitone: 7, quality: '7th' },
      { symbol: 'C', rootSemitone: 0, quality: 'major' },
      { symbol: 'Am7', rootSemitone: 9, quality: 'm7' },
    ],
    usageTip:
      'Practice lifting your left hand cleanly before Beat 1 so the CTK-551 detects your minor 7th voicings crisply.',
  },
];

export interface LessonCTKSetup {
  toneCode: string;
  toneName: string;
  modeSwitch: 'NORMAL' | 'NORMAL (or FINGERED jam)';
  touchResponse: 'OFF (Steady Volume)' | 'ON (Expressive Dynamics)';
  suggestedRhythm: string | null;
  transpose: '00 (Standard C)';
  quickTip: string;
}

/**
 * Generates tailored Casio CTK-551 hardware panel recommendations for any lesson or drill.
 */
export function getLessonCTKSetup(lesson: Lesson): LessonCTKSetup {
  const isBeginnerStage = lesson.stageId <= 2;
  const isWaltz = lesson.timeSignature[0] === 3;
  const isBollywood = lesson.stageId === 8;
  const isPopOrChordStage = lesson.stageId === 4 || lesson.stageId === 7 || isBollywood;
  const isClassical = lesson.stageId === 6;

  const suggestedRhythm = isWaltz
    ? isBollywood
      ? 'Optional after Note Wait: Dadra / Waltz 3/4 Rhythm'
      : 'Optional after Note Wait: Waltz 3/4 Rhythm'
    : isPopOrChordStage
      ? 'Optional after Note Wait: 8-Beat Pop or Ballad Rhythm'
      : null;

  return {
    toneCode: '00',
    toneName: 'Grand Piano',
    modeSwitch: isPopOrChordStage ? 'NORMAL (or FINGERED jam)' : 'NORMAL',
    touchResponse: isBeginnerStage ? 'OFF (Steady Volume)' : 'ON (Expressive Dynamics)',
    suggestedRhythm,
    transpose: '00 (Standard C)',
    quickTip: isBeginnerStage
      ? 'Turn Touch Response OFF while finding keys so even light beginner taps register cleanly on the microphone.'
      : isBollywood
        ? 'Learn the melody in Tone 00 (Grand Piano) first; for free jamming, Bollywood hooks also shine on Tone 04 (E. Piano) or Harmonium/Reed tones!'
        : isClassical
          ? 'Turn Touch Response ON to shape soft (p) and loud (f) phrases; keep Rhythm OFF during mic tracking.'
          : isPopOrChordStage
            ? 'Master the notes in NORMAL mode first, then switch MODE to FINGERED with a backing rhythm to jam!'
            : 'Keep Tone 00 (Grand Piano) and Transpose 00 selected for fastest single-note and chord tracking.',
  };
}

export interface CTKToneGuideItem {
  code: string;
  name: string;
  category: string;
  micRating: 'Best for Mic' | 'Good for Mic' | 'Live Jam Only';
  notes: string;
}

export const CTK551_TONE_GUIDE: CTKToneGuideItem[] = [
  {
    code: '00',
    name: 'Grand Piano (Piano 1)',
    category: 'Piano',
    micRating: 'Best for Mic',
    notes: 'Clean harmonic decay and crisp attack—default recommendation for KeyStep Wait Mode and chord detection.',
  },
  {
    code: '01',
    name: 'Bright Piano',
    category: 'Piano',
    micRating: 'Best for Mic',
    notes: 'Extra upper-harmonic clarity helps the phone mic lock onto low left-hand notes (C2–F3) in noisy rooms.',
  },
  {
    code: '04',
    name: 'Electric Piano 1',
    category: 'Electric Piano',
    micRating: 'Good for Mic',
    notes: 'Warm Rhodes-like sustain—works well for ballads and single-note melodies; lower sustain slightly on fast chords.',
  },
  {
    code: '06',
    name: 'Harpsichord',
    category: 'Piano / Pluck',
    micRating: 'Good for Mic',
    notes: 'Sharp attack makes Bach & Baroque classical themes (Stage 6) feel authentic with accurate onset tracking.',
  },
  {
    code: '16',
    name: 'Jazz / Drawbar Organ',
    category: 'Organ',
    micRating: 'Live Jam Only',
    notes: 'Constant sustain without decay makes consecutive repeated notes harder for a mic to separate—best for free play.',
  },
  {
    code: '24',
    name: 'Nylon / Acoustic Guitar',
    category: 'Guitar',
    micRating: 'Good for Mic',
    notes: 'Clear plucked envelope tracks nicely in arpeggio and broken-chord drills.',
  },
  {
    code: '48',
    name: 'String Ensemble',
    category: 'Strings',
    micRating: 'Live Jam Only',
    notes: 'Slow attack and rich vibrato sound lush for backing pads, but confuse acoustic pitch onset detection.',
  },
  {
    code: '80',
    name: 'Synth Lead (Square / Saw)',
    category: 'Synth',
    micRating: 'Live Jam Only',
    notes: 'Awesome paired with the CTK-551 Pitch Bend wheel for solo practice; switch back to Tone 00 for Wait Mode lessons.',
  },
];

export interface CTKManualGuideStep {
  id: string;
  title: string;
  panelButtons: string;
  category: 'Core Setup' | 'Accompaniment' | 'Song Bank' | 'Expression';
  summary: string;
  steps: string[];
}

export const CTK551_MANUAL_GUIDES: CTKManualGuideStep[] = [
  {
    id: 'usb-midi-um-one',
    title: 'Connect USB-MIDI Cable (Roland UM-ONE mk2)',
    panelButtons: 'Rear MIDI OUT / IN  ·  MODE = NORMAL  ·  TRANSPOSE/TUNE/MIDI',
    category: 'Core Setup',
    summary: 'Get 100% accurate digital key, chord, velocity, sustain pedal, and pitch-bend capture with zero room-noise interference.',
    steps: [
      'Plug the UM-ONE cable labeled "TO MIDI OUT" into your Casio CTK-551’s rear MIDI OUT port (and optionally "TO MIDI IN" into MIDI IN).',
      'Set the small side switch on the Roland UM-ONE mk2 to TAB for Android, iPad, iPhone, or driverless class-compliant USB-MIDI (unplug, flip to TAB, then replug). Use COMP only on Windows/Mac if Roland drivers are installed.',
      'Set the CTK-551 MODE switch to NORMAL so left-hand keys (C2–F#3) transmit raw notes instead of auto-accompaniment chords.',
      'Open KeyStep directly in Chrome (on Android, connect via a USB-C OTG adapter and turn ON OTG Connection in Settings if required)—KeyStep auto-detects "UM-ONE" and switches every lesson, flashcard, and drill to MIDI automatically!',
    ],
  },
  {
    id: 'touch-response',
    title: 'Toggle Touch Response (Velocity Sensitivity)',
    panelButtons: 'TOUCH RESPONSE',
    category: 'Expression',
    summary: 'Switch between dynamic piano touch (soft/loud) and fixed-volume beginner mode.',
    steps: [
      'Locate the TOUCH RESPONSE button on the main CTK-551 control panel.',
      'Press it once to toggle Touch Response ON or OFF (check the Touch Response indicator on the backlit LCD).',
      'For Stage 1–2 beginners, OFF keeps every note loud enough for reliable phone mic detection. Turn ON from Stage 3 onward for dynamics.',
    ],
  },
  {
    id: 'transpose-tune',
    title: 'Adjust or Reset Transpose (-6 to +6) & Tuning',
    panelButtons: 'TRANSPOSE / TUNE / MIDI  →  [+] / [-]',
    category: 'Core Setup',
    summary: 'Shift key pitch in semitone steps or reset to 00 so KeyStep matches your physical keys.',
    steps: [
      'Press the TRANSPOSE/TUNE/MIDI button until TRANSPOSE appears on the LCD display.',
      'Use [+] or [-] (or number keys) to set 00 for standard pitch—or -6 to +6 if transposing for vocals.',
      'If you intentionally transpose your CTK-551, match the same value in KeyStep’s Transpose Sync so notes stay aligned.',
      'Press TRANSPOSE/TUNE/MIDI again to reach TUNE and confirm A4 = 440 Hz (00) if notes sound slightly sharp or flat.',
    ],
  },
  {
    id: 'chord-book',
    title: 'Use the Built-In LCD Chord Book',
    panelButtons: 'CHORD BOOK  →  Root Key  →  Chord Type',
    category: 'Accompaniment',
    summary: 'Display exact chord keys, notes, and fingerings right on your CTK-551 LCD screen.',
    steps: [
      'Press the CHORD BOOK button to enter lookup mode.',
      'Press the keyboard key corresponding to the root note (marked above the keys) and select the chord type (Major, Minor, 7th, etc.).',
      'The Musical Information System LCD shows the exact keys and fingering numbers—or explore them larger and interactively in KeyStep’s Chord Book tab.',
    ],
  },
  {
    id: 'auto-accomp',
    title: 'Start Auto-Accompaniment with Synchro & Fill-In',
    panelButtons: 'MODE (CASIO CHORD / FINGERED)  →  RHYTHM  →  SYNCHRO/ENDING',
    category: 'Accompaniment',
    summary: 'Trigger a full backing band automatically the moment your left hand plays a chord.',
    steps: [
      'Slide the MODE switch to CASIO CHORD (easy 1–4 finger chords) or FINGERED (standard chords).',
      'Press RHYTHM and enter a 2-digit rhythm number (00–99), then adjust TEMPO [▼]/[▲].',
      'Press SYNCHRO/ENDING so the beat waits silently—then strike any chord in C2–F#3 to launch the full band in sync.',
      'Tap START/STOP or FILL-IN during transitions to insert a 1-bar drum fill before a new chorus.',
    ],
  },
  {
    id: 'song-bank-part-cut',
    title: 'Practice the 100 Song Bank with Hand Part Cut',
    panelButtons: 'SONG BANK  →  LEFT (Track 1) / RIGHT (Track 2)  →  PLAY/PAUSE',
    category: 'Song Bank',
    summary: 'Mute either the Left or Right hand track of any built-in CTK-551 tune to play along hands-separately.',
    steps: [
      'Press SONG BANK and punch in a 2-digit song number (00–99) using the number pad.',
      'Use the CD-style transport buttons (PLAY/PAUSE, STOP, REW, FF) to navigate sections of the song.',
      'Press RIGHT (Track 2) to mute the melody while the CTK-551 plays the accompaniment—or press LEFT (Track 1) to practice bass/chords.',
      'Watch the CTK-551 backlit LCD fingering indicator alongside KeyStep’s Acoustic Tuner to double-check tricky notes.',
    ],
  },
  {
    id: 'sustain-pedal',
    title: 'Connect & Check Sustain Pedal Polarity',
    panelButtons: 'SUSTAIN / ASSIGNABLE JACK (Rear Panel)',
    category: 'Expression',
    summary: 'Plug in a standard 1/4" sustain pedal cleanly without inverted sustain behavior.',
    steps: [
      'Power OFF the CTK-551 before plugging your 1/4" pedal into the rear SUSTAIN/ASSIGNABLE jack.',
      'Do NOT press the pedal while powering the keyboard ON—the CTK-551 auto-detects pedal polarity at startup.',
      'If notes sustain when your foot is UP and stop when pressed DOWN, flip the polarity switch on the pedal (or restart with foot off).',
    ],
  },
];
