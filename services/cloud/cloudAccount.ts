import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { openAuthSessionAsync } from 'expo-web-browser';
import { Platform } from 'react-native';

import i18n from '@/lang/lang';
import { getSessionGrant } from '@/services/premium/premiumService';
import {
  CLOUD_CONSENT_VERSION,
  CLOUD_ERROR_CODES,
  type CloudAccount,
  type CloudStatus,
  LINK_REDIRECT,
} from '@/utils/cloud/apiContract';
import { cloudBaseUrl } from '@/utils/cloud/cloudBaseUrl';
import { toBase64Url } from '@/utils/premium/hostedClient';
import type { PremiumActionFailure } from '@/utils/premium/premiumState';

import { isCloudAvailable } from './cloudAvailability';
import { cloudClient, CloudError, type CloudFailure } from './cloudClient';
import { deleteCloudCredential, readCloudCredential, saveCloudCredential } from './cloudCredential';
import { loadCloudState, saveCloudState, startCloudState, turnCloudOff } from './cloudState';
import { syncNow } from './cloudSync';
import { forgetCloudCredential } from './leaveCloud';
import { startOver } from './startOver';

export interface SignedIn {
  code: string;
  verifier: string;
}

export const openCloud = async (): Promise<void> => {
  if (isCloudAvailable()) {
    await loadCloudState();
  }
};

export const loadCloudStatus = (signal?: AbortSignal): Promise<CloudStatus> =>
  cloudClient.status(signal);

export const assistantAddress = (): string => `${cloudBaseUrl() ?? ''}/mcp`;

const IOS_WITH_HTTPS_RETURN = [17, 4] as const;

const IRON_FAILURES: Partial<Record<PremiumActionFailure, CloudFailure>> = {
  network: 'offline',
  not_enrolled: 'subscription_required',
  unknown_device: 'subscription_required',
  subscription_required: 'subscription_required',
};

const language = (): string => i18n.resolvedLanguage ?? i18n.language;

const phoneLabel = (): string => Device.modelName ?? (Platform.OS === 'ios' ? 'iPhone' : 'Android');

async function ironTokenIfPaying(): Promise<string | undefined> {
  const grant = await getSessionGrant();

  if (grant.ok) {
    return grant.value.sessionToken;
  }

  const failure = IRON_FAILURES[grant.failure] ?? 'entitlement_unavailable';

  if (failure === 'subscription_required') {
    return undefined;
  }

  throw new CloudError(failure);
}

function requireHttpsReturn(): void {
  const [major = 0, minor = 0] = String(Platform.Version).split('.').map(Number);
  const [neededMajor, neededMinor] = IOS_WITH_HTTPS_RETURN;

  if (
    Platform.OS === 'ios' &&
    (major < neededMajor || (major === neededMajor && minor < neededMinor))
  ) {
    throw new CloudError('unsupported_system');
  }
}

async function codeFromBrowser(url: string): Promise<string | null> {
  const result = await openAuthSessionAsync(url, LINK_REDIRECT, {
    showInRecents: true,
    preferUniversalLinks: true,
  });

  if (result.type !== 'success') {
    return null;
  }

  const answer = new URLSearchParams(new URL(result.url).hash.slice(1));
  const error = answer.get('error');

  if (error === 'cancelled') {
    return null;
  }

  if (error !== null) {
    throw new CloudError(CLOUD_ERROR_CODES.find((known) => known === error) ?? 'unavailable');
  }

  const code = answer.get('code');

  if (!code) {
    throw new CloudError('unavailable');
  }

  return code;
}

export async function signInToCloud(): Promise<SignedIn | null> {
  requireHttpsReturn();
  const verifier = toBase64Url(Crypto.getRandomBytes(32));
  const challenge = await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA256,
    new TextEncoder().encode(verifier)
  );
  const { url } = await cloudClient.startLink(await ironTokenIfPaying(), {
    code_challenge: toBase64Url(new Uint8Array(challenge)),
    phone_label: phoneLabel(),
    consent_version: CLOUD_CONSENT_VERSION,
    language: language(),
  });
  const code = await codeFromBrowser(url);

  return code === null ? null : { code, verifier };
}

export async function connectPhone(
  { code, verifier }: SignedIn,
  replacePhoneId?: string
): Promise<CloudAccount> {
  const { device_token: token, account } = await cloudClient.finishLink({
    code,
    code_verifier: verifier,
    replace_phone_id: replacePhoneId,
  });
  const phone = account.phones.find(({ is_this_phone }) => is_this_phone);

  if (!phone) {
    throw new CloudError('unavailable');
  }

  await forgetCloudCredential();
  await saveCloudCredential({ token, phoneId: phone.id });
  await startOver();
  await startCloudState();
  void syncNow();

  return account;
}

async function cloudToken(): Promise<string> {
  const credential = await readCloudCredential();

  if (!credential) {
    throw new CloudError('unauthorized');
  }

  return credential.token;
}

export const loadCloudAccount = async (signal?: AbortSignal): Promise<CloudAccount> =>
  cloudClient.account(await cloudToken(), signal);

export async function agreeToCloudConsent(): Promise<void> {
  await cloudClient.agreeToConsent(await cloudToken(), CLOUD_CONSENT_VERSION);
  await saveCloudState({ consentVersion: CLOUD_CONSENT_VERSION });
  void syncNow();
}

export async function removeCloudPhone(id: string): Promise<void> {
  await cloudClient.removePhone(await cloudToken(), id);
}

export async function openConnectWindow(appAddress: string): Promise<void> {
  await cloudClient.openConnectWindow(await cloudToken(), {
    app_address: appAddress.trim() || undefined,
  });
}

export async function disconnectAssistant(id: string): Promise<void> {
  await cloudClient.disconnectAssistant(await cloudToken(), id);
}

export async function removeSignInMethod(id: string): Promise<void> {
  await cloudClient.removeSignInMethod(await cloudToken(), id);
}

export async function addSignInMethod(): Promise<string | null> {
  requireHttpsReturn();
  const token = await cloudToken();
  const { url } = await cloudClient.startSignInMethod(token, language());
  const code = await codeFromBrowser(url);

  return code === null ? null : (await cloudClient.finishSignInMethod(token, { code })).added;
}

export async function deleteCloudAccount(): Promise<void> {
  await cloudClient.deleteAccount(await cloudToken());
  await turnCloudOff();
  await deleteCloudCredential();
}
