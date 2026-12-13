import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getStorage, connectStorageEmulator, type FirebaseStorage } from 'firebase/storage';

export type BackendMode = 'firebase' | 'emulator' | 'sandbox';

export interface FirebaseBundle {
  mode: BackendMode;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  storage: FirebaseStorage | null;
}

let cachedBundle: FirebaseBundle | null = null;
let emulatorsConnected = false;

/**
 * Determines whether Firebase Cloud, Firebase Emulator Suite, or Local Sandbox mode should be active.
 */
export function detectBackendMode(): BackendMode {
  const useEmulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
  if (useEmulator) return 'emulator';

  const hasCloudConfig = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  );
  return hasCloudConfig ? 'firebase' : 'sandbox';
}

/**
 * Lazily initializes Firebase services and connects emulators when configured.
 * Returns null service handles in `sandbox` mode so the app runs cleanly without cloud credentials.
 */
export function getFirebaseBundle(): FirebaseBundle {
  if (cachedBundle) return cachedBundle;

  const mode = detectBackendMode();
  if (mode === 'sandbox') {
    cachedBundle = { mode, app: null, auth: null, db: null, storage: null };
    return cachedBundle;
  }

  const config =
    mode === 'emulator'
      ? {
          apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
          authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'demo-genealo.firebaseapp.com',
          projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-genealo',
          storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'demo-genealo.appspot.com',
          appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:123456:web:demo',
        }
      : {
          apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
          authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
          projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
          storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
          messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
          appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
        };

  const app = getApps().length > 0 ? getApps()[0] : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);

  if (mode === 'emulator' && !emulatorsConnected && typeof window !== 'undefined') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
    emulatorsConnected = true;
  }

  cachedBundle = { mode, app, auth, db, storage };
  return cachedBundle;
}
