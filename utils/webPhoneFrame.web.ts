import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

export const WEB_DESKTOP_PHONE_FRAME_MIN_WIDTH = 1024;

function getDesktopFrameMql(): MediaQueryList | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }

  return window.matchMedia(`(min-width: ${WEB_DESKTOP_PHONE_FRAME_MIN_WIDTH}px)`);
}

export function useWebDesktopPhoneFrame(): boolean {
  const [matches, setMatches] = useState(() => getDesktopFrameMql()?.matches ?? false);

  useEffect(() => {
    const mql = getDesktopFrameMql();
    if (!mql) {
      return;
    }

    const apply = () => setMatches(mql.matches);
    apply();

    mql.addEventListener('change', apply);
    return () => mql.removeEventListener('change', apply);
  }, []);

  return Platform.OS === 'web' && matches;
}

export type WebModalLayerVariant = 'fullscreen' | 'centered' | 'layer';

type WebModalLayerOptions = {
  variant?: WebModalLayerVariant;
};

export function useWebModalLayerStyle(
  options: WebModalLayerOptions = {}
): Record<string, unknown> | undefined {
  const { variant = 'fullscreen' } = options;
  const isDesktopFrame = useWebDesktopPhoneFrame();

  return useMemo(() => {
    if (Platform.OS !== 'web') {
      return undefined;
    }

    const centeredExtras =
      variant === 'centered'
        ? {
            display: 'flex' as const,
            alignItems: 'center' as const,
            justifyContent: 'center' as const,
          }
        : {};

    if (isDesktopFrame) {
      return {
        position: 'absolute' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100%',
        height: '100%',
        ...centeredExtras,
      };
    }

    return {
      position: 'fixed' as const,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: '100vw',
      height: '100dvh',
      ...(variant === 'fullscreen' ? { touchAction: 'pan-y' as const } : {}),
      ...centeredExtras,
    };
  }, [isDesktopFrame, variant]);
}

export function useWebBottomDockLayerStyle(): Record<string, unknown> | undefined {
  const isDesktopFrame = useWebDesktopPhoneFrame();

  return useMemo(() => {
    if (Platform.OS !== 'web') {
      return undefined;
    }

    if (isDesktopFrame) {
      return {
        position: 'absolute' as const,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100%',
        zIndex: 999_999,
      };
    }

    return {
      position: 'fixed' as const,
      bottom: 0,
      left: 0,
      right: 0,
      width: '100vw',
      zIndex: 999_999,
    };
  }, [isDesktopFrame]);
}
