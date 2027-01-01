import type { PremiumPlan } from '@/utils/premium/premiumState';

type PlanTraits = {
  productId: string;
  hasHostedAi: boolean;
  isMonthlyPackage: boolean;
  nameKey: string;
  descriptionKey: string;
  headlineKey: string;
  benefitKey: string;
  devicesNoteKey: string;
};

export const PLAN_TRAITS: Record<PremiumPlan, PlanTraits> = {
  iron: {
    productId: 'musclog_premium_monthly',
    hasHostedAi: true,
    isMonthlyPackage: true,
    nameKey: 'premium.title',
    descriptionKey: 'premium.plans.ironDesc',
    headlineKey: 'premium.paywall.headline',
    benefitKey: 'premium.benefit',
    devicesNoteKey: 'premium.devicesNote',
  },
  cloud: {
    productId: 'musclog_cloud_monthly',
    hasHostedAi: false,
    isMonthlyPackage: false,
    nameKey: 'cloud.title',
    descriptionKey: 'premium.plans.cloudDesc',
    headlineKey: 'premium.cloudPaywall.headline',
    benefitKey: 'premium.cloudPlan.benefit',
    devicesNoteKey: 'premium.cloudPaywall.devicesNote',
  },
};

export const hasHostedAi = (plan: PremiumPlan | null): boolean =>
  PLAN_TRAITS[plan ?? 'iron'].hasHostedAi;
