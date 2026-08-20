'use client';

/* MODÈLE DE JEU — copier dans components/games/<NomDuJeu>.tsx puis remplacer.
 *
 * Ce squelette respecte le contrat figé dans CLAUDE.md : quatre entrées, un score.
 * Il ne connaît ni Firebase, ni la date, ni le réseau, ni le numéro du jour.
 *
 * Les trois phases — consigne, partie, résultat — donnent au joueur la maîtrise du
 * départ, ce qui compte plus qu'on ne le croit : personne n'aime un chronomètre qui
 * démarre pendant qu'on lit la règle.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import type { GameProps } from '@/lib/games/types';

type Phase = 'pret' | 'jeu' | 'fin';

/** Réglages par difficulté. La difficulté est la seule entrée de paramétrage du
 *  contrat : tout ce qui varie doit passer par ici. */
const REGLAGES = {
  facile: { cible: 150, libelle: 'Facile' },
  normal: { cible: 210, libelle: 'Normal' },
  difficile: { cible: 280, libelle: 'Difficile' },
} as const;

export default function Modele({
  onComplete,
  onQuit,
  difficulty,
  reducedMotion,
  muted,
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [points, setPoints] = useState(0);
  const [scoreAffiche, setScoreAffiche] = useState(0);
  const zone = useRef<HTMLDivElement>(null);

  /** Le score rendu au contrat est toujours 0–100. Le serveur re-borne de son côté. */
  const score = useMemo(
    () => Math.max(0, Math.min(100, Math.round((points / reglage.cible) * 100))),
    [points, reglage.cible],
  );

  /* Écran de fin : le score s'incrémente, puis la gerbe dorée tombe sur le dernier
     chiffre — pic sonore sur pic visuel. */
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

  /** Chaque action produit trois signaux : visuel, sonore, haptique.
   *  Sans le son, l'haptique doit porter le message à elle seule. */
  const marquer = useCallback(
    (gagne: number, juste: boolean) => {
      setPoints((p) => p + gagne);
      play(juste ? 'correct' : 'wrong');
      haptic(juste ? 'success' : muted ? 'open' : 'error');
    },
    [muted],
  );

  /* ------------------------------------------------------------- consigne --- */

  if (phase === 'pret') {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
            Jeu · {reglage.libelle}
          </p>
          <h2 className="mt-2 font-display text-[27px] leading-tight text-neige">
            {/* TODO : le nom du jeu */}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-neige/85">
            {/* TODO : la règle en deux phrases. Si elle en demande trois, le jeu est
                trop compliqué : c'est le jeu qu'il faut simplifier, pas le texte. */}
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
    return (
      <div ref={zone} className="flex flex-col items-center gap-6 py-2 text-center">
        <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
          {/* TODO : « Temps écoulé », « Grille résolue », « Partie terminée »… */}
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

        {/* Trois statistiques au maximum : au-delà, plus personne ne les lit. */}
        <div className="flex w-full justify-center gap-3">
          {[].map((carte: { valeur: string; libelle: string }) => (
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

  return (
    <div className="flex flex-col gap-5">
      {/* TODO : le plateau. Cibles ≥ 64 px, tout au pouce, aucun glisser-déposer.
          N'animer que transform et opacity. Cascader les apparitions de 20 à 40 ms. */}

      <AnimatePresence>{/* retours visuels transitoires */}</AnimatePresence>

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

/* Rappel : `EASE` est importé pour les transitions qui ne sont pas des ressorts
   (barres de progression, fondus). Le retirer s'il ne sert pas. */
void EASE;
