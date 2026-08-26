'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BoutonJeu,
  Chassis,
  EcranConsigne,
  EcranFin,
  Piece,
  Plateau,
  Signal,
} from '@/components/games/chassis';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { CHUTE, evenementDuCoup, retour, type Evenement } from '@/lib/games/grammaire';
import { EASE, SPRING } from '@/lib/motion';
import { LIBELLES_DIFFICULTE, type GameProps } from '@/lib/games/types';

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

/** La révélation des indices — le seul endroit du jeu où l'on ne fait rien
 *  d'autre que regarder.
 *
 *  Cent cinquante millisecondes entre deux pastilles. En dessous de cent, on lit un
 *  résultat ; au-dessus de deux cents, on attend une machine. À cent cinquante, on
 *  compte — et compter, dans un mastermind, c'est jouer. */
const INDICE = { depart: 130, ecart: 150 } as const;

/** La solution, à la fin de la partie : les pions **se retournent**, un par un.
 *
 *  Ils ne se posent pas, ils se révèlent — face cachée d'abord, puis un demi-tour.
 *  C'est la seule chose qui reste à voir quand la partie est finie, et l'on ne
 *  montre pas la réponse d'une énigme en la faisant apparaître. */
const REVELATION = { ecart: 0.18, duree: 0.42 } as const;

interface Reglage {
  essais: number;
  /** Une couleur peut-elle apparaître plusieurs fois dans la combinaison ? */
  doublons: boolean;
}

const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: { essais: 12, doublons: false },
  normal: { essais: 10, doublons: true },
  difficile: { essais: 8, doublons: true },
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
      {/* Le losange plein du bordeaux. Il manquait : le pion se distinguait alors
          par sa seule couleur, ce que ce jeu s'interdit précisément. */}
      {glyphe === 'plein' && <path d="M12 5.4 18.6 12 12 18.6 5.4 12z" fill={trait} stroke="none" />}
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
  /** La série, ici, est une **progression** : un essai qui place mieux que tous les
   *  précédents. C'est la seule lecture honnête du mastermind — on n'y a pas
   *  « raison » ou « tort », on s'approche ou l'on tourne en rond — et elle produit
   *  exactement ce que la grammaire attend : une intensité qui monte quand le
   *  joueur resserre. */
  const [serie, setSerie] = useState(0);
  const [signal, setSignal] = useState<{ evenement: Evenement | null; coup: number }>({
    evenement: null,
    coup: 0,
  });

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

    /* **C'est ici qu'est tout le suspense.** Les quatre pastilles se révèlent une par
       une, cent cinquante millisecondes d'écart, et jamais d'un coup : six cents
       millisecondes pendant lesquelles on compte les dorées en retenant son souffle.
       Les afficher ensemble économiserait une demi-seconde et supprimerait le jeu.

       Les quatre défilent, y compris les vides — une pastille creuse qui arrive à son
       tour dit « non, pas celle-là » ; les quatre d'un bloc ne disent rien. Seules les
       marquées sonnent, et chacune monte d'un demi-ton sur la précédente. */
    const marquees = or + givre;
    if (reducedMotion) {
      if (marquees > 0) programmer(() => play('tap'), 90);
    } else {
      for (let i = 0; i < marquees; i += 1) {
        programmer(() => play('tap', { demiTons: i * 2 }), INDICE.depart + i * INDICE.ecart);
      }
    }

    /* Le verdict du coup arrive **après** les pastilles, jamais pendant : on ne
       félicite pas quelqu'un avant de lui avoir montré pourquoi. « Juste » ici, ce
       n'est pas « gagné » — c'est un essai qui place mieux que tous les précédents. */
    const progres = or > meilleurPlacement;
    const serieApres = progres ? serie + 1 : 0;
    const evenement = evenementDuCoup(progres, serieApres, serie);
    programmer(
      () => {
        setSerie(serieApres);
        retour(evenement, serieApres);
        setSignal((s) => ({ evenement, coup: s.coup + 1 }));
      },
      reducedMotion ? 160 : INDICE.depart + LONGUEUR * INDICE.ecart,
    );

    if (fini) {
      setGagne(juste);
      programmer(() => setPhase('fin'), reducedMotion ? 900 : INDICE.depart + LONGUEUR * INDICE.ecart + 620);
    } else {
      programmer(
        () => {
          verrou.current = false;
        },
        reducedMotion ? 260 : INDICE.depart + LONGUEUR * INDICE.ecart,
      );
    }
  }, [
    phase,
    courant,
    combinaison,
    essais,
    reglage.essais,
    reducedMotion,
    programmer,
    meilleurPlacement,
    serie,
  ]);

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
      <EcranConsigne
        titre="Mastermind"
        difficulte={difficulty}
        onCommencer={() => setPhase('jeu')}
        onQuit={onQuit}
        reducedMotion={reducedMotion}
      >
        <p>
          Quatre pions, six couleurs, {reglage.essais} essais pour retrouver la combinaison cachée.
          Après chaque proposition, une pastille dorée signale un pion bien placé, une pastille
          givrée un pion présent mais ailleurs.
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-givre">
          {reglage.doublons
            ? 'Une couleur peut apparaître plusieurs fois.'
            : 'Les quatre couleurs sont toutes différentes.'}{' '}
          Touchez un pion posé pour le retirer.
        </p>
      </EcranConsigne>
    );
  }

  /* -------------------------------------------------------------- résultat ---- */

  if (phase === 'fin') {
    return (
      <EcranFin
        entete={gagne ? 'Combinaison trouvée' : 'Essais épuisés'}
        score={score}
        cartes={[
          { valeur: `${coups}/${reglage.essais}`, libelle: 'essais joués' },
          { valeur: `${meilleurPlacement}`, libelle: 'meilleur placement' },
          { valeur: LIBELLES_DIFFICULTE[difficulty], libelle: 'difficulté' },
        ]}
        onComplete={onComplete}
        reducedMotion={reducedMotion}
      >
        {/* La combinaison est révélée dans les deux cas : on ne referme pas une porte
            sur une question sans réponse. */}
        <div className="flex flex-col items-center gap-2">
          <p className="text-[11px] tracking-[0.2em] text-givre uppercase">La combinaison</p>
          <ul className="flex list-none gap-2">
            {combinaison.map((couleur, i) => (
              <li key={i} style={{ perspective: 420 }}>
                <span className="sr-only">{PIONS[couleur].nom}</span>
                {/* Face cachée, puis demi-tour. Le dos est un disque nu : c'est le
                    pion tant qu'on ne l'a pas retourné. */}
                <motion.span
                  aria-hidden
                  className="relative block h-[44px] w-[44px]"
                  style={{ transformStyle: 'preserve-3d' }}
                  initial={reducedMotion ? false : { rotateY: 180 }}
                  animate={{ rotateY: 0 }}
                  transition={
                    reducedMotion
                      ? { duration: 0.2 }
                      : { duration: REVELATION.duree, delay: 0.35 + i * REVELATION.ecart, ease: EASE.standard }
                  }
                >
                  <span className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                    <Jeton pion={PIONS[couleur]} taille={44} />
                  </span>
                  <span
                    className="absolute inset-0 rounded-full border border-neige/12 bg-linear-to-b from-nuit-2 to-nuit"
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  />
                </motion.span>
              </li>
            ))}
          </ul>
        </div>
      </EcranFin>
    );
  }

  /* ------------------------------------------------------------- la partie ---- */

  return (
    <Chassis
      etape={`Essai ${Math.min(coups + 1, reglage.essais)} sur ${reglage.essais}`}
      avancement={coups / reglage.essais}
      compteur={{ valeur: `${meilleurPlacement}`, libelle: 'bien placés' }}
      serie={serie}
      onQuit={onQuit}
      reducedMotion={reducedMotion}
    >
      <Plateau className="flex flex-col gap-4">
      <Piece reducedMotion={reducedMotion} className="flex items-center justify-end">
        <span className="flex items-center gap-1.5 text-[11px] text-givre">
          <Pastille type="or" />
          bien placé
          <span className="px-0.5 text-neige/25">·</span>
          <Pastille type="givre" />
          mal placé
        </span>
      </Piece>

      {/* Historique : les essais joués, du plus ancien au plus récent. C'est là que
          se pose le signal du coup — sur la ligne qu'on vient d'écrire. */}
      <Piece reducedMotion={reducedMotion}>
      <Signal evenement={signal.evenement} coup={signal.coup} reducedMotion={reducedMotion} rayon={16}>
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
                      initial={reducedMotion || ligne < coups - 1 ? false : { scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        ...SPRING.pop,
                        delay: reducedMotion ? 0 : (INDICE.depart + i * INDICE.ecart) / 1000,
                      }}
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
      </Signal>
      </Piece>

      {/* La ligne en cours : quatre emplacements de 64 px, tous au pouce. */}
      <Piece reducedMotion={reducedMotion} className="flex justify-center gap-2.5">
        {courant.map((couleur, i) => (
          <BoutonJeu
            key={i}
            onPress={() => viser(i)}
            reducedMotion={reducedMotion}
            ton="nu"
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
              /* Le pion **tombe** dans son emplacement : il arrive de trente pixels
                 plus haut, sur le ressort lourd de la grammaire, et rebondit une
                 fois avant de se poser. Un pion qui apparaît est une case remplie ;
                 un pion qui tombe est un geste qu'on vient de faire. */
              <motion.span
                key={couleur}
                initial={reducedMotion ? false : { y: -30, scale: 0.8, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                transition={reducedMotion ? { duration: 0.14 } : CHUTE}
              >
                <Jeton pion={PIONS[couleur]} taille={52} />
              </motion.span>
            )}
          </BoutonJeu>
        ))}
      </Piece>

      <Piece reducedMotion={reducedMotion}>
        <BoutonJeu
          onPress={proposer}
          disabled={!complet}
          reducedMotion={reducedMotion}
          ton="nu"
          respire={complet}
          className={`h-[56px] w-full rounded-[14px] font-semibold ${
            complet
              ? 'bg-linear-to-b from-rouge-clair to-rouge text-neige'
              : 'border border-neige/10 bg-neige/[0.04] text-neige/35'
          }`}
        >
          Proposer
        </BoutonJeu>
      </Piece>

      {/* La palette : six cibles, trois par ligne, nom sous le pion. */}
      <Plateau className="grid grid-cols-3 gap-2">
        {PIONS.map((pion, index) => (
          <BoutonJeu
            key={pion.nom}
            onPress={() => poser(index)}
            reducedMotion={reducedMotion}
            cascade
            respire
            index={index}
            ton="nu"
            aria-label={`${pion.nom}, ${GLYPHES[pion.glyphe]}`}
            className="flex h-[76px] w-full flex-col items-center justify-center gap-1.5 rounded-[14px] border border-neige/12 bg-neige/5"
          >
            <Jeton pion={pion} taille={38} />
            <span className="text-[10.5px] leading-none text-givre">{pion.nom}</span>
          </BoutonJeu>
        ))}
      </Plateau>
      </Plateau>
    </Chassis>
  );
}
