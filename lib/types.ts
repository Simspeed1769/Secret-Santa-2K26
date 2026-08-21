/** Types partagés client / serveur. Aucun contenu de jour n'est décrit en dur ici :
 *  le payload vit dans Firestore (règle 2 de CLAUDE.md). */

export type DayType = 'quiz' | 'game' | 'info' | 'challenge' | 'story';

/** `locked` = jour futur, le navigateur n'en connaît rien d'autre que le numéro. */
export type DayStatus = 'locked' | 'today' | 'open';

/** Document `days/{day}` — lu uniquement par le SDK Admin, côté serveur. */
export interface DayDoc {
  day: number;
  type: DayType;
  payload: QuizPayload | InfoPayload | GamePayload | ChallengePayload | StoryPayload;
}

/** Le quiz tel qu'il est stocké : la solution en fait partie. Ce type ne doit jamais
 *  franchir la frontière du serveur — voir lib/server/redact.ts. */
export interface QuizPayload {
  question: string;
  choices: string[];
  answerIndex: number;
  explanation?: string;
  points?: number;
}

/** Le quiz tel que le navigateur le reçoit : sans solution, sans explication. */
export type QuizPayloadPublic = Omit<QuizPayload, 'answerIndex' | 'explanation'>;

/** La réponse du serveur à un choix — la seule source de vérité sur « juste ou faux ». */
export interface QuizVerdict {
  correct: boolean;
  answerIndex: number;
  explanation?: string;
  points: number;
  score: number;
}

export interface InfoPayload {
  title: string;
  body: string;
  image?: string;
}

export interface GamePayload {
  /** Clé du catalogue (lib/games/registry.ts). Absente = carte de lecture simple. */
  key?: string;
  title: string;
  instructions: string;
  config?: Record<string, unknown>;
}

export interface ChallengePayload {
  title: string;
  brief: string;
  deadline?: string;
}

/* -------------------------------------------------------------------- story --- */

/** Le format hérité de l'édition précédente : une journée n'est pas *un* contenu
 *  mais une suite de plein-écrans qu'on fait défiler, à la manière d'une story.
 *
 *  On le reprend tel quel parce qu'il porte le contenu réel du cabinet — des
 *  visuels composés par un graphiste, pas du texte qu'on pourrait remettre en page.
 *  Ce qui change, c'est tout le reste : le rendu, les transitions, les jeux. */
export type SlideType = 'image' | 'video' | 'poll' | 'boost' | 'lien' | 'jeu' | 'choix';

export interface SlideImage {
  type: 'image';
  image: string;
}

export interface SlideVideo {
  type: 'video';
  url: string;
}

/** Question à choix. `correctIndex` ne franchit jamais la frontière du serveur.
 *  `options` porte soit des libellés, soit des visuels (l'ancien « image_quizz »). */
export interface SlidePoll {
  type: 'poll';
  image?: string;
  question: string;
  options: string[];
  visuels?: string[];
  correctIndex: number;
  points: number;
}

/** Le pari de l'édition précédente : doubler la mise avant une épreuve. */
export interface SlideBoost {
  type: 'boost';
  image?: string;
  multiplicateur: number;
}

export interface SlideLien {
  type: 'lien';
  image: string;
  vignette?: string;
  url: string;
}

/** Un jeu du catalogue, monté dans la story. `config` peut contenir une solution :
 *  elle est expurgée comme le reste. */
export interface SlideJeu {
  type: 'jeu';
  key: string;
  image?: string;
  config?: Record<string, unknown>;
}

/** Le joueur choisit son épreuve : chaque option saute à un index de la story. */
export interface SlideChoix {
  type: 'choix';
  image?: string;
  title: string;
  multiplicateur?: number;
  options: { label: string; vers: number }[];
}

export type Slide =
  | SlideImage
  | SlideVideo
  | SlidePoll
  | SlideBoost
  | SlideLien
  | SlideJeu
  | SlideChoix;

export interface StoryPayload {
  title: string;
  slides: Slide[];
}

/** La story telle que le navigateur la reçoit : sans `correctIndex`, sans solution. */
export type SlidePublic =
  | Exclude<Slide, SlidePoll>
  | (Omit<SlidePoll, 'correctIndex'> & { correctIndex?: never });

export interface StoryPayloadPublic {
  title: string;
  slides: SlidePublic[];
}

/** Ce que `GET /api/days` renvoie : un statut, jamais un indice sur le contenu. */
export interface DaySummary {
  day: number;
  status: DayStatus;
  done: boolean;
}

export interface CalendarState {
  /** 0 avant le 1er décembre, 1..24 pendant, 24 après. */
  currentDay: number;
  /** Date serveur en Europe/Paris, format YYYY-MM-DD. Sert au libellé « Encore N jours ». */
  serverDate: string;
  /** Vrai si la date est simulée par le panneau de dev (jamais vrai en production). */
  simulated: boolean;
  days: DaySummary[];
}

/** Ce que `GET /api/days/[day]` renvoie, et seulement pour un jour déverrouillé. */
/** Ce que le navigateur reçoit : les mêmes formes, expurgées de toute solution. */
export type PayloadPublic = QuizPayloadPublic | InfoPayload | GamePayload | ChallengePayload | StoryPayloadPublic;

export interface DayContent {
  day: number;
  type: DayType;
  payload: PayloadPublic;
  done: boolean;
  score: number | null;
}

export interface UserProfile {
  displayName: string;
  entity: 'FR' | 'BE' | 'LU' | 'AF';
  /** L'équipe du classement collectif. À défaut, l'entité fait office d'équipe. */
  equipe?: string;
}

/* ------------------------------------------------- progression et classement --- */

/** Ce que `GET /api/progression` renvoie : la vue d'un joueur sur lui-même. */
export interface ProgressionPersonnelle {
  total: number;
  portes: number;
  serie: number;
  meilleureSerie: number;
  badges: string[];
  equipe: string;
  /** Rang individuel, 1 = premier. `null` si le joueur n'a encore rien validé. */
  rang: number | null;
  participants: number;
  rangEquipe: number | null;
  equipes: number;
  /** Combien de personnes ont ouvert la porte du jour, tous joueurs confondus.
   *  Anonyme et sans classement : « vous n'êtes pas seul ce soir », pas un palmarès. */
  ouvertesAujourdhui: number;
}

export interface LigneClassement {
  rang: number;
  displayName: string;
  equipe: string;
  total: number;
  portes: number;
  serie: number;
  /** Vrai pour la ligne du joueur qui consulte : c'est ce qui permet de la surligner. */
  moi: boolean;
}

export interface LigneEquipe {
  rang: number;
  equipe: string;
  total: number;
  /** Moyenne par membre — sans elle, la plus grosse équipe gagne toujours. */
  moyenne: number;
  membres: number;
  moi: boolean;
}

export interface Classement {
  individuel: LigneClassement[];
  equipes: LigneEquipe[];
}
