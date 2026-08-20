'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import Aurore from '@/components/fx/Aurore';
import Filantes from '@/components/fx/Filantes';
import Hearth from '@/components/fx/Hearth';
import Moon from '@/components/fx/Moon';
import Sleigh from '@/components/fx/Sleigh';
import Snowfield from '@/components/fx/Snowfield';
import { abonnerLumieres, intensite } from '@/lib/lumiere';
import { abonnerFinale, type PhaseFinale } from '@/lib/finale';

/** La scène : un seul décor plein écran, monté une fois pour toute l'application.
 *
 *  Ordre de peinture, du fond vers l'avant : aurore, lune, étoiles filantes, traîneau,
 *  foyer, neige, nuit, vignette, grain. L'aurore est tout au fond — elle est le ciel,
 *  pas un objet dans le ciel — et le traîneau passe devant la lune, derrière les flocons.
 *
 *  Le **voile de nuit** est la moitié de l'arc long : opaque au premier jour, il
 *  s'efface au fil des ampoules allumées. Sans lui, la guirlande qui s'allume ne se
 *  verrait pas — on ne remarque une lumière que par contraste avec le noir. */

export default function Scene() {
  const [lumieres, setLumieres] = useState(0);
  const [phase, setPhase] = useState<PhaseFinale>('repos');

  useEffect(() => abonnerLumieres(setLumieres), []);
  useEffect(() => abonnerFinale((p) => setPhase(p)), []);

  // Trois quarts d'obscurité supplémentaire au premier soir, plus rien à la fin.
  // C'est ce chiffre qui décide de tout l'arc : trop bas, la montée ne se sent pas ;
  // trop haut, le premier décembre devient illisible.
  const nuit = phase === 'repos' ? 0.75 * (1 - intensite(lumieres)) : 0;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <Aurore />
      <Moon />
      <Filantes />
      <Sleigh />
      <Hearth />
      <Snowfield intensity={1.15} />

      {/* Le voile de nuit. Il se retire par le bas : le foyer est le premier
          endroit qui se dégage, la cime du ciel le dernier. */}
      <motion.div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(3,5,11,0.95) 0%, rgba(3,5,11,0.86) 55%, rgba(3,5,11,0.55) 100%)',
        }}
        animate={{ opacity: nuit }}
        transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
      />

      <div className="vignette absolute inset-0" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
