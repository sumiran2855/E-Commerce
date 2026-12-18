'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { AuthProvider, type AuthAdapter } from '@nextcommerce/auth-client';
import { subscribe } from '@nextcommerce/event-bus';
import type { AuthSession } from '@nextcommerce/shared-types';
import { Toaster } from '@nextcommerce/ui';
import { getGatewayAccessToken, apiGateway } from '@/lib/api-gateway';
import { useStorefrontUiStore } from '@/lib/store';
import { useMarketplaceStore } from '@/store/marketplace-store';

function createStorefrontAuthAdapter(): AuthAdapter {
  return {
    async getSession(): Promise<AuthSession | null> {
      const profile = useMarketplaceStore.getState().customerProfile;
      if (!profile) return null;

      if (!getGatewayAccessToken()) {
        try {
          const refreshed = await apiGateway.auth.refresh();
          if (refreshed.data?.user) {
            useMarketplaceStore.getState().setCustomerProfile({
              ...profile,
              name: refreshed.data.user.name,
              email: refreshed.data.user.email,
            });
          }
        } catch {
          // Keep UI profile if offline or refresh cookie absent in test/dev
        }
      }

      return {
        user: {
          id: 'cust-session',
          email: profile.email,
          name: profile.name,
          role: 'customer',
        },
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        isAuthenticated: true,
      };
    },
    async login(): Promise<void> {
      const current = useMarketplaceStore.getState().customerProfile;
      if (!current) {
        useMarketplaceStore.getState().setCustomerProfile({
          name: 'Aarav Sharma',
          email: 'aarav.sharma@dmarket.in',
          rewardsPoints: 450,
          tier: 'DMarket Plus',
        });
      }
    },
    async logout(): Promise<void> {
      try {
        await apiGateway.auth.logout();
      } catch {
        console.log('Best-effort logout even if gateway is unreachable');
      }
      useMarketplaceStore.getState().setCustomerProfile(null);
    },
  };
}

const storefrontAuthAdapter = createStorefrontAuthAdapter();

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
      <AuthProvider adapter={storefrontAuthAdapter}>
        <Toaster>{children}</Toaster>
      </AuthProvider>
    </QueryClientProvider>
  );
}
