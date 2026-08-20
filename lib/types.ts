/** Types partagés client / serveur. Aucun contenu de jour n'est décrit en dur ici :
 *  le payload vit dans Firestore (règle 2 de CLAUDE.md). */

export type DayType = 'quiz' | 'game' | 'info' | 'challenge';

/** `locked` = jour futur, le navigateur n'en connaît rien d'autre que le numéro. */
export type DayStatus = 'locked' | 'today' | 'open';

/** Document `days/{day}` — lu uniquement par le SDK Admin, côté serveur. */
export interface DayDoc {
  day: number;
  type: DayType;
  payload: QuizPayload | InfoPayload | GamePayload | ChallengePayload;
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
export type PayloadPublic = QuizPayloadPublic | InfoPayload | GamePayload | ChallengePayload;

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
