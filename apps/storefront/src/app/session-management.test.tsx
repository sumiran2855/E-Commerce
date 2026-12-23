import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, createMockAuthAdapter } from '@nextcommerce/auth-client';
import { publish } from '@nextcommerce/event-bus';
import {
  LOGIN_REMINDER_INTERVAL_MS,
  LoginReminderModal,
} from '@/components/auth/login-reminder-modal';
import {
  clearAuthCookies,
  extractJwtExpiryIso,
  getGatewayAccessToken,
  getGatewaySessionExpiresAt,
  setGatewayAccessToken,
} from '@/lib/api-gateway';
import { useMarketplaceStore } from '@/store/marketplace-store';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let currentPathname = '/';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock, back: vi.fn() }),
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(),
}));

describe('Session management and login reminder', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    currentPathname = '/';
    pushMock.mockClear();
    replaceMock.mockClear();
    setGatewayAccessToken(null);
    useMarketplaceStore.getState().clearAuthSession();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    clearAuthCookies();
  });

  it('never persists customerProfile or sessionExpiresAt in localStorage', () => {
    useMarketplaceStore.getState().setCustomerProfile({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      rewardsPoints: 450,
      tier: 'DMarket Plus',
    });

    const raw = window.localStorage.getItem('nextcommerce-marketplace-v1');
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!) as { state: Record<string, unknown> };
    expect(parsed.state.customerProfile).toBeUndefined();
    expect(parsed.state.sessionExpiresAt).toBeUndefined();
  });

  it('strips legacy persisted customerProfile on rehydration', async () => {
    window.localStorage.setItem(
      'nextcommerce-marketplace-v1',
      JSON.stringify({
        state: {
          cartItems: [],
          savedForLaterIds: [],
          wishlistIds: [],
          recentlyViewedIds: [],
          customerProfile: {
            name: 'Stale User From 3 Days Ago',
            email: 'stale@example.com',
            rewardsPoints: 999,
            tier: 'DMarket Plus',
          },
        },
        version: 0,
      }),
    );

    await useMarketplaceStore.persist.rehydrate();
    expect(useMarketplaceStore.getState().customerProfile).toBeNull();
    expect(useMarketplaceStore.getState().sessionExpiresAt).toBeNull();
  });

  it('caps JWT expiry to configured max lifetime and clears expired tokens', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const farFuturePayload = btoa(JSON.stringify({ exp: nowSec + 3 * 24 * 60 * 60 }));
    const fakeFarFutureJwt = `header.${farFuturePayload}.sig`;

    expect(extractJwtExpiryIso(fakeFarFutureJwt)).not.toBeNull();
    setGatewayAccessToken(fakeFarFutureJwt);
    const expiryIso = getGatewaySessionExpiresAt();
    expect(expiryIso).not.toBeNull();
    // Must be capped to <= 60 minutes from now
    expect(Date.parse(expiryIso!) - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
    expect(getGatewayAccessToken()).toBe(fakeFarFutureJwt);

    // Advance past 45 minutes — token auto-clears
    vi.advanceTimersByTime(46 * 60 * 1000);
    expect(getGatewayAccessToken()).toBeNull();
  });

  it('automatically logs out and calls onSessionExpired when session expires', async () => {
    const onSessionExpired = vi.fn();
    const adapter = createMockAuthAdapter('customer', {
      sessionDurationMs: 1000,
      startAuthenticated: true,
    });

    render(
      <AuthProvider adapter={adapter} onSessionExpired={onSessionExpired}>
        <div>Protected Content</div>
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      vi.advanceTimersByTime(1500);
      await Promise.resolve();
    });

    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect(await adapter.getSession()).toBeNull();
  });

  it('shows login reminder modal periodically for unauthenticated users and resets on dismiss', async () => {
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: false });

    render(
      <AuthProvider adapter={adapter}>
        <div>Public Catalog</div>
        <LoginReminderModal intervalMs={LOGIN_REMINDER_INTERVAL_MS} />
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    // Not shown immediately
    expect(screen.queryByText('Sign in for the best DMarket experience')).not.toBeInTheDocument();

    // Appears after 90 seconds
    await act(async () => {
      vi.advanceTimersByTime(LOGIN_REMINDER_INTERVAL_MS);
    });
    expect(screen.getByText('Sign in for the best DMarket experience')).toBeInTheDocument();

    // Dismissing hides modal and does not re-open immediately
    fireEvent.click(screen.getByRole('button', { name: 'Continue browsing as guest' }));
    expect(screen.queryByText('Sign in for the best DMarket experience')).not.toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(LOGIN_REMINDER_INTERVAL_MS - 1000);
    });
    expect(screen.queryByText('Sign in for the best DMarket experience')).not.toBeInTheDocument();

    // Re-appears after another full interval
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('Sign in for the best DMarket experience')).toBeInTheDocument();
  });

  it('never shows login reminder modal to authenticated users', async () => {
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: true });

    render(
      <AuthProvider adapter={adapter}>
        <div>Authenticated App</div>
        <LoginReminderModal intervalMs={1000} />
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText('Sign in for the best DMarket experience')).not.toBeInTheDocument();
  });

  it('suppresses login reminder modal on auth pages like /login', async () => {
    currentPathname = '/login';
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: false });

    render(
      <AuthProvider adapter={adapter}>
        <LoginReminderModal intervalMs={1000} />
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText('Sign in for the best DMarket experience')).not.toBeInTheDocument();
  });

  it('clears AuthProvider session when user:logged-out session-expired event fires', async () => {
    const onSessionExpired = vi.fn();
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: true });

    render(
      <AuthProvider adapter={adapter} onSessionExpired={onSessionExpired}>
        <div>App</div>
      </AuthProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      publish('user:logged-out', { reason: 'session-expired' });
      await Promise.resolve();
    });

    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });
});
