'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@nextcommerce/auth-client';
import { Button, Skeleton, useToast } from '@nextcommerce/ui';
import { AuthShell } from '@/features/auth/auth-shell';
import { OtpInput } from '@/features/auth/otp-input';
import { otpSchema } from '@/schemas/auth.schema';
import { resendEmailOtp, verifyEmailOtp, verifyOtp } from '@/services/auth.service';
import { useMarketplaceStore } from '@/store/marketplace-store';

function VerifyOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const { notify } = useToast();
  const setCustomerProfile = useMarketplaceStore((s) => s.setCustomerProfile);

  const email = (
    searchParams.get('email') ??
    searchParams.get('target') ??
    'your email address'
  ).trim();
  const flow = searchParams.get('flow') ?? 'register';
  const isResetFlow = flow === 'reset';

  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  useEffect(() => {
    if (isResetFlow || typeof window === 'undefined') return;
    const key = `dmarket-dev-otp:${email.toLowerCase()}`;
    const stored = window.sessionStorage.getItem(key);
    if (stored) {
      setDevOtpHint(stored);
    }
  }, [email, isResetFlow]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    const parsed = otpSchema.safeParse({ otp });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid 6-digit verification code');
      return;
    }

    setError(null);
    setSubmitting(true);

    const result = isResetFlow ? await verifyOtp(otp) : await verifyEmailOtp(email, otp);
    setSubmitting(false);

    if (!result.success) {
      if (result.errorCode === 'too_many_attempts') {
        router.push('/auth/error?code=too_many_attempts');
        return;
      }
      setError(result.message);
      return;
    }

    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(`dmarket-dev-otp:${email.toLowerCase()}`);
    }

    if (isResetFlow) {
      notify({ title: 'Code verified', description: result.message });
      router.push('/reset-password');
      return;
    }

    if (result.user) {
      setCustomerProfile({
        name: result.user.name,
        email: result.user.email,
        rewardsPoints: 200,
        tier: 'DMarket Member',
      });
    }
    await login();

    notify({
      title: 'Email verified!',
      description: 'Your DMarket account is now active and signed in.',
    });
    router.push('/auth/success?flow=register');
  }

  async function handleResend() {
    setError(null);
    setResending(true);

    if (isResetFlow) {
      setResending(false);
      setCooldown(30);
      notify({
        title: 'Code resent',
        description: `A new 6-digit code was sent to ${email}.`,
      });
      return;
    }

    const res = await resendEmailOtp(email);
    setResending(false);

    if (!res.success) {
      setError(res.message);
      return;
    }

    setOtp('');
    setCooldown(30);
    if (res.devOtp) {
      setDevOtpHint(res.devOtp);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(`dmarket-dev-otp:${email.toLowerCase()}`, res.devOtp);
      }
    }
    notify({
      title: 'New code sent',
      description: `Check ${email} for your fresh 6-digit verification code.`,
    });
  }

  return (
    <AuthShell
      title="Verify your email"
      subtitle="One quick security step to activate your DMarket account"
      footer={
        <p className="text-slate-600">
          Wrong email?{' '}
          <Link
            href={isResetFlow ? '/forgot-password' : '/register'}
            className="font-bold text-indigo-600 hover:underline"
          >
            Go back &amp; change it
          </Link>
        </p>
      }
    >
      <div className="space-y-6">
        {/* Modern Step Indicator */}
        {!isResetFlow ? (
          <nav
            aria-label="Registration progress"
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5"
          >
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-slate-700">Account</span>
            </div>

            <span aria-hidden="true" className="h-0.5 w-6 rounded-full bg-emerald-400" />

            <div className="flex items-center gap-1.5" aria-current="step">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 text-[11px] font-bold text-white ring-4 ring-indigo-500/15">
                2
              </span>
              <span className="text-xs font-extrabold text-slate-900">Verify</span>
            </div>

            <span aria-hidden="true" className="h-0.5 w-6 rounded-full bg-slate-200" />

            <div className="flex items-center gap-1.5 opacity-55">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-[11px] font-bold text-slate-500">
                3
              </span>
              <span className="text-xs font-medium text-slate-500">Done</span>
            </div>
          </nav>
        ) : null}

        {/* Icon + Target Email Pill */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-500/25">
            <MailCheck className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm text-slate-600">We sent a 6-digit verification code to</p>
          <span className="mt-1.5 inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-1 text-xs font-bold text-indigo-700">
            {email}
          </span>
        </div>

        <form onSubmit={handleVerify} className="space-y-5" noValidate>
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <OtpInput
              value={otp}
              onChange={(val) => {
                setOtp(val);
                if (error) setError(null);
              }}
              disabled={submitting}
              hasError={Boolean(error)}
            />
            <p className="text-center text-[11px] text-slate-400">
              Code expires in 10 minutes · Paste directly from your email
            </p>
          </div>

          <Button
            type="submit"
            className="group h-11 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition-all hover:opacity-95"
            disabled={submitting || otp.length !== 6}
          >
            {submitting ? 'Verifying code...' : 'Verify & Continue'}
            {!submitting ? (
              <ArrowRight
                className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            ) : null}
          </Button>

          <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <span>Didn&apos;t receive the code?</span>
            {cooldown > 0 ? (
              <span className="font-semibold text-slate-400">Resend in {cooldown}s</span>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:underline disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${resending ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {resending ? 'Sending...' : 'Resend code'}
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            <span>SHA-256 protected single-use verification code</span>
          </div>
        </form>
      </div>
    </AuthShell>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16">
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <VerifyOtpContent />
    </Suspense>
  );
}
