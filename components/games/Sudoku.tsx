'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import {
  BoutonJeu,
  Chassis,
  EcranConsigne,
  EcranFin,
  Piece,
  Plateau,
} from '@/components/games/chassis';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import {
  APPUI,
  CASCADE,
  evenementDuCoup,
  retour,
  TAMPON,
  VISUELS,
  type Evenement,
} from '@/lib/games/grammaire';
import { EASE, SPRING } from '@/lib/motion';
import { LIBELLES_DIFFICULTE, type GameProps } from '@/lib/games/types';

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
}

const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: { indices: 20, confort: 150 },
  normal: { indices: 16, confort: 210 },
  difficile: { indices: 12, confort: 270 },
};

/** Bornes du score. Terminer la grille ne descend jamais sous le plancher : c'est un
 *  calendrier de l'Avent, pas un concours. */
const PENALITE_TEMPS_MAX = 45;
const PENALITE_CONFLIT_MAX = 15;

/** L'éclat d'une unité bouclée : sa durée, et le décalage d'une case à la suivante.
 *  Cinquante-cinq millisecondes de balayage — assez pour qu'on voie la vague partir
 *  de la case qu'on vient de poser, trop peu pour qu'on l'attende. */
const ECLAT = { duree: 0.62, balayage: 0.055 } as const;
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
}: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [partie] = useState<Partie>(() => generer(reglage.indices));
  const [phase, setPhase] = useState<Phase>('pret');
  const [valeurs, setValeurs] = useState<number[]>(() => partie.donnees.slice());
  /** Une note par case, en masque de bits : le chiffre n occupe le bit n − 1. */
  const [notes, setNotes] = useState<number[]>(() => new Array<number>(CASES).fill(0));
  const [selection, setSelection] = useState<number | null>(null);
  const [annotation, setAnnotation] = useState(false);
  /** Le signal du coup, posé sur une case : quelle case, quel événement. */
  const [signal, setSignal] = useState<{ cases: number[]; evenement: Evenement } | null>(null);
  const [conflits, setConflits] = useState(0);
  const [duree, setDuree] = useState(0);
  /** La série, ici, ce sont les chiffres posés d'affilée sans conflit. Une grille
   *  menée sans faute allume donc les braises et les garde allumées : c'est
   *  exactement ce qu'on veut récompenser dans un sudoku. */
  const [serie, setSerie] = useState(0);
  /** La case sous le doigt.
   *
   *  Les trente-six cases ne passent pas par <BoutonJeu> : chacune porte déjà son
   *  entrée en diagonale, sa mise en valeur et son signal, et deux composants qui
   *  animent la même échelle se marchent dessus. L'article « appui » est donc
   *  appliqué ici à la main — mais avec les constantes de la grammaire, jamais des
   *  valeurs recopiées à l'œil. */
  const [enfoncee, setEnfoncee] = useState<number | null>(null);

  const cellules = useRef<(HTMLButtonElement | null)[]>([]);
  /** La grille a-t-elle fini de s'assembler ?
   *
   *  Le retard de la cascade vit dans la transition d'échelle de chaque case. Sans
   *  ce drapeau, relâcher une case du coin bas-droit la ferait remonter quatre
   *  cents millisecondes plus tard — l'entrée du plateau punirait le premier geste. */
  const entreeFaite = useRef(false);
  const departRef = useRef(0);
  const secousseRef = useRef(0);
  const eclatRef = useRef(0);

  /** L'unité qui vient d'être bouclée, et qu'on illumine. */
  const [eclat, setEclat] = useState<{ cases: number[]; coup: number }>({ cases: [], coup: 0 });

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

  useEffect(() => {
    if (phase !== 'jeu') return;
    const pose = window.setTimeout(() => {
      entreeFaite.current = true;
    }, 700);
    return () => window.clearTimeout(pose);
  }, [phase]);

  /* --------------------------------------------------------- interactions --- */

  /** Compter le coup, et le dire.
   *
   *  Deux registres, parce qu'un sudoku n'est pas un quiz : un chiffre posé sans
   *  faute n'est pas un exploit — il nourrit la série **en silence**. On ne sonne
   *  que ce qui mérite un verdict : une unité bouclée, ou un conflit. Sans cette
   *  retenue, vingt placements propres joueraient vingt arpèges et la récompense
   *  ne vaudrait plus rien.
   *
   *  Le signal visuel, lui, se pose sur la case elle-même — pas dans un <Signal>
   *  autour de chaque cellule : trente-six enveloppes de deux couches chacune pour
   *  une secousse qui n'en concerne jamais qu'une seule serait un mauvais marché.
   *  Ce sont les mêmes valeurs, lues dans la même table. */
  const signaler = useCallback(
    (cibles: number | number[], juste: boolean, discret = false) => {
      const cases = Array.isArray(cibles) ? cibles : [cibles];
      const apres = juste ? serie + 1 : 0;
      const evenement = evenementDuCoup(juste, apres, serie);
      setSerie(apres);

      if (discret) return;
      retour(evenement, apres);

      if (reducedMotion) return;
      window.clearTimeout(secousseRef.current);
      setSignal(null);
      // Une frame de repos, sinon deux coups d'affilée sur la même case ne rejouent pas.
      window.requestAnimationFrame(() => setSignal({ cases, evenement }));
      secousseRef.current = window.setTimeout(
        () => setSignal(null),
        VISUELS[evenement].duree * 1000 + 60,
      );
    },
    [serie, reducedMotion],
  );

  const choisir = useCallback((i: number) => {
    setSelection(i);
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

      // Effacer n'est pas un coup : ni verdict, ni série.
      if (suivant[i] === 0) return;

      /* La case fautive **et ses complices** tremblent ensemble.
       *
       *  Un sudoku n'a pas de case fausse tout seule : il a des paires. Ne faire
       *  trembler que la dernière posée laisserait le joueur chercher où est
       *  l'autre — alors que c'est précisément ce qu'il doit voir, et tout de
       *  suite. Les deux, ou les trois, tremblent du même mouvement au même
       *  instant : c'est ce qui transforme un signal d'erreur en indication. */
      const complices = VOISINS[i].filter((j) => suivant[j] === chiffre);
      if (complices.length > 0) {
        setConflits((c) => c + 1);
        signaler([i, ...complices], false);
        return;
      }

      const complete = suivant.every((v) => v !== 0);
      const saine = suivant.every((v, k) => !VOISINS[k].some((j) => suivant[j] === v));

      if (complete && saine) {
        setDuree(Math.round((Date.now() - departRef.current) / 1000));
        setSelection(null);
        signaler(i, true, true);
        setPhase('fin');
        return;
      }

      /* Une ligne, une colonne ou une région bouclée sans faute **s'illumine et
         retombe**. C'est la petite récompense qui fait tenir six minutes sur une
         grille : sans elle, on ne gagne rien avant la toute dernière case, et six
         minutes sans rien gagner est long.

         L'éclat balaie l'unité case par case, dans son ordre de lecture — un
         allumage d'un bloc serait un changement de couleur ; un balayage est un
         geste, et il désigne au passage l'unité qu'on vient de terminer. */
      const bouclee = UNITES[i].find(
        (cases) =>
          cases.every((j) => suivant[j] !== 0) &&
          new Set(cases.map((j) => suivant[j])).size === COTE,
      );

      if (bouclee) {
        signaler(i, true);
        if (!reducedMotion) {
          setEclat({ cases: bouclee, coup: Date.now() });
          window.clearTimeout(eclatRef.current);
          eclatRef.current = window.setTimeout(
            () => setEclat({ cases: [], coup: 0 }),
            (ECLAT.duree + (COTE - 1) * ECLAT.balayage) * 1000 + 80,
          );
          const rect = cellules.current[i]?.getBoundingClientRect();
          if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height / 2, 22);
        }
        return;
      }

      // Un chiffre juste, sans unité bouclée : la série avance, sans un bruit.
      signaler(i, true, true);
    },
    [phase, selection, valeurs, notes, annotation, partie.donnees, reducedMotion, signaler],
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
  }, [phase, selection, partie.donnees]);

  const basculerNotes = useCallback(() => {
    setAnnotation((a) => !a);
    // Un mode qui change mérite mieux qu'un tap : c'est l'outil qui change de main.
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
      <EcranConsigne
        titre="Sudoku 6 × 6"
        difficulte={difficulty}
        onCommencer={() => setPhase('jeu')}
        onQuit={onQuit}
        reducedMotion={reducedMotion}
      >
        Chaque ligne, chaque colonne et chaque bloc de six cases reçoit les chiffres 1 à 6, une fois
        chacun. Touchez une case puis un chiffre ; le mode notes sert à poser les hypothèses avant
        de trancher.
      </EcranConsigne>
    );
  }

  /* -------------------------------------------------------------- résultat --- */

  if (phase === 'fin') {
    return (
      <EcranFin
        entete="Grille résolue"
        score={score}
        cartes={[
          { valeur: enTemps(duree), libelle: 'temps' },
          { valeur: `${conflits}`, libelle: conflits > 1 ? 'conflits' : 'conflit' },
          { valeur: LIBELLES_DIFFICULTE[difficulty], libelle: 'difficulté' },
        ]}
        onComplete={onComplete}
        reducedMotion={reducedMotion}
      />
    );
  }

  /* ------------------------------------------------------------- la partie --- */

  const ligneActive = selection === null ? -1 : ligneDe(selection);
  const colonneActive = selection === null ? -1 : colonneDe(selection);
  const regionActive = selection === null ? -1 : regionDe(selection);

  return (
    <Chassis
      etape={enTemps(duree)}
      avancement={(CASES - restantes) / CASES}
      compteur={{ valeur: `${score}`, libelle: 'sur 100' }}
      serie={serie}
      onQuit={onQuit}
      reducedMotion={reducedMotion}
    >
      <Plateau className="flex flex-col gap-4">
      {/* La grille. Six colonnes qui se partagent la largeur : sur 390 px, une case
          fait environ 54 px et le chiffre reste lisible à bout de bras. */}
      <Piece reducedMotion={reducedMotion} className="rounded-[16px] border border-neige/12 bg-neige/[0.03] p-1.5">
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
            // La grille s'assemble en diagonale, à la cadence commune : le regard
            // suit la vague du coin haut-gauche vers le bas-droit.
            const entree = Math.min(0.4, (l + c) * CASCADE);
            const sig = signal?.cases.includes(i) ? VISUELS[signal.evenement] : null;
            // Rang de la case dans l'unité qui vient d'être bouclée : c'est lui qui
            // décale l'éclat de proche en proche.
            const rangEclat = eclat.cases.indexOf(i);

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
                onPointerDown={() => {
                  setEnfoncee(i);
                  play('tap');
                  haptic('tap');
                }}
                onPointerUp={() => setEnfoncee(null)}
                onPointerLeave={() => setEnfoncee(null)}
                onPointerCancel={() => setEnfoncee(null)}
                initial={reducedMotion ? {} : { opacity: 0, scale: 0.86 }}
                animate={{
                  opacity: 1,
                  scale: sig ? sig.echelle : enfoncee === i && !reducedMotion ? APPUI.echelle : 1,
                  x: sig ? sig.secousse : 0,
                  y: sig ? sig.poussee : 0,
                }}
                transition={{
                  opacity: { duration: 0.22, ease: EASE.entree, delay: entree },
                  scale:
                    enfoncee === i
                      ? APPUI.enfoncement
                      : sig
                        ? { duration: sig.duree, ease: EASE.standard }
                        : entreeFaite.current
                          ? APPUI.relachement
                          : { ...SPRING.pop, delay: entree },
                  x: { duration: sig?.duree ?? 0.36, ease: EASE.standard },
                  y: { duration: sig?.duree ?? 0.36, ease: EASE.standard },
                }}
                className={`relative grid aspect-square place-items-center overflow-hidden rounded-[9px] border ${
                  choisie ? 'border-or/60' : fautif ? 'border-givre/50' : 'border-neige/[0.07]'
                } ${damier ? 'bg-neige/[0.115]' : 'bg-neige/[0.02]'}`}
              >
                {/* La mise en valeur est une couche d'opacité : ni couleur ni ombre animée. */}
                <motion.span
                  aria-hidden
                  className="absolute inset-0 bg-or"
                  animate={{ opacity: choisie ? 0.22 : proche ? 0.075 : 0 }}
                  transition={{ duration: 0.16, ease: EASE.standard }}
                />

                {/* L'éclat de l'unité bouclée : il monte et retombe, une case après
                    l'autre. Une seconde couche, parce que la première dit « ici », et
                    que celle-ci dit « c'est fini » — deux informations qui peuvent
                    tomber en même temps. */}
                <motion.span
                  aria-hidden
                  className="absolute inset-0 bg-or-clair"
                  initial={false}
                  animate={{ opacity: rangEclat >= 0 ? [0, 0.55, 0] : 0 }}
                  transition={
                    rangEclat >= 0
                      ? {
                          duration: ECLAT.duree,
                          delay: rangEclat * ECLAT.balayage,
                          times: [0, 0.3, 1],
                          ease: EASE.standard,
                        }
                      : { duration: 0.2 }
                  }
                />

                {valeur !== 0 ? (
                  /* Le chiffre est posé comme un **tampon** : il arrive trop grand,
                     s'écrase sous la pression, puis se relève à sa taille. Trois
                     images clés au lieu d'un ressort — un ressort monte vers sa
                     cible, un tampon la dépasse par le haut et l'écrase par le bas,
                     et c'est cet écrasement qui donne la main qui appuie. */
                  <motion.span
                    key={valeur}
                    initial={reducedMotion ? {} : { scale: TAMPON.echelles[0], opacity: 0 }}
                    animate={{ scale: reducedMotion ? 1 : [...TAMPON.echelles], opacity: 1 }}
                    transition={
                      reducedMotion
                        ? { duration: 0.14 }
                        : {
                            scale: { duration: TAMPON.duree, times: [0, 0.45, 1], ease: EASE.standard },
                            opacity: { duration: 0.12 },
                          }
                    }
                    /* Un conflit vire au givre, jamais au rouge : notre rouge est
                       un rouge de fête, et le dépenser pour dire « non » le viderait
                       de son sens dans les vingt-trois autres cases. */
                    className={`relative font-display text-[23px] leading-none ${
                      fautif ? 'text-givre' : donnee ? 'text-neige' : 'text-or-clair'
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
      </Piece>

      {/* Pavé numérique : six cibles de 64 px, toutes atteignables au pouce. */}
      <Plateau className="grid grid-cols-3 gap-2">
        {CHIFFRES.map((chiffre, rang) => (
          <BoutonJeu
            key={chiffre}
            onPress={() => poser(chiffre)}
            reducedMotion={reducedMotion}
            cascade
            respire
            index={rang}
            ton="nu"
            aria-label={`Poser le ${chiffre}`}
            className={`grid h-[64px] w-full place-items-center rounded-[14px] border font-display text-[24px] ${
              annotation
                ? 'border-givre/35 bg-givre/10 text-givre'
                : 'border-neige/12 bg-neige/5 text-neige'
            } ${epuises[chiffre] >= COTE ? 'opacity-40' : ''}`}
          >
            {chiffre}
          </BoutonJeu>
        ))}
      </Plateau>

      <Piece reducedMotion={reducedMotion} className="grid grid-cols-2 gap-2">
        <BoutonJeu
          onPress={basculerNotes}
          reducedMotion={reducedMotion}
          ton="nu"
          aria-pressed={annotation}
          className={`grid h-[64px] w-full place-items-center rounded-[14px] border text-[15px] font-semibold ${
            annotation ? 'border-or/50 bg-or/12 text-or' : 'border-neige/12 bg-neige/5 text-givre'
          }`}
        >
          Notes
        </BoutonJeu>

        <BoutonJeu
          onPress={effacer}
          reducedMotion={reducedMotion}
          ton="nu"
          className="grid h-[64px] w-full place-items-center rounded-[14px] border border-neige/12 bg-neige/5 text-[15px] font-semibold text-givre"
        >
          Effacer
        </BoutonJeu>
      </Piece>
      </Plateau>
    </Chassis>
  );
}
