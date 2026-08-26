/**
 * Retirer le fond de planche résiduel des sprites découpés.
 *
 *   npm run nettoyer            (vérifie et corrige)
 *   npm run nettoyer -- --test  (vérifie seulement)
 *
 * Le découpage laissait sur seize dessins — les planches 3 et 4 — un fond
 * **presque** transparent : un alpha de 5 à 16 sur 255, étalé sur tout le
 * rectangle. Invisible à l'œil nu sur un fichier, parfaitement visible à l'écran :
 * chaque objet du sentier traînait derrière lui un rectangle plus sombre que la
 * scène, et le renne avait l'air collé sur un carré.
 *
 * On ne peut pas seuiller brutalement : les bords réellement anti-crénelés
 * passent eux aussi par des valeurs faibles, et un seuil dur leur rendrait leurs
 * escaliers. On applique donc une rampe — en dessous du seuil, rien ; au-dessus,
 * on réétale sur toute la course. Un bord franc reste franc, un fond disparaît.
 *
 * Idempotent : relancer sur des dessins propres ne les change pas.
 */

import sharp from 'sharp';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Sans cela, sharp garde le fichier source ouvert et Windows refuse de le
// réécrire — on relit puis on réécrit le même chemin, à quelques lignes d'écart.
sharp.cache(false);

const TEST = process.argv.includes('--test');

/** Au-dessous, c'est du fond. Le pire résidu mesuré vaut 16 ; 26 laisse de la
 *  marge sans mordre sur un bord, qui passe de 0 à 255 en un ou deux pixels. */
const SEUIL = 26;

const DOSSIERS = [join('public', 'images', 'decor'), join('public', 'images', 'fonds')];

let sales = 0;

for (const dossier of DOSSIERS) {
  for (const fichier of readdirSync(dossier).filter((f) => f.endsWith('.webp')).sort()) {
    const chemin = join(dossier, fichier);
    const { data, info } = await sharp(chemin)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { width, height, channels } = info;
    const coin = (x, y) => data[(y * width + x) * channels + 3];
    const residu = Math.max(
      coin(0, 0),
      coin(width - 1, 0),
      coin(0, height - 1),
      coin(width - 1, height - 1),
    );

    if (residu === 0) continue;
    sales += 1;
    console.log(`  ${fichier.padEnd(24)} fond résiduel alpha ${residu}`);
    if (TEST) continue;

    for (let i = 3; i < data.length; i += channels) {
      const a = data[i];
      data[i] = a <= SEUIL ? 0 : Math.round(((a - SEUIL) * 255) / (255 - SEUIL));
    }

    // On encode en mémoire puis on écrit : passer par un fichier temporaire et un
    // `rename` se heurte au verrou que Windows pose sur la source.
    const encode = await sharp(data, { raw: { width, height, channels } })
      .webp({ quality: 92, alphaQuality: 100 })
      .toBuffer();
    writeFileSync(chemin, encode);
  }
}

if (sales === 0) console.log('  Tous les dessins sont propres.');
else console.log(`\n  ${sales} dessin(s) ${TEST ? 'à nettoyer' : 'nettoyé(s)'}.`);

if (TEST && sales > 0) process.exitCode = 1;
