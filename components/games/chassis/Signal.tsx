'use client';

import { type CSSProperties, type ReactNode, useEffect } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { EASE } from '@/lib/motion';
import { VISUELS, type Evenement } from '@/lib/games/grammaire';

/** Le signal posé sur un élément : juste, faux, série, série brisée.
 *
 *  Ce composant ne décide de rien — il **joue** ce que la grammaire a décidé, sur
 *  l'élément que le jeu lui confie. C'est la moitié visible de `retour()` : le jeu
 *  appelle `retour(ev, serie)` pour le son et la vibration, et monte le même
 *  événement ici pour l'image.
 *
 *  Deux couches par-dessus l'enfant, et deux seulement :
 *  — la teinte, un aplat qui monte et redescend (doré pour la réussite, givré pour
 *    l'échec — jamais de rouge d'erreur, notre rouge est un rouge de fête) ;
 *  — le halo, réservé à ce qui mérite d'éclairer autour de soi.
 *
 *  Le déclencheur est un compteur, pas un booléen : deux bonnes réponses de suite
 *  portent le même événement, et un booléen ne rejouerait pas la seconde.
 */

export interface SignalProps {
  /** L'événement à jouer, ou null au repos. */
  evenement: Evenement | null;
  /** Numéro du coup. Chaque incrément rejoue le signal, même identique au précédent. */
  coup: number;
  reducedMotion: boolean;
  /** Rayon des couches posées par-dessus, pour qu'elles épousent l'élément. */
  rayon?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export default function Signal({
  evenement,
  coup,
  reducedMotion,
  rayon = 18,
  className,
  style,
  children,
}: SignalProps) {
  const corps = useAnimationControls();
  const teinte = useAnimationControls();
  const halo = useAnimationControls();

  useEffect(() => {
    if (!evenement || coup === 0) return;
    const v = VISUELS[evenement];

    if (reducedMotion) {
      // Le mouvement s'en va, le signal reste : c'est la teinte qui porte tout.
      void teinte.start({ opacity: [0, 0.22, 0], transition: { duration: 0.32 } });
      return;
    }

    void corps.start({
      x: v.secousse,
      y: v.poussee,
      scale: v.echelle,
      transition: { duration: v.duree, ease: EASE.standard },
    });
    void teinte.start({
      opacity: [0, 0.2, 0],
      transition: { duration: v.duree * 0.9, ease: EASE.standard },
    });
    if (v.halo) {
      void halo.start({
        opacity: [0, 0.85, 0],
        scale: [0.7, 1.25, 1.45],
        transition: { duration: v.duree * 1.2, ease: EASE.standard },
      });
    }
  }, [coup, evenement, reducedMotion, corps, teinte, halo]);

  const v = evenement ? VISUELS[evenement] : null;

  return (
    <motion.div animate={corps} className={`relative ${className ?? ''}`} style={style}>
      {children}

      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ borderRadius: rayon, backgroundColor: v?.teinte ?? 'transparent' }}
        initial={{ opacity: 0 }}
        animate={teinte}
      />

      {!reducedMotion && (
        <motion.span
          aria-hidden
          className="halo-or pointer-events-none absolute -inset-6 rounded-full"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={halo}
        />
      )}
    </motion.div>
  );
}
