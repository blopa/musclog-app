import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import type { WeightUnitOverride } from '@/utils/unitConversion';

const UNIT_CHOICES: readonly (WeightUnitOverride | null)[] = [null, 'kg', 'lbs'];

type WeightUnitOverridePickerProps = {
  label: string;
  defaultLabel: string;
  value: WeightUnitOverride | null;
  onChange: (unit: WeightUnitOverride | null) => void;
  disabled?: boolean;
};

export function WeightUnitOverridePicker({
  label,
  defaultLabel,
  value,
  onChange,
  disabled = false,
}: WeightUnitOverridePickerProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const choiceLabel = (unit: WeightUnitOverride | null) => {
    if (unit === null) {
      return defaultLabel;
    }

    return t(unit === 'kg' ? 'workoutSession.kg' : 'workoutSession.lb');
  };

  return (
    <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
        {label}
      </Text>
      <ChipScroller accessibilityRole="radiogroup">
        {UNIT_CHOICES.map((unit) => {
          const selected = value === unit;
          return (
            <Chip
              key={unit ?? 'default'}
              selected={selected}
              disabled={disabled}
              onPress={() => onChange(unit)}
              label={choiceLabel(unit)}
            />
          );
        })}
      </ChipScroller>
    </View>
  );
}
