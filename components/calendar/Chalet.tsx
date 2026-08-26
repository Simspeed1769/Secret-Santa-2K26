'use client';

import Image from 'next/image';
import { Fragment, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue } from 'motion/react';
import { onFrame } from '@/lib/raf';
import { vent } from '@/lib/vent';
import { abonnerLumieres, intensite } from '@/lib/lumiere';
import { vacillement } from '@/lib/flamme';
import { useMouvementReduit } from '@/lib/mouvement';
import { useAudio } from '@/lib/audio/AudioProvider';
import { EASE } from '@/lib/motion';

/** Le chalet — le terminus du sentier.
 *
 *  Le calendrier n'avait pas de but : vingt-quatre portes, puis le bas de la
 *  page. Ce n'est pas une destination. Le chemin **monte** desormais vers cette
 *  maison, posee tout en haut du parcours : des le premier soir on leve les yeux
 *  et on voit ou l'on va, avec une seule fenetre allumee dans le noir.
 *
 *  **Sa porte est la case 24.** Pas une dalle posee a cote : le chiffre et
 *  l'anneau d'or se posent sur le bois de la maison, et l'ouvrir, c'est entrer.
 *
 *  ---
 *
 *  **Une seule image, et toute la lumière est du code.**
 *
 *  La planche fournissait trois états — éteint, à moitié, plein. On n'en garde
 *  qu'un, l'éteint, pour deux raisons qui se cumulent :
 *
 *  1. Ce ne sont pas trois états du même dessin, ce sont trois générations. Le
 *     toit, la cheminée et l'assemblage des rondins diffèrent de l'une à l'autre :
 *     un fondu entre elles ferait sauter la maison au lieu de l'allumer.
 *  2. Leurs fenêtres jaunes sont de l'éclairage **cuit dans l'image**, ce que
 *     `assets/STYLE.md` interdit. Une fenêtre peinte allumée l'est le 1er décembre
 *     comme le 24 : elle ne peut plus rien raconter.
 *
 *  Chaque ouverture reçoit donc deux couches de code — une vitre chaude et un
 *  débordement — posées une fois pour toutes en coordonnées relatives. Ce qu'on y
 *  gagne, et qu'aucune image ne donnerait : l'allumage **une par une**, le
 *  vacillement d'un feu intérieur, et une teinte qui suit l'ambiance générale de
 *  la scène. Une image au lieu de trois, et sept paliers au lieu de deux. */

/** Dimensions du dessin, en pixels. Elles ne servent qu'au ratio de `next/image`. */
const IMAGE = { w: 627, h: 549 } as const;

interface Ouverture {
  /** Boîte du vitrage, en pourcentage de l'image. */
  x: number;
  y: number;
  w: number;
  h: number;
  nom: string;
  /** La porte n'a pas de vitre : sa lumière passe par les joints, pas au travers. */
  porte?: boolean;
}

/** Les sept ouvertures, **dans l'ordre d'allumage**.
 *
 *  L'ordre raconte quelque chose : le rez-de-chaussée d'abord, puis le palier —
 *  quelqu'un est monté — puis l'étage, la lucarne, et la porte en dernier. C'est
 *  le seul endroit de l'application où la progression se compte en objets plutôt
 *  qu'en pourcentage.
 *
 *  Les boîtes sont relevées sur `docs/captures/chalet-reperes.png`, une grille de
 *  pourcentages posée sur le dessin par `scripts/.tmp/chalet-reperes.mjs`. */
const OUVERTURES: readonly Ouverture[] = [
  { x: 23.9, y: 72.5, w: 11.9, h: 14.4, nom: 'rez gauche' },
  { x: 63.2, y: 72.7, w: 11.8, h: 14.0, nom: 'rez droit' },
  { x: 45.1, y: 63.4, w: 8.6, h: 7.1, nom: 'le palier' },
  { x: 24.4, y: 49.2, w: 11.0, h: 13.7, nom: 'étage gauche' },
  { x: 63.4, y: 49.0, w: 11.5, h: 13.8, nom: 'étage droit' },
  { x: 43.5, y: 25.0, w: 11.1, h: 12.8, nom: 'la lucarne' },
  { x: 42.6, y: 70.6, w: 15.4, h: 20.4, nom: 'la porte', porte: true },
];

/** Une ouverture tous les quatre jours terminés, et la porte à la fin.
 *
 *  **La première est allumée dès le premier soir**, faiblement. Une maison
 *  entièrement noire au bout du chemin n'est pas une destination, c'est une
 *  ruine : il faut que quelqu'un soit déjà là pour qu'on ait envie d'y monter. */
function ouverturesAllumees(n: number): number {
  return Math.min(OUVERTURES.length, 1 + Math.floor(n / 4));
}

/** La fumée ne part qu'à la moitié du chemin.
 *
 *  Une cheminée qui fume le 1er décembre dirait « c'est déjà plein » ; à douze
 *  portes, elle dit « on vous attend », ce qui n'est pas la même invitation. */
const FUMEE_A_PARTIR_DE = 12;

/** La neige du toit glisse une fois, à dix-huit portes. Une fois seulement : un
 *  effet rejoué à chaque visite cesse d'être un événement. */
const NEIGE_DU_TOIT_A = 18;

/* ---------------------------------------------------------------- la lueur --- */

/** Une ouverture allumée : la vitre, et ce qui déborde sur les rondins.
 *
 *  L'ordre de peinture compte — le débordement d'abord, la vitre par-dessus. Un
 *  halo posé au-dessus du carreau le laiterait, alors qu'il doit sortir de
 *  derrière lui.
 *
 *  Les deux couches partagent **le même vacillement** : deux flammes distinctes
 *  dans une même fenêtre, et l'on voit deux calques. */
function Lueur({
  ouverture,
  rang,
  active,
  clarte,
  reduit,
}: {
  ouverture: Ouverture;
  rang: number;
  active: boolean;
  /** 0 au premier soir, 1 quand tout est allumé. Réchauffe la lumière. */
  clarte: number;
  reduit: boolean;
}) {
  const flamme = useMotionValue(1);

  useEffect(() => {
    if (reduit || !active) return;
    let t = 0;
    return onFrame((dt) => {
      t += dt / 1000;
      flamme.set(vacillement(t, rang * 1.9));
    });
  }, [active, flamme, rang, reduit]);

  // Une veilleuse au début, une maison habitée à la fin : c'est la même lampe,
  // montée d'un cran. La teinte suit l'ambiance — froide et basse le premier
  // soir, franchement chaude à la fin.
  const force = 0.42 + clarte * 0.58;

  return (
    <Fragment>
      {/* Le débordement : ce que le code ajoute et que la peinture s'interdit. En
          `screen`, pour que la lumière ait l'air de sortir plutôt que d'être posée. */}
      <motion.span
        className="pointer-events-none absolute rounded-full"
        style={{
          left: `${ouverture.x - ouverture.w * 0.62}%`,
          top: `${ouverture.y - ouverture.h * 0.62}%`,
          width: `${ouverture.w * 2.24}%`,
          height: `${ouverture.h * 2.24}%`,
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(245,196,106,0.62) 0%, rgba(240,160,60,0.26) 45%, transparent 72%)',
          mixBlendMode: 'screen',
          opacity: reduit ? (active ? force * 0.6 : 0) : undefined,
        }}
        initial={false}
        animate={{ opacity: active ? force * 0.6 : 0 }}
        transition={{ duration: 1.5, ease: EASE.entree }}
      >
        {/* Le vacillement vit sur un nœud interne : la couche extérieure porte
            déjà l'opacité d'allumage, et deux opacités sur le même nœud se
            battraient. Elles se multiplient au lieu de se remplacer. */}
        <motion.span
          className="absolute inset-0 rounded-full bg-transparent"
          style={{ opacity: reduit ? 1 : flamme, background: 'inherit' }}
        />
      </motion.span>

      {/* La vitre.

          **Un dégradé radial, et non un aplat.** `screen` était censé laisser
          voir les meneaux ; il ne le fait pas. Le mode écrase les écarts sombres :
          entre un meneau à 10 % de luminance et un carreau à 20 %, un aplat clair
          à 55 % ne laisse plus que cinq points d'écart — invisibles. La fenêtre
          devenait un rectangle jaune uni collé sur la maison.

          Une lampe posée dans une pièce n'éclaire pas non plus sa fenêtre
          uniformément : le centre brûle, les angles restent dans l'ombre. C'est
          cette chute vers les bords qui rend au dormant et aux meneaux leur
          noir — et, accessoirement, c'est la vérité physique. La boîte est en
          outre rentrée dans l'encadrement : le bois peint autour du verre n'a
          aucune raison de s'allumer.

          La porte, elle, n'a pas de vitre — sa lumière ne passe que par les
          joints, et sa couche reste basse et étroite. */}
      <motion.span
        className="pointer-events-none absolute"
        style={{
          left: `${ouverture.x + (ouverture.porte ? 0 : ouverture.w * 0.13)}%`,
          top: `${ouverture.y + (ouverture.porte ? 0 : ouverture.h * 0.11)}%`,
          width: `${ouverture.w * (ouverture.porte ? 1 : 0.74)}%`,
          height: `${ouverture.h * (ouverture.porte ? 1 : 0.78)}%`,
          borderRadius: '2px',
          background: ouverture.porte
            ? 'linear-gradient(180deg, transparent 0%, rgba(245,196,106,0.14) 68%, rgba(255,214,138,0.6) 100%)'
            : `radial-gradient(ellipse at 50% 56%,` +
              ` rgba(255,228,170,${(0.58 + clarte * 0.3).toFixed(2)}) 0%,` +
              ` rgba(243,180,88,${(0.3 + clarte * 0.22).toFixed(2)}) 54%,` +
              ` rgba(240,160,60,0.04) 100%)`,
          mixBlendMode: 'screen',
        }}
        initial={false}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 1.5, ease: EASE.entree }}
      >
        <motion.span
          className="absolute inset-0"
          style={{ opacity: reduit ? 1 : flamme, background: 'inherit', borderRadius: 'inherit' }}
        />
      </motion.span>
    </Fragment>
  );
}

/* ------------------------------------------------------- la neige du toit --- */

/** Le pan de neige qui glisse, au palier de dix-huit portes.
 *
 *  Il part du bord droit du toit, suit la pente, puis tombe. Une seule fois, et
 *  seulement quand le palier est franchi **devant l'utilisateur** — recharger la
 *  page à vingt portes ne doit pas le rejouer. */
function NeigeDuToit({ onFini }: { onFini: () => void }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute rounded-[40%] bg-neige"
      style={{ left: '58%', top: '18%', width: '17%', height: '7%' }}
      initial={{ opacity: 0, x: 0, y: 0, rotate: 0, scale: 1 }}
      animate={{
        opacity: [0, 0.92, 0.9, 0],
        // La pente d'abord, la chute ensuite : deux temps, pas une diagonale.
        x: [0, 22, 34, 40],
        y: [0, 26, 120, 260],
        rotate: [0, 8, 26, 44],
        scale: [1, 0.98, 0.86, 0.6],
      }}
      transition={{ duration: 1.6, times: [0, 0.22, 0.6, 1], ease: EASE.sortie }}
      onAnimationComplete={onFini}
    />
  );
}

/* ------------------------------------------------------------- le composant --- */

export default function Chalet({ x, y, taille }: { x: number; y: number; taille: number }) {
  const reduit = useMouvementReduit();
  const { play } = useAudio();
  const [lumieres, setLumieres] = useState(0);
  const [neigeQuiGlisse, setNeigeQuiGlisse] = useState(false);
  const derive = useMotionValue(0);
  const precedentes = useRef<number | null>(null);
  const neigeVue = useRef(false);

  useEffect(() => abonnerLumieres(setLumieres), []);

  // La maison ne bouge pas, mais son halo respire au vent partagé — celui de la
  // neige, de la guirlande et des motifs. Sans cela, elle serait le seul objet
  // parfaitement immobile de la scène, et cela se remarquerait.
  useEffect(() => {
    if (reduit) return;
    let temps = 0;
    return onFrame((dt) => {
      temps += dt / 1000;
      derive.set(Math.sin(temps * 0.5) * 2.2 + vent.force * 3.5);
    });
  }, [derive, reduit]);

  const allumees = ouverturesAllumees(lumieres);

  // Une fenêtre qui s'allume est un événement rare — sept fois en vingt-quatre
  // jours — et c'est le seul endroit où la progression se voit de loin. Elle
  // mérite sa cloche.
  //
  // **Uniquement quand elle augmente d'exactement une.** Au montage, `precedentes`
  // vaut `null` et l'on se contente d'enregistrer : sinon toute personne qui
  // recharge la page s'entendrait rappeler ses sept fenêtres. Un bond de plusieurs
  // ouvertures, c'est le finale qui allume tout d'un coup, et il a déjà son
  // carillon à lui.
  useEffect(() => {
    const avant = precedentes.current;
    precedentes.current = allumees;
    if (avant !== null && allumees === avant + 1) play('carillon');
  }, [allumees, play]);

  // La neige du toit : au franchissement du palier, jamais au chargement.
  useEffect(() => {
    if (reduit || neigeVue.current) return;
    if (precedentes.current === null) return;
    if (lumieres < NEIGE_DU_TOIT_A) return;
    neigeVue.current = true;
    setNeigeQuiGlisse(true);
    play('whoosh');
  }, [lumieres, play, reduit]);

  // Une veilleuse, pas une maison habitee : la premiere fenetre brule bas tant
  // qu'aucune porte n'est ouverte.
  const habite = lumieres >= 4;
  const fumee = lumieres >= FUMEE_A_PARTIR_DE;
  const clarte = intensite(lumieres);

  return (
    <div
      // Au bout de la piste, **décalé vers la droite** : une destination posée
      // pile dans l'axe ressemble à une fin de page centrée. Décentrée, elle a
      // l'air d'un endroit où l'on arrive.
      className="pointer-events-none absolute z-10 -translate-x-1/2"
      style={{ top: y, left: x, width: taille }}
      aria-hidden
    >
      <div className="relative">
        {/* Le halo de la maison habitée : il déborde sur la neige alentour, et
            c'est ce débordement qui fait croire à une vraie source. Couche
            pré-rendue mise à l'échelle, jamais un box-shadow. */}
        <motion.div
          className="pointer-events-none absolute top-[62%] left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: taille * 1.7,
            height: taille * 1.2,
            background:
              'radial-gradient(circle, rgba(245,196,106,0.55) 0%, rgba(194,87,31,0.22) 42%, transparent 72%)',
            mixBlendMode: 'screen',
            x: reduit ? 0 : derive,
          }}
          initial={false}
          animate={
            habite && !reduit
              ? { opacity: [0.2 + allumees * 0.08, 0.32 + allumees * 0.09, 0.2 + allumees * 0.08] }
              : { opacity: habite ? 0.3 + allumees * 0.08 : 0 }
          }
          transition={
            habite && !reduit
              ? { duration: 7, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 1.6, ease: EASE.entree }
          }
        />

        <Image
          src="/chalet-eteint.webp"
          alt=""
          width={IMAGE.w}
          height={IMAGE.h}
          unoptimized
          priority
          className="relative h-auto w-full"
        />

        {/* La nuit sur la maison. Elle recule à mesure que les fenêtres
            s'allument, sans jamais disparaître tout à fait : c'est un chalet de
            nuit, pas une maison en plein jour.

            **Le voile est bleu en haut, bordeaux en bas.** Un voile neutre en
            `multiply` ne fait pas la nuit, il fait de la poussière : la neige du
            toit devient grise et la maison a l'air sale. Le bleu dit la nuit, et
            le bordeaux du bas est le foyer qui remonte du sentier — la même
            chaleur qui teinte le bas des portes. */}
        <motion.div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(22,36,64,0.96) 0%, rgba(38,26,36,0.9) 62%, rgba(74,32,30,0.86) 100%)',
            mixBlendMode: 'multiply',
            // Découpé à la silhouette de la maison par son propre alpha. Sans ce
            // masque, le voile assombrit tout son rectangle et pose un carré noir
            // au milieu du sentier — l'image est transparente, pas le calque.
            maskImage: 'url(/chalet-eteint.webp)',
            maskSize: '100% 100%',
            maskRepeat: 'no-repeat',
            WebkitMaskImage: 'url(/chalet-eteint.webp)',
            WebkitMaskSize: '100% 100%',
            WebkitMaskRepeat: 'no-repeat',
          }}
          initial={false}
          animate={{ opacity: 0.66 - clarte * 0.48 }}
          transition={{ duration: 1.8, ease: EASE.entree }}
        />

        {/* **Le seuil.** Le ruban arrive jusqu'à la porte — mais il est peint
            *sous* la maison, et le socle enneigé du dessin le recouvrait sur ses
            soixante derniers pixels. Le chemin se dissolvait donc dans un tas de
            neige à un pas du but, ce qui est exactement l'inverse de ce que le
            sentier raconte depuis le 1er décembre.

            On repeint ici sa dernière portion **par-dessus** le socle, dans les
            teintes du ruban, en la faisant monter du bas-gauche — d'où le chemin
            arrive — jusque sous le seuil. Le bas se fond au lieu de s'arrêter :
            le raccord avec le vrai ruban n'a ainsi pas à tomber au pixel près, ce
            qui serait un réglage à refaire à chaque largeur d'écran.

            `preserveAspectRatio="none"` : les coordonnées sont en pourcentages de
            la maison, elles doivent donc s'étirer avec elle. */}
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id="chalet-seuil" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#F0DCC0" stopOpacity="0" />
              <stop offset="34%" stopColor="#F3EBE0" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#F7F4EF" stopOpacity="0.94" />
            </linearGradient>
          </defs>
          <path
            d="M 45.4 89.6 L 55.4 89.6 L 45.5 108 L 26 108 Z"
            fill="url(#chalet-seuil)"
          />
        </svg>

        {/* Les ouvertures. Chacune s'allume définitivement, dans l'ordre. */}
        {OUVERTURES.map((o, i) => (
          <Lueur
            key={o.nom}
            ouverture={o}
            rang={i}
            active={i < allumees}
            clarte={clarte}
            reduit={reduit}
          />
        ))}

        {/* La fumée : un filet lent qui monte et s'évase, jamais un nuage. Elle ne
            part qu'une fois la maison habitée — une cheminée qui fume sur une
            maison noire serait un contresens. */}
        {fumee && !reduit && (
          <div className="pointer-events-none absolute top-[2%] left-[76%] h-[30%] w-[16%]">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="absolute bottom-0 left-1/2 block rounded-full bg-neige/25"
                style={{ width: '46%', aspectRatio: '1' }}
                initial={{ opacity: 0 }}
                animate={{
                  opacity: [0, 0.38, 0],
                  y: [0, -74],
                  x: [0, 10 + i * 5],
                  scale: [0.42, 2.2],
                }}
                transition={{ duration: 6.4, delay: i * 2.1, repeat: Infinity, ease: 'easeOut' }}
              />
            ))}
          </div>
        )}

        <AnimatePresence>
          {neigeQuiGlisse && <NeigeDuToit onFini={() => setNeigeQuiGlisse(false)} />}
        </AnimatePresence>
      </div>
    </div>
  );
}
