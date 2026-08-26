'use client';

import { useEffect, useMemo } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { defilement } from '@/lib/defilement';
import { useMouvementReduit } from '@/lib/mouvement';
import { AMPLITUDE, COUCHES } from '@/lib/couches';
import { FONDS, rapport } from '@/lib/decor-mesures';
import { Voile } from '@/components/calendar/Pose';

/** Le ciel — nuages, brume, et la ligne d'horizon.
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

/* Les bandes de paysage vivaient ici. Elles sont parties dans
   `BandesDeZone.tsx` le jour où elles ont cessé d'être quatre sprites répétés
   pour devenir deux fonds peints par zone. Ce fichier ne garde que le ciel —
   nuages et brume — qui n'appartient à aucune zone. */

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

/** **La brume basse**, à la ligne d'horizon.
 *
 *  Un horizon net à minuit n'existe pas. La bande d'arbres rencontrait pourtant
 *  le sol sur une arête franche — du bleu contre du blanc, tranchée au pixel —
 *  et cette arête était la première chose que l'œil trouvait dans l'image.
 *
 *  Soixante pixels de brume la dissolvent. Elle est peinte **après le chalet**
 *  dans l'ordre du calendrier, et c'est tout l'intérêt : la maison est ainsi
 *  posée *dans* la brume au lieu d'être plaquée devant la bande. Un bâtiment
 *  dont le pied est légèrement noyé est un bâtiment qui se tient à une distance ;
 *  le même, découpé net, est une vignette collée sur un fond.
 *
 *  Aucune parallaxe : la brume appartient au sol, pas au ciel. */
export function BrumeHorizon({
  yHorizon,
  largeurEcran,
}: {
  yHorizon: number;
  largeurEcran: number;
}) {
  if (largeurEcran <= 0) return null;
  const HAUTEUR = 60;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2"
      style={{
        top: yHorizon - HAUTEUR * 0.62,
        height: HAUTEUR,
        width: largeurEcran,
        marginLeft: -largeurEcran / 2,
        // Transparente aux deux bouts : une brume qui commence quelque part est
        // une bande, et l'on aurait remplacé une arête par deux.
        background:
          'linear-gradient(180deg,' +
          ' rgba(200,208,220,0) 0%,' +
          ' rgba(206,213,223,0.55) 46%,' +
          ' rgba(214,218,224,0.28) 78%,' +
          ' rgba(216,220,226,0) 100%)',
      }}
    />
  );
}
