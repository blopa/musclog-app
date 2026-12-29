import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { isPlated, listCardTones } from 'platework/src/theme/skin';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function BalanceSection({
  title,
  toneIndex,
  rows,
  flatClassName = 'gap-4 p-4',
  flatRowsClassName,
}: {
  title: string;
  toneIndex: number;
  rows: ReactElement[];
  flatClassName?: string;
  flatRowsClassName?: string;
}) {
  const { skin } = useTheme();

  if (isPlated(skin)) {
    return (
      <PlatedBandCard {...listCardTones(toneIndex)} title={title} ruled>
        {rows.map((row) => (
          <View key={row.key} className="gap-1.5 p-3">
            {row}
          </View>
        ))}
      </PlatedBandCard>
    );
  }

  return (
    <GenericCard variant="flat">
      <View className={flatClassName}>
        <Text className="text-base font-semibold text-text-primary">{title}</Text>
        {flatRowsClassName ? <View className={flatRowsClassName}>{rows}</View> : rows}
      </View>
    </GenericCard>
  );
}
