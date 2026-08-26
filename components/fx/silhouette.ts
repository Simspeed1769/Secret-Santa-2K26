/** La silhouette du traîneau — dessinée trait par trait sur le canvas.
 *
 *  Aucune image, aucun personnage, aucun visage : une ombre découpée, telle qu'on la
 *  verrait passer devant la lune. Le module ne connaît ni le temps ni la trajectoire ;
 *  il sait seulement dessiner un attelage à l'origine, museau vers +x.
 */

/** Un renne au galop. Origine au centre du corps, le museau vers +x. */
function renne(ctx: CanvasRenderingContext2D, phase: number): void {
  // Corps
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 5.4, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Encolure et tête, d'un seul tenant : c'est la ligne qui fait le renne.
  ctx.beginPath();
  ctx.moveTo(7.5, -3.8);
  ctx.quadraticCurveTo(13.6, -7.4, 15.6, -11.6);
  ctx.quadraticCurveTo(17, -15, 21, -14.4);
  ctx.quadraticCurveTo(23.4, -14, 21.6, -11.4);
  ctx.quadraticCurveTo(19, -8.6, 17, -5.2);
  ctx.quadraticCurveTo(13.6, -1.2, 9.6, 0.4);
  ctx.closePath();
  ctx.fill();

  // Bois : trois branches par côté, asymétriques.
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(16.4, -12.8);
  ctx.lineTo(14.8, -19.4);
  ctx.lineTo(11.2, -22);
  ctx.moveTo(15.4, -16.6);
  ctx.lineTo(19, -19.4);
  ctx.moveTo(18.2, -12.2);
  ctx.lineTo(19.6, -17.6);
  ctx.lineTo(23, -19.2);
  ctx.moveTo(19, -14.8);
  ctx.lineTo(22.6, -15.4);
  ctx.stroke();

  // Queue
  ctx.beginPath();
  ctx.moveTo(-11, -2.6);
  ctx.quadraticCurveTo(-15.4, -5.4, -14.6, -8.6);
  ctx.quadraticCurveTo(-12.2, -6, -9.6, -4.4);
  ctx.closePath();
  ctx.fill();

  // Pattes : deux paires en opposition de phase, jamais alignées.
  const av = Math.sin(phase) * 0.46;
  const ar = Math.sin(phase + Math.PI * 0.85) * 0.46;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  // avant
  ctx.moveTo(6.5, 2.6);
  ctx.lineTo(6.5 + Math.sin(av) * 11, 2.6 + Math.cos(av) * 11);
  ctx.moveTo(4.2, 3);
  ctx.lineTo(4.2 + Math.sin(av - 0.55) * 10, 3 + Math.cos(av - 0.55) * 10);
  // arrière
  ctx.moveTo(-6.5, 2.6);
  ctx.lineTo(-6.5 + Math.sin(ar) * 11, 2.6 + Math.cos(ar) * 11);
  ctx.moveTo(-8.6, 2.8);
  ctx.lineTo(-8.6 + Math.sin(ar + 0.5) * 10, 2.8 + Math.cos(ar + 0.5) * 10);
  ctx.stroke();
}

/** Le traîneau et son conducteur, de dos. Aucun visage, jamais. */
function traineau(ctx: CanvasRenderingContext2D): void {
  // Coque : dossier haut à l'arrière, plancher qui file vers l'avant.
  ctx.beginPath();
  ctx.moveTo(-25, 5);
  ctx.quadraticCurveTo(-27.5, -3, -25, -9.5);
  ctx.quadraticCurveTo(-22.5, -14.5, -17.5, -12);
  ctx.quadraticCurveTo(-14, -10, -10.5, -6.5);
  ctx.lineTo(2, -1.5);
  ctx.quadraticCurveTo(5, -0.4, 4.4, 2);
  ctx.quadraticCurveTo(3.4, 5, -1, 5.4);
  ctx.closePath();
  ctx.fill();

  // Patin, avec la volute avant caractéristique.
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26.5, 7.6);
  ctx.lineTo(3, 7.6);
  ctx.quadraticCurveTo(9.5, 7.6, 9.8, 3.4);
  ctx.quadraticCurveTo(9.9, 0.6, 7.2, 1.4);
  ctx.stroke();

  // Montants entre la coque et le patin.
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-20, 5);
  ctx.lineTo(-20, 7.6);
  ctx.moveTo(-8, 3.4);
  ctx.lineTo(-8, 7.6);
  ctx.stroke();

  // Hotte, calée contre le dossier.
  ctx.beginPath();
  ctx.ellipse(-20.5, -14.5, 6.4, 5.6, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Conducteur de dos : épaules, tête, bonnet à pointe retombante.
  ctx.beginPath();
  ctx.moveTo(-10.5, -7);
  ctx.quadraticCurveTo(-9.5, -14, -5.5, -15.5);
  ctx.quadraticCurveTo(-2.5, -16.6, -1.5, -13.5);
  ctx.quadraticCurveTo(-1, -10, -3, -6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(-4.6, -19.2, 3.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-8.2, -20.4);
  ctx.quadraticCurveTo(-8.8, -24.6, -12.4, -26.4);
  ctx.quadraticCurveTo(-16.2, -28.2, -18.4, -26.4);
  ctx.quadraticCurveTo(-15.4, -25.2, -12.6, -23);
  ctx.quadraticCurveTo(-10.4, -21.2, -9.6, -19.6);
  ctx.closePath();
  ctx.fill();

  // Le pompon du bonnet.
  ctx.beginPath();
  ctx.arc(-19, -26.6, 2.1, 0, Math.PI * 2);
  ctx.fill();
}

/** L'attelage complet, origine au centre, museau du renne de tête vers +x. */
export function attelage(ctx: CanvasRenderingContext2D, phase: number): void {
  // Guides : deux fils tendus du traîneau aux rennes.
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(2, -1);
  ctx.quadraticCurveTo(24, -6, 44, -10);
  ctx.moveTo(2, 1.4);
  ctx.quadraticCurveTo(26, -2, 46, -7.4);
  ctx.stroke();

  traineau(ctx);

  ctx.save();
  ctx.translate(30, -1);
  renne(ctx, phase);
  ctx.restore();

  ctx.save();
  ctx.translate(66, -4);
  ctx.scale(0.96, 0.96);
  renne(ctx, phase + Math.PI * 0.6);
  ctx.restore();
}


/** **Le traîneau garé**, près du chalet, dès le premier soir.
 *
 *  Le traîneau passait dans le ciel toutes les deux minutes et se ratait : on
 *  levait les yeux une seconde trop tard, et il n'était jamais là quand on
 *  regardait. Une présence qui ne se laisse voir que par chance n'est pas une
 *  présence.
 *
 *  Celui-ci est **posé**, en permanence, et visible de loin. Il ne dit pas « il
 *  vient de passer », il dit **où l'on va** — c'est le même rôle que le chalet,
 *  et c'est pour cela qu'il est à côté. Il s'animera au 24 : c'est de là qu'il
 *  repart.
 *
 *  Les rennes sont **dételés** et posés côte à côte : c'est ce qui distingue un
 *  attelage à l'arrêt d'un attelage figé en plein vol. Les
 *  guides pendent au lieu d'être tendus, pour la même raison — une corde tendue
 *  sur un traîneau immobile est une contradiction que l'œil relève sans savoir
 *  la nommer.
 *
 *  Le galop est à `phase` fixe : les pattes sont posées, pas suspendues. */
export function traineauGare(ctx: CanvasRenderingContext2D): void {
  // Les guides, détachés : ils tombent du brancard dans la neige.
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(2, -1);
  ctx.quadraticCurveTo(12, 5, 19, 7.2);
  ctx.moveTo(2, 1.4);
  ctx.quadraticCurveTo(11, 6.4, 16, 7.6);
  ctx.stroke();

  traineau(ctx);

  // Les deux rennes, à l'arrêt et écartés du traîneau. `PATTES_POSEES` place les
  // quatre pattes au sol : au galop, deux d'entre elles sont en l'air, et un
  // animal en l'air au-dessus de la neige flotte.
  const PATTES_POSEES = Math.PI / 2;

  ctx.save();
  ctx.translate(40, 1);
  renne(ctx, PATTES_POSEES);
  ctx.restore();

  ctx.save();
  // Assez ecarte pour que la tete du second degage la croupe du premier : a
  // trente pixels d'intervalle il paraissait decapite.
  ctx.translate(86, 3);
  ctx.scale(0.94, 0.94);
  // **Côte à côte, tous deux tournés du même côté.** Le second était retourné,
  // au motif que deux animaux regardant dans la même direction se lisent comme un
  // motif répété. À l'écran, ils se retrouvaient museau contre museau — deux
  // bêtes qui se font face racontent une scène qu'on n'a pas voulu raconter.
  // Ce qui les distingue suffit sans cela : la phase du galop, la taille, et le
  // léger décalage vertical qui les met l'un derrière l'autre.
  renne(ctx, PATTES_POSEES + 0.9);
  ctx.restore();
}
