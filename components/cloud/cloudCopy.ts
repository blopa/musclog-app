import type { TFunction } from 'i18next';

import type { CloudError, CloudFailure } from '@/services/cloud/cloudClient';

const FAILURE_KEYS: Partial<Record<CloudFailure, string>> = {
  offline: 'cloud.errors.offline',
  subscription_required: 'cloud.errors.subscription',
  entitlement_unavailable: 'cloud.errors.checking',
  cloud_full: 'cloud.errors.noRoom',
  account_exists: 'cloud.errors.otherSignIn',
  sign_in_method_exists: 'cloud.errors.signInExists',
  link_expired: 'cloud.errors.expired',
  no_account: 'cloud.errors.noAccount',
  consent_outdated: 'cloud.errors.updateApp',
  wrong_sign_in: 'cloud.errors.wrongSignIn',
  unsupported_system: 'cloud.errors.unsupportedSystem',
  unauthorized: 'cloud.errors.removed',
};

const PROVIDER_NAMES: Record<string, string> = {
  google: 'Google',
  apple: 'Apple',
  review: 'Reviewer access',
};

export const providerName = (id: string): string => PROVIDER_NAMES[id] ?? id;

export function cloudFailureText(
  t: TFunction,
  { failure, provider }: CloudError,
  isOn: boolean
): string {
  if (isOn && failure === 'account_exists') {
    return t('cloud.errors.signInTaken');
  }

  return t(FAILURE_KEYS[failure] ?? 'cloud.errors.unavailable', {
    provider: provider === null ? '' : providerName(provider),
  });
}
