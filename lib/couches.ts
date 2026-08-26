/** Le système de profondeur du sentier.
 *
 *  Avant lui, chaque objet portait sa propre largeur en pixels et sa propre
 *  opacité, décidées à l'œil. Il n'y avait donc **pas d'échelle** : un sapin
 *  faisait une fois et demie un cadeau, une lanterne flottait au-dessus des
 *  montagnes, et les motifs de fond se lisaient au même plan que ceux du sentier.
 *  Un décor sans système de profondeur n'est pas un décor, c'est une collection.
 *
 *  Quatre couches, et **tout objet appartient à exactement une**. Ce qui fait la
 *  profondeur n'est pas l'amplitude d'un réglage mais l'**écart** entre les
 *  couches : quatre plans qui dérivent à la même vitesse restent un seul plan.
 *
 *  ---
 *
 *  **La parallaxe est relative.** `parallaxe: 1` ne veut pas dire « suit le
 *  défilement au pixel près » — cela enverrait les motifs à des centaines de
 *  pixels de leur place. C'est le facteur du plan de référence, celui du sentier ;
 *  l'amplitude réelle est `AMPLITUDE * parallaxe`, bornée plus bas.
 *
 *  **La teinte est un voile, jamais un filtre.** On ne baisse pas l'opacité du
 *  dessin — le fond bordeaux transparaîtrait au travers et une montagne bleu nuit
 *  virerait au mauve, ce qui est exactement ce qui se passait. On superpose un
 *  voile couleur nuit, découpé sur l'alpha du dessin. Le blanc de la neige reste
 *  du blanc assombri, pas du blanc teinté de rouge. */

import { DECOR, rapport } from '@/lib/decor-mesures';

export type Couche = 'L0' | 'L1' | 'L2' | 'L3';

export interface ReglagesCouche {
  /** Multiplie la hauteur de référence de l'objet. */
  echelle: number;
  /** Opacité du voile de nuit posé sur le dessin, de 0 à 1. */
  teinte: number;
  /** Flou, en pixels. Statique : posé une fois, jamais animé. */
  flou: number;
  /** Facteur de parallaxe, relatif au sentier. */
  parallaxe: number;
  /** Une ombre portée au sol. L'horizon n'en a pas : il n'a pas de sol. */
  ombre: boolean;
}

export const COUCHES: Record<Couche, ReglagesCouche> = {
  /** Montagnes, lignes d'arbres, nuages. Une bande continue, jamais des objets. */
  L0: { echelle: 1.0, teinte: 0.55, flou: 1.5, parallaxe: 0.15, ombre: false },
  /** Sapins de fond, rochers éloignés. */
  L1: { echelle: 0.55, teinte: 0.3, flou: 0, parallaxe: 0.45, ombre: true },
  /** Tout ce qui borde le chemin — la couche principale, le plan de référence. */
  L2: { echelle: 1.0, teinte: 0.1, flou: 0, parallaxe: 1.0, ombre: true },
  /** Rare : deux ou trois objets sur tout le parcours. */
  L3: { echelle: 1.4, teinte: 0, flou: 1, parallaxe: 1.3, ombre: true },
};

/** Amplitude de dérive du plan de référence, en pixels.
 *
 *  Elle est **bornée**, et pas par goût : la règle « jamais sur une porte » se
 *  vérifie au placement, c'est-à-dire une fois, alors que la dérive déplace le
 *  motif à chaque image. Sans borne, un décor posé à quatre-vingts pixels d'une
 *  case finit par lui monter dessus au bout de deux écrans — règle respectée sur
 *  le papier, violée à l'écran. Le placement connaît cette borne et s'en sert. */
export const AMPLITUDE = 16;

/** La dérive maximale d'une couche, en pixels. */
export function deriveMax(couche: Couche): number {
  return AMPLITUDE * COUCHES[couche].parallaxe;
}

/* ================================================================ l'échelle == */

/** La hauteur d'une porte, en pixels — l'unité de tout le décor.
 *  Miroir de `TAILLE_PORTE` dans Door.tsx. */
export const PORTE = 80;

/** Hauteurs de référence, **porte = 100**.
 *
 *  C'est la table que le décor n'avait pas. Auparavant chaque objet portait une
 *  largeur, et `object-contain` dans une boîte carrée en faisait une hauteur pour
 *  les dessins hauts et une largeur pour les dessins larges : deux objets réglés
 *  au même nombre n'avaient donc aucune raison d'avoir la même taille à l'écran.
 *  Le sapin faisait une fois et demie le cadeau. Il en fait quatre.
 *
 *  Les valeurs non dictées par le brief sont déduites de leur voisine évidente :
 *  un bouquet de trois sapins se lit comme un sapin moyen large, un poteau se lit
 *  comme une lanterne sur potence sans sa lanterne. */
export const HAUTEURS: Record<string, number> = {
  /* Le relief */
  'sapin-grand': 190,
  'sapin-moyen': 150,
  'sapin-petit': 95,
  'sapins-trois': 165,
  rocher: 75,
  'rochers-trois': 85,
  congere: 45,
  'buisson-givre': 60,

  /* La fête */
  'cadeau-bordeaux': 45,
  'cadeau-neige': 45,
  'cadeaux-pile': 58,
  'boule-rouge': 40,
  'boule-neige': 40,
  cloches: 45,
  couronne: 65,
  canne: 55,

  /* La vie */
  renne: 130,
  'renne-faon': 95,
  bonhomme: 110,
  'bonhomme-bonnet': 100,
  oiseau: 30,
  'oiseaux-deux': 30,
  lapin: 45,
  'lapin-blotti': 34,

  /* Le mobilier du chemin */
  lanterne: 70,
  'lanterne-potence': 160,
  poteau: 130,
  'poteau-anneau': 95,
  panneau: 110,
  'panneau-fleche': 110,
  barriere: 85,
  portillon: 110,
};

export interface Boite {
  largeur: number;
  hauteur: number;
}

/** La boîte d'un objet, en pixels, une fois posé dans sa couche.
 *
 *  On part de la **hauteur** — c'est elle qu'on compare d'un objet à l'autre, et
 *  c'est elle que le brief fixe — puis on en déduit la largeur par le rapport du
 *  dessin. L'inverse ne marche pas : deux objets de même largeur peuvent avoir des
 *  hauteurs du simple au triple, et c'est ainsi qu'une congère finissait aussi
 *  haute qu'un rocher. */
export function boite(nom: string, couche: Couche): Boite {
  const hauteur = ((HAUTEURS[nom] ?? 100) / 100) * PORTE * COUCHES[couche].echelle;
  return { hauteur, largeur: hauteur * rapport(DECOR, nom) };
}
