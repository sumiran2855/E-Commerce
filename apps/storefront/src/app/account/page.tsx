import type { Metadata } from 'next';
import { AccountDashboard } from '@/features/account/account-dashboard';

export const metadata: Metadata = {
  title: 'My Account',
  description:
    'Manage your DMarket profile, saved addresses, order history, coupons, and security settings.',
};

export default function AccountPage() {
  return <AccountDashboard />;
}
