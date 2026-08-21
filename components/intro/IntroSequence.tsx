'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import Wreath from '@/components/intro/Wreath';
import { useAudio } from '@/lib/audio/AudioProvider';
import { EASE, SPRING } from '@/lib/motion';

/** La séquence d'ouverture — quatre secondes, une fois par session.
 *
 *  Elle raconte une seule chose : **l'anneau Forsides devient un anneau de Noël.**
 *
 *  0.00 → la nuit s'ouvre, la neige démarre
 *  0.35 → l'anneau se trace, seul, sobre : c'est la marque
 *  1.30 → le feuillage pousse — l'anneau devient couronne
 *  2.05 → la couronne s'efface et **le bonnet tombe** sur l'anneau, qui rebondit
 *  2.45 → poudrerie à l'impact, éclat d'or, la marque est coiffée
 *  2.90 → le mot-symbole et la ligne de titre montent
 *  4.00 → tout recule, la connexion prend la place
 *
 *  Le bonnet ne fond pas en apparition : il **tombe et rebondit**. Un logo qui
 *  apparaît est un logo qu'on a posé ; un logo qui tombe est un événement. C'est
 *  toute la différence entre une page de garde et une ouverture.
 *
 *  Rien d'autre que `transform` et `opacity` n'est animé — le halo et la poudrerie
 *  sont des couches pré-rendues qu'on met à l'échelle.
 *
 *  Toujours interruptible : un appui n'importe où termine immédiatement. */

const DUREE = 3500;
const DUREE_REDUITE = 900;

/** Instants clés, en secondes. Les garder ici plutôt qu'éparpillés dans le JSX :
 *  c'est la partition, et on la relit d'un coup d'œil. */
const T = {
  couronne: 1.15,
  chute: 1.62,
  impact: 2.02,
  signature: 2.45,
} as const;

/** La couronne doit tenir **jusqu'à** la chute, pas s'éteindre avant : un premier
 *  jet la faisait disparaître une demi-seconde trop tôt, et l'écran restait vide
 *  entre les deux gestes. Un trou au milieu d'une ouverture de trois secondes se
 *  remarque plus qu'une seconde de trop. */
const SORTIE_COURONNE = 0.3;
const DUREE_COURONNE = T.chute + SORTIE_COURONNE;

/** La poudrerie de l'impact : huit éclats projetés en couronne.
 *  Positions fixes, pas de hasard — une intro doit être identique à chaque fois. */
const ECLATS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle) * 96, y: Math.sin(angle) * 62 + 24, delai: i * 0.014 };
});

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
      at(T.couronne * 1000, () => play('sparkle'));
      // La cloche tombe **avec** le bonnet, pas après : le son en retard sur
      // l'image casse l'impression de poids.
      at(T.impact * 1000 - 60, () => play('door'));
      at(T.signature * 1000, () => play('reveal'));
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
            animate={{ opacity: reduced ? 0.5 : [0, 0.3, 0.55, 0.85], scale: reduced ? 1 : [0.4, 0.9, 1, 1.14] }}
            transition={{ duration: reduced ? 0.3 : 3, ease: EASE.standard }}
          />

          {/* La couronne : elle a le premier mot, puis elle cède la place. */}
          {!reduced && (
            <motion.div
              className="absolute h-[min(66vw,300px)] w-[min(66vw,300px)]"
              initial={{ scale: 0.86, opacity: 0 }}
              animate={{ scale: [0.86, 1, 1, 0.94], opacity: [0, 1, 1, 0] }}
              transition={{
                duration: DUREE_COURONNE,
                times: [0, 0.26, T.chute / DUREE_COURONNE, 1],
                ease: EASE.standard,
              }}
            >
              <Wreath reduced={false} />
            </motion.div>
          )}

          {/* Le logo coiffé. Il descend de haut, dépasse, revient : c'est le
              dépassement du ressort qui fait le poids du bonnet. */}
          <motion.div
            className="relative h-[min(58vw,262px)] w-[min(58vw,262px)]"
            initial={
              reduced
                ? { opacity: 0, y: 0, scale: 1 }
                : { opacity: 0, y: -190, scale: 0.72, rotate: -14 }
            }
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            transition={
              reduced
                ? { duration: 0.45, delay: 0.1 }
                : { ...SPRING.door, delay: T.chute, opacity: { duration: 0.22, delay: T.chute } }
            }
          >
            <Image
              src="/logo-bonnet.png"
              alt="Secret Forsides"
              width={262}
              height={262}
              priority
              className="h-full w-full object-contain drop-shadow-[0_22px_46px_rgba(0,0,0,0.5)]"
            />
          </motion.div>

          {/* La poudrerie de l'impact : la neige que le bonnet fait sauter. */}
          {!reduced &&
            ECLATS.map((eclat, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="pointer-events-none absolute h-[7px] w-[7px] rounded-full bg-neige"
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                animate={{
                  opacity: [0, 0.95, 0],
                  x: eclat.x,
                  y: eclat.y,
                  scale: [0.4, 1, 0.25],
                }}
                transition={{
                  duration: 0.85,
                  delay: T.impact + eclat.delai,
                  ease: EASE.sortie,
                }}
              />
            ))}

          {/* L'éclat d'or : un seul anneau qui s'ouvre à l'impact, et c'est tout.
              Deux effets simultanés au même endroit s'annulent. */}
          {!reduced && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute rounded-full border-2 border-or-clair"
              style={{ width: 200, height: 200 }}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: [0, 0.7, 0], scale: [0.5, 1.5, 1.75] }}
              transition={{ duration: 0.9, delay: T.impact, ease: EASE.sortie }}
            />
          )}
        </div>

        <motion.div
          className="flex flex-col items-center gap-4"
          initial={{ opacity: 0, y: reduced ? 0 : 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: reduced ? 0.1 : T.signature, ease: EASE.entree }}
        >
          {/* Le mot-symbole de l'édition précédente, détouré de son logo d'origine.
              C'est celui-là que les collaborateurs reconnaissent — le logo
              corporate Forsides, lui, n'a rien à faire ici. */}
          <Image
            src="/secret-forsides-mot.png"
            alt="Secret Forsides"
            width={244}
            height={45}
            priority
            style={{ height: 'auto' }}
            className="w-[244px] drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]"
          />
          <p className="font-display text-[12px] tracking-[0.42em] text-or uppercase">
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
