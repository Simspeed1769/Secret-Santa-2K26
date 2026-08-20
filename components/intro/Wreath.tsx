'use client';

import { motion } from 'motion/react';
import { EASE, SPRING } from '@/lib/motion';

/** L'anneau Forsides qui se mue en couronne de Noël.
 *
 *  Le feuillage est bordeaux et or, jamais vert : la marque n'est pas décorée de Noël,
 *  elle en est faite. Seules les baies sont rouges — elles suffisent à dire « décembre ».
 *
 *  Les brins sont *balayés* le long du cercle (et non plantés radialement) : c'est ce
 *  qui distingue une couronne tressée d'un soleil à rayons. Une couche extérieure large
 *  et une couche intérieure plus courte donnent l'épaisseur.
 *
 *  Le tracé de l'anneau (`pathLength`) est l'unique animation non-transform de
 *  l'application : un seul chemin, une seconde, hors de tout scroll. */

const CENTRE = 120;
const RAYON = 70;

// L'anneau du logo est ouvert : on laisse une brèche de 30° en haut à droite.
// Extrémités calculées sur le cercle (r = 70) aux angles 340° et 310°.
const ARC = 'M 185.78 96.05 A 70 70 0 1 1 165.00 66.38';

/** Un brin d'aiguilles : une tige et cinq paires d'aiguilles décroissantes. */
const AIGUILLES = [7, 13, 19, 25, 31].flatMap((t, i) => {
  const l = 12 - i * 1.5;
  return [`M${t} 0 l${(l * 0.7).toFixed(1)} -${(l * 0.85).toFixed(1)}`, `M${t} 0 l${(l * 0.7).toFixed(1)} ${(l * 0.85).toFixed(1)}`];
});

interface Brin {
  angle: number;
  x: number;
  y: number;
  sweep: number;
  scale: number;
  cle: string;
}

function couronne(count: number, rayon: number, sweep: number, base: number, prefixe: string): Brin[] {
  return Array.from({ length: count }, (_, i) => {
    // On saute la brèche de l'anneau : le feuillage ne pousse pas dans le vide.
    const angle = 352 + (i / count) * 320;
    return {
      angle,
      x: CENTRE + rayon * Math.cos((angle * Math.PI) / 180),
      y: CENTRE + rayon * Math.sin((angle * Math.PI) / 180),
      // Le balayage alterne légèrement pour que la couronne ne soit pas mécanique.
      sweep: sweep + (i % 3) * 6,
      scale: base + ((i * 41) % 9) / 40,
      cle: `${prefixe}-${i}`,
    };
  });
}

const EXTERIEUR = couronne(20, 74, 62, 0.92, 'e');
const INTERIEUR = couronne(13, 58, -118, 0.6, 'i');

const BAIES = [
  { angle: 46, taille: 8 },
  { angle: 158, taille: 6.5 },
  { angle: 250, taille: 7.5 },
].map((b) => ({
  ...b,
  x: CENTRE + (RAYON + 9) * Math.cos((b.angle * Math.PI) / 180),
  y: CENTRE + (RAYON + 9) * Math.sin((b.angle * Math.PI) / 180),
}));

export default function Wreath({
  reduced = false,
  /** Décalage global de la partition, en secondes. */
  offset = 0,
}: {
  reduced?: boolean;
  offset?: number;
}) {
  // En mouvement réduit, la couronne est simplement là : pas de tracé, pas de pousse.
  const immediate = reduced;

  const brin = (b: Brin, i: number, delaiBase: number, opacite: number) => (
    <motion.g
      key={b.cle}
      style={{ transformOrigin: `${b.x}px ${b.y}px` }}
      initial={immediate ? { opacity: opacite, scale: 1 } : { opacity: 0, scale: 0.25, rotate: -22 }}
      animate={{ opacity: opacite, scale: 1, rotate: 0 }}
      transition={immediate ? { duration: 0 } : { ...SPRING.pop, delay: offset + delaiBase + i * 0.022 }}
    >
      <g transform={`translate(${b.x} ${b.y}) rotate(${b.angle + b.sweep}) scale(${b.scale})`}>
        <use href="#brin" />
      </g>
    </motion.g>
  );

  return (
    <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id="degradeAnneau" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0%" stopColor="#F05A50" />
          <stop offset="45%" stopColor="#E2342A" />
          <stop offset="100%" stopColor="#5C1A1B" />
        </linearGradient>
        <linearGradient id="degradeFeuille" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#E7C88C" />
          <stop offset="55%" stopColor="#B98F4E" />
          <stop offset="100%" stopColor="#4A4A38" />
        </linearGradient>
        <radialGradient id="lueurBaie" cx="0.35" cy="0.3">
          <stop offset="0%" stopColor="#FF8A80" />
          <stop offset="45%" stopColor="#E2342A" />
          <stop offset="100%" stopColor="#8E1C16" />
        </radialGradient>

        <g id="brin" fill="none" stroke="url(#degradeFeuille)" strokeWidth={1.7} strokeLinecap="round">
          <path d="M0 0 L37 0" strokeWidth={2.1} />
          {AIGUILLES.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </defs>

      {/* Feuillage intérieur, puis extérieur : la profondeur vient de la superposition. */}
      <g>{INTERIEUR.map((b, i) => brin(b, i, 1.62, 0.55))}</g>
      <g>{EXTERIEUR.map((b, i) => brin(b, i, 1.45, 0.95))}</g>

      {/* L'anneau lui-même : il se trace, puis reste.
          L'opacité démarre à 0 — sinon les bouts arrondis du tracé apparaissent
          comme deux points rouges avant même que l'animation commence. */}
      <motion.path
        d={ARC}
        fill="none"
        stroke="url(#degradeAnneau)"
        strokeWidth={19}
        strokeLinecap="round"
        initial={immediate ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={
          immediate
            ? { duration: 0 }
            : {
                pathLength: { duration: 1, delay: offset + 0.35, ease: EASE.entree },
                opacity: { duration: 0.12, delay: offset + 0.35 },
              }
        }
      />

      {/* Reflet : une écharpe de lumière qui balaie la couronne une seule fois. */}
      {!immediate && (
        <motion.g
          style={{ transformOrigin: `${CENTRE}px ${CENTRE}px` }}
          initial={{ rotate: -40, opacity: 0 }}
          animate={{ rotate: 320, opacity: [0, 0.9, 0] }}
          transition={{ duration: 1.1, delay: offset + 2.15, ease: EASE.standard }}
        >
          <path
            d={ARC}
            fill="none"
            stroke="#F0DCA8"
            strokeWidth={19}
            strokeLinecap="round"
            strokeDasharray="26 400"
            opacity={0.85}
          />
        </motion.g>
      )}

      {/* Les baies : trois taches rouges, posées par-dessus le feuillage. */}
      {BAIES.map((baie, i) => (
        <motion.g
          key={baie.angle}
          style={{ transformOrigin: `${baie.x}px ${baie.y}px` }}
          initial={immediate ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={immediate ? { duration: 0 } : { ...SPRING.pop, delay: offset + 2.1 + i * 0.09 }}
        >
          <circle cx={baie.x} cy={baie.y} r={baie.taille} fill="url(#lueurBaie)" />
          <circle
            cx={baie.x - baie.taille * 0.3}
            cy={baie.y - baie.taille * 0.35}
            r={baie.taille * 0.22}
            fill="#FFD9CF"
            opacity={0.75}
          />
        </motion.g>
      ))}
    </svg>
  );
}
