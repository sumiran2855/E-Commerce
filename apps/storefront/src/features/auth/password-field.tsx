'use client';

import { forwardRef, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Input, Label } from '@nextcommerce/ui';
import { cn } from '@nextcommerce/utilities';
import { evaluatePasswordStrength } from '@/schemas/auth.schema';

export interface PasswordFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string;
  showStrength?: boolean;
  watchedValue?: string;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ id, label, error, showStrength = false, watchedValue = '', className, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const strength = showStrength ? evaluatePasswordStrength(watchedValue) : null;

    const barColors = ['bg-rose-500', 'bg-amber-500', 'bg-indigo-500', 'bg-emerald-500'];

    return (
      <div className="space-y-1.5">
        <Label htmlFor={id} className="text-xs font-semibold text-slate-700">
          {label}
        </Label>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            id={id}
            ref={ref}
            type={visible ? 'text' : 'password'}
            className={cn(
              'h-11 rounded-xl border-slate-200 bg-slate-50/70 pl-10 pr-10 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus-visible:border-indigo-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-indigo-500/10',
              error && 'border-rose-500 focus-visible:ring-rose-500/10',
              className,
            )}
            aria-invalid={Boolean(error)}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {strength && watchedValue.length > 0 ? (
          <div className="space-y-1 pt-0.5">
            <div className="grid grid-cols-4 gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={cn(
                    'h-1.5 rounded-full transition-colors',
                    idx < strength.score
                      ? barColors[Math.max(0, strength.score - 1)]
                      : 'bg-slate-200',
                  )}
                />
              ))}
            </div>
            <p className="text-xs text-slate-500">
              Strength: <span className="font-semibold text-slate-800">{strength.label}</span>
            </p>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);
PasswordField.displayName = 'PasswordField';
