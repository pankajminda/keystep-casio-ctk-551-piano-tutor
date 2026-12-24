import { Lesson, LessonStep, NoteSpec } from '../types/music';
import { midiToNoteName } from '../utils/musicTheory';

export type ChordQualityId = 'maj' | 'min' | 'maj7' | 'dom7' | 'min7' | 'sus2' | 'sus4' | 'dim';

export interface ChordFormulaDef {
  id: ChordQualityId;
  name: string;
  suffix: string;
  semitoneSteps: number[]; // incremental gaps e.g. [4, 3]
  intervalsFromRoot: number[]; // cumulative semitones e.g. [0, 4, 7]
  formulaText: string;
  soundMood: string;
  useTip: string;
}

export const CHORD_FORMULAS: ChordFormulaDef[] = [
  {
    id: 'maj',
    name: 'Major Triad',
    suffix: '',
    semitoneSteps: [4, 3],
    intervalsFromRoot: [0, 4, 7],
    formulaText: 'Root + 4 + 3 half-steps',
    soundMood: 'Bright, confident, home-base pop & classical sound',
    useTip: 'Count 4 keys up from root (including black keys), then 3 keys up.',
  },
  {
    id: 'min',
    name: 'Minor Triad',
    suffix: 'm',
    semitoneSteps: [3, 4],
    intervalsFromRoot: [0, 3, 7],
    formulaText: 'Root + 3 + 4 half-steps',
    soundMood: 'Emotional, warm, soulful ballad & Bollywood color',
    useTip: 'Just lower the middle note of any Major chord by 1 half-step!',
  },
  {
    id: 'sus2',
    name: 'Suspended 2 (Sus2)',
    suffix: 'sus2',
    semitoneSteps: [2, 5],
    intervalsFromRoot: [0, 2, 7],
    formulaText: 'Root + 2 + 5 half-steps',
    soundMood: 'Open, cinematic, modern pop shimmer (Coldplay / Arijit)',
    useTip: 'Replace the 3rd with the 2nd scale note for an airy modern sheen.',
  },
  {
    id: 'sus4',
    name: 'Suspended 4 (Sus4)',
    suffix: 'sus4',
    semitoneSteps: [5, 2],
    intervalsFromRoot: [0, 5, 7],
    formulaText: 'Root + 5 + 2 half-steps',
    soundMood: 'Anticipation & gentle tension that resolves cleanly to Major',
    useTip: 'Hold Sus4 for 2 beats then drop the middle finger down 1 key to Major.',
  },
  {
    id: 'dom7',
    name: 'Dominant 7th (7)',
    suffix: '7',
    semitoneSteps: [4, 3, 3],
    intervalsFromRoot: [0, 4, 7, 10],
    formulaText: 'Major + 3 half-steps',
    soundMood: 'Bluesy, magnetic turnaround pull back to the I chord',
    useTip: 'Classic V7 chord (like G7 → C) that gives instant resolution.',
  },
  {
    id: 'maj7',
    name: 'Major 7th (Maj7)',
    suffix: 'maj7',
    semitoneSteps: [4, 3, 4],
    intervalsFromRoot: [0, 4, 7, 11],
    formulaText: 'Major + 4 half-steps',
    soundMood: 'Dreamy, lush jazz, lo-fi & romantic film harmony',
    useTip: 'Add the note 1 half-step below the octave root for instant velvet warmth.',
  },
  {
    id: 'min7',
    name: 'Minor 7th (m7)',
    suffix: 'm7',
    semitoneSteps: [3, 4, 3],
    intervalsFromRoot: [0, 3, 7, 10],
    formulaText: 'Minor + 3 half-steps',
    soundMood: 'Smooth R&B, soul, jazz & soft acoustic ballad chord',
    useTip: 'Sounds richer and softer than a plain minor triad in pop accompaniments.',
  },
  {
    id: 'dim',
    name: 'Diminished (°)',
    suffix: 'dim',
    semitoneSteps: [3, 3],
    intervalsFromRoot: [0, 3, 6],
    formulaText: 'Root + 3 + 3 half-steps',
    soundMood: 'Dramatic passing tension linking adjacent chords',
    useTip: 'Use briefly for 1–2 beats to walk chromatically into the next chord.',
  },
];

export type AccompanimentPatternId =
  | 'block'
  | 'ballad-broken'
  | 'pop-syncopation'
  | 'lh-fifth-pulse'
  | 'arpeggio-flow'
  | 'waltz'
  | 'bollywood-keherwa'
  | 'melody-over-chords';

export interface AccompanimentPatternDef {
  id: AccompanimentPatternId;
  label: string;
  shortLabel: string;
  timeSignature: [number, number];
  defaultBpm: number;
  feel: string;
}

export const ACCOMPANIMENT_PATTERNS: AccompanimentPatternDef[] = [
  {
    id: 'block',
    label: 'Block Pulse (4/4)',
    shortLabel: 'Block Pulse',
    timeSignature: [4, 4],
    defaultBpm: 76,
    feel: 'Steady beat 1 & 3 piano chords — best Day 1 accompaniment',
  },
  {
    id: 'ballad-broken',
    label: 'Ballad Broken (4/4)',
    shortLabel: 'Ballad Broken',
    timeSignature: [4, 4],
    defaultBpm: 74,
    feel: 'Warm rolling 1–3–5–3 pattern for Adele / John Legend ballads',
  },
  {
    id: 'pop-syncopation',
    label: 'Pop Syncopation (4/4)',
    shortLabel: 'Pop Groove',
    timeSignature: [4, 4],
    defaultBpm: 84,
    feel: 'Modern pop rhythmic bounce (1 · 2-and · 4) with clean LH anchor',
  },
  {
    id: 'lh-fifth-pulse',
    label: 'LH Root–5th–Octave',
    shortLabel: 'LH 5th–8ve',
    timeSignature: [4, 4],
    defaultBpm: 78,
    feel: 'Signature expansive left-hand open-fifth pulse under RH chords',
  },
  {
    id: 'arpeggio-flow',
    label: 'Flowing Arpeggio (4/4)',
    shortLabel: 'Arpeggio Wave',
    timeSignature: [4, 4],
    defaultBpm: 72,
    feel: 'Seamless two-hand rising wave across bass and treble',
  },
  {
    id: 'bollywood-keherwa',
    label: 'Bollywood Keherwa (4/4)',
    shortLabel: 'Bollywood Groove',
    timeSignature: [4, 4],
    defaultBpm: 86,
    feel: 'Classic Hindi film ballad & unplugged acoustic strumming pulse',
  },
  {
    id: 'waltz',
    label: 'Waltz Sway (3/4)',
    shortLabel: 'Waltz 3/4',
    timeSignature: [3, 4],
    defaultBpm: 92,
    feel: 'Graceful Bass – Chord – Chord sway in 3/4 time',
  },
  {
    id: 'melody-over-chords',
    label: 'Melody + Chords Combo',
    shortLabel: 'Melody + Chords',
    timeSignature: [4, 4],
    defaultBpm: 76,
    feel: 'LH anchors chord harmony while RH sings a lyrical top melody',
  },
];

export interface ParsedChordSymbol {
  symbol: string;
  rootPc: number; // 0..11
  quality: ChordQualityId;
  bassPc?: number;
}

export interface VoicedChord {
  symbol: string;
  bassMidi: number;
  fifthMidi: number;
  octaveBassMidi: number;
  rhNotes: number[]; // sorted low-to-high
  inversionName: 'Root' | '1st Inv' | '2nd Inv';
  sharedNoteNames: string[];
}

const NOTE_NAME_TO_PC: Record<string, number> = {
  C: 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11,
};

const PC_TO_DISPLAY = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export function getChordFormula(quality: ChordQualityId): ChordFormulaDef {
  return CHORD_FORMULAS.find((f) => f.id === quality) ?? CHORD_FORMULAS[0];
}

export function buildChordVoicing(
  rootMidi: number,
  quality: ChordQualityId,
  inversion: 0 | 1 | 2 = 0
): number[] {
  const formula = getChordFormula(quality);
  const notes = formula.intervalsFromRoot.map((iv) => rootMidi + iv);
  for (let i = 0; i < inversion && i < notes.length; i++) {
    notes[i] += 12;
  }
  return notes.sort((a, b) => a - b);
}

/**
 * Parses a freeform lead-sheet chord string (e.g. "C G Am F", "Am | G | F | E", "C G/B Am Fmaj7")
 * into playable chord objects.
 */
export function parseChordChartText(input: string): ParsedChordSymbol[] {
  const tokens = input
    .replace(/[|,\-–—→]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const parsed: ParsedChordSymbol[] = [];
  for (const raw of tokens) {
    const clean = raw.replace(/♭/g, 'b').replace(/♯/g, '#');
    const match = clean.match(/^([A-Ga-g])([#b]?)(.*?)(?:\/([A-Ga-g][#b]?))?$/);
    if (!match) continue;

    const rootKey = `${match[1].toUpperCase()}${match[2] === 'b' ? 'B' : match[2]}`;
    const rootPc = NOTE_NAME_TO_PC[rootKey];
    if (rootPc === undefined) continue;

    const qualStr = (match[3] ?? '').toLowerCase();
    let quality: ChordQualityId = 'maj';
    if (qualStr.includes('maj7') || qualStr === 'Δ7' || qualStr === 'm7+' || match[3]?.includes('M7')) {
      quality = 'maj7';
    } else if (qualStr.includes('dim') || qualStr.includes('°')) {
      quality = 'dim';
    } else if (qualStr.includes('sus2')) {
      quality = 'sus2';
    } else if (qualStr.includes('sus4') || qualStr === 'sus') {
      quality = 'sus4';
    } else if (qualStr === 'm7' || qualStr === 'min7' || qualStr === '-7') {
      quality = 'min7';
    } else if (qualStr === 'm' || qualStr === 'min' || qualStr === '-') {
      quality = 'min';
    } else if (qualStr === '7' || qualStr.includes('dom7')) {
      quality = 'dom7';
    }

    let bassPc: number | undefined;
    if (match[4]) {
      const bassKey = `${match[4][0].toUpperCase()}${match[4][1] === 'b' ? 'B' : match[4][1] ?? ''}`;
      bassPc = NOTE_NAME_TO_PC[bassKey];
    }

    const displayRoot = PC_TO_DISPLAY[rootPc];
    const displaySuffix = getChordFormula(quality).suffix;
    const displayBass = bassPc !== undefined ? `/${PC_TO_DISPLAY[bassPc]}` : '';
    parsed.push({
      symbol: `${displayRoot}${displaySuffix}${displayBass}`,
      rootPc,
      quality,
      bassPc,
    });
  }

  return parsed.slice(0, 12);
}

/**
 * Smooth Voice-Leading Engine:
 * Automatically chooses Root, 1st Inversion, or 2nd Inversion for each chord so shared notes
 * stay anchored under the right hand and average finger travel stays minimal (Piano-in-21-Days style!).
 */
export function voiceChordProgression(
  chords: ParsedChordSymbol[],
  useSmoothInversions: boolean
): { voiced: VoicedChord[]; rootPositionTravel: number; smoothTravel: number } {
  const voiced: VoicedChord[] = [];
  let prevCenter = 64; // E4 comfortable right-hand center
  let prevNotes: number[] = [];

  const getBassMidi = (pc: number) => {
    // Keep LH bass comfortable in F2 (41) .. E3 (52)
    let midi = 36 + pc;
    if (midi < 41) midi += 12;
    if (midi > 52) midi -= 12;
    return midi;
  };

  const getCandidates = (chord: ParsedChordSymbol): { notes: number[]; inv: 'Root' | '1st Inv' | '2nd Inv' }[] => {
    const baseRoot = 60 + chord.rootPc;
    const rootsToTry = [baseRoot - 12, baseRoot];
    const out: { notes: number[]; inv: 'Root' | '1st Inv' | '2nd Inv' }[] = [];
    const invNames: ('Root' | '1st Inv' | '2nd Inv')[] = ['Root', '1st Inv', '2nd Inv'];

    for (const r of rootsToTry) {
      ([0, 1, 2] as const).forEach((invIdx) => {
        const notes = buildChordVoicing(r, chord.quality, invIdx);
        // Keep RH voicing strictly inside G3 (55) .. G5 (79) for crisp clarity
        if (notes[0] >= 55 && notes[notes.length - 1] <= 76) {
          out.push({ notes, inv: invNames[invIdx] });
        }
      });
    }
    if (out.length === 0) {
      const fallbackRoot = baseRoot > 67 ? baseRoot - 12 : baseRoot;
      out.push({ notes: buildChordVoicing(fallbackRoot, chord.quality, 0), inv: 'Root' });
    }
    return out;
  };

  let smoothTravel = 0;
  let rootPositionTravel = 0;
  let prevRootCenter = 64;

  chords.forEach((chord, idx) => {
    const bassMidi = getBassMidi(chord.bassPc ?? chord.rootPc);
    const fifthMidi = bassMidi + 7;
    const octaveBassMidi = bassMidi + 12;

    // Reference root-position voicing for comparison
    const rootBase = 60 + chord.rootPc > 69 ? 48 + chord.rootPc : 60 + chord.rootPc;
    const rootNotes = buildChordVoicing(rootBase, chord.quality, 0);
    const rootCenter = rootNotes.reduce((a, b) => a + b, 0) / rootNotes.length;
    if (idx > 0) {
      rootPositionTravel += Math.abs(rootCenter - prevRootCenter);
    }
    prevRootCenter = rootCenter;

    let chosen: { notes: number[]; inv: 'Root' | '1st Inv' | '2nd Inv' };
    if (!useSmoothInversions) {
      chosen = { notes: rootNotes, inv: 'Root' };
    } else if (idx === 0) {
      // Pick closest root position to middle C4–G4 for chord 1
      const candidates = getCandidates(chord).filter((c) => c.inv === 'Root');
      chosen =
        candidates.sort(
          (a, b) =>
            Math.abs(a.notes.reduce((s, n) => s + n, 0) / a.notes.length - 64) -
            Math.abs(b.notes.reduce((s, n) => s + n, 0) / b.notes.length - 64)
        )[0] ?? { notes: rootNotes, inv: 'Root' };
    } else {
      const candidates = getCandidates(chord);
      chosen = candidates.sort((a, b) => {
        const distA =
          Math.abs(a.notes.reduce((s, n) => s + n, 0) / a.notes.length - prevCenter) -
          a.notes.filter((n) => prevNotes.includes(n)).length * 1.4;
        const distB =
          Math.abs(b.notes.reduce((s, n) => s + n, 0) / b.notes.length - prevCenter) -
          b.notes.filter((n) => prevNotes.includes(n)).length * 1.4;
        return distA - distB;
      })[0];
    }

    const center = chosen.notes.reduce((s, n) => s + n, 0) / chosen.notes.length;
    if (idx > 0) {
      smoothTravel += Math.abs(center - prevCenter);
    }

    const sharedNoteNames =
      idx === 0
        ? []
        : chosen.notes
            .filter((n) => prevNotes.includes(n))
            .map((n) => midiToNoteName(n).replace(/\d/g, ''));

    voiced.push({
      symbol: chord.symbol,
      bassMidi,
      fifthMidi,
      octaveBassMidi,
      rhNotes: chosen.notes,
      inversionName: chosen.inv,
      sharedNoteNames,
    });

    prevCenter = center;
    prevNotes = chosen.notes;
  });

  return {
    voiced,
    rootPositionTravel: Math.round(rootPositionTravel),
    smoothTravel: Math.round(smoothTravel),
  };
}

function assignRhChordFingers(notes: number[]): NoteSpec[] {
  const fingers: (1 | 2 | 3 | 4 | 5)[] =
    notes.length === 4 ? [1, 2, 3, 5] : notes.length === 3 ? [1, 3, 5] : [1, 5];
  return notes.map((midi, i) => ({
    midi,
    hand: 'right' as const,
    finger: fingers[Math.min(i, fingers.length - 1)],
  }));
}

/**
 * Generates a full interactive two-hand PracticeStudio Lesson from ANY chord chart,
 * accompaniment pattern, smooth voice-leading mode, and sustain-pedal coaching toggle!
 */
export function buildLeadSheetArrangementLesson(options: {
  id?: string;
  title: string;
  subtitle: string;
  chords: ParsedChordSymbol[];
  pattern: AccompanimentPatternId;
  useSmoothInversions: boolean;
  pedalCoaching: boolean;
  tempoBpm?: number;
  stageId?: number;
  isDrill?: boolean;
  tip?: string;
}): Lesson {
  const {
    id,
    title,
    subtitle,
    chords,
    pattern,
    useSmoothInversions,
    pedalCoaching,
    stageId = 4,
    isDrill = true,
    tip,
  } = options;

  const patternDef =
    ACCOMPANIMENT_PATTERNS.find((p) => p.id === pattern) ?? ACCOMPANIMENT_PATTERNS[0];
  const { voiced } = voiceChordProgression(
    chords.length > 0 ? chords : parseChordChartText('C G Am F'),
    useSmoothInversions
  );

  const steps: LessonStep[] = [];
  let beat = 0;
  const beatsPerBar = patternDef.timeSignature[0];

  voiced.forEach((c, idx) => {
    const m = idx + 1;
    const rhChordSpecs = assignRhChordFingers(c.rhNotes);
    const invTag = useSmoothInversions && c.inversionName !== 'Root' ? ` (${c.inversionName})` : '';
    const pedalTag = pedalCoaching ? (idx === 0 ? ' · Pedal ↓' : ' · Pedal ↑↓') : '';
    const barCue = `${c.symbol}${invTag}${pedalTag}`;
    const topNote = c.rhNotes[c.rhNotes.length - 1];
    const midNote = c.rhNotes[Math.min(1, c.rhNotes.length - 1)];
    const lowNote = c.rhNotes[0];

    if (pattern === 'block') {
      steps.push({
        id: `ls-${idx}-b1`,
        beat,
        duration: 2,
        measure: m,
        notes: [{ midi: c.bassMidi, hand: 'left', finger: 5 }, ...rhChordSpecs],
        cue: barCue,
      });
      beat += 2;
      steps.push({
        id: `ls-${idx}-b3`,
        beat,
        duration: 2,
        measure: m,
        notes: rhChordSpecs,
        cue: `${c.symbol} pulse`,
      });
      beat += 2;
    } else if (pattern === 'ballad-broken') {
      const seq = [lowNote, midNote, topNote, midNote];
      const fings: (1 | 3 | 5)[] = [1, 3, 5, 3];
      seq.forEach((n, bi) => {
        steps.push({
          id: `ls-${idx}-bb-${bi}`,
          beat,
          duration: 1,
          measure: m,
          notes:
            bi === 0
              ? [
                  { midi: c.bassMidi, hand: 'left', finger: 5 },
                  { midi: n, hand: 'right', finger: fings[bi] },
                ]
              : [{ midi: n, hand: 'right', finger: fings[bi] }],
          cue: bi === 0 ? barCue : undefined,
        });
        beat += 1;
      });
    } else if (pattern === 'pop-syncopation') {
      // Modern pop push: Beat 1 (1.5) -> Beat 2.5 (1.5) -> Beat 4 (1)
      steps.push({
        id: `ls-${idx}-ps1`,
        beat,
        duration: 1.5,
        measure: m,
        notes: [{ midi: c.bassMidi, hand: 'left', finger: 5 }, ...rhChordSpecs],
        cue: barCue,
      });
      beat += 1.5;
      steps.push({
        id: `ls-${idx}-ps2`,
        beat,
        duration: 1.5,
        measure: m,
        notes: rhChordSpecs,
        cue: 'Syncopated push',
      });
      beat += 1.5;
      steps.push({
        id: `ls-${idx}-ps3`,
        beat,
        duration: 1,
        measure: m,
        notes: [{ midi: c.fifthMidi, hand: 'left', finger: 1 }, ...rhChordSpecs],
        cue: undefined,
      });
      beat += 1;
    } else if (pattern === 'lh-fifth-pulse') {
      // Expansive LH Root -> 5th -> Octave -> 5th while RH anchors harmony on Beat 1 & 3
      const lhSeq = [
        { midi: c.bassMidi, finger: 5 as const },
        { midi: c.fifthMidi, finger: 2 as const },
        { midi: c.octaveBassMidi, finger: 1 as const },
        { midi: c.fifthMidi, finger: 2 as const },
      ];
      lhSeq.forEach((lhN, bi) => {
        steps.push({
          id: `ls-${idx}-lh5-${bi}`,
          beat,
          duration: 1,
          measure: m,
          notes:
            bi === 0
              ? [{ midi: lhN.midi, hand: 'left', finger: lhN.finger }, ...rhChordSpecs]
              : bi === 2
                ? [{ midi: lhN.midi, hand: 'left', finger: lhN.finger }, { midi: topNote, hand: 'right', finger: 5 }]
                : [{ midi: lhN.midi, hand: 'left', finger: lhN.finger }],
          cue: bi === 0 ? barCue : bi === 2 ? 'LH Octave' : undefined,
        });
        beat += 1;
      });
    } else if (pattern === 'arpeggio-flow') {
      // Seamless rising two-hand cinematic wave: LH Root -> LH 5th -> RH Low -> RH Mid -> RH Top -> RH Mid
      const wave: { note: NoteSpec; dur: number }[] = [
        { note: { midi: c.bassMidi, hand: 'left', finger: 5 }, dur: 0.5 },
        { note: { midi: c.fifthMidi, hand: 'left', finger: 2 }, dur: 0.5 },
        { note: { midi: c.octaveBassMidi, hand: 'left', finger: 1 }, dur: 0.5 },
        { note: { midi: lowNote, hand: 'right', finger: 1 }, dur: 0.5 },
        { note: { midi: midNote, hand: 'right', finger: 3 }, dur: 1 },
        { note: { midi: topNote, hand: 'right', finger: 5 }, dur: 1 },
      ];
      wave.forEach((item, wi) => {
        steps.push({
          id: `ls-${idx}-af-${wi}`,
          beat,
          duration: item.dur,
          measure: m,
          notes: [item.note],
          cue: wi === 0 ? barCue : undefined,
        });
        beat += item.dur;
      });
    } else if (pattern === 'bollywood-keherwa') {
      // Iconic Bollywood acoustic pulse: Bass+Chord (1.5) -> Bass (0.5) -> Chord (1) -> Top shimmer (1)
      steps.push({
        id: `ls-${idx}-bk1`,
        beat,
        duration: 1.5,
        measure: m,
        notes: [{ midi: c.bassMidi, hand: 'left', finger: 5 }, ...rhChordSpecs],
        cue: barCue,
      });
      beat += 1.5;
      steps.push({
        id: `ls-${idx}-bk2`,
        beat,
        duration: 0.5,
        measure: m,
        notes: [{ midi: c.fifthMidi, hand: 'left', finger: 1 }],
      });
      beat += 0.5;
      steps.push({
        id: `ls-${idx}-bk3`,
        beat,
        duration: 1,
        measure: m,
        notes: rhChordSpecs,
        cue: 'Keherwa lift',
      });
      beat += 1;
      steps.push({
        id: `ls-${idx}-bk4`,
        beat,
        duration: 1,
        measure: m,
        notes: [
          { midi: c.bassMidi, hand: 'left', finger: 5 },
          { midi: topNote, hand: 'right', finger: 5 },
        ],
      });
      beat += 1;
    } else if (pattern === 'waltz') {
      steps.push({
        id: `ls-${idx}-w1`,
        beat,
        duration: 1,
        measure: m,
        notes: [{ midi: c.bassMidi, hand: 'left', finger: 5 }],
        cue: barCue,
      });
      beat += 1;
      for (let b = 2; b <= 3; b++) {
        steps.push({
          id: `ls-${idx}-w${b}`,
          beat,
          duration: 1,
          measure: m,
          notes: rhChordSpecs,
          cue: b === 2 ? '2' : '3',
        });
        beat += 1;
      }
    } else {
      // melody-over-chords: LH holds Root+5th while RH sings chord tones & passing sparkle
      const melodyRun = [topNote, midNote, topNote, topNote + 2 <= 79 ? topNote + 2 : lowNote + 12];
      const fings: (1 | 3 | 4 | 5)[] = [4, 1, 4, 5];
      melodyRun.forEach((mNote, bi) => {
        steps.push({
          id: `ls-${idx}-mc-${bi}`,
          beat,
          duration: 1,
          measure: m,
          notes:
            bi === 0
              ? [
                  { midi: c.bassMidi, hand: 'left', finger: 5 },
                  { midi: c.fifthMidi, hand: 'left', finger: 1 },
                  { midi: mNote, hand: 'right', finger: fings[bi] },
                ]
              : [{ midi: mNote, hand: 'right', finger: fings[bi] }],
          cue: bi === 0 ? barCue : undefined,
        });
        beat += 1;
      });
    }
  });

  // Home resolution bar
  const home = voiced[0];
  steps.push({
    id: 'ls-home-resolve',
    beat,
    duration: beatsPerBar,
    measure: voiced.length + 1,
    notes: [
      { midi: home.bassMidi, hand: 'left', finger: 5 },
      ...assignRhChordFingers(home.rhNotes),
    ],
    cue: `Resolve on ${home.symbol}${pedalCoaching ? ' · Pedal ↑↓' : ''}`,
  });

  const allMidis = steps.flatMap((s) => s.notes.map((n) => n.midi));
  const minMidi = Math.max(36, Math.min(...allMidis) - 2);
  const maxMidi = Math.min(84, Math.max(...allMidis) + 2);

  return {
    id:
      id ??
      `lead-sheet-${chords.map((c) => c.symbol).join('-')}-${pattern}-${useSmoothInversions ? 'inv' : 'root'}`,
    stageId,
    orderInStage: 90,
    title,
    subtitle,
    description: `${patternDef.feel}. ${
      useSmoothInversions
        ? 'Uses smooth voice-leading inversions so your right hand barely moves between chords.'
        : 'Uses root-position chord shapes to lock in chord recognition.'
    }`,
    tempoBpm: options.tempoBpm ?? patternDef.defaultBpm,
    timeSignature: patternDef.timeSignature,
    range: [minMidi, maxMidi],
    defaultHands: 'both',
    difficulty: pattern === 'block' || pattern === 'waltz' ? 'Easy' : 'Medium',
    isDrill,
    tip:
      tip ??
      (pedalCoaching
        ? 'Lift and re-press your sustain pedal RIGHT ON Beat 1 of each new chord so harmonies sound lush without blurring!'
        : 'Keep shared notes anchored under your fingers when switching chords.'),
    steps,
  };
}

/**
 * 12 dedicated interactive Chord-First Bootcamp lessons powering the 21-Day Pop & Chords Fast Track.
 * Every lesson launches directly in PracticeStudio with real MIDI/Mic/Touch evaluation.
 */
export const CHORD_FAST_TRACK_LESSONS: Lesson[] = [
  // Day 1: Major Triad 4+3 Formula (C, F, G, D)
  {
    id: 'chord21-day1-major-formula',
    stageId: 4,
    orderInStage: 101,
    title: 'Day 1: Major Chord Formula (4 + 3)',
    subtitle: 'Build C, F, G, and D Major instantly using the 4+3 half-step rule',
    description:
      'Skip memorizing charts! Pick any root key, count 4 half-steps up, then 3 half-steps up — you can instantly build all 12 Major chords on Earth.',
    tempoBpm: 68,
    timeSignature: [4, 4],
    range: [55, 76],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Count every single white AND black key: C → (+4) E → (+3) G. Try D Major too: D → (+4) F♯ → (+3) A!',
    steps: [
      { id: 'c21-1-1', beat: 0, duration: 2, measure: 1, notes: [{ midi: 60, hand: 'right', finger: 1 }, { midi: 64, hand: 'right', finger: 3 }, { midi: 67, hand: 'right', finger: 5 }], cue: 'C Major (C +4 E +3 G)' },
      { id: 'c21-1-2', beat: 2, duration: 2, measure: 1, notes: [{ midi: 60, hand: 'right', finger: 1 }, { midi: 64, hand: 'right', finger: 3 }, { midi: 67, hand: 'right', finger: 5 }], cue: 'C Major' },
      { id: 'c21-1-3', beat: 4, duration: 2, measure: 2, notes: [{ midi: 65, hand: 'right', finger: 1 }, { midi: 69, hand: 'right', finger: 3 }, { midi: 72, hand: 'right', finger: 5 }], cue: 'F Major (F +4 A +3 C)' },
      { id: 'c21-1-4', beat: 6, duration: 2, measure: 2, notes: [{ midi: 65, hand: 'right', finger: 1 }, { midi: 69, hand: 'right', finger: 3 }, { midi: 72, hand: 'right', finger: 5 }], cue: 'F Major' },
      { id: 'c21-1-5', beat: 8, duration: 2, measure: 3, notes: [{ midi: 67, hand: 'right', finger: 1 }, { midi: 71, hand: 'right', finger: 3 }, { midi: 74, hand: 'right', finger: 5 }], cue: 'G Major (G +4 B +3 D)' },
      { id: 'c21-1-6', beat: 10, duration: 2, measure: 3, notes: [{ midi: 67, hand: 'right', finger: 1 }, { midi: 71, hand: 'right', finger: 3 }, { midi: 74, hand: 'right', finger: 5 }], cue: 'G Major' },
      { id: 'c21-1-7', beat: 12, duration: 2, measure: 4, notes: [{ midi: 62, hand: 'right', finger: 1 }, { midi: 66, hand: 'right', finger: 3 }, { midi: 69, hand: 'right', finger: 5 }], cue: 'D Major (D +4 F♯ +3 A)' },
      { id: 'c21-1-8', beat: 14, duration: 2, measure: 4, notes: [{ midi: 60, hand: 'right', finger: 1 }, { midi: 64, hand: 'right', finger: 3 }, { midi: 67, hand: 'right', finger: 5 }], cue: 'Resolve on C Major' },
    ],
  },

  // Day 2: Minor Triad 3+4 Formula (Am, Dm, Em)
  {
    id: 'chord21-day2-minor-formula',
    stageId: 4,
    orderInStage: 102,
    title: 'Day 2: Minor Chord Formula (3 + 4)',
    subtitle: 'Flip any Major chord into soulful Minor by dropping the middle key 1 half-step',
    description:
      'Learn the 3+4 minor formula (Am, Dm, Em, Cm) and hear the instant emotional shift from bright Major to warm Minor.',
    tempoBpm: 68,
    timeSignature: [4, 4],
    range: [55, 76],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Major = 4+3, Minor = 3+4. Only the middle finger moves down 1 key!',
    steps: [
      { id: 'c21-2-1', beat: 0, duration: 2, measure: 1, notes: [{ midi: 60, hand: 'right', finger: 1 }, { midi: 64, hand: 'right', finger: 3 }, { midi: 67, hand: 'right', finger: 5 }], cue: 'C Major (4+3)' },
      { id: 'c21-2-2', beat: 2, duration: 2, measure: 1, notes: [{ midi: 60, hand: 'right', finger: 1 }, { midi: 63, hand: 'right', finger: 3 }, { midi: 67, hand: 'right', finger: 5 }], cue: 'C Minor (drop E → E♭)' },
      { id: 'c21-2-3', beat: 4, duration: 2, measure: 2, notes: [{ midi: 69, hand: 'right', finger: 1 }, { midi: 72, hand: 'right', finger: 3 }, { midi: 76, hand: 'right', finger: 5 }], cue: 'A Minor (A +3 C +4 E)' },
      { id: 'c21-2-4', beat: 6, duration: 2, measure: 2, notes: [{ midi: 62, hand: 'right', finger: 1 }, { midi: 65, hand: 'right', finger: 3 }, { midi: 69, hand: 'right', finger: 5 }], cue: 'D Minor (D +3 F +4 A)' },
      { id: 'c21-2-5', beat: 8, duration: 2, measure: 3, notes: [{ midi: 64, hand: 'right', finger: 1 }, { midi: 67, hand: 'right', finger: 3 }, { midi: 71, hand: 'right', finger: 5 }], cue: 'E Minor (E +3 G +4 B)' },
      { id: 'c21-2-6', beat: 10, duration: 2, measure: 3, notes: [{ midi: 69, hand: 'right', finger: 1 }, { midi: 72, hand: 'right', finger: 3 }, { midi: 76, hand: 'right', finger: 5 }], cue: 'A Minor' },
      { id: 'c21-2-7', beat: 12, duration: 4, measure: 4, notes: [{ midi: 60, hand: 'right', finger: 1 }, { midi: 64, hand: 'right', finger: 3 }, { midi: 67, hand: 'right', finger: 5 }], cue: 'Home on C Major' },
    ],
  },

  // Day 3: The 4 Magic Pop Chords (C – G – Am – F) Block Pulse
  buildLeadSheetArrangementLesson({
    id: 'chord21-day3-four-magic-chords',
    title: 'Day 3: The 4 Magic Chords (C–G–Am–F)',
    subtitle: 'Unlock 50+ hit Pop & Bollywood songs in your very first week',
    chords: parseChordChartText('C G Am F'),
    pattern: 'block',
    useSmoothInversions: false,
    pedalCoaching: false,
    tempoBpm: 72,
    isDrill: false,
    tip: 'Play LH root bass on Beat 1 and pulse RH chords on Beats 1 and 3 — you are already playing real pop piano!',
  }),

  // Day 5: First 4-Chord Ballad Broken Pattern (C – G – Am – F)
  buildLeadSheetArrangementLesson({
    id: 'chord21-day5-broken-chord-ballad',
    title: 'Day 5: Broken-Chord Ballad Flow',
    subtitle: 'Turn static block chords into a flowing 4-beat ballad accompaniment',
    chords: parseChordChartText('C G Am F'),
    pattern: 'ballad-broken',
    useSmoothInversions: false,
    pedalCoaching: false,
    tempoBpm: 74,
    isDrill: false,
    tip: 'Roll thumb–middle–pinky–middle (1–3–5–3) smoothly while your left hand holds the bass root for all 4 beats.',
  }),

  // Day 8: Smooth Voice-Leading Inversions (C -> G 1st Inv -> Am -> F 2nd Inv)
  buildLeadSheetArrangementLesson({
    id: 'chord21-day8-smooth-inversions',
    title: 'Day 8: Smooth Chord Inversions',
    subtitle: 'Stop jumping your hand! Keep common notes anchored across C–G–Am–F',
    chords: parseChordChartText('C G Am F'),
    pattern: 'block',
    useSmoothInversions: true,
    pedalCoaching: false,
    tempoBpm: 74,
    isDrill: false,
    tip: 'Notice how G (B–D–G) keeps G right under your pinky, and F (C–F–A) keeps C right under your thumb — almost zero hand jumping!',
  }),

  // Day 9: Sustain Pedal Clean-Change Clinic
  buildLeadSheetArrangementLesson({
    id: 'chord21-day9-pedal-clinic',
    title: 'Day 9: Sustain Pedal Clean-Change Clinic',
    subtitle: 'Master the Pedal Lift & Re-Press (↑↓) on every chord change so harmonies never blur',
    chords: parseChordChartText('C G Am F C G F C'),
    pattern: 'block',
    useSmoothInversions: true,
    pedalCoaching: true,
    tempoBpm: 68,
    isDrill: false,
    tip: 'Rule of Gold: Press the new chord, quickly LIFT your heel up and press RIGHT BACK DOWN on Beat 1 ("syncopated pedaling").',
  }),

  // Day 11: LH Root–Fifth–Octave Expansive Ballad Pattern
  buildLeadSheetArrangementLesson({
    id: 'chord21-day11-lh-fifth-octave',
    title: 'Day 11: LH Root–5th–Octave Power Pulse',
    subtitle: 'Sound like a pro accompanist with wide left-hand 1–5–8 waves',
    chords: parseChordChartText('C G Am F'),
    pattern: 'lh-fifth-pulse',
    useSmoothInversions: true,
    pedalCoaching: true,
    tempoBpm: 76,
    isDrill: false,
    tip: 'Pivot gently over finger 2 (the 5th) as your left hand opens from pinky (root) to thumb (octave).',
  }),

  // Day 12: Modern Pop Syncopation Groove
  buildLeadSheetArrangementLesson({
    id: 'chord21-day12-pop-syncopation',
    title: 'Day 12: Modern Pop Syncopation Groove',
    subtitle: 'Add the signature 1 · 2-and · 4 push used in Adele, Coldplay & Ed Sheeran hits',
    chords: parseChordChartText('Am F C G'),
    pattern: 'pop-syncopation',
    useSmoothInversions: true,
    pedalCoaching: true,
    tempoBpm: 82,
    isDrill: false,
    tip: 'Count "1 - 2 - AND - 3 - 4" aloud so the middle push lands squarely on the "AND" of Beat 2!',
  }),

  // Day 14: Flowing Two-Hand Arpeggio Wave
  buildLeadSheetArrangementLesson({
    id: 'chord21-day14-arpeggio-wave',
    title: 'Day 14: Flowing Two-Hand Arpeggio Wave',
    subtitle: 'Connect LH 1–5–8 straight into RH broken chords for lush cinematic ballads',
    chords: parseChordChartText('Am F C G'),
    pattern: 'arpeggio-flow',
    useSmoothInversions: true,
    pedalCoaching: true,
    tempoBpm: 72,
    isDrill: false,
    tip: 'Hand off the wave seamlessly from Left Hand thumb to Right Hand thumb while the sustain pedal connects all 6 notes.',
  }),

  // Day 16: Lush 7th & Sus Color Chords
  buildLeadSheetArrangementLesson({
    id: 'chord21-day16-seventh-sus-colors',
    title: 'Day 16: Lush Maj7, m7 & Sus2 Color Chords',
    subtitle: 'Upgrade plain triads into dreamy modern pop, lo-fi & film harmony',
    chords: parseChordChartText('Cmaj7 Gsus4 Am7 Fmaj7'),
    pattern: 'ballad-broken',
    useSmoothInversions: true,
    pedalCoaching: true,
    tempoBpm: 72,
    isDrill: false,
    tip: 'Adding just ONE color note (7th or Sus2/4) transforms basic beginner chords into studio-record piano.',
  }),

  // Day 18: Bollywood Andalusian Groove (Am – G – F – E)
  buildLeadSheetArrangementLesson({
    id: 'chord21-day18-bollywood-keherwa',
    title: 'Day 18: Bollywood Chord Chart (Am–G–F–E)',
    subtitle: 'Master the iconic Hindi film progression with a Keherwa acoustic groove',
    chords: parseChordChartText('Am G F E'),
    pattern: 'bollywood-keherwa',
    useSmoothInversions: true,
    pedalCoaching: true,
    tempoBpm: 84,
    isDrill: false,
    tip: 'Notice the dramatic Major E chord (E–G♯–B) on bar 4 — it pulls magnetically back to Am just like classic Arijit & AR Rahman ballads!',
  }),

  // Day 20: Playing Melody + Chords Together
  buildLeadSheetArrangementLesson({
    id: 'chord21-day20-melody-over-chords',
    title: 'Day 20: Melody + Chords Together',
    subtitle: 'Anchor LH harmony while your RH sings an expressive top melody',
    chords: parseChordChartText('C G Am F'),
    pattern: 'melody-over-chords',
    useSmoothInversions: true,
    pedalCoaching: true,
    tempoBpm: 76,
    isDrill: false,
    tip: 'Play the left-hand Root+5th gently (mp) so your right-hand melody sparkles clearly on top.',
  }),
];

export interface LeadSheetPresetDef {
  id: string;
  name: string;
  numerals: string;
  chart: string;
  feel: string;
  recommendedPattern: AccompanimentPatternId;
}

export const LEAD_SHEET_PRESETS: LeadSheetPresetDef[] = [
  {
    id: 'pop-axis',
    name: 'Pop Axis (4 Magic Chords)',
    numerals: 'I – V – vi – IV',
    chart: 'C G Am F',
    feel: 'Let It Be, Someone Like You, Kal Ho Naa Ho',
    recommendedPattern: 'ballad-broken',
  },
  {
    id: 'emotional-minor',
    name: 'Emotional Ballad',
    numerals: 'vi – IV – I – V',
    chart: 'Am F C G',
    feel: 'All of Me, Apologize, Modern Film Themes',
    recommendedPattern: 'pop-syncopation',
  },
  {
    id: 'bollywood-andalusian',
    name: 'Bollywood Classic',
    numerals: 'vi – V – IV – III',
    chart: 'Am G F E',
    feel: 'Gulabi Aankhen, Tum Hi Ho, Acoustic Hindi Hits',
    recommendedPattern: 'bollywood-keherwa',
  },
  {
    id: 'fifties-ballad',
    name: 'Evergreen Ballad',
    numerals: 'I – vi – IV – V',
    chart: 'C Am F G',
    feel: 'Stand By Me, Perfect, Classic Love Songs',
    recommendedPattern: 'waltz',
  },
  {
    id: 'dreamy-modern',
    name: 'Lush Pop & Lo-Fi',
    numerals: 'Imaj7 – Vsus4 – vim7 – IVmaj7',
    chart: 'Cmaj7 Gsus4 Am7 Fmaj7',
    feel: 'Coldplay, Lo-Fi Chill & Modern Studio Pop',
    recommendedPattern: 'arpeggio-flow',
  },
  {
    id: 'jazz-turnaround',
    name: 'Smooth Jazz Cadence',
    numerals: 'iim7 – V7 – Imaj7 – vim7',
    chart: 'Dm7 G7 Cmaj7 Am7',
    feel: 'Coffeehouse Jazz & Lounge Standards',
    recommendedPattern: 'block',
  },
];
