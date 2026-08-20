'use client';

import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useAudio } from '@/lib/audio/AudioProvider';
import { apiFetch } from '@/lib/firebase/client';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import type { QuizPayloadPublic, QuizVerdict } from '@/lib/types';

/** Le quiz — le type de contenu de référence.
 *
 *  Le navigateur ne connaît pas la bonne réponse : il envoie l'index choisi et attend
 *  le verdict du serveur. C'est plus lent d'un aller-retour, et c'est le prix d'un
 *  score qui veut dire quelque chose.
 *
 *  L'or dit « juste », le rouge dit « raté » : deux couleurs de la marque suffisent,
 *  aucun vert ne vient s'inviter dans la palette. */

export default function QuizCard({
  day,
  payload,
  onComplete,
}: {
  day: number;
  payload: QuizPayloadPublic;
  onComplete: (score: number) => void;
}) {
  const reduced = useReducedMotion();
  const { play } = useAudio();

  const [choisi, setChoisi] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<QuizVerdict | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const attente = choisi !== null && verdict === null && erreur === null;
  const points = payload.points ?? 10;

  const repondre = async (index: number) => {
    if (choisi !== null) return;
    setChoisi(index);
    setErreur(null);
    play('tap');

    try {
      const res = await apiFetch(`/api/days/${day}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice: index }),
      });
      if (!res.ok) throw new Error('refus');

      const resultat = (await res.json()) as QuizVerdict;
      setVerdict(resultat);

      if (resultat.correct) {
        play('correct');
        haptic('success');
      } else {
        play('wrong');
        haptic('error');
      }
    } catch {
      // On rend la main : la réponse n'a pas été enregistrée, il faut pouvoir réessayer.
      setChoisi(null);
      setErreur('La réponse n’a pas pu être envoyée. Réessayez.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-display text-[25px] leading-snug text-neige">{payload.question}</h2>

      <div className="flex flex-col gap-2.5">
        {payload.choices.map((choix, index) => {
          const estChoisi = index === choisi;
          const estBonne = verdict !== null && index === verdict.answerIndex;

          const style =
            verdict === null
              ? estChoisi
                ? 'border-or/40 bg-neige/8 text-neige'
                : 'border-neige/12 bg-neige/5 text-neige hover:border-or/40'
              : estBonne
                ? 'border-or/70 bg-or/12 text-neige'
                : estChoisi
                  ? 'border-rouge/60 bg-rouge/10 text-neige'
                  : 'border-neige/8 bg-neige/[0.03] text-neige/40';

          return (
            <motion.button
              key={choix}
              type="button"
              onClick={() => void repondre(index)}
              disabled={choisi !== null}
              whileTap={choisi !== null ? undefined : { scale: 0.98 }}
              animate={
                estChoisi && verdict !== null && !verdict.correct && !reduced
                  ? { x: [0, -7, 6, -4, 0] }
                  : { x: 0 }
              }
              transition={estChoisi ? { duration: 0.38, ease: EASE.standard } : SPRING.micro}
              className={`flex min-h-[58px] items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-left text-[15.5px] leading-snug transition-colors ${style}`}
            >
              <span>{choix}</span>

              {estChoisi && attente && (
                <motion.span
                  className="block h-4 w-4 shrink-0 rounded-full border-2 border-or/30 border-t-or"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
                />
              )}

              <AnimatePresence>
                {verdict !== null && (estBonne || estChoisi) && (
                  <motion.span
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING.pop}
                    className={estBonne ? 'shrink-0 text-or' : 'shrink-0 text-rouge-clair'}
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                      {estBonne ? <path d="m4 12 5 5L20 6" /> : <path d="M6 6l12 12M18 6 6 18" />}
                    </svg>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>

      {erreur && (
        <p role="status" className="text-[14px] text-rouge-clair">
          {erreur}
        </p>
      )}

      <AnimatePresence>
        {verdict !== null && (
          <motion.div
            initial={{ opacity: 0, y: reduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? { duration: 0.2 } : SPRING.sheet}
            className="flex flex-col gap-5"
          >
            <div className="rounded-[18px] border border-neige/10 bg-neige/[0.04] p-4">
              <p className="font-display text-[13px] uppercase tracking-[0.28em] text-or/90">
                {verdict.correct ? `Bien vu · +${verdict.points} points` : 'Presque'}
              </p>
              {verdict.explanation && (
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-neige/85">
                  {verdict.explanation}
                </p>
              )}
            </div>

            <motion.button
              type="button"
              onClick={() => onComplete(verdict.score)}
              whileTap={{ scale: 0.97 }}
              transition={SPRING.micro}
              className="h-[54px] rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
            >
              Fermer
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {verdict === null && !erreur && (
        <p className="text-center text-[13px] text-givre/70">
          {points} points en jeu
        </p>
      )}
    </div>
  );
}
