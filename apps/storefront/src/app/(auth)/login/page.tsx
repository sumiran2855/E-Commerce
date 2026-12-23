'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAuth } from '@nextcommerce/auth-client';
import { Button, Input, Label, useToast } from '@nextcommerce/ui';
import { AuthShell } from '@/features/auth/auth-shell';
import { GoogleAuthButton } from '@/features/auth/google-auth-button';
import { PasswordField } from '@/features/auth/password-field';
import { loginSchema, type LoginFormValues } from '@/schemas/auth.schema';
import { loginWithPassword } from '@/services/auth.service';
import { useMarketplaceStore } from '@/store/marketplace-store';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { notify } = useToast();
  const setCustomerProfile = useMarketplaceStore((s) => s.setCustomerProfile);
  const [serverError, setServerError] = useState<{ message: string; code?: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
      rememberMe: true,
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    const result = await loginWithPassword(values.identifier, values.password);

    if (!result.success) {
      if (result.errorCode === 'account_not_verified') {
        router.push(
          `/verify-otp?email=${encodeURIComponent(values.identifier.trim().toLowerCase())}&flow=login`,
        );
        return;
      }
      if (result.errorCode === 'account_unavailable') {
        router.push('/auth/error?code=account_unavailable');
        return;
      }
      setServerError({ message: result.message, code: result.errorCode });
      return;
    }

    if (result.user) {
      setCustomerProfile({
        name: result.user.name,
        email: result.user.email,
        rewardsPoints: 450,
        tier: 'DMarket Plus',
      });
    }
    await login();
    notify({
      title: 'Welcome back!',
      description: 'You are now signed in to DMarket.',
    });
    router.push('/');
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to track orders, manage your wishlist, and checkout faster"
      footer={
        <p className="text-slate-600">
          New to DMarket?{' '}
          <Link href="/register" className="font-bold text-indigo-600 hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      <div className="space-y-5">
        <GoogleAuthButton />

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            or sign in with email / mobile
          </span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError.message}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="identifier" className="text-xs font-semibold text-slate-700">
              Email Address or Mobile Number
            </Label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="aarav@example.com or 9876543210"
                {...register('identifier')}
                className="h-11 rounded-xl border-slate-200 bg-slate-50/70 pl-10 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-indigo-500/10"
                aria-invalid={Boolean(errors.identifier)}
              />
            </div>
            {errors.identifier ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {errors.identifier.message}
              </p>
            ) : null}
          </div>

          <PasswordField
            id="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
              <input
                type="checkbox"
                {...register('rememberMe')}
                className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
              />
              <span>Remember me</span>
            </label>

            <Link href="/forgot-password" className="font-semibold text-indigo-600 hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            className="h-11 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition-all hover:opacity-95"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="text-center text-xs leading-relaxed text-slate-400">
          By continuing, you agree to DMarket&apos;s{' '}
          <Link href="/terms" className="underline hover:text-slate-700">
            Terms &amp; Conditions
          </Link>{' '}
          and{' '}
          <Link href="/privacy-policy" className="underline hover:text-slate-700">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </AuthShell>
  );
}
