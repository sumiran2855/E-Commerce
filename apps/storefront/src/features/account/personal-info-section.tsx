'use client';

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, CheckCircle2, Trash2, User } from 'lucide-react';
import { Button, Input, Label, useToast } from '@nextcommerce/ui';
import {
  apiGateway,
  ApiClientError,
  type GenderValue,
  type UserProfileDto,
} from '@/lib/api-gateway';

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_BYTES = 2 * 1024 * 1024;

export interface PersonalInfoSectionProps {
  profile: UserProfileDto;
  onProfileUpdated: (profile: UserProfileDto) => void;
}

export function PersonalInfoSection({ profile, onProfileUpdated }: PersonalInfoSectionProps) {
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(
    profile.dateOfBirth ? profile.dateOfBirth.slice(0, 10) : '',
  );
  const [gender, setGender] = useState<GenderValue | ''>(profile.gender ?? '');
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const initials =
    profile.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'DM';

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccessMsg(null);

    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Please upload a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Profile image must be 2 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setAvatarBusy(true);
      try {
        const res = await apiGateway.users.updateAvatar(dataUrl);
        onProfileUpdated(res.data);
        setSuccessMsg('Profile photo updated.');
        notify({ title: 'Photo updated', description: 'Your new profile image is saved.' });
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : 'Unable to upload profile image.');
      } finally {
        setAvatarBusy(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleRemoveAvatar() {
    setError(null);
    setAvatarBusy(true);
    try {
      const res = await apiGateway.users.removeAvatar();
      onProfileUpdated(res.data);
      notify({ title: 'Photo removed', description: 'Your profile image has been removed.' });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to remove profile image.');
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (phone.trim() && !/^(\+91[-\s]?)?[6-9]\d{9}$/.test(phone.trim())) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiGateway.users.updateMe({
        fullName: fullName.trim(),
        phone: phone.trim(),
        ...(dateOfBirth ? { dateOfBirth } : {}),
        ...(gender ? { gender } : {}),
      });
      onProfileUpdated(res.data);
      setSuccessMsg('Personal information saved successfully.');
      notify({ title: 'Profile saved', description: 'Your details have been updated.' });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 border-b border-slate-100 pb-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <User className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          Personal Information
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Update your profile photo and basic account details
        </p>
      </div>

      {/* Avatar Row */}
      <div className="mb-7 flex flex-wrap items-center gap-5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
        {profile.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt={profile.fullName}
            className="h-20 w-20 rounded-2xl border border-slate-200 object-cover shadow-xs"
          />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-2xl font-extrabold text-white shadow-sm">
            {initials}
          </div>
        )}

        <div className="space-y-2">
          <p className="text-sm font-bold text-slate-900">Profile Photo</p>
          <p className="text-xs text-slate-500">PNG, JPEG, or WebP · Max size 2 MB</p>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void handleAvatarChange(e)}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={avatarBusy}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 rounded-lg text-xs font-semibold"
            >
              <Camera className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {avatarBusy ? 'Uploading...' : 'Upload Photo'}
            </Button>
            {profile.avatarUrl ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={avatarBusy}
                onClick={() => void handleRemoveAvatar()}
                className="h-8 rounded-lg border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}
      {successMsg ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="acct-fullname">Full Name</Label>
          <Input
            id="acct-fullname"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="h-10.5 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="acct-email">Email Address</Label>
          <Input
            id="acct-email"
            value={profile.email}
            disabled
            className="h-10.5 rounded-xl bg-slate-100 text-slate-500"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="acct-phone">Phone Number (India)</Label>
          <Input
            id="acct-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
            className="h-10.5 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="acct-dob">Date of Birth</Label>
          <Input
            id="acct-dob"
            type="date"
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className="h-10.5 rounded-xl"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="acct-gender">Gender (Optional)</Label>
          <select
            id="acct-gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as GenderValue | '')}
            className="h-10.5 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
          >
            <option value="">Prefer not to specify</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
            <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
          </select>
        </div>

        <div className="flex justify-end pt-2 sm:col-span-2">
          <Button
            type="submit"
            disabled={saving}
            className="h-10.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 text-sm font-bold text-white shadow-sm hover:opacity-95"
          >
            {saving ? 'Saving Changes...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </section>
  );
}
