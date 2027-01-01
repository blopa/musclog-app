import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { NotificationService } from '@/services/NotificationService';

export const REST_ALERTS_PROMPTED_KEY = 'rest_alerts_prompted';

export function RestAlertsPrompt({ hasCompletedSet }: { hasCompletedSet: boolean }) {
  const { t } = useTranslation();
  const { notifications, notificationsRestTimer } = useSettings();
  const [visible, setVisible] = useState(false);
  const alreadyOn = notifications && notificationsRestTimer;

  useEffect(() => {
    if (Platform.OS === 'web' || !hasCompletedSet || alreadyOn) {
      return;
    }

    let cancelled = false;
    void AsyncStorage.getItem(REST_ALERTS_PROMPTED_KEY).then(async (value) => {
      if (cancelled || value) {
        return;
      }

      await AsyncStorage.setItem(REST_ALERTS_PROMPTED_KEY, '1');
      if (!cancelled) {
        setVisible(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hasCompletedSet, alreadyOn]);

  const enable = async () => {
    await SettingsService.set(SETTINGS.notifications, true);
    await SettingsService.set(SETTINGS.notificationsRestTimer, true);
    await NotificationService.requestRestAlertAccess();
  };

  const message = t('notifications.restPrompt.message');

  return (
    <ConfirmationModal
      visible={visible}
      onClose={() => setVisible(false)}
      onConfirm={enable}
      title={t('notifications.restPrompt.title')}
      message={
        Platform.OS === 'android'
          ? `${message}\n\n${t('settings.notificationsSettings.exactAlarmsHint')}`
          : message
      }
      confirmLabel={t('notifications.restPrompt.confirm')}
      cancelLabel={t('notifications.restPrompt.cancel')}
    />
  );
}
