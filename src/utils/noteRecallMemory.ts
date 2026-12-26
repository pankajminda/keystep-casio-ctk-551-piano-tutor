export interface RecallMemoryEntry {
  hits: number;
  misses: number;
  slowHits: number;
  streak: number;
  avgMs: number;
  lastSeenAt: number;
  nextDueAt: number;
}

export type RecallMemoryMap = Record<string, RecallMemoryEntry>;

export interface RecallForecastItem {
  key: string;
  label: string;
  sublabel?: string;
  reason: string;
  priority: 'high' | 'medium' | 'normal';
  midi?: number;
}

const STORAGE_KEY = 'keystep_note_recall_v1';

/** Answers slower than 2.5s count as hesitant even when accurate */
export const HESITATION_MS = 2500;

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function makeNoteRecallKey(clef: 'treble' | 'bass', midi: number): string {
  return `${clef}-${midi}`;
}

export function makeKeySigRecallKey(keyId: string, promptKind: 'major' | 'minor'): string {
  return `keysig-${promptKind}-${keyId}`;
}

export function loadRecallMemory(): RecallMemoryMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as RecallMemoryMap;
  } catch {
    return {};
  }
}

export function saveRecallMemory(map: RecallMemoryMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Updates spaced-recall memory for a single note or key signature and persists it.
 * - Misses reschedule immediately (2 min) and reset streak.
 * - Hesitant correct answers (>2.5s) reschedule in 12 hours and keep streak modest.
 * - Fast clean hits expand interval: 1d -> 3d -> 7d -> 14d.
 */
export function recordRecallAttempt(
  currentMap: RecallMemoryMap,
  key: string,
  isCorrect: boolean,
  elapsedMs: number,
  now = Date.now()
): RecallMemoryMap {
  const prev = currentMap[key] ?? {
    hits: 0,
    misses: 0,
    slowHits: 0,
    streak: 0,
    avgMs: 0,
    lastSeenAt: 0,
    nextDueAt: 0,
  };

  const clampedMs = Math.max(150, Math.min(elapsedMs, 15000));
  const totalSeen = prev.hits + prev.misses;
  const nextAvgMs =
    totalSeen === 0
      ? clampedMs
      : Math.round(prev.avgMs * 0.72 + clampedMs * 0.28);

  let updated: RecallMemoryEntry;
  if (!isCorrect) {
    updated = {
      hits: prev.hits,
      misses: prev.misses + 1,
      slowHits: prev.slowHits,
      streak: 0,
      avgMs: nextAvgMs,
      lastSeenAt: now,
      nextDueAt: now + 2 * MINUTE_MS,
    };
  } else {
    const isSlow = clampedMs >= HESITATION_MS;
    const nextStreak = isSlow ? Math.min(prev.streak + 1, 1) : prev.streak + 1;
    let intervalMs: number;
    if (isSlow) {
      intervalMs = 12 * HOUR_MS;
    } else if (nextStreak <= 1) {
      intervalMs = 1 * DAY_MS;
    } else if (nextStreak === 2) {
      intervalMs = 3 * DAY_MS;
    } else if (nextStreak === 3) {
      intervalMs = 7 * DAY_MS;
    } else {
      intervalMs = 14 * DAY_MS;
    }

    updated = {
      hits: prev.hits + 1,
      misses: prev.misses,
      slowHits: prev.slowHits + (isSlow ? 1 : 0),
      streak: nextStreak,
      avgMs: nextAvgMs,
      lastSeenAt: now,
      nextDueAt: now + intervalMs,
    };
  }

  const nextMap: RecallMemoryMap = {
    ...currentMap,
    [key]: updated,
  };
  saveRecallMemory(nextMap);
  return nextMap;
}

/**
 * Computes selection weight for weighted spaced-recall flashcards.
 * Weak, missed, hesitant, and due items appear far more often than mastered items.
 */
export function getRecallWeight(entry: RecallMemoryEntry | undefined, now = Date.now()): number {
  if (!entry) {
    // Unseen item gets healthy discovery weight
    return 3.2;
  }

  let weight = 1.0;

  // Due or overdue items get top priority
  if (entry.nextDueAt <= now) {
    weight += 4.5;
  }

  // Zero streak (recently missed) rises sharply
  if (entry.streak === 0 && entry.misses > 0) {
    weight += 4.0;
  }

  // Miss ratio penalty
  const total = entry.hits + entry.misses;
  if (total > 0) {
    const missRate = entry.misses / total;
    weight += missRate * 5.0;
  }

  // Slow average response time increases recall frequency
  if (entry.avgMs >= HESITATION_MS) {
    weight += 2.4;
  } else if (entry.avgMs >= 1800) {
    weight += 1.0;
  }

  // Well-mastered and not yet due: keep low but non-zero so review stays natural
  if (entry.streak >= 3 && entry.nextDueAt > now && entry.avgMs < 1800) {
    weight = Math.max(0.45, weight * 0.45);
  }

  return weight;
}

/**
 * Weighted random picker that prioritizes missed, hesitant, and due items
 * while avoiding immediate back-to-back duplicates whenever possible.
 */
export function pickWeightedItem<T>(
  pool: T[],
  getKey: (item: T) => string,
  recallMap: RecallMemoryMap,
  prevKey?: string,
  now = Date.now()
): T {
  if (pool.length <= 1) return pool[0];
  const candidates = prevKey ? pool.filter((item) => getKey(item) !== prevKey) : pool;
  const list = candidates.length > 0 ? candidates : pool;

  const weights = list.map((item) => getRecallWeight(recallMap[getKey(item)], now));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (totalWeight <= 0) {
    return list[Math.floor(Math.random() * list.length)];
  }

  let threshold = Math.random() * totalWeight;
  for (let i = 0; i < list.length; i++) {
    threshold -= weights[i];
    if (threshold <= 0) return list[i];
  }
  return list[list.length - 1];
}

export function countDueItems<T>(
  pool: T[],
  getKey: (item: T) => string,
  recallMap: RecallMemoryMap,
  now = Date.now()
): number {
  let due = 0;
  for (const item of pool) {
    const entry = recallMap[getKey(item)];
    if (entry && (entry.nextDueAt <= now || (entry.streak === 0 && entry.misses > 0))) {
      due++;
    }
  }
  return due;
}

/**
 * Builds a concise, human-readable Recall Forecast of the top notes or keys
 * that will return first in the next session.
 */
export function buildRecallForecast<T>(
  pool: T[],
  getKey: (item: T) => string,
  describe: (item: T) => { label: string; sublabel?: string; midi?: number },
  sessionMissedKeys: Set<string>,
  sessionSlowMsByKey: Record<string, number>,
  recallMap: RecallMemoryMap,
  maxItems = 4,
  now = Date.now()
): RecallForecastItem[] {
  const scored: { score: number; item: RecallForecastItem }[] = [];

  for (const raw of pool) {
    const key = getKey(raw);
    const entry = recallMap[key];
    const missedNow = sessionMissedKeys.has(key);
    const slowNowMs = sessionSlowMsByKey[key];
    const isDue = entry ? entry.nextDueAt <= now : false;
    const isHistoricallyWeak = entry ? entry.misses > 0 && entry.streak <= 1 : false;

    if (!missedNow && !slowNowMs && !isDue && !isHistoricallyWeak) continue;

    const meta = describe(raw);
    let score = 0;
    let reason = 'Due for refresh';
    let priority: RecallForecastItem['priority'] = 'normal';

    if (missedNow) {
      score += 100;
      reason = 'Missed this session';
      priority = 'high';
    } else if (slowNowMs) {
      score += 65 + Math.min(20, slowNowMs / 250);
      reason = `Slow recall (${(slowNowMs / 1000).toFixed(1)}s)`;
      priority = 'medium';
    } else if (entry && entry.streak === 0 && entry.misses > 0) {
      score += 55;
      reason = 'Needs reinforcement';
      priority = 'high';
    } else if (entry && entry.avgMs >= HESITATION_MS) {
      score += 40;
      reason = `Avg ${(entry.avgMs / 1000).toFixed(1)}s`;
      priority = 'medium';
    } else if (isDue) {
      score += 25;
      reason = 'Due next session';
      priority = 'normal';
    }

    scored.push({
      score,
      item: {
        key,
        label: meta.label,
        sublabel: meta.sublabel,
        reason,
        priority,
        midi: meta.midi,
      },
    });
  }

  scored.sort((a, b) => b.score - a.score);

  // Deduplicate by key
  const seen = new Set<string>();
  const result: RecallForecastItem[] = [];
  for (const entry of scored) {
    if (seen.has(entry.item.key)) continue;
    seen.add(entry.item.key);
    result.push(entry.item);
    if (result.length >= maxItems) break;
  }
  return result;
}
