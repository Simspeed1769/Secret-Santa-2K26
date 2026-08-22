/** Géométrie du sentier.
 *
 *  Surtout pas une grille : les 24 portes serpentent le long d'une guirlande.
 *  Le tracé est *déterministe* (générateur pseudo-aléatoire à graine fixe) — tout le
 *  monde voit exactement le même dessin, et deux portes ne se chevauchent jamais.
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
  /** Chemin de la guirlande complète. */
  path: string;
  /** Le ruban seul : le chemin, prolongé jusqu'à la porte du chalet.
   *
   *  La guirlande, elle, s'arrête au 24 — elle compte les jours, et il n'y a pas
   *  de vingt-cinquième. Le ruban continue parce qu'un chemin qui s'arrête à dix
   *  centimètres de la maison n'est pas un chemin. */
  pathRuban: string;
  /** Ordonnée du haut du chalet, en pixels. */
  yChalet: number;
  /** Hauteur totale du conteneur, en pixels. */
  height: number;
}

const PAS = 148;
const HAUT = 196;
// De la place au bout du sentier pour le chalet : c'est la destination, elle ne
// doit pas etre coincee contre le bord de la page.
const BAS = 330;
const RAYON_PORTE = 40;
const MARGE = 10;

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
  // La largeur reçue est celle de la **colonne** (480 px au maximum), jamais celle
  // du viewport : le sentier a donc la même allure sur un téléphone et sur un 27 pouces.
  const limite = width / 2 - RAYON_PORTE - MARGE;
  // Amplitude maximale : le ruban doit balayer toute la colonne, comme l'ancien.
  const amplitude = Math.max(50, Math.min(limite, width * 0.42));

  const positions: DoorPosition[] = [];

  for (let i = 0; i < count; i += 1) {
    // Une sinusoïde donne le serpentement, le bruit lui retire sa régularité mécanique.
    const onde = Math.sin(i * FREQUENCE + 0.4) * amplitude;
    const bruit = (random() - 0.5) * amplitude * BRUIT;
    const x = Math.max(
      RAYON_PORTE + MARGE,
      Math.min(width - RAYON_PORTE - MARGE, width / 2 + onde + bruit),
    );

    positions.push({
      day: i + 1,
      x,
      y: HAUT + i * PAS + (random() - 0.5) * 22,
    });
  }

  const derniere = positions[positions.length - 1];
  const yChalet = derniere.y + 96;

  // Le ruban va jusqu'à la porte du chalet. Deux points de plus que la guirlande :
  // un point d'approche qui ramène doucement au centre, puis le seuil lui-même.
  // Sans le point d'approche, la spline arriverait de biais et le chemin
  // donnerait l'impression de rater la maison.
  const largeurChalet = Math.min(230, width * 0.56);
  // Le chalet est decale vers la droite : le ruban doit y aller, pas viser le
  // centre. Le point d'approche adoucit le virage — sans lui, la spline arrive
  // de biais et le chemin a l'air de rater la maison.
  const viseeX = width / 2 + width * 0.06;
  const seuil: DoorPosition[] = [
    ...positions,
    { day: count + 1, x: viseeX + (derniere.x - viseeX) * 0.35, y: derniere.y + 66 },
    { day: count + 2, x: viseeX, y: yChalet + largeurChalet * 0.62 },
  ];

  return {
    positions,
    path: spline(positions),
    pathRuban: spline(seuil),
    yChalet,
    height: HAUT + (count - 1) * PAS + BAS,
  };
}

/** Sous-chemin allumé : la guirlande s'éclaire jusqu'au dernier jour ouvert. */
export function litPath(positions: DoorPosition[], upTo: number): string {
  if (upTo < 2) return '';
  return spline(positions.slice(0, Math.min(upTo, positions.length)));
}
