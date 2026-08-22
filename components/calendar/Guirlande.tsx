'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { vent } from '@/lib/vent';
import type { DoorPosition } from '@/components/calendar/trail';
import { EASE, SPRING } from '@/lib/motion';

/** La guirlande et ses ampoules.
 *
 *  Une ampoule par porte. Elle s'allume quand la porte est **terminée**, et elle ne
 *  s'éteint plus jamais. C'est l'arc long du calendrier : le 1er décembre la scène
 *  est presque noire, le 24 elle est pleinement éclairée, et entre les deux chaque
 *  soirée ajoute sa lumière.
 *
 *  Le halo est posé en `mix-blend-mode: screen` : il passe donc **par-dessus** la
 *  neige du décor et l'éclaire au lieu de la masquer. C'est ce débordement sur les
 *  flocons qui donne l'impression d'une vraie source, pas d'un point dessiné. */

/** Le balancement des ampoules.
 *
 *  Elles pendent au même fil, donc elles subissent le même vent — mais pas au même
 *  instant : le décalage de phase par ampoule donne l'ondulation qui parcourt la
 *  guirlande, exactement comme sur une vraie. Sans ce décalage, les vingt-quatre
 *  ampoules bougeraient d'un bloc, ce qui trahirait la simulation.
 */
function useBalancement(index: number, reduced: boolean) {
  const rotation = useMotionValue(0);

  useEffect(() => {
    if (reduced) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      const propre = Math.sin(temps * 1.15 + index * 0.7) * 1.6;
      rotation.set(propre + vent.force * 13);
    });
  }, [index, reduced, rotation]);

  return rotation;
}

function Ampoule({
  pos,
  allumee,
  reduced,
  onde,
}: {
  pos: DoorPosition;
  allumee: boolean;
  reduced: boolean;
  /** Numéro de l'onde en cours, ou `null`. Change à chaque nouvelle lumière. */
  onde: number | null;
}) {
  const rotation = useBalancement(pos.day, reduced);
  // L'onde part de l'ampoule qui vient de s'allumer et se propage aux voisines :
  // le retard croît avec la distance. C'est ce décalage qui fait qu'on lit une
  // vague plutôt qu'un clignotement d'ensemble.
  const retard = onde !== null ? Math.abs(pos.day - onde) * 0.055 : 0;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: pos.x,
        top: pos.y - 52,
        x: '-50%',
        y: '-50%',
        rotate: rotation,
        transformOrigin: '50% -14px',
      }}
    >
      {/* Débordement sur la neige : large, faible, en `screen`. */}
      <motion.div
        className="absolute left-1/2 top-1/2 h-[190px] w-[190px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255,214,140,0.5) 0%, rgba(240,175,90,0.16) 38%, transparent 70%)',
          mixBlendMode: 'screen',
        }}
        initial={false}
        animate={
          allumee
            ? reduced
              ? { opacity: 0.5, scale: 1 }
              : { opacity: [0.42, 0.56, 0.42], scale: [0.96, 1.04, 0.96] }
            : { opacity: 0, scale: 0.7 }
        }
        transition={
          allumee && !reduced
            ? { duration: 5.5 + (pos.day % 5) * 0.6, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 1.4, ease: EASE.entree }
        }
      />

      {/* L'onde. Elle traverse la guirlande quand une lumière vient de s'allumer :
          chaque ampoule allumée reprend brièvement de l'éclat, avec un retard
          proportionnel à sa distance. Rien ne s'allume ici, tout se rappelle. */}
      <AnimatePresence>
        {onde !== null && allumee && !reduced && (
          <motion.div
            key={`onde-${onde}`}
            aria-hidden
            className="absolute left-1/2 top-1/2 h-[120px] w-[120px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,236,190,0.7) 0%, rgba(240,175,90,0.24) 42%, transparent 72%)',
              mixBlendMode: 'screen',
            }}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 0.9, 0], scale: [0.6, 1.35, 1.5] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, delay: retard, ease: EASE.sortie }}
          />
        )}
      </AnimatePresence>

      {/* Le filament. */}
      <motion.div
        className="relative h-[9px] w-[9px] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 40% 35%, #FFF6E2 0%, #FFD68C 45%, #E0952F 100%)',
        }}
        initial={false}
        animate={{ opacity: allumee ? 1 : 0.14, scale: allumee ? 1 : 0.7 }}
        transition={reduced ? { duration: 0.25 } : SPRING.pop}
      />
    </motion.div>
  );
}

export default function Guirlande({
  positions,
  path,
  cheminAllume,
  allumees,
  largeur,
  hauteur,
  reduced,
}: {
  positions: DoorPosition[];
  path: string;
  cheminAllume: string;
  /** Les jours terminés — donc les ampoules allumées. */
  allumees: Set<number>;
  largeur: number;
  hauteur: number;
  reduced: boolean;
}) {
  // L'onde : declenchee par la lumiere qui vient de s'allumer, pas par le compte.
  // On garde le **numero du jour** allume, parce que c'est de la qu'elle part.
  const [onde, setOnde] = useState<number | null>(null);
  const precedentes = useRef<Set<number> | null>(null);

  useEffect(() => {
    const avant = precedentes.current;
    precedentes.current = new Set(allumees);
    // Premier rendu : on ne celebre pas ce qui etait deja la.
    if (!avant) return;
    const nouvelle = [...allumees].find((j) => !avant.has(j));
    if (nouvelle === undefined) return;
    setOnde(nouvelle);
    const id = window.setTimeout(() => setOnde(null), 2400);
    return () => window.clearTimeout(id);
  }, [allumees]);

  return (
    <>
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        width={largeur}
        height={hauteur}
        aria-hidden
      >
        <defs>
          <linearGradient id="guirlandeOr" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F0DCA8" />
            <stop offset="55%" stopColor="#D4AF6A" />
            {/* La guirlande tiédit en descendant vers le foyer. */}
            <stop offset="100%" stopColor="#F0A03C" />
          </linearGradient>
        </defs>

        {/* Le fil qui attend. */}
        <path
          d={path}
          fill="none"
          stroke="#8FA8C4"
          strokeOpacity={0.16}
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray="1 9"
        />

        {/* Le fil parcouru par le temps : il grandit d'un jour chaque matin.
            Le `d` est statique — seule l'opacité est animée. */}
        {cheminAllume && (
          <motion.path
            d={cheminAllume}
            fill="none"
            stroke="url(#guirlandeOr)"
            strokeWidth={2.5}
            strokeLinecap="round"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.9 }}
            transition={{ duration: 0.8, ease: EASE.entree }}
          />
        )}
      </svg>

      {/* Les ampoules. Hors du SVG : elles ont besoin d'un mélange que le SVG
          ne sait pas faire proprement, et d'un balancement propre à chacune. */}
      {positions.map((pos) => (
        <Ampoule key={pos.day} pos={pos} allumee={allumees.has(pos.day)} reduced={reduced} onde={onde} />
      ))}
    </>
  );
}
