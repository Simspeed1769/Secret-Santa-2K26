/**
 * Découpe une planche de fond de zone en ses deux bandes d'horizon.
 *
 *   npm run bande -- assets/planches/planche-9.png
 *   npm run bande                                    (les quatre d'un coup)
 *
 * Une planche de zone contient deux bandes empilées : la lointaine en haut, la
 * proche en bas. Elles ne se découpent **pas** avec `npm run decoupe` — ce script
 * cherche des couloirs de fond magenta entre des objets, et une bande de paysage
 * n'a ni fond magenta, ni voisins.
 *
 * ------------------------------------------------------------------------------
 * 1. TROUVER LES DEUX BANDES — sans couper à mi-hauteur
 *
 * On ne divise pas en deux moitiés égales, bien que le prompt l'ait demandé : sur
 * la planche 11, la bande du bas commence huit pixels **avant** le milieu, et une
 * coupe à mi-hauteur lui rognait sa crête. On cherche donc les plages de lignes
 * réellement couvertes, et l'on prend les deux plus grandes.
 *
 * 2. RETIRER LE VOILE — la frange de couleur des bords
 *
 * Le générateur laisse autour des crêtes un liseré cyan franc : des pixels de
 * bord dont la couleur a été extrapolée hors de la palette. Invisible sur fond
 * noir dans l'aperçu, il devient un halo turquoise dès qu'on pose la bande sur le
 * ciel bordeaux.
 *
 * On ne peut pas le seuiller par l'alpha : ces pixels sont parfois très opaques.
 * On le traite par la **saturation** — un lointain nocturne est par construction
 * désaturé, et tout pixel dont l'écart entre canaux dépasse le seuil est donc un
 * artefact, quelle que soit son opacité. On ramène l'écart au seuil sans toucher
 * à la luminance : la crête garde sa forme et perd son néon.
 *
 * 3. NETTOYER L'ALPHA — même rampe que pour les objets
 *
 * Le halo très faible qui traîne autour du dessin est retiré par une rampe, pas
 * par un seuil dur : un seuil rendrait leurs escaliers aux bords anti-crénelés.
 */

import sharp from 'sharp';
import { readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

sharp.cache(false);

/** Le nom de zone porté par chaque numéro de planche. */
const ZONES = { 9: 'lisiere', 10: 'clairiere', 11: 'montee', 12: 'hauteurs' };

/** En dessous, c'est du halo. */
const SEUIL_ALPHA = 26;

/** Écart maximal entre deux canaux. Un lointain nocturne est désaturé ; au-delà,
 *  c'est la frange du générateur. Relevé sur les quatre planches : le corps des
 *  bandes plafonne autour de 55, la frange monte à 255. */
const ECART_MAX = 72;

/** Une ligne est « couverte » si plus de deux pour cent de ses pixels se voient. */
const COUVERTURE = 0.02;

const args = process.argv.slice(2);
const sec = args.includes('--sec');
const fichiers = args.filter((a) => !a.startsWith('--'));
const cibles = fichiers.length
  ? fichiers
  : readdirSync(join('assets', 'planches'))
      .filter((f) => /^planche-(9|1[012])\.png$/.test(f))
      .map((f) => join('assets', 'planches', f));

for (const chemin of cibles) {
  const numero = Number(basename(chemin).match(/planche-(\d+)/)?.[1]);
  const zone = ZONES[numero];
  if (!zone) {
    console.error(`  ${chemin} : numéro ${numero} inconnu (9 à 12 attendus).`);
    continue;
  }

  const { data, info } = await sharp(chemin).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;

  /* --- les deux plages ------------------------------------------------- */
  const plages = [];
  let debut = -1;
  for (let y = 0; y <= h; y += 1) {
    let vus = 0;
    if (y < h) for (let x = 0; x < w; x += 1) if (data[(y * w + x) * c + 3] > 24) vus += 1;
    const couvert = y < h && vus / w > COUVERTURE;
    if (couvert && debut < 0) debut = y;
    if (!couvert && debut >= 0) {
      if (y - debut > 12) plages.push([debut, y - 1]);
      debut = -1;
    }
  }
  plages.sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  const deux = plages.slice(0, 2).sort((a, b) => a[0] - b[0]);
  if (deux.length !== 2) {
    console.error(`  ${chemin} : ${plages.length} bande(s) trouvée(s), 2 attendues.`);
    continue;
  }

  console.log(`${basename(chemin)} → ${zone}`);

  for (const [rang, [haut, bas]] of deux.entries()) {
    const nom = rang === 0 ? `${zone}-loin` : `${zone}-pres`;
    const hauteur = bas - haut + 1;
    const bande = Buffer.alloc(w * hauteur * 4);

    let franges = 0;
    for (let y = 0; y < hauteur; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const s = ((y + haut) * w + x) * c;
        const d = (y * w + x) * 4;
        let [r, g, b] = [data[s], data[s + 1], data[s + 2]];
        const a = data[s + 3];

        // La désaturation : on ramène l'écart entre canaux sous le seuil, en
        // conservant la moyenne — donc la luminance, donc la forme.
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        if (mx - mn > ECART_MAX) {
          franges += 1;
          const moyenne = (r + g + b) / 3;
          const k = ECART_MAX / (mx - mn);
          r = Math.round(moyenne + (r - moyenne) * k);
          g = Math.round(moyenne + (g - moyenne) * k);
          b = Math.round(moyenne + (b - moyenne) * k);
        }

        bande[d] = r;
        bande[d + 1] = g;
        bande[d + 2] = b;
        bande[d + 3] =
          a <= SEUIL_ALPHA ? 0 : Math.round(((a - SEUIL_ALPHA) * 255) / (255 - SEUIL_ALPHA));
      }
    }

    const part = Math.round((franges / (w * hauteur)) * 100);
    console.log(`   ${nom.padEnd(18)} ${w}×${hauteur}  frange corrigée : ${part} %`);
    if (sec) continue;

    const sortie = join('public', 'images', 'fonds', `${nom}.webp`);
    const encode = await sharp(bande, { raw: { width: w, height: hauteur, channels: 4 } })
      .webp({ quality: 90, alphaQuality: 100 })
      .toBuffer();
    writeFileSync(sortie, encode);
  }
}

console.log(sec ? '\nEssai à blanc — rien écrit.' : '\nÉcrit dans public/images/fonds/.');
