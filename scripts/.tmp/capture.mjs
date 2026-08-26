import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://localhost:3000';
const DOSSIER = process.argv[2];
mkdirSync(DOSSIER, { recursive: true });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;

async function ouvrir(nav, jour, date) {
  const ctx = await nav.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  });
  await ctx.addInitScript(() => {
    try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {}
  });
  await ctx.addCookies([{ name: 'dev_date', value: date, url: BASE }]);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.log('  ERR', m.text().slice(0, 160)); });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
  await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await page.waitForSelector(`[aria-label^="Jour ${jour},"]`, { timeout: 40000 });
  await attendre(2000);
  await page.evaluate((j) => document.querySelector(`[aria-label^="Jour ${j},"]`)?.click(), jour);
  await attendre(2400);
  return { ctx, page };
}

async function taper(page, motif, index = 0) {
  await page.evaluate(({ motif, index }) => {
    const cibles = [...document.querySelectorAll('button')].filter((b) => new RegExp(motif).test(b.textContent ?? ''));
    cibles[index]?.click();
  }, { motif, index });
}

async function jusquAuJeu(page, limite = 14) {
  for (let i = 0; i < limite; i += 1) {
    const trouve = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => /^Commencer$/.test((b.textContent ?? '').trim())),
    );
    if (trouve) return true;
    await page.evaluate(() => document.querySelector('[aria-label="Diapositive suivante"]')?.click());
    await attendre(900);
  }
  return false;
}

async function clic(page, nom) {
  n += 1;
  const f = join(DOSSIER, `${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: f });
  console.log('  ' + f);
}

const nav = await chromium.launch();

for (const [jour, date, nom] of [[5, '2026-12-05', 'mastermind'], [16, '2026-12-16', 'sudoku'], [19, '2026-12-19', 'calcul']]) {
  console.log(nom);
  const { ctx, page } = await ouvrir(nav, jour, date);
  const ok = await jusquAuJeu(page);
  if (!ok) { console.log('  jeu introuvable'); await clic(page, nom + '-perdu'); await ctx.close(); continue; }
  await clic(page, nom + '-consigne');
  await taper(page, '^Commencer$');
  await attendre(1400);
  await clic(page, nom + '-plateau');
  await ctx.close();
}

await nav.close();
