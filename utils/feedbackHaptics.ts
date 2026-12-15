import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function confirmHaptic(): void {
  if (Platform.OS === 'web') {
    return;
  }

  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function longPressHaptic(): void {
  if (Platform.OS === 'web') {
    return;
  }

  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function lightImpactHaptic(): void {
  if (Platform.OS === 'web') {
    return;
  }

  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function selectionHaptic(): void {
  if (Platform.OS === 'web') {
    return;
  }

  Haptics.selectionAsync().catch(() => {});
}
