import { AppState } from 'react-native';

import { markUnsynced } from '@/database/quietWrites';
import { CLOUD_CONSENT_VERSION } from '@/utils/cloud/apiContract';
import { handleError } from '@/utils/handleError';

import { cloudClient, CloudError } from '../cloudClient';
import { deleteCloudCredential, readCloudCredential } from '../cloudCredential';
import {
  getCloudState,
  isCloudOn,
  saveCloudState,
  setCloudActivity,
  startCloudState,
  turnCloudOff,
} from '../cloudState';
import { startCloudSync, syncNow } from '../cloudSync';
import { publishPulledRows } from '../pulledChanges';
import { runSync, type SyncSession } from '../syncRun';
import { whatThisAppSyncs } from '../tableColumns';

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: { currentState: 'active', addEventListener: jest.fn() },
}));
jest.mock('@/database/database-instance', () => {
  const { Subject } = jest.requireActual('rxjs');
  const changes = new Subject();
  return { database: { withChangesForTables: () => changes, changes } };
});
jest.mock('@/database/dbReady', () => ({
  waitForDbReady: jest.fn(async () => {}),
  waitForBootMigrations: jest.fn(async () => {}),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('../cloudCredential', () => ({
  readCloudCredential: jest.fn(),
  deleteCloudCredential: jest.fn(async () => {}),
}));
jest.mock('../pulledChanges', () => ({ publishPulledRows: jest.fn(async () => {}) }));
jest.mock('../syncRun', () => ({ runSync: jest.fn() }));
jest.mock('../tableColumns', () => ({ whatThisAppSyncs: jest.fn(() => 'this app') }));
jest.mock('@/database/quietWrites', () => ({ markUnsynced: jest.fn(async () => {}) }));

const { database } = jest.requireMock('@/database/database-instance') as {
  database: { changes: { next: (value: unknown) => void } };
};
const runSyncMock = jest.mocked(runSync);
const appState = AppState as unknown as { currentState: string; addEventListener: jest.Mock };

const ROW = { table: 'foods', id: 'f1', change: 'created', isFromAssistant: false } as const;
const RESPONSE = {
  seq: 5,
  more: false,
  documents: [],
  push: 'paused',
  too_large: [],
  refused: [],
  documents_left_today: 1,
  assistant_connected: true,
  writes_health: true,
  access_changed_at: 0,
  epoch: '1',
} as const;
const AT_FIVE = { since: 5, hasJoined: true, isRereading: false, epoch: '1' };

const flush = async () => {
  for (let turn = 0; turn < 5; turn++) {
    await new Promise((resolve) => jest.requireActual('timers').setImmediate(resolve));
  }
};

beforeEach(async () => {
  jest.useRealTimers();
  setCloudActivity(Promise.resolve());
  await turnCloudOff();
  jest.clearAllMocks();
  appState.currentState = 'active';
  appState.addEventListener.mockReturnValue({ remove: jest.fn() });
  jest.mocked(readCloudCredential).mockResolvedValue({ token: 'token', phoneId: 'phone' });
  runSyncMock.mockReset().mockResolvedValue(undefined);
});

describe('syncNow', () => {
  it('does nothing while Cloud is off', async () => {
    await syncNow();

    expect(runSync).not.toHaveBeenCalled();
    expect(readCloudCredential).not.toHaveBeenCalled();
  });

  it('waits for the person to agree to a newer notice', async () => {
    await startCloudState();
    await saveCloudState({ consentVersion: 0 });

    await syncNow();

    expect(runSync).not.toHaveBeenCalled();
  });

  it('runs once more, not twice, for calls made while running', async () => {
    await startCloudState();
    let finish = () => {};
    runSyncMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );
    const first = syncNow();
    await flush();

    const second = syncNow();
    const third = syncNow();
    finish();
    await Promise.all([first, second, third]);

    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('saves the position and answer handed to it', async () => {
    await startCloudState();
    await saveCloudState({ hasLapsed: true });
    runSyncMock.mockImplementation(async ({ save }: SyncSession) => {
      await save(AT_FIVE, { ...RESPONSE, documents: [], too_large: [], refused: [] });
    });

    await syncNow();

    expect(getCloudState()).toMatchObject({
      since: 5,
      hasJoined: true,
      push: 'paused',
      hasLapsed: false,
      isAssistantConnected: true,
      writesHealth: true,
      lastSyncedAt: expect.any(Number),
    });
  });

  it('keeps the newest news of new access it was told about', async () => {
    await startCloudState();
    const answer =
      (access_changed_at: number) =>
      async ({ save }: SyncSession) => {
        await save(AT_FIVE, {
          ...RESPONSE,
          documents: [],
          too_large: [],
          refused: [],
          access_changed_at,
        });
      };

    runSyncMock.mockImplementation(answer(2000));
    await syncNow();
    runSyncMock.mockImplementation(answer(0));
    await syncNow();

    expect(getCloudState()?.accessChangedAt).toBe(2000);
  });

  it('reads everything again once after an update that syncs more', async () => {
    await startCloudState();
    await saveCloudState({ ...AT_FIVE, synced: 'this app' });

    await syncNow();
    expect(runSyncMock.mock.lastCall?.[0].position).toEqual(AT_FIVE);
    expect(markUnsynced).not.toHaveBeenCalled();

    jest.mocked(whatThisAppSyncs).mockReturnValue('this app and more');
    await syncNow();
    expect(runSyncMock.mock.lastCall?.[0].position).toEqual({
      ...AT_FIVE,
      since: 0,
      isRereading: true,
    });
    expect(markUnsynced).toHaveBeenCalledWith('settings');

    await saveCloudState(AT_FIVE);
    await syncNow();
    expect(runSyncMock.mock.lastCall?.[0].position).toEqual(AT_FIVE);
    expect(markUnsynced).toHaveBeenCalledTimes(1);
    jest.mocked(whatThisAppSyncs).mockReturnValue('this app');
  });

  it('publishes the pulled rows even when the run fails halfway', async () => {
    await startCloudState();
    runSyncMock.mockImplementation(async ({ onApplied }: SyncSession) => {
      onApplied([ROW]);
      throw new CloudError('offline');
    });

    await syncNow();

    expect(publishPulledRows).toHaveBeenCalledWith([ROW], {
      isJoining: true,
      writesHealth: false,
    });
  });

  it('turns Cloud off and drops the credential when unauthorized', async () => {
    await startCloudState();
    runSyncMock.mockRejectedValue(new CloudError('unauthorized'));

    await syncNow();
    await flush();

    expect(deleteCloudCredential).toHaveBeenCalled();
    expect(isCloudOn()).toBe(false);
    expect(handleError).not.toHaveBeenCalled();
  });

  it('turns Cloud off when the credential is gone', async () => {
    await startCloudState();
    jest.mocked(readCloudCredential).mockResolvedValue(null);

    await syncNow();
    await flush();

    expect(runSync).not.toHaveBeenCalled();
    expect(isCloudOn()).toBe(false);
  });

  it('remembers a lapsed subscription until a later sync succeeds', async () => {
    await startCloudState();
    runSyncMock.mockRejectedValueOnce(new CloudError('subscription_required'));

    await syncNow();
    expect(getCloudState()?.hasLapsed).toBe(true);

    runSyncMock.mockImplementation(async ({ save }: SyncSession) => {
      await save(AT_FIVE, { ...RESPONSE, documents: [], too_large: [], refused: [] });
    });
    await syncNow();
    expect(getCloudState()?.hasLapsed).toBe(false);
  });

  it('stops asking while the server needs a newer app, and starts again once it answers', async () => {
    await startCloudState();
    runSyncMock.mockRejectedValueOnce(
      new CloudError('consent_outdated', [], null, CLOUD_CONSENT_VERSION + 1)
    );

    await syncNow();
    await syncNow();

    expect(runSync).toHaveBeenCalledTimes(1);
    expect(getCloudState()?.requiredConsentVersion).toBe(CLOUD_CONSENT_VERSION + 1);
    expect(handleError).not.toHaveBeenCalled();

    runSyncMock.mockImplementation(async ({ save }: SyncSession) => {
      await save(AT_FIVE, { ...RESPONSE, documents: [], too_large: [], refused: [] });
    });
    await syncNow({ isAskingAnyway: true });

    expect(getCloudState()?.requiredConsentVersion).toBe(CLOUD_CONSENT_VERSION);
  });

  it('keeps quiet about being offline and reports anything unexpected', async () => {
    await startCloudState();
    runSyncMock.mockRejectedValueOnce(new CloudError('offline'));

    await syncNow();
    expect(handleError).not.toHaveBeenCalled();

    const broken = new Error('broken');
    runSyncMock.mockRejectedValueOnce(broken);
    await syncNow();
    expect(handleError).toHaveBeenCalledWith(broken, 'cloud.sync', { showSnackbar: false });
  });

  it('aborts the request in flight when Cloud is turned off', async () => {
    await startCloudState();
    let signal: AbortSignal | undefined;
    const sync = jest.spyOn(cloudClient, 'sync').mockImplementation(
      (_token, _body, passed) =>
        new Promise((_resolve, reject) => {
          signal = passed;
          passed.addEventListener('abort', () => reject(new CloudError('offline')));
        })
    );
    runSyncMock.mockImplementation(async ({ send }: SyncSession) => {
      await send({ since: 0, time_zone: 'UTC', known_columns: {}, documents: [] });
    });
    const running = syncNow();
    await flush();

    expect(signal?.aborted).toBe(false);
    await turnCloudOff();
    await running;

    expect(signal?.aborted).toBe(true);
    expect(publishPulledRows).not.toHaveBeenCalled();
    sync.mockRestore();
  });
});

describe('startCloudSync', () => {
  let stop: () => void;
  const changeAppState = (status: string) => appState.addEventListener.mock.calls[0][1](status);
  const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

  beforeEach(async () => {
    jest.useFakeTimers();
    await startCloudState();
    stop = startCloudSync();
  });

  afterEach(() => {
    stop();
  });

  it('syncs 5 seconds after start', async () => {
    await wait(4_999);
    expect(runSync).not.toHaveBeenCalled();

    await wait(1);
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('syncs 60 seconds after the last change', async () => {
    await wait(5_000);
    runSyncMock.mockClear();

    database.changes.next([]);
    await wait(59_000);
    database.changes.next([]);
    await wait(59_999);
    expect(runSync).not.toHaveBeenCalled();

    await wait(1);
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('syncs when the app goes to the background or returns, not when inactive', async () => {
    changeAppState('inactive');
    await wait(0);
    expect(runSync).not.toHaveBeenCalled();

    changeAppState('background');
    await wait(0);
    changeAppState('active');
    await wait(0);
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('polls every 20 seconds only while an assistant is connected and the app is active', async () => {
    await wait(5_000);
    runSyncMock.mockClear();

    await wait(40_000);
    expect(runSync).not.toHaveBeenCalled();

    await saveCloudState({ isAssistantConnected: true });
    await wait(40_000);
    expect(runSync).toHaveBeenCalledTimes(2);

    appState.currentState = 'background';
    await wait(40_000);
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('tries again half a minute after being told it asks too much', async () => {
    runSyncMock.mockRejectedValueOnce(new CloudError('busy'));
    await wait(5_000);

    await wait(29_999);
    expect(runSync).toHaveBeenCalledTimes(1);

    await wait(1);
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('drops a waiting retry on cleanup', async () => {
    runSyncMock.mockRejectedValueOnce(new CloudError('busy'));
    await wait(5_000);

    stop();
    await wait(60_000);

    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('stops every trigger on cleanup', async () => {
    await saveCloudState({ isAssistantConnected: true });
    const subscription = appState.addEventListener.mock.results[0].value as { remove: jest.Mock };

    stop();
    database.changes.next([]);
    await wait(120_000);

    expect(runSync).not.toHaveBeenCalled();
    expect(subscription.remove).toHaveBeenCalled();
  });
});
