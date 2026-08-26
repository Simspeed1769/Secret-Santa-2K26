'use client';

import { useEffect, useMemo } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { defilement } from '@/lib/defilement';
import { useMouvementReduit } from '@/lib/mouvement';
import { AMPLITUDE, COUCHES } from '@/lib/couches';
import { FONDS, rapport } from '@/lib/decor-mesures';
import { Voile } from '@/components/calendar/Pose';

/** L'horizon — la couche L0.
 *
 *  **Ce n'est pas une collection de sprites, c'est une bande.** L'ancienne version
 *  posait chaque montagne comme un objet, centré, à sa largeur propre : on voyait
 *  donc le **bord de l'image**, un rectangle mauve à arête franche en travers du
 *  ciel, et un second en dessous. Une ligne d'horizon qui a des coins n'est pas
 *  une ligne d'horizon.
 *
 *  Trois règles en découlent, et elles sont toutes les trois structurelles :
 *
 *  1. **Chaque bande est répétée** jusqu'à couvrir bien plus que la colonne, les
 *     copies se chevauchant d'un sixième et alternant leur sens. Un motif miroir
 *     un rang sur deux casse la répétition sans qu'on ait à dessiner un second
 *     fichier, et le chevauchement noie le raccord.
 *  2. **Les côtés dépassent du cadre.** La bande fait 1,9 fois la colonne : ses
 *     extrémités sont hors champ, donc invisibles. C'est la seule façon honnête
 *     de ne jamais montrer une fin.
 *  3. **Le bas se fond dans le sol** sur quarante pixels. Aucune arête, nulle
 *     part — ni en bas, ni sur les côtés.
 *
 *  **Tout est ancré sur `yHorizon`**, la ligne d'horizon calculée une fois dans
 *  `trail.ts`. Les bandes posent leur base dessus et s'étagent vers le haut : la
 *  plus lointaine la plus haute. Chacune avait auparavant sa propre fraction de la
 *  hauteur du sentier, donc sa propre idée du niveau du sol.
 *
 *  **La distance se lit en valeur, pas en transparence.** Une bande à 24 %
 *  d'opacité laissait passer le bordeaux du fond et virait au mauve — c'est
 *  exactement ce qu'on nous a signalé. Le dessin est maintenant rendu plein, et
 *  c'est un voile couleur nuit qui l'éloigne (`Pose.tsx`). Un flou d'un pixel et
 *  demi finit le travail : l'air épaissit ce qui est loin.
 *
 *  **Seuls les nuages et la brume vivent d'eux-mêmes**, et très lentement : une
 *  traversée complète prend de quatre à sept minutes. Trop lent pour qu'on voie un
 *  nuage avancer, assez pour que le ciel ne soit jamais deux fois le même quand on
 *  revient. */

/* ============================================================== les bandes === */

interface Bande {
  nom: string;
  /** Hauteur de la bande, en fraction de la largeur de colonne. */
  hauteur: number;
  /** De combien sa base remonte au-dessus de la ligne d'horizon, en pixels.
   *  Plus c'est loin, plus c'est haut : c'est cet étagement qui fait la distance. */
  recul: number;
  /** Nombre de copies posées côte à côte. */
  copies: number;
}

/** Du plus loin au plus proche. L'ordre du tableau est l'ordre de peinture. */
const BANDES: readonly Bande[] = [
  { nom: 'montagnes', hauteur: 0.46, recul: 104, copies: 3 },
  { nom: 'montagne', hauteur: 0.38, recul: 62, copies: 3 },
  { nom: 'sapins-horizon', hauteur: 0.3, recul: 26, copies: 4 },
  { nom: 'sapins-lointain', hauteur: 0.2, recul: 0, copies: 4 },
];

/** Hauteur du fondu vers le sol, en pixels. Le brief en demande quarante, et
 *  quarante suffisent : plus court on voit l'arête, plus long la montagne perd
 *  son pied et se met à flotter. */
const FONDU_SOL = 40;

/** Fondu du haut, en fraction de la hauteur de la bande.
 *
 *  Le sentier vit dans un conteneur qui commence sous l'en-tête, et il rogne ce
 *  qui dépasse — sans quoi une montagne passerait devant « Bonsoir, Alice ». Une
 *  bande plus haute que le ciel disponible se faisait donc **couper au carré**, et
 *  l'on retrouvait le trait horizontal plein cadre qu'on venait d'éliminer en bas.
 *
 *  Plutôt que de rapetisser les montagnes jusqu'à ce qu'elles tiennent — elles
 *  perdraient leur masse, qui est tout ce qu'elles apportent — on dissout leur
 *  sommet dans le ciel. C'est aussi ce que fait la nuit : on ne voit jamais où
 *  finit une montagne à minuit. Le rognage tombe alors dans du transparent. */
const FONDU_CIEL = 0.34;

/** Débordement latéral : la bande fait ce multiple de la colonne. */
const DEBORDEMENT = 1.9;

/** Une bande d'horizon : un motif répété, fondu par le bas, teinté par un voile. */
function BandeHorizon({
  bande,
  colonne,
  yHorizon,
  reduit,
}: {
  bande: Bande;
  colonne: number;
  yHorizon: number;
  reduit: boolean;
}) {
  const derive = useMotionValue(0);
  const hauteurPx = bande.hauteur * colonne;
  const largeurTotale = colonne * DEBORDEMENT;
  const base = yHorizon - bande.recul;
  const haut = base - hauteurPx;

  // Les copies se chevauchent d'un sixième : sans recouvrement, deux dessins à
  // fond transparent laissent une fente de ciel entre eux, et la fente est une
  // arête de plus.
  const pas = largeurTotale / (bande.copies - 0.85);
  const largeurCopie = pas * 1.2;

  useEffect(() => {
    if (reduit) return;
    const amplitude = AMPLITUDE * COUCHES.L0.parallaxe;
    return onFrame(() => {
      const ecart = defilement.y + window.innerHeight / 2 - base;
      derive.set(amplitude * Math.tanh((ecart * COUCHES.L0.parallaxe) / amplitude));
    });
  }, [base, derive, reduit]);

  const fondu =
    `linear-gradient(to bottom, transparent 0%, #000 ${Math.round(FONDU_CIEL * 100)}%,` +
    ` #000 calc(100% - ${FONDU_SOL}px), transparent 100%)`;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-1/2"
      style={{
        top: haut,
        width: largeurTotale,
        height: hauteurPx,
        marginLeft: -largeurTotale / 2,
        // Le fondu vers le sol est posé sur la bande entière, copies comprises :
        // c'est la ligne de contact avec la neige, elle est horizontale et unique.
        maskImage: fondu,
        WebkitMaskImage: fondu,
        filter: COUCHES.L0.flou ? `blur(${COUCHES.L0.flou}px)` : undefined,
        y: reduit ? 0 : derive,
      }}
    >
      {Array.from({ length: bande.copies }, (_, i) => {
        const hauteurCopie = largeurCopie / rapport(FONDS, bande.nom);
        return (
          <span
            key={i}
            className="absolute"
            style={{
              left: i * pas - (largeurCopie - pas) / 2,
              bottom: 0,
              width: largeurCopie,
              height: hauteurCopie,
              // Un rang sur deux retourné : la crête cesse de se répéter à
              // l'identique sans qu'on ait à dessiner un second fichier.
              transform: i % 2 === 1 ? 'scaleX(-1)' : undefined,
            }}
          >
            <span
              className="absolute inset-0"
              style={{
                backgroundImage: `url(/images/fonds/${bande.nom}.webp)`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            />
            <Voile nom={bande.nom} dossier="fonds" couche="L0" />
          </span>
        );
      })}
    </motion.div>
  );
}

/* ============================================================== les nuages === */

interface Nuage {
  nom: string;
  /** Position verticale, en pixels au-dessus de la ligne d'horizon. */
  altitude: number;
  largeur: number;
  opacite: number;
  /** Durée d'une traversée complète, en secondes. */
  traversee: number;
  /** Position de départ dans la traversée, de 0 à 1. */
  depart: number;
  sens: 1 | -1;
}

/** Deux vitesses selon la taille : un grand nuage est plus loin, donc plus lent.
 *  C'est le seul indice de distance dont dispose un ciel. */
const NUAGES: readonly Nuage[] = [
  { nom: 'nuage-long', altitude: 218, largeur: 0.72, opacite: 0.22, traversee: 420, depart: 0.15, sens: 1 },
  { nom: 'nuage-rond', altitude: 176, largeur: 0.42, opacite: 0.18, traversee: 260, depart: 0.62, sens: 1 },
  { nom: 'nuage-effiloche', altitude: 132, largeur: 0.66, opacite: 0.16, traversee: 340, depart: 0.4, sens: -1 },
  { nom: 'nuage-rond', altitude: 96, largeur: 0.34, opacite: 0.13, traversee: 300, depart: 0.85, sens: 1 },
];

/** Les brumes : plus lentes, et leur opacité respire. Elles ne décrivent rien —
 *  elles épaississent l'air entre deux plans, seule façon honnête de faire de la
 *  distance sur un fond uni. */
const BRUMES: readonly Nuage[] = [
  { nom: 'brume', altitude: 58, largeur: 1.7, opacite: 0.18, traversee: 620, depart: 0.3, sens: 1 },
  { nom: 'brume', altitude: 14, largeur: 1.9, opacite: 0.13, traversee: 780, depart: 0.7, sens: 1 },
];

/** Un nuage : il dérive au défilement **et** il traverse. Deux mouvements sur le
 *  même nœud, sur deux axes différents, donc aucune concurrence. */
function NuageQuiPasse({
  nuage,
  colonne,
  yHorizon,
  reduit,
}: {
  nuage: Nuage;
  colonne: number;
  yHorizon: number;
  reduit: boolean;
}) {
  const x = useMotionValue(0);
  const derive = useMotionValue(0);
  const respiration = useMotionValue(1);

  const largeurPx = nuage.largeur * colonne;
  const hauteurPx = largeurPx / rapport(FONDS, nuage.nom);
  const haut = yHorizon - nuage.altitude - hauteurPx / 2;
  // La course va d'un bord à l'autre, plus une largeur de nuage de chaque côté :
  // il entre par le vide et sort par le vide, il n'apparaît jamais.
  const course = colonne + largeurPx * 2;
  const brume = nuage.nom === 'brume';

  useEffect(() => {
    if (reduit) {
      x.set(-largeurPx + nuage.depart * course);
      return;
    }
    const amplitude = AMPLITUDE * COUCHES.L0.parallaxe;
    let t = nuage.depart * nuage.traversee;
    return onFrame((dt) => {
      t = (t + dt / 1000) % nuage.traversee;
      const p = t / nuage.traversee;
      x.set(-largeurPx + (nuage.sens === 1 ? p : 1 - p) * course);

      const ecart = defilement.y + window.innerHeight / 2 - haut;
      derive.set(amplitude * Math.tanh((ecart * COUCHES.L0.parallaxe) / amplitude));

      // Seule la brume respire : un nuage dont l'opacité varie a l'air de
      // clignoter, une brume qui respire a l'air d'être de l'air.
      if (brume) respiration.set(0.72 + Math.sin(t * 0.21) * 0.28);
    });
  }, [brume, course, derive, haut, largeurPx, nuage, reduit, respiration, x]);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-0"
      style={{
        top: haut,
        width: largeurPx,
        height: hauteurPx,
        opacity: nuage.opacite,
        x,
        y: reduit ? 0 : derive,
        scale: reduit || !brume ? 1 : respiration,
      }}
    >
      <span
        className="absolute inset-0"
        style={{
          backgroundImage: `url(/images/fonds/${nuage.nom}.webp)`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <Voile nom={nuage.nom} dossier="fonds" couche="L0" />
    </motion.div>
  );
}

export default function Horizon({
  largeur,
  largeurEcran,
  yHorizon,
}: {
  largeur: number;
  /** Largeur de la fenêtre. L'horizon déborde la colonne : rogné à 480 pixels, il
   *  se lisait comme un rectangle bleu à arêtes franches posé sur du rouge. Un
   *  horizon a des bords quand on l'a coupé, jamais autrement. */
  largeurEcran: number;
  /** La ligne d'horizon, en pixels — voir `trail.ts`. */
  yHorizon: number;
}) {
  const reduit = useMouvementReduit();
  const ciel = useMemo(() => [...NUAGES, ...BRUMES], []);
  // On raisonne sur la fenêtre, pas sur la colonne : les bandes et les nuages
  // sont du ciel, et le ciel ne s'arrête pas au bord d'une colonne de contenu.
  const large = largeurEcran > 0 ? largeurEcran : largeur;

  return (
    <div
      className="pointer-events-none absolute left-1/2 top-0 h-full overflow-hidden"
      style={{ width: large, marginLeft: -large / 2 }}
    >
      {BANDES.map((bande) => (
        <BandeHorizon
          key={bande.nom + bande.recul}
          bande={bande}
          colonne={large}
          yHorizon={yHorizon}
          reduit={reduit}
        />
      ))}

      {ciel.map((nuage, i) => (
        <NuageQuiPasse
          key={`${nuage.nom}-${i}`}
          nuage={nuage}
          colonne={large}
          yHorizon={yHorizon}
          reduit={reduit}
        />
      ))}
    </div>
  );
}
