'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import type { GameProps } from '@/lib/games/types';

/** Sudoku 6 × 6 — deuxième jeu du catalogue.
 *
 *  Six lignes, six colonnes, six régions de trois colonnes sur deux lignes. Le 9 × 9
 *  a été écarté d'emblée : sur 390 px de large, une case fait 38 px, le chiffre 16 px,
 *  et le jeu devient un exercice de vue plutôt que de logique.
 *
 *  La grille est produite ici, à chaque partie : une solution complète brouillée par
 *  permutations, puis creusée case par case tant que la solution reste unique. Rien
 *  n'est stocké, rien n'est transmis — le jeu ne connaît ni Firebase, ni la date, ni
 *  le numéro du jour.
 *
 *  Parti pris d'ergonomie : un chiffre en conflit reste posé. On signale — rouge et
 *  tremblement — on ne bloque pas. Interdire la saisie fausse revient à résoudre la
 *  grille à la place du joueur. */

type Phase = 'pret' | 'jeu' | 'fin';

const COTE = 6;
const CASES = COTE * COTE;
/** Une région fait trois colonnes de large et deux lignes de haut. */
const REGION_L = 3;
const REGION_H = 2;

/* ------------------------------------------------------------- géométrie ---- */

const ligneDe = (i: number) => (i / COTE) | 0;
const colonneDe = (i: number) => i % COTE;
const regionDe = (i: number) =>
  ((ligneDe(i) / REGION_H) | 0) * 2 + ((colonneDe(i) / REGION_L) | 0);

/** Voisins d'une case : sa ligne, sa colonne, sa région, elle-même exclue.
 *  Table calculée une fois pour toutes — treize entrées par case, et plus jamais
 *  une boucle imbriquée dans le rendu. */
const VOISINS: number[][] = (() => {
  const table: number[][] = [];
  for (let i = 0; i < CASES; i += 1) {
    const liste: number[] = [];
    for (let j = 0; j < CASES; j += 1) {
      if (j === i) continue;
      if (ligneDe(i) === ligneDe(j) || colonneDe(i) === colonneDe(j) || regionDe(i) === regionDe(j)) {
        liste.push(j);
      }
    }
    table.push(liste);
  }
  return table;
})();

/** Les trois unités auxquelles appartient une case : ligne, colonne, région. */
const UNITES: number[][][] = (() => {
  const lignes: number[][] = Array.from({ length: COTE }, () => []);
  const colonnes: number[][] = Array.from({ length: COTE }, () => []);
  const regions: number[][] = Array.from({ length: COTE }, () => []);
  for (let i = 0; i < CASES; i += 1) {
    lignes[ligneDe(i)].push(i);
    colonnes[colonneDe(i)].push(i);
    regions[regionDe(i)].push(i);
  }
  return Array.from({ length: CASES }, (_, i) => [
    lignes[ligneDe(i)],
    colonnes[colonneDe(i)],
    regions[regionDe(i)],
  ]);
})();

/* ------------------------------------------------------------ génération ---- */

function melanger<T>(liste: T[]): T[] {
  const copie = liste.slice();
  for (let i = copie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

/** Solution canonique : chaque ligne décale la précédente de trois à l'intérieur
 *  d'une bande, de un d'une bande à l'autre. Valide par construction. */
function solutionCanonique(): number[] {
  const grille = new Array<number>(CASES);
  for (let l = 0; l < COTE; l += 1) {
    const decalage = (l % REGION_H) * REGION_L + ((l / REGION_H) | 0);
    for (let c = 0; c < COTE; c += 1) {
      grille[l * COTE + c] = ((decalage + c) % COTE) + 1;
    }
  }
  return grille;
}

/** Brouillage par permutations : renumérotation des chiffres, permutation des trois
 *  bandes puis des deux lignes de chaque bande, des deux piles puis des trois colonnes
 *  de chaque pile. Toutes ces opérations préservent la validité. */
function brouiller(base: number[]): number[] {
  const chiffres = melanger([1, 2, 3, 4, 5, 6]);

  const lignes: number[] = [];
  for (const bande of melanger([0, 1, 2])) {
    for (const l of melanger([0, 1])) lignes.push(bande * REGION_H + l);
  }

  const colonnes: number[] = [];
  for (const pile of melanger([0, 1])) {
    for (const c of melanger([0, 1, 2])) colonnes.push(pile * REGION_L + c);
  }

  const grille = new Array<number>(CASES);
  for (let l = 0; l < COTE; l += 1) {
    for (let c = 0; c < COTE; c += 1) {
      grille[l * COTE + c] = chiffres[base[lignes[l] * COTE + colonnes[c]] - 1];
    }
  }
  return grille;
}

function admis(grille: number[], i: number, valeur: number): boolean {
  for (const j of VOISINS[i]) if (grille[j] === valeur) return false;
  return true;
}

/** Compte les solutions et s'arrête à deux : savoir qu'il y en a plusieurs suffit,
 *  savoir combien ne sert à rien. On attaque toujours la case la plus contrainte,
 *  ce qui rend le comptage instantané sur 36 cases. */
function compterSolutions(grille: number[]): number {
  let cible = -1;
  let meilleur = COTE + 1;

  for (let i = 0; i < CASES; i += 1) {
    if (grille[i] !== 0) continue;
    let possibles = 0;
    for (let v = 1; v <= COTE; v += 1) if (admis(grille, i, v)) possibles += 1;
    if (possibles === 0) return 0;
    if (possibles < meilleur) {
      meilleur = possibles;
      cible = i;
      if (possibles === 1) break;
    }
  }

  if (cible < 0) return 1; // plus une case vide : la grille est une solution

  let total = 0;
  for (let v = 1; v <= COTE; v += 1) {
    if (!admis(grille, cible, v)) continue;
    grille[cible] = v;
    total += compterSolutions(grille);
    grille[cible] = 0;
    if (total >= 2) return 2;
  }
  return total;
}

interface Partie {
  /** Les cases pré-remplies, 0 pour une case vide. */
  donnees: number[];
  solution: number[];
}

/** Creuse la solution en ordre aléatoire : une case n'est retirée que si la grille
 *  garde exactement une solution. Plusieurs tentatives, parce qu'un ordre malheureux
 *  se bloque parfois une ou deux cases au-dessus de la cible. */
function generer(indices: number): Partie {
  const solution = brouiller(solutionCanonique());
  let meilleure = solution.slice();
  let meilleurCompte = CASES;

  for (let essai = 0; essai < 12 && meilleurCompte > indices; essai += 1) {
    const grille = solution.slice();
    let restants = CASES;

    for (const i of melanger(Array.from({ length: CASES }, (_, k) => k))) {
      if (restants <= indices) break;
      const valeur = grille[i];
      grille[i] = 0;
      if (compterSolutions(grille.slice()) === 1) restants -= 1;
      else grille[i] = valeur;
    }

    if (restants < meilleurCompte) {
      meilleurCompte = restants;
      meilleure = grille;
    }
  }

  return { donnees: meilleure, solution };
}

/* -------------------------------------------------------------- réglages ---- */

interface Reglage {
  /** Nombre de cases pré-remplies sur 36. */
  indices: number;
  /** Durée en secondes sans aucune pénalité de temps. */
  confort: number;
  libelle: string;
}

const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: { indices: 20, confort: 150, libelle: 'Facile' },
  normal: { indices: 16, confort: 210, libelle: 'Normal' },
  difficile: { indices: 12, confort: 270, libelle: 'Difficile' },
};

/** Bornes du score. Terminer la grille ne descend jamais sous le plancher : c'est un
 *  calendrier de l'Avent, pas un concours. */
const PENALITE_TEMPS_MAX = 45;
const PENALITE_CONFLIT_MAX = 15;
const PLANCHER = 40;
/** Une seconde sur six au-delà du confort coûte un point. */
const SECONDES_PAR_POINT = 6;

const CHIFFRES = [1, 2, 3, 4, 5, 6] as const;

const bit = (chiffre: number) => 1 << (chiffre - 1);

function enTemps(secondes: number): string {
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`;
}

/* ----------------------------------------------------------- le composant --- */

export default function Sudoku({
  onComplete,
  onQuit,
  difficulty,
  reducedMotion,
  muted,
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [partie] = useState<Partie>(() => generer(reglage.indices));
  const [phase, setPhase] = useState<Phase>('pret');
  const [valeurs, setValeurs] = useState<number[]>(() => partie.donnees.slice());
  /** Une note par case, en masque de bits : le chiffre n occupe le bit n − 1. */
  const [notes, setNotes] = useState<number[]>(() => new Array<number>(CASES).fill(0));
  const [selection, setSelection] = useState<number | null>(null);
  const [annotation, setAnnotation] = useState(false);
  const [secousse, setSecousse] = useState<number | null>(null);
  const [conflits, setConflits] = useState(0);
  const [duree, setDuree] = useState(0);
  const [scoreAffiche, setScoreAffiche] = useState(0);

  const zone = useRef<HTMLDivElement>(null);
  const cellules = useRef<(HTMLButtonElement | null)[]>([]);
  const departRef = useRef(0);
  const secousseRef = useRef(0);

  /* -------------------------------------------------------------- calculs --- */

  /** Les cases fautives, recalculées à chaque saisie. Une case est en conflit si un
   *  de ses voisins porte le même chiffre — les deux sont signalées, pas seulement
   *  la dernière posée. */
  const enConflit = useMemo(() => {
    const set = new Set<number>();
    for (let i = 0; i < CASES; i += 1) {
      const v = valeurs[i];
      if (v === 0) continue;
      for (const j of VOISINS[i]) {
        if (valeurs[j] === v) {
          set.add(i);
          set.add(j);
        }
      }
    }
    return set;
  }, [valeurs]);

  const restantes = useMemo(() => valeurs.filter((v) => v === 0).length, [valeurs]);

  /** Un chiffre placé six fois n'a plus sa place nulle part : la touche s'estompe. */
  const epuises = useMemo(() => {
    const compte = new Array<number>(COTE + 1).fill(0);
    for (const v of valeurs) if (v !== 0) compte[v] += 1;
    return compte;
  }, [valeurs]);

  const score = useMemo(() => {
    const surTemps = Math.max(0, duree - reglage.confort);
    const penaliteTemps = Math.min(PENALITE_TEMPS_MAX, Math.floor(surTemps / SECONDES_PAR_POINT));
    const penaliteConflits = Math.min(PENALITE_CONFLIT_MAX, conflits * 3);
    return Math.max(PLANCHER, 100 - penaliteTemps - penaliteConflits);
  }, [duree, conflits, reglage.confort]);

  /* ------------------------------------------------------------ minuterie --- */

  useEffect(() => {
    if (phase !== 'jeu') return;
    departRef.current = Date.now();
    const tic = window.setInterval(() => {
      setDuree(Math.floor((Date.now() - departRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(tic);
  }, [phase]);

  useEffect(() => () => window.clearTimeout(secousseRef.current), []);

  /* -------------------------------------------- décompte du score en fin ---- */

  useEffect(() => {
    if (phase !== 'fin') return;
    if (reducedMotion) {
      setScoreAffiche(score);
      return;
    }
    let courant = 0;
    const pas = window.setInterval(() => {
      courant += Math.max(1, Math.round(score / 24));
      if (courant >= score) {
        courant = score;
        window.clearInterval(pas);
        const rect = zone.current?.getBoundingClientRect();
        if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height * 0.35, 46);
        play('sparkle');
      }
      setScoreAffiche(courant);
    }, 28);
    return () => window.clearInterval(pas);
  }, [phase, score, reducedMotion]);

  /* --------------------------------------------------------- interactions --- */

  /** Le tremblement dit « regardez ici », pas « recommencez ». Il dure moins d'une
   *  demi-seconde et le chiffre reste en place. */
  const trembler = useCallback(
    (i: number) => {
      if (reducedMotion) return;
      window.clearTimeout(secousseRef.current);
      setSecousse(null);
      // Une frame de repos, sinon deux conflits d'affilée sur la même case ne rejouent pas.
      window.requestAnimationFrame(() => setSecousse(i));
      secousseRef.current = window.setTimeout(() => setSecousse(null), 480);
    },
    [reducedMotion],
  );

  const choisir = useCallback((i: number) => {
    setSelection(i);
    play('tap');
    haptic('tap');
  }, []);

  const poser = useCallback(
    (chiffre: number) => {
      const i = selection;
      if (phase !== 'jeu' || i === null) return;

      if (partie.donnees[i] !== 0) {
        // Une case de départ ne se modifie pas : un refus poli, pas un message d'erreur.
        play('lock');
        haptic('locked');
        return;
      }

      if (annotation) {
        setValeurs((liste) => {
          if (liste[i] === 0) return liste;
          const suite = liste.slice();
          suite[i] = 0;
          return suite;
        });
        setNotes((liste) => {
          const suite = liste.slice();
          suite[i] = suite[i] ^ bit(chiffre);
          return suite;
        });
        play('tap');
        haptic('tap');
        return;
      }

      const suivant = valeurs.slice();
      // Retaper le chiffre déjà posé l'efface : le geste le plus court pour se corriger.
      suivant[i] = valeurs[i] === chiffre ? 0 : chiffre;

      const suiteNotes = notes.slice();
      suiteNotes[i] = 0;
      if (suivant[i] !== 0) {
        // Poser un chiffre retire l'hypothèse correspondante chez tous ses voisins.
        for (const j of VOISINS[i]) suiteNotes[j] = suiteNotes[j] & ~bit(chiffre);
      }

      setValeurs(suivant);
      setNotes(suiteNotes);

      if (suivant[i] === 0) {
        play('tap');
        haptic('tap');
        return;
      }

      const fautif = VOISINS[i].some((j) => suivant[j] === chiffre);
      if (fautif) {
        setConflits((c) => c + 1);
        trembler(i);
        play('wrong');
        // Sans le son, l'haptique doit porter le message à elle seule.
        haptic(muted ? 'open' : 'error');
        return;
      }

      const complete = suivant.every((v) => v !== 0);
      const saine = suivant.every((v, k) => !VOISINS[k].some((j) => suivant[j] === v));

      if (complete && saine) {
        setDuree(Math.round((Date.now() - departRef.current) / 1000));
        setSelection(null);
        setPhase('fin');
        play('reveal');
        haptic('success');
        return;
      }

      // Une ligne, une colonne ou une région bouclée sans faute mérite mieux qu'un clic.
      const unite = UNITES[i].some(
        (cases) =>
          cases.every((j) => suivant[j] !== 0) &&
          new Set(cases.map((j) => suivant[j])).size === COTE,
      );

      if (unite) {
        play('correct');
        haptic('success');
        if (!reducedMotion) {
          const rect = cellules.current[i]?.getBoundingClientRect();
          if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height / 2, 22);
        }
        return;
      }

      play('tap');
      haptic('tap');
    },
    [phase, selection, valeurs, notes, annotation, partie.donnees, muted, reducedMotion, trembler],
  );

  const effacer = useCallback(() => {
    const i = selection;
    if (phase !== 'jeu' || i === null) return;
    if (partie.donnees[i] !== 0) {
      play('lock');
      haptic('locked');
      return;
    }
    setValeurs((liste) => {
      const suite = liste.slice();
      suite[i] = 0;
      return suite;
    });
    setNotes((liste) => {
      const suite = liste.slice();
      suite[i] = 0;
      return suite;
    });
    play('tap');
    haptic('tap');
  }, [phase, selection, partie.donnees]);

  const basculerNotes = useCallback(() => {
    setAnnotation((a) => !a);
    play('tap');
    haptic('open');
  }, []);

  // Le clavier physique reste utilisable : l'application tourne aussi sur desktop.
  useEffect(() => {
    if (phase !== 'jeu') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '6') {
        poser(Number(e.key));
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        effacer();
        return;
      }
      if (e.key === 'n' || e.key === 'N') {
        basculerNotes();
        return;
      }
      const pas =
        e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' ? -COTE : e.key === 'ArrowDown' ? COTE : 0;
      if (pas === 0) return;
      e.preventDefault();
      setSelection((i) => {
        const depart = i ?? 0;
        const suivant = depart + pas;
        if (suivant < 0 || suivant >= CASES) return depart;
        if (Math.abs(pas) === 1 && ligneDe(suivant) !== ligneDe(depart)) return depart;
        return suivant;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, poser, effacer, basculerNotes]);

  /* -------------------------------------------------------------- consigne --- */

  if (phase === 'pret') {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
            Jeu · {reglage.libelle}
          </p>
          <h2 className="mt-2 font-display text-[27px] leading-tight text-neige">Sudoku 6 × 6</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-neige/85">
            Chaque ligne, chaque colonne et chaque bloc de six cases reçoit les chiffres 1 à 6, une
            fois chacun. Touchez une case puis un chiffre ; le mode notes sert à poser les
            hypothèses avant de trancher.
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

  /* -------------------------------------------------------------- résultat --- */

  if (phase === 'fin') {
    return (
      <div ref={zone} className="flex flex-col items-center gap-6 py-2 text-center">
        <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">
          Grille résolue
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

        <div className="flex w-full justify-center gap-3">
          {[
            { valeur: enTemps(duree), libelle: 'temps' },
            { valeur: `${conflits}`, libelle: conflits > 1 ? 'conflits' : 'conflit' },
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

  /* ------------------------------------------------------------- la partie --- */

  const ligneActive = selection === null ? -1 : ligneDe(selection);
  const colonneActive = selection === null ? -1 : colonneDe(selection);
  const regionActive = selection === null ? -1 : regionDe(selection);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[22px] leading-none text-neige">{enTemps(duree)}</span>
        <span className="text-[13px] text-givre">
          {restantes} {restantes > 1 ? 'cases' : 'case'} à remplir
        </span>
      </div>

      {/* La grille. Six colonnes qui se partagent la largeur : sur 390 px, une case
          fait environ 54 px et le chiffre reste lisible à bout de bras. */}
      <div className="rounded-[16px] border border-neige/12 bg-neige/[0.03] p-1.5">
        <div className="grid grid-cols-6 gap-[3px]">
          {valeurs.map((valeur, i) => {
            const l = ligneDe(i);
            const c = colonneDe(i);
            const donnee = partie.donnees[i] !== 0;
            const fautif = enConflit.has(i);
            const choisie = selection === i;
            const proche =
              !choisie && (l === ligneActive || c === colonneActive || regionDe(i) === regionActive);
            // Damier des régions : deux teintes suffisent à lire les six blocs.
            const damier = (((l / REGION_H) | 0) + ((c / REGION_L) | 0)) % 2 === 0;
            const note = notes[i];
            const entree = Math.min(0.34, (l + c) * 0.022);

            return (
              <motion.button
                key={i}
                ref={(node) => {
                  cellules.current[i] = node;
                }}
                type="button"
                onClick={() => choisir(i)}
                aria-label={`Ligne ${l + 1}, colonne ${c + 1}${valeur === 0 ? ', vide' : `, ${valeur}`}`}
                aria-pressed={choisie}
                whileTap={{ scale: 0.94 }}
                initial={reducedMotion ? {} : { opacity: 0, scale: 0.86 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  x: secousse === i ? [0, -6, 6, -4, 4, 0] : 0,
                }}
                transition={{
                  opacity: { duration: 0.22, ease: EASE.entree, delay: entree },
                  scale: { ...SPRING.pop, delay: entree },
                  x: { duration: 0.36, ease: EASE.standard },
                }}
                className={`relative grid aspect-square place-items-center overflow-hidden rounded-[9px] border ${
                  choisie ? 'border-or/60' : fautif ? 'border-rouge/45' : 'border-neige/[0.07]'
                } ${damier ? 'bg-neige/[0.115]' : 'bg-neige/[0.02]'}`}
              >
                {/* La mise en valeur est une couche d'opacité : ni couleur ni ombre animée. */}
                <motion.span
                  aria-hidden
                  className="absolute inset-0 bg-or"
                  animate={{ opacity: choisie ? 0.22 : proche ? 0.075 : 0 }}
                  transition={{ duration: 0.16, ease: EASE.standard }}
                />

                {valeur !== 0 ? (
                  <motion.span
                    key={valeur}
                    initial={reducedMotion ? {} : { scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING.pop}
                    className={`relative font-display text-[23px] leading-none ${
                      fautif ? 'text-rouge-clair' : donnee ? 'text-neige' : 'text-or-clair'
                    }`}
                  >
                    {valeur}
                  </motion.span>
                ) : note !== 0 ? (
                  <span
                    aria-hidden
                    className="relative grid w-full grid-cols-3 px-[3px] text-center font-display text-[9px] leading-[1.35] text-givre"
                  >
                    {CHIFFRES.map((n) => (
                      <span key={n}>{(note & bit(n)) !== 0 ? n : ''}</span>
                    ))}
                  </span>
                ) : null}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Pavé numérique : six cibles de 64 px, toutes atteignables au pouce. */}
      <div className="grid grid-cols-3 gap-2">
        {CHIFFRES.map((chiffre) => (
          <motion.button
            key={chiffre}
            type="button"
            onClick={() => poser(chiffre)}
            whileTap={{ scale: 0.94 }}
            transition={SPRING.micro}
            aria-label={`Poser le ${chiffre}`}
            className={`grid h-[64px] place-items-center rounded-[14px] border font-display text-[24px] ${
              annotation
                ? 'border-givre/35 bg-givre/10 text-givre'
                : 'border-neige/12 bg-neige/5 text-neige'
            } ${epuises[chiffre] >= COTE ? 'opacity-40' : ''}`}
          >
            {chiffre}
          </motion.button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <motion.button
          type="button"
          onClick={basculerNotes}
          whileTap={{ scale: 0.94 }}
          transition={SPRING.micro}
          aria-pressed={annotation}
          className={`grid h-[64px] place-items-center rounded-[14px] border text-[15px] font-semibold ${
            annotation ? 'border-or/50 bg-or/12 text-or' : 'border-neige/12 bg-neige/5 text-givre'
          }`}
        >
          Notes
        </motion.button>

        <motion.button
          type="button"
          onClick={effacer}
          whileTap={{ scale: 0.94 }}
          transition={SPRING.micro}
          className="grid h-[64px] place-items-center rounded-[14px] border border-neige/12 bg-neige/5 text-[15px] font-semibold text-givre"
        >
          Effacer
        </motion.button>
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
