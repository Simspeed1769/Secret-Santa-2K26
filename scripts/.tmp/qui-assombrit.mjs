/** Qui peint le bandeau sombre en haut de l'ecran, sur la neige ? */
import { chromium } from 'playwright';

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
await attendre(2500);
await p.evaluate(() => window.scrollTo({ top: 1700, behavior: 'instant' }));
await attendre(500);
// `elementsFromPoint` ignore ce qui est en `pointer-events: none`, c'est-a-dire
// tout le decor. On le rend cliquable le temps de la sonde.
await p.addStyleTag({ content: '* { pointer-events: auto !important; }' });
await attendre(200);

console.log(
  await p.evaluate(() => {
    const lignes = [];
    const decrire = (el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return (
        `${el.tagName.toLowerCase()}.${(el.className || '').toString().slice(0, 46)}` +
        `  pos=${cs.position} z=${cs.zIndex}` +
        `  boite=${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}` +
        `  bg=${cs.backgroundImage.slice(0, 60)}`
      );
    };
    // Ce qui se trouve sous le point (195, 30) : en plein dans le bandeau sombre.
    for (const el of document.elementsFromPoint(195, 30)) lignes.push(decrire(el));
    lignes.push('--- et a (195, 500), en pleine neige ---');
    for (const el of document.elementsFromPoint(195, 500)) lignes.push(decrire(el));

    // Le sol : ou commence-t-il vraiment a l'ecran ?
    const sol = [...document.querySelectorAll('div')].find((d) =>
      getComputedStyle(d).backgroundImage.includes('linear-gradient') &&
      getComputedStyle(d).backgroundImage.includes('rgb(168, 184, 204)'),
    );
    if (sol) {
      const r = sol.getBoundingClientRect();
      lignes.push(`--- le sol : y=${Math.round(r.y)} hauteur=${Math.round(r.height)}`);
    } else lignes.push('--- le sol : introuvable');
    return lignes.join('\n');
  }),
);
await b.close();
