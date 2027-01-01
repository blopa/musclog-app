import {
  CLOUD_CONSENT_VERSION,
  type CloudAccount,
  type CloudPhone,
  type CloudStatus,
} from '@/utils/cloud/apiContract';

import { CloudError } from './cloudClient';
import { type CloudSimulation, readCloudSimulation, startCloudSimulation } from './cloudSimulation';
import { saveCloudState, startCloudState, turnCloudOff } from './cloudState';

export interface SignedIn {
  code: string;
  verifier: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ANSWER_DELAY_MS = 600;

const answerSoon = <T>(answer: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(answer), ANSWER_DELAY_MS));

const phone = (label: string, daysAgo: number, isThisPhone = false): CloudPhone => ({
  id: label,
  label,
  last_seen_day: new Date(Date.now() - daysAgo * DAY_MS).toISOString().slice(0, 10),
  is_this_phone: isThisPhone,
  writes_health: isThisPhone,
});

let account: CloudAccount | null = null;
let accountSimulation: CloudSimulation | null = null;

function simulatedAccount(): CloudAccount {
  const simulation = readCloudSimulation();
  const isLapsed = simulation === 'lapsed';

  if (accountSimulation !== simulation) {
    accountSimulation = simulation;
    account = null;
  }

  account ??= {
    sign_in_methods: [{ id: 'google', removable: false }],
    phones: [phone('Pixel 10', 0, true), phone('iPhone 17', 2)],
    assistants: isLapsed
      ? []
      : [
          {
            id: 'claude',
            name: 'Claude',
            connected_at: Date.now() - 3 * DAY_MS,
            scopes: ['food', 'body'],
          },
        ],
    subscription: isLapsed ? 'lapsed' : 'active',
    deleted_on: isLapsed ? Date.now() + 27 * DAY_MS : null,
  };

  return account;
}

export async function openCloud(): Promise<void> {
  const simulation = readCloudSimulation();

  if (simulation) {
    await startCloudSimulation(simulation);
  }
}

export const loadCloudStatus = (_signal?: AbortSignal): Promise<CloudStatus> =>
  answerSoon({
    accepting: true,
    providers: [
      { id: 'google', label: 'Google' },
      { id: 'apple', label: 'Apple' },
    ],
  });

export const assistantAddress = (): string => 'https://cloud.musclog.app/mcp';

export async function signInToCloud(): Promise<SignedIn | null> {
  await answerSoon(null);

  if (readCloudSimulation() === 'otherSignIn') {
    throw new CloudError('account_exists', [], 'apple');
  }

  if (readCloudSimulation() === 'noAccount') {
    throw new CloudError('no_account');
  }

  return { code: 'simulated', verifier: 'simulated' };
}

export async function connectPhone(
  _signedIn: SignedIn,
  replacePhoneId?: string
): Promise<CloudAccount> {
  await answerSoon(null);

  if (readCloudSimulation() === 'phoneLimit' && !replacePhoneId) {
    throw new CloudError('device_limit', [
      phone('iPhone 17', 0),
      phone('Galaxy S26', 12),
      phone('Pixel 7a', 143),
    ]);
  }

  await startCloudState();
  await saveCloudState({ hasJoined: true, lastSyncedAt: Date.now() });

  return simulatedAccount();
}

export const loadCloudAccount = (_signal?: AbortSignal): Promise<CloudAccount> =>
  answerSoon(simulatedAccount());

export async function agreeToCloudConsent(): Promise<void> {
  await answerSoon(null);
  await saveCloudState({ consentVersion: CLOUD_CONSENT_VERSION });
}

async function change(patch: Partial<CloudAccount>): Promise<void> {
  account = { ...simulatedAccount(), ...patch };
  await answerSoon(null);
}

export const removeCloudPhone = (id: string): Promise<void> =>
  change({ phones: simulatedAccount().phones.filter((linked) => linked.id !== id) });

export async function openConnectWindow(_appAddress: string): Promise<void> {
  await answerSoon(null);
}

export const disconnectAssistant = (id: string): Promise<void> =>
  change({ assistants: simulatedAccount().assistants.filter((linked) => linked.id !== id) });

export const removeSignInMethod = (id: string): Promise<void> =>
  change({
    sign_in_methods: simulatedAccount().sign_in_methods.filter((method) => method.id !== id),
  });

export async function addSignInMethod(): Promise<string | null> {
  await change({
    sign_in_methods: [
      { id: 'google', removable: false },
      { id: 'apple', removable: true },
    ],
  });
  return 'apple';
}

export async function deleteCloudAccount(): Promise<void> {
  await answerSoon(null);
  await turnCloudOff();
}
