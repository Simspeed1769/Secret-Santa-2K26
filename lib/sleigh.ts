/** L'ordonnanceur du traîneau.
 *
 *  Le passage doit se remarquer sans jamais s'imposer : il est rare, il ne se répète
 *  pas mécaniquement, et il ne se déclenche jamais quand personne ne regarde.
 *
 *  Trois raisons de passer :
 *    · `arrivee` — une fois, peu après l'arrivée sur le calendrier
 *    · `cadence` — de temps à autre, à intervalle irrégulier
 *    · `palier`  — à la validation des jours 1, 12 et 24
 *
 *  Le module ne dessine rien : il dit quand. Le dessin est dans components/fx/Sleigh.tsx. */

export type RaisonPassage = 'arrivee' | 'cadence' | 'palier';

type Ecouteur = (raison: RaisonPassage) => void;

/** Position de la lune, en fractions du viewport. Le traîneau passe devant elle :
 *  les deux valeurs doivent rester cohérentes avec components/fx/Moon.tsx. */
export const LUNE = { x: 0.87, y: 0.05 };

/** Les jours dont la validation déclenche un passage. */
export const PALIERS = [1, 12, 24];

const DELAI_ARRIVEE = 12_000;
// Un passage toutes les deux minutes se laissait oublier. Le traineau doit se
// remarquer sans s'imposer : on resserre a une bonne minute, toujours irregulier.
const CADENCE_MIN = 52_000;
const CADENCE_MAX = 96_000;

const ecouteurs = new Set<Ecouteur>();
let minuterie = 0;
let ancre: HTMLElement | null = null;

export function abonnerPassage(fn: Ecouteur): () => void {
  ecouteurs.add(fn);
  return () => ecouteurs.delete(fn);
}

export function passer(raison: RaisonPassage): void {
  for (const fn of ecouteurs) fn(raison);
}

/** La porte du jour courant : le traîneau ralentit en la survolant. */
export function ancrerJourCourant(element: HTMLElement | null): void {
  ancre = element;
}

export function lireAncre(): DOMRect | null {
  if (!ancre || !ancre.isConnected) return null;
  return ancre.getBoundingClientRect();
}

/** Déclenche un passage à l'arrivée, puis entretient une cadence irrégulière. */
export function demarrerCadence(): () => void {
  const planifier = (delai: number, raison: RaisonPassage) => {
    minuterie = window.setTimeout(() => {
      // Un passage dans un onglet masqué est un passage perdu.
      if (!document.hidden) passer(raison);
      planifier(CADENCE_MIN + Math.random() * (CADENCE_MAX - CADENCE_MIN), 'cadence');
    }, delai);
  };

  planifier(DELAI_ARRIVEE, 'arrivee');

  return () => {
    window.clearTimeout(minuterie);
    minuterie = 0;
  };
}

/** Déclenche un passage si le jour validé est un palier. */
export function passageSiPalier(jour: number): void {
  if (PALIERS.includes(jour)) passer('palier');
}
