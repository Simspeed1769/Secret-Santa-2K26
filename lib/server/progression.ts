import 'server-only';

/** Agrégats de progression.
 *
 *  Le classement est recalculé **à l'écriture**, pas à la lecture : une page de
 *  classement qui relit la progression de tout le monde ferait, à soixante-dix
 *  joueurs et vingt-quatre jours, plus de mille six cents lectures par affichage.
 *  On tient donc un document `scores/{uid}` que seul le serveur écrit, et le
 *  classement n'est qu'une lecture de collection triée.
 *
 *  Corollaire : ce module est la seule source de vérité sur les points, la série
 *  et les badges. Le navigateur ne calcule rien. */

import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { LAST_DAY } from '@/lib/server/advent';
import type { CleBadge } from '@/lib/badges';

export interface Agregat {
  uid: string;
  displayName: string;
  equipe: string;
  /** Somme des scores validés, 0–2400. */
  total: number;
  /** Nombre de portes terminées. */
  portes: number;
  /** Les jours terminés, triés. */
  jours: number[];
  /** Jours consécutifs terminés, en cours. */
  serie: number;
  meilleureSerie: number;
  badges: CleBadge[];
}

/** La plus longue suite de jours consécutifs terminés qui touche le jour courant.
 *
 *  On tolère un jour de retard : tant qu'on n'a pas ouvert la case du jour, la série
 *  d'hier tient encore. Sans cette tolérance, la série casserait chaque matin au
 *  réveil, ce qui serait absurde. */
function serieEnCours(jours: Set<number>, jourCourant: number): number {
  let depart = jours.has(jourCourant) ? jourCourant : jourCourant - 1;
  if (!jours.has(depart)) return 0;

  let longueur = 0;
  while (depart >= 1 && jours.has(depart)) {
    longueur += 1;
    depart -= 1;
  }
  return longueur;
}

function meilleureSuite(jours: Set<number>): number {
  let meilleure = 0;
  let courante = 0;
  for (let j = 1; j <= LAST_DAY; j += 1) {
    courante = jours.has(j) ? courante + 1 : 0;
    if (courante > meilleure) meilleure = courante;
  }
  return meilleure;
}

/** Recalcule l'agrégat d'un joueur et l'écrit. Appelé après chaque validation. */
export async function recalculer(uid: string, jourCourant: number): Promise<Agregat> {
  const db = adminDb();

  const [profil, progression] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('users').doc(uid).collection('progress').get(),
  ]);

  const terminees = progression.docs.filter((d) => d.get('completedAt') != null);
  const jours = new Set(terminees.map((d) => Number(d.id)));

  const total = terminees.reduce((somme, d) => somme + ((d.get('score') as number) ?? 0), 0);
  const serie = serieEnCours(jours, jourCourant);
  const meilleureSerie = Math.max(meilleureSuite(jours), serie);

  // Les badges tiennent aux faits, pas aux intentions : on les relit entièrement
  // à chaque fois plutôt que d'en accumuler un historique qu'il faudrait réparer.
  const badges: CleBadge[] = [];
  if (jours.size >= 1) badges.push('premiere-porte');
  if (meilleureSerie >= 5) badges.push('assidu');
  if (meilleureSerie >= 12) badges.push('increvable');
  if (terminees.some((d) => ((d.get('score') as number) ?? 0) >= 80)) badges.push('strategie');
  if (terminees.filter((d) => (d.get('choice') as number | undefined) !== undefined && ((d.get('score') as number) ?? 0) > 0).length >= 6) {
    badges.push('sans-faute');
  }
  if (jours.size >= LAST_DAY) badges.push('integrale');

  const agregat: Agregat = {
    uid,
    displayName: (profil.get('displayName') as string) ?? 'Anonyme',
    equipe: (profil.get('equipe') as string) ?? (profil.get('entity') as string) ?? 'Forsides',
    total,
    portes: jours.size,
    // La liste, et pas seulement le compte : c'est elle qui permet de savoir qui a
    // ouvert **la porte du jour**, sans relire la sous-collection de chacun.
    // Vingt-quatre nombres au plus, negligeable a cote de ce qu'on economise.
    jours: [...jours].sort((a, b) => a - b),
    serie,
    meilleureSerie,
    badges,
  };

  await db
    .collection('scores')
    .doc(uid)
    .set({ ...agregat, majAt: FieldValue.serverTimestamp() }, { merge: true });

  return agregat;
}

/** Lit l'agrégat sans le recalculer. Retourne un agrégat vide si le joueur n'a rien fait. */
export async function lireAgregat(uid: string): Promise<Agregat> {
  const doc = await adminDb().collection('scores').doc(uid).get();
  if (!doc.exists) {
    const profil = await adminDb().collection('users').doc(uid).get();
    return {
      uid,
      displayName: (profil.get('displayName') as string) ?? 'Anonyme',
      equipe: (profil.get('equipe') as string) ?? (profil.get('entity') as string) ?? 'Forsides',
      total: 0,
      portes: 0,
      jours: [],
      serie: 0,
      meilleureSerie: 0,
      badges: [],
    };
  }
  const d = doc.data() as Agregat;
  return { ...d, badges: d.badges ?? [] };
}
