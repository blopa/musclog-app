import { useCloudSync } from '@/hooks/boot/useCloudSync';
import { useComebackReconciliation } from '@/hooks/boot/useComebackReconciliation';
import { useCurrentRouteTracking } from '@/hooks/boot/useCurrentRouteTracking';
import { useDatabaseBoot } from '@/hooks/boot/useDatabaseBoot';
import { useForegroundTasks } from '@/hooks/boot/useForegroundTasks';
import { useNativeBootTasks } from '@/hooks/boot/useNativeBootTasks';
import { useNotificationResponses } from '@/hooks/boot/useNotificationResponses';
import { useOrphanCleanup } from '@/hooks/boot/useOrphanCleanup';
import { useRecentMealTypeWatch } from '@/hooks/boot/useRecentMealTypeWatch';

export function AppBoot() {
  useDatabaseBoot();
  useCurrentRouteTracking();
  useOrphanCleanup();
  useNativeBootTasks();
  useForegroundTasks();
  useNotificationResponses();
  useRecentMealTypeWatch();
  useComebackReconciliation();
  useCloudSync();

  return null;
}
