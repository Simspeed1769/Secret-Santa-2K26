import { cookies } from 'next/headers';
import { dayFromParts, getServerClock, horlogeReelle, type ServerClock } from '@/lib/server/advent';
import { getSessionUser, interdit, unauthorized } from '@/lib/server/auth';

/** Le choix du jour, réservé à l'administration.
 *
 *  Poser cette date ne contourne pas la règle 1 : le serveur reste seul juge. Ce
 *  qu'on autorise ici, c'est qu'un porteur de la revendication `admin` — signée
 *  dans son jeton, donc invérifiable à falsifier depuis le navigateur — demande à
 *  l'horloge de se placer un autre jour. `lib/server/advent.ts` refuse le cookie
 *  à tous les autres, en production comme ailleurs.
 *
 *  Comme `/api/admin/days`, la route répond **404** à qui n'est pas
 *  administrateur : on ne confirme pas l'existence d'un outil qu'on ne peut pas
 *  utiliser. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const COOKIE = 'dev_date';

/** Le jour N de décembre de l'année de l'édition. `0` = avant l'ouverture. */
function dateDuJour(jour: number): string | null {
  if (jour === 0) return `${process.env.ADVENT_YEAR ?? 2026}-11-15`;
  if (!Number.isInteger(jour) || jour < 1 || jour > 24) return null;
  return `${process.env.ADVENT_YEAR ?? 2026}-12-${String(jour).padStart(2, '0')}`;
}

export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  if (!user.admin) return interdit();

  const clock = await getServerClock(true);
  return Response.json(clock, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  if (!user.admin) return interdit();

  let jour: number | null;
  try {
    const body = (await request.json()) as { jour?: unknown };
    jour = typeof body.jour === 'number' ? body.jour : null;
  } catch {
    return Response.json({ error: 'bad_body' }, { status: 400 });
  }

  const jar = await cookies();

  // `null` remet l'horloge à l'heure réelle : c'est la sortie de secours, et elle
  // doit rester à un geste.
  if (jour === null) {
    jar.delete(COOKIE);
    // On ne relit pas le cookie qu'on vient de toucher : dans la même requête, le
    // magasin de `next/headers` ne garantit pas de refléter l'écriture. On calcule
    // la réponse, et la requête suivante repartira du cookie.
    return Response.json(horlogeReelle(), { headers: { 'Cache-Control': 'no-store' } });
  }

  const date = dateDuJour(jour);
  if (!date) return Response.json({ error: 'bad_day' }, { status: 400 });

  jar.set(COOKIE, date, { path: '/', httpOnly: false, sameSite: 'lax' });

  const [annee, mois, quantieme] = date.split('-').map(Number);
  return Response.json(
    {
      currentDay: dayFromParts(annee, mois, quantieme),
      date,
      simulated: true,
    } satisfies ServerClock,
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
