'use client';

import { Suspense } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useAudio } from '@/lib/audio/AudioProvider';
import { JEUX, jeuExiste } from '@/lib/games/registry';
import { bornerScore, type Difficulte } from '@/lib/games/types';
import { SPRING } from '@/lib/motion';
import type { GamePayload } from '@/lib/types';

/** L'hôte des jeux : il fait le pont entre la porte et le jeu.
 *
 *  C'est le seul endroit qui connaît les deux mondes. Le jeu, lui, ne reçoit que ses
 *  quatre entrées — et le score qu'il renvoie est borné avant même de partir. */

const DIFFICULTES: Difficulte[] = ['facile', 'normal', 'difficile'];

function lireDifficulte(config: Record<string, unknown> | undefined): Difficulte {
  const brut = config?.difficulty;
  return DIFFICULTES.includes(brut as Difficulte) ? (brut as Difficulte) : 'normal';
}

export default function GameHost({
  payload,
  onComplete,
  onQuit,
}: {
  payload: GamePayload;
  onComplete: (score: number) => void;
  onQuit: () => void;
}) {
  const { muted } = useAudio();
  const reduced = useReducedMotion() ?? false;

  // Un jeu sans clé connue reste une carte de lecture : la porte s'ouvre quand même.
  if (!jeuExiste(payload.key)) {
    return (
      <div className="flex flex-col gap-6">
        <h2 className="font-display text-[27px] leading-tight text-neige">{payload.title}</h2>
        <p className="text-[15.5px] leading-relaxed text-neige/85">{payload.instructions}</p>
        <motion.button
          type="button"
          onClick={() => onComplete(5)}
          whileTap={{ scale: 0.97 }}
          transition={SPRING.micro}
          className="h-[54px] rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
        >
          Terminé
        </motion.button>
      </div>
    );
  }

  const Jeu = JEUX[payload.key];

  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-3 py-10" aria-live="polite" aria-busy>
          <span className="sr-only">Chargement du jeu</span>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-4 rounded-full bg-neige/8"
              style={{ width: `${86 - i * 20}%` }}
              animate={reduced ? {} : { opacity: [0.35, 0.7, 0.35] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.12 }}
            />
          ))}
        </div>
      }
    >
      <Jeu
        onComplete={(score) => onComplete(bornerScore(score))}
        onQuit={onQuit}
        difficulty={lireDifficulte(payload.config)}
        reducedMotion={reduced}
        muted={muted}
      />
    </Suspense>
  );
}
