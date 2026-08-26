'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import BoutonJeu from './BoutonJeu';
import { burst } from '@/components/fx/GoldBurst';
import { play } from '@/lib/audio/engine';
import { SPRING } from '@/lib/motion';
import { cadenceDuDecompte, FIN, medaille, retour } from '@/lib/games/grammaire';

/** L'écran de fin — trois temps, dans cet ordre, jamais deux à la fois.
 *
 *  **Un.** Le score se compte chiffre par chiffre. Toujours en un peu plus d'une
 *  seconde, que le score soit de 12 ou de 97 : c'est l'attente qu'on met en scène,
 *  pas l'arithmétique. Chaque dizée franchie sonne un demi-ton plus haut que la
 *  précédente — le même mécanisme que la série, réemployé pour faire monter la
 *  tension jusqu'au chiffre final.
 *
 *  **Deux.** Une pause d'une demi-seconde. Rien ne bouge, rien ne sonne.
 *  C'est elle qui rend la révélation bonne : enchaînée sur le dernier chiffre, la
 *  médaille serait une conséquence arithmétique ; attendue, elle devient un verdict.
 *  Une demi-seconde de silence est la ligne la moins chère de tout le fichier.
 *
 *  **Trois.** La médaille. Un anneau ouvert — la forme du logo, jamais le logo — et
 *  un mot. Personne ne repart sans : le calendrier ne distribue pas de punitions.
 */

export interface EcranFinProps {
  /** Ce qui vient de se passer. « Temps écoulé », « Grille terminée ». Sans commentaire. */
  entete: string;
  score: number;
  /** Trois chiffres pour raconter la partie. Trois, pas cinq : on lit une ligne. */
  cartes: { valeur: string; libelle: string }[];
  onComplete: (score: number) => void;
  reducedMotion: boolean;
  /** Ce que ce jeu-là, et lui seul, doit encore montrer : la combinaison cachée,
   *  la grille achevée. Posé après la médaille — on ne coupe pas la révélation en
   *  deux pour glisser une information. */
  children?: ReactNode;
}

export default function EcranFin({
  entete,
  score,
  cartes,
  onComplete,
  reducedMotion,
  children,
}: EcranFinProps) {
  const [affiche, setAffiche] = useState(0);
  const [revelee, setRevelee] = useState(false);
  const anneau = useRef<HTMLDivElement>(null);

  const rang = medaille(score);

  /* --------------------------------------------------- un : le décompte ---- */

  useEffect(() => {
    if (reducedMotion || score <= 0) {
      setAffiche(score);
      return;
    }

    let courant = 0;
    let derniereDizaine = 0;
    const cadence = cadenceDuDecompte(score);

    const pas = window.setInterval(() => {
      courant += 1;
      setAffiche(courant);

      // Un grain sonore par dizaine, qui monte avec le chiffre. Un par unité
      // serait un crépitement ; un seul à la fin ne raconterait pas la montée.
      const dizaine = Math.floor(courant / 10);
      if (dizaine !== derniereDizaine) {
        derniereDizaine = dizaine;
        play('tap', { demiTons: Math.round((courant / Math.max(score, 1)) * 12) });
      }

      if (courant >= score) window.clearInterval(pas);
    }, cadence);

    return () => window.clearInterval(pas);
  }, [score, reducedMotion]);

  /* -------------------------------------- deux : la pause, puis la médaille -- */

  useEffect(() => {
    if (affiche < score) return;

    const attente = window.setTimeout(
      () => {
        setRevelee(true);
        retour('fin');
        if (!reducedMotion) {
          const rect = anneau.current?.getBoundingClientRect();
          if (rect) burst(rect.x + rect.width / 2, rect.y + rect.height / 2, 46);
        }
      },
      FIN.pause * 1000,
    );

    return () => window.clearTimeout(attente);
  }, [affiche, score, reducedMotion]);

  /* --------------------------------------------------------------- rendu ---- */

  return (
    <div className="flex flex-col items-center gap-6 py-2 text-center">
      <p className="font-display text-[11.5px] uppercase tracking-[0.32em] text-or/85">{entete}</p>

      <div className="relative grid place-items-center">
        <div aria-hidden className="halo-or absolute -inset-12 rounded-full opacity-70" />
        <motion.p
          className="relative font-display text-[72px] leading-none texte-or"
          initial={reducedMotion ? {} : { scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={SPRING.pop}
          aria-live="polite"
        >
          {affiche}
        </motion.p>
        <p className="relative mt-1 text-[13px] tracking-[0.2em] text-givre uppercase">sur 100</p>
      </div>

      {/* La médaille. Sa place est réservée dès le premier chiffre : sans cela, son
          arrivée pousserait les cartes vers le bas et l'écran sauterait au moment
          précis où l'on demande au joueur de regarder. */}
      <div className="grid h-[112px] w-full place-items-center">
        <AnimatePresence>
          {revelee && (
            <motion.div
              ref={anneau}
              key="medaille"
              className="relative grid place-items-center"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.55, rotate: -14 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={reducedMotion ? { duration: 0.28 } : SPRING.pop}
            >
              <div
                aria-hidden
                className="halo-or absolute -inset-5 rounded-full"
                style={{ opacity: rang.rang === 'etain' ? 0.25 : 0.6 }}
              />
              {/* L'anneau ouvert : la forme du logo, jamais le logo lui-même. */}
              <svg viewBox="0 0 100 100" aria-hidden className="relative h-[104px] w-[104px]">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke={rang.teinte}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray="206 252"
                  transform="rotate(-103 50 50)"
                />
              </svg>
              {/* Le libellé tient **dans** l'anneau : à 0,22 em d'interlettrage,
                  « TERMINÉ » en touchait les deux bords. L'anneau fait 104 px, sa
                  lumière intérieure environ 78 — c'est cette largeur-là qui décide,
                  pas le goût qu'on aurait d'un texte plus aéré. */}
              <span
                className="absolute max-w-[76px] text-center font-display text-[11.5px] leading-none tracking-[0.14em] uppercase"
                style={{ color: rang.teinte }}
              >
                {rang.libelle}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {children}

      <div className="flex w-full justify-center gap-3">
        {cartes.map((carte) => (
          <div
            key={carte.libelle}
            className="flex-1 rounded-[14px] border border-neige/10 bg-neige/[0.04] px-2 py-3"
          >
            <p className="font-display text-[20px] leading-none text-neige">{carte.valeur}</p>
            <p className="mt-1.5 text-[11px] leading-tight text-givre">{carte.libelle}</p>
          </div>
        ))}
      </div>

      <BoutonJeu
        ton="primaire"
        reducedMotion={reducedMotion}
        respire
        onPress={() => onComplete(score)}
      >
        Valider la case
      </BoutonJeu>
    </div>
  );
}
