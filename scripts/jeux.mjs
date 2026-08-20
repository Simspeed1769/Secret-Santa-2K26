/**
 * Captures des jeux — un passage par jeu, dans le format de référence.
 *
 *   npm run jeux
 *
 * Chaque jeu est ouvert par sa porte, joué quelques coups, et photographié aux
 * trois moments qui comptent : la consigne, la partie engagée, le résultat.
 */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://localhost:3000';
const COMPTE = { email: 'chloe@forsides.com', motDePasse: 'noel2026' };
const DOSSIER = join('docs', 'captures', 'jeux');
mkdirSync(DOSSIER, { recursive: true });

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;

async function capturer(page, nom) {
  n += 1;
  const fichier = join(DOSSIER, `${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: fichier });
  console.log(`  ${fichier}`);
}

async function ouvrirLeJour(navigateur, jour, date) {
  const contexte = await navigateur.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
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
  await contexte.addCookies([{ name: 'dev_date', value: date, url: BASE }]);

  const page = await contexte.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(COMPTE.motDePasse);
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
  await attendre(2400);

  await page.evaluate((j) => document.querySelector(`[aria-label^="Jour ${j}"]`)?.click(), jour);
  await attendre(2200);
  return { contexte, page };
}

/** Tape sur le premier bouton dont le texte correspond, sans passer par l'overlay Next. */
async function taper(page, motif, index = 0) {
  await page.evaluate(
    ({ motif, index }) => {
      const cibles = [...document.querySelectorAll('button')].filter((b) =>
        new RegExp(motif).test(b.textContent ?? ''),
      );
      cibles[index]?.click();
    },
    { motif, index },
  );
}

async function main() {
  const navigateur = await chromium.launch();

  /* ------------------------------------------------------- 5 · Mastermind --- */
  {
    const { contexte, page } = await ouvrirLeJour(navigateur, 5, '2026-12-05');
    await capturer(page, 'mastermind-consigne');
    await taper(page, '^Commencer$');
    await attendre(900);

    // Deux propositions, pour faire apparaître les pastilles d'indice.
    for (let essai = 0; essai < 2; essai += 1) {
      for (let pion = 0; pion < 4; pion += 1) {
        await page.evaluate(
          ({ pion, essai }) => {
            // Les pions de la palette portent « nom, glyphe » ; les emplacements
            // portent « Emplacement n ».
            const palette = [...document.querySelectorAll('button[aria-label]')].filter((b) =>
              /^(Rouge|Ambre|Or|Givre|Neige|Bordeaux),/.test(b.getAttribute('aria-label') ?? ''),
            );
            palette[(pion + essai) % Math.max(palette.length, 1)]?.click();
          },
          { pion, essai },
        );
        await attendre(180);
      }
      await taper(page, 'Proposer');
      await attendre(1100);
    }
    await capturer(page, 'mastermind-partie');
    await contexte.close();
  }

  /* ----------------------------------------------------------- 16 · Sudoku --- */
  {
    const { contexte, page } = await ouvrirLeJour(navigateur, 16, '2026-12-16');
    await capturer(page, 'sudoku-consigne');
    await taper(page, '^Commencer$');
    await attendre(900);

    // Une case vide, un chiffre : de quoi montrer la sélection et la mise en valeur.
    await page.evaluate(() => {
      const cases = [...document.querySelectorAll('button')].filter(
        (b) => (b.textContent ?? '').trim() === '' && b.className.includes('aspect'),
      );
      (cases[0] ?? document.querySelectorAll('button')[8])?.click();
    });
    await attendre(500);
    await taper(page, '^3$');
    await attendre(900);
    await capturer(page, 'sudoku-partie');
    await contexte.close();
  }

  /* ------------------------------------------------------ 22 · Estimation --- */
  {
    const { contexte, page } = await ouvrirLeJour(navigateur, 22, '2026-12-22');
    await capturer(page, 'estimation-consigne');
    await taper(page, '^Commencer$');
    await attendre(900);
    await capturer(page, 'estimation-question');

    // On déplace le curseur puis on valide, pour saisir la révélation.
    await page.evaluate(() => {
      const curseur = document.querySelector('input[type="range"]');
      if (!curseur) return;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      const milieu = String(Math.round((Number(curseur.min) + Number(curseur.max)) * 0.55));
      setter.call(curseur, milieu);
      curseur.dispatchEvent(new Event('input', { bubbles: true }));
      curseur.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await attendre(400);
    await taper(page, 'Voir le résultat|Valider');
    await attendre(1600);
    await capturer(page, 'estimation-revelation');
    await contexte.close();
  }

  await navigateur.close();
  console.log(`\n${n} captures dans ${DOSSIER}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
