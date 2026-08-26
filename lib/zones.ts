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
 *  ---
 *
 *  **Le sol est de la neige, et le bordeaux est monté au ciel.**
 *
 *  Une première version peignait le sol en bordeaux, au motif que de la neige de
 *  nuit sous un ciel rouge est bordeaux. C'était vrai en théorie et faux à
 *  l'écran : le sol se lisait comme de la **terre**, et les quarante motifs du
 *  décor, eux, sont peints en blanc et bleu. Deux matières qui ne peuvent pas
 *  cohabiter, d'où l'effet d'autocollants posés sur un fond — le défaut qu'on
 *  poursuivait depuis le début, et dont la couleur du sol était la cause.
 *
 *  Le bordeaux ne vit donc plus que dans le ciel. Le sol est un dégradé
 *  thermique resserré, du tiède près du foyer au froid sur les hauteurs, et il
 *  ne passe **jamais** par le mauve. C'est le contraste entre un ciel nuit
 *  bordeaux, une neige pâle et l'or des accents qui fait Noël — pas la quantité
 *  de rouge. */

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
    // Neige tiede : le foyer est juste dessous, et il la rechauffe.
    sol: '#D8CFC4',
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
    sol: '#CEC9C6',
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
    sol: '#C4C3C8',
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
    // Neige froide : plus rien n'y protege de la nuit.
    sol: '#A8B8CC',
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

/** Éclaircir ou assombrir une couleur du sol, en fraction. Cinq pour cent au
 *  plus : c'est le **chevauchement** qui crée le modelé, pas le contraste —
 *  au-delà, on ne lit plus des congères mais des rayures.
 *
 *  **Le creux tire vers le bleu, pas vers le noir.** Assombrir une neige vers le
 *  noir donne de la neige sale. Un creux dans la neige ne reçoit plus la lumière
 *  chaude du bas, seulement le bleu du ciel : il est donc plus sombre *et* plus
 *  froid. C'est ce virage de teinte, bien plus que les cinq pour cent de
 *  luminosité, qui fait qu'on lit un relief. */
const CREUX = [0x5a, 0x74, 0x98];
const CRETE = [0xff, 0xff, 0xff];

export function melange(hex: string, ecart: number): string {
  const n = parseInt(hex.slice(1), 16);
  const cible = ecart >= 0 ? CRETE : CREUX;
  const k = Math.abs(ecart);
  const canal = (decalage: number, i: number) => {
    const v = (n >> decalage) & 0xff;
    return Math.round(v + (cible[i] - v) * k);
  };
  return `#${[canal(16, 0), canal(8, 1), canal(0, 2)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}
