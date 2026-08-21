'use client';

import { useEffect, useRef } from 'react';
import { fitCanvas, getQuality, onFrame } from '@/lib/raf';
import { useMouvementReduit } from '@/lib/mouvement';
import { abonnerLumieres, intensite } from '@/lib/lumiere';
import { inclinaison } from '@/lib/inclinaison';

/** Une aurore.
 *
 *  Ambre et rose, jamais verte — les aurores rouges existent vraiment aux basses
 *  latitudes, et une aurore verte au-dessus d'un calendrier Forsides serait une
 *  faute de goût doublée d'une faute de marque.
 *
 *  Elle **monte avec la guirlande** : invisible au premier soir, franche le 24. C'est
 *  la récompense la plus discrète du calendrier — personne ne la remarquera le
 *  3 décembre, tout le monde la verra le 20 sans savoir quand elle est arrivée.
 *
 *  Technique : pas de bruit de Perlin, pas de shader. Trois rubans, chacun décrit par
 *  une somme de quatre sinusoïdes déphasées — assez pour que l'œil n'y trouve aucune
 *  répétition, assez peu pour tenir dans un budget de frame. Chaque colonne est un
 *  dégradé vertical dessiné en `lighter` : c'est l'accumulation qui fait la lumière. */

interface Ruban {
  /** Hauteur de base dans le ciel, en fraction de l'écran. */
  ancrage: number;
  amplitude: number;
  /** Longueurs d'onde des quatre harmoniques. */
  ondes: [number, number, number, number];
  vitesse: number;
  teinte: [number, number, number];
  epaisseur: number;
  opacite: number;
}

const RUBANS: Ruban[] = [
  {
    ancrage: 0.12,
    amplitude: 0.055,
    ondes: [0.0042, 0.0091, 0.0173, 0.0031],
    vitesse: 0.055,
    teinte: [255, 178, 96],
    epaisseur: 0.2,
    opacite: 0.5,
  },
  {
    ancrage: 0.18,
    amplitude: 0.042,
    ondes: [0.0035, 0.0128, 0.0067, 0.0019],
    vitesse: -0.038,
    teinte: [236, 118, 96],
    epaisseur: 0.15,
    opacite: 0.38,
  },
  {
    ancrage: 0.09,
    amplitude: 0.03,
    ondes: [0.0061, 0.0044, 0.0112, 0.0026],
    vitesse: 0.082,
    teinte: [255, 214, 150],
    epaisseur: 0.1,
    opacite: 0.3,
  },
];

/** Pas d'échantillonnage horizontal, en pixels. Plus il est grand, moins on dessine ;
 *  au-delà de 14 px les rubans deviennent anguleux. */
const PAS = 9;

export default function Aurore() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduit = useMouvementReduit();

  useEffect(() => {
    if (reduit) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let lumieres = 0;
    const seDesabonner = abonnerLumieres((n) => {
      lumieres = n;
    });

    let temps = 0;

    const stop = onFrame((dt) => {
      const ctx = fitCanvas(canvas);
      if (!ctx) return;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      // Sous six lumières, l'aurore n'existe pas encore. Elle apparaît quand la
      // progression commence à peser, et pas avant.
      // Le seuil de l'aurore est un palier celebre : 12 portes, la moitie du chemin.
      // intensite(12) vaut 0,614 — on part de la pour que la celebration coincide
      // exactement avec son apparition.
      const eveil = Math.max(0, (intensite(lumieres) - 0.614) / 0.386);
      if (eveil <= 0.01) return;

      temps += dt / 1000;
      const pas = PAS / Math.max(0.5, getQuality());
      const derive = inclinaison.x * 14;

      ctx.globalCompositeOperation = 'lighter';

      for (const ruban of RUBANS) {
        const [r, g, b] = ruban.teinte;
        const base = h * ruban.ancrage;
        const amplitude = h * ruban.amplitude;
        const hauteur = h * ruban.epaisseur;
        const phase = temps * ruban.vitesse;

        for (let x = -pas; x < w + pas; x += pas) {
          // Quatre harmoniques : deux lentes qui donnent la silhouette, deux rapides
          // qui donnent le frémissement. Leur somme ne se répète pas à l'échelle de
          // la soirée, ce qui suffit largement.
          const o = ruban.ondes;
          const y =
            base +
            Math.sin(x * o[0] + phase * 6.1) * amplitude +
            Math.sin(x * o[1] - phase * 3.7) * amplitude * 0.45 +
            Math.sin(x * o[2] + phase * 9.3) * amplitude * 0.22 +
            Math.sin(x * o[3] - phase * 1.9) * amplitude * 0.7;

          // Les bords s'éteignent : un ruban qui touche le cadre a l'air découpé.
          const bord = Math.min(1, Math.min(x, w - x) / (w * 0.22));
          const vigueur = Math.max(0, bord) * ruban.opacite * eveil;
          if (vigueur <= 0.01) continue;

          // Chaque colonne pulse à son propre rythme : c'est ce qui donne les
          // stries verticales caractéristiques d'une aurore.
          const strie = 0.78 + 0.22 * Math.sin(x * 0.017 + temps * 1.1 + ruban.ancrage * 30);

          const degrade = ctx.createLinearGradient(0, y, 0, y + hauteur);
          degrade.addColorStop(0, `rgba(${r},${g},${b},0)`);
          degrade.addColorStop(0.28, `rgba(${r},${g},${b},${(vigueur * strie * 0.55).toFixed(3)})`);
          degrade.addColorStop(1, `rgba(${r},${g},${b},0)`);

          ctx.fillStyle = degrade;
          // Les colonnes se recouvrent de moitié : c'est ce recouvrement qui efface
          // la trame et transforme une série de rectangles en voile continu.
          ctx.fillRect(x + derive - pas * 0.5, y, pas * 2, hauteur);
        }
      }

      ctx.globalCompositeOperation = 'source-over';
    });

    return () => {
      stop();
      seDesabonner();
    };
  }, [reduit]);

  if (reduit) return null;

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
