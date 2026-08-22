/** La position de défilement, partagée.
 *
 *  Le sentier était inerte : on faisait défiler la page et rien ne réagissait —
 *  les motifs suivaient exactement le texte, comme des autocollants. Or c'est le
 *  défilement qui fournit le mouvement le plus fréquent de l'application, et le
 *  seul dont l'utilisateur soit l'auteur.
 *
 *  Cette valeur est lue une fois par frame par la boucle partagée, jamais par un
 *  écouteur `scroll` par composant : vingt-deux motifs abonnés à `scroll`
 *  déclencheraient vingt-deux rappels par événement, et le navigateur en émet
 *  bien plus qu'il n'affiche de frames.
 *
 *  Même principe que `lib/vent.ts` : un objet muté en place, aucune allocation. */

export const defilement = {
  /** Position verticale, en pixels. */
  y: 0,
  /** Vitesse instantanée, en pixels par frame. Positive vers le bas. */
  vitesse: 0,
};

let precedent = 0;

export function lireDefilement(): void {
  if (typeof window === 'undefined') return;
  const y = window.scrollY;
  // La vitesse est lissée : brute, elle saute d'une frame à l'autre et fait
  // trembler tout ce qui s'y accroche.
  defilement.vitesse += ((y - precedent) - defilement.vitesse) * 0.25;
  defilement.y = y;
  precedent = y;
}
