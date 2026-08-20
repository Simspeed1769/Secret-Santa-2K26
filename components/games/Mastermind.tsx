'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import type { GameProps } from '@/lib/games/types';

/** Mastermind — quatre pions, six couleurs, un nombre d'essais fixé par la difficulté.
 *
 *  Le jeu respecte le contrat : quatre entrées, un score en sortie, aucune idée de
 *  Firebase, de la date ou du numéro du jour.
 *
 *  Deux partis pris méritent d'être écrits noir sur blanc :
 *
 *  1. Aucun glisser-déposer. On touche une couleur dans la palette, elle se pose dans
 *     l'emplacement actif, et l'emplacement suivant devient actif. Toucher un pion déjà
 *     posé le retire. Tout se joue au pouce, d'une seule main.
 *  2. La couleur ne porte jamais l'information seule. Chaque pion a un glyphe interne
 *     distinct, et chaque pastille d'indice a une forme distincte (disque plein, anneau,
 *     point). La grille reste lisible sans percevoir une seule teinte. */

type Phase = 'pret' | 'jeu' | 'fin';
type Glyphe = 'point' | 'anneau' | 'croix' | 'triangle' | 'barre' | 'plein';
type Indice = 'or' | 'givre' | 'vide';

interface Pion {
  nom: string;
  fond: string;
  /** Couleur du glyphe interne : toujours le maximum de contraste sur le fond du pion. */
  trait: string;
  bordure: string;
  glyphe: Glyphe;
}

/** Six teintes du design system, toutes distinctes sur fond nuit, chacune avec sa forme.
 *  Le rouge clair est écarté : trop proche du rouge de marque pour un daltonien comme
 *  pour tout le monde. */
const PIONS: readonly Pion[] = [
  { nom: 'Rouge', fond: '#E2342A', trait: '#F7F4EF', bordure: 'rgba(247,244,239,0.28)', glyphe: 'croix' },
  { nom: 'Ambre', fond: '#F0A03C', trait: '#0B1220', bordure: 'rgba(247,244,239,0.24)', glyphe: 'triangle' },
  { nom: 'Or', fond: '#D4AF6A', trait: '#0B1220', bordure: 'rgba(247,244,239,0.24)', glyphe: 'anneau' },
  { nom: 'Givre', fond: '#8FA8C4', trait: '#0B1220', bordure: 'rgba(247,244,239,0.24)', glyphe: 'barre' },
  { nom: 'Neige', fond: '#F7F4EF', trait: '#0B1220', bordure: 'rgba(11,18,32,0.25)', glyphe: 'point' },
  // Le bordeaux est sombre sur fond nuit : sa bordure est éclaircie pour qu'il se détache.
  { nom: 'Bordeaux', fond: '#5C1A1B', trait: '#F7F4EF', bordure: '#A8524C', glyphe: 'plein' },
] as const;

const GLYPHES: Record<Glyphe, string> = {
  point: 'point',
  anneau: 'anneau',
  croix: 'croix',
  triangle: 'triangle',
  barre: 'barre',
  plein: 'plein',
};

const LONGUEUR = 4;

interface Reglage {
  essais: number;
  /** Une couleur peut-elle apparaître plusieurs fois dans la combinaison ? */
  doublons: boolean;
  libelle: string;
}

const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: { essais: 12, doublons: false, libelle: 'Facile' },
  normal: { essais: 10, doublons: true, libelle: 'Normal' },
  difficile: { essais: 8, doublons: true, libelle: 'Difficile' },
};

interface Essai {
  pions: number[];
  or: number;
  givre: number;
}

/* ------------------------------------------------------------------ règles ---- */

function tirerCombinaison(doublons: boolean): number[] {
  if (doublons) {
    return Array.from({ length: LONGUEUR }, () => Math.floor(Math.random() * PIONS.length));
  }
  const sac = PIONS.map((_, i) => i);
  for (let i = sac.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [sac[i], sac[j]] = [sac[j], sac[i]];
  }
  return sac.slice(0, LONGUEUR);
}

/** Comptage classique : les bien placés d'abord, les présents mal placés ensuite, sur
 *  ce qui reste — sinon une couleur en double serait comptée deux fois. */
function comparer(essai: number[], combinaison: number[]): { or: number; givre: number } {
  let or = 0;
  const resteEssai: number[] = [];
  const resteSecret: number[] = [];

  for (let i = 0; i < LONGUEUR; i += 1) {
    if (essai[i] === combinaison[i]) or += 1;
    else {
      resteEssai.push(essai[i]);
      resteSecret.push(combinaison[i]);
    }
  }

  let givre = 0;
  const disponibles = [...resteSecret];
  for (const couleur of resteEssai) {
    const index = disponibles.indexOf(couleur);
    if (index >= 0) {
      givre += 1;
      disponibles.splice(index, 1);
    }
  }

  return { or, givre };
}

/** Les pastilles sont toujours triées : leur ordre ne doit rien dire de la position
 *  des pions justes, sinon l'indice en donne plus qu'il ne devrait. */
function pastilles(or: number, givre: number): Indice[] {
  return Array.from({ length: LONGUEUR }, (_, i) =>
    i < or ? 'or' : i < or + givre ? 'givre' : 'vide',
  );
}

/* ------------------------------------------------------------- vocabulaire ---- */

/** Glyphe interne d'un pion. Un tracé SVG statique : rien n'y est animé. */
function Marque({ glyphe, trait, taille }: { glyphe: Glyphe; trait: string; taille: number }) {
  if (glyphe === 'plein') return null;
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      style={{ width: taille, height: taille }}
      fill="none"
      stroke={trait}
      strokeWidth={2.6}
      strokeLinecap="round"
    >
      {glyphe === 'point' && <circle cx="12" cy="12" r="3.6" fill={trait} stroke="none" />}
      {glyphe === 'anneau' && <circle cx="12" cy="12" r="6" />}
      {glyphe === 'croix' && <path d="M7 7l10 10M17 7L7 17" />}
      {glyphe === 'triangle' && (
        <path d="M12 5.6L18.6 17H5.4z" fill={trait} stroke="none" />
      )}
      {glyphe === 'barre' && <path d="M5.6 12h12.8" />}
    </svg>
  );
}

function Jeton({ pion, taille }: { pion: Pion; taille: number }) {
  return (
    <span
      aria-hidden
      className="grid place-items-center rounded-full"
      style={{
        width: taille,
        height: taille,
        backgroundColor: pion.fond,
        border: `2px solid ${pion.bordure}`,
      }}
    >
      <Marque glyphe={pion.glyphe} trait={pion.trait} taille={taille * 0.52} />
    </span>
  );
}

function Pastille({ type }: { type: Indice }) {
  if (type === 'or') {
    return <span aria-hidden className="block h-[11px] w-[11px] rounded-full bg-or" />;
  }
  if (type === 'givre') {
    return (
      <span
        aria-hidden
        className="block h-[11px] w-[11px] rounded-full border-[2.5px] border-givre"
      />
    );
  }
  return (
    <span aria-hidden className="grid h-[11px] w-[11px] place-items-center">
      <span className="block h-[3px] w-[3px] rounded-full bg-neige/25" />
    </span>
  );
}

/* --------------------------------------------------------------- composant ---- */

export default function Mastermind({
  onComplete,
  onQuit,
  difficulty,
  reducedMotion,
  muted,
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [combinaison] = useState<number[]>(() => tirerCombinaison(reglage.doublons));
  const [courant, setCourant] = useState<(number | null)[]>(() =>
    Array.from({ length: LONGUEUR }, () => null),
  );
  const [actif, setActif] = useState(0);
  const [essais, setEssais] = useState<Essai[]>([]);
  const [gagne, setGagne] = useState(false);
  const [scoreAffiche, setScoreAffiche] = useState(0);

  const zone = useRef<HTMLDivElement>(null);
  const historique = useRef<HTMLDivElement>(null);
  const minuteries = useRef<number[]>([]);
  const verrou = useRef(false);

  /** Toutes les temporisations passent par ici : la partie peut être quittée en plein
   *  milieu d'une cascade, et rien ne doit continuer à sonner après le démontage. */
  const programmer = useCallback((fn: () => void, delai: number) => {
    minuteries.current.push(window.setTimeout(fn, delai));
  }, []);

  useEffect(
    () => () => {
      minuteries.current.forEach((id) => window.clearTimeout(id));
      minuteries.current = [];
    },
    [],
  );

  const coups = essais.length;
  const complet = courant.every((p) => p !== null);
  const meilleurPlacement = useMemo(
    () => essais.reduce((max, e) => Math.max(max, e.or), 0),
    [essais],
  );

  /** Le score est le nombre d'essais restants, ramené sur 0–100. Trouver du premier coup
   *  vaut 100, épuiser ses essais vaut 0. Un échec ne rapporte rien. */
  const score = useMemo(() => {
    if (!gagne) return 0;
    const restants = reglage.essais - coups;
    return Math.max(0, Math.min(100, Math.round((restants / (reglage.essais - 1)) * 100)));
  }, [gagne, coups, reglage.essais]);

  /* ------------------------------------------- décompte du score en fin ---- */

  useEffect(() => {
    if (phase !== 'fin') return;
    if (reducedMotion) {
      setScoreAffiche(score);
      return;
    }
    let valeur = 0;
    const pas = window.setInterval(() => {
      valeur += Math.max(1, Math.round(score / 24));
      if (valeur >= score) {
        valeur = score;
        window.clearInterval(pas);
        const rect = zone.current?.getBoundingClientRect();
        if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height * 0.3, 46);
        play('sparkle');
      }
      setScoreAffiche(valeur);
    }, 28);
    return () => window.clearInterval(pas);
  }, [phase, score, reducedMotion]);

  /* Le dernier essai reste visible sans que le pouce ait à remonter la liste. */
  useEffect(() => {
    if (phase !== 'jeu' || !historique.current) return;
    historique.current.scrollTo({
      top: historique.current.scrollHeight,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [coups, phase, reducedMotion]);

  /* ------------------------------------------------------------- gestes ---- */

  const poser = useCallback(
    (couleur: number) => {
      if (phase !== 'jeu' || verrou.current) return;
      play('tap');
      haptic('tap');
      setCourant((precedent) => {
        const suivant = [...precedent];
        suivant[actif] = couleur;
        return suivant;
      });
      // L'emplacement actif avance seul : quatre taps suffisent à composer une ligne.
      setActif((index) => {
        const vide = courant.findIndex((p, i) => i > index && p === null);
        return vide >= 0 ? vide : Math.min(index + 1, LONGUEUR - 1);
      });
    },
    [phase, actif, courant],
  );

  /** Toucher un emplacement : rempli, on retire le pion ; vide, on s'y place. */
  const viser = useCallback(
    (index: number) => {
      if (phase !== 'jeu' || verrou.current) return;
      play('tap');
      haptic('tap');
      setCourant((precedent) => {
        const suivant = [...precedent];
        suivant[index] = null;
        return suivant;
      });
      setActif(index);
    },
    [phase],
  );

  const proposer = useCallback(() => {
    if (phase !== 'jeu' || verrou.current) return;
    if (courant.some((p) => p === null)) return;

    const pions = courant as number[];
    const { or, givre } = comparer(pions, combinaison);
    const suivants = [...essais, { pions, or, givre }];
    const juste = or === LONGUEUR;
    const fini = juste || suivants.length >= reglage.essais;

    verrou.current = true;
    setEssais(suivants);
    setCourant(Array.from({ length: LONGUEUR }, () => null));
    setActif(0);
    play('reveal');
    haptic('open');

    /* Les pastilles tombent en cascade : le pic sonore de chacune est calé sur son
       apparition, pas sur l'appui. En mouvement réduit, elles arrivent d'un bloc et
       ne produisent qu'un seul son. */
    const marquees = or + givre;
    if (reducedMotion) {
      if (marquees > 0) programmer(() => play('tap'), 90);
    } else {
      for (let i = 0; i < marquees; i += 1) {
        programmer(() => play('tap'), 110 + i * 34);
      }
    }

    if (fini) {
      setGagne(juste);
      programmer(() => {
        play(juste ? 'correct' : 'wrong');
        haptic(juste ? 'success' : muted ? 'open' : 'error');
        setPhase('fin');
      }, 560);
    } else {
      programmer(() => {
        verrou.current = false;
      }, 260);
    }
  }, [phase, courant, combinaison, essais, reglage.essais, reducedMotion, muted, programmer]);

  /* Le clavier physique reste utilisable : l'application tourne aussi sur desktop. */
  useEffect(() => {
    if (phase !== 'jeu') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '6') poser(Number(e.key) - 1);
      else if (e.key === 'Backspace') viser(Math.max(0, actif - (courant[actif] === null ? 1 : 0)));
      else if (e.key === 'Enter') proposer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, poser, viser, proposer, actif, courant]);

  /* ------------------------------------------------------------- consigne ---- */

  if (phase === 'pret') {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
            Jeu · {reglage.libelle}
          </p>
          <h2 className="mt-2 font-display text-[27px] leading-tight text-neige">Mastermind</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-neige/85">
            Quatre pions, six couleurs, {reglage.essais} essais pour retrouver la combinaison
            cachée. Après chaque proposition, une pastille dorée signale un pion bien placé, une
            pastille givrée un pion présent mais ailleurs.
          </p>
          <p className="mt-2 text-[13.5px] leading-relaxed text-givre">
            {reglage.doublons
              ? 'Une couleur peut apparaître plusieurs fois.'
              : 'Les quatre couleurs sont toutes différentes.'}{' '}
            Touchez un pion posé pour le retirer.
          </p>
        </div>

        <motion.button
          type="button"
          onClick={() => {
            setPhase('jeu');
            play('reveal');
            haptic('open');
          }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING.micro}
          className="h-[56px] rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
        >
          Commencer
        </motion.button>

        <button
          type="button"
          onClick={onQuit}
          className="mx-auto min-h-[44px] px-2 text-[13.5px] text-neige/55 underline-offset-4 hover:text-neige hover:underline"
        >
          Plus tard
        </button>
      </div>
    );
  }

  /* -------------------------------------------------------------- résultat ---- */

  if (phase === 'fin') {
    return (
      <div ref={zone} className="flex flex-col items-center gap-6 py-2 text-center">
        <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
          {gagne ? 'Combinaison trouvée' : 'Essais épuisés'}
        </p>

        <div className="relative grid place-items-center">
          <div aria-hidden className="halo-or absolute -inset-12 rounded-full opacity-70" />
          <motion.p
            className="relative font-display text-[72px] leading-none texte-or"
            initial={reducedMotion ? {} : { scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING.pop}
          >
            {scoreAffiche}
          </motion.p>
          <p className="relative mt-1 text-[13px] tracking-[0.2em] text-givre uppercase">sur 100</p>
        </div>

        {/* La combinaison est révélée dans les deux cas : on ne referme pas une porte
            sur une question sans réponse. */}
        <div className="flex flex-col items-center gap-2">
          <p className="text-[11px] tracking-[0.2em] text-givre uppercase">La combinaison</p>
          <ul className="flex list-none gap-2">
            {combinaison.map((couleur, i) => (
              <motion.li
                key={i}
                initial={reducedMotion ? false : { scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ ...SPRING.pop, delay: reducedMotion ? 0 : 0.1 + i * 0.04 }}
              >
                <span className="sr-only">{PIONS[couleur].nom}</span>
                <Jeton pion={PIONS[couleur]} taille={44} />
              </motion.li>
            ))}
          </ul>
        </div>

        <div className="flex w-full justify-center gap-3">
          {[
            { valeur: `${coups}/${reglage.essais}`, libelle: 'essais joués' },
            { valeur: `${meilleurPlacement}`, libelle: 'meilleur placement' },
            { valeur: reglage.libelle, libelle: 'difficulté' },
          ].map((carte) => (
            <div
              key={carte.libelle}
              className="flex-1 rounded-[14px] border border-neige/10 bg-neige/[0.04] px-2 py-3"
            >
              <p className="font-display text-[20px] leading-none text-neige">{carte.valeur}</p>
              <p className="mt-1.5 text-[11px] leading-tight text-givre">{carte.libelle}</p>
            </div>
          ))}
        </div>

        <motion.button
          type="button"
          onClick={() => onComplete(score)}
          whileTap={{ scale: 0.97 }}
          transition={SPRING.micro}
          className="h-[54px] w-full rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
        >
          Valider la case
        </motion.button>
      </div>
    );
  }

  /* ------------------------------------------------------------- la partie ---- */

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[18px] leading-none text-neige">
          Essai {Math.min(coups + 1, reglage.essais)}
          <span className="text-givre"> sur {reglage.essais}</span>
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-givre">
          <Pastille type="or" />
          bien placé
          <span className="px-0.5 text-neige/25">·</span>
          <Pastille type="givre" />
          mal placé
        </span>
      </div>

      {/* Historique : les essais joués, du plus ancien au plus récent. */}
      <div
        ref={historique}
        className="max-h-[168px] min-h-[56px] overflow-y-auto rounded-[16px] border border-neige/10 bg-neige/[0.04] px-3 py-2"
      >
        {coups === 0 ? (
          <p className="py-3 text-center text-[12.5px] text-givre">
            Composez une combinaison, puis proposez-la.
          </p>
        ) : (
          <ul className="flex list-none flex-col gap-2">
            {essais.map((essai, ligne) => (
              <motion.li
                key={ligne}
                className="flex items-center gap-3"
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: EASE.entree }}
              >
                <span className="w-[14px] shrink-0 text-right font-display text-[12px] text-neige/35">
                  {ligne + 1}
                </span>
                <span className="sr-only">
                  {essai.pions.map((c) => PIONS[c].nom).join(', ')} — {essai.or} bien placés,{' '}
                  {essai.givre} présents mais mal placés
                </span>
                <span aria-hidden className="flex gap-1.5">
                  {essai.pions.map((couleur, i) => (
                    <Jeton key={i} pion={PIONS[couleur]} taille={28} />
                  ))}
                </span>
                <span aria-hidden className="grid w-[26px] shrink-0 grid-cols-2 gap-1">
                  {pastilles(essai.or, essai.givre).map((type, i) => (
                    <motion.span
                      key={i}
                      className="block"
                      initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ ...SPRING.pop, delay: reducedMotion ? 0 : 0.11 + i * 0.034 }}
                    >
                      <Pastille type={type} />
                    </motion.span>
                  ))}
                </span>
              </motion.li>
            ))}
          </ul>
        )}
      </div>

      {/* La ligne en cours : quatre emplacements de 64 px, tous au pouce. */}
      <div className="flex justify-center gap-2.5">
        {courant.map((couleur, i) => (
          <motion.button
            key={i}
            type="button"
            onClick={() => viser(i)}
            whileTap={{ scale: 0.94 }}
            transition={SPRING.micro}
            aria-label={`Emplacement ${i + 1}${couleur === null ? ', vide' : `, ${PIONS[couleur].nom}, ${GLYPHES[PIONS[couleur].glyphe]}`}`}
            className="relative grid h-[64px] w-[64px] place-items-center rounded-full"
          >
            <AnimatePresence>
              {actif === i && (
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-full border-2 border-or/70"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={
                    reducedMotion
                      ? { opacity: 1, scale: 1 }
                      : { opacity: [0.55, 1, 0.55], scale: [1, 1.06, 1] }
                  }
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={
                    reducedMotion
                      ? { duration: 0.16 }
                      : { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }
                  }
                />
              )}
            </AnimatePresence>

            {couleur === null ? (
              <span
                aria-hidden
                className="block h-[52px] w-[52px] rounded-full border border-dashed border-neige/20 bg-neige/[0.03]"
              />
            ) : (
              <motion.span
                key={couleur}
                initial={reducedMotion ? false : { scale: 0.55, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING.pop}
              >
                <Jeton pion={PIONS[couleur]} taille={52} />
              </motion.span>
            )}
          </motion.button>
        ))}
      </div>

      <motion.button
        type="button"
        onClick={proposer}
        disabled={!complet}
        whileTap={complet ? { scale: 0.97 } : undefined}
        transition={SPRING.micro}
        className={`h-[56px] rounded-[14px] font-semibold ${
          complet
            ? 'bg-linear-to-b from-rouge-clair to-rouge text-neige'
            : 'border border-neige/10 bg-neige/[0.04] text-neige/35'
        }`}
      >
        Proposer
      </motion.button>

      {/* La palette : six cibles, trois par ligne, nom sous le pion. */}
      <div className="grid grid-cols-3 gap-2">
        {PIONS.map((pion, index) => (
          <motion.button
            key={pion.nom}
            type="button"
            onClick={() => poser(index)}
            whileTap={{ scale: 0.94 }}
            transition={SPRING.micro}
            aria-label={`${pion.nom}, ${GLYPHES[pion.glyphe]}`}
            className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-[14px] border border-neige/12 bg-neige/5"
          >
            <Jeton pion={pion} taille={38} />
            <span className="text-[10.5px] leading-none text-givre">{pion.nom}</span>
          </motion.button>
        ))}
      </div>

      <button
        type="button"
        onClick={onQuit}
        className="mx-auto min-h-[44px] px-2 text-[13px] text-neige/45 underline-offset-4 hover:text-neige/80 hover:underline"
      >
        Abandonner
      </button>
    </div>
  );
}
