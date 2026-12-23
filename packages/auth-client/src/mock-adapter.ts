import type { AuthSession, UserRole } from '@nextcommerce/shared-types';
import { createSessionExpiry, DEFAULT_SESSION_LIFETIME_MS, isSessionExpired } from './session';
import type { AuthAdapter } from './types';

export interface MockAuthAdapterOptions {
  /** Session lifetime in milliseconds (clamped to <= 60 minutes). Defaults to 45 minutes. */
  sessionDurationMs?: number;
  /** Whether to start with an active dev session. Defaults to false for security. */
  startAuthenticated?: boolean;
}

function buildMockSession(role: UserRole, durationMs: number): AuthSession {
  return {
    user: {
      id: `dev-${role}-001`,
      email: `${role}@nextcommerce.in`,
      name: `Demo ${role.charAt(0).toUpperCase() + role.slice(1)}`,
      role,
    },
    expiresAt: createSessionExpiry(durationMs),
    isAuthenticated: true,
  };
}

/**
 * Development-only mock authentication adapter.
 * Production builds must use a BFF OAuth 2.0 / OIDC HttpOnly cookie adapter.
 * Never stores tokens in localStorage or sessionStorage, and enforces session expiry.
 */
export function createMockAuthAdapter(
  defaultRole: UserRole = 'customer',
  options: MockAuthAdapterOptions = {},
): AuthAdapter {
  const { sessionDurationMs = DEFAULT_SESSION_LIFETIME_MS, startAuthenticated = false } = options;
  let activeSession: AuthSession | null = startAuthenticated
    ? buildMockSession(defaultRole, sessionDurationMs)
    : null;

  return {
    async getSession(): Promise<AuthSession | null> {
      if (!activeSession || isSessionExpired(activeSession)) {
        activeSession = null;
        return null;
      }
      return activeSession;
    },
    async login(): Promise<void> {
      activeSession = buildMockSession(defaultRole, sessionDurationMs);
    },
    async logout(): Promise<void> {
      activeSession = null;
    },
  };
}
