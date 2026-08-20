'use client';

import { useEffect, useRef } from 'react';
import { fitCanvas, getQuality, onFrame } from '@/lib/raf';
import { useMouvementReduit } from '@/lib/mouvement';
import { abonnerPassage, demarrerCadence, lireAncre } from '@/lib/sleigh';
import { attelage } from '@/components/fx/silhouette';

/** Le traîneau qui traverse le ciel.
 *
 *  Une silhouette découpée, dessinée trait par trait — pas une image, pas un
 *  personnage, pas un visage. Elle passe derrière les flocons, devant la lune, et
 *  ralentit en survolant la porte du jour courant.
 *
 *  Le canvas ne s'abonne à la boucle d'animation que **pendant** un passage : entre
 *  deux traversées, il ne coûte rien du tout. */

const DUREE = 8500; // ms pour une traversée à vitesse nominale
const POOL = 180;

/* -------------------------------------------------------------- composant --- */

export default function Sleigh() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useMouvementReduit();

  useEffect(() => {
    if (reduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Pool de la traînée d'étoiles — aucune allocation pendant le vol.
    const px = new Float32Array(POOL);
    const py = new Float32Array(POOL);
    const pvx = new Float32Array(POOL);
    const pvy = new Float32Array(POOL);
    const pvie = new Float32Array(POOL);
    const pdur = new Float32Array(POOL);
    const ptaille = new Float32Array(POOL);
    let tete = 0;

    let actif = false;
    let t = 0;
    let phase = 0;
    let facteur = 1;
    let depuisAncre = 0;
    let ancreX: number | null = null;
    let detacher: (() => void) | null = null;

    const point = (u: number, w: number, h: number) => {
      // Cubique dont l'apex croise la lune (0.87 ; 0.05) autour de u ≈ 0.68.
      const p = [
        { x: -0.18 * w, y: 0.44 * h },
        { x: 0.22 * w, y: -0.02 * h },
        { x: 1.05 * w, y: -0.06 * h },
        { x: 1.18 * w, y: 0.3 * h },
      ];
      const m = 1 - u;
      const a = m * m * m;
      const b = 3 * m * m * u;
      const c = 3 * m * u * u;
      const d = u * u * u;
      return {
        x: a * p[0].x + b * p[1].x + c * p[2].x + d * p[3].x,
        y: a * p[0].y + b * p[1].y + c * p[2].y + d * p[3].y,
      };
    };

    const frame = (dt: number) => {
      const ctx = fitCanvas(canvas);
      if (!ctx) return;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const s = dt / 1000;
      ctx.clearRect(0, 0, w, h);

      if (actif) {
        // Ralentissement au-dessus de la porte du jour courant.
        depuisAncre += dt;
        if (depuisAncre > 100) {
          depuisAncre = 0;
          const rect = lireAncre();
          ancreX = rect && rect.bottom > 0 && rect.top < h ? rect.left + rect.width / 2 : null;
        }

        const pos = point(t, w, h);
        // Un ralentissement perceptible, pas un arrêt : le traîneau salue la porte
        // du jour, il ne s'y installe pas.
        const cible = ancreX !== null && Math.abs(pos.x - ancreX) < 90 ? 0.55 : 1;
        facteur += (cible - facteur) * 0.06;

        t += (dt / DUREE) * facteur;
        phase += s * 9 * facteur;

        if (t >= 1) {
          actif = false;
          facteur = 1;
        } else {
          const suivant = point(Math.min(t + 0.01, 1), w, h);
          const angle = Math.atan2(suivant.y - pos.y, suivant.x - pos.x) * 0.55;
          const echelle = (0.58 + 0.42 * Math.sin(Math.PI * t)) * (w < 480 ? 0.78 : 1);
          const opacite = Math.min(1, t / 0.06, (1 - t) / 0.08);

          // Traînée : quelques grains lâchés derrière le traîneau.
          const combien = Math.round(2 * getQuality());
          for (let i = 0; i < combien; i += 1) {
            const k = tete;
            tete = (tete + 1) % POOL;
            px[k] = pos.x - Math.cos(angle) * 34 * echelle + (Math.random() - 0.5) * 10;
            py[k] = pos.y - Math.sin(angle) * 34 * echelle + (Math.random() - 0.5) * 10;
            pvx[k] = -14 - Math.random() * 22;
            pvy[k] = (Math.random() - 0.35) * 16;
            pdur[k] = 0.9 + Math.random() * 1.1;
            pvie[k] = pdur[k];
            ptaille[k] = 0.7 + Math.random() * 1.7;
          }

          ctx.save();
          ctx.globalAlpha = opacite;
          ctx.translate(pos.x, pos.y);
          ctx.rotate(angle);
          ctx.scale(echelle, echelle);
          ctx.translate(-24, 0);

          // Une découpe, franche : même encre pour les aplats et les traits.
          ctx.fillStyle = 'rgba(6,8,16,0.95)';
          ctx.strokeStyle = 'rgba(6,8,16,0.95)';
          attelage(ctx, phase);
          ctx.restore();
        }
      }

      // Les grains survivent au passage : on les laisse s'éteindre.
      let vivants = 0;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < POOL; i += 1) {
        if (pvie[i] <= 0) continue;
        pvie[i] -= s;
        if (pvie[i] <= 0) continue;
        vivants += 1;

        px[i] += pvx[i] * s;
        py[i] += pvy[i] * s;
        pvx[i] *= 0.985;

        const u = pvie[i] / pdur[i];
        ctx.globalAlpha = u * u * 0.85;
        ctx.fillStyle = u > 0.55 ? '#F0DCA8' : '#D4AF6A';
        ctx.beginPath();
        ctx.arc(px[i], py[i], ptaille[i] * u, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // Plus rien à dessiner : on rend la main à la boucle.
      if (!actif && vivants === 0 && detacher) {
        detacher();
        detacher = null;
        ctx.clearRect(0, 0, w, h);
      }
    };

    const demarrer = () => {
      if (actif) return;
      actif = true;
      t = 0;
      facteur = 1;
      depuisAncre = 1000;
      if (!detacher) detacher = onFrame(frame);
    };

    const desabonner = abonnerPassage(demarrer);
    const arreterCadence = demarrerCadence();

    return () => {
      desabonner();
      arreterCadence();
      detacher?.();
    };
  }, [reduced]);

  if (reduced) return null;

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
