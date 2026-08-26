import { chromium } from 'playwright';
import { ouvrir, photographe, cliquerTexte, cliquerAria, attendre } from './jeu.mjs';

const nav = await chromium.launch();
const { page } = await ouvrir(nav, 19, '2026-12-19');
const capturer = photographe(page, 'c');
await cliquerTexte(page, '^Commencer$');
await attendre(900);
await capturer('depart');

/** Résout l'opération affichée, en lisant l'ardoise. */
async function operation() {
  return page.evaluate(() => {
    const p = [...document.querySelectorAll('p')].find((n) => /^\d+\s*[+−×]\s*\d+$/.test((n.textContent ?? '').trim()));
    return p ? p.textContent.trim() : null;
  });
}
function resoudre(texte) {
  const [, a, op, b] = texte.match(/^(\d+)\s*([+−×])\s*(\d+)$/);
  const x = Number(a), y = Number(b);
  return op === '+' ? x + y : op === '−' ? x - y : x * y;
}

for (let tour = 0; tour < 7; tour += 1) {
  const texte = await operation();
  if (!texte) { console.log('  ardoise illisible'); break; }
  const r = String(resoudre(texte));
  console.log(`  ${texte} = ${r}`);
  for (let i = 0; i < r.length; i += 1) {
    await cliquerAria(page, `^${r[i]}$`);
    if (tour === 1 && i === 0) { await attendre(70); await capturer('chiffre-tombe'); }
    await attendre(180);
  }
  // La validation est automatique dès que la longueur est atteinte.
  if (tour === 2) { await attendre(60); await capturer('gerbe-or'); }
  if (tour === 4) { await attendre(120); await capturer('operation-glisse'); }
  await attendre(700);
}
await capturer('flamme-serie');
await nav.close();
