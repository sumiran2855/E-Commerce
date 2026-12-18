'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Mail, Phone, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAuth } from '@nextcommerce/auth-client';
import { Button, Input, Label, useToast } from '@nextcommerce/ui';
import { AuthShell } from '@/features/auth/auth-shell';
import { GoogleAuthButton } from '@/features/auth/google-auth-button';
import { PasswordField } from '@/features/auth/password-field';
import { registerSchema, type RegisterFormValues } from '@/schemas/auth.schema';
import { registerCustomer } from '@/services/auth.service';
import { useMarketplaceStore } from '@/store/marketplace-store';

export default function RegisterPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { notify } = useToast();
  const setCustomerProfile = useMarketplaceStore((s) => s.setCustomerProfile);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      mobile: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const passwordValue = watch('password');

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    const result = await registerCustomer({
      fullName: values.fullName,
      email: values.email,
      mobile: values.mobile,
      password: values.password,
    });

    if (!result.success) {
      setServerError(result.message);
      return;
    }

    setCustomerProfile({
      name: result.user?.name ?? values.fullName.trim(),
      email: result.user?.email ?? values.email.trim(),
      rewardsPoints: 200,
      tier: 'DMarket Member',
    });
    await login();

    notify({
      title: 'Welcome to DMarket!',
      description: result.message,
    });
    router.push('/auth/success?flow=register');
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join DMarket for fast delivery, order tracking & exclusive offers"
      footer={
        <p className="text-slate-600">
          Already have an account?{' '}
          <Link href="/login" className="font-bold text-indigo-600 hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <div className="space-y-5">
        <GoogleAuthButton label="Sign up with Google" />

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            or register with your details
          </span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="fullName" className="text-xs font-semibold text-slate-700">
              Full Name
            </Label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="fullName"
                placeholder="Aarav Sharma"
                {...register('fullName')}
                className="h-11 rounded-xl border-slate-200 bg-slate-50/70 pl-10 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-indigo-500/10"
                aria-invalid={Boolean(errors.fullName)}
              />
            </div>
            {errors.fullName ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
              Email Address
            </Label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="email"
                type="email"
                placeholder="aarav@example.com"
                {...register('email')}
                className="h-11 rounded-xl border-slate-200 bg-slate-50/70 pl-10 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-indigo-500/10"
                aria-invalid={Boolean(errors.email)}
              />
            </div>
            {errors.email ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mobile" className="text-xs font-semibold text-slate-700">
              Mobile Number (India)
            </Label>
            <div className="relative">
              <Phone
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="mobile"
                type="tel"
                placeholder="9876543210"
                {...register('mobile')}
                className="h-11 rounded-xl border-slate-200 bg-slate-50/70 pl-10 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-indigo-500/10"
                aria-invalid={Boolean(errors.mobile)}
              />
            </div>
            {errors.mobile ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {errors.mobile.message}
              </p>
            ) : null}
          </div>

          <PasswordField
            id="password"
            label="Password"
            placeholder="Minimum 8 characters"
            showStrength
            watchedValue={passwordValue}
            error={errors.password?.message}
            {...register('password')}
          />

          <PasswordField
            id="confirmPassword"
            label="Confirm Password"
            placeholder="Re-enter your password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <div className="space-y-1">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600">
              <input
                type="checkbox"
                {...register('acceptTerms')}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-indigo-600"
              />
              <span>
                I agree to the{' '}
                <Link href="/terms" className="font-semibold text-indigo-600 underline">
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link href="/privacy-policy" className="font-semibold text-indigo-600 underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {errors.acceptTerms ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {errors.acceptTerms.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="h-11 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition-all hover:opacity-95"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
