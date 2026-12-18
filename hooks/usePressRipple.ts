import { useMemo } from 'react';
import { Platform } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { type PressRippleProps, pressRippleProps } from '@/utils/pressRipple';

export type PressRippleSurface = 'neutral' | 'media';

export function usePressRipple(
  surface: PressRippleSurface = 'neutral',
  options: { delayed?: boolean } = {}
): PressRippleProps {
  const { colors } = useTheme();
  const color = surface === 'media' ? colors.overlay.alwaysWhite20 : colors.background.ink10;
  const { delayed } = options;

  return useMemo(() => pressRippleProps({ os: Platform.OS, color, delayed }), [color, delayed]);
}
