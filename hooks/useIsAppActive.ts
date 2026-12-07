import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

function subscribe(listener: () => void): () => void {
  const subscription = AppState.addEventListener('change', listener);
  return () => subscription.remove();
}

const isActive = () => AppState.currentState !== 'background';

export function useIsAppActive(): boolean {
  return useSyncExternalStore(subscribe, isActive, () => true);
}
