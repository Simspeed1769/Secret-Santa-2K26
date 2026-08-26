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
  /** Un trait qui se dessine, et rien d'autre.
   *
   *  `standard` est une courbe d'arrivée : elle atteint les trois quarts du
   *  chemin dans le premier quart du temps. Excellent pour un objet qui entre,
   *  désastreux pour un tracé — l'anneau se refermait presque d'un coup, puis
   *  rampait pendant sept dixièmes de seconde sur ses derniers degrés, et l'on
   *  voyait la main hésiter.
   *
   *  Celle-ci est quasi linéaire au milieu : la plume part de l'arrêt, tient une
   *  vitesse constante, et se pose. C'est ainsi qu'on écrit. */
  trace: [0.62, 0.03, 0.33, 1],
} as const;

export const DUR = {
  courte: 0.18,
  moyenne: 0.32,
  longue: 0.62,
} as const;

/** Évalue une courbe de Bézier cubique, comme le fait le navigateur.
 *
 *  Sert quand une **valeur** doit suivre exactement la même courbe qu'une
 *  animation confiée à Motion, sans être animée par lui : la lueur qui suit le
 *  bord d'attaque de l'anneau, dans l'intro, en est le seul cas aujourd'hui. Deux
 *  interpolations qui partagent leur `ease` restent superposées ; deux qui
 *  l'approximent divergent, et l'on voit la lumière prendre du retard sur son
 *  propre trait.
 *
 *  Résolution par bissection : dix itérations donnent une précision de mille
 *  fois supérieure à ce qu'un œil peut voir, pour dix comparaisons. Newton serait
 *  plus rapide et moins sûr — la dérivée s'annule sur certaines courbes, et
 *  celle-ci en fait partie. */
export function courbe(bezier: readonly number[]): (t: number) => number {
  const [x1, y1, x2, y2] = bezier;
  const axe = (a: number, b: number, t: number) => {
    const u = 1 - t;
    return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
  };

  return (avancement: number) => {
    if (avancement <= 0) return 0;
    if (avancement >= 1) return 1;
    let bas = 0;
    let haut = 1;
    let t = avancement;
    for (let i = 0; i < 10; i += 1) {
      const x = axe(x1, x2, t);
      if (x < avancement) bas = t;
      else haut = t;
      t = (bas + haut) / 2;
    }
    return axe(y1, y2, t);
  };
}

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
