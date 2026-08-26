'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useAudio } from '@/lib/audio/AudioProvider';
import { propagerOnde } from '@/lib/vent';
import { EASE, SPRING } from '@/lib/motion';
import AnneauTrace from '@/components/intro/AnneauTrace';

/** La séquence d'ouverture — quatre secondes, une fois par session.
 *
 *  Elle raconte **le logo qui se fabrique**, en trois temps.
 *
 *  0.00 → la nuit, un halo qui s'ouvre
 *  0.16 → l'anneau se trace, une lumière chaude à son extrémité — et cette
 *         lumière **éclaire la neige** qui passe devant elle
 *  1.28 → le tour est bouclé ; la note qui montait se résout
 *  1.20 → l'anneau étant bientôt entier, le bonnet commence sa chute
 *  1.62 → contact. Le bonnet ne se pose pas d'un bloc : le corps s'écrase, la
 *         fourrure se comprime, la pointe fouette, le pompon prend son pendule —
 *         quatre temps qui se chevauchent sur trois cents millisecondes
 *  1.62 → l'air est repoussé radialement, une bouffée de poudreuse part de la
 *         bande de fourrure
 *  2.46 → **rien.** Une demi-seconde de calme absolu : ni mouvement, ni son
 *  2.96 → « Secret Forsides » monte
 *  4.00 → tout recule, l'accueil prend la place
 *
 *  **La demi-seconde de silence est le seul ajout qui ne coûte rien et se voit.**
 *  Elle n'allonge pas la séquence : elle est prise sur les temps qui précèdent,
 *  tous resserrés de quelques dixièmes. Une intro dense est une intro où l'on a
 *  ménagé un vide — sans lui, la signature arrive dans le sillage du bonnet et
 *  personne ne la regarde.
 *
 *  Trois versions ont été écartées en chemin, et il vaut la peine de dire pourquoi.
 *  La première montrait notre couronne de houx puis le logo par-dessus : on voyait
 *  le raccord, ce n'était pas le même objet qui se transformait. La deuxième faisait
 *  arriver en tournant l'anneau **découpé** du logo coiffé — mais cet anneau-là est
 *  rogné de son arc supérieur, celui que le bonnet masquait, et l'œil le voyait
 *  entamé.
 *
 *  La troisième traçait un cercle au dégradé, puis lui substituait l'image du logo
 *  une fois la boucle fermée. C'était encore deux objets, et le passage de l'un à
 *  l'autre se voyait : **une substitution ne se cache pas, elle se supprime.**
 *
 *  Désormais l'anneau du logo est présent dès la première image, entier, et c'est
 *  un masque qui le découvre (`AnneauTrace`). Ce qui se trace *est* le logo. Il n'y
 *  a plus de relais, donc plus de raccord, et l'intro a perdu un temps.
 *
 *  Rien d'autre que `transform`, `opacity` et l'unique `pathLength` toléré par la
 *  règle 4 n'est animé. */

const DUREE = 4000;
const DUREE_REDUITE = 900;

/** La partition, en secondes. Groupée ici pour se relire d'un coup d'œil : c'est
 *  en la dispersant dans le JSX qu'on avait laissé un trou au milieu. */
const T = {
  /** Le masque part du haut et fait le tour : l'anneau se découvre. */
  trace: 0.16,
  /** Le tour est bouclé. Plus rien ne se substitue à rien — c'est seulement
   *  l'instant où l'anneau devient entier, et où il s'en aperçoit. */
  boucle: 1.28,
  /** Le bonnet quitte le haut du cadre. */
  chute: 1.2,
  /** Il touche. **C'est le seul instant qui compte** : tout le reste — les quatre
   *  parties du bonnet, l'onde, la poudrerie — se cale dessus. */
  contact: 1.62,
  /** Le pendule du pompon est retombé. Le calme commence. */
  calme: 2.46,
  /** Après une demi-seconde de rien. */
  signature: 2.96,
} as const;

/** Durée du tracé, en secondes. */
const DUREE_TRACE = T.boucle - T.trace;

/** Durée de la chute, en secondes. Un tween et non un ressort : c'est le contact
 *  qui doit être à l'heure, et un ressort n'a pas d'instant de contact — il a une
 *  asymptote. Le rebond, lui, n'est pas dans la trajectoire : il est dans
 *  l'écrasement des parties, ce qui est à la fois plus juste et plus lisible. */
const DUREE_CHUTE = T.contact - T.chute;

/** Le bonnet se pose en quatre temps qui se chevauchent.
 *
 *  **C'est ce décalage — et rien d'autre — qui sépare une animation d'un
 *  déplacement.** Un objet dont toutes les parties arrivent au même instant est
 *  un objet rigide, c'est-à-dire un objet sans poids. Soixante millisecondes
 *  entre deux parties suffisent : c'est en dessous du seuil où l'on compte, et
 *  au-dessus de celui où l'on sent.
 *
 *  Les quatre calques sortent de `scripts/decouper-bonnet.mjs`. Chacun garde son
 *  point de pivot : le corps s'écrase sur sa base, la fourrure sur la sienne, la
 *  pointe tourne autour de son attache, le pompon autour du bout de la pointe. */
const BONNET = {
  corps: { retard: 0, duree: 0.34, origine: '54% 36%' },
  fourrure: { retard: 0.06, duree: 0.36, origine: '50% 46%' },
  pointe: { retard: 0.11, duree: 0.44, origine: '62% 24%' },
  pompon: { retard: 0.18, duree: 0.66, origine: '80% 33%' },
} as const;

/** La bouffée de poudreuse qui se détache de la bande de fourrure. Six flocons,
 *  positions fixes : une intro doit être identique à chaque fois. */
const POUDRERIE = Array.from({ length: 6 }, (_, i) => ({
  x: -46 + i * 20 + (i % 2 === 0 ? -8 : 8),
  y: 16 + (i % 3) * 7,
  delai: i * 0.022,
  taille: 4 + (i % 3),
}));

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

  /** Le point de contact, en coordonnées écran : c'est de là que part l'onde. */
  const scene = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    if (reduced) {
      at(DUREE_REDUITE, finish);
    } else {
      // Le son ne part que si l'utilisateur a déjà interagi avec le site
      // (rechargement, retour). Sinon la séquence est muette : c'est normal.
      play('whoosh');
      /* La note monte pendant tout le tracé et **se résout** à la fermeture de la
         boucle — la résolution est dans le son lui-même (voir `trace` dans
         lib/audio/engine.ts), il n'y a donc plus de carillon par-dessus. Deux
         résolutions au même instant n'en font aucune. */
      at(T.trace * 1000, () => play('trace'));
      /* L'impact est mat, et il tombe **avec** l'image : un son en retard sur le
         contact retire tout son poids à la chute. */
      at(T.contact * 1000 - 40, () => play('door'));
      /* Rien entre le calme et la signature. C'est la moitié de l'effet. */
      at(T.signature * 1000, () => play('reveal'));

      /* L'impact repousse la neige alentour. On ne fabrique rien pour cela : les
         ondes de choc de `lib/vent.ts` existent déjà, la neige les écoute déjà, et
         c'est le même geste physique qu'une porte qui s'ouvre. Un système de plus
         serait un système de plus à faire vivre. */
      at(T.contact * 1000, () => {
        const boite = scene.current?.getBoundingClientRect();
        if (!boite) return;
        propagerOnde(boite.x + boite.width / 2, boite.y + boite.height * 0.46, 1.35);
      });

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
        <div ref={scene} className="relative grid place-items-center">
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
            transition={{ duration: reduced ? 0.3 : 2.3, ease: EASE.standard }}
          />

          {/* PREMIER TEMPS — l'anneau se découvre.
              Le logo est là dès la première image ; un masque en forme de cercle,
              calé sur la géométrie **mesurée** de l'anneau (`lib/anneau.ts`), le
              laisse voir petit à petit. Une lumière chaude marque le front.

              Il n'y a rien après : le tracé ne cède la place à personne, il
              *est* déjà l'objet final. */}
          <motion.div
            className={`absolute ${taille}`}
            initial={{ scale: 1 }}
            // Le seul accent qui reste à la fermeture de la boucle : l'anneau se
            // pose d'un souffle. Il remplace l'énergie que donnait autrefois le
            // relais — sans quoi le tour se bouclerait sans que rien ne le dise.
            animate={reduced ? { scale: 1 } : { scale: [1, 1.035, 1] }}
            transition={
              reduced
                ? { duration: 0 }
                : { duration: 0.5, delay: T.boucle - 0.12, times: [0, 0.32, 1], ease: EASE.sortie }
            }
          >
            <AnneauTrace
              depart={T.trace}
              duree={DUREE_TRACE}
              reduit={reduced}
              className="h-full w-full"
            />
          </motion.div>

          {/* LE BONNET, EN QUATRE TEMPS.

              Le groupe tombe d'un seul mouvement — c'est un objet, il n'arrive pas
              en morceaux. Ce sont ses **parties** qui se décalent au contact, et
              chacune a son pivot :

                t+0     le corps touche l'anneau et s'écrase                 (0,92)
                t+60ms  la bande de fourrure se comprime, puis se détend
                t+110ms la pointe fouette et rattrape, avec dépassement
                t+180ms le pompon commence son pendule, trois oscillations amorties

              Les quatre calques sortent du même dessin (`npm run bonnet`) et se
              recouvrent de quelques pixels : deux calques qui se touchent
              exactement laissent voir le fond dès qu'ils bougent l'un contre
              l'autre, et c'est très exactement ce qu'on leur demande ici. */}
          <motion.div
            className={`relative ${taille}`}
            initial={
              reduced
                ? { opacity: 0, y: 0, scale: 1 }
                : { opacity: 0, y: -230, scale: 0.82, rotate: -14 }
            }
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            transition={
              reduced
                ? { duration: 0.4, delay: 0.15 }
                : {
                    duration: DUREE_CHUTE,
                    delay: T.chute,
                    ease: EASE.sortie,
                    opacity: { duration: 0.16, delay: T.chute },
                  }
            }
          >
            {/* Le corps du bonnet. Il s'écrase sur sa base et se relève. */}
            <motion.div
              className="absolute inset-0"
              style={{ transformOrigin: BONNET.corps.origine }}
              initial={false}
              animate={reduced ? {} : { scaleY: [1, 0.92, 1.02, 1], scaleX: [1, 1.04, 0.99, 1] }}
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      duration: BONNET.corps.duree,
                      delay: T.contact + BONNET.corps.retard,
                      times: [0, 0.3, 0.62, 1],
                      ease: EASE.standard,
                    }
              }
            >
              <Image
                src="/logo-bonnet-corps.png"
                alt=""
                width={268}
                height={268}
                priority
                unoptimized
                className="h-full w-full object-contain"
              />
            </motion.div>

            {/* La pointe : elle arrive en retard et fouette. C'est la seule partie
                qui dépasse franchement — une pointe qui s'arrête net est une
                pointe rigide, donc un bout de carton. */}
            <motion.div
              className="absolute inset-0"
              style={{ transformOrigin: BONNET.pointe.origine }}
              initial={false}
              animate={reduced ? {} : { rotate: [0, -13, 5, -2, 0] }}
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      duration: BONNET.pointe.duree,
                      delay: T.contact + BONNET.pointe.retard,
                      times: [0, 0.26, 0.55, 0.78, 1],
                      ease: EASE.standard,
                    }
              }
            >
              <Image
                src="/logo-bonnet-pointe.png"
                alt=""
                width={268}
                height={268}
                priority
                unoptimized
                className="h-full w-full object-contain"
              />
            </motion.div>

            {/* La bande de fourrure. Elle est molle : elle se comprime plus que le
                corps, et elle met plus longtemps à se remettre. */}
            <motion.div
              className="absolute inset-0"
              style={{ transformOrigin: BONNET.fourrure.origine }}
              initial={false}
              animate={reduced ? {} : { scaleY: [1, 0.87, 1.05, 0.99, 1], scaleX: [1, 1.06, 0.98, 1, 1] }}
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      duration: BONNET.fourrure.duree,
                      delay: T.contact + BONNET.fourrure.retard,
                      times: [0, 0.28, 0.56, 0.8, 1],
                      ease: EASE.standard,
                    }
              }
            >
              <Image
                src="/logo-bonnet-fourrure.png"
                alt="Secret Forsides"
                width={268}
                height={268}
                priority
                unoptimized
                className="h-full w-full object-contain"
              />
            </motion.div>

            {/* Le pompon : trois oscillations amorties autour du bout de la
                pointe. Il part le dernier et s'arrête le dernier — c'est lui qui
                referme la séquence du bonnet, et c'est son immobilité qui ouvre le
                temps mort. */}
            <motion.div
              className="absolute inset-0"
              style={{ transformOrigin: BONNET.pompon.origine }}
              initial={false}
              animate={reduced ? {} : { rotate: [0, 17, -9, 5, -2, 0] }}
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      duration: BONNET.pompon.duree,
                      delay: T.contact + BONNET.pompon.retard,
                      times: [0, 0.2, 0.42, 0.62, 0.8, 1],
                      ease: EASE.standard,
                    }
              }
            >
              <Image
                src="/logo-bonnet-pompon.png"
                alt=""
                width={268}
                height={268}
                priority
                unoptimized
                className="h-full w-full object-contain"
              />
            </motion.div>
          </motion.div>

          {/* La bouffée de poudreuse : de la neige tassée que la bande de fourrure
              chasse en se comprimant. Elle part **de la fourrure**, pas du centre,
              et elle retombe — c'est de la matière, pas une étincelle. */}
          {!reduced &&
            POUDRERIE.map((grain, i) => (
              <motion.span
                key={`poudre-${i}`}
                aria-hidden
                className="pointer-events-none absolute rounded-full bg-neige"
                style={{ width: grain.taille, height: grain.taille, top: '46%' }}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.5 }}
                animate={{
                  opacity: [0, 0.85, 0],
                  x: grain.x,
                  y: [0, grain.y - 18, grain.y],
                  scale: [0.5, 1, 0.7],
                }}
                transition={{
                  duration: 0.62,
                  delay: T.contact + 0.05 + grain.delai,
                  ease: EASE.sortie,
                }}
              />
            ))}

          {/* La poudrerie : la neige que le bonnet fait sauter en se posant. */}
          {!reduced &&
            ECLATS.map((eclat, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="pointer-events-none absolute h-[7px] w-[7px] rounded-full bg-neige"
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                animate={{ opacity: [0, 0.95, 0], x: eclat.x, y: eclat.y, scale: [0.4, 1, 0.25] }}
                transition={{ duration: 0.8, delay: T.contact + eclat.delai, ease: EASE.sortie }}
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
              transition={{ duration: 0.82, delay: T.contact, ease: EASE.sortie }}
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
