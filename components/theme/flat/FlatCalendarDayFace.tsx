import {
  type CalendarDayFaceProps,
  calendarMarkStyle,
} from 'platework/src/components/CalendarMonth';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Text, View } from 'react-native';

export function FlatCalendarDayFace({
  label,
  inMonth,
  isToday,
  selected,
  disabled,
  mark,
}: CalendarDayFaceProps) {
  const theme = useTheme();

  if (selected) {
    return (
      <View className="relative h-10 w-10 items-center justify-center">
        <View
          className="absolute inset-0 rounded-full"
          style={{ backgroundColor: theme.colors.accent.primary }}
        />
        <Text
          className="relative z-10 text-sm font-semibold"
          style={{
            color: disabled ? theme.colors.text.secondary : theme.colors.text.onAccent,
          }}
        >
          {label}
        </Text>
      </View>
    );
  }

  return (
    <View
      className={`h-10 w-10 items-center justify-center rounded-full ${
        isToday && !mark ? 'border border-accent-primary' : ''
      }`}
      style={mark ? calendarMarkStyle(theme, mark) : undefined}
    >
      <Text
        className={`text-sm ${mark || isToday ? 'font-semibold' : 'font-medium'} ${
          !inMonth || disabled ? 'text-text-secondary' : 'text-text-primary'
        }`}
      >
        {label}
      </Text>
    </View>
  );
}
