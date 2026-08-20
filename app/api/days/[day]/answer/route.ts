import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { getServerClock, isUnlocked } from '@/lib/server/advent';
import { getSessionUser, unauthorized } from '@/lib/server/auth';
import { recalculer } from '@/lib/server/progression';
import type { DayDoc, QuizPayload, QuizVerdict } from '@/lib/types';

/** Correction d'un quiz.
 *
 *  Le navigateur envoie l'index qu'il a choisi et ne sait rien de plus : c'est ici,
 *  et seulement ici, qu'on décide si c'est juste. La solution et l'explication ne
 *  partent qu'en réponse à un choix déjà fait — jamais avant.
 *
 *  Mêmes verrous que partout : session, horloge serveur, jour déverrouillé. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ day: string }> },
): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const day = Number((await params).day);
  const clock = await getServerClock();

  if (!isUnlocked(day, clock.currentDay)) {
    return Response.json({ error: 'locked' }, { status: 403 });
  }

  let choice: number;
  try {
    const body = (await request.json()) as { choice?: unknown };
    if (typeof body.choice !== 'number' || !Number.isInteger(body.choice)) {
      return Response.json({ error: 'bad_choice' }, { status: 400 });
    }
    choice = body.choice;
  } catch {
    return Response.json({ error: 'bad_choice' }, { status: 400 });
  }

  const db = adminDb();
  const snapshot = await db.collection('days').doc(String(day)).get();
  if (!snapshot.exists) return Response.json({ error: 'not_found' }, { status: 404 });

  const doc = snapshot.data() as DayDoc;
  if (doc.type !== 'quiz') {
    return Response.json({ error: 'not_a_quiz' }, { status: 400 });
  }

  const quiz = doc.payload as QuizPayload;
  if (choice < 0 || choice >= quiz.choices.length) {
    return Response.json({ error: 'bad_choice' }, { status: 400 });
  }

  const points = quiz.points ?? 10;
  const progressRef = db.collection('users').doc(user.uid).collection('progress').doc(String(day));
  const progress = await progressRef.get();
  const dejaRepondu = progress.exists && progress.get('completedAt') != null;

  // On ne répond qu'une fois. Sinon il suffirait de rejouer la requête jusqu'à
  // tomber juste — et le score ne voudrait plus rien dire.
  const retenu = dejaRepondu ? ((progress.get('choice') as number | null) ?? -1) : choice;
  const correct = retenu === quiz.answerIndex;
  const score = correct ? points : 0;

  if (!dejaRepondu) {
    // La progression est écrite ici : le client n'a pas à nous rappeler qu'il a
    // terminé, et ne peut donc pas s'attribuer un score qu'il n'a pas obtenu.
    await progressRef.set(
      { day, completedAt: FieldValue.serverTimestamp(), score, choice },
      { merge: true },
    );
  }

  if (!dejaRepondu) await recalculer(user.uid, clock.currentDay);

  const verdict: QuizVerdict = {
    correct,
    answerIndex: quiz.answerIndex,
    explanation: quiz.explanation,
    points,
    score,
  };

  return Response.json(verdict, { headers: { 'Cache-Control': 'no-store' } });
}
