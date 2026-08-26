'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { useMouvementReduit } from '@/lib/mouvement';
import { onFrame } from '@/lib/raf';
import { defilement } from '@/lib/defilement';
import { AMPLITUDE, boite, COUCHES, deriveMax, type Couche } from '@/lib/couches';
import { zoneDuJour, type Zone } from '@/lib/zones';
import { haptic } from '@/lib/haptics';
import { Ombre, Voile, masqueNeige } from '@/components/calendar/Pose';
import type { DoorPosition } from '@/components/calendar/trail';
import {
  Bonhomme,
  Boule,
  Cadeau,
  Buisson,
  Cloches,
  Couronne,
  Fixe,
  Lanterne,
  Lapin,
  Oiseau,
  Renne,
  SapinQuiSeDeleste,
  type VieProps,
} from '@/components/calendar/Vies';

/** Les motifs du sentier.
 *
 *  Sapins, rochers, cadeaux, lanternes, animaux : quarante objets peints à la
 *  main pour ce calendrier (`assets/planches/`), découpés par
 *  `scripts/decouper-planche.mjs` et rangés dans `public/images/decor/`. Ils
 *  remplacent les emoji 3D de l'édition précédente — brillants, saturés, verts,
 *  et étrangers à toute la palette.
 *
 *  Règle de placement, inchangée : **jamais sur le ruban, jamais sur une porte.**
 *  Chaque motif se pose du côté opposé à la porte la plus proche, entre deux
 *  jours. C'est ce qui fait qu'ils décorent sans jamais gêner le pouce.
 *
 *  **Graine fixe.** Tout le monde voit exactement la même scène : c'est un décor,
 *  pas une loterie. Deux personnes qui parlent du calendrier doivent parler du
 *  même sentier.
 *
 *  ---
 *
 *  **Tout ne bouge pas, et c'est le sujet.** Les rochers, les congères, la
 *  barrière, le portillon, les panneaux, les cadeaux et la canne sont
 *  strictement immobiles. C'est leur immobilité qui donne son prix au reste : si
 *  tout bouge, on regarde un écran de veille.
 *
 *  Ce qui bouge est piloté par la **valeur de vent déjà partagée** (`lib/vent.ts`)
 *  — celle de la neige, de la guirlande et du logo — avec une phase propre à
 *  chaque objet. Aucune boucle d'animation nouvelle : tout passe par `onFrame`,
 *  la boucle unique du projet. */

/* ============================================================ le catalogue === */

/** Ce que fait un objet une fois posé. Les comportements sont implémentés plus
 *  bas, un par un ; `fixe` est le défaut et le reste l'exception. */
export type Vie =
  /** Rien. Pas un pixel. */
  | 'fixe'
  /** Immobile aussi — mais l'onde de choc d'une porte voisine le fait sursauter. */
  | 'cadeau'
  /** Balancement depuis le pied du tronc, d'autant plus lent qu'il est grand. */
  | 'sapin'
  /** Les baies rouges scintillent. Rien ne se déplace. */
  | 'buisson'
  /** Pendule très amorti, pivot au crochet. */
  | 'boule'
  /** Oscillation faible — et elles sonnent au passage du traîneau. */
  | 'cloches'
  /** Rotation lente sur elle-même. */
  | 'couronne'
  /** Respiration du torse, et un nuage de buée de loin en loin. */
  | 'renne'
  /** Le corps ne bouge pas. L'écharpe, si. */
  | 'bonhomme'
  /** Un saut, une rotation de tête. Se pose près de la porte du jour. */
  | 'oiseau'
  /** Une oreille qui tressaille, rare et rapide. */
  | 'lapin'
  /** Flamme qui vacille, halo chaud — et s'allume avec la progression. */
  | 'lanterne'
  /** La même, suspendue : elle se balance, et son halo suit. */
  | 'lanterne-suspendue';

/** Le catalogue ne dit plus la taille — elle vient de `lib/couches.ts`, en
 *  hauteurs dont la porte est l'unité. Il ne dit que ce que l'objet **fait**. */
const CATALOGUE: Record<string, Vie> = {
  /* Planche 1 — le relief */
  'sapin-grand': 'sapin',
  'sapin-moyen': 'sapin',
  'sapin-petit': 'sapin',
  'sapins-trois': 'sapin',
  rocher: 'fixe',
  'rochers-trois': 'fixe',
  congere: 'fixe',
  'buisson-givre': 'buisson',

  /* Planche 2 — les objets de fête */
  'cadeau-bordeaux': 'cadeau',
  'cadeau-neige': 'cadeau',
  'cadeaux-pile': 'cadeau',
  'boule-rouge': 'boule',
  'boule-neige': 'boule',
  cloches: 'cloches',
  couronne: 'couronne',
  canne: 'cadeau',

  /* Planche 3 — la vie */
  renne: 'renne',
  'renne-faon': 'renne',
  bonhomme: 'bonhomme',
  'bonhomme-bonnet': 'bonhomme',
  oiseau: 'oiseau',
  'oiseaux-deux': 'oiseau',
  lapin: 'lapin',
  'lapin-blotti': 'lapin',

  /* Planche 4 — le mobilier du chemin */
  lanterne: 'lanterne',
  'lanterne-potence': 'lanterne-suspendue',
  poteau: 'fixe',
  'poteau-anneau': 'fixe',
  panneau: 'fixe',
  'panneau-fleche': 'fixe',
  barriere: 'fixe',
  portillon: 'fixe',
};

/** Un objet dans une scène, avec sa couche.
 *
 *  La couche est écrite à la main, jamais déduite d'une distance : c'est une
 *  décision de composition, et une décision de composition se relit. */
interface Membre {
  nom: string;
  couche: Couche;
}

interface Scene {
  cle: string;
  /** Du plus proche du ruban au plus éloigné : la vedette d'abord. */
  membres: readonly Membre[];
  /** Les zones où cette scène a le droit d'apparaître.
   *
   *  C'est ce qui fait que le trajet traverse des **lieux** au lieu de dérouler
   *  un motif unique du 1er au 24 : un sapin n'a rien à faire sur les hauteurs,
   *  un bonhomme de neige rien à faire dans les bois. Le répertoire ne change
   *  pas, c'est le filtre qui change. */
  zones: readonly Zone[];
  /** Rouge vif. Réservé aux abords de la porte du jour — voir `PORTEE_DU_VIF`. */
  vif?: boolean;
  /** Porte une lanterne : la scène compte alors dans la cadence d'allumage. */
  lanterne?: boolean;
}

/** Le répertoire des scènes.
 *
 *  **Un objet seul est un autocollant.** C'est la remarque qui a fait jeter la
 *  version précédente, et elle est juste : le sentier posait un motif par
 *  intervalle, toujours un, toujours au même écart du ruban. On lisait vingt-six
 *  vignettes alignées, pas un paysage.
 *
 *  Un sapin, un rocher et une congère forment une scène parce qu'ils se
 *  **cachent** l'un l'autre et qu'ils n'ont pas la même taille : c'est le
 *  recouvrement qui fait le groupe, pas le voisinage. D'où l'ordre du tableau —
 *  la vedette d'abord, près du ruban, les comparses derrière et plus loin.
 *
 *  Deux ou trois membres, jamais quatre : au-delà on ne lit plus une halte le long
 *  d'un chemin, on lit une vitrine.
 *
 *  `L3` reste rare par contrat : deux scènes en portent, pas une de plus. Le
 *  premier plan qui se banalise n'est plus un premier plan. */
const SCENES: readonly Scene[] = [
  {
    cle: 'bosquet',
    zones: ['lisiere', 'clairiere'],
    membres: [
      { nom: 'sapin-grand', couche: 'L2' },
      { nom: 'sapin-petit', couche: 'L2' },
      { nom: 'congere', couche: 'L1' },
    ],
  },
  {
    cle: 'rocaille',
    zones: ['lisiere', 'montee', 'hauteurs'],
    membres: [
      { nom: 'rocher', couche: 'L2' },
      { nom: 'rochers-trois', couche: 'L1' },
      { nom: 'buisson-givre', couche: 'L2' },
    ],
  },
  {
    cle: 'halte',
    zones: ['montee', 'clairiere'],
    lanterne: true,
    membres: [
      { nom: 'lanterne', couche: 'L2' },
      { nom: 'congere', couche: 'L2' },
      { nom: 'sapin-petit', couche: 'L1' },
    ],
  },
  {
    cle: 'harde',
    zones: ['clairiere', 'lisiere'],
    membres: [
      { nom: 'renne', couche: 'L2' },
      { nom: 'renne-faon', couche: 'L2' },
      { nom: 'sapins-trois', couche: 'L1' },
    ],
  },
  {
    cle: 'congeres',
    zones: ['montee', 'hauteurs'],
    membres: [
      { nom: 'congere', couche: 'L3' },
      { nom: 'rocher', couche: 'L2' },
      { nom: 'sapin-moyen', couche: 'L1' },
    ],
  },
  {
    cle: 'bonhomme',
    zones: ['clairiere'],
    membres: [
      { nom: 'bonhomme', couche: 'L2' },
      { nom: 'boule-neige', couche: 'L2' },
      { nom: 'congere', couche: 'L2' },
    ],
  },
  {
    cle: 'potence',
    zones: ['montee', 'hauteurs'],
    lanterne: true,
    membres: [
      { nom: 'lanterne-potence', couche: 'L2' },
      { nom: 'rocher', couche: 'L2' },
      { nom: 'sapin-petit', couche: 'L1' },
    ],
  },
  {
    cle: 'terrier',
    zones: ['lisiere', 'clairiere'],
    membres: [
      { nom: 'lapin', couche: 'L2' },
      { nom: 'lapin-blotti', couche: 'L2' },
      { nom: 'buisson-givre', couche: 'L1' },
    ],
  },
  {
    cle: 'futaie',
    zones: ['lisiere'],
    membres: [
      { nom: 'sapin-moyen', couche: 'L2' },
      { nom: 'sapins-trois', couche: 'L1' },
      { nom: 'rocher', couche: 'L1' },
    ],
  },
  {
    cle: 'clos',
    zones: ['lisiere', 'montee'],
    membres: [
      { nom: 'barriere', couche: 'L2' },
      { nom: 'congere', couche: 'L2' },
      { nom: 'sapin-petit', couche: 'L1' },
    ],
  },
  {
    cle: 'balise',
    zones: ['montee'],
    membres: [
      { nom: 'panneau', couche: 'L2' },
      { nom: 'congere', couche: 'L2' },
    ],
  },
  {
    cle: 'guet',
    zones: ['hauteurs', 'montee'],
    membres: [
      { nom: 'sapin-grand', couche: 'L3' },
      { nom: 'rochers-trois', couche: 'L1' },
    ],
  },
  {
    cle: 'carillon',
    zones: ['clairiere'],
    membres: [
      { nom: 'cloches', couche: 'L2' },
      { nom: 'poteau', couche: 'L2' },
      { nom: 'congere', couche: 'L1' },
    ],
  },
  /* ---- Les scènes vives. Rouge franc, donc rares et proches du jour. ---- */
  {
    cle: 'presents',
    zones: ['clairiere', 'lisiere'],
    vif: true,
    membres: [
      { nom: 'cadeaux-pile', couche: 'L2' },
      { nom: 'cadeau-bordeaux', couche: 'L2' },
      { nom: 'canne', couche: 'L2' },
    ],
  },
  {
    cle: 'parure',
    zones: ['clairiere', 'lisiere'],
    vif: true,
    membres: [
      { nom: 'couronne', couche: 'L2' },
      { nom: 'boule-rouge', couche: 'L2' },
      { nom: 'buisson-givre', couche: 'L2' },
    ],
  },
];

/** À combien de portes du jour courant une scène vive peut se poser.
 *
 *  Le rouge franc est la couleur de la porte du jour. Semé partout, il ne désigne
 *  plus rien — et le sentier vire au marché de Noël. Deux portes de part et
 *  d'autre : assez pour que l'endroit soit habité, assez peu pour que le regard
 *  sache où aller. */
const PORTEE_DU_VIF = 2;

/** Une lanterne toutes les quatre scènes environ : la montée s'éclaire par
 *  paliers au lieu de s'éclairer d'un bloc. */
const CADENCE_LANTERNES = 4;

/* ============================================================= le placement === */

/** Demi-largeur d'une porte, en pixels — miroir de `TAILLE_PORTE` dans Door.tsx.
 *  Sert uniquement à tenir les motifs à distance. */
const DEMI_PORTE = 44;

/** De combien un objet s'enfonce dans la neige, en pixels.
 *
 *  Le brief dit quatre à six. Au-delà, l'objet a l'air coupé ; en deçà, il a l'air
 *  posé sur la neige comme sur une table. Seul le sentier s'enfonce : à la
 *  distance de L1, ce détail n'est plus lisible et ne coûterait que du masque. */
const ENFONCEMENT: Record<Couche, number> = { L0: 0, L1: 0, L2: 5, L3: 6 };

export interface Place {
  nom: string;
  vie: Vie;
  couche: Couche;
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
  /** Décalage de phase : sans lui, tout le décor respire à l'unisson. */
  phase: number;
  /** Ordonnée du centre du motif dans la page, pour mesurer l'écart au regard. */
  centreY: number;
  /** Retourné horizontalement : un sentier où tout regarde du même côté est plat. */
  miroir: boolean;
  /** Rang de la lanterne, de 0 à 5. Sert à l'allumage par palier. */
  rangLanterne?: number;
  /** Facteur de vent de la zone : il double sur les hauteurs, où plus rien ne
   *  protège. Un sapin qui s'agite là-haut comme au fond des bois nierait la
   *  seule chose que cette zone raconte. */
  facteurVent: number;
}

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/** Écart minimal entre deux groupes, en pixels.
 *
 *  Un pas du sentier vaut 148 px. Poser un groupe à chaque intervalle les
 *  collerait ; en poser un tous les deux laisse respirer sans creuser de désert.
 *  C'est la distance, pas le compte, qui décide : les portes ne sont pas
 *  régulièrement espacées. */
const ECART_GROUPES = 155;

/** Rien à moins de soixante pixels du **centre** d'une porte.
 *
 *  Le brief dit soixante autour de la porte. On les compte à partir de son
 *  centre, plus sa demi-largeur, plus la dérive de parallaxe : la règle se vérifie
 *  au placement, une fois, alors que la dérive déplace le motif à chaque image. */
const EXCLUSION_PORTE = 60;

/** La scène de tête, quand il y en a une : elle raconte quelque chose.
 *
 *  — le **portillon** ouvre le chemin, en bas, avant la première porte ;
 *  — le **panneau-flèche** est aux deux tiers, et il pointe vers le chalet.
 *  Ce sont des scènes à deux membres : seules, elles seraient des autocollants
 *  comme les autres. */
const OUVERTURE: Scene = {
  cle: 'portillon',
  zones: ['lisiere'],
  membres: [
    { nom: 'portillon', couche: 'L2' },
    { nom: 'congere', couche: 'L2' },
  ],
};

const JALON: Scene = {
  cle: 'jalon',
  zones: ['montee'],
  membres: [
    { nom: 'panneau-fleche', couche: 'L2' },
    { nom: 'rocher', couche: 'L2' },
  ],
};

/** Poser les motifs le long du sentier.
 *
 *  Trois règles s'ajoutent ici, et chacune corrige un objet qui flottait :
 *
 *  **On raisonne sur la base, pas sur le centre.** Un objet est posé par ses
 *  pieds : c'est sa base qui doit tomber au sol, et c'est elle qu'on compare à la
 *  ligne d'horizon. L'ancienne version plaçait le centre, si bien qu'un grand
 *  sapin et une congère de même centre n'avaient pas le même pied.
 *
 *  **Rien au-dessus de l'horizon.** Un objet du sentier dont la base passerait
 *  au-dessus de `yHorizon` serait, littéralement, dans le ciel — c'est ainsi
 *  qu'une lanterne s'est retrouvée au-dessus des montagnes. On le redescend ; s'il
 *  ne rentre pas dans l'intervalle, on ne le pose pas. Un motif de moins vaut
 *  mieux qu'un motif en vol.
 *
 *  **L1 recule, L3 avance.** La couche décide de la distance au ruban : le
 *  lointain se pousse vers le bord, le premier plan se rapproche. Sans quoi trois
 *  échelles différentes se retrouveraient sur la même ligne, et le relief se
 *  contredirait lui-même. */
export function placer(
  positions: DoorPosition[],
  largeur: number,
  yHorizon: number,
  jourCourant: number,
): Place[] {
  const random = rng(7121987);
  const places: Place[] = [];
  if (positions.length < 2) return places;

  const total = positions.length - 1;
  const marge = 10;

  /** Un objet du décor n'entre jamais dans la zone d'exclusion d'une porte.
   *
   *  **Recouvrement de rectangles, pas distance entre centres.** La première
   *  version comparait les centres : la zone interdite d'une porte devenait alors
   *  d'autant plus grande que l'objet était haut, et comme les portes ne sont
   *  espacées que de cent quarante-huit pixels, **aucun grand sapin ne pouvait
   *  plus être posé nulle part**. Ils avaient tous disparu du sentier.
   *
   *  Ce qu'on veut dire est plus simple : la boîte de l'objet ne touche pas la
   *  boîte de la porte élargie de soixante pixels. Un sapin de deux portes de haut
   *  passe donc sans problème à côté d'une porte — ce qui est exactement ce qu'on
   *  voit dans un paysage. La dérive de parallaxe est ajoutée à la marge : la
   *  règle se vérifie une fois, la dérive déplace le motif à chaque image. */
  const heurteUnePorte = (gauche: number, haut: number, l: number, h: number, couche: Couche) => {
    const marge = EXCLUSION_PORTE + deriveMax(couche);
    return positions.some(
      (p) =>
        gauche < p.x + DEMI_PORTE + marge &&
        gauche + l > p.x - DEMI_PORTE - marge &&
        haut < p.y + DEMI_PORTE + marge &&
        haut + h > p.y - DEMI_PORTE - marge,
    );
  };

  let derniereCle = '';
  let dernierY = Infinity;
  let rangLanterne = 0;
  let groupes = 0;
  let curseurScene = 0;
  const jalonAt = Math.round(total * 0.66);

  for (let i = 0; i < total; i += 1) {
    const a = positions[i];
    const b = positions[i + 1];
    const ancre = a.y + (b.y - a.y) * (0.36 + random() * 0.3);

    // La zone traversée décide de la densité autant que du répertoire : la
    // lisière est un sous-bois, les hauteurs sont presque nues, et c'est cet
    // écart-là qui fait qu'on sent qu'on a monté.
    const zone = zoneDuJour(i + 1);

    // Les groupes se tiennent à distance. Sans cette règle, une scène par
    // intervalle redonne exactement le chapelet régulier qu'on vient de défaire.
    if (i !== 0 && i !== jalonAt && dernierY - ancre < zone.ecart) continue;

    let scene: Scene;
    if (i === 0) scene = OUVERTURE;
    else if (i === jalonAt) scene = JALON;
    else {
      // Le rouge franc est la couleur de la porte du jour : il ne se sème pas.
      const prochePorteDuJour = Math.abs(i + 1 - jourCourant) <= PORTEE_DU_VIF;
      const veutLanterne = groupes % CADENCE_LANTERNES === 3;

      // On filtre d'abord, on choisit ensuite. L'inverse — avancer dans le
      // répertoire en sautant ce qui ne convient pas — faisait bondir le curseur
      // de plusieurs rangs à chaque refus, et des scènes entières n'étaient
      // jamais tirées. Le bosquet, donc les grands sapins, en faisait partie.
      const eligibles = SCENES.filter(
        (c) =>
          c.zones.includes(zone.cle) &&
          c.cle !== derniereCle &&
          (!c.vif || prochePorteDuJour) &&
          (veutLanterne ? !!c.lanterne : !c.lanterne),
      );
      // Une zone peut n'avoir aucune scène à lanterne — les hauteurs n'en ont
      // qu'une. On retombe alors sur son répertoire ordinaire plutôt que de
      // laisser un trou : la cadence des lanternes est un rythme, pas un contrat.
      if (eligibles.length === 0 && veutLanterne) {
        eligibles.push(
          ...SCENES.filter((c) => c.zones.includes(zone.cle) && c.cle !== derniereCle),
        );
      }
      if (eligibles.length === 0) continue;
      scene = eligibles[curseurScene % eligibles.length];
      curseurScene += 1;
    }

    // **Où reste-t-il de la place, à cette hauteur ?**
    //
    // Un écart fixe au milieu des deux portes ne suffit plus. Avec soixante
    // pixels d'exclusion autour d'une porte large de quatre-vingts, la zone
    // interdite fait deux cent huit pixels sur une colonne qui en compte trois
    // cent quatre-vingt-dix — et les portes ne sont espacées que de cent
    // quarante-huit, si bien que leurs bandes se recouvrent sur toute la hauteur
    // du sentier. Partir du milieu tombait donc **dans** la zone interdite, et le
    // sentier s'est retrouvé entièrement vide.
    //
    // On calcule donc, pour la tranche que le groupe occupe, jusqu'où les portes
    // gênantes mordent à gauche et à droite, et l'on se pose du côté où il reste
    // le plus d'espace. Si les deux côtés sont pris — c'est le cas au milieu
    // d'une traversée — on ne pose rien ici : la traversée est déjà occupée.
    const hMax = Math.max(...scene.membres.map((m) => boite(m.nom, m.couche).hauteur));
    const gene = EXCLUSION_PORTE + AMPLITUDE;
    let borneDroite = marge;
    let borneGauche = largeur - marge;
    for (const p of positions) {
      if (p.y + DEMI_PORTE + gene < ancre - hMax) continue;
      if (p.y - DEMI_PORTE - gene > ancre + 40) continue;
      borneDroite = Math.max(borneDroite, p.x + DEMI_PORTE + gene);
      borneGauche = Math.min(borneGauche, p.x - DEMI_PORTE - gene);
    }

    const placeADroite = largeur - marge - borneDroite;
    const placeAGauche = borneGauche - marge;
    const versLaDroite = placeADroite >= placeAGauche;
    const dispo = versLaDroite ? placeADroite : placeAGauche;
    // Moins de quatre-vingts pixels : on n'y logerait qu'un objet, et un objet
    // seul est précisément ce qu'on veut supprimer.
    if (dispo < 72) continue;
    const depart = versLaDroite ? borneDroite : borneGauche;

    // On dispose les membres en s'éloignant du ruban. La vedette est au plus
    // près — c'est la densité décroissante du brief, et c'est ce qui fait que le
    // groupe se lit d'un coup d'œil : le plus gros devant.
    let curseur = random() * 12;
    const poses: Place[] = [];

    for (const membre of scene.membres) {
      const vie = CATALOGUE[membre.nom];
      if (!vie) continue;
      const { largeur: l, hauteur: h } = boite(membre.nom, membre.couche);

      // Un décalage vertical par membre : trois pieds sur la même ligne se
      // lisent comme une étagère, pas comme un sol.
      const decalage = (random() - 0.42) * 30;
      let base = ancre + decalage + h / 2;
      if (base < yHorizon) base = yHorizon + 4 + random() * 12;

      // Ramené dans l'espace libre plutôt qu'abandonné : un membre qui dépasse
      // d'un bord doit revenir dans le cadre, pas disparaître. Un groupe dont on
      // jette tout ce qui déborde est un groupe à un membre, et un membre seul
      // est l'autocollant qu'on veut supprimer.
      const brut = versLaDroite ? depart + curseur : depart - curseur - l;
      const x = Math.max(marge, Math.min(largeur - marge - l, brut));
      const haut = base - h;

      if (!heurteUnePorte(x, haut, l, h, membre.couche)) {
        poses.push({
          nom: membre.nom,
          vie,
          couche: membre.couche,
          x,
          y: haut,
          largeur: l,
          hauteur: h,
          phase: random() * Math.PI * 2,
          centreY: haut + h / 2,
          facteurVent: zone.vent,
          // La flèche du panneau pointe vers la droite dans le dessin : on la
          // retourne quand le chalet est de l'autre côté. Elle indique la
          // destination, ce n'est pas une décoration symétrique.
          miroir: membre.nom === 'panneau-fleche' ? !versLaDroite : random() < 0.42,
          rangLanterne: scene.lanterne && poses.length === 0 ? rangLanterne : undefined,
        });
      }

      // Les membres se **chevauchent** de plus de la moitié : c'est le
      // recouvrement qui fait le groupe. Alignés bord à bord, ils redeviennent
      // trois objets posés côte à côte — et ils ne tiendraient pas dans la marge.
      curseur += l * 0.44 + 4;
    }

    // « Par groupes de 2 ou 3, jamais un objet seul. » Un membre unique rescapé
    // est exactement l'autocollant qu'on cherche à éliminer : on le retire.
    if (poses.length < 2) continue;

    if (scene.lanterne) rangLanterne += 1;
    places.push(...poses);
    derniereCle = scene.cle;
    dernierY = ancre;
    groupes += 1;
  }

  return places;
}

/* =============================================================== le rendu ==== */

/** Le comportement d'un motif, choisi par son nom de famille.
 *
 *  Un `switch` et non une table de composants : la table obligerait à typer une
 *  union de props, et la moitié des vies n'ont pas les mêmes besoins. Douze lignes
 *  lisibles valent mieux qu'une abstraction qui économise trois lignes. */
function Corps(props: VieProps & { vie: Vie }) {
  switch (props.vie) {
    case 'cadeau':
      return <Cadeau {...props} />;
    case 'sapin':
      return <SapinQuiSeDeleste {...props} />;
    case 'buisson':
      return <Buisson {...props} />;
    case 'boule':
      return <Boule {...props} />;
    case 'cloches':
      return <Cloches {...props} />;
    case 'couronne':
      return <Couronne {...props} />;
    case 'renne':
      return <Renne {...props} />;
    case 'bonhomme':
      return <Bonhomme {...props} />;
    case 'oiseau':
      return <Oiseau {...props} />;
    case 'lapin':
      return <Lapin {...props} />;
    case 'lanterne':
    case 'lanterne-suspendue':
      return <Lanterne {...props} />;
    default:
      return <Fixe {...props} />;
  }
}

/** Un motif posé.
 *
 *  Ce composant ne sait rien de ce que fait l'objet : il le place, il le fait
 *  dériver au défilement, et il délègue. Le flottement d'ensemble qu'avait
 *  l'ancien décor a disparu — un rocher qui flotte n'est pas un rocher, et c'est
 *  précisément la faute que la nouvelle règle interdit. */
/** Ce qui ne réagit pas au doigt. Un rocher ne bouge pas quand on le touche, et
 *  c'est **ce qui rend les autres réactions crédibles** : si tout répondait, on
 *  aurait une planche de boutons ; comme la pierre ne répond pas, le fait que le
 *  sapin réponde devient une information sur le sapin. */
const INERTES: ReadonlySet<Vie> = new Set<Vie>(['fixe']);

/** Cible tactile minimale, en pixels. Beaucoup de motifs sont plus petits que
 *  cela — une boule fait trente-cinq pixels — et la cible déborde donc du dessin.
 *  Sans danger : le placement tient déjà tout motif à soixante pixels de toute
 *  porte, la seule chose qu'il ne faut jamais recouvrir. */
const CIBLE = 44;

function Motif({ place, reduit }: { place: Place; reduit: boolean }) {
  const y = useMotionValue(0);
  const reglages = COUCHES[place.couche];
  const derive = deriveMax(place.couche);
  const [geste, setGeste] = useState(0);
  const inerte = INERTES.has(place.vie);

  const toucher = () => {
    if (inerte) return;
    setGeste((n) => n + 1);
    // Vibration très courte, et aucun son : ces gestes ne comptent pas, ne se
    // stockent pas, ne rapportent rien. Ils ne doivent donc pas sonner comme une
    // validation. La seule exception est la cloche, qui sonne d'elle-même.
    haptic('tap');
  };

  useEffect(() => {
    if (reduit) return;
    return onFrame(() => {
      // Dérive **relative au centre de l'écran**, pas à la position absolue de la
      // page : sinon l'offset croît avec le défilement et finit par envoyer les
      // motifs du haut à des centaines de pixels de leur place.
      const ecart = defilement.y + window.innerHeight / 2 - place.centreY;
      // Bornée par une tangente hyperbolique plutôt que par un `clamp` : la
      // parallaxe reste linéaire au centre de l'écran — là où l'on regarde, donc
      // là où elle se voit — et sature en douceur au lieu de buter net. Un motif
      // qui se fige à sa borne est un motif qu'on a vu se figer.
      y.set(derive * Math.tanh((ecart * reglages.parallaxe) / derive));
    });
  }, [derive, place.centreY, reglages.parallaxe, reduit, y]);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: place.x,
        top: place.y,
        width: place.largeur,
        height: place.hauteur,
        y: reduit ? 0 : y,
      }}
    >
      {/* L'ombre est **sous** le motif dans l'ordre de peinture, et hors du masque
          d'enfoncement : c'est le sol, elle ne s'enfonce pas dans elle-même. */}
      <Ombre largeur={place.largeur} couche={place.couche} />

      <span
        className="absolute inset-0"
        style={{
          ...masqueNeige(ENFONCEMENT[place.couche]),
          filter: reglages.flou ? `blur(${reglages.flou}px)` : undefined,
        }}
      >
        <Corps
          vie={place.vie}
          nom={place.nom}
          taille={place.hauteur}
          phase={place.phase}
          miroir={place.miroir}
          reduit={reduit}
          rangLanterne={place.rangLanterne}
          facteurVent={place.facteurVent}
          geste={geste}
        />
        <Voile nom={place.nom} dossier="decor" couche={place.couche} miroir={place.miroir} />
      </span>

      {/* La cible. Hors de l'arbre d'accessibilité et hors du parcours au clavier :
          ces gestes n'ouvrent rien, ne valident rien et ne se racontent pas. Les
          annoncer à un lecteur d'écran ajouterait quarante annonces vides, et les
          rendre focalisables ajouterait quarante tabulations entre deux portes. */}
      {!inerte && (
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          onClick={toucher}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-default bg-transparent"
          style={{
            width: Math.max(CIBLE, place.largeur),
            height: Math.max(CIBLE, place.hauteur),
            pointerEvents: 'auto',
          }}
        />
      )}
    </motion.div>
  );
}

/** Le rouge-gorge, posé près de la porte du jour.
 *
 *  Il n'est pas dans la suite du sentier : sa place dépend de la date, elle change
 *  donc tous les jours, et elle doit être calculée à part. C'est le seul motif du
 *  décor dont la position veut dire quelque chose. */
function RougeGorge({
  positions,
  largeur,
  jourCourant,
  reduit,
}: {
  positions: DoorPosition[];
  largeur: number;
  jourCourant: number;
  reduit: boolean;
}) {
  const porte = positions[jourCourant - 1];
  if (!porte || jourCourant < 1) return null;

  const { largeur: l, hauteur: h } = boite('oiseau', 'L2');
  // Du côté où il reste de la place, et jamais sur la case : il la désigne, il ne
  // la couvre pas.
  const aGauche = porte.x > largeur / 2;
  const x = aGauche
    ? Math.max(8, porte.x - DEMI_PORTE - l - 10)
    : Math.min(largeur - l - 8, porte.x + DEMI_PORTE + 10);

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: x, top: porte.y - h * 0.72, width: l, height: h }}
    >
      <Oiseau nom="oiseau" taille={h} phase={0} miroir={!aGauche} reduit={reduit} />
      <Voile nom="oiseau" dossier="decor" couche="L2" miroir={!aGauche} />
    </div>
  );
}

export default function Motifs({
  positions,
  largeur,
  yHorizon,
  jourCourant,
}: {
  positions: DoorPosition[];
  largeur: number;
  /** La ligne d'horizon : rien du sentier ne se pose au-dessus. */
  yHorizon: number;
  /** Le jour du calendrier, pour poser le rouge-gorge. */
  jourCourant: number;
}) {
  const reduit = useMouvementReduit();
  const places = useMemo(
    () => placer(positions, largeur, yHorizon, jourCourant),
    [positions, largeur, yHorizon, jourCourant],
  );

  return (
    <>
      {places.map((p, i) => (
        <Motif key={`${p.nom}-${i}`} place={p} reduit={reduit} />
      ))}
      <RougeGorge
        positions={positions}
        largeur={largeur}
        jourCourant={jourCourant}
        reduit={reduit}
      />
    </>
  );
}
