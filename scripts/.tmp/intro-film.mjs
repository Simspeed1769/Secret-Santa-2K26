/** Pellicule de l'intro : une image toutes les 120 ms, sur 4 secondes. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const BASE = 'http://localhost:3000';
const DOSSIER = join('docs', 'captures', 'intro');
mkdirSync(DOSSIER, { recursive: true });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const nav = await chromium.launch();
const ctx = await nav.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
  isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris',
});
await ctx.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('    [pageerror] ' + String(e).slice(0, 250)));

// On se connecte d'abord (l'intro ne joue qu'une fois par session), puis on
// recharge en effaçant le drapeau pour la rejouer proprement.
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await attendre(600);
const dejaConnecte = await page.evaluate(() => !document.querySelector('input[type="password"]'));
if (!dejaConnecte) {
  await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
  await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await attendre(3000);
}
await page.evaluate(() => { try { sessionStorage.removeItem('forsides.intro.vue'); } catch {} });
await page.reload({ waitUntil: 'domcontentloaded' });

const images = [];
const debut = Date.now();
for (let i = 0; i < 34; i += 1) {
  const buf = await page.screenshot();
  images.push({ t: Date.now() - debut, buf });
  await attendre(60);
}
console.log(`  ${images.length} images sur ${images[images.length - 1].t} ms`);

// Pellicule : 6 colonnes.
const COLS = 6, W = 130, H = 281;
const lignes = Math.ceil(images.length / COLS);
const cal = [];
for (let i = 0; i < images.length; i += 1) {
  cal.push({
    input: await sharp(images[i].buf).resize(W, H).toBuffer(),
    left: (i % COLS) * W, top: Math.floor(i / COLS) * H,
  });
}
await sharp({ create: { width: COLS * W, height: lignes * H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
  .composite(cal).png().toFile(join(DOSSIER, 'pellicule.png'));
console.log('  ' + join(DOSSIER, 'pellicule.png'));
await nav.close();
