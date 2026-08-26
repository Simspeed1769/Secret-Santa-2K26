/** Le châssis des six jeux.
 *
 *  Un jeu n'importe rien d'autre d'ici : s'il lui manque quelque chose, c'est au
 *  châssis de l'apprendre, pas au jeu de l'inventer dans son coin. C'est la seule
 *  règle qui empêche six jeux écrits à six moments différents de diverger.
 *
 *  Les décisions (cadences, seuils, sons, paliers de série) vivent dans
 *  lib/games/grammaire.ts. Ici, il n'y a que les pixels qui les rendent. */

export { default as Chassis } from './Chassis';
export { default as BoutonJeu } from './BoutonJeu';
export { default as Signal } from './Signal';
export { default as EcranConsigne } from './EcranConsigne';
export { default as EcranFin } from './EcranFin';
export { Plateau, Piece } from './Plateau';
