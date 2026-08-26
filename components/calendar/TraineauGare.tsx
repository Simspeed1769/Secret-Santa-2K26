'use client';

import Image from 'next/image';
import { Ombre } from '@/components/calendar/Pose';
import { DECOR, rapport } from '@/lib/decor-mesures';

/** Le traîneau garé, dans la neige à côté du chalet.
 *
 *  **Il est là dès le premier soir.** Le traîneau volant passe dans le ciel et se
 *  rate : on lève les yeux une seconde trop tard. Celui-ci ne se rate pas — il ne
 *  bouge pas. C'est une présence gagnée plutôt qu'une chance à saisir, et elle dit
 *  la même chose que le chalet : c'est là qu'on va.
 *
 *  ---
 *
 *  **Il était dessiné au canvas, il est maintenant peint.** Le tracé à la main
 *  (`components/fx/silhouette.ts`) reste ce qui vole dans le ciel : à trente
 *  pixels, de nuit et en mouvement, une forme suffit. Mais posé près du chalet on
 *  a tout le temps de le regarder, et un trait de code ne tient pas cet examen —
 *  le Père Noël y était une tache illisible. La planche 7 le remplace ici, et
 *  seulement ici.
 *
 *  Les silhouettes peintes ne sont pas noires : bordeaux très sombre, avec un
 *  liseré d'or sur le contour supérieur. C'est ce liseré qui fait la différence
 *  entre un objet et un trou dans l'image — et il permet à la silhouette de se
 *  lire aussi bien sur le ciel bordeaux que sur la neige pâle, ce qu'un aplat noir
 *  ne fait pas.
 *
 *  **Les rennes sont dételés et côte à côte**, tous deux tournés vers le
 *  traîneau : l'un debout, l'autre tête baissée dans la neige. Deux attitudes
 *  différentes du même animal — c'est ce qui distingue un attelage au repos d'un
 *  attelage figé. */

/** Ce que porte la scène, de gauche à droite, avec sa hauteur relative à celle du
 *  traîneau. Les rennes sont **plus petits que lui** : ils sont derrière. */
const PIECES = [
  { nom: 'traineau-gare', hauteur: 1, decalage: 0 },
  { nom: 'renne-debout', hauteur: 0.88, decalage: 0.04 },
  { nom: 'renne-repos', hauteur: 0.62, decalage: 0.1 },
] as const;

/** Recouvrement entre deux pièces, en fraction de la largeur de la précédente.
 *  Un cinquième : assez pour qu'elles forment un groupe, pas assez pour qu'une
 *  tête disparaisse derrière une croupe. */
const RECOUVREMENT = 0.2;

export default function TraineauGare({
  x,
  y,
  taille,
}: {
  /** Bord gauche de la scène, en pixels du conteneur du sentier. */
  x: number;
  /** Ordonnée du sol sur lequel la scène est posée. */
  y: number;
  /** Hauteur d'affichage du traîneau, en pixels. Le reste s'en déduit. */
  taille: number;
}) {
  let curseur = 0;
  const pieces = PIECES.map((p) => {
    const h = taille * p.hauteur;
    const l = h * rapport(DECOR, p.nom);
    const gauche = curseur;
    curseur += l * (1 - RECOUVREMENT);
    return { ...p, h, l, gauche };
  });
  const largeur = curseur + pieces[pieces.length - 1].l * RECOUVREMENT;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: x, top: y - taille, width: largeur, height: taille }}
    >
      {pieces.map((p) => {
        const [iw, ih] = DECOR[p.nom] ?? [100, 100];
        return (
          <div
            key={p.nom}
            className="absolute"
            style={{
              left: p.gauche,
              // Posées sur la même ligne de sol, à un rien près : trois pieds
              // exactement alignés se lisent comme une étagère.
              top: taille - p.h + p.decalage * taille,
              width: p.l,
              height: p.h,
            }}
          >
            <Ombre largeur={p.l} couche="L2" />
            <Image
              src={`/images/decor/${p.nom}.webp`}
              alt=""
              width={iw}
              height={ih}
              unoptimized
              className="h-full w-full object-contain"
            />
          </div>
        );
      })}
    </div>
  );
}
