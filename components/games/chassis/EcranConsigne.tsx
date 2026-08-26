'use client';

import type { ReactNode } from 'react';
import BoutonJeu from './BoutonJeu';
import { Piece, Plateau } from './Plateau';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { LIBELLES_DIFFICULTE, type Difficulte } from '@/lib/games/types';

/** L'écran de consigne — le même pour les six.
 *
 *  Surtitre, titre, une phrase, un bouton qui engage, une porte de sortie. Le
 *  « Plus tard » n'est pas caché : refermer une case sans y jouer doit rester
 *  gratuit, sinon la case devient un péage.
 *
 *  Il s'assemble comme un plateau, parce qu'il **est** le premier plateau : c'est
 *  le premier mouvement que le joueur voit du jeu, et il annonce la cadence de tous
 *  les autres.
 */

export default function EcranConsigne({
  titre,
  difficulte,
  onCommencer,
  onQuit,
  reducedMotion,
  children,
}: {
  titre: string;
  difficulte: Difficulte;
  onCommencer: () => void;
  onQuit: () => void;
  reducedMotion: boolean;
  /** La règle du jeu, en une phrase ou deux. */
  children: ReactNode;
}) {
  return (
    <Plateau className="flex flex-col gap-6">
      <Piece reducedMotion={reducedMotion}>
        <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
          Jeu · {LIBELLES_DIFFICULTE[difficulte]}
        </p>
        <h2 className="mt-2 font-display text-[27px] leading-tight text-neige">{titre}</h2>
        <div className="mt-3 text-[15px] leading-relaxed text-neige/85">{children}</div>
      </Piece>

      <Piece reducedMotion={reducedMotion}>
        <BoutonJeu
          ton="primaire"
          reducedMotion={reducedMotion}
          respire
          onPress={() => {
            // Le seul son de « départ » du projet : le même souffle que la
            // révélation d'une porte, parce qu'il s'agit de la même chose.
            play('reveal');
            haptic('open');
            onCommencer();
          }}
        >
          Commencer
        </BoutonJeu>
      </Piece>

      <Piece reducedMotion={reducedMotion} className="flex justify-center">
        <BoutonJeu
          ton="nu"
          reducedMotion={reducedMotion}
          onPress={onQuit}
          className="min-h-[44px] px-2 text-[13.5px] text-neige/55 underline-offset-4 hover:text-neige hover:underline"
        >
          Plus tard
        </BoutonJeu>
      </Piece>
    </Plateau>
  );
}
