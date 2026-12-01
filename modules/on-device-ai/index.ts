import { requireOptionalNativeModule } from 'expo';

export type AppleAvailability =
  | 'available'
  | 'deviceNotEligible'
  | 'appleIntelligenceNotEnabled'
  | 'modelNotReady'
  | 'unsupportedOs'
  | 'unknown';

export type OnDeviceAiNativeModule = {
  appleAvailability(): AppleAvailability;
  appleSupportsLocale(languageTag: string): boolean;
  storageDirectory(): string;
  sha256File(path: string): Promise<string>;
  setExcludedFromBackup(path: string): Promise<boolean>;
};

export const onDeviceAiModule: OnDeviceAiNativeModule | null =
  typeof requireOptionalNativeModule === 'function'
    ? requireOptionalNativeModule<OnDeviceAiNativeModule>('OnDeviceAi')
    : null;
