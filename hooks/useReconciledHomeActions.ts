import { reconcileHomeActions } from '@/components/home/homeActions';
import type { HomeActionKey } from '@/constants/homeActions';
import { useAvailableHomeActions } from '@/hooks/useAvailableHomeActions';
import { useSettings } from '@/hooks/useSettings';

export function useReconciledHomeActions(selected: readonly HomeActionKey[]) {
  const { trackingFocus } = useSettings();
  const available = useAvailableHomeActions();

  return reconcileHomeActions(selected, available, trackingFocus);
}
