'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { BoutonJeu, Chassis, EcranConsigne, EcranFin, Piece, Plateau, Signal } from '@/components/games/chassis';
import { CHUTE, evenementDuCoup, retour, type Evenement } from '@/lib/games/grammaire';
import { EASE, SPRING } from '@/lib/motion';
import type { GameProps } from '@/lib/games/types';

/** Calcul mental — le jeu de référence du catalogue.
 *
 *  Il respecte le contrat à la lettre : quatre entrées, un score en sortie, et
 *  aucune idée de ce qu'est Firebase, une date ou une porte.
 *
 *  Il ne dessine plus ni son minuteur, ni son score, ni son écran de fin : tout
 *  cela appartient au châssis (components/games/chassis/), qui le rend à
 *  l'identique pour les six. Ce fichier ne contient donc plus que ce qui lui est
 *  propre — tirer une opération, la corriger, compter les points.
 */

type Phase = 'pret' | 'jeu' | 'fin';
type Operation = '+' | '−' | '×';

interface Question {
  a: number;
  b: number;
  op: Operation;
  reponse: number;
}

interface Reglage {
  duree: number;
  /** Points à atteindre pour décrocher 100. */
  cible: number;
  tirer: () => Question;
}

const entier = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

function additionSoustraction(min: number, max: number): Question {
  const a = entier(min, max);
  const b = entier(min, max);
  if (Math.random() < 0.5) return { a, b, op: '+', reponse: a + b };
  // Jamais de résultat négatif : on n'ajoute pas une difficulté qu'on n'a pas choisie.
  const [grand, petit] = a >= b ? [a, b] : [b, a];
  return { a: grand, b: petit, op: '−', reponse: grand - petit };
}

function produit(minA: number, maxA: number, minB: number, maxB: number): Question {
  const a = entier(minA, maxA);
  const b = entier(minB, maxB);
  return { a, b, op: '×', reponse: a * b };
}

const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: {
    duree: 60,
    cible: 150,
    tirer: () => (Math.random() < 0.7 ? additionSoustraction(2, 20) : produit(2, 9, 2, 9)),
  },
  normal: {
    duree: 60,
    cible: 210,
    tirer: () => (Math.random() < 0.6 ? additionSoustraction(4, 49) : produit(3, 12, 3, 12)),
  },
  difficile: {
    duree: 60,
    cible: 280,
    tirer: () => (Math.random() < 0.5 ? additionSoustraction(12, 99) : produit(12, 29, 3, 9)),
  },
};

/** Le multiplicateur monte avec la série et plafonne : la régularité paie,
 *  l'acharnement ne dérape pas. Il double le levier du châssis — le liseré dit
 *  « ça chauffe », le multiplicateur dit de combien. */
function multiplicateur(serie: number): number {
  if (serie >= 9) return 3;
  if (serie >= 6) return 2;
  if (serie >= 3) return 1.5;
  return 1;
}

/** Le multiplicateur de série est une **flamme**, pas un chiffre.
 *
 *  « ×2 » se lit ; une flamme se voit. Le joueur n’a pas le temps de lire pendant
 *  soixante secondes de calcul mental — il a le temps de remarquer que le foyer, en
 *  haut de l’ardoise, a grandi. C’est le même foyer que celui du décor, la même
 *  couleur, et cela ne demande au joueur d’apprendre aucun nouveau symbole.
 *
 *  Le chiffre reste, mais pour les lecteurs d’écran seuls : une flamme n’a pas de
 *  valeur, et « multiplicateur trois » doit rester lisible sans la voir. */
function Flamme({ facteur, reducedMotion }: { facteur: number; reducedMotion: boolean }) {
  const taille = facteur >= 3 ? 1.12 : facteur >= 2 ? 0.88 : 0.66;

  return (
    <div className="pointer-events-none absolute top-2.5 right-3 grid h-9 w-9 place-items-center">
      <span className="sr-only" aria-live="polite">
        {facteur > 1 ? `Multiplicateur ${facteur}` : ''}
      </span>
      <AnimatePresence>
        {facteur > 1 && (
          <motion.span
            key="flamme"
            aria-hidden
            className="absolute grid place-items-center"
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: 1, scale: taille }}
            exit={{ opacity: 0, scale: 0.3 }}
            transition={SPRING.pop}
          >
            {/* Le halo est une couche pré-rendue qu’on met à l’échelle — jamais un
                filtre, jamais une ombre animée. */}
            <span className="halo-diffus absolute -inset-4 rounded-full opacity-70" />
            <motion.svg
              viewBox="0 0 24 24"
              className="relative h-8 w-8"
              // La flamme respire : une flamme immobile est un logo. Deux pour cent
              // d’échelle suffisent, et le compositeur les fait pour rien.
              animate={reducedMotion ? {} : { scale: [1, 1.06, 0.97, 1] }}
              transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
            >
              <path
                d="M12 3c3 3.6 5.5 5.7 5.5 9.2a5.5 5.5 0 0 1-11 0c0-2.1 1-3.6 2.4-5.2.4 1.4 1.1 2.2 2 2.5.2-2.4.5-4.3 1.1-6.5z"
                fill="#F0A03C"
              />
              <path
                d="M12 10.5c1.4 1.7 2.4 2.8 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.3.9-2.4 2.4-4.4z"
                fill="#F0DCA8"
              />
            </motion.svg>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'effacer', '0', 'valider'] as const;
type Touche = (typeof TOUCHES)[number];

export default function CalculMental({
  onComplete,
  onQuit,
  difficulty,
  reducedMotion,
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [question, setQuestion] = useState<Question>(() => reglage.tirer());
  const [saisie, setSaisie] = useState('');
  const [restant, setRestant] = useState(reglage.duree);
  const [points, setPoints] = useState(0);
  const [serie, setSerie] = useState(0);
  const [meilleureSerie, setMeilleure] = useState(0);
  const [justes, setJustes] = useState(0);
  const [tentatives, setTentatives] = useState(0);
  /** Le signal du coup : l'événement, et son numéro pour que deux coups
   *  identiques se rejouent. */
  const [signal, setSignal] = useState<{ evenement: Evenement | null; coup: number }>({
    evenement: null,
    coup: 0,
  });

  /** L’ardoise : l’opération et la saisie. C’est de son centre que part la gerbe. */
  const ardoise = useRef<HTMLDivElement>(null);

  const score = useMemo(
    () => Math.max(0, Math.min(100, Math.round((points / reglage.cible) * 100))),
    [points, reglage.cible],
  );

  /* ------------------------------------------------------------ minuterie ---- */

  useEffect(() => {
    if (phase !== 'jeu') return;
    const fin = Date.now() + reglage.duree * 1000;

    const tic = window.setInterval(() => {
      const secondes = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      setRestant(secondes);
      if (secondes === 0) {
        window.clearInterval(tic);
        setPhase('fin');
      }
    }, 250);

    return () => window.clearInterval(tic);
  }, [phase, reglage.duree]);

  /* ---------------------------------------------------------------- coup ---- */

  const valider = useCallback(
    (valeur: string) => {
      if (valeur === '') return;
      const juste = Number(valeur) === question.reponse;
      setTentatives((t) => t + 1);

      const serieApres = juste ? serie + 1 : 0;
      if (juste) {
        setMeilleure((m) => Math.max(m, serieApres));
        setJustes((j) => j + 1);
        setPoints((p) => p + Math.round(10 * multiplicateur(serieApres)));
      }
      setSerie(serieApres);

      // La grammaire décide du signal : ce jeu ne choisit ni son son, ni sa
      // vibration, ni sa couleur. Voir lib/games/grammaire.ts.
      const evenement = evenementDuCoup(juste, serieApres, serie);
      retour(evenement, serieApres);
      setSignal((s) => ({ evenement, coup: s.coup + 1 }));

      /* L’opération explose en grains d’or, depuis l’endroit exact où le joueur
         lisait. La gerbe part au même instant que le son : c’est le pic, et il n’y
         en a qu’un. Plus la série est longue, plus la gerbe est dense — le seul
         effet du jeu qui grandisse avec le joueur, avec la flamme. */
      if (juste && !reducedMotion) {
        const rect = ardoise.current?.getBoundingClientRect();
        if (rect) {
          burst(rect.x + rect.width / 2, rect.y + rect.height / 2, 18 + Math.min(serieApres, 8) * 4);
        }
      }

      setSaisie('');
      setQuestion(reglage.tirer());
    },
    [question.reponse, serie, reglage, reducedMotion],
  );

  const taper = useCallback(
    (touche: Touche) => {
      if (phase !== 'jeu') return;

      if (touche === 'effacer') {
        setSaisie((s) => s.slice(0, -1));
        return;
      }
      if (touche === 'valider') {
        valider(saisie);
        return;
      }

      const suivante = (saisie + touche).slice(0, 5);
      setSaisie(suivante);
      // Auto-validation dès que la longueur atteint celle de la réponse : c'est ce
      // qui donne le rythme, on ne valide pas à la main soixante fois.
      if (suivante.length === String(question.reponse).length) {
        window.setTimeout(() => valider(suivante), 90);
      }
    },
    [phase, saisie, question.reponse, valider],
  );

  // Le clavier physique reste utilisable : l'application tourne aussi sur desktop.
  useEffect(() => {
    if (phase !== 'jeu') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') taper(e.key as Touche);
      else if (e.key === 'Backspace') taper('effacer');
      else if (e.key === 'Enter') taper('valider');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, taper]);

  /* --------------------------------------------------------------- rendu ---- */

  if (phase === 'pret') {
    return (
      <EcranConsigne
        titre="Calcul mental"
        difficulte={difficulty}
        onCommencer={() => setPhase('jeu')}
        onQuit={onQuit}
        reducedMotion={reducedMotion}
      >
        Soixante secondes, autant d&apos;opérations que possible. Les bonnes réponses
        d&apos;affilée font monter le multiplicateur — trois de suite et chaque calcul vaut une
        fois et demie, neuf de suite et il vaut le triple.
      </EcranConsigne>
    );
  }

  if (phase === 'fin') {
    return (
      <EcranFin
        entete="Temps écoulé"
        score={score}
        cartes={[
          { valeur: `${justes}/${tentatives}`, libelle: 'bonnes réponses' },
          { valeur: `${meilleureSerie}`, libelle: 'meilleure série' },
          { valeur: `${points}`, libelle: 'points' },
        ]}
        onComplete={onComplete}
        reducedMotion={reducedMotion}
      />
    );
  }

  const facteur = multiplicateur(serie);

  return (
    <Chassis
      minuteur={{ restant, duree: reglage.duree }}
      compteur={{ valeur: `${points}`, libelle: 'points' }}
      serie={serie}
      onQuit={onQuit}
      reducedMotion={reducedMotion}
    >
      <Plateau className="flex flex-col gap-5">
        {/* L'opération et la saisie. C'est ici que se pose le signal du coup :
            au centre du regard, là où le joueur lisait déjà. */}
        <Piece reducedMotion={reducedMotion}>
          <Signal
            evenement={signal.evenement}
            coup={signal.coup}
            reducedMotion={reducedMotion}
            rayon={18}
          >
            <div
              ref={ardoise}
              className="relative grid place-items-center overflow-hidden rounded-[18px] border border-neige/10 bg-neige/[0.04] py-6"
            >
              <Flamme facteur={facteur} reducedMotion={reducedMotion} />

              {/* L'opération entre par la droite, la précédente sort par la gauche.
                  Les deux se croisent — d'où le positionnement absolu et l'absence de
                  `mode="wait"` : attendre que l'une soit partie pour faire entrer
                  l'autre laisserait un trou de deux cents millisecondes au centre du
                  regard, soixante fois dans la partie. Le débordement est masqué par
                  l'ardoise elle-même : rien ne sort du cadre. */}
              <div className="relative h-[42px] w-full">
                <AnimatePresence initial={false}>
                  <motion.p
                    key={`${question.a}${question.op}${question.b}`}
                    className="absolute inset-0 grid place-items-center font-display text-[34px] leading-none text-neige"
                    initial={reducedMotion ? { opacity: 0 } : { x: 130, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { x: -130, opacity: 0 }}
                    transition={
                      reducedMotion ? { duration: 0.16 } : { duration: 0.34, ease: EASE.standard }
                    }
                  >
                    {question.a} {question.op} {question.b}
                  </motion.p>
                </AnimatePresence>
              </div>

              {/* La saisie. Chaque chiffre **tombe** : il arrive de vingt pixels plus
                  haut, sur un ressort lourd qui dépasse et revient. C'est la seule
                  différence entre un pavé numérique qui affiche et un pavé numérique
                  qu'on a envie de marteler. */}
              <div
                className="mt-3 flex min-h-[40px] items-center justify-center gap-[1px]"
                aria-live="polite"
              >
                <span className="sr-only">{saisie || 'aucun chiffre'}</span>
                {saisie === '' ? (
                  <span aria-hidden className="font-display text-[30px] leading-none text-neige/25">
                    —
                  </span>
                ) : (
                  saisie.split('').map((chiffre, i) => (
                    <motion.span
                      key={`${i}-${chiffre}`}
                      aria-hidden
                      className="font-display text-[30px] leading-none texte-or"
                      initial={reducedMotion ? { opacity: 0 } : { y: -20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={reducedMotion ? { duration: 0.12 } : CHUTE}
                    >
                      {chiffre}
                    </motion.span>
                  ))
                )}
              </div>
            </div>
          </Signal>
        </Piece>

        {/* Pavé numérique : douze cibles, toutes au pouce, toutes en cascade.
            Un plateau dans le plateau — les touches se cadencent entre elles, et
            non avec la carte de l'opération : ce sont deux objets, pas douze. */}
        <Plateau className="grid grid-cols-3 gap-2">
          {TOUCHES.map((touche, i) => (
            <BoutonJeu
              key={touche}
              onPress={() => taper(touche)}
              reducedMotion={reducedMotion}
              cascade
              respire
              index={i}
              ton={touche === 'valider' ? 'or' : 'neutre'}
              aria-label={touche === 'effacer' ? 'Effacer' : touche === 'valider' ? 'Valider' : touche}
              className={`grid h-[64px] w-full place-items-center font-display text-[24px] ${
                touche === 'effacer' ? 'text-givre' : ''
              }`}
            >
              {touche === 'effacer' ? (
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 5h11v14H9L3 12z" />
                  <path d="m13 9 4 6M17 9l-4 6" />
                </svg>
              ) : touche === 'valider' ? (
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                  <path d="m4 12 5 5L20 6" />
                </svg>
              ) : (
                touche
              )}
            </BoutonJeu>
          ))}
        </Plateau>
      </Plateau>
    </Chassis>
  );
}
