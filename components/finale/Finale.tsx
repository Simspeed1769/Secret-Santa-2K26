'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { burst } from '@/components/fx/GoldBurst';
import { play } from '@/lib/audio/engine';
import { abonnerFinale, type PhaseFinale } from '@/lib/finale';
import { haptic } from '@/lib/haptics';
import { toutAllumer } from '@/lib/lumiere';
import { EASE, SPRING } from '@/lib/motion';

/** Le 24 décembre.
 *
 *  Ce composant ne dessine presque rien : l'embrasement, la descente du traîneau et
 *  la neige qui remonte appartiennent au décor, qui écoute la phase du finale. Ici,
 *  on allume tout d'un coup, on attend, et on écrit le mot de la fin.
 *
 *  Deux versions. Complète pour qui a ouvert les vingt-quatre portes, courte pour les
 *  autres — mais **toujours une fin**. Priver quelqu'un du 24 décembre parce qu'il a
 *  manqué le 9 serait une punition, et ce calendrier n'en distribue pas. */

export default function Finale({
  prenom,
  lumieres,
  complete,
  onClose,
}: {
  prenom: string;
  lumieres: number;
  complete: boolean;
  onClose: () => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<PhaseFinale>('repos');

  useEffect(() => abonnerFinale((p) => setPhase(p)), []);

  useEffect(() => {
    // La guirlande finit de s'allumer d'un coup — y compris les portes jamais ouvertes.
    // Le 24 décembre, tout le monde a sa pleine lumière.
    toutAllumer();
    // Le carillon plutôt que la révélation d'une porte : ce n'est pas une case
    // qui s'ouvre, c'est le mois qui se termine.
    play('carillon');
    haptic('success');
  }, []);

  // L'embrasement du foyer mérite ses étincelles, une seule fois.
  useEffect(() => {
    if (phase !== 'posee' || reduced) return;
    const largeur = window.innerWidth;
    const hauteur = window.innerHeight;
    const minuteries = [0, 260, 520].map((retard, i) =>
      window.setTimeout(() => {
        burst(largeur * (0.3 + i * 0.2), hauteur * 0.76, 40);
        play('sparkle');
      }, retard),
    );
    return () => minuteries.forEach(window.clearTimeout);
  }, [phase, reduced]);

  const visible = phase === 'message';

  return (
    <div className="pointer-events-none fixed inset-0 z-[45] flex items-center justify-center px-6">
      {/* Le mot de la fin doit se lire. Un halo sombre, très étalé : le texte gagne
          son contraste, la guirlande reste visible tout autour. */}
      <motion.div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(125% 60% at 50% 45%, rgba(4,6,12,0.92) 0%, rgba(4,6,12,0.84) 44%, rgba(4,6,12,0.42) 72%, transparent 92%)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: reduced ? 0.3 : 1.6, ease: EASE.entree }}
      />

      <motion.div
        className="pointer-events-auto relative w-full max-w-[var(--largeur-colonne)] text-center"
        initial={{ opacity: 0, y: reduced ? 0 : 18 }}
        animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: reduced ? 0 : 18 }}
        transition={{ duration: reduced ? 0.3 : 1.4, ease: EASE.entree }}
      >
        <p className="font-display text-[11.5px] uppercase tracking-[0.42em] text-or/85">
          24 décembre
        </p>

        <h2 className="mt-4 font-display text-[34px] leading-tight text-neige">
          {complete ? (
            <>
              Vingt-quatre portes,
              <br />
              <span className="texte-or">vingt-quatre soirées</span>
            </>
          ) : (
            <>
              La guirlande est
              <br />
              <span className="texte-or">complète</span>
            </>
          )}
        </h2>

        <p className="mx-auto mt-5 max-w-[38ch] text-[15px] leading-relaxed text-neige/85">
          {complete ? (
            <>
              {prenom ? `${prenom}, vous` : 'Vous'} les avez toutes ouvertes. Il fallait y revenir
              chaque soir, et vous l&apos;avez fait.
            </>
          ) : (
            <>
              Vous en aviez allumé {lumieres} sur vingt-quatre. Ce soir, les autres s&apos;allument
              aussi — une fin ne se mérite pas, elle se partage.
            </>
          )}
        </p>

        <p className="mx-auto mt-4 max-w-[38ch] text-[15px] leading-relaxed text-givre">
          Merci d&apos;avoir joué le jeu. Toute l&apos;équipe Forsides vous souhaite de très belles
          fêtes.
        </p>

        <motion.div
          className="mt-8 flex flex-col items-center gap-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: visible ? 1 : 0 }}
          transition={{ duration: 1, delay: visible ? 1.6 : 0 }}
        >
          <span className="rounded-[10px] bg-neige/90 px-3 py-2">
            <Image
              src="/Logo.png"
              alt="Forsides"
              width={104}
              height={38}
              style={{ height: 'auto' }}
              className="w-[104px]"
            />
          </span>

          <motion.button
            type="button"
            onClick={onClose}
            whileTap={{ scale: 0.97 }}
            transition={SPRING.micro}
            className="min-h-[44px] px-4 text-[13.5px] text-neige/55 underline-offset-4 hover:text-neige hover:underline"
          >
            Revenir au calendrier
          </motion.button>
        </motion.div>
      </motion.div>
    </div>
  );
}
