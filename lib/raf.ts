/** Boucle d'animation unique, partagée par tous les canvas de l'application.
 *  Une seule `requestAnimationFrame` pour la neige, les particules et le FPS-mètre :
 *  N boucles concurrentes, c'est N réveils du compositeur par frame (règle perf de CLAUDE.md).
 *
 *  Elle porte aussi le palier de qualité adaptatif : sur un Android d'entrée de gamme,
 *  la densité de flocons baisse toute seule plutôt que de faire tomber le framerate. */

import { lisserInclinaison } from '@/lib/inclinaison';
import { avancerOndes, souffler } from '@/lib/vent';
import { lireDefilement } from '@/lib/defilement';

export type FrameHandler = (dtMs: number, nowMs: number) => void;

const handlers = new Set<FrameHandler>();

let rafId = 0;
let last = 0;

/** 1 = pleine densité, 0.6 puis 0.35 = paliers dégradés. */
let quality = 1;
const QUALITY_STEPS = [1, 0.6, 0.35];
let qualityIndex = 0;
let slowFrames = 0;

/** Moyenne glissante du framerate, affichée par le panneau de dev. */
let fps = 60;

function loop(now: number): void {
  const dt = Math.min(now - last, 50); // un onglet en arrière-plan ne doit pas téléporter les particules
  last = now;

  if (dt > 0) fps += (1000 / dt - fps) * 0.05;

  // Trente frames au-dessus de 20 ms d'affilée : on descend d'un palier.
  if (dt > 20) {
    slowFrames += 1;
    if (slowFrames >= 30 && qualityIndex < QUALITY_STEPS.length - 1) {
      qualityIndex += 1;
      quality = QUALITY_STEPS[qualityIndex];
      slowFrames = 0;
    }
  } else if (slowFrames > 0) {
    slowFrames -= 1;
  }

  // Une seule interpolation de l'inclinaison par frame, avant que les couches ne
  // la lisent : sinon chaque canvas lisserait de son côté et les plans dériveraient.
  lisserInclinaison();

  // Un seul vent pour toute la scène, un seul jeu d'ondes : les systèmes lisent
  // le même état, donc ils réagissent ensemble. C'est là que la scène devient
  // un lieu plutôt qu'une pile de calques.
  souffler(dt);
  avancerOndes(dt);
  // Le defilement : lu une fois par frame, jamais par un ecouteur scroll par
  // composant. Le navigateur emet bien plus d'evenements scroll qu'il n'affiche de
  // frames, et vingt-deux motifs abonnes couteraient vingt-deux rappels chacun.
  lireDefilement();

  for (const handler of handlers) handler(dt, now);

  rafId = requestAnimationFrame(loop);
}

export function onFrame(handler: FrameHandler): () => void {
  handlers.add(handler);
  if (!rafId) {
    last = performance.now();
    rafId = requestAnimationFrame(loop);
  }
  return () => {
    handlers.delete(handler);
    if (handlers.size === 0 && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
}

export function getQuality(): number {
  return quality;
}

export function getFps(): number {
  return fps;
}

/** Redimensionne un canvas à la taille CSS de son parent, DPR plafonné à 2.
 *  Retourne le contexte prêt à dessiner en coordonnées CSS. */
export function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { clientWidth: w, clientHeight: h } = canvas;
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
