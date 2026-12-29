import { ChevronDown } from 'lucide-react-native';
import type { ScrollCueKeyProps } from 'platework/src/components/ScrollCueKey';
import { useLabels } from 'platework/src/config/hooks';
import { useTheme } from 'platework/src/hooks/useTheme';
import { TouchableOpacity } from 'react-native';

export function FlatScrollCueKey({
  size,
  iconSize,
  opacity,
  hitSlop,
  onPress,
  style,
}: ScrollCueKeyProps) {
  const theme = useTheme();
  const labels = useLabels();

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={labels.scrollDown}
      onPress={onPress}
      hitSlop={hitSlop}
      style={[
        style,
        { width: size, height: size },
        {
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: size / 2,
          backgroundColor: theme.colors.background.ink10,
          borderWidth: 1,
          borderColor: theme.colors.background.ink10,
          opacity,
        },
      ]}
    >
      <ChevronDown size={iconSize} color={theme.colors.text.primary} strokeWidth={2} />
    </TouchableOpacity>
  );
}
