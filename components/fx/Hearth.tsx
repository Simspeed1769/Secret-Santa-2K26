'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useMouvementReduit } from '@/lib/mouvement';
import { abonnerLumieres, intensite } from '@/lib/lumiere';
import { palierAtteint } from '@/lib/paliers';
import { abonnerFinale, type PhaseFinale } from '@/lib/finale';

/** Le foyer — la source de chaleur de toute la scène.
 *
 *  Il n'est pas constant : il **monte avec la guirlande**. Le 1er décembre il
 *  éclaire seul une scène presque noire ; le 24 il accompagne vingt-quatre
 *  ampoules. Cette montée est la moitié de l'effet — l'autre moitié est le voile
 *  nocturne de <Scene>, qui s'efface à la même cadence.
 *
 *  Pendant le finale, il s'embrase : c'est le seul moment où il dépasse son maximum.
 *
 *  Trois couches empilées, et seuls `opacity` et `scale` sont animés. */

export default function Hearth() {
  const reduced = useMouvementReduit();
  const [lumieres, setLumieres] = useState(0);
  const [phase, setPhase] = useState<PhaseFinale>('repos');

  useEffect(() => abonnerLumieres(setLumieres), []);
  useEffect(() => abonnerFinale((p) => setPhase(p)), []);

  // De 0.42 à 1 selon la progression : le foyer ne part jamais de rien — au premier
  // soir, il est la seule source — mais il a de la marge pour monter.
  //
  // Au dix-huitième jour il redouble : c'est le palier du chalet, et le décor doit
  // franchir une marche visible au lieu de progresser d'un vingt-quatrième. Le
  // plafond monte donc à 1,35, ce que le composant sait absorber.
  const force = (0.42 + intensite(lumieres) * 0.58) * (palierAtteint('chalet', lumieres) ? 1.35 : 1);
  const embrase = phase === 'posee' || phase === 'message';
  const echelle = embrase ? 1.5 : 1;

  const respiration = reduced
    ? { opacity: force }
    : { scale: [1, 1.05, 1], opacity: [force * 0.82, force, force * 0.82] };

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[58vh] overflow-hidden"
      animate={{ scale: echelle, opacity: embrase ? 1 : 1 }}
      transition={{ duration: embrase ? 2.4 : 1.2, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: '50% 100%' }}
    >
      {/* Nappe diffuse : elle porte la couleur bien au-delà du foyer lui-même. */}
      <motion.div
        className="absolute bottom-[-34vh] left-1/2 h-[62vh] w-[190vw] max-w-none -translate-x-1/2 rounded-[50%]"
        style={{
          background:
            'radial-gradient(closest-side, rgba(240,160,60,0.12) 0%, rgba(194,87,31,0.065) 42%, transparent 74%)',
        }}
        animate={{ opacity: force }}
        transition={{ duration: 1.2 }}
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
        animate={
          reduced
            ? { opacity: force }
            : { scale: [1.04, 1, 1.04], opacity: [force * 0.7, force * 0.95, force * 0.7] }
        }
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      />
    </motion.div>
  );
}
