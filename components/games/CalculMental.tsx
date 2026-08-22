'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { evenementDuCoup, retour, VISUELS, type Evenement } from '@/lib/games/grammaire';
import { EASE, SPRING } from '@/lib/motion';
import type { GameProps } from '@/lib/games/types';

/** Calcul mental — le premier jeu du catalogue.
 *
 *  Il respecte le contrat à la lettre : quatre entrées, un score en sortie, et aucune
 *  idée de ce qu'est Firebase, une date ou une porte. Le son passe par le moteur
 *  partagé (qui gère lui-même la coupure) ; `muted` sert ici à compenser le silence
 *  par un retour haptique plus appuyé.
 *
 *  Le compte à rebours est une barre mise à l'échelle en `scaleX` — pas un anneau
 *  dont on animerait le trait, qui repeindrait un tracé SVG soixante fois par seconde. */

type Phase = 'pret' | 'jeu' | 'fin';
type Operation = '+' | '−' | '×';

interface Question {
  a: number;
  b: number;
  op: Operation;
  reponse: number;
}

interface Reglage {
  duree: number;
  /** Points à atteindre pour décrocher 100. */
  cible: number;
  libelle: string;
  tirer: () => Question;
}

const entier = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

function additionSoustraction(min: number, max: number): Question {
  const a = entier(min, max);
  const b = entier(min, max);
  if (Math.random() < 0.5) return { a, b, op: '+', reponse: a + b };
  // Jamais de résultat négatif : on n'ajoute pas une difficulté qu'on n'a pas choisie.
  const [grand, petit] = a >= b ? [a, b] : [b, a];
  return { a: grand, b: petit, op: '−', reponse: grand - petit };
}

const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: {
    duree: 60,
    cible: 150,
    libelle: 'Facile',
    tirer: () =>
      Math.random() < 0.7
        ? additionSoustraction(2, 20)
        : (() => {
            const a = entier(2, 9);
            const b = entier(2, 9);
            return { a, b, op: '×' as const, reponse: a * b };
          })(),
  },
  normal: {
    duree: 60,
    cible: 210,
    libelle: 'Normal',
    tirer: () =>
      Math.random() < 0.6
        ? additionSoustraction(4, 49)
        : (() => {
            const a = entier(3, 12);
            const b = entier(3, 12);
            return { a, b, op: '×' as const, reponse: a * b };
          })(),
  },
  difficile: {
    duree: 60,
    cible: 280,
    libelle: 'Difficile',
    tirer: () =>
      Math.random() < 0.5
        ? additionSoustraction(12, 99)
        : (() => {
            const a = entier(12, 29);
            const b = entier(3, 9);
            return { a, b, op: '×' as const, reponse: a * b };
          })(),
  },
};

/** Le multiplicateur monte avec la série, et plafonne : la régularité paie,
 *  l'acharnement ne dérape pas. */
function multiplicateur(serie: number): number {
  if (serie >= 9) return 3;
  if (serie >= 6) return 2;
  if (serie >= 3) return 1.5;
  return 1;
}

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'effacer', '0', 'valider'] as const;

export default function CalculMental({
  onComplete,
  onQuit,
  difficulty,
  reducedMotion,
  muted,
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [question, setQuestion] = useState<Question>(() => reglage.tirer());
  const [saisie, setSaisie] = useState('');
  const [restant, setRestant] = useState(reglage.duree);
  const [points, setPoints] = useState(0);
  const [serie, setSerie] = useState(0);
  const [meilleureSerie, setMeilleure] = useState(0);
  const [justes, setJustes] = useState(0);
  const [tentatives, setTentatives] = useState(0);
  const [flash, setFlash] = useState<Evenement | null>(null);
  const [scoreAffiche, setScoreAffiche] = useState(0);

  const zone = useRef<HTMLDivElement>(null);
  const finRef = useRef<number>(0);

  const score = useMemo(
    () => Math.max(0, Math.min(100, Math.round((points / reglage.cible) * 100))),
    [points, reglage.cible],
  );

  /* ------------------------------------------------------------ minuterie ---- */

  useEffect(() => {
    if (phase !== 'jeu') return;
    finRef.current = Date.now() + reglage.duree * 1000;

    const tic = window.setInterval(() => {
      const secondes = Math.max(0, Math.ceil((finRef.current - Date.now()) / 1000));
      setRestant(secondes);
      // Les dix dernières secondes s'entendent.
      if (secondes > 0 && secondes <= 10) play('tap');
      if (secondes === 0) {
        window.clearInterval(tic);
        setPhase('fin');
        play('reveal');
        haptic('success');
      }
    }, 1000);

    return () => window.clearInterval(tic);
  }, [phase, reglage.duree]);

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
      }
      setScoreAffiche(courant);
    }, 28);
    return () => window.clearInterval(pas);
  }, [phase, score, reducedMotion]);

  /* -------------------------------------------------------------- saisie ---- */

  const valider = useCallback(
    (valeur: string) => {
      if (valeur === '') return;
      const juste = Number(valeur) === question.reponse;
      setTentatives((t) => t + 1);

      if (juste) {
        const serieSuivante = serie + 1;
        setSerie(serieSuivante);
        setMeilleure((m) => Math.max(m, serieSuivante));
        setJustes((j) => j + 1);
        setPoints((p) => p + Math.round(10 * multiplicateur(serieSuivante)));
        // La grammaire partagee decide du signal : ce jeu ne choisit ni son son
        // ni sa vibration. Voir lib/games/grammaire.ts.
        const ev = evenementDuCoup(true, serieSuivante, serie);
        setFlash(ev);
        retour(ev);
      } else {
        const ev = evenementDuCoup(false, 0, serie);
        setSerie(0);
        setFlash(ev);
        retour(ev);
      }

      setSaisie('');
      setQuestion(reglage.tirer());
      window.setTimeout(() => setFlash(null), 420);
    },
    [question.reponse, serie, reglage, muted],
  );

  const taper = useCallback(
    (touche: (typeof TOUCHES)[number]) => {
      if (phase !== 'jeu') return;
      haptic('tap');

      if (touche === 'effacer') {
        setSaisie((s) => s.slice(0, -1));
        return;
      }
      if (touche === 'valider') {
        valider(saisie);
        return;
      }

      const suivante = (saisie + touche).slice(0, 5);
      setSaisie(suivante);
      // Auto-validation dès que la longueur atteint celle de la réponse : c'est ce
      // qui donne le rythme, on ne valide pas à la main soixante fois.
      if (suivante.length === String(question.reponse).length) {
        window.setTimeout(() => valider(suivante), 90);
      }
    },
    [phase, saisie, question.reponse, valider],
  );

  // Le clavier physique reste utilisable : l'application tourne aussi sur desktop.
  useEffect(() => {
    if (phase !== 'jeu') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') taper(e.key as (typeof TOUCHES)[number]);
      else if (e.key === 'Backspace') taper('effacer');
      else if (e.key === 'Enter') taper('valider');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, taper]);

  /* --------------------------------------------------------------- rendu ---- */

  if (phase === 'pret') {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
            Jeu · {reglage.libelle}
          </p>
          <h2 className="mt-2 font-display text-[27px] leading-tight text-neige">Calcul mental</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-neige/85">
            Soixante secondes, autant d&apos;opérations que possible. Les bonnes réponses
            d&apos;affilée font monter le multiplicateur — trois de suite et chaque calcul vaut
            une fois et demie, neuf de suite et il vaut le triple.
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

  if (phase === 'fin') {
    return (
      <div ref={zone} className="flex flex-col items-center gap-6 py-2 text-center">
        <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
          Temps écoulé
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
            { valeur: `${justes}/${tentatives}`, libelle: 'bonnes réponses' },
            { valeur: `${meilleureSerie}`, libelle: 'meilleure série' },
            { valeur: `${points}`, libelle: 'points' },
          ].map((carte) => (
            <div key={carte.libelle} className="flex-1 rounded-[14px] border border-neige/10 bg-neige/[0.04] px-2 py-3">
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

  const urgence = restant <= 10;

  return (
    <div className="flex flex-col gap-5">
      {/* Compte à rebours : une barre mise à l'échelle, rien de plus. */}
      <div>
        <div className="flex items-baseline justify-between">
          <motion.span
            className={`font-display text-[22px] leading-none ${urgence ? 'text-rouge-clair' : 'text-neige'}`}
            animate={urgence && !reducedMotion ? { scale: [1, 1.14, 1] } : { scale: 1 }}
            transition={{ duration: 0.9, repeat: urgence ? Infinity : 0, ease: 'easeInOut' }}
          >
            {restant} s
          </motion.span>
          <AnimatePresence mode="wait">
            <motion.span
              key={multiplicateur(serie)}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.2 }}
              className={`font-display text-[15px] ${serie >= 3 ? 'texte-or' : 'text-givre'}`}
            >
              série {serie} · ×{multiplicateur(serie)}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neige/10">
          <motion.div
            className="h-full w-full origin-left rounded-full bg-linear-to-r from-or to-ambre"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: reglage.duree, ease: 'linear' }}
          />
        </div>
      </div>

      {/* L'opération et la saisie. */}
      <div className="relative grid place-items-center rounded-[18px] border border-neige/10 bg-neige/[0.04] py-6">
        <AnimatePresence>
          {flash && (
            <motion.div
              aria-hidden
              className={`pointer-events-none absolute inset-0 rounded-[18px] ${
                flash === 'juste' ? 'bg-or/15' : 'bg-rouge/15'
              }`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
          )}
        </AnimatePresence>

        <motion.p
          key={`${question.a}${question.op}${question.b}`}
          className="relative font-display text-[34px] leading-none text-neige"
          initial={reducedMotion ? {} : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE.entree }}
        >
          {question.a} {question.op} {question.b}
        </motion.p>

        <p
          className="relative mt-3 min-h-[40px] font-display text-[30px] leading-none texte-or"
          aria-live="polite"
        >
          {saisie || '—'}
        </p>
      </div>

      {/* Pavé numérique : douze cibles, toutes au pouce. */}
      <div className="grid grid-cols-3 gap-2">
        {TOUCHES.map((touche) => (
          <motion.button
            key={touche}
            type="button"
            onClick={() => taper(touche)}
            whileTap={{ scale: 0.94 }}
            transition={SPRING.micro}
            aria-label={touche === 'effacer' ? 'Effacer' : touche === 'valider' ? 'Valider' : touche}
            className={`grid h-[64px] place-items-center rounded-[14px] border font-display text-[24px] ${
              touche === 'valider'
                ? 'border-or/45 bg-or/12 text-or'
                : touche === 'effacer'
                  ? 'border-neige/12 bg-neige/5 text-givre'
                  : 'border-neige/12 bg-neige/5 text-neige'
            }`}
          >
            {touche === 'effacer' ? (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5h11v14H9L3 12z" />
                <path d="m13 9 4 6M17 9l-4 6" />
              </svg>
            ) : touche === 'valider' ? (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="m4 12 5 5L20 6" />
              </svg>
            ) : (
              touche
            )}
          </motion.button>
        ))}
      </div>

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
