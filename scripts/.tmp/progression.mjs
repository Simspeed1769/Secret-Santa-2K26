/** Pose une progression de test dans l'émulateur : les N premiers jours terminés.
 *  node scripts/.tmp/progression.mjs <email> <n> */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
initializeApp({ projectId: 'demo-secret-santa' });

const email = process.argv[2] ?? 'chloe@forsides.com';
const n = Number(process.argv[3] ?? 20);
const user = await getAuth().getUserByEmail(email);
const db = getFirestore();
const lot = db.batch();
for (let jour = 1; jour <= n; jour += 1) {
  lot.set(db.doc(`users/${user.uid}/progress/${jour}`), {
    day: jour,
    openedAt: Timestamp.now(),
    completedAt: Timestamp.now(),
    score: 70,
  });
}
await lot.commit();
console.log(`  ${email} : ${n} jours terminés`);
process.exit(0);
