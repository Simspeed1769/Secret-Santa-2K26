/** Pose provisoirement le jeu d'estimation sur le jour 22, **dans l'émulateur
 *  seulement**, le temps de le regarder. `npm run seed` remet le contenu d'origine. */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
const PROJECT_ID = 'demo-secret-santa';

initializeApp({ projectId: PROJECT_ID });
const db = getFirestore();

await db.doc('days/22').set({
  day: 22,
  type: 'story',
  payload: {
    title: 'Rétrospective',
    slides: [{ type: 'jeu', key: 'estimation' }],
  },
});
console.log('  jour 22 → estimation (émulateur seulement)');
process.exit(0);
