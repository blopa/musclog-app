import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, BackHandler, Platform } from 'react-native';

export function useLockedHoldGuards(locked: boolean, cancel: () => void): void {
  const pathname = usePathname();
  const lockedAt = useRef<string | null>(null);

  useEffect(() => {
    if (!locked) {
      lockedAt.current = null;
      return;
    }

    lockedAt.current ??= pathname;
    if (lockedAt.current !== pathname) {
      cancel();
    }
  }, [cancel, locked, pathname]);

  useEffect(() => {
    if (!locked) {
      return;
    }

    // Not `inactive`: iOS reports it for a pulled-down notification shade.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        cancel();
      }
    });
    const back =
      Platform.OS === 'android'
        ? BackHandler.addEventListener('hardwareBackPress', () => {
            cancel();
            return true;
          })
        : null;

    return () => {
      appState.remove();
      back?.remove();
    };
  }, [cancel, locked]);
}
