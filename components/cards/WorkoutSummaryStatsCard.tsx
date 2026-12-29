import { GenericCard } from 'platework/src/components/GenericCard';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { StyleProp, Text, View, ViewStyle } from 'react-native';

import { PlatedWorkoutSummary } from '@/components/workout/PlatedWorkoutSummary';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { splitDurationLabel } from '@/utils/workout';

type WorkoutSummaryStatsCardProps = {
  totalTime: string;
  volume: string;
  volumeUnit: string;
  personalRecords: number;
  caloriesBurned?: number;
  containerStyle?: StyleProp<ViewStyle>;
};

type StatCell = { key: string; label: string; value: string; unit?: string };

export function WorkoutSummaryStatsCard({
  totalTime,
  volume,
  volumeUnit,
  personalRecords,
  caloriesBurned,
  containerStyle,
}: WorkoutSummaryStatsCardProps) {
  const { skin } = useTheme();
  const { t } = useTranslation();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const { formatInteger } = useFormatAppNumber();
  const duration = splitDurationLabel(totalTime);
  const energy = caloriesBurned && caloriesBurned > 0 ? formatEnergy(caloriesBurned) : undefined;
  const records = personalRecords > 0 ? formatInteger(personalRecords) : undefined;

  if (isPlated(skin)) {
    return (
      <View className="w-full" style={containerStyle}>
        <PlatedWorkoutSummary
          duration={duration}
          volume={volume}
          volumeUnit={volumeUnit}
          energy={energy}
          energyUnit={unitLabel}
          records={records}
        />
      </View>
    );
  }

  const cells: StatCell[] = [
    { key: 'volume', label: t('workoutDetail.volume'), value: volume, unit: volumeUnit },
    ...(energy === undefined
      ? []
      : [{ key: 'calories', label: t('workoutDetail.calories'), value: energy, unit: unitLabel }]),
    ...(records === undefined
      ? []
      : [{ key: 'records', label: t('workoutSummary.personalRecords'), value: records }]),
  ];

  return (
    <GenericCard variant="raised" containerStyle={containerStyle}>
      <View className="items-center px-4 pb-4 pt-5">
        <Text className="text-sm font-medium text-text-secondary">
          {t('workoutSummary.totalTime')}
        </Text>
        <View className="flex-row flex-wrap items-baseline justify-center gap-x-1">
          <Text className="text-5xl font-bold tabular-nums text-text-primary">
            {duration.value}
          </Text>
          {duration.suffix ? (
            <Text className="text-base font-medium text-text-tertiary">{duration.suffix}</Text>
          ) : null}
        </View>
      </View>
      <View className="flex-row border-t border-ink/5">
        {cells.map((cell, index) => (
          <View
            key={cell.key}
            className={`min-w-0 flex-1 items-center px-2 py-4 ${index ? 'border-l border-ink/5' : ''}`}
          >
            <View className="flex-row flex-wrap items-baseline justify-center gap-x-1">
              <Text className="text-2xl font-bold tabular-nums text-text-primary">
                {cell.value}
              </Text>
              {cell.unit ? (
                <Text className="text-xs font-medium text-text-tertiary">{cell.unit}</Text>
              ) : null}
            </View>
            <Text className="mt-1 text-center text-xs font-medium text-text-secondary">
              {cell.label}
            </Text>
          </View>
        ))}
      </View>
    </GenericCard>
  );
}
