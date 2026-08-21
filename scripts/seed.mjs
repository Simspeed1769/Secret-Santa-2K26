/**
 * Peuple les émulateurs Firebase : 5 comptes de test + les 24 jours de contenu.
 *
 *   npm run emu      (dans un terminal, à laisser tourner)
 *   npm run seed     (dans un autre)
 *
 * Le script refuse de s'exécuter sur un projet dont l'identifiant ne commence pas
 * par « demo- » : on ne veut pas écraser du contenu réel par accident.
 */

import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID ?? 'demo-secret-santa';

process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';

if (!PROJECT_ID.startsWith('demo-') && process.env.SEED_ALLOW_PROD !== '1') {
  console.error(`Refus de seeder le projet « ${PROJECT_ID} » : il ne ressemble pas à un projet d'émulateur.`);
  console.error('Relancer avec SEED_ALLOW_PROD=1 si c\'est réellement voulu.');
  process.exit(1);
}

/** Les comptes d'essai.
 *
 *  Simon est le compte de travail : administrateur, c'est celui depuis lequel on
 *  regarde l'application au quotidien. Alice reste administratrice elle aussi —
 *  il faut au moins deux administrateurs pour vérifier qu'un droit ne tient pas
 *  à une personne. Les trois autres sont des joueurs ordinaires : sans eux, le
 *  classement n'a personne à classer et les refus ne se testent pas. */
const USERS = [
  { email: 'simon@forsides.com', displayName: 'Simon', entity: 'FR', equipe: 'Actuariat Paris', admin: true },
  { email: 'alice@forsides.com', displayName: 'Alice Rousseau', entity: 'FR', equipe: 'Actuariat Paris', admin: true },
  { email: 'bob@forsides.com', displayName: 'Bob Lemaire', entity: 'BE', equipe: 'Bruxelles' },
  { email: 'chloe@forsides.com', displayName: 'Chloé Nguyen', entity: 'LU', equipe: 'Luxembourg' },
  { email: 'david@forsides.com', displayName: 'David Traoré', entity: 'AF', equipe: 'Abidjan' },
];

const PASSWORD = 'noel2026';

/** Le contenu des vingt-quatre jours.
 *
 *  Il est repris tel quel de l'édition précédente : `scripts/reprise.mjs` traduit
 *  l'ancien `Calendar.js` dans notre schéma et écrit `data/jours.json`. On ne le
 *  recopie pas ici — un contenu dupliqué est un contenu qui diverge.
 *
 *  L'application, elle, ne lit jamais ce fichier : elle lit Firestore (règle 2).
 */
const DAYS = JSON.parse(readFileSync(new URL('../data/jours.json', import.meta.url), 'utf8'));

async function main() {
  initializeApp({ projectId: PROJECT_ID });
  const auth = getAuth();
  const db = getFirestore();

  console.log(`Projet : ${PROJECT_ID}`);
  console.log(`Auth   : ${process.env.FIREBASE_AUTH_EMULATOR_HOST}`);
  console.log(`Store  : ${process.env.FIRESTORE_EMULATOR_HOST}\n`);

  for (const user of USERS) {
    let uid;
    try {
      const existing = await auth.getUserByEmail(user.email);
      uid = existing.uid;
      await auth.updateUser(uid, { password: PASSWORD, displayName: user.displayName });
    } catch {
      const created = await auth.createUser({
        email: user.email,
        password: PASSWORD,
        displayName: user.displayName,
        emailVerified: true,
      });
      uid = created.uid;
    }

    // L'administration passe par une revendication signée dans le jeton, jamais
    // par un champ Firestore que le client pourrait lire et croire modifiable.
    await auth.setCustomUserClaims(uid, user.admin ? { admin: true } : {});

    await db.collection('users').doc(uid).set(
      { displayName: user.displayName, entity: user.entity, equipe: user.equipe },
      { merge: true },
    );
    console.log(`  utilisateur  ${user.email.padEnd(22)} ${user.equipe}${user.admin ? '  · administrateur' : ''}`);
  }

  const batch = db.batch();
  for (const entry of DAYS) {
    batch.set(db.collection('days').doc(String(entry.day)), entry);
  }
  await batch.commit();
  console.log(`\n  contenu      ${DAYS.length} jours écrits dans days/`);

  console.log(`\nTerminé. Mot de passe de tous les comptes : ${PASSWORD}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('\nÉchec du seed :', error.message);
  console.error('Les émulateurs sont-ils démarrés ? (npm run emu)');
  process.exit(1);
});
