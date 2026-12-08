import type { AuthResponse, User } from '@repo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api';
import { clearSession, loadSession, saveSession } from '@/lib/session-storage';

type AuthContextValue = {
  /** The logged-in person, or null when logged out. */
  user: User | null;
  /** True until the saved login has been read from the phone. */
  isLoading: boolean;
  signIn: (auth: AuthResponse) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  function signIn(auth: AuthResponse) {
    setAuthToken(auth.token);
    setUser(auth.user);
    void saveSession(JSON.stringify(auth));
  }

  function signOut() {
    setAuthToken(null);
    setUser(null);
    // Drop everything the previous person loaded so the next login starts clean.
    queryClient.clear();
    void clearSession();
  }

  useEffect(() => {
    let cancelled = false;
    loadSession()
      .then((saved) => {
        if (cancelled || !saved) return;
        const auth = JSON.parse(saved) as AuthResponse;
        setAuthToken(auth.token);
        setUser(auth.user);
        // Check the saved login is still good. If the server says it is not, the
        // 401 logs the person out; being offline just leaves them logged in.
        api('/auth/me').catch(() => {});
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

  return <AuthContext value={{ user, isLoading, signIn, signOut }}>{children}</AuthContext>;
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
