import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { confirmHaptic } from '@/utils/feedbackHaptics';

describe('confirmHaptic', () => {
  const originalOs = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOs;
    jest.clearAllMocks();
  });

  it('plays the success pattern on a phone', () => {
    Platform.OS = 'android';

    confirmHaptic();

    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success
    );
  });

  it('does nothing on the web', () => {
    Platform.OS = 'web';

    confirmHaptic();

    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('swallows a device that cannot vibrate', async () => {
    Platform.OS = 'ios';
    (Haptics.notificationAsync as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));

    expect(() => confirmHaptic()).not.toThrow();
    await Promise.resolve();
  });
});
