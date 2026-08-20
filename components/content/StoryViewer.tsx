'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE, SPRING } from '@/lib/motion';
import { useMouvementReduit } from '@/lib/mouvement';
import { haptic } from '@/lib/haptics';
import { useAudio } from '@/lib/audio/AudioProvider';
import GameHost from '@/components/content/GameHost';
import type { Slide, SlidePoll, StoryPayloadPublic } from '@/lib/types';

/** Le lecteur de story.
 *
 *  L'édition précédente présentait chaque journée comme une suite de plein-écrans
 *  qu'on faisait défiler. On garde le principe — il est juste, et c'est ce que les
 *  collaborateurs connaissent — mais on change tout ce qui l'entoure :
 *
 *  · **on avance au tap, jamais au minuteur.** Une story qui défile toute seule
 *    oblige à lire vite ; ici un visuel reste tant qu'on le regarde. Le bandeau de
 *    progression dit où l'on en est, il ne court pas.
 *  · **le retour existe.** L'ancienne version ne revenait pas en arrière.
 *  · **les zones de tap sont asymétriques** : le tiers gauche recule, les deux
 *    tiers droits avancent. C'est la convention du pouce, pas celle de la souris.
 *
 *  Une diapositive à décision — sondage, jeu, choix — n'avance pas au tap : il faut
 *  répondre. Sans quoi on traverse le contenu sans jamais y jouer. */

/** Les jeux repris à l'édition précédente. Une clé absente du catalogue retombe
 *  sur la carte de lecture de `GameHost` : la porte s'ouvre quand même. */
const LIBELLE_JEU: Record<string, string> = {
  wordle: 'Wordle actuariel',
  sudoku: 'Sudoku 6 × 6',
  memory: 'Memory',
  mastermind: 'Mastermind',
  'calcul-mental': 'Calcul mental',
};

const INSTRUCTION_JEU: Record<string, string> = {
  wordle: 'Cinq lettres, six essais. Chaque mot est tiré du vocabulaire du métier.',
  sudoku: 'Six chiffres, six régions. Aucun ne se répète sur une ligne ni dans un bloc.',
  memory: 'Retrouvez les paires en un minimum de coups.',
  mastermind: 'Quatre couleurs parmi six, dix essais pour trouver la combinaison.',
  'calcul-mental': 'Soixante secondes, autant de bonnes réponses que possible.',
};

/* -------------------------------------------------------------- progression --- */

function Bandeau({ total, index }: { total: number; index: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex gap-1 p-3">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-neige/22">
          <motion.span
            className="block h-full origin-left rounded-full bg-neige"
            initial={false}
            animate={{ scaleX: i < index ? 1 : i === index ? 1 : 0 }}
            transition={{ duration: 0.32, ease: EASE.standard }}
          />
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ diapositives --- */

/** Le visuel plein cadre d'une diapositive.
 *
 *  `unoptimized` est délibéré : ces images sont déjà des WebP calibrés à 1080 px de
 *  large par `scripts/reprise.mjs`. Les repasser dans l'optimiseur ferait générer
 *  une variante 3840 px d'une source qui n'en fait que 1080 — plus lourde que
 *  l'originale, et lente à produire. */
function Fond({ image, alt }: { image: string; alt: string }) {
  return (
    <Image
      src={image}
      alt={alt}
      fill
      unoptimized
      sizes="(max-width: 480px) 100vw, 480px"
      className="object-cover"
      priority
    />
  );
}

function Video({ url }: { url: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-nuit p-4">
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[20px]">
        <iframe
          src={url}
          title="Vidéo Forsides"
          allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
    </div>
  );
}

/** Le pari. Doubler la mise avant l'épreuve, ou passer son tour.
 *
 *  C'est la seule mécanique de l'ancien calendrier qui créait une vraie tension :
 *  on ne sait pas encore si l'on est bon à ce jeu-là, et il faut décider. */
function Boost({
  image,
  multiplicateur,
  onChoix,
}: {
  image?: string;
  multiplicateur: number;
  onChoix: (accepte: boolean) => void;
}) {
  const reduit = useMouvementReduit();

  return (
    <div className="relative h-full w-full">
      {image && <Fond image={image} alt="" />}
      <div className="absolute inset-0 bg-nuit/86" />

      <div className="relative flex h-full flex-col items-center justify-center gap-7 px-7 text-center">
        <motion.div
          initial={reduit ? { opacity: 0 } : { opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={reduit ? { duration: 0.25 } : SPRING.pop}
        >
          <p className="font-display text-[13px] uppercase tracking-[0.34em] text-or-clair/85">
            Doublez la mise
          </p>
          <p className="mt-4 font-display text-[34px] leading-tight text-neige">
            Points ×{multiplicateur}
          </p>
          <p className="mx-auto mt-4 max-w-[26ch] text-[14px] leading-relaxed text-neige/75">
            En cas d&apos;échec, cette épreuve ne vous rapportera rien. À vous de voir.
          </p>
        </motion.div>

        <div className="flex w-full max-w-[300px] flex-col gap-3">
          <motion.button
            whileTap={{ scale: 0.97 }}
            transition={SPRING.micro}
            onClick={() => onChoix(true)}
            className="h-16 w-full rounded-[16px] bg-linear-to-b from-or-clair to-or font-semibold text-bordeaux"
          >
            Je double
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            transition={SPRING.micro}
            onClick={() => onChoix(false)}
            className="h-16 w-full rounded-[16px] border border-neige/20 text-neige/85"
          >
            Je garde mes points
          </motion.button>
        </div>
      </div>
    </div>
  );
}

/** Sondage. La correction vient du serveur : le composant ne connaît pas la
 *  réponse, il l'apprend. */
function Sondage({
  slide,
  verdict,
  onRepondre,
}: {
  slide: SlidePoll;
  verdict: { correct: boolean; correctIndex: number } | null;
  onRepondre: (index: number) => void;
}) {
  const reduit = useMouvementReduit();
  const [choisi, setChoisi] = useState<number | null>(null);
  const visuels = slide.visuels;

  const choisir = (i: number) => {
    if (choisi !== null) return;
    setChoisi(i);
    onRepondre(i);
  };

  /** À la correction, la bonne réponse doit être la chose la plus forte à l'écran.
   *  Un liseré d'or fin perd contre un liseré rouge : elle prend donc un aplat
   *  franc et une bordure épaisse, et tout le reste s'efface. */
  const couleur = (i: number) => {
    if (!verdict) return choisi === i ? 'border-or bg-or/12' : 'border-neige/16 bg-neige/6';
    if (i === verdict.correctIndex) return 'border-2 border-or-clair bg-or/30 text-neige';
    if (i === choisi) return 'border-2 border-rouge bg-rouge/25';
    return 'border-neige/10 bg-neige/4 opacity-40';
  };

  return (
    <div className="relative h-full w-full">
      {slide.image && <Fond image={slide.image} alt="" />}
      {/* Le visuel de fond porte sa propre composition — une bulle blanche, un
          titre — qui concurrence la question sous un voile trop clair. On
          l'assombrit franchement plutôt que de le flouter : **aucun filtre CSS
          ne doit entrer dans cette pile**, la feuille de porte est déjà une
          couche composée par un FLIP et le rendu s'effondre en noir. */}
      <div className="absolute inset-0 bg-nuit/88" />

      <div className="relative flex h-full flex-col justify-center gap-6 overflow-y-auto px-6 py-16">
        {/* La question porte sa propre surface. Sans elle, la composition du visuel
            de fond — presque toujours une bulle blanche — transparaît derrière le
            texte en un rectangle plus clair qui trahit le montage. */}
        <h3 className="text-balance rounded-[16px] bg-nuit/85 px-4 py-4 text-center font-display text-[21px] leading-snug text-neige">
          {slide.question}
        </h3>

        <div className={visuels ? 'grid grid-cols-2 gap-2.5' : 'flex flex-col gap-2.5'}>
          {slide.options.map((option, i) => (
            <motion.button
              key={option + i}
              onClick={() => choisir(i)}
              disabled={choisi !== null}
              whileTap={choisi === null ? { scale: 0.98 } : undefined}
              animate={
                verdict && i === choisi && !verdict.correct && !reduit
                  ? { x: [0, -7, 6, -4, 0] }
                  : { x: 0 }
              }
              /* Cinq images-clés : un ressort n'en accepte que deux, il faut un tween. */
              transition={{ duration: 0.4, ease: EASE.standard }}
              className={`flex min-h-16 items-center gap-3 rounded-[14px] border border-neige/16 p-3 text-left transition-colors ${couleur(i)}`}
            >
              {visuels?.[i] && (
                <span className="relative block aspect-square w-full overflow-hidden rounded-[10px]">
                  <Image src={visuels[i]} alt={option} fill unoptimized sizes="45vw" className="object-cover" />
                </span>
              )}
              {!visuels && (
                <span className="text-[14.5px] leading-snug text-neige/92">{option}</span>
              )}
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Le joueur choisit son épreuve. Chaque option saute à un index de la story. */
function Choix({
  title,
  image,
  options,
  onSaut,
}: {
  title: string;
  image?: string;
  options: { label: string; vers: number }[];
  onSaut: (vers: number) => void;
}) {
  return (
    <div className="relative h-full w-full">
      {image && <Fond image={image} alt="" />}
      <div className="absolute inset-0 bg-nuit/86" />

      <div className="relative flex h-full flex-col items-center justify-center gap-6 px-6">
        <h3 className="text-center font-display text-[24px] leading-tight text-neige">{title}</h3>
        <div className="flex w-full max-w-[320px] flex-col gap-2.5">
          {options.map((o, i) => (
            <motion.button
              key={o.label}
              onClick={() => onSaut(o.vers)}
              whileTap={{ scale: 0.98 }}
              transition={SPRING.micro}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              style={{ transitionDelay: `${i * 40}ms` }}
              className="h-16 w-full rounded-[16px] border border-or/30 bg-neige/6 font-semibold text-neige"
            >
              {o.label}
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ lecteur --- */

export default function StoryViewer({
  payload,
  day,
  onTermine,
}: {
  payload: StoryPayloadPublic;
  day: number;
  onTermine: (score: number) => void;
}) {
  const { play, muted } = useAudio();
  const reduit = useMouvementReduit();
  const slides = payload.slides;

  const [index, setIndex] = useState(0);
  const [sens, setSens] = useState(1);
  const [multiplicateur, setMultiplicateur] = useState(1);
  const [points, setPoints] = useState(0);
  const [verdict, setVerdict] = useState<{ correct: boolean; correctIndex: number } | null>(null);
  // Les diapositives déjà résolues : on ne rejoue pas une épreuve en revenant dessus.
  const resolues = useRef<Set<number>>(new Set());

  const slide = slides[index] as Slide | undefined;

  const aller = useCallback(
    (versIndex: number) => {
      const borne = Math.max(0, Math.min(slides.length, versIndex));
      setSens(borne > index ? 1 : -1);
      setVerdict(null);
      if (borne >= slides.length) return;
      setIndex(borne);
    },
    [index, slides.length],
  );

  const suivant = useCallback(() => {
    if (index >= slides.length - 1) {
      // Fin de la story : le score est le rapport des points gagnés au maximum
      // possible, borné 0–100. Le serveur le re-borne de toute façon.
      const maximum = slides.reduce((t, s) => t + (s.type === 'poll' ? (s.points ?? 4) : 0), 0);
      onTermine(maximum > 0 ? Math.round((points / maximum) * 100) : 100);
      return;
    }
    aller(index + 1);
  }, [aller, index, onTermine, points, slides]);

  /** Une diapositive qui attend une décision ne se traverse pas au tap. */
  const bloquante =
    !!slide &&
    (slide.type === 'jeu' ||
      slide.type === 'choix' ||
      (slide.type === 'boost' && !resolues.current.has(index)) ||
      (slide.type === 'poll' && !resolues.current.has(index)));

  const repondre = async (choix: number) => {
    haptic('tap');
    try {
      const reponse = await fetch(`/api/days/${day}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice: choix, slide: index }),
      });
      const data = (await reponse.json()) as { correct: boolean; answerIndex: number; points: number };
      setVerdict({ correct: data.correct, correctIndex: data.answerIndex });
      resolues.current.add(index);
      if (data.correct) {
        setPoints((p) => p + data.points * multiplicateur);
        play('correct');
        haptic('success');
      } else {
        play('wrong');
        haptic('error');
      }
      // Le multiplicateur ne vaut que pour l'épreuve qui suit le pari.
      setMultiplicateur(1);
      window.setTimeout(() => suivant(), 1500);
    } catch {
      // Réseau indisponible : on laisse avancer plutôt que de bloquer la journée.
      resolues.current.add(index);
      suivant();
    }
  };

  const parier = (accepte: boolean) => {
    setMultiplicateur(accepte ? (slide?.type === 'boost' ? slide.multiplicateur : 2) : 1);
    resolues.current.add(index);
    play('tap');
    haptic('tap');
    suivant();
  };

  // Le clavier, pour la revue sur poste et pour l'accessibilité.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && !bloquante) suivant();
      if (e.key === 'ArrowLeft') aller(index - 1);
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [aller, bloquante, index, suivant]);

  if (!slide) return null;

  const glisse = reduit ? 0 : sens * 34;

  return (
    <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[20px] bg-nuit">
      <Bandeau total={slides.length} index={index} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={index}
          initial={{ opacity: 0, x: glisse }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -glisse }}
          transition={reduit ? { duration: 0.18 } : { duration: 0.3, ease: EASE.standard }}
          className="absolute inset-0"
        >
          {slide.type === 'image' && <Fond image={slide.image} alt="" />}
          {slide.type === 'video' && <Video url={slide.url} />}
          {slide.type === 'boost' && (
            <Boost image={slide.image} multiplicateur={slide.multiplicateur} onChoix={parier} />
          )}
          {slide.type === 'poll' && (
            <Sondage slide={slide as SlidePoll} verdict={verdict} onRepondre={repondre} />
          )}
          {slide.type === 'choix' && (
            <Choix
              title={slide.title}
              image={slide.image}
              options={slide.options}
              onSaut={(vers) => {
                if (slide.multiplicateur) setMultiplicateur(slide.multiplicateur);
                aller(vers);
              }}
            />
          )}
          {slide.type === 'lien' && (
            <div className="relative h-full w-full">
              <Fond image={slide.image} alt="" />
              <a
                href={slide.url}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute inset-x-6 bottom-8 z-20 flex min-h-16 items-center justify-center rounded-[16px] bg-linear-to-b from-or-clair to-or px-5 font-semibold text-bordeaux"
              >
                Lire l&apos;article
              </a>
            </div>
          )}
          {slide.type === 'jeu' && (
            <div className="absolute inset-0 overflow-y-auto bg-nuit-2 p-4 pt-12">
              <GameHost
                payload={{
                  key: slide.key,
                  title: LIBELLE_JEU[slide.key] ?? 'À vous de jouer',
                  instructions: INSTRUCTION_JEU[slide.key] ?? 'Ce jeu arrive bientôt.',
                  config: slide.config,
                }}
                onComplete={(score) => {
                  setPoints((p) => p + score * multiplicateur);
                  setMultiplicateur(1);
                  resolues.current.add(index);
                  suivant();
                }}
                onQuit={suivant}
              />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Zones de tap. Asymétriques : le pouce revient rarement en arrière, et
          quand il le fait c'est délibérément. Elles laissent passer les clics sur
          les diapositives à décision. */}
      {!bloquante && (
        <>
          <button
            aria-label="Diapositive précédente"
            onClick={() => aller(index - 1)}
            className="absolute inset-y-0 left-0 z-20 w-1/3"
          />
          <button
            aria-label="Diapositive suivante"
            onClick={suivant}
            className="absolute inset-y-0 right-0 z-20 w-2/3"
          />
        </>
      )}
    </div>
  );
}
