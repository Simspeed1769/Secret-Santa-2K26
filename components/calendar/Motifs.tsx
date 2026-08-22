'use client';

import Image from 'next/image';
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { useMouvementReduit } from '@/lib/mouvement';
import { onFrame } from '@/lib/raf';
import { useEffect } from 'react';
import { useMotionValue } from 'motion/react';
import { vent } from '@/lib/vent';
import { defilement } from '@/lib/defilement';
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
// Le traineau est reserve au Pere Noel d'accueil : il ne se repete pas sur le sentier.
const MOTIFS = [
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
  /** Facteur de parallaxe au defilement. 0 = colle a la page, 1 = derive fort. */
  profondeur: number;
  /** Ordonnee du centre du motif dans la page, pour mesurer l'ecart au regard. */
  centreY: number;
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
      // Chaque motif a sa profondeur. C'est **l'ecart** entre elles qui fait le
      // relief, pas l'amplitude : trois plans qui derivent a la meme vitesse
      // restent un seul plan.
      profondeur: 0.04 + random() * 0.14,
      centreY: yMotif + taille / 2,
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
      // Flottement propre + derive au defilement. Le motif remonte moins vite que
      // la page : il a l'air d'etre plus loin, alors qu'il est dans le meme plan.
      const flottement = Math.sin(temps * 0.55 + place.phase) * 4.5;
      // Derive **relative au centre de l'ecran**, pas a la position absolue de la
      // page : sinon l'offset croit avec le defilement et finit par envoyer les
      // motifs du haut a des centaines de pixels de leur place.
      const ecart = defilement.y + window.innerHeight / 2 - place.centreY;
      y.set(flottement + ecart * place.profondeur);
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

/** Le Père Noël d'accueil.
 *
 *  L'édition précédente en plaçait un en haut du calendrier, au-dessus de la
 *  première case : c'est lui qui disait « c'est Noël » avant même qu'on lise un
 *  chiffre. Il tient dans l'espace vide qui précède la porte 1, il est deux fois
 *  plus grand que les autres motifs, et il n'a besoin de rien dire.
 *
 *  Il ne se confond pas avec la silhouette du traîneau qui traverse le ciel :
 *  celle-là passe et s'en va, celui-ci attend. */
function PereNoel({ positions, largeur }: { positions: DoorPosition[]; largeur: number }) {
  const reduit = useMouvementReduit();
  const y = useMotionValue(0);
  const rotation = useMotionValue(0);

  useEffect(() => {
    if (reduit) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      y.set(Math.sin(temps * 0.5) * 7);
      rotation.set(Math.sin(temps * 0.34) * 2.6 + vent.force * 4);
    });
  }, [reduit, rotation, y]);

  const premiere = positions[0];
  if (!premiere) return null;

  const taille = 132;
  // Du côté opposé à la première porte, pour ne jamais la masquer.
  const aGauche = premiere.x > largeur / 2;
  const x = aGauche ? Math.max(12, premiere.x - taille - 44) : Math.min(largeur - taille - 12, premiere.x + 44);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: x,
        top: Math.max(16, premiere.y - taille - 34),
        width: taille,
        height: taille,
        y: reduit ? 0 : y,
        rotate: reduit ? 0 : rotation,
      }}
    >
      <Image
        src="/images/motifs/traineau.webp"
        alt=""
        width={taille}
        height={taille}
        unoptimized
        priority
        className="h-full w-full object-contain drop-shadow-[0_10px_22px_rgba(20,4,10,0.5)]"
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
      <PereNoel positions={positions} largeur={largeur} />
      {places.map((p, i) => (
        <Motif key={`${p.nom}-${i}`} place={p} reduit={reduit} />
      ))}
    </>
  );
}
