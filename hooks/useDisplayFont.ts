import { isLoaded, loadAsync } from 'expo-font';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { TextStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { loadDeclaredFontFace } from '@/utils/declaredFontFace';
import { inBackground } from '@/utils/inBackground';

const DISPLAY_FONT_FILES: Record<string, number> = {
  Rubik_800ExtraBold_Italic: require('@/assets/fonts/rubik/Rubik-ExtraBoldItalic.ttf'),
};

const NO_FONT: TextStyle = {};
const SYSTEM_FALLBACK: TextStyle = { fontStyle: 'italic', fontWeight: '700' };

const listeners = new Set<() => void>();
const requested = new Set<string>();
const declaredReady = new Set<string>();

function isReady(family: string): boolean {
  return declaredReady.has(family) || isLoaded(family);
}

function load(family: string): Promise<void> {
  const declared = loadDeclaredFontFace(family);
  if (declared) {
    return declared.then(() => {
      declaredReady.add(family);
    });
  }

  return loadAsync({ [family]: DISPLAY_FONT_FILES[family] });
}

function requestFont(family: string) {
  if (requested.has(family) || isReady(family)) {
    return;
  }

  requested.add(family);
  inBackground(
    load(family)
      .then(() => listeners.forEach((listener) => listener()))
      .finally(() => requested.delete(family)),
    'displayFont.load'
  );
}

export function useDisplayFont(): TextStyle {
  const { skin } = useTheme();
  const family = skin.displayFont?.family ?? null;

  const subscribe = useCallback(
    (listener: () => void) => {
      listeners.add(listener);
      if (family) {
        requestFont(family);
      }

      return () => {
        listeners.delete(listener);
      };
    },
    [family]
  );
  const ready = useSyncExternalStore(
    subscribe,
    () => (family ? isReady(family) : false),
    () => false
  );

  return useMemo(() => {
    if (!family) {
      return NO_FONT;
    }

    return ready ? { fontFamily: family, fontStyle: 'normal' } : SYSTEM_FALLBACK;
  }, [family, ready]);
}
