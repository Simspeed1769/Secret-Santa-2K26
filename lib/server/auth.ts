import 'server-only';

/** Vérification du jeton d'identité Firebase sur chaque route API.
 *  Aucune route ne lit de contenu sans être passée par ici. */

import { adminAuth } from '@/lib/firebase/admin';

export interface SessionUser {
  uid: string;
  email: string | null;
}

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;

  const token = header.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email ?? null };
  } catch {
    // Jeton expiré, malformé ou signé par un autre projet : traité comme une absence de session.
    return null;
  }
}

export function unauthorized(): Response {
  return Response.json({ error: 'unauthenticated' }, { status: 401 });
}
