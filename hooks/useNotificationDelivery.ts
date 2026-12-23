import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { NotificationService } from '@/services/NotificationService';
import { inBackground } from '@/utils/inBackground';

type Delivery = Awaited<ReturnType<typeof NotificationService.getDeliveryStatus>>;

function subscribeToAppState(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);

  return () => subscription.remove();
}

const isInBackground = () => AppState.currentState === 'background';

export function useNotificationDelivery(visible: boolean) {
  const isAway = useSyncExternalStore(subscribeToAppState, isInBackground, () => false);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [needsExactAlarms, setNeedsExactAlarms] = useState(false);

  const refresh = useCallback(() => {
    inBackground(
      Promise.all([
        NotificationService.getDeliveryStatus(),
        NotificationService.needsExactAlarmAccess(),
      ]).then(([status, needsAccess]) => {
        setDelivery(status);
        setNeedsExactAlarms(needsAccess);
      }),
      'useNotificationDelivery.refresh'
    );
  }, []);

  useEffect(() => {
    if (visible && !isAway) {
      refresh();
    }
  }, [visible, isAway, refresh]);

  const requestAccess = useCallback(
    async ({ onTime }: { onTime: boolean }) => {
      if (onTime) {
        await NotificationService.requestRestAlertAccess();
      } else {
        await NotificationService.requestPermissions();
      }

      refresh();
    },
    [refresh]
  );

  return { delivery, needsExactAlarms, requestAccess };
}
