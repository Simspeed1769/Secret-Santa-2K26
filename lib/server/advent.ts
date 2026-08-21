import 'server-only';

/** L'horloge fait autorité ici, et nulle part ailleurs.
 *
 *  Le calcul est fait en Europe/Paris via Intl : le serveur Vercel tourne en UTC,
 *  et un `new Date().getDate()` y ouvrirait la case du lendemain dès 23 h à Paris. */

import { cookies } from 'next/headers';

export const ADVENT_YEAR = Number(process.env.ADVENT_YEAR ?? 2026);
export const LAST_DAY = 24;

const TZ = 'Europe/Paris';
const DEV_COOKIE = 'dev_date';
const IS_DEV = process.env.NODE_ENV !== 'production';

const formatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export interface ServerClock {
  /** 0 avant le 1er décembre, 1..24 pendant, 24 après le 24 décembre. */
  currentDay: number;
  /** Date effective au format YYYY-MM-DD (Europe/Paris). */
  date: string;
  /** Vrai uniquement si le panneau de dev a simulé la date. Toujours faux en production. */
  simulated: boolean;
}

/** Découpe une date réelle en composants du calendrier parisien. */
function parisParts(date: Date): { year: number; month: number; day: number } {
  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get('year'), month: get('month'), day: get('day') };
}

export function dayFromParts(year: number, month: number, day: number): number {
  if (year < ADVENT_YEAR) return 0;
  if (year > ADVENT_YEAR) return LAST_DAY; // l'année suivante, tout est ouvert
  if (month < 12) return 0;
  return Math.min(day, LAST_DAY);
}

/** Lit la date simulée.
 *
 *  Deux portes, et deux seulement : le développement local, et un administrateur
 *  authentifié. La seconde n'affaiblit pas la règle 1 — ce n'est pas la date
 *  envoyée par le client qu'on croit, c'est **la revendication signée dans son
 *  jeton** qu'on vérifie avant de bien vouloir lire son cookie. Un joueur
 *  ordinaire qui pose `dev_date` à la main n'obtient rien.
 *
 *  `peutSimuler` vient donc toujours de `getSessionUser()`, jamais du corps d'une
 *  requête. */
async function readDevDate(
  peutSimuler: boolean,
): Promise<{ year: number; month: number; day: number } | null> {
  if (!IS_DEV && !peutSimuler) return null;

  const value = (await cookies()).get(DEV_COOKIE)?.value;
  if (!value) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, y, m, d] = match;
  return { year: Number(y), month: Number(m), day: Number(d) };
}

/** Le point d'entrée unique : aucune route ne calcule la date autrement.
 *
 *  `peutSimuler` : passer `user.admin`, et rien d'autre. */
export async function getServerClock(peutSimuler = false): Promise<ServerClock> {
  const dev = await readDevDate(peutSimuler);
  const parts = dev ?? parisParts(new Date());
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    currentDay: dayFromParts(parts.year, parts.month, parts.day),
    date: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
    simulated: dev !== null,
  };
}

/** L'horloge réelle, sans aucun égard pour le cookie de simulation.
 *
 *  Sert à répondre « voilà où vous en seriez vraiment » après qu'un administrateur
 *  a rendu la main. On ne relit pas le cookie qu'on vient d'effacer : dans une même
 *  requête, le magasin de `next/headers` ne garantit pas de refléter l'écriture. */
export function horlogeReelle(): ServerClock {
  const parts = parisParts(new Date());
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    currentDay: dayFromParts(parts.year, parts.month, parts.day),
    date: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
    simulated: false,
  };
}

/** Un jour est-il ouvrable ? Seule condition acceptée pour servir un contenu. */
export function isUnlocked(day: number, currentDay: number): boolean {
  return Number.isInteger(day) && day >= 1 && day <= LAST_DAY && day <= currentDay;
}
