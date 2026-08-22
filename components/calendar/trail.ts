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
/** Écart entre le bas du chalet et la porte 23. */
const ECART_CHALET = 44;
const RAYON_PORTE = 40;
const MARGE = 10;

/** Proportions du visuel du chalet (`public/chalet.webp`, 760 × 688) et position
 *  de sa porte, relevées sur `docs/captures/chalet-grille.png`. */
const CHALET = {
  ratio: 688 / 760,
  /** Centre de la porte, en fraction de la largeur de l'image. */
  porteX: 0.4825,
  /** Centre de la porte, en fraction de la hauteur de l'image. */
  porteY: 0.79,
} as const;

/** Fréquence du serpentement, en radians par porte.
 *
 *  Mesurée sur le calendrier de l'édition précédente : le ruban y décrit une S
 *  complète tous les 3,4 jours environ. En dessous de cette cadence, l'œil ne lit
 *  plus une courbe mais un zigzag — c'était le défaut de notre premier tracé, qui
 *  ondulait toutes les 6,8 portes. */
const FREQUENCE = 1.48;

/** Le bruit reste faible : il retire la régularité mécanique sans casser la
 *  lisibilité de la courbe. Trop de bruit, et le serpentin redevient un zigzag. */
const BRUIT = 0.12;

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
    const onde = Math.sin(i * FREQUENCE + 0.4) * amplitude;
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
