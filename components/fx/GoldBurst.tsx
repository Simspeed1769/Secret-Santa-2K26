'use client';

import { useEffect, useRef } from 'react';
import { fitCanvas, getQuality, onFrame } from '@/lib/raf';
import { propagerOnde } from '@/lib/vent';
import { useMouvementReduit } from '@/lib/mouvement';

/** Éclat de particules dorées, monté une seule fois à la racine.
 *
 *  Le pool est pré-alloué : émettre une gerbe ne crée aucun objet, ne déclenche
 *  aucun ramasse-miettes, et n'ajoute pas un seul nœud au DOM. On appelle `burst(x, y)`
 *  avec des coordonnées écran depuis n'importe où — typiquement au moment où une
 *  porte franchit les 90° de son flip. */

const POOL = 260;
const GRAVITY = 900; // px/s²

const px = new Float32Array(POOL);
const py = new Float32Array(POOL);
const vx = new Float32Array(POOL);
const vy = new Float32Array(POOL);
const life = new Float32Array(POOL); // secondes restantes
const span = new Float32Array(POOL); // durée de vie totale
const size = new Float32Array(POOL);
const spin = new Float32Array(POOL);
/** Pesanteur propre à chaque grain : une gerbe qui retombe d'un bloc trahit la simulation. */
const pese = new Float32Array(POOL);

let head = 0;
let enabled = true;

/** Émet une gerbe dorée aux coordonnées écran données. */
export function burst(x: number, y: number, count = 40): void {
  if (!enabled) return;

  // La porte ne se contente pas d'émettre des paillettes : elle déplace l'air.
  // Les flocons alentour sont repoussés, et c'est ce lien entre deux systèmes
  // indépendants qui fait croire à un espace physique.
  propagerOnde(x, y, count / 44);
  const n = Math.round(count * getQuality());
  for (let i = 0; i < n; i += 1) {
    const index = head;
    head = (head + 1) % POOL;

    const angle = Math.random() * Math.PI * 2;
    // Vitesse biaisée vers le haut : une gerbe qui retombe se lit mieux qu'une explosion plate.
    const speed = 120 + Math.random() * 340;
    px[index] = x;
    py[index] = y;
    vx[index] = Math.cos(angle) * speed;
    vy[index] = Math.sin(angle) * speed - 180;
    span[index] = 0.7 + Math.random() * 0.7;
    life[index] = span[index];
    size[index] = 1.6 + Math.random() * 3.2;
    spin[index] = Math.random() * Math.PI;
    pese[index] = 0.45 + Math.random() * 0.8;
  }
}

export default function GoldBurst() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useMouvementReduit();

  useEffect(() => {
    enabled = !reduced;
    if (reduced) {
      life.fill(0);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const stop = onFrame((dt) => {
      const ctx = fitCanvas(canvas);
      if (!ctx) return;

      const seconds = dt / 1000;
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < POOL; i += 1) {
        if (life[i] <= 0) continue;

        life[i] -= seconds;
        if (life[i] <= 0) continue;

        // Champ de dérive : deux sinusoïdes déphasées, l'équivalent bon marché d'un
        // champ de flux. Les grains s'enroulent en retombant, comme des braises au-dessus
        // d'un foyer, au lieu de décrire des paraboles parallèles.
        vx[i] += Math.sin(py[i] * 0.018 + spin[i]) * 30 * seconds;
        vy[i] += GRAVITY * pese[i] * seconds - Math.cos(px[i] * 0.02 + spin[i]) * 16 * seconds;
        vx[i] *= 0.985;
        px[i] += vx[i] * seconds;
        py[i] += vy[i] * seconds;
        spin[i] += seconds * 6;

        const t = life[i] / span[i];
        // Scintillement : la particule clignote légèrement en retombant.
        const shimmer = 0.65 + 0.35 * Math.sin(spin[i]);
        const radius = size[i] * (0.4 + t * 0.6);

        ctx.globalAlpha = t * t * shimmer;
        ctx.fillStyle = t > 0.6 ? '#F0DCA8' : '#D4AF6A';
        ctx.beginPath();
        ctx.arc(px[i], py[i], radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    });

    return () => {
      stop();
      enabled = false;
    };
  }, [reduced]);

  if (reduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
