'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { apiFetch } from '@/lib/firebase/client';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import { useMouvementReduit } from '@/lib/mouvement';

/** Le choix du jour, pour l'administration.
 *
 *  Ce panneau ne *donne* aucun droit : il demande, et le serveur décide. La date
 *  n'est retenue que si le jeton porte la revendication `admin` — voir
 *  `app/api/admin/date/route.ts` et `lib/server/advent.ts`. Un joueur ordinaire qui
 *  reconstituerait cet écran n'obtiendrait que des 404.
 *
 *  Il est replié par défaut : on prépare le 24 décembre au mois de novembre, mais
 *  on ne veut pas d'une barre d'outils en travers du calendrier tout le reste du
 *  temps. Une seule pastille, et vingt-quatre cibles derrière. */

const JOURS = Array.from({ length: 24 }, (_, i) => i + 1);

export default function ChoixDuJour({
  jourCourant,
  simule,
  onChange,
}: {
  jourCourant: number;
  /** Vrai quand l'horloge est déjà déplacée : on doit pouvoir rendre la main. */
  simule: boolean;
  onChange: () => void;
}) {
  const reduit = useMouvementReduit();
  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState<number | 'reel' | null>(null);

  const choisir = async (jour: number | null) => {
    setEnvoi(jour ?? 'reel');
    haptic('tap');
    try {
      const res = await apiFetch('/api/admin/date', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jour }),
      });
      if (res.ok) {
        // Le cookie a changé : tout ce qui dépend de la date doit être relu.
        onChange();
        haptic('success');
      }
    } catch {
      /* réseau : on laisse l'état tel quel plutôt que d'afficher un faux succès */
    } finally {
      setEnvoi(null);
    }
  };

  // `z-50` sur la racine : le panneau doit dominer le sentier, qui est un frère
  // positionné plus bas dans le document et peindrait donc par-dessus.
  return (
    <div className="relative z-50">
      <motion.button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        whileTap={{ scale: 0.97 }}
        transition={SPRING.micro}
        className="verre flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[13px] text-neige"
      >
        <span
          aria-hidden
          className={`block h-2 w-2 rounded-full ${simule ? 'bg-ambre' : 'bg-or/60'}`}
        />
        {simule ? `Jour ${jourCourant} simulé` : 'Choisir le jour'}
      </motion.button>

      <AnimatePresence>
        {ouvert && (
          <motion.div
            initial={{ opacity: 0, y: reduit ? 0 : -8, scale: reduit ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduit ? 0 : -8, scale: reduit ? 1 : 0.97 }}
            transition={reduit ? { duration: 0.15 } : { duration: 0.24, ease: EASE.entree }}
            /* Opaque, et non pas en verre dépoli.
               Le verre du design system est fait pour poser une carte sur le
               décor, pas pour recouvrir du contenu : à 6 % d'opacité, le bouton
               « Votre parcours » et les portes se lisaient au travers du panneau.
               Un menu qui recouvre doit masquer. */
            className="absolute left-0 top-[calc(100%+8px)] z-50 w-[300px] rounded-[20px] border border-or/22 p-4 shadow-[0_24px_48px_rgba(12,4,10,0.6)]"
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(40,14,26,0.985) 0%, rgba(26,9,16,0.99) 100%)',
            }}
          >
            <p className="mb-3 text-[11px] uppercase tracking-[0.28em] text-or-clair/85">
              Administration
            </p>

            <div className="grid grid-cols-6 gap-1.5">
              {JOURS.map((jour) => {
                const actif = simule && jour === jourCourant;
                return (
                  <motion.button
                    key={jour}
                    type="button"
                    onClick={() => void choisir(jour)}
                    disabled={envoi !== null}
                    whileTap={{ scale: 0.92 }}
                    transition={SPRING.micro}
                    className={`grid h-11 place-items-center rounded-[10px] text-[13px] tabular-nums transition-colors ${
                      actif
                        ? 'bg-or text-bordeaux font-semibold'
                        : 'bg-neige/8 text-neige/85 hover:bg-neige/16'
                    } ${envoi === jour ? 'opacity-50' : ''}`}
                  >
                    {jour}
                  </motion.button>
                );
              })}
            </div>

            <motion.button
              type="button"
              onClick={() => void choisir(null)}
              disabled={envoi !== null || !simule}
              whileTap={{ scale: 0.98 }}
              transition={SPRING.micro}
              className="mt-3 h-11 w-full rounded-[12px] border border-neige/18 text-[13px] text-neige/85 disabled:opacity-40"
            >
              Revenir à la date réelle
            </motion.button>

            <p className="mt-3 text-[11.5px] leading-relaxed text-neige/55">
              Le serveur vérifie votre jeton à chaque requête. Ce réglage ne vaut que
              pour vous, et ne change rien pour les autres joueurs.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
