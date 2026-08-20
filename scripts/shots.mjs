/**
 * Captures de référence — 390 × 844, le format sur lequel toute l'interface est jugée.
 *
 *   npm run shots -- --tag=avant
 *   npm run shots -- --tag=apres
 *   npm run shots -- --tag=reduit --reduced      (prefers-reduced-motion)
 *   npm run shots -- --tag=desktop --desktop     (1440 × 900, même colonne centrée)
 *
 * Prérequis : les émulateurs (npm run emu), le seed (npm run seed) et le serveur
 * de développement (npm run dev) doivent tourner.
 *
 * Contrairement à l'automatisation par extension, Playwright pilote un vrai Chromium :
 * `requestAnimationFrame` y tourne à pleine vitesse, donc les animations sont réellement
 * observables — c'est la seule façon de juger une direction artistique sur image.
 */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const arg = (nom, defaut) => {
  const trouve = args.find((a) => a.startsWith(`--${nom}=`));
  return trouve ? trouve.slice(nom.length + 3) : defaut;
};
const flag = (nom) => args.includes(`--${nom}`);

const TAG = arg('tag', 'courant');
const REDUIT = flag('reduced');
const DESKTOP = flag('desktop');
const BASE = arg('base', 'http://localhost:3000');

const DOSSIER = join('docs', 'captures', TAG);
mkdirSync(DOSSIER, { recursive: true });

const VIEWPORT = DESKTOP ? { width: 1440, height: 900 } : { width: 390, height: 844 };
const DPR = DESKTOP ? 2 : 3;

const COMPTE = { email: 'alice@forsides.com', motDePasse: 'noel2026' };

let n = 0;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

async function capturer(page, nom, options = {}) {
  n += 1;
  const fichier = join(DOSSIER, `${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: fichier, ...options });
  console.log(`  ${fichier}`);
}

async function nouveauContexte(navigateur, { introVue = true, dateSimulee = null } = {}) {
  const contexte = await navigateur.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DPR,
    isMobile: !DESKTOP,
    hasTouch: !DESKTOP,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    reducedMotion: REDUIT ? 'reduce' : 'no-preference',
  });

  if (introVue) {
    // L'intro ne doit pas s'interposer devant les écrans qu'on veut voir.
    await contexte.addInitScript(() => {
      try {
        sessionStorage.setItem('forsides.intro.vue', '1');
      } catch {}
    });
  }

  if (dateSimulee) {
    await contexte.addCookies([{ name: 'dev_date', value: dateSimulee, url: BASE }]);
  }

  return contexte;
}

async function connecter(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(COMPTE.motDePasse);
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
  // Le sentier apparaît en cascade et la vue se recentre sur le jour courant.
  await attendre(2500);
}

/** Les captures doivent être reproductibles : on repart d'une progression vierge,
 *  sinon une case validée la veille change l'image du lendemain. */
async function reinitialiserProgression() {
  const auth =
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key';
  try {
    const session = await fetch(auth, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...{ email: COMPTE.email, password: COMPTE.motDePasse }, returnSecureToken: true }),
    }).then((r) => r.json());

    await fetch(`${BASE}/api/dev`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.idToken}` },
      body: JSON.stringify({ action: 'reset' }),
    });
    console.log('  progression remise à zéro');
  } catch {
    console.log('  (progression non réinitialisée — émulateurs absents ?)');
  }
}

async function main() {
  await reinitialiserProgression();
  const navigateur = await chromium.launch();
  console.log(`\nCaptures « ${TAG} » — ${VIEWPORT.width} × ${VIEWPORT.height}${REDUIT ? ' · mouvement réduit' : ''}\n`);

  /* ---------------------------------------------------------------- intro --- */
  {
    const contexte = await nouveauContexte(navigateur, { introVue: false });
    const page = await contexte.newPage();
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await attendre(1300);
    await capturer(page, 'intro-anneau');
    await attendre(1000);
    await capturer(page, 'intro-couronne');
    await contexte.close();
  }

  /* ----------------------------------------------------------- connexion --- */
  {
    const contexte = await nouveauContexte(navigateur);
    const page = await contexte.newPage();
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await attendre(1200);
    await capturer(page, 'connexion', { fullPage: false });

    // Parcours mot de passe oublié
    await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
    await page.getByRole('button', { name: /Mot de passe oublié/ }).click();
    await attendre(1200);
    await capturer(page, 'oubli');

    const envoyer = page.getByRole('button', { name: /^Envoyer/ });
    if (await envoyer.count()) {
      await envoyer.first().click();
      await attendre(1500);
      await capturer(page, 'oubli-envoye');
    }
    await contexte.close();
  }

  /* ----------------------------------------------------------- calendrier --- */
  {
    const contexte = await nouveauContexte(navigateur, { dateSimulee: '2026-12-05' });
    const page = await contexte.newPage();
    await connecter(page);

    await page.evaluate(() => window.scrollTo({ top: 0 }));
    await attendre(900);
    await capturer(page, 'calendrier-haut');

    await page.evaluate(() => {
      document.querySelector('[aria-label^="Jour 5"]')?.scrollIntoView({ block: 'center' });
    });
    await attendre(900);
    await capturer(page, 'calendrier-jour-courant');

    await page.evaluate(() => {
      document.querySelector('[aria-label^="Jour 14"]')?.scrollIntoView({ block: 'center' });
    });
    await attendre(900);
    await capturer(page, 'calendrier-verrouilles');

    // Ouverture d'une porte : on saisit l'instant des particules, puis la feuille posée.
    await page.evaluate(() => document.querySelector('[aria-label^="Jour 5"]')?.click());
    await attendre(280);
    await capturer(page, 'ouverture-particules');
    await attendre(1400);
    await capturer(page, 'feuille-contenu');

    await contexte.close();
  }

  /* ----------------------------------------------------------------- quiz --- */
  {
    const contexte = await nouveauContexte(navigateur, { dateSimulee: '2026-12-20' });
    const page = await contexte.newPage();
    await connecter(page);

    await page.evaluate(() => document.querySelector('[aria-label^="Jour 20"]')?.click());
    await attendre(1800);
    await capturer(page, 'quiz');

    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) =>
        x.textContent.includes('estimer une distribution'),
      );
      b?.click();
    });
    await attendre(1600);
    await capturer(page, 'quiz-repondu');

    await contexte.close();
  }

  /* ----------------------------------------------------------------- jeu --- */
  {
    const contexte = await nouveauContexte(navigateur, { dateSimulee: '2026-12-11' });
    const page = await contexte.newPage();
    await connecter(page);

    await page.evaluate(() => document.querySelector('[aria-label^="Jour 11"]')?.click());
    await attendre(2000);
    await capturer(page, 'jeu-consigne');

    await page.getByRole('button', { name: 'Commencer' }).click();
    await attendre(900);
    await capturer(page, 'jeu-en-cours');

    // Quelques réponses au clavier pour installer une série, puis on laisse filer
    // le chronomètre jusqu'à l'écran de fin.
    for (let tour = 0; tour < 6; tour += 1) {
      const enonce = await page.evaluate(() => {
        const p = document.querySelector('p.font-display.text-\\[34px\\]');
        return p?.textContent ?? '';
      });
      const m = /(\d+)\s*([+−×])\s*(\d+)/.exec(enonce);
      if (!m) break;
      const [, a, op, b] = m;
      const x = Number(a);
      const y = Number(b);
      const r = op === '+' ? x + y : op === '−' ? x - y : x * y;
      await page.keyboard.type(String(r), { delay: 90 });
      await attendre(450);
    }
    await capturer(page, 'jeu-serie');

    // Le tour dure soixante secondes : on attend la fin plutôt que de la simuler.
    await attendre(60_000);
    await attendre(1600);
    await capturer(page, 'jeu-resultat');

    await contexte.close();
  }

  await navigateur.close();
  console.log(`\n${n} captures dans ${DOSSIER}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
