/**
 * Pellicule de l'intro — une image toutes les N millisecondes.
 *
 *   npm run intro                       (0 → 1500 ms, pas de 200 ms)
 *   npm run intro -- --fin=4000 --pas=250
 *   npm run intro -- --reduced
 *
 * Sert à vérifier qu'il n'y a **aucune discontinuité** : deux images voisines
 * doivent se suivre, jamais se remplacer. Une planche de contact est le seul
 * moyen honnête de juger cela — une vidéo passe trop vite pour qu'on voie un
 * raccord d'une seule frame.
 *
 * Le temps est mesuré **dans la page**, jamais depuis le script. Attendre `t`
 * millisecondes après le retour d'un `waitForSelector` compte le trajet
 * aller-retour du protocole en plus de l'animation : la première version de ce
 * script décalait la pellicule de quatre cents millisecondes, et montrait le
 * bonnet posé à 1400 ms alors qu'il ne tombe qu'à 1800.
 *
 * On pose donc un repère dans la page — le `performance.now()` de la première
 * image où le halo existe, c'est-à-dire celle où Motion démarre — et l'on attend
 * que la page elle-même déclare le temps écoulé.
 */

import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const t = args.find((a) => a.startsWith(`--${n}=`));
  return t ? Number(t.slice(n.length + 3)) : d;
};
const REDUIT = args.includes('--reduced');
const BASE = 'http://localhost:3000';
const DEBUT = opt('debut', 0);
const FIN = opt('fin', 1500);
const PAS = opt('pas', 200);
const DOSSIER = join('docs', 'captures', REDUIT ? 'intro-reduit' : 'intro');

rmSync(DOSSIER, { recursive: true, force: true });
mkdirSync(DOSSIER, { recursive: true });

const nav = await chromium.launch();

for (let t = DEBUT; t <= FIN; t += PAS) {
  const ctx = await nav.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    reducedMotion: REDUIT ? 'reduce' : 'no-preference',
  });
  // Le repère est posé avant toute navigation : la première image utile ne doit
  // pas pouvoir passer pendant qu'on installe la sonde.
  await ctx.addInitScript(() => {
    window.__zero = null;
    const guetter = () => {
      if (window.__zero == null && document.querySelector('.halo-rouge')) {
        window.__zero = performance.now();
      }
      if (window.__zero == null) requestAnimationFrame(guetter);
    };
    requestAnimationFrame(guetter);
  });

  const page = await ctx.newPage();
  // L'intro ne joue qu'une fois par session : on repart d'une session vierge à
  // chaque pas, sinon on ne photographierait que le premier.
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    (ms) => window.__zero != null && performance.now() - window.__zero >= ms,
    t,
    { polling: 'raf', timeout: 20000 },
  );
  await page.screenshot({ path: join(DOSSIER, `${String(t).padStart(4, '0')}ms.png`), clip: { x: 15, y: 210, width: 360, height: 360 } });
  await ctx.close();
  process.stdout.write(`  ${t} ms\n`);
}

await nav.close();

/* ------------------------------------------------------- planche de contact ---
 * Les images séparées ne servent à rien tant qu'on ne peut pas les confronter :
 * une discontinuité se voit dans l'écart entre deux vignettes voisines, jamais
 * dans une vignette isolée. */
const vignettes = readdirSync(DOSSIER).filter((n) => n.endsWith('.png')).sort();
const V = 240;
const COLS = 4;
const MARGE = 10;
const LEGENDE = 22;
const RANGS = Math.ceil(vignettes.length / COLS);
const L = COLS * V + (COLS + 1) * MARGE;
const H = RANGS * (V + LEGENDE) + (RANGS + 1) * MARGE;

const couches = [];
for (let i = 0; i < vignettes.length; i += 1) {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  const x = MARGE + c * (V + MARGE);
  const y = MARGE + r * (V + LEGENDE + MARGE);
  couches.push({ input: await sharp(join(DOSSIER, vignettes[i])).resize(V, V).png().toBuffer(), left: x, top: y });
  couches.push({
    input: Buffer.from(
      `<svg width="${V}" height="${LEGENDE}"><text x="2" y="16" fill="#D4AF6A" font-size="14" font-family="monospace">${vignettes[i].replace('.png', '')}</text></svg>`,
    ),
    left: x,
    top: y + V,
  });
}

const planche = `${DOSSIER}-pellicule.png`;
await sharp({ create: { width: L, height: H, channels: 4, background: { r: 11, g: 18, b: 32, alpha: 1 } } })
  .composite(couches)
  .png()
  .toFile(planche);

console.log('');
console.log(`${DOSSIER}/`);
console.log(planche);
