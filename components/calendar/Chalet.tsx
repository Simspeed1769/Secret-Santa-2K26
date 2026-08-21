'use client';

import { useEffect } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { vent } from '@/lib/vent';
import { abonnerLumieres, intensite } from '@/lib/lumiere';
import { useMouvementReduit } from '@/lib/mouvement';
import { useState } from 'react';
import { EASE } from '@/lib/motion';

/** Le chalet, au bout du sentier.
 *
 *  Le calendrier n'avait pas de but. On descendait vingt-quatre portes et on
 *  s'arrêtait — le sentier menait au bas de la page, ce qui n'est pas une
 *  destination. Le chalet en est une : il est là **dès le premier soir**, sombre
 *  et minuscule au bout du chemin, et l'on peut aller le regarder de loin le
 *  1er décembre.
 *
 *  Ses six fenêtres s'allument avec les portes terminées : quatre portes par
 *  fenêtre. C'est le seul endroit de l'application où la progression se compte
 *  en objets plutôt qu'en pourcentage — une fenêtre allumée, c'est quelqu'un qui
 *  est rentré.
 *
 *  Le 24, le finale s'y déroule.
 *
 *  Dessiné en SVG plutôt qu'en image : il change d'état vingt-quatre fois, et
 *  seule l'opacité de chaque fenêtre bouge. Une image demanderait vingt-quatre
 *  variantes ou un filtre. */

const FENETRES = [
  // Rez-de-chaussée : trois fenêtres et la porte.
  { x: 26, y: 62, w: 13, h: 13 },
  { x: 61, y: 62, w: 13, h: 13 },
  { x: 96, y: 62, w: 13, h: 13 },
  // Étage.
  { x: 34, y: 38, w: 12, h: 12 },
  { x: 89, y: 38, w: 12, h: 12 },
  // La lucarne du toit, la dernière à s'allumer.
  { x: 61, y: 20, w: 12, h: 11 },
] as const;

/** Combien de fenêtres sont allumées pour `n` portes terminées.
 *  Vingt-quatre portes, six fenêtres : une fenêtre toutes les quatre portes. */
function fenetresAllumees(n: number): number {
  return Math.min(FENETRES.length, Math.floor(n / 4));
}

/** La fumée : trois bouffées qui montent et se dissolvent, décalées.
 *  Elle ne part qu'une fois la maison habitée — une cheminée qui fume sur une
 *  maison noire serait un contresens. */
function Fumee({ actif, reduit }: { actif: boolean; reduit: boolean }) {
  if (!actif || reduit) return null;

  return (
    <>
      {[0, 1, 2].map((i) => (
        <motion.circle
          key={i}
          cx={101}
          cy={12}
          r={4.5}
          fill="rgba(247,244,239,0.30)"
          initial={{ opacity: 0 }}
          animate={{
            opacity: [0, 0.5, 0],
            y: [0, -34],
            x: [0, 7 + i * 2],
            scale: [0.5, 2.2],
          }}
          transition={{
            duration: 5.5,
            delay: i * 1.8,
            repeat: Infinity,
            ease: 'easeOut',
          }}
        />
      ))}
    </>
  );
}

export default function Chalet({ largeur, y }: { largeur: number; y: number }) {
  const reduit = useMouvementReduit();
  const [lumieres, setLumieres] = useState(0);
  const oscillation = useMotionValue(0);

  useEffect(() => abonnerLumieres(setLumieres), []);

  // La lanterne au-dessus de la porte se balance au vent partagé — le même que
  // la neige, la guirlande et les motifs.
  useEffect(() => {
    if (reduit) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      oscillation.set(Math.sin(temps * 1.4) * 3 + vent.force * 9);
    });
  }, [oscillation, reduit]);

  const allumees = fenetresAllumees(lumieres);
  const habite = allumees > 0;
  // Le chalet sort de la nuit a mesure qu'il s'eclaire : silhouette noire au
  // premier soir, maison qui attend a la fin. Le voile interne fait ce travail,
  // pas l'opacite de l'ensemble — sinon le ruban du sentier se lirait au travers.
  const presenceLumineuse = intensite(lumieres);
  const taille = Math.min(190, largeur * 0.46);

  return (
    <div
      // Au-dessus du ruban : le chemin doit disparaitre derriere la maison, pas
      // la traverser. Un frere positionne plus bas ne suffit pas ici.
      className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2"
      style={{ top: y, width: taille }}
      aria-hidden
    >
      {/* Le chalet est **opaque**, et c'est ce qui compte : le ruban du sentier
          arrive jusqu'à sa porte et disparaît derrière lui, ce qui raconte
          « le chemin mène ici ». Une maison translucide laissait passer le ruban
          au travers du toit, et le chemin avait l'air de la traverser.

          L'obscurité du premier soir est donc un voile posé par-dessus, à
          l'intérieur du dessin — pas une opacité sur l'ensemble. */}
      <svg viewBox="0 0 135 96" className="h-auto w-full">
        <defs>
          <linearGradient id="chaletToit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F7F4EF" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#CBD8E8" stopOpacity="0.78" />
          </linearGradient>
          <linearGradient id="chaletMur" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3A2019" />
            <stop offset="100%" stopColor="#22110E" />
          </linearGradient>
        </defs>

        {/* Le halo général : il grandit avec les fenêtres allumées. Couche
            pré-rendue mise à l'échelle, jamais un box-shadow. */}
        <motion.ellipse
          cx={67}
          cy={62}
          rx={72}
          ry={44}
          fill="url(#halo)"
          initial={false}
          animate={{ opacity: habite ? 0.14 + allumees * 0.07 : 0 }}
          transition={{ duration: 1.6, ease: EASE.entree }}
          style={{ mixBlendMode: 'screen' }}
        />
        <defs>
          <radialGradient id="halo">
            <stop offset="0%" stopColor="#F0A03C" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#C2571F" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#C2571F" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Le corps. */}
        <rect x={18} y={50} width={99} height={40} rx={2} fill="url(#chaletMur)" />

        {/* Le toit, sous sa neige. */}
        <path d="M 67 8 L 126 52 L 8 52 Z" fill="url(#chaletToit)" />
        <path d="M 67 8 L 126 52 L 8 52 Z" fill="none" stroke="#EAF2FB" strokeOpacity={0.5} strokeWidth={1.4} />

        {/* La cheminée et sa fumée. */}
        <rect x={95} y={16} width={12} height={20} rx={1.5} fill="#2A1512" />
        <rect x={93} y={13} width={16} height={5} rx={1.5} fill="#F7F4EF" fillOpacity={0.85} />
        <Fumee actif={habite} reduit={reduit} />

        {/* Les fenêtres. Chacune s'allume définitivement, dans l'ordre. */}
        {FENETRES.map((f, i) => {
          const active = i < allumees;
          return (
            <g key={i}>
              <rect x={f.x} y={f.y} width={f.w} height={f.h} rx={1.5} fill="#140A08" />
              <motion.rect
                x={f.x}
                y={f.y}
                width={f.w}
                height={f.h}
                rx={1.5}
                fill="#F5C46A"
                initial={false}
                animate={
                  active
                    ? reduit
                      ? { opacity: 0.92 }
                      : { opacity: [0.78, 0.98, 0.78] }
                    : { opacity: 0 }
                }
                transition={
                  active && !reduit
                    ? { duration: 4 + i * 0.7, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 1.4, ease: EASE.entree }
                }
              />
              {/* La croisée, dessinée par-dessus la lumière. */}
              <path
                d={`M ${f.x + f.w / 2} ${f.y} V ${f.y + f.h} M ${f.x} ${f.y + f.h / 2} H ${f.x + f.w}`}
                stroke="#140A08"
                strokeWidth={1.2}
                opacity={0.9}
              />
            </g>
          );
        })}

        {/* La porte. */}
        <rect x={57} y={70} width={20} height={20} rx={1.5} fill="#160B09" />
        <circle cx={72} cy={80} r={1.3} fill="#D4AF6A" opacity={habite ? 0.8 : 0.2} />

        {/* La lanterne, qui se balance. */}
        <motion.g style={{ originX: '46px', originY: '58px', rotate: reduit ? 0 : oscillation }}>
          <line x1={46} y1={58} x2={46} y2={65} stroke="#2A1512" strokeWidth={1.2} />
          <motion.circle
            cx={46}
            cy={68}
            r={3.2}
            fill="#F5C46A"
            initial={false}
            animate={{ opacity: habite ? 0.95 : 0.16 }}
            transition={{ duration: 1.2 }}
          />
        </motion.g>

        {/* La congère au pied : elle rattache le chalet au ruban du sentier. */}
        <ellipse cx={67} cy={91} rx={62} ry={7} fill="#F3EBE0" fillOpacity={0.82} />

        {/* La nuit sur la maison.
            Découpée à la silhouette du chalet : un rectangle plein posait un
            carré noir au milieu du sentier. Elle recule à mesure que les fenêtres
            s'allument. */}
        <clipPath id="silhouetteChalet">
          <path d="M 67 8 L 126 52 L 8 52 Z" />
          <rect x={18} y={50} width={99} height={40} rx={2} />
          <rect x={95} y={16} width={12} height={20} rx={1.5} />
        </clipPath>
        <motion.g
          clipPath="url(#silhouetteChalet)"
          initial={false}
          animate={{ opacity: 0.8 * (1 - presenceLumineuse) }}
          transition={{ duration: 1.6, ease: EASE.entree }}
        >
          <rect x={0} y={0} width={135} height={96} fill="#0B0508" />
        </motion.g>
      </svg>
    </div>
  );
}
