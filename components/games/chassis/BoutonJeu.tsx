'use client';

import { type CSSProperties, type ReactNode, useState } from 'react';
import { motion } from 'motion/react';
import { play } from '@/lib/audio/engine';
import { haptic } from '@/lib/haptics';
import { APPUI, piece, repos } from '@/lib/games/grammaire';

/** La cible tactile des six jeux — entrée, repos, appui, tout en un.
 *
 *  **Appui.** Enfoncement immédiat, ressort au relâchement, son, vibration. Les
 *  trois canaux, sans exception : un appui muet est un appui raté, et un appui qui
 *  met cent millisecondes à s'enfoncer donne l'impression d'un écran en retard.
 *  L'enfoncement se joue au `pointerdown`, jamais au `click` — le clic arrive au
 *  relâchement, c'est-à-dire trop tard pour être une réponse.
 *
 *  **Repos.** Une respiration très lente, décalée d'un bouton à l'autre, portée par
 *  une animation CSS sur un nœud distinct de celui que Motion anime : deux
 *  animations de `transform` sur le même élément se battraient, et le CSS gagnerait.
 *
 *  **Entrée.** Le bouton porte les variantes de la cascade. Hors d'un `<Plateau>`
 *  elles restent lettre morte : Motion ne propage une variante que depuis un parent
 *  qui en orchestre une.
 *
 *  Mouvement réduit : l'enfoncement passe de l'échelle à l'opacité. Le retour reste
 *  entier — c'est une réponse à un geste, pas une décoration — mais il ne déplace
 *  plus rien.
 */

type Ton = 'primaire' | 'or' | 'neutre' | 'nu';

const TONS: Record<Ton, string> = {
  /** L'action qui engage : commencer, valider, passer à la suite. */
  primaire:
    'h-[56px] w-full rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige',
  /** L'action juste, celle qui confirme dans le plateau. */
  or: 'rounded-[14px] border border-or/45 bg-or/12 text-or',
  /** Tout le reste du plateau. */
  neutre: 'rounded-[14px] border border-neige/12 bg-neige/5 text-neige',
  /** Le jeu s'habille lui-même. */
  nu: '',
};

export interface BoutonJeuProps {
  onPress: () => void;
  reducedMotion: boolean;
  ton?: Ton;
  /** Respire au repos. À laisser faux sur les grilles denses : quatre-vingt-une
   *  cases qui respirent, c'est une grille qui ondule. */
  respire?: boolean;
  /** Rang dans le plateau : décale la phase de la respiration. */
  index?: number;
  /** Entre en cascade dans un `<Plateau>`. */
  cascade?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  'aria-pressed'?: boolean;
  /** Une carte envolée, une tuile vidée : ce qui n'est plus là ne s'annonce plus. */
  'aria-hidden'?: boolean;
  children: ReactNode;
}

export default function BoutonJeu({
  onPress,
  reducedMotion,
  ton = 'neutre',
  respire = false,
  index = 0,
  cascade = false,
  disabled = false,
  className = '',
  style,
  children,
  ...aria
}: BoutonJeuProps) {
  const [enfonce, setEnfonce] = useState(false);

  const appuyer = () => {
    if (disabled) return;
    setEnfonce(true);
    play('tap');
    haptic('tap');
  };
  const relacher = () => setEnfonce(false);

  const bouton = (
    <motion.button
      type="button"
      disabled={disabled}
      onPointerDown={appuyer}
      onPointerUp={relacher}
      onPointerLeave={relacher}
      onPointerCancel={relacher}
      // Le clavier a droit au même retour : l'application tourne aussi sur desktop.
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') appuyer();
      }}
      onKeyUp={relacher}
      onClick={onPress}
      animate={
        reducedMotion
          ? { opacity: enfonce ? 0.72 : 1 }
          : { scale: enfonce ? APPUI.echelle : 1 }
      }
      transition={enfonce ? APPUI.enfoncement : APPUI.relachement}
      className={`${TONS[ton]} ${className}`}
      style={style}
      {...aria}
    >
      {children}
    </motion.button>
  );

  // La respiration vit sur son propre nœud : le CSS et Motion ne peuvent pas
  // animer `transform` sur le même élément sans que l'un écrase l'autre.
  const corps = respire ? (
    <div className="respire" style={repos(index, reducedMotion)}>
      {bouton}
    </div>
  ) : (
    bouton
  );

  // Les enveloppes sont des boîtes transparentes : dans une grille, c'est
  // l'enveloppe qui devient la cellule, et le bouton la remplit par sa propre
  // taille. Aucune ne porte de style — sinon deux couches se disputeraient la mise
  // en page, et l'on ne saurait plus laquelle regarder.
  if (!cascade) return corps;

  return <motion.div variants={piece(reducedMotion)}>{corps}</motion.div>;
}
