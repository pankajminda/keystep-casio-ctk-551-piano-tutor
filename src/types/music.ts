export type Hand = 'right' | 'left';
export type HandFilter = 'both' | 'right' | 'left';
export type GuideMode = 'sheet' | 'waterfall' | 'fallen';
export type VisualMode = GuideMode;
export type PlayMode = 'wait' | 'listen' | 'practice';
export type PracticeMode = PlayMode;
export type InputSource = 'midi' | 'mic' | 'touch';
export type LearningStyle = 'western' | 'indian';
export type IndianTaalId = 'teentaal' | 'keherwa' | 'dadra' | 'rupak' | 'jhaptal';
export type TanpuraMode = 'pa' | 'ma' | 'ni';

export interface IndianLessonMeta {
  thaat?: string;
  raag?: string;
  taal?: IndianTaalId;
  taalLabel?: string;
  vadi?: string;
  samvadi?: string;
  prahar?: string;
  tanpuraMode?: TanpuraMode;
  recommendedInstrument?: 'harmonium' | 'sitar' | 'bansuri' | 'santoor' | 'piano';
  gmProgram?: number;
}

export type MidiConnectionStatus =
  | 'unsupported'
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'no-device'
  | 'denied';

export interface MidiInputDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface MidiNoteOnEvent {
  midi: number;
  velocity: number; // 1..127
  velocityNorm: number; // 0..1
  dynamicLabel: 'pp' | 'p' | 'mf' | 'f' | 'ff';
  channel: number; // 1..16
  deviceName: string;
  timestamp: number;
  heldMidis: number[];
}

export interface MidiNoteOffEvent {
  midi: number;
  channel: number; // 1..16
  timestamp: number;
  heldMidis: number[];
}

export interface MidiSustainEvent {
  down: boolean;
  value: number; // 0..127
  channel: number;
}

export interface MidiPitchBendEvent {
  raw14Bit: number; // 0..16383 (center 8192)
  normalized: number; // -1..+1
  cents: number; // -200..+200 (CTK-551 standard ±2 semitone bend range)
  channel: number;
}

export interface MidiOutputDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export interface MidiStateSnapshot {
  supported: boolean;
  status: MidiConnectionStatus;
  hasHardwareDevice: boolean;
  devices: MidiInputDeviceInfo[];
  selectedDeviceId: string | null;
  primaryDeviceName: string | null;
  hasOutputDevice: boolean;
  outputDevices: MidiOutputDeviceInfo[];
  primaryOutputName: string | null;
  midiOutEnabled: boolean;
  autoToneEnabled: boolean;
  heldMidis: number[];
  sustainDown: boolean;
  pitchBendCents: number;
  lastNoteOn: {
    midi: number;
    velocity: number;
    dynamicLabel: 'pp' | 'p' | 'mf' | 'f' | 'ff';
    channel: number;
  } | null;
  synthMonitorEnabled: boolean;
  errorMessage: string | null;
}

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
  /** Optional syllable or word aligned to this step for Karaoke Wait Mode */
  lyric?: string;
  /** True when this step begins a new lyrical phrase line */
  lyricLineBreak?: boolean;
}

export type LessonDifficulty = 'Easy' | 'Medium' | 'Hard';

export type TrinityGradeId =
  | 'initial'
  | 'grade-1'
  | 'grade-2'
  | 'grade-3'
  | 'grade-4'
  | 'grade-5';

export interface TrinityRegistration {
  grade: TrinityGradeId;
  category: 'piece' | 'keyboard-exercise' | 'scale';
  voice: string;
  ctkToneCode: string;
  rhythmStyle: string;
  ctkRhythmCode: string;
  accompMode: 'Off (Piano Voice)' | 'Single Finger / Fingered' | 'Fingered Chords';
  panelCues?: string[];
}

export interface TrinityMockResult {
  grade: TrinityGradeId;
  piecesScore: number; // out of 66
  technicalScore: number; // out of 14
  supportingScore: number; // out of 20
  totalScore: number; // out of 100
  band: 'Distinction' | 'Merit' | 'Pass' | 'Needs Practice';
  completedAt: string;
}

export interface TrinityProgressState {
  chordDrillBest: Partial<Record<TrinityGradeId, number>>; // 0..100
  sightReadingBest: Partial<Record<TrinityGradeId, number>>; // 0..10
  auralBest: Partial<Record<TrinityGradeId, number>>; // 0..10
  knowledgeBest: Partial<Record<TrinityGradeId, number>>; // 0..10
  mockExamBest: Partial<Record<TrinityGradeId, TrinityMockResult>>;
}

export interface Lesson {
  id: string;
  /** Original curriculum lesson ID when playing a generated Easy/Medium/Hard variant */
  baseLessonId?: string;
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
  difficulty: LessonDifficulty;
  /** Optional links to handcrafted sibling arrangements for Easy / Medium / Hard */
  difficultyVariants?: Partial<Record<LessonDifficulty, string>>;
  keySignature?: 'C Major' | 'G Major (1♯)' | 'F Major (1♭)' | 'A Minor';
  isDrill?: boolean;
  /** Optional Trinity College London Electronic Keyboard registration & panel metadata */
  trinitySetup?: TrinityRegistration;
  /** Optional Hindustani Indian Classical metadata (Thaat, Raag, Taal, Tanpura & Casio GM tone) */
  indianMeta?: IndianLessonMeta;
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
  /** Stars earned per difficulty tier (Easy / Medium / Hard) */
  tierStars?: Partial<Record<LessonDifficulty, 0 | 1 | 2 | 3>>;
  /** Best accuracy earned per difficulty tier */
  tierAccuracy?: Partial<Record<LessonDifficulty, number>>;
  /** Best accuracy achieved in timed Play Mode (used for Unit Checkpoints) */
  timedBestAccuracy?: number;
  /** True once a Unit Checkpoint threshold (>=90% in timed Play Mode) has been cleared */
  checkpointPassed?: boolean;
}

export interface GuidedPathState {
  onboarded: boolean;
  startingPhase: 1 | 2 | 3 | 4 | 5;
  /** Map of YYYY-MM-DD -> completed daily plan slot keys ('warmup' | 'main' | 'finale') */
  dailySlotsByDate: Record<string, string[]>;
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
  trinity?: TrinityProgressState;
  guidedPath?: GuidedPathState;
}

export type MicEngineMode = 'cqt-worklet' | 'neural-hybrid';
export type NeuralEngineStatus = 'idle' | 'loading' | 'ready' | 'error';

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
  /** Monotonically increasing ID identifying each distinct physical key/chord attack */
  onsetId: number;
  chordMatchedMidis: number[];
  chordMatched: boolean;
  /** All currently detected simultaneous polyphonic MIDI notes (CQT peeled voices + neural hybrid) */
  detectedMidis?: number[];
  /** Active microphone processing engine mode */
  engineMode?: MicEngineMode;
  /** True when the on-device Basic Pitch neural worker is actively fused with CQT */
  neuralReady?: boolean;
  /** True when frame scoring was temporarily gated (e.g. demo playback echo suppression) */
  isMuted?: boolean;
  /** True once consecutive unmuted quiet frames confirm the key/note decayed into silence */
  sustainedSilence?: boolean;
}
