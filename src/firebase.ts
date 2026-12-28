import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { FirestoreErrorInfo, OperationType } from './types';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'publicStats', 'campus'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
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

export function parseFriendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as FirestoreErrorInfo;
    if (parsed.error?.includes('Quota exceeded')) {
      return 'Daily database quota exceeded. Quota resets at midnight Pacific time.';
    }
    if (parsed.error?.includes('Missing or insufficient permissions')) {
      return 'You do not have permission to perform this action with your current account role.';
    }
    return parsed.error || 'A database error occurred.';
  } catch {
    if (raw.includes('Quota exceeded')) {
      return 'Daily database quota exceeded. Quota resets at midnight Pacific time.';
    }
    if (raw.includes('Missing or insufficient permissions')) {
      return 'Permission denied. Please check that you are signed in to the right portal.';
    }
    if (raw.includes('auth/operation-not-allowed')) {
      return 'Email/password sign-in is not yet enabled in the Firebase console. Please use Google Sign-In or enable Email/Password under Firebase Console → Authentication → Sign-in method.';
    }
    if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
      return 'Invalid email or password. Please double-check your credentials.';
    }
    if (raw.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (raw.includes('auth/weak-password')) {
      return 'Password should be at least 6 characters long.';
    }
    if (raw.includes('auth/user-not-found')) {
      return 'No account found with this email address.';
    }
    if (raw.includes('auth/popup-closed-by-user')) {
      return 'Sign-in window was closed before completing.';
    }
    if (raw.includes('auth/popup-blocked')) {
      return 'Sign-in popup was blocked by the browser. Please allow popups and try again.';
    }
    if (raw.includes('auth/too-many-requests')) {
      return 'Too many attempts. Please wait a moment and try again.';
    }
    return raw;
  }
}
