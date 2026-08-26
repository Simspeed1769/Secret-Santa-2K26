/** Le sol et l'horizon debordent-ils vraiment jusqu'aux bords, en 1440 ?
 *
 *  On capture, puis on releve la couleur des colonnes extremes : si un bord
 *  vertical existe, la colonne du bord differe nettement de celle qui la suit.
 */
import { chromium } from 'playwright';
import sharp from 'sharp';

const BASE = 'http://localhost:3000';
const L = Number(process.argv[2] ?? 1440);
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch();
const c = await b.newContext({
  viewport: { width: L, height: 900 },
  deviceScaleFactor: 1,
  locale: 'fr-FR',
  timezoneId: 'Europe/Paris',
});
await c.addInitScript(() => {
  try {
    sessionStorage.setItem('forsides.intro.vue', '1');
  } catch {}
});
await c.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);

const p = await c.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await p.getByLabel('Adresse e-mail').fill('alice@forsides.com');
await p.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await p.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await p.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2600);
await p.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
await attendre(700);

const fichier = `docs/captures/bureau-${L}.png`;
await p.screenshot({ path: fichier });
const debordement = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
await b.close();

const { data, info } = await sharp(fichier).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const px = (x, y) => {
  const i = (y * info.width + x) * 3;
  return [data[i], data[i + 1], data[i + 2]];
};
const ecart = (a, b2) => Math.abs(a[0] - b2[0]) + Math.abs(a[1] - b2[1]) + Math.abs(a[2] - b2[2]);

// On balaie la hauteur et l'on cherche la plus grosse marche entre deux colonnes
// voisines. Un bord vertical se voit exactement comme cela.
let pire = { x: 0, y: 0, d: 0 };
for (let y = 40; y < info.height - 40; y += 7) {
  for (let x = 1; x < info.width - 1; x += 1) {
    const d = ecart(px(x - 1, y), px(x + 1, y));
    if (d > pire.d) pire = { x, y, d };
  }
}

console.log(`  ${fichier}  ${info.width}x${info.height}`);
console.log(`  debordement horizontal du document : ${debordement} px`);
console.log(`  plus forte marche entre deux colonnes : ${pire.d} en x=${pire.x} y=${pire.y}`);
console.log(
  pire.x < 24 || pire.x > info.width - 24
    ? '  ATTENTION : la marche est au bord de la fenetre.'
    : '  La marche la plus forte est au milieu (le ruban ou une porte), pas au bord.',
);
