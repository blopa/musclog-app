import { useCurrentRouteTracking } from '@/hooks/boot/useCurrentRouteTracking';
import { useDatabaseBoot } from '@/hooks/boot/useDatabaseBoot';
import { useForegroundTasks } from '@/hooks/boot/useForegroundTasks';
import { useNativeBootTasks } from '@/hooks/boot/useNativeBootTasks';
import { useNotificationResponses } from '@/hooks/boot/useNotificationResponses';
import { useOrphanCleanup } from '@/hooks/boot/useOrphanCleanup';

export function AppBoot() {
  useDatabaseBoot();
  useCurrentRouteTracking();
  useOrphanCleanup();
  useNativeBootTasks();
  useForegroundTasks();
  useNotificationResponses();

  return null;
}
