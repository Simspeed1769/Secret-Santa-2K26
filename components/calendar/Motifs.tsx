'use client';

import Image from 'next/image';
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { useMouvementReduit } from '@/lib/mouvement';
import { onFrame } from '@/lib/raf';
import { useEffect } from 'react';
import { useMotionValue } from 'motion/react';
import { vent } from '@/lib/vent';
import type { DoorPosition } from '@/components/calendar/trail';

/** Les motifs du sentier.
 *
 *  Cadeaux, rennes, cloches, bonshommes de neige, nuages : ce sont **exactement**
 *  ceux de l'édition précédente. Ils n'existaient nulle part en fichiers séparés —
 *  le décor était un seul PNG de 1080 × 10000 — alors ils ont été détourés du fond
 *  par différence avec sa couleur, ligne à ligne (le fond est un dégradé).
 *
 *  Règle de placement : **jamais sur le ruban, jamais sur une porte.** Chaque motif
 *  se pose du côté opposé à la porte la plus proche, entre deux jours. C'est ce qui
 *  fait qu'ils décorent sans jamais gêner le pouce.
 *
 *  Ils flottent très légèrement au vent partagé — la même brise que la neige, la
 *  guirlande et le logo. Sous mouvement réduit, ils sont immobiles mais présents :
 *  un décor n'est pas une animation. */

/** L'ordre compte : deux motifs voisins ne doivent pas se ressembler, sinon le
 *  sentier a l'air de se répéter. On alterne donc figures, cadeaux et nuages.
 *  Chaque nom décrit exactement le visuel du fichier — vérifié sur planche. */
const MOTIFS = [
  'traineau',
  'renne',
  'cadeaux-trois',
  'bonhomme',
  'cadeau-rose',
  'nuage-a',
  'cloches',
  'cadeau-bleu',
  'couronne',
  'ballons',
  'cadeau-jaune',
  'nuage-b',
  'pere-noel-chariot',
  'cadeau-violet',
  'renne-b',
  'cadeaux-bleus',
  'bonhomme-bonnet',
  'nuage-c',
  'calendrier-25',
  'ballon-rose',
  'cadeaux-pile',
  'nuage-d',
  'cadeau-rouge-vert',
  'cadeau-noir',
  'cloches-b',
  'cadeau-rose-b',
  'cadeau-bleu-b',
  'ballons-cadeau',
  'cadeau-ballon',
  'cadeau-bleu-c',
] as const;

interface Place {
  nom: string;
  x: number;
  y: number;
  taille: number;
  /** Décalage de phase du flottement : sans lui, tout le décor respire à l'unisson. */
  phase: number;
  opacite: number;
}

/** Demi-largeur d'une porte, en pixels — miroir de `RAYON_PORTE` dans trail.ts.
 *  Sert uniquement a tenir les motifs a distance. */
const DEMI_PORTE = 44;

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function placer(positions: DoorPosition[], largeur: number): Place[] {
  const random = rng(7121987);
  const places: Place[] = [];
  if (positions.length < 2) return places;

  for (let i = 0; i < positions.length - 1; i += 1) {
    const a = positions[i];
    const b = positions[i + 1];

    // Entre deux portes, à mi-hauteur environ.
    const y = a.y + (b.y - a.y) * (0.34 + random() * 0.42);
    // Le ruban passe autour du milieu des deux abscisses : on se pose de l'autre
    // côté, celui où il reste de la place.
    const milieu = (a.x + b.x) / 2;
    const versLaDroite = milieu < largeur / 2;
    const marge = 14;
    const taille = 42 + random() * 30;

    let x = versLaDroite
      ? Math.min(largeur - marge - taille, milieu + 78 + random() * 46)
      : Math.max(marge, milieu - 78 - random() * 46 - taille);

    // Un motif ne recouvre jamais une porte. Le calcul ci-dessus le pose du bon
    // côté du ruban, mais une porte est large : sur les virages serrés, elle
    // déborde jusque-là. On repousse alors le motif vers le bord.
    const yMotif = y - taille / 2;
    const heurte = (gauche: number) =>
      positions.some(
        (p) =>
          Math.abs(p.y - (yMotif + taille / 2)) <= DEMI_PORTE + taille / 2 &&
          Math.abs(p.x - (gauche + taille / 2)) <= DEMI_PORTE + taille / 2,
      );

    if (heurte(x)) {
      x = versLaDroite ? largeur - marge - taille : marge;
      // Le bord lui-même est occupé — sur un virage serré, la porte touche la
      // marge. Mieux vaut un motif de moins qu'un motif posé sur une cible.
      if (heurte(x)) continue;
    }

    places.push({
      nom: MOTIFS[i % MOTIFS.length],
      x,
      y: yMotif,
      taille,
      phase: random() * Math.PI * 2,
      opacite: 0.72 + random() * 0.24,
    });
  }

  return places;
}

function Motif({ place, reduit }: { place: Place; reduit: boolean }) {
  const y = useMotionValue(0);
  const rotation = useMotionValue(0);

  useEffect(() => {
    if (reduit) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      y.set(Math.sin(temps * 0.55 + place.phase) * 4.5);
      rotation.set(Math.sin(temps * 0.4 + place.phase) * 2.2 + vent.force * 3);
    });
  }, [place.phase, reduit, rotation, y]);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: place.x,
        top: place.y,
        width: place.taille,
        height: place.taille,
        opacity: place.opacite,
        y: reduit ? 0 : y,
        rotate: reduit ? 0 : rotation,
      }}
    >
      <Image
        src={`/images/motifs/${place.nom}.webp`}
        alt=""
        width={Math.round(place.taille)}
        height={Math.round(place.taille)}
        unoptimized
        className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(20,4,10,0.45)]"
      />
    </motion.div>
  );
}

export default function Motifs({
  positions,
  largeur,
}: {
  positions: DoorPosition[];
  largeur: number;
}) {
  const reduit = useMouvementReduit();
  const places = useMemo(() => placer(positions, largeur), [positions, largeur]);

  return (
    <>
      {places.map((p, i) => (
        <Motif key={`${p.nom}-${i}`} place={p} reduit={reduit} />
      ))}
    </>
  );
}
