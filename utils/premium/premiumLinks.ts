export const MANAGE_SUBSCRIPTION_URLS = {
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
} as const;

export function manageSubscriptionUrl(platform: string): string | null {
  if (platform === 'ios') {
    return MANAGE_SUBSCRIPTION_URLS.ios;
  }

  if (platform === 'android') {
    return MANAGE_SUBSCRIPTION_URLS.android;
  }

  return null;
}

export const PREMIUM_TERMS_PATH = '/terms';
export const PREMIUM_PRIVACY_PATH = '/privacy';
