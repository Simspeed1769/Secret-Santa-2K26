/** Le contrat du moteur de jeux.
 *
 *  Un jeu est un composant, rien de plus : quatre entrées, un score en sortie.
 *  Il ne connaît **ni Firebase, ni la date, ni le réseau, ni le numéro du jour**.
 *  C'est ce qui permet de l'écrire seul, de le tester seul, et de le remplacer seul.
 *
 *  Voir la section « Le moteur de jeux » de CLAUDE.md. */

export type Difficulte = 'facile' | 'normal' | 'difficile';

export interface GameProps {
  /** Score final, 0–100. Borné ici, re-borné par le serveur. */
  onComplete: (score: number) => void;
  /** L'utilisateur abandonne : on referme sans rien enregistrer. */
  onQuit: () => void;
  difficulty: Difficulte;
  reducedMotion: boolean;
  muted: boolean;
}

export type GameComponent = React.ComponentType<GameProps>;

/** Le nom affiché d'une difficulté.
 *
 *  Ici et nulle part ailleurs : quatre jeux en tenaient chacun sa copie, et l'un
 *  d'eux aurait fini par écrire « Moyen ». */
export const LIBELLES_DIFFICULTE: Record<Difficulte, string> = {
  facile: 'Facile',
  normal: 'Normal',
  difficile: 'Difficile',
};

/** Borne unique du score, côté client. Le serveur applique la même. */
export function bornerScore(valeur: number): number {
  if (!Number.isFinite(valeur)) return 0;
  return Math.max(0, Math.min(100, Math.round(valeur)));
}
