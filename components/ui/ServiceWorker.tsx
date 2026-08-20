'use client';

import { useEffect } from 'react';

/** Enregistrement du service worker — production uniquement.
 *  En développement, un SW actif transforme chaque rechargement en enquête. */

export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* installation impossible : l'application fonctionne sans, simplement sans hors-ligne */
      });
    };

    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }, []);

  return null;
}
