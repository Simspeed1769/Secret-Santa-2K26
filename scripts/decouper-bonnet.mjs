/**
 * Sépare le bonnet du logo en parties animables.
 *
 *   npm run bonnet
 *
 * L'intro pose le bonnet sur l'anneau. Tant qu'il est **une seule image**, il se
 * pose d'un bloc : tout arrive au même instant, et un objet dont toutes les parties
 * arrivent ensemble ne pèse rien. C'est le décalage entre elles — le corps qui
 * touche, la fourrure qui se comprime, la pointe qui fouette, le pompon qui prend
 * son pendule — qui sépare une animation d'un déplacement.
 *
 * Il faut donc quatre calques. Le pompon en est déjà un
 * (`logo-bonnet-pompon.png`) ; ce script produit les trois autres à partir de
 * `logo-bonnet-chapeau.png`, sans jamais le redessiner.
 *
 * ------------------------------------------------------------------------------
 * SÉPARER — par la couleur, puis par l'abscisse
 *
 * Le bonnet n'a que deux matières, et elles ne se ressemblent pas : le drap rouge
 * et la fourrure blanche. Un pixel appartient à la fourrure s'il est clair et
 * désaturé, au drap sinon. Aucune tolérance à régler, aucun seuil à deviner : les
 * deux nuages de couleurs sont à l'opposé l'un de l'autre.
 *
 * Le drap, lui, se coupe en deux à l'abscisse : à gauche le corps — le dôme qui
 * porte —, à droite la pointe qui retombe vers le pompon. C'est une coupe
 * arbitraire, et elle n'a pas besoin d'être autre chose : ce qui compte est que la
 * pointe contienne tout ce qui doit fouetter.
 *
 * RECOUVRIR — pour qu'aucun joint ne s'ouvre
 *
 * Deux calques qui se touchent exactement laissent voir le fond dès qu'ils bougent
 * l'un par rapport à l'autre, et c'est précisément ce qu'on va leur demander. On
 * fait donc **déborder** chaque partie de quelques pixels dans sa voisine. Les
 * calques étant opaques et empilés dans l'ordre du dessin, le recouvrement ne se
 * voit pas — c'est le manque qui se verrait.
 */

import { existsSync } from 'node:fs';

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error("sharp est introuvable. Il arrive normalement avec Next ; sinon : npm i -D sharp");
  process.exit(1);
}

const SOURCE = 'public/logo-bonnet-chapeau.png';

if (!existsSync(SOURCE)) {
  console.error(`Fichier introuvable : ${SOURCE}`);
  process.exit(1);
}

/** Abscisse de la coupe entre le corps et la pointe, en fraction de l'image. */
const COUPE = 0.6;
/** Recouvrement de part et d'autre de la coupe, en fraction de l'image. */
const CHEVAUCHEMENT = 0.03;
/** Dilatation de la fourrure vers le drap, en pixels. */
const DEBORD = 3;

const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;

/** Fourrure : clair et désaturé. Drap : tout le reste. */
function estFourrure(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max > 168 && max - min < 52;
}

const fourrure = new Uint8Array(W * H);
const drap = new Uint8Array(W * H);

for (let p = 0; p < W * H; p += 1) {
  const i = p * 4;
  if (data[i + 3] < 8) continue;
  if (estFourrure(data[i], data[i + 1], data[i + 2])) fourrure[p] = 1;
  else drap[p] = 1;
}

/** Dilate un masque de `n` pixels, en croix. Assez pour fermer un joint, trop peu
 *  pour déformer une silhouette. */
function dilater(masque, n) {
  let courant = masque;
  for (let k = 0; k < n; k += 1) {
    const suivant = new Uint8Array(W * H);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const p = y * W + x;
        if (
          courant[p] ||
          (x > 0 && courant[p - 1]) ||
          (x < W - 1 && courant[p + 1]) ||
          (y > 0 && courant[p - W]) ||
          (y < H - 1 && courant[p + W])
        ) {
          suivant[p] = 1;
        }
      }
    }
    courant = suivant;
  }
  return courant;
}

const fourrureLarge = dilater(fourrure, DEBORD);

const xCoupe = Math.round(W * COUPE);
const marge = Math.round(W * CHEVAUCHEMENT);

/** Écrit un calque : les pixels de la source retenus par `garde`, le reste vide. */
async function ecrire(nom, garde) {
  const sortie = Buffer.alloc(W * H * 4, 0);
  let n = 0;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const p = y * W + x;
      if (data[p * 4 + 3] < 8) continue;
      if (!garde(x, y, p)) continue;
      const i = p * 4;
      sortie[i] = data[i];
      sortie[i + 1] = data[i + 1];
      sortie[i + 2] = data[i + 2];
      sortie[i + 3] = data[i + 3];
      n += 1;
    }
  }
  const chemin = `public/${nom}.png`;
  await sharp(sortie, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(chemin);
  console.log(`  ${chemin} — ${n} pixels`);
  return n;
}

console.log(`\nBonnet — ${SOURCE} · ${W} × ${H}\n`);

// Le corps : le drap à gauche de la coupe, en débordant vers la droite.
await ecrire('logo-bonnet-corps', (x, _y, p) => drap[p] && x < xCoupe + marge);
// La pointe : le drap à droite, en débordant vers la gauche.
await ecrire('logo-bonnet-pointe', (x, _y, p) => drap[p] && x >= xCoupe - marge);
// La fourrure, dilatée : c'est elle qu'on pose par-dessus, donc c'est elle qui
// doit mordre sur le drap et non l'inverse.
await ecrire('logo-bonnet-fourrure', (_x, _y, p) => fourrureLarge[p]);

console.log('\nTrois calques écrits. Le pompon reste `logo-bonnet-pompon.png`.\n');
