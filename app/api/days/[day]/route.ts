import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { getServerClock, isUnlocked } from '@/lib/server/advent';
import { getSessionUser, unauthorized } from '@/lib/server/auth';
import { redact } from '@/lib/server/redact';
import type { DayContent, DayDoc } from '@/lib/types';

/** Le seul endroit de l'application où un contenu de jour est lu.
 *
 *  L'ordre des opérations est délibéré : session, puis horloge, puis verrou, et
 *  **ensuite seulement** Firestore. Le contenu d'un jour verrouillé n'est jamais
 *  chargé en mémoire, donc jamais susceptible de fuiter dans une réponse d'erreur,
 *  une trace de log ou un message de debug.
 *
 *  Et même pour un jour ouvert, la solution est retirée avant l'envoi : la correction
 *  d'un quiz passe par POST /api/days/[day]/answer. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ day: string }> },
): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const day = Number((await params).day);
  const clock = await getServerClock(user.admin);

  if (!isUnlocked(day, clock.currentDay)) {
    return Response.json({ error: 'locked' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }

  const db = adminDb();
  const snapshot = await db.collection('days').doc(String(day)).get();
  if (!snapshot.exists) {
    return Response.json({ error: 'not_found' }, { status: 404 });
  }

  const doc = snapshot.data() as DayDoc;

  // Première ouverture : on horodate côté serveur, sans écraser une progression existante.
  const progressRef = db.collection('users').doc(user.uid).collection('progress').doc(String(day));
  const progress = await progressRef.get();
  if (!progress.exists) {
    await progressRef.set({ day, openedAt: FieldValue.serverTimestamp(), completedAt: null, score: null });
  }

  const body: DayContent = {
    day,
    type: doc.type,
    payload: redact(doc.type, doc.payload),
    done: progress.get('completedAt') != null,
    score: (progress.get('score') as number | null) ?? null,
  };

  return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
