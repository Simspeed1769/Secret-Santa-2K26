/** Voir le geste, en images. On tape un sapin et on capture la reponse. */
import { chromium } from 'playwright';
import sharp from 'sharp';

const BASE = 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch();
const c = await b.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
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
// La vue se recentre sur le jour courant ; on descend un peu pour tomber sur un
// groupe de sapins, qui vivent dans la lisiere, en bas du parcours.
await p.evaluate(() => window.scrollTo({ top: 3100, behavior: 'instant' }));
await attendre(700);

const cible = await p.evaluate(() => {
  for (const el of document.querySelectorAll('button[aria-hidden][tabindex="-1"]')) {
    const img = el.parentElement?.querySelector('img[src*="/images/decor/sapin"]');
    if (!img) continue;
    const r = el.getBoundingClientRect();
    if (r.top < 60 || r.bottom > window.innerHeight - 60) continue;
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  }
  return null;
});
if (!cible) {
  console.log('aucun sapin utilisable a l ecran');
  await b.close();
  process.exit(0);
}

const boite = { x: cible.x - 90, y: cible.y - 120, width: 180, height: 220 };
const vignettes = [];
const prendre = async () => {
  vignettes.push(await p.screenshot({ clip: boite }));
};

await prendre();
await p.mouse.move(cible.x, cible.y);
await p.mouse.down();
await p.mouse.up();
for (let i = 0; i < 5; i += 1) {
  await attendre(110);
  await prendre();
}
await b.close();

const W = 300;
const H = Math.round((boite.height / boite.width) * W);
const tuiles = await Promise.all(
  vignettes.map((v) => sharp(v).resize(W, H, { fit: 'fill' }).png().toBuffer()),
);
await sharp({
  create: { width: W * tuiles.length, height: H, channels: 4, background: { r: 8, g: 10, b: 16, alpha: 1 } },
})
  .composite(tuiles.map((t, i) => ({ input: t, left: i * W, top: 0 })))
  .png()
  .toFile('docs/captures/geste-sapin.png');

console.log(`  docs/captures/geste-sapin.png — ${tuiles.length} images, la premiere avant le tap`);
