import { Platform } from 'react-native';

export const HARNESS_ROUTE_SEGMENT = 'premium-harness';

export function isPremiumHarnessBuild(input: {
  platform: string;
  flag: string | undefined;
}): boolean {
  return input.platform !== 'web' && input.flag === '1';
}

export function premiumHarnessBuildEnabled(): boolean {
  return isPremiumHarnessBuild({
    platform: Platform.OS,
    flag: process.env.EXPO_PUBLIC_PREMIUM_HARNESS,
  });
}

export function isHarnessRouteAllowed(input: {
  lastSegment: string | undefined;
  platform: string;
  flag: string | undefined;
}): boolean {
  return (
    input.lastSegment === HARNESS_ROUTE_SEGMENT &&
    isPremiumHarnessBuild({ platform: input.platform, flag: input.flag })
  );
}
