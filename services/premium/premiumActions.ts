import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { recordAiConsent } from '@/services/aiConsentRecord';
import { getOrCreateDeviceKey } from '@/services/premium/deviceKeyStore';
import {
  fetchPremiumConfig,
  getPremiumStatus,
  purchaseAndEnroll,
  refreshPremiumUsage,
  resetPremium,
  restoreAndEnroll,
} from '@/services/premium/premiumService';
import { getMonthlyPriceString } from '@/services/premium/revenueCat';
import type { PremiumProgress } from '@/utils/premium/premiumActivity';
import { needsPremiumConsent, PREMIUM_CONSENT_VERSION } from '@/utils/premium/premiumConsent';
import type {
  HostedConfig,
  PremiumActionFailure,
  PremiumResult,
  PremiumStatus,
  SessionGrant,
  UsageSnapshot,
} from '@/utils/premium/premiumState';

export type PremiumOverview = {
  status: PremiumStatus;
  usage: UsageSnapshot | null;
  config: HostedConfig | null;
  configFailure: PremiumActionFailure | null;
  priceString: string | null;
};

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

  let priceString: string | null = null;

  if ((status === 'not_enrolled' || status === 'revoked') && config?.acceptingNew === true) {
    const key = await getOrCreateDeviceKey().catch(() => null);

    priceString = key ? await getMonthlyPriceString(key.rcId) : null;
  }

  return { status, usage, config, configFailure, priceString };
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

  if (result.ok) {
    await switchOnWhenConsented().catch(() => undefined);
  }

  return result;
}

export function subscribeToPremium(
  onProgress: (stage: PremiumProgress) => void
): Promise<PremiumResult<SessionGrant>> {
  return enrollThenSwitchOn(purchaseAndEnroll(onProgress));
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

export async function disableHostedIfRemoved(status: PremiumStatus): Promise<boolean> {
  if (status !== 'removed' && status !== 'revoked') {
    return false;
  }

  await SettingsService.set(SETTINGS.useHostedAi, false);

  return true;
}
