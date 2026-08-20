import { adminDb } from '@/lib/firebase/admin';
import { getSessionUser, unauthorized } from '@/lib/server/auth';
import type { Classement, LigneClassement, LigneEquipe } from '@/lib/types';

/** Les deux classements : individuel et par équipe.
 *
 *  Seuls les joueurs ayant validé au moins une case y figurent — un classement qui
 *  affiche soixante-dix personnes à zéro point n'est pas un classement, c'est un
 *  trombinoscope. Et les équipes se classent à la **moyenne** par membre, sinon la
 *  plus nombreuse l'emporte quoi qu'elle fasse. */

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const PLAFOND = 50;

export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const scores = await adminDb().collection('scores').get();

  const joueurs = scores.docs
    .map((d) => ({
      uid: d.id,
      displayName: (d.get('displayName') as string) ?? 'Anonyme',
      equipe: (d.get('equipe') as string) ?? 'Forsides',
      total: (d.get('total') as number) ?? 0,
      portes: (d.get('portes') as number) ?? 0,
      serie: (d.get('serie') as number) ?? 0,
    }))
    .filter((j) => j.total > 0)
    // À égalité de points, celui qui a ouvert le moins de portes est devant :
    // il a été plus juste, pas seulement plus assidu.
    .sort((a, b) => b.total - a.total || a.portes - b.portes || a.displayName.localeCompare(b.displayName, 'fr'));

  const individuel: LigneClassement[] = joueurs.slice(0, PLAFOND).map((j, i) => ({
    rang: i + 1,
    displayName: j.displayName,
    equipe: j.equipe,
    total: j.total,
    portes: j.portes,
    serie: j.serie,
    moi: j.uid === user.uid,
  }));

  // Si le joueur n'est pas dans les cinquante premiers, on lui ajoute sa ligne :
  // un classement où l'on ne se trouve pas ne sert à rien.
  const rangPersonnel = joueurs.findIndex((j) => j.uid === user.uid);
  if (rangPersonnel >= PLAFOND) {
    const j = joueurs[rangPersonnel];
    individuel.push({
      rang: rangPersonnel + 1,
      displayName: j.displayName,
      equipe: j.equipe,
      total: j.total,
      portes: j.portes,
      serie: j.serie,
      moi: true,
    });
  }

  const monEquipe = joueurs.find((j) => j.uid === user.uid)?.equipe;

  const agregees = new Map<string, { total: number; membres: number }>();
  for (const j of joueurs) {
    const e = agregees.get(j.equipe) ?? { total: 0, membres: 0 };
    e.total += j.total;
    e.membres += 1;
    agregees.set(j.equipe, e);
  }

  const equipes: LigneEquipe[] = [...agregees.entries()]
    .map(([equipe, e]) => ({
      equipe,
      total: e.total,
      moyenne: Math.round(e.total / e.membres),
      membres: e.membres,
    }))
    .sort((a, b) => b.moyenne - a.moyenne || b.total - a.total)
    .map((e, i) => ({ ...e, rang: i + 1, moi: e.equipe === monEquipe }));

  const body: Classement = { individuel, equipes };
  return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
