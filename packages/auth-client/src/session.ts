import type { AuthSession } from '@nextcommerce/shared-types';

/** Minimum allowed session lifetime (30 minutes). */
export const MIN_SESSION_LIFETIME_MS = 30 * 60 * 1000;

/** Default session lifetime (45 minutes — within the 30–60 minute policy). */
export const DEFAULT_SESSION_LIFETIME_MS = 45 * 60 * 1000;

/** Maximum allowed session lifetime (60 minutes hard cap). */
export const MAX_SESSION_LIFETIME_MS = 60 * 60 * 1000;

/**
 * Clamps a session duration to the configured security policy ceiling (<= 60 minutes).
 */
export function resolveSessionLifetimeMs(durationMs: number = DEFAULT_SESSION_LIFETIME_MS): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return DEFAULT_SESSION_LIFETIME_MS;
  }
  return Math.min(durationMs, MAX_SESSION_LIFETIME_MS);
}

/**
 * Computes an ISO-8601 expiration timestamp starting from `nowMs`,
 * never exceeding `MAX_SESSION_LIFETIME_MS`.
 */
export function createSessionExpiry(
  durationMs: number = DEFAULT_SESSION_LIFETIME_MS,
  nowMs: number = Date.now(),
): string {
  return new Date(nowMs + resolveSessionLifetimeMs(durationMs)).toISOString();
}

/**
 * Parses an ISO expiry string into epoch milliseconds, returning `null` if invalid.
 */
export function parseExpiryMs(expiresAt?: string | null): number | null {
  if (!expiresAt) return null;
  const parsed = Date.parse(expiresAt);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Clamps an external expiry timestamp (e.g. from backend JWT `exp`) so that
 * no session can ever remain active longer than `maxLifetimeMs` from `nowMs`.
 */
export function clampSessionExpiry(
  expiresAt?: string | null,
  maxLifetimeMs: number = DEFAULT_SESSION_LIFETIME_MS,
  nowMs: number = Date.now(),
): string {
  const maxExpiryMs = nowMs + resolveSessionLifetimeMs(maxLifetimeMs);
  const candidateMs = parseExpiryMs(expiresAt);
  if (candidateMs === null) {
    return new Date(maxExpiryMs).toISOString();
  }
  return new Date(Math.min(candidateMs, maxExpiryMs)).toISOString();
}

/**
 * Returns remaining session lifetime in milliseconds, or `0` if missing,
 * unauthenticated, invalid, or already expired.
 */
export function getSessionRemainingMs(
  session: AuthSession | null | undefined,
  nowMs: number = Date.now(),
): number {
  if (!session?.isAuthenticated) {
    return 0;
  }
  const expiresMs = parseExpiryMs(session.expiresAt);
  if (expiresMs === null) {
    return 0;
  }
  return Math.max(0, expiresMs - nowMs);
}

/**
 * Returns `true` when the session is absent, unauthenticated, has an invalid
 * expiration timestamp, or has passed its expiration time.
 */
export function isSessionExpired(
  session: AuthSession | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  return getSessionRemainingMs(session, nowMs) <= 0;
}

/**
 * Clears a non-HttpOnly cookie on the current document path.
 * HttpOnly cookies must be cleared by the backend/BFF logout endpoint.
 */
export function clearCookie(name: string): void {
  if (typeof document === 'undefined') {
    return;
  }
  const encoded = encodeURIComponent(name);
  document.cookie = `${encoded}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
}
