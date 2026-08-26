/** Géométrie du sentier.
 *
 *  Surtout pas une grille : les 24 portes serpentent le long d'une guirlande.
 *  Le tracé est *déterministe* (générateur pseudo-aléatoire à graine fixe) — tout le
 *  monde voit exactement le même dessin, et deux portes ne se chevauchent jamais.
 *
 *  **Le chemin monte.** Le jour 1 est en bas de la page, le 24 tout en haut, dans
 *  la porte du chalet. C'est l'inverse de la lecture d'un texte, et c'est voulu :
 *  on ne descend pas une liste, on gravit un chemin vers une maison qu'on voit
 *  depuis le départ. Le premier soir, on peut déjà lever les yeux et savoir où
 *  l'on va — c'est ce qui donne envie d'y aller.
 *
 *  Tout est calculé une fois par largeur d'écran, puis mémorisé : la boucle
 *  d'animation ne recalcule aucune position. */

export interface DoorPosition {
  day: number;
  /** Coordonnées en pixels, dans le repère du conteneur scrollable. */
  x: number;
  y: number;
}

export interface Trail {
  positions: DoorPosition[];
  /** Chemin de la guirlande — du jour 1 au jour 23. */
  path: string;
  /** Le ruban : le même chemin, prolongé jusque **dans** la porte du chalet.
   *
   *  La guirlande s'arrête au 23 : elle relie des portes, et la vingt-quatrième
   *  n'en est plus une, c'est une entrée. Le ruban, lui, continue — un chemin qui
   *  s'arrête devant une maison n'est pas un chemin. */
  pathRuban: string;
  /** Ordonnée du haut du chalet, en pixels. */
  yChalet: number;
  /** **La ligne d'horizon**, en pixels — le pied du chalet.
   *
   *  Une seule valeur, partagée par tout ce qui a besoin de savoir où finit le
   *  ciel : l'horizon y pose la base de ses bandes, le placement des motifs y
   *  refuse tout objet du sentier. Sans elle, chacun avait sa propre idée du
   *  niveau du sol — et une lanterne se retrouvait en plein ciel au-dessus des
   *  montagnes. */
  yHorizon: number;
  /** Abscisse du centre du chalet. */
  xChalet: number;
  /** Largeur d'affichage du chalet. */
  tailleChalet: number;
  /** Hauteur totale du conteneur, en pixels. */
  height: number;
}

const PAS = 148;
/** Marge au-dessus du chalet. */
const HAUT = 44;
/** Marge sous la première porte. */
const BAS = 150;
/** Écart entre le bas du chalet et la porte 23.
 *
 *  Plus large qu'un pas du sentier, et volontairement : c'est cette clairière
 *  qui donne au chalet son recul. Serré à 44 px, la maison semblait posée sur la
 *  porte 23, et la dernière courbe du ruban n'avait plus la place de se lire. */
const ECART_CHALET = 132;
const RAYON_PORTE = 40;
/** Marge minimale entre le bord d'une porte et le bord de la colonne.
 *  Le design system fixe le plancher à 16 px — une cible tactile plus près du
 *  bord se touche mal, et le pouce y attrape le geste de retour du système. */
const MARGE = 16;

/** Proportions du visuel du chalet (`public/chalet-eteint.webp`, 628 × 549) et
 *  position de sa porte.
 *
 *  Mesurées sur l'image, jamais estimées : la porte **est** la case 24, et un
 *  écart de deux pour cent y pose le chiffre sur les rondins. Repères visibles
 *  sur `docs/captures/chalet-reperes.png`. */
const CHALET = {
  ratio: 549 / 628,
  /** Centre de la porte, en fraction de la largeur de l'image. */
  porteX: 0.495,
  /** Centre de la porte, en fraction de la hauteur de l'image. */
  porteY: 0.825,
} as const;

/** Période du serpentin, **en portes**.
 *
 *  Relevée sur le calendrier de l'édition précédente (`DayCase.css`, variantes
 *  mobiles) : le sentier y traverse en six portes — trois d'un côté, trois de
 *  l'autre — et c'est cette lenteur qui le fait lire comme un chemin qu'on
 *  gravit. Notre premier tracé ondulait toutes les 4,2 portes : chaque porte
 *  changeait de côté, et l'œil ne lisait plus une traversée mais une dent de
 *  scie.
 *
 *  6,6 plutôt que 6 : une période qui ne divise pas 23 empêche les quatre
 *  boucles de se superposer exactement, et le sentier cesse d'avoir l'air
 *  imprimé au rouleau. */
const PERIODE = 6.6;
const FREQUENCE = (2 * Math.PI) / PERIODE;

/** La phase décide de quel côté tombe chaque porte, donc **où finit la 23**.
 *  Réglée pour que les deux dernières soient à gauche et la 21 au centre : le
 *  ruban arrive alors sous le chalet — qui est à droite — par une longue
 *  diagonale, au lieu d'un crochet. */
const PHASE = 2.95;

/** Écrasement des crêtes.
 *
 *  Une sinusoïde pure ne s'attarde nulle part. L'ancien sentier, lui, posait
 *  deux portes à chaque extrême avant de repartir de l'autre côté : c'est ce
 *  palier qui donne l'impression d'un lacet de montagne. On surdimensionne donc
 *  l'onde puis on la borne — les crêtes s'aplatissent, les traversées restent
 *  franches. */
const ETALEMENT = 1.3;

/** Le bruit retire la régularité mécanique sans casser la lisibilité de la
 *  courbe. Il reste petit devant l'amplitude : une porte ne doit jamais changer
 *  de côté à cause de lui. */
const BRUIT = 0.16;

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/** Catmull-Rom converti en cubiques : une courbe qui passe exactement par chaque porte. */
function spline(points: DoorPosition[]): string {
  if (points.length < 2) return '';

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  return d;
}

export function computeTrail(width: number, count = 24): Trail {
  const random = rng(24121987); // graine fixe : le sentier est le même pour tous

  // Le chalet, en haut et à droite.
  const tailleChalet = Math.min(230, width * 0.56);
  const hauteurChalet = tailleChalet * CHALET.ratio;
  const xChalet = Math.min(width - tailleChalet / 2 - 8, width * 0.62);
  const yChalet = HAUT;

  // La porte du chalet **est** la case 24. Sa position ne vient donc pas de la
  // sinusoïde : elle est dictée par le dessin de la maison.
  const porte: DoorPosition = {
    day: count,
    x: xChalet - tailleChalet / 2 + tailleChalet * CHALET.porteX,
    y: yChalet + hauteurChalet * CHALET.porteY,
  };

  // Les 23 autres montent depuis le bas. `y` décroît avec le numéro du jour.
  const basPremiere = yChalet + hauteurChalet + ECART_CHALET + (count - 2) * PAS;
  const limite = width / 2 - RAYON_PORTE - MARGE;
  const amplitude = Math.max(50, Math.min(limite, width * 0.42));

  const positions: DoorPosition[] = [];
  for (let i = 0; i < count - 1; i += 1) {
    const brut = Math.sin(i * FREQUENCE + PHASE) * ETALEMENT;
    const onde = Math.max(-1, Math.min(1, brut)) * amplitude;
    const bruit = (random() - 0.5) * amplitude * BRUIT;
    const x = Math.max(
      RAYON_PORTE + MARGE,
      Math.min(width - RAYON_PORTE - MARGE, width / 2 + onde + bruit),
    );
    positions.push({ day: i + 1, x, y: basPremiere - i * PAS + (random() - 0.5) * 22 });
  }

  // La dernière porte avant le chalet est ramenée **du côté gauche**, quelle que
  // soit la graine : c'est ce qui garantit que le dernier segment du ruban remonte
  // vers la droite pour entrer dans la maison. Sans cette contrainte, la sinusoïde
  // pouvait poser la 23 déjà à droite et l'approche devenait un crochet.
  const avantDerniere = positions[positions.length - 1];
  avantDerniere.x = Math.min(avantDerniere.x, width * 0.38);

  positions.push(porte);

  // Le point d'approche est **dans l'axe de la porte**, sous le seuil : le ruban
  // arrive donc par en dessous et entre. Decale, il finissait dans le coin de la
  // facade et le chemin avait l'air de longer la maison.
  // Les points d'approche sont **entre** la 23 et la porte, jamais au-dela.
  //
  // Un premier essai les posait a une distance fixe a gauche de la porte — ce qui
  // tombait a gauche de la 23 elle-meme. Le ruban repartait donc en arriere avant
  // de remonter, et dessinait une boucle. Interpoler entre les deux points garantit
  // que la courbe ne rebrousse jamais chemin.
  const entre = (t: number, biaisY: number): DoorPosition => ({
    day: count + 1,
    x: avantDerniere.x + (porte.x - avantDerniere.x) * t,
    y: avantDerniere.y + (porte.y - avantDerniere.y) * biaisY,
  });
  // Les deux points montent **et** avancent : interpoles en x seulement, ils
  // retombaient sous la 23 et le ruban dessinait une fourche — une branche vers
  // la porte, une branche qui redescendait.
  // Le second avance plus vite qu'il ne monte : la courbe s'aplatit devant la
  // maison, et l'on arrive a la porte de face au lieu d'y plonger.
  const approche: DoorPosition[] = [entre(0.42, 0.5), entre(0.94, 0.82)];
  const rubanPoints = [...positions.slice(0, count - 1), ...approche, porte];

  return {
    positions,
    // La guirlande s'arrête au 23 : la 24 n'est plus une porte, c'est une entrée.
    path: spline(positions.slice(0, count - 1)),
    pathRuban: spline(rubanPoints),
    yChalet,
    // Le sol passe au pied du chalet : la maison est posée **sur** l'horizon,
    // c'est ce qui la met à sa distance. Vingt pixels plus haut que sa base pour
    // que la neige du socle recouvre la ligne au lieu de la souligner.
    yHorizon: yChalet + hauteurChalet - 20,
    xChalet,
    tailleChalet,
    height: basPremiere + BAS,
  };
}

/** Sous-chemin allumé : la guirlande s'éclaire jusqu'au dernier jour ouvert.
 *  Elle ne connaît que les 23 premières — voir `path`. */
export function litPath(positions: DoorPosition[], upTo: number): string {
  if (upTo < 2) return '';
  return spline(positions.slice(0, Math.min(upTo, positions.length - 1)));
}
