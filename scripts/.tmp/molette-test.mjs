import { chromium } from 'playwright';
import { ouvrir, cliquerTexte, attendre } from './jeu.mjs';

const nav = await chromium.launch();
const { page } = await ouvrir(nav, 22, '2026-12-22');
await cliquerTexte(page, '^Commencer$');
await attendre(900);

const valeur = () => page.evaluate(() => {
  const p = [...document.querySelectorAll('p')].find((n) => /^[\d\s\u202f,]+$/.test((n.textContent ?? '').trim()) && n.className.includes('38px'));
  return p ? p.textContent.trim() : null;
});
const boite = await page.evaluate(() => {
  const el = document.querySelector('.cursor-grab');
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, tx: getComputedStyle(el).transform };
});
console.log('  bande :', JSON.stringify(boite));
console.log('  valeur initiale :', await valeur());

async function lancer(dx) {
  const cy = 1146 / 2; // centre de la molette, en px CSS (mesuré sur la capture)
  const cx = 195;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) {
    await page.mouse.move(cx + (dx * i) / 10, cy);
    await attendre(16);
  }
  await page.mouse.up();
}

await lancer(-120);
for (const t of [0, 200, 400, 900]) {
  await attendre(t === 0 ? 40 : 200);
  console.log(`  +${t} ms : ${await valeur()}`);
}
await nav.close();
