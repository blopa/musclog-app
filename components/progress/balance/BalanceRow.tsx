import { Text, View } from 'react-native';

import { BalanceBar } from '@/components/progress/balance/BalanceBar';

export function BalanceRow({
  label,
  pointsText,
  fillPercent,
  known = true,
  compact = true,
  targetLine,
  coverageLine,
}: {
  label: string;
  pointsText: string;
  fillPercent: number;
  known?: boolean;
  compact?: boolean;
  targetLine?: string | null;
  coverageLine?: string | null;
}) {
  const compactPointsClass = known
    ? 'shrink-0 text-xs tabular-nums text-text-secondary'
    : 'shrink-0 text-xs tabular-nums text-text-tertiary';
  const detailPointsClass = known
    ? 'shrink-0 text-sm font-medium tabular-nums text-text-primary'
    : 'shrink-0 text-sm font-medium tabular-nums text-text-tertiary';
  const pointsClass = compact ? compactPointsClass : detailPointsClass;

  return (
    <View className={compact ? 'gap-1' : 'gap-1.5'}>
      <View className="flex-row items-center justify-between gap-2">
        <Text
          className={
            compact
              ? 'min-w-0 flex-1 text-xs font-medium text-text-primary'
              : 'min-w-0 flex-1 text-sm font-semibold text-text-primary'
          }
        >
          {label}
        </Text>
        <Text className={pointsClass}>{pointsText}</Text>
      </View>

      <BalanceBar height={compact ? 'sm' : 'md'} fillPercent={fillPercent} known={known} />

      {targetLine ? <Text className="text-xs text-text-secondary">{targetLine}</Text> : null}
      {coverageLine ? <Text className="text-xs text-text-tertiary">{coverageLine}</Text> : null}
    </View>
  );
}
