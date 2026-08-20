'use client';

import Hearth from '@/components/fx/Hearth';
import Moon from '@/components/fx/Moon';
import Sleigh from '@/components/fx/Sleigh';
import Snowfield from '@/components/fx/Snowfield';

/** La scène : un seul décor plein écran, monté une fois pour toute l'application.
 *
 *  Avant, chaque écran instanciait sa propre neige — trois canvas pour un seul ciel.
 *  Ici tout est mutualisé, et le décor ne se remonte jamais quand on passe de la
 *  connexion au calendrier : la neige continue de tomber pendant la transition.
 *
 *  Ordre de peinture, du fond vers l'avant : lune, traîneau, foyer, neige, vignette,
 *  grain. Le traîneau passe donc devant la lune et derrière les flocons. */

export default function Scene() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <Moon />
      <Sleigh />
      <Hearth />
      <Snowfield intensity={1.15} />
      <div className="vignette absolute inset-0" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
