import AsyncStorage from '@react-native-async-storage/async-storage';

import { getAppVersion } from '@/utils/appVersion';
import { compareVersions, parseVersion } from '@/utils/whatsNew/version';

const LATEST_RELEASE_URL = 'https://api.github.com/repos/blopa/musclog-app/releases/latest';
const DISMISSED_VERSION_KEY = 'app_update_dismissed_version';

export function isApkUpdateCheckEnabled({
  platform,
  flag,
  dev,
}: {
  platform: string;
  flag: string | undefined;
  dev: boolean;
}): boolean {
  return platform === 'android' && flag === '1' && !dev;
}

export async function checkAppUpdate(signal: AbortSignal): Promise<string | null> {
  const response = await fetch(LATEST_RELEASE_URL, { signal });
  if (!response.ok) {
    throw new Error(`Release lookup failed: ${response.status}`);
  }

  const data: unknown = await response.json();
  const tag = data && typeof data === 'object' && 'tag_name' in data ? data.tag_name : undefined;
  const version = typeof tag === 'string' ? tag.replace(/^v/, '') : '';
  if (!parseVersion(version)) {
    return null;
  }

  if (compareVersions(version, getAppVersion()) <= 0) {
    return null;
  }

  const dismissed = await AsyncStorage.getItem(DISMISSED_VERSION_KEY);
  return dismissed === version ? null : version;
}

export async function dismissAppUpdate(version: string): Promise<void> {
  await AsyncStorage.setItem(DISMISSED_VERSION_KEY, version);
}
