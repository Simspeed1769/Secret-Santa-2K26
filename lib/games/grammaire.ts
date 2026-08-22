/** La grammaire de réussite et d'échec.
 *
 *  Chaque jeu inventait ses propres retours : celui-ci jouait un son et rien
 *  d'autre, celui-là faisait clignoter une bordure. Résultat, un joueur qui passe
 *  du Mastermind au calcul mental doit réapprendre ce que veut dire chaque
 *  signal. Or **la grammaire d'un jeu doit s'apprendre une fois pour toutes** :
 *  c'est ce qui permet d'en découvrir un nouveau sans mode d'emploi.
 *
 *  Cinq événements, et rien de plus. Chacun porte ses trois canaux — son,
 *  vibration, visuel — parce qu'un geste qui n'en utilise qu'un est un geste à
 *  moitié rendu, et parce que le son peut être coupé sans que le retour disparaisse.
 *
 *  Les jeux n'appellent pas `play()` ni `haptic()` directement : ils appellent
 *  `retour('juste')`. Le jour où l'on change le son d'une bonne réponse, il change
 *  dans les six jeux.
 */

import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';

export type Evenement =
  /** La réponse est bonne. */
  | 'juste'
  /** La réponse est mauvaise. */
  | 'faux'
  /** Une série se poursuit — au moins trois de suite. Se superpose à « juste ». */
  | 'serie'
  /** Une série s'interrompt. Se superpose à « faux ». */
  | 'serie-brisee'
  /** La partie est finie, quel qu'en soit le score. */
  | 'fin';

/** Ce que le composant doit **montrer**, pour chaque événement.
 *
 *  On décrit l'intention plutôt que les pixels : chaque jeu a sa géométrie, mais
 *  tous doivent dire la même chose au même moment. Les valeurs sont les mêmes
 *  partout, ce qui garantit que « juste » a le même poids dans un sudoku et dans
 *  un calcul mental. */
export interface Visuel {
  /** Couleur du signal — jamais une autre. */
  teinte: string;
  /** Déplacement, en pixels. Un secouement pour l'échec, une poussée pour la réussite. */
  secousse: number[];
  /** Échelle du pic. */
  echelle: number[];
  /** Durée du signal visuel, en secondes. */
  duree: number;
  /** Un halo part-il de l'élément ? */
  halo: boolean;
}

export const VISUELS: Record<Evenement, Visuel> = {
  // La réussite pousse vers le haut et grandit : le mouvement va **vers** le joueur.
  juste: { teinte: '#F0DCA8', secousse: [0, -6, 0], echelle: [1, 1.08, 1], duree: 0.42, halo: true },
  // L'échec tremble sur place et ne grandit pas : rien n'est offert.
  faux: { teinte: '#E2342A', secousse: [0, -7, 6, -4, 0], echelle: [1, 1, 1], duree: 0.4, halo: false },
  // La série est une réussite en plus fort, jamais une couleur nouvelle : elle
  // dit « encore », pas « autre chose ».
  serie: { teinte: '#FFE9B0', secousse: [0, -10, 0], echelle: [1, 1.16, 1], duree: 0.55, halo: true },
  // La série brisée se laisse tomber. C'est la seule descente de la grammaire.
  'serie-brisee': { teinte: '#8FA8C4', secousse: [0, 5, 0], echelle: [1, 0.94, 1], duree: 0.5, halo: false },
  fin: { teinte: '#D4AF6A', secousse: [0, 0, 0], echelle: [1, 1.04, 1], duree: 0.8, halo: true },
};

/** Le son de chaque événement.
 *
 *  Contrainte tenue : **succès et échec doivent se distinguer les yeux fermés**.
 *  L'arpège monte, le sinus descend — ce ne sont pas deux variantes d'un même
 *  timbre, ce sont deux directions opposées. */
const SONS = {
  juste: 'correct',
  faux: 'wrong',
  serie: 'sparkle',
  'serie-brisee': 'lock',
  fin: 'reveal',
} as const;

const VIBRATIONS = {
  juste: 'success',
  faux: 'error',
  serie: 'success',
  'serie-brisee': 'locked',
  fin: 'open',
} as const;

/** Le point d'entrée unique des jeux.
 *
 *  Un seul appel déclenche les trois canaux et renvoie le descripteur visuel.
 *
 *  Une fonction, pas un hook : les jeux importent déjà `play` directement du
 *  moteur, et leur imposer un contexte React pour un retour sonore ajouterait une
 *  dépendance là où il n'y a qu'un effet.
 *
 *  Le visuel n'est pas joué ici : le composant sait où poser le signal, ce module
 *  sait seulement lequel. Même séparation que partout ailleurs — la décision d'un
 *  côté, le rendu de l'autre. */
export function retour(evenement: Evenement): Visuel {
  play(SONS[evenement]);
  haptic(VIBRATIONS[evenement]);
  return VISUELS[evenement];
}

/** Quel événement pour ce coup ?
 *
 *  Centralisé ici pour que « à partir de combien y a-t-il série » ait une seule
 *  réponse dans tout le projet. Trois de suite : en dessous, c'est un hasard ;
 *  au-dessus, on félicite trop tard. */
export const SERIE_MINIMALE = 3;

export function evenementDuCoup(juste: boolean, serieApres: number, serieAvant: number): Evenement {
  if (juste) return serieApres >= SERIE_MINIMALE ? 'serie' : 'juste';
  return serieAvant >= SERIE_MINIMALE ? 'serie-brisee' : 'faux';
}
