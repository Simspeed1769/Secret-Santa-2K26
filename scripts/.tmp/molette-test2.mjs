import { chromium } from 'playwright';
import { ouvrir, cliquerTexte, attendre } from './jeu.mjs';

const nav = await chromium.launch();
const { page } = await ouvrir(nav, 22, '2026-12-22');
await cliquerTexte(page, '^Commencer$');
await attendre(900);

const tx = () => page.evaluate(() => getComputedStyle(document.querySelector('.cursor-grab')).transform);
console.log('  avant     :', await tx());
const cy = 573, cx = 195;
await page.mouse.move(cx, cy);
console.log('  survol    :', await tx());
await page.mouse.down();
await attendre(30);
console.log('  down      :', await tx());
await page.mouse.move(cx - 30, cy);
await attendre(30);
console.log('  -30       :', await tx());
await page.mouse.move(cx - 90, cy);
await attendre(30);
console.log('  -90       :', await tx());
await page.mouse.up();
await attendre(600);
console.log('  up +600   :', await tx());
await nav.close();
