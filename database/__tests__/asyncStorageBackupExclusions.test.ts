import AsyncStorage from '@react-native-async-storage/async-storage';

import { ENCRYPTION_KEY } from '@/constants/database';
import {
  AI_ONBOARDING_DRAFT,
  PERSONALIZED_BODY_DRAFT,
  SETTINGS_MIRROR_STORAGE_KEY,
  TEMP_NUTRITION_PLAN,
} from '@/constants/misc';
import {
  PRE_MIGRATION_BACKUPS_KEY,
  WEB_BACKUP_DATA_PREFIX,
  WEB_BACKUP_DB_VERSION_KEY,
  WEB_BACKUP_INDEX_KEY,
} from '@/constants/exportImport';
import { captureAsyncStorageDump } from '@/database/asyncStorageBackup';

describe('captureAsyncStorageDump', () => {
  it('leaves the native local backup list out of the dump', async () => {
    await AsyncStorage.multiSet([
      [PRE_MIGRATION_BACKUPS_KEY, '[{"uri":"file:///a.db"}]'],
      ['onboardingCompleted', 'true'],
    ]);

    expect(await captureAsyncStorageDump()).toEqual({ onboardingCompleted: 'true' });
  });

  beforeEach(async () => {
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length > 0) {
      await AsyncStorage.multiRemove([...keys]);
    }
  });

  it('keeps ordinary app state', async () => {
    await AsyncStorage.multiSet([
      ['onboardingCompleted', 'true'],
      ['currentUserSyncId', 'user-1'],
    ]);

    expect(await captureAsyncStorageDump()).toEqual({
      onboardingCompleted: 'true',
      currentUserSyncId: 'user-1',
    });
  });

  it('excludes the device-specific keys a restore must not overwrite', async () => {
    await AsyncStorage.multiSet([
      [ENCRYPTION_KEY, 'secret'],
      [TEMP_NUTRITION_PLAN, '{}'],
      [SETTINGS_MIRROR_STORAGE_KEY, '{"appLockScopesRaw":""}'],
      ['onboardingCompleted', 'true'],
    ]);

    expect(await captureAsyncStorageDump()).toEqual({ onboardingCompleted: 'true' });
  });

  it('excludes the unfinished AI onboarding conversation and the encrypted body draft', async () => {
    await AsyncStorage.multiSet([
      [AI_ONBOARDING_DRAFT, 'cipher'],
      [PERSONALIZED_BODY_DRAFT, 'cipher'],
      ['onboardingCompleted', 'true'],
    ]);

    expect(await captureAsyncStorageDump()).toEqual({ onboardingCompleted: 'true' });
  });

  it('excludes the autosaved form drafts', async () => {
    await AsyncStorage.setItem('onboardingCompleted', 'true');
    await AsyncStorage.setItem('formDraft.meal', 'encrypted');
    await AsyncStorage.setItem('formDraft.food', 'encrypted');

    expect(await captureAsyncStorageDump()).toEqual({ onboardingCompleted: 'true' });
  });

  it('excludes the web recovery-point bookkeeping, not just its payloads', async () => {
    await AsyncStorage.multiSet([
      [`${WEB_BACKUP_DATA_PREFIX}abc`, '{"dump":true}'],
      [WEB_BACKUP_INDEX_KEY, '[{"uri":"web-backup://abc"}]'],
      [WEB_BACKUP_DB_VERSION_KEY, '26'],
      ['onboardingCompleted', 'true'],
    ]);

    const dump = await captureAsyncStorageDump();

    expect(dump).toEqual({ onboardingCompleted: 'true' });
    expect(Object.keys(dump)).not.toContain(WEB_BACKUP_INDEX_KEY);
    expect(Object.keys(dump)).not.toContain(WEB_BACKUP_DB_VERSION_KEY);
  });
});
