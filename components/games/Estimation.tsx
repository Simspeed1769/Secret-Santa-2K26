'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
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
import { haptic } from '@/lib/haptics';
import { evenementDuCoup, retour, type Evenement } from '@/lib/games/grammaire';
import { EASE, SPRING } from '@/lib/motion';
import { bornerScore, type GameProps } from '@/lib/games/types';

/** Estimation — l'ordre de grandeur.
 *
 *  Six questions chiffrées, jamais de juste ou faux : le score mesure la proximité.
 *  Se tromper d'un facteur deux rapporte encore des points, et personne ne repart
 *  avec zéro. C'est le métier même du cabinet : savoir de quelle taille est une chose
 *  avant de savoir sa valeur exacte.
 *
 *  La saisie passe par un curseur logarithmique — on parcourt trois ordres de grandeur
 *  au pouce sans jamais taper « 678 000 ». La révélation réutilise le même axe : le
 *  pouce reste où on l'a laissé, l'aiguille de la vérité vient s'y poser en ressort.
 *
 *  Le jeu ne connaît ni Firebase, ni la date, ni le numéro du jour : quatre entrées,
 *  un score. Les six questions vivent dans le module — le contrat ne transporte pas
 *  de contenu.
 */

type Phase = 'pret' | 'jeu' | 'fin';

interface Question {
  /** L'énoncé, court : il doit tenir sur 390 px sans passer à la ligne trois fois. */
  enonce: string;
  unite: string;
  /** La valeur vraie, dans l'unité affichée. */
  verite: number;
  /** Bornes du curseur. Échelle logarithmique entre les deux. */
  min: number;
  max: number;
  /** Une ligne de contexte, révélée avec la réponse. */
  contexte: string;
}

/* Six chiffres de référence du métier : longévité, marché, démographie, provisions,
   grand âge, sinistralité. Ordres de grandeur français, arrondis à trois chiffres. */
const QUESTIONS: readonly Question[] = [
  {
    enonce: "Espérance de vie à la naissance des femmes, en France",
    unite: 'ans',
    verite: 85.7,
    min: 40,
    max: 120,
    contexte:
      "Celle des hommes est de 80 ans : près de six années d'écart, un des plus marqués d'Europe de l'Ouest.",
  },
  {
    enonce: "Cotisations collectées en un an par le marché français de l'assurance",
    unite: "milliards d'euros",
    verite: 250,
    min: 5,
    max: 2000,
    contexte:
      "Environ 9 % du produit intérieur brut, dont un peu plus de la moitié pour l'assurance vie.",
  },
  {
    enonce: 'Naissances enregistrées en France en 2023',
    unite: 'naissances',
    verite: 678000,
    min: 50000,
    max: 3000000,
    contexte:
      "Le plus bas niveau depuis 1945, avec un indicateur de fécondité descendu à 1,68 enfant par femme.",
  },
  {
    enonce: "Encours de l'assurance vie détenu par les ménages français",
    unite: "milliards d'euros",
    verite: 1900,
    min: 50,
    max: 10000,
    contexte:
      "Leur premier placement financier, loin devant les livrets réglementés et l'épargne logement.",
  },
  {
    enonce: 'Personnes de 100 ans ou plus vivant en France',
    unite: 'personnes',
    verite: 30000,
    min: 300,
    max: 300000,
    contexte:
      "Elles étaient un millier en 1970 ; les projections en annoncent plus de 200 000 en 2070.",
  },
  {
    enonce: 'Personnes tuées sur les routes de France métropolitaine en un an',
    unite: 'personnes',
    verite: 3200,
    min: 500,
    max: 200000,
    contexte:
      "Cinq fois moins qu'en 1972 et ses 16 500 morts, pour un trafic aujourd'hui bien supérieur.",
  },
];

/** Barème par question, sur 100. L'erreur est relative : |estimation − vérité| / vérité.
 *  Le plancher à 10 est volontaire — on ne punit pas d'avoir tenté. */
const PALIERS = [
  { tolerance: 0.05, points: 100 },
  { tolerance: 0.1, points: 85 },
  { tolerance: 0.25, points: 65 },
  { tolerance: 0.5, points: 45 },
  { tolerance: 1, points: 25 },
] as const;

const PLANCHER = 10;

/** La difficulté ne change que la largeur des paliers : elle resserre ou desserre la
 *  tolérance, elle ne touche ni au nombre de questions ni au contenu. */
const REGLAGES: Record<GameProps['difficulty'], { facteur: number }> = {
  facile: { facteur: 2 },
  normal: { facteur: 1 },
  difficile: { facteur: 0.5 },
};

/** Où passe la frontière entre « juste » et « faux », pour la grammaire commune.
 *
 *  Ce jeu n'a pas de bonne réponse — c'est son propos, et le barème reste gradué.
 *  Mais la grammaire, elle, n'a que deux signaux, et un jeu qui inventerait un
 *  troisième retour rompt la promesse du châssis : le même geste doit vouloir dire
 *  la même chose dans les six. On tranche donc à 65 points, c'est-à-dire à un quart
 *  d'écart — au-delà, on n'a plus l'ordre de grandeur, et le dire est un service. */
const SEUIL_JUSTE = 65;

function noter(ecart: number, facteur: number): number {
  for (const palier of PALIERS) {
    if (ecart <= palier.tolerance * facteur) return palier.points;
  }
  return PLANCHER;
}

/* ------------------------------------------------------------ nombres ------- */

const FORMAT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** Trois chiffres significatifs : le curseur ne doit jamais afficher 678 342. */
function significatif(valeur: number): number {
  if (valeur <= 0) return 0;
  const pas = Math.pow(10, Math.floor(Math.log10(valeur)) - 2);
  return Math.round(valeur / pas) * pas;
}

const nombreFr = (valeur: number) => FORMAT.format(significatif(valeur));
const pourcent = (part: number) => `${Math.round(part * 100)} %`;

/** Le curseur est linéaire en pas, logarithmique en valeur : un pouce parcourt trois
 *  ordres de grandeur sans que le bas de l'échelle soit inutilisable. */
const PAS = 1000;
const valeurDe = (t: number, q: Question) => q.min * Math.pow(q.max / q.min, t);

/* ------------------------------------------------------------- la molette ---- */

/** La saisie se fait sur une **molette lourde**, pas sur un curseur.
 *
 *  Un curseur se pose : on met le pouce à l’endroit voulu et c’est fini. Une molette
 *  se **lance** : on la pousse, elle continue, elle ralentit, elle s’arrête. C’est le
 *  seul geste de tout le calendrier qui ait une inertie, et il est ici parce que la
 *  question posée n’est pas « quelle valeur » mais « quel ordre de grandeur » — on
 *  cherche une zone, on la dépasse, on revient.
 *
 *  Deux décisions qui tiennent tout :
 *
 *  — **le poids.** `power` bas et `timeConstant` haut : le lancer va moins loin qu’un
 *    défilement de liste, et il met plus longtemps à s’éteindre. Une molette légère
 *    part au bout du monde au moindre geste et devient inutilisable sur trois ordres
 *    de grandeur.
 *  — **les crans.** La graduation est peinte une fois dans un dégradé répété, et l’on
 *    ne translate que la bande. Aucun nœud par graduation — il en faudrait deux
 *    cents — et rien d’animé que du `transform`.
 */
const MOLETTE = {
  /** Course totale de la molette, en pixels, pour aller du minimum au maximum. */
  course: 1120,
  /** L’inertie. Voir `dragTransition` de Motion. */
  poids: { power: 0.22, timeConstant: 460, modifyTarget: undefined } as const,
  /** Nombre de crans qui sonnent sur toute la course. */
  crans: 26,
} as const;

function Molette({
  t,
  verrouillee,
  onChange,
  onCran,
  etiquette,
  etiquetteValeur,
  reducedMotion,
}: {
  /** Position courante, de 0 à 1. */
  t: number;
  verrouillee: boolean;
  onChange: (t: number) => void;
  onCran: () => void;
  etiquette: string;
  etiquetteValeur: string;
  reducedMotion: boolean;
}) {
  const x = useMotionValue(-t * MOLETTE.course);
  const cran = useRef(Math.round(t * MOLETTE.crans));

  // Valider fige la molette : l'inertie d'un lancer peut courir une demi-seconde
  // de plus, et rien ne doit plus bouger sous un chiffre déjà noté.
  useEffect(() => {
    if (verrouillee) x.stop();
  }, [verrouillee, x]);

  useMotionValueEvent(x, 'change', (valeur) => {
    const suivant = Math.min(1, Math.max(0, -valeur / MOLETTE.course));
    onChange(suivant);
    const c = Math.round(suivant * MOLETTE.crans);
    if (c !== cran.current) {
      cran.current = c;
      onCran();
    }
  });

  return (
    <div className="relative h-[74px] overflow-hidden rounded-[16px] border border-neige/10 bg-neige/[0.03]">
      {/* La bande graduée. Elle déborde largement de part et d’autre pour qu’on ne
          voie jamais son bout — une molette n’a pas de fin visible. */}
      {/* La bande doit rester sous le cadre sur **toute** la course : sa largeur est
          donc celle du cadre plus la course, débordant d'une demi-largeur de chaque
          côté. Une bande trop courte sort du champ au bout de quelques centaines de
          pixels — et comme c'est elle qu'on saisit, la molette cesse alors d'être
          saisissable au moment précis où l'on en a le plus besoin. */}
      <motion.div
        className="absolute inset-y-0 cursor-grab active:cursor-grabbing"
        style={{
          x,
          left: '-50%',
          width: `calc(200% + ${MOLETTE.course}px)`,
          touchAction: 'none',
        }}
        drag={verrouillee ? false : 'x'}
        dragConstraints={{ left: -MOLETTE.course, right: 0 }}
        dragElastic={0.04}
        dragMomentum={!reducedMotion}
        dragTransition={{ power: MOLETTE.poids.power, timeConstant: MOLETTE.poids.timeConstant }}
      >
        {/* Les graduations : un dégradé répété, peint une fois. Les grandes tous les
            cinq crans, les petites entre. */}
        <div
          aria-hidden
          className="absolute inset-x-0 top-1/2 h-6 -translate-y-1/2"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(247,244,239,0.42) 0 1.5px, transparent 1.5px 16px)',
          }}
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-1/2 h-11 -translate-y-1/2"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(240,220,168,0.75) 0 2px, transparent 2px 80px)',
          }}
        />
      </motion.div>

      {/* Les deux voiles de bord : la graduation s’efface avant d’atteindre le cadre,
          pour qu’on la sente continuer au-delà. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-14"
        style={{ background: 'linear-gradient(90deg, #131C2E 0%, rgba(19,28,46,0) 100%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-14"
        style={{ background: 'linear-gradient(270deg, #131C2E 0%, rgba(19,28,46,0) 100%)' }}
      />

      {/* L’index : il ne bouge jamais. C’est le repère, la molette passe dessous. */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-0">
        <div className="halo-or absolute top-1/2 left-0 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40" />
        <div className="absolute top-1/2 left-0 h-12 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-or-clair" />
      </div>

      {/* Le clavier garde la main : une molette au pouce n’est pas une molette au
          clavier, et l’application tourne aussi sur desktop.
      
          `pointer-events: none` est ici la ligne essentielle. Sans elle, ce champ
          invisible recouvre la molette et **intercepte le geste** : on croit lancer
          la bande, on déplace en réalité un curseur natif, et toute l’inertie qu’on
          vient d’écrire ne s’exécute jamais. Le clavier, lui, n’a pas besoin du
          pointeur — la tabulation l’atteint, les flèches le pilotent. */}
      <input
        type="range"
        min={0}
        max={1000}
        step={1}
        value={Math.round(t * 1000)}
        disabled={verrouillee}
        onChange={(e) => {
          const suivant = Number(e.target.value) / 1000;
          x.set(-suivant * MOLETTE.course);
        }}
        aria-label={etiquette}
        aria-valuetext={etiquetteValeur}
        className="pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent opacity-0"
      />
    </div>
  );
}

/** Les cadences de la révélation. La barre et le compteur partagent la même : le
 *  score **suit** la barre, il ne la double pas et ne la précède pas. */
const REVELATION = { glissement: 0.14, remplissage: 0.8 } as const;

/** Un nombre qui monte, exactement au rythme de la barre voisine.
 *
 *  Ni intervalle ni boucle : une valeur de mouvement animée par la même courbe que
 *  la barre, arrondie à l’affichage. C’est ce qui garantit qu’ils arrivent ensemble
 *  — deux minuteries séparées finiraient toujours par se décaler d’une frame ou deux,
 *  et l’œil voit ce décalage-là. */
function Compteur({
  valeur,
  duree,
  retard,
  reducedMotion,
}: {
  valeur: number;
  duree: number;
  retard: number;
  reducedMotion: boolean;
}) {
  const [affiche, setAffiche] = useState(reducedMotion ? valeur : 0);
  const compte = useMotionValue(0);

  useMotionValueEvent(compte, 'change', (v) => setAffiche(Math.round(v)));

  useEffect(() => {
    if (reducedMotion) {
      setAffiche(valeur);
      return;
    }
    const commande = animate(compte, valeur, { duration: duree, delay: retard, ease: EASE.standard });
    return () => commande.stop();
  }, [valeur, duree, retard, reducedMotion, compte]);

  return <>{affiche}</>;
}

interface Resultat {
  ecart: number;
  points: number;
  estimation: number;
}

export default function Estimation({
  onComplete,
  onQuit,
  difficulty,
  reducedMotion,
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [index, setIndex] = useState(0);
  const [curseur, setCurseur] = useState(PAS / 2);
  const [revele, setRevele] = useState(false);
  const [resultats, setResultats] = useState<Resultat[]>([]);
  const [serie, setSerie] = useState(0);
  const [meilleureSerie, setMeilleure] = useState(0);
  const [signal, setSignal] = useState<{ evenement: Evenement | null; coup: number }>({
    evenement: null,
    coup: 0,
  });

  /** La barre de proximité — c'est d'elle que part la gerbe, et elle seule. */
  const barre = useRef<HTMLDivElement>(null);

  const question = QUESTIONS[index];
  const t = curseur / PAS;
  const estimation = significatif(valeurDe(t, question));

  const dernier = resultats[resultats.length - 1];

  const score = useMemo(() => {
    if (resultats.length === 0) return 0;
    const total = resultats.reduce((somme, r) => somme + r.points, 0);
    return bornerScore(total / resultats.length);
  }, [resultats]);

  /* ------------------------------------------------------------ curseur ---- */

  /** La molette rend une position de 0 à 1 ; l'état la garde en pas entiers.
   *
   *  Les crans, eux, appartiennent à la molette : c'est elle qui sait quand la bande
   *  en franchit un. Les compter ici en plus produisait deux clics par cran — un
   *  défaut qu'on entend sans savoir le nommer. */
  const glisser = useCallback((position: number) => {
    setCurseur(position * PAS);
  }, []);

  /* ---------------------------------------------------------- validation ---- */

  const valider = useCallback(() => {
    const ecart = Math.abs(estimation - question.verite) / question.verite;
    const points = noter(ecart, reglage.facteur);

    setResultats((liste) => [...liste, { ecart, points, estimation }]);
    setRevele(true);

    /* La grammaire commune décide du signal — son, vibration, teinte. Ce jeu ne
       choisit que le seuil, parce que « juste » n'a pas le même sens ici que dans
       un calcul mental. */
    const juste = points >= SEUIL_JUSTE;
    const serieApres = juste ? serie + 1 : 0;
    if (juste) setMeilleure((m) => Math.max(m, serieApres));
    setSerie(serieApres);

    const evenement = evenementDuCoup(juste, serieApres, serie);
    retour(evenement, serieApres);
    setSignal((s) => ({ evenement, coup: s.coup + 1 }));

    if (points >= 85 && !reducedMotion) {
      /* Le pic tombe quand la **barre** finit de se remplir, pas à l'appui : c'est
         là que le joueur apprend son score, et une gerbe qui part une seconde trop
         tôt récompense une chose qu'il n'a pas encore vue. */
      window.setTimeout(
        () => {
          const rect = barre.current?.getBoundingClientRect();
          if (rect) {
            burst(
              rect.x + rect.width * (points / 100),
              rect.y + rect.height / 2,
              points === 100 ? 34 : 18,
            );
          }
          play('sparkle');
        },
        (REVELATION.glissement + 0.12 + REVELATION.remplissage) * 1000,
      );
    }
  }, [estimation, question.verite, reglage.facteur, reducedMotion, serie]);

  const suivante = useCallback(() => {
    // Ni son ni vibration ici : l'appui est déjà rendu par BoutonJeu, et deux
    // « tap » sur le même geste s'entendent comme un défaut.
    if (index === QUESTIONS.length - 1) {
      setPhase('fin');
      return;
    }
    setIndex((i) => i + 1);
    setCurseur(PAS / 2);
    setRevele(false);
  }, [index]);

  /* ------------------------------------------------------------- consigne --- */

  if (phase === 'pret') {
    return (
      <EcranConsigne
        titre="L'ordre de grandeur"
        difficulte={difficulty}
        onCommencer={() => setPhase('jeu')}
        onQuit={onQuit}
        reducedMotion={reducedMotion}
      >
        Six chiffres du métier, six curseurs. On ne vous demande pas la valeur exacte : les points
        se comptent en écart relatif, et une estimation à un facteur deux en rapporte encore.
      </EcranConsigne>
    );
  }

  /* -------------------------------------------------------------- résultat --- */

  if (phase === 'fin') {
    const meilleur = Math.min(...resultats.map((r) => r.ecart));
    const moyen = resultats.reduce((somme, r) => somme + r.ecart, 0) / resultats.length;
    const precises = resultats.filter((r) => r.ecart <= 0.1).length;

    return (
      <EcranFin
        entete="Six questions posées"
        score={score}
        cartes={[
          { valeur: pourcent(meilleur), libelle: 'meilleure estimation' },
          { valeur: pourcent(moyen), libelle: 'écart moyen' },
          { valeur: `${precises}/${QUESTIONS.length}`, libelle: 'à 10 % près' },
        ]}
        onComplete={onComplete}
        reducedMotion={reducedMotion}
      />
    );
  }

  /* ------------------------------------------------------------- la partie --- */

  return (
    <Chassis
      etape={`Question ${index + 1} sur ${QUESTIONS.length}`}
      avancement={resultats.length / QUESTIONS.length}
      compteur={{ valeur: `${score}`, libelle: 'sur 100' }}
      serie={serie}
      onQuit={onQuit}
      reducedMotion={reducedMotion}
    >
      <Plateau className="flex flex-col gap-5">
      {/* L'énoncé. Le signal du coup s'y pose : c'est la question qu'on relit en
          découvrant si l'on était loin. */}
      <Piece reducedMotion={reducedMotion}>
      <Signal evenement={signal.evenement} coup={signal.coup} reducedMotion={reducedMotion}>
      <div className="rounded-[18px] border border-neige/10 bg-neige/[0.04] px-4 py-4">
        <motion.p
          key={question.enonce}
          className="text-[15.5px] leading-snug text-neige"
          initial={reducedMotion ? {} : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE.entree }}
        >
          {question.enonce}
        </motion.p>
      </div>
      </Signal>
      </Piece>

      {/* La valeur choisie, en grand — et la vérité qui vient **se poser à côté**.

          Les deux chiffres partagent la même ligne parce que c'est ce qu'on veut
          comparer : mettre la vérité dans une carte plus bas obligerait l'œil à
          faire l'aller-retour, et c'est justement l'écart entre les deux qui est
          l'information. Le `layout` de Motion déplace l'estimation vers la gauche
          pendant que la vérité arrive — un seul mouvement, en transform. */}
      <Piece reducedMotion={reducedMotion} className="grid place-items-center">
        <div className="flex items-end justify-center gap-5">
          <motion.div layout={!reducedMotion} className="text-center">
            <motion.p
              className="font-display text-[38px] leading-none texte-or"
              animate={{ scale: revele ? 0.86 : 1 }}
              transition={reducedMotion ? { duration: 0.2, ease: EASE.entree } : SPRING.pop}
            >
              {/* Le chiffre se fige sur la valeur validée : la molette peut encore
                  finir son inertie, ce n'est plus elle qu'on note. */}
              {nombreFr(revele && dernier ? dernier.estimation : estimation)}
            </motion.p>
            <p className="mt-1.5 text-[12px] tracking-[0.14em] text-givre uppercase">
              {revele ? 'votre estimation' : question.unite}
            </p>
          </motion.div>

          <AnimatePresence>
            {revele && (
              <motion.div
                key={`verite-${index}`}
                layout={!reducedMotion}
                className="text-center"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -64, scale: 0.8 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={
                  reducedMotion
                    ? { duration: 0.22 }
                    : { ...SPRING.sheet, delay: REVELATION.glissement }
                }
              >
                <p className="font-display text-[38px] leading-none text-neige">
                  {nombreFr(question.verite)}
                </p>
                <p className="mt-1.5 text-[12px] tracking-[0.14em] text-givre uppercase">
                  valeur réelle
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Piece>

      {/* La molette. Elle porte toute la saisie ; après validation elle se verrouille
          et cesse d'être une commande — elle devient le décor de la révélation. */}
      <Piece reducedMotion={reducedMotion}>
        <Molette
          // Une molette par question : sans cette clé, la bande garderait la
          // position de la question précédente pendant que le chiffre, lui, serait
          // reparti du milieu.
          key={index}
          t={t}
          verrouillee={revele}
          onChange={glisser}
          onCran={() => {
            haptic('tap');
            play('tap');
          }}
          etiquette={`${question.enonce}, en ${question.unite}`}
          etiquetteValeur={`${nombreFr(estimation)} ${question.unite}`}
          reducedMotion={reducedMotion}
        />

        <div className="mt-2 flex justify-between px-1 text-[11.5px] text-givre">
          <span>{nombreFr(question.min)}</span>
          <span>{nombreFr(question.max)}</span>
        </div>
      </Piece>

      {/* La révélation.
          Trois temps liés : la vérité **glisse** depuis l'estimation et vient se
          poser à côté d'elle ; la barre de proximité se remplit jusqu'à la position
          atteinte ; le score compte en même temps que la barre avance. Le chiffre ne
          tombe pas du ciel — on le voit se gagner. */}
      <Piece reducedMotion={reducedMotion}>
        <AnimatePresence mode="wait">
          {revele && dernier ? (
            <motion.div
              key={`revelation-${index}`}
              className="rounded-[18px] border border-or/25 bg-or/[0.07] px-4 py-4"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={reducedMotion ? { duration: 0.22, ease: EASE.entree } : SPRING.sheet}
            >
              {/* La barre de proximité : elle se remplit **jusqu'à** la position
                  atteinte, et le compteur la suit. Cent pour cent, c'est la valeur
                  exacte ; zéro, un ordre de grandeur d'écart. */}
              <div className="mt-4">
                <div
                  ref={barre}
                  className="relative h-2 overflow-hidden rounded-full bg-neige/10"
                >
                  <motion.div
                    className="absolute inset-0 origin-left rounded-full bg-linear-to-r from-bordeaux via-ambre to-or-clair"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.max(0.02, dernier.points / 100) }}
                    transition={
                      reducedMotion
                        ? { duration: 0.24, ease: EASE.entree }
                        : {
                            duration: REVELATION.remplissage,
                            delay: REVELATION.glissement + 0.12,
                            ease: EASE.standard,
                          }
                    }
                  />
                </div>

                <div className="mt-2 flex items-baseline justify-between">
                  <p className="text-[11.5px] text-givre">écart de {pourcent(dernier.ecart)}</p>
                  <p className="font-display text-[20px] leading-none texte-or">
                    <Compteur
                      valeur={dernier.points}
                      duree={REVELATION.remplissage}
                      retard={REVELATION.glissement + 0.12}
                      reducedMotion={reducedMotion}
                    />{' '}
                    <span className="font-sans text-[12px] text-givre">points</span>
                  </p>
                </div>
              </div>

              <p className="mt-3 text-[13.5px] leading-relaxed text-neige/80">{question.contexte}</p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </Piece>

      <Piece reducedMotion={reducedMotion}>
        <BoutonJeu
          ton="primaire"
          reducedMotion={reducedMotion}
          respire
          onPress={revele ? suivante : valider}
        >
          {revele
            ? index === QUESTIONS.length - 1
              ? 'Voir le résultat'
              : 'Question suivante'
            : 'Valider mon estimation'}
        </BoutonJeu>
      </Piece>
      </Plateau>
    </Chassis>
  );
}
