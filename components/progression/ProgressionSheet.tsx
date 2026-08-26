'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { BADGES } from '@/lib/badges';
import { useAudio } from '@/lib/audio/AudioProvider';
import { apiFetch } from '@/lib/firebase/client';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import type { Classement, ProgressionPersonnelle } from '@/lib/types';

/** L'écran de progression : ce que j'ai fait, et où je me situe.
 *
 *  Trois vues dans une seule feuille. Le classement n'est pas une page à part :
 *  personne n'irait le chercher, et le sortir du parcours en ferait un objet de
 *  compétition alors que c'est d'abord un miroir.
 *
 *  **La feuille est la pastille, dépliée.** Le bouton « Votre parcours » et cette
 *  feuille sont taillés dans le même verre ; il aurait été absurde que l'un monte du
 *  bas de l'écran pendant que l'autre reste en haut, sans lien. On mesure donc le
 *  rectangle de la pastille et celui de la feuille, on pose la feuille sur la
 *  pastille **avant la première peinture** (`useLayoutEffect`, sans quoi on verrait
 *  un saut), puis on la ramène. Même procédé que `DoorSheet`, et c'est voulu : deux
 *  surfaces qui s'ouvrent de la même façon disent qu'elles sont de même nature.
 *
 *  Le repli est joué **par le composant** et non par `AnimatePresence` : il faut
 *  retrouver exactement le rectangle de départ, et seul ce composant le connaît.
 *
 *  Le contenu ne se dévoile qu'une fois la feuille presque déployée : pendant la
 *  montée elle est étirée, et une typographie étirée trahit le procédé. */

type Onglet = 'progression' | 'individuel' | 'equipes';

const ONGLETS: Array<{ cle: Onglet; nom: string }> = [
  { cle: 'progression', nom: 'Ma progression' },
  { cle: 'individuel', nom: 'Classement' },
  { cle: 'equipes', nom: 'Équipes' },
];

interface Depart {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

function Statistique({ valeur, libelle }: { valeur: string | number; libelle: string }) {
  return (
    <div className="flex-1 rounded-[14px] border border-neige/10 bg-neige/[0.04] px-2 py-3 text-center">
      <p className="font-display text-[22px] leading-none text-neige tabular-nums">{valeur}</p>
      <p className="mt-1.5 text-[11px] leading-tight text-givre">{libelle}</p>
    </div>
  );
}

function Rangee({
  rang,
  titre,
  detail,
  valeur,
  moi,
  delai,
  reduced,
}: {
  rang: number;
  titre: string;
  detail: string;
  valeur: string;
  moi: boolean;
  delai: number;
  reduced: boolean;
}) {
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={reduced ? { duration: 0.2 } : { ...SPRING.pop, delay: delai }}
      className={`flex items-center gap-3 rounded-[14px] border px-3 py-2.5 ${
        moi ? 'border-or/50 bg-or/10' : 'border-neige/[0.08] bg-neige/[0.03]'
      }`}
    >
      <span
        className={`w-7 shrink-0 text-center font-display text-[15px] tabular-nums ${
          rang <= 3 ? 'texte-or' : 'text-givre'
        }`}
      >
        {rang}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[14.5px] ${moi ? 'text-neige' : 'text-neige/85'}`}>
          {titre}
        </span>
        <span className="block truncate text-[12px] text-givre">{detail}</span>
      </span>
      <span className="shrink-0 font-display text-[16px] tabular-nums texte-or">{valeur}</span>
    </motion.div>
  );
}

export default function ProgressionSheet({
  origine,
  onClose,
}: {
  /** Le rectangle de la pastille qui a ouvert la feuille. */
  origine?: DOMRect | null;
  onClose: () => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const { play } = useAudio();
  const [onglet, setOnglet] = useState<Onglet>('progression');
  const [moi, setMoi] = useState<ProgressionPersonnelle | null>(null);
  const [classement, setClassement] = useState<Classement | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const feuille = useRef<HTMLDivElement>(null);
  const depart = useRef<Depart | null>(null);
  const [replie, setReplie] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useMotionValue(1);
  const sy = useMotionValue(1);
  const opacite = useMotionValue(0);
  const voile = useMotionValue(0);
  /** L'opacité de la feuille elle-même — utile au repli seulement. */
  const surface = useMotionValue(1);

  const charger = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([apiFetch('/api/progression'), apiFetch('/api/classement')]);
      if (!p.ok || !c.ok) throw new Error('refus');
      setMoi((await p.json()) as ProgressionPersonnelle);
      setClassement((await c.json()) as Classement);
    } catch {
      setErreur('Le classement est momentanément indisponible.');
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  /** Le dépliement : mesuré et lancé avant la première peinture. */
  useLayoutEffect(() => {
    const noeud = feuille.current;
    if (!noeud) return;

    const arrivee = noeud.getBoundingClientRect();

    if (origine && !reduced && arrivee.width > 0 && arrivee.height > 0) {
      depart.current = {
        x: origine.left + origine.width / 2 - (arrivee.left + arrivee.width / 2),
        y: origine.top + origine.height / 2 - (arrivee.top + arrivee.height / 2),
        sx: origine.width / arrivee.width,
        sy: origine.height / arrivee.height,
      };
      x.set(depart.current.x);
      y.set(depart.current.y);
      sx.set(depart.current.sx);
      sy.set(depart.current.sy);
    } else {
      sx.set(reduced ? 1 : 0.96);
      sy.set(reduced ? 1 : 0.96);
    }
    opacite.set(reduced ? 1 : 0);
    // Mouvement réduit : on supprime le trajet, pas l'apparition. Sans ce fondu la
    // feuille serait là d'une image à l'autre, et l'on ne saurait pas d'où elle sort.
    surface.set(reduced ? 0 : 1);

    const rapide = { duration: 0.16 };
    const controles = [
      animate(x, 0, reduced ? rapide : SPRING.sheet),
      animate(y, 0, reduced ? rapide : SPRING.sheet),
      animate(sx, 1, reduced ? rapide : SPRING.sheet),
      animate(sy, 1, reduced ? rapide : SPRING.sheet),
      animate(surface, 1, { duration: reduced ? 0.2 : 0 }),
      animate(opacite, 1, { duration: 0.24, delay: reduced ? 0 : 0.16 }),
      animate(voile, 1, { duration: 0.3 }),
    ];

    return () => controles.forEach((c) => c.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Le repli : la feuille redevient la pastille, puis on démonte. */
  const fermer = useCallback(() => {
    if (replie) return;
    setReplie(true);

    const d = depart.current;
    const duree = { duration: 0.22 };
    // Un repli se joue en tween, pas en ressort : un ressort est une arrivée, il
    // dépasse et revient, et l'on n'attend pas d'une feuille qui s'en va qu'elle
    // hésite. Court, décidé, une seule direction.
    const retour = { duration: 0.26, ease: EASE.standard };

    animate(voile, 0, duree);
    animate(opacite, 0, { duration: 0.14 });
    // La feuille s'efface **en même temps** qu'elle se replie. Sans cela elle
    // survivait à son propre voile : une dalle noire opaque, vidée de son texte,
    // traversait la scène pendant deux dixièmes de seconde.
    animate(surface, 0, { duration: 0.26, ease: EASE.sortie });

    if (d && !reduced) {
      animate(x, d.x, retour);
      animate(y, d.y, retour);
      animate(sx, d.sx, retour);
      void animate(sy, d.sy, retour).then(() => onClose());
    } else {
      animate(sx, 0.96, duree);
      void animate(sy, 0.96, duree).then(() => onClose());
    }

    // Filet : si l'animation est interrompue, la feuille se referme quand même.
    window.setTimeout(onClose, 420);
  }, [replie, reduced, onClose, x, y, sx, sy, opacite, voile, surface]);

  /** Échap referme — en repliant, jamais en escamotant. */
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [fermer]);

  const contenu = () => {
    if (erreur) return <p className="py-10 text-center text-[15px] text-givre">{erreur}</p>;
    if (!moi || !classement) {
      return (
        <div className="flex flex-col gap-3 py-6" aria-live="polite" aria-busy>
          <span className="sr-only">Chargement de la progression</span>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-4 rounded-full bg-neige/8"
              style={{ width: `${88 - i * 18}%` }}
              animate={reduced ? {} : { opacity: [0.35, 0.7, 0.35] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.12 }}
            />
          ))}
        </div>
      );
    }

    if (onglet === 'progression') {
      return (
        <div className="flex flex-col gap-6">
          <div className="relative grid place-items-center py-2">
            <div aria-hidden className="halo-or absolute -inset-10 rounded-full opacity-60" />
            <motion.p
              className="relative font-display text-[60px] leading-none texte-or tabular-nums"
              initial={reduced ? {} : { scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING.pop}
            >
              {moi.total}
            </motion.p>
            <p className="relative mt-1 text-[12px] uppercase tracking-[0.24em] text-givre">points</p>
          </div>

          <div className="flex gap-3">
            <Statistique valeur={`${moi.portes}/24`} libelle="portes ouvertes" />
            <Statistique valeur={moi.serie} libelle="jours d'affilée" />
            <Statistique valeur={moi.meilleureSerie} libelle="meilleure série" />
          </div>

          <div className="rounded-[16px] border border-neige/10 bg-neige/[0.04] px-4 py-3 text-[14px] leading-relaxed text-neige/85">
            {moi.rang === null ? (
              <>Ouvrez une première porte pour entrer au classement.</>
            ) : (
              <>
                <span className="texte-or font-display text-[17px]">{moi.rang}<sup>e</sup></span> sur{' '}
                {moi.participants} participants · {moi.equipe}{' '}
                {moi.rangEquipe !== null && (
                  <>
                    au <span className="texte-or">{moi.rangEquipe}<sup>e</sup></span> rang des {moi.equipes} équipes
                  </>
                )}
              </>
            )}
          </div>

          <div>
            <p className="mb-3 font-display text-[11.5px] uppercase tracking-[0.28em] text-or/85">
              Badges
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {BADGES.map((badge, i) => {
                const obtenu = moi.badges.includes(badge.cle);
                return (
                  <motion.div
                    key={badge.cle}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={reduced ? { duration: 0.2 } : { ...SPRING.pop, delay: i * 0.035 }}
                    className={`rounded-[14px] border px-3 py-3 ${
                      obtenu ? 'border-or/45 bg-or/10' : 'border-neige/[0.08] bg-neige/[0.02]'
                    }`}
                  >
                    <p className={`text-[13.5px] ${obtenu ? 'texte-or font-display text-[15px]' : 'text-givre'}`}>
                      {badge.nom}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-tight text-givre/80">{badge.condition}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (onglet === 'individuel') {
      if (classement.individuel.length === 0) {
        return (
          <p className="py-10 text-center text-[15px] text-givre">
            Personne n&apos;a encore validé de case.
          </p>
        );
      }
      return (
        <div className="flex flex-col gap-2">
          {classement.individuel.map((l, i) => (
            <Rangee
              key={`${l.rang}-${l.displayName}`}
              rang={l.rang}
              titre={l.displayName}
              detail={`${l.equipe} · ${l.portes} porte${l.portes > 1 ? 's' : ''}`}
              valeur={String(l.total)}
              moi={l.moi}
              delai={Math.min(i * 0.028, 0.5)}
              reduced={reduced}
            />
          ))}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-2">
        <p className="mb-1 text-[12.5px] leading-relaxed text-givre">
          Les équipes se classent à la moyenne par membre. Une grande équipe ne gagne pas
          parce qu&apos;elle est grande.
        </p>
        {classement.equipes.map((l, i) => (
          <Rangee
            key={l.equipe}
            rang={l.rang}
            titre={l.equipe}
            detail={`${l.membres} participant${l.membres > 1 ? 's' : ''} · ${l.total} points au total`}
            valeur={String(l.moyenne)}
            moi={l.moi}
            delai={Math.min(i * 0.035, 0.4)}
            reduced={reduced}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      {/* Un voile, pas un rideau, et sans `backdrop-filter` : flouter tout le fond
          pendant que la feuille se déplie ferait recomposer l'écran à chaque image.
          Il n'a plus à porter la lisibilité — la feuille est opaque — il n'a plus qu'à
          faire reculer la scène d'un cran. */}
      <motion.div className="absolute inset-0 bg-nuit/70" style={{ opacity: voile }} onClick={fermer} />

      <motion.div
        ref={feuille}
        className="feuille relative flex max-h-[92dvh] w-full max-w-[var(--largeur-colonne)] flex-col rounded-t-feuille sm:rounded-feuille"
        style={{ x, y, scaleX: sx, scaleY: sy, opacity: surface, transformOrigin: '50% 50%' }}
      >
        <motion.div style={{ opacity: opacite }} className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-6 pt-5">
            <p className="font-display text-[11.5px] uppercase tracking-[0.34em] text-or/85">
              Votre parcours
            </p>
            {/* 48 px : la croix faisait 40, sous le plancher absolu de 44. On agrandit
                la cible sans grossir le dessin — c'est la zone qui manquait, pas le trait. */}
            <motion.button
              type="button"
              onClick={() => {
                play('tap');
                haptic('tap');
                fermer();
              }}
              aria-label="Fermer"
              whileTap={{ scale: 0.9 }}
              transition={SPRING.micro}
              className="-mr-2.5 grid h-12 w-12 place-items-center rounded-full text-neige/55 hover:text-neige"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
                <path d="M6 6 18 18M18 6 6 18" />
              </svg>
            </motion.button>
          </div>

          {/* Sélecteur d'onglet : le curseur glisse, il n'apparaît pas d'un bond.
              Un seul curseur qu'on translate, et non un `layoutId` par onglet : la
              projection de Motion mesure les rectangles à l'écran, or la feuille est
              alors mise à l'échelle par le dépliement. Le curseur partait de la
              pastille et traversait la moitié de l'écran pour rejoindre son onglet.
              Ici il n'y a rien à mesurer — un tiers de largeur, un `x` en pourcentage
              de lui-même. Les boutons sont donc sans gouttière : sans quoi les tiers
              ne seraient plus des tiers. */}
          <div className="mx-6 mt-4 flex rounded-[13px] border border-neige/10 bg-neige/[0.03] p-1">
            <div className="relative flex w-full">
              <motion.span
                aria-hidden
                className="absolute inset-y-0 left-0 w-1/3 rounded-[10px] border border-or/40 bg-or/12"
                animate={{ x: `${ONGLETS.findIndex((o) => o.cle === onglet) * 100}%` }}
                transition={reduced ? { duration: 0.15 } : SPRING.micro}
              />
              {ONGLETS.map((o) => (
                <motion.button
                  key={o.cle}
                  type="button"
                  onClick={() => {
                    if (o.cle === onglet) return;
                    play('tap');
                    haptic('tap');
                    setOnglet(o.cle);
                  }}
                  aria-pressed={onglet === o.cle}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING.micro}
                  className="relative min-h-[44px] w-1/3 rounded-[10px] px-1 text-[12.5px]"
                >
                  <span className={onglet === o.cle ? 'text-neige' : 'text-givre'}>{o.nom}</span>
                </motion.button>
              ))}
            </div>
          </div>

          {/* Un plancher de hauteur : sans lui, passer sur un classement vide faisait
              sauter la feuille de toute la hauteur de l'écran à trois lignes. Une
              feuille qui change de taille sous le doigt n'est plus un objet. */}
          <div className="min-h-[46dvh] overflow-y-auto overscroll-contain px-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] pt-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={onglet}
                initial={{ opacity: 0, y: reduced ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduced ? 0 : -8 }}
                transition={{ duration: 0.2, ease: EASE.standard }}
              >
                {contenu()}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
