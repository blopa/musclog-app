import { useState } from 'react';

import type { PauseChoice } from '@/hooks/useNotificationPreferences';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
} from '@/utils/notificationPolicy';
export function useNotificationPreferences() {
  const [prefs, setPrefs] = useState(DEFAULT_NOTIFICATION_PREFERENCES);
  const [weeklyReview, setWeeklyReview] = useState(true);
  const [pauseChoice, setPauseChoice] = useState<PauseChoice>('off');
  return {
    prefs,
    pauseChoice,
    weeklyReview,
    update: async (patch: Partial<NotificationPreferences>) =>
      setPrefs((current) => ({ ...current, ...patch })),
    setPause: async (choice: PauseChoice) => setPauseChoice(choice),
    updateWeeklyReview: async (value: boolean) => setWeeklyReview(value),
    ensurePermission: async () => {},
  };
}
