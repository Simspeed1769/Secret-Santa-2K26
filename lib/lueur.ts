/** Une source de lumière ponctuelle, partagée par la scène.
 *
 *  Même principe que `lib/vent.ts` : un module, une valeur, et tous ceux que ça
 *  regarde s'y accrochent. Ici, ce qui regarde, c'est la neige — un flocon qui
 *  passe près d'une source s'éclaire, et ce simple lien fait qu'un dessin devient
 *  une lampe.
 *
 *  **Ce que ça change dans l'intro.** L'anneau se trace ; sans cela, il se
 *  découvre. C'est un tracé, pas une source : il n'a aucune conséquence sur ce qui
 *  l'entoure. Avec cela, la neige qui tombe devant lui s'allume au passage du
 *  bord d'attaque et s'éteint derrière — et l'anneau cesse d'être un dessin pour
 *  devenir une chose qui éclaire.
 *
 *  Coordonnées **écran**, comme les ondes de choc : la neige est un canevas plein
 *  cadre, elle ne connaît rien d'autre.
 *
 *  Une seule source à la fois, et c'est assez. Deux lampes allumées en même temps
 *  ne se distinguent pas sur des flocons de trois pixels, et la boucle de rendu
 *  paierait une deuxième distance par flocon et par image. */

export const lueur = {
  x: 0,
  y: 0,
  /** Rayon d'influence, en pixels. Au-delà, aucun flocon n'est touché. */
  rayon: 0,
  /** 0 = éteinte. C'est le test qui garde la boucle de neige gratuite quand rien
   *  n'éclaire, c'est-à-dire la quasi-totalité du temps. */
  force: 0,
};

export function poserLueur(x: number, y: number, rayon: number, force: number): void {
  lueur.x = x;
  lueur.y = y;
  lueur.rayon = rayon;
  lueur.force = force;
}

export function eteindreLueur(): void {
  lueur.force = 0;
}
