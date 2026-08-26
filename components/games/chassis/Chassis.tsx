'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import Braises from './Braises';
import BoutonJeu from './BoutonJeu';
import { play } from '@/lib/audio/engine';
import { EASE } from '@/lib/motion';
import { intensite, RETOMBEE, SEUILS, TEMPS } from '@/lib/games/grammaire';

/** Le châssis : ce qui ne change pas d'un jeu à l'autre.
 *
 *  Minuteur en haut à gauche, score en haut à droite, série sous le score, barre
 *  entre les deux, bouton d'abandon en bas. **Toujours au même endroit, toujours du
 *  même style.** Un joueur qui ouvre la case 16 après la case 5 doit retrouver ses
 *  repères sans les chercher : c'est ce qui fait que six jeux écrits séparément
 *  semblent tourner sur la même console.
 *
 *  Le châssis porte aussi les deux effets qui appartiennent à la partie entière
 *  plutôt qu'à un coup :
 *
 *  — **la série**, qui monte par paliers. Trois : un liseré ambre naît sur les
 *    bords. Cinq : il pulse. Huit : des braises montent derrière le plateau. C'est
 *    le levier le plus fort du jeu vidéo, et il tient dans une valeur — le nombre
 *    de coups justes d'affilée — que chaque jeu sait déjà compter.
 *
 *  — **les dernières secondes**. À dix, le minuteur passe au rouge et bat. À trois,
 *    la scène se désature : la couleur s'en va avant le temps. La désaturation est
 *    un voile en mix-blend-mode saturation dont on n'anime que l'opacité — un
 *    filter animé est interdit ici, et de toute façon il repeindrait le plateau
 *    soixante fois par seconde. Le voile est isolé pour ne dépigmenter que le jeu,
 *    jamais le décor derrière lui.
 */

export interface ChassisProps {
  /** Le minuteur, quand la partie est chronométrée. */
  minuteur?: { restant: number; duree: number };
  /** À gauche quand il n'y a pas de minuteur : « Question 3 sur 6 », « Essai 4 sur 10 ». */
  etape?: string;
  /** Part remplie de la barre, 0–1. Ignorée s'il y a un minuteur, qui a la sienne. */
  avancement?: number;
  /** Le compteur de droite : sa valeur, et ce qu'elle compte. */
  compteur: { valeur: string; libelle: string };
  /** Coups justes d'affilée. Toute l'intensité en dépend. */
  serie: number;
  onQuit: () => void;
  reducedMotion: boolean;
  children: ReactNode;
}

export default function Chassis({
  minuteur,
  etape,
  avancement,
  compteur,
  serie,
  onQuit,
  reducedMotion,
  children,
}: ChassisProps) {
  const intens = intensite(serie);
  const urgence = minuteur !== undefined && minuteur.restant <= TEMPS.urgence;
  const etau = minuteur !== undefined && minuteur.restant <= TEMPS.etau && minuteur.restant > 0;

  const part = minuteur ? minuteur.restant / minuteur.duree : (avancement ?? 0);

  // Les dix dernières secondes s'entendent autant qu'elles se voient : un grain
  // par seconde, qui monte d'un demi-ton à chaque fois. C'est le châssis qui le
  // joue, et non chaque jeu — un jeu qui oublierait ce détail sonnerait moins
  // pressé que les cinq autres à dix secondes de la fin.
  const derniereSeconde = useRef<number | null>(null);
  useEffect(() => {
    const restant = minuteur?.restant;
    if (restant === undefined || derniereSeconde.current === restant) return;
    derniereSeconde.current = restant;
    if (restant > 0 && restant <= TEMPS.urgence) {
      play('tap', { demiTons: TEMPS.urgence - restant });
    }
  }, [minuteur?.restant]);

  // Le compteur tressaille quand il bouge. Sans cela, un score qui monte de 10 à 20
  // est une information ; avec, c'est un gain.
  const chiffre = useAnimationControls();
  useEffect(() => {
    if (reducedMotion) return;
    void chiffre.start({ scale: [1, 1.09, 1], transition: { duration: 0.28, ease: EASE.standard } });
  }, [compteur.valeur, chiffre, reducedMotion]);

  return (
    <div className="relative isolate flex flex-col gap-4">
      {/* ------------------------------------------------------------ entête -- */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {minuteur ? (
            <motion.span
              role="timer"
              aria-label={`${minuteur.restant} secondes restantes`}
              className={`block font-display leading-none ${
                urgence ? 'text-[24px] font-semibold text-rouge-clair' : 'text-[22px] text-neige'
              }`}
              animate={urgence && !reducedMotion ? { scale: [1, 1.14, 1] } : { scale: 1 }}
              transition={{ duration: 0.9, repeat: urgence ? Infinity : 0, ease: 'easeInOut' }}
              style={{ transformOrigin: 'left center' }}
            >
              {minuteur.restant} s
            </motion.span>
          ) : (
            <span className="block font-display text-[22px] leading-none text-neige">{etape}</span>
          )}
        </div>

        <div className="shrink-0 text-right">
          <motion.p animate={chiffre} className="font-display text-[22px] leading-none texte-or">
            {compteur.valeur}
          </motion.p>
          <p className="mt-1 text-[11px] leading-none tracking-[0.14em] text-givre uppercase">
            {compteur.libelle}
          </p>
        </div>
      </header>

      {/* -------------------------------------------------------------- barre -- */}
      <div className="relative -mt-1 h-1.5 overflow-hidden rounded-full bg-neige/10">
        {/* Deux barres superposées plutôt qu'un dégradé qu'on recolorerait : on
            n'anime qu'une opacité, et le passage au rouge est un fondu, pas un saut. */}
        <motion.div
          className="absolute inset-0 origin-left rounded-full bg-linear-to-r from-or to-ambre"
          animate={{ scaleX: part, opacity: urgence ? 0 : 1 }}
          transition={{
            scaleX: { duration: minuteur ? 1 : 0.32, ease: minuteur ? 'linear' : EASE.standard },
            opacity: { duration: 0.4, ease: EASE.standard },
          }}
        />
        <motion.div
          className="absolute inset-0 origin-left rounded-full bg-linear-to-r from-bordeaux to-rouge"
          initial={{ opacity: 0 }}
          animate={{ scaleX: part, opacity: urgence ? 1 : 0 }}
          transition={{
            scaleX: { duration: minuteur ? 1 : 0.32, ease: minuteur ? 'linear' : EASE.standard },
            opacity: { duration: 0.4, ease: EASE.standard },
          }}
        />
      </div>

      {/* -------------------------------------------------------------- série -- */}
      <div className="-mt-2 flex h-4 items-center justify-end">
        <AnimatePresence>
          {serie >= 2 && (
            <motion.span
              key="serie"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4, transition: { duration: RETOMBEE } }}
              transition={{ duration: 0.22, ease: EASE.standard }}
              className={`font-display text-[13px] leading-none ${
                serie >= SEUILS.lisere ? 'text-ambre' : 'text-givre'
              }`}
            >
              série {serie}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* ------------------------------------------------------------ plateau -- */}
      <div className="relative">
        <Braises actif={intens.braises} reducedMotion={reducedMotion} />

        <div className="relative">{children}</div>

        <motion.div
          aria-hidden
          className="lisere-serie pointer-events-none absolute -inset-3 rounded-[24px]"
          initial={{ opacity: 0 }}
          animate={{
            opacity: intens.lisere,
            scale: intens.pulse && !reducedMotion ? [1, 1.014, 1] : 1,
          }}
          transition={{
            // La montée prend son temps ; la retombée est fixée par la grammaire :
            // quatre cents millisecondes, sans coup de semonce.
            opacity: { duration: intens.niveau === 0 ? RETOMBEE : 0.32, ease: EASE.standard },
            scale:
              intens.pulse && !reducedMotion
                ? { duration: 1.05, repeat: Infinity, ease: 'easeInOut' }
                : { duration: RETOMBEE, ease: EASE.standard },
          }}
        />
      </div>

      {/* ------------------------------------------------------------ abandon -- */}
      <BoutonJeu
        onPress={onQuit}
        reducedMotion={reducedMotion}
        ton="nu"
        className="mx-auto min-h-[44px] px-2 text-[13px] text-neige/45 underline-offset-4 hover:text-neige/80 hover:underline"
      >
        Abandonner
      </BoutonJeu>

      {/* -------------------------------------------------- dernières secondes - */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ mixBlendMode: 'saturation', backgroundColor: '#808080' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: etau ? TEMPS.desaturation : 0 }}
        transition={{ duration: 0.5, ease: EASE.standard }}
      />
    </div>
  );
}
