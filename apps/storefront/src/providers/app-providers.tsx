'use client';

import { usePathname, useRouter } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  AuthProvider,
  clampSessionExpiry,
  DEFAULT_SESSION_LIFETIME_MS,
  parseExpiryMs,
  type AuthAdapter,
} from '@nextcommerce/auth-client';
import { subscribe } from '@nextcommerce/event-bus';
import type { AuthSession } from '@nextcommerce/shared-types';
import { Toaster, useToast } from '@nextcommerce/ui';
import { LoginReminderModal } from '@/components/auth/login-reminder-modal';
import {
  apiGateway,
  clearAuthCookies,
  getGatewayAccessToken,
  getGatewaySessionExpiresAt,
  setGatewayAccessToken,
} from '@/lib/api-gateway';
import { useStorefrontUiStore } from '@/lib/store';
import { useMarketplaceStore } from '@/store/marketplace-store';

const PROTECTED_ROUTE_PREFIXES = ['/account', '/orders', '/checkout'];

function isProtectedRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

let inFlightRefresh: Promise<AuthSession | null> | null = null;

function clearLocalAuthState(): void {
  setGatewayAccessToken(null);
  clearAuthCookies();
  useMarketplaceStore.getState().clearAuthSession();
}

function createStorefrontAuthAdapter(): AuthAdapter {
  return {
    async getSession(): Promise<AuthSession | null> {
      const store = useMarketplaceStore.getState();
      const accessToken = getGatewayAccessToken();
      const tokenExpiryIso = getGatewaySessionExpiresAt();
      const tokenExpiryMs = parseExpiryMs(tokenExpiryIso);

      // 1. Fast path: valid in-memory access token within configured expiry ceiling
      if (accessToken && tokenExpiryMs !== null && Date.now() < tokenExpiryMs) {
        if (store.customerProfile) {
          return {
            user: {
              id: 'cust-session',
              email: store.customerProfile.email,
              name: store.customerProfile.name,
              role: 'customer',
            },
            expiresAt: clampSessionExpiry(tokenExpiryIso, DEFAULT_SESSION_LIFETIME_MS),
            isAuthenticated: true,
          };
        }
      }

      // 2. Validate session with backend via HttpOnly refresh cookie (deduplicated)
      if (!inFlightRefresh) {
        inFlightRefresh = (async () => {
          try {
            const refreshed = await apiGateway.auth.refresh();
            const user = refreshed.data?.user;
            if (!user || !refreshed.data?.accessToken) {
              clearLocalAuthState();
              return null;
            }

            const expiresAt = clampSessionExpiry(
              getGatewaySessionExpiresAt(),
              DEFAULT_SESSION_LIFETIME_MS,
            );

            useMarketplaceStore.getState().setCustomerProfile(
              {
                name: user.name,
                email: user.email,
                rewardsPoints: useMarketplaceStore.getState().customerProfile?.rewardsPoints ?? 450,
                tier: useMarketplaceStore.getState().customerProfile?.tier ?? 'DMarket Plus',
              },
              expiresAt,
            );

            return {
              user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: (user.role as AuthSession['user']['role']) ?? 'customer',
              },
              expiresAt,
              isAuthenticated: true,
            };
          } catch {
            // Backend rejected or unreachable — never restore stale client-side profiles
            clearLocalAuthState();
            return null;
          } finally {
            inFlightRefresh = null;
          }
        })();
      }

      return inFlightRefresh;
    },

    async login(): Promise<void> {
      // Actual authentication is performed by auth.service.ts against the backend API.
      // This hook intentionally does not fabricate fallback/mock sessions.
    },

    async logout(): Promise<void> {
      try {
        await apiGateway.auth.logout();
      } catch {
        // Best-effort server logout even if gateway is unreachable
      } finally {
        clearLocalAuthState();
      }
    },
  };
}

const storefrontAuthAdapter = createStorefrontAuthAdapter();

function StorefrontAuthBoundary({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { notify } = useToast();

  const handleSessionExpired = useCallback(() => {
    clearLocalAuthState();
    notify({
      title: 'Session expired',
      description: 'Please sign in again to continue.',
    });
    if (isProtectedRoute(pathname)) {
      router.replace('/');
    }
  }, [notify, pathname, router]);

  return (
    <AuthProvider adapter={storefrontAuthAdapter} onSessionExpired={handleSessionExpired}>
      {children}
      <LoginReminderModal />
    </AuthProvider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const setCartBadgeCount = useStorefrontUiStore((s) => s.setCartBadgeCount);
  const setWishlistBadgeCount = useStorefrontUiStore((s) => s.setWishlistBadgeCount);

  useEffect(() => {
    const initialCartCount = useMarketplaceStore
      .getState()
      .cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const initialWishlistCount = useMarketplaceStore.getState().wishlistIds.length;
    setCartBadgeCount(initialCartCount);
    setWishlistBadgeCount(initialWishlistCount);

    const unsubCart = subscribe('cart:updated', (detail) => {
      setCartBadgeCount(detail.itemCount);
    });
    const unsubWishlist = subscribe('wishlist:updated', (detail) => {
      setWishlistBadgeCount(detail.itemCount);
    });

    return () => {
      unsubCart();
      unsubWishlist();
    };
  }, [setCartBadgeCount, setWishlistBadgeCount]);

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster>
        <StorefrontAuthBoundary>{children}</StorefrontAuthBoundary>
      </Toaster>
    </QueryClientProvider>
  );
}
