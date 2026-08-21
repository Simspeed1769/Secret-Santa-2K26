'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { useAudio } from '@/lib/audio/AudioProvider';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import { demanderInclinaison } from '@/lib/inclinaison';
import type { DayStatus } from '@/lib/types';

/** Une porte du calendrier.
 *
 *  Une porte retournée est une porte que *l'utilisateur* a ouverte — pas une porte
 *  dont la date est passée. Un jour d'hier jamais ouvert reste donc rouge et fermé :
 *  c'est ce qui donne envie de rattraper son retard, et c'est ce qui distingue
 *  « le temps a passé » de « je l'ai fait ».
 *
 *  Trois états, trois lectures immédiates :
 *    verrouillé → givré et sourd · à ouvrir → rouge (et pulsant si c'est aujourd'hui)
 *    terminé    → retourné, anneau d'or et coche
 *
 *  Le bas de chaque porte reçoit la lumière du foyer, et sa surface porte un feutre :
 *  les deux sont cuits dans la pile `background-image` de la face, donc peints une
 *  fois, sans calque de mélange supplémentaire.
 *
 *  Rien n'est animé ici en dehors de `transform` et `opacity`. */

export const TAILLE_PORTE = 80;

/** Feutre : une turbulence fine, fondue en `overlay` dans la couleur de la porte. */
const FEUTRE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='90' height='90' filter='url(%23f)'/%3E%3C/svg%3E\")";

/** La lueur du foyer sur le bas de la porte. */
const BRAISE = (force: number) =>
  `radial-gradient(125% 78% at 50% 122%, rgba(240,160,60,${force}) 0%, rgba(240,160,60,0) 62%)`;

function faceFermee(status: DayStatus): React.CSSProperties {
  if (status === 'locked') {
    // Givrée, et non pas bleue. Sur le sentier bordeaux, un aplat bleu marine
    // faisait huit dalles froides alignées en bas de l'écran ; l'ardoise
    // violacée dit la même chose — c'est fermé, c'est gelé — sans découper un
    // second décor dans le premier. Le voile de givre reste, un cran plus vif.
    return {
      backgroundImage: `${FEUTRE}, radial-gradient(120% 90% at 30% 8%, rgba(176,192,214,0.26) 0%, transparent 58%), ${BRAISE(0.18)}, linear-gradient(180deg, #2a2436 0%, #171320 100%)`,
      backgroundBlendMode: 'overlay, screen, screen, normal',
      backgroundSize: '90px 90px, cover, cover, cover',
    };
  }

  if (status === 'today') {
    return {
      backgroundImage: `${FEUTRE}, ${BRAISE(0.55)}, linear-gradient(180deg, #F2655A 0%, #D92E24 100%)`,
      backgroundBlendMode: 'overlay, screen, normal',
      backgroundSize: '90px 90px, cover, cover',
    };
  }

  // Un jour passé non ouvert : rouge, mais en retrait — le jour courant doit
  // rester le point le plus vif de l'écran.
  return {
    backgroundImage: `${FEUTRE}, ${BRAISE(0.3)}, linear-gradient(180deg, #9d2a24 0%, #4d1718 100%)`,
    backgroundBlendMode: 'overlay, screen, normal',
    backgroundSize: '90px 90px, cover, cover',
  };
}

/** La face d'une porte terminée.
 *
 *  Bordeaux très profond, et non plus bleu nuit : sur le fond chaud du sentier, un
 *  aplat bleu creusait un trou froid dans la scène. Elle reste nettement plus sombre
 *  que le rouge d'une porte à ouvrir — une porte faite est au repos, elle ne réclame
 *  plus rien — mais elle appartient désormais au même monde. */
const FACE_OUVERTE: React.CSSProperties = {
  backgroundImage: `${FEUTRE}, ${BRAISE(0.3)}, linear-gradient(180deg, #3d1622 0%, #200a11 100%)`,
  backgroundBlendMode: 'overlay, screen, normal',
  backgroundSize: '90px 90px, cover, cover',
};

interface Props {
  day: number;
  status: DayStatus;
  done: boolean;
  x: number;
  y: number;
  restant: number;
  /** Jours écoulés depuis ce jour-là. Commande l'épaisseur de la neige accumulée. */
  anciennete: number;
  /** Retard d'apparition, pour que le sentier se dessine de haut en bas. */
  delai: number;
  /** La porte transmet son rectangle : c'est lui qui devient la carte de contenu. */
  onOpen: (day: number, origine: DOMRect | null, revisite: boolean) => void;
}

/** L'anneau ouvert du logo, réduit à sa forme. Jamais le logo lui-même. */
function Anneau({ className = '', width = 3.4 }: { className?: string; width?: number }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" aria-hidden>
      <path
        d="M 78.3 32.5 A 32 32 0 1 1 68.4 22.2"
        stroke="currentColor"
        strokeWidth={width * 2}
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Door({ day, status, done, x, y, restant, anciennete, delai, onOpen }: Props) {
  const reduced = useReducedMotion() ?? false;
  const { play } = useAudio();
  const ref = useRef<HTMLButtonElement>(null);

  // `done` vient du serveur, `retourneeIci` couvre l'instant entre le geste et
  // le rafraîchissement de la progression : la porte ne doit pas se refermer entre-temps.
  const [retourneeIci, setRetournee] = useState(false);
  const [refus, setRefus] = useState(false);

  const verrouille = status === 'locked';
  const flipped = done || retourneeIci;

  const appuyer = () => {
    // Le geste qui ouvre une porte est le premier geste utilisateur fiable :
    // c'est là, et nulle part ailleurs, qu'iOS accepte la demande de gyroscope.
    demanderInclinaison(reduced);

    if (verrouille) {
      play('lock');
      haptic('locked');
      setRefus(true);
      window.setTimeout(() => setRefus(false), 1800);
      return;
    }

    play('door');
    haptic('open');

    const rect = ref.current?.getBoundingClientRect() ?? null;

    // Une porte déjà terminée s'ouvre sans cérémonie : la surprise n'a lieu
    // qu'une fois, et refaire l'animation à chaque visite la transformerait en péage.
    if (flipped) {
      onOpen(day, rect, true);
      return;
    }

    {
      setRetournee(true);
      // Les particules jaillissent quand la porte franchit les 90°, pas avant :
      // c'est l'instant où l'oeil « voit » quelque chose sortir.
      window.setTimeout(
        () => {
          if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height / 2, 44);
          play('sparkle');
        },
        reduced ? 0 : 190,
      );
    }

    window.setTimeout(() => onOpen(day, rect, false), reduced ? 60 : 420);
  };

  const libelle = verrouille
    ? `Jour ${day}, verrouillé, encore ${restant} jour${restant > 1 ? 's' : ''}`
    : done
      ? `Jour ${day}, terminé`
      : status === 'today'
        ? `Jour ${day}, à ouvrir aujourd'hui`
        : `Jour ${day}, à ouvrir`;

  return (
    <motion.div
      className="absolute"
      data-jour-courant={status === 'today' ? 'true' : undefined}
      style={{
        left: x - TAILLE_PORTE / 2,
        top: y - TAILLE_PORTE / 2,
        width: TAILLE_PORTE,
        height: TAILLE_PORTE,
        contentVisibility: 'auto',
        containIntrinsicSize: `${TAILLE_PORTE}px ${TAILLE_PORTE}px`,
      }}
      initial={{ opacity: 0, scale: reduced ? 1 : 0.72 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0.2 } : { ...SPRING.pop, delay: delai }}
    >
      {/* Halo du jour courant : deux couches, une serrée et une diffuse, pour que
          la lumière ne soit pas découpée au compas. */}
      {status === 'today' && (
        <>
          <motion.div
            aria-hidden
            className="halo-diffus pointer-events-none absolute -inset-16 rounded-full"
            initial={{ scale: 0.9, opacity: 0.5 }}
            animate={reduced ? { scale: 1, opacity: 0.7 } : { scale: [0.95, 1.1, 0.95], opacity: [0.5, 0.9, 0.5] }}
            transition={reduced ? { duration: 0.3 } : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            aria-hidden
            className="halo-rouge pointer-events-none absolute -inset-9 rounded-full"
            initial={{ scale: 0.9, opacity: 0.5 }}
            animate={reduced ? { scale: 1, opacity: 0.6 } : { scale: [0.92, 1.12, 0.92], opacity: [0.45, 0.85, 0.45] }}
            transition={reduced ? { duration: 0.3 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}

      <motion.button
        ref={ref}
        type="button"
        onClick={appuyer}
        aria-label={libelle}
        aria-disabled={verrouille}
        whileTap={{ scale: 0.94 }}
        animate={refus && !reduced ? { x: [0, -5, 4, -3, 0] } : { x: 0 }}
        transition={refus ? { duration: 0.36, ease: EASE.standard } : SPRING.micro}
        className="relative h-full w-full rounded-porte"
        style={{ perspective: 900 }}
      >
        <motion.div
          className="relative h-full w-full"
          style={{ transformStyle: 'preserve-3d' }}
          initial={false}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={reduced ? { duration: 0.2 } : SPRING.door}
        >
          {/* --- Face avant : la porte fermée ------------------------------------ */}
          <div
            aria-hidden
            className={`absolute inset-0 grid place-items-center overflow-hidden rounded-porte border ${
              verrouille ? 'border-givre/18' : status === 'today' ? 'border-or/50' : 'border-or/20'
            }`}
            style={{ ...faceFermee(status), backfaceVisibility: 'hidden' }}
          >
            <Anneau
              className={`absolute h-[64px] w-[64px] ${verrouille ? 'text-givre/25' : 'text-or/55'}`}
            />
            <span
              className={`relative font-display text-[26px] leading-none ${
                verrouille ? 'text-givre/70' : 'text-neige'
              }`}
            >
              {day}
            </span>
          </div>

          {/* --- Face arrière : la porte ouverte --------------------------------- */}
          <div
            aria-hidden
            className="absolute inset-0 grid place-items-center overflow-hidden rounded-porte border border-or/45"
            style={{ ...FACE_OUVERTE, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            {/* Neige accumulée : elle épaissit d'un jour à l'autre. Statique, jamais animée. */}
            {anciennete > 0 && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0"
                style={{
                  height: `${Math.min(13, 2 + anciennete * 0.55)}px`,
                  background:
                    'linear-gradient(180deg, rgba(247,244,239,0.92) 0%, rgba(232,240,252,0.7) 55%, transparent 100%)',
                  borderTopLeftRadius: 'var(--radius-porte)',
                  borderTopRightRadius: 'var(--radius-porte)',
                  filter: 'blur(0.4px)',
                }}
              />
            )}

            <Anneau className="absolute h-[66px] w-[66px] text-or" width={4} />
            <span className="relative font-display text-[24px] leading-none texte-or">{day}</span>
            {done && (
              <svg viewBox="0 0 24 24" className="absolute bottom-1.5 h-3.5 w-3.5 text-or" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                <path d="m4 12 5 5L20 6" />
              </svg>
            )}
          </div>
        </motion.div>
      </motion.button>

      {/* Refus : la porte dit non, et dit pourquoi. */}
      <AnimatePresence>
        {refus && (
          <motion.span
            initial={{ opacity: 0, y: 4, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.92 }}
            transition={SPRING.pop}
            className="verre pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-max -translate-x-1/2 rounded-full px-3 py-1.5 text-[12px] text-givre"
          >
            {restant > 0 ? `Encore ${restant} jour${restant > 1 ? 's' : ''}` : 'Bientôt'}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
