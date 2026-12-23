import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, createMockAuthAdapter } from '@nextcommerce/auth-client';
import { Toaster } from '@nextcommerce/ui';
import RewardsPage from '@/app/rewards/page';
import { useMarketplaceStore } from '@/store/marketplace-store';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/rewards',
  useSearchParams: () => new URLSearchParams(),
}));

describe('Rewards & Offers page', () => {
  beforeEach(() => {
    useMarketplaceStore.getState().clearAuthSession();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows public coupons and member unlock prompt when logged out', async () => {
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: false });

    render(
      <Toaster>
        <AuthProvider adapter={adapter}>
          <RewardsPage />
        </AuthProvider>
      </Toaster>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Save more with coupons, deals & rewards')).toBeInTheDocument();
    expect(screen.getByText('WELCOME150')).toBeInTheDocument();
    expect(screen.getByText('DMARKET10')).toBeInTheDocument();
    expect(screen.getByText('Unlock Member Rewards')).toBeInTheDocument();
    expect(screen.queryByText('PLUS250')).not.toBeInTheDocument();
  });

  it('shows personalized member coupons and coin redemption when logged in', async () => {
    useMarketplaceStore.getState().setCustomerProfile({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      rewardsPoints: 450,
      tier: 'DMarket Plus',
    });

    const adapter = createMockAuthAdapter('customer', { startAuthenticated: true });

    render(
      <Toaster>
        <AuthProvider adapter={adapter}>
          <RewardsPage />
        </AuthProvider>
      </Toaster>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Exclusive Coupons for Aarav')).toBeInTheDocument();
    expect(screen.getByText('PLUS250')).toBeInTheDocument();
    expect(screen.getByText('450')).toBeInTheDocument();

    // Redeem the 200-coin voucher and verify balance decreases & voucher code reveals
    const redeemButtons = screen.getAllByRole('button', { name: 'Redeem Voucher' });
    fireEvent.click(redeemButtons[0]!);

    expect(screen.getByText('250')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /COIN100DM/i })).toBeInTheDocument();
  });

  it('filters offers by category tab', async () => {
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: false });

    render(
      <Toaster>
        <AuthProvider adapter={adapter}>
          <RewardsPage />
        </AuthProvider>
      </Toaster>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Electronics' }));
    expect(screen.getByText('DMARKET10')).toBeInTheDocument();
    expect(screen.queryByText('WELCOME150')).not.toBeInTheDocument();
  });
});
