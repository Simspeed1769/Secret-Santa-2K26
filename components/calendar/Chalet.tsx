'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { vent } from '@/lib/vent';
import { abonnerLumieres, intensite } from '@/lib/lumiere';
import { useMouvementReduit } from '@/lib/mouvement';
import { EASE } from '@/lib/motion';

/** Le chalet — le terminus du sentier.
 *
 *  Le calendrier n'avait pas de but : vingt-quatre portes, puis le bas de la
 *  page. Ce n'est pas une destination. Le chemin **monte** desormais vers cette
 *  maison, posee tout en haut du parcours : des le premier soir on leve les yeux
 *  et on voit ou l'on va, avec une seule fenetre allumee dans le noir.
 *
 *  **Sa porte est la case 24.** Pas une dalle posee a cote : le chiffre et
 *  l'anneau d'or se posent sur le bois de la maison, et l'ouvrir, c'est entrer.
 *
 *  Ses six ouvertures s'allument avec les portes terminées, une toutes les quatre.
 *  L'ordre raconte quelque chose : le rez-de-chaussée d'abord, puis la porte —
 *  quelqu'un est rentré — puis l'étage, et la lucarne en dernier. C'est le seul
 *  endroit de l'application où la progression se compte en objets plutôt qu'en
 *  pourcentage.
 *
 *  Le dessin est une image et non plus un tracé SVG. La version géométrique
 *  tenait mal à côté des motifs du sentier, qui sont des rendus volumétriques :
 *  une maison faite de triangles au milieu de rennes en trois dimensions se voit
 *  immédiatement. Les lumières, elles, restent des couches posées par-dessus. */

/** Les ouvertures, en pourcentage de l'image. Relevées sur une grille de repérage
 *  (`docs/captures/chalet-grille.png`), pas estimées. */
const OUVERTURES = [
  { x: 23.5, y: 71, w: 10.5, h: 10, nom: 'rez gauche' },
  { x: 62, y: 71, w: 11, h: 10, nom: 'rez droit' },
  { x: 43.5, y: 69, w: 9.5, h: 20, nom: 'la porte' },
  { x: 31, y: 40, w: 10, h: 9, nom: 'étage gauche' },
  { x: 59.5, y: 40, w: 10.5, h: 9, nom: 'étage droit' },
  { x: 45, y: 12, w: 8, h: 7, nom: 'la lucarne' },
] as const;

/** Une ouverture toutes les quatre portes terminées.
 *
 *  **La première est allumée dès le premier soir**, faiblement. Une maison
 *  entièrement noire au bout du chemin n'est pas une destination, c'est une
 *  ruine : il faut que quelqu'un soit déjà là pour qu'on ait envie d'y monter. */
function ouverturesAllumees(n: number): number {
  return Math.min(OUVERTURES.length, Math.max(1, Math.floor(n / 4)));
}

/** La fumée ne part qu'à la moitié du chemin.
 *
 *  Une cheminée qui fume le 1er décembre dirait « c'est déjà plein » ; à douze
 *  portes, elle dit « on vous attend », ce qui n'est pas la même invitation. */
const FUMEE_A_PARTIR_DE = 12;

export default function Chalet({ x, y, taille }: { x: number; y: number; taille: number }) {
  const reduit = useMouvementReduit();
  const [lumieres, setLumieres] = useState(0);
  const derive = useMotionValue(0);

  useEffect(() => abonnerLumieres(setLumieres), []);

  // La maison ne bouge pas, mais son halo respire au vent partagé — celui de la
  // neige, de la guirlande et des motifs. Sans cela, elle serait le seul objet
  // parfaitement immobile de la scène, et cela se remarquerait.
  useEffect(() => {
    if (reduit) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      derive.set(Math.sin(temps * 0.5) * 2.2 + vent.force * 3.5);
    });
  }, [derive, reduit]);

  const allumees = ouverturesAllumees(lumieres);
  // Une veilleuse, pas une maison habitee : la premiere fenetre brule bas tant
  // qu'aucune porte n'est ouverte.
  const veilleuse = lumieres < 4;
  const habite = lumieres >= 4;
  const fumee = lumieres >= FUMEE_A_PARTIR_DE;
  const clarte = intensite(lumieres);

  return (
    <div
      // Au bout de la piste, **décalé vers la droite** : une destination posée
      // pile dans l'axe ressemble à une fin de page centrée. Décentrée, elle a
      // l'air d'un endroit où l'on arrive.
      className="pointer-events-none absolute z-10 -translate-x-1/2"
      style={{ top: y, left: x, width: taille }}
      aria-hidden
    >
      <div className="relative">
        {/* Le halo de la maison habitée : il déborde sur la neige alentour, et
            c'est ce débordement qui fait croire à une vraie source. Couche
            pré-rendue mise à l'échelle, jamais un box-shadow. */}
        <motion.div
          className="pointer-events-none absolute left-1/2 top-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: taille * 1.7,
            height: taille * 1.2,
            background:
              'radial-gradient(circle, rgba(245,196,106,0.55) 0%, rgba(194,87,31,0.22) 42%, transparent 72%)',
            mixBlendMode: 'screen',
            x: reduit ? 0 : derive,
          }}
          initial={false}
          animate={
            habite && !reduit
              ? { opacity: [0.2 + allumees * 0.09, 0.32 + allumees * 0.1, 0.2 + allumees * 0.09] }
              : { opacity: habite ? 0.3 + allumees * 0.09 : 0 }
          }
          transition={
            habite && !reduit
              ? { duration: 7, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 1.6, ease: EASE.entree }
          }
        />

        <Image
          src="/chalet.webp"
          alt=""
          width={760}
          height={688}
          unoptimized
          className="relative h-auto w-full"
        />

        {/* La nuit sur la maison. Elle recule à mesure que les ouvertures
            s'allument, sans jamais disparaître tout à fait : c'est un chalet de
            nuit, pas une maison en plein jour. */}
        <motion.div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(10,6,18,0.92) 0%, rgba(8,4,12,0.86) 100%)',
            mixBlendMode: 'multiply',
            // Découpé à la silhouette de la maison par son propre alpha. Sans ce
            // masque, le voile assombrit tout son rectangle et pose un carré noir
            // au milieu du sentier — l'image est transparente, pas le calque.
            maskImage: 'url(/chalet.webp)',
            maskSize: '100% 100%',
            maskRepeat: 'no-repeat',
            WebkitMaskImage: 'url(/chalet.webp)',
            WebkitMaskSize: '100% 100%',
            WebkitMaskRepeat: 'no-repeat',
          }}
          initial={false}
          animate={{ opacity: 0.82 - clarte * 0.6 }}
          transition={{ duration: 1.8, ease: EASE.entree }}
        />

        {/* Les ouvertures. Chacune s'allume définitivement, dans l'ordre. */}
        {OUVERTURES.map((o, i) => {
          const active = i < allumees;
          return (
            <motion.span
              key={o.nom}
              className="pointer-events-none absolute rounded-[3px]"
              style={{
                left: `${o.x}%`,
                top: `${o.y}%`,
                width: `${o.w}%`,
                height: `${o.h}%`,
                background:
                  'radial-gradient(ellipse at 50% 45%, rgba(255,226,150,0.95) 0%, rgba(245,196,106,0.7) 55%, rgba(240,160,60,0.28) 100%)',
                mixBlendMode: 'screen',
                filter: 'blur(1.5px)',
              }}
              initial={false}
              animate={
                active
                  ? reduit
                    ? { opacity: veilleuse ? 0.42 : 0.85 }
                    : veilleuse
                      ? { opacity: [0.26, 0.46, 0.26] }
                      : { opacity: [0.7, 0.92, 0.7] }
                  : { opacity: 0 }
              }
              transition={
                active && !reduit
                  ? { duration: 3.6 + i * 0.8, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 1.5, ease: EASE.entree }
              }
            />
          );
        })}

        {/* La fumée : elle ne part qu'une fois la maison habitée. Une cheminée qui
            fume sur une maison noire serait un contresens. */}
        {fumee && !reduit && (
          <div className="pointer-events-none absolute left-[76%] top-[2%] h-[30%] w-[16%]">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="absolute left-1/2 bottom-0 block rounded-full bg-neige/25"
                style={{ width: '46%', aspectRatio: '1' }}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.42, 0], y: [0, -70], x: [0, 12 + i * 5], scale: [0.5, 2.4] }}
                transition={{ duration: 6, delay: i * 2, repeat: Infinity, ease: 'easeOut' }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
