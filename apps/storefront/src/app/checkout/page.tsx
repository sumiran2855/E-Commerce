'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Zap,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAuth } from '@nextcommerce/auth-client';
import { Badge, Button, EmptyState, Input, Label, Skeleton, useToast } from '@nextcommerce/ui';
import { cn, formatINR } from '@nextcommerce/utilities';
import { CouponBox } from '@/components/checkout/coupon-box';
import { MOCK_PRODUCTS } from '@/data/mock-catalog';
import { apiGateway, type OrderRecordDto, type UserAddressDto } from '@/lib/api-gateway';
import { validateAndCalculateCoupon } from '@/lib/coupon-validator';
import {
  checkoutAddressSchema,
  placeCheckoutOrder,
  PRESET_ADDRESSES,
  type CheckoutAddressFormValues,
} from '@/services/checkout.service';
import { useMarketplaceStore } from '@/store/marketplace-store';

export default function CheckoutPage() {
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();

  const cartItems = useMarketplaceStore((s) => s.cartItems);
  const clearCart = useMarketplaceStore((s) => s.clearCart);
  const customerProfile = useMarketplaceStore((s) => s.customerProfile);
  const appliedCouponCode = useMarketplaceStore((s) => s.appliedCouponCode);

  const [savedAddresses, setSavedAddresses] = useState<UserAddressDto[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [useCustomAddress, setUseCustomAddress] = useState(false);
  const [customAddress, setCustomAddress] = useState<CheckoutAddressFormValues | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<'standard' | 'express'>('standard');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderRecordDto | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setSavedAddresses([]);
      setSelectedAddressId('');
      return;
    }

    let active = true;
    setAddressesLoading(true);
    void apiGateway.users
      .listAddresses()
      .then((res) => {
        if (!active) return;
        const list = res.data ?? [];
        setSavedAddresses(list);
        if (list.length > 0) {
          const preferred = list.find((a) => a.isDefaultShipping || a.isDefault) ?? list[0]!;
          setSelectedAddressId(preferred._id);
          setUseCustomAddress(false);
        } else {
          setUseCustomAddress(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setSavedAddresses([]);
      })
      .finally(() => {
        if (active) setAddressesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const addressOptions = useMemo<
    Array<CheckoutAddressFormValues & { id?: string; label?: string }>
  >(() => {
    if (savedAddresses.length > 0) {
      return savedAddresses.map((addr) => ({
        id: addr._id,
        label: addr.label,
        fullName: addr.fullName,
        phone: addr.phone,
        line1: addr.line1,
        line2: addr.line2,
        city: addr.city,
        state: addr.state,
        pincode: addr.pinCode,
        landmark: addr.landmark,
      }));
    }
    return PRESET_ADDRESSES;
  }, [savedAddresses]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutAddressFormValues>({
    resolver: zodResolver(checkoutAddressSchema),
    defaultValues: {
      fullName: customerProfile?.name ?? '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pincode: '',
      landmark: '',
    },
  });

  const detailedItems = cartItems
    .map((item) => {
      const product = MOCK_PRODUCTS.find((p) => p.id === item.productId);
      return product ? { ...item, product } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const totalMrp = detailedItems.reduce(
    (sum, item) => sum + item.product.originalPriceInPaise * item.quantity,
    0,
  );
  const subtotal = detailedItems.reduce(
    (sum, item) => sum + item.product.priceInPaise * item.quantity,
    0,
  );
  const discount = Math.max(0, totalMrp - subtotal);
  const baseDeliveryCharge =
    deliveryMethod === 'express' ? 9900 : subtotal >= 49900 || subtotal === 0 ? 0 : 4900;
  const couponResult = appliedCouponCode
    ? validateAndCalculateCoupon(appliedCouponCode, {
        subtotalInPaise: subtotal,
        deliveryChargeInPaise: baseDeliveryCharge,
        isAuthenticated,
      })
    : null;
  const appliedCoupon = couponResult?.valid ? couponResult.coupon : null;
  const couponDiscount = appliedCoupon?.discountInPaise ?? 0;
  const deliveryCharge = appliedCoupon?.freeDelivery ? 0 : baseDeliveryCharge;
  const totalPayable = Math.max(0, subtotal - couponDiscount + deliveryCharge);
  const totalSavings =
    discount + couponDiscount + (appliedCoupon?.freeDelivery ? baseDeliveryCharge : 0);

  const activeAddress: CheckoutAddressFormValues =
    useCustomAddress && customAddress
      ? customAddress
      : (addressOptions.find((a) => a.id === selectedAddressId) ?? addressOptions[0]!);

  async function handleSaveCustomAddress(values: CheckoutAddressFormValues) {
    setCustomAddress(values);
    try {
      const res = await apiGateway.users.addAddress({
        label: 'Home',
        fullName: values.fullName,
        phone: values.phone,
        line1: values.line1,
        line2: values.line2,
        city: values.city,
        state: values.state,
        pinCode: values.pincode,
        landmark: values.landmark,
        country: 'India',
      });
      const updated = res.data ?? [];
      setSavedAddresses(updated);
      const newest = updated[updated.length - 1];
      if (newest) {
        setSelectedAddressId(newest._id);
        setUseCustomAddress(false);
      } else {
        setUseCustomAddress(true);
      }
      notify({
        title: 'Address saved to your account',
        description: `${values.fullName}, ${values.city} - ${values.pincode}`,
      });
    } catch {
      setUseCustomAddress(true);
      notify({
        title: 'Delivery address saved for this order',
        description: `${values.fullName}, ${values.city} - ${values.pincode}`,
      });
    }
  }

  async function handleProceedToPayment() {
    if (detailedItems.length === 0) return;
    setSubmitError(null);
    setSubmitting(true);

    const result = await placeCheckoutOrder({
      items: detailedItems.map(({ product, quantity }) => ({
        productId: product.id,
        sku: `SKU-${product.id.toUpperCase()}`,
        sellerId: product.sellerName,
        titleSnapshot: product.name,
        unitPriceInPaise: product.priceInPaise,
        quantity,
        imageSnapshot: product.image,
      })),
      shippingAddress: activeAddress,
      deliveryMethod,
    });

    setSubmitting(false);

    if (!result.success || !result.order) {
      setSubmitError(result.message);
      return;
    }

    setCreatedOrder(result.order);
    clearCart();
    notify({
      title: 'Order created',
      description: `Order ${result.order.orderNumber} is ready for payment.`,
    });
  }

  // Order Created — Payment Handoff State (Payment gateway intentionally deferred)
  if (createdOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <Badge variant="warning" className="mt-4">
              {createdOrder.paymentStatus}
            </Badge>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Order Created — Ready for Payment
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Order <strong className="text-slate-900">{createdOrder.orderNumber}</strong> has been
              saved to your account.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Delivering To
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {createdOrder.shippingAddress?.fullName}
              </p>
              <p className="text-xs text-slate-600">
                {createdOrder.shippingAddress?.line1}
                {createdOrder.shippingAddress?.line2
                  ? `, ${createdOrder.shippingAddress.line2}`
                  : ''}
              </p>
              <p className="text-xs text-slate-600">
                {createdOrder.shippingAddress?.city}, {createdOrder.shippingAddress?.state} -{' '}
                {createdOrder.shippingAddress?.pincode}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Amount Payable
              </p>
              <p className="mt-1 text-2xl font-black text-slate-900">
                {formatINR(createdOrder.totalInPaise)}
              </p>
              <p className="text-xs text-slate-500">
                Status: {createdOrder.status} ({createdOrder.deliveryMethod} delivery)
              </p>
            </div>
          </div>

          {/* Payment Service Boundary Notice */}
          <div className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
            <div className="flex items-start gap-3">
              <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900">
                  Payment Gateway Handoff (Next Phase)
                </p>
                <p className="text-xs leading-relaxed text-slate-600">
                  Checkout and order creation are complete up to the Payment Service boundary. UPI,
                  Cards, NetBanking, and Razorpay/Stripe payment processing will be connected in the
                  next phase.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              className="h-11 flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 font-bold text-white"
              asChild
            >
              <Link href="/orders">
                <Package className="h-4 w-4" /> View My Orders
              </Link>
            </Button>
            <Button variant="outline" size="lg" className="h-11 flex-1 rounded-xl" asChild>
              <Link href="/">Continue Shopping</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Progress Stepper */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Confirm your delivery address and review your order before payment
          </p>
        </div>

        <nav
          aria-label="Checkout progress"
          className="rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 sm:px-5"
        >
          <ol className="flex items-center gap-2 sm:gap-3">
            {/* Step 1: Completed */}
            <li className="flex items-center gap-2.5">
              <Link
                href="/cart"
                className="group flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/25 transition-transform group-hover:scale-105">
                  <Check className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
                </span>
                <div className="leading-tight">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-600">
                    Done
                  </span>
                  <span className="text-xs font-bold text-slate-800 group-hover:text-emerald-700 sm:text-sm">
                    Cart
                  </span>
                </div>
              </Link>
            </li>

            {/* Connector 1 -> 2 */}
            <li aria-hidden="true" className="h-0.5 w-6 rounded-full bg-emerald-400 sm:w-10" />

            {/* Step 2: Current */}
            <li aria-current="step" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 text-xs font-bold text-white shadow-md shadow-indigo-500/25 ring-4 ring-indigo-500/15">
                2
              </span>
              <div className="leading-tight">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                  Step 2 of 3
                </span>
                <span className="whitespace-nowrap text-xs font-extrabold text-slate-900 sm:text-sm">
                  Address &amp; Review
                </span>
              </div>
            </li>

            {/* Connector 2 -> 3 */}
            <li aria-hidden="true" className="h-0.5 w-6 rounded-full bg-slate-200 sm:w-10" />

            {/* Step 3: Upcoming */}
            <li className="flex items-center gap-2.5 opacity-65">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 bg-white text-xs font-bold text-slate-500">
                3
              </span>
              <div className="leading-tight">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Next
                </span>
                <span className="text-xs font-semibold text-slate-500 sm:text-sm">Payment</span>
              </div>
            </li>
          </ol>
        </nav>
      </div>

      {detailedItems.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          description="Add products to your shopping cart before proceeding to checkout."
          action={
            <Button asChild>
              <Link href="/products">
                <ShoppingBag className="h-4 w-4" /> Browse Products
              </Link>
            </Button>
          }
        />
      ) : !isAuthenticated ? (
        <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">Sign in to complete checkout</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your {detailedItems.reduce((s, i) => s + i.quantity, 0)} cart item(s) are saved. Sign in
            or create an account to confirm your delivery address and place your order.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              className="h-11 flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 font-bold text-white"
              asChild
            >
              <Link href="/login">Sign In to Continue</Link>
            </Button>
            <Button variant="outline" size="lg" className="h-11 flex-1 rounded-xl" asChild>
              <Link href="/register">Create Account</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Address + Delivery Method + Item Review */}
          <div className="space-y-6 lg:col-span-8">
            {/* Step 1: Delivery Address */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                  <MapPin className="h-4.5 w-4.5 text-indigo-600" /> Delivery Address
                </h2>
                <button
                  type="button"
                  onClick={() => setUseCustomAddress((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {useCustomAddress ? 'Use Saved Address' : 'Add New Address'}
                </button>
              </div>

              {addressesLoading ? (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Skeleton className="h-32 rounded-2xl" />
                  <Skeleton className="h-32 rounded-2xl" />
                </div>
              ) : !useCustomAddress ? (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {addressOptions.map((addr) => {
                    const active = (selectedAddressId || addressOptions[0]?.id) === addr.id;
                    const savedMatch = savedAddresses.find((s) => s._id === addr.id);
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => setSelectedAddressId(addr.id ?? '')}
                        className={cn(
                          'rounded-2xl border p-4 text-left transition-all',
                          active
                            ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/15'
                            : 'border-slate-200 hover:border-slate-300',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={active ? 'primary' : 'default'}>
                              {addr.label || 'Home'}
                            </Badge>
                            {savedMatch?.isDefaultShipping ? (
                              <Badge variant="success" className="text-[10px]">
                                Default
                              </Badge>
                            ) : null}
                          </div>
                          <span className="text-xs font-semibold text-slate-500">
                            {addr.pincode}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm font-bold text-slate-900">{addr.fullName}</p>
                        <p className="mt-1 text-xs text-slate-600">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ''}
                        </p>
                        <p className="text-xs text-slate-600">
                          {addr.city}, {addr.state} - {addr.pincode}
                        </p>
                        <p className="mt-1.5 text-xs font-medium text-slate-500">
                          Mobile: {addr.phone}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit(handleSaveCustomAddress)}
                  className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
                  noValidate
                >
                  <div className="space-y-1">
                    <Label htmlFor="addr-name">Full Name</Label>
                    <Input id="addr-name" placeholder="Aarav Sharma" {...register('fullName')} />
                    {errors.fullName ? (
                      <p className="text-xs text-rose-600">{errors.fullName.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="addr-phone">Mobile Number</Label>
                    <Input id="addr-phone" placeholder="9876543210" {...register('phone')} />
                    {errors.phone ? (
                      <p className="text-xs text-rose-600">{errors.phone.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="addr-line1">Flat, House no., Building, Street</Label>
                    <Input
                      id="addr-line1"
                      placeholder="42, 100 Feet Road, Indiranagar"
                      {...register('line1')}
                    />
                    {errors.line1 ? (
                      <p className="text-xs text-rose-600">{errors.line1.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="addr-city">City</Label>
                    <Input id="addr-city" placeholder="Bengaluru" {...register('city')} />
                    {errors.city ? (
                      <p className="text-xs text-rose-600">{errors.city.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="addr-state">State</Label>
                    <Input id="addr-state" placeholder="Karnataka" {...register('state')} />
                    {errors.state ? (
                      <p className="text-xs text-rose-600">{errors.state.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="addr-pin">PIN Code</Label>
                    <Input
                      id="addr-pin"
                      maxLength={6}
                      placeholder="560038"
                      {...register('pincode')}
                    />
                    {errors.pincode ? (
                      <p className="text-xs text-rose-600">{errors.pincode.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="addr-landmark">Landmark (Optional)</Label>
                    <Input id="addr-landmark" placeholder="Near Metro" {...register('landmark')} />
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" variant="outline" size="sm">
                      Save Address for This Order
                    </Button>
                    {customAddress ? (
                      <span className="ml-3 text-xs font-semibold text-emerald-700">
                        ✓ Using {customAddress.city} ({customAddress.pincode})
                      </span>
                    ) : null}
                  </div>
                </form>
              )}
            </section>

            {/* Step 2: Delivery Speed */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                <Truck className="h-4.5 w-4.5 text-indigo-600" /> Delivery Speed
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('standard')}
                  className={cn(
                    'flex items-start justify-between rounded-2xl border p-4 text-left transition-all',
                    deliveryMethod === 'standard'
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/15'
                      : 'border-slate-200 hover:border-slate-300',
                  )}
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">Standard Delivery</p>
                    <p className="mt-0.5 text-xs text-slate-500">Arrives in 2–3 business days</p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700">
                    {subtotal >= 49900 ? 'FREE' : formatINR(4900)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMethod('express')}
                  className={cn(
                    'flex items-start justify-between rounded-2xl border p-4 text-left transition-all',
                    deliveryMethod === 'express'
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/15'
                      : 'border-slate-200 hover:border-slate-300',
                  )}
                >
                  <div>
                    <p className="inline-flex items-center gap-1 text-sm font-bold text-slate-900">
                      <Zap className="h-3.5 w-3.5 text-amber-500" /> Express Delivery
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">Guaranteed tomorrow by 9 PM</p>
                  </div>
                  <span className="text-xs font-bold text-slate-900">{formatINR(9900)}</span>
                </button>
              </div>
            </section>

            {/* Step 3: Order Items Review */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                <Package className="h-4.5 w-4.5 text-indigo-600" /> Review Items (
                {detailedItems.reduce((s, i) => s + i.quantity, 0)})
              </h2>
              <div className="mt-4 divide-y divide-slate-100">
                {detailedItems.map(({ product, quantity }) => (
                  <div key={product.id} className="flex items-center gap-4 py-3.5">
                    <Image
                      src={product.image}
                      alt={product.name}
                      width={64}
                      height={64}
                      className="h-16 w-16 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {product.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Qty: {quantity} · Sold by {product.sellerName}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-slate-900">
                      {formatINR(product.priceInPaise * quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column: Sticky Order Summary & Payment Handoff */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Order Summary</h2>

              <div className="mt-4">
                <CouponBox subtotalInPaise={subtotal} deliveryChargeInPaise={baseDeliveryCharge} />
              </div>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total MRP</dt>
                  <dd className="font-medium text-slate-900">{formatINR(totalMrp)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Product Discount</dt>
                  <dd className="font-medium text-emerald-700">−{formatINR(discount)}</dd>
                </div>
                {couponDiscount > 0 ? (
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Coupon ({appliedCoupon?.code})</dt>
                    <dd className="font-medium text-emerald-700">−{formatINR(couponDiscount)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <dt className="text-slate-600">Delivery Charges</dt>
                  <dd className="font-medium text-slate-900">
                    {deliveryCharge === 0 ? (
                      <span className="text-emerald-700">FREE</span>
                    ) : (
                      formatINR(deliveryCharge)
                    )}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-slate-900">
                  <dt>Total Payable</dt>
                  <dd>{formatINR(totalPayable)}</dd>
                </div>
              </dl>

              {totalSavings > 0 ? (
                <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                  You save {formatINR(totalSavings)} on this order!
                </p>
              ) : null}

              {submitError ? (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <Button
                size="lg"
                className="mt-5 h-12 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 font-bold text-white shadow-md shadow-indigo-500/20 hover:opacity-95"
                onClick={handleProceedToPayment}
                disabled={submitting}
              >
                <CreditCard className="h-4 w-4" />
                {submitting ? 'Creating Order...' : 'Continue to Payment'}
              </Button>

              <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Orders are created securely via DMarket API Gateway</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
