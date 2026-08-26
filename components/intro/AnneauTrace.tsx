'use client';

import { motion } from 'motion/react';
import { ANNEAU, cheminAnneau } from '@/lib/anneau';
import { EASE } from '@/lib/motion';

/** L'anneau qui se trace.
 *
 *  **Le trait n'est pas un objet dessiné, c'est une fenêtre.** L'anneau Forsides
 *  est là dès la première image, complet, avec sa matière ; ce qui est animé,
 *  c'est le masque qui le laisse voir. Il n'y a donc jamais deux objets à
 *  l'écran, et plus rien à substituer : la version précédente traçait un cercle
 *  au dégradé, puis lui superposait l'image du logo, et le raccord se voyait.
 *
 *  C'est l'unique `pathLength` autorisé du projet (règle 4 de CLAUDE.md) : un
 *  seul tracé, une seule seconde, hors de tout scroll. Il vit maintenant dans un
 *  `<mask>` au lieu d'un trait visible, ce qui ne change rien à son coût.
 *
 *  **Il n'y a pas de bord d'attaque.** Une lumière chaude a longtemps précédé le
 *  trait, avec son halo, et sa position était publiée dans `lib/lueur.ts` pour que
 *  la neige s'y réchauffe. C'était joli en théorie et faux à l'écran : pendant les
 *  deux premiers dixièmes de seconde, l'anneau n'a encore aucune longueur, et l'on
 *  ne voyait qu'un point jaune isolé sur fond noir — un objet sans cause, qui
 *  disparaissait à la fermeture du cercle. Retiré. L'anneau se révèle seul.
 *
 *  **Le jour où le SVG officiel arrive**, renseigner `ANNEAU.trace` suffit : le
 *  masque et l'image disparaissent, on anime le `stroke-dasharray` du tracé réel
 *  avec le dégradé de la marque en `stroke`, et tout le reste — géométrie,
 *  minutage, bord d'attaque — ne bouge pas. C'est une substitution d'actif, pas
 *  une réécriture. */

interface Props {
  /** Début du tracé, en secondes depuis le montage. */
  depart: number;
  /** Durée du tracé, en secondes. */
  duree: number;
  /** Mouvement réduit : l'anneau est là d'emblée, en fondu. Aucun tracé, aucun
   *  bord d'attaque — mais l'objet, lui, ne manque jamais. */
  reduit: boolean;
  className?: string;
}

/** Le chemin du masque, calculé une fois. */
const CHEMIN = cheminAnneau(ANNEAU);

export default function AnneauTrace({ depart, duree, reduit, className }: Props) {

  const progression = reduit
    ? { initial: { pathLength: 1 }, animate: { pathLength: 1 } }
    : { initial: { pathLength: 0 }, animate: { pathLength: 1 } };

  const minutage = {
    duration: reduit ? 0 : duree,
    delay: reduit ? 0 : depart,
    ease: EASE.trace,
  };

  return (
    <motion.svg
      viewBox="0 0 100 100"
      className={className}
      aria-hidden
      initial={{ opacity: reduit ? 0 : 1 }}
      animate={{ opacity: 1 }}
      transition={reduit ? { duration: 0.6, ease: EASE.entree } : { duration: 0 }}
    >
      <defs>
        {ANNEAU.trace && (
          <linearGradient id="anneau-degrade" x1="0" y1="0" x2="1" y2="1">
            {ANNEAU.degrade.map((etape) => (
              <stop key={etape.offset} offset={etape.offset} stopColor={etape.couleur} />
            ))}
          </linearGradient>
        )}

        {!ANNEAU.trace && (
          <mask id="anneau-masque" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            {/* Bout droit et non arrondi : un `round` ajouterait un demi-disque
                de sept unités **devant** le front, soit dix-sept degrés d'arc, et
                l'anneau prendrait de l'avance sur sa propre lumière. */}
            <motion.path
              d={CHEMIN}
              fill="none"
              stroke="#fff"
              strokeWidth={ANNEAU.epaisseurMasque}
              strokeLinecap="butt"
              initial={progression.initial}
              animate={progression.animate}
              transition={minutage}
            />
          </mask>
        )}
      </defs>

      {ANNEAU.trace ? (
        <motion.path
          d={ANNEAU.trace}
          fill="none"
          stroke="url(#anneau-degrade)"
          strokeWidth={ANNEAU.epaisseurTrace}
          strokeLinecap="butt"
          initial={progression.initial}
          animate={progression.animate}
          transition={minutage}
        />
      ) : (
        <image
          href={ANNEAU.image}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="xMidYMid meet"
          mask="url(#anneau-masque)"
        />
      )}

    </motion.svg>
  );
}
