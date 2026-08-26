/** Les quatre zones du parcours.
 *
 *  Le paysage était identique du 1er au 24, et c'est une des deux raisons du vide
 *  — l'autre étant l'absence de sol. On ne parcourait pas un chemin, on défilait
 *  devant un motif répété : rien ne disait qu'on avait avancé.
 *
 *  Le trajet traverse maintenant quatre lieux, un par tranche de six portes. La
 *  frontière n'est jamais nette : chaque zone se fond dans la suivante sur cent
 *  cinquante pixels, ce qui, au rythme d'un pas de cent quarante-huit pixels par
 *  porte, représente environ une porte de transition. On ne franchit pas une
 *  ligne, on change d'endroit.
 *
 *  **Le jour 1 est en bas de la page et le 24 tout en haut** : la lisière est
 *  donc au bas du parcours, les hauteurs au sommet, et les ordonnées décroissent
 *  quand le numéro du jour augmente. Toutes les bornes calculées ici en tiennent
 *  compte, et c'est la source d'erreur numéro un dès qu'on y touche.
 *
 *  Les couleurs de sol sont relevées sur le fond réel de la page, qui va de
 *  #411222 en haut de fenêtre à #712326 en bas. Elles restent dans cette famille
 *  — de la neige de nuit sous un ciel rouge **est** bordeaux — mais elles sont
 *  moins saturées, parce que la neige l'est. Ce qui les distingue du ciel n'est
 *  pas leur teinte, c'est qu'elles défilent avec la page pendant que le ciel,
 *  lui, est fixé au viewport. */

export type Zone = 'lisiere' | 'clairiere' | 'montee' | 'hauteurs';

export interface ReglagesZone {
  cle: Zone;
  nom: string;
  /** Premier et dernier jour de la zone, inclus. */
  du: number;
  au: number;
  /** La couleur de la neige à cet endroit. */
  sol: string;
  /** Amplitude des congères du sol, en pixels. */
  relief: number;
  /** Inclinaison des bandes de congères, en pixels de dénivelé sur la largeur.
   *  Positif : la bande descend vers la droite. */
  pente: number;
  /** Écart minimal entre deux groupes de motifs, en pixels. Plus c'est petit,
   *  plus c'est dense. */
  ecart: number;
  /** Facteur appliqué au vent partagé. */
  vent: number;
  /** Densité du scintillement de neige, en points pour mille pixels de hauteur. */
  scintillement: number;
}

export const ZONES: readonly ReglagesZone[] = [
  {
    cle: 'lisiere',
    nom: 'La lisière',
    du: 1,
    au: 6,
    // La plus sombre et la plus chaude : le foyer est juste dessous.
    // Les quatre teintes tiennent dans un intervalle etroit, et c'est voulu : un
    // premier jeu de valeurs s'ecartait vers le mauve en montant, et l'on
    // retrouvait exactement le defaut reproche aux montagnes. Ce qui distingue
    // les zones n'est pas la couleur — c'est le relief, la densite et les objets.
    sol: '#4E1C23',
    relief: 34,
    pente: 0,
    ecart: 138,
    vent: 0.8,
    scintillement: 30,
  },
  {
    cle: 'clairiere',
    nom: 'La clairière',
    du: 7,
    au: 12,
    sol: '#57232C',
    relief: 26,
    pente: 0,
    ecart: 178,
    vent: 1,
    scintillement: 26,
  },
  {
    cle: 'montee',
    nom: 'La montée',
    du: 13,
    au: 18,
    sol: '#5A2833',
    relief: 62,
    // Le sol se creuse : les congères y sont marquées et diagonales.
    pente: 46,
    ecart: 150,
    vent: 1.2,
    scintillement: 22,
  },
  {
    cle: 'hauteurs',
    nom: 'Les hauteurs',
    du: 19,
    au: 24,
    // La plus claire et la plus froide : plus rien n'y protège de la nuit.
    sol: '#5D2E3B',
    relief: 46,
    pente: 18,
    ecart: 240,
    vent: 2,
    scintillement: 16,
  },
];

export function zoneDuJour(jour: number): ReglagesZone {
  return ZONES.find((z) => jour >= z.du && jour <= z.au) ?? ZONES[0];
}

export interface BorneZone extends ReglagesZone {
  /** Ordonnée du haut de la zone, en pixels de page. */
  haut: number;
  /** Ordonnée du bas de la zone. `bas > haut`. */
  bas: number;
}

/** Longueur du fondu entre deux zones, en pixels. */
export const FONDU_ZONE = 150;

/** Les bornes verticales des quatre zones.
 *
 *  Une frontière tombe **entre** la dernière porte d'une zone et la première de
 *  la suivante, à mi-chemin : c'est le seul endroit qui n'appartienne clairement
 *  à aucune des deux. Les extrêmes sont tirés jusqu'à la ligne d'horizon en haut
 *  et jusqu'au bas du parcours en bas — il ne doit rien rester de nu. */
export function bornesZones(
  ordonneeDuJour: (jour: number) => number | undefined,
  yHorizon: number,
  hauteur: number,
): BorneZone[] {
  const frontiere = (dernier: number) => {
    const a = ordonneeDuJour(dernier);
    const b = ordonneeDuJour(dernier + 1);
    if (a === undefined || b === undefined) return undefined;
    return (a + b) / 2;
  };

  return ZONES.map((z, i) => {
    // Le haut d'une zone est la frontière avec la zone du dessus, c'est-à-dire
    // celle des jours suivants — les ordonnées décroissent quand le jour monte.
    const haut = i === ZONES.length - 1 ? yHorizon : (frontiere(z.au) ?? yHorizon);
    const bas = i === 0 ? hauteur : (frontiere(ZONES[i - 1].au) ?? hauteur);
    return { ...z, haut, bas };
  });
}

/** Éclaircir ou assombrir une couleur, en fraction de sa distance au blanc ou au
 *  noir. `melange('#57232A', 0.06)` éclaircit de six pour cent.
 *
 *  Sert aux congères : le brief fixe leur écart au sol à six pour cent de
 *  luminosité, jamais plus. C'est le **chevauchement** qui crée le modelé, pas
 *  le contraste — au-delà, on ne lit plus des congères mais des rayures. */
export function melange(hex: string, ecart: number): string {
  const n = parseInt(hex.slice(1), 16);
  const cible = ecart >= 0 ? 255 : 0;
  const k = Math.abs(ecart);
  const canal = (decalage: number) => {
    const v = (n >> decalage) & 0xff;
    return Math.round(v + (cible - v) * k);
  };
  return `#${[canal(16), canal(8), canal(0)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
