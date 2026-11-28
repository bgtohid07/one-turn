import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  GLOBAL_SCORE_CONSTRAINTS,
  buildGlobalScorePayload,
} from './game/globalScoreValidation';
import type { DifficultyMode, LeaderboardEntry } from './game/types';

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

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const GLOBAL_SCORES_PATH = 'global_scores';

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

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeGlobalLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (friendlyMessage: string) => void
): Unsubscribe {
  const scoresQuery = query(
    collection(db, GLOBAL_SCORES_PATH),
    where('score', '>', 0),
    orderBy('score', 'desc'),
    limit(GLOBAL_SCORE_CONSTRAINTS.maxQueryLimit)
  );

  return onSnapshot(
    scoresQuery,
    (snapshot) => {
      const entries: LeaderboardEntry[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const created = data.createdAt instanceof Timestamp
          ? data.createdAt.toDate().toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10);

        entries.push({
          id: docSnap.id,
          uid: typeof data.uid === 'string' ? data.uid : undefined,
          name: typeof data.name === 'string' ? data.name : 'PLAYER',
          score: typeof data.score === 'number' ? data.score : 0,
          energy: typeof data.energy === 'number' ? data.energy : 0,
          timeSurvived: typeof data.timeSurvived === 'number' ? data.timeSurvived : 0,
          difficulty: data.difficulty === 'sudden_death' ? 'sudden_death' : 'standard',
          date: created,
        });
      });

      entries.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.timeSurvived - a.timeSurvived;
      });
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, GLOBAL_SCORES_PATH);
      } catch (wrapped) {
        const rawMsg = error instanceof Error ? error.message : String(wrapped);
        if (rawMsg.includes('Quota exceeded')) {
          onError('Daily Firestore quota reached. Global scores will resume tomorrow.');
        } else {
          onError('Unable to sync global scores right now. Local scores remain available.');
        }
      }
    }
  );
}

export async function submitGlobalScore(input: {
  name: string;
  score: number;
  energy: number;
  timeSurvived: number;
  difficulty: DifficultyMode;
}): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sign in with Google to submit scores globally.');
  }

  const sanitized = buildGlobalScorePayload({
    uid: currentUser.uid,
    name: input.name,
    score: input.score,
    energy: input.energy,
    timeSurvived: input.timeSurvived,
    difficulty: input.difficulty,
  });

  if (!sanitized) {
    throw new Error('Score must be at least 1 to publish globally.');
  }

  const rand = Math.random().toString(36).slice(2, 8);
  const scoreId = `run_${Date.now()}_${rand}`;
  const docRef = doc(db, GLOBAL_SCORES_PATH, scoreId);

  try {
    await setDoc(docRef, {
      ...sanitized,
      createdAt: serverTimestamp(),
    });
    return scoreId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${GLOBAL_SCORES_PATH}/${scoreId}`);
  }
}
