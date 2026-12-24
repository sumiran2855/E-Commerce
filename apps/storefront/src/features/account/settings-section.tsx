'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AlertTriangle, Bell, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@nextcommerce/auth-client';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  useToast,
} from '@nextcommerce/ui';
import { apiGateway, ApiClientError, type UserProfileDto } from '@/lib/api-gateway';

export interface SettingsSectionProps {
  profile: UserProfileDto;
  onProfileUpdated: (profile: UserProfileDto) => void;
}

export function SettingsSection({ profile, onProfileUpdated }: SettingsSectionProps) {
  const router = useRouter();
  const { logout } = useAuth();
  const { notify } = useToast();

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Preferences state
  const [prefsSaving, setPrefsSaving] = useState(false);
  const prefs = profile.preferences ?? {
    emailNotifications: true,
    smsNotifications: true,
    promoOffers: true,
  };

  // Deletion dialog state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setPwdError(null);
    if (!currentPassword) return setPwdError('Please enter your current password.');
    if (newPassword.length < 8) {
      return setPwdError('New password must be at least 8 characters.');
    }
    if (newPassword !== confirmPassword) {
      return setPwdError('New password and confirmation do not match.');
    }

    setPwdSaving(true);
    try {
      await apiGateway.auth.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify({
        title: 'Password updated',
        description: 'Your password has been changed securely.',
      });
    } catch (err) {
      setPwdError(err instanceof ApiClientError ? err.message : 'Unable to update password.');
    } finally {
      setPwdSaving(false);
    }
  }

  async function handleTogglePreference(key: keyof typeof prefs) {
    setPrefsSaving(true);
    try {
      const res = await apiGateway.users.updateMe({
        preferences: { [key]: !prefs[key] },
      });
      onProfileUpdated(res.data);
      notify({ title: 'Preferences saved' });
    } catch (err) {
      notify({
        title: 'Failed to update preferences',
        description: err instanceof ApiClientError ? err.message : 'Please try again.',
      });
    } finally {
      setPrefsSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    notify({ title: 'Signed out', description: 'You have been signed out securely.' });
    router.replace('/');
  }

  async function handleDeletionRequest(e: FormEvent) {
    e.preventDefault();
    setDeleteError(null);
    if (confirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm.');
      return;
    }

    setDeleteBusy(true);
    try {
      const res = await apiGateway.users.requestDeletion({
        confirmText: confirmText.trim().toUpperCase(),
        reason: deleteReason.trim() || undefined,
      });
      onProfileUpdated({
        ...profile,
        deletionRequestedAt: res.data.deletionRequestedAt,
      });
      setDeleteOpen(false);
      setConfirmText('');
      setDeleteReason('');
      notify({
        title: 'Deletion request submitted',
        description: 'Our team will process your account deletion request shortly.',
      });
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : 'Unable to submit request.');
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Change Password */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <KeyRound className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            Change Password
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Updating your password will sign out other active devices
          </p>
        </div>

        {pwdError ? (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
          >
            {pwdError}
          </div>
        ) : null}

        <form onSubmit={handlePasswordChange} className="grid gap-4 sm:grid-cols-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="pwd-current">Current Password</Label>
            <Input
              id="pwd-current"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-10.5 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pwd-new">New Password</Label>
            <Input
              id="pwd-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="h-10.5 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pwd-confirm">Confirm New Password</Label>
            <Input
              id="pwd-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-10.5 rounded-xl"
            />
          </div>
          <div className="flex justify-end sm:col-span-3">
            <Button
              type="submit"
              disabled={pwdSaving}
              className="h-10 rounded-xl bg-slate-900 px-5 text-xs font-bold text-white hover:bg-indigo-600"
            >
              {pwdSaving ? 'Updating...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </section>

      {/* Notification Preferences */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
          <Bell className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          Communication Preferences
        </h2>
        <div className="divide-y divide-slate-100">
          {(
            [
              {
                key: 'emailNotifications',
                title: 'Order & Email Updates',
                desc: 'Receive order confirmations, invoices, and delivery alerts via email.',
              },
              {
                key: 'smsNotifications',
                title: 'SMS Delivery Alerts',
                desc: 'Get real-time shipping updates on your registered mobile number.',
              },
              {
                key: 'promoOffers',
                title: 'Offers, Coupons & Rewards',
                desc: 'Stay informed about DMarket Coins and exclusive member sales.',
              },
            ] as const
          ).map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                disabled={prefsSaving}
                onChange={() => void handleTogglePreference(item.key)}
                aria-label={item.title}
                className="h-4.5 w-4.5 cursor-pointer rounded accent-indigo-600"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Sign Out & Danger Zone */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              Session Security
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Sign out from this browser and clear all active authentication tokens and session
              data.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleLogout()}
            className="mt-4 h-10 w-full rounded-xl text-xs font-bold"
          >
            <LogOut className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Sign Out Securely
          </Button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-rose-200 bg-rose-50/40 p-6">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-rose-800">
              <AlertTriangle className="h-5 w-5 text-rose-600" aria-hidden="true" />
              Delete Account
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-rose-700/80">
              {profile.deletionRequestedAt
                ? `Deletion requested on ${new Date(profile.deletionRequestedAt).toLocaleDateString('en-IN')}.`
                : 'Submit a permanent account deletion request. This action requires confirmation.'}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(profile.deletionRequestedAt)}
            onClick={() => setDeleteOpen(true)}
            className="mt-4 h-10 w-full rounded-xl border-rose-300 bg-white text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
          >
            {profile.deletionRequestedAt ? 'Deletion Request Pending' : 'Request Account Deletion'}
          </Button>
        </div>
      </section>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-rose-700">Confirm Account Deletion</DialogTitle>
            <DialogDescription>
              Type <strong>DELETE</strong> below to submit your account deletion request.
            </DialogDescription>
          </DialogHeader>

          {deleteError ? (
            <p role="alert" className="mb-2 text-xs font-medium text-rose-600">
              {deleteError}
            </p>
          ) : null}

          <form onSubmit={handleDeletionRequest} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="del-confirm">Type DELETE to confirm</Label>
              <Input
                id="del-confirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="del-reason">Reason (Optional)</Label>
              <Input
                id="del-reason"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Tell us why you're leaving"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={deleteBusy}
                className="bg-rose-600 text-white hover:bg-rose-700"
              >
                {deleteBusy ? 'Submitting...' : 'Submit Request'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
