import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, initializeAuth, type Auth } from 'firebase/auth';
// @ts-expect-error -- exported only by the React Native build of firebase/auth
import { getReactNativePersistence } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

export const isFirebaseConfigured =
  firebaseConfig.apiKey !== '' && firebaseConfig.projectId !== '' && firebaseConfig.appId !== '';

function createApp(): FirebaseApp {
  const existingApps = getApps();
  return existingApps.length > 0 ? existingApps[0] : initializeApp(firebaseConfig);
}

function createAuth(instance: FirebaseApp): Auth {
  try {
    return initializeAuth(instance, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(instance);
  }
}

export const app = createApp();
export const auth = createAuth(app);
export const db: Firestore = getFirestore(app);
