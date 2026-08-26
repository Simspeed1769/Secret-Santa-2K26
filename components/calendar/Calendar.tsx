'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Door from '@/components/calendar/Door';
import DoorSheet from '@/components/calendar/DoorSheet';
import Guirlande from '@/components/calendar/Guirlande';
import Ruban from '@/components/calendar/Ruban';
import Motifs from '@/components/calendar/Motifs';
import Chalet from '@/components/calendar/Chalet';
import Horizon, { BrumeHorizon } from '@/components/calendar/Horizon';
import BandesDeZone from '@/components/calendar/BandesDeZone';
import Sol from '@/components/calendar/Sol';
import TraineauGare from '@/components/calendar/TraineauGare';
import LogoBonnet from '@/components/accueil/LogoBonnet';
import ChoixDuJour from '@/components/admin/ChoixDuJour';
import { computeTrail, litPath } from '@/components/calendar/trail';
import Finale from '@/components/finale/Finale';
import ProgressionSheet from '@/components/progression/ProgressionSheet';
import { useParallaxe } from '@/components/fx/useParallaxe';
import Colonne from '@/components/ui/Colonne';
import { useAuth } from '@/components/auth/AuthProvider';
import { useAudio } from '@/lib/audio/AudioProvider';
import { apiFetch } from '@/lib/firebase/client';
import { finaleDejaVu, lancerFinale, terminerFinale } from '@/lib/finale';
import { haptic } from '@/lib/haptics';
import { poserLumieres } from '@/lib/lumiere';
import { ecouterSecousse, ecouterSecousseMolette } from '@/lib/secousse';
import { palierFranchi, type Seuil } from '@/lib/paliers';
import Palier from '@/components/calendar/Palier';
import Compteur from '@/components/calendar/Compteur';
import { EASE, SPRING } from '@/lib/motion';
import { ancrerJourCourant, passageSiPalier } from '@/lib/sleigh';
import type { CalendarState, DayContent, ProgressionPersonnelle } from '@/lib/types';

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
  const { user, admin, logout } = useAuth();
  const { play } = useAudio();
  const reduced = useReducedMotion() ?? false;

  const [state, setState] = useState<CalendarState | null>(null);
  const [largeur, setLargeur] = useState(0);
  const [largeurEcran, setLargeurEcran] = useState(0);
  const [jourOuvert, setJourOuvert] = useState<number | null>(null);
  const [origine, setOrigine] = useState<DOMRect | null>(null);
  const [revisite, setRevisite] = useState(false);
  const [contenu, setContenu] = useState<DayContent | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [parcoursOuvert, setParcours] = useState(false);
  const [degel, setDegel] = useState<number | null>(null);
  const [finaleActif, setFinaleActif] = useState(false);
  // Message de panne : affiche a la place du sentier vide quand l'etat manque.
  const [panne, setPanne] = useState<string | null>(null);
  const [palier, setPalier] = useState<Seuil | null>(null);
  // La serie et le pouls collectif : personnels et anonymes, jamais un classement.
  const [pouls, setPouls] = useState<ProgressionPersonnelle | null>(null);

  const conteneur = useRef<HTMLDivElement>(null);
  // La feuille de parcours se déplie depuis sa pastille. On mesure celle-ci au
  // moment du geste : plus tard, la feuille la recouvre et la page a pu défiler.
  const pastilleParcours = useRef<HTMLButtonElement>(null);
  const originePastille = useRef<DOMRect | null>(null);
  const centreFait = useRef(false);
  const arretFinale = useRef<(() => void) | null>(null);
  // Passe a vrai a la fermeture d'un contenu : le palier se joue au rafraichissement.
  const demandePalier = useRef(false);

  // Deux amplitudes différentes : c'est leur écart qui fait la profondeur.
  const parallaxeGuirlande = useParallaxe(9, 5);
  const parallaxePortes = useParallaxe(4.5, 2.5);

  /* ------------------------------------------------------------- données ---- */

  /** Charger l'état des vingt-quatre jours.
   *
   *  Cette fonction abandonnait en silence quand la requête échouait. Le sentier,
   *  lui, ne dépend que de la largeur : on se retrouvait donc devant un ruban, des
   *  motifs et de la neige, **sans une seule porte**, sans un mot d'explication.
   *  Un écran qui ne dit rien est cassé même quand le code, lui, fait ce qu'on
   *  lui a demandé.
   *
   *  Désormais : un 401 renvoie à la connexion — la session a expiré, c'est la
   *  seule issue utile. Tout le reste s'affiche. */
  const charger = useCallback(async () => {
    try {
      const res = await apiFetch('/api/days');

      if (res.status === 401) {
        await logout();
        return;
      }
      if (!res.ok) {
        setPanne(`Le calendrier n'a pas pu être chargé (erreur ${res.status}).`);
        return;
      }

      setPanne(null);
      setState((await res.json()) as CalendarState);

      // Deuxieme requete, volontairement separee : elle peut echouer sans
      // empecher le calendrier de s'afficher. Une serie manquante n'est pas une
      // panne, c'est une ligne en moins.
      try {
        const prog = await apiFetch('/api/progression');
        if (prog.ok) setPouls((await prog.json()) as ProgressionPersonnelle);
      } catch {
        /* le calendrier se passe tres bien de ce chiffre */
      }
    } catch {
      // Hors ligne : on garde l'état précédent s'il y en a un, sinon on le dit.
      setPanne((p) => p ?? 'Connexion au serveur impossible. Vérifiez votre réseau.');
    }
  }, [logout]);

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

  /** Le palier se joue quand la progression rafraîchie confirme le franchissement.
   *
   *  On attend ce moment précis parce que le décor doit avoir déjà changé quand le
   *  texte apparaît : célébrer une aurore avant qu'elle ne soit là ne célèbre rien. */
  useEffect(() => {
    if (!demandePalier.current || terminees.size === 0) return;
    demandePalier.current = false;
    const franchi = palierFranchi(terminees.size);
    if (!franchi) return;
    // Une seconde de retard : la feuille de contenu doit avoir fini de se replier.
    const id = window.setTimeout(() => {
      setPalier(franchi);
      play('reveal');
    }, 900);
    return () => window.clearTimeout(id);
  }, [terminees, play]);

  // Tirer vers le bas en haut du sentier secoue la neige. Rien n'est recharge :
  // promettre un rafraichissement qu'on ne fait pas serait pire que de ne rien faire.
  useEffect(() => {
    const a = ecouterSecousse(reduced);
    const b = ecouterSecousseMolette(reduced);
    return () => {
      a();
      b();
    };
  }, [reduced]);

  /* ------------------------------------------------------------- minuit ---- */

  useEffect(() => {
    if (!state) return;
    // À minuit, la porte suivante se déverrouille sous les yeux de qui est resté.
    const id = window.setTimeout(() => {
      const suivant = state.currentDay + 1;
      void charger().then(() => {
        if (suivant <= 24) {
          setDegel(suivant);
          // Une cloche grave, et le givre qui craque par-dessus. C'est un
          // passage d'un jour à l'autre, pas une récompense.
          play('minuit');
          window.setTimeout(() => setDegel(null), 2600);
        }
      });
    }, jusquAMinuit());
    return () => window.clearTimeout(id);
  }, [state, charger, play]);

  /* ---------------------------------------------------------- géométrie ---- */

  useEffect(() => {
    const mesurer = () => {
      setLargeur(conteneur.current?.clientWidth ?? 0);
      // Le sol et l'horizon débordent la colonne et couvrent toute la fenêtre.
      // On mesure plutôt que d'écrire `100vw` : cette unité inclut la barre de
      // défilement, et l'écart se voit comme un liseré du fond au bord droit.
      setLargeurEcran(document.documentElement.clientWidth);
    };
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

  /** On amène le jour courant sous le pouce dès l'arrivée, une seule fois.
   *
   *  La porte est placée aux **deux tiers bas** de l'écran, pas au centre : le
   *  chemin monte, et tout ce qui reste à faire est au-dessus. Laisser de la place
   *  en haut, c'est laisser voir la suite — et le chalet quand il est proche.
   *
   *  Le sentier se lit donc de bas en haut, ce qui est l'inverse d'une page de
   *  texte. C'est assumé : on ne déroule pas une liste, on gravit un chemin. */
  useEffect(() => {
    if (!trail || !state || centreFait.current || state.currentDay < 1) return;
    const cible = trail.positions[state.currentDay - 1];
    if (!cible) return;
    centreFait.current = true;
    const haut = (conteneur.current?.offsetTop ?? 0) + cible.y - window.innerHeight * 0.68;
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
        // Un seul message pour tous les échecs envoyait chercher un contenu
        // manquant alors que le serveur avait simplement lâché : on distingue
        // donc les trois causes, parce qu'elles n'appellent pas le même geste.
        if (res.status === 401) {
          setErreur('Votre session a expiré. Reconnectez-vous.');
          return;
        }
        if (res.status === 404) {
          setErreur("Ce jour n'a pas encore de contenu.");
          return;
        }
        if (!res.ok) {
          // Le code de statut est dit : c'est lui qui distingue un serveur tombé
          // d'un contenu absent, et c'est la première question qu'on nous posera.
          setErreur(`Le contenu n'a pas pu être chargé (erreur ${res.status}). Réessayez dans un instant.`);
          return;
        }
        setContenu((await res.json()) as DayContent);
      } catch {
        setErreur('Connexion perdue. Réessayez dans un instant.');
      }
    },
    [charger],
  );

  /** Fermer le contenu — et c'est ici, et nulle part ailleurs, que se joue un
   *  palier.
   *
   *  Pas à l'ouverture de la porte : la célébration récompense ce qu'on vient de
   *  faire, pas ce qu'on s'apprête à faire. Et pas pendant le contenu : on ne
   *  coupe pas un jeu pour féliciter quelqu'un. */
  const fermer = useCallback(() => {
    setJourOuvert(null);
    setContenu(null);

    // `terminees` n'est pas encore à jour ici : la progression vient d'être
    // écrite côté serveur et `charger()` est en vol. On compte donc sur le
    // rafraîchissement, déclenché juste après, via l'effet ci-dessous.
    demandePalier.current = true;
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
  const serie = pouls?.serie ?? 0;
  const prenom = user?.displayName?.split(' ')[0] ?? '';

  return (
    <div className="relative min-h-dvh">
      {/* Le bordeaux du calendrier.
          L'édition précédente peignait son décor sur un dégradé bordeaux qui
          tiédissait vers le bas — c'est de là que venait sa chaleur, et notre nuit
          bleue en manquait. On le reprend, mais **un cran plus sombre que le sien** :
          il finissait sur un rouge vif, ici il s'arrête au braise. La nuit reste
          visible en haut, le foyer de <Scene> continue de rougeoyer en bas.
          Fixe et translucide : la neige et le traîneau vivent au travers. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          // **Le ciel, et le seul endroit ou vit le bordeaux.**
          // Il descend de la nuit au bordeaux, sans jamais s'eclaircir : la
          // version precedente virait au rouge vif en bas, ce qui n'avait de sens
          // que tant que le sol etait bordeaux lui aussi. Le sol etant desormais
          // de la neige, un ciel qui s'allume en bas viendrait concurrencer le
          // seul endroit chaud de la scene, qui est le foyer.
          //
          // Sept arretes plutot que quatre : a quatre, le saut de 0,55 a 0,78
          // entre le sommet et le tiers se lisait comme une ligne horizontale en
          // travers du ciel. Un degrade a peu d'arretes n'est pas plus doux, il
          // est plus abrupt entre elles.
          background:
            'linear-gradient(180deg,' +
            ' rgba(20,12,26,0.92) 0%,' +
            ' rgba(38,12,30,0.90) 18%,' +
            ' rgba(58,14,32,0.88) 36%,' +
            ' rgba(78,18,36,0.86) 54%,' +
            ' rgba(96,22,40,0.84) 72%,' +
            ' rgba(110,26,42,0.82) 88%,' +
            ' rgba(118,30,44,0.80) 100%)',
        }}
      />

      {/* Il y avait ici un voile bordeaux fixe de quatre-vingt-seize pixels, pose
          en haut du viewport pour que l'en-tete reste lisible sur le sentier. Sur
          un sol bordeaux il ne se voyait pas ; sur de la neige, c'etait un bandeau
          de boue en travers du paysage, present sur **tous** les ecrans alors que
          l'en-tete, lui, n'existe qu'en haut de page. Retire : le titre se detache
          deja du ciel, et le bouton de son porte son propre verre. */}

      <div className="relative z-10">
        <Colonne className="pb-2 pt-[calc(env(safe-area-inset-top,0px)+1.75rem)]">
          <motion.div
            initial={{ opacity: 0, y: reduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE.entree }}
            className="max-w-[76%]"
          >
            {/* L'anneau coiffé, repris de l'édition précédente. C'est la seule
                marque du calendrier : le wordmark Forsides, lui, reste réservé à
                l'intro et au pied de la connexion. */}
            <div className="mb-4 flex items-center gap-3.5">
              <LogoBonnet taille={58} />
              <p className="font-display text-[11.5px] uppercase tracking-[0.36em] text-or-clair/90">
                Décembre {state?.serverDate.slice(0, 4) ?? ''}
              </p>
            </div>
            <h1 className="font-display text-[30px] leading-tight text-neige">
              {prenom ? `Bonsoir, ${prenom}` : 'Bonsoir'}
            </h1>
            {/* Permanent et **personnel** : les lumières et la série, rien d'autre.
                Le classement n'est pas ici, et c'est une décision, pas un oubli —
                des clients externes lisent ces écrans, et une compétition affichée
                en permanence ferait basculer le calendrier en tournoi. Il reste à
                un geste, dans la feuille de parcours. */}
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-neige/72">
              <Compteur valeur={lumieres} />
              {serie > 0 && (
                <>
                  <span aria-hidden className="text-neige/35">
                    ·
                  </span>
                  <span>
                    série de{' '}
                    <span className="font-semibold text-or-clair tabular-nums">{serie}</span>
                  </span>
                </>
              )}
              <span aria-hidden className="text-neige/35">
                ·
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="underline underline-offset-4 hover:text-neige"
              >
                se déconnecter
              </button>
            </p>

            {/* Le choix du jour n'apparaît que pour l'administration — et même
                affiché de force, il ne servirait à rien : le serveur revérifie. */}
            {admin && state && (
              <div className="mt-4">
                <ChoixDuJour
                  jourCourant={state.currentDay}
                  simule={state.simulated}
                  onChange={() => {
                    centreFait.current = false;
                    void charger();
                  }}
                />
              </div>
            )}

            {/* La pastille et la feuille sont le même verre : celle-là se déplie en
                celle-ci. On lui prend donc son rectangle avant de l'ouvrir. */}
            <motion.button
              ref={pastilleParcours}
              type="button"
              onClick={() => {
                originePastille.current =
                  pastilleParcours.current?.getBoundingClientRect() ?? null;
                play('tap');
                haptic('tap');
                setParcours(true);
              }}
              // 0.94 comme partout ailleurs : à 0.97 l'enfoncement se voyait à peine,
              // et un geste qu'on ne sent pas partir se lit comme un geste téléporté.
              whileTap={{ scale: 0.94 }}
              transition={SPRING.micro}
              className="verre mt-3 flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[13px] text-neige"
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
          {/* L'arrière-plan d'abord — montagnes, lignes d'arbres, nuages — puis le
              ruban, puis les motifs. Tout cela vit sous la guirlande et sous les
              portes : c'est du décor, il ne doit jamais passer devant une cible. */}
          {/* Le sol d'abord : il est la surface, tout le reste est posé dessus.
              Lui et l'horizon debordent la colonne et couvrent toute la fenetre —
              seuls le ruban, les portes et les motifs restent dans la colonne. */}
          {trail && (
            <Sol
              positions={trail.positions}
              yHorizon={trail.yHorizon}
              hauteur={trail.height}
              largeurEcran={largeurEcran}
              largeurColonne={largeur}
              path={trail.pathRuban}
            />
          )}
          {/* Les fonds peints, deux par zone. Ils remplacent les sprites repetes
              de l'horizon : on ne voit plus quatre fois le meme motif du 1er au
              24, on traverse quatre lieux. */}
          {trail && (
            <BandesDeZone
              positions={trail.positions}
              yHorizon={trail.yHorizon}
              hauteur={trail.height}
              largeurEcran={largeurEcran}
            />
          )}
          {/* Le ciel garde ses nuages et sa brume : ils ne sont d'aucune zone. */}
          {trail && (
            <Horizon largeur={largeur} largeurEcran={largeurEcran} yHorizon={trail.yHorizon} />
          )}
          {trail && <Ruban path={trail.pathRuban} largeur={largeur} hauteur={trail.height} />}
          {trail && (
            <Motifs
              positions={trail.positions}
              largeur={largeur}
              yHorizon={trail.yHorizon}
              jourCourant={state?.currentDay ?? 0}
            />
          )}

          {/* Le chalet, au bout. Il est la des le premier soir, sombre : on peut
              descendre le regarder de loin le 1er decembre, et c'est ce qui
              donne une direction au sentier. */}
          {trail && (
            <Chalet
              x={trail.xChalet}
              y={trail.yChalet}
              taille={trail.tailleChalet}
            />
          )}

          {/* La brume basse, **apres** le chalet : la maison est posee dedans, et
              non plaquee devant la bande d'arbres. */}
          {trail && (
            <BrumeHorizon yHorizon={trail.yHorizon} largeurEcran={largeurEcran} />
          )}

          {/* Le traineau, gare dans la neige a cote du chalet. Il est la des le
              premier soir : celui qui passe dans le ciel se rate, celui-ci non. */}
          {trail && (
            <TraineauGare
              x={8}
              y={trail.yHorizon + 42}
              taille={Math.min(74, trail.tailleChalet * 0.34)}
            />
          )}

          {/* Le pouls du cabinet, au pied du sentier.
              Anonyme, sans nom et sans rang : il dit « vous n'êtes pas seul ce
              soir », ce qui est une raison de revenir, alors qu'un classement
              permanent serait une raison de se comparer. */}
          {trail && (pouls?.ouvertesAujourdhui ?? 0) > 0 && (
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: EASE.entree }}
              className="absolute inset-x-0 text-center text-[12.5px] text-neige/55"
              style={{ top: trail.height - 46 }}
            >
              <span className="font-semibold text-or-clair/85 tabular-nums">
                {pouls?.ouvertesAujourdhui}
              </span>{' '}
              porte{(pouls?.ouvertesAujourdhui ?? 0) > 1 ? 's' : ''} ouverte
              {(pouls?.ouvertesAujourdhui ?? 0) > 1 ? 's' : ''} aujourd&apos;hui chez Forsides
            </motion.p>
          )}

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

          {/* L'état manque : on le dit, au lieu de laisser le décor tourner à vide.
              Le sentier ne dépend que de la largeur, il s'affiche donc toujours —
              et sans ce message on croirait l'application cassée sans savoir
              pourquoi. */}
          {!state && (
            <div className="absolute inset-x-0 top-24 px-6">
              <Colonne>
                <div className="verre rounded-[20px] p-5 text-center">
                  {panne ? (
                    <>
                      <p className="text-[14.5px] leading-relaxed text-neige/90">{panne}</p>
                      <motion.button
                        type="button"
                        onClick={() => void charger()}
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING.micro}
                        className="mt-4 h-12 w-full rounded-[12px] bg-linear-to-b from-or-clair to-or font-semibold text-bordeaux"
                      >
                        Réessayer
                      </motion.button>
                    </>
                  ) : (
                    <p className="text-[14px] text-neige/70" aria-live="polite">
                      Chargement du calendrier…
                    </p>
                  )}
                </div>
              </Colonne>
            </div>
          )}

          {trail && state && (
            // Au-dessus du chalet : la porte 24 est **sur** sa facade, pas derriere.
            // Le z-index doit etre porte par ce conteneur — le transform du
            // parallaxe en fait un contexte d'empilement, et un z-index pose sur
            // une porte a l'interieur n'en sortirait pas.
            <motion.div className="absolute inset-0 z-20" style={parallaxePortes}>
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
                    chargement={jourOuvert === pos.day && !contenu && !erreur}
                    surChalet={pos.day === 24}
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
        {parcoursOuvert && (
          <ProgressionSheet
            key="parcours"
            origine={originePastille.current}
            onClose={() => setParcours(false)}
          />
        )}

        {palier && (
          <Palier key={palier.cle} seuil={palier} onFini={() => setPalier(null)} />
        )}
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
