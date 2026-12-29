import { Plus } from 'lucide-react-native';
import { getButtonMetrics } from 'platework/src/components/buttonMetrics';
import type { ListAddButtonProps } from 'platework/src/components/ListAddButton';
import { useTheme } from 'platework/src/hooks/useTheme';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

export function FlatListAddButton({
  label,
  onPress,
  disabled = false,
  testID,
  accessibilityLabel,
  className,
  style,
}: ListAddButtonProps) {
  const theme = useTheme();
  const metrics = getButtonMetrics(theme).md;
  const ink = disabled ? theme.colors.text.primary30 : theme.colors.text.secondary;
  const [pressed, setPressed] = useState(false);

  const buttonStyle = {
    minHeight: metrics.minHeight,
    gap: metrics.gap,
    paddingVertical: metrics.paddingVertical,
    paddingHorizontal: metrics.paddingHorizontal,
    borderRadius: metrics.borderRadius,
    borderWidth: theme.borderWidth.medium,
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.text.tertiary,
    backgroundColor: pressed ? theme.colors.background.ink5 : 'transparent',
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      className={`w-full flex-row items-center justify-center${className ? ` ${className}` : ''}`}
      style={style ? [buttonStyle, style] : buttonStyle}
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
