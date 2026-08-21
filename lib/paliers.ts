/** Les paliers célébrés.
 *
 *  Un vingt-quatrième de changement par jour est invisible. La progression
 *  continue — le voile de nuit qui recule, le foyer qui monte — reste, mais elle
 *  ne se *remarque* pas : personne ne voit un décor s'éclaircir de quatre pour
 *  cent.
 *
 *  Cinq seuils sont donc joués **devant l'utilisateur**, deux à trois secondes
 *  chacun, à la fermeture du contenu qui les déclenche. Et une seule fois : un
 *  palier rejoué à chaque visite devient un péage, exactement comme la cérémonie
 *  d'ouverture d'une porte déjà vue.
 *
 *  Le module ne dessine rien. Il décide ce qui se déclenche, retient ce qui a été
 *  vu, et prévient les abonnés — le décor s'y accroche, comme il s'accroche déjà
 *  au nombre de lumières. */

export type Palier = 'premiere' | 'lune' | 'aurore' | 'chalet' | 'finale';

export interface Seuil {
  cle: Palier;
  /** Nombre de portes terminées à partir duquel il se déclenche. */
  portes: number;
  titre: string;
  /** Une ligne, jamais deux : on la lit en passant. */
  phrase: string;
  /** Durée à l'écran, en millisecondes. */
  duree: number;
}

export const SEUILS: readonly Seuil[] = [
  {
    cle: 'premiere',
    portes: 1,
    titre: 'La première lumière',
    phrase: 'Une ampoule s’allume sur la guirlande. La nuit recule d’un cran.',
    duree: 2600,
  },
  {
    cle: 'lune',
    portes: 6,
    titre: 'La lune se lève',
    phrase: 'Six portes ouvertes. Le ciel s’éclaire au-dessus du sentier.',
    duree: 2800,
  },
  {
    cle: 'aurore',
    portes: 12,
    titre: 'Une aurore',
    phrase: 'La moitié du chemin. Le ciel prend des couleurs qu’on ne lui connaissait pas.',
    duree: 3000,
  },
  {
    cle: 'chalet',
    portes: 18,
    titre: 'Le chalet s’éclaire',
    phrase: 'On distingue enfin la maison au bout du sentier. Le foyer redouble.',
    duree: 3000,
  },
  {
    cle: 'finale',
    portes: 24,
    titre: 'Vous y êtes',
    phrase: 'Vingt-quatre portes. Il ne reste qu’à pousser la porte.',
    duree: 2600,
  },
] as const;

const CLE = 'forsides.paliers.vus';

function lireVus(): Set<Palier> {
  if (typeof window === 'undefined') return new Set();
  try {
    const brut = window.localStorage.getItem(CLE);
    return new Set(brut ? (JSON.parse(brut) as Palier[]) : []);
  } catch {
    return new Set();
  }
}

function ecrireVus(vus: Set<Palier>): void {
  try {
    window.localStorage.setItem(CLE, JSON.stringify([...vus]));
  } catch {
    /* stockage indisponible : le palier se rejouera, sans gravité */
  }
}

/** Le palier atteint par ce nombre de portes, s'il n'a jamais été joué.
 *
 *  On prend le **plus haut** seuil franchi et non le premier : quelqu'un qui
 *  rattrape six journées d'un coup ne doit pas subir quatre célébrations à la
 *  suite. Les paliers sautés sont marqués comme vus au passage — ils ont eu lieu,
 *  ils n'ont simplement pas été fêtés séparément. */
export function palierFranchi(portes: number): Seuil | null {
  const vus = lireVus();
  const candidats = SEUILS.filter((s) => portes >= s.portes && !vus.has(s.cle));
  if (candidats.length === 0) return null;

  const retenu = candidats[candidats.length - 1];
  for (const s of candidats) vus.add(s.cle);
  ecrireVus(vus);
  return retenu;
}

/** Le décor lit ceci pour savoir ce qui doit être visible, indépendamment de la
 *  célébration : quelqu'un qui recharge la page à quatorze portes doit retrouver
 *  son aurore, même s'il a déjà vu la cérémonie. */
export function palierAtteint(cle: Palier, portes: number): boolean {
  const seuil = SEUILS.find((s) => s.cle === cle);
  return seuil ? portes >= seuil.portes : false;
}

/** Uniquement pour le panneau de développement. */
export function oublierPaliers(): void {
  try {
    window.localStorage.removeItem(CLE);
  } catch {
    /* ignoré */
  }
}
