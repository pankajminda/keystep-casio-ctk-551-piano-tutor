import { CalibrationProfile, LearnerStore, LessonProgress } from '../types/music';

const STORAGE_KEY = 'keystep_ctk551_store_v1';
const THEME_KEY = 'keystep_theme_v1';

export const DEFAULT_CALIBRATION: CalibrationProfile = {
  noiseFloorRms: 0.006,
  sensitivityThreshold: 0.014,
  verifiedMiddleC: false,
  calibratedAt: null,
  toleranceCents: 38,
  transposeSemitones: 0,
};

export const DEFAULT_STORE: LearnerStore = {
  calibration: DEFAULT_CALIBRATION,
  progress: {},
  streakDays: 0,
  lastPracticeDate: null,
  totalMinutesPracticed: 0,
  dailyGoalMinutes: 15,
  dailyMinutesByDate: {},
  drillsCompleted: 0,
};

/** Returns local calendar date in YYYY-MM-DD format so daily goals reset at local midnight. */
export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayMinutes(store: LearnerStore): number {
  const today = getLocalDateKey();
  return store.dailyMinutesByDate[today] ?? 0;
}

export interface DailyActivityDay {
  dateKey: string;
  dayShort: string;
  fullLabel: string;
  minutes: number;
  goalMet: boolean;
  isToday: boolean;
}

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getLast7DaysActivity(store: LearnerStore): DailyActivityDay[] {
  const days: DailyActivityDay[] = [];
  const now = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const dateKey = getLocalDateKey(d);
    const minutes = store.dailyMinutesByDate[dateKey] ?? 0;
    days.push({
      dateKey,
      dayShort: WEEKDAY_SHORT[d.getDay()],
      fullLabel: `${WEEKDAY_SHORT[d.getDay()]}, ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`,
      minutes,
      goalMet: minutes >= store.dailyGoalMinutes,
      isToday: offset === 0,
    });
  }
  return days;
}

export function loadLearnerStore(): LearnerStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    const parsed = JSON.parse(raw) as Partial<LearnerStore>;
    const goal =
      typeof parsed.dailyGoalMinutes === 'number' && parsed.dailyGoalMinutes >= 5
        ? Math.min(120, Math.round(parsed.dailyGoalMinutes))
        : DEFAULT_STORE.dailyGoalMinutes;

    const rawTranspose = parsed.calibration?.transposeSemitones;
    const clampedTranspose =
      typeof rawTranspose === 'number' && Number.isFinite(rawTranspose)
        ? Math.max(-6, Math.min(6, Math.round(rawTranspose)))
        : 0;

    return {
      calibration: {
        ...DEFAULT_CALIBRATION,
        ...(parsed.calibration ?? {}),
        transposeSemitones: clampedTranspose,
      },
      progress: parsed.progress ?? {},
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      lastPracticeDate: parsed.lastPracticeDate ?? null,
      totalMinutesPracticed:
        typeof parsed.totalMinutesPracticed === 'number' ? parsed.totalMinutesPracticed : 0,
      dailyGoalMinutes: goal,
      dailyMinutesByDate:
        parsed.dailyMinutesByDate && typeof parsed.dailyMinutesByDate === 'object'
          ? parsed.dailyMinutesByDate
          : {},
      drillsCompleted:
        typeof parsed.drillsCompleted === 'number' ? parsed.drillsCompleted : 0,
    };
  } catch {
    return DEFAULT_STORE;
  }
}

export function saveLearnerStore(store: LearnerStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

function computeNextStreak(store: LearnerStore, today: string): number {
  if (store.lastPracticeDate === today) return Math.max(1, store.streakDays);
  if (store.lastPracticeDate) {
    const [py, pm, pd] = store.lastPracticeDate.split('-').map(Number);
    const [cy, cm, cd] = today.split('-').map(Number);
    const prevDate = new Date(py, (pm || 1) - 1, pd || 1);
    const currDate = new Date(cy, (cm || 1) - 1, cd || 1);
    const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays === 1 ? store.streakDays + 1 : 1;
  }
  return 1;
}

export function recordLessonResult(
  store: LearnerStore,
  lessonId: string,
  accuracy: number,
  trickyMeasures: number[],
  elapsedMinutes: number
): LearnerStore {
  const stars: 0 | 1 | 2 | 3 = accuracy >= 92 ? 3 : accuracy >= 78 ? 2 : 1;
  const existing = store.progress[lessonId];
  const today = getLocalDateKey();
  const addedMinutes = Math.max(0.5, Math.round(elapsedMinutes * 10) / 10);

  const updatedProgress: LessonProgress = {
    completed: true,
    bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, accuracy),
    stars: Math.max(existing?.stars ?? 0, stars) as 0 | 1 | 2 | 3,
    attempts: (existing?.attempts ?? 0) + 1,
    lastPracticedAt: new Date().toISOString(),
    trickyMeasures,
  };

  const isDrill = lessonId.startsWith('drill-');
  const todayTotal =
    Math.round(((store.dailyMinutesByDate[today] ?? 0) + addedMinutes) * 10) / 10;

  const next: LearnerStore = {
    ...store,
    progress: isDrill
      ? store.progress
      : {
          ...store.progress,
          [lessonId]: updatedProgress,
        },
    streakDays: computeNextStreak(store, today),
    lastPracticeDate: today,
    totalMinutesPracticed: Math.round((store.totalMinutesPracticed + addedMinutes) * 10) / 10,
    dailyMinutesByDate: {
      ...store.dailyMinutesByDate,
      [today]: todayTotal,
    },
    drillsCompleted: isDrill ? store.drillsCompleted + 1 : store.drillsCompleted,
  };

  saveLearnerStore(next);
  return next;
}

export function recordPracticeMinutes(
  store: LearnerStore,
  elapsedMinutes: number
): LearnerStore {
  if (elapsedMinutes < 0.15) return store;
  const today = getLocalDateKey();
  const addedMinutes = Math.round(elapsedMinutes * 10) / 10;
  const todayTotal =
    Math.round(((store.dailyMinutesByDate[today] ?? 0) + addedMinutes) * 10) / 10;

  const next: LearnerStore = {
    ...store,
    streakDays: computeNextStreak(store, today),
    lastPracticeDate: today,
    totalMinutesPracticed: Math.round((store.totalMinutesPracticed + addedMinutes) * 10) / 10,
    dailyMinutesByDate: {
      ...store.dailyMinutesByDate,
      [today]: todayTotal,
    },
  };

  saveLearnerStore(next);
  return next;
}

export function updateDailyGoalMinutes(
  store: LearnerStore,
  goalMinutes: number
): LearnerStore {
  const clamped = Math.max(5, Math.min(120, Math.round(goalMinutes)));
  const next: LearnerStore = {
    ...store,
    dailyGoalMinutes: clamped,
  };
  saveLearnerStore(next);
  return next;
}

export function updateTransposeSemitones(
  store: LearnerStore,
  semitones: number
): LearnerStore {
  const clamped = Math.max(-6, Math.min(6, Math.round(semitones)));
  const next: LearnerStore = {
    ...store,
    calibration: {
      ...store.calibration,
      transposeSemitones: clamped,
    },
  };
  saveLearnerStore(next);
  return next;
}

export function loadThemePreference(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveThemePreference(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}
