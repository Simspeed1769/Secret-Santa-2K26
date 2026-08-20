'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '@/components/auth/AuthProvider';
import Colonne from '@/components/ui/Colonne';
import { apiFetch } from '@/lib/firebase/client';
import { JEUX } from '@/lib/games/registry';
import { SPRING } from '@/lib/motion';
import type { DayDoc, DayType } from '@/lib/types';

/** Le payload en cours d'édition est un sac de champs : le formulaire est générique,
 *  et c'est le serveur qui valide la forme au moment de l'enregistrement. */
interface JourEdition {
  day: number;
  type: DayType;
  payload: Record<string, unknown>;
}

/** Saisie des vingt-quatre contenus.
 *
 *  Réservée aux administrateurs — la revendication vit dans le jeton, et la route
 *  répond 404 aux autres. C'est le seul écran qui montre les solutions, puisque
 *  celui qui écrit les questions doit forcément voir les réponses.
 *
 *  Aucune date ici : on prépare le 24 décembre au mois de novembre. */

const TYPES: Array<{ cle: DayType; nom: string }> = [
  { cle: 'quiz', nom: 'Quiz' },
  { cle: 'info', nom: 'Le saviez-vous' },
  { cle: 'challenge', nom: 'Défi' },
  { cle: 'game', nom: 'Jeu' },
];

type Champ = { cle: string; libelle: string; long?: boolean };

/** Les champs attendus par type. Ajouter un type de contenu, c'est ajouter une ligne. */
const CHAMPS: Record<DayType, Champ[]> = {
  // La story se compose de diapositives, pas de champs : elle s'édite ailleurs.
  story: [{ cle: 'title', libelle: 'Titre de la journée' }],
  quiz: [
    { cle: 'question', libelle: 'Question', long: true },
    { cle: 'explanation', libelle: 'Explication, affichée après la réponse', long: true },
  ],
  info: [
    { cle: 'title', libelle: 'Titre' },
    { cle: 'body', libelle: 'Texte', long: true },
  ],
  challenge: [
    { cle: 'title', libelle: 'Titre' },
    { cle: 'brief', libelle: 'Ce qu’on demande', long: true },
  ],
  game: [
    { cle: 'title', libelle: 'Titre' },
    { cle: 'instructions', libelle: 'Consigne', long: true },
  ],
};

function Etiquette({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-1.5 block text-[11.5px] uppercase tracking-[0.16em] text-givre">
      {children}
    </span>
  );
}

const champClasses =
  'w-full rounded-[12px] border border-neige/12 bg-neige/5 px-3 py-2.5 text-[15px] text-neige outline-none transition-colors focus:border-or/45';

export default function Admin() {
  const { user, loading } = useAuth();
  const [jours, setJours] = useState<JourEdition[] | null>(null);
  const [ouvert, setOuvert] = useState<number | null>(null);
  const [etat, setEtat] = useState<'repos' | 'chargement' | 'refus' | 'erreur'>('chargement');
  const [enregistre, setEnregistre] = useState<number | null>(null);

  const charger = useCallback(async () => {
    setEtat('chargement');
    try {
      const res = await apiFetch('/api/admin/days');
      if (res.status === 404) return setEtat('refus');
      if (!res.ok) return setEtat('erreur');
      const { jours: recus } = (await res.json()) as { jours: DayDoc[] };
      setJours(recus.map((j) => ({ ...j, payload: j.payload as unknown as Record<string, unknown> })));
      setEtat('repos');
    } catch {
      setEtat('erreur');
    }
  }, []);

  useEffect(() => {
    if (!loading && user) void charger();
  }, [loading, user, charger]);

  const modifier = (day: number, transformer: (d: JourEdition) => JourEdition) => {
    setJours((liste) => liste?.map((j) => (j.day === day ? transformer(j) : j)) ?? null);
  };

  const enregistrer = async (jour: JourEdition) => {
    try {
      const res = await apiFetch('/api/admin/days', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(jour),
      });
      if (!res.ok) return setEtat('erreur');
      setEnregistre(jour.day);
      window.setTimeout(() => setEnregistre(null), 2200);
    } catch {
      setEtat('erreur');
    }
  };

  if (loading || etat === 'chargement') {
    return (
      <main className="relative z-10 grid min-h-dvh place-items-center">
        <p className="text-[15px] text-givre">Chargement…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="relative z-10 grid min-h-dvh place-items-center px-6">
        <p className="max-w-[40ch] text-center text-[15px] text-givre">
          Connectez-vous depuis la page d&apos;accueil pour accéder à la saisie.
        </p>
      </main>
    );
  }

  if (etat === 'refus') {
    return (
      <main className="relative z-10 grid min-h-dvh place-items-center px-6">
        <p className="text-[15px] text-givre">Page introuvable.</p>
      </main>
    );
  }

  return (
    <main className="relative z-10 min-h-dvh py-10">
      <Colonne className="flex flex-col gap-6">
        <header>
          <p className="font-display text-[11.5px] uppercase tracking-[0.34em] text-or/85">
            Administration
          </p>
          <h1 className="mt-2 font-display text-[30px] leading-tight text-neige">
            Les vingt-quatre contenus
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-givre">
            Chaque case est enregistrée séparément. Rien n&apos;est publié avant sa date :
            les verrous restent l&apos;affaire du serveur.
          </p>
        </header>

        {etat === 'erreur' && (
          <p role="status" className="text-[14px] text-rouge-clair">
            L&apos;enregistrement a échoué. Réessayez.
          </p>
        )}

        <div className="flex flex-col gap-2">
          {jours?.map((jour) => {
            const estOuvert = ouvert === jour.day;
            const payload = jour.payload;
            const titre =
              (payload.title as string) || (payload.question as string) || 'Sans titre';

            return (
              <div
                key={jour.day}
                className="overflow-hidden rounded-[16px] border border-neige/10 bg-neige/[0.03]"
              >
                <button
                  type="button"
                  onClick={() => setOuvert(estOuvert ? null : jour.day)}
                  aria-expanded={estOuvert}
                  className="flex min-h-[60px] w-full items-center gap-3 px-4 text-left"
                >
                  <span className="w-7 shrink-0 text-center font-display text-[17px] texte-or tabular-nums">
                    {jour.day}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] text-neige">{titre}</span>
                    <span className="block text-[12px] text-givre">
                      {TYPES.find((t) => t.cle === jour.type)?.nom}
                    </span>
                  </span>
                  {enregistre === jour.day && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={SPRING.pop}
                      className="shrink-0 text-[12px] texte-or"
                    >
                      enregistré
                    </motion.span>
                  )}
                  <motion.span
                    aria-hidden
                    animate={{ rotate: estOuvert ? 180 : 0 }}
                    transition={SPRING.micro}
                    className="shrink-0 text-givre"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {estOuvert && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="flex flex-col gap-4 border-t border-neige/[0.08] px-4 py-4"
                    >
                      <label className="block">
                        <Etiquette>Type</Etiquette>
                        <select
                          value={jour.type}
                          onChange={(e) =>
                            modifier(jour.day, (j) => ({
                              ...j,
                              type: e.target.value as DayType,
                              payload: {},
                            }))
                          }
                          className={champClasses}
                        >
                          {TYPES.map((t) => (
                            <option key={t.cle} value={t.cle} className="bg-nuit-2">
                              {t.nom}
                            </option>
                          ))}
                        </select>
                      </label>

                      {CHAMPS[jour.type].map((champ) => (
                        <label key={champ.cle} className="block">
                          <Etiquette>{champ.libelle}</Etiquette>
                          {champ.long ? (
                            <textarea
                              rows={4}
                              value={(payload[champ.cle] as string) ?? ''}
                              onChange={(e) =>
                                modifier(jour.day, (j) => ({
                                  ...j,
                                  payload: { ...j.payload, [champ.cle]: e.target.value },
                                }))
                              }
                              className={`${champClasses} resize-y leading-relaxed`}
                            />
                          ) : (
                            <input
                              value={(payload[champ.cle] as string) ?? ''}
                              onChange={(e) =>
                                modifier(jour.day, (j) => ({
                                  ...j,
                                  payload: { ...j.payload, [champ.cle]: e.target.value },
                                }))
                              }
                              className={champClasses}
                            />
                          )}
                        </label>
                      ))}

                      {jour.type === 'quiz' && (
                        <div>
                          <Etiquette>Réponses — cochez la bonne</Etiquette>
                          <div className="flex flex-col gap-2">
                            {[0, 1, 2, 3].map((i) => (
                              <div key={i} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    modifier(jour.day, (j) => ({
                                      ...j,
                                      payload: { ...j.payload, answerIndex: i },
                                    }))
                                  }
                                  aria-label={`Bonne réponse : proposition ${i + 1}`}
                                  aria-pressed={(payload.answerIndex as number) === i}
                                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${
                                    (payload.answerIndex as number) === i
                                      ? 'border-or/70 bg-or/15 text-or'
                                      : 'border-neige/12 text-givre'
                                  }`}
                                >
                                  {(payload.answerIndex as number) === i ? (
                                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                                      <path d="m4 12 5 5L20 6" />
                                    </svg>
                                  ) : (
                                    <span className="h-2.5 w-2.5 rounded-full bg-neige/20" />
                                  )}
                                </button>
                                <input
                                  value={((payload.choices as string[]) ?? [])[i] ?? ''}
                                  onChange={(e) =>
                                    modifier(jour.day, (j) => {
                                      const choix = [...((j.payload.choices as string[]) ?? ['', '', '', ''])];
                                      choix[i] = e.target.value;
                                      return { ...j, payload: { ...j.payload, choices: choix } };
                                    })
                                  }
                                  className={champClasses}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {jour.type === 'quiz' && (
                        <label className="block">
                          <Etiquette>Points</Etiquette>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={(payload.points as number) ?? 10}
                            onChange={(e) =>
                              modifier(jour.day, (j) => ({
                                ...j,
                                payload: { ...j.payload, points: Number(e.target.value) },
                              }))
                            }
                            className={champClasses}
                          />
                        </label>
                      )}

                      {jour.type === 'game' && (
                        <label className="block">
                          <Etiquette>Module de jeu</Etiquette>
                          <select
                            value={(payload.key as string) ?? ''}
                            onChange={(e) =>
                              modifier(jour.day, (j) => ({
                                ...j,
                                payload: { ...j.payload, key: e.target.value },
                              }))
                            }
                            className={champClasses}
                          >
                            <option value="" className="bg-nuit-2">
                              Carte de lecture, sans jeu
                            </option>
                            {Object.keys(JEUX).map((cle) => (
                              <option key={cle} value={cle} className="bg-nuit-2">
                                {cle}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}

                      <motion.button
                        type="button"
                        onClick={() => void enregistrer(jour)}
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING.micro}
                        className="h-[50px] rounded-[12px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
                      >
                        Enregistrer la case {jour.day}
                      </motion.button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </Colonne>
    </main>
  );
}
