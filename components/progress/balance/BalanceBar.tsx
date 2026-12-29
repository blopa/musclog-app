import { ProgressBar } from 'platework/src/components/ProgressBar';
import { isPlated } from 'platework/src/theme/skin';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function BalanceBar({
  height = 'sm',
  fillPercent,
  known = true,
  fillColor,
}: {
  height?: 'sm' | 'md';
  fillPercent: number;
  known?: boolean;
  fillColor?: string;
}) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);

  if (!known) {
    return plated ? null : (
      <View
        className={height === 'md' ? 'h-2 w-full rounded-full' : 'h-1.5 w-full rounded-full'}
        style={{
          backgroundColor: theme.colors.background.tint,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: theme.colors.border.default,
        }}
      />
    );
  }

  return <ProgressBar percent={fillPercent} size={height} fillColor={fillColor} />;
}
