/** Le vent, et les ondes de choc.
 *
 *  Ce module est la raison pour laquelle la scène cesse de ressembler à des calques
 *  posés côte à côte. Jusqu'ici, la neige tombait, la guirlande pendait, les portes
 *  s'ouvraient — chacun dans son coin. Ici, un seul vent souffle sur tout le monde,
 *  et l'ouverture d'une porte **pousse physiquement** les flocons alentour.
 *
 *  C'est le principe qui sépare une interface animée d'un monde : les systèmes se
 *  parlent. Un joueur ne saura pas dire pourquoi, il sentira juste que c'est vivant.
 *
 *  Tout est en coordonnées écran, tout est mis à jour une fois par frame par la
 *  boucle partagée, et rien n'alloue. */

/* ------------------------------------------------------------------- vent --- */

/** Force horizontale courante, dans [-1, 1]. Lue par la neige et la guirlande. */
export const vent = { force: 0, rafale: 0 };

let cible = 0;
let prochaineRafale = 6000;
let dureeRafale = 0;
let sensRafale = 1;

/** Marche aléatoire lente, ponctuée de rafales.
 *
 *  Un vent constant ne se remarque pas ; un vent qui change tout le temps donne le
 *  tournis. La bonne recette est un fond presque immobile, traversé de bourrasques
 *  brèves et franches — c'est ce contraste qui rend l'air perceptible. */
export function souffler(dt: number): void {
  const s = dt / 1000;

  prochaineRafale -= dt;
  if (prochaineRafale <= 0 && dureeRafale <= 0) {
    dureeRafale = 1400 + Math.random() * 2200;
    sensRafale = Math.random() < 0.5 ? -1 : 1;
    prochaineRafale = 9000 + Math.random() * 16000;
  }

  if (dureeRafale > 0) {
    dureeRafale -= dt;
    // Cloche sinusoïdale : la rafale monte et retombe, elle ne s'arrête pas net.
    const avancement = 1 - Math.max(0, dureeRafale) / 3600;
    vent.rafale = Math.sin(Math.min(1, avancement) * Math.PI) * sensRafale;
  } else {
    vent.rafale += (0 - vent.rafale) * 0.02;
  }

  // Fond : dérive très lente, sans à-coup.
  cible += (Math.random() - 0.5) * 0.02;
  cible = Math.max(-0.35, Math.min(0.35, cible));
  vent.force += (cible + vent.rafale * 0.85 - vent.force) * 0.6 * s * 2;
}

/* ------------------------------------------------------------ ondes de choc --- */

const MAX_ONDES = 6;

interface Onde {
  x: number;
  y: number;
  /** Rayon courant, en pixels. */
  rayon: number;
  /** Ce qu'il reste de vie, en secondes. */
  vie: number;
  force: number;
}

const ondes: Onde[] = Array.from({ length: MAX_ONDES }, () => ({
  x: 0,
  y: 0,
  rayon: 0,
  vie: 0,
  force: 0,
}));
let tete = 0;

/** Une porte s'ouvre : l'air se déplace. Coordonnées écran. */
export function propagerOnde(x: number, y: number, force = 1): void {
  const o = ondes[tete];
  tete = (tete + 1) % MAX_ONDES;
  o.x = x;
  o.y = y;
  o.rayon = 0;
  o.vie = 1.1;
  o.force = force;
}

export function avancerOndes(dt: number): void {
  const s = dt / 1000;
  for (const o of ondes) {
    if (o.vie <= 0) continue;
    o.vie -= s;
    // Le front ralentit en s'élargissant, comme une vraie onde.
    o.rayon += (620 - o.rayon * 0.9) * s;
  }
}

/** Une onde est-elle en cours ?
 *
 *  Sert de garde : les objets du décor qui ne réagissent qu'aux ondes — les
 *  cadeaux, la canne — n'ont aucune raison de mesurer quoi que ce soit le reste du
 *  temps, c'est-à-dire quasiment tout le temps. Six comparaisons contre une
 *  lecture de rectangle par objet et par image, le calcul est vite fait. */
export function ondeActive(): boolean {
  for (const o of ondes) if (o.vie > 0) return true;
  return false;
}

/** Impulsion subie par un point donné, à cette frame. Écrit dans `sortie`.
 *
 *  On ne renvoie pas d'objet : cette fonction est appelée une fois par flocon et par
 *  frame, soit deux cents fois par seize millisecondes. Allouer ici mettrait le
 *  ramasse-miettes à genoux. */
export function impulsion(x: number, y: number, sortie: { x: number; y: number }): void {
  sortie.x = 0;
  sortie.y = 0;

  for (const o of ondes) {
    if (o.vie <= 0) continue;

    const dx = x - o.x;
    const dy = y - o.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) continue;

    // Le flocon n'est poussé que s'il se trouve **sur** le front, pas partout dedans :
    // une onde est un anneau, pas une explosion.
    const ecart = Math.abs(distance - o.rayon);
    if (ecart > 90) continue;

    const surLeFront = 1 - ecart / 90;
    const puissance = surLeFront * o.vie * o.force * 260;
    sortie.x += (dx / distance) * puissance;
    sortie.y += (dy / distance) * puissance;
  }
}
