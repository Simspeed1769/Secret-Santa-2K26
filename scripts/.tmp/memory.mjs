/** Memory — captures du soulèvement, de l'envol et de la paire ratée. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://localhost:3000';
const DOSSIER = join('docs', 'captures', 'jeux');
mkdirSync(DOSSIER, { recursive: true });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const MOTIFS = 'Anneau|Flocon|Étoile|Lune|Braise|Cloche|Baies|Bougie|Paquet|Comète';

async function main() {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris',
  });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
  await ctx.addCookies([{ name: 'dev_date', value: '2026-12-17', url: BASE }]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('    [pageerror] ' + String(e).slice(0, 200)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
  await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
  await attendre(2400);
  await page.evaluate(() => document.querySelector('[aria-label^="Jour 17"]')?.click());
  await attendre(1500);

  const cliquer = (motif) => page.evaluate((m) => {
    const c = [...document.querySelectorAll('button')].find((b) => new RegExp(m).test(b.textContent ?? ''));
    c?.click();
  }, motif);

  for (let i = 0; i < 20; i += 1) {
    const pret = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /^Commencer$/.test(b.textContent ?? '')));
    if (pret) break;
    const boost = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /Je double/.test(b.textContent ?? '')));
    if (boost) await cliquer('Je double');
    else await page.evaluate(() => document.querySelector('button[aria-label="Diapositive suivante"]')?.click());
    await attendre(900);
  }
  await cliquer('^Commencer$');
  await attendre(1000);

  let n = 0;
  const capturer = async (nom) => { n += 1; const f = join(DOSSIER, `y${String(n).padStart(2,'0')}-${nom}.png`); await page.screenshot({ path: f }); console.log('  ' + f); };

  const etiquettes = () => page.evaluate((m) => [...document.querySelectorAll('button[aria-label]')]
    .filter((b) => new RegExp(`^Carte face cachée$|^(${m})$`).test(b.getAttribute('aria-label') ?? ''))
    .map((b) => b.getAttribute('aria-label')), MOTIFS);

  const carte = (i) => page.evaluate(({ i, m }) => {
    const c = [...document.querySelectorAll('button[aria-label]')]
      .filter((b) => new RegExp(`^Carte face cachée$|^(${m})$`).test(b.getAttribute('aria-label') ?? ''));
    c[i]?.click();
  }, { i, m: MOTIFS });

  let vueRatee = false;
  const total = (await etiquettes()).length;
  const connus = new Array(total).fill(null);

  /* Découverte. Le premier couple sert aux captures de la paire ratée. */
  for (let i = 0; i + 1 < total; i += 2) {
    await carte(i);
    await attendre(240);
    await carte(i + 1);
    await attendre(420);
    const vu = await etiquettes();
    connus[i] = vu[i];
    connus[i + 1] = vu[i + 1];
    const paire = vu[i] === vu[i + 1];
    if (!paire && !vueRatee) {
      vueRatee = true;
      await capturer('ratee-memorisation');   // pendant les 600 ms d'attente
      await attendre(230);
      await capturer('ratee-secousse');       // la secousse, avec le verdict
    }
    await attendre(1400);
  }

  const parMotif = new Map();
  connus.forEach((m, i) => {
    if (!m || m === 'Carte face cachée') return;
    parMotif.set(m, [...(parMotif.get(m) ?? []), i]);
  });

  let premiere = true;
  for (const [, [a, b]] of parMotif) {
    if (b === undefined) continue;
    await carte(a);
    await attendre(240);
    await carte(b);
    if (premiere) {
      premiere = false;
      await attendre(430);
      await capturer('paire-souleve');   // soulèvement + halo
      await attendre(60);
      await capturer('paire-envol');     // en plein vol
      await attendre(900);
    } else {
      await attendre(1300);
    }
  }

  await attendre(2600);
  await capturer('fin');
  await nav.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
