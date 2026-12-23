import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { NotificationService } from '@/services/NotificationService';
import { inBackground } from '@/utils/inBackground';

type Delivery = {
  delivery: Awaited<ReturnType<typeof NotificationService.getDeliveryStatus>> | null;
  needsExactAlarms: boolean;
};

const UNREAD: Delivery = { delivery: null, needsExactAlarms: false };

async function readDelivery(): Promise<Delivery> {
  const [delivery, needsExactAlarms] = await Promise.all([
    NotificationService.getDeliveryStatus(),
    NotificationService.needsExactAlarmAccess(),
  ]);

  return { delivery, needsExactAlarms };
}

function subscribeToAppState(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);

  return () => subscription.remove();
}

const isInBackground = () => AppState.currentState === 'background';

export function useNotificationDelivery(visible: boolean) {
  const isAway = useSyncExternalStore(subscribeToAppState, isInBackground, () => false);
  const { previous, reload } = useKeyedAsync(
    visible && !isAway ? 'delivery' : null,
    readDelivery,
    UNREAD,
    { scope: 'useNotificationDelivery.refresh' }
  );

  const requestAccess = useCallback(
    async ({ onTime }: { onTime: boolean }) => {
      if (onTime) {
        await NotificationService.requestRestAlertAccess();
      } else {
        await NotificationService.requestPermissions();
      }

      inBackground(reload(), 'useNotificationDelivery.reload');
    },
    [reload]
  );

  return { ...previous, requestAccess };
}
