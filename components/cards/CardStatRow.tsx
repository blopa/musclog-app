import { Text, View } from 'react-native';

import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { isPlated } from '@/utils/skin';

export type CardStat = { label: string; value: string; labelColor?: string };

type CardStatRowProps = {
  stats: CardStat[];
  blurred?: boolean;
  compact?: boolean;
};

export function CardStatRow({ stats, blurred = false, compact = false }: CardStatRowProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const look = isPlated(skin)
    ? {
        rowClass: '',
        rowStyle: undefined,
        divider: { color: skin.tones.dark.outline, width: skin.outline.regular },
        cellClass: compact ? 'px-0.5 py-3' : 'px-1 py-3',
        labelClass: 'text-center text-xs font-semibold text-text-secondary',
        labelColor: () => undefined,
        valueClass: `pr-1 text-center tabular-nums ${compact ? 'text-sm' : 'text-base'}`,
        valueFont: displayFont,
      }
    : {
        rowClass: 'border-t',
        rowStyle: { borderTopColor: theme.colors.border.light },
        divider: { color: theme.colors.border.light, width: 1 },
        cellClass: 'px-1 py-2.5',
        labelClass: 'text-xs font-semibold',
        labelColor: (stat: CardStat) => ({ color: stat.labelColor }),
        valueClass: 'text-base font-semibold tabular-nums',
        valueFont: undefined,
      };

  return (
    <View className={`flex-row flex-wrap ${look.rowClass}`} style={look.rowStyle}>
      {stats.map((stat, index) => (
        <View
          key={stat.label}
          className={`grow items-center ${look.cellClass}`}
          style={{
            borderLeftColor: look.divider.color,
            borderLeftWidth: index > 0 ? look.divider.width : 0,
          }}
        >
          <Text className={look.labelClass} style={look.labelColor(stat)}>
            {stat.label}
          </Text>
          <Text
            className={look.valueClass}
            style={[
              { color: theme.colors.text.primary },
              look.valueFont,
              blurred ? blurFilter(4) : undefined,
            ]}
          >
            {stat.value}
          </Text>
        </View>
      ))}
    </View>
  );
}
