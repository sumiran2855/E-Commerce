'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Coins,
  Copy,
  Gift,
  Lock,
  ShieldCheck,
  Sparkles,
  Tag,
  TicketPercent,
} from 'lucide-react';
import { useAuth } from '@nextcommerce/auth-client';
import { Badge, Button, useToast } from '@nextcommerce/ui';
import { cn, formatINR } from '@nextcommerce/utilities';
import {
  MEMBER_COUPONS,
  OFFER_CATEGORIES,
  PUBLIC_COUPONS,
  REDEEMABLE_REWARDS,
  type CouponOffer,
  type OfferCategory,
  type RewardItem,
} from '@/data/mock-rewards';
import { useMarketplaceStore } from '@/store/marketplace-store';

const ACCENT_STYLES: Record<
  CouponOffer['accent'],
  { strip: string; pill: string; codeBg: string }
> = {
  indigo: {
    strip: 'from-indigo-600 to-blue-600',
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    codeBg: 'bg-indigo-50/70 border-indigo-200 text-indigo-800',
  },
  amber: {
    strip: 'from-amber-500 to-orange-500',
    pill: 'bg-amber-50 text-amber-800 border-amber-200/70',
    codeBg: 'bg-amber-50/80 border-amber-200 text-amber-900',
  },
  emerald: {
    strip: 'from-emerald-600 to-teal-600',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    codeBg: 'bg-emerald-50/70 border-emerald-200 text-emerald-800',
  },
  rose: {
    strip: 'from-rose-600 to-pink-600',
    pill: 'bg-rose-50 text-rose-700 border-rose-200/70',
    codeBg: 'bg-rose-50/70 border-rose-200 text-rose-800',
  },
  sky: {
    strip: 'from-sky-600 to-cyan-600',
    pill: 'bg-sky-50 text-sky-700 border-sky-200/70',
    codeBg: 'bg-sky-50/70 border-sky-200 text-sky-800',
  },
};

const NEXT_TIER_COINS = 1000;

export function RewardsView() {
  const { user, isAuthenticated } = useAuth();
  const { notify } = useToast();
  const customerProfile = useMarketplaceStore((s) => s.customerProfile);
  const setCustomerProfile = useMarketplaceStore((s) => s.setCustomerProfile);

  const [selectedCategory, setSelectedCategory] = useState<OfferCategory>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [redeemedIds, setRedeemedIds] = useState<string[]>([]);

  const displayName = customerProfile?.name ?? user?.name ?? 'Member';
  const firstName = displayName.split(/[\s._-]+/)[0] ?? 'Member';
  const coinsBalance = customerProfile?.rewardsPoints ?? 450;
  const userTier = customerProfile?.tier ?? 'DMarket Plus';
  const tierProgress = Math.min(100, Math.round((coinsBalance / NEXT_TIER_COINS) * 100));
  const coinsToNextTier = Math.max(0, NEXT_TIER_COINS - coinsBalance);

  const filteredMemberCoupons = useMemo(
    () =>
      selectedCategory === 'all'
        ? MEMBER_COUPONS
        : MEMBER_COUPONS.filter((c) => c.category === selectedCategory),
    [selectedCategory],
  );

  const filteredPublicCoupons = useMemo(
    () =>
      selectedCategory === 'all'
        ? PUBLIC_COUPONS
        : PUBLIC_COUPONS.filter((c) => c.category === selectedCategory),
    [selectedCategory],
  );

  const filteredRewards = useMemo(
    () =>
      selectedCategory === 'all'
        ? REDEEMABLE_REWARDS
        : REDEEMABLE_REWARDS.filter((r) => r.category === selectedCategory),
    [selectedCategory],
  );

  async function handleCopyCode(code: string, label?: string) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts; still give visual feedback
    }
    setCopiedCode(code);
    notify({
      title: `Coupon ${code} copied`,
      description: label ?? 'Paste this code at checkout to apply your savings.',
    });
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 2200);
  }

  function handleRedeemReward(reward: RewardItem) {
    if (!isAuthenticated) return;
    if (redeemedIds.includes(reward.id)) {
      void handleCopyCode(reward.voucherCode, reward.title);
      return;
    }
    if (coinsBalance < reward.coinsCost) {
      notify({
        title: 'Not enough DMarket Coins',
        description: `You need ${reward.coinsCost - coinsBalance} more coins to unlock this voucher.`,
      });
      return;
    }

    const updatedCoins = coinsBalance - reward.coinsCost;
    if (customerProfile) {
      setCustomerProfile({
        ...customerProfile,
        rewardsPoints: updatedCoins,
      });
    }
    setRedeemedIds((prev) => [...prev, reward.id]);
    notify({
      title: 'Reward unlocked!',
      description: `${reward.title} redeemed. Code ${reward.voucherCode} is ready to use.`,
    });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-xl sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-indigo-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl"
        />

        <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isAuthenticated ? `${userTier} Member Hub` : 'DMarket Rewards & Offers'}
            </span>

            {isAuthenticated ? (
              <>
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                  Welcome back, {firstName} — your rewards are ready
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  Enjoy member-exclusive coupons tailored to your account, redeem DMarket Coins for
                  instant vouchers, and stack extra savings on your favorite categories.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                  Save more with coupons, deals &amp; rewards
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  Copy active public coupon codes below and start saving immediately. Sign in to
                  unlock higher member-only discounts and earn DMarket Coins on every order.
                </p>
              </>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              <Button
                className="h-10.5 rounded-xl bg-amber-400 px-5 text-sm font-bold text-slate-950 shadow-sm hover:bg-amber-300"
                asChild
              >
                <Link href="/products">
                  Explore Deals <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              {!isAuthenticated ? (
                <Button
                  variant="outline"
                  className="h-10.5 rounded-xl border-white/25 bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/20"
                  asChild
                >
                  <Link href="/login">Sign In for Member Offers</Link>
                </Button>
              ) : null}
            </div>
          </div>

          {/* Right Summary Card */}
          {isAuthenticated ? (
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-300">
                    Available Balance
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-amber-300">{coinsBalance}</span>
                    <span className="text-sm font-semibold text-slate-200">DMarket Coins</span>
                  </div>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                  <Coins className="h-6 w-6" aria-hidden="true" />
                </span>
              </div>

              <div className="mt-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{userTier}</span>
                  <span className="text-slate-300">
                    {coinsToNextTier > 0
                      ? `${coinsToNextTier} coins to Gold Tier`
                      : 'Gold Tier unlocked!'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all"
                    style={{ width: `${tierProgress}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-center">
                <div className="rounded-xl bg-white/5 px-3 py-2">
                  <p className="text-lg font-bold text-white">{MEMBER_COUPONS.length}</p>
                  <p className="text-[11px] text-slate-300">Member Coupons</p>
                </div>
                <div className="rounded-xl bg-white/5 px-3 py-2">
                  <p className="text-lg font-bold text-white">{redeemedIds.length}</p>
                  <p className="text-[11px] text-slate-300">Unlocked Today</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                  <Gift className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-white">Unlock Member Rewards</h2>
                  <p className="text-xs text-slate-300">Sign in to earn coins &amp; bigger perks</p>
                </div>
              </div>

              <ul className="mt-4 space-y-2.5 text-xs text-slate-200">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  Personalized coupons up to 15% off &amp; ₹300 OFF
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  Earn DMarket Coins &amp; redeem instant vouchers
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  Priority express delivery passes for Plus members
                </li>
              </ul>

              <div className="mt-5 flex gap-2.5">
                <Button
                  size="sm"
                  className="h-9.5 flex-1 rounded-xl bg-indigo-500 text-xs font-semibold text-white hover:bg-indigo-400"
                  asChild
                >
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9.5 flex-1 rounded-xl border-white/25 bg-transparent text-xs font-semibold text-white hover:bg-white/15"
                  asChild
                >
                  <Link href="/register">Create Account</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Tag className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Filter offers by category</span>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Offer categories">
          {OFFER_CATEGORIES.map((category) => {
            const active = selectedCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category.id)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all',
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-600',
                )}
              >
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Member-Exclusive Coupons (Authenticated Only) */}
      {isAuthenticated ? (
        <section aria-labelledby="member-coupons-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="member-coupons-heading"
                className="flex items-center gap-2 text-xl font-bold text-slate-900"
              >
                <Award className="h-5 w-5 text-amber-500" aria-hidden="true" />
                Exclusive Coupons for {firstName}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Personalized offers unlocked with your {userTier} membership
              </p>
            </div>
            <Badge variant="primary" className="text-xs">
              {filteredMemberCoupons.length} Active
            </Badge>
          </div>

          {filteredMemberCoupons.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredMemberCoupons.map((coupon) => (
                <CouponCard
                  key={coupon.id}
                  coupon={coupon}
                  isCopied={copiedCode === coupon.code}
                  onCopy={() => void handleCopyCode(coupon.code, coupon.title)}
                />
              ))}
            </div>
          ) : (
            <EmptyCategoryCard onReset={() => setSelectedCategory('all')} />
          )}
        </section>
      ) : null}

      {/* Redeemable Rewards with Coins */}
      <section aria-labelledby="rewards-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="rewards-heading"
              className="flex items-center gap-2 text-xl font-bold text-slate-900"
            >
              <Coins className="h-5 w-5 text-amber-500" aria-hidden="true" />
              {isAuthenticated ? 'Redeem Your DMarket Coins' : 'Member Coin Rewards Preview'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {isAuthenticated
                ? `Use your ${coinsBalance} coins to unlock extra checkout vouchers`
                : 'Sign in to earn coins on every purchase and redeem exclusive vouchers'}
            </p>
          </div>
          {!isAuthenticated ? (
            <Link
              href="/login"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Sign in to unlock
            </Link>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredRewards.map((reward) => {
            const isRedeemed = redeemedIds.includes(reward.id);
            const canAfford = coinsBalance >= reward.coinsCost;

            return (
              <div
                key={reward.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-indigo-200 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                      <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                      {reward.coinsCost} Coins
                    </span>
                    {reward.tag ? (
                      <Badge variant="default" className="text-[10px]">
                        {reward.tag}
                      </Badge>
                    ) : null}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{reward.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {reward.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  {isAuthenticated ? (
                    isRedeemed ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 w-full rounded-xl border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        onClick={() => void handleCopyCode(reward.voucherCode, reward.title)}
                      >
                        {copiedCode === reward.voucherCode ? (
                          <>
                            <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            Copied {reward.voucherCode}
                          </>
                        ) : (
                          <>
                            <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                            {reward.voucherCode}
                          </>
                        )}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={!canAfford}
                        className="h-9 w-full rounded-xl bg-slate-900 text-xs font-semibold text-white hover:bg-indigo-600 disabled:bg-slate-200 disabled:text-slate-500"
                        onClick={() => handleRedeemReward(reward)}
                      >
                        {canAfford
                          ? 'Redeem Voucher'
                          : `Need ${reward.coinsCost - coinsBalance} more`}
                      </Button>
                    )
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 w-full rounded-xl text-xs font-semibold text-slate-700"
                      asChild
                    >
                      <Link href="/login">
                        <Lock className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Sign In to Redeem
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Public Coupons */}
      <section aria-labelledby="public-coupons-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="public-coupons-heading"
              className="flex items-center gap-2 text-xl font-bold text-slate-900"
            >
              <TicketPercent className="h-5 w-5 text-indigo-600" aria-hidden="true" />
              {isAuthenticated ? 'More Storefront Coupons' : 'Available Coupons & Offers'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Copy any code below and apply it when you check out
            </p>
          </div>
          <Badge variant="default" className="text-xs">
            {filteredPublicCoupons.length} Available
          </Badge>
        </div>

        {filteredPublicCoupons.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredPublicCoupons.map((coupon) => (
              <CouponCard
                key={coupon.id}
                coupon={coupon}
                isCopied={copiedCode === coupon.code}
                onCopy={() => void handleCopyCode(coupon.code, coupon.title)}
              />
            ))}
          </div>
        ) : (
          <EmptyCategoryCard onReset={() => setSelectedCategory('all')} />
        )}
      </section>

      {/* How It Works */}
      <section className="rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">How Rewards &amp; Coupons Work</h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Verified codes · Instant discount
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Copy or redeem a code',
              desc: 'Pick any active coupon above or redeem DMarket Coins for a voucher.',
            },
            {
              step: '02',
              title: 'Shop eligible items',
              desc: 'Add your favorite electronics, fashion, or home essentials to cart.',
            },
            {
              step: '03',
              title: 'Apply at checkout',
              desc: 'Paste the coupon code at checkout and enjoy instant savings.',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <span className="text-xs font-extrabold tracking-wider text-indigo-600">
                STEP {item.step}
              </span>
              <h3 className="mt-1.5 text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function CouponCard({
  coupon,
  isCopied,
  onCopy,
}: {
  coupon: CouponOffer;
  isCopied: boolean;
  onCopy: () => void;
}) {
  const accent = ACCENT_STYLES[coupon.accent];

  return (
    <article className="group flex overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-indigo-200 hover:shadow-md">
      {/* Left Discount Ticket Stub */}
      <div
        className={cn(
          'flex w-28 shrink-0 flex-col items-center justify-center bg-gradient-to-br p-3 text-center text-white sm:w-32',
          accent.strip,
        )}
      >
        <span className="text-lg font-extrabold leading-tight tracking-tight sm:text-xl">
          {coupon.discountLabel}
        </span>
        {coupon.minOrderInPaise > 0 ? (
          <span className="mt-1 text-[10px] font-medium text-white/85">
            Min {formatINR(coupon.minOrderInPaise)}
          </span>
        ) : (
          <span className="mt-1 text-[10px] font-medium text-white/85">No minimum</span>
        )}
      </div>

      {/* Right Details */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">{coupon.title}</h3>
            {coupon.badge ? (
              <span
                className={cn(
                  'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                  accent.pill,
                )}
              >
                {coupon.badge}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{coupon.subtitle}</p>
          <p className="mt-1.5 text-[11px] font-medium text-slate-400">
            {coupon.expiryText}
            {coupon.maxDiscountInPaise
              ? ` · Up to ${formatINR(coupon.maxDiscountInPaise)} off`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-3">
          <div
            className={cn(
              'inline-flex items-center gap-2 rounded-lg border border-dashed px-3 py-1.5 font-mono text-xs font-bold tracking-wider',
              accent.codeBg,
            )}
          >
            {coupon.code}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={isCopied ? 'outline' : 'primary'}
              onClick={onCopy}
              className={cn(
                'h-8 rounded-lg px-3 text-xs font-semibold',
                isCopied
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-50'
                  : 'bg-slate-900 text-white hover:bg-indigo-600',
              )}
            >
              {isCopied ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Copy Code
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

function EmptyCategoryCard({ onReset }: { onReset: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
      <p className="text-sm font-medium text-slate-600">
        No coupons available in this category right now.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3 rounded-xl text-xs font-semibold"
        onClick={onReset}
      >
        Show All Offers
      </Button>
    </div>
  );
}
