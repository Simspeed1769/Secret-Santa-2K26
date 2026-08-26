/** Retour haptique. Volontairement indépendant du bouton mute : le son et la
 *  vibration sont deux canaux distincts, et l'un peut être coupé sans l'autre.
 *  iOS Safari n'implémente pas l'API — les appels y sont simplement sans effet. */

type HapticPattern = 'tap' | 'bref' | 'double' | 'open' | 'success' | 'error' | 'locked';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  /** Effleurement d'un bouton. */
  tap: 8,
  /** Une réussite, dans un jeu : brève. Elle acquiesce, elle ne félicite pas —
   *  c'est la série qui félicite, et elle a son propre motif. */
  bref: 14,
  /** Un échec, dans un jeu : deux coups sourds.
   *
   *  La grammaire des jeux distingue « juste » et « faux » par le **nombre** de
   *  coups, pas par leur force : sur un moteur haptique de téléphone d'entrée de
   *  gamme, l'intensité ne se transmet pas, le rythme si. */
  double: [14, 70, 14],
  /** Ouverture d'une porte : le « clac » puis la résonance. */
  open: [12, 40, 18],
  /** Bonne réponse : deux impulsions montantes. */
  success: [10, 60, 24],
  /** Erreur : une seule impulsion sourde. */
  error: 32,
  /** Porte verrouillée : un frisson bref, presque un refus. */
  locked: [6, 30, 6],
};

export function haptic(pattern: HapticPattern): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Certains navigateurs lèvent si l'utilisateur n'a pas encore interagi. Sans conséquence.
  }
}
