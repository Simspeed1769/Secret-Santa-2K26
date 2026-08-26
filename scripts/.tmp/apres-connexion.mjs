/** Que se passe-t-il entre le clic de connexion et le calendrier ? */
import { chromium } from 'playwright';
const t0 = Date.now();
const noter = (q) => console.log(`  ${String(Date.now() - t0).padStart(6)} ms · ${q}`);

const nav = await chromium.launch();
const page = await nav.newPage({ viewport: { width: 390, height: 844 } });
const enCours = new Map();
page.on('request', (r) => enCours.set(r, Date.now()));
page.on('requestfinished', (r) => {
  const d = Date.now() - (enCours.get(r) ?? Date.now());
  if (d > 900) console.log(`  ${String(Date.now() - t0).padStart(6)} ms · requête lente ${d} ms : ${r.url().slice(0, 90)}`);
  enCours.delete(r);
});
page.on('requestfailed', (r) => console.log(`         échec : ${r.url().slice(0, 80)} — ${r.failure()?.errorText}`));
page.on('console', (m) => { if (m.type() === 'error') console.log(`         [console] ${m.text().slice(0, 120)}`); });

await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
noter('HTML');
await page.waitForSelector('input[type="password"]', { timeout: 120000 });
noter('formulaire prêt');
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
noter('clic');
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 150000 });
noter('CALENDRIER');
// Ce qui reste en vol
for (const [r, t] of enCours) console.log(`         encore en vol : ${Date.now() - t} ms · ${r.url().slice(0, 90)}`);
await nav.close();
