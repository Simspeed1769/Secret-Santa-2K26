import 'server-only';

/** Expurgation des solutions.
 *
 *  Un jour déverrouillé peut être lu, mais sa *solution* n'a rien à faire dans le
 *  navigateur : sinon il suffit d'ouvrir l'inspecteur pour connaître la bonne réponse
 *  avant de cliquer. La correction se fait donc côté serveur
 *  (`POST /api/days/[day]/answer`), et ce module garantit que rien ne fuit en amont.
 *
 *  Toute nouvelle forme de contenu portant une solution doit être ajoutée ici. */

import type {
  DayType,
  GamePayload,
  PayloadPublic,
  QuizPayload,
  Slide,
  StoryPayload,
} from '@/lib/types';

/** Les clés qui portent une solution, quel que soit le jeu qui les emploie.
 *  `mots` et `grilles` viennent du contenu repris à l'édition précédente. */
const CLES_SOLUTION = ['answer', 'solution', 'answers', 'mots', 'mot', 'grilles', 'grille'];

function expurgerConfig(config: Record<string, unknown> | undefined) {
  if (!config) return undefined;
  const propre: Record<string, unknown> = {};
  for (const [cle, valeur] of Object.entries(config)) {
    if (!CLES_SOLUTION.includes(cle)) propre[cle] = valeur;
  }
  return propre;
}

/** Une diapositive expurgée.
 *
 *  Le sondage perd son `correctIndex` — sans quoi la bonne réponse se lit dans
 *  l'inspecteur avant même d'avoir cliqué. Le jeu perd les données qui contiennent
 *  sa solution. Tout le reste passe : les visuels, les libellés, les questions. */
function expurgerSlide(slide: Slide): Slide {
  if (slide.type === 'poll') {
    const { correctIndex: _c, ...reste } = slide;
    return reste as Slide;
  }
  if (slide.type === 'jeu') {
    const config = expurgerConfig(slide.config);
    return { ...slide, ...(config && Object.keys(config).length ? { config } : { config: undefined }) };
  }
  return slide;
}

export function redact(type: DayType, payload: unknown): PayloadPublic {
  if (type === 'story') {
    const story = payload as StoryPayload;
    return { ...story, slides: story.slides.map(expurgerSlide) } as PayloadPublic;
  }

  if (type === 'quiz') {
    const { answerIndex: _a, explanation: _e, ...reste } = payload as QuizPayload;
    return reste;
  }

  if (type === 'game') {
    const jeu = payload as GamePayload;
    if (!jeu.config) return jeu;
    return { ...jeu, config: expurgerConfig(jeu.config) };
  }

  return payload as PayloadPublic;
}
