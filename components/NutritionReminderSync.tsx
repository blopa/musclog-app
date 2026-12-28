import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { waitForDbReady } from '@/database/dbReady';
import { useSettings } from '@/hooks/useSettings';
import { refreshNutritionOverview } from '@/services/notificationRefresh';
import { inBackground } from '@/utils/inBackground';
import { widgetEvents } from '@/utils/widgetEvents';

const SETTLE_MS = 2000;

export function NutritionReminderSync() {
  const { isLoading, intuitiveEatingMode, appLockScopes, energyUnit } = useSettings();
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web' || isLoading) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const replan = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        inBackground(
          waitForDbReady().then(() => refreshNutritionOverview()),
          'NutritionReminderSync.replan'
        );
      }, SETTLE_MS);
    };

    const unsubscribe = widgetEvents.onNutritionWidgetUpdate(replan);
    if (hasMountedRef.current) {
      replan();
    } else {
      hasMountedRef.current = true;
    }

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [isLoading, intuitiveEatingMode, appLockScopes, energyUnit, locale]);

  return null;
}
