'use client';

import { useEffect } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { vent } from '@/lib/vent';
import { useMouvementReduit } from '@/lib/mouvement';

/** Le ruban du sentier.
 *
 *  L'édition précédente peignait un large ruban blanc qui serpentait du 1er au 24 :
 *  c'est lui qui donnait au calendrier son allure de chemin plutôt que de liste.
 *  Notre premier tracé n'avait qu'un fil d'or de deux pixels — juste, mais maigre.
 *
 *  On reprend donc le ruban, en le posant **sous** la guirlande : le fil doré et ses
 *  ampoules continuent de courir dessus. Le ruban dit le chemin, la guirlande dit
 *  le temps.
 *
 *  Trois passes sur le même tracé — ombre portée, corps, arête éclairée — plutôt
 *  qu'un filtre : trois `stroke` coûtent moins qu'un `filter`, et rien n'est animé
 *  ici de toute façon. */

export default function Ruban({
  path,
  largeur,
  hauteur,
}: {
  path: string;
  largeur: number;
  hauteur: number;
}) {
  const reduit = useMouvementReduit();
  const derive = useMotionValue(0);
  const gauchissement = useMotionValue(0);

  // Le ruban respire.
  //
  // On ne redessine pas son trace : recalculer le `d` a chaque frame serait un
  // travail de mise en page par image, et la regle 4 l'interdit pour de bonnes
  // raisons. On le fait donc **ondul r par transformation** — une derive
  // horizontale de quelques pixels et un tres leger gauchissement, tous deux
  // accroches au vent partage. C'est assez pour que la neige ait l'air posee sur
  // quelque chose de vivant, et cela ne coute rien.
  useEffect(() => {
    if (reduit) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      derive.set(Math.sin(temps * 0.22) * 3.5 + vent.force * 5);
      gauchissement.set(Math.sin(temps * 0.17 + 1.2) * 0.32);
    });
  }, [derive, gauchissement, reduit]);

  if (!path) return null;

  return (
    <motion.svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      width={largeur}
      height={hauteur}
      aria-hidden
      style={reduit ? undefined : { x: derive, skewX: gauchissement }}
    >
      <defs>
        {/* Le ruban tiédit en descendant, comme tout le reste de la scène : neige
            froide en haut, neige éclairée par le foyer en bas. */}
        <linearGradient id="rubanNeige" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7F4EF" stopOpacity="0.90" />
          <stop offset="55%" stopColor="#F3EBE0" stopOpacity="0.86" />
          <stop offset="100%" stopColor="#F0DCC0" stopOpacity="0.82" />
        </linearGradient>
      </defs>

      {/* L'ombre : elle décolle le ruban du fond sans qu'on la remarque. */}
      <path
        d={path}
        fill="none"
        stroke="#2A0910"
        strokeOpacity={0.34}
        strokeWidth={40}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(0, 5)"
      />

      {/* Le corps. */}
      <path
        d={path}
        fill="none"
        stroke="url(#rubanNeige)"
        strokeWidth={36}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* L'arête haute, à peine plus claire : c'est elle qui donne l'épaisseur. */}
      <path
        d={path}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={0.5}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(0, -13)"
      />
    </motion.svg>
  );
}
