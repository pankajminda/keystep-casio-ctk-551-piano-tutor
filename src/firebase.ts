import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { LearnerStore } from './types/music';
import { DEFAULT_CALIBRATION, DEFAULT_GUIDED_PATH, DEFAULT_TRINITY_PROGRESS } from './utils/storage';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutCloudSync(): Promise<void> {
  await signOut(auth);
}

/** Trim older map keys safely so Firestore payloads always stay well inside blueprint & rule limits. */
function trimRecordByNewestKey<T>(obj: Record<string, T>, maxKeys: number): Record<string, T> {
  const entries = Object.entries(obj);
  if (entries.length <= maxKeys) return obj;
  entries.sort((a, b) => (a[0] < b[0] ? 1 : -1));
  return Object.fromEntries(entries.slice(0, maxKeys));
}

function sanitizeStoreForCloud(store: LearnerStore, user: User) {
  const displayName = (user.displayName || user.email?.split('@')[0] || 'KeyStep Learner').slice(
    0,
    100
  );
  const dailyGoal = Math.max(5, Math.min(120, Math.round(store.dailyGoalMinutes || 15)));
  const streakDays = Math.max(0, Math.min(10000, Math.round(store.streakDays || 0)));
  const totalMinutes = Math.max(
    0,
    Math.min(1000000, Math.round((store.totalMinutesPracticed || 0) * 10) / 10)
  );
  const drillsCompleted = Math.max(0, Math.min(1000000, Math.round(store.drillsCompleted || 0)));

  const cal = store.calibration ?? DEFAULT_CALIBRATION;
  const cleanCalibration = {
    noiseFloorRms: Number(cal.noiseFloorRms ?? DEFAULT_CALIBRATION.noiseFloorRms),
    sensitivityThreshold: Number(
      cal.sensitivityThreshold ?? DEFAULT_CALIBRATION.sensitivityThreshold
    ),
    verifiedMiddleC: Boolean(cal.verifiedMiddleC),
    calibratedAt: cal.calibratedAt ? String(cal.calibratedAt).slice(0, 40) : '',
    toleranceCents: Math.max(15, Math.min(80, Number(cal.toleranceCents ?? 38))),
    transposeSemitones: Math.max(-6, Math.min(6, Math.round(cal.transposeSemitones ?? 0))),
  };

  const progressEntries = Object.entries(store.progress ?? {}).slice(0, 295);
  const cleanProgress: Record<string, unknown> = {};
  for (const [k, v] of progressEntries) {
    if (!v) continue;
    cleanProgress[k.slice(0, 80)] = {
      completed: Boolean(v.completed),
      bestAccuracy: Math.max(0, Math.min(100, Math.round(v.bestAccuracy ?? 0))),
      stars: Math.max(0, Math.min(3, Math.round(v.stars ?? 0))),
      attempts: Math.max(0, Math.round(v.attempts ?? 0)),
      lastPracticedAt: String(v.lastPracticedAt ?? '').slice(0, 40),
      trickyMeasures: Array.isArray(v.trickyMeasures) ? v.trickyMeasures.slice(0, 20) : [],
      ...(v.tierStars ? { tierStars: v.tierStars } : {}),
      ...(v.tierAccuracy ? { tierAccuracy: v.tierAccuracy } : {}),
      ...(typeof v.timedBestAccuracy === 'number' && v.timedBestAccuracy > 0
        ? { timedBestAccuracy: Math.max(0, Math.min(100, Math.round(v.timedBestAccuracy))) }
        : {}),
      ...(v.checkpointPassed ? { checkpointPassed: true } : {}),
    };
  }

  const cleanDailyMinutes = trimRecordByNewestKey(store.dailyMinutesByDate ?? {}, 365);

  const trin = store.trinity ?? DEFAULT_TRINITY_PROGRESS;
  const cleanTrinity = {
    chordDrillBest: trin.chordDrillBest ?? {},
    sightReadingBest: trin.sightReadingBest ?? {},
    auralBest: trin.auralBest ?? {},
    knowledgeBest: trin.knowledgeBest ?? {},
    mockExamBest: trin.mockExamBest ?? {},
  };

  const gp = store.guidedPath ?? DEFAULT_GUIDED_PATH;
  const cleanGuidedPath = {
    onboarded: Boolean(gp.onboarded),
    startingPhase: Math.max(1, Math.min(5, Math.round(gp.startingPhase ?? 1))),
    dailySlotsByDate: trimRecordByNewestKey(gp.dailySlotsByDate ?? {}, 90),
  };

  return {
    ownerId: user.uid,
    displayName,
    streakDays,
    lastPracticeDate: String(store.lastPracticeDate ?? '').slice(0, 20),
    totalMinutesPracticed: totalMinutes,
    dailyGoalMinutes: dailyGoal,
    drillsCompleted,
    calibration: cleanCalibration,
    progress: cleanProgress,
    dailyMinutesByDate: cleanDailyMinutes,
    trinity: cleanTrinity,
    guidedPath: cleanGuidedPath,
    schemaVersion: 1,
  };
}

export function extractStoreFromCloudDoc(data: Record<string, unknown>): Partial<LearnerStore> {
  const cal = data.calibration as Record<string, unknown> | undefined;
  return {
    calibration: cal
      ? {
          noiseFloorRms: Number(cal.noiseFloorRms ?? DEFAULT_CALIBRATION.noiseFloorRms),
          sensitivityThreshold: Number(
            cal.sensitivityThreshold ?? DEFAULT_CALIBRATION.sensitivityThreshold
          ),
          verifiedMiddleC: Boolean(cal.verifiedMiddleC),
          calibratedAt:
            typeof cal.calibratedAt === 'string' && cal.calibratedAt.length > 0
              ? cal.calibratedAt
              : null,
          toleranceCents: Number(cal.toleranceCents ?? DEFAULT_CALIBRATION.toleranceCents),
          transposeSemitones: Number(cal.transposeSemitones ?? 0),
        }
      : undefined,
    progress: (data.progress as LearnerStore['progress']) ?? {},
    streakDays: typeof data.streakDays === 'number' ? data.streakDays : 0,
    lastPracticeDate:
      typeof data.lastPracticeDate === 'string' && data.lastPracticeDate.length > 0
        ? data.lastPracticeDate
        : null,
    totalMinutesPracticed:
      typeof data.totalMinutesPracticed === 'number' ? data.totalMinutesPracticed : 0,
    dailyGoalMinutes: typeof data.dailyGoalMinutes === 'number' ? data.dailyGoalMinutes : 15,
    dailyMinutesByDate: (data.dailyMinutesByDate as Record<string, number>) ?? {},
    drillsCompleted: typeof data.drillsCompleted === 'number' ? data.drillsCompleted : 0,
    trinity: data.trinity as LearnerStore['trinity'],
    guidedPath: data.guidedPath as LearnerStore['guidedPath'],
  };
}

export async function fetchCloudLearnerStore(uid: string): Promise<Partial<LearnerStore> | null> {
  const path = `learnerSync/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'learnerSync', uid));
    if (!snap.exists()) return null;
    return extractStoreFromCloudDoc(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function pushCloudLearnerStore(
  user: User,
  store: LearnerStore,
  docExistsHint?: boolean
): Promise<void> {
  const path = `learnerSync/${user.uid}`;
  const docRef = doc(db, 'learnerSync', user.uid);
  const payload = sanitizeStoreForCloud(store, user);

  try {
    let exists = docExistsHint;
    if (exists === undefined) {
      const snap = await getDoc(docRef);
      exists = snap.exists();
    }

    if (exists) {
      const { ownerId: _ignoredOwner, ...updatable } = payload;
      void _ignoredOwner;
      await updateDoc(docRef, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      docExistsHint ? OperationType.UPDATE : OperationType.WRITE,
      path
    );
  }
}

export function subscribeCloudLearnerStore(
  uid: string,
  onRemoteUpdate: (remote: Partial<LearnerStore>) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `learnerSync/${uid}`;
  const docRef = doc(db, 'learnerSync', uid);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) return;
      if (snap.metadata.hasPendingWrites) return;
      onRemoteUpdate(extractStoreFromCloudDoc(snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
