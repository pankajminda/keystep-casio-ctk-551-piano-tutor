import { LearnerStore, Lesson, LessonProgress } from '../types/music';
import {
  GuidedStepAction,
  GuidedStepKind,
  isGuidedStepCompleted,
  resolveGuidedLesson,
} from './guidedPath';
import { LESSONS } from './curriculum';

export type CourseLevel = 'Beginner' | 'Intermediate' | 'Repertoire & Exams';

export interface CourseStep {
  id: string;
  title: string;
  /** Human, one-line coaching rationale explaining why this step matters right now */
  why: string;
  kind: GuidedStepKind;
  estMinutes: number;
  /** Final step of a unit: requires timed Play Mode (>=90%) to master the unit */
  isCheckpoint?: boolean;
  action: GuidedStepAction;
}

export interface CourseUnit {
  id: string;
  number: number;
  title: string;
  /** Concrete one-line skill outcome for this single-sitting unit */
  goal: string;
  steps: CourseStep[];
}

export interface PianoCourse {
  id: string;
  level: CourseLevel;
  title: string;
  tagline: string;
  goal: string;
  units: CourseUnit[];
}

export const PASS_ACCURACY_THRESHOLD = 85;
export const CHECKPOINT_ACCURACY_THRESHOLD = 90;
export const PASSED_REVIEW_DAYS = 4;
export const MASTERED_REVIEW_DAYS = 14;

export const WESTERN_COURSES: PianoCourse[] = [
  {
    id: 'first-steps',
    level: 'Beginner',
    title: 'First Steps at the Piano',
    tagline: 'Never played before — Middle C, curved fingers, rhythm, and your first full melodies',
    goal: 'Find Middle C by feel, keep a relaxed hand shape, and play recognizable tunes cleanly in time.',
    units: [
      {
        id: 'fs-u1',
        number: 1,
        title: 'Hands on the Keys',
        goal: 'Find Middle C without counting, curve your fingers naturally, and play a 5-note tune evenly.',
        steps: [
          {
            id: 'gp-1-1',
            title: 'Finding Middle C (C4)',
            why: 'Thumb on Middle C first. Every landmark on your 61-key Casio starts from this anchor.',
            kind: 'lesson',
            estMinutes: 4,
            action: { type: 'lesson', lessonId: 'finding-middle-c' },
          },
          {
            id: 'gp-1-2',
            title: 'Five-Finger C Position',
            why: 'One finger per key from C to G so your hand stops hunting across white keys.',
            kind: 'lesson',
            estMinutes: 4,
            action: { type: 'lesson', lessonId: 'five-finger-c-position' },
          },
          {
            id: 'gp-1-posture',
            title: 'Posture & Curved-Finger Clinic',
            why: 'Relaxed wrists and a natural C-arch prevent tension before habits lock in.',
            kind: 'studio-clinic',
            estMinutes: 3,
            action: { type: 'studio', studioTab: 'posture' },
          },
          {
            id: 'gp-1-3',
            title: 'Hot Cross Buns',
            why: 'Your first real tune on three keys — steady quarter and half-note pulse.',
            kind: 'lesson',
            estMinutes: 4,
            action: { type: 'lesson', lessonId: 'hot-cross-buns' },
          },
          {
            id: 'gp-1-6',
            title: 'Mary Had a Little Lamb',
            why: 'Unit checkpoint: play a full beginner melody in time without stopping between bars.',
            kind: 'lesson',
            estMinutes: 5,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'mary-had-a-little-lamb' },
          },
        ],
      },
      {
        id: 'fs-u2',
        number: 2,
        title: 'Note Lengths, Landmarks & First Masterpiece',
        goal: 'Hold notes for their exact beat count, spot black-key groups by touch, and play Ode to Joy.',
        steps: [
          {
            id: 'gp-1-lengths',
            title: 'Note Lengths: Whole, Half, Quarter & Eighth',
            why: 'Holding keys for their exact count is half of sounding genuinely musical.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'note-lengths-whole-to-eighth' },
          },
          {
            id: 'gp-1-hold',
            title: 'Key Hold Control: Long Legato vs. Short Taps',
            why: 'Feel the difference between smooth 3-beat holds and crisp quarter-note releases.',
            kind: 'lesson',
            estMinutes: 4,
            action: { type: 'lesson', lessonId: 'key-release-legato-holds' },
          },
          {
            id: 'gp-1-4',
            title: '3-Black-Key Landmark (F4–C5)',
            why: 'Use the groups of two and three black keys to locate any upper white key by feel.',
            kind: 'lesson',
            estMinutes: 4,
            action: { type: 'lesson', lessonId: 'black-key-landmarks' },
          },
          {
            id: 'gp-1-5',
            title: 'Finger Independence: Steps & Thirds',
            why: 'Wake up fingers 4 and 5 early so skips feel just as steady as neighbour steps.',
            kind: 'lesson',
            estMinutes: 4,
            action: { type: 'lesson', lessonId: 'finger-independence-steps-skips' },
          },
          {
            id: 'gp-1-notation',
            title: 'Notation Academy: The 5 Landmark Anchors',
            why: 'Spot Treble G, Middle C, and Bass F on the staff without slowly counting lines.',
            kind: 'sheet-trainer',
            estMinutes: 4,
            action: { type: 'sheet-trainer', notationTradition: 'western' },
          },
          {
            id: 'gp-1-7',
            title: 'Ode to Joy — Main Theme',
            why: 'Unit checkpoint: everyone knows Beethoven’s theme, so steady timing shows immediately.',
            kind: 'lesson',
            estMinutes: 5,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'ode-to-joy-rh' },
          },
        ],
      },
    ],
  },
  {
    id: 'scales-black-keys',
    level: 'Beginner',
    title: 'Scales You Will Actually Use',
    tagline: 'Thumb-under crossings, black keys (F♯ & B♭), and even finger agility',
    goal: 'Move past 5-finger positions smoothly across full octaves in C, G, F, and A Minor.',
    units: [
      {
        id: 'sb-u1',
        number: 1,
        title: 'Thumb Tucks & First Black Keys',
        goal: 'Pass your thumb cleanly under finger 3 and play your first melodies with B♭ and F♯.',
        steps: [
          {
            id: 'gp-2-1',
            title: 'Twinkle Twinkle Little Star',
            why: 'Stretch cleanly up to A4 and back before tackling full one-octave crossings.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'twinkle-twinkle-rh' },
          },
          {
            id: 'gp-2-2',
            title: 'C Major Scale (Thumb Tuck)',
            why: 'Master the 1-2-3-1-2-3-4-5 fingering that unlocks every octave melody on piano.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'c-major-scale-thumb-tuck' },
          },
          {
            id: 'gp-2-tuck',
            title: 'Fingering Mastery: Thumb-Under & Finger-Over',
            why: 'Isolate the exact moment your thumb passes under so scales stop pausing mid-run.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'fingering-thumb-under-and-over' },
          },
          {
            id: 'gp-2-3',
            title: 'Happy Birthday (F Major · B♭)',
            why: 'Your first black key inside a song everyone loves hearing you play.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'happy-birthday-black-keys' },
          },
          {
            id: 'gp-2-4',
            title: 'G Major Position & F♯ Scale',
            why: 'Unit checkpoint: play a full G Major octave with F♯ cleanly in tempo.',
            kind: 'lesson',
            estMinutes: 5,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'g-major-scale-f-sharp' },
          },
        ],
      },
      {
        id: 'sb-u2',
        number: 2,
        title: 'Expressive Keys & Finger Gym',
        goal: 'Handle 3/4 waltz leaps, A Minor colour, F Major finger-4 crossings, and Hanon agility.',
        steps: [
          {
            id: 'gp-2-5',
            title: 'Amazing Grace (3/4 Waltz)',
            why: 'Shape graceful waltz leaps in G Major without rushing beat 3.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'amazing-grace-g-major' },
          },
          {
            id: 'gp-2-amin',
            title: 'A Minor Scale & Harmonic Cadence',
            why: 'Hear how raising one note (G♯) gives minor keys their dramatic pull.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'a-minor-natural-scale-workout' },
          },
          {
            id: 'gp-2-6',
            title: 'F Major Scale (1-2-3-4 Thumb Tuck)',
            why: 'Lock in the special finger-4 on B♭ rule so F Major feels effortless.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'f-major-scale-and-bb-drill' },
          },
          {
            id: 'gp-2-spider',
            title: 'Finger Agility: 5-Finger Spider Walk & Shifts',
            why: 'Unit checkpoint: Hanon-inspired dexterity — if this stays even in time, your hand is solid.',
            kind: 'lesson',
            estMinutes: 5,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'fingering-spider-and-shifts' },
          },
        ],
      },
    ],
  },
  {
    id: 'chords-and-left-hand',
    level: 'Intermediate',
    title: 'The Chords Behind the Songs',
    tagline: 'Left-hand bass anchors, C·F·G·Am triads, zero-jump inversions, and ballad arpeggios',
    goal: 'Accompany melodies smoothly with rich left-hand chords and zero awkward hand leaps.',
    units: [
      {
        id: 'ch-u1',
        number: 1,
        title: 'Left-Hand Chords & Rolling Arpeggios',
        goal: 'Build bass-clef muscle memory and play the four chords behind hundreds of songs.',
        steps: [
          {
            id: 'gp-3-1',
            title: 'Left-Hand Bass Anchors',
            why: 'The left hand learns slower than the right — wiring its C3–G3 anchors early pays off fast.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'left-hand-bass-anchors' },
          },
          {
            id: 'gp-3-2',
            title: 'Left-Hand Intervals: Thirds & Open Fifths',
            why: 'Master clean 2-note harmonic shells before pressing full 3-note triads.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'left-hand-intervals-thirds-fifths' },
          },
          {
            id: 'gp-3-3',
            title: 'Essential Four Chords (C · F · G · Am)',
            why: 'Why the same four chords keep turning up in pop, folk, and Bollywood ballads.',
            kind: 'lesson',
            estMinutes: 6,
            action: { type: 'lesson', lessonId: 'four-foundation-chords' },
          },
          {
            id: 'gp-3-arpeggio',
            title: 'Broken Chords & Ballad Arpeggios',
            why: 'Unit checkpoint: roll left-hand chords smoothly in time without breaking the beat.',
            kind: 'lesson',
            estMinutes: 6,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'broken-chords-arpeggios' },
          },
        ],
      },
      {
        id: 'ch-u2',
        number: 2,
        title: 'Smooth Inversions, Dynamics & Pop Grooves',
        goal: 'Connect chords with minimal movement and shape expressive loud/soft touch.',
        steps: [
          {
            id: 'gp-4-3',
            title: 'Smooth Chord Inversions (Zero Jumps)',
            why: 'Keep shared notes under the same fingers so your left hand barely has to move.',
            kind: 'lesson',
            estMinutes: 6,
            action: { type: 'lesson', lessonId: 'smooth-chord-inversions' },
          },
          {
            id: 'gp-3-theory',
            title: 'Theory Lab: Circle of Fifths & Progressions',
            why: 'See how diatonic chords fit together and experiment with live I–V–vi–IV charts.',
            kind: 'studio-clinic',
            estMinutes: 5,
            action: { type: 'studio', studioTab: 'theory' },
          },
          {
            id: 'gp-3-dynamics',
            title: 'Expression Clinic: Dynamics, Staccato & Legato',
            why: 'Turn mechanical notes into music with soft/loud touch and crisp vs. smooth release.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'dynamics-staccato-legato-clinic' },
          },
          {
            id: 'gp-5-2',
            title: 'Pop Ballad 4-Chord Groove (I–V–vi–IV)',
            why: 'Unit checkpoint: hold a steady two-hand pop groove cleanly in tempo.',
            kind: 'lesson',
            estMinutes: 6,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'pop-four-chord-groove' },
          },
        ],
      },
    ],
  },
  {
    id: 'both-hands',
    level: 'Intermediate',
    title: 'Playing With Both Hands & Rhythm Workshop',
    tagline: 'The step most learners get stuck on — hand independence, 6/8 flow, and syncopation',
    goal: 'Coordinate independent left and right hands cleanly across 4/4, 3/4, 6/8, and pop rhythms.',
    units: [
      {
        id: 'bh-u1',
        number: 1,
        title: 'True Hand Independence',
        goal: 'Move both hands together without one hand hijacking the other, up to Bach’s Minuet.',
        steps: [
          {
            id: 'gp-4-1',
            title: 'Two-Hand Mirror & Contrary Motion',
            why: 'Symmetrical mirror motion wires both hands together before independent parts begin.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'contrary-motion-hand-coordination' },
          },
          {
            id: 'gp-4-2',
            title: 'Ode to Joy — Two-Hand Duet',
            why: 'Pair your already-familiar melody with steady left-hand harmony for your first duet.',
            kind: 'lesson',
            estMinutes: 6,
            action: { type: 'lesson', lessonId: 'ode-to-joy-two-hands' },
          },
          {
            id: 'gp-4-dmaj',
            title: 'D Major Scale (F♯ & C♯ · 2 Sharps)',
            why: 'Get comfortable with two black keys under your hand for intermediate repertoire.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'd-major-scale-two-sharps' },
          },
          {
            id: 'gp-4-bach',
            title: 'Bach — Minuet in G Major (Two-Hand)',
            why: 'Unit checkpoint: two truly independent Baroque voices in 3/4 time.',
            kind: 'lesson',
            estMinutes: 7,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'bach-minuet-in-g-two-hands' },
          },
        ],
      },
      {
        id: 'bh-u2',
        number: 2,
        title: 'Rhythm Workshop: Dotted, 6/8 & Syncopation',
        goal: 'Master the half of piano playing that is not about notes — bounce, sway, and groove.',
        steps: [
          {
            id: 'gp-1-10',
            title: 'Rhythm Builder: Dotted Notes & Eighths',
            why: 'Count "1-and-2-and" steadily so dotted rhythms stop dragging or rushing.',
            kind: 'lesson',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'dotted-rhythm-echoes' },
          },
          {
            id: 'gp-4-68',
            title: '6/8 Compound Meter Flow (Venetian Barcarolle)',
            why: 'Feel the rolling 1-2-3, 4-5-6 gondola sway instead of stiff march beats.',
            kind: 'lesson',
            estMinutes: 6,
            action: { type: 'lesson', lessonId: 'compound-meter-6-8-barcarolle' },
          },
          {
            id: 'gp-2-ear',
            title: 'Ear Training Studio: Intervals & Melodic Echo',
            why: 'Train your ear to recognize steps, skips, and chords live on your keyboard.',
            kind: 'studio-clinic',
            estMinutes: 5,
            action: { type: 'studio', studioTab: 'ear' },
          },
          {
            id: 'gp-5-sync',
            title: 'Pop Syncopation Groove (3–3–2 Pulse)',
            why: 'Unit checkpoint: lock modern off-beat right-hand syncopation in time.',
            kind: 'lesson',
            estMinutes: 6,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'pop-syncopation-right-hand-groove' },
          },
        ],
      },
    ],
  },
  {
    id: 'pieces-to-play',
    level: 'Repertoire & Exams',
    title: 'Pieces to Play & Improv',
    tagline: 'Something real to show for your practice — Bollywood ballads, classical icons, and blues',
    goal: 'Build a rewarding performance repertoire from easy anthems to Beethoven, Chopin, and blues.',
    units: [
      {
        id: 'pp-u1',
        number: 1,
        title: 'Crowd-Pleasing Anthems & Ballads',
        goal: 'Perform complete, recognizable pieces smoothly from start to finish.',
        steps: [
          {
            id: 'gp-1-11',
            title: 'Jana Gana Mana (Easy)',
            why: 'All white keys in C Major — an immediate full-song win early in your journey.',
            kind: 'reward-song',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'jana-gana-mana-easy' },
          },
          {
            id: 'gp-2-7',
            title: 'Carol of the Bells (Easy)',
            why: 'A punchy 3/4 D Minor motif that sounds impressive right away.',
            kind: 'reward-song',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'carol-of-the-bells-easy' },
          },
          {
            id: 'gp-4-4',
            title: 'Jana Gana Mana (Medium)',
            why: 'Bring rich left-hand accompaniment underneath the full anthem.',
            kind: 'reward-song',
            estMinutes: 7,
            action: { type: 'lesson', lessonId: 'jana-gana-mana-medium' },
          },
          {
            id: 'gp-4-5',
            title: 'Kal Ho Naa Ho Theme',
            why: 'Unit checkpoint: sustain an expressive two-hand Bollywood ballad smoothly in tempo.',
            kind: 'reward-song',
            estMinutes: 7,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'kal-ho-naa-ho-theme' },
          },
        ],
      },
      {
        id: 'pp-u2',
        number: 2,
        title: 'Classical Showpieces & Blues Soloing',
        goal: 'Play iconic classical themes and improvise your own melodies over a groove.',
        steps: [
          {
            id: 'gp-5-1',
            title: 'Canon in C — Simplified Showcase',
            why: 'Flowing Pachelbel bass line supporting a graceful rising melody.',
            kind: 'lesson',
            estMinutes: 7,
            action: { type: 'lesson', lessonId: 'canon-in-c-simplified' },
          },
          {
            id: 'gp-5-4',
            title: 'Für Elise — Iconic Opening',
            why: 'Beethoven’s A Minor motif paired with rolling left-hand arpeggios.',
            kind: 'lesson',
            estMinutes: 8,
            action: { type: 'lesson', lessonId: 'fur-elise-opening' },
          },
          {
            id: 'gp-5-chopin',
            title: 'Chopin — Prelude in E Minor (Op. 28 No. 4)',
            why: 'Let a singing right-hand melody float above quiet descending chords.',
            kind: 'lesson',
            estMinutes: 8,
            action: { type: 'lesson', lessonId: 'chopin-prelude-e-minor-pedaled' },
          },
          {
            id: 'gp-5-penta',
            title: 'Pentatonic Ballad Solo (C–D–E–G–A)',
            why: 'Every note in the 5-note pentatonic scale sounds good over C–Am–F–G.',
            kind: 'lesson',
            estMinutes: 6,
            action: { type: 'lesson', lessonId: 'pentatonic-improvisation-workout' },
          },
          {
            id: 'gp-5-blues',
            title: 'C Blues & Pentatonic Improvisation Groove',
            why: 'Unit checkpoint: lock blues-scale phrasing over a steady left-hand shuffle in time.',
            kind: 'lesson',
            estMinutes: 6,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'blues-pentatonic-improv-groove' },
          },
        ],
      },
    ],
  },
  {
    id: 'trinity-prep',
    level: 'Repertoire & Exams',
    title: 'Trinity Exam Prep (Initial – Grade 2+)',
    tagline: 'Structured electronic keyboard pieces, chord flash drills, sight reading, and 100-mark mocks',
    goal: 'Prepare every technical, repertoire, and supporting test for Trinity College London exams.',
    units: [
      {
        id: 'tr-u1',
        number: 1,
        title: 'Trinity Initial Grade',
        goal: 'Pass Initial chords, keyboard exercise, 3 pieces, and the 100-mark Mock Exam.',
        steps: [
          {
            id: 'gp-2-8',
            title: 'Initial: Musical Knowledge Quiz',
            why: 'Lock in note values, forte/piano terms, and keyboard panel basics.',
            kind: 'trinity-supporting',
            estMinutes: 4,
            action: {
              type: 'trinity',
              trinityGrade: 'initial',
              trinitySection: 'supporting',
              trinitySupportingTab: 'knowledge',
            },
          },
          {
            id: 'gp-3-4',
            title: 'Initial: Chord Knowledge Flash Drill',
            why: 'Build instant reflex recognition of C, F, and G left-hand chords.',
            kind: 'trinity-drill',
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
            title: 'Initial Keyboard Exercise (Accomp Off)',
            why: 'Required technical exercise: clean right-hand melody over held chords.',
            kind: 'trinity-tech',
            estMinutes: 5,
            action: { type: 'lesson', lessonId: 'trinity-tech-init-ex' },
          },
          {
            id: 'gp-3-6',
            title: 'Initial Piece: Sunny Promenade',
            why: 'Practice Sync Start, Fill-In, and Ending cues on your CTK-551.',
            kind: 'trinity-piece',
            estMinutes: 6,
            action: { type: 'lesson', lessonId: 'trinity-init-p1' },
          },
          {
            id: 'gp-3-7',
            title: 'Initial Piece: Carousel Waltz',
            why: 'Unit checkpoint: 3/4 waltz with smooth voice change in steady tempo.',
            kind: 'trinity-piece',
            estMinutes: 6,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'trinity-init-p2' },
          },
          {
            id: 'gp-3-9',
            title: 'Milestone: Initial Grade Mock Exam (100 Marks)',
            why: 'Put all three pieces, chords, and supporting tests together for a full score.',
            kind: 'trinity-mock',
            estMinutes: 10,
            action: {
              type: 'trinity',
              trinityGrade: 'initial',
              trinitySection: 'mock',
            },
          },
        ],
      },
      {
        id: 'tr-u2',
        number: 2,
        title: 'Trinity Grade 1 & Grade 2',
        goal: 'Step up to G Major Grade 1 repertoire, 30-second sight reading, and Grade 2 swing.',
        steps: [
          {
            id: 'gp-4-6',
            title: 'Grade 1 Keyboard Exercise (G Major)',
            why: 'Coordinate right-hand G Major figures over G, C, and D7 chords.',
            kind: 'trinity-tech',
            estMinutes: 6,
            action: { type: 'lesson', lessonId: 'trinity-tech-g1-ex' },
          },
          {
            id: 'gp-4-7',
            title: 'Grade 1 Piece: Highland Morning',
            why: 'Practice mid-piece Flute-to-Strings registration changes without losing the beat.',
            kind: 'trinity-piece',
            estMinutes: 7,
            action: { type: 'lesson', lessonId: 'trinity-g1-p1' },
          },
          {
            id: 'gp-4-8',
            title: 'Grade 1: Sight Reading (30s Prep)',
            why: 'Scan key, time signature, and hand position in 30 seconds, then play straight through.',
            kind: 'trinity-supporting',
            estMinutes: 5,
            action: {
              type: 'trinity',
              trinityGrade: 'grade-1',
              trinitySection: 'supporting',
              trinitySupportingTab: 'sight-reading',
            },
          },
          {
            id: 'gp-5-5',
            title: 'Grade 2 Piece: City Lights Swing',
            why: 'Unit checkpoint: play swung F Major jazz phrasing cleanly in tempo.',
            kind: 'trinity-piece',
            estMinutes: 7,
            isCheckpoint: true,
            action: { type: 'lesson', lessonId: 'trinity-g2-p1' },
          },
          {
            id: 'gp-5-7',
            title: 'Grades 2–5 Full Exam Track',
            why: 'Continue into Grade 2, 3, 4, and 5 repertoire and Mock Exams.',
            kind: 'trinity-mock',
            estMinutes: 10,
            action: {
              type: 'trinity',
              trinityGrade: 'grade-2',
              trinitySection: 'mock',
            },
          },
        ],
      },
    ],
  },
];

// =============================================================================
// PASS / CHECKPOINT / UNIT UNLOCK LOGIC
// =============================================================================

export interface StepMasteryInfo {
  passed: boolean;
  /** True when a checkpoint step has been cleared in timed Play Mode (>=90%) */
  checkpointCleared: boolean;
  bestAccuracy: number;
  timedBestAccuracy: number;
  stars: 0 | 1 | 2 | 3;
}

export function getCourseStepMastery(step: CourseStep, store: LearnerStore): StepMasteryInfo {
  if (step.action.type === 'lesson' && step.action.lessonId) {
    const prog = store.progress[step.action.lessonId];
    const bestAccuracy = prog?.bestAccuracy ?? 0;
    const timedBestAccuracy = prog?.timedBestAccuracy ?? 0;
    const stars = prog?.stars ?? 0;

    if (step.isCheckpoint) {
      const checkpointCleared = Boolean(
        prog?.checkpointPassed || timedBestAccuracy >= CHECKPOINT_ACCURACY_THRESHOLD
      );
      return {
        passed: checkpointCleared,
        checkpointCleared,
        bestAccuracy,
        timedBestAccuracy,
        stars,
      };
    }

    // Regular steps pass at >=85% (Wait Mode or Play Mode both count!)
    const passed = Boolean(
      prog && (prog.bestAccuracy >= PASS_ACCURACY_THRESHOLD || (prog.completed && prog.stars >= 2))
    );
    return {
      passed,
      checkpointCleared: false,
      bestAccuracy,
      timedBestAccuracy,
      stars,
    };
  }

  // Non-lesson steps (Studio Clinics, Sheet Trainer, Trinity Supporting/Mocks)
  const completed = isGuidedStepCompleted(
    {
      id: step.id,
      phaseId: 1,
      kind: step.kind,
      title: step.title,
      subtitle: step.why,
      estMinutes: step.estMinutes,
      action: step.action,
    },
    store
  );
  return {
    passed: completed,
    checkpointCleared: Boolean(step.isCheckpoint && completed),
    bestAccuracy: completed ? 100 : 0,
    timedBestAccuracy: completed ? 100 : 0,
    stars: completed ? 3 : 0,
  };
}

export interface UnitProgressInfo {
  passedSteps: number;
  totalSteps: number;
  checkpointStep: CourseStep | null;
  checkpointCleared: boolean;
  /** True when either all steps passed OR learner tested out by passing the Unit Checkpoint */
  unitMastered: boolean;
  nextStep: CourseStep | null;
}

export function getUnitProgress(unit: CourseUnit, store: LearnerStore): UnitProgressInfo {
  const checkpointStep = unit.steps.find((s) => s.isCheckpoint) ?? null;
  const checkpointCleared = checkpointStep
    ? getCourseStepMastery(checkpointStep, store).checkpointCleared
    : false;

  let passedSteps = 0;
  let firstIncomplete: CourseStep | null = null;
  for (const step of unit.steps) {
    const info = getCourseStepMastery(step, store);
    if (info.passed) {
      passedSteps += 1;
    } else if (!firstIncomplete) {
      firstIncomplete = step;
    }
  }

  const unitMastered =
    passedSteps === unit.steps.length || Boolean(checkpointStep && checkpointCleared);

  return {
    passedSteps: unitMastered ? unit.steps.length : passedSteps,
    totalSteps: unit.steps.length,
    checkpointStep,
    checkpointCleared,
    unitMastered,
    nextStep: unitMastered ? null : firstIncomplete,
  };
}

export interface CourseProgressInfo {
  passedSteps: number;
  totalSteps: number;
  masteredUnits: number;
  totalUnits: number;
  nextUnit: CourseUnit;
  nextStep: CourseStep;
  completed: boolean;
}

export function getCourseProgress(course: PianoCourse, store: LearnerStore): CourseProgressInfo {
  let passedSteps = 0;
  let totalSteps = 0;
  let masteredUnits = 0;
  let nextUnit: CourseUnit | null = null;
  let nextStep: CourseStep | null = null;

  for (const unit of course.units) {
    const up = getUnitProgress(unit, store);
    passedSteps += up.passedSteps;
    totalSteps += up.totalSteps;
    if (up.unitMastered) {
      masteredUnits += 1;
    } else if (!nextUnit && up.nextStep) {
      nextUnit = unit;
      nextStep = up.nextStep;
    }
  }

  const fallbackUnit = course.units[course.units.length - 1];
  const fallbackStep = fallbackUnit.steps[fallbackUnit.steps.length - 1];

  return {
    passedSteps,
    totalSteps,
    masteredUnits,
    totalUnits: course.units.length,
    nextUnit: nextUnit ?? fallbackUnit,
    nextStep: nextStep ?? fallbackStep,
    completed: masteredUnits === course.units.length,
  };
}

export function getRecommendedCourseAndStep(store: LearnerStore): {
  course: PianoCourse;
  unit: CourseUnit;
  step: CourseStep;
  totalPassed: number;
  totalSteps: number;
} {
  let totalPassed = 0;
  let totalSteps = 0;
  let found: { course: PianoCourse; unit: CourseUnit; step: CourseStep } | null = null;

  for (const course of WESTERN_COURSES) {
    const cp = getCourseProgress(course, store);
    totalPassed += cp.passedSteps;
    totalSteps += cp.totalSteps;
    if (!found && !cp.completed) {
      found = { course, unit: cp.nextUnit, step: cp.nextStep };
    }
  }

  const fallbackCourse = WESTERN_COURSES[0];
  const fallbackUnit = fallbackCourse.units[0];
  const fallbackStep = fallbackUnit.steps[0];

  return {
    ...(found ?? { course: fallbackCourse, unit: fallbackUnit, step: fallbackStep }),
    totalPassed,
    totalSteps,
  };
}

// =============================================================================
// SPACED-REPETITION REVIEW ENGINE (4-DAY PASSED / 14-DAY MASTERED)
// =============================================================================

export interface LessonReviewStatus {
  status: 'not-tried' | 'in-progress' | 'passed' | 'mastered' | 'due-review';
  dueForReview: boolean;
  daysSince: number;
  reviewReason: string | null;
}

export function getLessonReviewStatus(
  progress?: LessonProgress,
  nowMs = Date.now()
): LessonReviewStatus {
  if (!progress || (!progress.completed && progress.attempts === 0)) {
    return { status: 'not-tried', dueForReview: false, daysSince: 0, reviewReason: null };
  }

  const parsedMs = progress.lastPracticedAt ? Date.parse(progress.lastPracticedAt) : NaN;
  const daysSince = Number.isFinite(parsedMs)
    ? Math.max(0, Math.floor((nowMs - parsedMs) / 86_400_000))
    : 0;

  const isMastered = Boolean(
    progress.checkpointPassed ||
      (progress.timedBestAccuracy ?? 0) >= CHECKPOINT_ACCURACY_THRESHOLD ||
      progress.stars >= 3 ||
      progress.bestAccuracy >= 92
  );
  const isPassed = Boolean(
    isMastered || progress.bestAccuracy >= PASS_ACCURACY_THRESHOLD || progress.completed
  );

  if (isMastered && daysSince >= MASTERED_REVIEW_DAYS) {
    return {
      status: 'due-review',
      dueForReview: true,
      daysSince,
      reviewReason: `Mastered ${daysSince}d ago · 14-day refresh`,
    };
  }

  if (isPassed && !isMastered && daysSince >= PASSED_REVIEW_DAYS) {
    return {
      status: 'due-review',
      dueForReview: true,
      daysSince,
      reviewReason: `Passed ${daysSince}d ago · 4-day refresh`,
    };
  }

  if (isMastered) {
    return { status: 'mastered', dueForReview: false, daysSince, reviewReason: null };
  }
  if (isPassed) {
    return { status: 'passed', dueForReview: false, daysSince, reviewReason: null };
  }
  return { status: 'in-progress', dueForReview: false, daysSince, reviewReason: null };
}

export interface DueReviewItem {
  lesson: Lesson;
  daysSince: number;
  reason: string;
  bestAccuracy: number;
  stars: 0 | 1 | 2 | 3;
}

export function getDueReviewItems(store: LearnerStore, limit = 4): DueReviewItem[] {
  const nowMs = Date.now();
  const items: DueReviewItem[] = [];

  for (const [lessonId, prog] of Object.entries(store.progress)) {
    if (!prog?.completed) continue;
    const review = getLessonReviewStatus(prog, nowMs);
    if (!review.dueForReview || !review.reviewReason) continue;

    const lesson =
      resolveGuidedLesson(lessonId) ?? LESSONS.find((l) => l.id === lessonId) ?? null;
    if (!lesson) continue;

    items.push({
      lesson,
      daysSince: review.daysSince,
      reason: review.reviewReason,
      bestAccuracy: prog.bestAccuracy,
      stars: prog.stars,
    });
  }

  items.sort((a, b) => b.daysSince - a.daysSince);
  return items.slice(0, limit);
}

// =============================================================================
// SAVED / BOOKMARKED LESSONS STORAGE (LOCAL QUEUE)
// =============================================================================

const SAVED_LESSONS_KEY = 'keystep_saved_lessons_v1';

export function loadSavedLessonIds(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_LESSONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveSavedLessonIds(ids: string[]): void {
  try {
    localStorage.setItem(SAVED_LESSONS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export function toggleSavedLessonId(current: string[], lessonId: string): string[] {
  const exists = current.includes(lessonId);
  const next = exists ? current.filter((id) => id !== lessonId) : [lessonId, ...current];
  saveSavedLessonIds(next);
  return next;
}
