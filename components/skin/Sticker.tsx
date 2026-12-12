import type { ReactNode } from 'react';
import { View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import type { ToneName } from '@/utils/skin';

type StickerProps = {
  children: (ink: string) => ReactNode;
  size?: number;
  tilt?: number;
  tone?: ToneName;
};

const DEFAULT_SIZE = 40;

export function Sticker({
  children,
  size = DEFAULT_SIZE,
  tilt = 0,
  tone = 'primary',
}: StickerProps) {
  const theme = useTheme();
  const tones = theme.skin.tones;
  const centered = {
    alignItems: 'center',
    height: size,
    justifyContent: 'center',
    width: size,
  } as const;

  if (!tones) {
    return <View style={centered}>{children(theme.colors.text.primary)}</View>;
  }

  return (
    <SkinSurface
      tone={tone}
      plate="sm"
      radius={theme.borderRadius.inner}
      faceStyle={centered}
      style={tilt ? { transform: [{ rotate: `${tilt}deg` }] } : undefined}
    >
      {children(tones[tone].ink)}
    </SkinSurface>
  );
}
