/**
 * Captures de l'arc long — la guirlande qui s'allume, la transition de porte,
 * et le finale du 24.
 *
 *   npm run arc
 *
 * On ne juge pas un arc de vingt-quatre jours sur une seule image : le script
 * fabrique trois états de progression et photographie chacun.
 */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://localhost:3000';
const AUTH =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key';
const COMPTE = { email: 'eve@forsides.com', motDePasse: 'noel2026' };
const DOSSIER = join('docs', 'captures', 'arc');
mkdirSync(DOSSIER, { recursive: true });

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;

async function capturer(page, nom) {
  n += 1;
  const fichier = join(DOSSIER, `${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: fichier });
  console.log(`  ${fichier}`);
}

/** Fabrique un état de progression précis, par l'API, comme un vrai joueur. */
async function poser(jusqua, date) {
  const session = await fetch(AUTH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: COMPTE.email, password: COMPTE.motDePasse, returnSecureToken: true }),
  }).then((r) => r.json());

  const entetes = {
    Authorization: `Bearer ${session.idToken}`,
    Cookie: `dev_date=${date}`,
    'Content-Type': 'application/json',
  };

  await fetch(`${BASE}/api/dev`, {
    method: 'POST',
    headers: entetes,
    body: JSON.stringify({ action: 'reset' }),
  });

  for (let jour = 1; jour <= jusqua; jour += 1) {
    await fetch(`${BASE}/api/days/${jour}/complete`, {
      method: 'POST',
      headers: entetes,
      body: JSON.stringify({ score: 60 + ((jour * 13) % 35) }),
    });
  }
}

async function ouvrirCalendrier(navigateur, date, { finaleVu = true } = {}) {
  const contexte = await navigateur.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  });
  await contexte.addInitScript(
    ({ finaleVu }) => {
      try {
        sessionStorage.setItem('forsides.intro.vue', '1');
        if (finaleVu) localStorage.setItem('forsides.finale.vue', '1');
        else localStorage.removeItem('forsides.finale.vue');
      } catch {}
    },
    { finaleVu },
  );
  await contexte.addCookies([{ name: 'dev_date', value: date, url: BASE }]);

  const page = await contexte.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(COMPTE.motDePasse);
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
  await attendre(3200);
  return { contexte, page };
}

async function main() {
  const navigateur = await chromium.launch();

  /* --------------------------------------- début de décembre : presque noir --- */
  await poser(2, '2026-12-03');
  {
    const { contexte, page } = await ouvrirCalendrier(navigateur, '2026-12-03');
    await capturer(page, 'guirlande-2-lumieres');
    await contexte.close();
  }

  /* ------------------------------------------- mi-parcours : la scène monte --- */
  await poser(11, '2026-12-12');
  {
    const { contexte, page } = await ouvrirCalendrier(navigateur, '2026-12-12');
    await capturer(page, 'guirlande-11-lumieres');
    await contexte.close();
  }

  /* --------------------------------------- fin de parcours : pleine lumière --- */
  await poser(20, '2026-12-21');
  {
    const { contexte, page } = await ouvrirCalendrier(navigateur, '2026-12-21');
    await capturer(page, 'guirlande-20-lumieres');

    // La porte s'agrandit pour devenir la carte : on saisit le milieu du trajet.
    await page.evaluate(() => document.querySelector('[aria-label^="Jour 21"]')?.click());
    await attendre(500);
    await capturer(page, 'porte-en-cours-douverture');
    await attendre(1400);
    await capturer(page, 'porte-devenue-carte');
    await contexte.close();
  }

  /* ------------------------------------------------------------- le finale --- */
  await poser(24, '2026-12-24');
  {
    const { contexte, page } = await ouvrirCalendrier(navigateur, '2026-12-24', { finaleVu: false });
    // La séquence démarre seule, 2,4 s après l'arrivée.
    await attendre(3000);
    await capturer(page, 'finale-embrasement');
    await attendre(3200);
    await capturer(page, 'finale-traineau-pose');
    await attendre(7000);
    await capturer(page, 'finale-message');
    await contexte.close();
  }

  await navigateur.close();
  console.log(`\n${n} captures dans ${DOSSIER}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
