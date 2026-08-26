import { chromium } from 'playwright';

const BASE = 'http://localhost:3000';
const sortie = process.argv[2];
const nav = await chromium.launch();
const ctx = await nav.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'fr-FR',
  timezoneId: 'Europe/Paris',
});
await ctx.addInitScript(() => {
  try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {}
});
await ctx.addCookies([{ name: 'dev_date', value: '2026-12-05', url: BASE }]);
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForTimeout(14000);
console.log('TEXTE', (await page.evaluate(() => document.body.innerText)).slice(0, 300));
const portes = await page.evaluate(() =>
  [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).filter((l) => /^Jour/.test(l)).slice(0, 6),
);
console.log('PORTES', portes);
await page.screenshot({ path: sortie + '/sonde-01.png' });
await nav.close();
