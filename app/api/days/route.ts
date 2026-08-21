import { adminDb } from '@/lib/firebase/admin';
import { getServerClock, LAST_DAY } from '@/lib/server/advent';
import { getSessionUser, unauthorized } from '@/lib/server/auth';
import type { CalendarState, DayStatus } from '@/lib/types';

/** État du calendrier : 24 statuts, et rien d'autre.
 *  Ni type, ni titre, ni payload — un jour futur ne doit même pas révéler sa nature. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const clock = await getServerClock(user.admin);

  const progress = await adminDb().collection('users').doc(user.uid).collection('progress').get();
  const completed = new Set(
    progress.docs.filter((doc) => doc.get('completedAt') != null).map((doc) => Number(doc.id)),
  );

  const days = Array.from({ length: LAST_DAY }, (_, index) => {
    const day = index + 1;
    const status: DayStatus = day < clock.currentDay ? 'open' : day === clock.currentDay ? 'today' : 'locked';
    return { day, status, done: completed.has(day) };
  });

  const state: CalendarState = {
    currentDay: clock.currentDay,
    serverDate: clock.date,
    simulated: clock.simulated,
    days,
  };

  return Response.json(state, { headers: { 'Cache-Control': 'no-store' } });
}
