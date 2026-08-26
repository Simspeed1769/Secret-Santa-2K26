/** Vérification finale : de la page d'accueil au calendrier, intro passée. */
import { chromium } from 'playwright';
const t0 = Date.now();
const noter = (q) => console.log(`  ${String(Date.now() - t0).padStart(6)} ms · ${q}`);
const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('         [erreur] ' + m.text().slice(0, 140)); });
await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
noter('HTML');
await page.waitForSelector('input[type="password"]', { timeout: 120000 });
noter('formulaire');
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 120000 });
noter('CALENDRIER');
await nav.close();
