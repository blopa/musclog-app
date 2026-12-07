import { Platform } from 'react-native';

import { systemConfirmsCopy } from '@/utils/clipboardFeedback';

jest.mock('react-native', () => ({ Platform: { OS: 'android', Version: 33 } }));

const mutablePlatform = Platform as unknown as { OS: string; Version: number | string };

describe('systemConfirmsCopy', () => {
  afterEach(() => {
    mutablePlatform.OS = 'android';
    mutablePlatform.Version = 33;
  });

  it('is true on Android 13 (API 33)', () => {
    mutablePlatform.OS = 'android';
    mutablePlatform.Version = 33;
    expect(systemConfirmsCopy()).toBe(true);
  });

  it('is false on Android below API 33', () => {
    mutablePlatform.OS = 'android';
    mutablePlatform.Version = 32;
    expect(systemConfirmsCopy()).toBe(false);
  });

  it('is false on iOS', () => {
    mutablePlatform.OS = 'ios';
    mutablePlatform.Version = '17.0';
    expect(systemConfirmsCopy()).toBe(false);
  });
});
