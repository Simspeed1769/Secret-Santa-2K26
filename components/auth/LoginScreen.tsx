'use client';

import Image from 'next/image';
import { useCallback, useEffect, useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { messageErreur, useAuth } from '@/components/auth/AuthProvider';
import Colonne from '@/components/ui/Colonne';
import { useAudio } from '@/lib/audio/AudioProvider';
import { haptic } from '@/lib/haptics';
import { EASE, SPRING } from '@/lib/motion';

/** Écran de connexion.
 *
 *  Une seule coquille de verre, trois vues qui s'y succèdent : connexion, demande de
 *  réinitialisation, confirmation. Pas d'inscription — les comptes sont créés en amont.
 *
 *  Le décor (ciel, neige, foyer) n'est pas ici : il vit dans <Scene>, monté une fois
 *  pour toute l'application. */

type Vue = 'connexion' | 'oubli' | 'envoye';
type Etat = 'repos' | 'envoi' | 'erreur';

const ATTENTE_RENVOI = 45;

function Champ({
  label,
  type,
  value,
  onChange,
  autoComplete,
  children,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  children?: React.ReactNode;
}) {
  const id = useId();
  const [focus, setFocus] = useState(false);
  const haut = focus || value.length > 0;

  return (
    <div className="relative">
      <motion.label
        htmlFor={id}
        className="pointer-events-none absolute left-4 origin-left text-neige/55"
        style={{ top: 18 }}
        animate={{
          y: haut ? -12 : 0,
          scale: haut ? 0.76 : 1,
          color: focus ? '#F0DCA8' : 'rgba(247,244,239,0.55)',
        }}
        transition={SPRING.micro}
      >
        {label}
      </motion.label>

      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        autoComplete={autoComplete}
        inputMode={type === 'email' ? 'email' : undefined}
        enterKeyHint={type === 'password' ? 'go' : 'next'}
        className="h-[58px] w-full rounded-[14px] border border-neige/12 bg-neige/5 px-4 pt-4 text-[16px] text-neige outline-none transition-colors focus:border-or/45"
      />

      {/* Liseré doré : une échelle horizontale, donc un simple transform. */}
      <motion.span
        aria-hidden
        className="absolute bottom-0 left-3 right-3 h-px origin-center bg-or"
        initial={false}
        animate={{ scaleX: focus ? 1 : 0, opacity: focus ? 1 : 0 }}
        transition={{ duration: 0.28, ease: EASE.standard }}
      />

      {children}
    </div>
  );
}

function Bouton({
  children,
  occupe = false,
  type = 'button',
  disabled = false,
  onClick,
  or = false,
}: {
  children: React.ReactNode;
  occupe?: boolean;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
  /** Sur le rouge plein de l'accueil, un bouton rouge disparaît : il passe en or. */
  or?: boolean;
}) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      transition={SPRING.micro}
      className={`relative h-[54px] w-full overflow-hidden rounded-[14px] bg-linear-to-b font-semibold tracking-wide disabled:opacity-70 ${
        or ? 'from-or-clair to-or text-bordeaux' : 'from-rouge-clair to-rouge text-neige'
      }`}
    >
      <span className={occupe ? 'opacity-0' : 'opacity-100'}>{children}</span>
      {occupe && (
        <span aria-hidden className="absolute inset-0 grid place-items-center">
          <motion.span
            className="block h-5 w-5 rounded-full border-2 border-neige/35 border-t-neige"
            animate={{ rotate: 360 }}
            transition={{ duration: 0.75, repeat: Infinity, ease: 'linear' }}
          />
        </span>
      )}
    </motion.button>
  );
}

/** `encastre` : la carte seule, sans plein écran ni pied de page — l'accueil
 *  défilant porte déjà les deux. */
export default function LoginScreen({ encastre = false }: { encastre?: boolean } = {}) {
  const { signIn, resetPassword } = useAuth();
  const { play } = useAudio();
  const reduced = useReducedMotion();

  const [vue, setVue] = useState<Vue>('connexion');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [visible, setVisible] = useState(false);
  const [etat, setEtat] = useState<Etat>('repos');
  const [message, setMessage] = useState<string | null>(null);
  const [compteARebours, setCompteARebours] = useState(0);

  useEffect(() => {
    if (compteARebours <= 0) return;
    const id = window.setTimeout(() => setCompteARebours((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [compteARebours]);

  const changerVue = useCallback((suivante: Vue) => {
    setMessage(null);
    setEtat('repos');
    setVue(suivante);
    haptic('tap');
  }, []);

  const connecter = async (event: React.FormEvent) => {
    event.preventDefault();
    if (etat === 'envoi') return;

    setEtat('envoi');
    setMessage(null);
    play('tap');

    try {
      await signIn(email, motDePasse);
      haptic('success');
      // Pas de setEtat : le composant est démonté par le changement de session.
    } catch (error) {
      setMessage(messageErreur((error as { code?: string }).code ?? ''));
      setEtat('erreur');
      play('wrong');
      haptic('error');
    }
  };

  const envoyerLien = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (etat === 'envoi' || compteARebours > 0) return;

    if (!/.+@.+\..+/.test(email.trim())) {
      setMessage('Renseignez une adresse e-mail valide.');
      setEtat('erreur');
      play('wrong');
      return;
    }

    setEtat('envoi');
    try {
      await resetPassword(email);
    } catch {
      // On ne révèle jamais si un compte existe pour cette adresse.
    }
    setEtat('repos');
    setCompteARebours(ATTENTE_RENVOI);
    setVue('envoye');
    play('reveal');
    haptic('success');
  };

  const transition = reduced
    ? { duration: 0.18 }
    : { duration: 0.32, ease: EASE.standard };

  const glissement = (sens: number) => ({
    initial: { opacity: 0, x: reduced ? 0 : sens * 24 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: reduced ? 0 : sens * -24 },
  });

  const entree = encastre
    ? { initial: { opacity: 0, y: reduced ? 0 : 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.2 } }
    : { initial: { opacity: 0, y: reduced ? 0 : 28, scale: reduced ? 1 : 0.97 }, animate: { opacity: 1, y: 0, scale: 1 } };

  return (
    <div className={encastre ? 'relative' : 'relative flex min-h-dvh flex-col'}>
      <div className={encastre ? '' : 'flex flex-1 flex-col items-center justify-center py-10'}>
        <Colonne>
          <motion.div
            {...entree}
            transition={reduced ? { duration: 0.25 } : { ...SPRING.sheet, delay: encastre ? 0 : 0.05 }}
          >
            <div className="mb-7 text-center">
              {/* Sur le rouge plein, l'or moyen tombe sous le seuil de contraste :
                  l'accent monte d'un cran vers l'or clair. */}
              <p
                className={`font-display text-[12px] uppercase tracking-[0.42em] ${
                  encastre ? 'text-or-clair/90' : 'text-or/85'
                }`}
              >
                {encastre ? 'Rendez-vous en décembre' : 'Décembre chez Forsides'}
              </p>
              <h1 className="mt-3 font-display text-[32px] leading-tight text-neige">
                Vingt-quatre portes
                <br />
                <span className={encastre ? 'text-or-clair' : 'texte-or'}>vous attendent</span>
              </h1>
            </div>

            <motion.div
              className="verre overflow-hidden rounded-[28px] p-6"
              animate={etat === 'erreur' && !reduced ? { x: [0, -9, 8, -6, 4, 0] } : { x: 0 }}
              transition={{ duration: 0.42, ease: EASE.standard }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {/* ------------------------------------------------- connexion --- */}
                {vue === 'connexion' && (
                  <motion.form
                    key="connexion"
                    onSubmit={connecter}
                    className="flex flex-col gap-4"
                    {...glissement(1)}
                    transition={transition}
                  >
                    <Champ
                      label="Adresse e-mail"
                      type="email"
                      value={email}
                      onChange={setEmail}
                      autoComplete="email"
                    />

                    <Champ
                      label="Mot de passe"
                      type={visible ? 'text' : 'password'}
                      value={motDePasse}
                      onChange={setMotDePasse}
                      autoComplete="current-password"
                    >
                      <button
                        type="button"
                        onClick={() => setVisible((v) => !v)}
                        aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-neige/50 hover:text-neige"
                      >
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
                          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
                          <circle cx="12" cy="12" r="3.2" />
                          {!visible && <path d="m4 20 16-16" />}
                        </svg>
                      </button>
                    </Champ>

                    {message && (
                      <p role="status" className="px-1 text-[13.5px] leading-snug text-rouge-clair">
                        {message}
                      </p>
                    )}

                    <Bouton type="submit" or={encastre} disabled={etat === 'envoi'} occupe={etat === 'envoi'}>
                      Ouvrir le calendrier
                    </Bouton>

                    <button
                      type="button"
                      onClick={() => changerVue('oubli')}
                      className="mx-auto min-h-[44px] px-2 text-[13.5px] text-neige/55 underline-offset-4 hover:text-neige hover:underline"
                    >
                      Mot de passe oublié ?
                    </button>
                  </motion.form>
                )}

                {/* ----------------------------------------------------- oubli --- */}
                {vue === 'oubli' && (
                  <motion.form
                    key="oubli"
                    onSubmit={envoyerLien}
                    className="flex flex-col gap-4"
                    {...glissement(-1)}
                    transition={transition}
                  >
                    <div>
                      <h2 className="font-display text-[22px] leading-tight text-neige">
                        Réinitialiser votre mot de passe
                      </h2>
                      <p className="mt-2 text-[14px] leading-relaxed text-givre">
                        Indiquez l&apos;adresse professionnelle avec laquelle vous avez été inscrit.
                        Vous recevrez un lien valable une heure.
                      </p>
                    </div>

                    <Champ
                      label="Adresse e-mail"
                      type="email"
                      value={email}
                      onChange={setEmail}
                      autoComplete="email"
                    />

                    {message && (
                      <p role="status" className="px-1 text-[13.5px] leading-snug text-rouge-clair">
                        {message}
                      </p>
                    )}

                    <Bouton type="submit" or={encastre} disabled={etat === 'envoi'} occupe={etat === 'envoi'}>
                      Envoyer le lien
                    </Bouton>

                    <button
                      type="button"
                      onClick={() => changerVue('connexion')}
                      className="mx-auto min-h-[44px] px-2 text-[13.5px] text-neige/55 underline-offset-4 hover:text-neige hover:underline"
                    >
                      Retour à la connexion
                    </button>
                  </motion.form>
                )}

                {/* --------------------------------------------------- envoyé --- */}
                {vue === 'envoye' && (
                  <motion.div
                    key="envoye"
                    className="flex flex-col gap-4 text-center"
                    {...glissement(-1)}
                    transition={transition}
                  >
                    <motion.span
                      className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-or/40 text-or"
                      initial={reduced ? {} : { scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={SPRING.pop}
                    >
                      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 7.5 12 13l9-5.5" />
                        <rect x="3" y="5" width="18" height="14" rx="2.5" />
                      </svg>
                    </motion.span>

                    <div>
                      <h2 className="font-display text-[22px] leading-tight text-neige">
                        Vérifiez votre messagerie
                      </h2>
                      <p className="mt-2 text-[14px] leading-relaxed text-givre">
                        Si un compte est associé à <span className="text-neige">{email.trim()}</span>,
                        un lien de réinitialisation vient d&apos;y être envoyé. Pensez à regarder
                        dans les indésirables.
                      </p>
                    </div>

                    <Bouton
                      type="button"
                      onClick={() => void envoyerLien()}
                      disabled={compteARebours > 0 || etat === 'envoi'}
                      occupe={etat === 'envoi'}
                    >
                      {compteARebours > 0 ? `Renvoyer dans ${compteARebours} s` : 'Renvoyer le lien'}
                    </Bouton>

                    <button
                      type="button"
                      onClick={() => changerVue('connexion')}
                      className="mx-auto min-h-[44px] px-2 text-[13.5px] text-neige/55 underline-offset-4 hover:text-neige hover:underline"
                    >
                      Retour à la connexion
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        </Colonne>
      </div>

      {/* Pied de page : la marque, sobrement. Le logo est posé sur une plaque neige —
          la typographie bordeaux du wordmark serait illisible sur le fond nocturne.
          Encastré, l'accueil porte déjà le sien. */}
      {!encastre && (
      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.6 }}
        className="relative pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)]"
      >
        <Colonne className="flex flex-col items-center gap-3 text-center">
          <span className="rounded-[10px] bg-neige/90 px-3 py-2">
            <Image
              src="/Logo.png"
              alt="Forsides"
              width={100}
              height={37}
              style={{ height: 'auto' }}
              className="w-[100px]"
            />
          </span>
          <p className="max-w-[34ch] text-[12.5px] leading-relaxed text-givre/75">
            Cabinet de conseil en actuariat indépendant, fondé en 2012.
            <br />
            France · Belgique · Luxembourg · Afrique
          </p>
        </Colonne>
      </motion.footer>
      )}
    </div>
  );
}
