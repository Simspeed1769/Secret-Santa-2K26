/** Ouvre un jeu par sa porte et exécute un scénario de capture.
 *  node scripts/.tmp/jeu.mjs <jour> <date> <prefixe> */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const BASE = 'http://localhost:3000';
export const DOSSIER = join('docs', 'captures', 'jeux');
mkdirSync(DOSSIER, { recursive: true });
export const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

export async function ouvrir(nav, jour, date, options = {}) {
  const ctx = await nav.newContext({
    ...options,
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
  await attendre(2400);
  await page.evaluate((j) => document.querySelector(`[aria-label^="Jour ${j}"]`)?.click(), jour);
  await attendre(1500);

  for (let i = 0; i < 20; i += 1) {
    const pret = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /^Commencer$/.test(b.textContent ?? '')));
    if (pret) break;
    const boost = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /Je double/.test(b.textContent ?? '')));
    if (boost) await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Je double/.test(b.textContent ?? ''))?.click());
    else await page.evaluate(() => document.querySelector('button[aria-label="Diapositive suivante"]')?.click());
    await attendre(900);
  }
  return { ctx, page };
}

export function photographe(page, prefixe) {
  let n = 0;
  return async (nom) => {
    n += 1;
    const f = join(DOSSIER, `${prefixe}${String(n).padStart(2, '0')}-${nom}.png`);
    await page.screenshot({ path: f });
    console.log('  ' + f);
  };
}

export const cliquerTexte = (page, motif, index = 0) =>
  page.evaluate(({ motif, index }) => {
    const c = [...document.querySelectorAll('button')].filter((b) => new RegExp(motif).test(b.textContent ?? ''));
    c[index]?.click();
  }, { motif, index });

export const cliquerAria = (page, motif, index = 0) =>
  page.evaluate(({ motif, index }) => {
    const c = [...document.querySelectorAll('button[aria-label]')].filter((b) => new RegExp(motif).test(b.getAttribute('aria-label') ?? ''));
    c[index]?.click();
  }, { motif, index });
