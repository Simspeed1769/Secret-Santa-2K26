/** Captures du sentier : plusieurs hauteurs de défilement, à un état de
 *  progression donné.  node scripts/.tmp/sentier.mjs <prefixe> [date] */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://localhost:3000';
const DOSSIER = join('docs', 'captures', 'decor');
mkdirSync(DOSSIER, { recursive: true });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const prefixe = process.argv[2] ?? 'd';
const date = process.argv[3] ?? '2026-12-14';

const nav = await chromium.launch();
const ctx = await nav.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
  isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris',
});
await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
await ctx.addCookies([{ name: 'dev_date', value: date, url: BASE }]);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('    [pageerror] ' + String(e).slice(0, 250)));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2600);

const hauteur = await page.evaluate(() => document.body.scrollHeight);
console.log('  hauteur de page :', hauteur);

let n = 0;
async function capturer(nom) {
  n += 1;
  const f = join(DOSSIER, `${prefixe}${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: f });
  console.log('  ' + f);
}

for (const [part, nom] of [[0, 'haut'], [0.28, 'quart'], [0.55, 'milieu'], [0.99, 'bas']]) {
  await page.evaluate((p) => window.scrollTo(0, (document.body.scrollHeight - window.innerHeight) * p), part);
  await attendre(1400);
  await capturer(nom);
}
await nav.close();
