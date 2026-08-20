'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import IntroSequence from '@/components/intro/IntroSequence';
import LoginScreen from '@/components/auth/LoginScreen';
import Calendar from '@/components/calendar/Calendar';
import DevPanel from '@/components/ui/DevPanel';
import { useAuth } from '@/components/auth/AuthProvider';

/** Orchestrateur des trois écrans : intro → connexion → calendrier.
 *
 *  L'intro est jouée une seule fois par session (sessionStorage) : revenir le
 *  lendemain la rejoue, changer d'onglet dans la journée non. */

const CLE_INTRO = 'forsides.intro.vue';

export default function Page() {
  const { user, loading } = useAuth();
  // `null` = on ne sait pas encore : on ne rend rien plutôt que de risquer un flash.
  const [intro, setIntro] = useState<boolean | null>(null);

  useEffect(() => {
    let vue = false;
    try {
      vue = sessionStorage.getItem(CLE_INTRO) === '1';
    } catch {
      /* stockage indisponible : l'intro se rejouera, sans gravité */
    }
    setIntro(!vue);
  }, []);

  const terminerIntro = () => {
    try {
      sessionStorage.setItem(CLE_INTRO, '1');
    } catch {
      /* ignoré */
    }
    setIntro(false);
  };

  return (
    <main className="relative z-10 min-h-dvh">
      <AnimatePresence>
        {intro === true && <IntroSequence key="intro" onDone={terminerIntro} />}
      </AnimatePresence>

      {intro === false && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
          {user ? <Calendar /> : <LoginScreen />}
        </motion.div>
      )}

      <DevPanel />
    </main>
  );
}
