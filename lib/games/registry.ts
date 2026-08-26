'use client';

import { lazy } from 'react';
import type { GameComponent } from '@/lib/games/types';

/** Le catalogue des jeux.
 *
 *  Une clé, un composant, chargé à la demande : le code d'un jeu n'entre dans le
 *  bundle que le jour où sa porte s'ouvre. Ajouter un jeu tient en une ligne. */

export const JEUX: Record<string, GameComponent> = {
  'calcul-mental': lazy(() => import('@/components/games/CalculMental')),
  mastermind: lazy(() => import('@/components/games/Mastermind')),
  sudoku: lazy(() => import('@/components/games/Sudoku')),
  estimation: lazy(() => import('@/components/games/Estimation')),
  wordle: lazy(() => import('@/components/games/Wordle')),
  memory: lazy(() => import('@/components/games/Memory')),
};

export function jeuExiste(key: string | undefined): key is string {
  return typeof key === 'string' && key in JEUX;
}
