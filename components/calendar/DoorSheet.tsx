'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import DayContent, { LIBELLE_TYPE } from '@/components/content/DayContent';
import { SPRING } from '@/lib/motion';
import type { DayContent as DayContentType } from '@/lib/types';

/** Le contenu du jour — qui n'est pas une fenêtre posée par-dessus la scène,
 *  mais **la porte elle-même**, agrandie.
 *
 *  Techniquement, un FLIP fait à la main : on mesure le rectangle de la porte et
 *  celui de la carte, on place la carte sur la porte avant la première peinture
 *  (d'où `useLayoutEffect`, sans quoi on verrait un saut), puis on la ramène à sa
 *  place. Rien d'autre que `transform` et `opacity` ne bouge.
 *
 *  Le repli est joué **par le composant**, pas par AnimatePresence : il faut
 *  reprendre exactement le même rectangle de départ, et seul ce composant le connaît.
 *
 *  Le texte n'apparaît qu'une fois la carte presque déployée : pendant la montée elle
 *  est mise à l'échelle, et une typographie étirée trahirait le procédé. */

interface Props {
  day: number;
  content: DayContentType | null;
  erreur: string | null;
  /** Le rectangle de la porte qui a été touchée. */
  origine: DOMRect | null;
  /** Une porte déjà terminée s'ouvre sans cérémonie. */
  revisite: boolean;
  onClose: () => void;
  onComplete: (score: number) => void;
}

interface Depart {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

export default function DoorSheet({
  day,
  content,
  erreur,
  origine,
  revisite,
  onClose,
  onComplete,
}: Props) {
  const reduced = useReducedMotion() ?? false;
  const carte = useRef<HTMLDivElement>(null);
  const depart = useRef<Depart | null>(null);
  const [replie, setReplie] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useMotionValue(1);
  const sy = useMotionValue(1);
  const opacite = useMotionValue(0);
  const voile = useMotionValue(0);

  const cinematique = reduced || revisite;

  useLayoutEffect(() => {
    const noeud = carte.current;
    if (!noeud) return;

    const arrivee = noeud.getBoundingClientRect();

    if (origine && !cinematique && arrivee.width > 0) {
      depart.current = {
        x: origine.left + origine.width / 2 - (arrivee.left + arrivee.width / 2),
        y: origine.top + origine.height / 2 - (arrivee.top + arrivee.height / 2),
        sx: origine.width / arrivee.width,
        sy: origine.height / arrivee.height,
      };
      x.set(depart.current.x);
      y.set(depart.current.y);
      sx.set(depart.current.sx);
      sy.set(depart.current.sy);
    } else {
      sx.set(cinematique ? 1 : 0.96);
      sy.set(cinematique ? 1 : 0.96);
    }
    opacite.set(cinematique ? 1 : 0);

    const rapide = { duration: 0.16 };
    const controles = [
      animate(x, 0, cinematique ? rapide : SPRING.door),
      animate(y, 0, cinematique ? rapide : SPRING.door),
      animate(sx, 1, cinematique ? rapide : SPRING.door),
      animate(sy, 1, cinematique ? rapide : SPRING.door),
      animate(opacite, 1, { duration: 0.24, delay: cinematique ? 0 : 0.16 }),
      animate(voile, 1, { duration: 0.3 }),
    ];

    return () => controles.forEach((c) => c.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Le repli : la carte redevient la porte, puis on démonte. */
  const fermer = useCallback(() => {
    if (replie) return;
    setReplie(true);

    const d = depart.current;
    const duree = { duration: 0.22 };
    const retour = { ...SPRING.sheet, damping: 40 };

    animate(voile, 0, duree);
    animate(opacite, 0, { duration: 0.14 });

    if (d && !cinematique) {
      animate(x, d.x, retour);
      animate(y, d.y, retour);
      animate(sx, d.sx, retour);
      void animate(sy, d.sy, retour).then(() => onClose());
    } else {
      animate(sx, 0.96, duree);
      void animate(sy, 0.96, duree).then(() => onClose());
    }

    // Filet : si l'animation est interrompue, la carte se ferme quand même.
    window.setTimeout(onClose, 620);
  }, [replie, cinematique, onClose, x, y, sx, sy, opacite, voile]);

  const terminer = useCallback(
    (score: number) => {
      setReplie(true);
      onComplete(score);
    },
    [onComplete],
  );

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      {/* Un voile discret, pas un rideau : la scène doit rester lisible derrière —
          c'est elle qu'on est en train d'éclairer. */}
      <motion.div className="absolute inset-0 bg-nuit/55" style={{ opacity: voile }} onClick={fermer} />

      <motion.div
        ref={carte}
        className="feuille relative flex max-h-[92dvh] w-full max-w-[var(--largeur-colonne)] flex-col rounded-t-feuille sm:rounded-feuille"
        style={{ x, y, scaleX: sx, scaleY: sy, transformOrigin: '50% 50%' }}
      >
        <motion.div style={{ opacity: opacite }} className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-6 pt-5">
            <p className="font-display text-[11.5px] uppercase tracking-[0.34em] text-or/85">
              {content ? LIBELLE_TYPE[content.type] : 'Jour'} · {String(day).padStart(2, '0')} décembre
            </p>
            <motion.button
              type="button"
              onClick={fermer}
              aria-label="Fermer"
              whileTap={{ scale: 0.9 }}
              transition={SPRING.micro}
              className="-mr-2.5 grid h-12 w-12 place-items-center rounded-full text-neige/55 hover:text-neige"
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
              <DayContent content={content} onComplete={terminer} onQuit={fermer} />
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
      </motion.div>
    </div>
  );
}
