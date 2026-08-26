/** Wordle — captures de la cascade, du refus et de la vague de victoire.
 *  Le script résout la grille à partir du retour lu à l'écran : s'il gagne, c'est
 *  que la comparaison est juste. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://localhost:3000';
const DOSSIER = join('docs', 'captures', 'jeux');
mkdirSync(DOSSIER, { recursive: true });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const LEXIQUE = ['PRIME','RENTE','BILAN','SANTE','DETTE','FONDS','FRAIS','BONUS','MALUS','ACTIF','RATIO','MARGE','DEVIS','PERTE','TABLE','SOLDE','ANNEE','CADRE','AUDIT','COUTS','NORME','SEUIL','ECART','SIGMA','RUINE','ALEAS','BIAIS','QUOTA','INDEX','SERIE','LOGIT'];

function comparer(essai, mot) {
  const etats = ['absente','absente','absente','absente','absente'];
  const restantes = new Map();
  for (let i = 0; i < 5; i += 1) {
    if (essai[i] === mot[i]) etats[i] = 'placee';
    else restantes.set(mot[i], (restantes.get(mot[i]) ?? 0) + 1);
  }
  for (let i = 0; i < 5; i += 1) {
    if (etats[i] === 'placee') continue;
    const r = restantes.get(essai[i]) ?? 0;
    if (r > 0) { etats[i] = 'presente'; restantes.set(essai[i], r - 1); }
  }
  return etats.join('|');
}

async function main() {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris',
  });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
  await ctx.addCookies([{ name: 'dev_date', value: '2026-12-03', url: BASE }]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('    [pageerror] ' + String(e).slice(0, 200)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
  await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
  await attendre(2400);
  await page.evaluate(() => document.querySelector('[aria-label^="Jour 3"]')?.click());
  await attendre(1500);

  const cliquer = (motif) => page.evaluate((m) => {
    const c = [...document.querySelectorAll('button')].find((b) => new RegExp(m).test(b.textContent ?? ''));
    c?.click();
  }, motif);

  for (let i = 0; i < 20; i += 1) {
    const boost = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /Je double/.test(b.textContent ?? '')));
    const pret = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /^Commencer$/.test(b.textContent ?? '')));
    if (pret) break;
    if (boost) await cliquer('Je double');
    else await page.evaluate(() => document.querySelector('button[aria-label="Diapositive suivante"]')?.click());
    await attendre(900);
  }
  await cliquer('^Commencer$');
  await attendre(900);

  let n = 0;
  const capturer = async (nom) => { n += 1; const f = join(DOSSIER, `x${String(n).padStart(2,'0')}-${nom}.png`); await page.screenshot({ path: f }); console.log('  ' + f); };

  /* 1 · le refus d'un mot incomplet : deux lettres, puis Entrée. */
  await page.keyboard.type('RA');
  await attendre(300);
  await page.keyboard.press('Enter');
  await attendre(120);
  await capturer('refus-secousse');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await attendre(300);

  /* 2 · le solveur. */
  let candidats = [...LEXIQUE];
  let gagne = false;
  for (let essai = 0; essai < 6 && !gagne; essai += 1) {
    const mot = candidats[0];
    await page.keyboard.type(mot, { delay: 90 });
    await attendre(250);
    await page.keyboard.press('Enter');

    if (essai === 0) { await attendre(320); await capturer('cascade-en-cours'); await attendre(500); }
    else await attendre(900);

    const lu = await page.evaluate((rang) => {
      const spans = [...document.querySelectorAll('.sr-only')].map((s) => s.textContent ?? '');
      return spans[rang] ?? '';
    }, essai);
    const motif = (lu.split(' — ')[1] ?? '')
      .split(', ')
      .map((t) => (/bien placée/.test(t) ? 'placee' : /présente/.test(t) ? 'presente' : 'absente'))
      .join('|');
    console.log(`  essai ${essai + 1} : ${mot} → ${motif}`);
    if (motif === 'placee|placee|placee|placee|placee') {
      gagne = true;
      await attendre(120);
      await capturer('vague-victoire');
      break;
    }
    candidats = candidats.filter((c) => c !== mot && comparer(mot, c) === motif);
    if (candidats.length === 0) { console.log('  plus de candidat'); break; }
  }

  await attendre(2200);
  await capturer(gagne ? 'fin-gagnee' : 'fin-perdue');
  await nav.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
