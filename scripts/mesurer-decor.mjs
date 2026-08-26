/**
 * Les dimensions intrinsèques des planches découpées.
 *
 *   npm run mesurer
 *
 * Le catalogue raisonne en **hauteurs** (une porte vaut 100), et l'on ne peut pas
 * déduire une largeur d'une hauteur sans connaître le rapport du dessin. Ce rapport
 * vit dans le fichier ; le navigateur ne le connaît qu'une fois l'image chargée,
 * c'est-à-dire trop tard pour poser la boîte — on aurait un décor qui saute à
 * chaque image reçue.
 *
 * On le mesure donc ici, une fois, et on l'écrit dans un module TypeScript. À
 * relancer après chaque découpe de planche.
 */

import sharp from 'sharp';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DOSSIERS = [
  ['decor', join('public', 'images', 'decor')],
  ['fonds', join('public', 'images', 'fonds')],
];

const blocs = [];

for (const [cle, dossier] of DOSSIERS) {
  const entrees = [];
  for (const fichier of readdirSync(dossier).filter((f) => f.endsWith('.webp')).sort()) {
    const { width, height } = await sharp(join(dossier, fichier)).metadata();
    const nom = fichier.replace(/\.webp$/, '');
    entrees.push(`  '${nom}': [${width}, ${height}],`);
    console.log(`  ${nom.padEnd(22)} ${width}×${height}`);
  }
  blocs.push({ cle, entrees });
}

const contenu = `/** Dimensions intrinsèques des dessins, en pixels. **Fichier généré** —
 *  \`npm run mesurer\`. Ne pas éditer à la main.
 *
 *  Le catalogue raisonne en hauteurs ; c'est ce rapport qui en donne la largeur.
 *  Le mesurer au chargement de l'image serait trop tard : la boîte est posée avant. */

export type Mesure = readonly [largeur: number, hauteur: number];

${blocs
  .map(
    ({ cle, entrees }) =>
      `export const ${cle.toUpperCase()}: Record<string, Mesure> = {\n${entrees.join('\n')}\n};`,
  )
  .join('\n\n')}

/** Le rapport largeur / hauteur d'un dessin. 1 si on ne le connaît pas — un carré
 *  est le moins faux des défauts. */
export function rapport(table: Record<string, Mesure>, nom: string): number {
  const m = table[nom];
  return m ? m[0] / m[1] : 1;
}
`;

writeFileSync(join('lib', 'decor-mesures.ts'), contenu, 'utf8');
console.log('\n  lib/decor-mesures.ts');
