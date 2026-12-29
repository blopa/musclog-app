import { AnimatedFill, type ProgressBarProps } from 'platework/src/components/ProgressBar';
import { useTheme } from 'platework/src/hooks/useTheme';
import { View } from 'react-native';

export function FlatProgressBar({
  percent,
  size = 'md',
  className = '',
  style,
  testID,
  animate = false,
  fillColor,
}: ProgressBarProps) {
  const theme = useTheme();
  const clamped = Math.min(100, Math.max(0, percent));

  return (
    <View
      testID={testID}
      className={`${size === 'sm' ? 'h-1.5' : 'h-2'} w-full overflow-hidden rounded-full bg-bg-tint ${className}`}
      style={style}
    >
      {animate ? (
        <AnimatedFill
          percent={clamped}
          style={{ backgroundColor: fillColor ?? theme.colors.accent.primary }}
        />
      ) : (
        <View
          className="h-full bg-accent-primary"
          style={{ width: `${clamped}%`, backgroundColor: fillColor }}
        />
      )}
    </View>
  );
}
