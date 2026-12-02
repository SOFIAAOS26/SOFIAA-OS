import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
  authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID!,
};

// Singleton — evita re-inicializar en hot-reload de Next.js
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// ignoreUndefinedProperties: addDoc/updateDoc fallaban con campos opcionales undefined
// (p.ej. presupuestoSugerido en Objetivos, temporada en Creative Memory).
function initDb(): Firestore {
  try {
    return initializeFirestore(app, { ignoreUndefinedProperties: true });
  } catch {
    return getFirestore(app); // ya inicializado (hot-reload)
  }
}

export const db   = initDb();
export const auth = getAuth(app);
export default app;
