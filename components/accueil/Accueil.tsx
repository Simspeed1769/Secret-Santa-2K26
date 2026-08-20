'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import Colonne from '@/components/ui/Colonne';
import LoginScreen from '@/components/auth/LoginScreen';
import LogoBonnet from '@/components/accueil/LogoBonnet';
import CompteARebours from '@/components/accueil/CompteARebours';
import { EASE, SPRING } from '@/lib/motion';
import { useMouvementReduit } from '@/lib/mouvement';

/** L'accueil défilant.
 *
 *  L'édition précédente ouvrait sur un rouge plein, chaleureux et populaire. La
 *  nôtre ouvre sur une nuit bleue et de l'or. Plutôt que d'arbitrer entre les deux,
 *  **la page fait le trajet** : on entre dans la nuit, et le monde chauffe à mesure
 *  qu'on descend, jusqu'au rouge de l'an dernier au moment de se connecter.
 *
 *  Le rouge n'est donc pas posé sur la page, il *arrive* — et comme les voiles sont
 *  translucides, la neige du décor continue de tomber au travers en s'y teintant.
 *  C'est ce qui empêche la page de ressembler à deux maquettes cousues bout à bout.
 *
 *  Règle 4 respectée : seule l'opacité des voiles est pilotée par le défilement.
 *  Aucun `background-position`, aucun dégradé recalculé par frame. */

/* ------------------------------------------------------------------ ossature --- */

function Section({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduit = useMouvementReduit();

  return (
    <motion.section
      initial={reduit ? { opacity: 0 } : { opacity: 0, y: 34 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={reduit ? { duration: 0.3 } : { duration: 0.75, ease: EASE.entree }}
      className={`relative py-16 ${className}`}
    >
      {children}
    </motion.section>
  );
}

function Titre({ sur, children }: { sur: string; children: React.ReactNode }) {
  return (
    <header className="mb-7 text-center">
      <p className="font-display text-[11.5px] uppercase tracking-[0.4em] text-or-clair/85">{sur}</p>
      <h2 className="mt-3 text-balance font-display text-[27px] leading-[1.15] text-neige">{children}</h2>
    </header>
  );
}

/** Une carte de verre. La bordure haute plus claire simule une arête éclairée par
 *  le foyer : c'est ce qui donne l'épaisseur, pas l'ombre portée. */
function Carte({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`verre rounded-[20px] p-5 ${className}`}>{children}</div>;
}

/* -------------------------------------------------------------------- blocs --- */

function Hero() {
  const reduit = useMouvementReduit();

  return (
    <section className="relative flex min-h-dvh flex-col items-center justify-center py-16">
      <Colonne className="flex flex-col items-center gap-8 text-center">
        <motion.div
          initial={reduit ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={reduit ? { duration: 0.35 } : { ...SPRING.door, delay: 0.1 }}
        >
          <LogoBonnet taille={170} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: reduit ? 0 : 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.7, ease: EASE.entree }}
        >
          <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-neige">
            Secret
            <br />
            <span className="texte-or">Forsides</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[30ch] text-[15px] leading-relaxed text-givre">
            Vingt-quatre portes, une par jour, jusqu&apos;à Noël.
          </p>
        </motion.div>

        <CompteARebours />

        <motion.a
          href="#principe"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1, duration: 0.8 }}
          className="group mt-2 flex min-h-16 flex-col items-center justify-end gap-2 text-[12px] uppercase tracking-[0.28em] text-givre/70"
        >
          Découvrir
          <motion.span
            aria-hidden
            className="block h-[26px] w-[1.5px] origin-top rounded-full bg-linear-to-b from-or/70 to-transparent"
            animate={reduit ? { opacity: 0.7 } : { scaleY: [0.35, 1, 0.35], opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </motion.a>
      </Colonne>
    </section>
  );
}

/** La boucle d'une journée. Les numéros ne décorent pas : c'est un vrai ordre,
 *  celui que l'on suit chaque matin. */
const ETAPES = [
  {
    titre: 'Une porte s’ouvre',
    texte:
      'Chaque matin de décembre, une porte se déverrouille. Derrière : un jeu, un sujet métier, une actualité du cabinet.',
  },
  {
    titre: 'Vous jouez, deux minutes',
    texte:
      'Tout se joue au pouce, d’une main, sans mode d’emploi. Un jour manqué se rattrape : la porte reste ouverte.',
  },
  {
    titre: 'Vos points comptent',
    texte:
      'Ouvrir rapporte des points, réussir en rapporte davantage. Le classement se met à jour à chaque validation.',
  },
];

function Principe() {
  return (
    <Section className="scroll-mt-8" >
      <span id="principe" className="absolute -top-8 block h-0 w-0" aria-hidden />
      <Colonne>
        <Titre sur="Le principe">
          Un calendrier qui se
          <br />
          mérite un peu
        </Titre>

        <ol className="flex flex-col gap-3">
          {ETAPES.map((e, i) => (
            <motion.li
              key={e.titre}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ delay: i * 0.09, duration: 0.55, ease: EASE.entree }}
            >
              <Carte className="flex gap-4">
                <span className="font-display text-[22px] leading-none text-or/70 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="font-display text-[17px] leading-snug text-neige">{e.titre}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-neige/72">{e.texte}</p>
                </div>
              </Carte>
            </motion.li>
          ))}
        </ol>
      </Colonne>
    </Section>
  );
}

function Lots() {
  const reduit = useMouvementReduit();

  return (
    <Section>
      <Colonne>
        <Titre sur="Les lots">
          Jusqu&apos;à
          <br />
          <span className="texte-or">1 800 €</span> à remporter
        </Titre>

        <div className="flex flex-col gap-3">
          {/* Le lot principal porte un traitement distinct : un aplat bordeaux
              plutôt qu'une carte de verre. La hiérarchie se lit sans le lire. */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.55, ease: EASE.entree }}
            className="relative overflow-hidden rounded-[20px] border border-or/25 p-5"
            style={{
              backgroundImage:
                'linear-gradient(155deg, rgba(92,26,27,0.92) 0%, rgba(140,32,30,0.78) 52%, rgba(194,87,31,0.42) 100%)',
            }}
          >
            <motion.span
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(240,220,168,0.30) 0%, rgba(240,160,60,0.10) 45%, transparent 72%)',
              }}
              animate={reduit ? { opacity: 0.8 } : { opacity: [0.6, 0.95, 0.6], scale: [0.94, 1.06, 0.94] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            />
            <p className="relative text-[11px] uppercase tracking-[0.28em] text-or-clair/85">Le grand lot</p>
            <p className="relative mt-2 font-display text-[24px] leading-tight text-neige">
              Un séjour Relais &amp; Châteaux
            </p>
            <p className="relative mt-2 text-[13.5px] leading-relaxed text-neige/75">
              D&apos;une valeur de 750 €. Chaque point cumulé pendant le mois est une chance
              supplémentaire au tirage.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ delay: 0.1, duration: 0.55, ease: EASE.entree }}
          >
            <Carte>
              <p className="text-[11px] uppercase tracking-[0.28em] text-or-clair/85">Tirages au sort</p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-neige/72">
                Pendant tout le challenge : un chèque-cadeau de 100 €, des places pour le Parc
                Astérix, une liseuse numérique.
              </p>
            </Carte>
          </motion.div>
        </div>
      </Colonne>
    </Section>
  );
}

function Equipes() {
  return (
    <Section>
      <Colonne>
        <Titre sur="En équipe">
          À trois, quatre
          <br />
          ou cinq
        </Titre>
        <Carte>
          <p className="text-[14px] leading-relaxed text-neige/88">
            Vos points comptent à la <strong className="font-semibold text-or-clair">moyenne</strong>,
            jamais au total : une grande équipe ne gagne pas parce qu&apos;elle est grande.
          </p>
          <p className="mt-3 text-[13.5px] leading-relaxed text-neige/72">
            Terminez premiers le jour de Noël et repartez avec jusqu&apos;à 750 € de bons Wecandoo,
            soit 150 € par personne pour une activité de votre choix.
          </p>
        </Carte>
      </Colonne>
    </Section>
  );
}

const MARQUES = ['forsides', 'actteam', 'dataltist', 'othersides', 'altia', 'airwork'];

function Groupe() {
  return (
    <Section>
      <Colonne>
        <Titre sur="Le groupe">Six marques, un décembre</Titre>
        <div className="grid grid-cols-3 gap-2.5">
          {MARQUES.map((m, i) => (
            <motion.div
              key={m}
              initial={{ opacity: 0, scale: 0.94 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ delay: i * 0.05, duration: 0.45, ease: EASE.entree }}
              /* Plaque neige : ces logos sont dessinés pour du papier blanc, ils
                 disparaissent sur un fond nocturne. */
              className="flex h-[62px] items-center justify-center rounded-[12px] bg-neige/92 px-3"
            >
              <Image
                src={`/images/logos/${m}.png`}
                alt={m}
                width={110}
                height={40}
                className="max-h-[34px] w-auto object-contain"
              />
            </motion.div>
          ))}
        </div>
      </Colonne>
    </Section>
  );
}

/* -------------------------------------------------------------------- page --- */

export default function Accueil() {
  const conteneur = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: conteneur, offset: ['start start', 'end end'] });

  // Deux voiles qui se relaient. Le bordeaux prend la main dans le premier tiers,
  // le rouge plein dans le dernier : la chaleur monte par palier plutôt qu'en
  // fondu linéaire, ce qui la rend perceptible au lieu d'être subliminale.
  const voileBordeaux = useTransform(scrollYProgress, [0, 0.3, 0.7, 1], [0, 0.68, 0.85, 0.78]);
  const voileRouge = useTransform(scrollYProgress, [0, 0.34, 0.76, 1], [0, 0.12, 0.66, 0.95]);
  // La braise n'arrive qu'à la toute fin : c'est elle qui fait basculer le rouge du
  // sourd au franc, et qui rattache la page au foyer du décor.
  const braise = useTransform(scrollYProgress, [0.6, 1], [0, 0.9]);

  return (
    <div ref={conteneur} className="relative">
      {/* Les voiles sont fixes et translucides : la neige, le foyer et le traîneau
          du décor continuent de vivre au travers, teintés au lieu d'être masqués. */}
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          opacity: voileBordeaux,
          backgroundImage:
            'radial-gradient(125% 85% at 50% 108%, rgba(92,26,27,0.95) 0%, rgba(92,26,27,0.55) 38%, transparent 72%)',
        }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          opacity: voileRouge,
          backgroundImage:
            'linear-gradient(180deg, transparent 0%, rgba(176,26,28,0.52) 38%, rgba(206,28,32,0.94) 100%)',
        }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          opacity: braise,
          backgroundImage:
            'radial-gradient(105% 58% at 50% 104%, rgba(240,120,60,0.55) 0%, rgba(226,52,42,0.30) 40%, transparent 74%)',
        }}
      />

      <Hero />
      <Principe />
      <Lots />
      <Equipes />
      <Groupe />

      {/* La connexion : point d'arrivée du trajet, dans le rouge plein. */}
      <section id="connexion" className="relative pb-10">
        <LoginScreen encastre />
      </section>

      <footer className="relative pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] pt-4">
        <Colonne className="flex flex-col items-center gap-3 text-center">
          <span className="rounded-[10px] bg-neige/90 px-3 py-2">
            <Image src="/Logo.png" alt="Forsides" width={100} height={37} style={{ height: 'auto' }} className="w-[100px]" />
          </span>
          <p className="max-w-[34ch] text-[12.5px] leading-relaxed text-neige/70">
            Cabinet de conseil en actuariat indépendant, fondé en 2012.
            <br />
            France · Belgique · Luxembourg · Afrique
          </p>
        </Colonne>
      </footer>
    </div>
  );
}
