'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { EASE } from '@/lib/motion';
import { useMouvementReduit } from '@/lib/mouvement';

/** Le compte à rebours jusqu'au 1er décembre.
 *
 *  Il n'apparaît qu'avant l'ouverture. Passé le 1er, l'attente n'a plus d'objet et
 *  le bloc cède la place au bouton d'entrée : un compte à rebours à zéro est un
 *  élément mort qui traîne.
 *
 *  Les chiffres ne « roulent » pas — un chiffre qui roule à chaque seconde attire
 *  l'œil en permanence. Seule la case des secondes pulse, très légèrement. */

interface Reste {
  jours: number;
  heures: number;
  minutes: number;
  secondes: number;
}

/** Le 1er décembre de la prochaine édition, en heure de Paris. */
function cible(): Date {
  const maintenant = new Date();
  const annee = maintenant.getUTCMonth() >= 11 ? maintenant.getUTCFullYear() + 1 : maintenant.getUTCFullYear();
  // 1er décembre 00:00 à Paris = 23:00 UTC le 30 novembre (UTC+1 en hiver).
  return new Date(Date.UTC(annee, 10, 30, 23, 0, 0));
}

function calculer(): Reste | null {
  const ecart = cible().getTime() - Date.now();
  if (ecart <= 0) return null;
  return {
    jours: Math.floor(ecart / 86_400_000),
    heures: Math.floor((ecart / 3_600_000) % 24),
    minutes: Math.floor((ecart / 60_000) % 60),
    secondes: Math.floor((ecart / 1000) % 60),
  };
}

function Case({ valeur, libelle, pulse }: { valeur: number; libelle: string; pulse: boolean }) {
  const reduit = useMouvementReduit();

  return (
    <div className="flex flex-col items-center gap-2">
      <motion.div
        className="verre flex h-[80px] w-[74px] items-center justify-center rounded-[18px]"
        animate={pulse && !reduit ? { scale: [1, 1.035, 1] } : { scale: 1 }}
        transition={{ duration: 1, ease: EASE.standard }}
      >
        <span className="font-display text-[34px] leading-none text-neige tabular-nums">
          {String(valeur).padStart(2, '0')}
        </span>
      </motion.div>
      <span className="text-[10px] uppercase tracking-[0.22em] text-givre/80">{libelle}</span>
    </div>
  );
}

export default function CompteARebours({ onOuvert }: { onOuvert?: () => void }) {
  // `undefined` = pas encore calculé côté client. Rendre 00:00:00 puis corriger
  // provoquerait un écart d'hydratation.
  const [reste, setReste] = useState<Reste | null | undefined>(undefined);

  useEffect(() => {
    const tic = () => {
      const r = calculer();
      setReste(r);
      if (!r) onOuvert?.();
    };
    tic();
    const id = window.setInterval(tic, 1000);
    return () => window.clearInterval(id);
  }, [onOuvert]);

  if (reste === undefined || reste === null) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.7, ease: EASE.entree }}
      className="flex flex-col items-center gap-4"
    >
      <p className="font-display text-[12.5px] uppercase tracking-[0.32em] text-or-clair/90">Ouverture le 1er décembre</p>
      <div className="flex items-start gap-2">
        <Case valeur={reste.jours} libelle="jours" pulse={false} />
        <Case valeur={reste.heures} libelle="heures" pulse={false} />
        <Case valeur={reste.minutes} libelle="min" pulse={false} />
        <Case valeur={reste.secondes} libelle="sec" pulse />
      </div>
    </motion.div>
  );
}
