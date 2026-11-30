import * as Haptics from 'expo-haptics';

import type { RestHapticStrength } from '@/constants/settings';

import type { HapticBeat } from './restTimer';

const STRONG_REPEAT_DELAY_MS = 180;

export async function playRestBeat(
  beat: HapticBeat,
  strength: RestHapticStrength = 'standard'
): Promise<void> {
  const strong = strength === 'strong';
  try {
    if (beat === 'done') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (strong) {
        await new Promise((resolve) => setTimeout(resolve, STRONG_REPEAT_DELAY_MS));
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } else if (beat === 'headsUp') {
      await Haptics.impactAsync(
        strong ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium
      );
    } else {
      await Haptics.impactAsync(
        strong ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
      );
    }
  } catch {}
}
