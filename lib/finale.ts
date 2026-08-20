/** Le finale du 24 décembre.
 *
 *  C'est le paiement de tout le reste : vingt-quatre jours de portes pour une
 *  séquence de quinze secondes. Elle ne se joue qu'une fois — la rejouer en
 *  ferait un écran de veille.
 *
 *  Deux versions. **Complète** pour qui a ouvert les vingt-quatre portes,
 *  **courte** pour les autres : personne ne doit être privé de la fin sous
 *  prétexte qu'il a manqué le 9 décembre. La version courte saute la montée et
 *  va droit à l'embrasement.
 *
 *  Le module ne dessine rien : il dit dans quelle phase on se trouve. Le décor
 *  (foyer, neige, traîneau) s'y accroche, ce qui évite d'avoir à faire descendre
 *  une chronologie à travers cinq composants. */

export type PhaseFinale =
  | 'repos'
  /** La guirlande finit de s'allumer d'un coup. */
  | 'embrasement'
  /** Le traîneau descend et se pose ; le foyer monte. */
  | 'posee'
  /** La neige remonte au ralenti, le message apparaît. */
  | 'message';

export type VersionFinale = 'complete' | 'courte';

const CLE = 'forsides.finale.vue';

type Ecouteur = (phase: PhaseFinale, version: VersionFinale) => void;

const ecouteurs = new Set<Ecouteur>();
let phase: PhaseFinale = 'repos';
let version: VersionFinale = 'complete';

export function phaseFinale(): PhaseFinale {
  return phase;
}

export function abonnerFinale(fn: Ecouteur): () => void {
  ecouteurs.add(fn);
  fn(phase, version);
  return () => ecouteurs.delete(fn);
}

function poser(suivante: PhaseFinale): void {
  phase = suivante;
  for (const fn of ecouteurs) fn(phase, version);
}

export function finaleDejaVu(): boolean {
  try {
    return localStorage.getItem(CLE) === '1';
  } catch {
    return false;
  }
}

export function marquerFinaleVu(): void {
  try {
    localStorage.setItem(CLE, '1');
  } catch {
    /* navigation privée : la séquence pourra se rejouer, sans gravité */
  }
}

/** Le minutage, en millisecondes depuis le début. La version courte comprime la
 *  montée : on arrive à l'embrasement presque tout de suite. */
export function minutage(v: VersionFinale) {
  return v === 'complete'
    ? { embrasement: 0, posee: 2600, message: 6200, fin: 15000 }
    : { embrasement: 0, posee: 1200, message: 3400, fin: 11000 };
}

export function lancerFinale(v: VersionFinale, reduit: boolean): () => void {
  version = v;
  const t = minutage(v);
  const minuteries: number[] = [];

  // En mouvement réduit, on ne supprime pas la fin : on la raccourcit et on
  // enlève ce qui bouge. Le message, lui, reste dû.
  if (reduit) {
    poser('message');
    minuteries.push(window.setTimeout(() => poser('repos'), 9000));
  } else {
    poser('embrasement');
    minuteries.push(window.setTimeout(() => poser('posee'), t.posee));
    minuteries.push(window.setTimeout(() => poser('message'), t.message));
  }

  marquerFinaleVu();

  return () => {
    minuteries.forEach(window.clearTimeout);
    poser('repos');
  };
}

export function terminerFinale(): void {
  poser('repos');
}
