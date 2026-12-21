import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDkehI5Ro-rhBbEfQT84Urs7f7umA5snhs',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'luis-portfolio-fcfe2.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'luis-portfolio-fcfe2',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '615240159252',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:615240159252:web:d8f1cd2f43c08f7e2f5701',
};

export const firebaseReady = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId,
);

// Config pública do app Web (não é segredo: identifica o projeto, quem
// protege os dados são as regras do Firestore). As variáveis VITE_FIREBASE_*
// da Vercel têm prioridade; o fallback garante o Admin mesmo sem env.
export const app = firebaseReady ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
