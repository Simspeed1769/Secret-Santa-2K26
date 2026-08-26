/** Qui bouge, qui ne bouge pas. Lit la matrice de transformation de chaque motif
 *  à deux instants et compare. La règle du projet est explicite : rochers,
 *  congères, barrière, portail, cadeaux, canne, panneaux, poteaux = immobiles. */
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

const releve = () => page.evaluate(() =>
  [...document.querySelectorAll('img[src*="/images/decor/"]')].map((img) => {
    const nom = img.getAttribute('src').split('/').pop().replace('.webp', '');
    // Le nœud animé est le parent direct de l'image (ou son grand-parent).
    const t = [img.parentElement, img.parentElement?.parentElement]
      .filter(Boolean)
      .map((e) => getComputedStyle(e).transform)
      .join('|');
    return { nom, t };
  }));

const a = await releve();
await attendre(2200);
const b = await releve();

const bouge = new Map();
for (let i = 0; i < a.length; i += 1) {
  if (!b[i] || a[i].nom !== b[i].nom) continue;
  const change = a[i].t !== b[i].t;
  if (!bouge.has(a[i].nom)) bouge.set(a[i].nom, change);
  else bouge.set(a[i].nom, bouge.get(a[i].nom) || change);
}
const IMMOBILES = ['rocher', 'rochers-trois', 'congere', 'barriere', 'portillon', 'cadeau-bordeaux', 'cadeau-neige', 'cadeaux-pile', 'canne', 'panneau', 'panneau-fleche', 'poteau', 'poteau-anneau'];
console.log('\n  qui bouge :');
for (const [nom, change] of [...bouge].sort()) {
  const attendu = IMMOBILES.includes(nom) ? false : true;
  const verdict = change === attendu ? '' : change ? '  ← NE DEVRAIT PAS BOUGER' : '  ← DEVRAIT BOUGER';
  console.log(`   ${nom.padEnd(20)} ${change ? 'bouge ' : 'fixe  '}${verdict}`);
}
await nav.close();
