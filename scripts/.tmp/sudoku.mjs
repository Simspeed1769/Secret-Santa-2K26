import { chromium } from 'playwright';
import { ouvrir, photographe, cliquerTexte, cliquerAria, attendre } from './jeu.mjs';

const nav = await chromium.launch();
const { page } = await ouvrir(nav, 12, '2026-12-12');
const capturer = photographe(page, 's');
await cliquerTexte(page, '^Commencer$');
await attendre(1400);

/** Lit la grille : valeurs et cases de départ. */
const lire = () => page.evaluate(() =>
  [...document.querySelectorAll('button[aria-label^="Ligne "]')].map((b) => {
    const m = (b.getAttribute('aria-label') ?? '').match(/, (vide|\d)$/);
    return m ? (m[1] === 'vide' ? 0 : Number(m[1])) : 0;
  }));

const COTE = 6;
const clicCase = (i) => page.evaluate((i) => {
  [...document.querySelectorAll('button[aria-label^="Ligne "]')][i]?.click();
}, i);
const clicChiffre = (n) => cliquerAria(page, `^Poser le ${n}$`);

/** Résout par retour sur trace, pour savoir quoi poser. */
function resoudre(g) {
  const grille = g.slice();
  const ok = (i, v) => {
    const l = (i / COTE) | 0, c = i % COTE;
    for (let k = 0; k < COTE; k += 1) {
      if (grille[l * COTE + k] === v) return false;
      if (grille[k * COTE + c] === v) return false;
    }
    const l0 = ((l / 2) | 0) * 2, c0 = ((c / 3) | 0) * 3;
    for (let dl = 0; dl < 2; dl += 1) for (let dc = 0; dc < 3; dc += 1)
      if (grille[(l0 + dl) * COTE + c0 + dc] === v) return false;
    return true;
  };
  const rec = () => {
    const i = grille.indexOf(0);
    if (i < 0) return true;
    for (let v = 1; v <= COTE; v += 1) {
      if (ok(i, v)) { grille[i] = v; if (rec()) return true; grille[i] = 0; }
    }
    return false;
  };
  return rec() ? grille : null;
}

const depart = await lire();
const solution = resoudre(depart);
if (!solution) { console.log('  grille non resolue'); await nav.close(); process.exit(0); }

/* 1 · un conflit volontaire : on repose sur une case vide un chiffre déjà présent
      sur sa ligne. */
const vide = depart.indexOf(0);
const ligne = (vide / COTE) | 0;
const voisin = depart.findIndex((v, k) => ((k / COTE) | 0) === ligne && v !== 0);
if (voisin >= 0) {
  await clicCase(vide);
  await attendre(300);
  await clicChiffre(depart[voisin]);
  await attendre(90);
  await capturer('conflit-tremblement');
  await attendre(700);
  await clicChiffre(depart[voisin]); // on efface
  await attendre(500);
}

/* 2 · le tampon, sur une case juste. */
await clicCase(vide);
await attendre(250);
await clicChiffre(solution[vide]);
await attendre(70);
await capturer('tampon');
await attendre(700);

/* 3 · remplir une ligne entière pour déclencher l'éclat. */
const cible = 0;
const cases = [];
for (let c = 0; c < COTE; c += 1) cases.push(cible * COTE + c);
const restantes = cases.filter((i) => depart[i] === 0 && i !== vide);
for (let k = 0; k < restantes.length; k += 1) {
  const i = restantes[k];
  await clicCase(i);
  await attendre(220);
  await clicChiffre(solution[i]);
  if (k === restantes.length - 1) {
    await attendre(150);
    await capturer('unite-eclat');
    await attendre(260);
    await capturer('unite-eclat-2');
  }
  await attendre(500);
}
await nav.close();
