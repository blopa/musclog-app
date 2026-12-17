import { View } from 'react-native';

import { Chip } from '@/components/theme/Chip';

type ChoiceChipsProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  testIDPrefix?: string;
};

export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
}: ChoiceChipsProps<T>) {
  return (
    <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
          testID={testIDPrefix ? `${testIDPrefix}-${option.value}` : undefined}
        />
      ))}
    </View>
  );
}
