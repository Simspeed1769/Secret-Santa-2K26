'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

/** Mouvement réduit, sans casser l'hydratation.
 *
 *  `useReducedMotion()` répond `false` sur le serveur et la vraie valeur dès le premier
 *  rendu client. Pour un composant qui *change de props d'animation*, c'est sans
 *  conséquence. Mais pour un composant qui **ne rend rien du tout** quand le mouvement
 *  est réduit — la neige, le traîneau, les particules — les deux arbres divergent et
 *  React signale une erreur d'hydratation.
 *
 *  On répond donc `false` tant qu'on n'est pas monté : le premier rendu client est
 *  identique au HTML du serveur, et la couche décorative disparaît à la frame suivante.
 *  Personne ne verra jamais ce décalage ; React, si. */
export function useMouvementReduit(): boolean {
  const reduit = useReducedMotion();
  const [monte, setMonte] = useState(false);

  useEffect(() => setMonte(true), []);

  return monte && reduit === true;
}
