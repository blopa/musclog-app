import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  cacheDirectory,
  deleteAsync,
  documentDirectory,
  readDirectoryAsync,
} from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { DATABASE_NAME, ENCRYPTION_KEY } from '@/constants/database';
import { SUPPORTER_DEVICE_STATE } from '@/constants/misc';
import { database } from '@/database/database-instance';
import { waitForBootMigrations } from '@/database/dbReady';
import { leaveCloud } from '@/services/cloud/leaveCloud';
import { reloadApp } from '@/utils/app';
import { deleteStoredEncryptionKey } from '@/utils/encryptionKeyStorage';
import { resetWidgets } from '@/widgets/resetWidgets';

const DATABASE_FILE_NAMES = new Set([
  `${DATABASE_NAME}.db`,
  `${DATABASE_NAME}.db-shm`,
  `${DATABASE_NAME}.db-wal`,
]);

function joinUri(baseUri: string, childName: string): string {
  return `${baseUri.replace(/\/?$/, '/')}${childName}`;
}

async function deleteDirectoryContents(
  directoryUri: string | null,
  shouldSkip?: (childName: string) => boolean
): Promise<void> {
  if (!directoryUri || Platform.OS === 'web') {
    return;
  }

  let childNames: string[];
  try {
    childNames = await readDirectoryAsync(directoryUri);
  } catch {
    return;
  }

  await Promise.all(
    childNames
      .filter((childName) => !shouldSkip?.(childName))
      .map((childName) => deleteAsync(joinUri(directoryUri, childName), { idempotent: true }))
  );
}

export async function clearAllAppData(): Promise<void> {
  await waitForBootMigrations();
  await leaveCloud();
  await resetWidgets();
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });

  // A bought supporter badge is a purchase, not data the person entered: it is read before the
  // wipe and written back after the files are gone (AsyncStorage may keep its own files there).
  const supporter = await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE).catch(() => null);

  await AsyncStorage.clear();
  await deleteStoredEncryptionKey(ENCRYPTION_KEY);

  await Promise.all([
    deleteDirectoryContents(cacheDirectory),
    deleteDirectoryContents(documentDirectory, (childName) => DATABASE_FILE_NAMES.has(childName)),
  ]);

  if (supporter !== null) {
    await AsyncStorage.setItem(SUPPORTER_DEVICE_STATE, supporter).catch(() => undefined);
  }

  await reloadApp();
}
