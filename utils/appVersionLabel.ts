export interface AppBuildInfo {
  appVersion: string;
  buildNumber: string | number | null;
  platform: string;
  osVersion: string;
}

export function formatAppVersion(info: Pick<AppBuildInfo, 'appVersion' | 'buildNumber'>): string {
  return info.buildNumber != null
    ? `${info.appVersion} (Build ${info.buildNumber})`
    : info.appVersion;
}
