import { useRouter } from 'expo-router';
import { HeaderBar } from 'platework/src/components/HeaderBar';
import type { ReactNode } from 'react';

import type { AppLockArea, NavItemKey } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useNavigationItems } from '@/hooks/useNavigationItems';

import { navigateBack, resolveScreenHeaderForm } from './screenHeaderForm';

type ScreenHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  destination?: NavItemKey;
  actions?: ReactNode;
  center?: ReactNode;
  lockArea?: AppLockArea | readonly AppLockArea[];
  onBack?: () => void;
  testID?: string;
};

export function ScreenHeader({
  title,
  subtitle: subtitleProp,
  destination,
  actions: actionsProp,
  center: centerProp,
  lockArea,
  onBack,
  testID,
}: ScreenHeaderProps) {
  const router = useRouter();
  const { rawSlots } = useNavigationItems();
  const { isLocked } = useAppLock();
  const form = resolveScreenHeaderForm(destination, rawSlots);
  const pushed = form === 'pushed';
  const lockedAreas: readonly AppLockArea[] =
    typeof lockArea === 'string' ? [lockArea] : (lockArea ?? []);
  const locked = lockedAreas.some((area) => isLocked(area));
  const subtitle = locked ? null : subtitleProp;
  const actions = locked ? null : actionsProp;
  const center = locked ? null : centerProp;

  return (
    <HeaderBar
      title={title}
      subtitle={subtitle}
      center={center}
      actions={actions}
      onBack={pushed ? (onBack ?? (() => navigateBack(router))) : undefined}
      backTestID="screen-header-back"
      testID={testID}
    />
  );
}
