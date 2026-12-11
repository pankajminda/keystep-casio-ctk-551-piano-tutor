export type Hand = 'right' | 'left';
export type HandFilter = 'both' | 'right' | 'left';
export type VisualMode = 'sheet' | 'falling';
export type PracticeMode = 'wait' | 'playAlong';
export type InputSource = 'mic' | 'touch';

export interface NoteSpec {
  midi: number;
  hand: Hand;
  finger: 1 | 2 | 3 | 4 | 5;
  preferFlat?: boolean;
}

export interface LessonStep {
  id: string;
  beat: number; // 0-indexed beat start
  duration: number; // in beats (1 = quarter, 2 = half, 4 = whole, 0.5 = eighth)
  measure: number; // 1-indexed measure number
  notes: NoteSpec[];
  cue?: string;
}

export interface Lesson {
  id: string;
  stageId: number;
  orderInStage: number;
  title: string;
  subtitle: string;
  description: string;
  tempoBpm: number;
  timeSignature: [number, number];
  range: [number, number]; // [minMidi, maxMidi] active window for smart zoom
  defaultHands: HandFilter;
  tip: string;
  difficulty: 'Beginner' | 'Developing' | 'Two-Hand';
  keySignature?: 'C Major' | 'G Major (1♯)' | 'F Major (1♭)' | 'A Minor';
  isDrill?: boolean;
  steps: LessonStep[];
}

export interface CurriculumStage {
  id: number;
  title: string;
  subtitle: string;
  goal: string;
}

export interface CalibrationProfile {
  noiseFloorRms: number;
  sensitivityThreshold: number;
  verifiedMiddleC: boolean;
  calibratedAt: string | null;
  toleranceCents: number;
  /** Casio CTK-551 Transpose offset in semitones (-6 to +6, default 0) */
  transposeSemitones: number;
}

export interface LessonProgress {
  completed: boolean;
  bestAccuracy: number;
  stars: 0 | 1 | 2 | 3;
  attempts: number;
  lastPracticedAt: string;
  trickyMeasures: number[];
}

export interface LearnerStore {
  calibration: CalibrationProfile;
  progress: Record<string, LessonProgress>;
  streakDays: number;
  lastPracticeDate: string | null;
  totalMinutesPracticed: number;
  dailyGoalMinutes: number;
  dailyMinutesByDate: Record<string, number>;
  drillsCompleted: number;
}

export interface DetectedPitchFrame {
  active: boolean;
  rms: number;
  frequency: number | null;
  midi: number | null;
  /** Continuous fractional MIDI pitch (compensated for transpose) for smooth pitch-bend tracking */
  midiFloat: number | null;
  noteName: string | null;
  cents: number;
  confidence: number;
  isOnset: boolean;
  chordMatchedMidis: number[];
  chordMatched: boolean;
}
