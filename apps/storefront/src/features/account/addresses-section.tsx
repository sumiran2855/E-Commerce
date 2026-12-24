'use client';

import { useState, type FormEvent } from 'react';
import { Check, Edit3, MapPin, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Label,
  useToast,
} from '@nextcommerce/ui';
import { apiGateway, ApiClientError, type UserAddressDto } from '@/lib/api-gateway';

export interface AddressesSectionProps {
  addresses: UserAddressDto[];
  onAddressesUpdated: (addresses: UserAddressDto[]) => void;
}

const EMPTY_FORM = {
  label: 'Home',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  pinCode: '',
  country: 'India',
  landmark: '',
  isDefaultShipping: false,
  isDefaultBilling: false,
};

export function AddressesSection({ addresses, onAddressesUpdated }: AddressesSectionProps) {
  const { notify } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAddressDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openAddModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(addr: UserAddressDto) {
    setEditingId(addr._id);
    setForm({
      label: addr.label,
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? '',
      city: addr.city,
      state: addr.state,
      pinCode: addr.pinCode,
      country: addr.country || 'India',
      landmark: addr.landmark ?? '',
      isDefaultShipping: addr.isDefaultShipping,
      isDefaultBilling: addr.isDefaultBilling,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (form.fullName.trim().length < 2) return setFormError('Full name is required.');
    if (!/^(\+91[-\s]?)?[6-9]\d{9}$/.test(form.phone.trim())) {
      return setFormError('Enter a valid 10-digit Indian mobile number.');
    }
    if (form.line1.trim().length < 4) return setFormError('Street address is required.');
    if (!/^[1-9][0-9]{5}$/.test(form.pinCode.trim())) {
      return setFormError('Enter a valid 6-digit PIN code.');
    }

    setSaving(true);
    try {
      const res = editingId
        ? await apiGateway.users.updateAddress(editingId, form)
        : await apiGateway.users.addAddress(form);
      onAddressesUpdated(res.data);
      setModalOpen(false);
      notify({
        title: editingId ? 'Address updated' : 'Address added',
        description: `${form.label} · ${form.city} (${form.pinCode})`,
      });
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Unable to save address.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(addressId: string, type: 'shipping' | 'billing' | 'both') {
    try {
      const res = await apiGateway.users.setDefaultAddress(addressId, type);
      onAddressesUpdated(res.data);
      notify({ title: 'Default address updated' });
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof ApiClientError ? err.message : 'Please try again.',
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiGateway.users.deleteAddress(deleteTarget._id);
      onAddressesUpdated(res.data);
      setDeleteTarget(null);
      notify({ title: 'Address deleted' });
    } catch (err) {
      notify({
        title: 'Delete failed',
        description: err instanceof ApiClientError ? err.message : 'Please try again.',
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <MapPin className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            Saved Addresses
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage your shipping and billing addresses for faster checkout
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={openAddModal}
          className="h-9.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 text-xs font-bold text-white"
        >
          <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Add Address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <EmptyState
          title="No saved addresses yet"
          description="Add your home or work address for quick, accurate deliveries."
          action={
            <Button onClick={openAddModal} size="sm" className="rounded-xl">
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Add Your First Address
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <article
              key={addr._id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/40 p-5 transition-all hover:border-indigo-200 hover:bg-white hover:shadow-sm"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default" className="text-[11px] font-bold">
                    {addr.label}
                  </Badge>
                  {addr.isDefaultShipping ? (
                    <Badge variant="primary" className="gap-1 text-[10px]">
                      <Check className="h-3 w-3" aria-hidden="true" /> Default Shipping
                    </Badge>
                  ) : null}
                  {addr.isDefaultBilling ? (
                    <Badge variant="success" className="gap-1 text-[10px]">
                      <Check className="h-3 w-3" aria-hidden="true" /> Default Billing
                    </Badge>
                  ) : null}
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-900">{addr.fullName}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}
                  </p>
                  <p className="text-xs text-slate-600">
                    {addr.city}, {addr.state} - {addr.pinCode}, {addr.country}
                  </p>
                  {addr.landmark ? (
                    <p className="text-xs text-slate-500">Landmark: {addr.landmark}</p>
                  ) : null}
                  <p className="mt-1.5 text-xs font-medium text-slate-700">Mobile: {addr.phone}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openEditModal(addr)}
                  className="h-8 rounded-lg text-xs font-semibold"
                >
                  <Edit3 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                {!addr.isDefaultShipping || !addr.isDefaultBilling ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleSetDefault(addr._id, 'both')}
                    className="h-8 rounded-lg text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                  >
                    Set Default
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDeleteTarget(addr)}
                  className="ml-auto h-8 rounded-lg border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Address' : 'Add New Address'}</DialogTitle>
            <DialogDescription>
              Enter accurate delivery details for smooth doorstep service.
            </DialogDescription>
          </DialogHeader>

          {formError ? (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {formError}
            </div>
          ) : null}

          <form onSubmit={handleSave} className="grid gap-3.5 sm:grid-cols-2" noValidate>
            <div className="space-y-1">
              <Label htmlFor="addr-label">Label</Label>
              <Input
                id="addr-label"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="Home / Work"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="addr-country">Country</Label>
              <Input
                id="addr-country"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="addr-fullname">Full Name</Label>
              <Input
                id="addr-fullname"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Aarav Sharma"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="addr-phone">Mobile Number</Label>
              <Input
                id="addr-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="addr-line1">Street Address</Label>
              <Input
                id="addr-line1"
                value={form.line1}
                onChange={(e) => setForm({ ...form, line1: e.target.value })}
                placeholder="Flat, House no., Building, Street"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="addr-line2">Apartment / Area (Optional)</Label>
              <Input
                id="addr-line2"
                value={form.line2}
                onChange={(e) => setForm({ ...form, line2: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="addr-city">City</Label>
              <Input
                id="addr-city"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="addr-state">State</Label>
              <Input
                id="addr-state"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="addr-pin">PIN Code</Label>
              <Input
                id="addr-pin"
                maxLength={6}
                value={form.pinCode}
                onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                placeholder="560038"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="addr-landmark">Landmark (Optional)</Label>
              <Input
                id="addr-landmark"
                value={form.landmark}
                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isDefaultShipping}
                  onChange={(e) => setForm({ ...form, isDefaultShipping: e.target.checked })}
                  className="h-4 w-4 rounded accent-indigo-600"
                />
                Default shipping address
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isDefaultBilling}
                  onChange={(e) => setForm({ ...form, isDefaultBilling: e.target.checked })}
                  className="h-4 w-4 rounded accent-indigo-600"
                />
                Default billing address
              </label>
            </div>

            <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="bg-indigo-600 text-white">
                {saving ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Delete saved address?</DialogTitle>
            <DialogDescription>
              This will permanently remove <strong>{deleteTarget?.label}</strong> (
              {deleteTarget?.city} - {deleteTarget?.pinCode}) from your account.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {deleting ? 'Deleting...' : 'Delete Address'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
