import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useTheme } from 'platework/src/hooks/useTheme';
import { stickerTextBase, type StickerTextProps } from 'platework/src/skin/StickerText';
import { Text } from 'react-native';

export function FlatStickerText({ children, size, className, style }: StickerTextProps) {
  const theme = useTheme();
  const display = useDisplayFont();

  return (
    <Text
      className={className}
      numberOfLines={1}
      style={[stickerTextBase(display, size), { color: theme.colors.text.primary }, style]}
    >
      {children}
    </Text>
  );
}
