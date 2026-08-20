import 'server-only';

/** SDK Admin — le seul chemin d'accès au contenu.
 *
 *  En local, les variables FIREBASE_AUTH_EMULATOR_HOST et FIRESTORE_EMULATOR_HOST
 *  (voir .env.local) suffisent : le SDK détecte les émulateurs tout seul et
 *  n'exige aucune identification.
 *
 *  En production, fournir FIREBASE_SERVICE_ACCOUNT (le JSON du compte de service,
 *  sur une seule ligne) dans les variables d'environnement Vercel. */

import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let app: App | null = null;

function getApp(): App {
  if (app) return app;

  const existing = getApps()[0];
  if (existing) {
    app = existing;
    return app;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;

  app = raw
    ? initializeApp({ credential: cert(JSON.parse(raw)), projectId })
    : initializeApp({ projectId }); // émulateurs

  return app;
}

export function adminAuth(): Auth {
  return getAuth(getApp());
}

export function adminDb(): Firestore {
  return getFirestore(getApp());
}
