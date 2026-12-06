import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore } from 'firebase/firestore'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
}

const app = Object.values(config).every(Boolean) ? initializeApp(config) : null
const useEmulators = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_USE_EMULATORS === 'true'
export const firestoreOrigin = useEmulators ? 'http://127.0.0.1:8189' : 'https://firestore.googleapis.com'

// The browser SDK restores the signed-in user from local persistence on reload.
export const auth = app ? getAuth(app) : null
// Use responses that close after delivering data when a network buffers streaming responses.
export const firestore = app ? initializeFirestore(app, { experimentalForceLongPolling: true }) : null

if (auth && firestore && useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099')
  connectFirestoreEmulator(firestore, '127.0.0.1', 8189)
}
