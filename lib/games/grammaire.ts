/** La grammaire de jeu — écrite une fois, appliquée aux six.
 *
 *  Un joueur qui passe du mastermind au calcul mental ne doit rien réapprendre.
 *  Même minuteur au même endroit, même enfoncement sous le doigt, même dorure
 *  quand c'est juste, même virage vers le givre quand ça ne l'est pas. **Les six
 *  jeux doivent sembler tourner sur la même console.**
 *
 *  Ce module ne rend rien : il **décide**. Les composants du châssis
 *  (components/games/chassis/) rendent ce qu'il décide. C'est la même séparation
 *  que partout ailleurs dans le projet — la décision d'un côté, les pixels de
 *  l'autre — et c'est elle qui permet de changer le poids d'une réussite dans les
 *  six jeux en touchant une seule ligne.
 *
 *  Huit articles, dans l'ordre où le joueur les rencontre : entrée, repos, appui,
 *  juste, faux, série, dernières secondes, fin.
 */

import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { SPRING } from '@/lib/motion';
import type { Transition, Variants } from 'motion/react';

/* ============================================================== ENTRÉE ===== */

/** Le plateau **s'assemble**, il n'apparaît pas.
 *
 *  Quarante millisecondes entre deux pièces : assez pour qu'on voie l'ordre, trop
 *  peu pour qu'on attende. Au-delà de cinquante, un pavé numérique de douze
 *  touches met une demi-seconde à se poser et le joueur a déjà le pouce en l'air. */
export const CASCADE = 0.04;

/** Le conteneur ne bouge pas : il **cadence** ses enfants. */
export const PLATEAU: Variants = {
  rangee: {},
  assemblee: { transition: { staggerChildren: CASCADE, delayChildren: 0.05 } },
};

/** Chaque pièce arrive de dessous, un peu petite, en SPRING.pop. */
export const PIECE: Variants = {
  rangee: { opacity: 0, scale: 0.88, y: 12 },
  assemblee: { opacity: 1, scale: 1, y: 0, transition: SPRING.pop },
};

/** Mouvement réduit : le plateau se pose quand même, mais sans trajet.
 *  On garde la cascade — c'est une information sur la structure du plateau, pas
 *  une fioriture — on lui retire seulement le déplacement. */
export const PIECE_REDUITE: Variants = {
  rangee: { opacity: 0 },
  assemblee: { opacity: 1, transition: { duration: 0.16 } },
};

export const piece = (reduced: boolean): Variants => (reduced ? PIECE_REDUITE : PIECE);

/* =============================================================== REPOS ===== */

/** Rien n'est figé. Une respiration très lente sur les éléments interactifs :
 *  1,4 % d'échelle sur quatre secondes et demie, sous le seuil de la lecture
 *  consciente et au-dessus du seuil de la sensation. Un plateau qui respire est un
 *  plateau qui attend ; un plateau immobile est une image.
 *
 *  Portée par une animation CSS (.respire, dans globals.css) et non par Motion :
 *  un sudoku a quatre-vingt-une cases, et quatre-vingt-une boucles JavaScript pour
 *  un pour cent d'échelle serait un budget dépensé là où personne ne regarde. Le
 *  compositeur, lui, sait faire cela pour rien. */
export const RESPIRATION = { duree: 4.5, amplitude: 0.014 } as const;

/** Décale la phase d'un élément pour que le plateau ne respire pas d'un bloc.
 *  Sept phases suffisent : au-delà on ne distingue plus, et le modulo garde le
 *  motif stable d'un rendu à l'autre. */
export function repos(index: number, reduced: boolean): { animationDelay: string } | undefined {
  if (reduced) return undefined;
  return { animationDelay: `-${((index % 7) * (RESPIRATION.duree / 7)).toFixed(2)}s` };
}

/* =============================================================== APPUI ===== */

/** Aucun appui sans les trois : enfoncement, son, vibration.
 *
 *  L'enfoncement n'a **pas de trajet** — il est déjà là quand le doigt touche.
 *  C'est la seule transition à durée nulle du projet, et c'est ce qui fait qu'un
 *  bouton répond au lieu de suivre. Le ressort est au relâchement : on n'anime que
 *  la remontée, parce que c'est elle qu'on regarde. */
export const APPUI = {
  echelle: 0.94,
  enfoncement: { duration: 0 } as Transition,
  relachement: SPRING.pop as Transition,
} as const;

/** La chute d’un chiffre — celui qu’on vient de taper, celui qu’on pose sur une
 *  grille.
 *
 *  Un chiffre qui apparaît est une information ; un chiffre qui **tombe** est un
 *  geste. La différence tient à un `mass` : à 1,15 et avec un amortissement bas, le
 *  ressort dépasse sa cible et revient — le chiffre a du poids, il s’écrase une
 *  fraction de seconde sur sa ligne avant de se stabiliser.
 *
 *  Ce n’est pas SPRING.pop : `pop` fait entrer un objet, il ne le fait pas tomber.
 *  Deux gestes différents méritent deux ressorts. */
export const CHUTE: Transition = { type: 'spring', stiffness: 520, damping: 17, mass: 1.15 };

/** Le tampon : un chiffre posé sur une grille s’écrase, puis se relève.
 *
 *  Il arrive **trop grand** et finit à sa taille — c’est l’écrasement qui donne
 *  l’impression d’une pression du doigt, et la remontée qui donne celle du relâché.
 *  Trois images clés, une seule propriété animée. */
export const TAMPON = { echelles: [1.55, 0.88, 1], duree: 0.3 } as const;

/* ========================================================== ÉVÉNEMENTS ===== */

export type Evenement =
  /** La réponse est bonne. */
  | 'juste'
  /** La réponse est mauvaise. */
  | 'faux'
  /** Une série se poursuit — au moins trois de suite. Se superpose à « juste ». */
  | 'serie'
  /** Une série s'interrompt. Se superpose à « faux ». */
  | 'serie-brisee'
  /** La partie est finie, quel qu'en soit le score. */
  | 'fin';

/** Ce que le composant doit **montrer**, pour chaque événement.
 *
 *  On décrit l'intention plutôt que les pixels : chaque jeu a sa géométrie, mais
 *  tous doivent dire la même chose au même moment. Les valeurs sont identiques
 *  partout, ce qui garantit que « juste » a le même poids dans un sudoku et dans
 *  un calcul mental. */
export interface Visuel {
  /** Couleur du signal — jamais une autre. */
  teinte: string;
  /** Décalage horizontal, en pixels : la secousse de l'échec. */
  secousse: number[];
  /** Décalage vertical, en pixels : la poussée de la réussite. */
  poussee: number[];
  /** Échelle du pic. */
  echelle: number[];
  /** Durée du signal visuel, en secondes. */
  duree: number;
  /** Un halo doré part-il de l'élément ? */
  halo: boolean;
}

export const VISUELS: Record<Evenement, Visuel> = {
  /* La réussite pousse vers le haut et grandit : le mouvement va **vers** le joueur. */
  juste: {
    teinte: '#F0DCA8',
    secousse: [0, 0, 0],
    poussee: [0, -6, 0],
    echelle: [1, 1.08, 1],
    duree: 0.42,
    halo: true,
  },
  /* L'échec tremble **horizontalement** et ne grandit pas : rien n'est offert. La
     teinte est le givre, jamais le rouge — notre rouge est un rouge de fête, et
     l'employer pour dire « non » le dévaluerait dans les vingt-trois autres cases. */
  faux: {
    teinte: '#8FA8C4',
    secousse: [0, -7, 6, -4, 0],
    poussee: [0, 0, 0],
    echelle: [1, 1, 1],
    duree: 0.4,
    halo: false,
  },
  /* La série est une réussite en plus fort, jamais une couleur nouvelle : elle dit
     « encore », pas « autre chose ». L'ambre est la couleur du foyer, et le plateau
     chauffe. */
  serie: {
    teinte: '#F0A03C',
    secousse: [0, 0, 0],
    poussee: [0, -10, 0],
    echelle: [1, 1.16, 1],
    duree: 0.55,
    halo: true,
  },
  /* La série brisée se laisse tomber. C'est la seule descente de la grammaire. */
  'serie-brisee': {
    teinte: '#8FA8C4',
    secousse: [0, -4, 3, 0],
    poussee: [0, 5, 0],
    echelle: [1, 0.94, 1],
    duree: 0.5,
    halo: false,
  },
  fin: {
    teinte: '#D4AF6A',
    secousse: [0, 0, 0],
    poussee: [0, 0, 0],
    echelle: [1, 1.04, 1],
    duree: 0.8,
    halo: true,
  },
};

/** Le son de chaque événement.
 *
 *  Contrainte tenue : **succès et échec doivent se distinguer les yeux fermés**.
 *  L'arpège monte, le sinus descend — ce ne sont pas deux variantes d'un même
 *  timbre, ce sont deux directions opposées. */
const SONS = {
  juste: 'correct',
  faux: 'wrong',
  serie: 'sparkle',
  'serie-brisee': 'lock',
  fin: 'reveal',
} as const;

const VIBRATIONS = {
  /** Brève : la réussite ne s'attarde pas, elle acquiesce. */
  juste: 'bref',
  /** Double : deux coups sourds, reconnaissables sans regarder. */
  faux: 'double',
  /** La série mérite les deux impulsions montantes. */
  serie: 'success',
  'serie-brisee': 'locked',
  fin: 'open',
} as const;

/* =============================================================== SÉRIE ===== */

/** Trois de suite : en dessous c'est un hasard, au-dessus on félicite trop tard. */
export const SEUILS = { lisere: 3, pulse: 5, braises: 8 } as const;

/** Série brisée : tout redescend en 400 ms, **sans coup de semonce**. Pas de son
 *  de chute, pas de flash : la chaleur s'en va, c'est tout. */
export const RETOMBEE = 0.4;

/** Ce que la série vaut, à l'instant présent.
 *
 *  C'est le levier le plus fort du jeu vidéo : l'intensité qui monte **avec** le
 *  joueur. Trois paliers, et rien entre les deux — un dégradé continu ne se
 *  remarquerait pas, et c'est justement le passage de palier qu'on doit sentir. */
export interface Intensite {
  /** 0 rien · 1 liseré · 2 liseré pulsé · 3 braises. */
  niveau: 0 | 1 | 2 | 3;
  /** Opacité du liseré ambre sur les bords du plateau. */
  lisere: number;
  /** Le liseré bat-il ? */
  pulse: boolean;
  /** Des braises montent-elles derrière le plateau ? */
  braises: boolean;
  /** Le son gagne-t-il une harmonique à l'octave ? */
  harmonique: boolean;
}

const ETEINT: Intensite = { niveau: 0, lisere: 0, pulse: false, braises: false, harmonique: false };

export function intensite(serie: number): Intensite {
  if (serie >= SEUILS.braises)
    return { niveau: 3, lisere: 1, pulse: true, braises: true, harmonique: true };
  if (serie >= SEUILS.pulse)
    return { niveau: 2, lisere: 0.8, pulse: true, braises: false, harmonique: false };
  if (serie >= SEUILS.lisere)
    return { niveau: 1, lisere: 0.55, pulse: false, braises: false, harmonique: false };
  return ETEINT;
}

/** La montée d'un demi-ton par coup, plafonnée à l'octave.
 *
 *  Sans plafond, une série de vingt sortirait des fréquences agréables et la
 *  récompense deviendrait une punition. Une octave suffit : personne ne tient
 *  douze bonnes réponses d'affilée sans le remarquer. */
const OCTAVE = 12;
const demiTonsDeSerie = (serie: number) => Math.min(Math.max(serie - 1, 0), OCTAVE);

/* =================================================== LE POINT D'ENTRÉE ===== */

/** Un seul appel déclenche les trois canaux et renvoie le descripteur visuel.
 *
 *  Les jeux n'appellent ni play() ni haptic() : ils appellent retour('juste'). Le
 *  jour où l'on change le son d'une bonne réponse, il change dans les six.
 *
 *  Une fonction, pas un hook : imposer un contexte React pour un effet sonore
 *  ajouterait une dépendance là où il n'y a qu'une conséquence.
 *
 *  Le visuel n'est pas joué ici — le composant sait **où** poser le signal, ce
 *  module sait seulement **lequel**.
 *
 *  @param serie La série en cours après ce coup. C'est elle qui fait monter la
 *               hauteur et, à huit, qui ouvre le timbre. */
export function retour(evenement: Evenement, serie = 0): Visuel {
  const montee = evenement === 'juste' || evenement === 'serie' ? demiTonsDeSerie(serie) : 0;
  play(SONS[evenement], {
    demiTons: montee,
    harmonique: evenement === 'serie' && intensite(serie).harmonique,
  });
  haptic(VIBRATIONS[evenement]);
  return VISUELS[evenement];
}

/** Quel événement pour ce coup ?
 *
 *  Centralisé ici pour que « à partir de combien y a-t-il série » ait une seule
 *  réponse dans tout le projet. */
export function evenementDuCoup(juste: boolean, serieApres: number, serieAvant: number): Evenement {
  if (juste) return serieApres >= SEUILS.lisere ? 'serie' : 'juste';
  return serieAvant >= SEUILS.lisere ? 'serie-brisee' : 'faux';
}

/* ================================================ DERNIÈRES SECONDES ======= */

/** Le temps doit se **sentir**, pas seulement se lire.
 *
 *  À dix secondes, le minuteur passe au rouge et bat : c'est l'avertissement. À
 *  trois, la scène se désature — la couleur quitte le plateau avant le plateau
 *  lui-même. Deux paliers, deux canaux (un objet, puis toute l'image) : le second
 *  se remarque même si l'on ne regardait pas le premier. */
export const TEMPS = {
  /** Secondes en dessous desquelles le minuteur bat. */
  urgence: 10,
  /** Secondes en dessous desquelles la scène se désature. */
  etau: 3,
  /** « Légèrement » veut dire un tiers, pas le noir et blanc. */
  desaturation: 0.34,
} as const;

/* ================================================================= FIN ===== */

/** Le score se compte chiffre par chiffre, **puis** une pause, **puis** la médaille.
 *
 *  La pause est ce qui rend la révélation bonne. Enchaîner la médaille sur le
 *  dernier chiffre en ferait une conséquence arithmétique ; la faire attendre une
 *  demi-seconde en fait un verdict. C'est le silence avant le nom du gagnant, et
 *  il ne coûte rien. */
export const FIN = {
  /** Durée totale du décompte, quel que soit le score : un 12 et un 97 mettent le
   *  même temps, parce que c'est l'attente qu'on met en scène, pas le calcul. */
  decompte: 1.2,
  /** Bornes de la cadence, en millisecondes. En dessous de 14 on saute des images
   *  pour rien ; au-dessus de 60 on voit les chiffres cliqueter. */
  cadenceMin: 14,
  cadenceMax: 60,
  /** La pause. */
  pause: 0.5,
} as const;

/** La cadence du décompte pour un score donné. */
export function cadenceDuDecompte(score: number): number {
  if (score <= 0) return FIN.cadenceMax;
  const brute = (FIN.decompte * 1000) / score;
  return Math.min(FIN.cadenceMax, Math.max(FIN.cadenceMin, brute));
}

export interface Medaille {
  rang: 'or' | 'argent' | 'bronze' | 'etain';
  libelle: string;
  /** Teinte de l'anneau. Trois tokens de la palette, jamais une couleur inventée. */
  teinte: string;
}

/** Quatre rangs, dont un qui ne juge pas.
 *
 *  Personne ne repart sans médaille : le calendrier ne distribue pas de punitions,
 *  et un écran de fin vide serait la pire des notes. Le libellé dit le rang et
 *  s'arrête là — « Bravo » n'est pas une information (voir la skill voix). */
export function medaille(score: number): Medaille {
  if (score >= 90) return { rang: 'or', libelle: 'Or', teinte: '#D4AF6A' };
  if (score >= 70) return { rang: 'argent', libelle: 'Argent', teinte: '#8FA8C4' };
  if (score >= 45) return { rang: 'bronze', libelle: 'Bronze', teinte: '#C2571F' };
  return { rang: 'etain', libelle: 'Terminé', teinte: '#8FA8C4' };
}
