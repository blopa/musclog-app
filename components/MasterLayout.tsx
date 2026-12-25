import type { ReactNode } from 'react';

import { BottomBar } from '@/components/navigation/BottomBar';

import { ScreenLayout } from './ScreenLayout';

export function MasterLayout({ children }: { children: ReactNode }) {
  return <ScreenLayout bottomBar={<BottomBar />}>{children}</ScreenLayout>;
}
