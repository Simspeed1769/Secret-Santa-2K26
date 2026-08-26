/** Un cadeau sursaute-t-il quand une porte s'ouvre à côté de lui ?
 *  On choisit le couple (cadeau, porte à ouvrir) le plus proche : l'onde a une
 *  portée d'environ 440 px avant de s'éteindre, au-delà elle n'atteint rien. */
import { chromium } from 'playwright';
const BASE = 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
await ctx.addCookies([{ name: 'dev_date', value: '2026-12-24', url: BASE }]);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('    [pageerror] ' + String(e).slice(0, 200)));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2500);

const r = await page.evaluate(() => new Promise((res) => {
  const doc = document.scrollingElement;
  const abs = (el) => { const b = el.getBoundingClientRect(); return { x: b.x + doc.scrollLeft + b.width / 2, y: b.y + doc.scrollTop + b.height / 2 }; };
  const cadeaux = [...document.querySelectorAll('img[src*="/images/decor/cadeau"], img[src*="/images/decor/canne"]')];
  const portes = [...document.querySelectorAll('[aria-label*="à ouvrir"]')];
  if (!cadeaux.length || !portes.length) return res({ erreur: `cadeaux ${cadeaux.length}, portes ${portes.length}` });

  let meilleur = null;
  for (const c of cadeaux) for (const p of portes) {
    const a = abs(c), b = abs(p);
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (!meilleur || d < meilleur.d) meilleur = { c, p, d };
  }
  meilleur.p.scrollIntoView({ block: 'center' });

  setTimeout(() => {
    const noeud = meilleur.c.parentElement;
    const vus = new Set([getComputedStyle(noeud).transform]);
    meilleur.p.click();
    const t0 = performance.now();
    const boucle = () => {
      vus.add(getComputedStyle(noeud).transform);
      if (performance.now() - t0 < 2600) requestAnimationFrame(boucle);
      else res({
        cadeau: meilleur.c.getAttribute('src').split('/').pop(),
        porte: meilleur.p.getAttribute('aria-label'),
        distance: Math.round(meilleur.d),
        transformationsDistinctes: vus.size,
      });
    };
    requestAnimationFrame(boucle);
  }, 800);
}));
console.log('  ', JSON.stringify(r));
await nav.close();
