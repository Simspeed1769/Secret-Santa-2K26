'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useAudio } from '@/lib/audio/AudioProvider';
import { haptic } from '@/lib/haptics';
import { SPRING } from '@/lib/motion';

/** Coupe-son persistant. Toujours au même endroit, sur tous les écrans :
 *  quelqu'un qui ouvre l'application en réunion doit pouvoir la faire taire en un geste. */

export default function MuteButton() {
  const { muted, toggleMute, play } = useAudio();

  return (
    <motion.button
      type="button"
      onClick={() => {
        toggleMute();
        haptic('tap');
        if (muted) play('tap'); // on venait de réactiver : on le fait entendre
      }}
      aria-label={muted ? 'Réactiver le son' : 'Couper le son'}
      aria-pressed={muted}
      whileTap={{ scale: 0.88 }}
      transition={SPRING.micro}
      className="verre fixed z-[60] grid h-11 w-11 place-items-center rounded-full text-neige/80 transition-colors hover:text-neige"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 1rem)',
        // Le bouton reste dans la colonne : sur desktop il ne part pas se coller
        // au bord d'un écran de 1440 px.
        right: 'max(1rem, calc(50vw - var(--largeur-colonne) / 2 + 1rem))',
      }}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" fillOpacity={0.25} />
        <AnimatePresence initial={false} mode="wait">
          {muted ? (
            <motion.g
              key="muet"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={SPRING.pop}
              style={{ transformOrigin: '18px 12px' }}
            >
              <path d="m16 9 5 6M21 9l-5 6" />
            </motion.g>
          ) : (
            <motion.g
              key="son"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={SPRING.pop}
              style={{ transformOrigin: '15px 12px' }}
            >
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 6a9 9 0 0 1 0 12" opacity={0.6} />
            </motion.g>
          )}
        </AnimatePresence>
      </svg>
    </motion.button>
  );
}
