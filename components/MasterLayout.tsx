import { type ReactNode, use } from 'react';

import { BarBelowContext } from '@/components/navigation/BarBelowContext';
import { BottomBar } from '@/components/navigation/BottomBar';

import { ScreenLayout } from './ScreenLayout';

export function MasterLayout({ children }: { children: ReactNode }) {
  const barBelow = use(BarBelowContext);

  return <ScreenLayout bottomBar={barBelow ? undefined : <BottomBar />}>{children}</ScreenLayout>;
}
