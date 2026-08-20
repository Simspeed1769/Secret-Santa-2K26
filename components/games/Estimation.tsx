'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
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
const REGLAGES: Record<GameProps['difficulty'], { facteur: number; libelle: string }> = {
  facile: { facteur: 2, libelle: 'Facile' },
  normal: { facteur: 1, libelle: 'Normal' },
  difficile: { facteur: 0.5, libelle: 'Difficile' },
};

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
const positionDe = (valeur: number, q: Question) =>
  Math.min(1, Math.max(0, Math.log(valeur / q.min) / Math.log(q.max / q.min)));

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
  muted,
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [index, setIndex] = useState(0);
  const [curseur, setCurseur] = useState(PAS / 2);
  const [revele, setRevele] = useState(false);
  const [resultats, setResultats] = useState<Resultat[]>([]);
  const [scoreAffiche, setScoreAffiche] = useState(0);

  const zone = useRef<HTMLDivElement>(null);
  const axe = useRef<HTMLDivElement>(null);
  const dernierCran = useRef(12);

  const question = QUESTIONS[index];
  const t = curseur / PAS;
  const estimation = significatif(valeurDe(t, question));
  const tVerite = positionDe(question.verite, question);

  const dernier = resultats[resultats.length - 1];

  const score = useMemo(() => {
    if (resultats.length === 0) return 0;
    const total = resultats.reduce((somme, r) => somme + r.points, 0);
    return bornerScore(total / resultats.length);
  }, [resultats]);

  /* ------------------------------------------- décompte du score en fin ---- */

  useEffect(() => {
    if (phase !== 'fin') return;
    if (reducedMotion) {
      setScoreAffiche(score);
      return;
    }
    let courant = 0;
    const pas = window.setInterval(() => {
      courant += Math.max(1, Math.round(score / 24));
      if (courant >= score) {
        courant = score;
        window.clearInterval(pas);
        const rect = zone.current?.getBoundingClientRect();
        if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height * 0.35, 46);
        play('sparkle');
      }
      setScoreAffiche(courant);
    }, 28);
    return () => window.clearInterval(pas);
  }, [phase, score, reducedMotion]);

  /* ------------------------------------------------------------ curseur ---- */

  const glisser = useCallback((valeur: number) => {
    setCurseur(valeur);
    // Vingt-cinq crans sur la course : le pouce sent l'échelle défiler.
    const cran = Math.round((valeur / PAS) * 24);
    if (cran !== dernierCran.current) {
      dernierCran.current = cran;
      haptic('tap');
      play('tap');
    }
  }, []);

  /* ---------------------------------------------------------- validation ---- */

  const valider = useCallback(() => {
    const ecart = Math.abs(estimation - question.verite) / question.verite;
    const points = noter(ecart, reglage.facteur);

    setResultats((liste) => [...liste, { ecart, points, estimation }]);
    setRevele(true);

    /* Le retour est gradué : une estimation à 3 % ne s'entend pas comme une
       estimation à un facteur trois. Sans le son, l'haptique monte d'un cran. */
    if (points >= 85) {
      play('correct');
      haptic('success');
    } else if (points >= 45) {
      play('reveal');
      haptic(muted ? 'open' : 'tap');
    } else {
      play('wrong');
      haptic(muted ? 'open' : 'error');
    }

    if (points >= 85 && !reducedMotion) {
      // Le pic sonore tombe sur l'arrivée de l'aiguille, pas sur l'appui.
      window.setTimeout(() => {
        const rect = axe.current?.getBoundingClientRect();
        if (rect) {
          const x = rect.x + 22 + tVerite * (rect.width - 44);
          burst(x, rect.y + rect.height / 2, points === 100 ? 34 : 18);
        }
        play('sparkle');
      }, 260);
    }
  }, [estimation, question.verite, reglage.facteur, muted, reducedMotion, tVerite]);

  const suivante = useCallback(() => {
    play('tap');
    haptic('tap');
    if (index === QUESTIONS.length - 1) {
      setPhase('fin');
      play('reveal');
      return;
    }
    setIndex((i) => i + 1);
    setCurseur(PAS / 2);
    dernierCran.current = 12;
    setRevele(false);
  }, [index]);

  /* ------------------------------------------------------------- consigne --- */

  if (phase === 'pret') {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
            Jeu · {reglage.libelle}
          </p>
          <h2 className="mt-2 font-display text-[27px] leading-tight text-neige">
            L&apos;ordre de grandeur
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-neige/85">
            Six chiffres du métier, six curseurs. On ne vous demande pas la valeur exacte : les
            points se comptent en écart relatif, et une estimation à un facteur deux en rapporte
            encore.
          </p>
        </div>

        <motion.button
          type="button"
          onClick={() => {
            setPhase('jeu');
            play('reveal');
            haptic('open');
          }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING.micro}
          className="h-[56px] rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
        >
          Commencer
        </motion.button>

        <button
          type="button"
          onClick={onQuit}
          className="mx-auto min-h-[44px] px-2 text-[13.5px] text-neige/55 underline-offset-4 hover:text-neige hover:underline"
        >
          Plus tard
        </button>
      </div>
    );
  }

  /* -------------------------------------------------------------- résultat --- */

  if (phase === 'fin') {
    const meilleur = Math.min(...resultats.map((r) => r.ecart));
    const moyen = resultats.reduce((somme, r) => somme + r.ecart, 0) / resultats.length;
    const precises = resultats.filter((r) => r.ecart <= 0.1).length;

    return (
      <div ref={zone} className="flex flex-col items-center gap-6 py-2 text-center">
        <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
          Six questions posées
        </p>

        <div className="relative grid place-items-center">
          <div aria-hidden className="halo-or absolute -inset-12 rounded-full opacity-70" />
          <motion.p
            className="relative font-display text-[72px] leading-none texte-or"
            initial={reducedMotion ? {} : { scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING.pop}
          >
            {scoreAffiche}
          </motion.p>
          <p className="relative mt-1 text-[13px] tracking-[0.2em] text-givre uppercase">sur 100</p>
        </div>

        <div className="flex w-full justify-center gap-3">
          {[
            { valeur: pourcent(meilleur), libelle: 'meilleure estimation' },
            { valeur: pourcent(moyen), libelle: 'écart moyen' },
            { valeur: `${precises}/${QUESTIONS.length}`, libelle: 'à 10 % près' },
          ].map((carte) => (
            <div
              key={carte.libelle}
              className="flex-1 rounded-[14px] border border-neige/10 bg-neige/[0.04] px-2 py-3"
            >
              <p className="font-display text-[20px] leading-none text-neige">{carte.valeur}</p>
              <p className="mt-1.5 text-[11px] leading-tight text-givre">{carte.libelle}</p>
            </div>
          ))}
        </div>

        <motion.button
          type="button"
          onClick={() => onComplete(score)}
          whileTap={{ scale: 0.97 }}
          transition={SPRING.micro}
          className="h-[54px] w-full rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
        >
          Valider la case
        </motion.button>
      </div>
    );
  }

  /* ------------------------------------------------------------- la partie --- */

  const bas = Math.min(t, tVerite);
  const ecartAxe = Math.abs(tVerite - t);

  return (
    <div className="flex flex-col gap-5">
      {/* Avancement : six segments, remplis par un calque doré en opacité. */}
      <div>
        <div className="flex items-baseline justify-between">
          <span className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
            Question {index + 1} sur {QUESTIONS.length}
          </span>
          <span className="text-[12px] text-givre">{reglage.libelle}</span>
        </div>
        <div className="mt-2 flex gap-1.5">
          {QUESTIONS.map((q, i) => (
            <div key={q.enonce} className="h-1 flex-1 overflow-hidden rounded-full bg-neige/10">
              <motion.div
                className="h-full w-full rounded-full bg-linear-to-r from-or to-ambre"
                initial={false}
                animate={{ opacity: i < resultats.length ? 1 : i === index ? 0.35 : 0 }}
                transition={{ duration: 0.25, ease: EASE.entree }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* L'énoncé. */}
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

      {/* La valeur choisie, en grand. Elle se retire pour laisser place à la vérité. */}
      <div className="grid place-items-center">
        <motion.p
          className="font-display text-[38px] leading-none texte-or"
          animate={{ scale: revele ? 0.78 : 1, opacity: revele ? 0.6 : 1 }}
          transition={reducedMotion ? { duration: 0.2, ease: EASE.entree } : SPRING.pop}
        >
          {nombreFr(estimation)}
        </motion.p>
        <p className="mt-1.5 text-[12px] tracking-[0.14em] text-givre uppercase">{question.unite}</p>
      </div>

      {/* L'axe. Il sert de curseur, puis de comparaison — le pouce ne bouge plus, la
          vérité vient se poser dessus. Tout est en transform. */}
      <div ref={axe} className="relative h-[64px]">
        <div className="absolute inset-x-[22px] top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-neige/10" />

        {/* Remplissage jusqu'au pouce. */}
        <div className="absolute inset-x-[22px] top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full">
          <div
            className="h-full w-full origin-left rounded-full bg-linear-to-r from-or/70 to-ambre/70"
            style={{ transform: `scaleX(${t})` }}
          />
        </div>

        {/* Segment d'écart, de l'estimation à la vérité. */}
        <AnimatePresence>
          {revele && ecartAxe > 0.002 && (
            <motion.div
              key="ecart"
              aria-hidden
              className="pointer-events-none absolute inset-x-[22px] top-1/2 h-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE.entree }}
            >
              <div className="relative h-0 w-full" style={{ transform: `translateX(${bas * 100}%)` }}>
                <motion.div
                  className="absolute top-0 left-0 h-[2px] w-full origin-left -translate-y-1/2 rounded-full bg-or/40"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: ecartAxe }}
                  transition={reducedMotion ? { duration: 0.2, ease: EASE.entree } : SPRING.sheet}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Le pouce. */}
        <div className="pointer-events-none absolute inset-x-[22px] top-1/2 h-0">
          <div className="relative h-0 w-full" style={{ transform: `translateX(${t * 100}%)` }}>
            <motion.div
              className="absolute top-0 left-0 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-or/60 bg-linear-to-b from-or-clair to-or"
              animate={{ scale: revele ? 0.62 : 1 }}
              transition={reducedMotion ? { duration: 0.2, ease: EASE.entree } : SPRING.pop}
            />
          </div>
        </div>

        {/* L'aiguille de la vérité : elle part de l'estimation et se pose en dépassant. */}
        <AnimatePresence>
          {revele && (
            <motion.div
              key="aiguille"
              aria-hidden
              className="pointer-events-none absolute inset-x-[22px] top-1/2 h-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: EASE.entree }}
            >
              <motion.div
                className="relative h-0 w-full"
                initial={{ x: `${t * 100}%` }}
                animate={{ x: `${tVerite * 100}%` }}
                transition={reducedMotion ? { duration: 0.22, ease: EASE.entree } : SPRING.pop}
              >
                <div className="absolute top-0 left-0 h-[46px] w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-or-clair" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Le curseur natif, invisible : toute la bande de 64 px est tactile, et les
            flèches du clavier continuent de fonctionner. */}
        <input
          type="range"
          min={0}
          max={PAS}
          step={1}
          value={curseur}
          disabled={revele}
          onChange={(e) => glisser(Number(e.target.value))}
          aria-label={`${question.enonce}, en ${question.unite}`}
          aria-valuetext={`${nombreFr(estimation)} ${question.unite}`}
          className="absolute inset-0 h-full w-full appearance-none bg-transparent opacity-0 disabled:pointer-events-none"
        />
      </div>

      <div className="-mt-3 flex justify-between px-1 text-[11.5px] text-givre">
        <span>{nombreFr(question.min)}</span>
        <span>{nombreFr(question.max)}</span>
      </div>

      {/* La révélation. */}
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
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="text-[11px] tracking-[0.18em] text-givre uppercase">Valeur réelle</p>
                <motion.p
                  className="mt-1 font-display text-[26px] leading-none text-neige"
                  initial={reducedMotion ? {} : { scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={reducedMotion ? { duration: 0.22 } : { ...SPRING.pop, delay: 0.16 }}
                >
                  {nombreFr(question.verite)}{' '}
                  <span className="font-sans text-[13px] text-givre">{question.unite}</span>
                </motion.p>
              </div>
              <div className="text-right">
                <p className="font-display text-[22px] leading-none texte-or">{dernier.points}</p>
                <p className="mt-1 text-[11px] text-givre">écart de {pourcent(dernier.ecart)}</p>
              </div>
            </div>

            <p className="mt-3 text-[13.5px] leading-relaxed text-neige/80">{question.contexte}</p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={revele ? suivante : valider}
        whileTap={{ scale: 0.97 }}
        transition={SPRING.micro}
        className="h-[56px] rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
      >
        {revele
          ? index === QUESTIONS.length - 1
            ? 'Voir le résultat'
            : 'Question suivante'
          : 'Valider mon estimation'}
      </motion.button>

      <button
        type="button"
        onClick={onQuit}
        className="mx-auto min-h-[44px] px-2 text-[13px] text-neige/45 underline-offset-4 hover:text-neige/80 hover:underline"
      >
        Abandonner
      </button>
    </div>
  );
}
