/**
 * Qu'est-ce qui bouge, et qu'est-ce qui doit rester immobile ?
 *
 *   npm run bouge -- --y=2400
 *
 * Une capture ne prouve rien sur une animation, et regarder l'écran ne prouve
 * rien non plus : on croit voir bouger ce qu'on sait animé. On prend donc deux
 * images du **même** cadre à quelques secondes d'écart et l'on compare pixel à
 * pixel. Ce qui a changé a bougé ; ce qui n'a pas changé ne bouge pas.
 *
 * Sort une carte des différences — les zones vivantes en clair sur fond noir —
 * et la liste des blocs qui ont changé, pour qu'on puisse vérifier qu'un rocher
 * n'y figure pas.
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
const Y = opt('y', 2400);
const ECART = opt('ecart', 3200);
const DOSSIER = join('docs', 'captures');
mkdirSync(DOSSIER, { recursive: true });

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const navigateur = await chromium.launch();
const contexte = await navigateur.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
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
await contexte.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);

const page = await contexte.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('alice@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2600);

await page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' }), Y);
await attendre(900);

const a = await page.screenshot();
await attendre(ECART);
const b = await page.screenshot();
await navigateur.close();

/* ------------------------------------------------------------ la comparaison */

const lire = async (buf) => {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const A = await lire(a);
const B = await lire(b);

const { w, h } = A;
const diff = Buffer.alloc(w * h);
for (let i = 0, p = 0; i < diff.length; i += 1, p += 3) {
  const d =
    Math.abs(A.data[p] - B.data[p]) +
    Math.abs(A.data[p + 1] - B.data[p + 1]) +
    Math.abs(A.data[p + 2] - B.data[p + 2]);
  diff[i] = Math.min(255, d * 3);
}

await sharp(diff, { raw: { width: w, height: h, channels: 1 } })
  .png()
  .toFile(join(DOSSIER, `bouge-y${Y}.png`));

// Les blocs qui ont bougé, en grille de 26 px : assez fin pour distinguer deux
// objets voisins, assez gros pour que le bruit de compression ne compte pas.
const P = 26;
const blocs = [];
for (let by = 0; by < h; by += P) {
  for (let bx = 0; bx < w; bx += P) {
    let somme = 0;
    let pics = 0;
    for (let y = by; y < Math.min(by + P, h); y += 1) {
      for (let x = bx; x < Math.min(bx + P, w); x += 1) {
        const v = diff[y * w + x];
        somme += v;
        if (v > 40) pics += 1;
      }
    }
    if (pics > 12) blocs.push({ x: bx, y: by, force: Math.round(somme / (P * P)) });
  }
}

blocs.sort((u, v) => v.force - u.force);
console.log(`  ${blocs.length} bloc(s) de 26 px ont changé en ${ECART} ms, à y=${Y}\n`);
for (const b of blocs.slice(0, 24)) {
  console.log(`   x=${String(b.x).padStart(3)}  y=${String(b.y).padStart(3)}  force ${b.force}`);
}
console.log(`\n  carte : docs/captures/bouge-y${Y}.png`);
