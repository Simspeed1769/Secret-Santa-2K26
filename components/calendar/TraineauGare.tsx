'use client';

import { useEffect, useRef } from 'react';
import { traineauGare } from '@/components/fx/silhouette';
import { Ombre } from '@/components/calendar/Pose';

/** Le traîneau garé, dans la neige à côté du chalet.
 *
 *  **Il est là dès le premier soir.** Le traîneau volant passait toutes les deux
 *  minutes et se ratait : on levait les yeux une seconde trop tard. Celui-ci ne
 *  se rate pas — il ne bouge pas. C'est une présence gagnée plutôt qu'une chance
 *  à saisir, et elle dit la même chose que le chalet : c'est là qu'on va.
 *
 *  Dessiné au canvas comme son jumeau volant, avec le **même** module de
 *  silhouette : deux traîneaux dessinés par deux mains différentes seraient deux
 *  traîneaux. Une seule peinture, au montage — il n'y a rien à animer ici, donc
 *  rien à abonner à la boucle. C'est le seul canvas du projet qui ne consomme
 *  aucune image par seconde.
 *
 *  Il s'animera au finale du 24 : c'est de là qu'il repart. */

/** Largeur du dessin dans son repère, museau du second renne compris. */
const REPERE = { l: 146, h: 62 };

export default function TraineauGare({
  x,
  y,
  taille,
}: {
  /** Centre du traîneau, en pixels du conteneur du sentier. */
  x: number;
  /** Ordonnée du sol sur lequel il est posé. */
  y: number;
  /** Largeur d'affichage. */
  taille: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hauteur = (taille * REPERE.h) / REPERE.l;

  useEffect(() => {
    const noeud = canvas.current;
    if (!noeud) return;

    // Densité de pixels plafonnée à 2, comme partout ailleurs : au-delà on paie
    // quatre fois la surface pour une différence que personne ne voit.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    noeud.width = Math.round(taille * dpr);
    noeud.height = Math.round(hauteur * dpr);
    const ctx = noeud.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, noeud.width, noeud.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    // Le repère de la silhouette a son origine au traîneau, le reste part vers
    // les x positifs : on décale pour que l'ensemble tienne dans la boîte.
    ctx.translate(taille * 0.22, hauteur * 0.74);
    ctx.scale(taille / REPERE.l, taille / REPERE.l);

    // La même encre que le traîneau volant — un peu moins dense, parce qu'il est
    // posé au sol et non détaché sur le ciel.
    ctx.fillStyle = 'rgba(6,8,16,0.88)';
    ctx.strokeStyle = 'rgba(6,8,16,0.88)';
    traineauGare(ctx);
    ctx.restore();
  }, [hauteur, taille]);

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: x - taille / 2, top: y - hauteur, width: taille, height: hauteur }}
    >
      {/* Posé dans la neige comme tout le reste du sentier : même ombre, même
          règle. Un traîneau sans ombre flotterait exactement comme un sapin sans
          ombre flottait. */}
      <Ombre largeur={taille * 0.72} couche="L2" />
      <canvas ref={canvas} className="h-full w-full" />
    </div>
  );
}
