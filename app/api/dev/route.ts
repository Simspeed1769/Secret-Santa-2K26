import { cookies } from 'next/headers';
import { adminDb } from '@/lib/firebase/admin';
import { getSessionUser, unauthorized } from '@/lib/server/auth';

/** Outils du panneau de dev : date simulée et remise à zéro de la progression.
 *
 *  La route entière répond 404 en production. C'est volontairement la première
 *  ligne de chaque handler, avant toute vérification : rien à découvrir ici. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const IS_DEV = process.env.NODE_ENV !== 'production';

export async function POST(request: Request): Promise<Response> {
  if (!IS_DEV) return new Response(null, { status: 404 });

  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const body = (await request.json()) as { action?: string; date?: string };

  switch (body.action) {
    case 'setDate': {
      const jar = await cookies();
      if (!body.date) {
        jar.delete('dev_date');
        return Response.json({ ok: true, date: null });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
        return Response.json({ error: 'bad_date' }, { status: 400 });
      }
      jar.set('dev_date', body.date, { path: '/', httpOnly: false, sameSite: 'lax' });
      return Response.json({ ok: true, date: body.date });
    }

    case 'reset': {
      const progress = adminDb().collection('users').doc(user.uid).collection('progress');
      const snapshot = await progress.get();
      await Promise.all(snapshot.docs.map((doc) => doc.ref.delete()));
      return Response.json({ ok: true, deleted: snapshot.size });
    }

    default:
      return Response.json({ error: 'unknown_action' }, { status: 400 });
  }
}
