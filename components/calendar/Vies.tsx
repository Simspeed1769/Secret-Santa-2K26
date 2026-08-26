'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { impulsion, ondeActive, vent } from '@/lib/vent';
import { vacillement } from '@/lib/flamme';
import { abonnerLumieres } from '@/lib/lumiere';
import { abonnerPassage } from '@/lib/sleigh';
import { inscrire } from '@/lib/tourderole';
import { EASE } from '@/lib/motion';
import { DECOR } from '@/lib/decor-mesures';
import { useAudio } from '@/lib/audio/AudioProvider';

/** Ce que font les motifs du sentier, un par un.
 *
 *  ---
 *
 *  **La règle qui gouverne tout ce fichier : tout ne bouge pas.**
 *
 *  Les rochers, les congères, la barrière, le portillon, les poteaux et les
 *  panneaux sont strictement immobiles, et il n'existe pas une ligne de code pour
 *  les animer. C'est leur immobilité qui donne son prix au reste : un sapin qui se
 *  balance ne se remarque que parce que le rocher à côté de lui ne bouge pas d'un
 *  pixel. Si tout bouge, on ne regarde plus un monde, on regarde un écran de
 *  veille.
 *
 *  Les cadeaux et la canne sont dans le même camp — ils n'ont **aucun** mouvement
 *  propre — à une exception près, et elle est le sujet de `Cadeau` plus bas : ils
 *  encaissent l'onde de choc d'une porte qui s'ouvre à côté d'eux.
 *
 *  **Une seule source de mouvement.** Tout ce qui oscille lit `vent.force`
 *  (`lib/vent.ts`) — la même valeur que la neige, la guirlande et le logo — avec
 *  une phase propre. C'est ce qui fait qu'une rafale traverse la scène entière au
 *  lieu de secouer chaque objet dans son coin.
 *
 *  **Une seule boucle.** Tout passe par `onFrame`, la boucle unique du projet. Un
 *  motif animé coûte trois sinus par image ; les gestes rares, eux, ne coûtent
 *  rien du tout entre deux occurrences (`lib/tourderole.ts`).
 *
 *  **Mouvement réduit : tout s'arrête, rien ne disparaît.** Aucun objet n'est
 *  démonté, aucune lumière éteinte. Le décor devient une image — ce qu'il était
 *  déjà pour l'essentiel. */

export interface VieProps {
  /** Nom du fichier, sans extension ni dossier. */
  nom: string;
  taille: number;
  /** Décalage de phase, en radians. */
  phase: number;
  miroir: boolean;
  reduit: boolean;
  /** Rang de la lanterne, pour l'allumage par palier. */
  rangLanterne?: number;
  /** Facteur de vent de la zone traversée. Un sur le plan de référence, deux sur
   *  les hauteurs, où plus rien ne protège. */
  facteurVent?: number;
  /** Compteur de gestes : il s'incrémente à chaque fois qu'on touche l'objet.
   *
   *  **Aucun motif ne réagissait, et c'est ce qui donnait l'impression d'un fond
   *  mort.** Chaque objet du sentier est maintenant tapable — sans jamais rien
   *  ouvrir, sans rien compter, sans rien rapporter : juste une réponse physique
   *  de trois à six dixièmes de seconde. Un décor auquel on peut toucher cesse
   *  d'être une image.
   *
   *  Le geste **rejoue l'animation que l'objet possède déjà** plutôt que d'en
   *  inventer une : le sapin se déleste comme il le fait tout seul, le lapin
   *  tressaille de la même oreille. C'est ce qui fait qu'on ne distingue pas un
   *  geste provoqué d'un geste spontané, et donc que le décor paraît vivant même
   *  quand on ne le touche pas.
   *
   *  Le rocher, lui, ne reçoit rien. Un rocher ne réagit pas, et c'est ce qui
   *  rend les autres réactions crédibles. */
  geste?: number;
}

/* ------------------------------------------------------------------ commun --- */

/** L'image nue, cadrée dans sa boîte. Le miroir est posé ici, jamais sur un
 *  parent : c'est un fait sur le dessin, pas sur son mouvement. */
function Dessin({ nom, taille, miroir }: { nom: string; taille: number; miroir: boolean }) {
  // Les dimensions intrinsèques, pas un carré. La mise en page vient du CSS —
  // la boîte du motif est déjà calculée au rapport du dessin — mais un carré
  // annoncé à `next/image` lui fait réserver la mauvaise place avant l'arrivée
  // du fichier, et le décor sursaute au chargement.
  const [w, h] = DECOR[nom] ?? [taille, taille];
  return (
    <Image
      src={`/images/decor/${nom}.webp`}
      alt=""
      width={w}
      height={h}
      unoptimized
      className="h-full w-full object-contain"
      style={{ transform: miroir ? 'scaleX(-1)' : undefined }}
    />
  );
}

/** Un objet qui ne bouge pas. Il existe pour que le rendu n'ait pas à choisir. */
export function Fixe(props: VieProps) {
  return <Dessin nom={props.nom} taille={props.taille} miroir={props.miroir} />;
}

/** Un cadeau, une canne : **immobiles**, mais pas insensibles.
 *
 *  Ils ne bougent pas d'eux-mêmes — pas de vent, pas de respiration, rien. Mais
 *  quand une porte s'ouvre à côté d'eux, l'onde de choc qui pousse déjà la neige
 *  les atteint aussi, et ils rebondissent une fois.
 *
 *  C'est le même principe que les cloches qui sonnent au passage du traîneau : un
 *  objet qui réagit à un événement qu'il n'a pas provoqué donne l'impression
 *  d'appartenir au même monde que celui qui l'a provoqué. Et cela ne coûte aucun
 *  système nouveau — l'onde existe, la neige l'écoute déjà.
 *
 *  Le reste du temps, ce composant ne mesure rien : `ondeActive()` coupe court
 *  avant la moindre lecture de rectangle. */
const CHOC = { seuil: 26, repos: 900 } as const;

export function Cadeau({ nom, taille, miroir, reduit, geste }: VieProps) {
  const corps = useAnimationControls();
  const boite = useRef<HTMLDivElement>(null);
  const prochain = useRef(0);
  const poussee = useRef({ x: 0, y: 0 });

  const rebondir = useCallback(
    (ampleur: number, sens: number) =>
      void corps.start({
        y: [0, -5 - ampleur * 7, 0, -2 * ampleur, 0],
        scaleY: [1, 1 - 0.06 * ampleur, 1 + 0.05 * ampleur, 0.99, 1],
        rotate: [0, sens * 3 * ampleur, 0, 0, 0],
        transition: { duration: 0.52, times: [0, 0.22, 0.5, 0.76, 1], ease: EASE.standard },
      }),
    [corps],
  );

  useEffect(() => {
    if (reduit) return;
    return onFrame((_dt, maintenant) => {
      if (!ondeActive() || maintenant < prochain.current) return;
      const rect = boite.current?.getBoundingClientRect();
      if (!rect) return;
      impulsion(rect.x + rect.width / 2, rect.y + rect.height / 2, poussee.current);
      const force = Math.hypot(poussee.current.x, poussee.current.y);
      if (force < CHOC.seuil) return;

      prochain.current = maintenant + CHOC.repos;
      // Un rebond court, et vers le haut : un cadeau posé dans la neige ne
      // glisse pas, il sursaute.
      const ampleur = Math.min(1, force / 160);
      rebondir(ampleur, poussee.current.x > 0 ? 1 : -1);
    });
  }, [rebondir, reduit]);

  // Il n'avait **aucune** réaction au doigt : il était tapable et ne répondait
  // pas, ce qui est pire que de ne pas l'être. Le rebond est celui de l'onde de
  // choc, en plus ample — on l'a poussé de plus près.
  useEffect(() => {
    if (!geste || reduit) return;
    rebondir(2.4, geste % 2 === 0 ? 1 : -1);
  }, [geste, rebondir, reduit]);

  return (
    <motion.div
      ref={boite}
      className="h-full w-full"
      style={{ transformOrigin: '50% 100%' }}
      animate={corps}
    >
      <Dessin nom={nom} taille={taille} miroir={miroir} />
    </motion.div>
  );
}

/* ================================================ PLANCHE 1 — le relief ====== */

/** Le balancement d'un sapin.
 *
 *  **Depuis le pied du tronc**, jamais depuis le centre : un arbre qui pivote sur
 *  son milieu glisse au sol, et l'œil le voit tout de suite même s'il ne sait pas
 *  le nommer.
 *
 *  Les grands sont plus lents que les petits — période de six à neuf secondes
 *  selon la taille. C'est la seule chose qui fasse croire à leur masse : un
 *  bosquet où tout oscille à la même cadence est une frise. */
export function Sapin({ taille, phase, reduit, nom, miroir, facteurVent = 1, geste }: VieProps) {
  const angle = useMotionValue(0);
  // La secousse du toucher. Elle vit dans la **même** boucle que le balancement
  // propre et s'y ajoute : deux sources qui écrivent la même rotation se battent.
  const coup = useRef(0);

  useEffect(() => {
    if (reduit) return;
    // De 6 s pour un petit sapin à 9 s pour un grand.
    //
    // Recalibré : `taille` était une largeur d'affichage comprise entre 62 et
    // 106 px, c'est maintenant une **hauteur** issue de l'échelle des couches, de
    // 42 px pour un petit sapin de fond à 152 px pour un grand du sentier. Les
    // anciennes bornes plaçaient tous les sapins au-delà du maximum : ils
    // oscillaient tous à neuf secondes, c'est-à-dire à l'unisson — exactement la
    // frise que ce réglage existe pour éviter.
    const periode = 6 + Math.min(1, Math.max(0, (taille - 76) / 76)) * 3;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      const propre = Math.sin((t * 2 * Math.PI) / periode + phase);
      // Le vent pèse autant que l'oscillation propre : sans lui, l'arbre se
      // balance tout seul dans un air immobile.
      coup.current = Math.max(0, coup.current - dt / 900);
      // Neuf degrés au premier instant, puis une oscillation qui s'amortit : un
      // arbre qu'on pousse revient en oscillant, il ne revient pas tout droit.
      const secousse = Math.sin(coup.current * Math.PI * 2.4) * coup.current * 9;
      const borne = 1.5 * facteurVent + Math.abs(secousse);
      angle.set(
        Math.max(
          -borne,
          Math.min(borne, propre * 0.85 + vent.force * 0.9 * facteurVent + secousse),
        ),
      );
    });
  }, [angle, facteurVent, phase, reduit, taille]);

  useEffect(() => {
    if (!geste) return;
    coup.current = 1;
  }, [geste]);

  return (
    <motion.div
      className="h-full w-full"
      style={{ transformOrigin: '50% 97%', rotate: reduit ? 0 : angle }}
    >
      <Dessin nom={nom} taille={taille} miroir={miroir} />
    </motion.div>
  );
}

/** Les baies du buisson givré scintillent — **variation d'opacité, jamais de
 *  mouvement**. Une baie qui bouge est une baie qui tombe.
 *
 *  Les trois positions sont relevées sur l'image (amas de pixels rouges,
 *  `scripts/.tmp/reperer.mjs`), pas estimées à l'œil. */
const BAIES = [
  { x: 27.5, y: 42.4 },
  { x: 76.6, y: 56.9 },
  { x: 41.0, y: 62.8 },
] as const;

export function Buisson({ nom, taille, phase, miroir, reduit }: VieProps) {
  return (
    <div className="relative h-full w-full">
      <Dessin nom={nom} taille={taille} miroir={miroir} />
      {!reduit &&
        BAIES.map((baie, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="pointer-events-none absolute rounded-full"
            style={{
              left: `${(miroir ? 100 - baie.x : baie.x) - 5}%`,
              top: `${baie.y - 5}%`,
              width: '10%',
              height: '10%',
              background:
                'radial-gradient(circle, rgba(255,236,214,0.9) 0%, rgba(226,52,42,0.35) 45%, transparent 70%)',
              mixBlendMode: 'screen',
            }}
            animate={{ opacity: [0.06, 0.42, 0.06] }}
            transition={{
              duration: 2.6 + i * 0.7,
              delay: phase + i * 0.9,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
    </div>
  );
}

/** Le paquet de neige qui se détache d'une branche.
 *
 *  Une fois toutes les quatre-vingt-dix à cent quatre-vingts secondes, **sur un
 *  seul sapin à la fois** — c'est `lib/tourderole.ts` qui le garantit. C'est le
 *  geste le plus rare du sentier, et donc le seul qu'on raconte après coup. */
export function SapinQuiSeDeleste(props: VieProps) {
  const [tombe, setTombe] = useState(0);

  useEffect(() => {
    if (props.reduit) return;
    return inscrire('neige-de-branche', 90000, 180000, () => setTombe((n) => n + 1));
  }, [props.reduit]);

  // Le toucher provoque exactement le même délestage. Le tour de rôle ne s'y
  // applique pas : il existe pour que le geste spontané reste rare, pas pour
  // faire attendre quelqu'un qui vient de poser le doigt dessus.
  useEffect(() => {
    if (!props.geste) return;
    setTombe((n) => n + 1);
  }, [props.geste]);

  return (
    <div className="relative h-full w-full">
      <Sapin {...props} />
      {tombe > 0 && (
        <motion.span
          key={tombe}
          aria-hidden
          className="pointer-events-none absolute rounded-full bg-neige"
          style={{ left: '58%', top: '34%', width: '13%', height: '9%' }}
          initial={{ opacity: 0, y: 0, x: 0, scale: 1 }}
          animate={{ opacity: [0, 0.9, 0.85, 0], y: [0, 10, 44, 78], x: [0, 3, 7, 9], scale: [1, 0.9, 0.72, 0.5] }}
          transition={{ duration: 1.1, times: [0, 0.12, 0.6, 1], ease: EASE.sortie }}
        />
      )}
    </div>
  );
}

/* ========================================= PLANCHE 2 — les objets de fête ==== */

/** Une boule suspendue : pendule très lent et amorti, **pivot au crochet**.
 *  Trois degrés, pas plus : au-delà, la boule ne pend plus, elle se balance. */
export function Boule({ nom, taille, phase, miroir, reduit, geste }: VieProps) {
  const angle = useMotionValue(0);
  const coup = useRef(0);

  useEffect(() => {
    if (reduit) return;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      coup.current = Math.max(0, coup.current - dt / 1400);
      // Un pendule qu'on pousse oscille en s'amortissant. Trois degrés au repos,
      // vingt au premier retour : c'est la même boule, poussée.
      const pousse = Math.sin(coup.current * Math.PI * 3.2) * coup.current * 20;
      const propre = Math.sin((t * 2 * Math.PI) / 5.4 + phase);
      const borne = 3 + Math.abs(pousse);
      angle.set(Math.max(-borne, Math.min(borne, propre * 1.5 + vent.force * 2.2 + pousse)));
    });
  }, [angle, phase, reduit]);

  useEffect(() => {
    if (!geste) return;
    coup.current = 1;
  }, [geste]);

  return (
    <motion.div
      className="h-full w-full"
      style={{ transformOrigin: '50% 6%', rotate: reduit ? 0 : angle }}
    >
      <Dessin nom={nom} taille={taille} miroir={miroir} />
    </motion.div>
  );
}

/** Les cloches — le seul objet du décor qui **réagit à un autre système**.
 *
 *  Elles oscillent faiblement en permanence. Et quand le traîneau traverse le
 *  ciel, leur amplitude triple et elles sonnent. C'est un détail que personne ne
 *  cherchera : c'est aussi, exactement, ce qui fait croire à un monde plutôt qu'à
 *  une liste d'animations. Un objet qui répond à un événement qu'il n'a pas
 *  provoqué a l'air d'exister indépendamment de nous. */
export function Cloches({ nom, taille, phase, miroir, reduit, geste }: VieProps) {
  const angle = useMotionValue(0);
  const excitation = useRef(0);
  const { play } = useAudio();

  useEffect(() => {
    if (reduit) return;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      // L'excitation retombe en trois secondes environ.
      excitation.current = Math.max(0, excitation.current - dt / 3000);
      const ampleur = 1 + excitation.current * 2;
      const propre = Math.sin((t * 2 * Math.PI) / 3.6 + phase);
      angle.set(Math.max(-7, Math.min(7, (propre * 1.1 + vent.force * 1.4) * ampleur)));
    });
  }, [angle, phase, reduit]);

  useEffect(() => {
    // Le son part **au passage**, pas à l'abonnement : les cloches ne sonnent que
    // pour quelque chose. Une seule fois par passage, quelles que soient les
    // cloches présentes à l'écran — c'est le carillon qui s'en charge.
    return abonnerPassage(() => {
      excitation.current = 1;
      if (!reduit) play('carillon');
    });
  }, [play, reduit]);

  // Au doigt, elles sonnent aussi. C'est le seul objet du décor qui fasse du
  // bruit quand on le touche, et c'est mérité : une cloche qu'on touche sonne.
  useEffect(() => {
    if (!geste) return;
    // Deux, et non un : l'ampleur vaut 1 + excitation × 2, le passage du traîneau
    // les fait donc battre trois fois plus fort et le doigt cinq fois. Une cloche
    // qu'on touche sonne plus fort qu'une cloche qui entend passer quelqu'un.
    excitation.current = 2;
    if (!reduit) play('carillon');
  }, [geste, play, reduit]);

  return (
    <motion.div
      className="h-full w-full"
      style={{ transformOrigin: '50% 4%', rotate: reduit ? 0 : angle }}
    >
      <Dessin nom={nom} taille={taille} miroir={miroir} />
    </motion.div>
  );
}

/** La couronne tourne très lentement sur elle-même. Onze secondes de période :
 *  assez lent pour qu'on ne la voie jamais tourner, assez présent pour qu'on ne
 *  la retrouve jamais tout à fait dans la même position. */
export function Couronne({ nom, taille, phase, miroir, reduit, geste }: VieProps) {
  const angle = useMotionValue(0);
  const coup = useRef(0);

  useEffect(() => {
    if (reduit) return;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      coup.current = Math.max(0, coup.current - dt / 1600);
      // Elle tourne sur elle-même quand on la pousse, et s'arrête doucement —
      // deux degrés de respiration au repos, trente-cinq au doigt.
      const lance = coup.current * coup.current * 35;
      angle.set(Math.sin((t * 2 * Math.PI) / 11 + phase) * 2 + lance);
    });
  }, [angle, phase, reduit]);

  useEffect(() => {
    if (!geste) return;
    coup.current = 1;
  }, [geste]);

  return (
    <motion.div className="h-full w-full" style={{ rotate: reduit ? 0 : angle }}>
      <Dessin nom={nom} taille={taille} miroir={miroir} />
    </motion.div>
  );
}

/* ================================================ PLANCHE 3 — la vie ========= */

/** Le renne respire, et souffle.
 *
 *  Huit millièmes d'échelle verticale sur quatre secondes : c'est en dessous du
 *  seuil de perception consciente, et au-dessus de celui de la sensation. On ne
 *  voit pas l'animal respirer — on le trouve vivant, ce qui n'est pas la même
 *  chose et vaut beaucoup mieux.
 *
 *  La buée, elle, se voit : un nuage bref au museau, toutes les quinze à
 *  vingt-cinq secondes, et jamais sur deux animaux en même temps. */
export function Renne({ nom, taille, phase, miroir, reduit, geste }: VieProps) {
  const echelle = useMotionValue(1);
  const [souffle, setSouffle] = useState(0);
  const tete = useAnimationControls();

  useEffect(() => {
    if (reduit) return;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      echelle.set(1 + Math.sin((t * 2 * Math.PI) / 4 + phase) * 0.008);
    });
  }, [echelle, phase, reduit]);

  useEffect(() => {
    if (reduit) return;
    return inscrire('buee', 15000, 25000, () => setSouffle((n) => n + 1));
  }, [reduit]);

  // Il relève la tête et souffle. La rotation part du sol : un animal qui pivote
  // sur son milieu glisse, exactement comme un sapin.
  useEffect(() => {
    if (!geste) return;
    setSouffle((v) => v + 1);
    if (reduit) return;
    void tete.start({
      rotate: [0, miroir ? 7 : -7, 0],
      transition: { duration: 0.6, times: [0, 0.28, 1], ease: EASE.standard },
    });
  }, [geste, miroir, reduit, tete]);

  // Le museau est à gauche du dessin ; il passe à droite si l'animal est retourné.
  const museau = miroir ? 72 : 28;

  return (
    <motion.div
      className="relative h-full w-full"
      style={{ transformOrigin: '50% 100%', scaleY: reduit ? 1 : echelle }}
      animate={tete}
    >
      <Dessin nom={nom} taille={taille} miroir={miroir} />
      {souffle > 0 && (
        <motion.span
          key={souffle}
          aria-hidden
          className="pointer-events-none absolute rounded-full bg-neige/50"
          style={{ left: `${museau - 5}%`, top: '24%', width: '10%', height: '10%' }}
          initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
          animate={{
            opacity: [0, 0.5, 0],
            scale: [0.4, 1.7, 2.4],
            x: miroir ? [0, 10, 18] : [0, -10, -18],
            y: [0, -4, -10],
          }}
          transition={{ duration: 1.5, ease: EASE.sortie }}
        />
      )}
    </motion.div>
  );
}

/** Le bonhomme de neige : **seule l'écharpe bouge**.
 *
 *  Le corps reste parfaitement fixe. C'est ce contraste, et lui seul, qui rend
 *  l'écharpe crédible : une écharpe qui flotte sur un bonhomme qui se dandine
 *  n'est plus une écharpe au vent, c'est un objet mou de plus.
 *
 *  Techniquement : une **copie de l'image découpée à la zone du pan libre**, posée
 *  sur l'original et pivotant autour du nœud. Les deux coïncident au repos ; à
 *  cinq degrés, le pan peint dépasse d'à peine un pixel derrière le pan mobile —
 *  du rouge sur du rouge, invisible à cette taille. Aucun calque à produire,
 *  aucune couture à cacher.
 *
 *  Les boîtes sont relevées sur les images (amas rouges, `scripts/.tmp/reperer.mjs`). */
const ECHARPES: Record<string, { x: number; y: number; w: number; h: number; px: number; py: number }> = {
  // Le pan retombe à droite du corps.
  bonhomme: { x: 52, y: 40, w: 30, h: 40, px: 60, py: 40 },
  'bonhomme-bonnet': { x: 46, y: 50, w: 26, h: 36, px: 52, py: 51 },
};

export function Bonhomme({ nom, taille, phase, miroir, reduit, geste }: VieProps) {
  const angle = useMotionValue(0);
  const pan = ECHARPES[nom];
  // Le coup de vent du toucher. Il vit dans la **même** boucle que l'oscillation
  // propre et s'y ajoute, plutôt que dans une animation concurrente : deux
  // sources qui écrivent la même rotation se battent, et l'on voit l'écharpe
  // sauter d'une valeur à l'autre.
  const coup = useRef(0);

  useEffect(() => {
    if (reduit || !pan) return;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      coup.current = Math.max(0, coup.current - dt / 620);
      // L'écharpe est légère : elle suit le vent plus qu'elle n'oscille d'elle-même.
      const propre = Math.sin((t * 2 * Math.PI) / 2.8 + phase);
      const envol = Math.sin(coup.current * Math.PI) * 62;
      angle.set(Math.max(-70, Math.min(70, propre * 1.6 + vent.force * 4.2 + envol)));
    });
  }, [angle, pan, phase, reduit]);

  useEffect(() => {
    if (!geste) return;
    coup.current = 1;
  }, [geste]);

  return (
    <div className="relative h-full w-full">
      <Dessin nom={nom} taille={taille} miroir={miroir} />
      {!reduit && pan && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            clipPath: `inset(${pan.y}% ${100 - pan.x - pan.w}% ${100 - pan.y - pan.h}% ${pan.x}%)`,
            transformOrigin: `${pan.px}% ${pan.py}%`,
            rotate: angle,
          }}
        >
          <Dessin nom={nom} taille={taille} miroir={miroir} />
        </motion.div>
      )}
    </div>
  );
}

/** Le rouge-gorge.
 *
 *  C'est le seul rouge vif de la planche : où qu'on le pose, l'œil ira le
 *  chercher. Autant que ce soit utile — il se pose donc **près de la porte du jour
 *  courant**, et il devient un index plutôt qu'un ornement. C'est le placement,
 *  pas l'animation, qui fait le travail ici.
 *
 *  Son geste est bref : un petit saut, une rotation de tête, toutes les huit à
 *  vingt secondes. Rien entre deux — un oiseau qui s'agite en permanence n'est pas
 *  un oiseau, c'est un curseur qui clignote. */
export function Oiseau({ nom, taille, miroir, reduit, geste }: VieProps) {
  const corps = useAnimationControls();

  const sauter = useCallback(
    (ampleur = 1) =>
      void corps.start({
        y: [0, -9 * ampleur, 0, -3 * ampleur, 0],
        rotate: [
          0,
          (miroir ? 8 : -8) * ampleur,
          0,
          (miroir ? -5 : 5) * ampleur,
          0,
        ],
        transition: { duration: 0.9, times: [0, 0.22, 0.44, 0.68, 1], ease: EASE.standard },
      }),
    [corps, miroir],
  );

  useEffect(() => {
    if (reduit) return;
    return inscrire('oiseau', 8000, 20000, () => sauter(1));
  }, [reduit, sauter]);

  useEffect(() => {
    if (!geste || reduit) return;
    sauter(2.6);
  }, [geste, reduit, sauter]);

  return (
    <motion.div className="h-full w-full" style={{ transformOrigin: '50% 100%' }} animate={corps}>
      <Dessin nom={nom} taille={taille} miroir={miroir} />
    </motion.div>
  );
}

/** Le lapin : une oreille qui tressaille, rare et rapide.
 *
 *  Cent vingt millisecondes. C'est plus court qu'un clignement, et c'est le
 *  propos : on n'est jamais tout à fait sûr d'avoir vu. Même procédé que
 *  l'écharpe — une copie découpée aux oreilles, pivotant à leur base. */
const OREILLES: Record<string, { x: number; y: number; w: number; h: number; px: number; py: number }> = {
  lapin: { x: 26, y: 0, w: 48, h: 26, px: 50, py: 26 },
  'lapin-blotti': { x: 18, y: 0, w: 44, h: 34, px: 58, py: 34 },
};

export function Lapin({ nom, taille, miroir, reduit, geste }: VieProps) {
  const oreille = useAnimationControls();
  const decoupe = OREILLES[nom];

  /** Le geste spontané est volontairement imperceptible — on n'est jamais tout à
   *  fait sûr d'avoir vu. Celui qu'on provoque, lui, doit se voir : on a touché,
   *  on attend une réponse, et une réponse qu'on doute d'avoir vue n'en est pas
   *  une. D'où l'ampleur, qui triple, et la durée, qui suit. */
  const tressaillir = useCallback(
    (ampleur = 1) =>
      void oreille.start({
        rotate: [0, -9 * ampleur, 4 * ampleur, 0],
        transition: {
          duration: 0.12 + 0.1 * (ampleur - 1),
          times: [0, 0.35, 0.7, 1],
          ease: 'linear',
        },
      }),
    [oreille],
  );

  useEffect(() => {
    if (reduit || !decoupe) return;
    return inscrire('oreille', 6000, 16000, () => tressaillir(1));
  }, [decoupe, reduit, tressaillir]);

  useEffect(() => {
    if (!geste || reduit || !decoupe) return;
    tressaillir(3);
  }, [decoupe, geste, reduit, tressaillir]);

  return (
    <div className="relative h-full w-full">
      <Dessin nom={nom} taille={taille} miroir={miroir} />
      {!reduit && decoupe && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            clipPath: `inset(${decoupe.y}% ${100 - decoupe.x - decoupe.w}% ${100 - decoupe.y - decoupe.h}% ${decoupe.x}%)`,
            transformOrigin: `${decoupe.px}% ${decoupe.py}%`,
          }}
          animate={oreille}
        >
          <Dessin nom={nom} taille={taille} miroir={miroir} />
        </motion.div>
      )}
    </div>
  );
}

/* ======================================== PLANCHE 4 — le mobilier du chemin === */

/** Où se trouve la flamme dans chaque lanterne, en pourcentage du dessin.
 *  Relevé sur l'image, pas estimé (`scripts/.tmp/reperer.mjs`, amas sombres). */
const FLAMMES: Record<string, { x: number; y: number; r: number }> = {
  lanterne: { x: 48, y: 63, r: 30 },
  'lanterne-potence': { x: 74, y: 63, r: 26 },
};

/** Une lanterne du sentier.
 *
 *  **Elle s'allume avec la progression.** Une par palier de quatre portes : le
 *  chemin s'éclaire à mesure qu'on le monte, et le premier soir on gravit un
 *  sentier noir vers une maison qui a une seule fenêtre allumée. C'est la même
 *  idée que les fenêtres du chalet, appliquée au chemin qui y mène — et c'est ce
 *  qui fait qu'au 24 décembre, la scène ne ressemble plus du tout à celle du 1er.
 *
 *  La flamme vacille du même bruit que les fenêtres (`lib/flamme.ts`) : deux
 *  lois différentes pour un même feu, et l'on verrait deux effets au lieu d'une
 *  scène. Le halo est en `screen` comme les ampoules de la guirlande — il éclaire
 *  la neige au lieu de la masquer, et c'est ce débordement qui fait la source. */
export function Lanterne({ nom, taille, phase, miroir, reduit, rangLanterne = 0, geste }: VieProps) {
  const [lumieres, setLumieres] = useState(0);
  const flamme = useMotionValue(0);
  const flammeRef = useRef(0);
  const sursaut = useRef(0);
  const suspendue = nom === 'lanterne-potence';
  const balancement = useMotionValue(0);

  useEffect(() => abonnerLumieres(setLumieres), []);

  const allumee = lumieres >= (rangLanterne + 1) * 4;

  useEffect(() => {
    if (!geste) return;
    sursaut.current = 1;
  }, [geste]);
  const place = FLAMMES[nom] ?? FLAMMES.lanterne;

  useEffect(() => {
    if (reduit || !allumee) {
      flamme.set(allumee ? 1 : 0);
      return;
    }
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      // La flamme monte en une seconde à l'allumage, puis vacille.
      flammeRef.current = Math.min(1, flammeRef.current + dt / 1000);
      // Le sursaut du toucher : la flamme monte d'un cran et redescend en huit
      // dixièmes. Elle **multiplie** le vacillement au lieu de s'y ajouter, sans
      // quoi une flamme éteinte s'allumerait sous le doigt.
      sursaut.current = Math.max(0, sursaut.current - dt / 800);
      const cran = 1 + Math.sin(sursaut.current * Math.PI) * 0.9;
      flamme.set(flammeRef.current * vacillement(t, phase) * cran);
    });
  }, [allumee, flamme, phase, reduit]);

  useEffect(() => {
    if (reduit || !suspendue) return;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      const propre = Math.sin((t * 2 * Math.PI) / 4.6 + phase);
      balancement.set(Math.max(-4, Math.min(4, propre * 1.4 + vent.force * 2.6)));
    });
  }, [balancement, phase, reduit, suspendue]);

  return (
    <motion.div
      className="relative h-full w-full"
      // La lanterne suspendue se balance depuis son crochet ; **le halo suit**,
      // parce qu'il est dans le même conteneur. Une lumière qui reste en place
      // pendant que sa lampe se balance est une lumière posée à côté.
      style={{
        transformOrigin: suspendue ? '28% 6%' : '50% 100%',
        rotate: reduit || !suspendue ? 0 : balancement,
      }}
    >
      {/* Le débordement, sous le dessin : la lumière sort de derrière le verre. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute rounded-full"
        style={{
          left: `${(miroir ? 100 - place.x : place.x) - place.r * 1.6}%`,
          top: `${place.y - place.r * 1.6}%`,
          width: `${place.r * 3.2}%`,
          height: `${place.r * 3.2}%`,
          background:
            'radial-gradient(circle, rgba(245,196,106,0.62) 0%, rgba(240,160,60,0.24) 42%, transparent 70%)',
          mixBlendMode: 'screen',
          opacity: flamme,
        }}
      />

      <Dessin nom={nom} taille={taille} miroir={miroir} />

      {/* Le verre lui-même : un cœur chaud, plus petit et plus vif. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute rounded-[30%]"
        style={{
          left: `${(miroir ? 100 - place.x : place.x) - place.r * 0.42}%`,
          top: `${place.y - place.r * 0.5}%`,
          width: `${place.r * 0.84}%`,
          height: `${place.r}%`,
          background:
            'radial-gradient(ellipse, rgba(255,226,158,0.95) 0%, rgba(240,160,60,0.55) 55%, transparent 78%)',
          mixBlendMode: 'screen',
          opacity: flamme,
        }}
      />
    </motion.div>
  );
}
