import type { ReactElement, ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type SummaryHeadlineProps = {
  value: string;
  lines: [string, string];
  mask?: (node: ReactElement) => ReactNode;
};

export function SummaryHeadline({
  value,
  lines: [firstLine, secondLine],
  mask = (node) => node,
}: SummaryHeadlineProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const intake = useIntakeMask();

  return (
    <View className="flex-row items-start gap-1">
      {mask(
        <Text
          className="text-4xl font-bold tabular-nums"
          style={{
            color: theme.colors.colorfulCard.ink,
            ...(plated ? { ...displayFont, paddingRight: 4 } : {}),
            ...intake.heavyBlur,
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
