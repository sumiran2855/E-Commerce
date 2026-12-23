'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Tag, X } from 'lucide-react';
import { useAuth } from '@nextcommerce/auth-client';
import { Button, Input, useToast } from '@nextcommerce/ui';
import { validateAndCalculateCoupon } from '@/lib/coupon-validator';
import { useMarketplaceStore } from '@/store/marketplace-store';

export interface CouponBoxProps {
  subtotalInPaise: number;
  deliveryChargeInPaise: number;
}

/**
 * Reusable coupon & promo code validation box used on Cart and Checkout pages.
 * Shares `appliedCouponCode` via `useMarketplaceStore` so codes persist between steps.
 */
export function CouponBox({ subtotalInPaise, deliveryChargeInPaise }: CouponBoxProps) {
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();

  const appliedCouponCode = useMarketplaceStore((s) => s.appliedCouponCode);
  const setAppliedCouponCode = useMarketplaceStore((s) => s.setAppliedCouponCode);

  const [inputCode, setInputCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const appliedResult = appliedCouponCode
    ? validateAndCalculateCoupon(appliedCouponCode, {
        subtotalInPaise,
        deliveryChargeInPaise,
        isAuthenticated,
      })
    : null;

  function handleApply(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const result = validateAndCalculateCoupon(inputCode, {
      subtotalInPaise,
      deliveryChargeInPaise,
      isAuthenticated,
    });

    if (!result.valid) {
      setErrorMessage(result.message);
      return;
    }

    setAppliedCouponCode(result.coupon.code);
    setInputCode('');
    notify({
      title: `Coupon ${result.coupon.code} applied!`,
      description: result.coupon.savingsLabel,
    });
  }

  function handleRemove() {
    setAppliedCouponCode(null);
    setErrorMessage(null);
    notify({
      title: 'Coupon removed',
      description: 'Order total has been updated.',
    });
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <Tag className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          Apply Coupon
        </span>
        <Link href="/rewards" className="text-[11px] font-semibold text-indigo-600 hover:underline">
          View offers
        </Link>
      </div>

      {appliedCouponCode && appliedResult?.valid ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
          <div className="flex min-w-0 items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-bold tracking-wider text-emerald-800">
                {appliedResult.coupon.code}
              </p>
              <p className="truncate text-[11px] font-medium text-emerald-700">
                {appliedResult.coupon.savingsLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            aria-label={`Remove coupon ${appliedResult.coupon.code}`}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-emerald-700 transition-colors hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          <form onSubmit={handleApply} className="flex gap-2" noValidate>
            <Input
              type="text"
              value={inputCode}
              onChange={(e) => {
                setInputCode(e.target.value.toUpperCase());
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={isAuthenticated ? 'e.g. PLUS250' : 'e.g. WELCOME150'}
              aria-label="Coupon code"
              className="h-9 flex-1 rounded-lg border-slate-200 bg-white font-mono text-xs uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
            />
            <Button
              type="submit"
              size="sm"
              className="h-9 shrink-0 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-indigo-600"
            >
              Apply
            </Button>
          </form>

          {appliedCouponCode && appliedResult && !appliedResult.valid ? (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800"
            >
              <span className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{appliedResult.message}</span>
              </span>
              <button
                type="button"
                onClick={handleRemove}
                className="shrink-0 font-semibold underline"
              >
                Remove
              </button>
            </div>
          ) : null}

          {errorMessage ? (
            <p
              role="alert"
              className="flex items-start gap-1.5 text-[11px] font-medium text-rose-600"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
