'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Door from '@/components/calendar/Door';
import DoorSheet from '@/components/calendar/DoorSheet';
import ProgressionSheet from '@/components/progression/ProgressionSheet';
import { computeTrail, litPath } from '@/components/calendar/trail';
import Colonne from '@/components/ui/Colonne';
import { useAuth } from '@/components/auth/AuthProvider';
import { useAudio } from '@/lib/audio/AudioProvider';
import { apiFetch } from '@/lib/firebase/client';
import { EASE, SPRING } from '@/lib/motion';
import { ancrerJourCourant, passageSiPalier } from '@/lib/sleigh';
import type { CalendarState, DayContent } from '@/lib/types';

/** L'écran principal : un sentier de 24 portes reliées par une guirlande.
 *
 *  Le navigateur ne connaît que des statuts. Le contenu d'une porte n'arrive qu'au
 *  moment où on l'ouvre, et seulement si le serveur veut bien le donner.
 *
 *  Le décor est ailleurs (<Scene>) : cet écran ne dessine que le sentier. */

export default function Calendar() {
  const { user, logout } = useAuth();
  const { play } = useAudio();
  const reduced = useReducedMotion();

  const [state, setState] = useState<CalendarState | null>(null);
  const [largeur, setLargeur] = useState(0);
  const [jourOuvert, setJourOuvert] = useState<number | null>(null);
  const [contenu, setContenu] = useState<DayContent | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [parcoursOuvert, setParcours] = useState(false);

  const conteneur = useRef<HTMLDivElement>(null);
  const centreFait = useRef(false);

  /* ------------------------------------------------------------- données ---- */

  const charger = useCallback(async () => {
    try {
      const res = await apiFetch('/api/days');
      if (!res.ok) return;
      setState((await res.json()) as CalendarState);
    } catch {
      /* hors ligne : on garde l'état précédent plutôt que de vider l'écran */
    }
  }, []);

  useEffect(() => {
    void charger();
    // Le panneau de dev change la date simulée puis émet cet événement.
    const onRefresh = () => void charger();
    window.addEventListener('forsides:refresh', onRefresh);
    return () => window.removeEventListener('forsides:refresh', onRefresh);
  }, [charger]);

  /* ---------------------------------------------------------- géométrie ---- */

  useEffect(() => {
    const mesurer = () => setLargeur(conteneur.current?.clientWidth ?? 0);
    mesurer();
    window.addEventListener('resize', mesurer, { passive: true });
    return () => window.removeEventListener('resize', mesurer);
  }, []);

  const trail = useMemo(() => (largeur > 0 ? computeTrail(largeur) : null), [largeur]);

  const dernierOuvert = state ? Math.min(state.currentDay, 24) : 0;
  const guirlandeAllumee = useMemo(
    () => (trail ? litPath(trail.positions, dernierOuvert) : ''),
    [trail, dernierOuvert],
  );

  // On amène le jour courant sous le pouce dès l'arrivée, une seule fois.
  useEffect(() => {
    if (!trail || !state || centreFait.current || state.currentDay < 1) return;
    const cible = trail.positions[state.currentDay - 1];
    if (!cible) return;
    centreFait.current = true;
    const haut = (conteneur.current?.offsetTop ?? 0) + cible.y - window.innerHeight * 0.55;
    window.scrollTo({ top: Math.max(0, haut), behavior: reduced ? 'auto' : 'smooth' });
  }, [trail, state, reduced]);

  // Le traîneau ralentit au-dessus du jour courant : encore faut-il qu'il sache où il est.
  useEffect(() => {
    if (!state) return;
    const element = document.querySelector<HTMLElement>('[data-jour-courant="true"]');
    ancrerJourCourant(element);
    return () => ancrerJourCourant(null);
  }, [state, trail]);

  /* ------------------------------------------------------------ ouverture ---- */

  const ouvrir = useCallback(
    async (day: number) => {
      setJourOuvert(day);
      setContenu(null);
      setErreur(null);

      try {
        const res = await apiFetch(`/api/days/${day}`);
        if (res.status === 403) {
          setErreur("Cette porte n'est pas encore ouverte.");
          void charger();
          return;
        }
        if (!res.ok) {
          setErreur('Le contenu du jour est introuvable.');
          return;
        }
        setContenu((await res.json()) as DayContent);
      } catch {
        setErreur('Connexion perdue. Réessayez dans un instant.');
      }
    },
    [charger],
  );

  const terminer = useCallback(
    async (score: number) => {
      if (jourOuvert === null) return;
      play('sparkle');
      try {
        await apiFetch(`/api/days/${jourOuvert}/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ score }),
        });
      } catch {
        /* la validation repartira au prochain chargement */
      }
      // Les paliers — 1re, 12e, 24e porte — méritent un passage de traîneau.
      passageSiPalier(jourOuvert);
      setJourOuvert(null);
      setContenu(null);
      void charger();
    },
    [jourOuvert, play, charger],
  );

  /* --------------------------------------------------------------- rendu ---- */

  const ouvertes = state?.days.filter((d) => d.done).length ?? 0;
  const prenom = user?.displayName?.split(' ')[0] ?? '';

  return (
    <div className="relative min-h-dvh">
      {/* Voile haut : les portes qui défilent passent sous le bouton de son sans
          jamais lui rentrer dedans. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-20 h-24"
        style={{ background: 'linear-gradient(180deg, rgba(9,12,22,0.92) 0%, rgba(9,12,22,0.55) 45%, transparent 100%)' }}
      />

      <div className="relative z-10">
        <Colonne className="pb-2 pt-[calc(env(safe-area-inset-top,0px)+1.75rem)]">
          <motion.div
            initial={{ opacity: 0, y: reduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE.entree }}
            className="max-w-[72%]"
          >
            <p className="font-display text-[11.5px] uppercase tracking-[0.36em] text-or/85">
              Décembre {state?.serverDate.slice(0, 4) ?? ''}
            </p>
            <h1 className="mt-2 font-display text-[30px] leading-tight text-neige">
              {prenom ? `Bonsoir, ${prenom}` : 'Bonsoir'}
            </h1>
            <p className="mt-1.5 text-[13.5px] text-givre">
              {ouvertes} porte{ouvertes > 1 ? 's' : ''} sur 24 ·{' '}
              <button
                type="button"
                onClick={() => void logout()}
                className="underline underline-offset-4 hover:text-neige"
              >
                se déconnecter
              </button>
            </p>

            <motion.button
              type="button"
              onClick={() => setParcours(true)}
              whileTap={{ scale: 0.97 }}
              transition={SPRING.micro}
              className="verre mt-4 flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[13px] text-neige"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-or" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19h16M7 19v-7M12 19V6M17 19v-10" />
              </svg>
              Votre parcours
            </motion.button>
          </motion.div>
        </Colonne>

        <div
          ref={conteneur}
          className="relative mx-auto w-full max-w-[var(--largeur-colonne)]"
          style={{ height: trail?.height ?? 600 }}
        >
          {trail && (
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              width={largeur}
              height={trail.height}
              aria-hidden
            >
              <defs>
                <linearGradient id="guirlandeOr" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F0DCA8" />
                  <stop offset="55%" stopColor="#D4AF6A" />
                  {/* La guirlande tiédit en descendant vers le foyer. */}
                  <stop offset="100%" stopColor="#F0A03C" />
                </linearGradient>
              </defs>

              {/* Guirlande éteinte : le fil qui attend. */}
              <path
                d={trail.path}
                fill="none"
                stroke="#8FA8C4"
                strokeOpacity={0.16}
                strokeWidth={2}
                strokeLinecap="round"
                strokeDasharray="1 9"
              />

              {/* Guirlande allumée : elle grandit d'un jour chaque matin.
                  Le `d` est statique — seule l'opacité est animée. */}
              {guirlandeAllumee && (
                <motion.path
                  d={guirlandeAllumee}
                  fill="none"
                  stroke="url(#guirlandeOr)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.9 }}
                  transition={{ duration: 0.8, ease: EASE.entree }}
                />
              )}
            </svg>
          )}

          {trail &&
            state &&
            trail.positions.map((pos) => {
              const jour = state.days[pos.day - 1];
              if (!jour) return null;
              return (
                <Door
                  key={pos.day}
                  day={pos.day}
                  status={jour.status}
                  done={jour.done}
                  x={pos.x}
                  y={pos.y}
                  restant={Math.max(0, pos.day - state.currentDay)}
                  delai={Math.min(pos.day * 0.022, 0.55)}
                  onOpen={ouvrir}
                />
              );
            })}
        </div>
      </div>

      <AnimatePresence>
        {parcoursOuvert && <ProgressionSheet key="parcours" onClose={() => setParcours(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {jourOuvert !== null && (
          <DoorSheet
            key={jourOuvert}
            day={jourOuvert}
            content={contenu}
            erreur={erreur}
            onClose={() => {
              setJourOuvert(null);
              setContenu(null);
            }}
            onComplete={terminer}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
