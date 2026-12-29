import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';

export function BalanceScoreReadout({ score, outOfLabel }: { score: number; outOfLabel: string }) {
  const { formatInteger } = useFormatAppNumber();

  return (
    <View className="flex-row items-baseline gap-1">
      <Text className="text-4xl font-bold tabular-nums text-text-primary">
        {formatInteger(Math.round(score))}
      </Text>
      <Text className="text-sm font-medium text-text-secondary">{outOfLabel}</Text>
    </View>
  );
}
