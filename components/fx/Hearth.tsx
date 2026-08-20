'use client';

import { motion, useReducedMotion } from 'motion/react';

/** Le foyer — la source de chaleur de toute la scène.
 *
 *  Sans lui, l'or sur nuit bleu-noir donne du luxe froid. Avec lui, le bas de l'écran
 *  respire, la neige s'éclaire par en dessous et le bas des portes rougeoie.
 *
 *  Trois couches empilées : une braise serrée, un halo ambre large, une nappe très
 *  diffuse. Seuls `opacity` et `scale` sont animés — le dégradé, lui, est figé. */

export default function Hearth() {
  const reduced = useReducedMotion();

  const respiration = reduced
    ? {}
    : {
        scale: [1, 1.05, 1],
        opacity: [0.82, 1, 0.82],
      };

  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[58vh] overflow-hidden">
      {/* Nappe diffuse : elle porte la couleur bien au-delà du foyer lui-même. */}
      <div
        className="absolute bottom-[-34vh] left-1/2 h-[62vh] w-[190vw] max-w-none -translate-x-1/2 rounded-[50%]"
        style={{
          background:
            'radial-gradient(closest-side, rgba(240,160,60,0.12) 0%, rgba(194,87,31,0.065) 42%, transparent 74%)',
        }}
      />

      {/* Halo ambre — la respiration lente. */}
      <motion.div
        className="absolute bottom-[-26vh] left-1/2 h-[46vh] w-[130vw] max-w-none -translate-x-1/2 rounded-[50%]"
        style={{
          background:
            'radial-gradient(closest-side, rgba(240,160,60,0.22) 0%, rgba(194,87,31,0.11) 46%, transparent 76%)',
        }}
        animate={respiration}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Cœur de braise : plus serré, plus lent, légèrement décalé pour éviter
          la symétrie parfaite qui trahit le dégradé. */}
      <motion.div
        className="absolute bottom-[-18vh] left-[46%] h-[28vh] w-[76vw] max-w-none -translate-x-1/2 rounded-[50%]"
        style={{
          background:
            'radial-gradient(closest-side, rgba(255,196,120,0.19) 0%, rgba(226,52,42,0.10) 40%, transparent 72%)',
        }}
        animate={reduced ? {} : { scale: [1.04, 1, 1.04], opacity: [0.7, 0.95, 0.7] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}
