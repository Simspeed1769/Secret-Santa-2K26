'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useAudio } from '@/lib/audio/AudioProvider';
import { EASE, SPRING } from '@/lib/motion';

/** La séquence d'ouverture — quatre secondes, une fois par session.
 *
 *  Elle raconte **le logo qui se fabrique**, en deux temps.
 *
 *  0.00 → la nuit, un halo qui s'ouvre
 *  0.20 → un trait part du haut et **fait le tour** : la boucle se dessine
 *  1.35 → le tour est bouclé, l'anneau plein prend la place du trait
 *  1.80 → l'anneau étant **entier**, le bonnet tombe du haut et se pose
 *  2.20 → poudrerie à l'impact, un anneau d'or s'ouvre
 *  2.60 → « Secret Forsides » monte
 *  4.00 → tout recule, l'accueil prend la place
 *
 *  Deux versions ont été écartées en chemin, et il vaut la peine de dire pourquoi.
 *  La première montrait notre couronne de houx puis le logo par-dessus : on voyait
 *  le raccord, ce n'était pas le même objet qui se transformait. La seconde faisait
 *  arriver en tournant l'anneau **découpé** du logo coiffé — mais cet anneau-là est
 *  rogné de son arc supérieur, celui que le bonnet masquait, et l'œil le voyait
 *  entamé.
 *
 *  Ici l'anneau se dessine d'abord comme un trait qui boucle, puis cède la place au
 *  vrai anneau, complet. Ce n'est qu'une fois entier qu'il reçoit son bonnet : on ne
 *  coiffe pas un objet inachevé.
 *
 *  Rien d'autre que `transform`, `opacity` et l'unique `pathLength` toléré par la
 *  règle 4 n'est animé. */

const DUREE = 4000;
const DUREE_REDUITE = 900;

/** La partition, en secondes. Groupée ici pour se relire d'un coup d'œil : c'est
 *  en la dispersant dans le JSX qu'on avait laissé un trou au milieu. */
const T = {
  /** Le trait part du haut et fait le tour. */
  trace: 0.2,
  /** Le tour est bouclé : le trait cède la place à l'anneau plein. */
  boucle: 1.35,
  /** Le bonnet tombe, une fois l'anneau **entier**. */
  chute: 1.8,
  impact: 2.2,
  signature: 2.6,
} as const;

/** Durée du tracé, en secondes. */
const DUREE_TRACE = T.boucle - T.trace;

/** La poudrerie de l'impact : huit éclats en couronne, positions fixes.
 *  Une intro doit être identique à chaque fois — le hasard n'a rien à y faire. */
const ECLATS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle) * 104, y: Math.sin(angle) * 66 + 26, delai: i * 0.014 };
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
      // Le son ne part que si l'utilisateur a déjà interagi avec le site
      // (rechargement, retour). Sinon la séquence est muette : c'est normal.
      play('whoosh');
      at(T.boucle * 1000 - 90, () => play('sparkle'));
      // La cloche tombe **avec** le bonnet : un son en retard sur l'image lui
      // retire tout son poids.
      at(T.impact * 1000 - 70, () => play('door'));
      at(T.signature * 1000, () => play('reveal'));
      at(DUREE, finish);
    }

    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  const taille = 'h-[min(60vw,268px)] w-[min(60vw,268px)]';

  return (
    <motion.div
      className="fixed inset-0 z-40 overflow-hidden bg-nuit/55"
      onPointerDown={finish}
      exit={{ opacity: 0, scale: reduced ? 1 : 1.06 }}
      transition={{ duration: reduced ? 0.2 : 0.45, ease: EASE.sortie }}
    >
      <div className="relative flex h-full flex-col items-center justify-center gap-10 px-6">
        <div className="relative grid place-items-center">
          {/* Halo : une couche pré-rendue qu'on met à l'échelle, jamais un
              box-shadow animé. */}
          <motion.div
            aria-hidden
            className="halo-rouge pointer-events-none absolute h-[430px] w-[430px] rounded-full"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{
              opacity: reduced ? 0.5 : [0, 0.34, 0.6, 0.88],
              scale: reduced ? 1 : [0.4, 0.92, 1.02, 1.16],
            }}
            transition={{ duration: reduced ? 0.3 : 2.8, ease: EASE.standard }}
          />

          {/* PREMIER TEMPS — le cercle se crée.
              Un trait part du haut et fait le tour, à vitesse constante. Ce n'est
              ni un balayage vertical ni un rideau horizontal : c'est la boucle
              elle-même qui se referme, et c'est ce qui fait qu'on voit *un anneau
              se fabriquer* plutôt qu'une image se dévoiler.

              C'est l'unique `pathLength` autorisé du projet (règle 4 de
              CLAUDE.md) : un seul tracé, une seule seconde, hors de tout scroll. */}
          {!reduced && (
            <motion.svg
              viewBox="0 0 100 100"
              className={`absolute ${taille} -rotate-90`}
              fill="none"
              aria-hidden
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.34, delay: T.boucle }}
            >
              <defs>
                <linearGradient id="traitAnneau" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#F0605A" />
                  <stop offset="55%" stopColor="#E2342A" />
                  <stop offset="100%" stopColor="#8E1A18" />
                </linearGradient>
              </defs>
              {/* Le tracé est calé sur la géométrie **mesurée** de l'anneau —
                  centre et rayons calculés par `npm run anneau`. Un cercle
                  approché laissait voir un saut au moment du relais : le trait
                  finissait ailleurs que là où l'image commençait. */}
              <motion.circle
                cx="48.5"
                cy="54.6"
                r="25.7"
                stroke="url(#traitAnneau)"
                strokeWidth="13.7"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  pathLength: { duration: DUREE_TRACE, delay: T.trace, ease: EASE.standard },
                  opacity: { duration: 0.18, delay: T.trace },
                }}
              />
            </motion.svg>
          )}

          {/* Le relais : l'anneau plein prend la place du trait au moment exact où
              la boucle se referme. Il est **entier** — pas l'anneau rogné qu'on
              obtient en retirant le bonnet du logo. */}
          <motion.div
            className={`absolute ${taille}`}
            initial={{ opacity: 0, scale: reduced ? 1 : 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={
              reduced
                ? { duration: 0.4 }
                : { duration: 0.4, delay: T.boucle, ease: EASE.entree }
            }
          >
            <Image
              src="/logo-anneau-complet.png"
              alt=""
              width={268}
              height={268}
              priority
              unoptimized
              className="h-full w-full object-contain drop-shadow-[0_18px_38px_rgba(0,0,0,0.45)]"
            />
          </motion.div>

          {/* Le bonnet. Il tombe du haut, dépasse, revient : le dépassement du
              ressort fait son poids. Il referme l'ouverture de l'anneau, et le
              logo est complet — ce sont les deux moitiés du même fichier. */}
          <motion.div
            className={`relative ${taille}`}
            initial={
              reduced
                ? { opacity: 0, y: 0, scale: 1 }
                : { opacity: 0, y: -230, scale: 0.78, rotate: -18 }
            }
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            transition={
              reduced
                ? { duration: 0.4, delay: 0.15 }
                : { ...SPRING.door, delay: T.chute, opacity: { duration: 0.18, delay: T.chute } }
            }
          >
            <Image
              src="/logo-bonnet-chapeau.png"
              alt="Secret Forsides"
              width={268}
              height={268}
              priority
              unoptimized
              className="h-full w-full object-contain drop-shadow-[0_16px_30px_rgba(0,0,0,0.4)]"
            />
            {/* Le pompon tombe avec le bonnet. Il est un fichier a part parce
                qu'il devra penduler, mais tant que ce mouvement n'est pas ecrit
                il ne doit surtout pas manquer a l'image. */}
            <Image
              src="/logo-bonnet-pompon.png"
              alt=""
              width={268}
              height={268}
              priority
              unoptimized
              className="absolute inset-0 h-full w-full object-contain"
            />
          </motion.div>

          {/* La poudrerie : la neige que le bonnet fait sauter en se posant. */}
          {!reduced &&
            ECLATS.map((eclat, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="pointer-events-none absolute h-[7px] w-[7px] rounded-full bg-neige"
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                animate={{ opacity: [0, 0.95, 0], x: eclat.x, y: eclat.y, scale: [0.4, 1, 0.25] }}
                transition={{ duration: 0.85, delay: T.impact + eclat.delai, ease: EASE.sortie }}
              />
            ))}

          {/* Un seul anneau d'or qui s'ouvre. Deux effets au même endroit
              s'annulent l'un l'autre. */}
          {!reduced && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute rounded-full border-2 border-or-clair"
              style={{ width: 206, height: 206 }}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: [0, 0.72, 0], scale: [0.5, 1.5, 1.78] }}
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
          <Image
            src="/secret-forsides-mot.png"
            alt="Secret Forsides"
            width={248}
            height={46}
            priority
            unoptimized
            style={{ height: 'auto' }}
            className="w-[248px] drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]"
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
