import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** iOS has no live regions, so a changed status is spoken by hand. */
export function useStatusAnnouncement(message: string | null): void {
  useEffect(() => {
    if (message && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);
}
