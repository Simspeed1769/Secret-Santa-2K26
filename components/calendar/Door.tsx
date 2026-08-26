'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { propagerOnde } from '@/lib/vent';
import { useAudio } from '@/lib/audio/AudioProvider';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';
import { demanderInclinaison } from '@/lib/inclinaison';
import type { DayStatus } from '@/lib/types';

/** Une porte du calendrier.
 *
 *  Une porte retournée est une porte que *l'utilisateur* a ouverte — pas une porte
 *  dont la date est passée. Un jour d'hier jamais ouvert reste donc rouge et fermé :
 *  c'est ce qui donne envie de rattraper son retard, et c'est ce qui distingue
 *  « le temps a passé » de « je l'ai fait ».
 *
 *  Trois états, trois lectures immédiates :
 *    verrouillé → givré et sourd · à ouvrir → rouge (et pulsant si c'est aujourd'hui)
 *    terminé    → retourné, anneau d'or et coche
 *
 *  Le bas de chaque porte reçoit la lumière du foyer, et sa surface porte un feutre :
 *  les deux sont cuits dans la pile `background-image` de la face, donc peints une
 *  fois, sans calque de mélange supplémentaire.
 *
 *  Rien n'est animé ici en dehors de `transform` et `opacity`. */

export const TAILLE_PORTE = 80;

/** Feutre : une turbulence fine, fondue en `overlay` dans la couleur de la porte. */
const FEUTRE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='90' height='90' filter='url(%23f)'/%3E%3C/svg%3E\")";

/** La lueur du foyer sur le bas de la porte. */
const BRAISE = (force: number) =>
  `radial-gradient(125% 78% at 50% 122%, rgba(240,160,60,${force}) 0%, rgba(240,160,60,0) 62%)`;

/** L'épaisseur du givre, selon le nombre de jours qui restent.
 *
 *  Toutes les portes futures se ressemblaient : un même bloc de glace, du
 *  lendemain au 24. Or **c'est la proximité qui crée le désir, pas le verrou**.
 *  Demain doit être presque à portée — on distingue la lueur, elle respire
 *  largement. Dans deux semaines, il ne reste qu'un point derrière l'opaque.
 *
 *  Renvoie 0 (à peine givré) à 1 (opaque). */
function epaisseurGivre(restant: number): number {
  if (restant <= 1) return 0.15;
  if (restant >= 14) return 0.9;
  // Entre les deux, une montée régulière qui passe par 0,6 à sept jours.
  return restant <= 7
    ? 0.15 + ((restant - 1) / 6) * 0.45
    : 0.6 + ((restant - 7) / 7) * 0.3;
}

function faceFermee(status: DayStatus, givre = 0.9): React.CSSProperties {
  if (status === 'locked') {
    // Une porte verrouillée est un **mystère**, pas un trou.
    //
    // Elle était devenue si sombre qu'on ne la voyait plus sur le bordeaux. Elle
    // est maintenant prise dans la glace : un bleu de givre franc, éclairé par le
    // haut comme un bloc de gel, avec une lueur retenue au centre — il y a
    // quelque chose là-dedans, et on ne l'aura pas ce soir.
    //
    // C'est la règle du jeu vidéo : le niveau suivant doit se voir pour donner
    // envie. Un niveau invisible ne se convoite pas.
    // Le rouge de la porte transparaît sous la glace quand elle est mince : c'est
    // la même porte que les autres, simplement prise dans le gel. Plus le givre
    // épaissit, plus le bleu l'emporte.
    const rouge = 1 - givre;
    return {
      backgroundImage:
        `${FEUTRE}, ` +
        `radial-gradient(115% 80% at 50% 100%, rgba(240,160,60,${(0.14 + rouge * 0.34).toFixed(2)}) 0%, transparent 55%), ` +
        `radial-gradient(130% 95% at 32% 4%, rgba(214,232,255,${(0.2 + givre * 0.3).toFixed(2)}) 0%, rgba(150,182,222,0.16) 42%, transparent 66%), ` +
        `linear-gradient(180deg, rgba(61,80,112,${givre.toFixed(2)}) 0%, rgba(34,49,72,${givre.toFixed(2)}) 55%, rgba(22,32,58,${givre.toFixed(2)}) 100%), ` +
        `linear-gradient(180deg, #9d2a24 0%, #4d1718 100%)`,
      backgroundBlendMode: 'overlay, screen, screen, normal, normal',
      backgroundSize: '90px 90px, cover, cover, cover, cover',
    };
  }

  if (status === 'today') {
    return {
      backgroundImage: `${FEUTRE}, ${BRAISE(0.55)}, linear-gradient(180deg, #F2655A 0%, #D92E24 100%)`,
      backgroundBlendMode: 'overlay, screen, normal',
      backgroundSize: '90px 90px, cover, cover',
    };
  }

  // Un jour passé non ouvert : rouge, mais en retrait — le jour courant doit
  // rester le point le plus vif de l'écran.
  return {
    backgroundImage: `${FEUTRE}, ${BRAISE(0.3)}, linear-gradient(180deg, #9d2a24 0%, #4d1718 100%)`,
    backgroundBlendMode: 'overlay, screen, normal',
    backgroundSize: '90px 90px, cover, cover',
  };
}

/** La face d'une porte terminée.
 *
 *  Bordeaux très profond, et non plus bleu nuit : sur le fond chaud du sentier, un
 *  aplat bleu creusait un trou froid dans la scène. Elle reste nettement plus sombre
 *  que le rouge d'une porte à ouvrir — une porte faite est au repos, elle ne réclame
 *  plus rien — mais elle appartient désormais au même monde. */
const FACE_OUVERTE: React.CSSProperties = {
  backgroundImage: `${FEUTRE}, ${BRAISE(0.3)}, linear-gradient(180deg, #3d1622 0%, #200a11 100%)`,
  backgroundBlendMode: 'overlay, screen, normal',
  backgroundSize: '90px 90px, cover, cover',
};

interface Props {
  day: number;
  status: DayStatus;
  done: boolean;
  x: number;
  y: number;
  restant: number;
  /** Jours écoulés depuis ce jour-là. Commande l'épaisseur de la neige accumulée. */
  anciennete: number;
  /** Retard d'apparition, pour que le sentier se dessine de haut en bas. */
  delai: number;
  /** Vrai pendant l'aller-retour reseau qui suit le tap. */
  chargement?: boolean;
  /** La 24 n'est pas une dalle posee sur le sentier : c'est la porte du chalet.
   *  On n'y peint donc ni fond ni bordure — l'anneau d'or et le chiffre se posent
   *  directement sur le bois de la maison. */
  surChalet?: boolean;
  /** La porte transmet son rectangle : c'est lui qui devient la carte de contenu. */
  onOpen: (day: number, origine: DOMRect | null, revisite: boolean) => void;
}

/** L'anneau ouvert du logo, réduit à sa forme. Jamais le logo lui-même. */
function Anneau({
  className = '',
  width = 3.4,
  etire = false,
}: {
  className?: string;
  width?: number;
  /** Épouse la boîte au lieu de rester circulaire. Sert à encadrer la porte du
   *  chalet, qui est plus haute que large. */
  etire?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio={etire ? 'none' : undefined}
      className={className}
      fill="none"
      aria-hidden
    >
      <path
        d="M 78.3 32.5 A 32 32 0 1 1 68.4 22.2"
        stroke="currentColor"
        // Étiré, le trait s'amincit dans le sens de l'étirement. On le laisse
        // faire : seize pour cent de déformation ne se voient pas, alors qu'un
        // trait d'épaisseur constante posé sur une ellipse, lui, se voit.
        strokeWidth={width * 2}
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Door({ day, status, done, x, y, restant, anciennete, delai, chargement = false, surChalet = false, onOpen }: Props) {
  const reduced = useReducedMotion() ?? false;
  const { play } = useAudio();
  const ref = useRef<HTMLButtonElement>(null);

  // `done` vient du serveur, `retourneeIci` couvre l'instant entre le geste et
  // le rafraîchissement de la progression : la porte ne doit pas se refermer entre-temps.
  const [retourneeIci, setRetournee] = useState(false);
  const [refus, setRefus] = useState(false);
  // Vrai pendant la seconde qui suit l'ouverture : porte les couches d'éclat.
  const [eclat, setEclat] = useState(false);

  const verrouille = status === 'locked';
  // Demain est presque a portee, le 24 est opaque : voir epaisseurGivre().
  const givre = epaisseurGivre(restant);

  // L'axe optique du chiffre, selon l'etat. Fraunces va de 9 a 144 : on n'utilise
  // que le haut de la plage, la ou l'ecart se lit sans deformer la lettre.
  //   verrouille  gravure fine, distante — le chiffre appartient encore au gel
  //   aujourd'hui taille d'affiche, franche — c'est lui qu'on vient chercher
  //   a ouvrir    entre les deux
  //   termine     retour au calme
  const opsz = verrouille ? 22 : status === 'today' ? 120 : done ? 46 : 72;

  const bordure = `border-2 ${
    verrouille ? 'border-[#9fc4ea]/45' : status === 'today' ? 'border-or/70' : 'border-or/40'
  }`;
  const flipped = done || retourneeIci;

  const appuyer = () => {
    // Le geste qui ouvre une porte est le premier geste utilisateur fiable :
    // c'est là, et nulle part ailleurs, qu'iOS accepte la demande de gyroscope.
    demanderInclinaison(reduced);

    if (verrouille) {
      play('lock');
      haptic('locked');
      setRefus(true);
      window.setTimeout(() => setRefus(false), 1800);
      return;
    }

    play('door');
    haptic('open');

    const rect = ref.current?.getBoundingClientRect() ?? null;

    // Une porte déjà terminée s'ouvre sans cérémonie : la surprise n'a lieu
    // qu'une fois, et refaire l'animation à chaque visite la transformerait en péage.
    if (flipped) {
      onOpen(day, rect, true);
      return;
    }

    {
      setRetournee(true);
      const cx = rect ? rect.x + rect.width / 2 : 0;
      const cy = rect ? rect.y + rect.height / 2 : 0;

      // L'ouverture en trois temps.
      //
      // Une seule gerbe de quarante grains, c'était une confirmation polie. Une
      // porte qui s'ouvre pour la première fois est l'événement de la soirée : il
      // lui faut une détonation, une onde qui bouscule la neige de toute la
      // scène, et une pluie qui retombe après coup.
      //
      // Les trois passes viennent du **même pool pré-alloué** : rien n'est créé,
      // et l'onde est celle que la neige écoute déjà (`lib/vent.ts`).
      window.setTimeout(
        () => {
          if (rect) {
            burst(cx, cy, 130);
            propagerOnde(cx, cy, 2.4);
          }
          play('sparkle');
          haptic('success');
          setEclat(true);
        },
        reduced ? 0 : 170,
      );

      // La retombée : plus lente, plus large, elle donne sa profondeur au geste.
      if (!reduced) {
        window.setTimeout(() => {
          if (rect) burst(cx, cy - 14, 70);
        }, 400);
      }

      window.setTimeout(() => setEclat(false), reduced ? 200 : 1000);
    }

    window.setTimeout(() => onOpen(day, rect, false), reduced ? 60 : 560);
  };

  /** Cette porte porte-t-elle une couche qui sort de son carré ? Si oui, elle ne
   *  peut pas être confinée — voir `contentVisibility` plus bas. */
  const deborde = status === 'today' || chargement;

  const libelle = verrouille
    ? `Jour ${day}, verrouillé, encore ${restant} jour${restant > 1 ? 's' : ''}`
    : done
      ? `Jour ${day}, terminé`
      : status === 'today'
        ? `Jour ${day}, à ouvrir aujourd'hui`
        : `Jour ${day}, à ouvrir`;

  return (
    <motion.div
      className="absolute"
      data-jour-courant={status === 'today' ? 'true' : undefined}
      style={{
        left: x - TAILLE_PORTE / 2,
        top: y - TAILLE_PORTE / 2,
        width: TAILLE_PORTE,
        height: TAILLE_PORTE,
        // `content-visibility: auto` implique `contain: paint` : tout ce qui
        // déborde de la case est rogné à son carré. Or les halos du jour courant
        // débordent de 64 px, et la lumière de chargement de 3 px — ils se
        // faisaient couper au bord franc, ce qui posait un rectangle clair au
        // milieu du décor. Invisible tant que le fond était uni, flagrant sur le
        // bois du chalet.
        //
        // On garde donc l'optimisation pour les portes qui n'ont rien qui
        // dépasse, et on l'enlève pour celle-là. Il y en a une, elle est à
        // l'écran : le gel hors champ ne la concernait de toute façon pas.
        contentVisibility: deborde ? 'visible' : 'auto',
        containIntrinsicSize: `${TAILLE_PORTE}px ${TAILLE_PORTE}px`,
      }}
      initial={{ opacity: 0, scale: reduced ? 1 : 0.72 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0.2 } : { ...SPRING.pop, delay: delai }}
    >
      {/* Halo du jour courant : deux couches, une serrée et une diffuse, pour que
          la lumière ne soit pas découpée au compas. */}
      {status === 'today' && (
        <>
          <motion.div
            aria-hidden
            className="halo-diffus pointer-events-none absolute -inset-16 rounded-full"
            initial={{ scale: 0.9, opacity: 0.5 }}
            animate={reduced ? { scale: 1, opacity: 0.7 } : { scale: [0.95, 1.1, 0.95], opacity: [0.5, 0.9, 0.5] }}
            transition={reduced ? { duration: 0.3 } : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            aria-hidden
            className="halo-rouge pointer-events-none absolute -inset-9 rounded-full"
            initial={{ scale: 0.9, opacity: 0.5 }}
            animate={reduced ? { scale: 1, opacity: 0.6 } : { scale: [0.92, 1.12, 0.92], opacity: [0.45, 0.85, 0.45] }}
            transition={reduced ? { duration: 0.3 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}

      {/* La lumière retenue pendant le chargement.
          Elle se resserre au lieu de tourner : un anneau qui tourne dit « le
          systeme travaille », une porte qui retient sa lumiere dit « ca vient ».
          Elle ne coute qu'une couche mise a l'echelle. */}
      {chargement && !reduced && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 h-[86px] w-[86px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,226,150,0.5) 0%, rgba(240,160,60,0.2) 48%, transparent 74%)',
          }}
          initial={{ opacity: 0, scale: 1.25 }}
          animate={{ opacity: [0.35, 0.8, 0.35], scale: [1.15, 0.86, 1.15] }}
          transition={{ duration: 1.05, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* L'éclat d'ouverture : deux anneaux de lumière qui partent de la porte,
          décalés de 90 ms. Un seul anneau se lit comme un halo ; deux se lisent
          comme une détonation. Ce sont des couches mises à l'échelle — jamais un
          `box-shadow` animé (règle 4). */}
      <AnimatePresence>
        {eclat && !reduced && (
          <>
            <motion.span
              key="onde-1"
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 h-[92px] w-[92px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-or-clair"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: [0, 0.85, 0], scale: [0.5, 2.6, 3.4] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: EASE.sortie }}
            />
            <motion.span
              key="onde-2"
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 h-[92px] w-[92px] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,236,190,0.75) 0%, rgba(240,160,60,0.32) 38%, transparent 70%)',
              }}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.95, 0], scale: [0.4, 2.1, 2.9] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.95, delay: 0.09, ease: EASE.sortie }}
            />
          </>
        )}
      </AnimatePresence>

      <motion.button
        ref={ref}
        type="button"
        onClick={appuyer}
        aria-label={libelle}
        aria-disabled={verrouille}
        whileTap={{ scale: 0.94 }}
        // L'attente entre le tap et le contenu.
        //
        // Elle ne montrait rien : la porte restait en place pendant l'aller-retour
        // reseau, et un ecran fige se lit comme un bug. Elle s'enfonce donc
        // legerement et **retient sa lumiere** — le halo se resserre au lieu de
        // tourner. Un anneau qui tourne dit « le systeme travaille » ; une porte
        // qui retient sa lumiere dit « ca vient ».
        {...(reduced
          ? {}
          : {
              // Elle grandit en entrant dans le cadre. Trois pour cent, une fois :
              // assez pour que le sentier ait l'air de se composer sous le pouce,
              // trop peu pour qu'on puisse le nommer.
              initial: { scale: 0.9, opacity: 0 },
              whileInView: { scale: 1, opacity: 1 },
              viewport: { once: true, amount: 0.35, margin: '-8% 0px' },
            })}
        animate={
          refus && !reduced
            ? { x: [0, -5, 4, -3, 0], scale: 1 }
            : { x: 0, scale: chargement && !reduced ? 0.955 : 1 }
        }
        transition={refus ? { duration: 0.36, ease: EASE.standard } : SPRING.micro}
        className={`relative h-full w-full rounded-porte ${surChalet ? 'z-20' : ''}`}
        style={{ perspective: 900 }}
      >
        <motion.div
          className="relative h-full w-full"
          style={{ transformStyle: 'preserve-3d' }}
          initial={false}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={reduced ? { duration: 0.2 } : SPRING.door}
        >
          {/* --- Face avant : la porte fermée ------------------------------------ */}
          <div
            aria-hidden
            className={`absolute inset-0 grid place-items-center overflow-hidden rounded-porte ${
              surChalet ? '' : bordure
            }`}
            style={
              // Sur le chalet, aucun fond ni bordure : l'anneau d'or et le chiffre
              // se posent directement sur le bois de la maison. Une dalle rouge
              // par-dessus une porte peinte donnerait deux portes superposées.
              surChalet
                ? { backfaceVisibility: 'hidden' }
                : { ...faceFermee(status, givre), backfaceVisibility: 'hidden' }
            }
          >
            {/* La lueur retenue sous la glace : ce qui attend derrière. Très lente,
                très faible — un scintillement franc trahirait une décoration. */}
            {verrouille && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute rounded-full"
                style={{
                  // Large et franche pour demain, réduite à un point pour le 24.
                  width: 78 - givre * 46,
                  height: 78 - givre * 46,
                  background: `radial-gradient(circle, rgba(240,180,90,${(0.62 - givre * 0.34).toFixed(2)}) 0%, rgba(226,52,42,${(0.3 - givre * 0.18).toFixed(2)}) 45%, transparent 72%)`,
                }}
                animate={
                  reduced
                    ? { opacity: 0.5 }
                    : {
                        // Respiration ample quand c'est proche, imperceptible quand
                        // c'est loin : ce qui approche s'agite, ce qui est loin dort.
                        opacity: [0.34, 0.34 + (1 - givre) * 0.55, 0.34],
                        scale: [0.92, 1 + (1 - givre) * 0.16, 0.92],
                      }
                }
                transition={
                  reduced
                    ? { duration: 0.3 }
                    : { duration: 2.6 + givre * 4 + (day % 4) * 0.4, repeat: Infinity, ease: 'easeInOut' }
                }
              />
            )}

            {/* Sur le chalet, **l'anneau encadre la porte peinte** au lieu de se
                poser dessus.
                Il était circulaire et large de quarante-six pixels, pour une
                porte qui en fait trente-quatre de large et trente-neuf de haut :
                il débordait donc sur les rondins de part et d'autre, et se
                lisait comme une pastille dorée collée sur la façade — jamais
                comme la porte elle-même. Une ellipse aux proportions de la porte,
                et le chiffre cesse d'être une étiquette pour devenir une entrée. */}
            <Anneau
              className={`absolute ${surChalet ? 'h-[45px] w-[39px]' : 'h-[64px] w-[64px]'} ${
                surChalet ? 'text-or/90' : verrouille ? 'text-[#cfe4fb]/45' : 'text-or/60'
              }`}
              width={surChalet ? 4.2 : 3.4}
              etire={surChalet}
            />
            {/* L'axe optique du chiffre.
                Fraunces porte un axe `opsz` — les fontes optiques épaississent
                les pleins et resserrent les contreformes quand on descend vers
                les petits corps. On s'en sert comme d'un signal d'état : une
                porte gelée reste en gravure fine et distante, la porte du jour
                passe en taille d'affiche, franche et proche.
                Personne ne saura le nommer ; tout le monde sentira que le chiffre
                d'aujourd'hui a plus de présence que celui de la semaine
                prochaine. Une transition, pas une boucle : la règle 4 vise les
                animations par frame, pas un changement d'état. */}
            <motion.span
              className={`relative font-display leading-none ${
                surChalet ? 'text-[17px]' : 'text-[26px]'
              } ${surChalet ? 'text-neige' : verrouille ? 'text-[#eaf4ff]/90' : 'text-neige'}`}
              initial={false}
              animate={{ fontVariationSettings: `"opsz" ${opsz}` }}
              transition={reduced ? { duration: 0 } : { duration: 0.55, ease: EASE.entree }}
            >
              {day}
            </motion.span>

            {/* Le givre déposé sur l'arête haute : c'est lui qui dit « gelé »
                d'un seul regard, avant même qu'on ait lu le chiffre. */}
            {verrouille && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-[9px]"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(233,244,255,0.85) 0%, rgba(198,222,248,0.4) 55%, transparent 100%)',
                }}
              />
            )}
          </div>

          {/* --- Face arrière : la porte ouverte ---------------------------------
              La règle du chalet vaut pour les deux faces, et pas seulement pour
              celle de devant. Tant que la face avant portait une dalle opaque,
              celle de derrière pouvait bien traîner : rien ne la laissait voir.
              Rendue transparente sur le chalet, elle a découvert la dalle arrière,
              qui posait un rectangle de feutre en travers du bois et de la congère. */}
          <div
            aria-hidden
            className={`absolute inset-0 grid place-items-center overflow-hidden rounded-porte ${
              surChalet ? '' : 'border border-or/45'
            }`}
            style={
              surChalet
                ? { backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }
                : { ...FACE_OUVERTE, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }
            }
          >
            {/* Neige accumulée : elle épaissit d'un jour à l'autre. Statique, jamais animée. */}
            {anciennete > 0 && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0"
                style={{
                  height: `${Math.min(13, 2 + anciennete * 0.55)}px`,
                  background:
                    'linear-gradient(180deg, rgba(247,244,239,0.92) 0%, rgba(232,240,252,0.7) 55%, transparent 100%)',
                  borderTopLeftRadius: 'var(--radius-porte)',
                  borderTopRightRadius: 'var(--radius-porte)',
                  filter: 'blur(0.4px)',
                }}
              />
            )}

            <Anneau className="absolute h-[66px] w-[66px] text-or" width={4} />
            <span className="relative font-display text-[24px] leading-none texte-or">{day}</span>
            {done && (
              <svg viewBox="0 0 24 24" className="absolute bottom-1.5 h-3.5 w-3.5 text-or" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                <path d="m4 12 5 5L20 6" />
              </svg>
            )}
          </div>
        </motion.div>
      </motion.button>

      {/* Refus : la porte dit non, et dit pourquoi. */}
      <AnimatePresence>
        {refus && (
          <motion.span
            initial={{ opacity: 0, y: 4, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.92 }}
            transition={SPRING.pop}
            className="verre pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-max -translate-x-1/2 rounded-full px-3 py-1.5 text-[12px] text-givre"
          >
            {restant > 0 ? `Encore ${restant} jour${restant > 1 ? 's' : ''}` : 'Bientôt'}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
