'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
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
import { evenementDuCoup, retour, type Evenement } from '@/lib/games/grammaire';
import { EASE, SPRING } from '@/lib/motion';
import { LIBELLES_DIFFICULTE, type GameProps } from '@/lib/games/types';

/** Memory — retrouver les paires en un minimum de coups.
 *
 *  Le jeu respecte le contrat : quatre entrées, un score en sortie, aucune idée de
 *  Firebase, de la date ou du numéro du jour. Les paires sont tirées ici, à chaque
 *  partie — il n’y a rien à cacher au serveur, la solution est sous les cartes.
 *
 *  Trois partis pris méritent d’être écrits noir sur blanc :
 *
 *  1. **Aucune image, aucun emoji.** Les motifs sont dessinés en SVG, avec le
 *     vocabulaire graphique de la maison : l’anneau ouvert, le flocon, la braise. Un
 *     jeu de cartes en emoji sonnerait comme un site de 2011, et un jeu de cartes en
 *     images pèserait le poids d’une page entière pour douze vignettes.
 *  2. **La couleur ne porte jamais l’information seule.** Chaque paire a son motif
 *     *et* sa teinte : la partie se joue entièrement sans percevoir une seule couleur.
 *  3. **Personne ne finit à zéro.** Un memory se termine toujours — il suffit
 *     d’insister. Le score plancher récompense donc l’obstination, faute de quoi une
 *     partie longue vaudrait un abandon, et ce calendrier ne distribue pas de
 *     punitions.
 */

type Phase = 'pret' | 'jeu' | 'fin';
type Nom =
  | 'anneau'
  | 'flocon'
  | 'etoile'
  | 'lune'
  | 'braise'
  | 'cloche'
  | 'houx'
  | 'bougie'
  | 'cadeau'
  | 'comete';

interface Motif {
  nom: Nom;
  /** Le libellé lu par un lecteur d’écran, et par personne d’autre. */
  libelle: string;
  teinte: string;
}

/** Dix motifs, dix teintes de la palette. Aucun vert : la chaleur vient de la
 *  lumière, pas du sapin. */
const MOTIFS: readonly Motif[] = [
  { nom: 'anneau', libelle: 'Anneau', teinte: '#D4AF6A' },
  { nom: 'flocon', libelle: 'Flocon', teinte: '#8FA8C4' },
  { nom: 'etoile', libelle: 'Étoile', teinte: '#F0DCA8' },
  { nom: 'lune', libelle: 'Lune', teinte: '#F7F4EF' },
  { nom: 'braise', libelle: 'Braise', teinte: '#F0A03C' },
  { nom: 'cloche', libelle: 'Cloche', teinte: '#D4AF6A' },
  { nom: 'houx', libelle: 'Baies', teinte: '#E2342A' },
  { nom: 'bougie', libelle: 'Bougie', teinte: '#C2571F' },
  { nom: 'cadeau', libelle: 'Paquet', teinte: '#F05A50' },
  { nom: 'comete', libelle: 'Comète', teinte: '#F0DCA8' },
];

interface Reglage {
  /** Nombre de paires. La grille fait toujours quatre colonnes : c’est la largeur
   *  qui tient au pouce sur 390 px, et changer de colonnage entre deux difficultés
   *  changerait la taille des cartes d’une partie à l’autre. */
  paires: number;
}

const REGLAGES: Record<GameProps['difficulty'], Reglage> = {
  facile: { paires: 6 },
  normal: { paires: 8 },
  difficile: { paires: 10 },
};

interface Carte {
  /** Rang du motif dans MOTIFS. Deux cartes le partagent : c’est la paire. */
  motif: number;
  /** La paire est faite : la carte se soulève et s’illumine. */
  trouvee: boolean;
  /** Elle a fini de s’illuminer : elle quitte l’écran. */
  envolee: boolean;
}

function distribuer(paires: number): Carte[] {
  const choisis = MOTIFS.map((_, i) => i).slice(0, paires);
  const paquet = [...choisis, ...choisis].map((motif) => ({ motif, trouvee: false, envolee: false }));
  // Fisher-Yates, le même mélange que le sac de pions du mastermind.
  for (let i = paquet.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [paquet[i], paquet[j]] = [paquet[j], paquet[i]];
  }
  return paquet;
}

/* ------------------------------------------------------------------ motifs ---- */

/** Les dix motifs, en traits. Rien d’autre qu’un `<svg>` par carte : pas de fichier,
 *  pas de requête, et la teinte passe par `currentColor`. */
function Dessin({ nom, taille }: { nom: Nom; taille: number }) {
  const commun = {
    viewBox: '0 0 24 24',
    width: taille,
    height: taille,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (nom) {
    /* L’anneau ouvert : le leitmotiv du calendrier, ici comme forme et jamais comme logo. */
    case 'anneau':
      return (
        <svg {...commun}>
          <path d="M18.5 7.5A8 8 0 1 0 20 12" strokeWidth={2.2} />
        </svg>
      );
    case 'flocon':
      return (
        <svg {...commun}>
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
          <path d="M12 6.6 9.9 4.8M12 6.6l2.1-1.8M12 17.4l-2.1 1.8M12 17.4l2.1 1.8" />
        </svg>
      );
    case 'etoile':
      return (
        <svg {...commun}>
          <path d="M12 3.5 13.9 9.3 20 10 15.4 13.9 16.8 20 12 16.7 7.2 20 8.6 13.9 4 10l6.1-.7z" />
        </svg>
      );
    case 'lune':
      return (
        <svg {...commun}>
          <path d="M19 14.6A8 8 0 0 1 9.4 5a8 8 0 1 0 9.6 9.6z" />
        </svg>
      );
    case 'braise':
      return (
        <svg {...commun}>
          <path d="M12 3.5c3 3.6 5.5 5.7 5.5 9.2a5.5 5.5 0 0 1-11 0c0-2.1 1-3.6 2.4-5.2.4 1.4 1.1 2.2 2 2.5.2-2.4.5-4.3 1.1-6.5z" />
        </svg>
      );
    case 'cloche':
      return (
        <svg {...commun}>
          <path d="M6.5 16.5c1.4-1 1.6-2.6 1.6-4.6 0-2.6 1.7-4.6 3.9-4.6s3.9 2 3.9 4.6c0 2 .2 3.6 1.6 4.6z" />
          <path d="M10.4 19.2a1.7 1.7 0 0 0 3.2 0M12 7.3V5" />
        </svg>
      );
    case 'houx':
      return (
        <svg {...commun}>
          <circle cx="9.6" cy="15.4" r="2.1" />
          <circle cx="14.4" cy="15.4" r="2.1" />
          <circle cx="12" cy="11.4" r="2.1" />
          <path d="M12 9.3V4.8M12 4.8c1.6 0 2.6-.9 3-2.1" />
        </svg>
      );
    case 'bougie':
      return (
        <svg {...commun}>
          <path d="M9 10.4h6v9.4H9zM12 10.4V8" />
          <path d="M12 7.8c1.3-1 1.6-2 1-3.6-1.4 1-2.2 2-1 3.6z" />
        </svg>
      );
    case 'cadeau':
      return (
        <svg {...commun}>
          <path d="M4.6 10.6h14.8v9.2H4.6zM4.6 10.6V8h14.8v2.6M12 8v11.8" />
          <path d="M12 8c-2.6 0-4-.6-4-2s2.4-1.6 4 2c1.6-3.6 4-3.4 4-2s-1.4 2-4 2z" />
        </svg>
      );
    case 'comete':
      return (
        <svg {...commun}>
          <circle cx="15.6" cy="8.4" r="3.2" />
          <path d="M13.3 10.7 4.6 19.4M9.6 10.6l-4 2.2M13.4 14.4l-2.2 4" />
        </svg>
      );
  }
}

/* ------------------------------------------------------------------- carte ---- */

/** Le vol d'une paire trouvée, et l'attente d'une paire ratée.
 *
 *  **Une paire trouvée ne disparaît pas.** Elle se soulève, s'illumine, puis s'envole
 *  hors de l'écran. Trois temps, dans cet ordre : escamoter la récompense à l'instant
 *  précis où elle est méritée est la faute la plus commune du memory, et c'est
 *  pourtant le seul moment du jeu où l'on a gagné quelque chose.
 *
 *  **Une paire ratée attend six cents millisecondes.** C'est ce qu'il faut pour
 *  mémoriser deux motifs : moins, on n'a pas fini de regarder la seconde carte ;
 *  plus, le jeu attend à notre place. Ensuite seulement elle secoue, puis se referme. */
const PAIRE = {
  /** Le soulèvement, avant le vol. */
  souleve: { y: -10, echelle: 1.08, duree: 0.32 },
  /** Le temps que dure ce soulèvement avant que la carte ne parte. */
  attente: 520,
  /** Le vol : vers le haut, hors du cadre, avec une dérive et un quart de tour.
   *
   *  Deux cents pixels, et pas trois cents : la feuille d'une porte n'est pas un
   *  écran entier, et son conteneur découpe ce qui en sort. Au-delà du bord, un
   *  pixel de trajet de plus est un pixel qu'on ne voit pas — autant le dépenser
   *  en vitesse. La disparition est achevée par l'opacité, sur les quatre derniers
   *  dixièmes du vol, pour que la carte s'efface au moment où elle sort du cadre. */
  vol: { y: -200, duree: 0.5 },
} as const;

const RATEE = { memorisation: 600, secousse: 0.3, amplitude: [0, -7, 6, -4, 0] } as const;

/** Une carte, son retournement, son envol.
 *
 *  Trois couches, et chacune a sa raison d'être :
 *
 *  — l'**enveloppe** porte la perspective et la secousse. La perspective doit être
 *    posée sur le parent direct de ce qui tourne, sinon le `rotateY` reste plat :
 *    c'est ce qui sépare une carte qui pivote d'une carte qui se déforme.
 *  — le **corps** porte le pivot, le soulèvement et le vol. Trois gestes, trois
 *    cadences, un seul nœud animé.
 *  — les **faces**, dos et motif, en `backface-visibility: hidden`.
 *
 *  Mouvement réduit : le pivot devient un fondu, le vol un effacement sur place.
 *  La carte change de face, elle ne tourne plus, elle ne voyage plus. */
function CarteMemory({
  carte,
  retournee,
  index,
  refus,
  onPress,
  reducedMotion,
}: {
  carte: Carte;
  retournee: boolean;
  index: number;
  /** Compteur de paires ratées. Chaque incrément fait trembler les deux cartes
   *  ouvertes — un booléen ne rejouerait pas deux échecs de suite. */
  refus: number;
  onPress: () => void;
  reducedMotion: boolean;
}) {
  const motif = MOTIFS[carte.motif];
  const face = retournee || carte.trouvee;
  const enveloppe = useAnimationControls();

  useEffect(() => {
    if (refus === 0 || reducedMotion) return;
    void enveloppe.start({
      x: [...RATEE.amplitude],
      transition: { duration: RATEE.secousse, ease: EASE.standard },
    });
  }, [refus, enveloppe, reducedMotion]);

  /* Le pivot, le soulèvement et le vol, sur un seul nœud. */
  const corps: Record<string, number> = { rotateY: 0, y: 0, scale: 1, opacity: 1 };
  const cadence: Record<string, object> = {};

  if (!reducedMotion) {
    corps.rotateY = face ? 180 : 0;
    cadence.rotateY = { ...SPRING.door, mass: 0.7 };

    if (carte.trouvee) {
      corps.y = PAIRE.souleve.y;
      corps.scale = PAIRE.souleve.echelle;
      cadence.y = SPRING.pop;
      cadence.scale = SPRING.pop;
    }
    if (carte.envolee) {
      corps.y = PAIRE.vol.y;
      corps.scale = 0.72;
      corps.opacity = 0;
      // La dérive alterne d'une colonne à l'autre : deux cartes qui s'envolent
      // exactement pareil ressemblent à une animation, deux qui divergent un peu
      // ressemblent à deux objets.
      corps.x = index % 2 === 0 ? -22 : 22;
      corps.rotate = index % 2 === 0 ? -14 : 14;
      const vol = { duration: PAIRE.vol.duree, ease: EASE.sortie };
      cadence.y = vol;
      cadence.x = vol;
      cadence.scale = vol;
      cadence.rotate = vol;
      cadence.opacity = { duration: PAIRE.vol.duree * 0.6, delay: PAIRE.vol.duree * 0.4 };
    }
  } else if (carte.envolee) {
    corps.opacity = 0;
    cadence.opacity = { duration: 0.3 };
  }

  return (
    <BoutonJeu
      onPress={onPress}
      reducedMotion={reducedMotion}
      cascade
      ton="nu"
      index={index}
      // Une carte trouvée n'est plus interactive : elle cesse donc de respirer.
      respire={!face}
      disabled={face}
      aria-label={face ? motif.libelle : 'Carte face cachée'}
      aria-pressed={face}
      aria-hidden={carte.envolee}
      className="relative block aspect-[4/5] w-full"
    >
      {/* L'enveloppe : la perspective, et la secousse des paires ratées. Quatre cent
          vingt pixels de distance focale pour une carte de soixante-six — c'est court,
          donc la fuite est marquée et la carte tourne vraiment dans l'espace. */}
      <motion.span className="absolute inset-0 block" style={{ perspective: 420 }} animate={enveloppe}>
        <motion.span
          className="absolute inset-0 block"
          style={{ transformStyle: 'preserve-3d' }}
          initial={false}
          animate={corps}
          transition={cadence}
        >
          {/* Le dos : l'anneau ouvert, en creux. */}
          <motion.span
            className="absolute inset-0 grid place-items-center rounded-[14px] border border-neige/12 bg-linear-to-b from-nuit-2 to-nuit"
            style={{ backfaceVisibility: 'hidden' }}
            // `initial={false}` sans quoi, en mouvement réduit, la face partirait de
            // l'opacité 1 pour rejoindre 0 au montage : les seize motifs clignoteraient
            // avant de se cacher, et la partie serait jouée avant d'avoir commencé.
            initial={false}
            animate={reducedMotion ? { opacity: face ? 0 : 1 } : {}}
            transition={{ duration: 0.18 }}
          >
            <span aria-hidden className="text-or/25">
              <Dessin nom="anneau" taille={26} />
            </span>
          </motion.span>

          {/* La face : le motif, et son halo quand la paire est faite. */}
          <motion.span
            className="absolute inset-0 grid place-items-center rounded-[14px] border"
            style={{
              backfaceVisibility: 'hidden',
              transform: reducedMotion ? undefined : 'rotateY(180deg)',
              borderColor: carte.trouvee ? 'rgba(212,175,106,0.45)' : 'rgba(247,244,239,0.14)',
              backgroundColor: carte.trouvee ? 'rgba(212,175,106,0.10)' : 'rgba(247,244,239,0.06)',
              color: motif.teinte,
            }}
            initial={false}
            animate={reducedMotion ? { opacity: face ? 1 : 0 } : {}}
            transition={{ duration: 0.18 }}
          >
            {/* Le halo n'apparaît qu'à l'appariement, et il enfle : c'est lui qui dit
                « gagné », le vol ne fait que l'emporter. */}
            {carte.trouvee && (
              <motion.span
                aria-hidden
                className="halo-or absolute -inset-2 rounded-full"
                initial={reducedMotion ? { opacity: 0.4 } : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 0.75, scale: 1 }}
                transition={{ duration: PAIRE.souleve.duree, ease: EASE.standard }}
              />
            )}
            <span className="relative">
              <Dessin nom={motif.nom} taille={30} />
            </span>
          </motion.span>
        </motion.span>
      </motion.span>
    </BoutonJeu>
  );
}

/* --------------------------------------------------------------- composant ---- */

export default function Memory({ onComplete, onQuit, difficulty, reducedMotion }: GameProps) {
  const reglage = REGLAGES[difficulty];

  const [phase, setPhase] = useState<Phase>('pret');
  const [cartes, setCartes] = useState<Carte[]>(() => distribuer(reglage.paires));
  /** Les cartes actuellement retournées, une ou deux. Jamais trois. */
  const [ouvertes, setOuvertes] = useState<number[]>([]);
  const [coups, setCoups] = useState(0);
  const [serie, setSerie] = useState(0);
  const [meilleureSerie, setMeilleure] = useState(0);
  /** Paires ratées. Ne sert qu’à faire trembler les deux cartes ouvertes. */
  const [refus, setRefus] = useState(0);
  const [signal, setSignal] = useState<{ evenement: Evenement | null; coup: number }>({
    evenement: null,
    coup: 0,
  });

  const plateau = useRef<HTMLDivElement>(null);
  const minuteries = useRef<number[]>([]);
  const verrou = useRef(false);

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

  const trouvees = useMemo(() => cartes.filter((c) => c.trouvee).length / 2, [cartes]);
  const fini = trouvees === reglage.paires;

  /** Le score compare les coups joués au barème du jeu.
   *
   *  La cible est une fois et demie le nombre de paires : c’est ce que fait un joueur
   *  attentif, et l’atteindre vaut cent. En dessous, le score descend proportion-
   *  nellement — mais jamais au-dessous de vingt : terminer vaut toujours mieux
   *  qu’abandonner, et un memory finit toujours par se terminer. */
  const cible = Math.round(reglage.paires * 1.5);
  const score = useMemo(() => {
    if (!fini || coups === 0) return 0;
    return Math.max(20, Math.min(100, Math.round((cible / coups) * 100)));
  }, [fini, coups, cible]);

  /* ---------------------------------------------------------------- coup ---- */

  const retourner = useCallback(
    (index: number) => {
      if (phase !== 'jeu' || verrou.current) return;
      if (cartes[index].trouvee || ouvertes.includes(index)) return;

      const suivantes = [...ouvertes, index];
      setOuvertes(suivantes);

      // La première carte ne juge rien : elle se pose, et c’est tout.
      if (suivantes.length < 2) {
        play('tap', { demiTons: 2 });
        haptic('tap');
        return;
      }

      const [a, b] = suivantes;
      const paire = cartes[a].motif === cartes[b].motif;
      const coupsApres = coups + 1;
      const serieApres = paire ? serie + 1 : 0;

      verrou.current = true;
      setCoups(coupsApres);
      if (paire) setMeilleure((m) => Math.max(m, serieApres));

      const evenement = evenementDuCoup(paire, serieApres, serie);

      /* Quand tombe le verdict ? Pas au même instant selon l’issue, et c’est
         voulu.

         **La paire trouvée est jugée tout de suite** — dès que la seconde carte
         s’est retournée. On sait déjà, il n’y a rien à attendre.

         **La paire ratée est jugée six cents millisecondes plus tard.** C’est le
         temps de mémoriser les deux motifs, et c’est ce qui fait qu’un memory
         s’apprend au lieu de se subir. Le verdict de la grammaire — la secousse, le
         virage vers le givre, le son mat — arrive donc **avec** la fermeture, et non
         avant : sans quoi le plateau tremblerait pendant qu’on est encore en train
         de regarder, et l’on tremblerait deux fois pour un seul événement. */
      const apres = reducedMotion ? 140 : 320;

      if (paire) {
        programmer(() => {
          setSerie(serieApres);
          retour(evenement, serieApres);
          setSignal((s) => ({ evenement, coup: s.coup + 1 }));

          /* Un — la paire se soulève et s’illumine. Elle reste en place : c’est
             maintenant qu’on la regarde, et la faire disparaître ici escamoterait la
             seule chose qu’on vienne de gagner. */
          setCartes((liste) =>
            liste.map((c, i) => (i === a || i === b ? { ...c, trouvee: true } : c)),
          );
          setOuvertes([]);
          verrou.current = false;

          // La gerbe d’or part du centre du plateau, à l’instant du soulèvement.
          if (!reducedMotion) {
            const rect = plateau.current?.getBoundingClientRect();
            if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height / 2, 22);
          }

          /* Deux — l’envol, une demi-seconde plus tard. Le souffle part avec les
             cartes et non avant : le pic sonore tombe sur le pic visuel. */
          programmer(() => {
            setCartes((liste) =>
              liste.map((c, i) => (i === a || i === b ? { ...c, envolee: true } : c)),
            );
            if (!reducedMotion) play('whoosh');
          }, PAIRE.attente);
        }, apres);
      } else {
        /* La mémorisation, puis la secousse — celle du plateau et celle des deux
           cartes, au même instant, donc un seul geste — puis la fermeture. */
        programmer(() => {
          setSerie(serieApres);
          retour(evenement, serieApres);
          setSignal((s) => ({ evenement, coup: s.coup + 1 }));
          setRefus((r) => r + 1);
        }, apres + RATEE.memorisation);

        programmer(
          () => {
            setOuvertes([]);
            verrou.current = false;
          },
          apres + RATEE.memorisation + (reducedMotion ? 60 : RATEE.secousse * 1000),
        );
      }
    },
    [phase, cartes, ouvertes, coups, serie, reducedMotion, programmer],
  );

  /* La fin arrive quand la dernière paire est faite — mais pas avant qu’elle ait
     fini de s’envoler. Couper une célébration au milieu est la seule façon de la
     gâcher, et c’est la dernière image que le joueur gardera du plateau. */
  useEffect(() => {
    if (phase !== 'jeu' || !fini) return;
    const id = window.setTimeout(
      () => setPhase('fin'),
      PAIRE.attente + PAIRE.vol.duree * 1000 + 260,
    );
    return () => window.clearTimeout(id);
  }, [phase, fini]);

  /* ------------------------------------------------------------- consigne ---- */

  if (phase === 'pret') {
    return (
      <EcranConsigne
        titre="Memory"
        difficulte={difficulty}
        onCommencer={() => setPhase('jeu')}
        onQuit={onQuit}
        reducedMotion={reducedMotion}
      >
        <p>
          {reglage.paires} paires, cachées sous {reglage.paires * 2} cartes. Retournez-les deux par
          deux et retrouvez-les toutes en un minimum de coups.
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-givre">
          {cible} coups suffisent pour le score maximum. Les paires trouvées d’affilée font monter
          la chaleur du plateau.
        </p>
      </EcranConsigne>
    );
  }

  /* -------------------------------------------------------------- résultat ---- */

  if (phase === 'fin') {
    return (
      <EcranFin
        entete="Toutes les paires"
        score={score}
        cartes={[
          { valeur: `${coups}`, libelle: 'coups joués' },
          { valeur: `${meilleureSerie}`, libelle: 'meilleure série' },
          { valeur: LIBELLES_DIFFICULTE[difficulty], libelle: 'difficulté' },
        ]}
        onComplete={onComplete}
        reducedMotion={reducedMotion}
      />
    );
  }

  /* ------------------------------------------------------------- la partie ---- */

  return (
    <Chassis
      etape={`${trouvees} paire${trouvees > 1 ? 's' : ''} sur ${reglage.paires}`}
      avancement={trouvees / reglage.paires}
      compteur={{ valeur: `${coups}`, libelle: 'coups' }}
      serie={serie}
      onQuit={onQuit}
      reducedMotion={reducedMotion}
    >
      <Plateau className="flex flex-col gap-4">
        <Piece reducedMotion={reducedMotion}>
          {/* Le signal du coup se pose sur le plateau entier : dans un memory, ce
              n’est pas une carte qui est juste ou fausse, c’est le rapprochement. */}
          <Signal
            evenement={signal.evenement}
            coup={signal.coup}
            reducedMotion={reducedMotion}
            rayon={18}
          >
            <div ref={plateau}>
              <Plateau className="mx-auto grid w-full max-w-[288px] grid-cols-4 gap-2">
                {cartes.map((carte, i) => (
                  <CarteMemory
                    key={i}
                    carte={carte}
                    retournee={ouvertes.includes(i)}
                    index={i}
                    refus={ouvertes.includes(i) ? refus : 0}
                    onPress={() => retourner(i)}
                    reducedMotion={reducedMotion}
                  />
                ))}
              </Plateau>
            </div>
          </Signal>
        </Piece>

        {/* Le barème reste sous les yeux : sans lui, « 14 coups » ne veut rien dire. */}
        <Piece reducedMotion={reducedMotion} className="flex justify-center">
          <motion.p
            className="text-[12px] text-givre"
            animate={{ opacity: coups > cible ? 0.5 : 1 }}
            transition={{ duration: 0.4, ease: EASE.standard }}
          >
            {coups > cible
              ? `${coups - cible} coup${coups - cible > 1 ? 's' : ''} au-delà du barème`
              : `${cible - coups} coup${cible - coups > 1 ? 's' : ''} avant le barème`}
          </motion.p>
        </Piece>
      </Plateau>
    </Chassis>
  );
}
