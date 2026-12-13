import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type Tones = NonNullable<ReturnType<typeof useTheme>['skin']['tones']> | null;

function tonedFill(tones: Tones, selected: boolean, idle: string, accent: string) {
  if (tones) {
    return selected ? tones.primary.fill : tones.dark.fill;
  }

  return selected ? accent : idle;
}

function tonedBorder(selected: boolean, accent: string, idle: string) {
  return selected ? accent : idle;
}

function tonedInk(tones: Tones, selected: boolean, selectedInk: string, idleInk: string) {
  if (tones) {
    return selected ? tones.primary.ink : tones.dark.ink;
  }

  return selected ? selectedInk : idleInk;
}

type WeekdayPickerProps = {
  days: string[];
  selectedDays: number[];
  onToggleDay: (index: number) => void;
};

export function WeekdayPicker({ days, selectedDays, onToggleDay }: WeekdayPickerProps) {
  const theme = useTheme();
  const tones = isPlated(theme.skin) ? theme.skin.tones : null;
  const flatAccent = theme.colors.accent.primary;
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        rowGap: theme.spacing.gap.sm,
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      {days.map((day, index) => {
        const isSelected = selectedDays.includes(index);
        return (
          <Pressable key={`${day}-${index}`} onPress={() => onToggleDay(index)}>
            {({ pressed }) => (
              <View
                style={{
                  width: theme.size['10'],
                  height: theme.size['10'],
                  borderRadius: theme.borderRadius.full,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: tonedFill(
                    tones,
                    isSelected,
                    theme.colors.background.primary,
                    flatAccent
                  ),
                  borderWidth: tones ? theme.skin.outline.regular : theme.borderWidth.thin,
                  borderColor: tones
                    ? theme.skin.outlineColor
                    : tonedBorder(isSelected, flatAccent, theme.colors.border.light),
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                }}
              >
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.bold,
                    color: tonedInk(
                      tones,
                      isSelected,
                      theme.colors.background.primary,
                      theme.colors.text.secondary
                    ),
                  }}
                >
                  {day}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
