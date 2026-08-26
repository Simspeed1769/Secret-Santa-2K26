/** Les gestes rares se produisent-ils, et jamais deux à la fois ?
 *  Observe pendant 40 s et note chaque changement. */
import { chromium } from 'playwright';
const BASE = 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
await ctx.addCookies([{ name: 'dev_date', value: '2026-12-20', url: BASE }]);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2500);

// On observe dans la page : un rAF qui note les transformations des copies
// découpées (oreilles, écharpes) et des oiseaux.
const journal = await page.evaluate(() => new Promise((res) => {
  const evenements = [];
  const cibles = () => [...document.querySelectorAll('img[src*="/images/decor/"]')]
    .map((img) => ({ nom: img.getAttribute('src').split('/').pop().replace('.webp', ''), el: img.parentElement }))
    .filter((c) => /lapin|oiseau/.test(c.nom));
  const liste = cibles();
  const dernier = new Map(liste.map((c, i) => [i, '']));
  const t0 = performance.now();
  const boucle = () => {
    const t = performance.now() - t0;
    liste.forEach((c, i) => {
      const tr = getComputedStyle(c.el).transform;
      if (tr !== dernier.get(i) && dernier.get(i) !== '') {
        const prec = evenements[evenements.length - 1];
        if (!prec || prec.nom !== c.nom || t - prec.t > 1200) evenements.push({ nom: c.nom, t: Math.round(t) });
      }
      dernier.set(i, tr);
    });
    if (t < 40000) requestAnimationFrame(boucle);
    else res(evenements);
  };
  requestAnimationFrame(boucle);
}));

console.log(`\n  ${journal.length} geste(s) en 40 s :`);
for (const e of journal) console.log(`   ${String(e.t).padStart(6)} ms · ${e.nom}`);
await nav.close();
