import { adminDb } from '@/lib/firebase/admin';
import { getServerClock } from '@/lib/server/advent';
import { getSessionUser, unauthorized } from '@/lib/server/auth';
import { lireAgregat, recalculer } from '@/lib/server/progression';
import type { ProgressionPersonnelle } from '@/lib/types';

/** La vue d'un joueur sur lui-même : points, série, badges, et sa place.
 *
 *  Le rang est calculé ici plutôt que stocké : il change dès que quelqu'un d'autre
 *  valide une case, et un rang figé dans un document serait faux la moitié du temps.
 *  À soixante-dix joueurs, une lecture de collection coûte moins qu'un index à tenir. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const clock = await getServerClock(user.admin);

  // La série dépend du jour courant : elle vieillit même sans qu'on joue.
  // On la rafraîchit à la lecture pour ne pas afficher la série d'avant-hier.
  const moi = await recalculer(user.uid, clock.currentDay).catch(() => lireAgregat(user.uid));

  const tous = await adminDb().collection('scores').get();
  const lignes = tous.docs
    .map((d) => ({
      uid: d.id,
      total: (d.get('total') as number) ?? 0,
      equipe: (d.get('equipe') as string) ?? 'Forsides',
    }))
    .filter((l) => l.total > 0);

  lignes.sort((a, b) => b.total - a.total);
  const index = lignes.findIndex((l) => l.uid === user.uid);

  // Les équipes se classent à la moyenne : sinon la plus nombreuse gagne d'office.
  const parEquipe = new Map<string, { total: number; membres: number }>();
  for (const l of lignes) {
    const e = parEquipe.get(l.equipe) ?? { total: 0, membres: 0 };
    e.total += l.total;
    e.membres += 1;
    parEquipe.set(l.equipe, e);
  }
  const equipes = [...parEquipe.entries()]
    .map(([equipe, e]) => ({ equipe, moyenne: e.total / e.membres }))
    .sort((a, b) => b.moyenne - a.moyenne);
  const indexEquipe = equipes.findIndex((e) => e.equipe === moi.equipe);

  // Le pouls collectif : combien de portes le cabinet a ouvertes aujourd'hui.
  // Anonyme et sans classement — c'est un chiffre qui dit « vous n'etes pas
  // seul ce soir », pas un palmares. Il se lit sur les agregats deja en main :
  // aucune lecture supplementaire.
  const aujourdhui = tous.docs.filter((d) =>
    ((d.get('jours') as number[] | undefined) ?? []).includes(clock.currentDay),
  ).length;

  const body: ProgressionPersonnelle = {
    total: moi.total,
    portes: moi.portes,
    serie: moi.serie,
    meilleureSerie: moi.meilleureSerie,
    badges: moi.badges,
    equipe: moi.equipe,
    rang: index >= 0 ? index + 1 : null,
    participants: lignes.length,
    rangEquipe: indexEquipe >= 0 ? indexEquipe + 1 : null,
    equipes: equipes.length,
    ouvertesAujourdhui: aujourdhui,
  };

  return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
