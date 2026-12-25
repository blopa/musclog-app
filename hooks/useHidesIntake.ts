import { useAppLock } from '@/context/AppLockContext';
import { useIntakeMask } from '@/hooks/useIntakeMask';

export function useHidesIntake(): boolean {
  const { isHidden } = useIntakeMask();
  const { isLocked } = useAppLock();

  return isHidden || isLocked('nutrition');
}
