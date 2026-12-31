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
import { getPlanPrices, type PlanPrices } from '@/services/premium/revenueCat';
import type { PremiumProgress } from '@/utils/premium/premiumActivity';
import { needsPremiumConsent, PREMIUM_CONSENT_VERSION } from '@/utils/premium/premiumConsent';
import type {
  HostedConfig,
  PremiumActionFailure,
  PremiumPlan,
  PremiumResult,
  PremiumStatus,
  SessionGrant,
  UsageSnapshot,
} from '@/utils/premium/premiumState';

export type PremiumOverview = {
  status: PremiumStatus;
  plan: PremiumPlan | null;
  usage: UsageSnapshot | null;
  config: HostedConfig | null;
  configFailure: PremiumActionFailure | null;
  priceString: string | null;
  cloudPriceString: string | null;
};

/** The prices of the plans this person can move to from where they are. */
async function loadPrices(
  status: PremiumStatus,
  plan: PremiumPlan | null,
  config: HostedConfig | null
): Promise<PlanPrices> {
  const isSubscriber = status === 'active' || status === 'exhausted';
  const sellsIron =
    config?.acceptingNew === true &&
    (status === 'not_enrolled' || status === 'revoked' || (isSubscriber && plan === 'cloud'));
  const sellsCloud =
    config?.cloudPlan === true &&
    (status === 'not_enrolled' || status === 'revoked' || (isSubscriber && plan === 'iron'));

  if (!sellsIron && !sellsCloud) {
    return { iron: null, cloud: null };
  }

  const key = await getOrCreateDeviceKey().catch(() => null);
  const prices = key ? await getPlanPrices(key.rcId) : null;

  return {
    iron: sellsIron ? (prices?.iron ?? null) : null,
    cloud: sellsCloud ? (prices?.cloud ?? null) : null,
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
    priceString: prices.iron,
    cloudPriceString: prices.cloud,
  };
}

async function switchOnWhenConsented(): Promise<void> {
  const storedVersion = await SettingsService.get(SETTINGS.premiumConsentVersion);

  if (!needsPremiumConsent({ storedVersion, nextValue: true })) {
    await SettingsService.set(SETTINGS.useHostedAi, true);
  }
}

async function enrollThenSwitchOn(
  enroll: Promise<PremiumResult<SessionGrant>>
): Promise<PremiumResult<SessionGrant>> {
  const result = await enroll;

  if (result.ok && result.value.plan === 'iron') {
    await switchOnWhenConsented().catch(() => undefined);
  }

  return result;
}

export function subscribeToPremium(
  plan: PremiumPlan,
  onProgress: (stage: PremiumProgress) => void
): Promise<PremiumResult<SessionGrant>> {
  const enroll = purchaseAndEnroll(plan, onProgress);

  // Buying Cloud never turns the hosted AI on, though a change from Iron still answers Iron.
  return plan === 'cloud' ? enroll : enrollThenSwitchOn(enroll);
}

export function restorePremiumAccess(
  onProgress: (stage: PremiumProgress) => void
): Promise<PremiumResult<SessionGrant>> {
  return enrollThenSwitchOn(restoreAndEnroll(onProgress));
}

export async function recordPremiumConsent(): Promise<void> {
  await SettingsService.set(SETTINGS.premiumConsentVersion, PREMIUM_CONSENT_VERSION);
  await recordAiConsent('hosted', PREMIUM_CONSENT_VERSION);
}

export async function resetPremiumOnThisDevice(): Promise<void> {
  await resetPremium();
  await SettingsService.set(SETTINGS.useHostedAi, false);
}

/** Turns hosted AI off where the subscription no longer gives it. */
export async function disableHostedIfRemoved(
  status: PremiumStatus,
  plan: PremiumPlan | null = null
): Promise<boolean> {
  if (status !== 'removed' && status !== 'revoked' && plan !== 'cloud') {
    return false;
  }

  await SettingsService.set(SETTINGS.useHostedAi, false);

  return true;
}
