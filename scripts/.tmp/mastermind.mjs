import { chromium } from 'playwright';
import { ouvrir, photographe, cliquerTexte, attendre } from './jeu.mjs';

const nav = await chromium.launch();
const { page } = await ouvrir(nav, 5, '2026-12-05');
const capturer = photographe(page, 'm');
await cliquerTexte(page, '^Commencer$');
await attendre(900);

const palette = (i) => page.evaluate((i) => {
  const c = [...document.querySelectorAll('button[aria-label]')].filter((b) =>
    /^(Rouge|Ambre|Or|Givre|Neige|Bordeaux),/.test(b.getAttribute('aria-label') ?? ''));
  c[i]?.click();
}, i);

for (let essai = 0; essai < 3; essai += 1) {
  for (let pion = 0; pion < 4; pion += 1) {
    await palette((pion + essai) % 6);
    if (essai === 0 && pion === 1) { await attendre(60); await capturer('pion-tombe'); }
    await attendre(220);
  }
  if (essai === 0) await capturer('ligne-composee');
  await cliquerTexte(page, 'Proposer');
  if (essai === 1) {
    await attendre(230); await capturer('indice-1');
    await attendre(300); await capturer('indice-2');
    await attendre(300); await capturer('indice-3');
  }
  await attendre(1400);
}
await capturer('historique');

// On épuise les essais pour atteindre l'écran de fin et la solution qui se retourne.
for (let essai = 0; essai < 9; essai += 1) {
  const fini = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /Valider la case/.test(b.textContent ?? '')));
  if (fini) break;
  for (let pion = 0; pion < 4; pion += 1) { await palette(pion % 6); await attendre(130); }
  await cliquerTexte(page, 'Proposer');
  await attendre(1300);
}
await attendre(600);
await capturer('solution-retournement');
await attendre(1200);
await capturer('solution-revelee');
await nav.close();
