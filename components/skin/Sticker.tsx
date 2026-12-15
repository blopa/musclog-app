import type { ReactNode } from 'react';
import {
  Image,
  type ImageSourcePropType,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

type StickerProps = {
  children: (ink: string) => ReactNode;
  size?: number;
  tilt?: number;
  tone?: ToneName;
  flatStyle?: StyleProp<ViewStyle>;
  flatClassName?: string;
  flatInk?: string;
};

const DEFAULT_SIZE = 40;

export function Sticker({
  children,
  size = DEFAULT_SIZE,
  tilt = 0,
  tone = 'primary',
  flatStyle,
  flatClassName,
  flatInk,
}: StickerProps) {
  const theme = useTheme();
  const { skin } = theme;
  const centered = {
    alignItems: 'center',
    height: size,
    justifyContent: 'center',
    width: size,
  } as const;

  if (!isPlated(skin)) {
    return (
      <View className={flatClassName} style={flatClassName ? flatStyle : [centered, flatStyle]}>
        {children(flatInk ?? theme.colors.text.primary)}
      </View>
    );
  }

  const footprint = size + skin.plateOffset.sm;

  return (
    <SkinSurface
      tone={tone}
      plate="sm"
      radius={theme.borderRadius.inner}
      faceStyle={centered}
      style={[
        { height: footprint, width: footprint },
        tilt ? { transform: [{ rotate: `${tilt}deg` }] } : undefined,
      ]}
    >
      {children(skin.tones[tone].ink)}
    </SkinSurface>
  );
}

export function StickerPhoto({ source }: { source: ImageSourcePropType }) {
  return (
    <View className="h-full w-full overflow-hidden rounded-inner">
      <Image source={source} className="h-full w-full" resizeMode="cover" />
    </View>
  );
}
