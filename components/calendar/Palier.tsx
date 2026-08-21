'use client';

import { motion } from 'motion/react';
import { EASE, SPRING } from '@/lib/motion';
import { useMouvementReduit } from '@/lib/mouvement';
import type { Seuil } from '@/lib/paliers';

/** La célébration d'un palier.
 *
 *  Deux à trois secondes, puis elle s'efface d'elle-même. Aucun bouton : un
 *  palier n'est pas une boîte de dialogue, c'est un moment. Lui demander de le
 *  fermer reviendrait à le transformer en interruption.
 *
 *  Elle ne masque pas la scène — c'est le décor qui change, et c'est lui qu'on
 *  doit regarder. Un voile léger, le texte au tiers supérieur, et le sentier
 *  reste lisible en dessous. */
export default function Palier({ seuil, onFini }: { seuil: Seuil; onFini: () => void }) {
  const reduit = useMouvementReduit();

  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[60] flex flex-col items-center justify-start px-8 pt-[26vh]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduit ? 0.2 : 0.5, ease: EASE.entree }}
      onAnimationComplete={() => {
        window.setTimeout(onFini, seuil.duree);
      }}
      role="status"
      aria-live="polite"
    >
      {/* Le voile reste faible : on célèbre le décor, on ne le cache pas. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 60% at 50% 22%, rgba(12,4,10,0.78) 0%, rgba(12,4,10,0.35) 45%, transparent 78%)',
        }}
      />

      <motion.div
        className="relative flex flex-col items-center text-center"
        initial={reduit ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduit ? { duration: 0.25 } : { ...SPRING.sheet, delay: 0.12 }}
      >
        {/* Un trait d'or qui s'ouvre : le seul ornement, et il tient en une échelle. */}
        <motion.span
          aria-hidden
          className="mb-5 block h-px w-24 origin-center bg-linear-to-r from-transparent via-or-clair to-transparent"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reduit ? 0.2 : 0.7, delay: 0.2, ease: EASE.entree }}
        />

        <h2 className="text-balance font-display text-[27px] leading-tight text-neige">
          {seuil.titre}
        </h2>
        <p className="mt-3 max-w-[30ch] text-[14px] leading-relaxed text-neige/75">
          {seuil.phrase}
        </p>

        <motion.span
          aria-hidden
          className="mt-5 block h-px w-24 origin-center bg-linear-to-r from-transparent via-or-clair to-transparent"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reduit ? 0.2 : 0.7, delay: 0.28, ease: EASE.entree }}
        />
      </motion.div>
    </motion.div>
  );
}
