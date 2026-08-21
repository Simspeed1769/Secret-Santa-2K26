import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { getServerClock, isUnlocked } from '@/lib/server/advent';
import { getSessionUser, unauthorized } from '@/lib/server/auth';
import { recalculer } from '@/lib/server/progression';

/** Enregistrement de la progression. Le score vient du client, donc il est borné :
 *  une case ne vaut jamais plus de 100 points, quoi qu'envoie le navigateur. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_SCORE = 100;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ day: string }> },
): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const day = Number((await params).day);
  const clock = await getServerClock(user.admin);

  if (!isUnlocked(day, clock.currentDay)) {
    return Response.json({ error: 'locked' }, { status: 403 });
  }

  let score = 0;
  try {
    const body = (await request.json()) as { score?: unknown };
    if (typeof body.score === 'number' && Number.isFinite(body.score)) {
      score = Math.max(0, Math.min(MAX_SCORE, Math.round(body.score)));
    }
  } catch {
    // Corps absent ou illisible : on valide la case avec un score nul.
  }

  await adminDb()
    .collection('users')
    .doc(user.uid)
    .collection('progress')
    .doc(String(day))
    .set({ day, completedAt: FieldValue.serverTimestamp(), score }, { merge: true });

  await recalculer(user.uid, clock.currentDay);

  return Response.json({ ok: true, day, score }, { headers: { 'Cache-Control': 'no-store' } });
}
