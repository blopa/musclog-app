import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { getAppVersion } from '@/utils/appVersion';

import type { AppBuildInfo } from './appVersionLabel';

export function getAppBuildInfo(): AppBuildInfo {
  return {
    appVersion: getAppVersion(),
    buildNumber:
      Constants.expoConfig?.ios?.buildNumber ?? Constants.expoConfig?.android?.versionCode ?? null,
    platform: Platform.OS,
    osVersion: String(Platform.Version ?? ''),
  };
}
