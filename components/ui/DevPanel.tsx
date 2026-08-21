'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '@/components/auth/AuthProvider';
import { apiFetch } from '@/lib/firebase/client';
import { getFps, getQuality } from '@/lib/raf';
import { passer } from '@/lib/sleigh';
import { SPRING } from '@/lib/motion';

/** Panneau de développement.
 *
 *  Monté derrière une condition statique sur NODE_ENV : en production, le bundler
 *  élimine tout l'arbre, panneau et comptes de test compris.
 *
 *  La date simulée est posée dans un cookie lu par le serveur (lib/server/advent.ts),
 *  jamais par le client : simuler une date ne contourne donc aucun verrou, cela
 *  déplace l'horloge de référence — exactement ce qu'on veut tester. */

const IS_DEV = process.env.NODE_ENV !== 'production';
const ANNEE = process.env.NEXT_PUBLIC_ADVENT_YEAR ?? '2026';

/** Un seul compte de bascule : celui depuis lequel on travaille.
 *  Les autres existent en base pour peupler le classement et verifier les refus,
 *  mais on n'a pas besoin de sauter de l'un a l'autre depuis le panneau. */
const COMPTES = ['simon@forsides.com'];

const MOT_DE_PASSE = 'noel2026';

function rafraichir() {
  window.dispatchEvent(new Event('forsides:refresh'));
}

export default function DevPanel() {
  const { user, signIn, logout } = useAuth();
  const [ouvert, setOuvert] = useState(false);
  const [jour, setJour] = useState(0);
  const [perf, setPerf] = useState({ fps: 60, quality: 1 });
  const minuterieDate = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!IS_DEV || !ouvert) return;
    const id = window.setInterval(
      () => setPerf({ fps: Math.round(getFps()), quality: getQuality() }),
      500,
    );
    return () => window.clearInterval(id);
  }, [ouvert]);

  if (!IS_DEV) return null;

  /** Poser la date, et que ça prenne effet **tout de suite**.
   *
   *  Le curseur émettait une requête par cran pendant qu'on le glissait : une
   *  quinzaine d'appels concurrents dont la dernière réponse n'était pas
   *  forcément celle du dernier cran. L'écran restait donc sur une date
   *  intermédiaire, et il fallait recharger pour s'en sortir — c'est ce qui
   *  donnait l'impression qu'il fallait réinitialiser la progression.
   *
   *  Le curseur ne fait plus qu'afficher ; seule la dernière valeur, 160 ms après
   *  le dernier mouvement, part au serveur. Et on attend la réponse avant de
   *  redemander l'état : sans cette attente, on relit l'ancien cookie. */
  const poserDate = (valeur: number) => {
    setJour(valeur);
    window.clearTimeout(minuterieDate.current);
    minuterieDate.current = window.setTimeout(async () => {
      const date = valeur === 0 ? null : `${ANNEE}-12-${String(valeur).padStart(2, '0')}`;
      await apiFetch('/api/dev', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setDate', date }),
      });
      rafraichir();
    }, 160);
  };

  const reinitialiser = async () => {
    await apiFetch('/api/dev', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    });
    rafraichir();
    window.location.reload();
  };

  const basculer = async (email: string) => {
    await logout();
    await signIn(email, MOT_DE_PASSE);
    rafraichir();
  };

  return (
    <div className="fixed bottom-4 left-4 z-[70] font-sans">
      <AnimatePresence>
        {ouvert && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={SPRING.pop}
            className="verre mb-2 w-[286px] rounded-[18px] p-4 text-[12.5px] text-neige"
          >
            <p className="mb-3 font-display text-[11px] uppercase tracking-[0.28em] text-or">
              Panneau de dev
            </p>

            <label className="mb-1 block text-givre">
              Date simulée : {jour === 0 ? 'réelle' : `${jour} décembre ${ANNEE}`}
            </label>
            <input
              type="range"
              min={0}
              max={24}
              value={jour}
              onChange={(e) => void poserDate(Number(e.target.value))}
              className="mb-4 w-full accent-[#E2342A]"
            />

            <button
              type="button"
              onClick={() => void reinitialiser()}
              className="mb-2 w-full rounded-[10px] border border-neige/15 py-2 hover:border-or/50"
            >
              Réinitialiser la progression
            </button>

            <button
              type="button"
              onClick={() => passer('palier')}
              className="mb-4 w-full rounded-[10px] border border-neige/15 py-2 hover:border-or/50"
            >
              Faire passer le traîneau
            </button>

            <p className="mb-1.5 text-givre">Utilisateur</p>
            <div className="mb-4 grid grid-cols-1 gap-1.5">
              {COMPTES.map((email) => (
                <button
                  key={email}
                  type="button"
                  onClick={() => void basculer(email)}
                  className={`truncate rounded-[8px] border px-2 py-1.5 text-[11.5px] ${
                    user?.email === email ? 'border-or/60 text-or' : 'border-neige/12 text-neige/70'
                  }`}
                >
                  {email}
                </button>
              ))}
            </div>

            <p className="text-givre">
              {perf.fps} fps · qualité {perf.quality}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        className="verre rounded-full px-3.5 py-2 text-[11.5px] tracking-wide text-or"
      >
        dev
      </button>
    </div>
  );
}
