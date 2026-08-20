/** Grammaire du mouvement — source unique de vérité.
 *  Aucun composant ne doit inventer ses propres valeurs de spring : c'est ce qui
 *  fait qu'une interface « bouge juste » au lieu de bouger beaucoup.
 *  Les durées sont dupliquées en CSS dans app/globals.css — garder les deux alignés. */

import type { Transition } from 'motion/react';

export const SPRING = {
  /** Apparitions, boutons, baies de la couronne : vif, franc, sans rebond mou. */
  pop: { type: 'spring', stiffness: 420, damping: 26 },
  /** Le flip 3D de la porte : plus lourd, avec un léger dépassement assumé. */
  door: { type: 'spring', stiffness: 260, damping: 22, mass: 0.9 },
  /** Montée des feuilles de contenu : ample mais sans oscillation. */
  sheet: { type: 'spring', stiffness: 320, damping: 34 },
  /** Micro-retours (focus d'un champ, pression d'un bouton). */
  micro: { type: 'spring', stiffness: 600, damping: 30 },
} as const satisfies Record<string, Transition>;

export const EASE = {
  standard: [0.22, 1, 0.36, 1],
  entree: [0.16, 1, 0.3, 1],
  sortie: [0.4, 0, 1, 1],
} as const;

export const DUR = {
  courte: 0.18,
  moyenne: 0.32,
  longue: 0.62,
} as const;

/** Transition standard, utilisée partout où un spring serait excessif. */
export const TWEEN: Transition = {
  duration: DUR.moyenne,
  ease: EASE.standard,
};

/** Le pendant « mouvement réduit » de n'importe quelle transition : on garde le
 *  changement d'état, on supprime le trajet. */
export const TWEEN_REDUIT: Transition = { duration: 0.2, ease: 'linear' };

export function transition(reduced: boolean, normale: Transition): Transition {
  return reduced ? TWEEN_REDUIT : normale;
}
