import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { LOCK_AREA_COPY } from '@/components/lock/lockAreas';
import { LockScreen } from '@/components/lock/LockScreen';
import type { AppLockArea } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';

type AreaLockGateProps = {
  area: AppLockArea | readonly AppLockArea[];
  children: ReactNode;
};

export function AreaLockGate({ area, children }: AreaLockGateProps) {
  const { t } = useTranslation();
  const { isLocked, pending } = useAppLock();
  if (pending) {
    return null;
  }

  const areas = typeof area === 'string' ? [area] : area;
  const locked = areas.find((candidate) => isLocked(candidate));

  if (locked) {
    const copy = LOCK_AREA_COPY[locked];

    return <LockScreen title={t(copy.lockedTitleKey)} description={t(copy.lockedDescriptionKey)} />;
  }

  return <>{children}</>;
}
