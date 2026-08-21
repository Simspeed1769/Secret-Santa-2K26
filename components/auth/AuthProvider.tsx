'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase/client';

interface AuthApi {
  user: User | null;
  /** Revendication signee dans le jeton, jamais un champ que le client pourrait ecrire.
   *  Ne sert qu a montrer ou cacher des commandes : le serveur revérifie toujours. */
  admin: boolean;
  /** Vrai tant que Firebase n'a pas restauré la session : évite un flash de l'écran de connexion. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

/** Traduit les codes Firebase en français, sans révéler si l'adresse existe. */
export function messageErreur(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Cette adresse e-mail ne semble pas valide.';
    case 'auth/user-disabled':
      return 'Ce compte a été désactivé. Contactez votre référent interne.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Patientez une minute avant de réessayer.';
    case 'auth/network-request-failed':
      return 'Connexion impossible. Vérifiez votre réseau.';
    default:
      return 'Adresse e-mail ou mot de passe incorrect.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(getFirebaseAuth(), (next) => {
      setUser(next);
      setLoading(false);
      if (!next) {
        setAdmin(false);
        return;
      }
      // La revendication est lue dans le jeton deja verifie par Firebase.
      void next
        .getIdTokenResult()
        .then((jeton) => setAdmin(jeton.claims.admin === true))
        .catch(() => setAdmin(false));
    });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
  }, []);

  const logout = useCallback(async () => {
    await signOut(getFirebaseAuth());
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
  }, []);

  const value = useMemo<AuthApi>(
    () => ({ user, admin, loading, signIn, logout, resetPassword }),
    [user, admin, loading, signIn, logout, resetPassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans un <AuthProvider>');
  return ctx;
}
