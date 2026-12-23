'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createSessionExpiry, DEFAULT_SESSION_LIFETIME_MS } from '@nextcommerce/auth-client';
import { publish } from '@nextcommerce/event-bus';
import { DELIVERY_LOCATIONS } from '@/constants/storefront';
import { MOCK_PRODUCTS } from '@/data/mock-catalog';
import { apiGateway } from '@/lib/api-gateway';
import { useStorefrontUiStore } from '@/lib/store';
import type { CartItem, DeliveryLocation } from '@/types/storefront';

export interface CustomerProfile {
  name: string;
  email: string;
  rewardsPoints: number;
  tier: string;
}

export interface MarketplaceState {
  cartItems: CartItem[];
  savedForLaterIds: string[];
  wishlistIds: string[];
  recentlyViewedIds: string[];
  deliveryLocation: DeliveryLocation;
  customerProfile: CustomerProfile | null;
  sessionExpiresAt: string | null;
  appliedCouponCode: string | null;
  addToCart: (productId: string, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  saveForLater: (productId: string) => void;
  moveToCartFromSaved: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => boolean;
  removeFromWishlist: (productId: string) => void;
  recordProductView: (productId: string) => void;
  setDeliveryLocation: (location: DeliveryLocation) => void;
  setCustomerProfile: (profile: CustomerProfile | null, expiresAt?: string | null) => void;
  clearAuthSession: () => void;
  setAppliedCouponCode: (code: string | null) => void;
}

function syncBadges(cartItems: CartItem[], wishlistIds: string[]) {
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  useStorefrontUiStore.getState().setCartBadgeCount(cartCount);
  useStorefrontUiStore.getState().setWishlistBadgeCount(wishlistIds.length);
  publish('cart:updated', { itemCount: cartCount, subtotalInPaise: 0 });
  publish('wishlist:updated', { itemCount: wishlistIds.length });
}

export const useMarketplaceStore = create<MarketplaceState>()(
  persist(
    (set, get) => ({
      cartItems: [
        { productId: 'prod-1', quantity: 1 },
        { productId: 'prod-3', quantity: 1 },
      ],
      savedForLaterIds: [],
      wishlistIds: ['prod-4', 'prod-7'],
      recentlyViewedIds: ['prod-1', 'prod-4', 'prod-5', 'prod-12'],
      deliveryLocation: DELIVERY_LOCATIONS[0]!,
      customerProfile: null,
      sessionExpiresAt: null,
      appliedCouponCode: null,

      addToCart: (productId, quantity = 1) => {
        const current = get().cartItems;
        const existing = current.find((item) => item.productId === productId);
        const next = existing
          ? current.map((item) =>
              item.productId === productId
                ? { ...item, quantity: Math.min(10, item.quantity + quantity) }
                : item,
            )
          : [...current, { productId, quantity }];

        set({ cartItems: next });
        syncBadges(next, get().wishlistIds);
        const product = MOCK_PRODUCTS.find((p) => p.id === productId);
        if (product) {
          void apiGateway.cart
            .addItem({
              productId: product.id,
              sku: `SKU-${product.id.toUpperCase()}`,
              sellerId: product.sellerName,
              quantity,
              displayPriceInPaise: product.priceInPaise,
              titleSnapshot: product.name,
              imageSnapshot: product.image,
            })
            .catch(() => {});
        }
      },

      removeFromCart: (productId) => {
        const next = get().cartItems.filter((item) => item.productId !== productId);
        set({ cartItems: next });
        syncBadges(next, get().wishlistIds);
        void apiGateway.cart.removeItem(productId).catch(() => {});
      },

      updateCartQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeFromCart(productId);
          return;
        }
        const nextQty = Math.min(10, quantity);
        const next = get().cartItems.map((item) =>
          item.productId === productId ? { ...item, quantity: nextQty } : item,
        );
        set({ cartItems: next });
        syncBadges(next, get().wishlistIds);
        void apiGateway.cart.updateItem(productId, nextQty).catch(() => {});
      },

      saveForLater: (productId) => {
        const nextCart = get().cartItems.filter((item) => item.productId !== productId);
        const nextSaved = Array.from(new Set([...get().savedForLaterIds, productId]));
        set({ cartItems: nextCart, savedForLaterIds: nextSaved });
        syncBadges(nextCart, get().wishlistIds);
      },

      moveToCartFromSaved: (productId) => {
        const nextSaved = get().savedForLaterIds.filter((id) => id !== productId);
        set({ savedForLaterIds: nextSaved });
        get().addToCart(productId, 1);
      },

      clearCart: () => {
        set({ cartItems: [], appliedCouponCode: null });
        syncBadges([], get().wishlistIds);
        void apiGateway.cart.clear().catch(() => {});
      },

      toggleWishlist: (productId) => {
        const current = get().wishlistIds;
        const exists = current.includes(productId);
        const next = exists ? current.filter((id) => id !== productId) : [productId, ...current];
        set({ wishlistIds: next });
        syncBadges(get().cartItems, next);
        return !exists;
      },

      removeFromWishlist: (productId) => {
        const next = get().wishlistIds.filter((id) => id !== productId);
        set({ wishlistIds: next });
        syncBadges(get().cartItems, next);
      },

      recordProductView: (productId) => {
        const filtered = get().recentlyViewedIds.filter((id) => id !== productId);
        set({ recentlyViewedIds: [productId, ...filtered].slice(0, 8) });
      },

      setDeliveryLocation: (deliveryLocation) => set({ deliveryLocation }),
      setCustomerProfile: (customerProfile, expiresAt) =>
        set({
          customerProfile,
          sessionExpiresAt: customerProfile
            ? (expiresAt ?? createSessionExpiry(DEFAULT_SESSION_LIFETIME_MS))
            : null,
        }),
      clearAuthSession: () => set({ customerProfile: null, sessionExpiresAt: null }),
      setAppliedCouponCode: (code) =>
        set({ appliedCouponCode: code ? code.trim().toUpperCase() : null }),
    }),
    {
      name: 'nextcommerce-marketplace-v1',
      // Security: Never persist authentication/profile data across browser restarts.
      // Only non-sensitive shopping preferences and cart/wishlist items are persisted.
      partialize: (state) => ({
        cartItems: state.cartItems,
        savedForLaterIds: state.savedForLaterIds,
        wishlistIds: state.wishlistIds,
        recentlyViewedIds: state.recentlyViewedIds,
        deliveryLocation: state.deliveryLocation,
        appliedCouponCode: state.appliedCouponCode,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Ensure any legacy persisted auth state is immediately stripped in memory.
          state.clearAuthSession();
          syncBadges(state.cartItems, state.wishlistIds);
        }
      },
    },
  ),
);
