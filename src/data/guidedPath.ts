import { LearnerStore, LearningStyle, Lesson, TrinityGradeId } from '../types/music';
import { getLocalDateKey } from '../utils/storage';
import { CHORD_FAST_TRACK_LESSONS } from './chordFastTrack';
import { LESSONS } from './curriculum';
import { INDIAN_LESSONS, INDIAN_LH_DRONE_WORKOUTS } from './indianCurriculum';
import { ALL_TRINITY_LESSONS } from './trinitySyllabus';

export type WesternTrackId = 'complete' | 'chord-21-day';

export type GuidedStepKind =
  | 'lesson'
  | 'reward-song'
  | 'trinity-piece'
  | 'trinity-tech'
  | 'trinity-drill'
  | 'trinity-supporting'
  | 'trinity-mock'
  | 'sheet-trainer'
  | 'studio-clinic';

export type StudioDestinationTab =
  | 'guru'
  | 'ear'
  | 'theory'
  | 'posture'
  | 'rhythm'
  | 'leftHand'
  | 'drills'
  | 'taal'
  | 'lhDrone'
  | 'alankar';

export interface GuidedStepAction {
  type: 'lesson' | 'trinity' | 'sheet-trainer' | 'studio';
  lessonId?: string;
  trinityGrade?: TrinityGradeId;
  trinitySection?: 'repertoire' | 'technical' | 'supporting' | 'mock';
  trinitySupportingTab?: 'sight-reading' | 'aural' | 'improvisation' | 'knowledge';
  openChordDrill?: boolean;
  studioTab?: StudioDestinationTab;
  notationTradition?: 'western' | 'indian';
}

export interface GuidedPathStep {
  id: string;
  phaseId: 1 | 2 | 3 | 4 | 5;
  kind: GuidedStepKind;
  title: string;
  subtitle: string;
  estMinutes: number;
  action: GuidedStepAction;
}

export interface GuidedPhase {
  id: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  timeframe: string;
  goal: string;
  steps: GuidedPathStep[];
}

export interface DailyPracticeSlot {
  slotKey: 'warmup' | 'main' | 'finale';
  label: string;
  minutesLabel: string;
  title: string;
  subtitle: string;
  completedToday: boolean;
  action: GuidedStepAction;
}

const VISITED_MILESTONES_KEY = 'keystep_guided_milestones_v1';

export function getVisitedGuidedMilestones(): Set<string> {
  try {
    const raw = localStorage.getItem(VISITED_MILESTONES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((v): v is string => typeof v === 'string'));
      }
    }
  } catch {
    // ignore storage errors
  }
  return new Set();
}

export function markGuidedMilestoneVisited(stepId: string): void {
  try {
    const current = getVisitedGuidedMilestones();
    current.add(stepId);
    localStorage.setItem(VISITED_MILESTONES_KEY, JSON.stringify([...current]));
  } catch {
    // ignore storage errors
  }
}

const LESSON_LOOKUP = new Map<string, Lesson>([
  ...LESSONS.map((l) => [l.id, l] as const),
  ...CHORD_FAST_TRACK_LESSONS.map((l) => [l.id, l] as const),
  ...INDIAN_LESSONS.map((l) => [l.id, l] as const),
  ...INDIAN_LH_DRONE_WORKOUTS.map((l) => [l.id, l] as const),
  ...ALL_TRINITY_LESSONS.map((l) => [l.id, l] as const),
]);

export function resolveGuidedLesson(lessonId?: string): Lesson | null {
  if (!lessonId) return null;
  return LESSON_LOOKUP.get(lessonId) ?? null;
}

// =============================================================================
// WESTERN 5-PHASE ZERO-TO-FLUENT GUIDED PATH
// =============================================================================

export const GUIDED_PHASES: GuidedPhase[] = [
  {
    id: 1,
    title: 'Phase 1 · First Keys, Rhythm & Posture',
    subtitle: 'Find Middle C, build curved-finger posture, master key lengths, and play your first melodies',
    timeframe: 'Weeks 1–2',
    goal: 'Comfortable 5-finger C position, note-length control, and landmark staff awareness',
    steps: [
      {
        id: 'gp-1-1',
        phaseId: 1,
        kind: 'lesson',
        title: 'Finding Middle C (C4)',
        subtitle: '2-black-key landmark · Fingers 1–3',
        estMinutes: 4,
        action: { type: 'lesson', lessonId: 'finding-middle-c' },
      },
      {
        id: 'gp-1-2',
        phaseId: 1,
        kind: 'lesson',
        title: 'Five-Finger C Position',
        subtitle: 'C4 to G4 · One finger per key',
        estMinutes: 4,
        action: { type: 'lesson', lessonId: 'five-finger-c-position' },
      },
      {
        id: 'gp-1-posture',
        phaseId: 1,
        kind: 'studio-clinic',
        title: 'Posture & Curved-Finger Clinic',
        subtitle: 'Bench height, relaxed wrist & natural C-arch hand shape',
        estMinutes: 3,
        action: { type: 'studio', studioTab: 'posture' },
      },
      {
        id: 'gp-1-3',
        phaseId: 1,
        kind: 'lesson',
        title: 'Hot Cross Buns',
        subtitle: 'First tune · Quarter & half-note rhythm',
        estMinutes: 4,
        action: { type: 'lesson', lessonId: 'hot-cross-buns' },
      },
      {
        id: 'gp-1-lengths',
        phaseId: 1,
        kind: 'lesson',
        title: 'Note Lengths: Whole, Half, Quarter & Eighth',
        subtitle: 'Hold keys accurately from 4 beats down to ½ beat',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'note-lengths-whole-to-eighth' },
      },
      {
        id: 'gp-1-hold',
        phaseId: 1,
        kind: 'lesson',
        title: 'Key Hold Control: Long Legato vs. Short Taps',
        subtitle: 'Dotted half (3 beats) vs. crisp quarter release control',
        estMinutes: 4,
        action: { type: 'lesson', lessonId: 'key-release-legato-holds' },
      },
      {
        id: 'gp-1-4',
        phaseId: 1,
        kind: 'lesson',
        title: '3-Black-Key Landmark (F4–C5)',
        subtitle: 'Spot F and upper white keys effortlessly',
        estMinutes: 4,
        action: { type: 'lesson', lessonId: 'black-key-landmarks' },
      },
      {
        id: 'gp-1-5',
        phaseId: 1,
        kind: 'lesson',
        title: 'Finger Independence: Steps & Thirds',
        subtitle: 'Wake up fingers 4 and 5 smoothly',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'finger-independence-steps-skips' },
      },
      {
        id: 'gp-1-notation',
        phaseId: 1,
        kind: 'sheet-trainer',
        title: 'Notation Academy: The 5 Landmark Anchors',
        subtitle: 'Learn Treble G, Middle C & Bass F without counting lines',
        estMinutes: 5,
        action: { type: 'sheet-trainer', notationTradition: 'western' },
      },
      {
        id: 'gp-1-6',
        phaseId: 1,
        kind: 'lesson',
        title: 'Mary Had a Little Lamb',
        subtitle: 'Complete beginner melody in C position',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'mary-had-a-little-lamb' },
      },
      {
        id: 'gp-1-7',
        phaseId: 1,
        kind: 'lesson',
        title: 'Ode to Joy — Main Theme',
        subtitle: 'Beethoven stepwise melody flow',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ode-to-joy-rh' },
      },
      {
        id: 'gp-1-10',
        phaseId: 1,
        kind: 'lesson',
        title: 'Rhythm Builder: Dotted Notes & Eighths',
        subtitle: 'Counting "1-and-2-and" with steady bounce',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'dotted-rhythm-echoes' },
      },
      {
        id: 'gp-1-11',
        phaseId: 1,
        kind: 'reward-song',
        title: 'Reward Song: Jana Gana Mana (Easy)',
        subtitle: 'National Anthem · All white keys in C Major',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'jana-gana-mana-easy' },
      },
    ],
  },
  {
    id: 2,
    title: 'Phase 2 · Scales, Fingering Mastery & Black Keys',
    subtitle: 'Master thumb-under crossings, finger agility, F♯ & B♭, and build ear recognition',
    timeframe: 'Weeks 3–5',
    goal: 'Smooth 1-octave C, G, F & A minor scales with confident fingering',
    steps: [
      {
        id: 'gp-2-1',
        phaseId: 2,
        kind: 'lesson',
        title: 'Twinkle Twinkle Little Star',
        subtitle: 'Reach cleanly up to A4',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'twinkle-twinkle-rh' },
      },
      {
        id: 'gp-2-2',
        phaseId: 2,
        kind: 'lesson',
        title: 'C Major Scale (Thumb Tuck)',
        subtitle: 'Full octave 1-2-3-1-2-3-4-5 fingering',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'c-major-scale-thumb-tuck' },
      },
      {
        id: 'gp-2-tuck',
        phaseId: 2,
        kind: 'lesson',
        title: 'Fingering Mastery: Thumb-Under & Finger-Over',
        subtitle: 'Isolate 3→1 ascending tucks & 1→3/1→4 crossovers',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'fingering-thumb-under-and-over' },
      },
      {
        id: 'gp-2-3',
        phaseId: 2,
        kind: 'lesson',
        title: 'Happy Birthday (F Major · B♭)',
        subtitle: 'Your first black key in a beloved tune',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'happy-birthday-black-keys' },
      },
      {
        id: 'gp-2-4',
        phaseId: 2,
        kind: 'lesson',
        title: 'G Major Position & F♯ Scale',
        subtitle: 'Key of G Major (1♯) across one octave',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'g-major-scale-f-sharp' },
      },
      {
        id: 'gp-2-5',
        phaseId: 2,
        kind: 'lesson',
        title: 'Amazing Grace (3/4 Waltz)',
        subtitle: 'Expressive waltz leaps in G Major',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'amazing-grace-g-major' },
      },
      {
        id: 'gp-2-amin',
        phaseId: 2,
        kind: 'lesson',
        title: 'A Minor Scale & Harmonic Cadence',
        subtitle: 'Natural & harmonic minor (G♯) across one octave',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'a-minor-natural-scale-workout' },
      },
      {
        id: 'gp-2-6',
        phaseId: 2,
        kind: 'lesson',
        title: 'F Major Scale (1-2-3-4 Thumb Tuck)',
        subtitle: 'Master the special B♭ finger-4 crossing',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'f-major-scale-and-bb-drill' },
      },
      {
        id: 'gp-2-spider',
        phaseId: 2,
        kind: 'lesson',
        title: 'Finger Agility: 5-Finger Spider Walk & Shifts',
        subtitle: 'Hanon-inspired 1-3-2-4-3-5 climb & hand shifts',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'fingering-spider-and-shifts' },
      },
      {
        id: 'gp-2-ear',
        phaseId: 2,
        kind: 'studio-clinic',
        title: 'Ear Training Studio: Intervals & Melodic Echo',
        subtitle: 'Train your ear to identify steps, skips & triads live',
        estMinutes: 4,
        action: { type: 'studio', studioTab: 'ear' },
      },
      {
        id: 'gp-2-7',
        phaseId: 2,
        kind: 'reward-song',
        title: 'Reward Song: Carol of the Bells (Easy)',
        subtitle: 'Exciting 3/4 bell motif in D Minor',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'carol-of-the-bells-easy' },
      },
      {
        id: 'gp-2-8',
        phaseId: 2,
        kind: 'trinity-supporting',
        title: 'Trinity Initial: Musical Knowledge Quiz',
        subtitle: 'Note values, forte/piano & keyboard controls',
        estMinutes: 4,
        action: {
          type: 'trinity',
          trinityGrade: 'initial',
          trinitySection: 'supporting',
          trinitySupportingTab: 'knowledge',
        },
      },
    ],
  },
  {
    id: 3,
    title: 'Phase 3 · Left Hand, Chords & Trinity Initial Grade',
    subtitle: 'Build left-hand chord strength, inversions, dynamics, and pass Trinity Initial',
    timeframe: 'Weeks 6–8',
    goal: 'Play C, F, G, Am chords + inversions cleanly and pass the Initial Mock Exam',
    steps: [
      {
        id: 'gp-3-1',
        phaseId: 3,
        kind: 'lesson',
        title: 'Left-Hand Bass Anchors',
        subtitle: 'Bass Clef C3–G3 · Fingers 5 to 1',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'left-hand-bass-anchors' },
      },
      {
        id: 'gp-3-2',
        phaseId: 3,
        kind: 'lesson',
        title: 'Left-Hand Intervals: Thirds & Open Fifths',
        subtitle: '2-note harmonic shells before full triads',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'left-hand-intervals-thirds-fifths' },
      },
      {
        id: 'gp-3-3',
        phaseId: 3,
        kind: 'lesson',
        title: 'Essential Four Chords (C · F · G · Am)',
        subtitle: 'Foundation triads in the keyboard midrange',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'four-foundation-chords' },
      },
      {
        id: 'gp-3-arpeggio',
        phaseId: 3,
        kind: 'lesson',
        title: 'Broken Chords & Ballad Arpeggios',
        subtitle: 'Roll left-hand chords smoothly under melodies',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'broken-chords-arpeggios' },
      },
      {
        id: 'gp-3-theory',
        phaseId: 3,
        kind: 'studio-clinic',
        title: 'Theory Lab: Circle of Fifths & Chord Progressions',
        subtitle: 'Explore diatonic chords & I–V–vi–IV lead sheets',
        estMinutes: 4,
        action: { type: 'studio', studioTab: 'theory' },
      },
      {
        id: 'gp-3-dynamics',
        phaseId: 3,
        kind: 'lesson',
        title: 'Expression Clinic: Dynamics (p → f), Staccato & Legato',
        subtitle: 'Shape soft/loud touch and crisp vs. smooth articulation',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'dynamics-staccato-legato-clinic' },
      },
      {
        id: 'gp-3-4',
        phaseId: 3,
        kind: 'trinity-drill',
        title: 'Trinity Initial: Chord Knowledge Flash Drill',
        subtitle: 'Instant recognition of C, F & G left-hand chords',
        estMinutes: 4,
        action: {
          type: 'trinity',
          trinityGrade: 'initial',
          trinitySection: 'technical',
          openChordDrill: true,
        },
      },
      {
        id: 'gp-3-5',
        phaseId: 3,
        kind: 'trinity-tech',
        title: 'Initial Keyboard Exercise (Accomp Off)',
        subtitle: 'Right-hand melody over held left-hand chords',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'trinity-tech-init-ex' },
      },
      {
        id: 'gp-3-6',
        phaseId: 3,
        kind: 'trinity-piece',
        title: 'Trinity Initial Piece: Sunny Promenade',
        subtitle: 'Pop March with Sync Start, Fill-In & Ending cues',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'trinity-init-p1' },
      },
      {
        id: 'gp-3-7',
        phaseId: 3,
        kind: 'trinity-piece',
        title: 'Trinity Initial Piece: Carousel Waltz',
        subtitle: '3/4 Waltz with Strings voice change',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'trinity-init-p2' },
      },
      {
        id: 'gp-3-8',
        phaseId: 3,
        kind: 'trinity-piece',
        title: 'Trinity Initial Piece: Robot Parade',
        subtitle: 'Bouncy staccato synth groove',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'trinity-init-p3' },
      },
      {
        id: 'gp-3-9',
        phaseId: 3,
        kind: 'trinity-mock',
        title: 'Milestone: Initial Grade Mock Exam (100 Marks)',
        subtitle: 'Combine your 3 pieces, chords & 2 supporting tests',
        estMinutes: 8,
        action: {
          type: 'trinity',
          trinityGrade: 'initial',
          trinitySection: 'mock',
        },
      },
    ],
  },
  {
    id: 4,
    title: 'Phase 4 · Two Hands Together, 6/8 & Trinity Grade 1',
    subtitle: 'Coordinate both hands across inversions, Bach counterpoint, 6/8 meter & Grade 1 repertoire',
    timeframe: 'Weeks 9–14',
    goal: 'True two-hand independence and Trinity Grade 1 readiness',
    steps: [
      {
        id: 'gp-4-1',
        phaseId: 4,
        kind: 'lesson',
        title: 'Two-Hand Mirror & Contrary Motion',
        subtitle: 'Pure hand independence warm-up',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'contrary-motion-hand-coordination' },
      },
      {
        id: 'gp-4-2',
        phaseId: 4,
        kind: 'lesson',
        title: 'Ode to Joy — Two-Hand Duet',
        subtitle: 'Your first full two-hand song',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ode-to-joy-two-hands' },
      },
      {
        id: 'gp-4-3',
        phaseId: 4,
        kind: 'lesson',
        title: 'Smooth Chord Inversions (Zero Jumps)',
        subtitle: 'Pro voice-leading around C3',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'smooth-chord-inversions' },
      },
      {
        id: 'gp-4-dmaj',
        phaseId: 4,
        kind: 'lesson',
        title: 'D Major Scale (F♯ & C♯ · 2 Sharps)',
        subtitle: 'Two-black-key major scale flow',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'd-major-scale-two-sharps' },
      },
      {
        id: 'gp-4-68',
        phaseId: 4,
        kind: 'lesson',
        title: '6/8 Compound Meter Flow (Venetian Barcarolle)',
        subtitle: 'Rolling 1-2-3, 4-5-6 gondola rhythm',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'compound-meter-6-8-barcarolle' },
      },
      {
        id: 'gp-4-4',
        phaseId: 4,
        kind: 'reward-song',
        title: 'Reward Song: Jana Gana Mana (Medium)',
        subtitle: 'Two-hand National Anthem arrangement',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'jana-gana-mana-medium' },
      },
      {
        id: 'gp-4-5',
        phaseId: 4,
        kind: 'reward-song',
        title: 'Reward Song: Kal Ho Naa Ho Theme',
        subtitle: 'Expressive two-hand Bollywood piano ballad',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'kal-ho-naa-ho-theme' },
      },
      {
        id: 'gp-4-bach',
        phaseId: 4,
        kind: 'lesson',
        title: 'Bach — Minuet in G Major (Two-Hand)',
        subtitle: 'Baroque 3/4 independent left & right counterpoint',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'bach-minuet-in-g-two-hands' },
      },
      {
        id: 'gp-4-6',
        phaseId: 4,
        kind: 'trinity-tech',
        title: 'Grade 1 Keyboard Exercise (G Major)',
        subtitle: 'RH G Major pattern over LH G / C / D7 chords',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'trinity-tech-g1-ex' },
      },
      {
        id: 'gp-4-7',
        phaseId: 4,
        kind: 'trinity-piece',
        title: 'Trinity Grade 1 Pieces (Highland Morning)',
        subtitle: 'Flute → Strings registration in G Major',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'trinity-g1-p1' },
      },
      {
        id: 'gp-4-8',
        phaseId: 4,
        kind: 'trinity-supporting',
        title: 'Trinity Grade 1: Sight Reading (30s Prep)',
        subtitle: 'Read and perform a brand-new 4-bar piece',
        estMinutes: 5,
        action: {
          type: 'trinity',
          trinityGrade: 'grade-1',
          trinitySection: 'supporting',
          trinitySupportingTab: 'sight-reading',
        },
      },
      {
        id: 'gp-4-9',
        phaseId: 4,
        kind: 'trinity-mock',
        title: 'Milestone: Grade 1 Mock Exam (100 Marks)',
        subtitle: 'Full Grade 1 exam readiness check',
        estMinutes: 10,
        action: {
          type: 'trinity',
          trinityGrade: 'grade-1',
          trinitySection: 'mock',
        },
      },
    ],
  },
  {
    id: 5,
    title: 'Phase 5 · Classical Showpieces, Pop/Blues Grooves & Grades 2–5',
    subtitle: 'Master iconic classical repertoire, modern syncopation, blues improvisation & intermediate exams',
    timeframe: 'Month 4+',
    goal: 'Concert repertoire, expressive phrasing, improv fluency & Grade 2–5 mastery',
    steps: [
      {
        id: 'gp-5-1',
        phaseId: 5,
        kind: 'lesson',
        title: 'Canon in C — Simplified Showcase',
        subtitle: 'Flowing two-hand Pachelbel classic',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'canon-in-c-simplified' },
      },
      {
        id: 'gp-5-2',
        phaseId: 5,
        kind: 'lesson',
        title: 'Pop Ballad 4-Chord Groove (I–V–vi–IV)',
        subtitle: 'Modern pop accompaniment + right-hand pulse',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'pop-four-chord-groove' },
      },
      {
        id: 'gp-5-sync',
        phaseId: 5,
        kind: 'lesson',
        title: 'Pop Syncopation Groove (3–3–2 Pulse)',
        subtitle: 'Modern acoustic-pop rhythm across C · G · Am · F',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'pop-syncopation-right-hand-groove' },
      },
      {
        id: 'gp-5-3',
        phaseId: 5,
        kind: 'reward-song',
        title: 'Showpiece: Carol of the Bells (Medium)',
        subtitle: 'Two hands in D Minor with dramatic climax',
        estMinutes: 8,
        action: { type: 'lesson', lessonId: 'carol-of-the-bells-medium' },
      },
      {
        id: 'gp-5-4',
        phaseId: 5,
        kind: 'lesson',
        title: 'Für Elise — Iconic Opening',
        subtitle: 'Beethoven A Minor motif + LH arpeggios',
        estMinutes: 8,
        action: { type: 'lesson', lessonId: 'fur-elise-opening' },
      },
      {
        id: 'gp-5-chopin',
        phaseId: 5,
        kind: 'lesson',
        title: 'Chopin — Prelude in E Minor (Op. 28 No. 4)',
        subtitle: 'Romantic singing RH melody over descending LH chords',
        estMinutes: 8,
        action: { type: 'lesson', lessonId: 'chopin-prelude-e-minor-pedaled' },
      },
      {
        id: 'gp-5-blues',
        phaseId: 5,
        kind: 'lesson',
        title: 'C Blues & Pentatonic Improvisation Groove',
        subtitle: 'C–E♭–F–F♯–G–B♭ blues scale over LH shuffle',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'blues-pentatonic-improv-groove' },
      },
      {
        id: 'gp-5-penta',
        phaseId: 5,
        kind: 'lesson',
        title: 'Pentatonic Ballad Solo (C–D–E–G–A)',
        subtitle: 'Expressive 5-note improvisation over C–Am–F–G',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'pentatonic-improvisation-workout' },
      },
      {
        id: 'gp-5-5',
        phaseId: 5,
        kind: 'trinity-piece',
        title: 'Trinity Grade 2: City Lights Swing',
        subtitle: 'Swing Jazz in F Major with Brass voice switch',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'trinity-g2-p1' },
      },
      {
        id: 'gp-5-6',
        phaseId: 5,
        kind: 'reward-song',
        title: 'Concert Closer: Jana Gana Mana (Hard)',
        subtitle: 'Full ceremonial two-hand score',
        estMinutes: 8,
        action: { type: 'lesson', lessonId: 'jana-gana-mana-hard' },
      },
      {
        id: 'gp-5-7',
        phaseId: 5,
        kind: 'trinity-mock',
        title: 'Trinity Grades 2–5 Exam Track',
        subtitle: 'Advance through Grade 2, 3, 4 & 5 Mock Exams',
        estMinutes: 10,
        action: {
          type: 'trinity',
          trinityGrade: 'grade-2',
          trinitySection: 'mock',
        },
      },
    ],
  },
];

// =============================================================================
// HINDUSTANI CLASSICAL 5-PHASE ZERO-TO-FLUENT GUIDED RIYAZ PATH
// =============================================================================

export const INDIAN_GUIDED_PHASES: GuidedPhase[] = [
  {
    id: 1,
    title: 'Phase 1 · Achal Swaras, Posture & Shuddha Saptak',
    subtitle: 'Anchor Sa & Pa, master Swar hold lengths, Bhatkhande Lipi & authentic fingering',
    timeframe: 'Weeks 1–2',
    goal: 'Steady Shuddha Saptak across Mandra, Madhya & Taar octaves with relaxed fingering',
    steps: [
      {
        id: 'igp-1-1',
        phaseId: 1,
        kind: 'lesson',
        title: 'Sa · Pa · Sa′ Landmark Anchors',
        subtitle: 'Achal Swaras (Fixed pillars) over Tanpura',
        estMinutes: 4,
        action: { type: 'lesson', lessonId: 'ind-s1-sa-pa-anchors' },
      },
      {
        id: 'igp-1-posture',
        phaseId: 1,
        kind: 'studio-clinic',
        title: 'Harmonium & Keyboard Posture Clinic',
        subtitle: 'Relaxed wrist, thumb-on-white rule & effortless key weight',
        estMinutes: 3,
        action: { type: 'studio', studioTab: 'posture' },
      },
      {
        id: 'igp-1-2',
        phaseId: 1,
        kind: 'lesson',
        title: 'Shuddha Saptak (Bilawal Aaroh–Avroh)',
        subtitle: 'Full 8-swar Madhya Saptak with smooth thumb-under flow',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s1-shuddha-saptak' },
      },
      {
        id: 'igp-1-3',
        phaseId: 1,
        kind: 'lesson',
        title: 'Swar Lengths: Avagrah (4m), Hold (2m), Ekgun & Dugun',
        subtitle: 'Control sustained Sa – – – vs. crisp Dugun pairs',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s1-matra-lengths' },
      },
      {
        id: 'igp-1-lipi',
        phaseId: 1,
        kind: 'sheet-trainer',
        title: 'Bhatkhande Lipi Academy: Shuddha Swaras & Saptak Dots',
        subtitle: 'Read authentic Hindustani notation with Mandra/Taar dots',
        estMinutes: 5,
        action: { type: 'sheet-trainer', notationTradition: 'indian' },
      },
      {
        id: 'igp-1-4',
        phaseId: 1,
        kind: 'lesson',
        title: 'Kali 1 (C♯) Black-Key Fingering Mastery',
        subtitle: 'Classic thumb-on-white (Ga & Ni) harmonium geometry',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s1-kali1-black-key-fingering' },
      },
      {
        id: 'igp-1-5',
        phaseId: 1,
        kind: 'lesson',
        title: 'Mandra, Madhya & Taar Saptak Flow',
        subtitle: 'Connect lower (.Pa .Dha .Ni), middle & upper (Sa′ Re′) octaves',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s1-three-saptaks' },
      },
    ],
  },
  {
    id: 2,
    title: 'Phase 2 · Core Alankars, Taal & Finger Speed',
    subtitle: 'Build lightning-clean Palta fluency, thumb crossovers, Taal Sam timing & Swar ear',
    timeframe: 'Weeks 3–5',
    goal: 'Even, fluent 2-, 3-, and 4-swar Alankars locked cleanly to Teentaal & Dadra',
    steps: [
      {
        id: 'igp-2-doubles',
        phaseId: 2,
        kind: 'lesson',
        title: 'Alankar 1: Doubles (Sa Sa, Re Re, Ga Ga)',
        subtitle: 'Repeating double-swar group drill · Bilawal in Teentaal',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-alankar-doubles' },
      },
      {
        id: 'igp-2-1',
        phaseId: 2,
        kind: 'lesson',
        title: 'Alankar 2: Adjacent Pairs (Sa-Re, Re-Ga)',
        subtitle: 'Daily Riyaz Palta · Even articulation in Teentaal',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-alankar-pairs' },
      },
      {
        id: 'igp-2-2',
        phaseId: 2,
        kind: 'lesson',
        title: 'Alankar 3: Steps of 3 (Sa-Re-Ga, Re-Ga-Ma)',
        subtitle: 'Classic Dadra (6-beat) 3-swar waves & reverse',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-alankar-triplets' },
      },
      {
        id: 'igp-2-3',
        phaseId: 2,
        kind: 'lesson',
        title: 'Fingering Flow: Thumb-Under & Finger-Over Crossings',
        subtitle: 'Eliminate stuttering during fast ascending/descending Taans',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-thumb-crossings' },
      },
      {
        id: 'igp-2-taal',
        phaseId: 2,
        kind: 'studio-clinic',
        title: 'Taal Tapper: Lock Sam (×) & Khali (0)',
        subtitle: 'Feel Teentaal (16), Keherwa (8) & Dadra (6) with Tabla',
        estMinutes: 4,
        action: { type: 'studio', studioTab: 'taal' },
      },
      {
        id: 'igp-2-4',
        phaseId: 2,
        kind: 'lesson',
        title: 'Alankar 3: Four-Swar Teentaal Sprint (Sa-Re-Ga-Ma)',
        subtitle: '4-beat Vibhag phrasing · Taan speed builder',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-alankar-fours' },
      },
      {
        id: 'igp-2-5',
        phaseId: 2,
        kind: 'lesson',
        title: 'Alankar 4: Jumping Swaras (Sa-Ga, Re-Ma, Ga-Pa)',
        subtitle: 'Interval leap accuracy & finger independence',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-alankar-skips' },
      },
      {
        id: 'igp-2-6',
        phaseId: 2,
        kind: 'lesson',
        title: '5-Finger Swar Spider Riyaz',
        subtitle: 'Strengthen fingers 3–4–5 for effortless velocity',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-finger-spider-riyaaz' },
      },
      {
        id: 'igp-2-ear',
        phaseId: 2,
        kind: 'studio-clinic',
        title: 'Swar Pehchan: Live Ear Training over Tanpura',
        subtitle: 'Identify Shuddha & Vikrit swaras purely by ear',
        estMinutes: 4,
        action: { type: 'studio', studioTab: 'ear' },
      },
    ],
  },
  {
    id: 3,
    title: 'Phase 3 · All 10 Thaats, Ornaments & LH Drone',
    subtitle: 'Unlock Tivra Ma, Komal re/ga/dha/ni, Kan-Swar ornaments, Tihais & two-hand drone',
    timeframe: 'Weeks 6–9',
    goal: 'Command all 12 swaras across all 10 Bhatkhande Thaats with authentic expression',
    steps: [
      {
        id: 'igp-3-1',
        phaseId: 3,
        kind: 'lesson',
        title: 'Kalyan Thaat (Shining Tivra Ma♯)',
        subtitle: 'Gateway to Raag Yaman & evening melodies',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s3-thaat-kalyan' },
      },
      {
        id: 'igp-3-2',
        phaseId: 3,
        kind: 'lesson',
        title: 'Khamaj & Kafi Thaats (Komal ni & ga)',
        subtitle: 'Light-classical, Thumri & folk tonal colors',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s3-thaat-khamaj-kafi' },
      },
      {
        id: 'igp-3-3',
        phaseId: 3,
        kind: 'lesson',
        title: 'Bhairav Thaat (Dawn Komal re & dha)',
        subtitle: 'Majestic morning devotion scale',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s3-thaat-bhairav' },
      },
      {
        id: 'igp-3-4',
        phaseId: 3,
        kind: 'lesson',
        title: 'Bhairavi Thaat (All 4 Komal Swaras)',
        subtitle: 'Master re, ga, dha & ni together smoothly',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-s3-thaat-bhairavi' },
      },
      {
        id: 'igp-3-5',
        phaseId: 3,
        kind: 'lesson',
        title: 'Advanced Thaats: Marwa, Poorvi & Todi',
        subtitle: 'Complete all 10 parent scales of Hindustani music',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-s3-thaat-marwa-poorvi-todi' },
      },
      {
        id: 'igp-3-6',
        phaseId: 3,
        kind: 'lesson',
        title: 'Alankaran: Kan-Swar (Grace), Khatka & Murki',
        subtitle: 'Bring living classical ornament soul to keyboard keys',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-s2-alankaran-kan-murki' },
      },
      {
        id: 'igp-3-7',
        phaseId: 3,
        kind: 'lesson',
        title: 'Tihai & Sam (×) Landing Mastery',
        subtitle: 'Land dramatic 3× rhythmic cadences squarely on Beat 1',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'ind-s2-tihai-sam-landing' },
      },
      {
        id: 'igp-3-8',
        phaseId: 3,
        kind: 'lesson',
        title: 'LH Drone Anchor: Steady Sa–Pa + Moving Alankar',
        subtitle: 'Play your own Tanpura drone with the left hand',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-lh-sa-pa-drone-hold' },
      },
    ],
  },
  {
    id: 4,
    title: 'Phase 4 · Foundational Raags & Devotional Bhajans',
    subtitle: 'Perform full Aaroh, Avroh, Pakad & Bandishes in core Raags alongside timeless Bhajans',
    timeframe: 'Weeks 10–14',
    goal: 'Expressive performance of 5 foundational Raags & devotional repertoire',
    steps: [
      {
        id: 'igp-4-1',
        phaseId: 4,
        kind: 'lesson',
        title: 'Raag Bhupali (Aaroh, Pakad & Bandish)',
        subtitle: 'Pure 5-swar Audav evening raag (Sa Re Ga Pa Dha)',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-bhupali' },
      },
      {
        id: 'igp-4-2',
        phaseId: 4,
        kind: 'lesson',
        title: 'Raag Yaman (Evening Masterpiece & Bandish)',
        subtitle: 'Vadi Ga · Samvadi Ni · Shining Tivra Ma♯',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-yaman' },
      },
      {
        id: 'igp-4-3',
        phaseId: 4,
        kind: 'lesson',
        title: 'Raag Durga (Peaceful 5-Swar Bandish)',
        subtitle: 'Calm Bilawal pentatonic (Sa Re Ma Pa Dha)',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-durga' },
      },
      {
        id: 'igp-4-4',
        phaseId: 4,
        kind: 'lesson',
        title: 'Raag Bhairav (Sunrise Alap & Bandish)',
        subtitle: 'Deep devotional Andolan on Komal re & dha',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-bhairav' },
      },
      {
        id: 'igp-4-5',
        phaseId: 4,
        kind: 'lesson',
        title: 'Raag Bhairavi (Concert Finale Bandish)',
        subtitle: 'Evergreen closing Raag full of pathos and beauty',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-bhairavi' },
      },
      {
        id: 'igp-4-6',
        phaseId: 4,
        kind: 'reward-song',
        title: 'Reward Bhajan: Om Jai Jagdish Hare',
        subtitle: 'Evening Aarti in Keherwa Taal',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-s5-om-jai-jagdish' },
      },
      {
        id: 'igp-4-7',
        phaseId: 4,
        kind: 'reward-song',
        title: 'Reward Bhajan: Raghupati Raghav Raja Ram',
        subtitle: 'Devotional classic with serene phrasing',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-s5-raghupati-raghav' },
      },
      {
        id: 'igp-4-8',
        phaseId: 4,
        kind: 'reward-song',
        title: 'Reward Bhajan: Achyutam Keshavam',
        subtitle: 'Sweet flowing melody over gentle left-hand swells',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'ind-s5-achyutam-keshavam' },
      },
    ],
  },
  {
    id: 5,
    title: 'Phase 5 · Concert Raags, Alap Sandbox & Film Classics',
    subtitle: 'Master midnight & monsoon Raags, improvise Alap freely, and perform Raag-based film gems',
    timeframe: 'Month 4+',
    goal: 'Independent Raag Alap improvisation, concert repertoire & film classics',
    steps: [
      {
        id: 'igp-5-1',
        phaseId: 5,
        kind: 'lesson',
        title: 'Raag Desh (Monsoon & Patriotic Melody)',
        subtitle: 'Khamaj Thaat · Basis of Vande Mataram',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-desh' },
      },
      {
        id: 'igp-5-2',
        phaseId: 5,
        kind: 'lesson',
        title: 'Raag Malkauns (Midnight 5-Swar Meditation)',
        subtitle: 'Hypnotic Komal ga, dha, ni with no Re or Pa',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-malkauns' },
      },
      {
        id: 'igp-5-3',
        phaseId: 5,
        kind: 'lesson',
        title: 'Raag Shivaranjani (Soulful Komal ga Bandish)',
        subtitle: 'Beloved emotional Raag of golden-era Bollywood',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-shivaranjani' },
      },
      {
        id: 'igp-5-4',
        phaseId: 5,
        kind: 'lesson',
        title: 'Raag Hansadhwani (Auspicious Evening Sparkle)',
        subtitle: 'Bright Sa Re Ga Pa Ni invocation Raag',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-hansadhwani' },
      },
      {
        id: 'igp-5-5',
        phaseId: 5,
        kind: 'lesson',
        title: 'Raag Bageshri (Late-Night Romantic Bandish)',
        subtitle: 'Expressive Kafi Thaat phrasing on Komal ga & ni',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s4-raag-bageshri' },
      },
      {
        id: 'igp-5-alap',
        phaseId: 5,
        kind: 'studio-clinic',
        title: 'Alap Improvisation Sandbox & Tihai Calculator',
        subtitle: 'Improvise freely with live Vadi/Samvadi & Varjit guides',
        estMinutes: 6,
        action: { type: 'studio', studioTab: 'theory' },
      },
      {
        id: 'igp-5-6',
        phaseId: 5,
        kind: 'reward-song',
        title: 'Film Classic: Lag Jaa Gale (Raag Pahadi Shade)',
        subtitle: 'Timeless Lata Mangeshkar Dadra classic',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s6-lag-jaa-gale' },
      },
      {
        id: 'igp-5-7',
        phaseId: 5,
        kind: 'reward-song',
        title: 'Film Classic: Chura Liya Hai Tumne',
        subtitle: 'R.D. Burman evergreen with Yaman & Khamaj touch',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'ind-s6-chura-liya' },
      },
    ],
  },
];

// =============================================================================
// 21-DAY POP & CHORDS FAST TRACK (3-WEEK CHORD-FIRST ROADMAP)
// =============================================================================

export const CHORD_21_DAY_PHASES: GuidedPhase[] = [
  {
    id: 1,
    title: 'Week 1 · Chord Formulas & First 4-Chord Songs',
    subtitle:
      'Build any Major or Minor chord using half-step formulas (4+3 / 3+4) and play real two-hand pop accompaniments',
    timeframe: 'Days 1–7',
    goal: 'Play C, G, Am & F smoothly with steady ballad accompaniment and zero guesswork',
    steps: [
      {
        id: 'c21-1-1',
        phaseId: 1,
        kind: 'lesson',
        title: 'Day 1 · Major Chord Formula (4+3 Rule)',
        subtitle: 'Count 4 then 3 half-steps to unlock C, F, G, D & A Major instantly',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'chord21-day1-major-formula' },
      },
      {
        id: 'c21-1-2',
        phaseId: 1,
        kind: 'lesson',
        title: 'Day 2 · Minor Chord Formula (3+4 Rule)',
        subtitle: 'Lower the middle note by 1 key for instant Am, Em, Dm & Bm',
        estMinutes: 5,
        action: { type: 'lesson', lessonId: 'chord21-day2-minor-formula' },
      },
      {
        id: 'c21-1-3',
        phaseId: 1,
        kind: 'lesson',
        title: 'Days 3–4 · The 4 Magic Pop Chords (C · G · Am · F)',
        subtitle: 'The I–V–vi–IV progression behind hundreds of modern songs',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day3-four-magic-chords' },
      },
      {
        id: 'c21-1-4',
        phaseId: 1,
        kind: 'lesson',
        title: 'Day 5 · Ballad Broken-Chord Pulse',
        subtitle: 'Turn static chord blocks into warm singer-songwriter movement',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day5-broken-chord-ballad' },
      },
      {
        id: 'c21-1-5',
        phaseId: 1,
        kind: 'studio-clinic',
        title: 'Day 6 · Chord Formula & Inversion Lab',
        subtitle: 'Test Major, Minor, Sus & 7th formulas live on the interactive keyboard',
        estMinutes: 4,
        action: { type: 'studio', studioTab: 'theory' },
      },
      {
        id: 'c21-1-6',
        phaseId: 1,
        kind: 'reward-song',
        title: 'Day 7 Reward · Pop Ballad 4-Chord Groove',
        subtitle: 'Full two-hand I–V–vi–IV ballad accompaniment workout',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'pop-four-chord-groove' },
      },
    ],
  },
  {
    id: 2,
    title: 'Week 2 · Smooth Inversions, Sustain Pedal & Grooves',
    subtitle:
      'Eliminate awkward right-hand jumps with close inversions, master pedal lift-and-repress timing, and learn pro grooves',
    timeframe: 'Days 8–14',
    goal: 'Play effortless zero-jump inversions with clean pedaling across ballad, syncopation & arpeggio patterns',
    steps: [
      {
        id: 'c21-2-1',
        phaseId: 2,
        kind: 'lesson',
        title: 'Day 8 · Smooth Inversions (Zero Hand Jumps)',
        subtitle: 'Voice C → G(1st) → Am(2nd) → F(2nd) within one compact hand zone',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day8-smooth-inversions' },
      },
      {
        id: 'c21-2-2',
        phaseId: 2,
        kind: 'lesson',
        title: 'Days 9–10 · Sustain Pedal Lift & Re-Press Clinic',
        subtitle: 'Eliminate muddy harmony with timed ↑↓ pedal resets on every chord change',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day9-pedal-clinic' },
      },
      {
        id: 'c21-2-3',
        phaseId: 2,
        kind: 'lesson',
        title: 'Day 11 · Left-Hand Root–5th–Octave Power Pulse',
        subtitle: 'Upgrade single bass notes into rich acoustic-piano left-hand shells',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day11-lh-fifth-octave' },
      },
      {
        id: 'c21-2-4',
        phaseId: 2,
        kind: 'lesson',
        title: 'Days 12–13 · Pop Syncopation Groove (3–3–2)',
        subtitle: 'Play the rhythmic right-hand groove behind modern acoustic pop hits',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day12-pop-syncopation' },
      },
      {
        id: 'c21-2-5',
        phaseId: 2,
        kind: 'lesson',
        title: 'Day 14 · Flowing Ballad Arpeggio Wave',
        subtitle: 'Rolling 8th-note chord waves with smooth pedaled sustain',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day14-arpeggio-wave' },
      },
      {
        id: 'c21-2-6',
        phaseId: 2,
        kind: 'reward-song',
        title: 'Week 2 Reward · Kal Ho Naa Ho Theme',
        subtitle: 'Expressive two-hand Bollywood piano ballad',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'kal-ho-naa-ho-theme' },
      },
    ],
  },
  {
    id: 3,
    title: 'Week 3 · Color Chords, Custom Lead Sheets & Melody Improv',
    subtitle:
      'Add Maj7 & Sus2 shimmer, turn any typed chord chart into a live two-hand song, and improvise melodies over chords',
    timeframe: 'Days 15–21',
    goal: 'Sight-play any lead sheet in multiple accompaniment styles and weave right-hand melodies freely',
    steps: [
      {
        id: 'c21-3-1',
        phaseId: 3,
        kind: 'lesson',
        title: 'Days 15–16 · Lush 7th & Sus2 Color Chords',
        subtitle: 'Add Cmaj7, Fmaj7, Gsus4 & Am7 velvet harmony to pop progressions',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day16-seventh-sus-colors' },
      },
      {
        id: 'c21-3-2',
        phaseId: 3,
        kind: 'studio-clinic',
        title: 'Day 17 · Lead-Sheet Song Arranger Workshop',
        subtitle: 'Type any chord chart (e.g. G D Em C), enable Smooth Inversions & jam live',
        estMinutes: 5,
        action: { type: 'studio', studioTab: 'theory' },
      },
      {
        id: 'c21-3-3',
        phaseId: 3,
        kind: 'lesson',
        title: 'Days 18–19 · Bollywood Keherwa Groove (Am · G · F · E)',
        subtitle: 'Andalusian / Hindi film ballad progression with iconic 8-beat sway',
        estMinutes: 6,
        action: { type: 'lesson', lessonId: 'chord21-day18-bollywood-keherwa' },
      },
      {
        id: 'c21-3-4',
        phaseId: 3,
        kind: 'lesson',
        title: 'Day 20 · Melody Over Chords (Two-Hand Freedom)',
        subtitle: 'Play singing right-hand melody phrases above steady left-hand harmony',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'chord21-day20-melody-over-chords' },
      },
      {
        id: 'c21-3-5',
        phaseId: 3,
        kind: 'reward-song',
        title: 'Day 21 Finale · Pentatonic Ballad Solo Improv',
        subtitle: 'Improvise expressive solos over C–Am–F–G with full musical freedom',
        estMinutes: 7,
        action: { type: 'lesson', lessonId: 'pentatonic-improvisation-workout' },
      },
    ],
  },
];

export const ALL_GUIDED_STEPS: GuidedPathStep[] = GUIDED_PHASES.flatMap((p) => p.steps);
export const ALL_CHORD_21_DAY_STEPS: GuidedPathStep[] = CHORD_21_DAY_PHASES.flatMap((p) => p.steps);
export const ALL_INDIAN_GUIDED_STEPS: GuidedPathStep[] = INDIAN_GUIDED_PHASES.flatMap(
  (p) => p.steps
);

export function getPhasesForStyle(
  style: LearningStyle,
  westernTrack: WesternTrackId = 'complete'
): GuidedPhase[] {
  if (style === 'indian') return INDIAN_GUIDED_PHASES;
  return westernTrack === 'chord-21-day' ? CHORD_21_DAY_PHASES : GUIDED_PHASES;
}

export function isGuidedStepCompleted(step: GuidedPathStep, store: LearnerStore): boolean {
  if (step.action.type === 'lesson' && step.action.lessonId) {
    return Boolean(store.progress[step.action.lessonId]?.completed);
  }
  if (step.action.type === 'sheet-trainer' || step.action.type === 'studio') {
    return getVisitedGuidedMilestones().has(step.id);
  }
  if (step.action.type === 'trinity' && step.action.trinityGrade) {
    const g = step.action.trinityGrade;
    const t = store.trinity;
    if (!t) return false;
    if (step.action.openChordDrill) {
      return (t.chordDrillBest[g] ?? 0) >= 60;
    }
    if (step.action.trinitySection === 'mock') {
      return (t.mockExamBest[g]?.totalScore ?? 0) >= 60;
    }
    if (step.action.trinitySupportingTab === 'knowledge') {
      return (t.knowledgeBest[g] ?? 0) >= 6;
    }
    if (step.action.trinitySupportingTab === 'sight-reading') {
      return (t.sightReadingBest[g] ?? 0) >= 6;
    }
    if (step.action.trinitySupportingTab === 'aural') {
      return (t.auralBest[g] ?? 0) >= 6;
    }
  }
  return false;
}

export function getActiveGuidedStep(
  store: LearnerStore,
  style: LearningStyle = 'western',
  westernTrack: WesternTrackId = 'complete'
): {
  step: GuidedPathStep;
  phase: GuidedPhase;
  stepNumber: number;
  totalSteps: number;
  completedSteps: number;
} {
  const phases = getPhasesForStyle(style, westernTrack);
  const allSteps = phases.flatMap((p) => p.steps);
  const maxPhaseId = phases[phases.length - 1]?.id ?? 1;
  const startPhase =
    westernTrack === 'chord-21-day' && style === 'western'
      ? 1
      : Math.min(store.guidedPath?.startingPhase ?? 1, maxPhaseId);
  const completedSteps = allSteps.filter((s) => isGuidedStepCompleted(s, store)).length;

  const eligible = allSteps.filter((s) => s.phaseId >= startPhase);
  const nextStep =
    eligible.find((s) => !isGuidedStepCompleted(s, store)) ??
    allSteps.find((s) => !isGuidedStepCompleted(s, store)) ??
    allSteps[allSteps.length - 1];

  const phase = phases.find((p) => p.id === nextStep.phaseId) ?? phases[0];
  const stepNumber = allSteps.findIndex((s) => s.id === nextStep.id) + 1;

  return {
    step: nextStep,
    phase,
    stepNumber,
    totalSteps: allSteps.length,
    completedSteps,
  };
}

/** Finds the exact next step in the Guided Path immediately following a completed lesson ID */
export function getNextGuidedStepAfterLesson(
  completedLessonId: string,
  store: LearnerStore,
  style: LearningStyle = 'western',
  westernTrack: WesternTrackId = 'complete'
): GuidedPathStep | null {
  const primarySteps =
    style === 'indian'
      ? ALL_INDIAN_GUIDED_STEPS
      : westernTrack === 'chord-21-day'
        ? ALL_CHORD_21_DAY_STEPS
        : ALL_GUIDED_STEPS;
  const fallbackSteps =
    style === 'western' && westernTrack === 'complete'
      ? ALL_CHORD_21_DAY_STEPS
      : style === 'western'
        ? ALL_GUIDED_STEPS
        : [];
  const searchLists = [primarySteps, fallbackSteps];
  for (const allSteps of searchLists) {
    const idx = allSteps.findIndex(
      (s) => s.action.type === 'lesson' && s.action.lessonId === completedLessonId
    );
    if (idx === -1) continue;
    for (let i = idx + 1; i < allSteps.length; i++) {
      if (!isGuidedStepCompleted(allSteps[i], store)) {
        return allSteps[i];
      }
    }
    return allSteps[idx + 1] ?? null;
  }
  return null;
}

/** Finds a Guided Path step and its 1-based index/total by step ID. */
export function getGuidedStepById(
  stepId: string,
  style: LearningStyle = 'western',
  westernTrack: WesternTrackId = 'complete'
): { step: GuidedPathStep; stepNumber: number; totalSteps: number } | null {
  const allSteps =
    style === 'indian'
      ? ALL_INDIAN_GUIDED_STEPS
      : westernTrack === 'chord-21-day'
        ? ALL_CHORD_21_DAY_STEPS
        : ALL_GUIDED_STEPS;
  const idx = allSteps.findIndex((s) => s.id === stepId);
  if (idx === -1) return null;
  return { step: allSteps[idx], stepNumber: idx + 1, totalSteps: allSteps.length };
}

/** Finds the exact next step in the Guided Path immediately following a given step ID (clinic, notation, or lesson). */
export function getNextGuidedStepAfterId(
  stepId: string,
  store: LearnerStore,
  style: LearningStyle = 'western',
  westernTrack: WesternTrackId = 'complete'
): GuidedPathStep | null {
  const allSteps =
    style === 'indian'
      ? ALL_INDIAN_GUIDED_STEPS
      : westernTrack === 'chord-21-day'
        ? ALL_CHORD_21_DAY_STEPS
        : ALL_GUIDED_STEPS;
  const idx = allSteps.findIndex((s) => s.id === stepId);
  if (idx === -1) return null;
  for (let i = idx + 1; i < allSteps.length; i++) {
    if (!isGuidedStepCompleted(allSteps[i], store)) {
      return allSteps[i];
    }
  }
  return allSteps[idx + 1] ?? null;
}

/** Finds the highest-priority previously completed lesson due for a 3-minute spaced-repetition refresh. */
export function findDueMemoryRefreshLesson(
  store: LearnerStore,
  excludeLessonId?: string,
  style: LearningStyle = 'western'
): { lesson: Lesson; reason: string } | null {
  const nowMs = Date.now();
  let bestCandidate: { lesson: Lesson; reason: string; score: number } | null = null;

  for (const [lessonId, prog] of Object.entries(store.progress)) {
    if (!prog?.completed || lessonId === excludeLessonId) continue;
    const isIndianId = lessonId.startsWith('ind-');
    if (style === 'indian' && !isIndianId) continue;
    if (style === 'western' && isIndianId) continue;

    const lesson = resolveGuidedLesson(lessonId);
    if (!lesson) continue;

    const lastMs = prog.lastPracticedAt ? Date.parse(prog.lastPracticedAt) : 0;
    const daysAgo = lastMs > 0 ? Math.floor((nowMs - lastMs) / (1000 * 60 * 60 * 24)) : 7;
    const hasTricky = (prog.trickyMeasures?.length ?? 0) > 0;
    const lowAcc = (prog.bestAccuracy ?? 100) < 90;

    if (daysAgo < 5 && !hasTricky && !lowAcc) continue;

    const priorityScore = daysAgo * 3 + (lowAcc ? 12 : 0) + (hasTricky ? 8 : 0);
    const reason =
      daysAgo >= 5
        ? `Memory Refresh · Last played ${daysAgo}d ago`
        : hasTricky
          ? `Memory Refresh · Polish tricky M${prog.trickyMeasures[0]}`
          : `Memory Refresh · Boost ${prog.bestAccuracy}% accuracy`;

    if (!bestCandidate || priorityScore > bestCandidate.score) {
      bestCandidate = { lesson, reason, score: priorityScore };
    }
  }

  return bestCandidate ? { lesson: bestCandidate.lesson, reason: bestCandidate.reason } : null;
}

/** Builds Today's balanced 15-minute 3-step session tailored to the active tradition & phase */
export function buildDailyPracticePlan(
  store: LearnerStore,
  style: LearningStyle = 'western',
  westernTrack: WesternTrackId = 'complete'
): DailyPracticeSlot[] {
  const { step: mainStep, phase } = getActiveGuidedStep(store, style, westernTrack);
  const today = getLocalDateKey();
  const doneToday = new Set(store.guidedPath?.dailySlotsByDate[today] ?? []);

  const dueRefresh = findDueMemoryRefreshLesson(
    store,
    mainStep.action.type === 'lesson' ? mainStep.action.lessonId : undefined,
    style
  );

  if (style === 'indian') {
    const warmup: Omit<DailyPracticeSlot, 'completedToday'> =
      phase.id === 1
        ? {
            slotKey: 'warmup',
            label: '1. Swar Warm-Up',
            minutesLabel: '3 min',
            title: 'Bhatkhande Lipi & Shuddha Saptak',
            subtitle: 'Read & sound Sa–Re–Ga–Ma–Pa–Dha–Ni over Tanpura',
            action: { type: 'sheet-trainer', notationTradition: 'indian' },
          }
        : phase.id === 2
          ? {
              slotKey: 'warmup',
              label: '1. Palta Warm-Up',
              minutesLabel: '3 min',
              title: 'Alankar 1: Double-Swar Riyaz',
              subtitle: 'Keep fingers crisp & even in Teentaal',
              action: { type: 'lesson', lessonId: 'ind-s2-alankar-pairs' },
            }
          : {
              slotKey: 'warmup',
              label: '1. Alankar Warm-Up',
              minutesLabel: '3 min',
              title: 'Custom Alankar Generator',
              subtitle: 'Generate a fresh Thaat Palta with Tabla backing',
              action: { type: 'studio', studioTab: 'alankar' },
            };

    const main: Omit<DailyPracticeSlot, 'completedToday'> = {
      slotKey: 'main',
      label: '2. Main Riyaz Step',
      minutesLabel: `${mainStep.estMinutes + 2} min`,
      title: mainStep.title,
      subtitle: `${phase.title.split('·')[0].trim()} · ${mainStep.subtitle}`,
      action: mainStep.action,
    };

    const finale: Omit<DailyPracticeSlot, 'completedToday'> = dueRefresh
      ? {
          slotKey: 'finale',
          label: '3. Memory Refresh',
          minutesLabel: '4 min',
          title: dueRefresh.lesson.title,
          subtitle: dueRefresh.reason,
          action: { type: 'lesson', lessonId: dueRefresh.lesson.id },
        }
      : phase.id <= 2
        ? {
            slotKey: 'finale',
            label: '3. Ear & Taal Finale',
            minutesLabel: '4 min',
            title: 'Swar Pehchan Ear Training',
            subtitle: 'Match mystery swaras live over Tanpura drone',
            action: { type: 'studio', studioTab: 'ear' },
          }
        : {
            slotKey: 'finale',
            label: '3. Creative Finale',
            minutesLabel: '4 min',
            title: 'Raag Alap Sandbox & Tihai Lab',
            subtitle: 'Improvise expressive phrases with live Vadi/Samvadi cues',
            action: { type: 'studio', studioTab: 'theory' },
          };

    return [
      { ...warmup, completedToday: doneToday.has('warmup') },
      { ...main, completedToday: doneToday.has('main') || isGuidedStepCompleted(mainStep, store) },
      { ...finale, completedToday: doneToday.has('finale') },
    ];
  }

  // 21-Day Pop & Chords Fast Track 15-Minute Session
  if (westernTrack === 'chord-21-day') {
    const warmup: Omit<DailyPracticeSlot, 'completedToday'> =
      phase.id === 1
        ? {
            slotKey: 'warmup',
            label: '1. Chord Formula Drill',
            minutesLabel: '3 min',
            title: 'Major (4+3) & Minor (3+4) Check',
            subtitle: 'Test chord formulas live on the Theory Lab mini-keyboard',
            action: { type: 'studio', studioTab: 'theory' },
          }
        : phase.id === 2
          ? {
              slotKey: 'warmup',
              label: '1. Inversion Warm-Up',
              minutesLabel: '3 min',
              title: 'Smooth Zero-Jump Inversions',
              subtitle: 'Lock C → G(1st) → Am(2nd) → F(2nd) without hand leaps',
              action: { type: 'lesson', lessonId: 'chord21-day8-smooth-inversions' },
            }
          : {
              slotKey: 'warmup',
              label: '1. Groove Warm-Up',
              minutesLabel: '3 min',
              title: 'Pop Syncopation (3–3–2 Pulse)',
              subtitle: 'Dial in tight right-hand rhythmic comping',
              action: { type: 'lesson', lessonId: 'chord21-day12-pop-syncopation' },
            };

    const main: Omit<DailyPracticeSlot, 'completedToday'> = {
      slotKey: 'main',
      label: '2. Today’s Fast-Track Step',
      minutesLabel: `${mainStep.estMinutes + 2} min`,
      title: mainStep.title,
      subtitle: `${phase.title.split('·')[0].trim()} · ${mainStep.subtitle}`,
      action: mainStep.action,
    };

    const finale: Omit<DailyPracticeSlot, 'completedToday'> = dueRefresh
      ? {
          slotKey: 'finale',
          label: '3. Memory Refresh',
          minutesLabel: '4 min',
          title: dueRefresh.lesson.title,
          subtitle: dueRefresh.reason,
          action: { type: 'lesson', lessonId: dueRefresh.lesson.id },
        }
      : {
          slotKey: 'finale',
          label: '3. Lead-Sheet Jam',
          minutesLabel: '4 min',
          title: 'Arrange Any Chord Chart Live',
          subtitle: 'Type a 4-chord song, pick a groove & play with Smooth Inversions',
          action: { type: 'studio', studioTab: 'theory' },
        };

    return [
      { ...warmup, completedToday: doneToday.has('warmup') },
      { ...main, completedToday: doneToday.has('main') || isGuidedStepCompleted(mainStep, store) },
      { ...finale, completedToday: doneToday.has('finale') },
    ];
  }

  // Western 15-Minute Session
  const warmup: Omit<DailyPracticeSlot, 'completedToday'> =
    phase.id === 1
      ? {
          slotKey: 'warmup',
          label: '1. Reading Warm-Up',
          minutesLabel: '3 min',
          title: '5 Landmark Notes & Staff Explorer',
          subtitle: 'Spot Middle C, Treble G & Bass F instantly',
          action: { type: 'sheet-trainer', notationTradition: 'western' },
        }
      : phase.id === 2
        ? {
            slotKey: 'warmup',
            label: '1. Scale Warm-Up',
            minutesLabel: '3 min',
            title: 'C Major Thumb-Under Scale',
            subtitle: 'Keep thumb crossings smooth & relaxed',
            action: { type: 'lesson', lessonId: 'trinity-tech-init-scale' },
          }
        : phase.id === 3
          ? {
              slotKey: 'warmup',
              label: '1. Chord Warm-Up',
              minutesLabel: '3 min',
              title: 'Initial Chord Flash Drill',
              subtitle: 'Lock C, F & G left-hand chords',
              action: {
                type: 'trinity',
                trinityGrade: 'initial',
                trinitySection: 'technical',
                openChordDrill: true,
              },
            }
          : {
              slotKey: 'warmup',
              label: '1. Chord Warm-Up',
              minutesLabel: '3 min',
              title: phase.id === 4 ? 'Grade 1 Chord Flash Drill' : 'Grade 2 Chord Flash Drill',
              subtitle: 'Quick left-hand chord agility check',
              action: {
                type: 'trinity',
                trinityGrade: phase.id === 4 ? 'grade-1' : 'grade-2',
                trinitySection: 'technical',
                openChordDrill: true,
              },
            };

  const main: Omit<DailyPracticeSlot, 'completedToday'> = {
    slotKey: 'main',
    label: '2. Main Lesson',
    minutesLabel: `${mainStep.estMinutes + 2} min`,
    title: mainStep.title,
    subtitle: `${phase.title.split('·')[0].trim()} · ${mainStep.subtitle}`,
    action: mainStep.action,
  };

  const finale: Omit<DailyPracticeSlot, 'completedToday'> = dueRefresh
    ? {
        slotKey: 'finale',
        label: '3. Memory Refresh',
        minutesLabel: '4 min',
        title: dueRefresh.lesson.title,
        subtitle: dueRefresh.reason,
        action: { type: 'lesson', lessonId: dueRefresh.lesson.id },
      }
    : phase.id === 1
      ? {
          slotKey: 'finale',
          label: '3. Ear Finale',
          minutesLabel: '4 min',
          title: 'Ear Training Studio',
          subtitle: 'Identify intervals, chords & echo short melodies',
          action: { type: 'studio', studioTab: 'ear' },
        }
      : phase.id === 2 || phase.id === 3
        ? {
            slotKey: 'finale',
            label: '3. Theory & Jam Finale',
            minutesLabel: '4 min',
            title: 'Theory & Chord Companion',
            subtitle: 'Explore Circle of Fifths & play live lead-sheet grooves',
            action: { type: 'studio', studioTab: 'theory' },
          }
        : {
            slotKey: 'finale',
            label: '3. Sight-Reading Finale',
            minutesLabel: '4 min',
            title: '30-Second Sight Reading Challenge',
            subtitle: 'Test your live reading on an unseen 4-bar piece',
            action: {
              type: 'trinity',
              trinityGrade: phase.id === 4 ? 'grade-1' : 'grade-2',
              trinitySection: 'supporting',
              trinitySupportingTab: 'sight-reading',
            },
          };

  return [
    { ...warmup, completedToday: doneToday.has('warmup') },
    { ...main, completedToday: doneToday.has('main') || isGuidedStepCompleted(mainStep, store) },
    { ...finale, completedToday: doneToday.has('finale') },
  ];
}
