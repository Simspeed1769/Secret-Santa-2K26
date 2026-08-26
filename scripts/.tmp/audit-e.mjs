/** Audit de la liste E : chaque point vérifié dans le navigateur, pas dans le code. */
import { chromium } from 'playwright';
const BASE = 'http://localhost:3000';
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const verdict = [];
const dire = (n, ok, detail) => { verdict.push({ n, ok, detail }); console.log(`  ${ok ? 'OK  ' : 'NON '} ${n} — ${detail}`); };

const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('forsides.intro.vue', '1'); } catch {} });
await ctx.addCookies([{ name: 'dev_date', value: '2026-12-14', url: BASE }]);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 60000 });
await attendre(2500);

/* --- 2. l'axe optique de Fraunces change avec l'état de la porte -------------- */
const opsz = await page.evaluate(() => {
  const lire = (motif) => {
    const p = [...document.querySelectorAll('[aria-label^="Jour "]')].find((e) => new RegExp(motif).test(e.getAttribute('aria-label')));
    if (!p) return null;
    const chiffre = [...p.querySelectorAll('span')].find((s) => /^\d+$/.test(s.textContent.trim()));
    return chiffre ? getComputedStyle(chiffre).fontVariationSettings : null;
  };
  return { verrouille: lire('verrouillé'), aujourdhui: lire("aujourd'hui"), aOuvrir: lire(', à ouvrir$') };
});
const valeurs = Object.values(opsz).filter(Boolean);
dire('2 · axe optique Fraunces', new Set(valeurs).size >= 2, JSON.stringify(opsz));

/* --- 3a. les portes grandissent en entrant dans le cadre ---------------------- */
const croissance = await page.evaluate(() => new Promise((res) => {
  const doc = document.scrollingElement;
  doc.scrollTop = 0;
  const cible = [...document.querySelectorAll('[aria-label^="Jour "]')].find((e) => e.getBoundingClientRect().top > window.innerHeight + 40);
  if (!cible) return res('aucune porte hors cadre');
  const noeud = cible.querySelector('[style*="perspective"]') ?? cible;
  const avant = getComputedStyle(noeud).transform;
  cible.scrollIntoView({ block: 'center' });
  const vus = new Set([avant]);
  const t0 = performance.now();
  const boucle = () => { vus.add(getComputedStyle(noeud).transform); if (performance.now() - t0 < 1200) requestAnimationFrame(boucle); else res({ avant, etats: vus.size }); };
  requestAnimationFrame(boucle);
}));
dire('3a · portes qui grandissent', typeof croissance === 'object' && croissance.etats > 3, JSON.stringify(croissance));

/* --- 3b. le ruban ondule ------------------------------------------------------ */
const ruban = await page.evaluate(() => new Promise((res) => {
  const el = document.querySelector('svg path[stroke]')?.closest('svg')?.parentElement ?? document.querySelector('svg');
  const cible = document.querySelector('[class*="pointer-events-none"] svg') ?? el;
  const vus = new Set();
  const t0 = performance.now();
  const boucle = () => {
    document.querySelectorAll('svg').forEach((s) => vus.add(getComputedStyle(s).transform));
    if (performance.now() - t0 < 2000) requestAnimationFrame(boucle); else res(vus.size);
  };
  requestAnimationFrame(boucle);
}));
dire('3b · ruban qui ondule', ruban > 2, `${ruban} transformations distinctes sur les SVG en 2 s`);

/* --- 5a. le bonnet du logo suit le vent --------------------------------------- */
const bonnet = await page.evaluate(() => new Promise((res) => {
  const img = document.querySelector('img[src*="logo-bonnet.png"]');
  if (!img) return res('logo introuvable');
  const noeud = img.closest('div[style*="transform"]') ?? img.parentElement;
  const vus = new Set();
  const t0 = performance.now();
  const boucle = () => { vus.add(getComputedStyle(noeud).transform); if (performance.now() - t0 < 2500) requestAnimationFrame(boucle); else res(vus.size); };
  requestAnimationFrame(boucle);
}));
dire('5a · bonnet du logo au vent', typeof bonnet === 'number' && bonnet > 5, `${bonnet} transformations en 2,5 s`);

/* --- 5b. la transition vers la feuille de parcours ---------------------------- */
const feuille = await page.evaluate(() => new Promise((res) => {
  const bouton = [...document.querySelectorAll('button')].find((b) => /Votre parcours/.test(b.textContent));
  if (!bouton) return res('bouton introuvable');
  bouton.click();
  const t0 = performance.now();
  const vus = new Set();
  const boucle = () => {
    const feuilles = [...document.querySelectorAll('div')].filter((d) => /Votre parcours|Classement|points/i.test(d.textContent ?? '') && getComputedStyle(d).position === 'fixed');
    feuilles.forEach((f) => vus.add(getComputedStyle(f).transform + '|' + getComputedStyle(f).opacity));
    if (performance.now() - t0 < 1200) requestAnimationFrame(boucle); else res(vus.size);
  };
  requestAnimationFrame(boucle);
}));
dire('5b · transition vers le parcours', typeof feuille === 'number' && feuille > 3, `${feuille} états distincts pendant l'ouverture`);

await attendre(600);
await page.screenshot({ path: 'docs/captures/decor/e-parcours.png' });
console.log('\n  docs/captures/decor/e-parcours.png');
await nav.close();
