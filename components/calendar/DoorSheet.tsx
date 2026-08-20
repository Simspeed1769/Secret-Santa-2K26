'use client';

import { motion, useReducedMotion } from 'motion/react';
import DayContent, { LIBELLE_TYPE } from '@/components/content/DayContent';
import { SPRING } from '@/lib/motion';
import type { DayContent as DayContentType } from '@/lib/types';

/** La feuille de contenu, qui monte derrière la porte retournée.
 *  Glissable vers le bas : sur mobile, refermer doit être un geste, pas une cible. */

interface Props {
  day: number;
  content: DayContentType | null;
  erreur: string | null;
  onClose: () => void;
  onComplete: (score: number) => void;
}

export default function DoorSheet({ day, content, erreur, onClose, onComplete }: Props) {
  const reduced = useReducedMotion();

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <motion.div
        className="absolute inset-0 bg-nuit/75 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24 }}
        onClick={onClose}
      />

      <motion.div
        className="verre relative flex max-h-[92dvh] w-full max-w-[var(--largeur-colonne)] flex-col rounded-t-feuille sm:rounded-feuille"
        initial={{ y: reduced ? 0 : '18%', opacity: 0, scale: reduced ? 1 : 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: reduced ? 0 : '12%', opacity: 0, scale: reduced ? 1 : 0.98 }}
        transition={reduced ? { duration: 0.2 } : SPRING.sheet}
        drag={reduced ? false : 'y'}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.35 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 130 || info.velocity.y > 650) onClose();
        }}
      >
        <div className="flex items-center justify-between px-6 pt-5">
          <div>
            <p className="font-display text-[11.5px] uppercase tracking-[0.34em] text-or/85">
              {content ? LIBELLE_TYPE[content.type] : 'Jour'} · {String(day).padStart(2, '0')} décembre
            </p>
          </div>
          <motion.button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            whileTap={{ scale: 0.9 }}
            transition={SPRING.micro}
            className="-mr-2 grid h-10 w-10 place-items-center rounded-full text-neige/55 hover:text-neige"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
              <path d="M6 6 18 18M18 6 6 18" />
            </svg>
          </motion.button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] pt-5">
          {erreur ? (
            <p className="py-10 text-center text-[15px] text-givre">{erreur}</p>
          ) : content ? (
            <DayContent content={content} onComplete={onComplete} onQuit={onClose} />
          ) : (
            <div className="flex flex-col gap-3 py-6" aria-live="polite" aria-busy>
              <span className="sr-only">Ouverture en cours</span>
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="h-4 rounded-full bg-neige/8"
                  style={{ width: `${88 - i * 18}%` }}
                  animate={reduced ? {} : { opacity: [0.35, 0.7, 0.35] }}
                  transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.12 }}
                />
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
