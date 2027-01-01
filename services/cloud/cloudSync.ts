import { AppState } from 'react-native';

import { database } from '@/database/database-instance';
import { waitForBootMigrations, waitForDbReady } from '@/database/dbReady';
import { markUnsynced } from '@/database/quietWrites';
import { CLOUD_CONSENT_VERSION } from '@/utils/cloud/apiContract';
import { SYNCED_TABLES } from '@/utils/cloud/syncedTables';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

import { cloudClient, CloudError } from './cloudClient';
import { deleteCloudCredential, readCloudCredential } from './cloudCredential';
import {
  clearCloudState,
  type CloudState,
  consentRefused,
  getCloudState,
  isCloudOn,
  needsCloudConsent,
  needsCloudUpdate,
  saveCloudState,
  setCloudActivity,
  subscribeCloudState,
} from './cloudState';
import type { AppliedRow } from './inbox';
import { publishPulledRows } from './pulledChanges';
import { runSync, type SyncPosition } from './syncRun';
import { whatThisAppSyncs } from './tableColumns';

const AFTER_A_CHANGE_MS = 60_000;
const WHILE_ASSISTANT_CONNECTED_MS = 20_000;
const AFTER_LAUNCH_MS = 5_000;
const AFTER_BUSY_MS = 30_000;

const PASSING_FAILURES: readonly string[] = [
  'offline',
  'busy',
  'unavailable',
  'entitlement_unavailable',
];

async function startingPosition(state: CloudState): Promise<SyncPosition> {
  const { since, hasJoined, isRereading, epoch } = state;
  const synced = whatThisAppSyncs();

  if (state.synced === synced) {
    return { since, hasJoined, isRereading, epoch };
  }

  const start = { since: 0, hasJoined, isRereading: true, epoch };
  await markUnsynced('settings');
  await saveCloudState({ ...start, synced });
  return start;
}

async function syncOnce(state: CloudState): Promise<void> {
  const credential = await readCloudCredential();

  if (!credential) {
    throw new CloudError('unauthorized');
  }

  let { writesHealth } = state;
  const arrived: AppliedRow[] = [];
  const request = new AbortController();
  const stopWatching = subscribeCloudState(() => isCloudOn() || request.abort());

  try {
    await runSync({
      position: await startingPosition(state),
      timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
      send: (body) => cloudClient.sync(credential.token, body, request.signal),
      save: async (position, response) => {
        writesHealth = response.writes_health;
        await saveCloudState({
          ...position,
          push: response.push,
          hasLapsed: false,
          requiredConsentVersion: CLOUD_CONSENT_VERSION,
          isAssistantConnected: response.assistant_connected,
          writesHealth,
          accessChangedAt: Math.max(
            getCloudState()?.accessChangedAt ?? 0,
            response.access_changed_at
          ),
        });
      },
      onApplied: (rows) => arrived.push(...rows),
      shouldStop: () => !isCloudOn(),
    });
    await saveCloudState({ lastSyncedAt: Date.now() });
  } finally {
    stopWatching();

    if (isCloudOn()) {
      await publishPulledRows(arrived, { isJoining: !state.hasJoined, writesHealth });
    }
  }
}

async function handleFailure(error: unknown): Promise<void> {
  const failure = error instanceof CloudError ? error.failure : null;

  if (failure === 'unauthorized') {
    await deleteCloudCredential();
    await clearCloudState();
  } else if (failure === 'subscription_required') {
    await saveCloudState({ hasLapsed: true });
  } else if (error instanceof CloudError && failure === 'consent_outdated') {
    await saveCloudState(consentRefused(error.consentVersion ?? CLOUD_CONSENT_VERSION + 1));
  } else if (failure === 'busy') {
    askAgainLater();
  } else if (failure === null || !PASSING_FAILURES.includes(failure)) {
    handleError(error, 'cloud.sync', { showSnackbar: false });
  }
}

let isAskedAgain = false;
let retry: ReturnType<typeof setTimeout> | undefined;

function askAgainLater(): void {
  clearTimeout(retry);
  retry = setTimeout(() => inBackground(syncNow(), 'cloud.sync'), AFTER_BUSY_MS);
}

async function run(): Promise<void> {
  try {
    await waitForDbReady();
    await waitForBootMigrations();

    do {
      isAskedAgain = false;
      const state = getCloudState();

      if (state) {
        await syncOnce(state);
      }
    } while (isAskedAgain && isCloudOn());
  } catch (error) {
    await handleFailure(error);
  }
}

let running: Promise<void> | null = null;

export function syncNow({ isAskingAnyway = false } = {}): Promise<void> {
  const state = getCloudState();

  if (!state || needsCloudConsent(state) || (needsCloudUpdate(state) && !isAskingAnyway)) {
    return Promise.resolve();
  }

  isAskedAgain = running !== null;

  if (!running) {
    running = run().finally(() => {
      running = null;
    });
    setCloudActivity(running);
  }

  return running;
}

const syncInBackground = (): void => inBackground(syncNow(), 'cloud.sync');

export function startCloudSync(): () => void {
  const launch = setTimeout(
    () => inBackground(syncNow({ isAskingAnyway: true }), 'cloud.sync'),
    AFTER_LAUNCH_MS
  );
  let afterChange: ReturnType<typeof setTimeout> | undefined;
  const changes = database.withChangesForTables([...SYNCED_TABLES.keys()]).subscribe((change) => {
    clearTimeout(afterChange);
    afterChange = change ? setTimeout(syncInBackground, AFTER_A_CHANGE_MS) : undefined;
  });
  const poll = setInterval(() => {
    if (AppState.currentState === 'active' && getCloudState()?.isAssistantConnected) {
      syncInBackground();
    }
  }, WHILE_ASSISTANT_CONNECTED_MS);
  const appState = AppState.addEventListener('change', (status) => {
    if (status !== 'inactive') {
      syncInBackground();
    }
  });

  return () => {
    clearTimeout(launch);
    clearTimeout(afterChange);
    clearTimeout(retry);
    changes.unsubscribe();
    clearInterval(poll);
    appState.remove();
  };
}
