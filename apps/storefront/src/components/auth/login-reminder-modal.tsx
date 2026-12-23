'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Heart, Package, ShieldCheck, Sparkles, UserPlus, Zap } from 'lucide-react';
import { useAuth } from '@nextcommerce/auth-client';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@nextcommerce/ui';

/** Default reminder interval: 90 seconds (within the 1–2 minute requirement). */
export const LOGIN_REMINDER_INTERVAL_MS = 90 * 1000;

const AUTH_ROUTE_PREFIXES = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-otp',
  '/verify-email',
  '/auth',
];

const MEMBER_BENEFITS = [
  {
    icon: Heart,
    title: 'Save your wishlist',
    description: 'Keep favorites ready across every visit',
    iconBg: 'bg-rose-50 text-rose-600',
  },
  {
    icon: Package,
    title: 'Track orders live',
    description: 'Instant updates from checkout to doorstep',
    iconBg: 'bg-indigo-50 text-indigo-600',
  },
  {
    icon: Zap,
    title: 'Unlock member offers',
    description: 'Faster checkout & DMarket Reward Coins',
    iconBg: 'bg-amber-50 text-amber-600',
  },
] as const;

function isAuthRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return AUTH_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export interface LoginReminderModalProps {
  /** Interval between reminders in milliseconds. Defaults to 90 seconds. */
  intervalMs?: number;
}

/**
 * Periodically encourages unauthenticated visitors to sign in while allowing
 * uninterrupted browsing. Never renders for authenticated users or on auth pages.
 */
export function LoginReminderModal({
  intervalMs = LOGIN_REMINDER_INTERVAL_MS,
}: LoginReminderModalProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useAuth();
  const [open, setOpen] = useState(false);

  const shouldSuppress = isLoading || isAuthenticated || isAuthRoute(pathname);

  // Close immediately if the user authenticates or navigates to an auth page.
  useEffect(() => {
    if (shouldSuppress && open) {
      setOpen(false);
    }
  }, [shouldSuppress, open]);

  // Schedule the next reminder only while unauthenticated, on a public page, and closed.
  useEffect(() => {
    if (shouldSuppress || open) {
      return;
    }

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, intervalMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [shouldSuppress, open, intervalMs]);

  const handleDismiss = useCallback(() => {
    setOpen(false);
  }, []);

  const handleSignIn = useCallback(() => {
    setOpen(false);
    router.push('/login');
  }, [router]);

  const handleRegister = useCallback(() => {
    setOpen(false);
    router.push('/register');
  }, [router]);

  if (shouldSuppress) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!nextOpen ? handleDismiss() : setOpen(true))}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[440px] overflow-hidden rounded-3xl border border-slate-200/70 bg-white p-0 shadow-2xl shadow-slate-900/20 [&>button]:right-4 [&>button]:top-4 [&>button]:flex [&>button]:h-8 [&>button]:w-8 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:bg-white/10 [&>button]:text-white/85 [&>button]:opacity-100 [&>button]:backdrop-blur-xs [&>button]:transition-colors [&>button]:hover:bg-white/20 [&>button]:hover:text-white">
        {/* Dark Brand Hero Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-6 pb-6 pt-7 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-indigo-500/25 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-sky-400/20 blur-2xl"
          />

          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-amber-300 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              DMarket Member Access
            </span>

            <DialogHeader className="mt-4 mb-0 space-y-1.5 text-left">
              <DialogTitle className="text-[22px] font-bold leading-tight tracking-tight text-white">
                Sign in for the best DMarket experience
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-slate-300">
                Keep browsing freely, or sign in to personalize your shopping journey in seconds.
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 pb-6 pt-5">
          {/* Benefits List */}
          <ul className="space-y-2.5">
            {MEMBER_BENEFITS.map(({ icon: Icon, title, description, iconBg }) => (
              <li
                key={title}
                className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 transition-colors hover:border-slate-200 hover:bg-slate-50"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{title}</p>
                  <p className="text-xs text-slate-500">{description}</p>
                </div>
              </li>
            ))}
          </ul>

          {/* Actions */}
          <div className="space-y-2.5">
            <Button
              type="button"
              className="group h-11 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-blue-500 hover:shadow-lg hover:shadow-indigo-500/30"
              onClick={handleSignIn}
            >
              Sign In
              <ArrowRight
                className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Button>

            <Button
              type="button"
              variant="outline"
              className="h-11 w-full rounded-xl border-slate-200 bg-white text-sm font-semibold text-slate-800 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
              onClick={handleRegister}
            >
              <UserPlus className="mr-2 h-4 w-4 text-indigo-600" aria-hidden="true" />
              Create an Account
            </Button>

            <button
              type="button"
              onClick={handleDismiss}
              className="w-full rounded-xl py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              Continue browsing as guest
            </button>
          </div>

          {/* Security Footer Note */}
          <div className="flex items-center justify-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            <span>Protected sessions auto-expire for your security</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
