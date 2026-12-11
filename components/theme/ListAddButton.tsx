import { Plus } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { getButtonMetrics } from '@/components/theme/buttonMetrics';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useTheme } from '@/hooks/useTheme';

type ListAddButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

export function ListAddButton({
  label,
  onPress,
  disabled = false,
  testID,
  accessibilityLabel,
}: ListAddButtonProps) {
  const theme = useTheme();
  const metrics = getButtonMetrics(theme).md;
  const ink = disabled ? theme.colors.text.primary30 : theme.colors.text.secondary;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      className="w-full flex-row items-center justify-center"
      style={({ pressed }) => ({
        minHeight: metrics.minHeight,
        gap: metrics.gap,
        paddingVertical: metrics.paddingVertical,
        paddingHorizontal: metrics.paddingHorizontal,
        borderRadius: metrics.borderRadius,
        borderWidth: theme.borderWidth.medium,
        borderStyle: 'dashed',
        borderColor: theme.colors.border.dashed,
        backgroundColor: pressed ? theme.colors.background.ink5 : 'transparent',
      })}
    >
      <Plus size={metrics.iconSize} color={ink} />
      <Text
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        className="shrink text-center"
        style={{
          color: ink,
          fontSize: metrics.fontSize,
          fontWeight: metrics.fontWeight,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
