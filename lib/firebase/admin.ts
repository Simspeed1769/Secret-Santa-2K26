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

  // En production, l'absence de clé est une erreur de configuration, pas un cas
  // de repli. Sans ce garde-fou, le SDK tenterait les identifiants applicatifs
  // par défaut et échouerait au premier appel avec un message obscur, une fois
  // le site en ligne. Mieux vaut échouer tout de suite, et le dire.
  if (!raw && process.env.NODE_ENV === 'production') {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT est absente. Renseignez le JSON du compte de service ' +
        'dans les variables d\'environnement du serveur (Vercel → Settings → Environment Variables).',
    );
  }

  if (raw) {
    let compte: ReturnType<typeof JSON.parse>;
    try {
      compte = JSON.parse(raw);
    } catch {
      // Le collage d'un JSON multiligne dans un champ de formulaire est l'erreur
      // la plus fréquente : on la nomme au lieu de laisser un « Unexpected token ».
      throw new Error(
        'FIREBASE_SERVICE_ACCOUNT n\'est pas un JSON valide. Elle doit contenir le fichier ' +
          'du compte de service sur une seule ligne, sauts de ligne compris dans private_key.',
      );
    }
    app = initializeApp({ credential: cert(compte), projectId });
    return app;
  }

  /* Émulateurs.
   *
   *  **Sans la ligne qui suit, chaque appel d'API met quarante secondes.**
   *
   *  Faute d'identifiants, le SDK Admin cherche des « identifiants applicatifs par
   *  défaut », et cette recherche commence par interroger le serveur de métadonnées
   *  de Google Cloud — une adresse qui n'existe que sur une machine Google. Sur un
   *  poste ordinaire, la requête n'échoue pas : elle **attend l'expiration du
   *  délai**, et ce n'est qu'ensuite que la réponse part. D'où le
   *  `MetadataLookupWarning` dans la console, et une page qui semble ne jamais
   *  charger alors que tout fonctionne.
   *
   *  `METADATA_SERVER_DETECTION=none` dit à `gcp-metadata` de ne pas tenter le
   *  sondage. On ne le pose **que** dans la branche émulateurs : en production, sur
   *  une vraie machine Google, cette recherche est légitime et nécessaire.
   *
   *  Voir node_modules/gcp-metadata/build/src/index.js, METADATA_SERVER_DETECTION. */
  process.env.METADATA_SERVER_DETECTION ??= 'none';

  app = initializeApp({ projectId });
  return app;
}

export function adminAuth(): Auth {
  return getAuth(getApp());
}

export function adminDb(): Firestore {
  return getFirestore(getApp());
}
