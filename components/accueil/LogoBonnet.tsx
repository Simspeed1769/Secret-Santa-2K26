'use client';

import Image from 'next/image';
import { motion, useMotionValue } from 'motion/react';
import { useEffect } from 'react';
import { onFrame } from '@/lib/raf';
import { vent } from '@/lib/vent';
import { useMouvementReduit } from '@/lib/mouvement';

/** L'anneau Forsides coiffé du bonnet — la marque de l'édition précédente.
 *
 *  Il ne se contente pas d'être posé : il **subit le même vent** que la neige et
 *  que la guirlande. C'est un détail que personne ne remarquera consciemment, et
 *  c'est exactement pour cela qu'il fonctionne — l'œil enregistre que le logo
 *  appartient à la scène au lieu d'être collé dessus.
 *
 *  L'inclinaison est bornée à ±3,2° : au-delà, le bonnet part en pantomime. */
export default function LogoBonnet({
  taille = 168,
  className = '',
}: {
  taille?: number;
  className?: string;
}) {
  const reduit = useMouvementReduit();
  const rotation = useMotionValue(0);
  const flottement = useMotionValue(0);

  useEffect(() => {
    if (reduit) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      // Respiration propre + réaction au vent partagé.
      const propre = Math.sin(temps * 0.85) * 1.1;
      rotation.set(Math.max(-3.2, Math.min(3.2, propre + vent.force * 4.5)));
      flottement.set(Math.sin(temps * 0.62) * 5);
    });
  }, [reduit, rotation, flottement]);

  return (
    <motion.div
      className={`relative ${className}`}
      style={{
        width: taille,
        height: taille,
        rotate: reduit ? 0 : rotation,
        y: reduit ? 0 : flottement,
        // Le bonnet penche à droite : le pivot est sous l'anneau, pas au centre
        // de l'image, sinon le logo tangue au lieu de se balancer.
        transformOrigin: '46% 82%',
      }}
    >
      {/* Halo diffus : la lumière du foyer prise dans le logo. Couche pré-rendue,
          mise à l'échelle — jamais un box-shadow animé. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          width: taille * 1.9,
          height: taille * 1.9,
          background:
            'radial-gradient(circle, rgba(240,90,80,0.30) 0%, rgba(226,52,42,0.12) 42%, transparent 70%)',
        }}
        animate={reduit ? { opacity: 0.7 } : { opacity: [0.55, 0.8, 0.55], scale: [0.97, 1.05, 0.97] }}
        transition={reduit ? { duration: 0.3 } : { duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
      />

      <Image
        src="/logo-bonnet.png"
        alt="Secret Forsides"
        width={taille}
        height={taille}
        priority
        className="relative h-full w-full object-contain drop-shadow-[0_18px_38px_rgba(0,0,0,0.45)]"
      />
    </motion.div>
  );
}
