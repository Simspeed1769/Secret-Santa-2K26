/** La lumière de la scène.
 *
 *  Le 1er décembre, il n'y a que le foyer. Le 24, la guirlande éclaire tout.
 *  Entre les deux, chaque porte terminée allume une ampoule — définitivement.
 *
 *  Une seule valeur commande toute l'ambiance : le nombre de lumières allumées.
 *  Le fond nocturne, l'intensité du foyer et le halo de chaque ampoule s'y
 *  accrochent, ce qui garantit qu'ils ne se contredisent jamais. */

const TOTAL = 24;

type Ecouteur = (nombre: number) => void;

const ecouteurs = new Set<Ecouteur>();
let nombre = 0;

export function lireLumieres(): number {
  return nombre;
}

/** 0 au premier jour, 1 quand tout est allumé. La courbe est volontairement
 *  concave : les premières ampoules se voient beaucoup, les dernières affinent. */
export function intensite(n: number = nombre): number {
  return Math.pow(Math.min(1, Math.max(0, n / TOTAL)), 0.7);
}

export function poserLumieres(n: number): void {
  const borne = Math.min(TOTAL, Math.max(0, Math.round(n)));
  if (borne === nombre) return;
  nombre = borne;
  for (const fn of ecouteurs) fn(nombre);
}

export function abonnerLumieres(fn: Ecouteur): () => void {
  ecouteurs.add(fn);
  fn(nombre);
  return () => ecouteurs.delete(fn);
}

/** Le finale allume tout d'un coup, sans passer par la progression. */
export function toutAllumer(): void {
  poserLumieres(TOTAL);
}
