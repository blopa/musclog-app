import { useAppLock } from '@/context/AppLockContext';
import { useSettings } from '@/hooks/useSettings';

export function useHidesIntake(): boolean {
  const { intuitiveEatingMode } = useSettings();
  const { isLocked } = useAppLock();

  return intuitiveEatingMode || isLocked('nutrition');
}
