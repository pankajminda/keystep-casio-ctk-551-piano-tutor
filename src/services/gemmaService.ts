import { HandFilter, LearningStyle, Lesson, LessonDifficulty } from '../types/music';

export interface GemmaCoachRequest {
  lessonTitle: string;
  learningStyle: LearningStyle;
  difficulty: LessonDifficulty;
  accuracy: number;
  mistakes: number;
  stars: number;
  trickyMeasures: number[];
  handFilter: HandFilter;
  speed: number;
  tempoBpm: number;
  keyOrScale: string;
  isTwoHandLesson: boolean;
  rhAccuracy?: number;
  lhAccuracy?: number;
}

export interface GemmaCoachResponse {
  model: string;
  headline: string;
  tips: string[];
  recommendedAction: {
    label: string;
    actionType: 'loop-tricky' | 'slow-hands' | 'full-tempo' | 'next-lesson';
  };
}

export interface GemmaExerciseRequest {
  prompt: string;
  learningStyle: LearningStyle;
  hand: HandFilter;
  difficulty: LessonDifficulty;
  saPitchClass?: number;
  bars?: number;
}

export interface GemmaExerciseResponse {
  model: string;
  lesson: Lesson;
}

async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const errMsg =
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `Request failed (HTTP ${response.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export interface AdaptiveMicroDrillRequest {
  lessonTitle: string;
  learningStyle: LearningStyle;
  handFilter: HandFilter;
  difficulty: LessonDifficulty;
  saPitchClass?: number;
  tempoBpm: number;
  trickyMeasures: number[];
  snippetSummary: string;
  thaat?: string;
}

export interface AdaptiveMicroDrillResponse {
  model: string;
  focusReason: string;
  lesson: Lesson;
}

export type StudioChatActionType =
  | 'none'
  | 'slow-down'
  | 'loop-current-bar'
  | 'hands-separate'
  | 'micro-drill';

export interface StudioCoachChatTurn {
  role: 'student' | 'coach';
  text: string;
}

export interface StudioCoachChatRequest {
  lessonTitle: string;
  learningStyle: LearningStyle;
  keyOrScale: string;
  currentMeasure: number;
  totalMeasures: number;
  upcomingSummary: string;
  handFilter: HandFilter;
  speed: number;
  tempoBpm: number;
  isTwoHandLesson: boolean;
  trickyMeasures: number[];
  question: string;
  history: StudioCoachChatTurn[];
}

export interface StudioCoachChatResponse {
  model: string;
  reply: string;
  suggestedAction: {
    type: StudioChatActionType;
    label: string;
  };
}

export function requestGemmaPracticeCoach(
  payload: GemmaCoachRequest
): Promise<GemmaCoachResponse> {
  return postJson<GemmaCoachResponse>('/api/ai/practice-coach', payload);
}

export function requestGemmaCustomExercise(
  payload: GemmaExerciseRequest
): Promise<GemmaExerciseResponse> {
  return postJson<GemmaExerciseResponse>('/api/ai/generate-exercise', payload);
}

export function requestAdaptiveMicroDrill(
  payload: AdaptiveMicroDrillRequest
): Promise<AdaptiveMicroDrillResponse> {
  return postJson<AdaptiveMicroDrillResponse>('/api/ai/micro-drill', payload);
}

export function requestStudioCoachChat(
  payload: StudioCoachChatRequest
): Promise<StudioCoachChatResponse> {
  return postJson<StudioCoachChatResponse>('/api/ai/studio-chat', payload);
}

