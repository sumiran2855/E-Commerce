import type { Metadata } from 'next';
import { RewardsView } from '@/features/rewards/rewards-view';

export const metadata: Metadata = {
  title: 'Rewards & Offers',
  description:
    'Discover active DMarket coupon codes, exclusive member discounts, and redeem DMarket Coins for instant checkout vouchers.',
};

export default function RewardsPage() {
  return <RewardsView />;
}
