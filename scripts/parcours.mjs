/**
 * Film-strip du dépliement de la feuille de parcours.
 *
 *   npm run parcours -- --tag=apres
 *
 * Une transition ne se juge pas sur une image d'arrivée : elle se juge sur le
 * chemin. On capture donc six vignettes réparties sur le dépliement, puis six sur
 * le repli, et on regarde si la feuille part bien de la pastille et y revient.
 *
 * Prérequis : émulateurs, seed, et serveur de développement.
 */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const arg = (nom, defaut) => {
  const trouve = args.find((a) => a.startsWith(`--${nom}=`));
  return trouve ? trouve.slice(nom.length + 3) : defaut;
};

const TAG = arg('tag', 'courant');
const BASE = arg('base', 'http://localhost:3000');
const DOSSIER = join('docs', 'captures', `parcours-${TAG}`);
mkdirSync(DOSSIER, { recursive: true });

const COMPTE = { email: 'alice@forsides.com', motDePasse: 'noel2026' };
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

let n = 0;
async function vignette(page, nom) {
  n += 1;
  const fichier = join(DOSSIER, `${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: fichier });
  console.log(`  ${fichier}`);
}

const navigateur = await chromium.launch();
const REDUIT = args.includes('--reduced');
const contexte = await navigateur.newContext({
  reducedMotion: REDUIT ? 'reduce' : 'no-preference',
  viewport: { width: 390, height: 844 },
  // Un pour la pellicule, trois pour les images d'arrivée : une capture au triple
  // coûte deux à trois dixièmes de seconde, soit plus que la transition qu'on veut voir.
  deviceScaleFactor: Number(arg('dpr', '1')),
  isMobile: true,
  hasTouch: true,
  locale: 'fr-FR',
  timezoneId: 'Europe/Paris',
});
await contexte.addInitScript(() => {
  try {
    sessionStorage.setItem('forsides.intro.vue', '1');
  } catch {}
});
await contexte.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);

const page = await contexte.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
await page.getByLabel('Mot de passe', { exact: true }).fill(COMPTE.motDePasse);
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2500);

// La vue se recentre sur le jour courant : on remonte pour que la pastille soit
// à l'écran, sans quoi son rectangle serait hors cadre et la capture illisible.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
await attendre(600);

const pastille = page.getByRole('button', { name: 'Votre parcours' });
await vignette(page, 'repos');

// Le dépliement. Les vignettes sont prises à la volée : une capture coûte une
// centaine de millisecondes, on ne peut donc pas en prendre trente.
await pastille.click();
for (let i = 0; i < 7; i += 1) {
  await vignette(page, 'depliement');
}
await attendre(700);
await vignette(page, 'deployee');

// Les deux autres onglets, une fois la feuille en place.
for (const nom of ['Classement', 'Équipes']) {
  await page.getByRole('button', { name: nom }).click();
  await attendre(700);
  await vignette(page, nom.toLowerCase().replace('é', 'e'));
}
await page.getByRole('button', { name: 'Ma progression' }).click();
await attendre(700);

// Le repli.
await page.getByRole('button', { name: 'Fermer' }).click();
for (let i = 0; i < 6; i += 1) {
  await vignette(page, 'repli');
}
await attendre(800);
await vignette(page, 'referme');

await navigateur.close();
console.log(`\n  ${n} vignettes dans ${DOSSIER}`);
