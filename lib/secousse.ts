/** Tirer vers le bas secoue la neige.
 *
 *  En haut du sentier, continuer de tirer ne produisait rien : le geste le plus
 *  naturel du pouce tombait dans le vide. Ailleurs il rafraîchit une liste ; ici
 *  il n'y a rien à rafraîchir, mais il y a une scène — alors il la secoue.
 *
 *  On réutilise les ondes de choc de `lib/vent.ts`, celles que la neige écoute
 *  déjà pour l'ouverture d'une porte. Aucun système nouveau : le même geste
 *  physique, déclenché depuis un autre endroit.
 *
 *  Rien n'est rechargé, rien ne tourne, aucun indicateur n'apparaît. Promettre un
 *  rafraîchissement qu'on ne fait pas serait pire que de ne rien faire du tout. */

import { propagerOnde } from '@/lib/vent';
import { haptic } from '@/lib/haptics';

/** Distance de traction, en pixels, avant que la neige ne bouge. */
const SEUIL = 46;
/** Au-delà, la secousse est à pleine force. */
const PLEINE = 150;
/** Une secousse par tirage : sans ce verrou, un doigt qui descend en émettrait
 *  une par frame et la scène partirait en tempête. */
let dejaSecoue = false;

let departY: number | null = null;

function secouer(force: number): void {
  if (typeof window === 'undefined') return;
  const l = window.innerWidth;
  const h = window.innerHeight;
  // Trois ondes le long du haut de l'écran : une seule, centrée, ferait un rond
  // dans une mare. Trois donnent un front qui traverse.
  propagerOnde(l * 0.2, h * 0.12, force * 1.6);
  propagerOnde(l * 0.5, h * 0.06, force * 2.2);
  propagerOnde(l * 0.8, h * 0.14, force * 1.6);
  haptic('tap');
}

/** À brancher une fois, sur le conteneur qui défile. Rend la fonction de retrait. */
export function ecouterSecousse(reduit: boolean): () => void {
  if (typeof window === 'undefined' || reduit) return () => {};

  const debut = (e: TouchEvent) => {
    // Seulement tout en haut : ailleurs, tirer vers le bas *est* du défilement.
    departY = window.scrollY <= 0 ? e.touches[0].clientY : null;
    dejaSecoue = false;
  };

  const bouge = (e: TouchEvent) => {
    if (departY === null || dejaSecoue || window.scrollY > 0) return;
    const tire = e.touches[0].clientY - departY;
    if (tire < SEUIL) return;
    dejaSecoue = true;
    secouer(Math.min(1, (tire - SEUIL) / (PLEINE - SEUIL)) * 0.7 + 0.3);
  };

  const fin = () => {
    departY = null;
    dejaSecoue = false;
  };

  window.addEventListener('touchstart', debut, { passive: true });
  window.addEventListener('touchmove', bouge, { passive: true });
  window.addEventListener('touchend', fin, { passive: true });

  return () => {
    window.removeEventListener('touchstart', debut);
    window.removeEventListener('touchmove', bouge);
    window.removeEventListener('touchend', fin);
  };
}

/** Le pendant pour la souris : molette vers le haut alors qu'on y est déjà.
 *  Sans lui, l'effet n'existerait pas sur poste — et c'est là qu'on le relit. */
export function ecouterSecousseMolette(reduit: boolean): () => void {
  if (typeof window === 'undefined' || reduit) return () => {};

  let dernier = 0;
  const molette = (e: WheelEvent) => {
    if (window.scrollY > 0 || e.deltaY > -18) return;
    const maintenant = Date.now();
    // Une seule secousse par seconde : la molette émet en rafale.
    if (maintenant - dernier < 1000) return;
    dernier = maintenant;
    secouer(0.55);
  };

  window.addEventListener('wheel', molette, { passive: true });
  return () => window.removeEventListener('wheel', molette);
}
