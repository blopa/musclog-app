import type { WeekdayPickerProps } from 'platework/src/components/WeekdayPicker';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable, Text, View } from 'react-native';

export function FlatWeekdayPicker({
  days,
  selectedDays,
  onToggleDay,
  className,
  style,
}: WeekdayPickerProps) {
  const theme = useTheme();
  const flatAccent = theme.colors.accent.primary;

  return (
    <View
      className={className}
      style={[
        {
          flexDirection: 'row',
          flexWrap: 'wrap',
          rowGap: theme.spacing.gap.sm,
          justifyContent: 'space-between',
          alignItems: 'center',
        },
        style,
      ]}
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
                  backgroundColor: isSelected ? flatAccent : theme.colors.background.primary,
                  borderWidth: theme.borderWidth.thin,
                  borderColor: isSelected ? flatAccent : theme.colors.border.light,
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                }}
              >
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.bold,
                    color: isSelected
                      ? theme.colors.background.primary
                      : theme.colors.text.secondary,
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
