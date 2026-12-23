import type { ReactNode } from 'react';
import { fn } from 'storybook/test';

import type { AppLockScope } from '@/constants/settings';
const value = {
  isLocked: (_scope: AppLockScope) => false,
  obscured: false,
  pending: false,
  unlock: async () => true,
  runWhenUnlocked: (_scope: AppLockScope, action: () => void) => action(),
  lock: fn(),
};
export function useAppLock() {
  return value;
}

export function useOptionalAppLock() {
  return value;
}

export function AppLockProvider({ children }: { children: ReactNode }) {
  return children;
}
