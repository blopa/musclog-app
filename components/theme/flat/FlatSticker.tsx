import { useTheme } from 'platework/src/hooks/useTheme';
import type { StickerProps } from 'platework/src/skin/Sticker';
import { View } from 'react-native';

const DEFAULT_SIZE = 40;

export function FlatSticker({
  children,
  size = DEFAULT_SIZE,
  flatStyle,
  flatClassName,
  flatInk,
}: StickerProps) {
  const theme = useTheme();
  const centered = {
    alignItems: 'center',
    height: size,
    justifyContent: 'center',
    width: size,
  } as const;

  return (
    <View className={flatClassName} style={flatClassName ? flatStyle : [centered, flatStyle]}>
      {children(flatInk ?? theme.colors.text.primary)}
    </View>
  );
}
