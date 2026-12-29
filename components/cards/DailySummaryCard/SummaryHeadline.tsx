import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { isPlated } from 'platework/src/theme/skin';
import type { ReactElement, ReactNode } from 'react';
import { type StyleProp, Text, type TextStyle, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type SummaryHeadlineProps = {
  value: string;
  blurStyle?: StyleProp<TextStyle>;
  lines: [string, string];
  mask?: (node: ReactElement) => ReactNode;
};

export function SummaryHeadline({
  value,
  blurStyle,
  lines: [firstLine, secondLine],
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
          style={[
            {
              color: theme.colors.colorfulCard.ink,
              ...(plated ? { ...displayFont, paddingRight: 4 } : {}),
            },
            blurStyle,
          ]}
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
