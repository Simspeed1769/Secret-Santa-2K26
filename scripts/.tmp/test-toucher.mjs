/** Le toucher du décor répond-il vraiment ?
 *
 *  On repère un sapin, on capture, on tape dessus, on recapture, et on compare.
 *  Un décor « tapable » qui ne bouge pas au doigt est pire que pas de décor
 *  tapable du tout : il apprend à l'utilisateur que rien ne répond.
 */
import { chromium } from 'playwright';
import sharp from 'sharp';

const BASE = 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch();
const c = await b.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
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

// Combien de cibles tactiles, et de quelle taille ?
const cibles = await p.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('button[aria-hidden][tabindex="-1"]')) {
    const r = el.getBoundingClientRect();
    const img = el.parentElement?.querySelector('img[src*="/images/decor/"]');
    out.push({
      nom: img?.getAttribute('src')?.split('/').pop() ?? '?',
      w: Math.round(r.width),
      h: Math.round(r.height),
      x: Math.round(r.x + r.width / 2),
      y: Math.round(r.y + r.height / 2),
      visible: r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < 390,
    });
  }
  return out;
});

const trop = cibles.filter((c) => c.w < 44 || c.h < 44);
console.log(`  ${cibles.length} cibles tactiles`);
console.log(`  sous 44 px : ${trop.length}${trop.length ? ' — ' + trop.map((c) => c.nom).join(', ') : ''}`);

// On cherche un sapin visible : c'est la réaction la plus lisible sur image.
const cible = cibles.find((c) => c.visible && c.nom.startsWith('sapin'));
if (!cible) {
  console.log('  aucun sapin a l ecran, rien a tester');
  await b.close();
  process.exit(0);
}
console.log(`  cible : ${cible.nom} en ${cible.x},${cible.y}`);

// **A la souris**, pas au tactile : c'est ainsi que le commanditaire teste, et un
// gestionnaire qui n'ecouterait que le tactile passerait ce test au doigt tout en
// restant muet au pointeur.
const avant = await p.screenshot();
await p.mouse.move(cible.x, cible.y);
await p.mouse.down();
await attendre(60);
await p.mouse.up();
// Le delestage dure 1,1 s ; on regarde a mi-chemin.
await attendre(260);
const apres = await p.screenshot();
await b.close();

const lire = async (buf) => {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const A = await lire(avant);
const B = await lire(apres);

// On ne compare que le voisinage du sapin : ailleurs, la neige tombe de toute
// facon et ferait passer n'importe quel test.
const x0 = Math.max(0, cible.x - 70);
const x1 = Math.min(A.w, cible.x + 70);
const y0 = Math.max(0, cible.y - 90);
const y1 = Math.min(A.h, cible.y + 90);
let change = 0;
for (let y = y0; y < y1; y += 1) {
  for (let x = x0; x < x1; x += 1) {
    const i = (y * A.w + x) * 3;
    const d =
      Math.abs(A.data[i] - B.data[i]) +
      Math.abs(A.data[i + 1] - B.data[i + 1]) +
      Math.abs(A.data[i + 2] - B.data[i + 2]);
    if (d > 26) change += 1;
  }
}
const surface = (x1 - x0) * (y1 - y0);
console.log(`  pixels changes autour du sapin : ${change} / ${surface}`);
console.log(change > 60 ? '  VERDICT : il repond.' : '  VERDICT : rien ne bouge.');
