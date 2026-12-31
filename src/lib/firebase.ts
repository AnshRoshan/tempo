import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Emulator mode is available only to the local Vite development server, never production.
const emulator = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === 'true' &&
  ['localhost','127.0.0.1'].includes(window.location.hostname);
const app = initializeApp(emulator ? {apiKey:'demo-not-a-real-key', projectId:'demo-tempo', authDomain:'localhost'} : firebaseConfig);
export const db = emulator ? getFirestore(app) : getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
if (emulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:28999', {disableWarnings:true});
  connectFirestoreEmulator(db, '127.0.0.1', 28080);
}
export const googleProvider = new GoogleAuthProvider();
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
  const code = (error as { code?: string })?.code || 'unknown';
  console.error('Firestore operation failed:', operationType, code);
  throw new Error('Firestore operation failed: ' + code);
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on test/connection is expected when rules deny unknown paths; connection is reachable.
    return true;
  }
}
