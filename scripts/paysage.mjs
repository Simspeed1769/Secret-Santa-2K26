/**
 * Le paysage seul — sans ruban, sans portes, sans motifs.
 *
 *   npm run paysage
 *   npm run paysage -- --largeur=1440
 *
 * C'est le test du sol et de l'horizon, et il est impitoyable : sur un recadrage
 * dont on a retiré tout ce qui décore, on doit voir **un paysage de neige
 * nocturne**. S'il n'en reste qu'un aplat, aucun motif posé dessus ne le sauvera.
 *
 * On masque la couche de scène par le style plutôt que par un drapeau dans le
 * code : ce qu'on veut juger est le rendu réel, pas un mode de rendu spécial qui
 * pourrait diverger de lui.
 */

import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const t = args.find((a) => a.startsWith(`--${n}=`));
  return t ? Number(t.slice(n.length + 3)) : d;
};

const BASE = 'http://localhost:3000';
const L = opt('largeur', 390);
const H = opt('hauteur', L > 800 ? 900 : 844);
const DOSSIER = join('docs', 'captures');
mkdirSync(DOSSIER, { recursive: true });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const navigateur = await chromium.launch();
const contexte = await navigateur.newContext({
  viewport: { width: L, height: H },
  deviceScaleFactor: L > 800 ? 1 : 2,
  isMobile: L <= 800,
  hasTouch: L <= 800,
  locale: 'fr-FR',
  timezoneId: 'Europe/Paris',
});
await contexte.addInitScript(() => {
  try {
    sessionStorage.setItem('forsides.intro.vue', '1');
  } catch {}
});
await contexte.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);

const page = await contexte.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('alice@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2600);

/** Tout ce qui n'est pas le paysage : la couche de scène et l'interface. */
await page.addStyleTag({
  content: `
    [aria-label^="Jour "], svg[width], canvas,
    header, h1, p, button:not([aria-hidden]) { visibility: hidden !important; }
  `,
});
// Le ruban est un SVG à largeur explicite ; les motifs sont des div à image.
await page.evaluate(() => {
  for (const img of document.querySelectorAll('img[src*="/images/decor/"]')) {
    const boite = img.closest('div');
    if (boite instanceof HTMLElement) boite.style.visibility = 'hidden';
  }
});
await attendre(500);

const vues = [
  { nom: 'horizon', y: 0 },
  { nom: 'hauteurs', y: 700 },
  { nom: 'montee', y: 1700 },
  { nom: 'clairiere', y: 2400 },
  { nom: 'lisiere', y: 3200 },
];

const fichiers = [];
for (const v of vues) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), v.y);
  await attendre(420);
  const f = join(DOSSIER, `paysage-${L}-${v.nom}.png`);
  await page.screenshot({ path: f });
  fichiers.push(f);
  console.log(`  ${f}`);
}
await navigateur.close();

const W = 260;
const HT = Math.round((H / L) * W);
const tuiles = await Promise.all(
  fichiers.map((f) => sharp(f).resize(W, HT, { fit: 'fill' }).png().toBuffer()),
);
await sharp({
  create: {
    width: W * tuiles.length,
    height: HT,
    channels: 4,
    background: { r: 8, g: 10, b: 16, alpha: 1 },
  },
})
  .composite(tuiles.map((b, i) => ({ input: b, left: i * W, top: 0 })))
  .png()
  .toFile(join(DOSSIER, `paysage-${L}-planche.png`));

console.log(`\n  docs/captures/paysage-${L}-planche.png`);
