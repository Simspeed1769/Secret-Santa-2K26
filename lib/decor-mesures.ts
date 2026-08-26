/** Dimensions intrinsèques des dessins, en pixels. **Fichier généré** —
 *  `npm run mesurer`. Ne pas éditer à la main.
 *
 *  Le catalogue raisonne en hauteurs ; c'est ce rapport qui en donne la largeur.
 *  Le mesurer au chargement de l'image serait trop tard : la boîte est posée avant. */

export type Mesure = readonly [largeur: number, hauteur: number];

export const DECOR: Record<string, Mesure> = {
  'barriere': [366, 247],
  'bonhomme-bonnet': [222, 300],
  'bonhomme': [300, 300],
  'boule-neige': [220, 304],
  'boule-rouge': [211, 407],
  'buisson-givre': [288, 262],
  'cadeau-bordeaux': [240, 245],
  'cadeau-neige': [240, 160],
  'cadeaux-pile': [260, 306],
  'canne': [188, 350],
  'cloches': [240, 223],
  'congere': [329, 98],
  'couronne': [260, 285],
  'lanterne-potence': [249, 407],
  'lanterne': [222, 312],
  'lapin-blotti': [220, 147],
  'lapin': [224, 350],
  'oiseau': [200, 202],
  'oiseaux-deux': [240, 146],
  'panneau-fleche': [242, 282],
  'panneau': [239, 297],
  'portillon': [292, 282],
  'poteau-anneau': [154, 240],
  'poteau': [164, 335],
  'renne-faon': [205, 317],
  'renne': [242, 445],
  'rocher': [271, 205],
  'rochers-trois': [303, 223],
  'sapin-grand': [253, 416],
  'sapin-moyen': [188, 321],
  'sapin-petit': [225, 217],
  'sapins-trois': [314, 333],
};

export const FONDS: Record<string, Mesure> = {
  'brume': [589, 102],
  'montagne': [461, 208],
  'montagnes': [568, 167],
  'nuage-effiloche': [541, 63],
  'nuage-long': [550, 129],
  'nuage-rond': [322, 121],
  'sapins-horizon': [540, 161],
  'sapins-lointain': [518, 105],
};

/** Le rapport largeur / hauteur d'un dessin. 1 si on ne le connaît pas — un carré
 *  est le moins faux des défauts. */
export function rapport(table: Record<string, Mesure>, nom: string): number {
  const m = table[nom];
  return m ? m[0] / m[1] : 1;
}
