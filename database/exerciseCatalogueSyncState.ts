import appJson from '@/app.json';
import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { database } from '@/database/database-instance';
import { getAppVersion } from '@/utils/appVersion';

const SYNCED_BUILD_KEY = 'exercise_catalogue_synced_build';

function currentBuild(): string {
  return `${getAppVersion()}:${appJson.expo.android.versionCode}:${CURRENT_DATABASE_VERSION}`;
}

export async function isExerciseCatalogueSynced(): Promise<boolean> {
  return (await database.localStorage.get<string>(SYNCED_BUILD_KEY)) === currentBuild();
}

export async function recordExerciseCatalogueSync(): Promise<void> {
  await database.localStorage.set(SYNCED_BUILD_KEY, currentBuild());
}

export async function forgetExerciseCatalogueSync(): Promise<void> {
  await database.localStorage.remove(SYNCED_BUILD_KEY);
}
