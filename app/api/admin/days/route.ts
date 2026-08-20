import { adminDb } from '@/lib/firebase/admin';
import { getSessionUser, interdit, unauthorized } from '@/lib/server/auth';
import { LAST_DAY } from '@/lib/server/advent';
import type { DayDoc, DayType } from '@/lib/types';

/** Saisie des vingt-quatre contenus, sans toucher au code.
 *
 *  C'est la seule route qui renvoie les payloads **complets**, solutions comprises :
 *  celui qui écrit les questions doit forcément voir les réponses. Elle est donc
 *  fermée à tout le monde sauf aux administrateurs, et elle répond 404 aux autres —
 *  on ne confirme pas l'existence d'une porte qu'on ne peut pas ouvrir.
 *
 *  Aucune notion de date ici : un administrateur prépare le 24 décembre le 3 novembre.
 *  Les verrous de date restent l'affaire des routes de jeu. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const TYPES: DayType[] = ['quiz', 'game', 'info', 'challenge'];

export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  if (!user.admin) return interdit();

  const snapshot = await adminDb().collection('days').get();
  const parJour = new Map(snapshot.docs.map((d) => [Number(d.id), d.data() as DayDoc]));

  // On renvoie les vingt-quatre cases, même celles qui n'existent pas encore :
  // l'écran de saisie doit montrer les trous, pas les cacher.
  const jours = Array.from({ length: LAST_DAY }, (_, i) => {
    const day = i + 1;
    return parJour.get(day) ?? { day, type: 'info' as DayType, payload: { title: '', body: '' } };
  });

  return Response.json({ jours }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  if (!user.admin) return interdit();

  let corps: { day?: unknown; type?: unknown; payload?: unknown };
  try {
    corps = (await request.json()) as typeof corps;
  } catch {
    return Response.json({ error: 'corps_illisible' }, { status: 400 });
  }

  const day = Number(corps.day);
  if (!Number.isInteger(day) || day < 1 || day > LAST_DAY) {
    return Response.json({ error: 'jour_invalide' }, { status: 400 });
  }
  if (!TYPES.includes(corps.type as DayType)) {
    return Response.json({ error: 'type_invalide' }, { status: 400 });
  }
  if (typeof corps.payload !== 'object' || corps.payload === null || Array.isArray(corps.payload)) {
    return Response.json({ error: 'payload_invalide' }, { status: 400 });
  }

  const doc: DayDoc = {
    day,
    type: corps.type as DayType,
    payload: corps.payload as DayDoc['payload'],
  };

  await adminDb().collection('days').doc(String(day)).set(doc);

  return Response.json({ ok: true, day }, { headers: { 'Cache-Control': 'no-store' } });
}
