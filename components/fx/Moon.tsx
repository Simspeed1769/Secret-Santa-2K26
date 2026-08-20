'use client';

/** La lune — discrète, mais c'est elle qui donne l'échelle du ciel, et c'est devant
 *  elle que passe le traîneau. Purement statique : aucun coût d'animation.
 *  Sa position doit rester alignée sur `LUNE` dans lib/sleigh.ts. */

import { LUNE } from '@/lib/sleigh';

export default function Moon() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: `${LUNE.x * 100}%`, top: `${LUNE.y * 100}%`, transform: 'translate(-50%, -50%)' }}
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
    </div>
  );
}
