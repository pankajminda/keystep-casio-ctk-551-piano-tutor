import { Hand, Lesson, LessonStep, NoteSpec } from '../types/music';

export type LeftHandGymTier = 1 | 2 | 3;

export interface LeftHandGymWorkout {
  lesson: Lesson;
  tier: LeftHandGymTier;
  tierTitle: string;
  focusLabel: string;
  targetFingers: string;
  suggestedMinutes: number;
  whyItHelps: string;
}

type RawStep = {
  dur: number;
  notes: NoteSpec[];
  cue?: string;
};

function note(midi: number, hand: Hand, finger: 1 | 2 | 3 | 4 | 5): NoteSpec {
  return {
    midi,
    hand,
    finger,
  };
}

function rh(midi: number, finger: 1 | 2 | 3 | 4 | 5): NoteSpec {
  return note(midi, 'right', finger);
}

function lh(midi: number, finger: 1 | 2 | 3 | 4 | 5): NoteSpec {
  return note(midi, 'left', finger);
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

export const LEFT_HAND_GYM_TIERS: {
  tier: LeftHandGymTier;
  title: string;
  subtitle: string;
}[] = [
  {
    tier: 1,
    title: '01. Weak Finger Wake-Up & Mirror Brain Unlock',
    subtitle: 'Build control in sluggish fingers 4 & 5 and train symmetry so your left hand responds cleanly.',
  },
  {
    tier: 2,
    title: '02. Autopilot Left-Hand Accompaniment Grooves',
    subtitle: 'Train steady bass pulses, Alberti rolls, and 3/4 Bollywood/Waltz patterns until they feel automatic.',
  },
  {
    tier: 3,
    title: '03. Hand-Independence Coordination Bridges',
    subtitle: 'Cure "left hand copies right hand" with progressive two-hand patterns (try Left Hand + Auto RH first!).',
  },
];

export const LEFT_HAND_GYM_WORKOUTS: LeftHandGymWorkout[] = [
  // ─── TIER 1: WEAK FINGER WAKE-UP & MIRROR MOTION ───
  {
    tier: 1,
    tierTitle: 'Weak Finger Wake-Up',
    focusLabel: 'Fingers 4 & 5',
    targetFingers: 'LH 5–4–3–2–1',
    suggestedMinutes: 3,
    whyItHelps: 'Strengthens the ring (4) and pinky (5) fingers without wrist tension.',
    lesson: {
      id: 'lh-gym-pinky-ring',
      stageId: 4,
      orderInStage: 101,
      title: 'Ring & Pinky Wake-Up (C3–G3)',
      subtitle: 'Left Hand Gym · Targeted 5–4–3 finger control',
      difficulty: 'Easy',
      description:
        'A gentle Hanon-inspired left-hand warm-up focused on fingers 5 (C3) and 4 (D3)—the two weakest fingers for right-handed players.',
      tempoBpm: 72,
      timeSignature: [4, 4],
      range: [48, 57],
      keySignature: 'C Major',
      defaultHands: 'left',
      tip: 'Curve all five left fingers lightly like holding a tennis ball. Let finger 4 and 5 drop from the knuckle—never twist your wrist sideways.',
      steps: buildSteps('lh-gym-pinky-ring', 4, [
        { dur: 1, notes: [lh(48, 5)], cue: '5 (C3) — steady anchor' },
        { dur: 1, notes: [lh(50, 4)], cue: '4 (D3) — clean lift' },
        { dur: 1, notes: [lh(48, 5)], cue: '5 (C3)' },
        { dur: 1, notes: [lh(50, 4)], cue: '4 (D3)' },
        { dur: 1, notes: [lh(52, 3)], cue: '3 (E3)' },
        { dur: 1, notes: [lh(53, 2)], cue: '2 (F3)' },
        { dur: 1, notes: [lh(55, 1)], cue: '1 (G3) — relaxed thumb' },
        { dur: 1, notes: [lh(53, 2)], cue: '2 (F3)' },
        { dur: 1, notes: [lh(52, 3)], cue: '3 (E3)' },
        { dur: 1, notes: [lh(50, 4)], cue: '4 (D3)' },
        { dur: 1, notes: [lh(48, 5)], cue: '5 (C3)' },
        { dur: 1, notes: [lh(52, 3)], cue: '3 (E3) — skip over 4' },
        { dur: 1, notes: [lh(50, 4)], cue: '4 (D3)' },
        { dur: 1, notes: [lh(53, 2)], cue: '2 (F3)' },
        { dur: 1, notes: [lh(52, 3)], cue: '3 (E3)' },
        { dur: 1, notes: [lh(50, 4)], cue: '4 (D3)' },
        { dur: 1, notes: [lh(48, 5)], cue: '5 (C3)' },
        { dur: 1, notes: [lh(50, 4)], cue: '4 (D3)' },
        { dur: 1, notes: [lh(52, 3)], cue: '3 (E3)' },
        { dur: 1, notes: [lh(53, 2)], cue: '2 (F3)' },
        { dur: 1, notes: [lh(55, 1)], cue: '1 (G3)' },
        { dur: 1, notes: [lh(52, 3)], cue: '3 (E3)' },
        { dur: 1, notes: [lh(50, 4)], cue: '4 (D3)' },
        { dur: 1, notes: [lh(48, 5)], cue: '5 (C3) — clean finish' },
      ]),
    },
  },
  {
    tier: 1,
    tierTitle: 'Weak Finger Wake-Up',
    focusLabel: 'Contrary Motion',
    targetFingers: 'Mirror 1→5 Together',
    suggestedMinutes: 3,
    whyItHelps: 'Uses identical finger numbers in both hands simultaneously—the fastest neurological shortcut for RH learners.',
    lesson: {
      id: 'lh-gym-mirror-wave',
      stageId: 4,
      orderInStage: 102,
      title: 'Mirror-Hand Brain Unlock',
      subtitle: 'Left Hand Gym · Symmetrical contrary motion (1–2–3–4–5)',
      difficulty: 'Easy',
      description:
        'Place your right thumb on C4 and your left thumb on G3. Both hands expand outward and inward using the exact same finger numbers together!',
      tempoBpm: 72,
      timeSignature: [4, 4],
      range: [48, 69],
      keySignature: 'C Major',
      defaultHands: 'both',
      tip: 'Notice the magic: when both thumbs play (1+1), then index (2+2), middle (3+3), ring (4+4), pinky (5+5), your right hand teaches your left hand automatically!',
      steps: buildSteps('lh-gym-mirror-wave', 4, [
        { dur: 1, notes: [lh(55, 1), rh(60, 1)], cue: 'Thumbs together (1 + 1)' },
        { dur: 1, notes: [lh(53, 2), rh(62, 2)], cue: 'Index fingers (2 + 2)' },
        { dur: 1, notes: [lh(52, 3), rh(64, 3)], cue: 'Middle fingers (3 + 3)' },
        { dur: 1, notes: [lh(50, 4), rh(65, 4)], cue: 'Ring fingers (4 + 4)' },
        { dur: 1, notes: [lh(48, 5), rh(67, 5)], cue: 'Pinkies together (5 + 5)' },
        { dur: 1, notes: [lh(50, 4), rh(65, 4)], cue: 'Ring fingers (4 + 4)' },
        { dur: 1, notes: [lh(52, 3), rh(64, 3)], cue: 'Middle fingers (3 + 3)' },
        { dur: 1, notes: [lh(53, 2), rh(62, 2)], cue: 'Index fingers (2 + 2)' },
        { dur: 1, notes: [lh(55, 1), rh(60, 1)], cue: 'Thumbs (1 + 1)' },
        { dur: 1, notes: [lh(52, 3), rh(64, 3)], cue: 'Skip to Middle (3 + 3)' },
        { dur: 1, notes: [lh(48, 5), rh(67, 5)], cue: 'Skip to Pinky (5 + 5)' },
        { dur: 1, notes: [lh(52, 3), rh(64, 3)], cue: 'Back to Middle (3 + 3)' },
        { dur: 1, notes: [lh(53, 2), rh(62, 2)], cue: 'Index (2 + 2)' },
        { dur: 1, notes: [lh(50, 4), rh(65, 4)], cue: 'Ring (4 + 4)' },
        { dur: 1, notes: [lh(48, 5), rh(67, 5)], cue: 'Pinky (5 + 5)' },
        { dur: 1, notes: [lh(55, 1), rh(60, 1)], cue: 'Home on Thumbs (1 + 1)' },
        { dur: 2, notes: [lh(52, 3), rh(64, 3)], cue: 'Hold 3 + 3 (2 beats)' },
        { dur: 2, notes: [lh(48, 5), rh(60, 1)], cue: 'C3 + C4 warm octave' },
      ]),
    },
  },

  // ─── TIER 2: AUTOPILOT ACCOMPANIMENT GROOVES ───
  {
    tier: 2,
    tierTitle: 'Autopilot Bass Grooves',
    focusLabel: 'Pop & Ballad Bass',
    targetFingers: 'LH 5–1–3–1',
    suggestedMinutes: 4,
    whyItHelps: 'Builds muscle memory for the universal C–G–Am–F rocking fifth pattern used in hundreds of pop & Hindi songs.',
    lesson: {
      id: 'lh-gym-rocking-fifth',
      stageId: 4,
      orderInStage: 103,
      title: 'Pop & Ballad Bass Pulse (C–G–Am–F)',
      subtitle: 'Left Hand Gym · Rocking root–fifth–third accompaniment',
      difficulty: 'Easy',
      description:
        'Master the calm, steady root–fifth rocking bass across the four most popular chords in music (C, G, Am, F). Put Loop ON to put your left hand on autopilot!',
      tempoBpm: 76,
      timeSignature: [4, 4],
      range: [41, 57],
      keySignature: 'C Major',
      defaultHands: 'left',
      tip: 'Keep a gentle "open fifth" hand frame (pinky 5 on the root, thumb 1 five white keys higher). Slide the whole hand cleanly as one unit between C, G, Am, and F.',
      steps: buildSteps('lh-gym-rocking-fifth', 4, [
        { dur: 1, notes: [lh(48, 5)], cue: 'C Major · Root C3 (5)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'Fifth G3 (1)' },
        { dur: 1, notes: [lh(52, 3)], cue: 'Third E3 (3)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'Fifth G3 (1)' },
        { dur: 1, notes: [lh(43, 5)], cue: 'G Major · Root G2 (5)' },
        { dur: 1, notes: [lh(50, 1)], cue: 'Fifth D3 (1)' },
        { dur: 1, notes: [lh(47, 3)], cue: 'Third B2 (3)' },
        { dur: 1, notes: [lh(50, 1)], cue: 'Fifth D3 (1)' },
        { dur: 1, notes: [lh(45, 5)], cue: 'A Minor · Root A2 (5)' },
        { dur: 1, notes: [lh(52, 1)], cue: 'Fifth E3 (1)' },
        { dur: 1, notes: [lh(48, 3)], cue: 'Third C3 (3)' },
        { dur: 1, notes: [lh(52, 1)], cue: 'Fifth E3 (1)' },
        { dur: 1, notes: [lh(41, 5)], cue: 'F Major · Root F2 (5)' },
        { dur: 1, notes: [lh(48, 1)], cue: 'Fifth C3 (1)' },
        { dur: 1, notes: [lh(45, 3)], cue: 'Third A2 (3)' },
        { dur: 1, notes: [lh(48, 1)], cue: 'Fifth C3 (1)' },
        { dur: 2, notes: [lh(48, 5), lh(55, 1)], cue: 'C open fifth (2 beats)' },
        { dur: 2, notes: [lh(48, 5), lh(52, 3), lh(55, 1)], cue: 'Full C triad home' },
      ]),
    },
  },
  {
    tier: 2,
    tierTitle: 'Autopilot Bass Grooves',
    focusLabel: 'Alberti Wrist Roll',
    targetFingers: 'LH 5–1–3–1',
    suggestedMinutes: 4,
    whyItHelps: 'Teaches smooth forearm rotation so your left hand glides effortlessly through classical & pop pieces without cramping.',
    lesson: {
      id: 'lh-gym-alberti-flow',
      stageId: 4,
      orderInStage: 104,
      title: 'Alberti Roll Autopilot (5–1–3–1)',
      subtitle: 'Left Hand Gym · Effortless Mozart-style broken chords',
      difficulty: 'Medium',
      description:
        'Train the classic Low–High–Middle–High Alberti roll across C, F/C, and G/B inversions—without jumping your left hand across the keyboard.',
      tempoBpm: 80,
      timeSignature: [4, 4],
      range: [45, 59],
      keySignature: 'C Major',
      defaultHands: 'left',
      tip: 'Rotate your left forearm slightly like turning a doorknob from pinky (5) to thumb (1). Keep every note soft and whisper-light.',
      steps: buildSteps('lh-gym-alberti-flow', 4, [
        { dur: 1, notes: [lh(48, 5)], cue: 'C · Low C3 (5)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'High G3 (1)' },
        { dur: 1, notes: [lh(52, 3)], cue: 'Mid E3 (3)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'High G3 (1)' },
        { dur: 1, notes: [lh(48, 5)], cue: 'F/C · Stay on C3 (5)' },
        { dur: 1, notes: [lh(57, 1)], cue: 'Thumb reaches A3 (1)' },
        { dur: 1, notes: [lh(53, 2)], cue: 'Index F3 (2)' },
        { dur: 1, notes: [lh(57, 1)], cue: 'High A3 (1)' },
        { dur: 1, notes: [lh(47, 5)], cue: 'G/B · Slide pinky to B2 (5)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'High G3 (1)' },
        { dur: 1, notes: [lh(50, 3)], cue: 'Mid D3 (3)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'High G3 (1)' },
        { dur: 1, notes: [lh(48, 5)], cue: 'C · Home C3 (5)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'High G3 (1)' },
        { dur: 1, notes: [lh(52, 3)], cue: 'Mid E3 (3)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'High G3 (1)' },
        { dur: 4, notes: [lh(48, 5), lh(52, 3), lh(55, 1)], cue: 'Hold warm C chord' },
      ]),
    },
  },
  {
    tier: 2,
    tierTitle: 'Autopilot Bass Grooves',
    focusLabel: '3/4 Sway Pattern',
    targetFingers: 'LH 5–2–1',
    suggestedMinutes: 4,
    whyItHelps: 'Locks in the flowing 3-beat waltz & Dadra accompaniment common in romantic Bollywood melodies.',
    lesson: {
      id: 'lh-gym-bollywood-dadra',
      stageId: 4,
      orderInStage: 105,
      title: '3/4 Romantic & Dadra Sway (Am–G–F–E)',
      subtitle: 'Left Hand Gym · Flowing 1-2-3 Bollywood & Waltz bass',
      difficulty: 'Medium',
      description:
        'A lush A Minor descending progression (Am → G → F → E) in swaying 3/4 time—the exact left-hand foundation behind countless emotional Hindi ballads.',
      tempoBpm: 78,
      timeSignature: [3, 4],
      range: [40, 59],
      keySignature: 'A Minor',
      defaultHands: 'left',
      tip: 'Lean gently into Beat 1 with finger 5, then float lightly up through finger 2 and thumb 1 on Beats 2 and 3.',
      steps: buildSteps('lh-gym-bollywood-dadra', 3, [
        { dur: 1, notes: [lh(45, 5)], cue: 'Am · Beat 1 (A2)' },
        { dur: 1, notes: [lh(52, 2)], cue: 'Beat 2 (E3)' },
        { dur: 1, notes: [lh(57, 1)], cue: 'Beat 3 (A3)' },
        { dur: 1, notes: [lh(45, 5)], cue: 'Am · Beat 1 (A2)' },
        { dur: 1, notes: [lh(52, 2)], cue: 'Beat 2 (E3)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'Beat 3 (G3 leading)' },
        { dur: 1, notes: [lh(43, 5)], cue: 'G · Beat 1 (G2)' },
        { dur: 1, notes: [lh(50, 2)], cue: 'Beat 2 (D3)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'Beat 3 (G3)' },
        { dur: 1, notes: [lh(41, 5)], cue: 'F · Beat 1 (F2)' },
        { dur: 1, notes: [lh(48, 2)], cue: 'Beat 2 (C3)' },
        { dur: 1, notes: [lh(53, 1)], cue: 'Beat 3 (F3)' },
        { dur: 1, notes: [lh(40, 5)], cue: 'E · Beat 1 (E2)' },
        { dur: 1, notes: [lh(47, 2)], cue: 'Beat 2 (B2)' },
        { dur: 1, notes: [lh(52, 1)], cue: 'Beat 3 (E3)' },
        { dur: 3, notes: [lh(45, 5), lh(52, 1)], cue: 'Hold Am open fifth (3 beats)' },
      ]),
    },
  },

  // ─── TIER 3: HAND-INDEPENDENCE BRIDGES ───
  {
    tier: 3,
    tierTitle: 'Hand-Independence Bridges',
    focusLabel: 'Hold LH · Move RH',
    targetFingers: 'LH Anchor + RH Melody',
    suggestedMinutes: 4,
    whyItHelps: 'The easiest true two-hand independence exercise: your left hand only changes once per bar while your right hand moves freely.',
    lesson: {
      id: 'lh-gym-drone-melody',
      stageId: 5,
      orderInStage: 106,
      title: 'Bridge 1: Steady Bass + Moving Melody',
      subtitle: 'Left Hand Gym · Hold LH on Beat 1 while RH walks',
      difficulty: 'Easy',
      description:
        'Cure left-hand hesitation! Your left hand drops one calm bass note on Beat 1 of each measure and holds it steady while your right hand sings a 4-note phrase.',
      tempoBpm: 72,
      timeSignature: [4, 4],
      range: [41, 69],
      keySignature: 'C Major',
      defaultHands: 'both',
      tip: 'Try switching Hands to LH with Auto RH turned ON first so you hear the melody flow over your bass notes—then switch to Both Hands!',
      steps: buildSteps('lh-gym-drone-melody', 4, [
        { dur: 1, notes: [lh(48, 5), rh(60, 1)], cue: 'Together: C3 + C4 (hold LH!)' },
        { dur: 1, notes: [rh(62, 2)], cue: 'RH D4 (keep C3 held)' },
        { dur: 1, notes: [rh(64, 3)], cue: 'RH E4' },
        { dur: 1, notes: [rh(67, 5)], cue: 'RH G4' },
        { dur: 1, notes: [lh(43, 5), rh(65, 4)], cue: 'Together: G2 + F4' },
        { dur: 1, notes: [rh(64, 3)], cue: 'RH E4 (keep G2 held)' },
        { dur: 1, notes: [rh(62, 2)], cue: 'RH D4' },
        { dur: 1, notes: [rh(67, 5)], cue: 'RH G4' },
        { dur: 1, notes: [lh(45, 5), rh(64, 3)], cue: 'Together: A2 + E4' },
        { dur: 1, notes: [rh(62, 2)], cue: 'RH D4' },
        { dur: 1, notes: [rh(60, 1)], cue: 'RH C4' },
        { dur: 1, notes: [rh(64, 3)], cue: 'RH E4' },
        { dur: 1, notes: [lh(41, 5), rh(65, 4)], cue: 'Together: F2 + F4' },
        { dur: 1, notes: [rh(64, 3)], cue: 'RH E4' },
        { dur: 1, notes: [rh(62, 2)], cue: 'RH D4' },
        { dur: 1, notes: [rh(64, 3)], cue: 'RH E4' },
        { dur: 4, notes: [lh(48, 5), rh(60, 1)], cue: 'Finish together: C3 + C4' },
      ]),
    },
  },
  {
    tier: 3,
    tierTitle: 'Hand-Independence Bridges',
    focusLabel: 'Move LH · Hold RH',
    targetFingers: 'Walking LH + Held RH',
    suggestedMinutes: 5,
    whyItHelps: 'Flips right-hand dominance by giving the busy melody to your left hand while your right hand stays completely still.',
    lesson: {
      id: 'lh-gym-pulse-vs-hold',
      stageId: 5,
      orderInStage: 107,
      title: 'Bridge 2: Walking Left Hand + Still Right Hand',
      subtitle: 'Left Hand Gym · Reversing right-hand dominance',
      difficulty: 'Medium',
      description:
        'The secret weapon for right-handed pianists: hold a peaceful long note in your right hand while your left hand walks steadily underneath.',
      tempoBpm: 72,
      timeSignature: [4, 4],
      range: [48, 69],
      keySignature: 'C Major',
      defaultHands: 'both',
      tip: 'Do not lift your right hand between left-hand steps! Let your right finger rest softly on its key while your left hand steps 1-2-3-4.',
      steps: buildSteps('lh-gym-pulse-vs-hold', 4, [
        { dur: 1, notes: [lh(48, 5), rh(64, 3)], cue: 'Together: LH C3 + hold RH E4' },
        { dur: 1, notes: [lh(50, 4)], cue: 'LH walks D3 (RH still)' },
        { dur: 1, notes: [lh(52, 3)], cue: 'LH walks E3' },
        { dur: 1, notes: [lh(53, 2)], cue: 'LH walks F3' },
        { dur: 1, notes: [lh(55, 1), rh(67, 5)], cue: 'Together: LH G3 + hold RH G4' },
        { dur: 1, notes: [lh(53, 2)], cue: 'LH walks F3 (RH still)' },
        { dur: 1, notes: [lh(52, 3)], cue: 'LH walks E3' },
        { dur: 1, notes: [lh(50, 4)], cue: 'LH walks D3' },
        { dur: 1, notes: [lh(48, 5), rh(65, 4)], cue: 'Together: LH C3 + hold RH F4' },
        { dur: 1, notes: [lh(52, 3)], cue: 'LH skips E3' },
        { dur: 1, notes: [lh(55, 1)], cue: 'LH skips G3' },
        { dur: 1, notes: [lh(52, 3)], cue: 'LH back E3' },
        { dur: 1, notes: [lh(50, 4), rh(62, 2)], cue: 'Together: LH D3 + hold RH D4' },
        { dur: 1, notes: [lh(52, 3)], cue: 'LH walks E3' },
        { dur: 1, notes: [lh(53, 2)], cue: 'LH walks F3' },
        { dur: 1, notes: [lh(55, 1)], cue: 'LH walks G3' },
        { dur: 4, notes: [lh(48, 5), rh(60, 1)], cue: 'Resolve together: C3 + C4' },
      ]),
    },
  },
  {
    tier: 3,
    tierTitle: 'Hand-Independence Bridges',
    focusLabel: '2-Against-1 Groove',
    targetFingers: 'Independent Pop Duet',
    suggestedMinutes: 5,
    whyItHelps: 'Combines a real singing right-hand melody with a steady left-hand rocking bass—the gateway to playing full songs.',
    lesson: {
      id: 'lh-gym-two-hand-groove',
      stageId: 5,
      orderInStage: 108,
      title: 'Bridge 3: Ballad Groove Independence',
      subtitle: 'Left Hand Gym · Singing RH over steady LH pulse',
      difficulty: 'Medium',
      description:
        'Put everything together in a warm 4-chord ballad mini-piece. Practice Left Hand alone with Auto RH enabled first, then switch to Both Hands!',
      tempoBpm: 76,
      timeSignature: [4, 4],
      range: [41, 69],
      keySignature: 'C Major',
      defaultHands: 'both',
      tip: 'In Practice Studio, start on LH with Auto RH ON so your Casio plays the melody while you lock in the bass pulse. Once easy, tap Both!',
      steps: buildSteps('lh-gym-two-hand-groove', 4, [
        { dur: 1, notes: [lh(48, 5), rh(64, 3)], cue: 'C · Together (C3 + E4)' },
        { dur: 1, notes: [lh(55, 1)], cue: 'LH G3 alone' },
        { dur: 1, notes: [lh(48, 5), rh(67, 5)], cue: 'Together (C3 + G4)' },
        { dur: 1, notes: [lh(55, 1), rh(65, 4)], cue: 'Together (G3 + F4)' },
        { dur: 1, notes: [lh(43, 5), rh(62, 2)], cue: 'G · Together (G2 + D4)' },
        { dur: 1, notes: [lh(50, 1)], cue: 'LH D3 alone' },
        { dur: 1, notes: [lh(43, 5), rh(67, 5)], cue: 'Together (G2 + G4)' },
        { dur: 1, notes: [lh(50, 1)], cue: 'LH D3 alone' },
        { dur: 1, notes: [lh(45, 5), rh(64, 3)], cue: 'Am · Together (A2 + E4)' },
        { dur: 1, notes: [lh(52, 1)], cue: 'LH E3 alone' },
        { dur: 1, notes: [lh(45, 5), rh(60, 1)], cue: 'Together (A2 + C4)' },
        { dur: 1, notes: [lh(52, 1), rh(62, 2)], cue: 'Together (E3 + D4)' },
        { dur: 1, notes: [lh(41, 5), rh(64, 3)], cue: 'F · Together (F2 + E4)' },
        { dur: 1, notes: [lh(48, 1), rh(62, 2)], cue: 'Together (C3 + D4)' },
        { dur: 2, notes: [lh(48, 5), lh(55, 1), rh(60, 1)], cue: 'Home C · Warm duet cadence' },
      ]),
    },
  },
];
