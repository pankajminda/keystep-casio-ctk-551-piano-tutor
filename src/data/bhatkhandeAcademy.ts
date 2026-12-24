import { IndianTaalId } from '../types/music';

export interface BhatkhandeSymbolItem {
  id: string;
  category: 'swar' | 'saptak' | 'rhythm' | 'taal' | 'ornament';
  name: string;
  hindiTerm: string;
  visualKind:
    | 'shuddha'
    | 'komal'
    | 'tivra'
    | 'mandra'
    | 'taar'
    | 'avagrah'
    | 'dugun'
    | 'tigun'
    | 'chaugun'
    | 'sam'
    | 'khali'
    | 'taali'
    | 'meend'
    | 'kan';
  sampleText: string;
  rule: string;
  practicalTip: string;
  /** Semitone offsets relative to Madhya Sa (0 = Sa, 12 = Taar Sa, -5 = Mandra Pa) for live audio demo */
  demoOffsets: { offset: number; durationSec: number; delayMs: number }[];
}

export const BHATKHANDE_SYMBOLS: BhatkhandeSymbolItem[] = [
  {
    id: 'shuddha',
    category: 'swar',
    name: 'Shuddha Swaras (Natural Notes)',
    hindiTerm: 'शुद्ध स्वर',
    visualKind: 'shuddha',
    sampleText: 'Sa Re Ga Ma Pa Dha Ni',
    rule: 'Written cleanly with NO underline or vertical stroke. Forms Bilawal Thaat (same intervals as a Western Major scale).',
    practicalTip: 'Sa and Pa are Achal (immovable)—they never become Komal or Tivra.',
    demoOffsets: [
      { offset: 0, durationSec: 0.35, delayMs: 0 },
      { offset: 2, durationSec: 0.35, delayMs: 320 },
      { offset: 4, durationSec: 0.35, delayMs: 640 },
      { offset: 5, durationSec: 0.35, delayMs: 960 },
      { offset: 7, durationSec: 0.35, delayMs: 1280 },
      { offset: 9, durationSec: 0.35, delayMs: 1600 },
      { offset: 11, durationSec: 0.35, delayMs: 1920 },
      { offset: 12, durationSec: 0.65, delayMs: 2240 },
    ],
  },
  {
    id: 'komal',
    category: 'swar',
    name: 'Komal Swaras (Flat / Soft Underline)',
    hindiTerm: 'कोमल स्वर (नीचे आड़ी रेखा)',
    visualKind: 'komal',
    sampleText: 're  ga  dha  ni',
    rule: 'A horizontal UNDERLINE directly below Re, Ga, Dha, or Ni lowers that swar by 1 semitone (very next key to the left).',
    practicalTip: 'Only 4 swaras can ever be Komal: Re, Ga, Dha, and Ni. Think "flat line underneath = lowered pitch".',
    demoOffsets: [
      { offset: 2, durationSec: 0.42, delayMs: 0 },
      { offset: 1, durationSec: 0.55, delayMs: 440 },
      { offset: 4, durationSec: 0.42, delayMs: 1050 },
      { offset: 3, durationSec: 0.55, delayMs: 1490 },
    ],
  },
  {
    id: 'tivra',
    category: 'swar',
    name: 'Tivra Madhyam (Sharp Vertical Bar)',
    hindiTerm: 'तीव्र मध्यम (ऊपर खड़ी रेखा)',
    visualKind: 'tivra',
    sampleText: 'Ma│',
    rule: 'A short VERTICAL line directly ABOVE Ma raises Madhyam by 1 semitone (very next key to the right). Signature voice of Raag Yaman!',
    practicalTip: 'Ma is the ONLY swar that becomes Tivra (sharp) in Hindustani music.',
    demoOffsets: [
      { offset: 5, durationSec: 0.48, delayMs: 0 },
      { offset: 6, durationSec: 0.58, delayMs: 520 },
      { offset: 7, durationSec: 0.72, delayMs: 1120 },
    ],
  },
  {
    id: 'mandra',
    category: 'saptak',
    name: 'Mandra Saptak (Lower Octave Dot Below)',
    hindiTerm: 'मंद्र सप्तक (नीचे बिंदु)',
    visualKind: 'mandra',
    sampleText: 'Nị  Dhạ  Pạ',
    rule: 'A centered dot BELOW a swar places it one full octave lower than Madhya Sa (deep, resonant left-of-Sa register).',
    practicalTip: 'Most Bandishes open with Mandra Nị → Sa (like Raag Yaman: Nị Re Ga Ma│ Dha Ni Sȧ).',
    demoOffsets: [
      { offset: -5, durationSec: 0.45, delayMs: 0 },
      { offset: -3, durationSec: 0.45, delayMs: 460 },
      { offset: -1, durationSec: 0.45, delayMs: 920 },
      { offset: 0, durationSec: 0.75, delayMs: 1380 },
    ],
  },
  {
    id: 'taar',
    category: 'saptak',
    name: 'Taar Saptak (Higher Octave Dot Above)',
    hindiTerm: 'तार सप्तक (ऊपर बिंदु)',
    visualKind: 'taar',
    sampleText: 'Sȧ  Rė  Gȧ',
    rule: 'A centered dot ABOVE a swar places it one full octave higher (bright climactic Antara register).',
    practicalTip: 'Dot below = down low (Mandra). No dot = middle (Madhya). Dot above = up high (Taar).',
    demoOffsets: [
      { offset: 11, durationSec: 0.42, delayMs: 0 },
      { offset: 12, durationSec: 0.48, delayMs: 440 },
      { offset: 14, durationSec: 0.48, delayMs: 940 },
      { offset: 16, durationSec: 0.72, delayMs: 1440 },
    ],
  },
  {
    id: 'avagrah',
    category: 'rhythm',
    name: 'Avagrah (Sustained Beat Dash)',
    hindiTerm: 'अवग्रह (– या S)',
    visualKind: 'avagrah',
    sampleText: 'Ga  –  Re  –',
    rule: 'A dash (–) or "S" following a swar means HOLD the previous key down smoothly across that extra matra—do NOT strike it again!',
    practicalTip: 'Functions just like a Western Tie or Half/Whole note hold. Count the matra silently while sustaining.',
    demoOffsets: [
      { offset: 4, durationSec: 1.05, delayMs: 0 },
      { offset: 2, durationSec: 1.05, delayMs: 1100 },
      { offset: 0, durationSec: 1.05, delayMs: 2200 },
    ],
  },
  {
    id: 'dugun',
    category: 'rhythm',
    name: 'Dugun Crescent (2 Swaras in 1 Matra)',
    hindiTerm: 'दुगुन चन्द्राकार (⌣)',
    visualKind: 'dugun',
    sampleText: 'SaRe  GaMa',
    rule: 'A curved crescent bracket UNDER 2 swaras packs BOTH notes evenly into a single matra (½ matra each—just like paired Western eighth notes).',
    practicalTip: 'Keep the Tabla pulse steady—your fingers double speed while the beat stays calm!',
    demoOffsets: [
      { offset: 0, durationSec: 0.22, delayMs: 0 },
      { offset: 2, durationSec: 0.22, delayMs: 240 },
      { offset: 4, durationSec: 0.22, delayMs: 480 },
      { offset: 5, durationSec: 0.22, delayMs: 720 },
      { offset: 7, durationSec: 0.55, delayMs: 960 },
    ],
  },
  {
    id: 'tigun',
    category: 'rhythm',
    name: 'Tigun / Chaugun Bracket (3 or 4 per Matra)',
    hindiTerm: 'तिगुन / चौगुन (3–4 स्वर/मात्रा)',
    visualKind: 'chaugun',
    sampleText: 'SaReGaMa',
    rule: '3 swaras inside a crescent = Tigun (triplets); 4 swaras inside a crescent = Chaugun (fast Drut Taans, like Western 16th notes).',
    practicalTip: 'Always aim your eye on the strong landing swar right AFTER the fast crescent group!',
    demoOffsets: [
      { offset: 0, durationSec: 0.14, delayMs: 0 },
      { offset: 2, durationSec: 0.14, delayMs: 145 },
      { offset: 4, durationSec: 0.14, delayMs: 290 },
      { offset: 5, durationSec: 0.14, delayMs: 435 },
      { offset: 7, durationSec: 0.65, delayMs: 580 },
    ],
  },
  {
    id: 'sam',
    category: 'taal',
    name: 'Sam (×) — Beat 1 Resolution',
    hindiTerm: 'सम (×)',
    visualKind: 'sam',
    sampleText: '× (Matra 1)',
    rule: 'The cross symbol (×) ALWAYS marks Matra 1—the rhythmic home where melody, Tihai, and Tabla reunite with a bold clap (Taali).',
    practicalTip: 'In Bandishes, melodies often start on Beat 9 (Khali) or Beat 12 and build excitement to land right on × Sam!',
    demoOffsets: [
      { offset: 7, durationSec: 0.3, delayMs: 0 },
      { offset: 4, durationSec: 0.3, delayMs: 320 },
      { offset: 2, durationSec: 0.3, delayMs: 640 },
      { offset: 0, durationSec: 0.9, delayMs: 960 },
    ],
  },
  {
    id: 'khali',
    category: 'taal',
    name: 'Khali (0) — Open Wave Beat',
    hindiTerm: 'खाली (0)',
    visualKind: 'khali',
    sampleText: '0 (Wave)',
    rule: 'The zero (0) marks the light, open "wave of the hand" Vibhag (e.g., Matra 9 in Teentaal, Matra 5 in Keherwa) with no heavy bass Tabla stroke.',
    practicalTip: 'Khali acts as the rhythmic compass halfway through the cycle—listen for the lighter "Na / Tin" sound.',
    demoOffsets: [
      { offset: 7, durationSec: 0.35, delayMs: 0 },
      { offset: 9, durationSec: 0.35, delayMs: 380 },
      { offset: 11, durationSec: 0.35, delayMs: 760 },
      { offset: 12, durationSec: 0.6, delayMs: 1140 },
    ],
  },
  {
    id: 'taali',
    category: 'taal',
    name: 'Taali Numbers (2, 3) & Vibhag Bars (|)',
    hindiTerm: 'ताली (2, 3) और विभाग रेखा (|)',
    visualKind: 'taali',
    sampleText: '|  2  |  0  |  3  |',
    rule: 'Vertical bars divide the Taal into Vibhags (measures). Numbers 2, 3 mark subsequent claps (e.g., Teentaal = × | 2 | 0 | 3).',
    practicalTip: 'Teentaal has 4 Vibhags of 4 matras (4+4+4+4 = 16). Keherwa has 2 Vibhags of 4 (4+4 = 8). Dadra has 2 of 3 (3+3 = 6).',
    demoOffsets: [
      { offset: 0, durationSec: 0.32, delayMs: 0 },
      { offset: 4, durationSec: 0.32, delayMs: 360 },
      { offset: 7, durationSec: 0.32, delayMs: 720 },
      { offset: 12, durationSec: 0.55, delayMs: 1080 },
    ],
  },
  {
    id: 'kan',
    category: 'ornament',
    name: 'Kan-Swar (Superscript Grace Touch)',
    hindiTerm: 'कण स्वर',
    visualKind: 'kan',
    sampleText: 'ᴾᵃGa',
    rule: 'A tiny superscript swar written just before a main swar means brush it feather-lightly (~50ms) and immediately land on the main note.',
    practicalTip: 'Gives keyboard/harmonium phrasing the delicate human touch of Indian classical vocal music.',
    demoOffsets: [
      { offset: 7, durationSec: 0.08, delayMs: 0 },
      { offset: 4, durationSec: 0.72, delayMs: 85 },
      { offset: 4, durationSec: 0.08, delayMs: 860 },
      { offset: 2, durationSec: 0.72, delayMs: 945 },
    ],
  },
  {
    id: 'meend',
    category: 'ornament',
    name: 'Meend Arc (⌒ Smooth Glide)',
    hindiTerm: 'मींड (⌒)',
    visualKind: 'meend',
    sampleText: 'Pa ⌒ Ga',
    rule: 'An overhead arc linking two swaras asks for a silky continuous glide. On a keyboard, simulate Meend with tight legato finger overlap through intermediate Raag swaras.',
    practicalTip: 'Keep the wrist supple and never leave dry silence between notes inside a Meend arc.',
    demoOffsets: [
      { offset: 7, durationSec: 0.25, delayMs: 0 },
      { offset: 6, durationSec: 0.16, delayMs: 220 },
      { offset: 4, durationSec: 0.85, delayMs: 360 },
    ],
  },
];

// =========================================================================
// 8-LESSON PROGRESSIVE BHATKHANDE LIPI COURSE
// =========================================================================

export interface BhatkhandeLessonCell {
  offset: number; // semitone offset from Madhya Sa
  durationMatras?: number; // 2 = Avagrah dash, 0.5 = Dugun crescent
  kanOffset?: number; // optional grace note offset
  taalMarker?: string; // '×' | '2' | '0' | '3'
}

export interface BhatkhandeCourseLesson {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  coreConcept: string;
  guruTip: string;
  exampleCells: BhatkhandeLessonCell[];
  checkpointPrompt: string;
  /** Playable sequence of semitone offsets relative to Madhya Sa */
  checkpointOffsets: { offset: number; label: string }[];
}

export const BHATKHANDE_COURSE_LESSONS: BhatkhandeCourseLesson[] = [
  {
    id: 'bh-01-shuddha',
    number: 1,
    title: 'The 7 Shuddha Swaras & Movable Sa',
    subtitle: 'Reading pure Bilawal notation in any chosen Sa scale',
    coreConcept:
      'Pt. Vishnu Narayan Bhatkhande’s system uses clean letters Sa, Re, Ga, Ma, Pa, Dha, Ni with NO extra marks for Shuddha (natural) notes. Because Indian notation is relative, the exact same sheet works whether your Sa is Kali 1 (C♯) or Safed 1 (C)!',
    guruTip: 'Recite each swar aloud as you press the key so your eyes, voice, and fingers lock together.',
    exampleCells: [
      { offset: 0, taalMarker: '×' },
      { offset: 2 },
      { offset: 4 },
      { offset: 5 },
      { offset: 7, taalMarker: '2' },
      { offset: 9 },
      { offset: 11 },
      { offset: 12 },
    ],
    checkpointPrompt: 'Read and play this Shuddha Aaroh phrase on your keyboard: Sa → Re → Ga → Pa → Ga → Re → Sa.',
    checkpointOffsets: [
      { offset: 0, label: 'Sa' },
      { offset: 2, label: 'Re' },
      { offset: 4, label: 'Ga' },
      { offset: 7, label: 'Pa' },
      { offset: 4, label: 'Ga' },
      { offset: 2, label: 'Re' },
      { offset: 0, label: 'Sa' },
    ],
  },
  {
    id: 'bh-02-komal-tivra',
    number: 2,
    title: 'Komal Underline & Tivra Ma Vertical Bar',
    subtitle: 'Spotting all 5 Vikrit (altered) swaras instantly',
    coreConcept:
      'Whenever you see a horizontal underline under re, ga, dha, or ni, move 1 semitone LEFT (lower). Whenever you see a vertical bar above Ma│, move 1 semitone RIGHT (higher). That single visual pair covers ALL 12 keys of the octave!',
    guruTip: 'Underline = Down (Komal). Vertical bar up = Up (Tivra Ma). Instant muscle memory!',
    exampleCells: [
      { offset: 0, taalMarker: '×' },
      { offset: 1 }, // komal re
      { offset: 4 }, // shuddha Ga
      { offset: 6 }, // tivra Ma
      { offset: 7, taalMarker: '2' },
      { offset: 8 }, // komal dha
      { offset: 10 }, // komal ni
      { offset: 12 },
    ],
    checkpointPrompt: 'Read the underlines & vertical bar carefully: Sa → komal re → Shuddha Ga → Tivra Ma│ → Pa → komal dha → Pa.',
    checkpointOffsets: [
      { offset: 0, label: 'Sa' },
      { offset: 1, label: 're (Komal)' },
      { offset: 4, label: 'Ga (Shuddha)' },
      { offset: 6, label: 'Ma│ (Tivra)' },
      { offset: 7, label: 'Pa' },
      { offset: 8, label: 'dha (Komal)' },
      { offset: 7, label: 'Pa' },
    ],
  },
  {
    id: 'bh-03-saptaks',
    number: 3,
    title: 'Three Saptaks: Mandra (• Below) & Taar (• Above)',
    subtitle: 'Navigating octaves fluently with dot placement',
    coreConcept:
      'A dot directly BELOW a swar drops it to the low Mandra Saptak (left of Madhya Sa). A dot directly ABOVE raises it to the bright Taar Saptak (octave right). No dot always means your home Madhya Saptak.',
    guruTip: 'In Raag Yaman, notice how Mandra Nị pulls magnetically up into Madhya Sa, and Madhya Ni pulls up into Taar Sȧ!',
    exampleCells: [
      { offset: -5, taalMarker: '×' },
      { offset: -1 },
      { offset: 0 },
      { offset: 4 },
      { offset: 7, taalMarker: '2' },
      { offset: 11 },
      { offset: 12 },
      { offset: 14 },
    ],
    checkpointPrompt: 'Play across all 3 Saptaks: Mandra Pạ → Mandra Nị → Madhya Sa → Pa → Taar Sȧ → Taar Rė.',
    checkpointOffsets: [
      { offset: -5, label: 'Pạ (Mandra)' },
      { offset: -1, label: 'Nị (Mandra)' },
      { offset: 0, label: 'Sa (Madhya)' },
      { offset: 7, label: 'Pa (Madhya)' },
      { offset: 12, label: 'Sȧ (Taar)' },
      { offset: 14, label: 'Rė (Taar)' },
    ],
  },
  {
    id: 'bh-04-avagrah',
    number: 4,
    title: 'Avagrah (– / S): Reading Sustained Matras',
    subtitle: 'Holding long vocal-style notes across beats',
    coreConcept:
      'In Bhatkhande Lipi, every box is 1 matra (beat). When a dash (–) or "S" appears after a swar (e.g., Ga – –), do NOT replay the key—hold Ga smoothly across all 3 matras so the Raag’s Vadi note breathes!',
    guruTip: 'Think of each "–" as an extra beat added onto the finger already holding the key.',
    exampleCells: [
      { offset: 4, durationMatras: 2, taalMarker: '×' },
      { offset: 2, durationMatras: 2 },
      { offset: 0, durationMatras: 2, taalMarker: '2' },
      { offset: -1 },
      { offset: 0 },
    ],
    checkpointPrompt: 'Play this Bhupali hold phrase (sustain each Avagrah note smoothly!): Ga (2m) → Re (2m) → Sa (2m) → Dhạ → Sa.',
    checkpointOffsets: [
      { offset: 4, label: 'Ga – (Hold 2m)' },
      { offset: 2, label: 'Re – (Hold 2m)' },
      { offset: 0, label: 'Sa – (Hold 2m)' },
      { offset: -3, label: 'Dhạ' },
      { offset: 0, label: 'Sa' },
    ],
  },
  {
    id: 'bh-05-dugun-crescents',
    number: 5,
    title: 'Dugun & Chaugun Crescents (½ & ¼ Matra)',
    subtitle: 'Reading fast Alankars and Taans inside one beat',
    coreConcept:
      'When 2 swaras sit together over a curved crescent bracket (⌣), play BOTH inside 1 single matra (Dugun = double speed). When 4 swaras share one crescent, play all 4 cleanly in 1 matra (Chaugun = 4× speed).',
    guruTip: 'Say "Sa-Re" smoothly in the time of one "Dha" beat—never speed up the underlying Taal!',
    exampleCells: [
      { offset: 0, durationMatras: 0.5, taalMarker: '×' },
      { offset: 2, durationMatras: 0.5 },
      { offset: 4, durationMatras: 0.5 },
      { offset: 5, durationMatras: 0.5 },
      { offset: 7, durationMatras: 1, taalMarker: '2' },
      { offset: 4, durationMatras: 0.5 },
      { offset: 2, durationMatras: 0.5 },
      { offset: 0, durationMatras: 1 },
    ],
    checkpointPrompt: 'Play this Dugun crescent run landing cleanly on Pa and Sa: (Sa-Re) (Ga-Ma) Pa → (Ga-Re) Sa.',
    checkpointOffsets: [
      { offset: 0, label: 'Sa (½m)' },
      { offset: 2, label: 'Re (½m)' },
      { offset: 4, label: 'Ga (½m)' },
      { offset: 5, label: 'Ma (½m)' },
      { offset: 7, label: 'Pa (1m)' },
      { offset: 4, label: 'Ga (½m)' },
      { offset: 2, label: 'Re (½m)' },
      { offset: 0, label: 'Sa (1m)' },
    ],
  },
  {
    id: 'bh-06-taal-lipi',
    number: 6,
    title: 'Taal Lipi: Sam (×), Khali (0) & Vibhag Bars',
    subtitle: 'Reading the rhythmic skeleton underneath every Bandish',
    coreConcept:
      'Bhatkhande notation aligns every swar directly above its Taal marker: × = Sam (Beat 1 clap), 0 = Khali (open wave), and 2, 3 = Taali claps. Vertical lines split the cycle into Vibhags (4+4+4+4 in Teentaal).',
    guruTip: 'Always find the × (Sam) column FIRST before playing a Bandish—that is your anchor target!',
    exampleCells: [
      { offset: 0, taalMarker: '×' },
      { offset: 2 },
      { offset: 4 },
      { offset: 7 },
      { offset: 9, taalMarker: '2' },
      { offset: 7 },
      { offset: 4 },
      { offset: 2 },
      { offset: 0, taalMarker: '0' },
      { offset: 4 },
      { offset: 7 },
      { offset: 12 },
    ],
    checkpointPrompt: 'Follow the Vibhag landmarks (× Sam → 2 Taali → 0 Khali → × Sam): Sa → Ga → Pa → Dha → Pa → Ga → Re → Sa.',
    checkpointOffsets: [
      { offset: 0, label: 'Sa (× Sam)' },
      { offset: 4, label: 'Ga' },
      { offset: 7, label: 'Pa' },
      { offset: 9, label: 'Dha (2 Taali)' },
      { offset: 7, label: 'Pa' },
      { offset: 4, label: 'Ga (0 Khali)' },
      { offset: 2, label: 'Re' },
      { offset: 0, label: 'Sa (× Sam!)' },
    ],
  },
  {
    id: 'bh-07-alankaran',
    number: 7,
    title: 'Kan-Swar Grace Notes & Meend Glides',
    subtitle: 'Reading Indian ornamentation marks like a vocalist',
    coreConcept:
      'A tiny superscript swar (like ᴾᵃGa) is a Kan-swar: brush it lightly just before landing on the main swar. An arc over two notes (Pa ⌒ Ga) is a Meend: connect them legato with zero gap.',
    guruTip: 'Touch the Kan-swar as lightly as a feather—the main swar carries the full weight and beat.',
    exampleCells: [
      { offset: 4, kanOffset: 7, taalMarker: '×' },
      { offset: 2, kanOffset: 4 },
      { offset: 0, durationMatras: 2 },
      { offset: 7, kanOffset: 9, taalMarker: '2' },
      { offset: 6 },
      { offset: 4, durationMatras: 2 },
    ],
    checkpointPrompt: 'Play this ornamented Yaman phrase (grace touch into main swar): Pa → Ga → Ga → Re → Sa → Nị → Re → Ga.',
    checkpointOffsets: [
      { offset: 7, label: 'Kan Pa' },
      { offset: 4, label: 'Ga' },
      { offset: 2, label: 'Re' },
      { offset: 0, label: 'Sa' },
      { offset: -1, label: 'Nị (Mandra)' },
      { offset: 2, label: 'Re' },
      { offset: 4, label: 'Ga (Vadi!)' },
    ],
  },
  {
    id: 'bh-08-bandish',
    number: 8,
    title: 'Reading a Full Bandish (Sthayi & Antara)',
    subtitle: 'Putting Swaras, Saptak, Avagrah & Teentaal together',
    coreConcept:
      'A classical Bandish has two sections: Sthayi (lower/middle octave refrain revolving around Vadi and landing on × Sam) and Antara (soaring into Taar Sȧ). You now have EVERY symbol needed to sight-read authentic Indian notation books!',
    guruTip: 'Notice how the Yaman Pakad (Nị Re Ga, Ma│ Dha Ni Sȧ) locks straight into the 4-matra Teentaal Vibhags.',
    exampleCells: [
      { offset: -1, taalMarker: '×' },
      { offset: 2 },
      { offset: 4 },
      { offset: 6 },
      { offset: 9, taalMarker: '2' },
      { offset: 11 },
      { offset: 12, durationMatras: 2 },
    ],
    checkpointPrompt: 'Sight-read the opening Sthayi line of Raag Yaman: Nị → Re → Ga → Ma│ → Pa → Ga → Re → Sa.',
    checkpointOffsets: [
      { offset: -1, label: 'Nị (× Sam)' },
      { offset: 2, label: 'Re' },
      { offset: 4, label: 'Ga' },
      { offset: 6, label: 'Ma│ (Tivra)' },
      { offset: 7, label: 'Pa (2 Taali)' },
      { offset: 4, label: 'Ga' },
      { offset: 2, label: 'Re' },
      { offset: 0, label: 'Sa (0 Khali)' },
    ],
  },
];

// =========================================================================
// FULL ANNOTATED BANDISH CHARTS (Interactive Sthayi & Antara Reader)
// =========================================================================

export interface BandishCell {
  matra: number; // 1..16 (or 1..8)
  offset: number; // semitone offset from Madhya Sa
  /** Optional second swar for Dugun (2 swaras in 1 matra) */
  dugunSecondOffset?: number;
  isAvagrah?: boolean; // true = hold previous swar ('–')
  kanOffset?: number;
  lyric?: string;
}

export interface BandishChart {
  id: string;
  title: string;
  raag: string;
  thaat: string;
  taal: IndianTaalId;
  tempoBpm: number;
  vadiSamvadi: string;
  timeOfDay: string;
  description: string;
  sthayi: BandishCell[];
  antara: BandishCell[];
}

export const BANDISH_CHARTS: BandishChart[] = [
  {
    id: 'bandish-yaman-teentaal',
    title: 'Eri Aali Piya Bin (Chhota Khayal)',
    raag: 'Raag Yaman',
    thaat: 'Kalyan Thaat (Tivra Ma│)',
    taal: 'teentaal',
    tempoBpm: 88,
    vadiSamvadi: 'Vadi Ga · Samvadi Ni',
    timeOfDay: 'Early Evening (1st Prahar of Night)',
    description:
      'The most famous beginner-to-concert Teentaal Bandish in Raag Yaman—spot the Tivra Ma│ vertical stroke, Mandra Nị dot, and Avagrah holds.',
    sthayi: [
      { matra: 1, offset: 4, lyric: 'E-' },
      { matra: 2, offset: 4, isAvagrah: true, lyric: '–' },
      { matra: 3, offset: 6, lyric: 'ri' },
      { matra: 4, offset: 7, lyric: 'aa-' },
      { matra: 5, offset: 9, lyric: 'li' },
      { matra: 6, offset: 7, lyric: 'pi-' },
      { matra: 7, offset: 6, dugunSecondOffset: 4, lyric: 'ya' },
      { matra: 8, offset: 2, lyric: 'bin' },
      { matra: 9, offset: -1, lyric: 'sa-' },
      { matra: 10, offset: 2, lyric: 'khi' },
      { matra: 11, offset: 4, lyric: 'ka-' },
      { matra: 12, offset: 6, lyric: 'la' },
      { matra: 13, offset: 4, kanOffset: 7, lyric: 'na' },
      { matra: 14, offset: 2, lyric: 'pa-' },
      { matra: 15, offset: 0, lyric: 'ra-' },
      { matra: 16, offset: 0, isAvagrah: true, lyric: 'ta' },
    ],
    antara: [
      { matra: 1, offset: 7, lyric: 'Ja-' },
      { matra: 2, offset: 7, lyric: 'ba' },
      { matra: 3, offset: 11, lyric: 'se' },
      { matra: 4, offset: 12, lyric: 'pi-' },
      { matra: 5, offset: 12, isAvagrah: true, lyric: 'ya' },
      { matra: 6, offset: 14, lyric: 'pa-' },
      { matra: 7, offset: 16, dugunSecondOffset: 14, lyric: 'ra-' },
      { matra: 8, offset: 12, lyric: 'de-' },
      { matra: 9, offset: 11, lyric: 'sa' },
      { matra: 10, offset: 9, lyric: 'ga-' },
      { matra: 11, offset: 7, lyric: 'va-' },
      { matra: 12, offset: 6, lyric: 'na' },
      { matra: 13, offset: 7, lyric: 'ki-' },
      { matra: 14, offset: 4, lyric: 'nho' },
      { matra: 15, offset: 2, lyric: 're' },
      { matra: 16, offset: 0, lyric: '–' },
    ],
  },
  {
    id: 'bandish-bhupali-teentaal',
    title: 'Payaliya Jhankar (Pentatonic Classic)',
    raag: 'Raag Bhupali',
    thaat: 'Kalyan Thaat (Varjit Ma, Ni)',
    taal: 'teentaal',
    tempoBpm: 92,
    vadiSamvadi: 'Vadi Ga · Samvadi Dha',
    timeOfDay: 'Evening',
    description:
      'Pure 5-swar Audav Raag (Sa Re Ga Pa Dha) with zero Ma and zero Ni. Ideal for practicing clean Avagrah holds and Dugun pairs in Teentaal.',
    sthayi: [
      { matra: 1, offset: 4, lyric: 'Pa-' },
      { matra: 2, offset: 2, lyric: 'ya-' },
      { matra: 3, offset: 0, lyric: 'li-' },
      { matra: 4, offset: -3, lyric: 'ya' },
      { matra: 5, offset: 0, lyric: 'jhan-' },
      { matra: 6, offset: 2, lyric: 'kaa-' },
      { matra: 7, offset: 4, isAvagrah: true, lyric: '–' },
      { matra: 8, offset: 7, lyric: 'ra' },
      { matra: 9, offset: 9, lyric: 'mo-' },
      { matra: 10, offset: 7, lyric: 'ri' },
      { matra: 11, offset: 4, dugunSecondOffset: 7, lyric: 'jhan-' },
      { matra: 12, offset: 4, lyric: 'ka-' },
      { matra: 13, offset: 2, lyric: 'ra' },
      { matra: 14, offset: 0, lyric: 'ba-' },
      { matra: 15, offset: 2, lyric: 'je' },
      { matra: 16, offset: 0, isAvagrah: true, lyric: '–' },
    ],
    antara: [
      { matra: 1, offset: 4, lyric: 'Pi-' },
      { matra: 2, offset: 7, lyric: 'ya' },
      { matra: 3, offset: 9, lyric: 'sa-' },
      { matra: 4, offset: 12, lyric: 'ma-' },
      { matra: 5, offset: 12, isAvagrah: true, lyric: 'jha-' },
      { matra: 6, offset: 14, lyric: 've' },
      { matra: 7, offset: 16, lyric: 'na' },
      { matra: 8, offset: 14, lyric: 'ma-' },
      { matra: 9, offset: 12, lyric: 'na' },
      { matra: 10, offset: 9, lyric: 'ki' },
      { matra: 11, offset: 7, dugunSecondOffset: 9, lyric: 'ba-' },
      { matra: 12, offset: 7, lyric: 'ti-' },
      { matra: 13, offset: 4, lyric: 'ya' },
      { matra: 14, offset: 2, lyric: 're' },
      { matra: 15, offset: 0, lyric: '–' },
      { matra: 16, offset: 0, isAvagrah: true, lyric: '–' },
    ],
  },
  {
    id: 'bandish-bhairav-keherwa',
    title: 'Jaago Mohan Pyare (Morning Devotional)',
    raag: 'Raag Bhairav',
    thaat: 'Bhairav Thaat (Komal re, dha)',
    taal: 'keherwa',
    tempoBpm: 80,
    vadiSamvadi: 'Vadi dha · Samvadi re',
    timeOfDay: 'Early Dawn (Sandhiprakash)',
    description:
      'Practice reading Komal underlines on re and dha inside an 8-matra Keherwa cycle (4+4: × Sam on Beat 1, 0 Khali on Beat 5).',
    sthayi: [
      { matra: 1, offset: 0, lyric: 'Jaa-' },
      { matra: 2, offset: 1, lyric: 'go' },
      { matra: 3, offset: 4, lyric: 'Mo-' },
      { matra: 4, offset: 5, lyric: 'han' },
      { matra: 5, offset: 7, lyric: 'pyaa-' },
      { matra: 6, offset: 8, lyric: '–' },
      { matra: 7, offset: 7, dugunSecondOffset: 5, lyric: 're' },
      { matra: 8, offset: 4, lyric: '–' },
    ],
    antara: [
      { matra: 1, offset: 5, lyric: 'Bho-' },
      { matra: 2, offset: 8, lyric: 'ra' },
      { matra: 3, offset: 11, lyric: 'bha-' },
      { matra: 4, offset: 12, lyric: 'yi' },
      { matra: 5, offset: 13, lyric: 'a-' },
      { matra: 6, offset: 12, lyric: 'ba' },
      { matra: 7, offset: 8, dugunSecondOffset: 7, lyric: 'jhaa-' },
      { matra: 8, offset: 5, lyric: 'go' },
    ],
  },
];
