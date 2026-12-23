import { formatINR } from '@nextcommerce/utilities';
import { MEMBER_COUPONS, PUBLIC_COUPONS, REDEEMABLE_REWARDS } from '@/data/mock-rewards';

interface CouponRule {
  code: string;
  title: string;
  audience: 'public' | 'member';
  minOrderInPaise: number;
  flatDiscountInPaise?: number;
  percentDiscount?: number;
  maxDiscountInPaise?: number;
  freeDelivery?: boolean;
}

const COUPON_RULES: Record<string, CouponRule> = {
  WELCOME150: {
    code: 'WELCOME150',
    title: 'Flat ₹150 off your first order',
    audience: 'public',
    minOrderInPaise: 99_900,
    flatDiscountInPaise: 15_000,
  },
  DMARKET10: {
    code: 'DMARKET10',
    title: '10% instant savings on electronics',
    audience: 'public',
    minOrderInPaise: 199_900,
    percentDiscount: 10,
    maxDiscountInPaise: 100_000,
  },
  FREESHIP: {
    code: 'FREESHIP',
    title: 'Free standard delivery sitewide',
    audience: 'public',
    minOrderInPaise: 49_900,
    freeDelivery: true,
  },
  UPI50: {
    code: 'UPI50',
    title: 'Extra ₹50 off via UPI checkout',
    audience: 'public',
    minOrderInPaise: 59_900,
    flatDiscountInPaise: 5_000,
  },
  HOME12: {
    code: 'HOME12',
    title: '12% off kitchen & smart home picks',
    audience: 'public',
    minOrderInPaise: 149_900,
    percentDiscount: 12,
    maxDiscountInPaise: 60_000,
  },
  PLUS250: {
    code: 'PLUS250',
    title: 'Exclusive ₹250 off for members',
    audience: 'member',
    minOrderInPaise: 149_900,
    flatDiscountInPaise: 25_000,
  },
  LOYAL15: {
    code: 'LOYAL15',
    title: '15% off top-rated electronics',
    audience: 'member',
    minOrderInPaise: 249_900,
    percentDiscount: 15,
    maxDiscountInPaise: 150_000,
  },
  MEMBER300: {
    code: 'MEMBER300',
    title: '₹300 off Home & Kitchen bundles',
    audience: 'member',
    minOrderInPaise: 229_900,
    flatDiscountInPaise: 30_000,
  },
  PLUSEXPRESS: {
    code: 'PLUSEXPRESS',
    title: 'Complimentary express shipping',
    audience: 'member',
    minOrderInPaise: 0,
    freeDelivery: true,
  },
  COIN100DM: {
    code: 'COIN100DM',
    title: '₹100 Instant Shopping Voucher',
    audience: 'member',
    minOrderInPaise: 49_900,
    flatDiscountInPaise: 10_000,
  },
  FASTPASS150: {
    code: 'FASTPASS150',
    title: 'Free Express Delivery Pass',
    audience: 'member',
    minOrderInPaise: 0,
    freeDelivery: true,
  },
  TECH250DM: {
    code: 'TECH250DM',
    title: '₹250 Tech & Living Voucher',
    audience: 'member',
    minOrderInPaise: 99_900,
    flatDiscountInPaise: 25_000,
  },
  HOME200DM: {
    code: 'HOME200DM',
    title: '₹200 Home Upgrade Credit',
    audience: 'member',
    minOrderInPaise: 79_900,
    flatDiscountInPaise: 20_000,
  },
};

export interface AppliedCouponSummary {
  code: string;
  title: string;
  audience: 'public' | 'member';
  discountInPaise: number;
  freeDelivery: boolean;
  savingsLabel: string;
}

export type CouponValidationResult =
  { valid: true; coupon: AppliedCouponSummary } | { valid: false; message: string };

export interface CouponValidationContext {
  subtotalInPaise: number;
  deliveryChargeInPaise: number;
  isAuthenticated: boolean;
}

export function getSuggestedCouponCodes(isAuthenticated: boolean): string[] {
  if (isAuthenticated) {
    return [
      ...MEMBER_COUPONS.map((c) => c.code),
      ...PUBLIC_COUPONS.map((c) => c.code),
      ...REDEEMABLE_REWARDS.map((r) => r.voucherCode),
    ];
  }
  return PUBLIC_COUPONS.map((c) => c.code);
}

/**
 * Validates a coupon or redeemed reward voucher code against the current cart
 * and authentication state, returning exact discount calculations in paise.
 */
export function validateAndCalculateCoupon(
  rawCode: string,
  context: CouponValidationContext,
): CouponValidationResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, message: 'Please enter a coupon code.' };
  }

  const rule = COUPON_RULES[code];
  if (!rule) {
    return {
      valid: false,
      message: `Coupon "${code}" is invalid or expired. Check Rewards & Offers for active codes.`,
    };
  }

  if (rule.audience === 'member' && !context.isAuthenticated) {
    return {
      valid: false,
      message: `"${code}" is a member-exclusive coupon. Please sign in to apply it.`,
    };
  }

  if (context.subtotalInPaise < rule.minOrderInPaise) {
    const shortfall = rule.minOrderInPaise - context.subtotalInPaise;
    return {
      valid: false,
      message: `Add ${formatINR(shortfall)} more to meet the minimum order of ${formatINR(rule.minOrderInPaise)} for ${code}.`,
    };
  }

  let discountInPaise = 0;
  if (rule.flatDiscountInPaise) {
    discountInPaise = Math.min(rule.flatDiscountInPaise, context.subtotalInPaise);
  } else if (rule.percentDiscount) {
    const rawPercent = Math.round((context.subtotalInPaise * rule.percentDiscount) / 100);
    discountInPaise = rule.maxDiscountInPaise
      ? Math.min(rawPercent, rule.maxDiscountInPaise)
      : rawPercent;
    discountInPaise = Math.min(discountInPaise, context.subtotalInPaise);
  }

  const freeDelivery = Boolean(rule.freeDelivery);
  const deliverySavings = freeDelivery ? context.deliveryChargeInPaise : 0;
  const savingsLabel =
    discountInPaise > 0
      ? `You save ${formatINR(discountInPaise)}`
      : freeDelivery
        ? deliverySavings > 0
          ? `Free delivery (${formatINR(deliverySavings)} saved)`
          : 'Free delivery applied'
        : 'Coupon applied';

  return {
    valid: true,
    coupon: {
      code: rule.code,
      title: rule.title,
      audience: rule.audience,
      discountInPaise,
      freeDelivery,
      savingsLabel,
    },
  };
}
