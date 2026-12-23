'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { publish, subscribe } from '@nextcommerce/event-bus';
import type { AuthSession, AuthUser } from '@nextcommerce/shared-types';
import { getSessionRemainingMs, isSessionExpired } from './session';
import type { AuthAdapter } from './types';

export interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (redirectTo?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  adapter: AuthAdapter;
  initialSession?: AuthSession | null;
  /** Called when an authenticated session expires or is invalidated by the backend. */
  onSessionExpired?: () => void;
  children: ReactNode;
}

export function AuthProvider({
  adapter,
  initialSession = null,
  onSessionExpired,
  children,
}: AuthProviderProps) {
  const validInitialSession =
    initialSession && !isSessionExpired(initialSession) ? initialSession : null;
  const [session, setSession] = useState<AuthSession | null>(validInitialSession);
  const [isLoading, setIsLoading] = useState<boolean>(validInitialSession === null);

  const sessionRef = useRef<AuthSession | null>(validInitialSession);
  sessionRef.current = session;

  const isExpiringRef = useRef(false);

  const onSessionExpiredRef = useRef(onSessionExpired);
  onSessionExpiredRef.current = onSessionExpired;

  const expireSession = useCallback(async () => {
    if (isExpiringRef.current) return;
    isExpiringRef.current = true;
    try {
      setSession(null);
      sessionRef.current = null;
      await adapter.logout().catch(() => {});
      publish('user:logged-out', { reason: 'session-expired' });
      onSessionExpiredRef.current?.();
    } finally {
      isExpiringRef.current = false;
    }
  }, [adapter]);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const nextSession = await adapter.getSession();
      if (!nextSession || isSessionExpired(nextSession)) {
        const wasAuthenticated = Boolean(sessionRef.current?.isAuthenticated);
        setSession(null);
        sessionRef.current = null;
        if (wasAuthenticated || nextSession) {
          await adapter.logout().catch(() => {});
          publish('user:logged-out', { reason: 'session-expired' });
          onSessionExpiredRef.current?.();
        }
        return;
      }

      setSession(nextSession);
      sessionRef.current = nextSession;
      publish('user:authenticated', {
        userId: nextSession.user.id,
        role: nextSession.user.role,
      });
    } catch {
      const wasAuthenticated = Boolean(sessionRef.current?.isAuthenticated);
      setSession(null);
      sessionRef.current = null;
      if (wasAuthenticated) {
        publish('user:logged-out', { reason: 'session-expired' });
        onSessionExpiredRef.current?.();
      }
    } finally {
      setIsLoading(false);
    }
  }, [adapter]);

  useEffect(() => {
    if (validInitialSession === null) {
      void refreshSession();
    }
  }, [validInitialSession, refreshSession]);

  // Automatically expire active session exactly when `expiresAt` is reached
  useEffect(() => {
    if (!session?.isAuthenticated) {
      return;
    }

    const remainingMs = getSessionRemainingMs(session);
    if (remainingMs <= 0) {
      void expireSession();
      return;
    }

    const timer = window.setTimeout(() => {
      void expireSession();
    }, remainingMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [session, expireSession]);

  // Re-validate session expiration whenever the user returns to the tab/window
  useEffect(() => {
    function handleVisibilityOrFocus() {
      if (document.visibilityState === 'hidden') return;
      const current = sessionRef.current;
      if (current?.isAuthenticated && isSessionExpired(current)) {
        void expireSession();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [expireSession]);

  // Synchronize auth state when API client reports a 401 session expiration
  useEffect(() => {
    const unsubscribe = subscribe('user:logged-out', (detail) => {
      if (detail.reason === 'session-expired' && sessionRef.current?.isAuthenticated) {
        setSession(null);
        sessionRef.current = null;
        onSessionExpiredRef.current?.();
      }
    });
    return unsubscribe;
  }, []);

  const login = useCallback(
    async (redirectTo?: string) => {
      await adapter.login(redirectTo);
      await refreshSession();
    },
    [adapter, refreshSession],
  );

  const logout = useCallback(async () => {
    setSession(null);
    sessionRef.current = null;
    await adapter.logout().catch(() => {});
    publish('user:logged-out', { reason: 'manual' });
  }, [adapter]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.isAuthenticated && !isSessionExpired(session)),
      isLoading,
      login,
      logout,
      refreshSession,
    }),
    [session, isLoading, login, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
