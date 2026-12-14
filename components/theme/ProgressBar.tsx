import { type StyleProp, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type ProgressBarSize = 'sm' | 'md';

type ProgressBarProps = {
  percent: number;
  size?: ProgressBarSize;
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function ProgressBar({
  percent,
  size = 'md',
  className = '',
  style,
  testID,
}: ProgressBarProps) {
  const theme = useTheme();
  const { skin } = theme;
  const clamped = Math.min(100, Math.max(0, percent));

  if (isPlated(skin)) {
    const height = size === 'sm' ? 10 : 16;
    const borderRadius = size === 'sm' ? 2 : theme.borderRadius.tag;

    return (
      <View
        testID={testID}
        className={`w-full overflow-hidden ${className}`}
        style={[
          {
            height,
            borderRadius,
            backgroundColor: theme.colors.background.tint,
            borderWidth: skin.outline.regular,
            borderColor: skin.tones.dark.outline,
          },
          style,
        ]}
      >
        <View
          className="h-full"
          style={{
            width: `${clamped}%`,
            backgroundColor: skin.tones.primary.fill,
            borderRightWidth: clamped > 0 && clamped < 100 ? skin.outline.regular : 0,
            borderRightColor: skin.tones.dark.outline,
          }}
        />
      </View>
    );
  }

  return (
    <View
      testID={testID}
      className={`${size === 'sm' ? 'h-1.5' : 'h-2'} w-full overflow-hidden rounded-full bg-bg-tint ${className}`}
      style={style}
    >
      <View className="h-full bg-accent-primary" style={{ width: `${clamped}%` }} />
    </View>
  );
}
