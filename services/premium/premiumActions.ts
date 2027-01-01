import { hasHostedAi } from '@/constants/premiumPlans';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { recordAiConsent } from '@/services/aiConsentRecord';
import { getOrCreateDeviceKey } from '@/services/premium/deviceKeyStore';
import {
  fetchPremiumConfig,
  getPremiumPlan,
  getPremiumStatus,
  purchaseAndEnroll,
  refreshPremiumUsage,
  resetPremium,
  restoreAndEnroll,
} from '@/services/premium/premiumService';
import { getPlanPrices } from '@/services/premium/revenueCat';
import type { PremiumProgress } from '@/utils/premium/premiumActivity';
import { needsPremiumConsent, PREMIUM_CONSENT_VERSION } from '@/utils/premium/premiumConsent';
import {
  DEFAULT_PLAN,
  type HostedConfig,
  NO_PLAN_PRICES,
  type PlanPrices,
  type PremiumActionFailure,
  type PremiumPlan,
  type PremiumResult,
  type PremiumStatus,
  type SessionGrant,
  type UsageSnapshot,
} from '@/utils/premium/premiumState';
import { phaseOf, planOffers } from '@/utils/premium/premiumUiState';

export type PremiumOverview = {
  status: PremiumStatus;
  plan: PremiumPlan | null;
  usage: UsageSnapshot | null;
  config: HostedConfig | null;
  configFailure: PremiumActionFailure | null;
  prices: PlanPrices;
};

async function loadPrices(
  status: PremiumStatus,
  plan: PremiumPlan | null,
  config: HostedConfig | null
): Promise<PlanPrices> {
  const offers = planOffers(phaseOf(status), plan ?? DEFAULT_PLAN, config);

  if (!offers.iron && !offers.cloud) {
    return NO_PLAN_PRICES;
  }

  const key = await getOrCreateDeviceKey().catch(() => null);
  const prices = key ? await getPlanPrices(key.rcId) : null;

  return {
    iron: offers.iron ? (prices?.iron ?? null) : null,
    cloud: offers.cloud ? (prices?.cloud ?? null) : null,
  };
}

export async function loadPremiumOverview(): Promise<PremiumOverview> {
  const [storedStatus, configResult] = await Promise.all([
    getPremiumStatus(),
    fetchPremiumConfig(),
  ]);
  const config = configResult.ok ? configResult.value : null;
  const configFailure = configResult.ok ? null : configResult.failure;

  let status = storedStatus;
  let usage: UsageSnapshot | null = null;

  if (status === 'active' || status === 'exhausted') {
    const result = await refreshPremiumUsage();

    usage = result.ok ? result.value : null;
    status = await getPremiumStatus();
  }

  const plan = usage?.plan ?? (await getPremiumPlan());
  const prices = await loadPrices(status, plan, config);

  return {
    status,
    plan,
    usage,
    config,
    configFailure,
    prices,
  };
}

async function switchOnWhenConsented(): Promise<void> {
  const storedVersion = await SettingsService.get(SETTINGS.premiumConsentVersion);

  if (!needsPremiumConsent({ storedVersion, nextValue: true })) {
    await SettingsService.set(SETTINGS.useHostedAi, true);
  }
}

export type PurchaseResult =
  | (Extract<PremiumResult<SessionGrant>, { ok: true }> & { asksConsent: boolean })
  | Extract<PremiumResult<SessionGrant>, { ok: false }>;

async function enrollThenSwitchOn(
  enroll: Promise<PremiumResult<SessionGrant>>,
  bought: PremiumPlan | null
): Promise<PurchaseResult> {
  const result = await enroll;

  if (!result.ok) {
    return result;
  }

  const opensHostedAi = hasHostedAi(result.value.plan) && (bought === null || hasHostedAi(bought));

  if (opensHostedAi) {
    await switchOnWhenConsented().catch(() => undefined);
  }

  return { ...result, asksConsent: opensHostedAi };
}

export function subscribeToPremium(
  plan: PremiumPlan,
  onProgress: (stage: PremiumProgress) => void
): Promise<PurchaseResult> {
  return enrollThenSwitchOn(purchaseAndEnroll(plan, onProgress), plan);
}

export function restorePremiumAccess(
  onProgress: (stage: PremiumProgress) => void
): Promise<PurchaseResult> {
  return enrollThenSwitchOn(restoreAndEnroll(onProgress), null);
}

export async function recordPremiumConsent(): Promise<void> {
  await SettingsService.set(SETTINGS.premiumConsentVersion, PREMIUM_CONSENT_VERSION);
  await recordAiConsent('hosted', PREMIUM_CONSENT_VERSION);
}

export async function resetPremiumOnThisDevice(): Promise<void> {
  await resetPremium();
  await SettingsService.set(SETTINGS.useHostedAi, false);
}

export async function disableHostedIfRemoved(
  status: PremiumStatus,
  plan: PremiumPlan | null
): Promise<boolean> {
  if (status !== 'removed' && status !== 'revoked' && hasHostedAi(plan ?? DEFAULT_PLAN)) {
    return false;
  }

  await SettingsService.set(SETTINGS.useHostedAi, false);

  return true;
}
