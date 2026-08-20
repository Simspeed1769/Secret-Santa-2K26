'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Door from '@/components/calendar/Door';
import DoorSheet from '@/components/calendar/DoorSheet';
import Guirlande from '@/components/calendar/Guirlande';
import { computeTrail, litPath } from '@/components/calendar/trail';
import Finale from '@/components/finale/Finale';
import ProgressionSheet from '@/components/progression/ProgressionSheet';
import { useParallaxe } from '@/components/fx/useParallaxe';
import Colonne from '@/components/ui/Colonne';
import { useAuth } from '@/components/auth/AuthProvider';
import { useAudio } from '@/lib/audio/AudioProvider';
import { apiFetch } from '@/lib/firebase/client';
import { finaleDejaVu, lancerFinale, terminerFinale } from '@/lib/finale';
import { poserLumieres } from '@/lib/lumiere';
import { EASE, SPRING } from '@/lib/motion';
import { ancrerJourCourant, passageSiPalier } from '@/lib/sleigh';
import type { CalendarState, DayContent } from '@/lib/types';

/** L'écran principal : un sentier de 24 portes reliées par une guirlande.
 *
 *  Le navigateur ne connaît que des statuts. Le contenu d'une porte n'arrive qu'au
 *  moment où on l'ouvre, et seulement si le serveur veut bien le donner.
 *
 *  C'est aussi le chef d'orchestre de l'arc long : il compte les lumières, surveille
 *  minuit, et déclenche le finale du 24. */

/** Millisecondes jusqu'au prochain minuit parisien. */
function jusquAMinuit(): number {
  const maintenant = new Date();
  const paris = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(maintenant);
  const lire = (t: string) => Number(paris.find((p) => p.type === t)?.value ?? 0);
  const restant = (23 - lire('hour')) * 3600 + (59 - lire('minute')) * 60 + (60 - lire('second'));
  return (restant + 2) * 1000; // deux secondes de marge : le serveur doit avoir basculé
}

export default function Calendar() {
  const { user, logout } = useAuth();
  const { play } = useAudio();
  const reduced = useReducedMotion() ?? false;

  const [state, setState] = useState<CalendarState | null>(null);
  const [largeur, setLargeur] = useState(0);
  const [jourOuvert, setJourOuvert] = useState<number | null>(null);
  const [origine, setOrigine] = useState<DOMRect | null>(null);
  const [revisite, setRevisite] = useState(false);
  const [contenu, setContenu] = useState<DayContent | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [parcoursOuvert, setParcours] = useState(false);
  const [degel, setDegel] = useState<number | null>(null);
  const [finaleActif, setFinaleActif] = useState(false);

  const conteneur = useRef<HTMLDivElement>(null);
  const centreFait = useRef(false);
  const arretFinale = useRef<(() => void) | null>(null);

  // Deux amplitudes différentes : c'est leur écart qui fait la profondeur.
  const parallaxeGuirlande = useParallaxe(9, 5);
  const parallaxePortes = useParallaxe(4.5, 2.5);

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
    const onRefresh = () => void charger();
    window.addEventListener('forsides:refresh', onRefresh);
    return () => window.removeEventListener('forsides:refresh', onRefresh);
  }, [charger]);

  const terminees = useMemo(
    () => new Set(state?.days.filter((d) => d.done).map((d) => d.day) ?? []),
    [state],
  );

  // Le nombre de lumières commande toute l'ambiance : foyer, voile de nuit, halos.
  useEffect(() => {
    poserLumieres(terminees.size);
  }, [terminees]);

  /* ------------------------------------------------------------- minuit ---- */

  useEffect(() => {
    if (!state) return;
    // À minuit, la porte suivante se déverrouille sous les yeux de qui est resté.
    const id = window.setTimeout(() => {
      const suivant = state.currentDay + 1;
      void charger().then(() => {
        if (suivant <= 24) {
          setDegel(suivant);
          play('lock');
          window.setTimeout(() => setDegel(null), 2600);
        }
      });
    }, jusquAMinuit());
    return () => window.clearTimeout(id);
  }, [state, charger, play]);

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

  // On amène le jour courant sous le pouce dès l'arrivée, une seule fois et sans brusquerie.
  useEffect(() => {
    if (!trail || !state || centreFait.current || state.currentDay < 1) return;
    const cible = trail.positions[state.currentDay - 1];
    if (!cible) return;
    centreFait.current = true;
    const haut = (conteneur.current?.offsetTop ?? 0) + cible.y - window.innerHeight * 0.55;
    window.scrollTo({ top: Math.max(0, haut), behavior: reduced ? 'auto' : 'smooth' });
  }, [trail, state, reduced]);

  useEffect(() => {
    if (!state) return;
    const element = document.querySelector<HTMLElement>('[data-jour-courant="true"]');
    ancrerJourCourant(element);
    return () => ancrerJourCourant(null);
  }, [state, trail]);

  /* -------------------------------------------------------------- finale ---- */

  const declencherFinale = useCallback(
    (toutesOuvertes: boolean) => {
      if (finaleDejaVu()) return;
      setFinaleActif(true);
      arretFinale.current = lancerFinale(toutesOuvertes ? 'complete' : 'courte', reduced);
    },
    [reduced],
  );

  // Qui arrive le 24 sans avoir tout ouvert a droit à la fin quand même : la
  // séquence se joue en version courte, elle ne se refuse jamais.
  useEffect(() => {
    if (!state || finaleActif || jourOuvert !== null) return;
    if (state.currentDay < 24 || finaleDejaVu()) return;
    const id = window.setTimeout(() => declencherFinale(terminees.size >= 24), 2400);
    return () => window.clearTimeout(id);
  }, [state, finaleActif, jourOuvert, terminees, declencherFinale]);

  const fermerFinale = useCallback(() => {
    arretFinale.current?.();
    arretFinale.current = null;
    terminerFinale();
    setFinaleActif(false);
    void charger();
  }, [charger]);

  /* ------------------------------------------------------------ ouverture ---- */

  const ouvrir = useCallback(
    async (day: number, rect: DOMRect | null, dejaVue: boolean) => {
      setJourOuvert(day);
      setOrigine(rect);
      setRevisite(dejaVue);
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

  const fermer = useCallback(() => {
    setJourOuvert(null);
    setContenu(null);
  }, []);

  const terminer = useCallback(
    async (score: number) => {
      if (jourOuvert === null) return;
      const jour = jourOuvert;
      play('sparkle');
      try {
        await apiFetch(`/api/days/${jour}/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ score }),
        });
      } catch {
        /* la validation repartira au prochain chargement */
      }
      passageSiPalier(jour);
      setJourOuvert(null);
      setContenu(null);

      // L'ampoule s'allume à la fermeture du contenu, pas à l'ouverture de la porte :
      // c'est la récompense de ce qu'on vient de faire, pas de ce qu'on vient de voir.
      await charger();

      if (jour === 24) {
        window.setTimeout(() => declencherFinale(terminees.size + 1 >= 24), 900);
      }
    },
    [jourOuvert, play, charger, declencherFinale, terminees],
  );

  /* --------------------------------------------------------------- rendu ---- */

  const lumieres = terminees.size;
  const prenom = user?.displayName?.split(' ')[0] ?? '';

  return (
    <div className="relative min-h-dvh">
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
              {lumieres} lumière{lumieres > 1 ? 's' : ''} sur 24 ·{' '}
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
            <motion.div className="absolute inset-0" style={parallaxeGuirlande}>
              <Guirlande
                positions={trail.positions}
                path={trail.path}
                cheminAllume={guirlandeAllumee}
                allumees={terminees}
                largeur={largeur}
                hauteur={trail.height}
                reduced={reduced}
              />
            </motion.div>
          )}

          {trail && state && (
            <motion.div className="absolute inset-0" style={parallaxePortes}>
              {trail.positions.map((pos) => {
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
                    anciennete={Math.max(0, state.currentDay - pos.day)}
                    delai={Math.min(pos.day * 0.022, 0.55)}
                    onOpen={ouvrir}
                  />
                );
              })}
            </motion.div>
          )}

          {/* Dégel de minuit : le givre craque et tombe sur la porte qui s'ouvre. */}
          <AnimatePresence>
            {degel !== null && trail && (
              <motion.div
                key={degel}
                aria-hidden
                className="pointer-events-none absolute"
                style={{
                  left: trail.positions[degel - 1]?.x ?? 0,
                  top: trail.positions[degel - 1]?.y ?? 0,
                  transform: 'translate(-50%, -50%)',
                }}
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                {[0, 1, 2, 3, 4].map((i) => (
                  <motion.span
                    key={i}
                    className="absolute rounded-[2px] bg-givre/70"
                    style={{
                      width: 4 + (i % 3) * 3,
                      height: 3 + (i % 2) * 4,
                      left: -22 + i * 11,
                      top: -20,
                    }}
                    initial={{ opacity: 0.9, y: 0, rotate: 0 }}
                    animate={{ opacity: 0, y: 70, rotate: (i - 2) * 40 }}
                    transition={{ duration: 1.5 + i * 0.12, delay: i * 0.06, ease: EASE.sortie }}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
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
            origine={origine}
            revisite={revisite}
            onClose={fermer}
            onComplete={terminer}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {finaleActif && (
          <Finale
            key="finale"
            prenom={prenom}
            lumieres={lumieres}
            complete={lumieres >= 24}
            onClose={fermerFinale}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
