import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { TimeAggregation } from '@/database/services/ProgressService';

interface ChartPeriodToggleProps<T extends string> {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

export function ChartPeriodToggle<T extends string>({
  options,
  value,
  onChange,
}: ChartPeriodToggleProps<T>) {
  return (
    <View className="mb-4 flex-row flex-wrap items-center gap-2">
      {options.map((option) => (
        <SkinPressable
          as="touchable"
          tone={value === option.id ? 'primary' : 'neutral'}
          key={option.id}
          accessibilityRole="button"
          accessibilityState={{ selected: value === option.id }}
          onPress={() => onChange(option.id)}
          className={`rounded-control px-3 py-1.5 ${
            value === option.id ? 'bg-accent-primary' : 'bg-bg-tint'
          }`}
        >
          <Text
            className={`text-xs font-semibold ${value === option.id ? 'text-text-on-accent' : 'text-text-tertiary'}`}
          >
            {option.label}
          </Text>
        </SkinPressable>
      ))}
    </View>
  );
}

export function useTimeAggregationOptions(): { id: TimeAggregation; label: string }[] {
  const { t } = useTranslation();
  return (['daily', 'weekly', 'monthly'] as TimeAggregation[]).map((agg) => ({
    id: agg,
    label: t(`common.time.${agg}`),
  }));
}
