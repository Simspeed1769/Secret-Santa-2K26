'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import {
  BoutonJeu,
  Chassis,
  EcranConsigne,
  EcranFin,
  Piece,
  Plateau,
  Signal,
} from '@/components/games/chassis';
import { play } from '@/lib/audio/engine';
import { evenementDuCoup, retour, type Evenement } from '@/lib/games/grammaire';
import { EASE, SPRING } from '@/lib/motion';
import { LIBELLES_DIFFICULTE, type GameProps } from '@/lib/games/types';

/** Wordle actuariel — cinq lettres, six essais, le vocabulaire du métier.
 *
 *  Le jeu respecte le contrat : quatre entrées, un score en sortie, aucune idée de
 *  Firebase, de la date ou du numéro du jour. Le mot est tiré **ici**, à chaque
 *  partie : le contenu Firestore porte bien une liste de mots, mais `redact.ts`
 *  expurge la clé `mots` avant tout envoi (règle 3), et c'est très bien ainsi —
 *  un jeu qui recevrait sa solution du réseau l'exposerait dans l'inspecteur.
 *
 *  Trois partis pris méritent d'être écrits noir sur blanc :
 *
 *  1. **Tout mot de cinq lettres est accepté.** Embarquer un dictionnaire français
 *     pour refuser les propositions coûterait plusieurs centaines de kilo-octets, et
 *     refuser un vrai mot qu'on ne connaîtrait pas est la pire chose qu'un wordle
 *     puisse faire. On annonce la règle dans la consigne, elle ne surprend personne.
 *  2. **Sans accents.** Le lexique est en capitales non accentuées : SANTE, ANNEE.
 *     C'est la convention de tous les wordles français, et elle épargne au joueur de
 *     deviner où l'on a mis les aigus.
 *  3. **La couleur ne porte jamais l'information seule.** Chaque tuile résolue reçoit
 *     une marque interne — disque plein pour « bien placée », anneau pour « présente
 *     ailleurs » — exactement les deux formes des pastilles du mastermind. Le plateau
 *     reste lisible sans percevoir une seule teinte.
 */

type Phase = 'pret' | 'jeu' | 'fin';
type Etat = 'placee' | 'presente' | 'absente';

const LONGUEUR = 5;

/* ---------------------------------------------------------------- lexique ---- */

interface Entree {
  mot: string;
  /** Ce que le mot veut dire chez nous. Affiché à la fin : la porte du jour est
   *  aussi une porte de contenu, et un mot révélé sans son sens est un mot perdu. */
  sens: string;
}

/** Le vocabulaire courant du cabinet — celui que tout le monde a déjà lu. */
const COURANT: readonly Entree[] = [
  { mot: 'PRIME', sens: 'Ce que l’assuré verse en échange de la garantie.' },
  { mot: 'RENTE', sens: 'Un capital transformé en versements réguliers, souvent à vie.' },
  { mot: 'BILAN', sens: 'L’actif d’un côté, le passif de l’autre, à une date donnée.' },
  { mot: 'SANTE', sens: 'La branche qui couvre les frais de soins.' },
  { mot: 'DETTE', sens: 'Un engagement à payer, inscrit au passif.' },
  { mot: 'FONDS', sens: 'Les sommes placées pour faire face aux engagements.' },
  { mot: 'FRAIS', sens: 'Le coût de gestion, déduit de la prime.' },
  { mot: 'BONUS', sens: 'La réduction accordée à qui ne déclare pas de sinistre.' },
  { mot: 'MALUS', sens: 'La majoration inverse du bonus.' },
  { mot: 'ACTIF', sens: 'Ce que l’organisme détient, en face de ses engagements.' },
  { mot: 'RATIO', sens: 'Un rapport entre deux grandeurs. Le nôtre est souvent S/P.' },
  { mot: 'MARGE', sens: 'L’écart entre les fonds disponibles et le minimum requis.' },
  { mot: 'DEVIS', sens: 'Le prix proposé avant souscription.' },
  { mot: 'PERTE', sens: 'Le résultat quand les sinistres dépassent les primes.' },
  { mot: 'TABLE', sens: 'La table de mortalité : combien survivent à chaque âge.' },
  { mot: 'SOLDE', sens: 'Ce qui reste une fois tout compté.' },
  { mot: 'ANNEE', sens: 'L’unité de temps de presque tous nos modèles.' },
  { mot: 'CADRE', sens: 'Le cadre prudentiel : les règles du jeu, fixées ailleurs.' },
  { mot: 'AUDIT', sens: 'La revue indépendante des comptes et des méthodes.' },
  { mot: 'COUTS', sens: 'Le coût moyen d’un sinistre, l’autre moitié de la fréquence.' },
  { mot: 'NORME', sens: 'IFRS 17, Solvabilité II : la norme dit comment compter.' },
  { mot: 'SEUIL', sens: 'La valeur au-delà de laquelle une garantie se déclenche.' },
];

/** Les mots de métier, ceux qui ne sortent qu’en réunion technique. */
const RARE: readonly Entree[] = [
  { mot: 'ECART', sens: 'L’écart-type : la dispersion autour de la moyenne.' },
  { mot: 'SIGMA', sens: 'La lettre qui désigne cet écart-type.' },
  { mot: 'RUINE', sens: 'La probabilité de ruine : celle de ne plus pouvoir payer.' },
  { mot: 'ALEAS', sens: 'L’incertain, matière première de l’actuaire.' },
  { mot: 'BIAIS', sens: 'L’erreur systématique d’un estimateur.' },
  { mot: 'QUOTA', sens: 'La quote-part cédée au réassureur.' },
  { mot: 'INDEX', sens: 'L’indice sur lequel une garantie est revalorisée.' },
  { mot: 'SERIE', sens: 'Une série chronologique : la même grandeur, année après année.' },
  { mot: 'LOGIT', sens: 'La transformation qui ramène une probabilité sur toute la droite.' },
];

interface Reglage {
  essais: number;
  lexique: readonly Entree[];
  /** Largeur de la grille, en pixels — donc la taille des tuiles.
   *
   *  Le jeu tient dans la feuille d’une porte, et non dans un écran entier : environ
   *  cinq cent soixante pixels de haut, clavier compris. La grille est donc bornée
   *  en **largeur** pour que sa hauteur reste constante quel que soit le nombre
   *  d’essais — cinq lignes larges ou six lignes serrées occupent la même place, et
   *  le clavier n’est jamais repoussé sous le pli. */
  largeur: number;
}

/** La difficulté joue sur deux leviers — le lexique et le nombre d’essais — jamais
 *  sur la taille du mot : cinq lettres est la seule longueur qu’un wordle puisse
 *  avoir sans cesser d’en être un. */
const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: { essais: 6, lexique: COURANT, largeur: 206 },
  normal: { essais: 6, lexique: [...COURANT, ...RARE], largeur: 206 },
  difficile: { essais: 5, lexique: [...COURANT, ...RARE], largeur: 242 },
};

const tirerMot = (lexique: readonly Entree[]): Entree =>
  lexique[Math.floor(Math.random() * lexique.length)];

/** « Cinq lettres, 6 essais » : deux nombres dans la même phrase, l'un en toutes
 *  lettres et l'autre en chiffres. Le nombre d'essais est une donnée, mais dans
 *  cette phrase-là c'est de la prose. Deux valeurs possibles, deux mots. */
const EN_TOUTES_LETTRES: Record<number, string> = { 5: 'cinq', 6: 'six' };

/* ------------------------------------------------------------------ règles ---- */

/** Comptage classique, en deux passes : les bien placées d’abord, les présentes
 *  ensuite sur ce qui reste — sinon une lettre en double serait comptée deux fois. */
function comparer(essai: string, mot: string): Etat[] {
  const etats: Etat[] = Array.from({ length: LONGUEUR }, () => 'absente');
  const restantes = new Map<string, number>();

  for (let i = 0; i < LONGUEUR; i += 1) {
    if (essai[i] === mot[i]) etats[i] = 'placee';
    else restantes.set(mot[i], (restantes.get(mot[i]) ?? 0) + 1);
  }

  for (let i = 0; i < LONGUEUR; i += 1) {
    if (etats[i] === 'placee') continue;
    const reste = restantes.get(essai[i]) ?? 0;
    if (reste > 0) {
      etats[i] = 'presente';
      restantes.set(essai[i], reste - 1);
    }
  }

  return etats;
}

/** L’état d’une lettre au clavier ne redescend jamais : une lettre sue bien placée
 *  le reste, même si l’essai suivant la met ailleurs. */
const RANG: Record<Etat, number> = { absente: 1, presente: 2, placee: 3 };

function fusionner(clavier: Map<string, Etat>, essai: string, etats: Etat[]): Map<string, Etat> {
  const suivant = new Map(clavier);
  for (let i = 0; i < LONGUEUR; i += 1) {
    const connu = suivant.get(essai[i]);
    if (!connu || RANG[etats[i]] > RANG[connu]) suivant.set(essai[i], etats[i]);
  }
  return suivant;
}

/** Ce que vaut un essai, pour la série.
 *
 *  Un wordle n’a pas de coup « juste » ni de coup « faux » : on resserre, ou l’on
 *  tourne en rond. La série se lit donc comme au mastermind — un essai qui en
 *  apprend davantage que tous les précédents. Une lettre bien placée pèse deux fois
 *  une lettre seulement présente, parce qu’elle en dit deux fois plus. */
const poids = (etats: Etat[]) =>
  etats.reduce((somme, e) => somme + (e === 'placee' ? 2 : e === 'presente' ? 1 : 0), 0);

/* -------------------------------------------------------------- le clavier ---- */

/** AZERTY, la disposition que les doigts connaissent déjà.
 *
 *  Les touches font 44 px de haut et non 64 : dix colonnes sur 390 px n’en laissent
 *  pas le choix, et un clavier se juge à sa disposition avant de se juger à la taille
 *  de ses touches. C’est le seul écran du projet qui déroge à la cible tactile, et
 *  les deux touches d’action — celles qu’on manque vraiment — sont, elles, larges. */
const RANGEES = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'] as const;

/* ------------------------------------------------------------- la cascade ---- */

/** Le retournement des tuiles **est** la signature du jeu.
 *
 *  Trois cents millisecondes par tuile, cent de décalage : la ligne met sept
 *  dixièmes de seconde à se lire, de gauche à droite. C’est long, et c’est
 *  délibéré — c’est le seul moment du wordle où l’on ne décide rien, et c’est
 *  précisément pour cela qu’il faut le regarder. Le verdict tombe lettre après
 *  lettre, et l’on a le temps d’espérer entre deux.
 *
 *  Deux corollaires, tenus à la milliseconde près :
 *
 *  — **la couleur bascule au milieu du pivot**, quand la tuile est sur la tranche.
 *    Une tuile déjà dorée qui commence à tourner a vendu la mèche avant de bouger ;
 *    la face résolue est donc une seconde couche, révélée d’une coupe franche à la
 *    moitié exacte. Aucune couleur n’est animée — c’est une opacité, et rien d’autre.
 *
 *  — **le clavier ne se recolore qu’à la fin de la cascade.** Une touche qui vire au
 *    gris pendant que la quatrième tuile tourne encore raconte la fin du film. */
const FLIP = { duree: 0.3, decalage: 0.1 } as const;

/** Durée totale de la cascade, en millisecondes. Sept cents pour cinq tuiles. */
const CASCADE_MS = ((LONGUEUR - 1) * FLIP.decalage + FLIP.duree) * 1000;

/** La vague de victoire : chaque tuile saute après sa voisine, et la ligne ondule.
 *  Elle part **après** la cascade, jamais pendant — deux mouvements simultanés sur
 *  le même objet, et l’on ne sait plus lequel on regarde. */
const VAGUE = { duree: 0.44, decalage: 0.06, hauteur: -15 } as const;

/** Le refus d’un mot incomplet : la ligne tremble, et **les lettres restent**.
 *  Effacer la saisie punirait une hésitation ; la secousse suffit à dire non. */
const REFUS = { duree: 0.36, amplitude: [0, -9, 8, -6, 3, 0] } as const;

/* ---------------------------------------------------------------- pixels ------ */

const FONDS: Record<Etat, { fond: string; texte: string; bordure: string }> = {
  placee: { fond: '#D4AF6A', texte: '#0B1220', bordure: '#D4AF6A' },
  presente: { fond: 'rgba(143,168,196,0.28)', texte: '#F7F4EF', bordure: '#8FA8C4' },
  absente: { fond: 'rgba(247,244,239,0.04)', texte: 'rgba(247,244,239,0.38)', bordure: 'rgba(247,244,239,0.10)' },
};

const NOMS: Record<Etat, string> = {
  placee: 'bien placée',
  presente: 'présente ailleurs',
  absente: 'absente',
};

/** La marque interne : disque plein pour « bien placée », anneau pour « présente ».
 *  Les deux formes des pastilles du mastermind, réemployées telles quelles. */
function Marque({ etat }: { etat: Etat }) {
  if (etat === 'placee') {
    return <span aria-hidden className="absolute right-1.5 bottom-1.5 h-[7px] w-[7px] rounded-full bg-nuit" />;
  }
  if (etat === 'presente') {
    return (
      <span
        aria-hidden
        className="absolute right-1.5 bottom-1.5 h-[7px] w-[7px] rounded-full border-[1.5px] border-givre"
      />
    );
  }
  return null;
}

/** Une tuile de la grille.
 *
 *  Deux faces empilées : la face vide — un simple contour — et la face résolue, qui
 *  porte la couleur, la lettre dans sa teinte de contraste et la marque. Le pivot
 *  `rotateX` va de 0 à 90 puis revient, et la face résolue apparaît d’une coupe
 *  franche à l’instant du 90 : c’est ce qui donne l’illusion qu’elle s’est peinte
 *  sur la face cachée.
 *
 *  Seule la dernière ligne s’anime. Les précédentes sont déjà retournées, et
 *  rejouer leur pivot à chaque frappe ferait claquer toute la grille. */
function Tuile({
  lettre,
  etat,
  index,
  anime,
  vague,
  reducedMotion,
}: {
  lettre: string;
  etat: Etat | null;
  index: number;
  /** Cette ligne vient d’être proposée : elle se retourne. */
  anime: boolean;
  /** Cette ligne est la bonne : elle ondule, une fois la cascade finie. */
  vague: boolean;
  reducedMotion: boolean;
}) {
  const decor = etat ? FONDS[etat] : null;
  const pivote = anime && !reducedMotion;
  const ondule = vague && !reducedMotion;

  const mouvement: Record<string, number | number[]> = { rotateX: 0, y: 0, scale: 1 };
  const cadence: Record<string, object> = {};

  if (pivote) {
    mouvement.rotateX = [0, 90, 0];
    cadence.rotateX = {
      duration: FLIP.duree,
      times: [0, 0.5, 1],
      delay: index * FLIP.decalage,
      ease: EASE.standard,
    };
  }

  if (ondule) {
    const depart = CASCADE_MS / 1000 + index * VAGUE.decalage;
    mouvement.y = [0, VAGUE.hauteur, 0];
    mouvement.scale = [1, 1.07, 1];
    cadence.y = { duration: VAGUE.duree, delay: depart, ease: EASE.standard };
    cadence.scale = { duration: VAGUE.duree, delay: depart, ease: EASE.standard };
  }

  return (
    <motion.div
      className="relative aspect-square flex-1"
      initial={false}
      animate={mouvement}
      transition={cadence}
    >
      {/* La face vide. C’est elle que lit un lecteur d’écran : la face résolue est
          un doublon visuel, et la ligne porte déjà sa description complète. */}
      <span
        className="absolute inset-0 grid place-items-center rounded-[12px] border"
        style={{ borderColor: lettre ? 'rgba(247,244,239,0.28)' : 'rgba(247,244,239,0.10)' }}
      >
        {/* La lettre pousse d’un cran quand on la tape : le plateau répond à la
            frappe avant même d’avoir jugé le mot. */}
        <motion.span
          key={lettre || 'vide'}
          className="font-display text-[21px] leading-none text-neige"
          initial={lettre && !reducedMotion ? { scale: 0.6, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={SPRING.pop}
        >
          {lettre}
        </motion.span>
      </span>

      {/* La face résolue, révélée au pivot. Coupe franche : une durée nulle, un
          retard calé sur la moitié exacte du retournement. */}
      <motion.span
        aria-hidden
        className="absolute inset-0 grid place-items-center rounded-[12px] border"
        style={{
          borderColor: decor?.bordure ?? 'transparent',
          backgroundColor: decor?.fond ?? 'transparent',
          color: decor?.texte ?? '#F7F4EF',
        }}
        initial={false}
        animate={{ opacity: etat ? 1 : 0 }}
        transition={{
          duration: 0,
          delay: pivote ? index * FLIP.decalage + FLIP.duree / 2 : 0,
        }}
      >
        <span className="font-display text-[21px] leading-none">{lettre}</span>
        {etat && <Marque etat={etat} />}
      </motion.span>
    </motion.div>
  );
}

/** Une touche du clavier.
 *
 *  Sa couleur n’est pas une transition CSS mais une **couche** qu’on révèle en
 *  opacité : `transition-colors` anime `background-color`, donc repeint, et le
 *  budget du projet interdit d’animer autre chose que `transform` et `opacity`.
 *  C’est aussi, accessoirement, le même procédé que les tuiles — une seule idée
 *  pour deux endroits vaut mieux que deux idées pour deux endroits. */
function Touche({
  lettre,
  etat,
  onPress,
  reducedMotion,
}: {
  lettre: string;
  etat: Etat | null;
  onPress: () => void;
  reducedMotion: boolean;
}) {
  const decor = etat ? FONDS[etat] : null;

  return (
    <Piece reducedMotion={reducedMotion} className="flex-1">
      <BoutonJeu
        onPress={onPress}
        reducedMotion={reducedMotion}
        ton="nu"
        aria-label={etat ? `${lettre}, ${NOMS[etat]}` : lettre}
        className="relative grid h-[44px] w-full place-items-center rounded-[10px] border border-neige/12 bg-neige/5 font-display text-[16px] text-neige"
      >
        {lettre}
        <motion.span
          aria-hidden
          className="absolute inset-0 grid place-items-center rounded-[10px] border font-display text-[16px]"
          style={{
            borderColor: decor?.bordure ?? 'transparent',
            backgroundColor: decor?.fond ?? 'transparent',
            color: decor?.texte ?? '#F7F4EF',
          }}
          initial={false}
          animate={{ opacity: etat ? 1 : 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.26, ease: EASE.standard }}
        >
          {lettre}
        </motion.span>
      </BoutonJeu>
    </Piece>
  );
}

/** Une ligne de la grille, et son refus.
 *
 *  La secousse vit ici plutôt que sur la grille entière : c’est **cette** ligne-là
 *  qu’on refuse, et faire trembler six lignes pour une seule ferait passer un
 *  détail de saisie pour une faute de jeu. Le déclencheur est un compteur — deux
 *  refus de suite doivent trembler deux fois. */
function Ligne({
  refus,
  reducedMotion,
  children,
}: {
  refus: number;
  reducedMotion: boolean;
  children: ReactNode;
}) {
  const corps = useAnimationControls();

  useEffect(() => {
    if (refus === 0 || reducedMotion) return;
    void corps.start({
      x: [...REFUS.amplitude],
      transition: { duration: REFUS.duree, ease: EASE.standard },
    });
  }, [refus, corps, reducedMotion]);

  return (
    <motion.div animate={corps} className="flex gap-1.5">
      {children}
    </motion.div>
  );
}

/* --------------------------------------------------------------- composant ---- */

export default function Wordle({ onComplete, onQuit, difficulty, reducedMotion }: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [secret] = useState<Entree>(() => tirerMot(reglage.lexique));
  const [essais, setEssais] = useState<{ mot: string; etats: Etat[] }[]>([]);
  const [saisie, setSaisie] = useState('');
  const [clavier, setClavier] = useState<Map<string, Etat>>(() => new Map());
  const [gagne, setGagne] = useState(false);
  const [serie, setSerie] = useState(0);
  /** Nombre de mots incomplets refusés. Il ne sert qu’à faire trembler la ligne. */
  const [refus, setRefus] = useState(0);
  const [signal, setSignal] = useState<{ evenement: Evenement | null; coup: number }>({
    evenement: null,
    coup: 0,
  });

  const minuteries = useRef<number[]>([]);
  const verrou = useRef(false);

  /** Toutes les temporisations passent par ici : la partie peut être quittée en plein
   *  milieu d’une cascade, et rien ne doit continuer à sonner après le démontage. */
  const programmer = useCallback((fn: () => void, delai: number) => {
    minuteries.current.push(window.setTimeout(fn, delai));
  }, []);

  useEffect(
    () => () => {
      minuteries.current.forEach((id) => window.clearTimeout(id));
      minuteries.current = [];
    },
    [],
  );

  const coups = essais.length;
  const meilleur = useMemo(() => essais.reduce((max, e) => Math.max(max, poids(e.etats)), 0), [essais]);
  const placees = useMemo(
    () => essais.reduce((max, e) => Math.max(max, e.etats.filter((x) => x === 'placee').length), 0),
    [essais],
  );

  /** Le score est le nombre d’essais restants, ramené sur 0–100 : trouver du premier
   *  coup vaut 100, épuiser ses essais vaut 0. Exactement la formule du mastermind —
   *  deux jeux de déduction ne peuvent pas noter de deux façons différentes. */
  const score = useMemo(() => {
    if (!gagne) return 0;
    const restants = reglage.essais - coups;
    return Math.max(0, Math.min(100, Math.round((restants / (reglage.essais - 1)) * 100)));
  }, [gagne, coups, reglage.essais]);

  /* ---------------------------------------------------------------- coup ---- */

  const proposer = useCallback(() => {
    if (phase !== 'jeu' || verrou.current) return;
    if (saisie.length < LONGUEUR) {
      // Un mot incomplet n’est pas une faute : on le refuse sans le punir. La ligne
      // tremble, le son est mat, **les lettres restent**. Effacer la saisie
      // reviendrait à sanctionner une hésitation.
      retour('faux');
      setRefus((r) => r + 1);
      return;
    }

    const etats = comparer(saisie, secret.mot);
    const juste = saisie === secret.mot;
    const suivants = [...essais, { mot: saisie, etats }];
    const fini = juste || suivants.length >= reglage.essais;

    verrou.current = true;
    setEssais(suivants);
    setSaisie('');
    if (juste) setGagne(true);

    const cascade = reducedMotion ? 160 : CASCADE_MS;

    /* Chaque tuile sonne **à son pivot**, jamais à l’appui : le grain tombe à
       l’instant où la couleur apparaît, et la cascade s’entend autant qu’elle se
       voit. Le demi-ton monte de tuile en tuile — c’est la même mécanique que la
       série, réemployée pour tenir sept dixièmes de seconde d’attente. */
    if (reducedMotion) {
      play('tap');
    } else {
      for (let i = 0; i < LONGUEUR; i += 1) {
        programmer(
          () => play('tap', { demiTons: i }),
          (i * FLIP.decalage + FLIP.duree / 2) * 1000,
        );
      }
    }

    /* Le verdict arrive **après** la cascade, jamais pendant : on ne félicite pas
       quelqu’un avant de lui avoir montré pourquoi. Le clavier se recolore au même
       instant — pas une milliseconde plus tôt. « Juste » ici, c’est un essai qui en
       apprend plus que tous les précédents. */
    const progres = poids(etats) > meilleur;
    const serieApres = progres ? serie + 1 : 0;
    const evenement = evenementDuCoup(progres, serieApres, serie);
    programmer(() => {
      setClavier((c) => fusionner(c, saisie, etats));
      setSerie(serieApres);
      retour(evenement, serieApres);
      setSignal((s) => ({ evenement, coup: s.coup + 1 }));
    }, cascade);

    /* La vague de victoire : la ligne ondule, et chaque tuile sonne un demi-ton
       plus haut que la précédente. Le mouvement et le son partent ensemble. */
    if (juste && !reducedMotion) {
      for (let i = 0; i < LONGUEUR; i += 1) {
        programmer(
          () => play('sparkle', { demiTons: 4 + i }),
          cascade + i * VAGUE.decalage * 1000,
        );
      }
    }

    if (fini) {
      // On laisse la vague finir avant de changer d’écran : couper une victoire au
      // milieu de sa célébration est la seule chose qui puisse la gâcher.
      const celebration = juste && !reducedMotion
        ? (LONGUEUR - 1) * VAGUE.decalage * 1000 + VAGUE.duree * 1000 + 320
        : 620;
      programmer(() => setPhase('fin'), cascade + celebration);
    } else {
      programmer(() => {
        verrou.current = false;
      }, cascade);
    }
  }, [phase, saisie, secret.mot, essais, reglage.essais, reducedMotion, programmer, meilleur, serie]);

  const taper = useCallback(
    (touche: string) => {
      if (phase !== 'jeu' || verrou.current) return;
      if (touche === 'entree') {
        proposer();
        return;
      }
      if (touche === 'effacer') {
        setSaisie((s) => s.slice(0, -1));
        return;
      }
      setSaisie((s) => (s.length >= LONGUEUR ? s : s + touche));
    },
    [phase, proposer],
  );

  /* Le clavier physique reste utilisable : l’application tourne aussi sur desktop. */
  useEffect(() => {
    if (phase !== 'jeu') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') taper('entree');
      else if (e.key === 'Backspace') taper('effacer');
      else if (/^[a-zA-Z]$/.test(e.key)) taper(e.key.toUpperCase());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, taper]);

  /* ------------------------------------------------------------- consigne ---- */

  if (phase === 'pret') {
    return (
      <EcranConsigne
        titre="Wordle actuariel"
        difficulte={difficulty}
        onCommencer={() => setPhase('jeu')}
        onQuit={onQuit}
        reducedMotion={reducedMotion}
      >
        <p>
          Cinq lettres, {EN_TOUTES_LETTRES[reglage.essais] ?? reglage.essais} essais. Le mot est
          tiré du vocabulaire du métier. Une tuile dorée signale une lettre bien placée, une tuile
          givrée une lettre présente mais ailleurs.
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-givre">
          Tout mot de cinq lettres est accepté, et le lexique s’écrit sans accents.
        </p>
      </EcranConsigne>
    );
  }

  /* -------------------------------------------------------------- résultat ---- */

  if (phase === 'fin') {
    return (
      <EcranFin
        entete={gagne ? 'Mot trouvé' : 'Essais épuisés'}
        score={score}
        cartes={[
          { valeur: `${coups}/${reglage.essais}`, libelle: 'essais joués' },
          { valeur: `${placees}/5`, libelle: 'lettres placées' },
          { valeur: LIBELLES_DIFFICULTE[difficulty], libelle: 'difficulté' },
        ]}
        onComplete={onComplete}
        reducedMotion={reducedMotion}
      >
        {/* Le mot est révélé dans les deux cas, et son sens avec lui : on ne referme
            pas une porte sur une question sans réponse, et la case du jour est aussi
            une case de contenu. */}
        <div className="flex flex-col items-center gap-3">
          <ul className="flex list-none gap-1.5">
            {secret.mot.split('').map((lettre, i) => (
              <motion.li
                key={i}
                className="grid h-[46px] w-[46px] place-items-center rounded-[12px] font-display text-[22px]"
                style={{ backgroundColor: '#D4AF6A', color: '#0B1220' }}
                initial={reducedMotion ? false : { scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ ...SPRING.pop, delay: reducedMotion ? 0 : 0.1 + i * 0.04 }}
              >
                {lettre}
              </motion.li>
            ))}
          </ul>
          <p className="max-w-[300px] text-[13.5px] leading-relaxed text-givre">{secret.sens}</p>
        </div>
      </EcranFin>
    );
  }

  /* ------------------------------------------------------------- la partie ---- */

  const lignes = Array.from({ length: reglage.essais }, (_, ligne) => {
    if (ligne < coups) return essais[ligne];
    if (ligne === coups) return { mot: saisie.padEnd(LONGUEUR), etats: null };
    return { mot: ' '.repeat(LONGUEUR), etats: null };
  });

  return (
    <Chassis
      etape={`Essai ${Math.min(coups + 1, reglage.essais)} sur ${reglage.essais}`}
      avancement={coups / reglage.essais}
      compteur={{ valeur: `${placees}/5`, libelle: 'lettres placées' }}
      serie={serie}
      onQuit={onQuit}
      reducedMotion={reducedMotion}
    >
      <Plateau className="flex flex-col gap-3">
        {/* La grille. Le signal du coup se pose ici, sur ce que le joueur regardait
            déjà — jamais sur le clavier, qui n’est qu’un moyen. */}
        <Piece reducedMotion={reducedMotion}>
          <Signal
            evenement={signal.evenement}
            coup={signal.coup}
            reducedMotion={reducedMotion}
            rayon={16}
          >
            <div className="mx-auto flex w-full flex-col gap-1.5" style={{ maxWidth: reglage.largeur }}>
              {lignes.map((ligne, index) => (
                <Ligne
                  key={index}
                  reducedMotion={reducedMotion}
                  refus={index === coups ? refus : 0}
                >
                  {ligne.etats && (
                    <span className="sr-only">
                      {ligne.mot}
                      {' — '}
                      {ligne.etats
                        .map((etat, i) => `${ligne.mot[i]} ${NOMS[etat]}`)
                        .join(', ')}
                    </span>
                  )}
                  {Array.from({ length: LONGUEUR }, (_, i) => (
                    <Tuile
                      key={i}
                      lettre={ligne.mot[i]?.trim() ?? ''}
                      etat={ligne.etats ? ligne.etats[i] : null}
                      index={i}
                      anime={index === coups - 1}
                      vague={gagne && index === coups - 1}
                      reducedMotion={reducedMotion}
                    />
                  ))}
                </Ligne>
              ))}
            </div>
          </Signal>
        </Piece>

        {/* Le clavier. Un plateau dans le plateau : les touches se cadencent entre
            elles, et non avec la grille — ce sont deux objets, pas trente-cinq. */}
        <Plateau className="flex flex-col gap-1.5">
          {RANGEES.map((rangee, r) => (
            <div key={rangee} className="flex justify-center gap-1.5">
              {r === 2 && (
                <Piece reducedMotion={reducedMotion} className="flex-[1.6]">
                <BoutonJeu
                  onPress={() => taper('effacer')}
                  reducedMotion={reducedMotion}
                  aria-label="Effacer"
                  className="grid h-[44px] w-full place-items-center rounded-[10px] border border-neige/12 bg-neige/5 text-givre"
                  ton="nu"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 5h11v14H9L3 12z" />
                    <path d="m13 9 4 6M17 9l-4 6" />
                  </svg>
                </BoutonJeu>
                </Piece>
              )}

              {rangee.split('').map((lettre) => (
                <Touche
                  key={lettre}
                  lettre={lettre}
                  etat={clavier.get(lettre) ?? null}
                  onPress={() => taper(lettre)}
                  reducedMotion={reducedMotion}
                />
              ))}

              {r === 2 && (
                <Piece reducedMotion={reducedMotion} className="flex-[1.6]">
                <BoutonJeu
                  onPress={() => taper('entree')}
                  reducedMotion={reducedMotion}
                  ton="nu"
                  aria-label="Proposer le mot"
                  className={`grid h-[44px] w-full place-items-center rounded-[10px] border font-display text-[12px] tracking-[0.08em] ${
                    saisie.length === LONGUEUR
                      ? 'border-or/45 bg-or/12 text-or'
                      : 'border-neige/12 bg-neige/5 text-neige/45'
                  }`}
                >
                  ENTRÉE
                </BoutonJeu>
                </Piece>
              )}
            </div>
          ))}
        </Plateau>
      </Plateau>
    </Chassis>
  );
}
