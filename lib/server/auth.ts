import 'server-only';

/** Vérification du jeton d'identité Firebase sur chaque route API.
 *  Aucune route ne lit de contenu sans être passée par ici. */

import { adminAuth } from '@/lib/firebase/admin';

export interface SessionUser {
  uid: string;
  email: string | null;
  /** Revendication personnalisée posée par le script de seed ou par la console Firebase.
   *  Elle vit dans le jeton, donc elle est signée : le client ne peut pas se l'attribuer. */
  admin: boolean;
}

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;

  const token = header.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email ?? null, admin: decoded.admin === true };
  } catch {
    // Jeton expiré, malformé ou signé par un autre projet : traité comme une absence de session.
    return null;
  }
}

export function unauthorized(): Response {
  return Response.json({ error: 'unauthenticated' }, { status: 401 });
}

/** Réponse d'une route réservée aux administrateurs.
 *  404 plutôt que 403 : on ne confirme pas l'existence d'une porte qu'on ne peut pas ouvrir. */
export function interdit(): Response {
  return new Response(null, { status: 404 });
}
