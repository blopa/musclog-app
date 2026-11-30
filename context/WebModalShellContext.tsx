import type { ReactNode } from 'react';

export function WebModalShellProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useWebModalShellHost(): HTMLElement | null {
  return null;
}
