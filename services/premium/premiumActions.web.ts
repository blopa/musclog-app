import type { PremiumOverview, PurchaseResult } from '@/services/premium/premiumActions';
import type { PremiumProgress } from '@/utils/premium/premiumActivity';
import { NO_PLAN_PRICES, type PremiumPlan, type PremiumStatus } from '@/utils/premium/premiumState';

export async function loadPremiumOverview(): Promise<PremiumOverview> {
  return {
    status: 'not_enrolled',
    plan: null,
    usage: null,
    config: null,
    configFailure: 'not_available',
    prices: NO_PLAN_PRICES,
  };
}

export async function subscribeToPremium(
  _plan: PremiumPlan,
  _onProgress: (stage: PremiumProgress) => void
): Promise<PurchaseResult> {
  return { ok: false, failure: 'not_available' };
}

export async function restorePremiumAccess(
  _onProgress: (stage: PremiumProgress) => void
): Promise<PurchaseResult> {
  return { ok: false, failure: 'not_available' };
}

export async function recordPremiumConsent(): Promise<void> {}

export async function resetPremiumOnThisDevice(): Promise<void> {}

export async function disableHostedIfRemoved(
  _status: PremiumStatus,
  _plan: PremiumPlan | null
): Promise<boolean> {
  return false;
}
