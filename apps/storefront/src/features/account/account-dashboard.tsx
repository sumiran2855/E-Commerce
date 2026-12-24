'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Copy,
  LayoutDashboard,
  Lock,
  MapPin,
  Package,
  Settings,
  TicketPercent,
  User,
} from 'lucide-react';
import { useAuth } from '@nextcommerce/auth-client';
import { Badge, Button, EmptyState, Skeleton, useToast } from '@nextcommerce/ui';
import { cn, formatINR } from '@nextcommerce/utilities';
import {
  apiGateway,
  ApiClientError,
  type BackendCouponDto,
  type CouponRedemptionDto,
  type OrderRecordDto,
  type UserProfileDto,
} from '@/lib/api-gateway';
import { useMarketplaceStore } from '@/store/marketplace-store';
import { AddressesSection } from './addresses-section';
import { PersonalInfoSection } from './personal-info-section';
import { SettingsSection } from './settings-section';

type AccountTab = 'overview' | 'profile' | 'addresses' | 'orders' | 'coupons' | 'settings';

const TABS: { id: AccountTab; label: string; icon: typeof User }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Personal Info', icon: User },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'orders', label: 'My Orders', icon: Package },
  { id: 'coupons', label: 'My Coupons', icon: TicketPercent },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AccountDashboard() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { notify } = useToast();
  const customerProfile = useMarketplaceStore((s) => s.customerProfile);
  const setCustomerProfile = useMarketplaceStore((s) => s.setCustomerProfile);

  const [activeTab, setActiveTab] = useState<AccountTab>('overview');
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [orders, setOrders] = useState<OrderRecordDto[]>([]);
  const [coupons, setCoupons] = useState<BackendCouponDto[]>([]);
  const [couponHistory, setCouponHistory] = useState<CouponRedemptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadAccountData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, ordersRes, couponsRes, usageRes] = await Promise.allSettled([
        apiGateway.users.getMe(),
        apiGateway.orders.list(1, 20),
        apiGateway.coupons.list(1, 20),
        apiGateway.coupons.myUsage(1, 20),
      ]);

      if (profileRes.status === 'fulfilled') {
        setProfile(profileRes.value.data);
        setCustomerProfile({
          name: profileRes.value.data.fullName,
          email: profileRes.value.data.email,
          rewardsPoints: customerProfile?.rewardsPoints ?? 450,
          tier: customerProfile?.tier ?? 'DMarket Plus',
        });
      } else {
        const reason = profileRes.reason;
        setError(
          reason instanceof ApiClientError
            ? reason.message
            : 'Unable to load your account profile. Please ensure user-service is running.',
        );
      }

      if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value.data ?? []);
      }
      if (couponsRes.status === 'fulfilled') {
        setCoupons(couponsRes.value.data ?? []);
      }
      if (usageRes.status === 'fulfilled') {
        setCouponHistory(usageRes.value.data ?? []);
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    void loadAccountData();
  }, [authLoading, isAuthenticated, loadAccountData]);

  function handleProfileUpdated(next: UserProfileDto) {
    setProfile(next);
    setCustomerProfile({
      name: next.fullName,
      email: next.email,
      rewardsPoints: customerProfile?.rewardsPoints ?? 450,
      tier: customerProfile?.tier ?? 'DMarket Plus',
    });
  }

  async function handleCopyCoupon(code: string) {
    try {
      await navigator.clipboard?.writeText(code);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedCode(code);
    notify({ title: `Coupon ${code} copied`, description: 'Paste it at checkout.' });
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
  }

  if (authLoading || (isAuthenticated && loading)) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-36 w-full rounded-3xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-2xl lg:col-span-3" />
          <Skeleton className="h-80 rounded-2xl lg:col-span-9" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Sign in to My Account</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Manage your profile, saved addresses, orders, coupons, and security settings.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Button
              className="h-11 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 font-bold text-white"
              asChild
            >
              <Link href="/login">Sign In</Link>
            </Button>
            <Button variant="outline" className="h-11 w-full rounded-xl" asChild>
              <Link href="/register">Create Account</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Unable to load your account"
          description={error ?? 'Please try again in a moment.'}
          action={
            <Button onClick={() => void loadAccountData()} variant="outline">
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  const initials =
    profile.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'DM';
  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
      })
    : 'Member';

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Top Account Hero */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-500/25 blur-3xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.fullName}
                className="h-16 w-16 rounded-2xl border-2 border-white/25 object-cover shadow-md sm:h-20 sm:w-20"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-xl font-extrabold text-white ring-2 ring-white/25 sm:h-20 sm:w-20 sm:text-2xl">
                {initials}
              </div>
            )}
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                {customerProfile?.tier ?? 'DMarket Plus'} · Since {memberSince}
              </span>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {profile.fullName}
              </h1>
              <p className="text-xs text-slate-300 sm:text-sm">
                {profile.email}
                {profile.phone ? ` · ${profile.phone}` : ''}
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            onClick={() => setActiveTab('profile')}
            className="h-9.5 rounded-xl border-white/25 bg-white/10 text-xs font-semibold text-white hover:bg-white/20"
          >
            Edit Profile
          </Button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar Navigation (Desktop) / Horizontal Tabs (Mobile) */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Account sections"
            className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xs lg:flex-col"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    'flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all sm:text-sm',
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Section */}
        <main className="min-w-0 lg:col-span-9">
          {activeTab === 'overview' ? (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition-all hover:border-indigo-200 hover:shadow-md"
                >
                  <Package className="h-6 w-6 text-indigo-600" aria-hidden="true" />
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">{orders.length}</p>
                  <p className="text-xs font-medium text-slate-500">Orders Placed</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('addresses')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition-all hover:border-indigo-200 hover:shadow-md"
                >
                  <MapPin className="h-6 w-6 text-emerald-600" aria-hidden="true" />
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">
                    {profile.addresses.length}
                  </p>
                  <p className="text-xs font-medium text-slate-500">Saved Addresses</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('coupons')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition-all hover:border-indigo-200 hover:shadow-md"
                >
                  <TicketPercent className="h-6 w-6 text-amber-500" aria-hidden="true" />
                  <p className="mt-3 text-2xl font-extrabold text-slate-900">
                    {couponHistory.length}
                  </p>
                  <p className="text-xs font-medium text-slate-500">Coupons Redeemed</p>
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">Quick Actions</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      title: 'Update Personal Info',
                      desc: 'Edit name, phone, birthday & profile photo',
                      tab: 'profile' as AccountTab,
                    },
                    {
                      title: 'Manage Addresses',
                      desc: 'Add or update shipping & billing locations',
                      tab: 'addresses' as AccountTab,
                    },
                    {
                      title: 'Track My Orders',
                      desc: 'Check live order status & payment details',
                      tab: 'orders' as AccountTab,
                    },
                    {
                      title: 'Account & Security Settings',
                      desc: 'Change password & manage preferences',
                      tab: 'settings' as AccountTab,
                    },
                  ].map((item) => (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => setActiveTab(item.tab)}
                      className="group flex items-center justify-between rounded-xl border border-slate-200/80 p-4 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/40"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500">{item.desc}</p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === 'profile' ? (
            <PersonalInfoSection profile={profile} onProfileUpdated={handleProfileUpdated} />
          ) : null}

          {activeTab === 'addresses' ? (
            <AddressesSection
              addresses={profile.addresses}
              onAddressesUpdated={(addresses) => setProfile({ ...profile, addresses })}
            />
          ) : null}

          {activeTab === 'orders' ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                    <Package className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                    My Orders
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">Your recent order history</p>
                </div>
                <Button variant="outline" size="sm" className="rounded-xl text-xs" asChild>
                  <Link href="/orders">Open Full Orders Page</Link>
                </Button>
              </div>

              {orders.length === 0 ? (
                <EmptyState
                  title="No orders yet"
                  description="Once you place an order, it will show up right here."
                  action={
                    <Button asChild size="sm" className="rounded-xl">
                      <Link href="/products">Start Shopping</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <article
                      key={order._id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4 transition-colors hover:border-indigo-200"
                    >
                      <div className="space-y-1">
                        <p className="font-mono text-sm font-bold text-slate-900">
                          #{order.orderNumber}
                        </p>
                        <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          · {order.items.length} item(s)
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary">{order.status}</Badge>
                        <Badge variant="warning">{order.paymentStatus}</Badge>
                        <span className="ml-2 text-sm font-extrabold text-slate-900">
                          {formatINR(order.totalInPaise)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {activeTab === 'coupons' ? (
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                      <TicketPercent className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                      Available Coupons
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Active coupons synced from the promotion backend
                    </p>
                  </div>
                  <Button variant="outline" size="sm" className="rounded-xl text-xs" asChild>
                    <Link href="/rewards">Explore Rewards Hub</Link>
                  </Button>
                </div>

                {coupons.length === 0 ? (
                  <EmptyState
                    title="No active coupons found"
                    description="Check the Rewards & Offers page for current deals."
                    action={
                      <Button asChild size="sm" variant="outline" className="rounded-xl">
                        <Link href="/rewards">View Rewards</Link>
                      </Button>
                    }
                  />
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {coupons.map((c) => (
                      <div
                        key={c._id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-extrabold tracking-wider text-indigo-800">
                              {c.code}
                            </span>
                            <Badge variant={c.audience === 'MEMBER' ? 'warning' : 'default'}>
                              {c.audience}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs font-semibold text-slate-800">{c.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Expires {new Date(c.expiryDate).toLocaleDateString('en-IN')} · Min{' '}
                            {formatINR(c.minOrderValueInPaise)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleCopyCoupon(c.code)}
                          className="h-8 rounded-lg bg-white text-xs font-semibold"
                        >
                          {copiedCode === c.code ? (
                            <>
                              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Code
                            </>
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
                <h2 className="mb-4 text-base font-bold text-slate-900">
                  Your Coupon Usage History
                </h2>
                {couponHistory.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    You haven&apos;t redeemed any coupons yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {couponHistory.map((item) => (
                      <div
                        key={item._id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-900">
                            {item.couponCode}
                          </span>
                          <span className="ml-2 text-slate-500">
                            Order {item.orderNumber ?? item.orderId}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-emerald-700">
                            −{formatINR(item.discountAmountInPaise)}
                          </span>
                          <Badge variant="default">{item.status}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {activeTab === 'settings' ? (
            <SettingsSection profile={profile} onProfileUpdated={handleProfileUpdated} />
          ) : null}
        </main>
      </div>
    </div>
  );
}
