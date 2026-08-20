'use client';

import { useEffect, useRef } from 'react';
import { fitCanvas, onFrame } from '@/lib/raf';
import { useMouvementReduit } from '@/lib/mouvement';

/** Les étoiles filantes.
 *
 *  Rares — une toutes les quarante à cent secondes — et brèves. Une étoile filante
 *  qu'on attend n'en est plus une : tout l'effet tient à ce qu'on l'ait **presque**
 *  manquée. C'est pour cette raison qu'elles ne sont jamais annoncées, jamais
 *  sonorisées, et qu'il n'y en a jamais deux à la fois.
 *
 *  La traînée est dessinée en segments dégressifs plutôt qu'avec un flou : le flou
 *  coûte un filtre par frame, les segments ne coûtent rien. */

const SEGMENTS = 14;

interface Filante {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vie: number;
  duree: number;
  longueur: number;
}

export default function Filantes() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduit = useMouvementReduit();

  useEffect(() => {
    if (reduit) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const filante: Filante = { x: 0, y: 0, vx: 0, vy: 0, vie: 0, duree: 1, longueur: 0 };
    let attente = 12_000 + Math.random() * 20_000;
    let detacher: (() => void) | null = null;

    const dessiner = (dt: number) => {
      const ctx = fitCanvas(canvas);
      if (!ctx) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const s = dt / 1000;
      filante.vie -= s;

      if (filante.vie <= 0) {
        if (detacher) {
          detacher();
          detacher = null;
        }
        return;
      }

      filante.x += filante.vx * s;
      filante.y += filante.vy * s;

      const u = filante.vie / filante.duree;
      // Elle s'allume vite et s'éteint lentement : l'inverse serait un projectile.
      const eclat = Math.min(1, (1 - u) * 6) * u * u;

      const nx = filante.vx / Math.hypot(filante.vx, filante.vy);
      const ny = filante.vy / Math.hypot(filante.vx, filante.vy);

      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < SEGMENTS; i += 1) {
        const t = i / SEGMENTS;
        const recul = t * filante.longueur;
        const rayon = (1 - t) * 1.9 + 0.2;
        ctx.globalAlpha = eclat * (1 - t) * 0.8;
        ctx.fillStyle = t < 0.25 ? '#FFF6E6' : '#F0DCA8';
        ctx.beginPath();
        ctx.arc(filante.x - nx * recul, filante.y - ny * recul, rayon, 0, Math.PI * 2);
        ctx.fill();
      }

      // La tête, un cran plus vive que sa traînée.
      ctx.globalAlpha = eclat;
      ctx.fillStyle = '#FFFDF6';
      ctx.beginPath();
      ctx.arc(filante.x, filante.y, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };

    const lancer = () => {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;

      // Toujours dans le tiers supérieur, toujours en diagonale descendante :
      // une filante horizontale ressemble à un avion.
      const versLaDroite = Math.random() < 0.5;
      const vitesse = 620 + Math.random() * 380;
      const pente = 0.35 + Math.random() * 0.35;

      filante.x = versLaDroite ? -60 : w + 60;
      filante.y = h * (0.04 + Math.random() * 0.2);
      filante.vx = (versLaDroite ? 1 : -1) * vitesse;
      filante.vy = vitesse * pente;
      filante.duree = 0.75 + Math.random() * 0.5;
      filante.vie = filante.duree;
      filante.longueur = 6 + Math.random() * 5;

      if (!detacher) detacher = onFrame(dessiner);
    };

    const minuterie = window.setInterval(() => {
      attente -= 1000;
      if (attente > 0 || document.hidden) return;
      attente = 40_000 + Math.random() * 60_000;
      lancer();
    }, 1000);

    return () => {
      window.clearInterval(minuterie);
      detacher?.();
    };
  }, [reduit]);

  if (reduit) return null;

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
