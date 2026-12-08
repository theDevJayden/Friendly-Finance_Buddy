import { isFirebaseConfigured } from './firebase';

const AUTH_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'That email is already registered. Try logging in instead.',
  'auth/invalid-email': 'That email address looks invalid.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/weak-password': 'Your password is too weak. Use at least 8 characters with letters and numbers.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/missing-password': 'Please enter a password.',
  'auth/invalid-api-key': 'Firebase is not set up yet. Add your project keys to .env and restart the app.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    'Firebase is not set up yet. Add your project keys to .env and restart the app.',
};

const FIRESTORE_MESSAGES: Record<string, string> = {
  'permission-denied': 'You do not have permission to access this data.',
  unavailable: 'Cannot reach the server. Check your connection and try again.',
  'failed-precondition': 'Firestore is not ready yet. Please try again.',
  'resource-exhausted': 'Too many requests right now. Please try again shortly.',
  'auth/invalid-api-key': 'Firebase is not set up yet. Add your project keys to .env and restart the app.',
};

function errorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return null;
}

function messageFor(error: unknown, table: Record<string, string>, fallback: string): string {
  const code = errorCode(error);
  if (code !== null && table[code]) return table[code];
  if (!isFirebaseConfigured) {
    return 'Firebase is not set up yet. Add your project keys to .env and restart the app.';
  }
  return fallback;
}

export function getAuthErrorMessage(error: unknown): string {
  return messageFor(error, AUTH_MESSAGES, 'Could not complete that request. Please try again.');
}

export function getFirestoreErrorMessage(error: unknown): string {
  return messageFor(error, FIRESTORE_MESSAGES, 'Could not load your data. Please try again.');
}
