'use client';

import Image from 'next/image';
import { useMemo } from 'react';
import { useMouvementReduit } from '@/lib/mouvement';
import { bornesZones, melange, FONDU_ZONE, type BorneZone } from '@/lib/zones';
import { DECOR } from '@/lib/decor-mesures';
import type { DoorPosition } from '@/components/calendar/trail';

/** Dimensions du lac peint. */
const LAC = DECOR['lac-gele'] ?? [900, 349];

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
    // Le sol **remonte** de soixante-dix pixels au-dessus de la ligne d'horizon.
    // Le fondu bas de la bande d'arbres est transparent sur ses quarante derniers
    // pixels ; si le sol commence exactement à la ligne, c'est le ciel bordeaux
    // qui transparaît dans ce fondu, et l'on retrouve un liseré rose en travers
    // de tout l'écran. Ce débordement passe derrière les arbres et la brume : il
    // ne se voit jamais, il bouche seulement le trou.
    const hautSol = yHorizon - 70;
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
      // Les crêtes montent peu, les creux descendent plus : la neige éclairée
      // sature vite au blanc, l'ombre a plus de course devant elle.
      const ecart = i % 2 === 0 ? 0.03 + alea() * 0.03 : -(0.06 + alea() * 0.06);
      // La hauteur de la bande, et non le bas du parcours. Deux fois l'amplitude
      // de la crête plus un corps : assez pour que la congère ait une épaisseur,
      // assez peu pour que la suivante l'efface.
      const epaisseur = z.relief * 2 + 150 + alea() * 90;
      return {
        d: creteCongere(y - hautSol, z.relief, z.pente, y - hautSol + epaisseur, alea),
        couleur: melange(z.sol, ecart),
        // La crête ne doit pas être un trait. Remplie d'un aplat, une bande pose
        // une ligne de niveau en travers de tout l'écran — on lisait une carte
        // d'état-major, pas de la neige. Le remplissage part donc de rien à la
        // crête, atteint sa valeur un peu plus bas, et repart vers rien.
        haut: y - hautSol - z.relief,
        milieu: y - hautSol + z.relief + 30,
        bas: y - hautSol + epaisseur,
      };
    });

    /* --- le lac gelé de la clairière -------------------------------------
       Retiré du rendu en attendant sa planche peinte : tracé en code, il se
       lisait comme une rayure claire posée sur la neige, et sur un sol pâle il
       n'avait même plus le contraste qui le sauvait sur le bordeaux. Le calcul
       reste — la planche viendra s'y poser. */
    const clairiere = bornes.find((z) => z.cle === 'clairiere');
    const lac = clairiere
      ? {
          // Au milieu de sa zone, et non en haut comme les bandes : un lac n'est
          // pas un fond, c'est un endroit du sol qu'on longe.
          cy: (clairiere.haut + clairiere.bas) / 2 - hautSol,
          largeur: largeurColonne * 1.15,
          hauteur: (largeurColonne * 1.15) / (LAC[0] / LAC[1]),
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
          taille: 1.2 + alea() * 1.8,
          // Sur le sol bordeaux, un point blanc à un dixième se voyait. Sur de la
          // neige pâle il n'existe plus : c'est le **cristal** qui brille, et un
          // cristal est plus clair que la neige qui l'entoure, pas plus blanc.
          opacite: 0.34 + alea() * 0.3,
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
      // La pente de la marche, en pourcentage de hauteur par pourcentage de
      // largeur : c'est elle qui donne l'angle des ovales. Une empreinte
      // perpendiculaire au sens de la marche se lit comme une tache.
      const montee = 7 / hauteurSol / (1 / 14 / 1);
      const angle = (Math.atan2(montee, versLaDroite ? 1 : -1) * 180) / Math.PI;
      return Array.from({ length: 14 }, (_, i) => ({
        x: (versLaDroite ? i / 14 : 1 - i / 14) * 100,
        y: ((y - hautSol + i * 7 + (i % 2 === 0 ? 0 : 5)) / hauteurSol) * 100,
        angle,
      }));
    });

    return { fond, congeres, lac, points, traces, hautSol, hauteurSol };
  }, [positions, yHorizon, hauteur, largeurColonne]);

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
      {/* **Le lac gelé de la clairière**, peint.
          Tracé en code — une ellipse plus claire et quelques traits — il se lisait
          comme une rayure posée sur la neige. La planche 8 le remplace : glace
          bleue, craquelures fines, ourlet de neige, un reflet de lune. Il est
          peint **sous** les congères : la neige avance sur ses bords, comme elle
          le fait sur une vraie rive. */}
      {lac && (
        <div
          className="absolute left-1/2"
          style={{
            top: lac.cy - lac.hauteur / 2,
            width: lac.largeur,
            height: lac.hauteur,
            marginLeft: -lac.largeur / 2,
            opacity: 0.9,
          }}
        >
          <Image
            src="/images/decor/lac-gele.webp"
            alt=""
            width={LAC[0]}
            height={LAC[1]}
            unoptimized
            className="h-full w-full object-fill"
          />
        </div>
      )}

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
              y2={c.bas}
            >
              {/* Transparente aux deux bouts : une bande qui commence ou finit
                  quelque part pose un bord, et un bord sur de la neige est une
                  rayure. */}
              <stop offset="0%" stopColor={c.couleur} stopOpacity="0" />
              <stop
                offset={`${Math.max(6, Math.min(58, ((c.milieu - c.haut) / (c.bas - c.haut)) * 100)).toFixed(0)}%`}
                stopColor={c.couleur}
                stopOpacity="1"
              />
              <stop offset="100%" stopColor={c.couleur} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {congeres.map((c, i) => (
          <path key={i} d={c.d} fill={`url(#congere-${i})`} />
        ))}

        </svg>

      {/* **La lumière du chemin, en un seul dégradé.**

          Les passes successives étaient une erreur, et il a fallu deux essais pour
          l'admettre : trois passes donnaient trois arcs concentriques, sept en
          donnaient sept. Un empilement de tracés opaques produit toujours des
          bords, quel qu'en soit le nombre — on lisait des cernes d'oignon le long
          du chemin, et c'était la première chose qu'on voyait.

          Un flou gaussien est le seul dégradé qui soit **perpendiculaire au tracé
          en tout point**, y compris dans les virages, et il n'a par construction
          aucune frontière. C'est donc lui qu'il fallait, et le vrai problème
          n'était pas le principe mais le coût : une couche floutée de sept cents
          pixels sur trois mille cinq cents, à densité double, réserve quarante
          mégaoctets.

          D'où le tiers d'échelle. On dessine dans une boîte trois fois plus
          petite, on floute d'un rayon trois fois moindre, et l'on agrandit par
          transformation. La mémoire tombe d'un facteur neuf, et l'agrandissement
          d'une couche déjà floue n'ajoute rien d'autre que du lissage — ce qui
          est exactement ce qu'on cherche. */}
      {path && (
        <div
          className="absolute top-0 left-1/2 origin-top-left"
          style={{
            width: (largeurColonne + PORTEE_HALO * 2) / 3,
            height: hauteurSol / 3,
            marginLeft: -(largeurColonne + PORTEE_HALO * 2) / 2,
            transform: 'scale(3)',
            filter: `blur(${Math.round(PORTEE_HALO / 3 / 1.6)}px)`,
          }}
        >
          <svg
            className="h-full w-full"
            viewBox={`${-PORTEE_HALO} ${hautSol} ${largeurColonne + PORTEE_HALO * 2} ${hauteurSol}`}
            preserveAspectRatio="none"
          >
            <path
              d={path}
              fill="none"
              stroke="#F0C480"
              strokeOpacity={0.12}
              strokeWidth={PORTEE_HALO * 0.72}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {/* Les traces. Très discrètes : on ne doit pas les remarquer, on doit
          remarquer que le sol a été foulé.

          Sur le sol bordeaux elles étaient sombres, et sur de la neige une
          empreinte sombre devient une **tache** — une empreinte dans la neige
          n'est pas un trou noir, c'est un creux à peine plus bleu que le reste.
          D'où le bleu de givre à huit centièmes, et l'orientation dans le sens de
          la marche : un ovale posé en travers du pas se lit comme une salissure. */}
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
              rx={0.62}
              ry={0.13}
              fill="#8FA8C4"
              opacity={0.08}
              transform={`rotate(${p.angle.toFixed(1)} ${p.x.toFixed(2)} ${p.y.toFixed(2)})`}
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
