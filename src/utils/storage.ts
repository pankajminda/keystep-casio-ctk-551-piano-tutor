import {
  CalibrationProfile,
  GuidedPathState,
  LearnerStore,
  LessonDifficulty,
  LessonProgress,
  PlayMode,
  TrinityGradeId,
  TrinityMockResult,
  TrinityProgressState,
} from '../types/music';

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

export const DEFAULT_TRINITY_PROGRESS: TrinityProgressState = {
  chordDrillBest: {},
  sightReadingBest: {},
  auralBest: {},
  knowledgeBest: {},
  mockExamBest: {},
};

export const DEFAULT_GUIDED_PATH: GuidedPathState = {
  onboarded: false,
  startingPhase: 1,
  dailySlotsByDate: {},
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
  trinity: DEFAULT_TRINITY_PROGRESS,
  guidedPath: DEFAULT_GUIDED_PATH,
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
      trinity: {
        chordDrillBest: parsed.trinity?.chordDrillBest ?? {},
        sightReadingBest: parsed.trinity?.sightReadingBest ?? {},
        auralBest: parsed.trinity?.auralBest ?? {},
        knowledgeBest: parsed.trinity?.knowledgeBest ?? {},
        mockExamBest: parsed.trinity?.mockExamBest ?? {},
      },
      guidedPath: {
        onboarded: Boolean(parsed.guidedPath?.onboarded),
        startingPhase:
          parsed.guidedPath?.startingPhase &&
          parsed.guidedPath.startingPhase >= 1 &&
          parsed.guidedPath.startingPhase <= 5
            ? parsed.guidedPath.startingPhase
            : 1,
        dailySlotsByDate:
          parsed.guidedPath?.dailySlotsByDate &&
          typeof parsed.guidedPath.dailySlotsByDate === 'object'
            ? parsed.guidedPath.dailySlotsByDate
            : {},
      },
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
  void mirrorStoreToIndexedDB(store);
}

const IDB_NAME = 'keystep_ctk551_idb_v1';
const IDB_STORE = 'learner_backup';
const IDB_RECORD_KEY = 'primary_store';

function openBackupIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mirrorStoreToIndexedDB(store: LearnerStore): Promise<void> {
  const db = await openBackupIDB();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(store, IDB_RECORD_KEY);
  } catch {
    // ignore IDB write errors
  }
}

/** Merges two LearnerStore snapshots non-destructively so higher stars/accuracy/minutes always win. */
export function mergeLearnerStores(base: LearnerStore, incoming: Partial<LearnerStore>): LearnerStore {
  const mergedProgress: Record<string, LessonProgress> = { ...base.progress };
  if (incoming.progress && typeof incoming.progress === 'object') {
    for (const [lessonId, inc] of Object.entries(incoming.progress)) {
      if (!inc) continue;
      const cur = mergedProgress[lessonId];
      if (!cur) {
        mergedProgress[lessonId] = inc;
      } else {
        const mergedTierStars: Partial<Record<LessonDifficulty, 0 | 1 | 2 | 3>> = {
          ...(cur.tierStars ?? {}),
        };
        if (inc.tierStars) {
          (['Easy', 'Medium', 'Hard'] as LessonDifficulty[]).forEach((t) => {
            const best = Math.max(mergedTierStars[t] ?? 0, inc.tierStars?.[t] ?? 0) as 0 | 1 | 2 | 3;
            if (best > 0) mergedTierStars[t] = best;
          });
        }
        const mergedTierAcc: Partial<Record<LessonDifficulty, number>> = {
          ...(cur.tierAccuracy ?? {}),
        };
        if (inc.tierAccuracy) {
          (['Easy', 'Medium', 'Hard'] as LessonDifficulty[]).forEach((t) => {
            const best = Math.max(mergedTierAcc[t] ?? 0, inc.tierAccuracy?.[t] ?? 0);
            if (best > 0) mergedTierAcc[t] = best;
          });
        }
        mergedProgress[lessonId] = {
          completed: Boolean(cur.completed || inc.completed),
          bestAccuracy: Math.max(cur.bestAccuracy ?? 0, inc.bestAccuracy ?? 0),
          stars: Math.max(cur.stars ?? 0, inc.stars ?? 0) as 0 | 1 | 2 | 3,
          attempts: Math.max(cur.attempts ?? 0, inc.attempts ?? 0),
          lastPracticedAt:
            (inc.lastPracticedAt ?? '') > (cur.lastPracticedAt ?? '')
              ? inc.lastPracticedAt
              : cur.lastPracticedAt,
          trickyMeasures: inc.trickyMeasures ?? cur.trickyMeasures ?? [],
          tierStars: mergedTierStars,
          tierAccuracy: mergedTierAcc,
          timedBestAccuracy: Math.max(cur.timedBestAccuracy ?? 0, inc.timedBestAccuracy ?? 0),
          checkpointPassed: Boolean(cur.checkpointPassed || inc.checkpointPassed),
        };
      }
    }
  }

  const mergedDaily: Record<string, number> = { ...base.dailyMinutesByDate };
  if (incoming.dailyMinutesByDate && typeof incoming.dailyMinutesByDate === 'object') {
    for (const [dateKey, mins] of Object.entries(incoming.dailyMinutesByDate)) {
      if (typeof mins === 'number' && Number.isFinite(mins)) {
        mergedDaily[dateKey] = Math.max(mergedDaily[dateKey] ?? 0, mins);
      }
    }
  }

  const baseTrin = base.trinity ?? DEFAULT_TRINITY_PROGRESS;
  const incTrin = incoming.trinity ?? DEFAULT_TRINITY_PROGRESS;
  const mergeMaxNum = (
    a: Partial<Record<TrinityGradeId, number>>,
    b: Partial<Record<TrinityGradeId, number>>
  ): Partial<Record<TrinityGradeId, number>> => {
    const out: Partial<Record<TrinityGradeId, number>> = { ...a };
    (Object.keys(b) as TrinityGradeId[]).forEach((g) => {
      const val = b[g];
      if (typeof val === 'number') {
        out[g] = Math.max(out[g] ?? 0, val);
      }
    });
    return out;
  };
  const mergedMocks: Partial<Record<TrinityGradeId, TrinityMockResult>> = {
    ...baseTrin.mockExamBest,
  };
  (Object.keys(incTrin.mockExamBest) as TrinityGradeId[]).forEach((g) => {
    const incM = incTrin.mockExamBest[g];
    const curM = mergedMocks[g];
    if (incM && (!curM || incM.totalScore >= curM.totalScore)) {
      mergedMocks[g] = incM;
    }
  });

  const baseGp = base.guidedPath ?? DEFAULT_GUIDED_PATH;
  const incGp = incoming.guidedPath ?? DEFAULT_GUIDED_PATH;
  const mergedDailySlots: Record<string, string[]> = { ...baseGp.dailySlotsByDate };
  for (const [dateKey, slots] of Object.entries(incGp.dailySlotsByDate ?? {})) {
    if (Array.isArray(slots)) {
      mergedDailySlots[dateKey] = Array.from(
        new Set([...(mergedDailySlots[dateKey] ?? []), ...slots])
      );
    }
  }

  return {
    calibration: incoming.calibration?.verifiedMiddleC
      ? { ...DEFAULT_CALIBRATION, ...incoming.calibration }
      : base.calibration,
    progress: mergedProgress,
    streakDays: Math.max(base.streakDays, incoming.streakDays ?? 0),
    lastPracticeDate:
      (incoming.lastPracticeDate ?? '') > (base.lastPracticeDate ?? '')
        ? (incoming.lastPracticeDate ?? null)
        : base.lastPracticeDate,
    totalMinutesPracticed: Math.max(
      base.totalMinutesPracticed,
      incoming.totalMinutesPracticed ?? 0
    ),
    dailyGoalMinutes: incoming.dailyGoalMinutes ?? base.dailyGoalMinutes,
    dailyMinutesByDate: mergedDaily,
    drillsCompleted: Math.max(base.drillsCompleted, incoming.drillsCompleted ?? 0),
    trinity: {
      chordDrillBest: mergeMaxNum(baseTrin.chordDrillBest, incTrin.chordDrillBest),
      sightReadingBest: mergeMaxNum(baseTrin.sightReadingBest, incTrin.sightReadingBest),
      auralBest: mergeMaxNum(baseTrin.auralBest, incTrin.auralBest),
      knowledgeBest: mergeMaxNum(baseTrin.knowledgeBest, incTrin.knowledgeBest),
      mockExamBest: mergedMocks,
    },
    guidedPath: {
      onboarded: Boolean(baseGp.onboarded || incGp.onboarded),
      startingPhase: incGp.onboarded ? incGp.startingPhase : baseGp.startingPhase,
      dailySlotsByDate: mergedDailySlots,
    },
  };
}

/** Recovers progress from IndexedDB if localStorage was ever cleared, and syncs both stores. */
export async function syncStoreWithIndexedDB(current: LearnerStore): Promise<LearnerStore> {
  const db = await openBackupIDB();
  if (!db) return current;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const idbStore = req.result as Partial<LearnerStore> | undefined;
        if (!idbStore) {
          void mirrorStoreToIndexedDB(current);
          resolve(current);
          return;
        }
        const merged = mergeLearnerStores(current, idbStore);
        saveLearnerStore(merged);
        resolve(merged);
      };
      req.onerror = () => resolve(current);
    } catch {
      resolve(current);
    }
  });
}

/** Requests browser storage persistence so Android/iOS do not auto-evict PWA progress. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted?.();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // ignore unsupported browsers
  }
  return false;
}

export function exportLearnerBackupJson(store: LearnerStore): string {
  return JSON.stringify(
    {
      app: 'KeyStep-CTK551',
      version: 1,
      exportedAt: new Date().toISOString(),
      store,
    },
    null,
    2
  );
}

export function importLearnerBackupJson(
  current: LearnerStore,
  rawJson: string
): LearnerStore | null {
  try {
    const parsed = JSON.parse(rawJson) as { store?: Partial<LearnerStore> } & Partial<LearnerStore>;
    const candidate = parsed.store && typeof parsed.store === 'object' ? parsed.store : parsed;
    if (!candidate || typeof candidate !== 'object') return null;
    const merged = mergeLearnerStores(current, candidate);
    saveLearnerStore(merged);
    return merged;
  } catch {
    return null;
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
  elapsedMinutes: number,
  difficultyTier?: LessonDifficulty,
  playMode?: PlayMode
): LearnerStore {
  const stars: 0 | 1 | 2 | 3 = accuracy >= 92 ? 3 : accuracy >= 78 ? 2 : 1;
  const existing = store.progress[lessonId];
  const today = getLocalDateKey();
  const addedMinutes = Math.max(0.5, Math.round(elapsedMinutes * 10) / 10);

  const prevTierStars = existing?.tierStars ?? {};
  const prevTierAcc = existing?.tierAccuracy ?? {};
  const isTimedPlay = playMode === 'practice';
  const nextTimedBest = isTimedPlay
    ? Math.max(existing?.timedBestAccuracy ?? 0, accuracy)
    : (existing?.timedBestAccuracy ?? 0);
  const nextCheckpointPassed = Boolean(existing?.checkpointPassed || (isTimedPlay && accuracy >= 90));

  const updatedProgress: LessonProgress = {
    completed: true,
    bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, accuracy),
    stars: Math.max(existing?.stars ?? 0, stars) as 0 | 1 | 2 | 3,
    attempts: (existing?.attempts ?? 0) + 1,
    lastPracticedAt: new Date().toISOString(),
    trickyMeasures,
    tierStars: difficultyTier
      ? {
          ...prevTierStars,
          [difficultyTier]: Math.max(prevTierStars[difficultyTier] ?? 0, stars) as 0 | 1 | 2 | 3,
        }
      : prevTierStars,
    tierAccuracy: difficultyTier
      ? {
          ...prevTierAcc,
          [difficultyTier]: Math.max(prevTierAcc[difficultyTier] ?? 0, accuracy),
        }
      : prevTierAcc,
    ...(nextTimedBest > 0 ? { timedBestAccuracy: nextTimedBest } : {}),
    ...(nextCheckpointPassed ? { checkpointPassed: true } : {}),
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

export function recordTrinityTestScore(
  store: LearnerStore,
  grade: TrinityGradeId,
  category: 'chordDrillBest' | 'sightReadingBest' | 'auralBest' | 'knowledgeBest',
  score: number
): LearnerStore {
  const prevTrin = store.trinity ?? DEFAULT_TRINITY_PROGRESS;
  const prevBest = prevTrin[category][grade] ?? 0;
  const next: LearnerStore = {
    ...store,
    trinity: {
      ...prevTrin,
      [category]: {
        ...prevTrin[category],
        [grade]: Math.max(prevBest, score),
      },
    },
  };
  saveLearnerStore(next);
  return next;
}

export function recordTrinityMockResult(
  store: LearnerStore,
  result: TrinityMockResult
): LearnerStore {
  const prevTrin = store.trinity ?? DEFAULT_TRINITY_PROGRESS;
  const prevBest = prevTrin.mockExamBest[result.grade];
  const next: LearnerStore = {
    ...store,
    trinity: {
      ...prevTrin,
      mockExamBest: {
        ...prevTrin.mockExamBest,
        [result.grade]:
          !prevBest || result.totalScore >= prevBest.totalScore ? result : prevBest,
      },
    },
  };
  saveLearnerStore(next);
  return next;
}

export function setGuidedPathStartPhase(
  store: LearnerStore,
  startingPhase: 1 | 2 | 3 | 4 | 5
): LearnerStore {
  const prev = store.guidedPath ?? DEFAULT_GUIDED_PATH;
  const next: LearnerStore = {
    ...store,
    guidedPath: {
      ...prev,
      onboarded: true,
      startingPhase,
    },
  };
  saveLearnerStore(next);
  return next;
}

export function markGuidedDailySlotDone(
  store: LearnerStore,
  slotKey: 'warmup' | 'main' | 'finale'
): LearnerStore {
  const today = getLocalDateKey();
  const prev = store.guidedPath ?? DEFAULT_GUIDED_PATH;
  const existing = prev.dailySlotsByDate[today] ?? [];
  if (existing.includes(slotKey)) return store;
  const next: LearnerStore = {
    ...store,
    guidedPath: {
      ...prev,
      onboarded: true,
      dailySlotsByDate: {
        ...prev.dailySlotsByDate,
        [today]: [...existing, slotKey],
      },
    },
  };
  saveLearnerStore(next);
  return next;
}

export function saveThemePreference(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}
