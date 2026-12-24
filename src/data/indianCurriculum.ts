import {
  CurriculumStage,
  Hand,
  IndianTaalId,
  Lesson,
  LessonStep,
  NoteSpec,
  TanpuraMode,
} from '../types/music';

export const INDIAN_CURRICULUM_STAGES: CurriculumStage[] = [
  {
    id: 1,
    title: 'Swar & Saptak Foundations',
    subtitle: 'Find Sa–Pa–Sa′, Shuddha swaras, and smooth thumb-under harmonium fingering',
    goal: 'Anchor Madhya Saptak effortlessly in your chosen Sa',
  },
  {
    id: 2,
    title: 'Core Alankars (Daily Riyaz Paltas)',
    subtitle: 'Progressive 2-, 3-, 4-swar and skip paltas for finger speed and clarity',
    goal: 'Build daily Riyaz flow using continuous Loop Mode',
  },
  {
    id: 3,
    title: 'All 10 Hindustani Thaats',
    subtitle: 'Master Tivra Ma♯ and Komal re, ga, dha, ni across all 10 Bhatkhande parent scales',
    goal: 'Navigate black and white keys seamlessly across all 10 parent Thaats',
  },
  {
    id: 4,
    title: 'Foundational & Concert Raags',
    subtitle: 'Bhupali, Durga, Yaman, Desh, Bhairav, Bhairavi, Malkauns, Shivaranjani, Hansadhwani & Bageshri',
    goal: 'Recognize Raag mood, Vadi–Samvadi, Pakad, and play complete Bandish themes',
  },
  {
    id: 5,
    title: 'Bhajans, Aartis & Devotional Classics',
    subtitle: 'Timeless prayers and bhajans in Keherwa, Dadra & Teentaal',
    goal: 'Perform beloved devotional melodies with Tanpura & Tabla',
  },
  {
    id: 6,
    title: 'Raag-Based Bollywood Classics',
    subtitle: 'Evergreen Hindi melodies linked directly to their parent Raags',
    goal: 'Bridge classical Riyaz into expressive Bollywood keyboard playing',
  },
];

export interface ThaatDefinition {
  id:
    | 'bilawal'
    | 'kalyan'
    | 'khamaj'
    | 'kafi'
    | 'bhairav'
    | 'asavari'
    | 'bhairavi'
    | 'marwa'
    | 'poorvi'
    | 'todi';
  name: string;
  /** 8 ascending semitone offsets from Sa (0..12) */
  semitones: number[];
  swarSummary: string;
  mood: string;
  tanpuraMode: TanpuraMode;
}

export const INDIAN_THAATS: ThaatDefinition[] = [
  {
    id: 'bilawal',
    name: 'Bilawal',
    semitones: [0, 2, 4, 5, 7, 9, 11, 12],
    swarSummary: 'All Shuddha (Sa Re Ga Ma Pa Dha Ni)',
    mood: 'Bright, pure morning clarity',
    tanpuraMode: 'pa',
  },
  {
    id: 'kalyan',
    name: 'Kalyan',
    semitones: [0, 2, 4, 6, 7, 9, 11, 12],
    swarSummary: 'Tivra Ma♯ (Sa Re Ga Ma♯ Pa Dha Ni)',
    mood: 'Serene, uplifting evening glow',
    tanpuraMode: 'pa',
  },
  {
    id: 'khamaj',
    name: 'Khamaj',
    semitones: [0, 2, 4, 5, 7, 9, 10, 12],
    swarSummary: 'Komal ni (Sa Re Ga Ma Pa Dha ni)',
    mood: 'Playful, romantic & light classical',
    tanpuraMode: 'pa',
  },
  {
    id: 'kafi',
    name: 'Kafi',
    semitones: [0, 2, 3, 5, 7, 9, 10, 12],
    swarSummary: 'Komal ga, ni (Sa Re ga Ma Pa Dha ni)',
    mood: 'Soulful, earthy folk & Holi moods',
    tanpuraMode: 'pa',
  },
  {
    id: 'bhairav',
    name: 'Bhairav',
    semitones: [0, 1, 4, 5, 7, 8, 11, 12],
    swarSummary: 'Komal re, dha (Sa re Ga Ma Pa dha Ni)',
    mood: 'Majestic, meditative dawn peace',
    tanpuraMode: 'pa',
  },
  {
    id: 'asavari',
    name: 'Asavari',
    semitones: [0, 2, 3, 5, 7, 8, 10, 12],
    swarSummary: 'Komal ga, dha, ni',
    mood: 'Tender, contemplative late morning',
    tanpuraMode: 'pa',
  },
  {
    id: 'bhairavi',
    name: 'Bhairavi',
    semitones: [0, 1, 3, 5, 7, 8, 10, 12],
    swarSummary: 'All 4 Komal (re, ga, dha, ni)',
    mood: 'Deep devotion & concert finale warmth',
    tanpuraMode: 'pa',
  },
  {
    id: 'marwa',
    name: 'Marwa',
    semitones: [0, 1, 4, 6, 7, 9, 11, 12],
    swarSummary: 'Komal re + Tivra Ma♯',
    mood: 'Dramatic, twilight dusk reflection',
    tanpuraMode: 'ni',
  },
  {
    id: 'poorvi',
    name: 'Poorvi',
    semitones: [0, 1, 4, 6, 7, 8, 11, 12],
    swarSummary: 'Komal re, dha + Tivra Ma♯',
    mood: 'Deep, mystical sunset longing',
    tanpuraMode: 'pa',
  },
  {
    id: 'todi',
    name: 'Todi',
    semitones: [0, 1, 3, 6, 7, 8, 11, 12],
    swarSummary: 'Komal re, ga, dha + Tivra Ma♯',
    mood: 'Intense, noble late-morning devotion',
    tanpuraMode: 'pa',
  },
];

export interface RaagSandboxProfile {
  id: string;
  name: string;
  thaat: string;
  prahar: string;
  mood: string;
  vadiOffset: number;
  samvadiOffset: number;
  vadiLabel: string;
  samvadiLabel: string;
  allowedOffsets: number[]; // pitch classes 0..11 allowed in this Raag
  aarohOffsets: number[];
  pakadOffsets: number[];
  pakadText: string;
  tanpuraMode: TanpuraMode;
}

export const INDIAN_RAAG_SANDBOX_PROFILES: RaagSandboxProfile[] = [
  {
    id: 'bhupali',
    name: 'Raag Bhupali',
    thaat: 'Kalyan',
    prahar: 'Early Evening',
    mood: 'Peaceful, radiant & devotional',
    vadiOffset: 4,
    samvadiOffset: 9,
    vadiLabel: 'Ga',
    samvadiLabel: 'Dha',
    allowedOffsets: [0, 2, 4, 7, 9],
    aarohOffsets: [0, 2, 4, 7, 9, 12],
    pakadOffsets: [4, 2, 0, -3, 0, 2, 4],
    pakadText: 'Ga Re Sa · .Dha Sa Re Ga',
    tanpuraMode: 'pa',
  },
  {
    id: 'yaman',
    name: 'Raag Yaman',
    thaat: 'Kalyan',
    prahar: 'Night (1st Prahar)',
    mood: 'Serene, royal & luminous',
    vadiOffset: 4,
    samvadiOffset: 11,
    vadiLabel: 'Ga',
    samvadiLabel: 'Ni',
    allowedOffsets: [0, 2, 4, 6, 7, 9, 11],
    aarohOffsets: [-1, 2, 4, 6, 9, 11, 12],
    pakadOffsets: [-1, 2, 4, 6, 7, 4, 2, 0],
    pakadText: '.Ni Re Ga Ma♯ Pa · Ga Re Sa',
    tanpuraMode: 'pa',
  },
  {
    id: 'bhairav',
    name: 'Raag Bhairav',
    thaat: 'Bhairav',
    prahar: 'Early Morning (Dawn)',
    mood: 'Majestic, meditative stillness',
    vadiOffset: 8,
    samvadiOffset: 1,
    vadiLabel: 'dha',
    samvadiLabel: 're',
    allowedOffsets: [0, 1, 4, 5, 7, 8, 11],
    aarohOffsets: [0, 1, 4, 5, 7, 8, 11, 12],
    pakadOffsets: [4, 5, 8, 7, 4, 5, 1, 0],
    pakadText: 'Ga Ma dha Pa · Ga Ma re Sa',
    tanpuraMode: 'pa',
  },
  {
    id: 'bhairavi',
    name: 'Raag Bhairavi',
    thaat: 'Bhairavi',
    prahar: 'Morning / Concert Finale',
    mood: 'Tender devotion & compassion',
    vadiOffset: 5,
    samvadiOffset: 0,
    vadiLabel: 'Ma',
    samvadiLabel: 'Sa',
    allowedOffsets: [0, 1, 3, 5, 7, 8, 10],
    aarohOffsets: [0, 1, 3, 5, 7, 8, 10, 12],
    pakadOffsets: [5, 3, 1, 0, 8 - 12, 10 - 12, 0],
    pakadText: 'Ma ga re Sa · .dha .ni Sa',
    tanpuraMode: 'pa',
  },
  {
    id: 'malkauns',
    name: 'Raag Malkauns',
    thaat: 'Bhairavi',
    prahar: 'Midnight',
    mood: 'Deep, hypnotic & powerful',
    vadiOffset: 5,
    samvadiOffset: 0,
    vadiLabel: 'Ma',
    samvadiLabel: 'Sa',
    allowedOffsets: [0, 3, 5, 8, 10],
    aarohOffsets: [0, 3, 5, 8, 10, 12],
    pakadOffsets: [5, 3, 5, 8, 5, 3, 0],
    pakadText: 'Ma ga Ma dha · Ma ga Sa',
    tanpuraMode: 'ma',
  },
  {
    id: 'shivaranjani',
    name: 'Raag Shivaranjani',
    thaat: 'Kafi',
    prahar: 'Late Night',
    mood: 'Poignant, soulful yearning',
    vadiOffset: 7,
    samvadiOffset: 0,
    vadiLabel: 'Pa',
    samvadiLabel: 'Sa',
    allowedOffsets: [0, 2, 3, 7, 9],
    aarohOffsets: [0, 2, 3, 7, 9, 12],
    pakadOffsets: [0, 2, 3, 7, 9, 7, 3, 2, 0],
    pakadText: 'Sa Re ga Pa Dha · Pa ga Re Sa',
    tanpuraMode: 'pa',
  },
  {
    id: 'hansadhwani',
    name: 'Raag Hansadhwani',
    thaat: 'Bilawal',
    prahar: 'Evening',
    mood: 'Auspicious, joyful sparkle',
    vadiOffset: 0,
    samvadiOffset: 7,
    vadiLabel: 'Sa',
    samvadiLabel: 'Pa',
    allowedOffsets: [0, 2, 4, 7, 11],
    aarohOffsets: [0, 2, 4, 7, 11, 12],
    pakadOffsets: [4, 7, 2, 4, 0, -1, 0],
    pakadText: 'Ga Pa Re Ga · Sa .Ni Sa',
    tanpuraMode: 'pa',
  },
  {
    id: 'bageshri',
    name: 'Raag Bageshri',
    thaat: 'Kafi',
    prahar: 'Midnight (2nd Prahar)',
    mood: 'Romantic, moonlit grace',
    vadiOffset: 5,
    samvadiOffset: 0,
    vadiLabel: 'Ma',
    samvadiLabel: 'Sa',
    allowedOffsets: [0, 2, 3, 5, 7, 9, 10],
    aarohOffsets: [-2, 0, 3, 5, 9, 10, 12],
    pakadOffsets: [9, 10, 9, 5, 3, 2, 0],
    pakadText: 'Dha ni Dha Ma · ga Re Sa',
    tanpuraMode: 'ma',
  },
  {
    id: 'desh',
    name: 'Raag Desh',
    thaat: 'Khamaj',
    prahar: 'Late Evening / Monsoon',
    mood: 'Patriotic, breezy & festive',
    vadiOffset: 2,
    samvadiOffset: 7,
    vadiLabel: 'Re',
    samvadiLabel: 'Pa',
    allowedOffsets: [0, 2, 4, 5, 7, 9, 10, 11],
    aarohOffsets: [0, 2, 5, 7, 11, 12],
    pakadOffsets: [2, 5, 7, 10, 9, 7, 4, 2, 0],
    pakadText: 'Re Ma Pa ni Dha · Pa Ga Re Sa',
    tanpuraMode: 'pa',
  },
];

type RawStep = {
  dur: number;
  notes: NoteSpec[];
  cue?: string;
};

// All Indian lessons are authored relative to Madhya Sa = MIDI 60 (C4).
// transposeLessonForSa() shifts them cleanly to any chosen Sa (Safed 1, Kali 1, etc.)!
const SA = 60;

function sw(offset: number, hand: Hand = 'right', finger: 1 | 2 | 3 | 4 | 5 = 1): NoteSpec {
  return { midi: SA + offset, hand, finger };
}

function rh(offset: number, finger: 1 | 2 | 3 | 4 | 5): NoteSpec {
  return sw(offset, 'right', finger);
}

function lh(offset: number, finger: 1 | 2 | 3 | 4 | 5): NoteSpec {
  return sw(offset, 'left', finger);
}

function buildSteps(prefix: string, beatsPerMeasure: number, raw: RawStep[]): LessonStep[] {
  let beat = 0;
  return raw.map((r, idx) => {
    const measure = Math.floor(beat / beatsPerMeasure) + 1;
    const step: LessonStep = {
      id: `${prefix}-s${idx}`,
      beat,
      duration: r.dur,
      measure,
      notes: r.notes,
      cue: r.cue,
    };
    beat += r.dur;
    return step;
  });
}

// Convenience offset constants relative to Madhya Sa (0)
const mPa = -5; // Mandra Pa
const mDha = -3; // Mandra Dha
const mNi = -1; // Mandra Ni
const mni = -2; // Mandra Komal ni
const Sa = 0;
const re = 1; // Komal Re
const Re = 2;
const ga = 3; // Komal Ga
const Ga = 4;
const Ma = 5;
const MA = 6; // Tivra Ma
const Pa = 7;
const dha = 8; // Komal Dha
const Dha = 9;
const ni = 10; // Komal Ni
const Ni = 11;
const tSa = 12; // Taar Sa'
const tRe = 14; // Taar Re'
const tGa = 16; // Taar Ga'

export const INDIAN_LESSONS: Lesson[] = [
  // =========================================================================
  // STAGE 1: SWAR & SAPTAK FOUNDATIONS
  // =========================================================================
  {
    id: 'ind-s1-sa-pa-anchors',
    stageId: 1,
    orderInStage: 1,
    title: 'Sa · Pa · Sa′ Landmark Anchors',
    subtitle: 'Achal Swaras (Fixed pillars) · Harmonium & Keyboard posture',
    description:
      'In Hindustani music, Sa and Pa are Achal (immovable) pillars that never become Komal or Tivra. Anchor your hand cleanly on Sa, Ga, Pa, and Taar Sa′.',
    tempoBpm: 72,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Turn on the Tanpura drone above and let every Sa and Pa melt into the drone. Keep your wrist relaxed and fingers softly curved.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20, // Reed Organ / Harmonium
    },
    steps: buildSteps('ind-s1-sa-pa-anchors', 4, [
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Sa — Home pillar (Thumb 1)' },
      { dur: 2, notes: [rh(Pa, 5)], cue: 'Pa — Fifth pillar (Pinky 5)' },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Sa' },
      { dur: 2, notes: [rh(Ga, 3)], cue: 'Ga (Middle 3)' },
      { dur: 2, notes: [rh(Pa, 5)], cue: 'Pa (Pinky 5)' },
      { dur: 2, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Pa' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Taar Sa' (Upper octave)" },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Rest peacefully on Sa' },
    ]),
  },
  {
    id: 'ind-s1-shuddha-saptak',
    stageId: 1,
    orderInStage: 2,
    title: 'Shuddha Saptak (Bilawal Aaroh–Avroh)',
    subtitle: 'Full 8-swar Madhya Saptak · Smooth thumb-under fingering',
    description:
      'Master the complete ascending (Aaroh) and descending (Avroh) pure scale: Sa Re Ga Ma Pa Dha Ni Sa′ with fluid 1–2–3–1–2–3–4–5 keyboard fingering.',
    tempoBpm: 76,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'After finger 3 plays Ga, tuck your thumb (1) smoothly underneath onto Ma so Pa–Dha–Ni–Sa′ glide with zero jump.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s1-shuddha-saptak', 4, [
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Aaroh · Sa (1)' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re (2)' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga (3)' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma — Tuck thumb (1)' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa (2)' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha (3)' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni (4)' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Taar Sa' (5)" },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Avroh · Sa' (5)" },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni (4)' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha (3)' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa (2)' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma (1)' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga — Cross 3 over' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re (2)' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa (1) — Home' },
    ]),
  },
  {
    id: 'ind-s1-three-saptaks',
    stageId: 1,
    orderInStage: 3,
    title: 'Mandra, Madhya & Taar Saptak Flow',
    subtitle: 'Connecting lower (.Pa .Dha .Ni), middle, and upper (Sa′ Re′) octaves',
    description:
      'Learn how classical phrases dip gracefully into Mandra Saptak (.Pa .Dha .Ni) below Sa and rise into Taar Saptak (Sa′ Re′ Ga′) above.',
    tempoBpm: 74,
    timeSignature: [4, 4],
    range: [53, 76],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Watch the Saptak dots in Sargam view: a leading dot (.Ni) means Mandra (lower), plain (Sa) means Madhya, and apostrophe (Sa′) means Taar (upper).',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'bansuri',
      gmProgram: 73, // Flute / Bansuri
    },
    steps: buildSteps('ind-s1-three-saptaks', 4, [
      { dur: 1, notes: [rh(Sa, 2)], cue: 'Madhya Sa' },
      { dur: 1, notes: [rh(mNi, 1)], cue: 'Mandra .Ni (dip below Sa)' },
      { dur: 1, notes: [rh(mDha, 2)], cue: 'Mandra .Dha' },
      { dur: 1, notes: [rh(mPa, 1)], cue: 'Mandra .Pa — Deep anchor' },
      { dur: 1, notes: [rh(mDha, 2)], cue: '.Dha' },
      { dur: 1, notes: [rh(mNi, 3)], cue: '.Ni' },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Back home to Madhya Sa' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Pa' },
      { dur: 1, notes: [rh(tSa, 1)], cue: "Taar Sa' (thumb tuck)" },
      { dur: 1, notes: [rh(tRe, 2)], cue: "Taar Re'" },
      { dur: 1, notes: [rh(tGa, 3)], cue: "Taar Ga' — Bright peak" },
      { dur: 1, notes: [rh(tRe, 2)], cue: "Taar Re'" },
      { dur: 1, notes: [rh(tSa, 1)], cue: "Taar Sa'" },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Rest on Madhya Sa' },
    ]),
  },
  {
    id: 'ind-s1-matra-lengths',
    stageId: 1,
    orderInStage: 4,
    title: 'Swar Lengths: Avagrah (4m), Hold (2m), Ekgun & Dugun',
    subtitle: 'Master key hold duration · Sa – – – vs. Sa – vs. SaRe GaMa',
    description:
      'Understand the exact difference between long singing holds (Avagrah dashes in Bhatkhande notation), steady 1-matra Ekgun swaras, and crisp ½-matra Dugun double-speed runs.',
    tempoBpm: 72,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Watch the Hold Meter fill completely on every 4-matra (Sa – – –) and 2-matra (Sa –) swar before lifting your finger! Count "1-2-3-4" aloud.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s1-matra-lengths', 4, [
      // 4-Matra Avagrah holds (Sa - - -, Pa - - -)
      { dur: 4, notes: [rh(Sa, 2)], cue: 'Avagrah · Hold Sa – – – (4 Matras)' },
      { dur: 4, notes: [rh(Pa, 3)], cue: 'Avagrah · Hold Pa – – – (4 Matras)' },
      // 2-Matra holds (Sa -, Ga -, Pa -, Ga -)
      { dur: 2, notes: [rh(Sa, 2)], cue: '2-Matra Hold · Sa –' },
      { dur: 2, notes: [rh(Ga, 1)], cue: '2-Matra Hold · Ga –' },
      { dur: 2, notes: [rh(Pa, 3)], cue: '2-Matra Hold · Pa –' },
      { dur: 2, notes: [rh(Ga, 1)], cue: '2-Matra Hold · Ga –' },
      // 1-Matra Ekgun (1 swar per beat)
      { dur: 1, notes: [rh(Sa, 2)], cue: 'Ekgun · 1 Matra each' },
      { dur: 1, notes: [rh(Re, 3)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 1)], cue: 'Ga' },
      { dur: 1, notes: [rh(Ma, 2)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Pa' },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'Dha' },
      { dur: 1, notes: [rh(Ni, 1)], cue: 'Ni' },
      { dur: 1, notes: [rh(tSa, 2)], cue: "Sa'" },
      // ½-Matra Dugun (2 swaras per beat!)
      { dur: 0.5, notes: [rh(Sa, 2)], cue: 'Dugun (2× speed) · SaRe' },
      { dur: 0.5, notes: [rh(Re, 3)] },
      { dur: 0.5, notes: [rh(Ga, 1)], cue: 'GaMa' },
      { dur: 0.5, notes: [rh(Ma, 2)] },
      { dur: 0.5, notes: [rh(Pa, 3)], cue: 'PaDha' },
      { dur: 0.5, notes: [rh(Dha, 4)] },
      { dur: 0.5, notes: [rh(Ni, 1)], cue: "NiSa'" },
      { dur: 0.5, notes: [rh(tSa, 2)] },
      // Expressive Raag Bhupali phrase combining all durations
      { dur: 2, notes: [rh(Ga, 1)], cue: 'Phrase · Hold Ga –' },
      { dur: 1, notes: [rh(Re, 3)], cue: 'Ekgun Re' },
      { dur: 0.5, notes: [rh(Sa, 2)], cue: 'Quick SaRe' },
      { dur: 0.5, notes: [rh(Re, 3)] },
      { dur: 2, notes: [rh(Ga, 1)], cue: 'Hold Ga –' },
      { dur: 2, notes: [rh(Pa, 3)], cue: 'Hold Pa –' },
      { dur: 1, notes: [rh(Ga, 1)], cue: 'Unwind home' },
      { dur: 1, notes: [rh(Re, 3)] },
      { dur: 2, notes: [rh(Sa, 2)], cue: 'Settle on Sa –' },
      { dur: 4, notes: [rh(Sa, 2)], cue: 'Final Avagrah · Sa – – –' },
    ]),
  },
  {
    id: 'ind-s1-kali1-black-key-fingering',
    stageId: 1,
    orderInStage: 5,
    title: 'Kali 1 (C♯) Black-Key Fingering Mastery',
    subtitle: 'Authentic harmonium rule · Thumb (1) on white Ga & Ni, fingers 2-3-4 on black keys',
    description:
      'Master the golden Hindustani fingering pattern for Kali 1 (C♯): never force your short thumb onto black keys! Keep finger 1 naturally on the white keys (Ga and Ni) while fingers 2–3–4 glide effortlessly over black Sa, Re, Ma, Pa, and Dha.',
    tempoBpm: 72,
    timeSignature: [4, 4],
    range: [57, 75],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Set Sa to C♯ · Kali 1 above. Notice how finger 2 starts on black Sa (C♯), 3 plays Re (D♯), then your thumb (1) drops naturally onto white Ga (F)!',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s1-kali1-black-key-fingering', 4, [
      // Slow guided Aaroh with exact Kali-1 harmonium fingering: 2-3-1-2-3-4-1-2
      { dur: 2, notes: [rh(Sa, 2)], cue: '2 · Black Sa (C♯)' },
      { dur: 2, notes: [rh(Re, 3)], cue: '3 · Black Re (D♯)' },
      { dur: 2, notes: [rh(Ga, 1)], cue: '1 · Thumb on White Ga (F)!' },
      { dur: 2, notes: [rh(Ma, 2)], cue: '2 · Cross over to Black Ma (F♯)' },
      { dur: 2, notes: [rh(Pa, 3)], cue: '3 · Black Pa (G♯)' },
      { dur: 2, notes: [rh(Dha, 4)], cue: '4 · Black Dha (A♯)' },
      { dur: 2, notes: [rh(Ni, 1)], cue: '1 · Thumb on White Ni (C)!' },
      { dur: 2, notes: [rh(tSa, 2)], cue: "2 · Black Taar Sa' (C♯5)" },
      // Steady 1-Matra Avroh descending: 2-1-4-3-2-1-3-2
      { dur: 1, notes: [rh(tSa, 2)], cue: "Avroh · 2 on Sa'" },
      { dur: 1, notes: [rh(Ni, 1)], cue: '1 · White Ni' },
      { dur: 1, notes: [rh(Dha, 4)], cue: '4 · Cross over to Black Dha!' },
      { dur: 1, notes: [rh(Pa, 3)], cue: '3 · Black Pa' },
      { dur: 1, notes: [rh(Ma, 2)], cue: '2 · Black Ma' },
      { dur: 1, notes: [rh(Ga, 1)], cue: '1 · White Ga' },
      { dur: 1, notes: [rh(Re, 3)], cue: '3 · Cross over to Black Re!' },
      { dur: 1, notes: [rh(Sa, 2)], cue: '2 · Home on Black Sa' },
      // Flowing round-trip at steady Ekgun speed
      { dur: 1, notes: [rh(Sa, 2)], cue: 'Flow Up · 2-3-1' },
      { dur: 1, notes: [rh(Re, 3)] },
      { dur: 1, notes: [rh(Ga, 1)] },
      { dur: 1, notes: [rh(Ma, 2)], cue: '2-3-4-1-2' },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Dha, 4)] },
      { dur: 1, notes: [rh(Ni, 1)] },
      { dur: 1, notes: [rh(tSa, 2)] },
      { dur: 1, notes: [rh(Ni, 1)], cue: 'Flow Down · 1-4-3-2' },
      { dur: 1, notes: [rh(Dha, 4)] },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Ga, 1)], cue: '1-3-2 home' },
      { dur: 1, notes: [rh(Re, 3)] },
      { dur: 2, notes: [rh(Sa, 2)], cue: 'Hold Black Sa –' },
    ]),
  },

  // =========================================================================
  // STAGE 2: CORE ALANKARS (DAILY RIYAZ PALTAS)
  // =========================================================================
  {
    id: 'ind-s2-alankar-doubles',
    stageId: 2,
    orderInStage: 1,
    title: 'Alankar 1: Doubles (Sa Sa, Re Re, Ga Ga)',
    subtitle: 'Repeating double-swar group drill · Teentaal (16 matras)',
    description:
      'Stop hunting one note at a time—drill crisp repeating doubles up and down the Bilawal scale: Sa Sa, Re Re, Ga Ga, Ma Ma, Pa Pa, Dha Dha, Ni Ni, Sa′ Sa′ and back down.',
    tempoBpm: 84,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Keep both strikes of each swar completely even in weight and timing; turn on Loop Mode for a focused 5-minute Riyaz set.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s2-alankar-doubles', 4, [
      // Aaroh: Sa Sa Re Re Ga Ga Ma Ma | Pa Pa Dha Dha Ni Ni Sa' Sa'
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa-Sa' },
      { dur: 1, notes: [rh(Sa, 1)] },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re-Re' },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga-Ga' },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma-Ma' },
      { dur: 1, notes: [rh(Ma, 1)] },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa-Pa' },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha-Dha' },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni-Ni' },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Sa'-Sa'" },
      { dur: 1, notes: [rh(tSa, 5)] },
      // Avroh: Sa' Sa' Ni Ni Dha Dha Pa Pa | Ma Ma Ga Ga Re Re Sa Sa
      { dur: 1, notes: [rh(tSa, 5)], cue: "Sa'-Sa'" },
      { dur: 1, notes: [rh(tSa, 5)] },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni-Ni' },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha-Dha' },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa-Pa' },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma-Ma' },
      { dur: 1, notes: [rh(Ma, 1)] },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga-Ga' },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re-Re' },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa-Sa' },
      { dur: 1, notes: [rh(Sa, 1)] },
    ]),
  },
  {
    id: 'ind-s2-alankar-pairs',
    stageId: 2,
    orderInStage: 2,
    title: 'Alankar 2: Adjacent Pairs (Sa-Re, Re-Ga)',
    subtitle: 'Daily Riyaz Palta · Even articulation in Teentaal',
    description:
      'Build crisp, equal finger strength across every pair of adjacent swaras: Sa-Re, Re-Ga, Ga-Ma, Ma-Pa, Pa-Dha, Dha-Ni, Ni-Sa′ and back down.',
    tempoBpm: 84,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Switch Loop Mode to Full Song and try 3 continuous passes—starting relaxed, then bumping speed from 75% to 100%!',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s2-alankar-pairs', 4, [
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa-Re' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Re, 1)], cue: 'Re-Ga' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga-Ma' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma-Pa' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa-Dha' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha-Ni' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni' },
      { dur: 1, notes: [rh(Ni, 4)], cue: "Ni-Sa'" },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Sa'" },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Sa'-Ni" },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni-Dha' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha-Pa' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa-Ma' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma-Ga' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga-Re' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re-Sa' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
    ]),
  },
  {
    id: 'ind-s2-alankar-triplets',
    stageId: 2,
    orderInStage: 2,
    title: 'Alankar 2: Three-Swar Waves (Sa-Re-Ga, Re-Ga-Ma)',
    subtitle: 'Classic Dadra (6-beat) 3-swar Riyaz pattern',
    description:
      'The most beloved daily Riyaz pattern in Indian music—flowing 3-note waves climbing smoothly to Taar Sa′ and returning home in 3+3 Dadra rhythm.',
    tempoBpm: 88,
    timeSignature: [3, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Count a gentle 1-2-3, 1-2-3 Dadra pulse as each 3-swar phrase lands cleanly on beat 1.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'dadra',
      taalLabel: 'Dadra (6)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s2-alankar-triplets', 3, [
      // Aaroh: Sa Re Ga | Re Ga Ma | Ga Ma Pa | Ma Pa Dha | Pa Dha Ni | Dha Ni Sa'
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa-Re-Ga' },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Re, 1)], cue: 'Re-Ga-Ma' },
      { dur: 1, notes: [rh(Ga, 2)] },
      { dur: 1, notes: [rh(Ma, 3)] },
      { dur: 1, notes: [rh(Ga, 1)], cue: 'Ga-Ma-Pa' },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma-Pa-Dha' },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa-Dha-Ni' },
      { dur: 1, notes: [rh(Dha, 2)] },
      { dur: 1, notes: [rh(Ni, 3)] },
      { dur: 1, notes: [rh(Dha, 2)], cue: "Dha-Ni-Sa'" },
      { dur: 1, notes: [rh(Ni, 3)] },
      { dur: 1, notes: [rh(tSa, 4)] },
      // Avroh
      { dur: 1, notes: [rh(tSa, 5)], cue: "Sa'-Ni-Dha" },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni-Dha-Pa' },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'Dha-Pa-Ma' },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'Pa-Ma-Ga' },
      { dur: 1, notes: [rh(Ma, 3)] },
      { dur: 1, notes: [rh(Ga, 2)] },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'Ma-Ga-Re' },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga-Re-Sa' },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Sa, 1)] },
    ]),
  },
  {
    id: 'ind-s2-alankar-fours',
    stageId: 2,
    orderInStage: 3,
    title: 'Alankar 3: Four-Swar Teentaal Sprint (Sa-Re-Ga-Ma)',
    subtitle: '4-beat Vibhag phrasing · Taan speed builder',
    description:
      'Each 4-swar group fits cleanly into one 4-matra Vibhag of Teentaal—building the exact muscle memory behind fast classical Taans.',
    tempoBpm: 92,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Keep your fingers hovering close to the keys so every 4-note Vibhag lands right on the Tabla bol.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'santoor',
      gmProgram: 15, // Dulcimer / Santoor
    },
    steps: buildSteps('ind-s2-alankar-fours', 4, [
      // Aaroh: Sa Re Ga Ma | Re Ga Ma Pa | Ga Ma Pa Dha | Ma Pa Dha Ni | Pa Dha Ni Sa'
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Vibhag 1 · Sa-Re-Ga-Ma' },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Ma, 4)] },
      { dur: 1, notes: [rh(Re, 1)], cue: 'Vibhag 2 · Re-Ga-Ma-Pa' },
      { dur: 1, notes: [rh(Ga, 2)] },
      { dur: 1, notes: [rh(Ma, 3)] },
      { dur: 1, notes: [rh(Pa, 4)] },
      { dur: 1, notes: [rh(Ga, 1)], cue: 'Vibhag 3 · Ga-Ma-Pa-Dha' },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Dha, 4)] },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Vibhag 4 · Ma-Pa-Dha-Ni' },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(Pa, 1)], cue: "Sam · Pa-Dha-Ni-Sa'" },
      { dur: 1, notes: [rh(Dha, 2)] },
      { dur: 1, notes: [rh(Ni, 3)] },
      { dur: 1, notes: [rh(tSa, 4)] },
      // Avroh
      { dur: 1, notes: [rh(tSa, 5)], cue: "Avroh · Sa'-Ni-Dha-Pa" },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Ni, 5)], cue: 'Ni-Dha-Pa-Ma' },
      { dur: 1, notes: [rh(Dha, 4)] },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'Dha-Pa-Ma-Ga' },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Ga, 1)] },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'Pa-Ma-Ga-Re' },
      { dur: 1, notes: [rh(Ma, 3)] },
      { dur: 1, notes: [rh(Ga, 2)] },
      { dur: 1, notes: [rh(Re, 1)] },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'Ma-Ga-Re-Sa' },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Sa, 1)] },
    ]),
  },
  {
    id: 'ind-s2-alankar-skips',
    stageId: 2,
    orderInStage: 4,
    title: 'Alankar 4: Jumping Swaras (Sa-Ga, Re-Ma, Ga-Pa)',
    subtitle: 'Interval leap accuracy & weak-finger independence',
    description:
      'Skip one swar at a time up and down the Saptak—essential for graceful Raag jumps and expressive Bollywood melodies.',
    tempoBpm: 84,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Use fingers 1–3, 2–4, 3–5 to feel the exact physical distance of a 3rd interval without staring down at every key.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'sitar',
      gmProgram: 104, // Sitar
    },
    steps: buildSteps('ind-s2-alankar-skips', 4, [
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa-Ga' },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re-Ma' },
      { dur: 1, notes: [rh(Ma, 4)] },
      { dur: 1, notes: [rh(Ga, 1)], cue: 'Ga-Pa' },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Ma, 2)], cue: 'Ma-Dha' },
      { dur: 1, notes: [rh(Dha, 4)] },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa-Ni' },
      { dur: 1, notes: [rh(Ni, 3)] },
      { dur: 1, notes: [rh(Dha, 2)], cue: "Dha-Sa'" },
      { dur: 1, notes: [rh(tSa, 4)] },
      // Avroh
      { dur: 1, notes: [rh(tSa, 5)], cue: "Sa'-Dha" },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni-Pa' },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'Dha-Ma' },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'Pa-Ga' },
      { dur: 1, notes: [rh(Ga, 2)] },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'Ma-Re' },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga-Sa' },
      { dur: 1, notes: [rh(Sa, 1)] },
    ]),
  },
  {
    id: 'ind-s2-thumb-crossings',
    stageId: 2,
    orderInStage: 5,
    title: 'Fingering Flow: Thumb-Under & Finger-Over Crossings',
    subtitle: 'Eliminate stuttering during fast Taans · Ascending & descending pivots',
    description:
      'Isolate the exact finger crossings that make fast Hindustani Taans sound liquid instead of choppy: smooth thumb-under pivots ascending and silent finger-over crossings descending across Mandra, Madhya, and Taar Saptaks.',
    tempoBpm: 76,
    timeSignature: [4, 4],
    range: [53, 76],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Keep your wrist floating softly without twisting your elbow. Anticipate each thumb (1) landing one swar early.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s2-thumb-crossings', 4, [
      // Crossing Drill 1: Ga (1) <-> Ma (2) / Re (3) pivot
      { dur: 1, notes: [rh(Sa, 2)], cue: 'Pivot 1 · Re–Ga–Ma' },
      { dur: 1, notes: [rh(Re, 3)] },
      { dur: 1, notes: [rh(Ga, 1)], cue: 'Thumb (1) → Ga' },
      { dur: 1, notes: [rh(Ma, 2)], cue: 'Cross 2 over → Ma' },
      { dur: 1, notes: [rh(Ga, 1)], cue: 'Thumb (1) → Ga' },
      { dur: 1, notes: [rh(Ma, 2)], cue: 'Cross 2 over → Ma' },
      { dur: 1, notes: [rh(Ga, 1)] },
      { dur: 1, notes: [rh(Re, 3)], cue: 'Cross 3 over → Re' },
      // Crossing Drill 2: Dha (4) <-> Ni (1) <-> Sa' (2) upper bridge
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Pivot 2 · Dha–Ni–Sa′' },
      { dur: 1, notes: [rh(Dha, 4)] },
      { dur: 1, notes: [rh(Ni, 1)], cue: 'Thumb (1) → Ni' },
      { dur: 1, notes: [rh(tSa, 2)], cue: "Cross 2 over → Sa'" },
      { dur: 1, notes: [rh(Ni, 1)], cue: 'Thumb (1) → Ni' },
      { dur: 1, notes: [rh(tSa, 2)] },
      { dur: 1, notes: [rh(Ni, 1)] },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'Cross 4 over → Dha' },
      // Full 11-swar Saptak sweep: .Ni -> Sa -> ... -> Taar Re' -> back to Sa
      { dur: 1, notes: [rh(mNi, 1)], cue: 'Full Sweep · .Ni to Re′' },
      { dur: 1, notes: [rh(Sa, 2)] },
      { dur: 1, notes: [rh(Re, 3)] },
      { dur: 1, notes: [rh(Ga, 1)], cue: '1 on Ga' },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Dha, 4)] },
      { dur: 1, notes: [rh(Ni, 1)], cue: '1 on Ni' },
      { dur: 1, notes: [rh(tSa, 2)] },
      { dur: 1, notes: [rh(tRe, 3)], cue: "Peak Taar Re'" },
      { dur: 1, notes: [rh(tSa, 2)], cue: 'Glide smoothly down' },
      { dur: 1, notes: [rh(Ni, 1)] },
      { dur: 1, notes: [rh(Dha, 4)], cue: '4 over Dha' },
      { dur: 1, notes: [rh(Pa, 3)] },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Ga, 1)] },
      { dur: 1, notes: [rh(Re, 3)], cue: '3 over Re' },
      { dur: 3, notes: [rh(Sa, 2)], cue: 'Hold Madhya Sa – –' },
    ]),
  },
  {
    id: 'ind-s2-finger-spider-riyaaz',
    stageId: 2,
    orderInStage: 6,
    title: 'Finger Independence: 5-Finger Swar Spider Riyaz',
    subtitle: 'Weak-finger (3–4–5) speed & evenness · Continuous Loop workout',
    description:
      'Wake up lazy ring and pinky fingers with a crisp Hindustani spider-walk (Sa-Ga-Re-Ma-Ga-Pa) that shifts up the Saptak step by step. Turn on Loop Mode for 3 minutes of daily finger conditioning!',
    tempoBpm: 80,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Switch Loop to Full Song and aim for every swar to sound equally loud—especially fingers 4 and 5.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'santoor',
      gmProgram: 15, // Dulcimer / Santoor
    },
    steps: buildSteps('ind-s2-finger-spider-riyaaz', 4, [
      // Spider cell 1: Sa..Pa (1-3-2-4-3-5-4-2)
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Cell 1 · Sa–Ga–Re–Ma' },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 1, notes: [rh(Ma, 4)] },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga–Pa–Ma–Re' },
      { dur: 1, notes: [rh(Pa, 5)] },
      { dur: 1, notes: [rh(Ma, 4)] },
      { dur: 1, notes: [rh(Re, 2)] },
      // Spider cell 2: Re..Dha
      { dur: 1, notes: [rh(Re, 1)], cue: 'Cell 2 · Re–Ma–Ga–Pa' },
      { dur: 1, notes: [rh(Ma, 3)] },
      { dur: 1, notes: [rh(Ga, 2)] },
      { dur: 1, notes: [rh(Pa, 4)] },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma–Dha–Pa–Ga' },
      { dur: 1, notes: [rh(Dha, 5)] },
      { dur: 1, notes: [rh(Pa, 4)] },
      { dur: 1, notes: [rh(Ga, 2)] },
      // Spider cell 3: Ma..Sa'
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Cell 3 · Ma–Dha–Pa–Ni' },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(Dha, 3)], cue: "Dha–Sa'–Ni–Pa" },
      { dur: 1, notes: [rh(tSa, 5)] },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(Pa, 2)] },
      // Clean descending spider unwind
      { dur: 1, notes: [rh(tSa, 5)], cue: 'Unwind 5–3–4–2' },
      { dur: 1, notes: [rh(Dha, 3)] },
      { dur: 1, notes: [rh(Ni, 4)] },
      { dur: 1, notes: [rh(Pa, 2)] },
      { dur: 1, notes: [rh(Dha, 4)], cue: '4–2–3–1' },
      { dur: 1, notes: [rh(Ma, 2)] },
      { dur: 1, notes: [rh(Ga, 3)] },
      { dur: 1, notes: [rh(Re, 2)] },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Hold home Sa –' },
    ]),
  },
  {
    id: 'ind-s2-alankaran-kan-murki',
    stageId: 2,
    orderInStage: 7,
    title: 'Alankaran: Kan-Swar (Grace), Khatka & Murki',
    subtitle: 'Keyboard Ornamentation · Bring classical soul to keys',
    description:
      'On keyboard and harmonium, classical vocal grace comes alive through rapid Kan-swar (upper-neighbor touch), Khatka (crisp 3-swar cluster), and Murki (delicate 4-swar curl).',
    tempoBpm: 72,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Keep your wrist buoyant and brush the Dugun (½m) grace key lightly before settling warmly onto the main swar.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s2-alankaran-kan-murki', 4, [
      // Kan-swar (upper neighbor grace touches)
      { dur: 0.5, notes: [rh(Re, 2)], cue: 'Kan Re→Sa (light touch)' },
      { dur: 1.5, notes: [rh(Sa, 1)], cue: 'Settle on Sa' },
      { dur: 0.5, notes: [rh(Ga, 3)], cue: 'Kan Ga→Re' },
      { dur: 1.5, notes: [rh(Re, 2)], cue: 'Settle on Re' },
      { dur: 0.5, notes: [rh(Ma, 1)], cue: 'Kan Ma→Ga' },
      { dur: 1.5, notes: [rh(Ga, 3)], cue: 'Settle on Ga' },
      { dur: 0.5, notes: [rh(Dha, 3)], cue: 'Kan Dha→Pa' },
      { dur: 1.5, notes: [rh(Pa, 2)], cue: 'Settle on Pa' },
      // Khatka (crisp 4-swar sparkle around Pa and Ga)
      { dur: 0.5, notes: [rh(Dha, 3)], cue: 'Khatka on Pa · Dha-Pa-Ma-Pa' },
      { dur: 0.5, notes: [rh(Pa, 2)] },
      { dur: 0.5, notes: [rh(Ma, 1)] },
      { dur: 2.5, notes: [rh(Pa, 2)], cue: 'Ring Pa' },
      // Murki (delicate curl descending to Sa)
      { dur: 0.5, notes: [rh(Ga, 3)], cue: 'Murki · Ga-Ma-Ga-Re' },
      { dur: 0.5, notes: [rh(Ma, 4)] },
      { dur: 0.5, notes: [rh(Ga, 3)] },
      { dur: 0.5, notes: [rh(Re, 2)] },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Resolve warmly on Sa –' },
    ]),
  },
  {
    id: 'ind-s2-tihai-sam-landing',
    stageId: 2,
    orderInStage: 8,
    title: 'Tihai & Sam (×) Landing Mastery',
    subtitle: 'Teentaal (16 Matras) · Repeat a phrase 3× to land squarely on Beat 1',
    description:
      'A Tihai is the thrilling signature cadence of Hindustani music: one melodic phrase repeated exactly three times so the very last Sa strikes Sam (×) on Beat 1!',
    tempoBpm: 80,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Count out loud: Phrase 1 (5m) + pause (0.5) · Phrase 2 (5m) + pause (0.5) · Phrase 3 lands right on Sam (Beat 1)!',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'santoor',
      gmProgram: 15,
    },
    steps: buildSteps('ind-s2-tihai-sam-landing', 4, [
      // Tihai 1 (5 beats: Pa Ma Ga Re Sa-hold) -> 5 + 5 + 5 + 1 = 16 -> lands on Sam at beat 16!
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Tihai 1/3 · Pa' },
      { dur: 1, notes: [rh(Ma, 2)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1.5, notes: [rh(Sa, 1)], cue: 'Sa (breath)' },
      // Tihai 2
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Tihai 2/3 · Pa' },
      { dur: 1, notes: [rh(Ma, 2)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1.5, notes: [rh(Sa, 1)], cue: 'Sa (breath)' },
      // Tihai 3 -> Final Sa strikes Beat 16 (Sam ×!)
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Tihai 3/3 · Pa' },
      { dur: 1, notes: [rh(Ma, 2)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 4, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: '× SAM! Landed squarely on Sa!' },
    ]),
  },

  // =========================================================================
  // STAGE 3: ALL 10 HINDUSTANI THAATS (KOMAL & TIVRA MASTERY)
  // =========================================================================
  {
    id: 'ind-s3-thaat-kalyan',
    stageId: 3,
    orderInStage: 1,
    title: 'Kalyan Thaat (Shining Tivra Ma♯)',
    subtitle: 'Parent scale of Raag Yaman & Bhupali · One raised swar',
    description:
      'Replace Shuddha Ma with luminous Tivra Ma♯ (one semitone higher). Feel how instantly magical and evening-lit the scale sounds!',
    tempoBpm: 76,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Easy',
    tip: 'Let your hand slide slightly deeper toward the black keys so finger 2 or 3 catches Tivra Ma♯ cleanly without twisting.',
    indianMeta: {
      thaat: 'Kalyan',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s3-thaat-kalyan', 4, [
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(MA, 4)], cue: 'Tivra Ma♯ — Bright lift!' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa (Thumb tuck)' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(Ni, 3)], cue: 'Ni' },
      { dur: 1, notes: [rh(tSa, 4)], cue: "Taar Sa'" },
      { dur: 1, notes: [rh(tSa, 4)], cue: "Avroh · Sa'" },
      { dur: 1, notes: [rh(Ni, 3)], cue: 'Ni' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(MA, 4)], cue: 'Tivra Ma♯' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
    ]),
  },
  {
    id: 'ind-s3-thaat-khamaj-kafi',
    stageId: 3,
    orderInStage: 2,
    title: 'Khamaj & Kafi Thaats (Komal ni & ga)',
    subtitle: 'Light classical, folk & thumri parent scales',
    description:
      'Step into Komal (flat) swaras gently: first Khamaj (Komal ni), then Kafi (both Komal ga and Komal ni)—the heart of romantic thumris and folk songs.',
    tempoBpm: 76,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'In Sargam view, Komal swaras are lowercase with a Bhatkhande underline (ga, ni) so your eyes spot them immediately.',
    indianMeta: {
      thaat: 'Kafi',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'bansuri',
      gmProgram: 73,
    },
    steps: buildSteps('ind-s3-thaat-khamaj-kafi', 4, [
      // Khamaj Aaroh/Avroh phrase
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Khamaj · Sa' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(ni, 3)], cue: 'Komal ni' },
      { dur: 1, notes: [rh(tSa, 4)], cue: "Sa'" },
      { dur: 1, notes: [rh(ni, 3)], cue: 'Komal ni' },
      // Kafi full Aaroh/Avroh
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Kafi · Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'Komal ga!' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha' },
      { dur: 1, notes: [rh(ni, 4)], cue: 'Komal ni!' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Taar Sa'" },
      { dur: 1, notes: [rh(ni, 4)], cue: 'ni' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'Komal ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Home on Sa' },
    ]),
  },
  {
    id: 'ind-s3-thaat-bhairav',
    stageId: 3,
    orderInStage: 3,
    title: 'Bhairav Thaat (Dawn Komal re & dha)',
    subtitle: 'Symmetrical sunrise scale with rich exotic tension',
    description:
      'Discover the majestic symmetry of Bhairav Thaat: Komal re and Komal dha sit right next to Sa and Pa, creating that unforgettable sunrise aura.',
    tempoBpm: 72,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Play Bhairav slowly and reverently—let Komal re breathe softly into Sa and Komal dha melt softly into Pa.',
    indianMeta: {
      thaat: 'Bhairav',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      prahar: 'Early Morning (Dawn)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'sitar',
      gmProgram: 104,
    },
    steps: buildSteps('ind-s3-thaat-bhairav', 4, [
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(re, 2)], cue: 'Komal re — Dawn color' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Shuddha Ga (wide step)' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma (Thumb tuck)' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'Komal dha — Mirror color' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Shuddha Ni' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Taar Sa'" },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Avroh · Sa'" },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'Komal dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(re, 2)], cue: 'Komal re' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
    ]),
  },
  {
    id: 'ind-s3-thaat-bhairavi',
    stageId: 3,
    orderInStage: 4,
    title: 'Bhairavi Thaat (All 4 Komal Swaras)',
    subtitle: 're, ga, dha, ni · The "Queen of Raags" scale',
    description:
      'Conquer all four Komal swaras together (re, ga, dha, ni) while Sa, Ma, and Pa remain pure. Essential for devotional music and evergreen film classics.',
    tempoBpm: 74,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Medium',
    tip: 'Notice how natural this feels on the keyboard: thumb (1) anchors on Sa and Ma, while fingers 2–3–4 rest comfortably across the Komal keys.',
    indianMeta: {
      thaat: 'Bhairavi',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s3-thaat-bhairavi', 4, [
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(re, 2)], cue: 'Komal re' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'Komal ga' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Shuddha Ma (Thumb)' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'Komal dha' },
      { dur: 1, notes: [rh(ni, 4)], cue: 'Komal ni' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Taar Sa'" },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Avroh · Sa'" },
      { dur: 1, notes: [rh(ni, 4)], cue: 'ni' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [rh(re, 2)], cue: 're' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
    ]),
  },
  {
    id: 'ind-s3-thaat-marwa-poorvi-todi',
    stageId: 3,
    orderInStage: 5,
    title: 'Advanced Thaats: Marwa, Poorvi & Todi',
    subtitle: 'Complete all 10 Bhatkhande Thaats · Komal re + Tivra Ma♯ mastery',
    description:
      'Step into the three most dramatic twilight and morning Thaats: Marwa (re + Ma♯), Poorvi (re, dha + Ma♯), and Todi (re, ga, dha + Ma♯).',
    tempoBpm: 70,
    timeSignature: [4, 4],
    range: [57, 74],
    defaultHands: 'right',
    difficulty: 'Hard',
    tip: 'Listen closely to the haunting tension between Komal re (just 1 semitone above Sa) and bright Tivra Ma♯.',
    indianMeta: {
      thaat: 'Todi',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s3-thaat-marwa-poorvi-todi', 4, [
      // Marwa Aaroh (re + MA)
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Marwa · Sa' },
      { dur: 1, notes: [rh(re, 2)], cue: 'Komal re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Shuddha Ga' },
      { dur: 1, notes: [rh(MA, 1)], cue: 'Tivra Ma♯' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Shuddha Dha' },
      { dur: 1, notes: [rh(Ni, 3)], cue: 'Shuddha Ni' },
      { dur: 2, notes: [rh(tSa, 4)], cue: "Taar Sa' –" },
      // Poorvi phrase (re, MA, dha)
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Poorvi · Sa' },
      { dur: 1, notes: [rh(re, 2)], cue: 're' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(MA, 1)], cue: 'Ma♯' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'Komal dha' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Sa'" },
      // Todi Avroh (re, ga, MA, dha)
      { dur: 1, notes: [rh(tSa, 5)], cue: "Todi Avroh · Sa'" },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(MA, 1)], cue: 'Tivra Ma♯' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'Komal ga' },
      { dur: 1, notes: [rh(re, 2)], cue: 'Komal re' },
      { dur: 2, notes: [rh(Sa, 1)], cue: 'Resolve on Sa –' },
    ]),
  },

  // =========================================================================
  // STAGE 4: FOUNDATIONAL & CONCERT RAAGS (AAROH, PAKAD & BANDISH)
  // =========================================================================
  {
    id: 'ind-s4-raag-bhupali',
    stageId: 4,
    orderInStage: 1,
    title: 'Raag Bhupali (Aaroh, Pakad & Bandish)',
    subtitle: '5-Swar Audav Raag · Sa Re Ga Pa Dha Sa′ (No Ma, No Ni)',
    description:
      'The most joyful first Raag in Hindustani music! Uses only five pure swaras (Sa Re Ga Pa Dha) with a lyrical evening Bandish over a gentle Sa–Pa bass.',
    tempoBpm: 80,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Dwell lovingly on Ga (Vadi) and Dha (Samvadi). Try LH + Auto RH or turn on the Tanpura drone to feel Bhupali bloom!',
    indianMeta: {
      thaat: 'Kalyan',
      raag: 'Raag Bhupali',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      vadi: 'Ga',
      samvadi: 'Dha',
      prahar: 'Early Evening (6–9 PM)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'bansuri',
      gmProgram: 73,
    },
    steps: buildSteps('ind-s4-raag-bhupali', 4, [
      // Aaroh & Avroh (Audav: 5 notes)
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Aaroh · Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga (Vadi)' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa (Skip Ma!)' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Dha, 2)], cue: 'Dha (Samvadi)' },
      { dur: 1, notes: [rh(tSa, 4)], cue: "Taar Sa' (Skip Ni!)" },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Avroh · Dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      // Pakad: Ga Re Sa .Dha Sa Re Ga Pa Ga Dha Pa Ga Re Sa
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 3)], cue: 'Pakad · Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(mDha, 2)], cue: 'Mandra .Dha' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Bandish · Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'Dha' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Sam · Resolve on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-durga',
    stageId: 4,
    orderInStage: 2,
    title: 'Raag Durga (Peaceful 5-Swar Bandish)',
    subtitle: 'Bilawal Thaat · Sa Re Ma Pa Dha Sa′ (No Ga, No Ni)',
    description:
      'Strong, serene, and deeply meditative—Raag Durga skips Ga and Ni, spotlighting the noble Ma–Pa–Dha triad with a Sa–Ma Tanpura resonance.',
    tempoBpm: 76,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Notice the signature Pakad jump: Re–Ma–Pa–Dha–Ma–Re. Keep your left hand softly anchoring Sa and Ma.',
    indianMeta: {
      thaat: 'Bilawal',
      raag: 'Raag Durga',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      vadi: 'Ma',
      samvadi: 'Sa',
      prahar: 'Late Evening (9 PM–12 AM)',
      tanpuraMode: 'ma',
      recommendedInstrument: 'santoor',
      gmProgram: 15,
    },
    steps: buildSteps('ind-s4-raag-durga', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Aaroh · Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma (Vadi — Skip Ga)' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [lh(Ma - 12, 2), rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(tSa, 4)], cue: "Taar Sa' (Skip Ni)" },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Avroh · Dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [lh(Ma - 12, 2), rh(Ma, 1)], cue: 'Pakad · Ma' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma (Glide down)' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(mDha, 1)], cue: 'Mandra .Dha' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Peaceful Sam on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-yaman',
    stageId: 4,
    orderInStage: 3,
    title: 'Raag Yaman (Evening Masterpiece & Bandish)',
    subtitle: 'Kalyan Thaat · Traditional .Ni Re Ga Ma♯ Dha Ni Sa′ entry',
    description:
      'The crown jewel of evening Raags. Begins poetically from Mandra .Ni, glides through shining Tivra Ma♯, and unfolds into a classic Teentaal Sthayi phrase.',
    tempoBpm: 76,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'In authentic Yaman, start the Aaroh from Mandra .Ni (just below Sa) to Re–Ga–Ma♯! Let Ga (Vadi) and Ni (Samvadi) sing gently.',
    indianMeta: {
      thaat: 'Kalyan',
      raag: 'Raag Yaman',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      vadi: 'Ga',
      samvadi: 'Ni',
      prahar: 'First Quarter of Night (6–9 PM)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'sitar',
      gmProgram: 104,
    },
    steps: buildSteps('ind-s4-raag-yaman', 4, [
      // Traditional Yaman Aaroh: .Ni Re Ga Ma# Pa Dha Ni Sa'
      { dur: 1, notes: [lh(Sa - 12, 5), rh(mNi, 1)], cue: 'Yaman entry · Mandra .Ni' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga (Vadi)' },
      { dur: 1, notes: [rh(MA, 4)], cue: 'Tivra Ma♯' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(Ni, 3)], cue: 'Ni (Samvadi)' },
      { dur: 1, notes: [rh(tSa, 4)], cue: "Taar Sa'" },
      // Pakad: .Ni Re Ga Re, Pa Ma# Ga Re Sa
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ni, 3)], cue: 'Avroh · Ni' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(MA, 4)], cue: 'Ma♯' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 3)], cue: 'Pakad · Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(mNi, 1)], cue: '.Ni' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ga, 3)], cue: 'Bandish · Ga' },
      { dur: 1, notes: [rh(MA, 4)], cue: 'Ma♯' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(MA, 4)], cue: 'Ma♯' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Sam · Rest on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-desh',
    stageId: 4,
    orderInStage: 4,
    title: 'Raag Desh (Monsoon & Patriotic Melody)',
    subtitle: 'Khamaj Thaat · Shuddha Ni ascending, Komal ni descending',
    description:
      'The soul of *Vande Mataram* and monsoon melodies! Uses pure Ni going up (Sa Re Ma Pa Ni Sa′) and warm Komal ni coming down (Sa′ ni Dha Pa Ma Ga Re).',
    tempoBpm: 78,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'Listen to the contrast between Shuddha Ni on the climb up and Komal ni on the descent—that single switch gives Raag Desh its unmistakable heart.',
    indianMeta: {
      thaat: 'Khamaj',
      raag: 'Raag Desh',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      vadi: 'Re',
      samvadi: 'Pa',
      prahar: 'Late Evening / Monsoon',
      tanpuraMode: 'pa',
      recommendedInstrument: 'bansuri',
      gmProgram: 73,
    },
    steps: buildSteps('ind-s4-raag-desh', 4, [
      // Aaroh: Sa Re Ma Pa Ni Sa'
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Aaroh · Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re (Vadi)' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa (Samvadi)' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ni, 3)], cue: 'Shuddha Ni (going UP)' },
      { dur: 1, notes: [rh(tSa, 4)], cue: "Taar Sa'" },
      { dur: 1, notes: [rh(ni, 3)], cue: 'Komal ni (coming DOWN!)' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      // Signature Desh Pakad: Re Ma Pa Ni Dha Pa, Pa Ma Ga Re
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 1)], cue: 'Re (linger)' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Re, 2)], cue: 'Phrase · Re' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(ni, 3)], cue: 'Komal ni' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ma' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 3, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Resolve on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-bhairav',
    stageId: 4,
    orderInStage: 5,
    title: 'Raag Bhairav (Sunrise Alap & Bandish)',
    subtitle: 'Bhairav Thaat · Deep Komal re & Komal dha phrasing',
    description:
      'Play the solemn, majestic morning phrase Ga–Ma–dha–Pa and Ga–Ma–re–Sa that defines classical dawn concerts across India.',
    tempoBpm: 70,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'Dwell gently on Komal dha (Vadi) and Komal re (Samvadi) with slow, calm breathing.',
    indianMeta: {
      thaat: 'Bhairav',
      raag: 'Raag Bhairav',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      vadi: 'dha',
      samvadi: 're',
      prahar: 'Dawn (Sandhiprakash)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'sitar',
      gmProgram: 104,
    },
    steps: buildSteps('ind-s4-raag-bhairav', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 2, notes: [lh(Pa - 12, 1), rh(dha, 3)], cue: 'Komal dha (Vadi — hold)' },
      { dur: 2, notes: [rh(Pa, 2)], cue: 'Melt softly to Pa' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'dha' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(tSa, 5)], cue: "Taar Sa'" },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Ni' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 3)], cue: 'Pakad · Ga' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(re, 2)], cue: 'Komal re (Samvadi)' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Serene Sam on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-bhairavi',
    stageId: 4,
    orderInStage: 6,
    title: 'Raag Bhairavi (Concert Finale Bandish)',
    subtitle: 'Bhairavi Thaat · Compassionate 4-Komal lyrical melody',
    description:
      'Every Hindustani recital closes with Raag Bhairavi. Feel the tender pull of Ma (Vadi) and Sa (Samvadi) through an expressive Dadra bandish.',
    tempoBpm: 76,
    timeSignature: [3, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Hard',
    tip: 'Keep your touch soft and singing—Bhairavi shines when every Komal swar glides legato into the next.',
    indianMeta: {
      thaat: 'Bhairavi',
      raag: 'Raag Bhairavi',
      taal: 'dadra',
      taalLabel: 'Dadra (6)',
      vadi: 'Ma',
      samvadi: 'Sa',
      prahar: 'Morning / Concert Finale',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s4-raag-bhairavi', 3, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(re, 2)], cue: 're' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 2, notes: [lh(Ma - 12, 2), rh(Ma, 1)], cue: 'Ma (Vadi — hold)' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'dha' },
      { dur: 1, notes: [rh(ni, 4)], cue: 'ni' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "Taar Sa'" },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(ni, 4)], cue: 'ni' },
      { dur: 1, notes: [rh(dha, 3)], cue: 'dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [rh(re, 2)], cue: 're' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Warm finale on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-malkauns',
    stageId: 4,
    orderInStage: 7,
    title: 'Raag Malkauns (Midnight 5-Swar Meditation)',
    subtitle: 'Bhairavi Thaat · Sa ga Ma dha ni Sa′ (No Re, No Pa · Tanpura Ma)',
    description:
      'One of the oldest, deepest midnight Raags. Notice Pa is omitted, so the Tanpura tunes to Ma and every Komal phrase breathes with cosmic calm.',
    tempoBpm: 72,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'Linger lovingly on Ma (Vadi) and Sa (Samvadi). Skip Re and Pa completely!',
    indianMeta: {
      thaat: 'Bhairavi',
      raag: 'Raag Malkauns',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      vadi: 'Ma',
      samvadi: 'Sa',
      prahar: 'Midnight',
      tanpuraMode: 'ma',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s4-raag-malkauns', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(mni, 1)], cue: 'Mandra .ni' },
      { dur: 2, notes: [lh(Ma - 12, 2), rh(Sa, 2)], cue: 'Madhya Sa –' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'Komal ga' },
      { dur: 2, notes: [lh(Ma - 12, 2), rh(Ma, 1)], cue: 'Ma (Vadi — hold)' },
      { dur: 1, notes: [rh(dha, 2)], cue: 'Komal dha' },
      { dur: 1, notes: [rh(ni, 3)], cue: 'Komal ni' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(tSa, 4)], cue: "Taar Sa' –" },
      { dur: 1, notes: [rh(ni, 3)], cue: 'ni' },
      { dur: 1, notes: [rh(dha, 2)], cue: 'dha' },
      { dur: 2, notes: [lh(Ma - 12, 2), rh(Ma, 1)], cue: 'Ma (Pakad)' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'Ma' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Ma - 12, 2), rh(Sa, 2)], cue: 'Deep midnight Sam on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-shivaranjani',
    stageId: 4,
    orderInStage: 8,
    title: 'Raag Shivaranjani (Soulful Komal ga Bandish)',
    subtitle: 'Kafi Thaat · Sa Re ga Pa Dha Sa′ (Bhupali with Komal ga!)',
    description:
      'Change just one swar of Raag Bhupali (Shuddha Ga → Komal ga) and joyful sunshine transforms into the most heart-melting Raag in Hindustani & Bollywood music!',
    tempoBpm: 78,
    timeSignature: [3, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Compare Shivaranjani directly with Bhupali: one single half-step lower on ga changes the entire emotion.',
    indianMeta: {
      thaat: 'Kafi',
      raag: 'Raag Shivaranjani',
      taal: 'dadra',
      taalLabel: 'Dadra (6)',
      vadi: 'Pa',
      samvadi: 'Sa',
      prahar: 'Late Night',
      tanpuraMode: 'pa',
      recommendedInstrument: 'santoor',
      gmProgram: 15,
    },
    steps: buildSteps('ind-s4-raag-shivaranjani', 3, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'Komal ga (soul!)' },
      { dur: 2, notes: [lh(Pa - 12, 1), rh(Pa, 1)], cue: 'Pa (Vadi — hold)' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(tSa, 4)], cue: "Taar Sa' –" },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 2, notes: [lh(Pa - 12, 1), rh(Pa, 1)], cue: 'Pa –' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Tender Sam on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-hansadhwani',
    stageId: 4,
    orderInStage: 9,
    title: 'Raag Hansadhwani (Auspicious Evening Sparkle)',
    subtitle: 'Bilawal Thaat · Sa Re Ga Pa Ni Sa′ (No Ma, No Dha)',
    description:
      'Celebratory, sparkling 5-swar concert opener made famous by "Vatapi Ganapatim" and "Ja Tose Nahin Bolun". Crisp, bright and energizing!',
    tempoBpm: 92,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'Keep your fingers crisp and buoyant — the leap from Ga→Pa and Pa→Ni gives Hansadhwani its signature royal sparkle.',
    indianMeta: {
      thaat: 'Bilawal',
      raag: 'Raag Hansadhwani',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      vadi: 'Sa',
      samvadi: 'Pa',
      prahar: 'Evening',
      tanpuraMode: 'pa',
      recommendedInstrument: 'sitar',
      gmProgram: 104,
    },
    steps: buildSteps('ind-s4-raag-hansadhwani', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa (Thumb under)' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ni, 3)], cue: 'Ni' },
      { dur: 2, notes: [rh(tSa, 4)], cue: "Taar Sa' –" },
      { dur: 1, notes: [rh(Ni, 3)], cue: 'Ni' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Pakad · Ga' },
      { dur: 1, notes: [rh(Pa, 1)], cue: 'Pa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ga' },
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Bright Sam on Sa' },
    ]),
  },
  {
    id: 'ind-s4-raag-bageshri',
    stageId: 4,
    orderInStage: 10,
    title: 'Raag Bageshri (Late-Night Romantic Bandish)',
    subtitle: 'Kafi Thaat · Komal ga & ni · Vadi Ma, Samvadi Sa',
    description:
      'Queen of late-night romantic Raags. In ascent it glides gracefully (.ni Sa ga Ma Dha ni Sa′), blooming into the beloved Bandish phrase Dha ni Dha Ma ga Re Sa.',
    tempoBpm: 76,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Hard',
    tip: 'Use Pa very sparingly (mostly in descent) and let Ma shine as the calm resting pillar.',
    indianMeta: {
      thaat: 'Kafi',
      raag: 'Raag Bageshri',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      vadi: 'Ma',
      samvadi: 'Sa',
      prahar: 'Late Night',
      tanpuraMode: 'ma',
      recommendedInstrument: 'bansuri',
      gmProgram: 73,
    },
    steps: buildSteps('ind-s4-raag-bageshri', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(mni, 1)], cue: '.ni' },
      { dur: 1, notes: [rh(Sa, 2)], cue: 'Sa' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [lh(Ma - 12, 2), rh(Ma, 1)], cue: 'Ma (Vadi)' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 1, notes: [rh(ni, 3)], cue: 'ni' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(tSa, 4)], cue: "Taar Sa' –" },
      { dur: 1, notes: [rh(ni, 3)], cue: 'Pakad · ni' },
      { dur: 1, notes: [rh(Dha, 2)], cue: 'Dha' },
      { dur: 2, notes: [lh(Ma - 12, 2), rh(Ma, 1)], cue: 'Ma –' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'Soft Pa' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Dha' },
      { dur: 1, notes: [rh(ga, 3)], cue: 'ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Re' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Ma - 12, 2), rh(Sa, 1)], cue: 'Moonlit Sam on Sa' },
    ]),
  },

  // =========================================================================
  // STAGE 5: BHAJANS, AARTIS & DEVOTIONAL CLASSICS
  // =========================================================================
  {
    id: 'ind-s5-om-jai-jagdish',
    stageId: 5,
    orderInStage: 1,
    title: 'Om Jai Jagdish Hare (Evening Aarti)',
    subtitle: 'Bilawal Thaat · All-Shuddha swar devotional classic in Keherwa',
    description:
      'Play India’s most beloved evening Aarti with flowing Shuddha swaras and gentle left-hand Sa–Pa drone support.',
    tempoBpm: 80,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Switch Casio tone to Harmonium (auto-enabled on MIDI OUT!) and turn on Keherwa Taal for authentic temple-aarti warmth.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s5-om-jai-jagdish', 4, [
      // Om Jai Jagdish Hare
      { dur: 2, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Om...' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Jai' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'Ja-ga' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Re, 2)], cue: 'di-' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'sha' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Ha-' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 're' },
      // Swami Jai Jagdish Hare
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 2)], cue: 'Swa-' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'mi' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'Jai' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'Ja-ga' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Dha, 5)], cue: 'di-' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'sha' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Ha-' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 're' },
      // Bhakta Jano Ke Sankat
      { dur: 1, notes: [lh(Ma - 12, 2), rh(Ma, 3)], cue: 'Bha-kta' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'ja-' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'no' },
      { dur: 1, notes: [rh(Re, 1)], cue: 'ke' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ga, 3)], cue: 'San-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'ka-ta' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Kshan Mein Door Kare' },
    ]),
  },
  {
    id: 'ind-s5-raghupati-raghav',
    stageId: 5,
    orderInStage: 2,
    title: 'Raghupati Raghav Raja Ram',
    subtitle: 'Raag Mishra Kafi / Bilawal · Peaceful Keherwa Bhajan',
    description:
      'A serene, instantly recognizable bhajan melody that sits comfortably in the middle octave—wonderful for smooth finger transitions.',
    tempoBpm: 78,
    timeSignature: [4, 4],
    range: [48, 72],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Let the phrase breathe smoothly at the end of "Raja Ram" before repeating the warm answer phrase.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-s5-raghupati-raghav', 4, [
      // Raghupati Raghav Raja Ram
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Ra-ghu' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'pa-ti' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ra-' },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'ghav' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Pa, 5)], cue: 'Ra-' },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'ja' },
      { dur: 2, notes: [rh(Ga, 3)], cue: 'Ram...' },
      // Patit Pavan Sita Ram
      { dur: 1, notes: [lh(Ma - 12, 2), rh(Ma, 4)], cue: 'Pa-tit' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Pa-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'van' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Si-' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Re, 2)], cue: 'ta' },
      { dur: 3, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Ram...' },
      // Sita Ram Jai Sita Ram
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Pa, 5)], cue: 'Si-' },
      { dur: 1, notes: [rh(Pa, 5)], cue: 'ta' },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'Ram' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Jai' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Re, 2)], cue: 'Si-' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'ta' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Ram (Peaceful finish)' },
    ]),
  },
  {
    id: 'ind-s5-achyutam-keshavam',
    stageId: 5,
    orderInStage: 3,
    title: 'Achyutam Keshavam Krishna Damodaram',
    subtitle: 'Sweet flowing melody in Bilawal / Yaman shade · Keherwa',
    description:
      'One of the most joyful modern devotional melodies—easy stepwise swaras that flow naturally across Madhya Saptak.',
    tempoBpm: 82,
    timeSignature: [4, 4],
    range: [48, 72],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Keep a light bouncing wrist on repeated swaras so the words "Achyutam Keshavam" feel lively and joyful.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'bansuri',
      gmProgram: 73,
    },
    steps: buildSteps('ind-s5-achyutam-keshavam', 4, [
      // Achyutam Keshavam
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'A-chyu-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'tam' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Ke-' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'sha-vam' },
      // Krishna Damodaram
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ga, 3)], cue: 'Kri-shna' },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'Da-' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'mo-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'da-ram' },
      // Rama Narayanam
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Re, 2)], cue: 'Ra-ma' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'Na-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'ra-' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'ya-nam' },
      // Janaki Vallabham
      { dur: 1, notes: [lh(Pa - 12, 1), rh(mDha, 1)], cue: 'Ja-na-' },
      { dur: 1, notes: [rh(mNi, 2)], cue: 'ki' },
      { dur: 1, notes: [rh(Re, 3)], cue: 'Val-la-' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'bham (Home Sa)' },
    ]),
  },
  {
    id: 'ind-s5-vande-mataram',
    stageId: 5,
    orderInStage: 4,
    title: 'Vande Mataram (Raag Desh Classic)',
    subtitle: 'Iconic Raag Desh theme · Sa Re Ma Pa Ni Sa′',
    description:
      'Experience Raag Desh in full patriotic glory—rising from Madhya Sa through Ma–Pa into a soaring Taar Sa′ cadence.',
    tempoBpm: 74,
    timeSignature: [4, 4],
    range: [48, 76],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'Hold the long swaras ("Van-de... Maa-ta-ram") proudly—watch your MIDI hold meter to give every half note full resonance!',
    indianMeta: {
      thaat: 'Khamaj',
      raag: 'Raag Desh',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'santoor',
      gmProgram: 15,
    },
    steps: buildSteps('ind-s5-vande-mataram', 4, [
      // Vande Mataram
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Van-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'de' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'Maa-' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'ta-' },
      { dur: 2, notes: [lh(Pa - 12, 1), rh(Ma, 3)], cue: 'ram...' },
      { dur: 2, notes: [rh(Pa, 4)], cue: 'Hold Pa' },
      // Vande Mataram (high)
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ma, 2)], cue: 'Van-' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'de' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'Maa-' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "ta- (Taar Sa')" },
      { dur: 2, notes: [rh(Ni, 4)], cue: 'ram...' },
      { dur: 2, notes: [lh(Pa - 12, 1), rh(tSa, 5)], cue: "Soar on Sa'" },
      // Sujalam Suphalam
      { dur: 1, notes: [rh(tSa, 5)], cue: 'Su-ja-' },
      { dur: 1, notes: [rh(ni, 4)], cue: 'lam (Komal ni!)' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'Su-pha-' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'lam' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ma, 3)], cue: 'Ma-la-' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'ya-ja' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'Shee-ta-' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'lam (Home Sa)' },
    ]),
  },

  // =========================================================================
  // STAGE 6: RAAG-BASED BOLLYWOOD CLASSICS
  // =========================================================================
  {
    id: 'ind-s6-ajeeb-dastan',
    stageId: 6,
    orderInStage: 1,
    title: 'Ajeeb Dastan Hai Yeh (Bilawal · Dadra)',
    subtitle: 'Evergreen Lata Mangeshkar classic in 6-beat Dadra sway',
    description:
      'One of Hindi cinema’s most singable, nostalgic melodies—pure Bilawal swaras floating gracefully over a swaying Dadra (3+3) accompaniment.',
    tempoBpm: 84,
    timeSignature: [3, 4],
    range: [48, 72],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Switch on Dadra Taal and feel the gentle 1-2-3, 1-2-3 sway! Great piece to practice LH + Auto RH first.',
    indianMeta: {
      thaat: 'Bilawal',
      raag: 'Bilawal Shade',
      taal: 'dadra',
      taalLabel: 'Dadra (6)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'piano',
      gmProgram: 0,
    },
    steps: buildSteps('ind-s6-ajeeb-dastan', 3, [
      // Ajeeb Dastan Hai Yeh
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'A-' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'jeeb' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'Da-' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Pa, 4)], cue: 'staan' },
      { dur: 1, notes: [rh(Dha, 5)], cue: 'hai' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'yeh' },
      // Kahan Shuru Kahan Khatam
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 2)], cue: 'Ka-haan' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'shu-ru' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'ka-' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Re, 2)], cue: 'haan' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'kha-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'tam' },
      // Yeh Manzilein Hain Kaun Si
      { dur: 1, notes: [lh(Ma - 12, 2), rh(Re, 2)], cue: 'Yeh' },
      { dur: 1, notes: [rh(Ma, 3)], cue: 'man-zi-' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'lein' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ma, 3)], cue: 'hain' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'kaun' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'si' },
      // Na Woh Samajh Sake Na Hum
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 3)], cue: 'Na woh' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'sa-majh' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'sa-ke' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'na hum (Home Sa)' },
    ]),
  },
  {
    id: 'ind-s6-lag-jaa-gale',
    stageId: 6,
    orderInStage: 2,
    title: 'Lag Jaa Gale (Raag Pahadi Shade · Dadra)',
    subtitle: 'Timeless Madan Mohan classic · Expressive 3/4 phrasing',
    description:
      'Channel the mountain serenity of Raag Pahadi (closely linked to Bhupali) in this iconic romantic classic with soft left-hand bass roots.',
    tempoBpm: 72,
    timeSignature: [3, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'Play slowly with warm, connected legato—let your Casio piano or Bansuri tone linger on the long phrases.',
    indianMeta: {
      thaat: 'Bilawal',
      raag: 'Raag Pahadi',
      taal: 'dadra',
      taalLabel: 'Dadra (6)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'piano',
      gmProgram: 0,
    },
    steps: buildSteps('ind-s6-lag-jaa-gale', 3, [
      // Lag Jaa Gale Ke Phir Yeh
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 2)], cue: 'Lag' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'jaa' },
      { dur: 1, notes: [rh(Dha, 5)], cue: 'ga-' },
      { dur: 2, notes: [lh(Pa - 12, 1), rh(Pa, 4)], cue: 'le...' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'ke' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'phir' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'yeh' },
      { dur: 1, notes: [rh(Ma, 4)], cue: 'ha-' },
      // Haseen Raat Ho Na Ho
      { dur: 2, notes: [lh(Ma - 12, 2), rh(Ga, 3)], cue: 'seen' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'raat' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Sa, 1)], cue: 'ho' },
      { dur: 1, notes: [rh(mDha, 2)], cue: 'na' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'ho...' },
      // Shayad Phir Is Janam Mein
      { dur: 1, notes: [rh(Ga, 2)], cue: 'Sha-yad' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'phir is' },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'ja-nam' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(tSa, 5)], cue: 'mein' },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'mu-la-' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'qaat' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'ho' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'na' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'ho (Resolve on Sa)' },
    ]),
  },
  {
    id: 'ind-s6-chura-liya',
    stageId: 6,
    orderInStage: 3,
    title: 'Chura Liya Hai Tumne (Yaman & Khamaj Touch)',
    subtitle: 'R.D. Burman evergreen melody · Keherwa groove',
    description:
      'Play the sparkling, nostalgic opening phrase with gentle left-hand bass support—connecting classical swar clarity with classic Bollywood charm.',
    tempoBpm: 84,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Medium',
    tip: 'Pair with Keherwa Taal at 75% first to lock in the romantic groove, then move up to 100%.',
    indianMeta: {
      thaat: 'Kalyan',
      raag: 'Raag Yaman Touch',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'santoor',
      gmProgram: 15,
    },
    steps: buildSteps('ind-s6-chura-liya', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Pa, 3)], cue: 'Chu-raa' },
      { dur: 1, notes: [rh(Dha, 4)], cue: 'li-' },
      { dur: 1, notes: [rh(Pa, 3)], cue: 'yaa' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'hai' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Re, 2)], cue: 'tum-' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'ne' },
      { dur: 2, notes: [rh(Re, 2)], cue: 'jo dil ko...' },
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Ga, 2)], cue: 'Na-zar' },
      { dur: 1, notes: [rh(MA, 3)], cue: 'na-heen (Tivra Ma♯!)' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'chu-' },
      { dur: 1, notes: [rh(Dha, 5)], cue: 'raa-' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Pa, 4)], cue: 'na' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'sa-' },
      { dur: 2, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'nam' },
    ]),
  },
  {
    id: 'ind-s6-tujhe-dekha-toh',
    stageId: 6,
    orderInStage: 4,
    title: 'Tujhe Dekha Toh Yeh Jaana Sanam (Bilawal)',
    subtitle: 'Iconic romantic anthem · Mandra-to-Madhya lyrical sweep',
    description:
      'One of India’s most recognizable melodies—gliding cleanly through Shuddha Bilawal swaras with a lush, easy left-hand accompaniment.',
    tempoBpm: 80,
    timeSignature: [4, 4],
    range: [48, 74],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Turn on Auto RH when practicing your Left Hand first, then play Both Hands together for the full cinema feel!',
    indianMeta: {
      thaat: 'Bilawal',
      raag: 'Bilawal / Pahadi Shade',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'piano',
      gmProgram: 0,
    },
    steps: buildSteps('ind-s6-tujhe-dekha-toh', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), rh(Sa, 1)], cue: 'Tu-jhe' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'de-' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'khaa' },
      { dur: 1, notes: [rh(Pa, 5)], cue: 'toh' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ma, 4)], cue: 'yeh' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'jaa-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'naa' },
      { dur: 1, notes: [rh(Sa, 1)], cue: 'sa-nam' },
      { dur: 1, notes: [lh(Ma - 12, 2), rh(Ga, 2)], cue: 'Pyaar' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'ho-' },
      { dur: 1, notes: [rh(Dha, 5)], cue: 'taa' },
      { dur: 1, notes: [rh(Pa, 4)], cue: 'hai' },
      { dur: 1, notes: [lh(Pa - 12, 1), rh(Ma, 3)], cue: 'dee-' },
      { dur: 1, notes: [rh(Ga, 2)], cue: 'waa-' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'naa' },
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'sa-nam' },
    ]),
  },
];

// =========================================================================
// INDIAN LEFT-HAND DRONE & CHORD SWELL GYM WORKOUTS
// =========================================================================
export const INDIAN_LH_DRONE_WORKOUTS: Lesson[] = [
  {
    id: 'ind-lh-sa-pa-drone-hold',
    stageId: 1,
    orderInStage: 201,
    title: 'LH Drone Anchor: Steady Sa–Pa + Moving Alankar',
    subtitle: 'Indian LH Gym · Hold warm Mandra Sa–Pa while RH flows',
    description:
      'On keyboard and harmonium, the left hand supplies a serene, steady drone foundation (Sa–Pa) while the right hand plays crisp Sargam lines.',
    tempoBpm: 74,
    timeSignature: [4, 4],
    range: [48, 72],
    defaultHands: 'both',
    difficulty: 'Easy',
    tip: 'Keep your left hand whisper-soft (pp/p) so the right-hand swaras sing clearly above the drone.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'teentaal',
      taalLabel: 'Teentaal (16)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-lh-sa-pa-drone-hold', 4, [
      { dur: 1, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Hold LH Sa–Pa · RH Sa' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'RH Re' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'RH Ga' },
      { dur: 1, notes: [rh(Ma, 1)], cue: 'RH Ma' },
      { dur: 1, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Pa, 2)], cue: 'Refresh LH Sa–Pa · RH Pa' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'RH Dha' },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'RH Ni' },
      { dur: 1, notes: [rh(tSa, 5)], cue: "RH Sa'" },
      { dur: 1, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(tSa, 5)], cue: "Refresh LH · RH Sa'" },
      { dur: 1, notes: [rh(Ni, 4)], cue: 'RH Ni' },
      { dur: 1, notes: [rh(Dha, 3)], cue: 'RH Dha' },
      { dur: 1, notes: [rh(Pa, 2)], cue: 'RH Pa' },
      { dur: 1, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Ma, 1)], cue: 'Refresh LH · RH Ma' },
      { dur: 1, notes: [rh(Ga, 3)], cue: 'RH Ga' },
      { dur: 1, notes: [rh(Re, 2)], cue: 'RH Re' },
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1), rh(Sa, 1)], cue: 'Settle together on Sa' },
    ]),
  },
  {
    id: 'ind-lh-chord-swells',
    stageId: 2,
    orderInStage: 202,
    title: 'LH Bhajan & Film Harmony Swells (Sa · Ma · Pa)',
    subtitle: 'Indian LH Gym · Smooth I–IV–V left-hand accompaniment',
    description:
      'Train your left hand to switch smoothly between Sa-chord (Sa-Ga-Pa), Ma-chord (Sa-Ma-Dha), and Pa-chord (.Ni-Re-Pa) with zero hand jumping.',
    tempoBpm: 72,
    timeSignature: [4, 4],
    range: [47, 57],
    defaultHands: 'left',
    difficulty: 'Easy',
    tip: 'Notice your pinky (5) stays anchored near Sa while fingers 2 and 1 shift gently for Ma and Pa chords.',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'keherwa',
      taalLabel: 'Keherwa (8)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps('ind-lh-chord-swells', 4, [
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Ga - 12, 3), lh(Pa - 12, 1)], cue: 'Sa Chord (Sa–Ga–Pa)' },
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Ga - 12, 3), lh(Pa - 12, 1)], cue: 'Sa Chord (gentle pulse)' },
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Ma - 12, 2), lh(Dha - 12, 1)], cue: 'Ma Chord (Sa–Ma–Dha)' },
      { dur: 2, notes: [lh(Sa - 12, 5), lh(Ma - 12, 2), lh(Dha - 12, 1)], cue: 'Ma Chord' },
      { dur: 2, notes: [lh(mNi - 12, 5), lh(Re - 12, 3), lh(Pa - 12, 1)], cue: 'Pa Chord (.Ni–Re–Pa)' },
      { dur: 2, notes: [lh(mNi - 12, 5), lh(Re - 12, 3), lh(Pa - 12, 1)], cue: 'Pa Chord' },
      { dur: 4, notes: [lh(Sa - 12, 5), lh(Ga - 12, 3), lh(Pa - 12, 1)], cue: 'Warm resolution on Sa Chord' },
    ]),
  },
  {
    id: 'ind-lh-dadra-sway',
    stageId: 2,
    orderInStage: 203,
    title: 'LH Dadra Broken Sway (Sa–Pa–Sa′)',
    subtitle: 'Indian LH Gym · Flowing 1-2-3 accompaniment for Bhajans & Ghazals',
    description:
      'Put your left hand on autopilot for 6-beat Dadra songs with a smooth 3-note rolling bass pattern across Sa, Ma, and Pa.',
    tempoBpm: 76,
    timeSignature: [3, 4],
    range: [43, 60],
    defaultHands: 'left',
    difficulty: 'Medium',
    tip: 'Count 1-2-3, 1-2-3: land softly with pinky (5) on beat 1 and roll gently up to your thumb (1).',
    indianMeta: {
      thaat: 'Bilawal',
      taal: 'dadra',
      taalLabel: 'Dadra (6)',
      tanpuraMode: 'pa',
      recommendedInstrument: 'piano',
      gmProgram: 0,
    },
    steps: buildSteps('ind-lh-dadra-sway', 3, [
      { dur: 1, notes: [lh(Sa - 12, 5)], cue: 'Sa · Beat 1' },
      { dur: 1, notes: [lh(Pa - 12, 2)], cue: 'Pa · Beat 2' },
      { dur: 1, notes: [lh(Sa, 1)], cue: 'Madhya Sa · Beat 3' },
      { dur: 1, notes: [lh(Sa - 12, 5)], cue: 'Sa · Beat 1' },
      { dur: 1, notes: [lh(Pa - 12, 2)], cue: 'Pa · Beat 2' },
      { dur: 1, notes: [lh(Sa, 1)], cue: 'Sa · Beat 3' },
      { dur: 1, notes: [lh(Ma - 12, 5)], cue: 'Ma · Beat 1' },
      { dur: 1, notes: [lh(Sa, 2)], cue: 'Sa · Beat 2' },
      { dur: 1, notes: [lh(Ma, 1)], cue: 'Ma · Beat 3' },
      { dur: 1, notes: [lh(Pa - 24 + 12, 5)], cue: 'Low .Pa · Beat 1' },
      { dur: 1, notes: [lh(Re - 12, 2)], cue: 'Re · Beat 2' },
      { dur: 1, notes: [lh(Pa - 12, 1)], cue: 'Pa · Beat 3' },
      { dur: 3, notes: [lh(Sa - 12, 5), lh(Pa - 12, 1)], cue: 'Hold warm Sa–Pa' },
    ]),
  },
];

// =========================================================================
// ENDLESS ALANKAR RIYAZ GENERATOR (FOR INDIAN RIYAZ HUB)
// =========================================================================
export type AlankarPatternId =
  | 'single'
  | 'doubles'
  | 'pairs'
  | 'triplets'
  | 'fours'
  | 'skips'
  | 'paltaWave'
  | 'khatkaTurn'
  | 'mirrorArpeggio'
  | 'tihaiCadence';
export type IndianLayaId = 'vilambit' | 'madhya' | 'drut' | 'dugun';

export interface AlankarGeneratorConfig {
  thaatId: ThaatDefinition['id'];
  pattern: AlankarPatternId;
  laya: IndianLayaId;
  taal: IndianTaalId;
  withLeftDrone: boolean;
}

const LAYA_BPM: Record<IndianLayaId, number> = {
  vilambit: 64,
  madhya: 90,
  drut: 120,
  dugun: 86,
};

const PATTERN_LABELS: Record<AlankarPatternId, string> = {
  single: '1-Swar Scale Flow',
  doubles: 'Doubles (Sa-Sa, Re-Re)',
  pairs: '2-Swar Pairs (Sa-Re)',
  triplets: '3-Swar Triplets (Sa-Re-Ga)',
  fours: '4-Swar Vibhags (Sa-Re-Ga-Ma)',
  skips: 'Skip Thirds (Sa-Ga, Re-Ma)',
  paltaWave: 'Palta Wave (Sa-Re-Ga-Re)',
  khatkaTurn: 'Khatka Sparkle (Re-Sa-Ni-Sa)',
  mirrorArpeggio: 'Chords & Arpeggio (Sa-Ga-Pa)',
  tihaiCadence: 'Tihai to Sam (3× Resolution)',
};

export function generateAlankarLesson(config: AlankarGeneratorConfig): Lesson {
  const thaat = INDIAN_THAATS.find((t) => t.id === config.thaatId) ?? INDIAN_THAATS[0];
  const scale = thaat.semitones; // length 8: [0, ..., 12]
  const seq: number[] = [];

  if (config.pattern === 'single') {
    seq.push(...scale, ...[...scale].reverse());
  } else if (config.pattern === 'doubles') {
    for (let i = 0; i < scale.length; i++) seq.push(scale[i], scale[i]);
    for (let i = scale.length - 1; i >= 0; i--) seq.push(scale[i], scale[i]);
  } else if (config.pattern === 'pairs') {
    for (let i = 0; i < scale.length - 1; i++) seq.push(scale[i], scale[i + 1]);
    for (let i = scale.length - 1; i > 0; i--) seq.push(scale[i], scale[i - 1]);
  } else if (config.pattern === 'triplets') {
    for (let i = 0; i <= scale.length - 3; i++) seq.push(scale[i], scale[i + 1], scale[i + 2]);
    for (let i = scale.length - 1; i >= 2; i--) seq.push(scale[i], scale[i - 1], scale[i - 2]);
  } else if (config.pattern === 'fours') {
    for (let i = 0; i <= scale.length - 4; i++)
      seq.push(scale[i], scale[i + 1], scale[i + 2], scale[i + 3]);
    for (let i = scale.length - 1; i >= 3; i--)
      seq.push(scale[i], scale[i - 1], scale[i - 2], scale[i - 3]);
  } else if (config.pattern === 'skips') {
    for (let i = 0; i <= scale.length - 3; i++) seq.push(scale[i], scale[i + 2]);
    for (let i = scale.length - 1; i >= 2; i--) seq.push(scale[i], scale[i - 2]);
  } else if (config.pattern === 'khatkaTurn') {
    // 4-swar ornamental turns ascending & descending
    for (let i = 0; i <= scale.length - 3; i++) {
      seq.push(scale[i + 1], scale[i], scale[i + 2], scale[i + 1]);
    }
    for (let i = scale.length - 1; i >= 2; i--) {
      seq.push(scale[i - 1], scale[i], scale[i - 2], scale[i - 1]);
    }
    seq.push(scale[0]);
  } else if (config.pattern === 'mirrorArpeggio') {
    // 3-note triadic jumps (Sa-Ga-Pa, Re-Ma-Dha, Ga-Pa-Ni, Ma-Dha-Sa')
    for (let i = 0; i <= scale.length - 5; i++) {
      seq.push(scale[i], scale[i + 2], scale[i + 4], scale[i + 2]);
    }
    for (let i = scale.length - 1; i >= 4; i--) {
      seq.push(scale[i], scale[i - 2], scale[i - 4], scale[i - 2]);
    }
    seq.push(scale[0]);
  } else if (config.pattern === 'tihaiCadence') {
    // 3× repeating 5-swar descending Tihai landing on Sa
    const phrase = [scale[4], scale[3], scale[2], scale[1], scale[0]];
    seq.push(...phrase, ...phrase, ...phrase, scale[0]);
  } else {
    // paltaWave: Sa-Re-Ga-Re, Re-Ga-Ma-Ga...
    for (let i = 0; i <= scale.length - 3; i++)
      seq.push(scale[i], scale[i + 1], scale[i + 2], scale[i + 1]);
    for (let i = scale.length - 1; i >= 2; i--)
      seq.push(scale[i], scale[i - 1], scale[i - 2], scale[i - 1]);
  }

  const beatsPerBar = config.taal === 'dadra' ? 3 : 4;
  const stepDur = config.laya === 'dugun' ? 0.5 : 1;
  const fingerMap: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 1, 2, 3, 4, 5];

  const rawSteps: RawStep[] = seq.map((semitoneOffset, idx) => {
    const scaleIdx = Math.max(0, scale.indexOf(semitoneOffset));
    const rhNote = rh(semitoneOffset, fingerMap[scaleIdx] ?? 1);
    const notes: NoteSpec[] = [rhNote];
    const barUnit = config.laya === 'dugun' ? beatsPerBar * 2 : beatsPerBar;
    if (config.withLeftDrone && idx % barUnit === 0) {
      notes.unshift(lh(Sa - 12, 5), lh(Pa - 12, 1));
    }
    return {
      dur: idx === seq.length - 1 && config.pattern === 'tihaiCadence' ? 2 : stepDur,
      notes,
      cue:
        idx === 0
          ? `${thaat.name} Aaroh`
          : idx === Math.floor(seq.length / 2)
            ? config.pattern === 'tihaiCadence'
              ? 'Tihai 2/3'
              : 'Avroh'
            : idx === seq.length - 1 && config.pattern === 'tihaiCadence'
              ? '× Sam!'
              : undefined,
    };
  });

  return {
    id: `ind-riyaz-${thaat.id}-${config.pattern}-${config.laya}`,
    stageId: 2,
    orderInStage: 99,
    title: `${thaat.name} Thaat · ${PATTERN_LABELS[config.pattern]}`,
    subtitle: `Riyaz Alankar · ${config.laya === 'dugun' ? 'Dugun (½m double-speed)' : `${config.laya[0].toUpperCase()}${config.laya.slice(1)} Laya (${LAYA_BPM[config.laya]} BPM)`}`,
    description: `Custom Alankar Riyaz in ${thaat.name} Thaat (${thaat.swarSummary}). Turn on Loop Mode to build effortless finger speed!`,
    tempoBpm: LAYA_BPM[config.laya],
    timeSignature: [beatsPerBar, 4],
    range: [config.withLeftDrone ? 48 : 57, 74],
    defaultHands: config.withLeftDrone ? 'both' : 'right',
    difficulty:
      config.laya === 'drut' || config.laya === 'dugun'
        ? 'Hard'
        : config.laya === 'madhya'
          ? 'Medium'
          : 'Easy',
    isDrill: true,
    tip: 'Switch Loop to Full Song and keep your wrist loose—let every swar ring evenly on the Tabla beat.',
    indianMeta: {
      thaat: thaat.name,
      taal: config.taal,
      taalLabel: `${config.taal[0].toUpperCase()}${config.taal.slice(1)}`,
      tanpuraMode: thaat.tanpuraMode,
      recommendedInstrument: 'harmonium',
      gmProgram: 20,
    },
    steps: buildSteps(`riyaz-${thaat.id}-${config.pattern}`, beatsPerBar, rawSteps),
  };
}

export function getNextIndianLesson(currentId: string): Lesson | null {
  const idx = INDIAN_LESSONS.findIndex((l) => l.id === currentId);
  if (idx >= 0 && idx + 1 < INDIAN_LESSONS.length) {
    return INDIAN_LESSONS[idx + 1];
  }
  return null;
}
