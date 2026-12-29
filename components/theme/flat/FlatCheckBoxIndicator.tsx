import { Check } from 'lucide-react-native';
import type { CheckBoxIndicatorProps } from 'platework/src/components/CheckRadioBox';
import { useTheme } from 'platework/src/hooks/useTheme';
import { View } from 'react-native';

export function FlatCheckBoxIndicator({
  checked,
  type = 'checkbox',
  size = 'md',
  accentFlat = false,
  className,
  style,
}: CheckBoxIndicatorProps) {
  const theme = useTheme();
  const indicatorColor = theme.colors.accent.primary;
  const sizeClass = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  let radiusClass = 'rounded-tag';
  if (type === 'radio') {
    radiusClass = 'rounded-full';
  } else if (size === 'sm') {
    radiusClass = 'rounded-inner';
  }

  let indicator = null;
  if (checked) {
    indicator =
      type === 'checkbox' ? (
        <Check size={theme.iconSize.sm} color={indicatorColor} />
      ) : (
        <View className="h-3 w-3 rounded-full" style={{ backgroundColor: indicatorColor }} />
      );
  }

  const baseClass = `${sizeClass} items-center justify-center border ${
    accentFlat ? '' : 'border-ink/20 bg-bg-card'
  } ${radiusClass}`;
  const accentStyle = accentFlat
    ? {
        borderColor: checked ? theme.colors.accent.primary : theme.colors.background.ink20,
        backgroundColor: checked ? theme.colors.tint.primary10 : 'transparent',
      }
    : undefined;

  return (
    <View
      className={className ? `${baseClass} ${className}` : baseClass}
      style={style ? [accentStyle, style] : accentStyle}
    >
      {indicator}
    </View>
  );
}
