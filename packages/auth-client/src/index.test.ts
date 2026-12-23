import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SESSION_LIFETIME_MS,
  MAX_SESSION_LIFETIME_MS,
  clampSessionExpiry,
  createMockAuthAdapter,
  createSessionExpiry,
  getNavigationForRole,
  getSessionRemainingMs,
  isSessionExpired,
} from './index';

describe('auth-client', () => {
  it('provides role-specific navigation', () => {
    expect(getNavigationForRole('customer').map((item) => item.label)).toContain('Orders');
    expect(getNavigationForRole('seller').map((item) => item.label)).toContain('Payouts');
    expect(getNavigationForRole('admin').map((item) => item.label)).toContain('Moderation');
  });

  it('defaults mock adapter to unauthenticated and supports login/logout lifecycle', async () => {
    const adapter = createMockAuthAdapter('customer');
    expect(await adapter.getSession()).toBeNull();

    await adapter.login();
    const session = await adapter.getSession();
    expect(session?.isAuthenticated).toBe(true);
    expect(session?.user.role).toBe('customer');

    await adapter.logout();
    expect(await adapter.getSession()).toBeNull();
  });

  it('expires mock adapter sessions automatically after configured lifetime', async () => {
    vi.useFakeTimers();
    try {
      const adapter = createMockAuthAdapter('customer', {
        sessionDurationMs: 30 * 60 * 1000,
        startAuthenticated: true,
      });

      expect((await adapter.getSession())?.isAuthenticated).toBe(true);

      // Advance 29 minutes — still active
      vi.advanceTimersByTime(29 * 60 * 1000);
      expect((await adapter.getSession())?.isAuthenticated).toBe(true);

      // Advance past 30 minutes — automatically expired and cleared
      vi.advanceTimersByTime(2 * 60 * 1000);
      expect(await adapter.getSession()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('clamps session expiry to the 60-minute security ceiling', () => {
    const now = Date.parse('2026-12-22T10:00:00.000Z');
    const threeDaysLater = new Date(now + 3 * 24 * 60 * 60 * 1000).toISOString();

    const clamped = clampSessionExpiry(threeDaysLater, MAX_SESSION_LIFETIME_MS, now);
    expect(Date.parse(clamped)).toBe(now + MAX_SESSION_LIFETIME_MS);

    const created = createSessionExpiry(5 * 60 * 60 * 1000, now);
    expect(Date.parse(created)).toBe(now + MAX_SESSION_LIFETIME_MS);

    const defaultCreated = createSessionExpiry(undefined, now);
    expect(Date.parse(defaultCreated)).toBe(now + DEFAULT_SESSION_LIFETIME_MS);
  });

  it('detects expired and invalid sessions accurately', () => {
    const now = Date.parse('2026-12-22T10:00:00.000Z');
    const baseUser = {
      id: 'u-1',
      email: 'user@example.com',
      name: 'User',
      role: 'customer' as const,
    };

    expect(isSessionExpired(null, now)).toBe(true);
    expect(
      isSessionExpired(
        {
          user: baseUser,
          expiresAt: new Date(now - 1000).toISOString(),
          isAuthenticated: true,
        },
        now,
      ),
    ).toBe(true);
    expect(
      isSessionExpired(
        {
          user: baseUser,
          expiresAt: 'invalid-date',
          isAuthenticated: true,
        },
        now,
      ),
    ).toBe(true);
    expect(
      getSessionRemainingMs(
        {
          user: baseUser,
          expiresAt: new Date(now + 10_000).toISOString(),
          isAuthenticated: true,
        },
        now,
      ),
    ).toBe(10_000);
  });
});
