/** Le vacillement d'une flamme — une seule loi pour tout le calendrier.
 *
 *  Les lanternes du sentier et les fenêtres du chalet brûlent du même feu. Si
 *  chacune inventait son clignotement, on verrait deux sources différentes dans
 *  la même scène, et le sentier cesserait de mener au chalet.
 *
 *  **Jamais périodique.** Une opacité qui monte et descend sur une sinusoïde
 *  s'entend comme un métronome au bout de quinze secondes : l'œil attrape la
 *  période, et la flamme devient une ampoule sur un variateur. On somme donc deux
 *  sinusoïdes de fréquences incommensurables — leur rapport est irrationnel, elles
 *  ne se resynchronisent donc jamais — et l'on ajoute une troisième, très lente et
 *  très faible, qui fait respirer l'ensemble.
 *
 *  Trois multiplications et trois sinus par flamme et par frame. À douze flammes,
 *  c'est un coût nul devant une seule ligne de mise en page.
 *
 *  Le résultat vit dans [0,82 ; 1] : une flamme ne s'éteint pas à moitié, elle
 *  tremble. En dessous de 0,8 on ne voit plus un feu, on voit un contact qui
 *  faiblit. */

/** Rapport de fréquences volontairement irrationnel : le nombre d'or. */
const PHI = 1.618033988749;

export function vacillement(secondes: number, phase: number): number {
  const a = Math.sin(secondes * 1.7 + phase);
  const b = Math.sin(secondes * 1.7 * PHI + phase * 2.3);
  const lent = Math.sin(secondes * 0.31 + phase * 0.7);
  return 0.91 + a * 0.045 + b * 0.032 + lent * 0.013;
}

/** La même flamme, mais pour une échelle : une flamme qui vacille change aussi
 *  de taille, et une flamme qui ne change que d'opacité a l'air d'un néon. */
export function respirationFlamme(secondes: number, phase: number): number {
  return 1 + Math.sin(secondes * 2.2 + phase * 1.3) * 0.045;
}
