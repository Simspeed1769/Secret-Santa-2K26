'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { initMuteFromStorage, play, setMuted as setEngineMuted, unlockAudio, type SoundName } from './engine';

interface AudioApi {
  muted: boolean;
  toggleMute: () => void;
  play: (name: SoundName) => void;
}

const AudioContext = createContext<AudioApi | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(initMuteFromStorage());

    // Les navigateurs mobiles n'autorisent le son qu'après une interaction réelle.
    // On s'accroche au premier geste, quel qu'il soit, puis on se retire.
    const unlock = () => unlockAudio();
    const opts = { once: true, passive: true } as const;
    window.addEventListener('pointerdown', unlock, opts);
    window.addEventListener('keydown', unlock, opts);
    window.addEventListener('touchend', unlock, opts);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchend', unlock);
    };
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((current) => {
      const next = !current;
      setEngineMuted(next);
      if (!next) unlockAudio();
      return next;
    });
  }, []);

  const value = useMemo<AudioApi>(() => ({ muted, toggleMute, play }), [muted, toggleMute]);

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}

export function useAudio(): AudioApi {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio doit être utilisé dans un <AudioProvider>');
  return ctx;
}
