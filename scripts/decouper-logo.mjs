/** Découpe du logo coiffé en deux pièces animables.
 *
 *  L'intro fait *fabriquer* le logo sous les yeux : l'anneau arrive en tournant,
 *  le bonnet lui tombe dessus. Pour cela il faut les deux morceaux séparés, et le
 *  fichier d'origine (`public/logo-bonnet.png`, repris de l'édition précédente)
 *  est aplati.
 *
 *  La recette tient à une observation : **la bande de fourrure blanche traverse
 *  tout le bonnet**. Pour chaque colonne de pixels, le blanc le plus bas marque la
 *  frontière — au-dessus c'est le bonnet, en dessous c'est l'anneau. Le pompon,
 *  qui pend à droite sous la bande, est capturé par sa propre colonne.
 *
 *  L'anneau y perd son arc supérieur, celui que le bonnet masquait. Ce n'est pas
 *  un défaut : l'anneau Forsides est **ouvert** par construction, la pièce a l'air
 *  de la marque et non d'un objet cassé. Et c'est le bonnet qui vient refermer
 *  l'ouverture, ce qui donne son sens au geste.
 *
 *      node scripts/decouper-logo.mjs
 */

import sharp from 'sharp';

const SOURCE = 'public/logo-bonnet.png';
const CHAPEAU = 'public/logo-bonnet-chapeau.png';
const ANNEAU = 'public/logo-bonnet-anneau.png';

/** Un pixel de fourrure : franchement blanc et franchement opaque. */
const estBlanc = (d, i) => d[i + 3] > 110 && d[i] > 198 && d[i + 1] > 198 && d[i + 2] > 198;

const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H, channels: C } = info;

// 1. Frontière par colonne : le blanc le plus bas.
const brute = new Int32Array(W).fill(-1);
for (let x = 0; x < W; x += 1) {
  for (let y = H - 1; y >= 0; y -= 1) {
    if (estBlanc(data, (y * W + x) * C)) {
      brute[x] = y;
      break;
    }
  }
}

// 2. Lissage sur ±6 colonnes : une colonne isolée sans blanc découperait une dent.
const frontiere = new Int32Array(W);
for (let x = 0; x < W; x += 1) {
  let max = -1;
  for (let d = -6; d <= 6; d += 1) {
    const k = x + d;
    if (k >= 0 && k < W && brute[k] > max) max = brute[k];
  }
  frontiere[x] = max;
}

// 3. Répartition.
const chapeau = Buffer.alloc(W * H * 4);
const anneau = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const i = (y * W + x) * C;
    const d = (y * W + x) * 4;
    const cible = frontiere[x] >= 0 && y <= frontiere[x] ? chapeau : anneau;
    cible[d] = data[i];
    cible[d + 1] = data[i + 1];
    cible[d + 2] = data[i + 2];
    cible[d + 3] = data[i + 3];
  }
}

/** L'anneau garde quelques éclats détachés — les bouts qui dépassaient à droite
 *  du bonnet. On ne conserve que la composante principale. */
function nettoyer(buf) {
  const vu = new Int32Array(W * H).fill(-1);
  const pile = new Int32Array(W * H);
  const tailles = [];
  for (let depart = 0; depart < W * H; depart += 1) {
    if (buf[depart * 4 + 3] < 12 || vu[depart] !== -1) continue;
    const id = tailles.length;
    let sommet = 0;
    let taille = 0;
    pile[sommet++] = depart;
    vu[depart] = id;
    while (sommet > 0) {
      const p = pile[--sommet];
      const x = p % W;
      const y = (p / W) | 0;
      taille += 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (buf[q * 4 + 3] >= 12 && vu[q] === -1) {
          vu[q] = id;
          pile[sommet++] = q;
        }
      }
    }
    tailles.push(taille);
  }
  const seuil = Math.max(...tailles) * 0.25;
  for (let p = 0; p < W * H; p += 1) {
    const id = vu[p];
    if (id === -1 || tailles[id] <= seuil) buf[p * 4 + 3] = 0;
  }
  return tailles.length;
}

const composantes = nettoyer(anneau);

await sharp(chapeau, { raw: { width: W, height: H, channels: 4 } }).png().toFile(CHAPEAU);
await sharp(anneau, { raw: { width: W, height: H, channels: 4 } }).png().toFile(ANNEAU);

console.log(`${SOURCE} (${W}×${H})`);
console.log(`  → ${CHAPEAU}`);
console.log(`  → ${ANNEAU} (${composantes} composantes, éclats détachés retirés)`);
