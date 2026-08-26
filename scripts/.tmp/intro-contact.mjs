/** Rafale serrée autour du contact du bonnet, pour voir les quatre temps. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const BASE = 'http://localhost:3000';
const DOSSIER = join('docs', 'captures', 'intro');
mkdirSync(DOSSIER, { recursive: true });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await ctx.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await attendre(600);
if (await page.evaluate(() => !!document.querySelector('input[type="password"]'))) {
  await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
  await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await attendre(3000);
}
await page.evaluate(() => { try { sessionStorage.removeItem('forsides.intro.vue'); } catch {} });
const t0 = Date.now();
await page.reload({ waitUntil: 'domcontentloaded' });

// On attend le contact, puis on mitraille.
const cible = Number(process.argv[2] ?? 1500);
while (Date.now() - t0 < cible) await attendre(10);

const images = [];
for (let i = 0; i < 12; i += 1) {
  images.push(await page.screenshot({ clip: { x: 60, y: 250, width: 270, height: 240 } }));
}
console.log(`  ${images.length} images`);

const COLS = 4, W = 270, H = 240;
const cal = images.map((b, i) => ({ input: b, left: (i % COLS) * W, top: Math.floor(i / COLS) * H }));
await sharp({ create: { width: COLS * W, height: Math.ceil(images.length / COLS) * H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
  .composite(cal).png().toFile(join(DOSSIER, `contact-${cible}.png`));
console.log('  ' + join(DOSSIER, `contact-${cible}.png`));
await nav.close();
