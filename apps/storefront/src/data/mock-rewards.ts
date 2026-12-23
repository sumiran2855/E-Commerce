export type OfferCategory = 'all' | 'electronics' | 'fashion' | 'home' | 'bank' | 'shipping';

export interface CouponOffer {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  discountLabel: string;
  minOrderInPaise: number;
  maxDiscountInPaise?: number;
  category: Exclude<OfferCategory, 'all'>;
  expiryText: string;
  audience: 'public' | 'member';
  badge?: string;
  accent: 'indigo' | 'amber' | 'emerald' | 'rose' | 'sky';
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  coinsCost: number;
  valueLabel: string;
  voucherCode: string;
  category: Exclude<OfferCategory, 'all'>;
  tag?: string;
}

export const OFFER_CATEGORIES: { id: OfferCategory; label: string }[] = [
  { id: 'all', label: 'All Offers' },
  { id: 'electronics', label: 'Electronics' },
  { id: 'fashion', label: 'Fashion' },
  { id: 'home', label: 'Home & Kitchen' },
  { id: 'bank', label: 'Bank & UPI' },
  { id: 'shipping', label: 'Free Delivery' },
];

export const PUBLIC_COUPONS: CouponOffer[] = [
  {
    id: 'pub-welcome-150',
    code: 'WELCOME150',
    title: 'Flat ₹150 off your first order',
    subtitle: 'Valid sitewide for new shoppers across all verified DMarket sellers.',
    discountLabel: '₹150 OFF',
    minOrderInPaise: 99_900,
    category: 'fashion',
    expiryText: 'Valid until 31 Dec 2026',
    audience: 'public',
    badge: 'Popular',
    accent: 'indigo',
  },
  {
    id: 'pub-dmarket-10',
    code: 'DMARKET10',
    title: '10% instant savings on electronics',
    subtitle: 'Applicable on headphones, smartwatches, speakers, and accessories.',
    discountLabel: '10% OFF',
    minOrderInPaise: 199_900,
    maxDiscountInPaise: 100_000,
    category: 'electronics',
    expiryText: 'Valid until 31 Dec 2026',
    audience: 'public',
    badge: 'Tech Deal',
    accent: 'sky',
  },
  {
    id: 'pub-freeship',
    code: 'FREESHIP',
    title: 'Free standard delivery sitewide',
    subtitle: 'Enjoy zero shipping fees on eligible marketplace orders across India.',
    discountLabel: 'FREE SHIP',
    minOrderInPaise: 49_900,
    category: 'shipping',
    expiryText: 'Ongoing offer',
    audience: 'public',
    accent: 'emerald',
  },
  {
    id: 'pub-upi-50',
    code: 'UPI50',
    title: 'Extra ₹50 off via UPI checkout',
    subtitle: 'Pay with any UPI app and save instantly on daily essentials.',
    discountLabel: '₹50 OFF',
    minOrderInPaise: 59_900,
    category: 'bank',
    expiryText: 'Valid on UPI payments',
    audience: 'public',
    badge: 'Bank Offer',
    accent: 'amber',
  },
  {
    id: 'pub-home-12',
    code: 'HOME12',
    title: '12% off kitchen & smart home picks',
    subtitle: 'Upgrade air fryers, cookware, lamps, and everyday home essentials.',
    discountLabel: '12% OFF',
    minOrderInPaise: 149_900,
    maxDiscountInPaise: 60_000,
    category: 'home',
    expiryText: 'Valid until 15 Jan 2027',
    audience: 'public',
    accent: 'rose',
  },
];

export const MEMBER_COUPONS: CouponOffer[] = [
  {
    id: 'mem-plus-250',
    code: 'PLUS250',
    title: 'Exclusive ₹250 off for members',
    subtitle: 'Unlocked with your signed-in DMarket account. Applies to any category.',
    discountLabel: '₹250 OFF',
    minOrderInPaise: 149_900,
    category: 'fashion',
    expiryText: 'Expires in 7 days',
    audience: 'member',
    badge: 'Member Exclusive',
    accent: 'amber',
  },
  {
    id: 'mem-loyal-15',
    code: 'LOYAL15',
    title: '15% off top-rated electronics',
    subtitle: 'Higher member savings on trending gadgets and wireless audio.',
    discountLabel: '15% OFF',
    minOrderInPaise: 249_900,
    maxDiscountInPaise: 150_000,
    category: 'electronics',
    expiryText: 'Expires in 5 days',
    audience: 'member',
    badge: 'VIP Rate',
    accent: 'indigo',
  },
  {
    id: 'mem-weekend-300',
    code: 'MEMBER300',
    title: '₹300 off Home & Kitchen bundles',
    subtitle: 'Personalized bundle reward tailored for active DMarket members.',
    discountLabel: '₹300 OFF',
    minOrderInPaise: 229_900,
    category: 'home',
    expiryText: 'Valid this week',
    audience: 'member',
    badge: 'Picked for You',
    accent: 'rose',
  },
  {
    id: 'mem-express-free',
    code: 'PLUSEXPRESS',
    title: 'Complimentary express shipping',
    subtitle: 'Priority 1–2 day doorstep delivery with no minimum cart surcharge.',
    discountLabel: 'EXPRESS',
    minOrderInPaise: 0,
    category: 'shipping',
    expiryText: 'Active all month',
    audience: 'member',
    badge: 'Plus Benefit',
    accent: 'emerald',
  },
];

export const REDEEMABLE_REWARDS: RewardItem[] = [
  {
    id: 'rew-100',
    title: '₹100 Instant Shopping Voucher',
    description: 'Redeem directly at checkout on orders above ₹499.',
    coinsCost: 200,
    valueLabel: '₹100 Value',
    voucherCode: 'COIN100DM',
    category: 'fashion',
    tag: 'Best Seller',
  },
  {
    id: 'rew-express',
    title: 'Free Express Delivery Pass',
    description: 'Fast-track shipping on your next eligible DMarket order.',
    coinsCost: 150,
    valueLabel: '₹99 Value',
    voucherCode: 'FASTPASS150',
    category: 'shipping',
  },
  {
    id: 'rew-250',
    title: '₹250 Tech & Living Voucher',
    description: 'Save big on electronics, smart home, and kitchen appliances.',
    coinsCost: 350,
    valueLabel: '₹250 Value',
    voucherCode: 'TECH250DM',
    category: 'electronics',
    tag: 'High Value',
  },
  {
    id: 'rew-home',
    title: '₹200 Home Upgrade Credit',
    description: 'Extra savings on cookware, decor, and home essentials.',
    coinsCost: 300,
    valueLabel: '₹200 Value',
    voucherCode: 'HOME200DM',
    category: 'home',
  },
];
