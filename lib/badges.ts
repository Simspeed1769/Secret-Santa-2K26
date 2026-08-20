/** Les badges — définis une seule fois, lisibles des deux côtés.
 *
 *  Un badge doit se mériter sans effort d'explication : on le lit, on comprend
 *  pourquoi on l'a. Six suffisent ; au-delà, plus personne ne les regarde.
 *
 *  L'attribution, elle, est calculée côté serveur (lib/server/progression.ts) :
 *  le client reçoit une liste de clés, il ne décide de rien. */

export type CleBadge =
  | 'premiere-porte'
  | 'assidu'
  | 'increvable'
  | 'strategie'
  | 'sans-faute'
  | 'integrale';

export interface Badge {
  cle: CleBadge;
  nom: string;
  /** Ce qu'il faut faire, à la deuxième personne, sans promesse ni exclamation. */
  condition: string;
}

export const BADGES: Badge[] = [
  { cle: 'premiere-porte', nom: 'Le premier pas', condition: 'Ouvrir une première porte.' },
  { cle: 'assidu', nom: 'Assidu', condition: 'Cinq jours consécutifs.' },
  { cle: 'increvable', nom: 'Increvable', condition: 'Douze jours consécutifs.' },
  // Le libellé dit « une case » et non « un jeu » : la progression ne mémorise pas
  // le type d'une case, et le badge doit décrire exactement ce qu'il vérifie.
  { cle: 'strategie', nom: 'Précision', condition: 'Atteindre 80 sur 100 sur une case.' },
  { cle: 'sans-faute', nom: 'Sans faute', condition: 'Répondre juste à six quiz.' },
  { cle: 'integrale', nom: "L'intégrale", condition: 'Ouvrir les vingt-quatre portes.' },
];

export const BADGE_PAR_CLE = new Map(BADGES.map((b) => [b.cle, b]));
