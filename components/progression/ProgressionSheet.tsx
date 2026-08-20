'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BADGES } from '@/lib/badges';
import { apiFetch } from '@/lib/firebase/client';
import { EASE, SPRING } from '@/lib/motion';
import type { Classement, ProgressionPersonnelle } from '@/lib/types';

/** L'écran de progression : ce que j'ai fait, et où je me situe.
 *
 *  Trois vues dans une seule feuille. Le classement n'est pas une page à part :
 *  personne n'irait le chercher, et le sortir du parcours en ferait un objet de
 *  compétition alors que c'est d'abord un miroir. */

type Onglet = 'progression' | 'individuel' | 'equipes';

const ONGLETS: Array<{ cle: Onglet; nom: string }> = [
  { cle: 'progression', nom: 'Ma progression' },
  { cle: 'individuel', nom: 'Classement' },
  { cle: 'equipes', nom: 'Équipes' },
];

function Statistique({ valeur, libelle }: { valeur: string | number; libelle: string }) {
  return (
    <div className="flex-1 rounded-[14px] border border-neige/10 bg-neige/[0.04] px-2 py-3 text-center">
      <p className="font-display text-[22px] leading-none text-neige tabular-nums">{valeur}</p>
      <p className="mt-1.5 text-[11px] leading-tight text-givre">{libelle}</p>
    </div>
  );
}

function Rangee({
  rang,
  titre,
  detail,
  valeur,
  moi,
  delai,
  reduced,
}: {
  rang: number;
  titre: string;
  detail: string;
  valeur: string;
  moi: boolean;
  delai: number;
  reduced: boolean;
}) {
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={reduced ? { duration: 0.2 } : { ...SPRING.pop, delay: delai }}
      className={`flex items-center gap-3 rounded-[14px] border px-3 py-2.5 ${
        moi ? 'border-or/50 bg-or/10' : 'border-neige/[0.08] bg-neige/[0.03]'
      }`}
    >
      <span
        className={`w-7 shrink-0 text-center font-display text-[15px] tabular-nums ${
          rang <= 3 ? 'texte-or' : 'text-givre'
        }`}
      >
        {rang}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[14.5px] ${moi ? 'text-neige' : 'text-neige/85'}`}>
          {titre}
        </span>
        <span className="block truncate text-[12px] text-givre">{detail}</span>
      </span>
      <span className="shrink-0 font-display text-[16px] tabular-nums texte-or">{valeur}</span>
    </motion.div>
  );
}

export default function ProgressionSheet({ onClose }: { onClose: () => void }) {
  const reduced = useReducedMotion() ?? false;
  const [onglet, setOnglet] = useState<Onglet>('progression');
  const [moi, setMoi] = useState<ProgressionPersonnelle | null>(null);
  const [classement, setClassement] = useState<Classement | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([apiFetch('/api/progression'), apiFetch('/api/classement')]);
      if (!p.ok || !c.ok) throw new Error('refus');
      setMoi((await p.json()) as ProgressionPersonnelle);
      setClassement((await c.json()) as Classement);
    } catch {
      setErreur('Le classement est momentanément indisponible.');
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const contenu = () => {
    if (erreur) return <p className="py-10 text-center text-[15px] text-givre">{erreur}</p>;
    if (!moi || !classement) {
      return (
        <div className="flex flex-col gap-3 py-6" aria-live="polite" aria-busy>
          <span className="sr-only">Chargement de la progression</span>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-4 rounded-full bg-neige/8"
              style={{ width: `${88 - i * 18}%` }}
              animate={reduced ? {} : { opacity: [0.35, 0.7, 0.35] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.12 }}
            />
          ))}
        </div>
      );
    }

    if (onglet === 'progression') {
      return (
        <div className="flex flex-col gap-6">
          <div className="relative grid place-items-center py-2">
            <div aria-hidden className="halo-or absolute -inset-10 rounded-full opacity-60" />
            <motion.p
              className="relative font-display text-[60px] leading-none texte-or tabular-nums"
              initial={reduced ? {} : { scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING.pop}
            >
              {moi.total}
            </motion.p>
            <p className="relative mt-1 text-[12px] uppercase tracking-[0.24em] text-givre">points</p>
          </div>

          <div className="flex gap-3">
            <Statistique valeur={`${moi.portes}/24`} libelle="portes ouvertes" />
            <Statistique valeur={moi.serie} libelle="jours d'affilée" />
            <Statistique valeur={moi.meilleureSerie} libelle="meilleure série" />
          </div>

          <div className="rounded-[16px] border border-neige/10 bg-neige/[0.04] px-4 py-3 text-[14px] leading-relaxed text-neige/85">
            {moi.rang === null ? (
              <>Ouvrez une première porte pour entrer au classement.</>
            ) : (
              <>
                <span className="texte-or font-display text-[17px]">{moi.rang}<sup>e</sup></span> sur{' '}
                {moi.participants} participants · {moi.equipe}{' '}
                {moi.rangEquipe !== null && (
                  <>
                    au <span className="texte-or">{moi.rangEquipe}<sup>e</sup></span> rang des {moi.equipes} équipes
                  </>
                )}
              </>
            )}
          </div>

          <div>
            <p className="mb-3 font-display text-[11.5px] uppercase tracking-[0.28em] text-or/85">
              Badges
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {BADGES.map((badge, i) => {
                const obtenu = moi.badges.includes(badge.cle);
                return (
                  <motion.div
                    key={badge.cle}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={reduced ? { duration: 0.2 } : { ...SPRING.pop, delay: i * 0.035 }}
                    className={`rounded-[14px] border px-3 py-3 ${
                      obtenu ? 'border-or/45 bg-or/10' : 'border-neige/[0.08] bg-neige/[0.02]'
                    }`}
                  >
                    <p className={`text-[13.5px] ${obtenu ? 'texte-or font-display text-[15px]' : 'text-givre'}`}>
                      {badge.nom}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-tight text-givre/80">{badge.condition}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (onglet === 'individuel') {
      if (classement.individuel.length === 0) {
        return (
          <p className="py-10 text-center text-[15px] text-givre">
            Personne n&apos;a encore validé de case.
          </p>
        );
      }
      return (
        <div className="flex flex-col gap-2">
          {classement.individuel.map((l, i) => (
            <Rangee
              key={`${l.rang}-${l.displayName}`}
              rang={l.rang}
              titre={l.displayName}
              detail={`${l.equipe} · ${l.portes} porte${l.portes > 1 ? 's' : ''}`}
              valeur={String(l.total)}
              moi={l.moi}
              delai={Math.min(i * 0.028, 0.5)}
              reduced={reduced}
            />
          ))}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-2">
        <p className="mb-1 text-[12.5px] leading-relaxed text-givre">
          Les équipes se classent à la moyenne par membre. Une grande équipe ne gagne pas
          parce qu&apos;elle est grande.
        </p>
        {classement.equipes.map((l, i) => (
          <Rangee
            key={l.equipe}
            rang={l.rang}
            titre={l.equipe}
            detail={`${l.membres} participant${l.membres > 1 ? 's' : ''} · ${l.total} points au total`}
            valeur={String(l.moyenne)}
            moi={l.moi}
            delai={Math.min(i * 0.035, 0.4)}
            reduced={reduced}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <motion.div
        className="absolute inset-0 bg-nuit/75 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24 }}
        onClick={onClose}
      />

      <motion.div
        className="verre relative flex max-h-[92dvh] w-full max-w-[var(--largeur-colonne)] flex-col rounded-t-feuille sm:rounded-feuille"
        initial={{ y: reduced ? 0 : '18%', opacity: 0, scale: reduced ? 1 : 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: reduced ? 0 : '12%', opacity: 0, scale: reduced ? 1 : 0.98 }}
        transition={reduced ? { duration: 0.2 } : SPRING.sheet}
      >
        <div className="flex items-center justify-between px-6 pt-5">
          <p className="font-display text-[11.5px] uppercase tracking-[0.34em] text-or/85">
            Votre parcours
          </p>
          <motion.button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            whileTap={{ scale: 0.9 }}
            transition={SPRING.micro}
            className="-mr-2 grid h-10 w-10 place-items-center rounded-full text-neige/55 hover:text-neige"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
              <path d="M6 6 18 18M18 6 6 18" />
            </svg>
          </motion.button>
        </div>

        {/* Sélecteur d'onglet : le curseur glisse, il n'apparaît pas d'un bond. */}
        <div className="mx-6 mt-4 grid grid-cols-3 gap-1 rounded-[13px] border border-neige/10 bg-neige/[0.03] p-1">
          {ONGLETS.map((o) => (
            <button
              key={o.cle}
              type="button"
              onClick={() => setOnglet(o.cle)}
              aria-pressed={onglet === o.cle}
              className="relative min-h-[40px] rounded-[10px] px-1 text-[12.5px]"
            >
              {onglet === o.cle && (
                <motion.span
                  layoutId="onglet-actif"
                  className="absolute inset-0 rounded-[10px] border border-or/40 bg-or/12"
                  transition={reduced ? { duration: 0.15 } : SPRING.micro}
                />
              )}
              <span className={`relative ${onglet === o.cle ? 'text-neige' : 'text-givre'}`}>
                {o.nom}
              </span>
            </button>
          ))}
        </div>

        <div className="overflow-y-auto overscroll-contain px-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] pt-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={onglet}
              initial={{ opacity: 0, y: reduced ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduced ? 0 : -8 }}
              transition={{ duration: 0.2, ease: EASE.standard }}
            >
              {contenu()}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
