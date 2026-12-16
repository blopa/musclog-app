import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type ChoiceChipsProps<T extends string> = {
  options: { value: T; label: string }[];
  /** Null leaves every chip unselected, for an answer that has not been given yet. */
  value: T | null;
  onChange: (value: T) => void;
  testIDPrefix?: string;
};

/** A row of exclusive chips for a short, optional answer (gender, where you train, experience). */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
}: ChoiceChipsProps<T>) {
  const theme = useTheme();

  return (
    <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            testID={testIDPrefix ? `${testIDPrefix}-${option.value}` : undefined}
            className="rounded-control px-4 py-2.5 active:opacity-80"
            style={{
              backgroundColor: theme.colors.background.cardElevated,
              borderWidth: 1.5,
              borderColor: selected ? theme.colors.accent.primary : 'transparent',
            }}
          >
            <Text
              className="font-semibold"
              style={{
                color: selected ? theme.colors.accent.primary : theme.colors.text.primary,
                fontSize: theme.typography.fontSize.sm,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
