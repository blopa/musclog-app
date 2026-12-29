import { CardStatCells, type CardStatRowProps } from 'platework/src/components/CardStatRow';

import { useTheme } from '@/hooks/useTheme';

export function FlatCardStatRow({ stats, valueStyle }: CardStatRowProps) {
  const theme = useTheme();

  return (
    <CardStatCells
      stats={stats}
      valueStyle={valueStyle}
      look={{
        rowClass: 'border-t',
        rowStyle: { borderTopColor: theme.colors.border.light },
        divider: { color: theme.colors.border.light, width: 1 },
        cellClass: 'px-1 py-2.5',
        labelClass: 'text-xs font-semibold',
        labelColor: (stat) => ({ color: stat.labelColor }),
        valueClass: 'text-base font-semibold tabular-nums',
        valueFont: undefined,
      }}
    />
  );
}
