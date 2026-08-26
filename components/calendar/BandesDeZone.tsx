'use client';

import { useEffect, useMemo } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { defilement } from '@/lib/defilement';
import { useMouvementReduit } from '@/lib/mouvement';
import { FONDS, rapport } from '@/lib/decor-mesures';
import { bornesZones } from '@/lib/zones';
import type { DoorPosition } from '@/components/calendar/trail';

/** Les couches C1 et C2 — les fonds peints de chaque zone.
 *
 *  **Un décor de fond n'est pas une collection d'objets.** L'horizon était fait
 *  de quatre sprites répétés — deux montagnes, deux lignes d'arbres — les mêmes
 *  du 1er au 24. On voyait donc quatre fois le même motif sur tout le parcours, et
 *  rien ne disait qu'on avait changé d'endroit.
 *
 *  Chaque zone porte désormais **ses deux bandes peintes** : une lointaine et une
 *  proche. On ne les voit pas toutes en même temps — on les traverse. En montant,
 *  on quitte le mur de forêt de la lisière, on longe les collines ouvertes de la
 *  clairière, on passe les pentes rocheuses de la montée, et l'on débouche sur les
 *  crêtes nues des hauteurs.
 *
 *  ---
 *
 *  **Où se pose une bande.** Au **haut** de sa zone, jamais au milieu : le chemin
 *  monte, on regarde donc vers le haut, et le fond d'une zone est ce qu'on a
 *  devant soi en y entrant. Une bande posée au milieu de sa zone se retrouverait
 *  derrière le marcheur.
 *
 *  **Pourquoi deux.** C'est l'écart de leurs vitesses qui creuse la scène — un
 *  cinquième du défilement pour la lointaine, la moitié pour la proche. Une seule
 *  bande, si belle soit-elle, reste un décor plat.
 *
 *  **Pourquoi elles se répètent.** Une bande fait dix-sept cents pixels de large
 *  pour une colonne qui en fait quatre cent quatre-vingts ; sur un écran de
 *  bureau, une seule copie ne couvrirait pas la fenêtre. Elles sont donc
 *  raccordables bord à bord, et l'on en pose autant que nécessaire — plus une de
 *  chaque côté, hors champ, pour que la dérive de parallaxe ne découvre jamais un
 *  bout.
 *
 *  **Le bas se fond, toujours.** Une bande dont le bord bas est net pose une
 *  arête en travers de la neige. Quarante pixels de fondu, et la ligne disparaît. */

interface Reglage {
  /** Hauteur d'affichage, en fraction de la largeur de référence. */
  hauteur: number;
  /** Distance sous le haut de la zone où se pose la base de la bande. */
  descente: number;
  /** Part du défilement reprise par la bande. */
  parallaxe: number;
  /** Dérive maximale, en pixels. */
  amplitude: number;
  /** Opacité du voile de nuit posé dessus. */
  teinte: number;
  /** Flou, en pixels. Statique. */
  flou: number;
}

/** Les deux couches, telles que le brief les fixe. C'est leur **écart** qui fait
 *  la profondeur : deux plans à la même vitesse restent un seul plan.
 *
 *  **La lointaine se pose plus haut que le sommet de la proche.** Au premier
 *  essai, les deux bases étaient toutes deux sous le haut de la zone : la bande
 *  proche, deux fois plus haute, recouvrait donc entièrement la lointaine, qu'on
 *  ne voyait jamais. Deux plans dont l'un est invisible ne font pas de
 *  profondeur, ils font un plan et du travail perdu.
 *
 *  Elles se chevauchent maintenant d'une vingtaine de pixels seulement — assez
 *  pour que la crête proche occulte le pied de la lointaine, ce qui est la
 *  perspective juste, et pas plus. */
const C1: Reglage = { hauteur: 0.13, descente: -14, parallaxe: 0.2, amplitude: 40, teinte: 0.5, flou: 2 };
const C2: Reglage = { hauteur: 0.27, descente: 96, parallaxe: 0.5, amplitude: 90, teinte: 0.25, flou: 0 };

/** Largeur de référence : la colonne du design. Une bande ne grandit pas parce
 *  qu'on élargit la fenêtre — on en voit simplement plus. */
const REFERENCE = 480;

/** Hauteur du fondu vers la neige, en pixels. */
const FONDU = 40;

function Bande({
  nom,
  reglage,
  base,
  largeurEcran,
  reduit,
}: {
  nom: string;
  reglage: Reglage;
  /** Ordonnée du bas de la bande, en pixels de page. */
  base: number;
  largeurEcran: number;
  reduit: boolean;
}) {
  const derive = useMotionValue(0);

  const hauteurPx = reglage.hauteur * REFERENCE;
  const largeurCopie = hauteurPx * rapport(FONDS, nom);
  // Une copie de plus de chaque côté : la dérive déplace la bande de quelques
  // pixels, et sans ce débord elle découvrirait le vide au bord de l'écran.
  const copies = Math.ceil(largeurEcran / largeurCopie) + 2;
  const largeurTotale = copies * largeurCopie;

  useEffect(() => {
    if (reduit) return;
    return onFrame(() => {
      // Relative au centre de l'écran, jamais à la position absolue de la page :
      // sinon l'écart croît avec le défilement et la bande finit très loin.
      //
      // Et **bornée**, par une tangente hyperbolique. Sans borne, la moitié du
      // défilement se traduisait par des centaines de pixels de dérive : une
      // bande pouvait quitter sa zone et réapparaître au milieu de la suivante,
      // ce qui est le contraire exact de ce qu'elle raconte. La borne sature en
      // douceur au lieu de buter — une bande qui se fige à sa limite est une
      // bande qu'on a vue se figer.
      const ecart = defilement.y + window.innerHeight / 2 - base;
      const a = reglage.amplitude;
      derive.set(a * Math.tanh((ecart * reglage.parallaxe) / a));
    });
  }, [base, derive, reduit, reglage.amplitude, reglage.parallaxe]);

  const fondu = `linear-gradient(to bottom, #000 calc(100% - ${FONDU}px), transparent 100%)`;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-1/2"
      style={{
        top: base - hauteurPx,
        width: largeurTotale,
        height: hauteurPx,
        marginLeft: -largeurTotale / 2,
        maskImage: fondu,
        WebkitMaskImage: fondu,
        filter: reglage.flou ? `blur(${reglage.flou}px)` : undefined,
        y: reduit ? 0 : derive,
      }}
    >
      {/* **Une copie sur deux est retournée.**
          Le raccord bord à bord était demandé aux planches et il est tenu par la
          lisière et la clairière, dont les motifs sont sans direction. Il ne peut
          pas l'être par la montée ni par les hauteurs : on leur a demandé une
          pente *montant vers la droite*, ce qui interdit par construction que le
          bord droit continue le bord gauche. Deux consignes contradictoires dans
          le même prompt, et c'est la mienne.

          Le miroir les réconcilie sans rien régénérer : une copie finit haut à
          droite, la suivante commence haut à gauche, et le raccord tombe juste.
          L'alternance produit une succession de vallées et de crêtes, ce qui est
          exactement ce que fait une chaîne de montagnes. */}
      {Array.from({ length: copies }, (_, i) => (
        <span
          key={i}
          className="absolute top-0 h-full"
          style={{
            left: i * largeurCopie,
            width: largeurCopie,
            transform: i % 2 === 1 ? 'scaleX(-1)' : undefined,
          }}
        >
          <span
            className="absolute inset-0"
            style={{
              backgroundImage: `url(/images/fonds/${nom}.webp)`,
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
            }}
          />
          {/* Le voile de nuit, **découpé sur la silhouette**.
              Posé en aplat sur le conteneur, il couvrait le ciel au-dessus des
              crêtes et posait un bandeau sombre à arête franche en travers de la
              page. Il vit donc dans la copie, avec elle, et se retourne avec
              elle — un masque global ne saurait pas quelles copies sont en
              miroir. Les copies étant jointives et non chevauchantes, rien ne
              s'additionne. */}
          <span
            className="absolute inset-0"
            style={{
              background: 'var(--color-nuit)',
              opacity: reglage.teinte,
              maskImage: `url(/images/fonds/${nom}.webp)`,
              WebkitMaskImage: `url(/images/fonds/${nom}.webp)`,
              maskSize: '100% 100%',
              WebkitMaskSize: '100% 100%',
              maskRepeat: 'no-repeat',
              WebkitMaskRepeat: 'no-repeat',
            }}
          />
        </span>
      ))}
    </motion.div>
  );
}

export default function BandesDeZone({
  positions,
  yHorizon,
  hauteur,
  largeurEcran,
}: {
  positions: DoorPosition[];
  yHorizon: number;
  hauteur: number;
  largeurEcran: number;
}) {
  const reduit = useMouvementReduit();

  const bandes = useMemo(() => {
    const ordonnee = (jour: number) => positions.find((p) => p.day === jour)?.y;
    return bornesZones(ordonnee, yHorizon, hauteur).flatMap((z) => [
      { nom: `${z.cle}-loin`, reglage: C1, base: z.haut + C1.descente, cle: `${z.cle}-loin` },
      { nom: `${z.cle}-pres`, reglage: C2, base: z.haut + C2.descente, cle: `${z.cle}-pres` },
    ]);
  }, [positions, yHorizon, hauteur]);

  if (largeurEcran <= 0) return null;

  return (
    // **Plein écran, pas plein conteneur.** En `inset-0`, ce bloc prenait la
    // largeur de la colonne — quatre cent quatre-vingts pixels — et rognait les
    // bandes à ses bords : sur un écran large on lisait un pavé de montagnes à
    // arêtes verticales franches au milieu de la neige. Un paysage n'a pas de
    // bords latéraux ; seuls le ruban, les portes et les motifs restent dans la
    // colonne.
    <div
      className="pointer-events-none absolute top-0 left-1/2 h-full overflow-hidden"
      style={{ width: largeurEcran, marginLeft: -largeurEcran / 2 }}
    >
      {bandes.map((b) => (
        <Bande
          key={b.cle}
          nom={b.nom}
          reglage={b.reglage}
          base={b.base}
          largeurEcran={largeurEcran}
          reduit={reduit}
        />
      ))}
    </div>
  );
}
