'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import Wreath from '@/components/intro/Wreath';
import { useAudio } from '@/lib/audio/AudioProvider';
import { EASE } from '@/lib/motion';

/** La séquence d'ouverture — trois secondes, une fois par session.
 *
 *  0.0 → la nuit s'ouvre, la neige démarre
 *  0.35 → l'anneau Forsides se trace
 *  1.45 → le feuillage pousse : l'anneau devient couronne
 *  2.10 → les baies éclatent, une écharpe de lumière balaie la couronne
 *  2.55 → tout recule et s'estompe, la connexion prend la place
 *
 *  Toujours interruptible : un appui n'importe où termine immédiatement. */

const DUREE = 3000;
const DUREE_REDUITE = 900;

export default function IntroSequence({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion() ?? false;
  const { play } = useAudio();
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    if (reduced) {
      at(DUREE_REDUITE, finish);
    } else {
      // Le son ne partira que si l'utilisateur a déjà interagi avec le site
      // (rechargement, retour). Sinon la séquence est simplement muette : c'est normal.
      play('whoosh');
      at(1500, () => play('sparkle'));
      at(2150, () => play('reveal'));
      at(DUREE, finish);
    }

    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  return (
    <motion.div
      className="fixed inset-0 z-40 overflow-hidden bg-nuit/55"
      onPointerDown={finish}
      exit={{ opacity: 0, scale: reduced ? 1 : 1.06 }}
      transition={{ duration: reduced ? 0.2 : 0.45, ease: EASE.sortie }}
    >
      <div className="relative flex h-full flex-col items-center justify-center gap-10 px-6">
        <div className="relative grid place-items-center">
          {/* Halo : une couche pré-rendue qu'on met à l'échelle, jamais un box-shadow animé. */}
          <motion.div
            aria-hidden
            className="halo-rouge pointer-events-none absolute h-[420px] w-[420px] rounded-full"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: reduced ? 0.5 : [0, 0.35, 0.75], scale: reduced ? 1 : [0.4, 1, 1.12] }}
            transition={{ duration: reduced ? 0.3 : 2.6, ease: EASE.standard }}
          />

          <motion.div
            className="relative h-[min(66vw,300px)] w-[min(66vw,300px)]"
            initial={{ scale: reduced ? 1 : 0.86, opacity: reduced ? 1 : 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: reduced ? 0.3 : 0.8, ease: EASE.entree }}
          >
            <Wreath reduced={reduced} />
          </motion.div>
        </div>

        <motion.div
          className="flex flex-col items-center gap-4"
          initial={{ opacity: 0, y: reduced ? 0 : 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: reduced ? 0.1 : 2.25, ease: EASE.entree }}
        >
          <Image
            src="/Logo.png"
            alt="Forsides"
            width={168}
            height={62}
            priority
            style={{ height: 'auto' }}
            className="w-[168px] opacity-90 brightness-0 invert"
          />
          <p className="font-display text-[13px] tracking-[0.42em] text-or uppercase">
            Calendrier de l&apos;Avent
          </p>
        </motion.div>
      </div>

      <motion.button
        type="button"
        onClick={finish}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25 }}
        className="absolute inset-x-0 mx-auto w-fit rounded-full px-5 py-2 text-[13px] tracking-wide text-neige/45 transition-colors hover:text-neige/80"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' }}
      >
        Passer
      </motion.button>
    </motion.div>
  );
}
