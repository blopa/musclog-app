import React, { createContext, ReactNode, useContext } from 'react';

import { useTheme } from '@/hooks/useTheme';

const SurfaceColorContext = createContext<string | null>(null);

export function SurfaceColorProvider({
  color,
  children,
}: {
  color: string;
  children: ReactNode;
}): React.JSX.Element {
  return <SurfaceColorContext.Provider value={color}>{children}</SurfaceColorContext.Provider>;
}

export function useSurfaceColor(): string {
  const theme = useTheme();
  return useContext(SurfaceColorContext) ?? theme.colors.background.primary;
}
