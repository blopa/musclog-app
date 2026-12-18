import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import {
  celebrationHaptic,
  confirmHaptic,
  errorHaptic,
  isHapticFeedbackEnabled,
  lightImpactHaptic,
  longPressHaptic,
  mediumImpactHaptic,
  recordHaptic,
  selectionHaptic,
  setHapticFeedbackEnabled,
  toggleHaptic,
  warningHaptic,
} from '@/utils/feedbackHaptics';

const mocked = {
  android: Haptics.performAndroidHapticsAsync as jest.Mock,
  impact: Haptics.impactAsync as jest.Mock,
  notification: Haptics.notificationAsync as jest.Mock,
  selection: Haptics.selectionAsync as jest.Mock,
};

function setPlatform(os: 'ios' | 'android' | 'web') {
  Platform.OS = os;
}

describe('feedbackHaptics', () => {
  const originalOs = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOs;
    setHapticFeedbackEnabled(true);
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  describe('on iOS', () => {
    beforeEach(() => setPlatform('ios'));

    it.each([
      ['confirm', confirmHaptic, mocked.notification, 'success'],
      ['warning', warningHaptic, mocked.notification, 'warning'],
      ['error', errorHaptic, mocked.notification, 'error'],
      ['long press', longPressHaptic, mocked.impact, 'medium'],
      ['light impact', lightImpactHaptic, mocked.impact, 'light'],
      ['medium impact', mediumImpactHaptic, mocked.impact, 'medium'],
    ])('plays the %s pattern through the system generator', (_name, haptic, generator, style) => {
      haptic();

      expect(generator).toHaveBeenCalledWith(style);
      expect(mocked.android).not.toHaveBeenCalled();
    });

    it('ticks for a selection and for a toggle in either direction', () => {
      selectionHaptic();
      toggleHaptic(true);
      toggleHaptic(false);

      expect(mocked.selection).toHaveBeenCalledTimes(3);
    });
  });

  describe('on Android', () => {
    beforeEach(() => setPlatform('android'));

    it.each([
      ['confirm', confirmHaptic, 'confirm'],
      ['warning', warningHaptic, 'long-press'],
      ['error', errorHaptic, 'reject'],
      ['long press', longPressHaptic, 'long-press'],
      ['light impact', lightImpactHaptic, 'virtual-key'],
      ['medium impact', mediumImpactHaptic, 'context-click'],
      ['selection', selectionHaptic, 'clock-tick'],
    ])('uses the platform constant for %s', (_name, haptic, constant) => {
      haptic();

      expect(mocked.android).toHaveBeenCalledWith(constant);
      expect(mocked.notification).not.toHaveBeenCalled();
      expect(mocked.impact).not.toHaveBeenCalled();
    });

    it('tells a toggle on from a toggle off', () => {
      toggleHaptic(true);
      toggleHaptic(false);

      expect(mocked.android).toHaveBeenNthCalledWith(1, 'toggle-on');
      expect(mocked.android).toHaveBeenNthCalledWith(2, 'toggle-off');
    });

    it('falls back to the generic pattern when the OS version lacks the constant', async () => {
      mocked.android.mockRejectedValueOnce(new Error('HapticTypeNotSupported'));

      confirmHaptic();
      await Promise.resolve();
      await Promise.resolve();

      expect(mocked.notification).toHaveBeenCalledWith('success');
    });

    it('stays silent when even the fallback fails', async () => {
      mocked.android.mockRejectedValueOnce(new Error('unsupported'));
      mocked.notification.mockRejectedValueOnce(new Error('no vibrator'));

      expect(() => confirmHaptic()).not.toThrow();
      await Promise.resolve();
      await Promise.resolve();
    });
  });

  it('does nothing on the web', () => {
    setPlatform('web');

    confirmHaptic();
    warningHaptic();
    errorHaptic();
    selectionHaptic();
    toggleHaptic(true);

    expect(mocked.notification).not.toHaveBeenCalled();
    expect(mocked.selection).not.toHaveBeenCalled();
    expect(mocked.android).not.toHaveBeenCalled();
  });

  it('swallows a device that cannot vibrate', async () => {
    setPlatform('ios');
    mocked.notification.mockRejectedValueOnce(new Error('unavailable'));

    expect(() => confirmHaptic()).not.toThrow();
    await Promise.resolve();
  });

  describe('the haptic feedback setting', () => {
    it('is on until the person turns it off', () => {
      expect(isHapticFeedbackEnabled()).toBe(true);
    });

    it.each(['ios', 'android'] as const)('silences every pattern on %s when off', (os) => {
      setPlatform(os);
      setHapticFeedbackEnabled(false);

      confirmHaptic();
      warningHaptic();
      errorHaptic();
      longPressHaptic();
      lightImpactHaptic();
      mediumImpactHaptic();
      selectionHaptic();
      toggleHaptic(true);
      celebrationHaptic();
      recordHaptic();

      expect(mocked.notification).not.toHaveBeenCalled();
      expect(mocked.impact).not.toHaveBeenCalled();
      expect(mocked.selection).not.toHaveBeenCalled();
      expect(mocked.android).not.toHaveBeenCalled();
    });

    it('stops a sequence already under way when it is turned off', () => {
      jest.useFakeTimers();
      setPlatform('ios');

      recordHaptic();
      setHapticFeedbackEnabled(false);
      jest.runAllTimers();

      expect(mocked.notification).toHaveBeenCalledTimes(1);
      expect(mocked.impact).not.toHaveBeenCalled();
    });
  });

  describe('sequences', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      setPlatform('ios');
    });

    it('celebrates a finished workout with a success and a firmer follow-up', () => {
      celebrationHaptic();

      expect(mocked.notification).toHaveBeenCalledWith('success');
      expect(mocked.impact).not.toHaveBeenCalled();

      jest.advanceTimersByTime(120);

      expect(mocked.impact).toHaveBeenCalledTimes(1);
      expect(mocked.impact).toHaveBeenCalledWith('medium');
    });

    it('marks a personal record with a success followed by two heavy pulses', () => {
      recordHaptic();

      expect(mocked.notification).toHaveBeenCalledWith('success');

      jest.advanceTimersByTime(220);

      expect(mocked.impact).toHaveBeenCalledTimes(2);
      expect(mocked.impact).toHaveBeenNthCalledWith(1, 'heavy');
      expect(mocked.impact).toHaveBeenNthCalledWith(2, 'heavy');
    });

    it('keeps a record pattern short enough to feel like one gesture', () => {
      recordHaptic();
      jest.advanceTimersByTime(299);

      expect(mocked.impact).toHaveBeenCalledTimes(2);
    });

    it('plays the same sequence with platform constants on Android', () => {
      setPlatform('android');

      recordHaptic();
      jest.advanceTimersByTime(220);

      expect(mocked.android.mock.calls.map(([constant]) => constant)).toEqual([
        'confirm',
        'long-press',
        'long-press',
      ]);
    });
  });
});
