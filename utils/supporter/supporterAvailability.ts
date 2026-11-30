import { Platform } from 'react-native';

export const SUPPORTER_IOS_SELLING_IN_RELEASE = false;

export function isSupporterStorePlatform(platform: string): boolean {
  return platform === 'android' || platform === 'ios';
}

export function isSupporterSellingEnabledFor(input: {
  platform: string;
  hide: string | undefined;
  dev?: boolean;
}): boolean {
  if (!isSupporterStorePlatform(input.platform) || input.hide === '1') {
    return false;
  }

  return input.platform !== 'ios' || input.dev === true || SUPPORTER_IOS_SELLING_IN_RELEASE;
}

export function isSupporterStoreAvailable(): boolean {
  return isSupporterStorePlatform(Platform.OS);
}

export function isSupporterSellingEnabled(): boolean {
  return isSupporterSellingEnabledFor({
    platform: Platform.OS,
    hide: process.env.EXPO_PUBLIC_HIDE_SUPPORTER_UI,
    dev: __DEV__,
  });
}
