import type { ReactElement, ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { isPlated } from '@/utils/skin';

type SummaryHeadlineProps = {
  value: string;
  lines: [string, string];
  intuitiveMode: boolean;
  mask?: (node: ReactElement) => ReactNode;
};

export function SummaryHeadline({
  value,
  lines: [firstLine, secondLine],
  intuitiveMode,
  mask = (node) => node,
}: SummaryHeadlineProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);

  return (
    <View className="flex-row items-start gap-1">
      {mask(
        <Text
          className="text-4xl font-bold tabular-nums"
          style={{
            color: theme.colors.colorfulCard.ink,
            ...(plated ? { ...displayFont, paddingRight: 4 } : {}),
            ...(intuitiveMode ? blurFilter(8) : {}),
          }}
        >
          {value}
        </Text>
      )}

      <View className="flex-col" style={{ marginTop: theme.spacing.margin.md }}>
        {mask(
          <Text
            className="font-semibold tabular-nums"
            style={{
              fontSize: theme.typography.fontSize.sm,
              color: theme.colors.colorfulCard.inkSecondary,
            }}
          >
            {firstLine}
          </Text>
        )}
        {mask(
          <Text
            className="font-semibold tabular-nums"
            style={{
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.colorfulCard.inkSecondary,
            }}
          >
            {secondLine}
          </Text>
        )}
      </View>
    </View>
  );
}
