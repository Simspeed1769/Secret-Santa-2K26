import 'server-only';

/** Expurgation des solutions.
 *
 *  Un jour déverrouillé peut être lu, mais sa *solution* n'a rien à faire dans le
 *  navigateur : sinon il suffit d'ouvrir l'inspecteur pour connaître la bonne réponse
 *  avant de cliquer. La correction se fait donc côté serveur
 *  (`POST /api/days/[day]/answer`), et ce module garantit que rien ne fuit en amont.
 *
 *  Toute nouvelle forme de contenu portant une solution doit être ajoutée ici. */

import type { DayType, GamePayload, PayloadPublic, QuizPayload } from '@/lib/types';

export function redact(type: DayType, payload: unknown): PayloadPublic {
  if (type === 'quiz') {
    const { answerIndex: _a, explanation: _e, ...reste } = payload as QuizPayload;
    return reste;
  }

  if (type === 'game') {
    const jeu = payload as GamePayload;
    if (!jeu.config) return jeu;
    const { answer: _r, solution: _s, ...config } = jeu.config as Record<string, unknown>;
    return { ...jeu, config };
  }

  return payload as PayloadPublic;
}
