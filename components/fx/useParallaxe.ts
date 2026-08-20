'use client';

import { useEffect } from 'react';
import { useMotionValue, type MotionValue } from 'motion/react';
import { inclinaison } from '@/lib/inclinaison';
import { useMouvementReduit } from '@/lib/mouvement';
import { onFrame } from '@/lib/raf';

/** Accroche une couche à l'inclinaison du téléphone.
 *
 *  Chaque plan reçoit sa propre amplitude : c'est l'écart entre les amplitudes qui
 *  fait la profondeur, pas l'amplitude elle-même. Quelques pixels suffisent — au-delà,
 *  l'effet cesse d'être une sensation et devient un mouvement, ce qui donne le mal de mer.
 *
 *  La valeur brute est déjà lissée par la boucle partagée (lib/raf.ts) : ici on ne fait
 *  que la mettre à l'échelle. */
export function useParallaxe(
  amplitudeX: number,
  amplitudeY: number = amplitudeX * 0.5,
): { x: MotionValue<number>; y: MotionValue<number> } {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const reduit = useMouvementReduit();

  useEffect(() => {
    if (reduit) {
      x.set(0);
      y.set(0);
      return;
    }
    return onFrame(() => {
      x.set(inclinaison.x * amplitudeX);
      y.set(inclinaison.y * amplitudeY);
    });
  }, [amplitudeX, amplitudeY, reduit, x, y]);

  return { x, y };
}
