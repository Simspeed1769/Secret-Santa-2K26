import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { getServerClock, isUnlocked } from '@/lib/server/advent';
import { getSessionUser, unauthorized } from '@/lib/server/auth';
import { recalculer } from '@/lib/server/progression';
import type { DayDoc, QuizPayload, QuizVerdict, StoryPayload } from '@/lib/types';

/** Correction d'un quiz.
 *
 *  Le navigateur envoie l'index qu'il a choisi et ne sait rien de plus : c'est ici,
 *  et seulement ici, qu'on décide si c'est juste. La solution et l'explication ne
 *  partent qu'en réponse à un choix déjà fait — jamais avant.
 *
 *  Mêmes verrous que partout : session, horloge serveur, jour déverrouillé. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Correction d'une diapositive de story.
 *
 *  Une journée reprise à l'édition précédente peut porter cinq sondages. Chacun se
 *  répond **une seule fois** : les choix déjà faits sont conservés dans la
 *  progression, et rejouer la requête renvoie le même verdict qu'au premier coup.
 *  Sans cela, il suffirait de boucler jusqu'à tomber juste. */
async function corrigerStory({
  db,
  doc,
  day,
  slide,
  choice,
  uid,
  jourCourant,
}: {
  db: FirebaseFirestore.Firestore;
  doc: DayDoc;
  day: number;
  slide: number | null;
  choice: number;
  uid: string;
  jourCourant: number;
}): Promise<Response> {
  const story = doc.payload as StoryPayload;
  if (slide === null || slide < 0 || slide >= story.slides.length) {
    return Response.json({ error: 'bad_slide' }, { status: 400 });
  }

  const question = story.slides[slide];
  if (question.type !== 'poll') {
    return Response.json({ error: 'not_a_question' }, { status: 400 });
  }
  if (choice < 0 || choice >= question.options.length) {
    return Response.json({ error: 'bad_choice' }, { status: 400 });
  }

  const progressRef = db.collection('users').doc(uid).collection('progress').doc(String(day));
  const progress = await progressRef.get();
  const reponses = (progress.exists ? progress.get('reponses') : null) as
    | Record<string, number>
    | null;

  const dejaFait = reponses?.[String(slide)];
  const retenu = typeof dejaFait === 'number' ? dejaFait : choice;
  const correct = retenu === question.correctIndex;
  const points = question.points ?? 4;

  if (typeof dejaFait !== 'number') {
    // Carte imbriquée, pas un chemin pointé : dans un `set` fusionné, « reponses.3 »
    // créerait un champ dont le nom contient un point au lieu d'entrer dans la carte.
    await progressRef.set(
      { day, reponses: { [slide]: choice }, score: FieldValue.increment(correct ? points : 0) },
      { merge: true },
    );
    await recalculer(uid, jourCourant);
  }

  return Response.json(
    { correct, answerIndex: question.correctIndex, points: correct ? points : 0, score: 0 },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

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

  let choice: number;
  // Index de la diapositive, pour une story. Absent pour un quiz simple.
  let slide: number | null = null;
  try {
    const body = (await request.json()) as { choice?: unknown; slide?: unknown };
    if (typeof body.choice !== 'number' || !Number.isInteger(body.choice)) {
      return Response.json({ error: 'bad_choice' }, { status: 400 });
    }
    choice = body.choice;
    if (typeof body.slide === 'number' && Number.isInteger(body.slide)) slide = body.slide;
  } catch {
    return Response.json({ error: 'bad_choice' }, { status: 400 });
  }

  const db = adminDb();
  const snapshot = await db.collection('days').doc(String(day)).get();
  if (!snapshot.exists) return Response.json({ error: 'not_found' }, { status: 404 });

  const doc = snapshot.data() as DayDoc;

  if (doc.type === 'story') {
    return corrigerStory({ db, doc, day, slide, choice, uid: user.uid, jourCourant: clock.currentDay });
  }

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
