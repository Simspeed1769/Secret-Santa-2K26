/** Mesure le framerate sur le sentier : au repos, puis en défilant. */
import { chromium } from 'playwright';
const BASE = 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

const nav = await chromium.launch();
const ctx = await nav.newContext({ ...(process.env.REDUIT ? { reducedMotion: 'reduce' } : {}), viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
await ctx.addCookies([{ name: 'dev_date', value: process.argv[3] ?? '2026-12-14', url: BASE }]);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
await attendre(3000);

/** Compte les frames réellement peintes pendant `ms`. */
async function mesurer(ms, pendant) {
  const debut = page.evaluate((ms) => new Promise((res) => {
    let n = 0; const t0 = performance.now();
    const boucle = () => { n += 1; if (performance.now() - t0 < ms) requestAnimationFrame(boucle); else res({ n, ms: performance.now() - t0 }); };
    requestAnimationFrame(boucle);
  }), ms);
  if (pendant) await pendant();
  const r = await debut;
  return (r.n / r.ms) * 1000;
}

const repos = await mesurer(2500);
const defile = await mesurer(2500, async () => {
  for (let i = 0; i < 22; i += 1) { await page.mouse.wheel(0, 160); await attendre(100); }
});
console.log(`  ${process.argv[2] ?? 'mesure'} — repos ${repos.toFixed(1)} fps · défilement ${defile.toFixed(1)} fps`);
await nav.close();
