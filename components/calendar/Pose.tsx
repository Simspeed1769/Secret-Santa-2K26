'use client';

import { COUCHES, type Couche } from '@/lib/couches';

/** Comment un objet du décor est **posé** dans la scène.
 *
 *  Trois faits, et aucun n'est décoratif : sa distance (le voile), son contact
 *  avec le sol (l'ombre), son enfoncement dans la neige (le masque du bas).
 *
 *  ---
 *
 *  **Le voile, pas le filtre.** L'ancienne version éloignait un objet en baissant
 *  son opacité. C'est faux, et visiblement faux : baisser l'opacité laisse
 *  transparaître le fond, or le fond est bordeaux. Une montagne bleu nuit à
 *  24 % d'opacité n'est pas une montagne lointaine, c'est une montagne **mauve** —
 *  et la neige d'un sapin de fond n'était plus blanche mais rose.
 *
 *  On superpose donc un aplat couleur nuit, **découpé sur l'alpha du dessin**, à
 *  l'opacité de la couche. Le dessin garde ses valeurs, il s'enfonce dans la nuit
 *  au lieu de se dissoudre dans le fond. Le test est simple et il est dans le
 *  brief : si le blanc de la neige n'est plus blanc, la teinte est trop forte.
 *
 *  La découpe est un `mask-image` sur le fichier lui-même. Elle tombe pile parce
 *  que la boîte de l'objet est calculée à partir du rapport du dessin
 *  (`lib/couches.ts`) : `contain` et `fill` y donnent le même rectangle. Une boîte
 *  carrée aurait décalé le masque de tout ce que `contain` laisse de vide.
 *
 *  **L'ombre.** Une ellipse en dégradé radial, pas un `filter: blur()` : le flou
 *  est déjà dans le dégradé, pour rien, et l'on évite une couche filtrée par objet.
 *  Elle est centrée sur la base du sprite — pas dessous — parce que c'est le point
 *  de contact qu'elle décrit, et non une flaque posée plus bas.
 *
 *  L'horizon n'en reçoit pas : il n'a pas de sol, il **est** le sol. */

/** L'aplat de nuit, découpé sur le dessin. Rien si la couche ne teinte pas. */
export function Voile({
  nom,
  dossier,
  couche,
  miroir,
  couleur = 'var(--color-nuit)',
  opacite,
}: {
  nom: string;
  dossier: 'decor' | 'fonds';
  couche: Couche;
  miroir?: boolean;
  /** La couleur du voile. Nuit par défaut — mais un voile de nuit assombrit sans
   *  désaturer, et l'horizon a besoin des deux : on lui en superpose un second,
   *  couleur givre, qui lave la saturation au lieu de baisser la valeur. */
  couleur?: string;
  /** Opacité imposée, quand la teinte de la couche ne convient pas. */
  opacite?: number;
}) {
  const teinte = opacite ?? COUCHES[couche].teinte;
  if (teinte <= 0) return null;

  const image = `url(/images/${dossier}/${nom}.webp)`;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        background: couleur,
        opacity: teinte,
        maskImage: image,
        WebkitMaskImage: image,
        maskSize: '100% 100%',
        WebkitMaskSize: '100% 100%',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        // Le voile suit le retournement du dessin, sans quoi il découperait la
        // silhouette à l'envers et déborderait d'un côté.
        transform: miroir ? 'scaleX(-1)' : undefined,
      }}
    />
  );
}

/** L'ombre portée au sol, sous la base de l'objet. */
export function Ombre({ largeur, couche }: { largeur: number; couche: Couche }) {
  if (!COUCHES[couche].ombre) return null;

  const l = largeur * 0.8;
  const h = largeur * 0.18;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-1/2"
      style={{
        // Un tiers sous la base plutôt que la moitié : une ellipse centrée sur le
        // pied se lit comme un contact, une ellipse posée plus bas comme une flaque.
        bottom: -h * 0.34,
        width: l,
        height: h,
        marginLeft: -l / 2,
        // Le dégradé **est** le flou : une ellipse nette floutée par `filter`
        // coûterait une couche filtrée par objet, pour le même résultat.
        //
        // Le palier central n'est pas une coquetterie. Un dégradé qui part de 0,30
        // au centre pour tomber à zéro au bord ne vaut 0,30 qu'en un point : sa
        // moyenne est trois fois moindre, et l'ombre disparaît. Ce qu'on veut
        // imiter est une ellipse **pleine** dont seul le bord est flou.
        //
        // **Bleue, et non noire.** Sur le sol bordeaux, une ombre couleur nuit à
        // quarante-deux centièmes se fondait. Sur de la neige, elle devenait la
        // chose la plus sombre de l'écran — un trou sous chaque objet. Une ombre
        // sur la neige n'est pas noire : c'est de la neige qui ne reçoit que le
        // bleu du ciel. D'où le givre, et une opacité divisée par deux.
        background:
          'radial-gradient(closest-side,' +
          ' rgba(90,116,152,.26) 0%, rgba(90,116,152,.2) 52%, rgba(90,116,152,0) 100%)',
      }}
    />
  );
}

/** Le masque qui enfonce le bas d'un objet dans la neige.
 *
 *  Quatre à six pixels : au-delà, l'objet a l'air coupé ; en deçà, il a l'air
 *  posé sur la neige comme sur une table. C'est ce qui distingue un sapin planté
 *  d'un autocollant de sapin. */
export function masqueNeige(profondeur: number): React.CSSProperties {
  if (profondeur <= 0) return {};
  const fondu = `linear-gradient(to bottom, #000 calc(100% - ${profondeur}px), transparent 100%)`;
  return { maskImage: fondu, WebkitMaskImage: fondu };
}
