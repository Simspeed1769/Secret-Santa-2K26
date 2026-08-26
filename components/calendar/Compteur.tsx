'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE, SPRING } from '@/lib/motion';
import { useMouvementReduit } from '@/lib/mouvement';

/** Le compteur de lumières.
 *
 *  « 7 lumières sur 24 » changeait par simple remplacement de texte. Or ce n'est
 *  pas une valeur qui se met à jour, c'est **un événement** : le seul moment de la
 *  journée où l'on gagne quelque chose de définitif.
 *
 *  Le nouveau chiffre se relève donc depuis le bas avec un ressort, **l'ancien
 *  s'efface vers le bas**, et un halo bref traverse le bloc. Les deux vont dans le
 *  même sens, et c'est voulu : l'ancien ne remonte pas comme sur un compteur
 *  kilométrique, il **tombe** pendant que le nouveau se lève à travers lui. On lit
 *  un remplacement, pas un défilement.
 *
 *  Le premier rendu ne s'anime pas : arriver sur la page ne fait pas gagner une
 *  lumière, et voir le compteur bondir au chargement en dévaluerait le geste. */
export default function Compteur({ valeur, total = 24 }: { valeur: number; total?: number }) {
  const reduit = useMouvementReduit();
  const precedent = useRef(valeur);
  const [monte, setMonte] = useState(false);

  useEffect(() => {
    setMonte(true);
  }, []);

  const augmente = monte && valeur > precedent.current;
  useEffect(() => {
    precedent.current = valeur;
  }, [valeur]);

  return (
    <span className="relative inline-flex items-baseline gap-1">
      {/* L'éclat qui traverse le bloc au changement. Une couche mise à l'échelle,
          jamais une ombre animée. */}
      <AnimatePresence>
        {augmente && !reduit && (
          <motion.span
            key={`eclat-${valeur}`}
            aria-hidden
            className="pointer-events-none absolute -inset-x-3 -inset-y-2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,226,150,0.55) 0%, rgba(240,160,60,0.2) 45%, transparent 72%)',
            }}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: [0, 0.9, 0], scale: [0.5, 1.5, 1.8] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: EASE.sortie }}
          />
        )}
      </AnimatePresence>

      {/* Le chiffre. La largeur est réservée en tabulaire : sans cela le texte
          qui suit sauterait à chaque passage d'un chiffre à deux. */}
      <span className="relative inline-block min-w-[1.1em] text-right tabular-nums">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={valeur}
            className="inline-block font-semibold text-or-clair"
            initial={
              reduit || !monte
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 14, scale: 0.82 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduit ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.82 }}
            transition={reduit ? { duration: 0.18 } : SPRING.pop}
          >
            {valeur}
          </motion.span>
        </AnimatePresence>
      </span>

      <span className="relative">
        lumière{valeur > 1 ? 's' : ''} sur {total}
      </span>
    </span>
  );
}
