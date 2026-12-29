import { Clock } from 'lucide-react-native';
import { isPlated } from 'platework/src/theme/skin';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FoodLogDateTime({ dateTime }: { dateTime: string }) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const { primary, secondary } = theme.colors.text;

  return (
    <View
      testID="food-log-date-time"
      className={
        plated ? 'flex-row items-center gap-2 border-l-2 py-1 pl-3' : 'flex-row items-center gap-2'
      }
      style={plated ? { borderColor: secondary } : undefined}
    >
      <Clock size={plated ? theme.iconSize.sm : theme.iconSize.xs} color={secondary} />
      <Text
        className={plated ? 'min-w-0 flex-1 text-sm font-medium' : 'min-w-0 flex-1 text-sm'}
        style={{ color: plated ? primary : secondary }}
      >
        {dateTime}
      </Text>
    </View>
  );
}
