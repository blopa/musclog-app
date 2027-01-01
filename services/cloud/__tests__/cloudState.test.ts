import AsyncStorage from '@react-native-async-storage/async-storage';

import { CLOUD_STATE } from '@/constants/misc';
import { CLOUD_CONSENT_VERSION } from '@/utils/cloud/apiContract';

import {
  type CloudState,
  getCloudState,
  isCloudOn,
  loadCloudState,
  consentRefused,
  needsCloudConsent,
  needsCloudUpdate,
  NEW_CLOUD_STATE,
  parseCloudState,
  saveCloudState,
  setCloudActivity,
  startCloudState,
  subscribeCloudState,
  turnCloudOff,
} from '../cloudState';

const FULL: CloudState = {
  since: 42,
  hasJoined: true,
  isRereading: true,
  epoch: '3',
  synced: '123',
  lastSyncedAt: 1700000000000,
  push: 'paused',
  hasLapsed: true,
  isAssistantConnected: true,
  writesHealth: true,
  accessChangedAt: 2000,
  accessSeenAt: 1000,
  consentVersion: 2,
  requiredConsentVersion: 3,
};

beforeEach(async () => {
  setCloudActivity(Promise.resolve());
  await turnCloudOff();
  await AsyncStorage.clear();
});

describe('consentRefused', () => {
  const after = (required: number) => ({ ...NEW_CLOUD_STATE, ...consentRefused(required) });

  it('asks for a newer app when the server wants more than this one knows', () => {
    const state = after(CLOUD_CONSENT_VERSION + 1);

    expect(needsCloudUpdate(state)).toBe(true);
    expect(needsCloudConsent(state)).toBe(false);
  });

  it('asks for the notice again when the server never got the agreement', () => {
    const state = after(CLOUD_CONSENT_VERSION);

    expect(needsCloudUpdate(state)).toBe(false);
    expect(needsCloudConsent(state)).toBe(true);
  });
});

describe('parseCloudState', () => {
  it.each([null, '{broken', '"text"', '[1]', 'null', '{}', '{"since":"3"}', '{"since":1.5}'])(
    'reads %s as off',
    (raw) => {
      expect(parseCloudState(raw)).toBeNull();
    }
  );

  it('round trips every field', () => {
    expect(parseCloudState(JSON.stringify(FULL))).toEqual(FULL);
  });

  it('falls back field by field on unexpected values', () => {
    expect(
      parseCloudState(
        JSON.stringify({ since: -3, push: 'later', lastSyncedAt: 'x', hasJoined: 'yes' })
      )
    ).toEqual(NEW_CLOUD_STATE);
  });
});

describe('stored cloud state', () => {
  it('starts, saves and loads, telling subscribers', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeCloudState(listener);

    await startCloudState();
    await saveCloudState({ since: 7 });

    expect(listener).toHaveBeenCalledTimes(2);
    expect(await loadCloudState()).toEqual({ ...NEW_CLOUD_STATE, since: 7 });
    expect(isCloudOn()).toBe(true);
    unsubscribe();
  });

  it('saves nothing while off', async () => {
    await saveCloudState({ since: 7 });

    expect(getCloudState()).toBeNull();
    expect(await AsyncStorage.getItem(CLOUD_STATE)).toBeNull();
  });

  it('clears the stored value on turn off', async () => {
    await startCloudState();
    const listener = jest.fn();
    const unsubscribe = subscribeCloudState(listener);

    await turnCloudOff();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(isCloudOn()).toBe(false);
    expect(await AsyncStorage.getItem(CLOUD_STATE)).toBeNull();
    unsubscribe();
  });

  it.each(['resolves', 'rejects'])('waits for the running activity that %s', async (outcome) => {
    await startCloudState();
    let finish = () => {};
    setCloudActivity(
      new Promise<void>((resolve, reject) => {
        finish = () => (outcome === 'resolves' ? resolve() : reject(new Error('stopped')));
      })
    );
    let isOff = false;
    const turningOff = turnCloudOff().then(() => {
      isOff = true;
    });

    await new Promise((resolve) => setImmediate(resolve));
    expect(isCloudOn()).toBe(false);
    expect(isOff).toBe(false);

    finish();
    await turningOff;
    expect(isOff).toBe(true);
  });

  it('does not come back through a save queued behind the turn off', async () => {
    await startCloudState();

    await Promise.all([turnCloudOff(), saveCloudState({ since: 9 })]);

    expect(getCloudState()).toBeNull();
    expect(await AsyncStorage.getItem(CLOUD_STATE)).toBeNull();
  });
});
