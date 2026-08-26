'use client';

import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'motion/react';
import { PLATEAU, piece } from '@/lib/games/grammaire';

/** L'entrée : le plateau **s'assemble**, il n'apparaît pas.
 *
 *  Le conteneur ne bouge pas — il cadence. Chaque pièce arrive quarante
 *  millisecondes après la précédente, en SPRING.pop. On voit l'ordre du plateau se
 *  construire, et cet ordre est une information : la grille avant le pavé, la
 *  question avant les réponses.
 *
 *  Deux composants plutôt qu'un `staggerChildren` recopié dans chaque jeu : la
 *  cadence est une décision, et une décision ne se recopie pas.
 */

export function Plateau({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <motion.div variants={PLATEAU} initial="rangee" animate="assemblee" className={className} style={style}>
      {children}
    </motion.div>
  );
}

export function Piece({
  children,
  className,
  style,
  reducedMotion,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  reducedMotion: boolean;
}) {
  return (
    <motion.div variants={piece(reducedMotion)} className={className} style={style}>
      {children}
    </motion.div>
  );
}
