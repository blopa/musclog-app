import { createContext, useContext } from 'react';

export const HostModalVisibleContext = createContext<boolean | null>(null);

export function useHostModalVisible(): boolean | null {
  return useContext(HostModalVisibleContext);
}
