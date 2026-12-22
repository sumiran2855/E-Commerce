'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Calendar, CreditCard, Lock, MapPin, Package, ShoppingBag, Truck } from 'lucide-react';
import { useAuth } from '@nextcommerce/auth-client';
import { Badge, Button, EmptyState, Skeleton } from '@nextcommerce/ui';
import { formatINR } from '@nextcommerce/utilities';
import type { OrderRecordDto } from '@/lib/api-gateway';
import { fetchCustomerOrders } from '@/services/checkout.service';

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Order Placed',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Payment Pending',
  PAID: 'Paid',
  FAILED: 'Payment Failed',
  REFUNDED: 'Refunded',
};

export default function OrdersPage() {
  const { isAuthenticated } = useAuth();
  const [orders, setOrders] = useState<OrderRecordDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    void fetchCustomerOrders().then((res) => {
      if (!active) return;
      setOrders(res.orders);
      setError(res.error ?? null);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            My Orders
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your recent DMarket purchases and payment status
          </p>
        </div>
        <Button variant="outline" className="rounded-xl" asChild>
          <Link href="/products">Continue Shopping</Link>
        </Button>
      </div>

      {!isAuthenticated ? (
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">Sign in to view your orders</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Access order history, invoices, and delivery tracking.
          </p>
          <Button
            className="mt-5 h-10 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 font-bold text-white"
            asChild
          >
            <Link href="/login">Sign In</Link>
          </Button>
        </div>
      ) : loading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : error ? (
        <EmptyState
          title="Unable to load orders"
          description={error}
          action={
            <Button variant="outline" onClick={() => window.location.reload()}>
              Retry
            </Button>
          }
        />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders placed yet"
          description="Once you proceed through checkout, your orders will appear here."
          action={
            <Button asChild>
              <Link href="/products">
                <ShoppingBag className="h-4 w-4" /> Start Shopping
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const orderLabel = ORDER_STATUS_LABELS[order.status] ?? order.status;
            const paymentLabel = PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus;
            const formattedDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });

            return (
              <article
                key={order._id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md"
              >
                {/* Order Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5 text-xs">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">Order</span>
                      <span className="font-mono font-bold text-slate-900">
                        #{order.orderNumber}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>Placed on {formattedDate}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary" className="font-semibold">
                      {orderLabel}
                    </Badge>
                    <Badge variant="warning" className="gap-1 font-semibold">
                      <CreditCard className="h-3 w-3" />
                      {paymentLabel}
                    </Badge>
                  </div>
                </div>

                {/* Order Items */}
                <div className="divide-y divide-slate-100 px-5 py-2">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="flex items-center gap-4 py-3.5"
                    >
                      {item.imageSnapshot ? (
                        <Image
                          src={item.imageSnapshot}
                          alt={item.titleSnapshot}
                          width={64}
                          height={64}
                          className="h-16 w-16 shrink-0 rounded-xl border border-slate-100 object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                          <Package className="h-6 w-6" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {item.titleSnapshot}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Qty: {item.quantity} × {formatINR(item.unitPriceInPaise)}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-slate-900">
                        {formatINR(item.unitPriceInPaise * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Order Footer */}
                <div className="flex flex-col justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5 text-xs sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                    {order.shippingAddress ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                        <span>
                          Deliver to{' '}
                          <strong className="text-slate-800">
                            {order.shippingAddress.fullName}
                          </strong>
                          , {order.shippingAddress.city} ({order.shippingAddress.pincode})
                        </span>
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 capitalize text-slate-500">
                      <Truck className="h-3.5 w-3.5 text-slate-400" />
                      {order.deliveryMethod} delivery (
                      {order.deliveryChargeInPaise === 0
                        ? 'Free'
                        : formatINR(order.deliveryChargeInPaise)}
                      )
                    </span>
                  </div>

                  <div className="flex items-center gap-2 sm:text-right">
                    <span className="text-slate-500">Total Payable:</span>
                    <span className="text-base font-extrabold text-slate-900">
                      {formatINR(order.totalInPaise)}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
