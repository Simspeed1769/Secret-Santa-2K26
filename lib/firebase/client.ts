'use client';

/** SDK Firebase côté navigateur — **Auth uniquement**.
 *
 *  Le client n'a délibérément aucun accès à Firestore : tout le contenu et toute la
 *  progression transitent par les routes API, qui seules connaissent la date. C'est
 *  la meilleure garantie contre une fuite de contenu — il n'y a pas de chemin de code
 *  capable de lire `days/` depuis le navigateur, même en cas d'erreur de règles. */

import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, getAuth, setPersistence, type Auth } from 'firebase/auth';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

const USE_EMULATORS = process.env.NEXT_PUBLIC_USE_EMULATORS === '1';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (auth) return auth;

  app = getApps()[0] ?? initializeApp(config);
  auth = getAuth(app);

  if (USE_EMULATORS) {
    // L'hôte est celui de la page, pas `127.0.0.1`.
    //
    // Codé en dur, il désignait la machine **qui exécute le navigateur** : depuis
    // un téléphone sur le même réseau, cela pointait le téléphone lui-même, et la
    // connexion échouait sans rien dire. En reprenant `location.hostname`, la
    // page servie depuis 192.168.x.y cherche son émulateur au même endroit.
    //
    // Firestore n'a pas ce problème : il n'est joint que par le SDK Admin, côté
    // serveur, pour qui 127.0.0.1 est bien la bonne adresse.
    const hote = typeof window === 'undefined' ? '127.0.0.1' : window.location.hostname;
    connectAuthEmulator(auth, `http://${hote}:9099`, { disableWarnings: true });
  }

  // La session survit à la fermeture de l'onglet : on ouvre une case par jour
  // pendant 24 jours, se reconnecter chaque matin serait absurde.
  void setPersistence(auth, browserLocalPersistence);

  return auth;
}

/** Jeton d'identité à joindre à chaque appel API. */
export async function getIdToken(forceRefresh = false): Promise<string | null> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return null;
  return user.getIdToken(forceRefresh);
}

/** Enveloppe de `fetch` qui porte le jeton. Toutes les requêtes API passent par ici. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(path, { ...init, headers, cache: 'no-store' });
}
