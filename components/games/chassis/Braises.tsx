'use client';

import { useEffect, useRef } from 'react';
import { fitCanvas, getQuality, onFrame } from '@/lib/raf';
import { RETOMBEE } from '@/lib/games/grammaire';

/** Les braises du huitième coup.
 *
 *  Troisième et dernier palier de la série : à huit bonnes réponses d'affilée, le
 *  plateau ne se contente plus d'un liseré, il **chauffe**. Des braises montent
 *  derrière lui, comme au-dessus du foyer qui éclaire déjà toute la scène — ce
 *  n'est pas un effet de jeu vidéo plaqué, c'est le décor du calendrier qui
 *  déborde sur le plateau.
 *
 *  Canvas et non DOM : trente-six particules en nœuds coûteraient trente-six
 *  compositions, et la règle du projet est nette là-dessus. Le pool est alloué au
 *  montage, jamais dans la boucle.
 *
 *  **L'abonnement survit à l'extinction.** C'est le seul point délicat du fichier :
 *  la série casse, `actif` passe à faux, et si l'on se désabonnait là, les braises
 *  disparaîtraient d'une image à l'autre — exactement le « coup de semonce » que la
 *  grammaire interdit. La boucle continue donc de tourner le temps que l'ardeur
 *  redescende (RETOMBEE, quatre cents millisecondes), et c'est **elle** qui rend la
 *  main quand la dernière braise s'est éteinte.
 */

const POOL = 36;
/** Montée, en pixels par seconde. Lente : une braise qui file est une étincelle. */
const MONTEE = 46;

interface Pool {
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vie: Float32Array;
  duree: Float32Array;
  taille: Float32Array;
  phase: Float32Array;
}

function allouer(): Pool {
  return {
    x: new Float32Array(POOL),
    y: new Float32Array(POOL),
    vx: new Float32Array(POOL),
    vie: new Float32Array(POOL),
    duree: new Float32Array(POOL),
    taille: new Float32Array(POOL),
    phase: new Float32Array(POOL),
  };
}

export default function Braises({
  actif,
  reducedMotion,
}: {
  actif: boolean;
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const poolRef = useRef<Pool | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  /** L'ardeur monte quand la série tient, retombe quand elle casse. Elle vit dans
   *  une ref parce qu'elle doit survivre à l'aller-retour de `actif`. */
  const ardeurRef = useRef(0);
  const actifRef = useRef(actif);
  actifRef.current = actif;

  // Démontage seulement : rendre la boucle quoi qu'il arrive.
  useEffect(
    () => () => {
      stopRef.current?.();
      stopRef.current = null;
    },
    [],
  );

  useEffect(() => {
    // On n'allume qu'au passage à « actif » ; l'extinction est l'affaire de la boucle.
    if (reducedMotion || !actif || stopRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    poolRef.current ??= allouer();
    const p = poolRef.current;

    stopRef.current = onFrame((dt) => {
      const ctx = fitCanvas(canvas);
      if (!ctx) return;

      const s = dt / 1000;
      const l = canvas.clientWidth;
      const h = canvas.clientHeight;

      ardeurRef.current = actifRef.current
        ? Math.min(1, ardeurRef.current + s / 0.35)
        : Math.max(0, ardeurRef.current - s / RETOMBEE);
      const ardeur = ardeurRef.current;

      ctx.clearRect(0, 0, l, h);

      const vivantes = Math.round(POOL * ardeur * getQuality());

      for (let i = 0; i < POOL; i += 1) {
        if (p.vie[i] <= 0) {
          // Une braise ne renaît que si l'ardeur en réclame encore.
          if (i >= vivantes || !actifRef.current) continue;
          p.x[i] = Math.random() * l;
          p.y[i] = h + Math.random() * 12;
          p.vx[i] = (Math.random() - 0.5) * 22;
          p.duree[i] = 1.6 + Math.random() * 1.8;
          p.vie[i] = p.duree[i];
          p.taille[i] = 1 + Math.random() * 2.1;
          p.phase[i] = Math.random() * Math.PI * 2;
        }

        p.vie[i] -= s;
        if (p.vie[i] <= 0) continue;

        p.phase[i] += s * 1.7;
        // Une seule sinusoïde : la braise louvoie en montant, elle ne serpente pas.
        p.x[i] += (p.vx[i] + Math.sin(p.phase[i]) * 14) * s;
        p.y[i] -= MONTEE * s;

        const t = p.vie[i] / p.duree[i];
        // Elle s'éteint en montant : la chaleur est en bas, la cendre en haut.
        ctx.globalAlpha = t * t * 0.85 * ardeur;
        ctx.fillStyle = t > 0.55 ? '#F0A03C' : '#C2571F';
        ctx.beginPath();
        ctx.arc(p.x[i], p.y[i], p.taille[i] * (0.5 + t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;

      if (!actifRef.current && ardeur === 0) {
        p.vie.fill(0);
        stopRef.current?.();
        stopRef.current = null;
      }
    });
  }, [actif, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -top-8 -bottom-6 h-[calc(100%+3.5rem)] w-full"
    />
  );
}
