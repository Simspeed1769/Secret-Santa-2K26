/** Reconstitution de l'anneau entier, dans le cadre du logo coiffé.
 *
 *  L'intro montre l'anneau se former, puis le bonnet s'y poser. Encore faut-il
 *  que les deux soient **dans le même repère** — et ils ne l'étaient pas.
 *
 *  Le bonnet est découpé de `logo-bonnet.png` : il occupe `118,26 → 481,259` dans
 *  un cadre de 512. L'anneau plein, lui, venait de l'ancien dépôt et remplissait
 *  son propre fichier de 360 × 360. Affichés à la même taille, le bonnet flottait
 *  quelque part au-dessus d'un anneau qui n'était pas le sien : d'où l'impression
 *  qu'il ne se posait pas, et qu'on voyait le logo changer.
 *
 *  La géométrie du vrai cercle se déduit de l'anneau découpé : ses bords gauche,
 *  droit et bas sont ceux de l'anneau entier, seul l'arc supérieur manque. On
 *  obtient un cercle de 333 pixels centré en (248 ; 278,5).
 *
 *  On y place l'anneau de l'ancien dépôt, puis on repose **par-dessus** l'anneau
 *  découpé : les pixels d'origine l'emportent partout où ils existent, et
 *  l'emprunt ne sert qu'à combler l'arc manquant. Le résultat garde donc la
 *  matière du logo réel, dans le cadre du bonnet.
 *
 *      node scripts/anneau-complet.mjs
 */

import sharp from 'sharp';

const DECOUPE = 'public/logo-bonnet-anneau.png';
const EMPRUNT = 'public/logo-anneau-plein.png';
const SORTIE = 'public/logo-anneau-complet.png';

const TAILLE = 512;

/** Boîte englobante des pixels opaques. */
async function boite(fichier) {
  const { data, info } = await sharp(fichier).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let x0 = W;
  let y0 = H;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (data[(y * W + x) * 4 + 3] > 20) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1 };
}

const b = await boite(DECOUPE);
const diametre = b.x1 - b.x0 + 1;
const gauche = b.x0;
// Le bas de l'anneau découpé est le bas du cercle entier : le haut s'en déduit.
const haut = b.y1 - diametre + 1;

const emprunt = await sharp(EMPRUNT)
  .resize(diametre, diametre, { fit: 'fill' })
  .png()
  .toBuffer();

// On pose l'anneau emprunté **seul**, sans reposer le découpé par-dessus.
//
// Un premier essai combinait les deux : le découpé pour la matière d'origine,
// l'emprunté pour combler l'arc manquant. Le résultat était plus proche du logo,
// mais les deux tracés n'ont pas exactement la même épaisseur et la jointure se
// voyait — une encoche au raccord, pendant la demi-seconde où l'anneau est seul
// à l'écran avant que le bonnet ne le couvre.
//
// Un anneau homogène et légèrement différent vaut mieux qu'un anneau fidèle et
// recousu : ce que l'œil attrape, c'est la couture, pas la nuance de matière.
await sharp({
  create: { width: TAILLE, height: TAILLE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
  .composite([{ input: emprunt, left: gauche, top: haut }])
  .png()
  .toFile(SORTIE);

const cx = gauche + diametre / 2;
const cy = haut + diametre / 2;
console.log(`${SORTIE}`);
console.log(`  cercle : centre (${cx.toFixed(1)}, ${cy.toFixed(1)}), diamètre ${diametre}`);
console.log(`  repère pour le tracé SVG (viewBox 100) :`);
console.log(`    cx=${((cx / TAILLE) * 100).toFixed(1)}  cy=${((cy / TAILLE) * 100).toFixed(1)}  rayon extérieur=${((diametre / 2 / TAILLE) * 100).toFixed(1)}`);
