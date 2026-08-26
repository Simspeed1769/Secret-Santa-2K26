'use client';

import { useEffect, useRef } from 'react';
import { fitCanvas, getQuality, onFrame } from '@/lib/raf';
import { useMouvementReduit } from '@/lib/mouvement';
import { inclinaison } from '@/lib/inclinaison';
import { abonnerFinale, type PhaseFinale } from '@/lib/finale';
import { impulsion, vent } from '@/lib/vent';
import { lueur } from '@/lib/lueur';

/** Neige en trois plans de profondeur, sur un seul canvas.
 *
 *  Les flocons **s'éclairent par en dessous** : plus ils descendent vers le foyer,
 *  plus ils tirent vers l'ambre. C'est ce qui relie la neige à la source de chaleur
 *  au lieu de la laisser flotter dans un bleu abstrait.
 *
 *  Choix techniques qui tiennent le budget 60 fps :
 *  — un canvas unique, pas un par écran ;
 *  — les sprites sont pré-rendus une fois par plan **et par teinte** : le dégradé d'un
 *    flocon n'est jamais recalculé, et la mise en couleur ne coûte pas un dessin de plus ;
 *  — la densité suit le palier de qualité global (lib/raf.ts) ;
 *  — aucune allocation dans la boucle.
 *
 *  Sous `prefers-reduced-motion`, le composant ne monte rien du tout. */

interface Plane {
  radius: number;
  /** Vitesse de chute, px/s. */
  speed: number;
  alpha: number;
  /** Amplitude du déplacement parallaxe, en pixels. */
  parallax: number;
  share: number;
}

const PLANES: Plane[] = [
  { radius: 1.1, speed: 14, alpha: 0.42, parallax: 6, share: 0.5 },
  { radius: 1.9, speed: 30, alpha: 0.62, parallax: 16, share: 0.34 },
  { radius: 3, speed: 52, alpha: 0.86, parallax: 34, share: 0.16 },
];

/** Du plus froid (haut du ciel) au plus chaud (au ras du foyer). */
const TEINTES: Array<[string, string, string]> = [
  ['rgba(255,255,255,0.96)', 'rgba(226,238,255,0.5)', 'rgba(200,220,255,0)'],
  ['rgba(255,251,242,0.96)', 'rgba(250,232,204,0.5)', 'rgba(240,200,150,0)'],
  ['rgba(255,240,214,0.96)', 'rgba(248,206,146,0.52)', 'rgba(240,170,90,0)'],
  ['rgba(255,226,178,0.96)', 'rgba(246,182,104,0.55)', 'rgba(235,150,60,0)'],
];

/** Seuils de hauteur, en fraction de l'écran, où la neige se réchauffe. */
const PALIERS_CHALEUR = [0.55, 0.72, 0.86];

interface Flake {
  x: number;
  y: number;
  plane: number;
  /** Phase de l'oscillation latérale : c'est ce qui empêche la neige de tomber « en pluie ». */
  phase: number;
  drift: number;
  scale: number;
  /** Vitesse acquise — vent, rafales, ondes de choc. Elle s'amortit toute seule. */
  vx: number;
  vy: number;
}

function makeSprite(radius: number, teinte: [string, string, string]): HTMLCanvasElement {
  const size = Math.ceil(radius * 4);
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
    gradient.addColorStop(0, teinte[0]);
    gradient.addColorStop(0.38, teinte[1]);
    gradient.addColorStop(1, teinte[2]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  return sprite;
}

export default function Snowfield({
  /** Multiplicateur de densité. */
  intensity = 1,
  /** Le pointeur décale les plans les uns par rapport aux autres. */
  parallax = true,
  className = '',
}: {
  intensity?: number;
  parallax?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useMouvementReduit();

  useEffect(() => {
    if (reduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // [plan][teinte] — douze petits sprites, calculés une seule fois.
    const sprites = PLANES.map((plane) => TEINTES.map((teinte) => makeSprite(plane.radius, teinte)));

    let flakes: Flake[] = [];
    let width = 0;
    let height = 0;

    let targetX = 0;
    let targetY = 0;
    let offsetX = 0;
    let offsetY = 0;

    const build = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      // Plafond relevé de 230 à 360 flocons : sur le fond bordeaux, la neige
      // d'origine se voyait à peine — un ciel de décembre doit être chargé. Le
      // palier adaptatif (`getQuality`) reste le garde-fou si la frame décroche.
      const base = Math.min(360, Math.round((width * height) / 4400));
      const count = Math.max(24, Math.round(base * intensity * getQuality()));

      flakes = new Array(count);
      for (let i = 0; i < count; i += 1) {
        const r = Math.random();
        const plane = r < PLANES[0].share ? 0 : r < PLANES[0].share + PLANES[1].share ? 1 : 2;
        flakes[i] = {
          x: Math.random() * width,
          y: Math.random() * height,
          plane,
          phase: Math.random() * Math.PI * 2,
          drift: 0.4 + Math.random() * 0.9,
          scale: 0.7 + Math.random() * 0.6,
          vx: 0,
          vy: 0,
        };
      }
    };

    build();

    const onResize = () => build();
    window.addEventListener('resize', onResize, { passive: true });

    const onPointer = (event: PointerEvent) => {
      targetX = (event.clientX / window.innerWidth - 0.5) * 2;
      targetY = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    if (parallax) window.addEventListener('pointermove', onPointer, { passive: true });

    // Pendant le message du finale, la neige remonte au ralenti : le sens de la
    // gravité s'inverse et le temps se dilate. C'est le seul moment du calendrier
    // où la scène cesse d'obéir à la physique.
    let phase: PhaseFinale = 'repos';
    const seDesabonner = abonnerFinale((p) => {
      phase = p;
    });

    const poussee = { x: 0, y: 0 };

    let sinceRebuild = 0;
    let lastQuality = getQuality();

    const stop = onFrame((dt) => {
      const ctx = fitCanvas(canvas);
      if (!ctx) return;

      sinceRebuild += dt;
      if (sinceRebuild > 1000) {
        sinceRebuild = 0;
        if (getQuality() !== lastQuality) {
          lastQuality = getQuality();
          build();
        }
      }

      // Pointeur sur ordinateur, inclinaison sur téléphone : les deux nourrissent
      // le même décalage, jamais en même temps en pratique.
      offsetX += (targetX + inclinaison.x - offsetX) * 0.05;
      offsetY += (targetY + inclinaison.y * 0.6 - offsetY) * 0.05;

      ctx.clearRect(0, 0, width, height);

      const remonte = phase === 'message';
      const seconds = (dt / 1000) * (remonte ? 0.32 : 1);
      const sens = remonte ? -1 : 1;

      for (let i = 0; i < flakes.length; i += 1) {
        const flake = flakes[i];
        const plane = PLANES[flake.plane];

        // Chute propre, oscillation propre.
        flake.y += plane.speed * seconds * flake.scale * sens;
        flake.phase += seconds * flake.drift;
        flake.x += Math.sin(flake.phase) * 8 * seconds;

        // Le vent : les plans lointains y résistent moins que les proches, ce qui
        // creuse la profondeur sans qu'on ait rien à dessiner de plus.
        flake.x += vent.force * (26 + plane.parallax * 1.6) * seconds;

        // Les ondes de choc. On ne les calcule que pour les plans visibles de près :
        // pousser un flocon d'un pixel dans le fond ne se voit pas et coûte autant.
        if (flake.plane > 0) {
          impulsion(flake.x, flake.y, poussee);
          flake.vx += poussee.x * seconds;
          flake.vy += poussee.y * seconds;
        }

        flake.x += flake.vx * seconds;
        flake.y += flake.vy * seconds;
        // Amortissement : l'air est visqueux, la poussée retombe en une seconde.
        flake.vx *= 0.94;
        flake.vy *= 0.94;

        if (flake.y - plane.radius * 2 > height) {
          flake.y = -plane.radius * 2;
          flake.x = Math.random() * width;
        } else if (flake.y + plane.radius * 2 < 0) {
          flake.y = height + plane.radius * 2;
          flake.x = Math.random() * width;
        }
        if (flake.x < -20) flake.x = width + 20;
        else if (flake.x > width + 20) flake.x = -20;

        // La chaleur du foyer se lit sur la hauteur du flocon.
        const ratio = flake.y / height;
        let teinte =
          ratio < PALIERS_CHALEUR[0] ? 0 : ratio < PALIERS_CHALEUR[1] ? 1 : ratio < PALIERS_CHALEUR[2] ? 2 : 3;
        let alpha = plane.alpha;

        /* Une source allumée réchauffe les flocons qui passent devant elle — et
           c'est ce débordement qui la fait exister comme lampe plutôt que comme
           dessin. Voir lib/lueur.ts.

           Le test sur `force` garde la boucle gratuite quand rien n'éclaire, ce
           qui est le cas la quasi-totalité du temps ; et l'on compare des carrés
           de distance pour ne pas payer une racine par flocon et par image. */
        if (lueur.force > 0) {
          const dx = flake.x - lueur.x;
          const dy = flake.y - lueur.y;
          const d2 = dx * dx + dy * dy;
          const r2 = lueur.rayon * lueur.rayon;
          if (d2 < r2) {
            const proche = (1 - d2 / r2) * lueur.force;
            teinte = Math.min(3, teinte + (proche > 0.55 ? 2 : proche > 0.2 ? 1 : 0));
            alpha = Math.min(1, alpha * (1 + proche * 1.1));
          }
        }

        const sprite = sprites[flake.plane][teinte];
        const size = sprite.width * flake.scale;
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          sprite,
          flake.x + offsetX * plane.parallax - size / 2,
          flake.y + offsetY * plane.parallax * 0.35 - size / 2,
          size,
          size,
        );
      }
      ctx.globalAlpha = 1;
    });

    return () => {
      stop();
      seDesabonner();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
    };
  }, [intensity, parallax, reduced]);

  if (reduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
