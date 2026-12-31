import type { PremiumPlan } from '@/utils/premium/premiumState';

/** The store product of each plan. Google Play adds `:<base plan>` to it, the App Store does not. */
export const PREMIUM_PRODUCT_IDS: Record<PremiumPlan, string> = {
  iron: 'musclog_premium_monthly',
  cloud: 'musclog_cloud_monthly',
};
