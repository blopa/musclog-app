import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function confirmHaptic(): void {
  if (Platform.OS === 'web') {
    return;
  }

  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
