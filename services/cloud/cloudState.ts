import AsyncStorage from '@react-native-async-storage/async-storage';

import { CLOUD_STATE } from '@/constants/misc';
import { CLOUD_CONSENT_VERSION, type PushOutcome } from '@/utils/cloud/apiContract';
import { createListeners } from '@/utils/createListeners';
import { isRecord } from '@/utils/isRecord';
import { createSerialQueue } from '@/utils/serialQueue';

export interface CloudState {
  since: number;
  hasJoined: boolean;
  isRereading: boolean;
  epoch: string | null;
  synced: string | null;
  lastSyncedAt: number | null;
  push: PushOutcome;
  hasLapsed: boolean;
  isAssistantConnected: boolean;
  writesHealth: boolean;
  accessChangedAt: number;
  accessSeenAt: number;
  consentVersion: number;
  requiredConsentVersion: number;
}

export const NEW_CLOUD_STATE: CloudState = {
  since: 0,
  hasJoined: false,
  isRereading: false,
  epoch: null,
  synced: null,
  lastSyncedAt: null,
  push: 'stored',
  hasLapsed: false,
  isAssistantConnected: false,
  writesHealth: false,
  accessChangedAt: 0,
  accessSeenAt: 0,
  consentVersion: CLOUD_CONSENT_VERSION,
  requiredConsentVersion: CLOUD_CONSENT_VERSION,
};

const { subscribe, notify } = createListeners();
const queue = createSerialQueue();
let state: CloudState | null = null;

export const subscribeCloudState = subscribe;
export const getCloudState = (): CloudState | null => state;
export const isCloudOn = (): boolean => state !== null;

export function parseCloudState(raw: string | null): CloudState | null {
  if (raw === null) {
    return null;
  }

  let stored: unknown;

  try {
    stored = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(stored) || !Number.isSafeInteger(stored.since)) {
    return null;
  }

  return {
    since: Math.max(0, stored.since as number),
    hasJoined: stored.hasJoined === true,
    isRereading: stored.isRereading === true,
    epoch: typeof stored.epoch === 'string' ? stored.epoch : null,
    synced: typeof stored.synced === 'string' ? stored.synced : null,
    lastSyncedAt: typeof stored.lastSyncedAt === 'number' ? stored.lastSyncedAt : null,
    push: stored.push === 'paused' || stored.push === 'full' ? stored.push : 'stored',
    hasLapsed: stored.hasLapsed === true,
    isAssistantConnected: stored.isAssistantConnected === true,
    writesHealth: stored.writesHealth === true,
    accessChangedAt: typeof stored.accessChangedAt === 'number' ? stored.accessChangedAt : 0,
    accessSeenAt: typeof stored.accessSeenAt === 'number' ? stored.accessSeenAt : 0,
    consentVersion: typeof stored.consentVersion === 'number' ? stored.consentVersion : 1,
    requiredConsentVersion:
      typeof stored.requiredConsentVersion === 'number'
        ? stored.requiredConsentVersion
        : CLOUD_CONSENT_VERSION,
  };
}

export const hasNewAccess = ({ accessChangedAt, accessSeenAt }: CloudState): boolean =>
  accessChangedAt > accessSeenAt;

export const needsCloudConsent = ({ consentVersion }: CloudState): boolean =>
  consentVersion < CLOUD_CONSENT_VERSION;

export const needsCloudUpdate = ({ requiredConsentVersion }: CloudState): boolean =>
  requiredConsentVersion > CLOUD_CONSENT_VERSION;

export const consentRefused = (required: number): Partial<CloudState> =>
  required > CLOUD_CONSENT_VERSION
    ? { requiredConsentVersion: required }
    : { consentVersion: required - 1 };

const publish = (next: CloudState | null): void => {
  state = next;
  notify();
};

export const loadCloudState = (): Promise<CloudState | null> =>
  queue.run(async () => {
    publish(parseCloudState(await AsyncStorage.getItem(CLOUD_STATE)));
    return state;
  });

export const startCloudState = (): Promise<void> =>
  queue.run(async () => {
    await AsyncStorage.setItem(CLOUD_STATE, JSON.stringify(NEW_CLOUD_STATE));
    publish(NEW_CLOUD_STATE);
  });

export const saveCloudState = (patch: Partial<CloudState>): Promise<void> =>
  queue.run(async () => {
    if (state === null) {
      return;
    }

    const next = { ...state, ...patch };
    await AsyncStorage.setItem(CLOUD_STATE, JSON.stringify(next));
    publish(next);
  });

export const clearCloudState = (): Promise<void> =>
  queue.run(async () => {
    await AsyncStorage.removeItem(CLOUD_STATE);
    publish(null);
  });

let activity: Promise<unknown> = Promise.resolve();
let isBusy = false;

export const isCloudBusy = (): boolean => isBusy;

export const setCloudActivity = (run: Promise<unknown>): void => {
  const setBusy = (busy: boolean) => {
    isBusy = busy;
    notify();
  };

  const done = () => setBusy(false);
  activity = run;
  setBusy(true);
  void run.then(done, done);
};

export async function turnCloudOff(): Promise<void> {
  await clearCloudState();
  await activity.catch(() => undefined);
}
