'use client';

import { useMemo } from 'react';
import { useMouvementReduit } from '@/lib/mouvement';
import { bornesZones, melange, FONDU_ZONE, type BorneZone } from '@/lib/zones';
import type { DoorPosition } from '@/components/calendar/trail';

/** Le sol.
 *
 *  **Il n'y en avait pas.** Sous la ligne d'horizon il n'y avait qu'un dégradé
 *  bordeaux, et le dégradé était `background-attachment: fixed` — donc verrouillé
 *  au viewport. On pouvait défiler sur trois mille sept cents pixels sans qu'un
 *  seul pixel de fond ne change. Les objets glissaient sur un ciel immobile, et
 *  leurs ombres portaient sur du vide : une ombre sur du vide ne pose pas un
 *  objet, elle prouve qu'il flotte.
 *
 *  Ce composant peint la surface, de la ligne d'horizon jusqu'au bas du parcours.
 *  Il **défile avec la page** — c'est là tout le sujet. Il ne porte aucune
 *  parallaxe : il est le plan de référence, celui par rapport auquel tout le reste
 *  dérive.
 *
 *  ---
 *
 *  **La neige de nuit sous un ciel rouge est bordeaux.** On ne la passe donc pas
 *  en blanc — ce serait un autre monde, et le rouge de la marque cesserait d'être
 *  le rouge de la scène. Ce qui manquait n'était pas la couleur, c'était le relief
 *  et la lumière. Quatre couches s'en chargent :
 *
 *  1. **Le fond**, dégradé vertical qui traverse les quatre zones. Les fondus de
 *     cent cinquante pixels sont obtenus par les arrêts du dégradé lui-même : une
 *     frontière nette entre deux lieux se verrait comme un trait.
 *  2. **Les congères**, huit bandes molles qui se chevauchent sur toute la
 *     largeur. Leur écart au sol ne dépasse jamais six pour cent de luminosité :
 *     c'est le chevauchement qui crée le modelé, pas le contraste. Plus haut, on
 *     ne lit plus des congères mais des rayures.
 *  3. **La lumière du chemin.** Un halo très doux le long du ruban, qui décroît
 *     sur cent vingt pixels de part et d'autre. C'est cette couche, plus que
 *     toutes les autres, qui fait basculer la lecture de « fond coloré » à
 *     « surface qui reçoit la lumière » : une surface se reconnaît à ce qu'elle
 *     est éclairée inégalement.
 *  4. **Le scintillement et les traces.** Des points de neige qui respirent, et
 *     deux passages d'empreintes. Le monde a été habité avant l'arrivée du
 *     joueur — c'est peu de chose et cela change tout.
 *
 *  Le halo du chemin est peint en trois passes de largeurs décroissantes plutôt
 *  qu'avec un flou : trois tracés coûtent moins qu'un `filter`, et c'est déjà la
 *  technique du ruban lui-même. */

/** Nombre de bandes de congères sur tout le parcours. Le brief en demande six à
 *  dix ; huit sur trois mille sept cents pixels en pose une tous les quatre cent
 *  soixante, soit environ trois portes. */
const BANDES = 8;

/** Le halo du chemin, en pixels de part et d'autre du ruban. */
const PORTEE_HALO = 120;

/** Repère horizontal du dessin des congères. Le SVG est étiré à la largeur réelle,
 *  quelle qu'elle soit — une dune n'a pas de proportion juste. */
const REPERE = 1000;

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/** La zone qui contient une ordonnée. */
function zoneDe(bornes: BorneZone[], y: number): BorneZone {
  return bornes.find((z) => y >= z.haut && y <= z.bas) ?? bornes[bornes.length - 1];
}

/** Le tracé d'une congère : une crête molle d'un bord à l'autre, refermée vers le
 *  bas. Les bandes suivantes recouvrent les précédentes, et c'est ce recouvrement
 *  qui fait le modelé. */
function creteCongere(
  y: number,
  amplitude: number,
  pente: number,
  bas: number,
  alea: () => number,
): string {
  const points = 7;
  const phase = alea() * Math.PI * 2;
  const seconde = alea() * Math.PI * 2;
  const d: string[] = [];

  for (let i = 0; i <= points; i += 1) {
    const t = i / points;
    const x = t * REPERE;
    const h =
      y +
      pente * (t - 0.5) +
      Math.sin(t * Math.PI * 2 + phase) * amplitude +
      Math.sin(t * Math.PI * 4.6 + seconde) * amplitude * 0.34;
    if (i === 0) d.push(`M ${x.toFixed(1)} ${h.toFixed(1)}`);
    else {
      // Une cubique par intervalle, tangentes horizontales : la crête reste molle
      // et ne montre jamais d'angle, ce qu'une polyligne ferait immanquablement.
      const xPrec = ((i - 1) / points) * REPERE;
      const dx = (x - xPrec) / 2;
      d.push(`S ${(x - dx).toFixed(1)} ${h.toFixed(1)}, ${x.toFixed(1)} ${h.toFixed(1)}`);
    }
  }
  d.push(`L ${REPERE} ${bas.toFixed(1)}`, `L 0 ${bas.toFixed(1)}`, 'Z');
  return d.join(' ');
}

export default function Sol({
  positions,
  yHorizon,
  hauteur,
  largeurEcran,
  largeurColonne,
  path,
}: {
  positions: DoorPosition[];
  yHorizon: number;
  /** Hauteur totale du parcours, en pixels. */
  hauteur: number;
  /** Largeur de la fenêtre : le sol déborde la colonne et couvre tout. */
  largeurEcran: number;
  largeurColonne: number;
  /** Le tracé du ruban, pour l'éclairer. */
  path: string;
}) {
  const reduit = useMouvementReduit();

  const dessin = useMemo(() => {
    const hautSol = yHorizon;
    const hauteurSol = Math.max(1, hauteur - hautSol);
    const ordonnee = (jour: number) => positions.find((p) => p.day === jour)?.y;
    const bornes = bornesZones(ordonnee, yHorizon, hauteur);

    /* --- le fond, zone par zone, avec ses fondus ------------------------- */
    const pourcent = (y: number) => (((y - hautSol) / hauteurSol) * 100).toFixed(2);
    const arrets: string[] = [];
    // Du haut vers le bas, donc des hauteurs vers la lisière : on parcourt les
    // zones à l'envers de leur ordre par jour.
    const duHautVersLeBas = [...bornes].reverse();
    duHautVersLeBas.forEach((z, i) => {
      const debutFondu = i === 0 ? hautSol : z.haut + FONDU_ZONE / 2;
      const finFondu = i === duHautVersLeBas.length - 1 ? hauteur : z.bas - FONDU_ZONE / 2;
      arrets.push(`${z.sol} ${pourcent(debutFondu)}%`, `${z.sol} ${pourcent(finFondu)}%`);
    });
    const fond = `linear-gradient(180deg, ${arrets.join(', ')})`;

    /* --- les congères ---------------------------------------------------- */
    const alea = rng(19871207);
    const congeres = Array.from({ length: BANDES }, (_, i) => {
      // Réparties sur toute la hauteur, avec un peu de flottement pour qu'on ne
      // lise pas un peigne.
      const y = hautSol + ((i + 0.5 + (alea() - 0.5) * 0.5) / BANDES) * hauteurSol;
      const z = zoneDe(bornes, y);
      // Six pour cent au plus, et le signe alterne : une bande éclairée, une
      // bande dans l'ombre, comme le relief le veut.
      const ecart = (i % 2 === 0 ? 1 : -1) * (0.028 + alea() * 0.032);
      return {
        d: creteCongere(y - hautSol, z.relief, z.pente, hauteurSol + 40, alea),
        couleur: melange(z.sol, ecart),
        // La crête ne doit pas être un trait. Remplie d'un aplat, une bande pose
        // une ligne de niveau en travers de tout l'écran — on lisait une carte
        // d'état-major, pas de la neige. Le remplissage part donc de rien à la
        // crête et n'atteint sa valeur que cent quarante pixels plus bas : le
        // bord haut se dissout, le corps de la congère reste.
        haut: y - hautSol - z.relief,
        creux: y - hautSol + z.relief + 140,
      };
    });

    /* --- le lac gelé de la clairière ------------------------------------- */
    const clairiere = bornes.find((z) => z.cle === 'clairiere');
    const lac = clairiere
      ? {
          cy: (clairiere.haut + clairiere.bas) / 2 - hautSol,
          rx: REPERE * 0.54,
          // Aplati : une ellipse presque ronde se lit comme une tache, une ellipse
          // ecrasee se lit comme une surface vue de biais. C'est le meme rapport
          // que l'ombre au sol d'un objet, et pour la meme raison.
          ry: Math.min(105, (clairiere.bas - clairiere.haut) * 0.2),
          couleur: melange(clairiere.sol, 0.1),
          craquelures: Array.from({ length: 6 }, () => ({
            x1: (0.3 + alea() * 0.4) * REPERE,
            y1: (alea() - 0.5) * 120,
            x2: (0.3 + alea() * 0.4) * REPERE,
            y2: (alea() - 0.5) * 120,
          })),
        }
      : null;

    /* --- le scintillement ------------------------------------------------ */
    const points = [];
    for (const z of bornes) {
      const combien = Math.round(((z.bas - z.haut) / 1000) * z.scintillement);
      for (let i = 0; i < combien; i += 1) {
        const y = z.haut + alea() * (z.bas - z.haut);
        // Plus dense près du ruban : on tire vers le centre de la colonne.
        const versLeCentre = alea() < 0.62;
        const x = versLeCentre ? 0.5 + (alea() - 0.5) * 0.42 : alea();
        points.push({
          x: x * 100,
          y: ((y - hautSol) / hauteurSol) * 100,
          taille: 1.5 + alea() * 2.5,
          opacite: 0.1 + alea() * 0.15,
          duree: 3.5 + alea() * 5,
          retard: alea() * 6,
        });
      }
    }

    /* --- les traces ------------------------------------------------------ */
    // Deux passages sur tout le parcours, pas un de plus : trois auraient l'air
    // d'un carrefour, et le monde doit avoir été traversé, pas piétiné.
    const traces = [0.28, 0.68].map((frac) => {
      const y = hautSol + frac * hauteurSol;
      const versLaDroite = alea() < 0.5;
      const pas = Array.from({ length: 14 }, (_, i) => ({
        x: (versLaDroite ? i / 14 : 1 - i / 14) * 100,
        y: ((y - hautSol + i * 7 + (i % 2 === 0 ? 0 : 5)) / hauteurSol) * 100,
        gauche: i % 2 === 0,
      }));
      return pas;
    });

    return { fond, congeres, lac, points, traces, hautSol, hauteurSol };
  }, [positions, yHorizon, hauteur]);

  if (hauteur <= 0 || largeurEcran <= 0) return null;

  const { fond, congeres, lac, points, traces, hautSol, hauteurSol } = dessin;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2"
      style={{
        top: hautSol,
        height: hauteurSol,
        // Le sol sort de la colonne et couvre toute la fenêtre. Le corps de la
        // page porte `overflow-x: clip`, ce débordement n'ouvre donc pas de barre
        // de défilement latérale.
        width: largeurEcran,
        marginLeft: -largeurEcran / 2,
        background: fond,
      }}
    >
      {/* Le relief. Étiré à la largeur réelle : une dune n'a pas de proportion
          juste, et l'étirement évite de recalculer le tracé par largeur d'écran. */}
      <svg
        viewBox={`0 0 ${REPERE} ${hauteurSol}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          {congeres.map((c, i) => (
            <linearGradient
              key={i}
              id={`congere-${i}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={c.haut}
              x2="0"
              y2={c.creux}
            >
              <stop offset="0%" stopColor={c.couleur} stopOpacity="0" />
              <stop offset="100%" stopColor={c.couleur} stopOpacity="1" />
            </linearGradient>
          ))}
        </defs>
        {congeres.map((c, i) => (
          <path key={i} d={c.d} fill={`url(#congere-${i})`} />
        ))}

        {lac && (
          <g>
            {/* Le lac gelé : plus clair, et légèrement réfléchissant vers le haut
                — la glace renvoie le ciel, pas le sol. */}
            <ellipse cx={REPERE / 2} cy={lac.cy} rx={lac.rx} ry={lac.ry} fill={lac.couleur} />
            <ellipse
              cx={REPERE / 2}
              cy={lac.cy - lac.ry * 0.34}
              rx={lac.rx * 0.82}
              ry={lac.ry * 0.42}
              fill="#8FA8C4"
              opacity={0.07}
            />
            {lac.craquelures.map((c, i) => (
              <line
                key={i}
                x1={c.x1}
                y1={lac.cy + c.y1}
                x2={c.x2}
                y2={lac.cy + c.y2}
                stroke="#F7F4EF"
                strokeOpacity={0.09}
                strokeWidth={1.4}
              />
            ))}
          </g>
        )}
      </svg>

      {/* La lumière du chemin. Elle est dans le repère de la **colonne**, pas de
          l'écran : le ruban y vit, et lui seul.

          Mais le **cadre** est plus large que la colonne de toute la portée du
          halo. À la largeur exacte de la colonne, le tracé le plus épais — deux
          cent quarante pixels — débordait et se faisait rogner par le SVG
          lui-même : sur un écran large on lisait une bande claire à arêtes
          verticales franches au milieu du sol, exactement le défaut qu'on venait
          de corriger sur l'horizon. Le tracé garde ses coordonnées de colonne ;
          c'est le cadre qui s'élargit autour. */}
      {path && (
        <svg
          className="absolute top-0 left-1/2 h-full"
          style={{
            width: largeurColonne + PORTEE_HALO * 2,
            marginLeft: -(largeurColonne + PORTEE_HALO * 2) / 2,
          }}
          viewBox={`${-PORTEE_HALO} ${hautSol} ${largeurColonne + PORTEE_HALO * 2} ${hauteurSol}`}
          preserveAspectRatio="none"
        >
          {/* Sept passes, pas trois. À trois, chaque tracé posait son propre bord
              et l'on voyait trois arcs concentriques suivre le chemin — un
              escalier, là où il faut une décroissance. Sept passes d'opacité
              faible chacune s'additionnent en une pente que l'œil ne décompose
              plus, pour un coût qui reste très inférieur à celui d'un flou sur
              une couche de trois mille sept cents pixels de haut. */}
          {Array.from({ length: 7 }, (_, i) => {
            const t = 1 - i / 7;
            return (
              <path
                key={i}
                d={path}
                fill="none"
                stroke="#F0DCC0"
                strokeOpacity={0.022}
                strokeWidth={PORTEE_HALO * 2 * t}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </svg>
      )}

      {/* Les traces. Très discrètes : on ne doit pas les remarquer, on doit
          remarquer que le sol a été foulé. */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        {traces.map((pas, i) =>
          pas.map((p, j) => (
            <ellipse
              key={`${i}-${j}`}
              cx={p.x}
              cy={p.y}
              rx={0.55}
              ry={0.14}
              fill="#0B1220"
              opacity={0.16}
            />
          )),
        )}
      </svg>

      {/* Le scintillement. Une animation CSS par point plutôt qu'une boucle : cent
          points sur la boucle partagée coûteraient cent sinus par image pour un
          effet que le compositeur sait produire seul. */}
      {points.map((pt, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-neige"
          style={{
            left: `${pt.x}%`,
            top: `${pt.y}%`,
            width: pt.taille,
            height: pt.taille,
            // L'opacité de repos est passée à l'image-clé : sans elle, tous les
            // points reviendraient à la même valeur basse et le semis se verrait.
            ['--repos' as string]: pt.opacite,
            opacity: pt.opacite,
            animation: reduit
              ? undefined
              : `scintille ${pt.duree.toFixed(2)}s ease-in-out ${pt.retard.toFixed(2)}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
