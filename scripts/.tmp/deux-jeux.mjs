/** Captures des deux jeux ajoutés : wordle (jour 3) et memory (jour 17). */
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
  const f = join(DOSSIER, `w${String(n).padStart(2, '0')}-${nom}.png`);
  await page.screenshot({ path: f });
  console.log('  ' + f);
}

async function ouvrirLeJour(nav, jour, date, options = {}) {
  const ctx = await nav.newContext({
    ...options,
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
  page.on('console', (m) => { if (m.type() === 'error') console.log('    [console] ' + m.text().slice(0, 200)); });
  page.on('pageerror', (e) => console.log('    [pageerror] ' + String(e).slice(0, 300)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(COMPTE.motDePasse);
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  try {
    await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 20000 });
  } catch (e) {
    await page.screenshot({ path: join(DOSSIER, 'debug-apres-connexion.png') });
    const texte = await page.evaluate(() => document.body.innerText.slice(0, 500));
    console.log('    [debug] texte de la page :', JSON.stringify(texte));
    throw e;
  }
  await attendre(2400);
  await page.evaluate((j) => document.querySelector(`[aria-label^="Jour ${j}"]`)?.click(), jour);
  await attendre(2400);
  return { ctx, page };
}

const cliquer = (page, motif, index = 0) =>
  page.evaluate(({ motif, index }) => {
    const c = [...document.querySelectorAll('button')].filter((b) => new RegExp(motif).test(b.textContent ?? ''));
    c[index]?.click();
  }, { motif, index });

const clicAria = (page, motif, index = 0) =>
  page.evaluate(({ motif, index }) => {
    const c = [...document.querySelectorAll('button[aria-label]')].filter((b) =>
      new RegExp(motif).test(b.getAttribute('aria-label') ?? ''));
    c[index]?.click();
  }, { motif, index });

/** Avance dans la story jusqu'à trouver le plateau de jeu. */
async function allerAuJeu(page, max = 14) {
  // La feuille se remplit après une requête réseau : on attend qu'elle porte
  // quelque chose avant de commencer à avancer.
  for (let i = 0; i < 20; i += 1) {
    const prete = await page.evaluate(() =>
      !!document.querySelector('button[aria-label="Diapositive suivante"]') ||
      [...document.querySelectorAll('button')].some((b) => /^Commencer$|Je double/.test(b.textContent ?? '')));
    if (prete) break;
    await attendre(500);
  }
  for (let i = 0; i < max; i += 1) {
    const pret = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => /^Commencer$/.test(b.textContent ?? '')));
    if (pret) return true;
    const boost = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => /Je double/.test(b.textContent ?? '')));
    if (boost) await cliquer(page, 'Je double');
    else await page.evaluate(() => document.querySelector('button[aria-label="Diapositive suivante"]')?.click());
    await attendre(1100);
  }
  return false;
}

async function main() {
  const nav = await chromium.launch();

  /* --------------------------------------------------- 3 · Wordle --- */
  {
    const { ctx, page } = await ouvrirLeJour(nav, 3, '2026-12-03');
    const ok = await allerAuJeu(page);
    console.log('  wordle atteint :', ok);
    await capturer(page, 'wordle-consigne');
    await cliquer(page, '^Commencer$');
    await attendre(900);
    await capturer(page, 'wordle-vide');

    for (const mot of ['RATIO', 'PRIME', 'SOLDE', 'FONDS', 'MALUS', 'CADRE']) {
      for (const lettre of mot) { await clicAria(page, `^${lettre}$|^${lettre},`); await attendre(120); }
      await clicAria(page, 'Proposer le mot');
      await attendre(1500);
    }
    await capturer(page, 'wordle-partie');
    await attendre(2200);
    await capturer(page, 'wordle-fin');
    await ctx.close();
  }

  /* --------------------------------------------------- 17 · Memory --- */
  {
    const { ctx, page } = await ouvrirLeJour(nav, 17, '2026-12-17');
    const ok = await allerAuJeu(page);
    console.log('  memory atteint :', ok);
    await capturer(page, 'memory-consigne');
    await cliquer(page, '^Commencer$');
    await attendre(900);
    await capturer(page, 'memory-plateau');

    const etiquettes = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('button[aria-label]')]
          .filter((b) => /^Carte face cachée$|^(Anneau|Flocon|Étoile|Lune|Braise|Cloche|Baies|Bougie|Paquet|Comète)$/.test(b.getAttribute('aria-label') ?? ''))
          .map((b) => b.getAttribute('aria-label')));

    const carte = (i) =>
      page.evaluate((i) => {
        const c = [...document.querySelectorAll('button[aria-label]')].filter((b) =>
          /^Carte face cachée$|^(Anneau|Flocon|Étoile|Lune|Braise|Cloche|Baies|Bougie|Paquet|Comète)$/.test(b.getAttribute('aria-label') ?? ''));
        c[i]?.click();
      }, i);

    const total = (await etiquettes()).length;
    const connus = new Array(total).fill(null);

    /* Découverte : on ouvre les cartes deux par deux, en notant ce qu'on voit. */
    for (let i = 0; i + 1 < total; i += 2) {
      await carte(i);
      await attendre(220);
      await carte(i + 1);
      await attendre(420);
      const vu = await etiquettes();
      connus[i] = vu[i];
      connus[i + 1] = vu[i + 1];
      await attendre(900);
      if (i === 2) await capturer(page, 'memory-partie');
    }

    /* Résolution : chaque motif connu a ses deux positions. */
    const parMotif = new Map();
    connus.forEach((m, i) => {
      if (!m || m === 'Carte face cachée') return;
      parMotif.set(m, [...(parMotif.get(m) ?? []), i]);
    });
    for (const [, [a, b]] of parMotif) {
      if (b === undefined) continue;
      await carte(a);
      await attendre(220);
      await carte(b);
      await attendre(900);
    }

    await attendre(1800);
    await capturer(page, 'memory-fin');
    await attendre(2000);
    await capturer(page, 'memory-medaille');
    await ctx.close();
  }

  /* ------------------------------------- 17 · Memory, mouvement réduit --- */
  {
    const { ctx, page } = await ouvrirLeJour(nav, 17, '2026-12-17', { reducedMotion: 'reduce' });
    await allerAuJeu(page);
    await cliquer(page, '^Commencer$');
    await attendre(700);
    await capturer(page, 'memory-reduit');
    await ctx.close();
  }

  await nav.close();
  console.log(`\n${n} captures dans ${DOSSIER}\n`);
}

main().catch((e) => { console.error(e); process.exit(1); });
