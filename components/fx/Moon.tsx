'use client';

/** La lune.
 *
 *  Elle donne l'échelle du ciel, et c'est devant elle que passe le traîneau. Sa
 *  position doit rester alignée sur `LUNE` dans lib/sleigh.ts.
 *
 *  **Elle se lève au sixième jour.** Avant, le ciel est vide : c'est ce qui rend
 *  son arrivée perceptible. Un décor qui contient tout dès le premier soir ne peut
 *  plus rien offrir ensuite — et la progression continue, à un vingt-quatrième par
 *  jour, est trop lente pour se remarquer. Un palier franchi, en revanche, se voit.
 *
 *  Elle monte d'un peu plus bas que sa place finale : quelques pixels suffisent à
 *  dire « elle se lève » plutôt que « elle apparaît ». */

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { LUNE } from '@/lib/sleigh';
import { abonnerLumieres } from '@/lib/lumiere';
import { palierAtteint } from '@/lib/paliers';
import { useMouvementReduit } from '@/lib/mouvement';
import { EASE } from '@/lib/motion';

export default function Moon() {
  const reduit = useMouvementReduit();
  const [lumieres, setLumieres] = useState(0);

  useEffect(() => abonnerLumieres(setLumieres), []);

  const levee = palierAtteint('lune', lumieres);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: `${LUNE.x * 100}%`, top: `${LUNE.y * 100}%`, x: '-50%', y: '-50%' }}
      initial={false}
      animate={{ opacity: levee ? 1 : 0, translateY: levee ? 0 : 46 }}
      transition={
        reduit
          ? { duration: 0.3 }
          : { duration: 2.4, ease: EASE.entree }
      }
    >
      {/* Halo diffus : la lune n'a pas de bord net dans un ciel chargé de neige. */}
      <div className="halo-diffus absolute left-1/2 top-1/2 h-[190px] w-[190px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35" />
      <div
        className="absolute left-1/2 top-1/2 h-[104px] w-[104px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(247,244,239,0.13) 0%, rgba(240,220,168,0.06) 45%, transparent 70%)',
        }}
      />
      {/* Le disque : pâle, légèrement chaud, jamais blanc pur. */}
      <div
        className="relative h-[34px] w-[34px] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 38% 34%, #f6efdd 0%, #e6d9bd 52%, #c9b997 82%, #a2916f 100%)',
          opacity: 0.5,
        }}
      />
    </motion.div>
  );
}
