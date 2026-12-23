import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider, createMockAuthAdapter } from '@nextcommerce/auth-client';
import { Toaster } from '@nextcommerce/ui';
import { CouponBox } from '@/components/checkout/coupon-box';
import { validateAndCalculateCoupon } from '@/lib/coupon-validator';
import { useMarketplaceStore } from '@/store/marketplace-store';

describe('Coupon validation and CouponBox', () => {
  beforeEach(() => {
    useMarketplaceStore.getState().setAppliedCouponCode(null);
  });

  afterEach(() => {
    cleanup();
  });

  it('validates public, member, invalid, minimum order, and free delivery coupons', () => {
    const publicOk = validateAndCalculateCoupon('welcome150', {
      subtotalInPaise: 179_900,
      deliveryChargeInPaise: 0,
      isAuthenticated: false,
    });
    expect(publicOk.valid).toBe(true);
    if (publicOk.valid) {
      expect(publicOk.coupon.discountInPaise).toBe(15_000);
    }

    const invalid = validateAndCalculateCoupon('NOPE999', {
      subtotalInPaise: 179_900,
      deliveryChargeInPaise: 0,
      isAuthenticated: true,
    });
    expect(invalid.valid).toBe(false);

    const tooLow = validateAndCalculateCoupon('WELCOME150', {
      subtotalInPaise: 50_000,
      deliveryChargeInPaise: 0,
      isAuthenticated: false,
    });
    expect(tooLow.valid).toBe(false);
    if (!tooLow.valid) {
      expect(tooLow.message).toContain('minimum order');
    }

    const memberGuest = validateAndCalculateCoupon('PLUS250', {
      subtotalInPaise: 179_900,
      deliveryChargeInPaise: 0,
      isAuthenticated: false,
    });
    expect(memberGuest.valid).toBe(false);
    if (!memberGuest.valid) {
      expect(memberGuest.message).toContain('sign in');
    }

    const memberOk = validateAndCalculateCoupon('PLUSEXPRESS', {
      subtotalInPaise: 179_900,
      deliveryChargeInPaise: 9_900,
      isAuthenticated: true,
    });
    expect(memberOk.valid).toBe(true);
    if (memberOk.valid) {
      expect(memberOk.coupon.freeDelivery).toBe(true);
    }
  });

  it('applies and removes a valid coupon code inside CouponBox', async () => {
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: true });

    render(
      <Toaster>
        <AuthProvider adapter={adapter}>
          <CouponBox subtotalInPaise={179_900} deliveryChargeInPaise={0} />
        </AuthProvider>
      </Toaster>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    const input = screen.getByLabelText('Coupon code');
    fireEvent.change(input, { target: { value: 'plus250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(screen.getByText('PLUS250')).toBeInTheDocument();
    expect(useMarketplaceStore.getState().appliedCouponCode).toBe('PLUS250');

    fireEvent.click(screen.getByRole('button', { name: 'Remove coupon PLUS250' }));
    expect(useMarketplaceStore.getState().appliedCouponCode).toBeNull();
    expect(screen.getByLabelText('Coupon code')).toBeInTheDocument();
  });

  it('shows inline error when an invalid coupon code is submitted', async () => {
    const adapter = createMockAuthAdapter('customer', { startAuthenticated: false });

    render(
      <Toaster>
        <AuthProvider adapter={adapter}>
          <CouponBox subtotalInPaise={179_900} deliveryChargeInPaise={0} />
        </AuthProvider>
      </Toaster>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.change(screen.getByLabelText('Coupon code'), { target: { value: 'BADCODE' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('invalid or expired');
    expect(useMarketplaceStore.getState().appliedCouponCode).toBeNull();
  });
});
