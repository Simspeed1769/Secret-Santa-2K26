import { chromium } from 'playwright';
import { ouvrir, photographe, cliquerTexte, attendre } from './jeu.mjs';

const nav = await chromium.launch();
const { page } = await ouvrir(nav, 22, '2026-12-22');
const capturer = photographe(page, 'e');
const pret = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => /^Commencer$/.test(b.textContent ?? '')));
if (!pret) { console.log('  pas de jeu au jour 22'); await nav.close(); process.exit(0); }
await cliquerTexte(page, '^Commencer$');
await attendre(900);
await capturer('molette');

/** Lance la molette d'un geste, pour voir l'inertie. */
async function lancer(dx) {
  const boite = await page.evaluate(() => {
    const el = document.querySelector('.cursor-grab');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  if (!boite) { console.log('  molette introuvable'); return; }
  const cx = 195, cy = boite.y + boite.h / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) {
    await page.mouse.move(cx + (dx * i) / 8, cy, { steps: 1 });
    await attendre(16);
  }
  await page.mouse.up();
}

await lancer(-150);
await attendre(90);
await capturer('molette-inertie');
await attendre(900);
await capturer('molette-posee');

await cliquerTexte(page, 'Valider mon estimation');
await attendre(340);
await capturer('revelation-glisse');
await attendre(420);
await capturer('revelation-barre');
await attendre(900);
await capturer('revelation-complete');
await nav.close();
