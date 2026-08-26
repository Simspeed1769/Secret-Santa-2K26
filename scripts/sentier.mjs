/**
 * Le sentier entier, écran par écran, en 390 × 844.
 *
 *   npm run sentier -- --tag=avant
 *
 * Le calendrier ne tient pas dans une capture : il fait plusieurs milliers de
 * pixels de haut. On descend donc par écrans successifs — c'est la seule façon de
 * juger une composition, une échelle et une ligne d'horizon, qui sont toutes des
 * questions de voisinage.
 *
 * Une planche de contact est assemblée à la fin : les défauts d'échelle ne se
 * voient qu'en comparant deux écrans côte à côte.
 */

import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const arg = (nom, defaut) => {
  const t = args.find((a) => a.startsWith(`--${nom}=`));
  return t ? t.slice(nom.length + 3) : defaut;
};

const TAG = arg('tag', 'courant');
const BASE = arg('base', 'http://localhost:3000');
const JOUR = arg('jour', '2026-12-14');
const DOSSIER = join('docs', 'captures', `sentier-${TAG}`);
rmSync(DOSSIER, { recursive: true, force: true });
mkdirSync(DOSSIER, { recursive: true });

const COMPTE = { email: 'alice@forsides.com', motDePasse: 'noel2026' };
const H = 844;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const navigateur = await chromium.launch();
const contexte = await navigateur.newContext({
  viewport: { width: 390, height: H },
  deviceScaleFactor: 2,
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
await contexte.addCookies([{ name: 'dev_date', value: JOUR, url: BASE }]);

const page = await contexte.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
await page.getByLabel('Mot de passe', { exact: true }).fill(COMPTE.motDePasse);
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2600);

const hauteur = await page.evaluate(() => document.documentElement.scrollHeight);
// Un léger recouvrement entre deux écrans : un objet coupé net par le bas d'une
// capture est invisible, et c'est souvent lui qui pose problème.
const PAS = Math.round(H * 0.88);
const ecrans = Math.max(1, Math.ceil((hauteur - H) / PAS) + 1);
const fichiers = [];

for (let i = 0; i < ecrans; i += 1) {
  const y = Math.min(i * PAS, hauteur - H);
  await page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), y);
  // Les motifs dérivent en parallaxe sur la boucle rAF : il leur faut quelques
  // images pour se poser à leur nouvelle place.
  await attendre(420);
  const fichier = join(DOSSIER, `${String(i + 1).padStart(2, '0')}-y${y}.png`);
  await page.screenshot({ path: fichier });
  fichiers.push(fichier);
  console.log(`  ${fichier}`);
}

await navigateur.close();

/* ------------------------------------------------------------- la planche --- */

const W = 260;
const HT = Math.round((H / 844) * 563);
const COLS = Math.min(fichiers.length, 6);
const tuiles = await Promise.all(
  fichiers.map((f) => sharp(f).resize(W, HT, { fit: 'fill' }).png().toBuffer()),
);
const lignes = Math.ceil(tuiles.length / COLS);
await sharp({
  create: { width: COLS * W, height: lignes * HT, channels: 4, background: { r: 8, g: 10, b: 16, alpha: 1 } },
})
  .composite(tuiles.map((b, i) => ({ input: b, left: (i % COLS) * W, top: Math.floor(i / COLS) * HT })))
  .png()
  .toFile(join('docs', 'captures', `sentier-${TAG}-planche.png`));

console.log(`\n  ${ecrans} écrans · docs/captures/sentier-${TAG}-planche.png`);
