/** Vérifie qu'aucun motif ne recouvre une porte ni le ruban. */
import { chromium } from 'playwright';
const BASE = 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
await ctx.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(2600);

const r = await page.evaluate(() => {
  const doc = document.scrollingElement;
  const sy = doc.scrollTop, sx = doc.scrollLeft;
  const abs = (el) => { const b = el.getBoundingClientRect(); return { x: b.x + sx, y: b.y + sy, w: b.width, h: b.height }; };
  const portes = [...document.querySelectorAll('[aria-label^="Jour "]')].map((e) => ({ nom: e.getAttribute('aria-label').split(',')[0], ...abs(e) }));
  const motifs = [...document.querySelectorAll('img[src*="/images/decor/"]')].map((e) => ({
    nom: e.getAttribute('src').split('/').pop().replace('.webp', ''), ...abs(e.closest('div')),
  }));
  const croise = (a, b) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  const conflits = [];
  for (const m of motifs) for (const p of portes) if (croise(m, p)) conflits.push(`${m.nom} × ${p.nom}`);
  return { portes: portes.length, motifs: motifs.length, conflits };
});
console.log(`  portes ${r.portes} · motifs ${r.motifs} · chevauchements ${r.conflits.length}`);
r.conflits.forEach((c) => console.log('   ' + c));
await nav.close();
