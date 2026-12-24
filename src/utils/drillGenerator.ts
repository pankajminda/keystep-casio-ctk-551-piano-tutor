import { Hand, HandFilter, LearnerStore, Lesson, LessonStep, NoteSpec } from '../types/music';
import { midiToNoteName } from './musicTheory';

export type DrillCategory = 'sightReading' | 'fingerAgility' | 'chordTransitions' | 'adaptive';
export type DrillKeySig = 'C Major' | 'G Major (1♯)' | 'F Major (1♭)' | 'A Minor';
export type DrillComplexity = 'beginner' | 'developing' | 'twoHand';
export type ChordStyle = 'block' | 'inversions' | 'broken';

export interface DrillConfig {
  category: DrillCategory;
  keySignature: DrillKeySig;
  hand: HandFilter;
  complexity: DrillComplexity;
  chordStyle: ChordStyle;
  stepCount: 12 | 20 | 28;
  seed?: number;
}

/** Deterministic PRNG (Mulberry32) so Daily Drills refresh cleanly each calendar day or on-demand. */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailySeed(salt = 0): number {
  const now = new Date();
  const base = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  return base * 31 + salt * 997;
}

interface ScaleDef {
  rightNotes: number[]; // 1-octave scale in treble register
  leftNotes: number[]; // 1-octave scale in bass register
  preferFlat: boolean;
  chords: {
    name: string;
    block: number[];
    inversion: number[];
    broken: number[];
  }[];
}

const SCALE_DEFS: Record<DrillKeySig, ScaleDef> = {
  'C Major': {
    rightNotes: [60, 62, 64, 65, 67, 69, 71, 72],
    leftNotes: [48, 50, 52, 53, 55, 57, 59, 60],
    preferFlat: false,
    chords: [
      { name: 'C', block: [48, 52, 55], inversion: [48, 52, 55], broken: [48, 52, 55, 52] },
      { name: 'F', block: [53, 57, 60], inversion: [48, 53, 57], broken: [53, 57, 60, 57] },
      { name: 'G', block: [55, 59, 62], inversion: [47, 50, 55], broken: [55, 59, 62, 59] },
      { name: 'Am', block: [57, 60, 64], inversion: [48, 52, 57], broken: [57, 60, 64, 60] },
      { name: 'Dm', block: [50, 53, 57], inversion: [50, 53, 57], broken: [50, 53, 57, 53] },
    ],
  },
  'G Major (1♯)': {
    rightNotes: [67, 69, 71, 72, 74, 76, 78, 79],
    leftNotes: [43, 45, 47, 48, 50, 52, 54, 55],
    preferFlat: false,
    chords: [
      { name: 'G', block: [55, 59, 62], inversion: [50, 55, 59], broken: [55, 59, 62, 59] },
      { name: 'C', block: [48, 52, 55], inversion: [48, 52, 55], broken: [48, 52, 55, 52] },
      { name: 'D', block: [50, 54, 57], inversion: [50, 54, 57], broken: [50, 54, 57, 54] },
      { name: 'Em', block: [52, 55, 59], inversion: [52, 55, 59], broken: [52, 55, 59, 55] },
    ],
  },
  'F Major (1♭)': {
    rightNotes: [65, 67, 69, 70, 72, 74, 76, 77],
    leftNotes: [41, 43, 45, 46, 48, 50, 52, 53],
    preferFlat: true,
    chords: [
      { name: 'F', block: [53, 57, 60], inversion: [53, 57, 60], broken: [53, 57, 60, 57] },
      { name: 'Bb', block: [46, 50, 53], inversion: [50, 53, 58], broken: [46, 50, 53, 50] },
      { name: 'C', block: [48, 52, 55], inversion: [52, 55, 60], broken: [48, 52, 55, 52] },
      { name: 'Dm', block: [50, 53, 57], inversion: [50, 53, 57], broken: [50, 53, 57, 53] },
    ],
  },
  'A Minor': {
    rightNotes: [57, 59, 60, 62, 64, 65, 67, 69],
    leftNotes: [45, 47, 48, 50, 52, 53, 55, 57],
    preferFlat: false,
    chords: [
      { name: 'Am', block: [57, 60, 64], inversion: [48, 52, 57], broken: [57, 60, 64, 60] },
      { name: 'Dm', block: [50, 53, 57], inversion: [50, 53, 57], broken: [50, 53, 57, 53] },
      { name: 'Em', block: [52, 55, 59], inversion: [52, 55, 59], broken: [52, 55, 59, 55] },
      { name: 'F', block: [53, 57, 60], inversion: [53, 57, 60], broken: [53, 57, 60, 57] },
      { name: 'G', block: [55, 59, 62], inversion: [50, 55, 59], broken: [55, 59, 62, 59] },
    ],
  },
};

function assignFinger(scaleIndex: number, hand: Hand): 1 | 2 | 3 | 4 | 5 {
  const clamped = Math.max(0, Math.min(7, scaleIndex));
  if (hand === 'right') {
    const map: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5, 3, 4, 5];
    return map[clamped];
  }
  const map: (1 | 2 | 3 | 4 | 5)[] = [5, 4, 3, 2, 1, 3, 2, 1];
  return map[clamped];
}

function makeSteps(prefix: string, raw: { dur: number; notes: NoteSpec[]; cue?: string }[]): LessonStep[] {
  let beat = 0;
  return raw.map((r, i) => {
    const step: LessonStep = {
      id: `${prefix}-s${i}`,
      beat,
      duration: r.dur,
      measure: Math.floor(beat / 4) + 1,
      notes: r.notes,
      cue: r.cue,
    };
    beat += r.dur;
    return step;
  });
}

function buildSightReadingDrill(config: DrillConfig, rand: () => number, seed: number): Lesson {
  const scale = SCALE_DEFS[config.keySignature];
  const maxIdx = config.complexity === 'beginner' ? 4 : 7;
  const maxLeap = config.complexity === 'beginner' ? 1 : config.complexity === 'developing' ? 2 : 3;

  let rhIdx = Math.floor(rand() * (maxIdx + 1));
  let lhIdx = Math.floor(rand() * (maxIdx + 1));

  const raw: { dur: number; notes: NoteSpec[]; cue?: string }[] = [];
  let minMidi = 96;
  let maxMidi = 36;

  for (let i = 0; i < config.stepCount; i++) {
    const stepDelta = Math.floor(rand() * (maxLeap * 2 + 1)) - maxLeap;
    rhIdx = Math.max(0, Math.min(maxIdx, rhIdx + (stepDelta === 0 ? (rand() > 0.5 ? 1 : -1) : stepDelta)));
    const lhDelta = Math.floor(rand() * 3) - 1;
    lhIdx = Math.max(0, Math.min(maxIdx, lhIdx + lhDelta));

    const dur = i === config.stepCount - 1 ? 2 : rand() < 0.22 ? 2 : 1;
    const notes: NoteSpec[] = [];

    if (config.hand === 'right' || config.hand === 'both') {
      const midi = scale.rightNotes[rhIdx];
      minMidi = Math.min(minMidi, midi);
      maxMidi = Math.max(maxMidi, midi);
      notes.push({
        midi,
        hand: 'right',
        finger: assignFinger(rhIdx, 'right'),
        preferFlat: scale.preferFlat,
      });
    }

    if (config.hand === 'left' || (config.hand === 'both' && i % 2 === 0)) {
      const midi = scale.leftNotes[lhIdx];
      minMidi = Math.min(minMidi, midi);
      maxMidi = Math.max(maxMidi, midi);
      notes.push({
        midi,
        hand: 'left',
        finger: assignFinger(lhIdx, 'left'),
        preferFlat: scale.preferFlat,
      });
    }

    raw.push({
      dur,
      notes,
      cue: i === 0 ? `Sight-Read · ${config.keySignature}` : undefined,
    });
  }

  return {
    id: `drill-sight-${seed}`,
    stageId: 0,
    orderInStage: 1,
    title: `Sight-Reading Sprint · ${config.keySignature}`,
    subtitle: `${config.stepCount} generated steps · ${config.hand === 'both' ? 'Grand Staff' : config.hand === 'left' ? 'Bass Clef' : 'Treble Clef'}`,
    description: 'Read each newly generated note on the staff and play it cleanly on your Casio CTK-551. Hide note labels in the toolbar for a real sight-reading test.',
    tempoBpm: config.complexity === 'beginner' ? 76 : 88,
    timeSignature: [4, 4],
    range: [Math.max(36, minMidi - 2), Math.min(96, maxMidi + 2)],
    defaultHands: config.hand,
    tip: 'Keep your eyes on the staff ahead of the playhead rather than looking down at your hands between every note.',
    difficulty: config.hand === 'both' ? 'Hard' : config.complexity === 'beginner' ? 'Easy' : 'Medium',
    keySignature: config.keySignature,
    isDrill: true,
    steps: makeSteps(`drill-sight-${seed}`, raw),
  };
}

function buildFingerAgilityDrill(config: DrillConfig, rand: () => number, seed: number): Lesson {
  const scale = SCALE_DEFS[config.keySignature];
  const patterns: { name: string; indices: number[] }[] = [
    { name: 'Five-Finger Wave', indices: [0, 1, 2, 3, 4, 3, 2, 1] },
    { name: 'Hanon Skip Builder', indices: [0, 2, 3, 4, 3, 2, 1, 2] },
    { name: 'Broken Thirds Agility', indices: [0, 2, 1, 3, 2, 4, 3, 1] },
    { name: 'Full Octave Scale Flow', indices: [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0] },
    { name: 'Thumb-Pinky Anchor', indices: [0, 4, 1, 4, 2, 4, 3, 4] },
  ];

  const pool = config.complexity === 'beginner' ? patterns.slice(0, 3) : patterns;
  const chosen = pool[Math.floor(rand() * pool.length)];

  const raw: { dur: number; notes: NoteSpec[]; cue?: string }[] = [];
  let minMidi = 96;
  let maxMidi = 36;

  for (let i = 0; i < config.stepCount; i++) {
    const idx = chosen.indices[i % chosen.indices.length];
    const isEnd = i === config.stepCount - 1;
    const notes: NoteSpec[] = [];

    if (config.hand === 'right' || config.hand === 'both') {
      const midi = scale.rightNotes[idx];
      minMidi = Math.min(minMidi, midi);
      maxMidi = Math.max(maxMidi, midi);
      notes.push({
        midi,
        hand: 'right',
        finger: assignFinger(idx, 'right'),
        preferFlat: scale.preferFlat,
      });
    }
    if (config.hand === 'left' || config.hand === 'both') {
      const midi = scale.leftNotes[idx];
      minMidi = Math.min(minMidi, midi);
      maxMidi = Math.max(maxMidi, midi);
      notes.push({
        midi,
        hand: 'left',
        finger: assignFinger(idx, 'left'),
        preferFlat: scale.preferFlat,
      });
    }

    raw.push({
      dur: isEnd ? 2 : 1,
      notes,
      cue: i === 0 ? chosen.name : i % chosen.indices.length === 0 ? 'Repeat cleanly' : undefined,
    });
  }

  return {
    id: `drill-agility-${seed}`,
    stageId: 0,
    orderInStage: 2,
    title: `Finger Agility: ${chosen.name}`,
    subtitle: `${config.keySignature} · ${config.hand === 'both' ? 'Hands Together' : config.hand === 'left' ? 'Left Hand' : 'Right Hand'}`,
    description: 'Build even finger strength, curved hand posture, and rhythmic steadiness across all five fingers.',
    tempoBpm: config.complexity === 'beginner' ? 80 : 96,
    timeSignature: [4, 4],
    range: [Math.max(36, minMidi - 2), Math.min(96, maxMidi + 2)],
    defaultHands: config.hand,
    tip: 'Aim for identical loudness on weak fingers (4 and 5) as on your thumb—listen for an even pulse from the CTK-551.',
    difficulty: config.hand === 'both' ? 'Hard' : config.complexity === 'beginner' ? 'Easy' : 'Medium',
    keySignature: config.keySignature,
    isDrill: true,
    steps: makeSteps(`drill-agility-${seed}`, raw),
  };
}

function buildChordTransitionDrill(config: DrillConfig, rand: () => number, seed: number): Lesson {
  const scale = SCALE_DEFS[config.keySignature];
  const chords = scale.chords;
  const raw: { dur: number; notes: NoteSpec[]; cue?: string }[] = [];
  let minMidi = 96;
  let maxMidi = 36;

  // Build musical progression length based on stepCount
  const chordChanges = config.chordStyle === 'broken' ? Math.max(4, Math.floor(config.stepCount / 4)) : Math.min(12, Math.max(8, Math.floor(config.stepCount / 2)));

  let prevChordIdx = -1;
  for (let c = 0; c < chordChanges; c++) {
    let chordIdx = c === 0 || c === chordChanges - 1 ? 0 : Math.floor(rand() * chords.length);
    if (chordIdx === prevChordIdx && chords.length > 1) {
      chordIdx = (chordIdx + 1) % chords.length;
    }
    prevChordIdx = chordIdx;
    const chord = chords[chordIdx];

    if (config.chordStyle === 'broken') {
      const fingers: (1 | 2 | 3 | 4 | 5)[] = [5, 3, 1, 3];
      chord.broken.forEach((midi, idx) => {
        minMidi = Math.min(minMidi, midi);
        maxMidi = Math.max(maxMidi, midi);
        raw.push({
          dur: 1,
          notes: [
            {
              midi,
              hand: 'left',
              finger: fingers[idx % fingers.length],
              preferFlat: scale.preferFlat,
            },
          ],
          cue: idx === 0 ? `${chord.name} Broken` : undefined,
        });
      });
    } else {
      const voicing = config.chordStyle === 'inversions' ? chord.inversion : chord.block;
      const fingers: (1 | 2 | 3 | 4 | 5)[] = [5, 3, 1];
      const notes: NoteSpec[] = voicing.map((midi, idx) => {
        minMidi = Math.min(minMidi, midi);
        maxMidi = Math.max(maxMidi, midi);
        return {
          midi,
          hand: 'left',
          finger: fingers[idx % fingers.length],
          preferFlat: scale.preferFlat,
        };
      });

      // Optionally pair with a right-hand root/third melody note in Two-Hand mode
      if (config.hand === 'both') {
        const rhMidi = voicing[0] + 12;
        maxMidi = Math.max(maxMidi, rhMidi);
        notes.push({
          midi: rhMidi,
          hand: 'right',
          finger: 1,
          preferFlat: scale.preferFlat,
        });
      }

      raw.push({
        dur: 2,
        notes,
        cue: `${chord.name} (${voicing.map((m) => midiToNoteName(m, scale.preferFlat)).join('–')})`,
      });
    }
  }

  const styleLabel =
    config.chordStyle === 'broken'
      ? 'Broken Arpeggios'
      : config.chordStyle === 'inversions'
        ? 'Smooth Inversions'
        : 'Block Triads';

  return {
    id: `drill-chords-${seed}`,
    stageId: 0,
    orderInStage: 3,
    title: `Chord Transitions: ${styleLabel}`,
    subtitle: `${config.keySignature} · ${chordChanges} harmonic changes`,
    description: 'Practice landing clean chord shapes and smooth transitions directly in the Casio CTK-551 acoustic sweet spot.',
    tempoBpm: config.chordStyle === 'broken' ? 84 : 70,
    timeSignature: [4, 4],
    range: [Math.max(36, minMidi - 2), Math.min(96, maxMidi + 2)],
    defaultHands: config.hand === 'both' && config.chordStyle !== 'broken' ? 'both' : 'left',
    tip: 'Prepare your fingers over the next chord shape before lifting off the current chord so transitions stay smooth.',
    difficulty: config.hand === 'both' ? 'Hard' : 'Medium',
    keySignature: config.keySignature,
    isDrill: true,
    steps: makeSteps(`drill-chords-${seed}`, raw),
  };
}

/**
 * Inspects the learner's saved progress to pick an adaptive daily drill targeting their current growth edge.
 */
export function buildAdaptiveConfigFromProgress(store: LearnerStore): {
  config: DrillConfig;
  rationale: string;
} {
  const completedIds = Object.entries(store.progress)
    .filter(([, p]) => p.completed)
    .map(([id]) => id);

  const avgAccuracy =
    completedIds.length > 0
      ? Math.round(
          completedIds.reduce((sum, id) => sum + (store.progress[id]?.bestAccuracy ?? 80), 0) /
            completedIds.length
        )
      : 0;

  // Beginner who has completed fewer than 4 lessons -> C Major RH Sight-Reading
  if (completedIds.length < 4) {
    return {
      config: {
        category: 'sightReading',
        keySignature: 'C Major',
        hand: 'right',
        complexity: 'beginner',
        chordStyle: 'block',
        stepCount: 12,
      },
      rationale: 'Tailored for your current stage: stepwise Right-Hand C Major sight-reading to lock in Middle C landmarks.',
    };
  }

  // If accuracy is below 85% -> finger agility & precision builder
  if (avgAccuracy < 85) {
    return {
      config: {
        category: 'fingerAgility',
        keySignature: 'C Major',
        hand: 'right',
        complexity: 'developing',
        chordStyle: 'block',
        stepCount: 20,
      },
      rationale: `Your average accuracy is ${avgAccuracy}% — this finger-agility drill sharpens note precision and even finger control.`,
    };
  }

  // Mid-journey (4..10 lessons) -> Chord transitions & new key signatures
  if (completedIds.length < 11) {
    const dayOfWeek = new Date().getDay();
    const keySig: DrillKeySig = dayOfWeek % 2 === 0 ? 'G Major (1♯)' : 'F Major (1♭)';
    return {
      config: {
        category: 'chordTransitions',
        keySignature: keySig,
        hand: 'left',
        complexity: 'developing',
        chordStyle: 'broken',
        stepCount: 20,
      },
      rationale: `Leveling up your left hand and black-key comfort with broken chord transitions in ${keySig}.`,
    };
  }

  // Advanced beginner (11+ lessons) -> Two-Hand Grand Staff & Smooth Inversions
  return {
    config: {
      category: 'sightReading',
      keySignature: 'G Major (1♯)',
      hand: 'both',
      complexity: 'twoHand',
      chordStyle: 'inversions',
      stepCount: 20,
    },
    rationale: 'Ready for two-hand fluency: Grand Staff sight-reading in G Major (F♯) to keep both hands coordinated.',
  };
}

export function generateDrillLesson(config: DrillConfig, store?: LearnerStore): Lesson {
  const seed = config.seed ?? Math.floor(Date.now() % 1000000);
  const rand = mulberry32(seed);

  if (config.category === 'adaptive' && store) {
    const { config: adaptiveCfg } = buildAdaptiveConfigFromProgress(store);
    return generateDrillLesson({ ...adaptiveCfg, seed });
  }

  if (config.category === 'fingerAgility') {
    return buildFingerAgilityDrill(config, rand, seed);
  }
  if (config.category === 'chordTransitions') {
    return buildChordTransitionDrill(config, rand, seed);
  }
  return buildSightReadingDrill(config, rand, seed);
}
