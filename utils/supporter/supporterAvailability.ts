// The ONE answer to "where can supporter purchases be bought, and where can they be restored".
import { Platform } from 'react-native';

/**
 * iOS has no public App Store release yet. Turn this on in the change that submits the first one,
 * with the three in-app purchases attached to that version (docs/APP_STORE.md).
 */
export const SUPPORTER_IOS_SELLING_IN_RELEASE = false;

/** There is a store to ask. Web has none. */
export function isSupporterStorePlatform(platform: string): boolean {
  return platform === 'android' || platform === 'ios';
}

/**
 * Whether buying (and any invitation to buy) is offered. The build-time public variable
 * `EXPO_PUBLIC_HIDE_SUPPORTER_UI`, strictly the string '1', is the kill switch. It never hides a
 * badge somebody already has, nor Restore.
 */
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
