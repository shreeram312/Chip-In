import type { AuthResponse, User } from '@repo/shared';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api';
import { unregisterFromPush } from '@/lib/push';
import { forgetSavedData } from '@/lib/query-client';
import { clearSession, loadSession, saveSession } from '@/lib/session-storage';

type AuthContextValue = {
  /** The logged-in person, or null when logged out. */
  user: User | null;
  /** True until the saved login has been read from the phone. */
  isLoading: boolean;
  signIn: (auth: AuthResponse) => void;
  signOut: () => void;
  /** Replaces the logged-in person's details after they change, e.g. a new avatar. */
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const user = session?.user ?? null;

  function signIn(auth: AuthResponse) {
    setAuthToken(auth.token);
    setSession(auth);
    void saveSession(JSON.stringify(auth));
  }

  function updateUser(next: User) {
    setSession((current) => {
      if (!current) return current;
      const updated = { ...current, user: next };
      void saveSession(JSON.stringify(updated));
      return updated;
    });
  }

  function signOut() {
    // Stop this phone's notifications first, while the login is still valid.
    void unregisterFromPush();
    setAuthToken(null);
    setSession(null);
    // Drop everything the previous person loaded, in memory and saved on the
    // phone, so the next login starts clean.
    void forgetSavedData();
    void clearSession();
  }

  useEffect(() => {
    let cancelled = false;
    loadSession()
      .then((saved) => {
        if (cancelled || !saved) return;
        const auth = JSON.parse(saved) as AuthResponse;
        setAuthToken(auth.token);
        setSession(auth);
        // Check the saved login is still good and pick up any changes (a new
        // avatar chosen on another phone). If the server says the login is not
        // valid, the 401 logs the person out; being offline changes nothing.
        api<User>('/auth/me')
          .then((fresh) => {
            if (!cancelled) updateUser(fresh);
          })
          .catch(() => {});
      })
      .catch(() => {
        // An unreadable saved login is the same as no login.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(signOut);
    return () => setUnauthorizedHandler(null);
  });

  return (
    <AuthContext value={{ user, isLoading, signIn, signOut, updateUser }}>{children}</AuthContext>
  );
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** The logged-in person. Only for screens behind the login guard. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('This screen needs a logged-in user');
  return user;
}
